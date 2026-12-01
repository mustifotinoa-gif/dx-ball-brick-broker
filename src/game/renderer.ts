import {
  Ball,
  Brick,
  FloatingReward,
  LaserBolt,
  Paddle,
  Particle,
  PowerUpCapsule,
  PowerUpType,
  Shockwave,
  ThemeId,
  YellowLaserBeam,
} from './types';
import { BrickPalette, THEMES, ThemeConfig } from './themes';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 720;
export const WALL_SIZE = 14;
export const SAFETY_WALL_Y = ARENA_HEIGHT - 16;

export interface RenderState {
  themeId: ThemeId;
  bricks: Brick[];
  bricksVersion: number;
  balls: Ball[];
  paddle: Paddle;
  capsules: PowerUpCapsule[];
  lasers: LaserBolt[];
  yellowBeam: YellowLaserBeam | null;
  yellowLaserEquipped: boolean;
  safetyWallSeconds: number;
  particles: Particle[];
  shockwaves: Shockwave[];
  floatingRewards: FloatingReward[];
  shakeX: number;
  shakeY: number;
  time: number;
  ballStuck: boolean;
}

const POWERUP_VISUALS: Record<
  PowerUpType,
  { label: string; base: string; light: string; dark: string; text: string }
> = {
  slowball: { label: 'YAVAŞ', base: '#0369a1', light: '#38bdf8', dark: '#0c4a6e', text: '#ffffff' },
  lightning: { label: 'ŞİMŞEK', base: '#7e22ce', light: '#d8b4fe', dark: '#3b0764', text: '#ffffff' },
  coin2x: { label: '2x COİN', base: '#b45309', light: '#fde047', dark: '#451a03', text: '#ffffff' },
  split: { label: 'BÖLÜN', base: '#15803d', light: '#4ade80', dark: '#052e16', text: '#ffffff' },
};

export class GameRenderer {
  private backdropImages: Partial<Record<ThemeId, HTMLImageElement>> = {};
  private backdropCache: Partial<Record<ThemeId, HTMLCanvasElement>> = {};
  private backdropCacheHasImage: Partial<Record<ThemeId, boolean>> = {};

  private bricksLayerCanvas: HTMLCanvasElement | null = null;
  private bricksLayerCtx: CanvasRenderingContext2D | null = null;
  private cachedBricksVersion = -1;
  private cachedBricksTheme: ThemeId | null = null;
  private cachedLayerDpr = 1;

  private clayPattern: CanvasPattern | null = null;
  private marblePattern: CanvasPattern | null = null;
  private brushedPattern: CanvasPattern | null = null;

  constructor() {
    this.initProceduralPatterns();
    this.preloadBackdrops();
  }

  public setRenderScale(dpr: number) {
    const clamped = Math.max(1, Math.min(2, dpr));
    if (Math.abs(clamped - this.cachedLayerDpr) < 0.05) return;
    this.cachedLayerDpr = clamped;
    this.backdropCache = {};
    this.backdropCacheHasImage = {};
    this.bricksLayerCanvas = null;
    this.bricksLayerCtx = null;
    this.cachedBricksVersion = -1;
  }

