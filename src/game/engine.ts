import { LEVELS, parseCell } from './levels';
import { POWER_BY_ID } from './market';
import { ARENA_HEIGHT, ARENA_WIDTH, GameRenderer, SAFETY_WALL_Y, WALL_SIZE } from './renderer';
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
  SlotSkillState,
  SpeedMode,
  ThemeId,
  YellowLaserBeam,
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
  private suspended = false;
  private lastTimestamp = 0;
  private elapsed = 0;
  private isCompactDevice = false;

  private gameState: GameState = 'TITLE';
  private themeId: ThemeId = 'metal';
  private speedMode: SpeedMode = 'progressive';
  private modifiers: EquippedModifiers;
  private equippedIds: string[] = [];

  private levelIndex = 0;
  private totalWalletCoins = 0;
  private levelCoins = 0;
  private highCoins = 0;
  private pendingCoinDelta = 0;
  private lives = 3;
  private comboCounter = 0;
  private comboResetTimer = 0;

  private bricks: Brick[] = [];
  private bricksVersion = 1;
  private balls: Ball[] = [];
  private paddle: Paddle;
  private capsules: PowerUpCapsule[] = [];
  private lasers: LaserBolt[] = [];
  private yellowBeam: YellowLaserBeam | null = null;
  private yellowBeamTickCooldown = 0;
  private yellowOverdriveTimer = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingRewards: FloatingReward[] = [];
  private activeTimers: ActiveTimers = {
    expand: 0,
    fireball: 0,
    laser: 0,
    safetyWall: 0,
    slowball: 0,
    coin2x: 0,
  };
  private safetyWallCooldown = 0;
  private pendingStartSafetyWall = false;
  private slotSkills: SlotSkillState[] = [];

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
    initialEquippedIds: string[],
    callbacks: EngineCallbacks,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) {
      throw new Error('2D Canvas context oluşturulamadı');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.totalWalletCoins = initialCoins;
    this.highCoins = initialHighCoins;
    this.modifiers = initialModifiers;
    this.equippedIds = [...initialEquippedIds];
    this.syncSlotSkills();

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
    this.emitHud(true);
  }

  private get maxParticles(): number {
    return this.isCompactDevice ? 68 : 135;
  }

  public setupCanvasDpr() {
    const isTouchOrSmall =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 820 || (navigator.maxTouchPoints || 0) > 0);
    this.isCompactDevice = isTouchOrSmall;

    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const maxDpr = isTouchOrSmall ? 1.45 : 1.85;

    // Match backing resolution to actual displayed CSS canvas size to save massive GPU fillrate on phones
    const rect = this.canvas.getBoundingClientRect();
    let targetDpr = Math.min(rawDpr, maxDpr);
    if (rect.width > 40) {
      const displayScale = (rect.width * Math.min(rawDpr, maxDpr)) / ARENA_WIDTH;
      targetDpr = Math.max(0.85, Math.min(maxDpr, displayScale));
    }

    const targetW = Math.round(ARENA_WIDTH * targetDpr);
    const targetH = Math.round(ARENA_HEIGHT * targetDpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(targetW / ARENA_WIDTH, 0, 0, targetH / ARENA_HEIGHT, 0, 0);
    this.renderer.setRenderScale(targetDpr);
    this.draw();
  }

  public startLoop() {
    if (this.rafId !== null || this.suspended) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.suspended) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setSuspended(suspended: boolean) {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) {
      this.flushPendingCoins();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    } else {
      this.lastTimestamp = performance.now();
      this.draw();
      this.startLoop();
    }
  }

  public destroy() {
    this.flushPendingCoins();
    this.suspended = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setTheme(themeId: ThemeId) {
    if (this.themeId === themeId) return;
    this.themeId = themeId;
    this.bricksVersion++;
    this.draw();
  }

  public setSpeedMode(mode: SpeedMode) {
    this.speedMode = mode;
    this.refreshBallSpeeds();
  }

  private refreshBallSpeeds() {
    const targetSpeed = this.getTargetBallSpeed();
    for (let i = 0; i < this.balls.length; i++) {
      const ball = this.balls[i];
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
  }

  public updateModifiers(modifiers: EquippedModifiers, equippedIds: string[]) {
    this.modifiers = modifiers;
    this.equippedIds = [...equippedIds];
    this.syncSlotSkills();

    const newBase = Math.round(BASE_PADDLE_WIDTH * modifiers.paddleWidthMultiplier);
    this.paddle.baseWidth = newBase;
    this.paddle.targetWidth = this.activeTimers.expand > 0 ? Math.min(265, newBase * 1.42) : newBase;
    const nextRadius = BALL_RADIUS * modifiers.ballSizeMultiplier;
    for (let i = 0; i < this.balls.length; i++) {
      this.balls[i].radius = nextRadius;
    }
    if (this.gameState === 'TITLE') {
      this.lives = modifiers.startingLives;
    }
    this.emitHud(true);
    this.draw();
  }

  private syncSlotSkills() {
    const prevById = new Map(this.slotSkills.map((s) => [s.powerId, s]));
    this.slotSkills = this.equippedIds.map((powerId) => {
      const prev = prevById.get(powerId);
      if (prev) return prev;
      return {
        powerId,
        cooldown: 0,
        maxCooldown: 14,
        activeRemaining: 0,
      };
    });
  }

  public startLevel(levelIndex: number) {
    this.flushPendingCoins();
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.buildLevel(this.levelIndex, true);
    this.gameState = 'PLAYING';
    this.emitHud(true);
    this.draw();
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
      this.flushPendingCoins();
      this.gameState = 'PAUSED';
      this.emitHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public pauseForModal() {
    this.flushPendingCoins();
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.emitHud(true);
    }
  }

  public resumeFromModal() {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public returnToTitle() {
    this.flushPendingCoins();
    this.gameState = 'TITLE';
    this.buildLevel(this.levelIndex, false);
    this.emitHud(true);
    this.draw();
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

  public activateSafetyWallSkill() {
    if (this.gameState !== 'PLAYING') return;
    if (!this.modifiers.safetyWallSkill) return;
    if (this.activeTimers.safetyWall > 0 || this.safetyWallCooldown > 0) return;

    this.activeTimers.safetyWall = 10;
    this.pendingStartSafetyWall = false;
    const wallSlot = this.slotSkills.find((s) => s.powerId === 'godly_safety_wall');
    if (wallSlot) {
      wallSlot.activeRemaining = 10;
      wallSlot.maxCooldown = 14;
    }
    soundEngine.playPowerUp();
    this.spawnLabel(
      ARENA_WIDTH * 0.5,
      SAFETY_WALL_Y - 26,
      '10 SN KORUMA DUVARI AKTİF!',
      '#22d3ee',
    );
    this.emitHud(true);
  }

  /**
   * Side Power Bar ("Yanda Güç Kullanma"): Actively trigger any equipped power in slot 0..4!
   */
  public triggerEquippedPower(slotIndex: number) {
    if (this.gameState !== 'PLAYING') return;
    const slot = this.slotSkills[slotIndex];
    if (!slot || slot.cooldown > 0 || slot.activeRemaining > 0) return;

    const power = POWER_BY_ID[slot.powerId];
    if (!power) return;

    const e = power.effect;
    const durMult = this.modifiers.powerUpDurationMultiplier;
    const cx = this.paddle.x + this.paddle.width * 0.5;
    const cy = this.paddle.y - 22;

    soundEngine.playPowerUp();

    if (power.id === 'godly_safety_wall' || e.safetyWallSkill || e.startSafetyWallSeconds) {
      this.activeTimers.safetyWall = 10;
      this.pendingStartSafetyWall = false;
      slot.activeRemaining = 10;
      slot.maxCooldown = 14;
      this.spawnLabel(ARENA_WIDTH * 0.5, SAFETY_WALL_Y - 26, '10 SN KORUMA DUVARI!', '#22d3ee');
    } else if (power.id === 'godly_yellow_laser' || e.yellowDirectLaser) {
      this.yellowOverdriveTimer = 8;
      slot.activeRemaining = 8;
      slot.maxCooldown = 12;
      this.spawnLabel(cx, cy, 'SARI LAZER SÜPER GÜÇ!', '#fde047');
    } else if (power.id === 'godly_ten_lives' || e.minStartingLives) {
      this.strikeRandomBricks(4, '#22d3ee');
      slot.maxCooldown = 14;
      slot.cooldown = 14;
      this.spawnLabel(cx, cy, 'İLAHİ ŞOK DALGASI!', '#22d3ee');
    } else if (e.startLaserSeconds || e.autoLaser || e.laserFireRateBonus) {
      const dur = Math.round(10 * durMult);
      if (this.activeTimers.laser < 900) {
        this.activeTimers.laser = Math.max(this.activeTimers.laser, dur);
      }
      this.paddle.laserActive = true;
      this.fireLasers();
      slot.activeRemaining = dur;
      slot.maxCooldown = 14;
      this.spawnLabel(cx, cy, 'LAZER AKTİF!', '#f87171');
    } else if (e.startFireballSeconds) {
      const dur = Math.round(10 * durMult);
      this.activeTimers.fireball = Math.max(this.activeTimers.fireball, dur);
      for (let i = 0; i < this.balls.length; i++) this.balls[i].fireball = true;
      slot.activeRemaining = dur;
      slot.maxCooldown = 15;
      this.spawnLabel(cx, cy, 'ATEŞ TOPU AKTİF!', '#fb923c');
    } else if (e.startingBalls && e.startingBalls > 1) {
      this.spawnExtraBallsFromPrimary(2);
      slot.maxCooldown = 16;
      slot.cooldown = 16;
      this.spawnLabel(cx, cy, 'ÇOKLU TOP!', '#60a5fa');
    } else if (e.paddleWidthBonus) {
      const dur = Math.round(11 * durMult);
      this.activeTimers.expand = Math.max(this.activeTimers.expand, dur);
      this.paddle.targetWidth = Math.min(265, this.paddle.baseWidth * 1.42);
      slot.activeRemaining = dur;
      slot.maxCooldown = 14;
      this.spawnLabel(cx, cy, 'SÜPER GENİŞ RAKET!', '#4ade80');
    } else if (e.coinBonusPerHit) {
      const dur = 8;
      this.activeTimers.coin2x = Math.max(this.activeTimers.coin2x, dur);
      slot.activeRemaining = dur;
      slot.maxCooldown = 16;
      this.spawnLabel(cx, cy, '2x COİN PATLAMASI!', '#fde047');
    } else {
      // Shock / Steel / Armor / Ball Size / Magnet / Extra Life active burst
      this.strikeRandomBricks(3, '#c084fc');
      slot.maxCooldown = 14;
      slot.cooldown = 14;
      this.spawnLabel(cx, cy, `${power.name.toUpperCase()}!`, '#e2e8f0');
    }

    this.emitHud(true);
  }

  private strikeRandomBricks(count: number, color: string) {
    const targets: Brick[] = [];
    for (let i = 0; i < this.bricks.length; i++) {
      if (this.bricks[i].kind !== 'steel' || this.modifiers.steelBreaker) {
        targets.push(this.bricks[i]);
      }
    }
    if (targets.length === 0) return;

    // Fisher-Yates partial pick
    const hits = Math.min(count, targets.length);
    for (let i = 0; i < hits; i++) {
      const pick = i + Math.floor(Math.random() * (targets.length - i));
      const tmp = targets[i];
      targets[i] = targets[pick];
      targets[pick] = tmp;

      const b = targets[i];
      const bx = b.x + b.width * 0.5;
      const by = b.y + b.height * 0.5;
      this.pushShockwave({
        x: bx,
        y: by,
        radius: 8,
        maxRadius: 64,
        life: 0.3,
        maxLife: 0.3,
        color,
      });
      this.spawnSparks(bx, by, color, 8);
      this.damageBrick(b, 2, bx, by, false);
    }
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 5);
  }

  private spawnExtraBallsFromPrimary(addCount: number) {
    const source = this.balls.find((b) => !b.stuckToPaddle) || this.balls[0];
    if (!source) return;
    const speed = this.getTargetBallSpeed();
    const angles = addCount === 1 ? [0.32] : [-0.4, 0.4];
    for (let i = 0; i < angles.length; i++) {
      if (this.balls.length >= 6) break;
      const a = angles[i];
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

      if (this.pendingStartSafetyWall && this.modifiers.startSafetyWallSeconds > 0) {
        this.pendingStartSafetyWall = false;
        this.activeTimers.safetyWall = this.modifiers.startSafetyWallSeconds;
        const wallSlot = this.slotSkills.find((s) => s.powerId === 'godly_safety_wall');
        if (wallSlot) wallSlot.activeRemaining = this.modifiers.startSafetyWallSeconds;
        this.spawnLabel(
          ARENA_WIDTH * 0.5,
          SAFETY_WALL_Y - 26,
          `${this.modifiers.startSafetyWallSeconds} SN KORUMA DUVARI!`,
          '#22d3ee',
        );
      }

      soundEngine.playPaddleHit(this.themeId);
      this.emitHud(true);
      return;
    }

    if (this.paddle.laserActive && this.paddle.laserCooldown <= 0) {
      this.fireLasers();
    }
    if (this.modifiers.yellowDirectLaser) {
      this.yellowBeamTickCooldown = Math.min(this.yellowBeamTickCooldown, 0.03);
    }
  }

  private getTargetBallSpeed(): number {
    const base =
      this.speedMode === 'fixed' ? BASE_BALL_SPEED : BASE_BALL_SPEED + this.levelIndex * 24;
    return this.activeTimers.slowball > 0 ? base * 0.72 : base;
  }

  private buildLevel(idx: number, applyStartBuffs: boolean) {
    const level = LEVELS[idx];
    this.bricks = [];
    this.capsules = [];
    this.lasers = [];
    this.yellowBeam = null;
    this.yellowBeamTickCooldown = 0;
    this.yellowOverdriveTimer = 0;
    this.particles = [];
    this.shockwaves = [];
    this.floatingRewards = [];
    this.levelCoins = 0;
    this.comboCounter = 0;
    this.comboResetTimer = 0;
    this.lives = this.modifiers.startingLives;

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
      safetyWall: 0,
      slowball: 0,
      coin2x: 0,
    };
    this.safetyWallCooldown = 0;
    this.pendingStartSafetyWall = applyStartBuffs && this.modifiers.startSafetyWallSeconds > 0;
    this.paddle.laserActive = this.activeTimers.laser > 0;

    // Reset slot skill cooldowns cleanly at start of level
    for (let i = 0; i < this.slotSkills.length; i++) {
      this.slotSkills[i].cooldown = 0;
      this.slotSkills[i].activeRemaining = 0;
    }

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
    this.bricksVersion++;
    this.spawnDockedBalls(applyStartBuffs ? this.modifiers.startingBalls : 1);
  }

  private spawnDockedBalls(count: number) {
    this.balls = [];
    const speed = this.getTargetBallSpeed();
    const radius = BALL_RADIUS * this.modifiers.ballSizeMultiplier;
    const offsets = count === 1 ? [0] : count === 2 ? [-18, 18] : [-26, 0, 26];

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

    if (this.shakeMagnitude > 0.1) {
      this.shakeMagnitude *= Math.pow(0.015, dt);
    } else {
      this.shakeMagnitude = 0;
    }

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

    if (Math.abs(this.paddle.width - this.paddle.targetWidth) > 0.5) {
      const center = this.paddle.x + this.paddle.width * 0.5;
      this.paddle.width += (this.paddle.targetWidth - this.paddle.width) * Math.min(1, dt * 10);
      this.paddle.x = this.clampPaddleX(center - this.paddle.width * 0.5);
    }

    if (this.paddle.hitRecoil > 0.05) {
      this.paddle.hitRecoil *= Math.pow(0.001, dt);
    } else {
      this.paddle.hitRecoil = 0;
    }

    // Laser cooldown & auto-fire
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

    this.updateTimers(dt);

    // Brick flash decay
    for (let i = 0; i < this.bricks.length; i++) {
      if (this.bricks[i].hitFlash > 0) {
        this.bricks[i].hitFlash = Math.max(0, this.bricks[i].hitFlash - dt * 5);
      }
    }

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCounter = 0;
    }

    this.updateBalls(dt);
    this.updateLasers(dt);
    this.updateYellowLaser(dt);
    this.updateCapsules(dt);

    if (this.countBreakableBricks() === 0) {
      this.triggerLevelVictory();
      return;
    }

    // Throttled HUD + coin delta flush (~7Hz) eliminates React/localStorage lag!
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.14) {
      this.hudSyncAccum = 0;
      this.flushPendingCoins();
      this.emitHud(false);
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
        for (let i = 0; i < this.balls.length; i++) this.balls[i].fireball = false;
      }
    }

    if (this.activeTimers.laser > 0 && this.activeTimers.laser < 900) {
      this.activeTimers.laser = Math.max(0, this.activeTimers.laser - dt);
      if (this.activeTimers.laser === 0) {
        this.paddle.laserActive = false;
      }
    }

    if (this.activeTimers.slowball > 0) {
      this.activeTimers.slowball = Math.max(0, this.activeTimers.slowball - dt);
      if (this.activeTimers.slowball === 0) {
        this.refreshBallSpeeds();
      }
    }

    if (this.activeTimers.coin2x > 0) {
      this.activeTimers.coin2x = Math.max(0, this.activeTimers.coin2x - dt);
    }

    if (this.yellowOverdriveTimer > 0) {
      this.yellowOverdriveTimer = Math.max(0, this.yellowOverdriveTimer - dt);
    }

    if (this.activeTimers.safetyWall > 0) {
      this.activeTimers.safetyWall = Math.max(0, this.activeTimers.safetyWall - dt);
      if (this.activeTimers.safetyWall === 0 && this.modifiers.safetyWallSkill) {
        this.safetyWallCooldown = 14;
      }
    } else if (this.safetyWallCooldown > 0) {
      this.safetyWallCooldown = Math.max(0, this.safetyWallCooldown - dt);
    }

    // Update Side Power Bar slot active durations & cooldowns
    for (let i = 0; i < this.slotSkills.length; i++) {
      const slot = this.slotSkills[i];
      if (slot.activeRemaining > 0) {
        slot.activeRemaining = Math.max(0, slot.activeRemaining - dt);
        if (slot.activeRemaining === 0) {
          slot.cooldown = slot.maxCooldown;
        }
      } else if (slot.cooldown > 0) {
        slot.cooldown = Math.max(0, slot.cooldown - dt);
      }
    }
  }

  private updateYellowLaser(dt: number) {
    if (!this.modifiers.yellowDirectLaser) {
      this.yellowBeam = null;
      return;
    }

    const allStuck = this.balls.length > 0 && this.balls.every((b) => b.stuckToPaddle);
    if (allStuck) {
      this.yellowBeam = null;
      return;
    }

    const beamX = this.paddle.x + this.paddle.width * 0.5;
    const bottomY = this.paddle.y - 10;

    let targetBrick: Brick | null = null;
    let lowestBottom = WALL_SIZE;

    for (let i = 0; i < this.bricks.length; i++) {
      const brick = this.bricks[i];
      const bBottom = brick.y + brick.height;
      if (
        bBottom <= bottomY &&
        beamX >= brick.x - 4 &&
        beamX <= brick.x + brick.width + 4 &&
        bBottom > lowestBottom
      ) {
        lowestBottom = bBottom;
        targetBrick = brick;
      }
    }

    const topY = targetBrick ? targetBrick.y + targetBrick.height : WALL_SIZE;

    if (this.yellowBeamTickCooldown > 0) {
      this.yellowBeamTickCooldown -= dt;
    }

    const rateScale = this.yellowOverdriveTimer > 0 ? 0.52 : 1;
    let pulseIntensity = this.yellowOverdriveTimer > 0 ? 0.55 : 0.25;
    if (this.yellowBeamTickCooldown <= 0) {
      this.yellowBeamTickCooldown = 0.22 * this.modifiers.laserCooldownMultiplier * rateScale;
      pulseIntensity = 1.0;

      if (targetBrick) {
        soundEngine.playYellowLaserBeam();
        this.spawnSparks(beamX, topY, '#fde047', 4);
        this.damageBrick(targetBrick, 1, beamX, topY, false);
      }
    }

    this.yellowBeam = {
      x: beamX,
      topY,
      bottomY,
      intensity: pulseIntensity,
      hitBrick: Boolean(targetBrick),
    };
  }

  private updateBalls(dt: number) {
    let writeIdx = 0;
    const maxTrail = this.isCompactDevice ? 5 : 8;

    for (let bi = 0; bi < this.balls.length; bi++) {
      const ball = this.balls[bi];
      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + this.paddle.width * 0.5 + ball.stuckOffset;
        ball.y = this.paddle.y - ball.radius - 1;
        this.balls[writeIdx++] = ball;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > (ball.fireball ? maxTrail + 2 : maxTrail)) {
        ball.trail.shift();
      }

      if (ball.fireball && Math.random() < (this.isCompactDevice ? 0.3 : 0.5)) {
        this.pushParticle({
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
      const subSteps = Math.max(1, Math.min(5, Math.ceil(travel / (ball.radius * 0.55))));
      const subDt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        if (ball.x - ball.radius < WALL_SIZE) {
          ball.x = WALL_SIZE + ball.radius;
          ball.vx = Math.abs(ball.vx);
          soundEngine.playWallHit();
        }
        if (ball.x + ball.radius > ARENA_WIDTH - WALL_SIZE) {
          ball.x = ARENA_WIDTH - WALL_SIZE - ball.radius;
          ball.vx = -Math.abs(ball.vx);
          soundEngine.playWallHit();
        }
        if (ball.y - ball.radius < WALL_SIZE) {
          ball.y = WALL_SIZE + ball.radius;
          ball.vy = Math.abs(ball.vy);
          soundEngine.playWallHit();
        }

        // Paddle collision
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
          const maxBounceAngle = Math.PI * 0.37;
          const spin = Math.max(-0.14, Math.min(0.14, this.paddle.vx / 2800));
          const angle = Math.max(
            -maxBounceAngle,
            Math.min(maxBounceAngle, clampedHit * maxBounceAngle + spin),
          );

          if (this.speedMode === 'progressive' && this.activeTimers.slowball <= 0) {
            ball.speed = Math.min(this.getTargetBallSpeed() + 95, ball.speed + 3.5);
          }

          ball.vx = Math.sin(angle) * ball.speed;
          ball.vy = -Math.cos(angle) * ball.speed;
          ball.y = this.paddle.y - ball.radius - 0.5;
          this.paddle.hitRecoil = 3.5;
          this.comboCounter = 0;
          soundEngine.playPaddleHit(this.themeId);
          this.spawnSparks(ball.x, this.paddle.y, '#fcd34d', 4);
        }

        // 10-second bottom protective safety wall collision
        if (
          this.activeTimers.safetyWall > 0 &&
          ball.vy > 0 &&
          ball.y + ball.radius >= SAFETY_WALL_Y
        ) {
          ball.y = SAFETY_WALL_Y - ball.radius - 0.5;
          ball.vy = -Math.abs(ball.vy);
          if (Math.abs(ball.vx) < ball.speed * 0.14) {
            ball.vx = (ball.vx >= 0 ? 1 : -1) * ball.speed * 0.22;
            const remVy = Math.sqrt(Math.max(1, ball.speed * ball.speed - ball.vx * ball.vx));
            ball.vy = -remVy;
          }
          soundEngine.playBarrierBounce();
          this.spawnSparks(ball.x, SAFETY_WALL_Y, '#22d3ee', 6);
          this.spawnSparks(ball.x, SAFETY_WALL_Y, '#fde047', 4);
        }

        this.resolveBallBrickCollision(ball);
      }

      if (ball.y - ball.radius <= ARENA_HEIGHT + 16) {
        this.balls[writeIdx++] = ball;
      }
    }
    this.balls.length = writeIdx;

    if (this.balls.length === 0) {
      this.flushPendingCoins();
      this.lives -= 1;
      soundEngine.playLifeLost();
      this.shakeMagnitude = 7;

      this.activeTimers.expand = 0;
      this.activeTimers.fireball = 0;
      this.activeTimers.slowball = 0;
      if (this.activeTimers.laser < 900) {
        this.activeTimers.laser = 0;
        this.paddle.laserActive = false;
      }
      this.paddle.targetWidth = this.paddle.baseWidth;
      this.capsules.length = 0;
      this.lasers.length = 0;

      if (this.lives <= 0) {
        this.lives = 0;
        this.gameState = 'GAME_OVER';
      } else {
        this.spawnDockedBalls(1);
      }
      this.emitHud(true);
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

          const minVy = ball.speed * 0.24;
          if (Math.abs(ball.vy) < minVy) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * minVy;
            const remainingVx = Math.sqrt(Math.max(1, ball.speed * ball.speed - ball.vy * ball.vy));
            ball.vx = (ball.vx >= 0 ? 1 : -1) * remainingVx;
          }
        }

        this.damageBrick(brick, ball.fireball ? 3 : 1, closestX, closestY, false);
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
    const brickIdx = this.bricks.indexOf(brick);
    if (brickIdx === -1) return;

    if (brick.kind === 'steel') {
      if (this.modifiers.steelBreaker) {
        this.bricks.splice(brickIdx, 1);
        this.bricksVersion++;
        soundEngine.playExplosion();
        this.shakeMagnitude = 6;
        this.spawnBrickDebris(brick);
        this.spawnSparks(impactX, impactY, '#fde047', 8);
        this.awardCoins(
          this.modifiers.coinPerHit + 15,
          brick.x + brick.width * 0.5,
          brick.y + brick.height * 0.5,
        );
        return;
      }
      brick.hitFlash = 0.65;
      soundEngine.playSteelClang();
      this.spawnSparks(impactX, impactY, '#e2e8f0', 5);
      return;
    }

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

    const coinMult = this.activeTimers.coin2x > 0 ? 2 : 1;
    const earned = this.modifiers.coinPerHit * coinMult;
    this.awardCoins(earned, brick.x + brick.width * 0.5, brick.y + brick.height * 0.5);

    this.comboCounter += 1;
    this.comboResetTimer = 1.6;

    if (brick.hp > 0) {
      this.bricksVersion++; // Re-bake crack lines onto cached bricks layer
      soundEngine.playArmoredHit();
      this.spawnSparks(impactX, impactY, '#fde68a', 4);
      return;
    }

    // Destroy brick
    const currentIdx = this.bricks.indexOf(brick);
    if (currentIdx !== -1) {
      this.bricks.splice(currentIdx, 1);
      this.bricksVersion++;
    }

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
          this.pushShockwave({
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
    this.shakeMagnitude = 10;

    this.pushShockwave({
      x: cx,
      y: cy,
      radius: 12,
      maxRadius: 135,
      life: 0.42,
      maxLife: 0.42,
      color: '#fb923c',
    });

    this.spawnSparks(cx, cy, '#fdba74', this.isCompactDevice ? 10 : 16);
    const smokeCount = this.isCompactDevice ? 5 : 9;
    for (let i = 0; i < smokeCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.pushParticle({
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

    const neighbors = this.bricks.filter(
      (b) =>
        b.kind !== 'steel' &&
        Math.abs(b.row - source.row) <= 1 &&
        Math.abs(b.col - source.col) <= 1,
    );

    for (let i = 0; i < neighbors.length; i++) {
      const target = neighbors[i];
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
    this.pendingCoinDelta += amount;
    if (this.totalWalletCoins > this.highCoins) {
      this.highCoins = this.totalWalletCoins;
    }

    this.pushFloatingReward({
      id: this.nextId++,
      x,
      y,
      vy: -56,
      text: `+${amount}`,
      life: 0.8,
      maxLife: 0.8,
      isCoin: true,
      color: '#fde047',
    });

    this.pushParticle({
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -95 - Math.random() * 65,
      size: 4.5,
      rotation: Math.random() * Math.PI,
      vRot: 8,
      life: 0.52,
      maxLife: 0.52,
      color: '#f59e0b',
      shape: 'coin',
      gravity: 340,
    });
  }

  private flushPendingCoins() {
    if (this.pendingCoinDelta > 0) {
      const delta = this.pendingCoinDelta;
      this.pendingCoinDelta = 0;
      this.callbacks.onCoinsEarned(delta);
    }
  }

  /**
   * Bricks ONLY drop random non-market arena bonuses (YAVAŞ, ŞİMŞEK, 2x COİN, BÖLÜN).
   * Market powers never drop from bricks — they are used directly from the Side Power Bar!
   */
  private maybeSpawnPowerUp(x: number, y: number) {
    const dropChance = 0.16 + this.modifiers.powerUpDropBonus;
    if (Math.random() > dropChance) return;
    if (this.capsules.length >= 6) return;

    const r = Math.random();
    let type: PowerUpType = 'coin2x';
    if (r < 0.28) type = 'coin2x';
    else if (r < 0.55) type = 'lightning';
    else if (r < 0.8) type = 'slowball';
    else type = 'split';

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
    let writeIdx = 0;

    for (let i = 0; i < this.capsules.length; i++) {
      const cap = this.capsules[i];
      cap.y += cap.vy * dt;

      if (this.modifiers.capsuleMagnet && cap.y > ARENA_HEIGHT * 0.35) {
        const paddleCenter = this.paddle.x + this.paddle.width * 0.5;
        const capCenter = cap.x + cap.width * 0.5;
        const dx = paddleCenter - capCenter;
        cap.x += Math.sign(dx) * Math.min(Math.abs(dx), 290 * dt);
      }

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
        this.capsules[writeIdx++] = cap;
      }
    }

    this.capsules.length = writeIdx;
  }

  private applyPowerUp(type: PowerUpType) {
    soundEngine.playPowerUp();
    const durMult = this.modifiers.powerUpDurationMultiplier;
    const cx = this.paddle.x + this.paddle.width * 0.5;
    const cy = this.paddle.y - 16;

    switch (type) {
      case 'slowball': {
        this.activeTimers.slowball = 8 * durMult;
        this.refreshBallSpeeds();
        this.spawnLabel(cx, cy, 'YAVAŞ TOP (8sn)!', '#38bdf8');
        break;
      }
      case 'lightning': {
        this.strikeRandomBricks(3, '#d8b4fe');
        this.spawnLabel(cx, cy, 'ŞİMŞEK ÇARPMASI!', '#d8b4fe');
        break;
      }
      case 'coin2x': {
        this.activeTimers.coin2x = 10 * durMult;
        this.spawnLabel(cx, cy, '2x COİN YAĞMURU!', '#fde047');
        break;
      }
      case 'split': {
        this.spawnExtraBallsFromPrimary(1);
        this.spawnLabel(cx, cy, 'TOP BÖLÜNDÜ!', '#4ade80');
        break;
      }
    }

    this.emitHud(true);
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
    let writeIdx = 0;

    for (let li = 0; li < this.lasers.length; li++) {
      const laser = this.lasers[li];
      laser.y += laser.vy * dt;
      if (laser.y + laser.height < WALL_SIZE) continue;

      let hit = false;
      for (let bi = 0; bi < this.bricks.length; bi++) {
        const brick = this.bricks[bi];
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

      if (!hit) {
        this.lasers[writeIdx++] = laser;
      }
    }

    this.lasers.length = writeIdx;
  }

  private pushParticle(p: Particle) {
    if (this.particles.length >= this.maxParticles) {
      this.particles[0] = p;
      return;
    }
    this.particles.push(p);
  }

  private pushShockwave(sw: Shockwave) {
    if (this.shockwaves.length >= 10) {
      this.shockwaves.shift();
    }
    this.shockwaves.push(sw);
  }

  private pushFloatingReward(r: FloatingReward) {
    if (this.floatingRewards.length >= 18) {
      this.floatingRewards.shift();
    }
    this.floatingRewards.push(r);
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
    const shardCount = this.isCompactDevice ? 5 : 8;

    for (let i = 0; i < shardCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.pushParticle({
        x: cx + (Math.random() - 0.5) * brick.width * 0.7,
        y: cy + (Math.random() - 0.5) * brick.height * 0.6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        life: 0.42 + Math.random() * 0.3,
        maxLife: 0.72,
        color: i % 2 === 0 ? pal.base : pal.light,
        secondaryColor: pal.dark,
        shape: 'shard',
        gravity: 440,
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    const actualCount = this.isCompactDevice ? Math.max(2, Math.round(count * 0.65)) : count;
    for (let i = 0; i < actualCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 210;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 2.5,
        rotation: ang,
        vRot: 0,
        life: 0.22 + Math.random() * 0.18,
        maxLife: 0.4,
        color,
        shape: 'spark',
        gravity: 220,
      });
    }
  }

  private spawnLabel(x: number, y: number, text: string, color: string) {
    this.pushFloatingReward({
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
    this.flushPendingCoins();
    soundEngine.playVictory();
    this.callbacks.onLevelCleared(this.levelIndex);

    const showerCount = this.isCompactDevice ? 22 : 38;
    for (let i = 0; i < showerCount; i++) {
      this.pushParticle({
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
    this.emitHud(true);
  }

  private updateParticles(dt: number) {
    let writeIdx = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      this.particles[writeIdx++] = p;
    }
    this.particles.length = writeIdx;
  }

  private updateShockwaves(dt: number) {
    let writeIdx = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) continue;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * progress;
      this.shockwaves[writeIdx++] = sw;
    }
    this.shockwaves.length = writeIdx;
  }

  private updateFloatingRewards(dt: number) {
    let writeIdx = 0;
    for (let i = 0; i < this.floatingRewards.length; i++) {
      const r = this.floatingRewards[i];
      r.life -= dt;
      if (r.life <= 0) continue;
      r.y += r.vy * dt;
      this.floatingRewards[writeIdx++] = r;
    }
    this.floatingRewards.length = writeIdx;
  }

  private countBreakableBricks(): number {
    let count = 0;
    for (let i = 0; i < this.bricks.length; i++) {
      if (this.bricks[i].kind !== 'steel') count++;
    }
    return count;
  }

  private draw() {
    const shakeX = this.shakeMagnitude > 0 ? (Math.random() - 0.5) * this.shakeMagnitude : 0;
    const shakeY = this.shakeMagnitude > 0 ? (Math.random() - 0.5) * this.shakeMagnitude : 0;

    this.renderer.render(this.ctx, {
      themeId: this.themeId,
      bricks: this.bricks,
      bricksVersion: this.bricksVersion,
      balls: this.balls,
      paddle: this.paddle,
      capsules: this.capsules,
      lasers: this.lasers,
      yellowBeam: this.yellowBeam,
      yellowLaserEquipped: this.modifiers.yellowDirectLaser,
      safetyWallSeconds: this.activeTimers.safetyWall,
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

  private emitHud(force: boolean) {
    if (force) {
      this.hudSyncAccum = 0;
    }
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
      safetyWallCooldown: this.safetyWallCooldown,
      hasSafetyWallSkill: this.modifiers.safetyWallSkill,
      yellowLaserActive: this.modifiers.yellowDirectLaser,
      slotSkills: this.slotSkills.map((s) => ({ ...s })),
      ballStuck: this.balls.some((b) => b.stuckToPaddle),
    });
  }
}
