import { LEVELS, parseCell } from './levels';
import { ARENA_HEIGHT, ARENA_WIDTH, GameRenderer, WALL_SIZE } from './renderer';
import { soundEngine } from './sound';
import { THEMES } from './themes';
import {
  ActiveTimers,
  Ball,
  Brick,
  EquippedModifiers,
  FloatingReward,
  GameState,
  HudSnapshot,
  LaserBolt,
  Paddle,
  Particle,
  PowerUpCapsule,
  PowerUpType,
  Shockwave,
  SpeedMode,
  ThemeId,
} from './types';

const BASE_PADDLE_WIDTH = 132;
const PADDLE_HEIGHT = 18;
const PADDLE_Y = ARENA_HEIGHT - 46;
const BALL_RADIUS = 8.5;
const BASE_BALL_SPEED = 490;
const PADDLE_KEY_SPEED = 780;

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCoinsEarned: (delta: number) => void;
  onLevelCleared: (levelIndex: number) => void;
}

export class DxBallEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;

  private gameState: GameState = 'TITLE';
  private themeId: ThemeId = 'metal';
  private speedMode: SpeedMode = 'progressive';
  private modifiers: EquippedModifiers;

  private levelIndex = 0;
  private totalWalletCoins = 0;
  private levelCoins = 0;
  private highCoins = 0;
  private lives = 3;
  private comboCounter = 0;
  private comboResetTimer = 0;

  private bricks: Brick[] = [];
  private balls: Ball[] = [];
  private paddle: Paddle;
  private capsules: PowerUpCapsule[] = [];
  private lasers: LaserBolt[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingRewards: FloatingReward[] = [];
  private activeTimers: ActiveTimers = { expand: 0, fireball: 0, laser: 0 };

  private shakeMagnitude = 0;
  private nextId = 1;
  private totalBreakableBricks = 0;
  private hudSyncAccum = 0;

  private keysPressed = { left: false, right: false, space: false };

  constructor(
    canvas: HTMLCanvasElement,
    initialCoins: number,
    initialHighCoins: number,
    initialModifiers: EquippedModifiers,
    callbacks: EngineCallbacks,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D Canvas context oluşturulamadı');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.totalWalletCoins = initialCoins;
    this.highCoins = initialHighCoins;
    this.modifiers = initialModifiers;

    const initialWidth = Math.round(BASE_PADDLE_WIDTH * this.modifiers.paddleWidthMultiplier);
    this.paddle = {
      x: (ARENA_WIDTH - initialWidth) * 0.5,
      y: PADDLE_Y,
      width: initialWidth,
      baseWidth: initialWidth,
      targetWidth: initialWidth,
      height: PADDLE_HEIGHT,
      vx: 0,
      laserActive: false,
      laserCooldown: 0,
      hitRecoil: 0,
    };

    this.setupCanvasDpr();
    this.buildLevel(0, false);
    this.emitHud();
  }

  public setupCanvasDpr() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = ARENA_WIDTH * dpr;
    this.canvas.height = ARENA_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setTheme(themeId: ThemeId) {
    this.themeId = themeId;
  }

  public setSpeedMode(mode: SpeedMode) {
    this.speedMode = mode;
    const targetSpeed = this.getTargetBallSpeed();
    for (const ball of this.balls) {
      ball.speed = targetSpeed;
      if (!ball.stuckToPaddle) {
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * targetSpeed;
        ball.vy = (ball.vy / mag) * targetSpeed;
      }
    }
  }

  public syncWallet(walletCoins: number, highCoins: number) {
    this.totalWalletCoins = walletCoins;
    this.highCoins = highCoins;
    this.emitHud();
  }

  public updateModifiers(modifiers: EquippedModifiers) {
    this.modifiers = modifiers;
    const newBase = Math.round(BASE_PADDLE_WIDTH * modifiers.paddleWidthMultiplier);
    this.paddle.baseWidth = newBase;
    this.paddle.targetWidth = this.activeTimers.expand > 0 ? Math.min(265, newBase * 1.42) : newBase;
    const nextRadius = BALL_RADIUS * modifiers.ballSizeMultiplier;
    for (const ball of this.balls) {
      ball.radius = nextRadius;
    }
    this.emitHud();
  }

  public startLevel(levelIndex: number) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.buildLevel(this.levelIndex, true);
    this.gameState = 'PLAYING';
    this.emitHud();
  }

  public nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) {
      this.startLevel(this.levelIndex + 1);
    } else {
      this.startLevel(0);
    }
  }

  public restartCurrentLevel() {
    this.startLevel(this.levelIndex);
  }

  public togglePause() {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.emitHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitHud();
    }
  }

  public pauseForModal() {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.emitHud();
    }
  }

  public resumeFromModal() {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToTitle() {
    this.gameState = 'TITLE';
    this.buildLevel(this.levelIndex, false);
    this.emitHud();
  }

  public setKeyState(key: 'left' | 'right' | 'space', pressed: boolean) {
    this.keysPressed[key] = pressed;
    if (key === 'space' && pressed && this.gameState === 'PLAYING') {
      this.handlePrimaryAction();
    }
  }

  public handlePointerMove(clientX: number) {
    if (this.gameState !== 'PLAYING') return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const logicalX = ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const prevX = this.paddle.x;
    this.paddle.x = this.clampPaddleX(logicalX - this.paddle.width * 0.5);
    this.paddle.vx = (this.paddle.x - prevX) * 40;
  }

  public handlePrimaryAction() {
    if (this.gameState !== 'PLAYING') return;

    const stuckBalls = this.balls.filter((b) => b.stuckToPaddle);
    if (stuckBalls.length > 0) {
      stuckBalls.forEach((ball, idx) => {
        ball.stuckToPaddle = false;
        const spreadAngles =
          stuckBalls.length === 1
            ? [0.22 * (Math.random() > 0.5 ? 1 : -1)]
            : stuckBalls.length === 2
              ? [-0.34, 0.34]
              : [-0.46, 0, 0.46];
        const angle = spreadAngles[idx % spreadAngles.length];
        ball.vx = Math.sin(angle) * ball.speed;
        ball.vy = -Math.cos(angle) * ball.speed;
      });
      soundEngine.playPaddleHit(this.themeId);
      this.emitHud();
      return;
    }

    if (this.paddle.laserActive && this.paddle.laserCooldown <= 0) {
      this.fireLasers();
    }
  }

  private getTargetBallSpeed(): number {
    if (this.speedMode === 'fixed') {
      return BASE_BALL_SPEED;
    }
    return BASE_BALL_SPEED + this.levelIndex * 24;
  }

  private buildLevel(idx: number, applyStartBuffs: boolean) {
    const level = LEVELS[idx];
    this.bricks = [];
    this.capsules = [];
    this.lasers = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingRewards = [];
    this.levelCoins = 0;
    this.comboCounter = 0;
    this.comboResetTimer = 0;
    this.lives = this.modifiers.startingLives; // Base 3 lives per level (+ inventory perk if equipped)

    const baseWidth = Math.round(BASE_PADDLE_WIDTH * this.modifiers.paddleWidthMultiplier);
    this.paddle.baseWidth = baseWidth;
    this.paddle.width = baseWidth;
    this.paddle.targetWidth = baseWidth;
    this.paddle.x = (ARENA_WIDTH - baseWidth) * 0.5;
    this.paddle.vx = 0;
    this.paddle.hitRecoil = 0;
    this.paddle.laserCooldown = 0;

    this.activeTimers = {
      expand: 0,
      fireball: applyStartBuffs ? this.modifiers.startFireballSeconds : 0,
      laser: applyStartBuffs ? this.modifiers.startLaserSeconds : 0,
    };
    this.paddle.laserActive = this.activeTimers.laser > 0;

    // Calculate responsive brick geometry based on row count so 4 rows and 10 rows both look balanced
    const sideMargin = WALL_SIZE + 34;
    const usableWidth = ARENA_WIDTH - sideMargin * 2;
    const gapX = 6;
    const gapY = level.rows >= 9 ? 5 : 7;
    const brickWidth = (usableWidth - gapX * (level.cols - 1)) / level.cols;
    const brickHeight = level.rows >= 9 ? 24 : level.rows >= 7 ? 27 : 31;
    const topOffset = WALL_SIZE + (level.rows >= 9 ? 36 : 52);

    let breakable = 0;
    for (let r = 0; r < level.layout.length; r++) {
      const rowStr = level.layout[r];
      for (let c = 0; c < level.cols; c++) {
        const ch = rowStr[c] || '.';
        const parsed = parseCell(ch);
        if (!parsed) continue;
        if (parsed.kind !== 'steel') breakable++;
        this.bricks.push({
          id: this.nextId++,
          row: r,
          col: c,
          x: sideMargin + c * (brickWidth + gapX),
          y: topOffset + r * (brickHeight + gapY),
          width: brickWidth,
          height: brickHeight,
          kind: parsed.kind,
          hp: parsed.hp,
          maxHp: parsed.hp,
          colorIndex: parsed.colorIndex,
          hitFlash: 0,
          crackSeed: (r * 31 + c * 17) % 100,
        });
      }
    }
    this.totalBreakableBricks = breakable;
    this.spawnDockedBalls(applyStartBuffs ? this.modifiers.startingBalls : 1);
  }

  private spawnDockedBalls(count: number) {
    this.balls = [];
    const speed = this.getTargetBallSpeed();
    const radius = BALL_RADIUS * this.modifiers.ballSizeMultiplier;
    const offsets =
      count === 1 ? [0] : count === 2 ? [-18, 18] : [-26, 0, 26];

    for (const offset of offsets) {
      this.balls.push({
        id: this.nextId++,
        x: this.paddle.x + this.paddle.width * 0.5 + offset,
        y: this.paddle.y - radius - 1,
        vx: 0,
        vy: 0,
        radius,
        speed,
        stuckToPaddle: true,
        stuckOffset: offset,
        fireball: this.activeTimers.fireball > 0,
        trail: [],
      });
    }
  }

  private clampPaddleX(x: number): number {
    return Math.max(WALL_SIZE + 4, Math.min(ARENA_WIDTH - WALL_SIZE - 4 - this.paddle.width, x));
  }

  private update(dt: number) {
    this.elapsed += dt;

    // Decay screen shake
    if (this.shakeMagnitude > 0.1) {
      this.shakeMagnitude *= Math.pow(0.015, dt);
    } else {
      this.shakeMagnitude = 0;
    }

    // Keep background particles animating gently even on win/gameover screens
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateFloatingRewards(dt);

    if (this.gameState !== 'PLAYING') {
      return;
    }

    // Keyboard paddle motion
    let keyDir = 0;
    if (this.keysPressed.left) keyDir -= 1;
    if (this.keysPressed.right) keyDir += 1;
    if (keyDir !== 0) {
      const prev = this.paddle.x;
      this.paddle.x = this.clampPaddleX(this.paddle.x + keyDir * PADDLE_KEY_SPEED * dt);
      this.paddle.vx = (this.paddle.x - prev) / dt;
    } else {
      this.paddle.vx *= 0.8;
    }

    // Smooth paddle width transition (for Expand powerup)
    if (Math.abs(this.paddle.width - this.paddle.targetWidth) > 0.5) {
      const center = this.paddle.x + this.paddle.width * 0.5;
      this.paddle.width += (this.paddle.targetWidth - this.paddle.width) * Math.min(1, dt * 10);
      this.paddle.x = this.clampPaddleX(center - this.paddle.width * 0.5);
    }

    // Paddle bounce recoil recovery
    if (this.paddle.hitRecoil > 0.05) {
      this.paddle.hitRecoil *= Math.pow(0.001, dt);
    } else {
      this.paddle.hitRecoil = 0;
    }

    // Laser cooldown & auto-fire (space hold OR equipped Auto-Laser turret perk)
    if (this.paddle.laserCooldown > 0) {
      this.paddle.laserCooldown -= dt;
    }
    if (this.paddle.laserActive && this.paddle.laserCooldown <= 0) {
      const anyStuck = this.balls.some((b) => b.stuckToPaddle);
      if (!anyStuck && (this.keysPressed.space || this.modifiers.autoLaser)) {
        this.fireLasers();
        if (!this.keysPressed.space && this.modifiers.autoLaser) {
          this.paddle.laserCooldown = 0.56 * this.modifiers.laserCooldownMultiplier;
        }
      }
    }

    // Power-up timers
    this.updateTimers(dt);

    // Brick flash decay
    for (const b of this.bricks) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
    }

    // Combo reset timer (for harmonic pitch rise)
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCounter = 0;
    }

    // Update balls with substepping
    this.updateBalls(dt);
    this.updateLasers(dt);
    this.updateCapsules(dt);

    // Check victory condition (all breakable bricks cleared)
    const remainingBreakable = this.countBreakableBricks();
    if (remainingBreakable === 0) {
      this.triggerLevelVictory();
      return;
    }

    // Throttled HUD sync for smooth countdown timers
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.12) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateTimers(dt: number) {
    if (this.activeTimers.expand > 0) {
      this.activeTimers.expand = Math.max(0, this.activeTimers.expand - dt);
      if (this.activeTimers.expand === 0) {
        this.paddle.targetWidth = this.paddle.baseWidth;
      }
    }

    if (this.activeTimers.fireball > 0) {
      this.activeTimers.fireball = Math.max(0, this.activeTimers.fireball - dt);
      if (this.activeTimers.fireball === 0) {
        for (const ball of this.balls) ball.fireball = false;
      }
    }

    if (this.activeTimers.laser > 0 && this.activeTimers.laser < 900) {
      this.activeTimers.laser = Math.max(0, this.activeTimers.laser - dt);
      if (this.activeTimers.laser === 0) {
        this.paddle.laserActive = false;
      }
    }
  }

  private updateBalls(dt: number) {
    const survivingBalls: Ball[] = [];

    for (const ball of this.balls) {
      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + this.paddle.width * 0.5 + ball.stuckOffset;
        ball.y = this.paddle.y - ball.radius - 1;
        survivingBalls.push(ball);
        continue;
      }

      // Record trail
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > (ball.fireball ? 12 : 7)) {
        ball.trail.shift();
      }

      // Fireball ember particles
      if (ball.fireball && Math.random() < 0.55) {
        this.particles.push({
          x: ball.x + (Math.random() - 0.5) * 6,
          y: ball.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 50,
          vy: (Math.random() - 0.5) * 50 - 20,
          size: 2.5 + Math.random() * 2.5,
          rotation: Math.random() * Math.PI * 2,
          vRot: 4,
          life: 0.25,
          maxLife: 0.25,
          color: Math.random() > 0.4 ? '#fb923c' : '#fde047',
          shape: 'spark',
          gravity: -40,
        });
      }

      const travel = Math.hypot(ball.vx * dt, ball.vy * dt);
      const subSteps = Math.max(1, Math.ceil(travel / (ball.radius * 0.45)));
      const subDt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Left wall
        if (ball.x - ball.radius < WALL_SIZE) {
          ball.x = WALL_SIZE + ball.radius;
          ball.vx = Math.abs(ball.vx);
          soundEngine.playWallHit();
        }
        // Right wall
        if (ball.x + ball.radius > ARENA_WIDTH - WALL_SIZE) {
          ball.x = ARENA_WIDTH - WALL_SIZE - ball.radius;
          ball.vx = -Math.abs(ball.vx);
          soundEngine.playWallHit();
        }
        // Top wall
        if (ball.y - ball.radius < WALL_SIZE) {
          ball.y = WALL_SIZE + ball.radius;
          ball.vy = Math.abs(ball.vy);
          soundEngine.playWallHit();
        }

        // Paddle collision (only when moving downward)
        if (
          ball.vy > 0 &&
          ball.y + ball.radius >= this.paddle.y &&
          ball.y - ball.radius <= this.paddle.y + this.paddle.height &&
          ball.x + ball.radius >= this.paddle.x &&
          ball.x - ball.radius <= this.paddle.x + this.paddle.width
        ) {
          const hitPos =
            (ball.x - (this.paddle.x + this.paddle.width * 0.5)) / (this.paddle.width * 0.5);
          const clampedHit = Math.max(-1, Math.min(1, hitPos));
          const maxBounceAngle = Math.PI * 0.37; // ~66 degrees
          const spin = Math.max(-0.14, Math.min(0.14, this.paddle.vx / 2800));
          const angle = Math.max(-maxBounceAngle, Math.min(maxBounceAngle, clampedHit * maxBounceAngle + spin));

          // Gently ramp ball speed in progressive mode during long rallies
          if (this.speedMode === 'progressive') {
            ball.speed = Math.min(this.getTargetBallSpeed() + 95, ball.speed + 3.5);
          }

          ball.vx = Math.sin(angle) * ball.speed;
          ball.vy = -Math.cos(angle) * ball.speed;
          ball.y = this.paddle.y - ball.radius - 0.5;
          this.paddle.hitRecoil = 3.5;
          this.comboCounter = 0;
          soundEngine.playPaddleHit(this.themeId);
          this.spawnSparks(ball.x, this.paddle.y, '#fcd34d', 5);
        }

        // Brick collisions
        this.resolveBallBrickCollision(ball);
      }

      // Check bottom fall-out
      if (ball.y - ball.radius <= ARENA_HEIGHT + 16) {
        survivingBalls.push(ball);
      }
    }

    this.balls = survivingBalls;

    // All balls lost -> lose 1 life
    if (this.balls.length === 0) {
      this.lives -= 1;
      soundEngine.playLifeLost();
      this.shakeMagnitude = 7;

      // Clear temporary negative/active buffs when losing a life (preserve permanent mythic laser if equipped)
      this.activeTimers.expand = 0;
      this.activeTimers.fireball = 0;
      if (this.activeTimers.laser < 900) {
        this.activeTimers.laser = 0;
        this.paddle.laserActive = false;
      }
      this.paddle.targetWidth = this.paddle.baseWidth;
      this.capsules = [];
      this.lasers = [];

      if (this.lives <= 0) {
        this.lives = 0;
        this.gameState = 'GAME_OVER';
      } else {
        this.spawnDockedBalls(1);
      }
      this.emitHud();
    }
  }

  private resolveBallBrickCollision(ball: Ball) {
    for (let i = 0; i < this.bricks.length; i++) {
      const brick = this.bricks[i];
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq <= ball.radius * ball.radius) {
        const isSteel = brick.kind === 'steel';
        const shouldBounce = isSteel || !ball.fireball;

        if (shouldBounce) {
          const overlapLeft = ball.x + ball.radius - brick.x;
          const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
          const overlapTop = ball.y + ball.radius - brick.y;
          const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);
          const minX = Math.min(overlapLeft, overlapRight);
          const minY = Math.min(overlapTop, overlapBottom);

          if (minX < minY) {
            ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
            ball.x += overlapLeft < overlapRight ? -minX - 0.5 : minX + 0.5;
          } else {
            ball.vy = overlapTop < overlapBottom ? -Math.abs(ball.vy) : Math.abs(ball.vy);
            ball.y += overlapTop < overlapBottom ? -minY - 0.5 : minY + 0.5;
          }

          // Guard against horizontal lock
          const minVy = ball.speed * 0.24;
          if (Math.abs(ball.vy) < minVy) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * minVy;
            const remainingVx = Math.sqrt(Math.max(1, ball.speed * ball.speed - ball.vy * ball.vy));
            ball.vx = (ball.vx >= 0 ? 1 : -1) * remainingVx;
          }
        }

        this.damageBrick(brick, ball.fireball ? 3 : 1, closestX, closestY, false);
        // If bouncing, only resolve one brick per substep
        if (shouldBounce) break;
      }
    }
  }

  private damageBrick(
    brick: Brick,
    rawDamage: number,
    impactX: number,
    impactY: number,
    fromExplosion: boolean,
  ) {
    if (!this.bricks.includes(brick)) return;

    if (brick.kind === 'steel') {
      if (this.modifiers.steelBreaker) {
        const sIdx = this.bricks.indexOf(brick);
        if (sIdx !== -1) this.bricks.splice(sIdx, 1);
        soundEngine.playExplosion();
        this.shakeMagnitude = 6;
        this.spawnBrickDebris(brick);
        this.spawnSparks(impactX, impactY, '#fde047', 14);
        this.awardCoins(
          this.modifiers.coinPerHit + 15,
          brick.x + brick.width * 0.5,
          brick.y + brick.height * 0.5,
        );
        return;
      }
      brick.hitFlash = 0.65;
      soundEngine.playSteelClang();
      this.spawnSparks(impactX, impactY, '#e2e8f0', 7);
      return;
    }

    // Apply armored double-damage modifier if equipped
    let damage = rawDamage;
    if (
      (brick.kind === 'armored2' || brick.kind === 'armored3') &&
      damage === 1 &&
      this.modifiers.armoredDoubleHitChance > 0 &&
      Math.random() < this.modifiers.armoredDoubleHitChance
    ) {
      damage = 2;
    }

    brick.hp -= damage;
    brick.hitFlash = 1;

    // Award Coin on EVERY brick hit (+10 Coin base + equipped Coin perks)
    const earned = this.modifiers.coinPerHit;
    this.awardCoins(earned, brick.x + brick.width * 0.5, brick.y + brick.height * 0.5);

    this.comboCounter += 1;
    this.comboResetTimer = 1.6;

    if (brick.hp > 0) {
      soundEngine.playArmoredHit();
      this.spawnSparks(impactX, impactY, '#fde68a', 6);
      return;
    }

    // Destroy brick
    const idx = this.bricks.indexOf(brick);
    if (idx !== -1) this.bricks.splice(idx, 1);

    const cx = brick.x + brick.width * 0.5;
    const cy = brick.y + brick.height * 0.5;
    this.spawnBrickDebris(brick);

    if (brick.kind === 'tnt') {
      this.triggerTntExplosion(brick);
    } else {
      if (!fromExplosion) {
        soundEngine.playBrickBreak(this.themeId, this.comboCounter);
      }
      this.maybeSpawnPowerUp(cx, cy);

      // Inventory Epic/Mythic chain splash perk
      if (
        !fromExplosion &&
        this.modifiers.chainSplashChance > 0 &&
        Math.random() < this.modifiers.chainSplashChance
      ) {
        const neighbor = this.bricks.find(
          (other) =>
            other.kind !== 'steel' &&
            Math.abs(other.row - brick.row) <= 1 &&
            Math.abs(other.col - brick.col) <= 1,
        );
        if (neighbor) {
          this.shockwaves.push({
            x: cx,
            y: cy,
            radius: 10,
            maxRadius: 56,
            life: 0.25,
            maxLife: 0.25,
            color: '#c084fc',
          });
          this.damageBrick(
            neighbor,
            1,
            neighbor.x + neighbor.width * 0.5,
            neighbor.y + neighbor.height * 0.5,
            true,
          );
        }
      }
    }
  }

  private triggerTntExplosion(source: Brick) {
    const cx = source.x + source.width * 0.5;
    const cy = source.y + source.height * 0.5;

    soundEngine.playExplosion();
    this.shakeMagnitude = 11;

    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 12,
      maxRadius: 135,
      life: 0.42,
      maxLife: 0.42,
      color: '#fb923c',
    });

    // Blast sparks & smoke
    this.spawnSparks(cx, cy, '#fdba74', 22);
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 10 + Math.random() * 12,
        rotation: 0,
        vRot: 0,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: 'rgba(120, 113, 108, 0.55)',
        shape: 'smoke',
        gravity: -35,
      });
    }

    // Damage all neighbors in a 3x3 grid around the TNT brick
    const neighbors = this.bricks.filter(
      (b) =>
        b.kind !== 'steel' &&
        Math.abs(b.row - source.row) <= 1 &&
        Math.abs(b.col - source.col) <= 1,
    );

    for (const target of neighbors) {
      this.damageBrick(
        target,
        3,
        target.x + target.width * 0.5,
        target.y + target.height * 0.5,
        true,
      );
    }
  }

  private awardCoins(amount: number, x: number, y: number) {
    this.levelCoins += amount;
    this.totalWalletCoins += amount;
    if (this.totalWalletCoins > this.highCoins) {
      this.highCoins = this.totalWalletCoins;
    }

    this.floatingRewards.push({
      id: this.nextId++,
      x,
      y,
      vy: -56,
      text: `+${amount}`,
      life: 0.85,
      maxLife: 0.85,
      isCoin: true,
      color: '#fde047',
    });

    // Spawn 1-2 tiny glinting gold coin particles
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -95 - Math.random() * 65,
      size: 4.5,
      rotation: Math.random() * Math.PI,
      vRot: 8,
      life: 0.55,
      maxLife: 0.55,
      color: '#f59e0b',
      shape: 'coin',
      gravity: 340,
    });

    this.callbacks.onCoinsEarned(amount);
    this.emitHud();
  }

  private maybeSpawnPowerUp(x: number, y: number) {
    const dropChance = 0.21 + this.modifiers.powerUpDropBonus;
    if (Math.random() > dropChance) return;

    const r = Math.random();
    let type: PowerUpType = 'expand';
    if (r < 0.28) type = 'expand';
    else if (r < 0.54) type = 'multiball';
    else if (r < 0.74) type = 'fireball';
    else if (r < 0.92) type = 'laser';
    else type = 'life';

    this.capsules.push({
      id: this.nextId++,
      x: x - 28,
      y: y - 10,
      width: 56,
      height: 20,
      vy: 155 * this.modifiers.capsuleFallMultiplier,
      type,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private updateCapsules(dt: number) {
    const kept: PowerUpCapsule[] = [];

    for (const cap of this.capsules) {
      cap.y += cap.vy * dt;

      // Magnetic capsule pull toward paddle when Magnet perk is equipped
      if (this.modifiers.capsuleMagnet && cap.y > ARENA_HEIGHT * 0.35) {
        const paddleCenter = this.paddle.x + this.paddle.width * 0.5;
        const capCenter = cap.x + cap.width * 0.5;
        const dx = paddleCenter - capCenter;
        cap.x += Math.sign(dx) * Math.min(Math.abs(dx), 290 * dt);
      }

      // Catch check with paddle
      const caught =
        cap.x + cap.width >= this.paddle.x &&
        cap.x <= this.paddle.x + this.paddle.width &&
        cap.y + cap.height >= this.paddle.y &&
        cap.y <= this.paddle.y + this.paddle.height;

      if (caught) {
        this.applyPowerUp(cap.type);
        continue;
      }

      if (cap.y < ARENA_HEIGHT + 24) {
        kept.push(cap);
      }
    }

    this.capsules = kept;
  }

  private applyPowerUp(type: PowerUpType) {
    soundEngine.playPowerUp();
    const durMult = this.modifiers.powerUpDurationMultiplier;
    const cx = this.paddle.x + this.paddle.width * 0.5;
    const cy = this.paddle.y - 16;

    switch (type) {
      case 'expand': {
        this.activeTimers.expand = 14 * durMult;
        this.paddle.targetWidth = Math.min(260, this.paddle.baseWidth * 1.42);
        this.spawnLabel(cx, cy, 'GENİŞ RAKET!', '#4ade80');
        break;
      }
      case 'multiball': {
        const source = this.balls[0];
        if (source) {
          const speed = this.getTargetBallSpeed();
          const angles = [-0.42, 0.42];
          for (const a of angles) {
            if (this.balls.length >= 6) break;
            this.balls.push({
              id: this.nextId++,
              x: source.x,
              y: source.y,
              vx: Math.sin(a) * speed,
              vy: -Math.cos(a) * speed,
              radius: BALL_RADIUS * this.modifiers.ballSizeMultiplier,
              speed,
              stuckToPaddle: false,
              stuckOffset: 0,
              fireball: this.activeTimers.fireball > 0,
              trail: [],
            });
          }
        }
        this.spawnLabel(cx, cy, '3x ÇOKLU TOP!', '#60a5fa');
        break;
      }
      case 'fireball': {
        this.activeTimers.fireball = 10 * durMult;
        for (const b of this.balls) b.fireball = true;
        this.spawnLabel(cx, cy, 'ATEŞ TOPU!', '#fb923c');
        break;
      }
      case 'laser': {
        if (this.activeTimers.laser < 900) {
          this.activeTimers.laser = 12 * durMult;
        }
        this.paddle.laserActive = true;
        this.spawnLabel(cx, cy, 'LAZER AKTİF!', '#f87171');
        break;
      }
      case 'life': {
        this.lives = Math.min(6, this.lives + 1);
        this.spawnLabel(cx, cy, '+1 EKSTRA HAK!', '#fcd34d');
        break;
      }
    }

    this.emitHud();
  }

  private fireLasers() {
    this.paddle.laserCooldown = 0.28 * this.modifiers.laserCooldownMultiplier;
    soundEngine.playLaser();
    this.lasers.push(
      {
        id: this.nextId++,
        x: this.paddle.x + 15,
        y: this.paddle.y - 16,
        vy: -760,
        width: 4,
        height: 18,
      },
      {
        id: this.nextId++,
        x: this.paddle.x + this.paddle.width - 15,
        y: this.paddle.y - 16,
        vy: -760,
        width: 4,
        height: 18,
      },
    );
  }

  private updateLasers(dt: number) {
    const kept: LaserBolt[] = [];

    for (const laser of this.lasers) {
      laser.y += laser.vy * dt;
      if (laser.y + laser.height < WALL_SIZE) continue;

      let hit = false;
      for (const brick of this.bricks) {
        if (
          laser.x + laser.width * 0.5 >= brick.x &&
          laser.x - laser.width * 0.5 <= brick.x + brick.width &&
          laser.y <= brick.y + brick.height &&
          laser.y + laser.height >= brick.y
        ) {
          this.damageBrick(brick, 1, laser.x, brick.y + brick.height, false);
          hit = true;
          break;
        }
      }

      if (!hit) kept.push(laser);
    }

    this.lasers = kept;
  }

  private spawnBrickDebris(brick: Brick) {
    const theme = THEMES[this.themeId];
    const pal =
      brick.kind === 'armored2'
        ? theme.armored2
        : brick.kind === 'armored3'
          ? theme.armored3
          : brick.kind === 'tnt'
            ? theme.tnt
            : theme.standardPalette[brick.colorIndex % theme.standardPalette.length];

    const cx = brick.x + brick.width * 0.5;
    const cy = brick.y + brick.height * 0.5;

    for (let i = 0; i < 9; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * brick.width * 0.7,
        y: cy + (Math.random() - 0.5) * brick.height * 0.6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: i % 2 === 0 ? pal.base : pal.light,
        secondaryColor: pal.dark,
        shape: 'shard',
        gravity: 440,
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 2.5,
        rotation: ang,
        vRot: 0,
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        color,
        shape: 'spark',
        gravity: 220,
      });
    }
  }

  private spawnLabel(x: number, y: number, text: string, color: string) {
    this.floatingRewards.push({
      id: this.nextId++,
      x,
      y,
      vy: -44,
      text,
      life: 1.15,
      maxLife: 1.15,
      isCoin: false,
      color,
    });
  }

  private triggerLevelVictory() {
    soundEngine.playVictory();
    this.callbacks.onLevelCleared(this.levelIndex);

    // Golden coin celebration shower
    for (let i = 0; i < 42; i++) {
      this.particles.push({
        x: 120 + Math.random() * (ARENA_WIDTH - 240),
        y: 80 + Math.random() * 140,
        vx: (Math.random() - 0.5) * 240,
        vy: -120 - Math.random() * 180,
        size: 5 + Math.random() * 3.5,
        rotation: Math.random() * Math.PI * 2,
        vRot: 6 + Math.random() * 8,
        life: 1.6 + Math.random() * 0.8,
        maxLife: 2.4,
        color: '#f59e0b',
        shape: 'coin',
        gravity: 320,
      });
    }

    this.gameState = this.levelIndex + 1 >= LEVELS.length ? 'GAME_WON' : 'LEVEL_WON';
    this.emitHud();
  }

  private updateParticles(dt: number) {
    const kept: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      kept.push(p);
    }
    this.particles = kept;
  }

  private updateShockwaves(dt: number) {
    const kept: Shockwave[] = [];
    for (const sw of this.shockwaves) {
      sw.life -= dt;
      if (sw.life <= 0) continue;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * progress;
      kept.push(sw);
    }
    this.shockwaves = kept;
  }

  private updateFloatingRewards(dt: number) {
    const kept: FloatingReward[] = [];
    for (const r of this.floatingRewards) {
      r.life -= dt;
      if (r.life <= 0) continue;
      r.y += r.vy * dt;
      kept.push(r);
    }
    this.floatingRewards = kept;
  }

  private countBreakableBricks(): number {
    let count = 0;
    for (const b of this.bricks) {
      if (b.kind !== 'steel') count++;
    }
    return count;
  }

  private draw() {
    const shakeX = this.shakeMagnitude > 0 ? (Math.random() - 0.5) * this.shakeMagnitude : 0;
    const shakeY = this.shakeMagnitude > 0 ? (Math.random() - 0.5) * this.shakeMagnitude : 0;

    this.renderer.render(this.ctx, {
      themeId: this.themeId,
      bricks: this.bricks,
      balls: this.balls,
      paddle: this.paddle,
      capsules: this.capsules,
      lasers: this.lasers,
      particles: this.particles,
      shockwaves: this.shockwaves,
      floatingRewards: this.floatingRewards,
      shakeX,
      shakeY,
      time: this.elapsed,
      ballStuck:
        this.gameState === 'PLAYING' && this.balls.some((b) => b.stuckToPaddle),
    });
  }

  private emitHud() {
    const level = LEVELS[this.levelIndex];
    this.callbacks.onHudUpdate({
      gameState: this.gameState,
      levelIndex: this.levelIndex,
      levelName: level.name,
      levelRows: level.rows,
      coins: this.totalWalletCoins,
      levelCoins: this.levelCoins,
      highCoins: this.highCoins,
      lives: this.lives,
      maxLivesBase: this.modifiers.startingLives,
      bricksRemaining: this.countBreakableBricks(),
      totalBreakableBricks: this.totalBreakableBricks,
      activeTimers: { ...this.activeTimers },
      ballStuck: this.balls.some((b) => b.stuckToPaddle),
    });
  }
}