  private preloadBackdrops() {
    (['metal', 'stone', 'marble'] as ThemeId[]).forEach((id) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = THEMES[id].backdropImage;
      img.onload = () => {
        this.backdropImages[id] = img;
        // Invalidate fallback cache so next frame bakes the loaded photorealistic image
        delete this.backdropCache[id];
        this.backdropCacheHasImage[id] = false;
      };
    });
  }

  private initProceduralPatterns() {
    if (typeof document === 'undefined') return;

    // 1. Kiln-fired clay granular micro-texture
    const clayCanvas = document.createElement('canvas');
    clayCanvas.width = 64;
    clayCanvas.height = 64;
    const cctx = clayCanvas.getContext('2d');
    if (cctx) {
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * 64;
        const y = Math.random() * 64;
        const light = Math.random() > 0.5;
        cctx.fillStyle = light ? 'rgba(255,240,220,0.07)' : 'rgba(0,0,0,0.12)';
        cctx.fillRect(x, y, 1.5, 1.5);
      }
      this.clayPattern = cctx.createPattern(clayCanvas, 'repeat');
    }

    // 2. Subtle diagonal marble veining pattern
    const marbleCanvas = document.createElement('canvas');
    marbleCanvas.width = 96;
    marbleCanvas.height = 96;
    const mctx = marbleCanvas.getContext('2d');
    if (mctx) {
      mctx.strokeStyle = 'rgba(255,250,240,0.12)';
      mctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        mctx.beginPath();
        let x = Math.random() * 96;
        let y = 0;
        mctx.moveTo(x, y);
        for (let step = 0; step < 6; step++) {
          x += (Math.random() - 0.3) * 18;
          y += 18;
          mctx.lineTo(x, y);
        }
        mctx.stroke();
      }
      this.marblePattern = mctx.createPattern(marbleCanvas, 'repeat');
    }

    // 3. Fine brushed metal horizontal grain
    const brushCanvas = document.createElement('canvas');
    brushCanvas.width = 64;
    brushCanvas.height = 32;
    const bctx = brushCanvas.getContext('2d');
    if (bctx) {
      for (let y = 0; y < 32; y += 2) {
        bctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
        bctx.fillRect(0, y, 64, 1);
      }
      this.brushedPattern = bctx.createPattern(brushCanvas, 'repeat');
    }
  }

  private getBackdropCache(theme: ThemeConfig): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const img = this.backdropImages[theme.id];
    const imgReady = Boolean(img && img.complete && img.naturalWidth > 0);
    const existing = this.backdropCache[theme.id];
    if (existing && (this.backdropCacheHasImage[theme.id] || !imgReady)) {
      return existing;
    }

    const scale = this.cachedLayerDpr;
    const off = document.createElement('canvas');
    off.width = Math.round(ARENA_WIDTH * scale);
    off.height = Math.round(ARENA_HEIGHT * scale);
    const octx = off.getContext('2d', { alpha: false });
    if (!octx) return null;

    octx.setTransform(scale, 0, 0, scale, 0, 0);
    this.drawBackdropDirect(octx, theme, imgReady ? img : undefined);
    this.drawArenaFrame(octx, theme);

    this.backdropCache[theme.id] = off;
    this.backdropCacheHasImage[theme.id] = imgReady;
    return off;
  }

  private ensureBricksLayer(theme: ThemeConfig, bricks: Brick[], version: number) {
    if (typeof document === 'undefined') return;
    if (!this.bricksLayerCanvas || !this.bricksLayerCtx) {
      const scale = this.cachedLayerDpr;
      this.bricksLayerCanvas = document.createElement('canvas');
      this.bricksLayerCanvas.width = Math.round(ARENA_WIDTH * scale);
      this.bricksLayerCanvas.height = Math.round(ARENA_HEIGHT * scale);
      this.bricksLayerCtx = this.bricksLayerCanvas.getContext('2d');
      if (this.bricksLayerCtx) {
        this.bricksLayerCtx.setTransform(scale, 0, 0, scale, 0, 0);
      }
      this.cachedBricksVersion = -1;
    }

    if (this.cachedBricksVersion === version && this.cachedBricksTheme === theme.id) {
      return;
    }

    const bctx = this.bricksLayerCtx;
    if (!bctx) return;

    bctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    for (let i = 0; i < bricks.length; i++) {
      this.drawBrickStatic(bctx, bricks[i], theme);
    }

    this.cachedBricksVersion = version;
    this.cachedBricksTheme = theme.id;
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderState) {
    const theme = THEMES[state.themeId];
    const hasShake = Math.abs(state.shakeX) > 0.05 || Math.abs(state.shakeY) > 0.05;

    if (hasShake) {
      ctx.save();
      ctx.translate(state.shakeX, state.shakeY);
    }

    // 1. Single GPU blit of cached photorealistic backdrop + metallic/brass frame
    const bgCache = this.getBackdropCache(theme);
    if (bgCache) {
      ctx.drawImage(bgCache, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else {
      this.drawBackdropDirect(ctx, theme, this.backdropImages[theme.id]);
      this.drawArenaFrame(ctx, theme);
    }

    // 2. Single GPU blit of cached photorealistic bricks layer (only re-baked when bricks change!)
    this.ensureBricksLayer(theme, state.bricks, state.bricksVersion);
    if (this.bricksLayerCanvas) {
      ctx.drawImage(this.bricksLayerCanvas, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    // 3. Lightweight dynamic brick overlays ONLY for TNT pulse & active hitFlash (no clip/gradients!)
    const bricks = state.bricks;
    for (let i = 0; i < bricks.length; i++) {
      const brick = bricks[i];
      if (brick.kind === 'tnt') {
        const pulse = 0.55 + 0.45 * Math.sin(state.time * 5.2 + brick.col);
        ctx.fillStyle = `rgba(254, 215, 170, ${(0.16 * pulse).toFixed(3)})`;
        ctx.fillRect(brick.x + 9, brick.y + 3, brick.width - 18, brick.height - 6);
      }
      if (brick.hitFlash > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.7, brick.hitFlash * 0.7).toFixed(3)})`;
        ctx.fillRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
      }
    }

    for (let i = 0; i < state.shockwaves.length; i++) {
      this.drawShockwave(ctx, state.shockwaves[i]);
    }

    if (state.yellowBeam) {
      this.drawYellowLaserBeam(ctx, state.yellowBeam, state.time);
    }

    for (let i = 0; i < state.lasers.length; i++) {
      this.drawLaser(ctx, state.lasers[i]);
    }

    for (let i = 0; i < state.capsules.length; i++) {
      this.drawCapsule(ctx, state.capsules[i], state.time);
    }

    if (state.safetyWallSeconds > 0) {
      this.drawSafetyWall(ctx, state.safetyWallSeconds, state.time);
    }

    this.drawPaddle(ctx, state.paddle, theme, state.time, state.yellowLaserEquipped);

    for (let i = 0; i < state.balls.length; i++) {
      this.drawBall(ctx, state.balls[i], theme, state.time);
    }

    for (let i = 0; i < state.particles.length; i++) {
      this.drawParticle(ctx, state.particles[i]);
    }

    for (let i = 0; i < state.floatingRewards.length; i++) {
      this.drawFloatingReward(ctx, state.floatingRewards[i]);
    }

    if (state.ballStuck && state.balls.length > 0) {
      this.drawLaunchHint(ctx, state.paddle, state.time);
    }

    if (hasShake) {
      ctx.restore();
    }
  }

  private drawBackdropDirect(
    ctx: CanvasRenderingContext2D,
    theme: ThemeConfig,
    img?: HTMLImageElement,
  ) {
    if (img && img.complete && img.naturalWidth > 0) {
      if (theme.cropRect) {
        const { sx, sy, sw, sh } = theme.cropRect;
        ctx.drawImage(
          img,
          img.naturalWidth * sx,
          img.naturalHeight * sy,
          img.naturalWidth * sw,
          img.naturalHeight * sh,
          0,
          0,
          ARENA_WIDTH,
          ARENA_HEIGHT,
        );
      } else {
        ctx.drawImage(img, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }
    } else {
      ctx.fillStyle = theme.arenaFallbackBg;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }

    // Subtle dark readability veil + studio overhead spotlight
    ctx.fillStyle = theme.ambientTint;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    const spot = ctx.createRadialGradient(
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.28,
      60,
      ARENA_WIDTH * 0.5,
      ARENA_HEIGHT * 0.45,
      ARENA_WIDTH * 0.7,
    );
    spot.addColorStop(0, 'rgba(255, 255, 255, 0.045)');
    spot.addColorStop(0.65, 'rgba(0, 0, 0, 0.08)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }

  private drawArenaFrame(ctx: CanvasRenderingContext2D, theme: ThemeConfig) {
    const w = ARENA_WIDTH;
    const h = ARENA_HEIGHT;
    const t = WALL_SIZE;

    // Left rail
    const leftGrad = ctx.createLinearGradient(0, 0, t, 0);
    leftGrad.addColorStop(0, theme.frameOuter);
    leftGrad.addColorStop(0.55, theme.frameInner);
    leftGrad.addColorStop(1, '#0a0b0e');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, t, h);

    // Right rail
    const rightGrad = ctx.createLinearGradient(w - t, 0, w, 0);
    rightGrad.addColorStop(0, '#0a0b0e');
    rightGrad.addColorStop(0.45, theme.frameInner);
    rightGrad.addColorStop(1, theme.frameOuter);
    ctx.fillStyle = rightGrad;
    ctx.fillRect(w - t, 0, t, h);

    // Top rail
    const topGrad = ctx.createLinearGradient(0, 0, 0, t);
    topGrad.addColorStop(0, theme.frameOuter);
    topGrad.addColorStop(0.55, theme.frameInner);
    topGrad.addColorStop(1, '#0a0b0e');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, t);

    // Inner metallic / brass accent hairline
    ctx.strokeStyle = theme.frameAccent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(t - 1.5, h);
    ctx.lineTo(t - 1.5, t - 1.5);
    ctx.lineTo(w - t + 1.5, t - 1.5);
    ctx.lineTo(w - t + 1.5, h);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtle rivets / brass pins along top and side rails
    ctx.fillStyle = theme.frameAccent;
    ctx.globalAlpha = 0.5;
    for (let x = 60; x < w - 40; x += 120) {
      ctx.beginPath();
      ctx.arc(x, t * 0.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let y = 70; y < h - 50; y += 110) {
      ctx.beginPath();
      ctx.arc(t * 0.5, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(w - t * 0.5, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private getBrickPalette(brick: Brick, theme: ThemeConfig): BrickPalette {
    if (brick.kind === 'armored2') return theme.armored2;
    if (brick.kind === 'armored3') return theme.armored3;
    if (brick.kind === 'steel') return theme.steel;
    if (brick.kind === 'tnt') return theme.tnt;
    return theme.standardPalette[brick.colorIndex % theme.standardPalette.length];
  }

  private drawBrickStatic(ctx: CanvasRenderingContext2D, brick: Brick, theme: ThemeConfig) {
    const { x, y, width: w, height: h } = brick;
    const pal = this.getBrickPalette(brick, theme);
    const r = theme.brickTextureStyle === 'clay' ? 2.5 : 4;

    // Drop shadow for physical 3D relief
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    this.roundedRect(ctx, x + 2.5, y + 4.5, w, h, r);
    ctx.fill();

    // Main body gradient
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, pal.light);
    bodyGrad.addColorStop(0.28, pal.base);
    bodyGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = bodyGrad;
    this.roundedRect(ctx, x, y, w, h, r);
    ctx.fill();

    // Clip inside brick for material texture, bevels, and cracks (cached offscreen!)
    ctx.save();
    this.roundedRect(ctx, x, y, w, h, r);
    ctx.clip();

    if (brick.kind === 'standard') {
      if (theme.brickTextureStyle === 'clay' && this.clayPattern) {
        ctx.fillStyle = this.clayPattern;
        ctx.fillRect(x, y, w, h);
      } else if (theme.brickTextureStyle === 'marble' && this.marblePattern) {
        ctx.fillStyle = this.marblePattern;
        ctx.fillRect(x, y, w, h);
      } else if (theme.brickTextureStyle === 'ceramic') {
        const glaze = ctx.createLinearGradient(x, y, x, y + h * 0.48);
        glaze.addColorStop(0, pal.specular);
        glaze.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glaze;
        ctx.fillRect(x + 2, y + 1.5, w - 4, h * 0.45);
      }
    } else if (brick.kind === 'armored2' || brick.kind === 'armored3' || brick.kind === 'steel') {
      if (this.brushedPattern) {
        ctx.fillStyle = this.brushedPattern;
        ctx.fillRect(x, y, w, h);
      }
      const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.75, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, y, w, h);
    }

    // 3D Chamfer Bevel edges
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(x, y, w, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, 2.5, h);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillRect(x + w - 2.5, y, 2.5, h);

    if (brick.kind === 'tnt') {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.fillRect(x + 3, y + 3, 5, h - 6);
      ctx.fillRect(x + w - 8, y + 3, 5, h - 6);

      ctx.fillStyle = '#fffbeb';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', x + w * 0.5, y + h * 0.54);
    } else if (brick.kind === 'steel') {
      const bolts = [
        [x + 6, y + 6],
        [x + w - 6, y + 6],
        [x + 6, y + h - 6],
        [x + w - 6, y + h - 6],
      ];
      for (const [bx, by] of bolts) {
        ctx.fillStyle = '#0f1216';
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(bx - 0.6, by - 0.6, 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 11, y + 5, w - 22, h - 10);
    } else if (brick.kind === 'armored2' || brick.kind === 'armored3') {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(x + 5.5, y + h * 0.5, 1.8, 0, Math.PI * 2);
      ctx.arc(x + w - 5.5, y + h * 0.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      const pipGap = 6;
      const startX = x + w * 0.5 - ((brick.maxHp - 1) * pipGap) / 2;
      for (let i = 0; i < brick.maxHp; i++) {
        ctx.fillStyle = i < brick.hp ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(startX + i * pipGap, y + h - 6, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      const damage = brick.maxHp - brick.hp;
      if (damage > 0) {
        this.drawBrickCracks(ctx, brick, damage);
      }
    }

    ctx.restore(); // end clip

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 1;
    this.roundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.stroke();

    ctx.restore();
  }

  private drawBrickCracks(ctx: CanvasRenderingContext2D, brick: Brick, damage: number) {
    const { x, y, width: w, height: h, crackSeed } = brick;
    const cx = x + w * (0.35 + (crackSeed % 30) / 100);
    const cy = y + h * 0.45;

    ctx.strokeStyle = 'rgba(10, 12, 16, 0.82)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, y + 1);
    ctx.lineTo(cx - 5, cy);
    ctx.lineTo(cx + 6, cy + 5);
    ctx.lineTo(cx - 2, y + h - 1);
    if (damage >= 2) {
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(x + 4, cy + 6);
      ctx.moveTo(cx + 6, cy + 5);
      ctx.lineTo(x + w - 5, cy - 4);
      ctx.moveTo(cx + 2, cy);
      ctx.lineTo(cx + 15, y + h - 2);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(cx + 1, y + 1);
    ctx.lineTo(cx - 4, cy);
    ctx.lineTo(cx + 7, cy + 5);
    ctx.stroke();
  }

  private drawPaddle(
    ctx: CanvasRenderingContext2D,
    paddle: Paddle,
    theme: ThemeConfig,
    time: number,
    yellowLaserEquipped: boolean,
  ) {
    const x = paddle.x;
    const y = paddle.y + paddle.hitRecoil;
    const w = paddle.width;
    const h = paddle.height;
    const radius = h * 0.5;

    ctx.save();

    // Fast GPU-friendly soft ambient under-glow (replaces expensive shadowBlur!)
    ctx.fillStyle = yellowLaserEquipped ? 'rgba(250, 204, 21, 0.22)' : theme.paddleGlow;
    ctx.globalAlpha = yellowLaserEquipped ? 0.9 : 0.32;
    this.roundedRect(ctx, x - 4, y + 2, w + 8, h + 6, radius + 3);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Grounded drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    this.roundedRect(ctx, x + 2, y + 6, w, h, radius);
    ctx.fill();

    // Central Golden Straight-Laser Emitter (Godly Yellow Direct Laser)
    if (yellowLaserEquipped) {
      const cx = x + w * 0.5;
      const emitterGrad = ctx.createLinearGradient(cx - 8, y - 12, cx + 8, y - 12);
      emitterGrad.addColorStop(0, '#92400e');
      emitterGrad.addColorStop(0.5, '#fef08a');
      emitterGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = emitterGrad;
      this.roundedRect(ctx, cx - 7, y - 11, 14, 13, 3);
      ctx.fill();

      const pulse = 0.72 + 0.28 * Math.sin(time * 18);
      ctx.fillStyle = `rgba(250, 204, 21, ${(0.35 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, y - 11, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(254, 240, 138, ${pulse.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, y - 11, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Laser turrets mounted on paddle shoulders when active
    if (paddle.laserActive) {
      const gunPositions = [x + 12, x + w - 18];
      for (const gx of gunPositions) {
        const gGrad = ctx.createLinearGradient(gx, y - 9, gx + 6, y - 9);
        gGrad.addColorStop(0, '#475569');
        gGrad.addColorStop(0.5, '#e2e8f0');
        gGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = gGrad;
        this.roundedRect(ctx, gx, y - 9, 6, 11, 2);
        ctx.fill();

        const glow = 0.65 + 0.35 * Math.sin(time * 12);
        ctx.fillStyle = `rgba(248, 113, 113, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(gx + 3, y - 9, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Main metallic / walnut-brass paddle chassis
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, theme.paddleBody[0]);
    bodyGrad.addColorStop(0.45, theme.paddleBody[1]);
    bodyGrad.addColorStop(1, theme.paddleBody[2]);
    ctx.fillStyle = bodyGrad;
    this.roundedRect(ctx, x, y, w, h, radius);
    ctx.fill();

    // Clip inside paddle for end caps & machined grooves (only 1 clip per frame!)
    ctx.save();
    this.roundedRect(ctx, x, y, w, h, radius);
    ctx.clip();

    const capW = Math.min(22, w * 0.2);
    const capGrad = ctx.createLinearGradient(x, y, x, y + h);
    capGrad.addColorStop(0, '#f59e0b');
    capGrad.addColorStop(0.45, theme.paddleEdge);
    capGrad.addColorStop(1, '#1c1917');
    ctx.fillStyle = capGrad;
    ctx.fillRect(x, y, capW, h);
    ctx.fillRect(x + w - capW, y, capW, h);

    const specGrad = ctx.createLinearGradient(x, y, x, y + h * 0.48);
    specGrad.addColorStop(0, 'rgba(255,255,255,0.62)');
    specGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = specGrad;
    ctx.fillRect(x + 4, y + 1.5, w - 8, h * 0.42);

    const centerW = Math.min(34, w * 0.26);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    this.roundedRect(ctx, x + w * 0.5 - centerW * 0.5, y + h * 0.34, centerW, h * 0.32, 3);
    ctx.fill();

    ctx.fillStyle = yellowLaserEquipped
      ? '#facc15'
      : paddle.laserActive
        ? '#ef4444'
        : theme.accentColor;
    this.roundedRect(ctx, x + w * 0.5 - centerW * 0.36, y + h * 0.42, centerW * 0.72, h * 0.16, 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + capW, y);
    ctx.lineTo(x + capW, y + h);
    ctx.moveTo(x + w - capW, y);
    ctx.lineTo(x + w - capW, y + h);
    ctx.stroke();

    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    this.roundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();

    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, ball: Ball, theme: ThemeConfig, time: number) {
    // Motion trail (avoid regex string replace per dot!)
    const trailLen = ball.trail.length;
    if (trailLen > 0) {
      ctx.fillStyle = ball.fireball ? '#f97316' : theme.ballMid;
      for (let i = 0; i < trailLen; i++) {
        const t = ball.trail[i];
        const ratio = (i + 1) / (trailLen + 1);
        ctx.globalAlpha = ratio * (ball.fireball ? 0.44 : 0.24);
        ctx.beginPath();
        ctx.arc(t.x, t.y, ball.radius * ratio * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Offset floor drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(ball.x + 3, ball.y + 5, ball.radius * 0.96, 0, Math.PI * 2);
    ctx.fill();

    if (ball.fireball) {
      const auraR = ball.radius * (1.85 + 0.2 * Math.sin(time * 24));
      const aura = ctx.createRadialGradient(
        ball.x,
        ball.y,
        ball.radius * 0.3,
        ball.x,
        ball.y,
        auraR,
      );
      aura.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      aura.addColorStop(0.45, 'rgba(249, 115, 22, 0.68)');
      aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.3,
        ball.y - ball.radius * 0.3,
        1,
        ball.x,
        ball.y,
        ball.radius,
      );
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.45, '#fde047');
      coreGrad.addColorStop(0.85, '#ea580c');
      coreGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sphereGrad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.34,
        ball.y - ball.radius * 0.34,
        ball.radius * 0.1,
        ball.x,
        ball.y,
        ball.radius,
      );
      sphereGrad.addColorStop(0, theme.ballCore);
      sphereGrad.addColorStop(0.38, theme.ballMid);
      sphereGrad.addColorStop(0.82, theme.ballEdge);
      sphereGrad.addColorStop(1, '#0f172a');

      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius - 0.8, 0.15, Math.PI * 0.65);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(
        ball.x - ball.radius * 0.32,
        ball.y - ball.radius * 0.34,
        ball.radius * 0.24,
        ball.radius * 0.15,
        -Math.PI * 0.25,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  private drawCapsule(ctx: CanvasRenderingContext2D, cap: PowerUpCapsule, time: number) {
    const style = POWERUP_VISUALS[cap.type];
    const { x, y, width: w, height: h } = cap;
    const r = h * 0.5;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    this.roundedRect(ctx, x + 2, y + 4, w, h, r);
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, style.light);
    grad.addColorStop(0.45, style.base);
    grad.addColorStop(1, style.dark);
    ctx.fillStyle = grad;
    this.roundedRect(ctx, x, y, w, h, r);
    ctx.fill();

    // Specular highlight bar (without per-capsule clip)
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    this.roundedRect(ctx, x + 6, y + 2, w - 12, h * 0.3, 3);
    ctx.fill();

    const glintOffset = (Math.sin(time * 4 + cap.phase) + 1) * 0.5 * (w - 18);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 6 + glintOffset, y + 2, 6, h - 4);

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    this.roundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.stroke();

    ctx.fillStyle = style.text;
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, x + w * 0.5, y + h * 0.54);
  }

  private drawLaser(ctx: CanvasRenderingContext2D, laser: LaserBolt) {
    // Fast layered glow (zero shadowBlur!)
    ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
    ctx.fillRect(laser.x - laser.width * 1.4, laser.y - 2, laser.width * 2.8, laser.height + 4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(laser.x - laser.width * 0.5, laser.y, laser.width, laser.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(laser.x - 1, laser.y, 2, laser.height * 0.7);
  }

  private drawYellowLaserBeam(
    ctx: CanvasRenderingContext2D,
    beam: YellowLaserBeam,
    time: number,
  ) {
    const height = Math.max(4, beam.bottomY - beam.topY);
    const flicker = 0.85 + 0.15 * Math.sin(time * 42);
    const widthBoost = 1 + beam.intensity * 0.55;

    // Wide outer golden yellow energy halo (zero shadowBlur!)
    const outerW = 20 * widthBoost;
    ctx.fillStyle = `rgba(250, 204, 21, ${(0.22 * flicker).toFixed(3)})`;
    ctx.fillRect(beam.x - outerW * 0.5, beam.topY, outerW, height);

    const midHaloW = 11 * widthBoost;
    ctx.fillStyle = `rgba(254, 240, 138, ${(0.48 * flicker).toFixed(3)})`;
    ctx.fillRect(beam.x - midHaloW * 0.5, beam.topY, midHaloW, height);

    // Crisp straight bright yellow laser column
    const midW = 5.5 * widthBoost;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(beam.x - midW * 0.5, beam.topY, midW, height);

    // Razor-sharp white-yellow core
    const coreW = 2.4 * widthBoost;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(beam.x - coreW * 0.5, beam.topY, coreW, height);

    // Muzzle flash at paddle cannon
    ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.beginPath();
    ctx.arc(beam.x, beam.bottomY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(beam.x, beam.bottomY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Sizzling impact flare at the top contact point (brick or top wall)
    const impactRadius = (beam.hitBrick ? 17 : 10) * (0.9 + 0.2 * Math.sin(time * 36));
    ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.beginPath();
    ctx.arc(beam.x, beam.topY, impactRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(beam.x, beam.topY, impactRadius * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawSafetyWall(ctx: CanvasRenderingContext2D, secondsLeft: number, time: number) {
    const x = WALL_SIZE;
    const w = ARENA_WIDTH - WALL_SIZE * 2;
    const y = SAFETY_WALL_Y;
    const h = 11;

    const warning = secondsLeft <= 2.5;
    const pulse = warning
      ? 0.45 + 0.55 * Math.abs(Math.sin(time * 14))
      : 0.85 + 0.15 * Math.sin(time * 5);

    ctx.save();
    ctx.globalAlpha = pulse;

    // Fast outer energy halo (replaces expensive shadowBlur!)
    ctx.fillStyle = warning ? 'rgba(245, 158, 11, 0.28)' : 'rgba(34, 211, 238, 0.26)';
    ctx.fillRect(x, y - 4, w, h + 8);

    // Main fortified energy wall bar
    const barGrad = ctx.createLinearGradient(x, y, x, y + h);
    barGrad.addColorStop(0, '#fef08a');
    barGrad.addColorStop(0.35, warning ? '#fbbf24' : '#22d3ee');
    barGrad.addColorStop(0.85, warning ? '#b45309' : '#0e7490');
    barGrad.addColorStop(1, '#082f49');
    ctx.fillStyle = barGrad;
    this.roundedRect(ctx, x, y, w, h, 4);
    ctx.fill();

    // Traveling shimmer pulse (bounded inside bar without clip!)
    const waveX = x + ((time * 340) % (w - 90));
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(waveX, y + 1, 80, h - 2);

    // Top bright specular edge
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x + 4, y + 1, w - 8, 2);

    // Wall anchor clamps on left & right arena rails
    ctx.fillStyle = '#e2e8f0';
    this.roundedRect(ctx, x - 3, y - 2, 12, h + 4, 2);
    ctx.fill();
    this.roundedRect(ctx, x + w - 9, y - 2, 12, h + 4, 2);
    ctx.fill();

    // Crisp countdown badge centered cleanly on the barrier
    const label = `KORUMA DUVARI · ${secondsLeft.toFixed(1)}s`;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const pillW = 148;
    const pillX = ARENA_WIDTH * 0.5 - pillW * 0.5;
    const pillY = y - 16;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    this.roundedRect(ctx, pillX, pillY, pillW, 14, 4);
    ctx.fill();
    ctx.strokeStyle = warning ? 'rgba(251, 191, 36, 0.75)' : 'rgba(34, 211, 238, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = warning ? '#fde047' : '#a5f3fc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ARENA_WIDTH * 0.5, pillY + 7.5);

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    if (p.shape !== 'smoke') {
      ctx.rotate(p.rotation);
    }

    if (p.shape === 'shard') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size * 0.6, -p.size * 0.4);
      ctx.lineTo(p.size * 0.6, -p.size * 0.2);
      ctx.lineTo(p.size * 0.3, p.size * 0.55);
      ctx.lineTo(-p.size * 0.45, p.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size, -p.size * 0.3, p.size * 2, p.size * 0.6);
    } else if (p.shape === 'coin') {
      const spinWidth = Math.max(0.25, Math.abs(Math.cos(p.rotation * 2.2)));
      ctx.scale(spinWidth, 1);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.4 - alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawShockwave(ctx: CanvasRenderingContext2D, sw: Shockwave) {
    const progress = 1 - sw.life / sw.maxLife;
    const alpha = Math.max(0, (1 - progress) * 0.8);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawFloatingReward(ctx: CanvasRenderingContext2D, reward: FloatingReward) {
    const alpha = Math.min(1, (reward.life / reward.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (reward.isCoin) {
      const coinX = reward.x - 18;
      const coinY = reward.y - 1;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(coinX, coinY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = reward.isCoin ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillText(reward.text, (reward.isCoin ? reward.x - 9 : reward.x) + 1, reward.y + 1);
    ctx.fillStyle = reward.color;
    ctx.fillText(reward.text, reward.isCoin ? reward.x - 9 : reward.x, reward.y);

    ctx.restore();
  }

  private drawLaunchHint(ctx: CanvasRenderingContext2D, paddle: Paddle, time: number) {
    const cx = paddle.x + paddle.width * 0.5;
    const cy = paddle.y - 34;
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2);

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillText('Fırlatmak için Tıkla veya Boşluk tuşuna bas', cx + 1, cy + 1);
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Fırlatmak için Tıkla veya Boşluk tuşuna bas', cx, cy);
    ctx.restore();
  }

  private roundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
