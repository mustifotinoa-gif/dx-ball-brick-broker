import { useEffect, useRef } from 'react';
import { RARITY_CONFIG } from '../game/market';
import { soundEngine } from '../game/sound';
import { InventoryPower } from '../game/types';
import { PowerEmblem } from './PowerEmblem';

interface CrateOpeningAnimationProps {
  featuredPower: InventoryPower;
  pullCount: 1 | 10;
  onComplete: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

const TOTAL_DURATION = 2.45;
const T_ZOOM_END = 1.28;
const T_SPLIT_START = 1.56;

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuart(t: number) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

export function CrateOpeningAnimation({
  featuredPower,
  pullCount,
  onComplete,
}: CrateOpeningAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const rarityCfg = RARITY_CONFIG[featuredPower.rarity];

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const logicalW = 640;
    const logicalH = 380;
    const isMobile = window.innerWidth <= 820 || (navigator.maxTouchPoints || 0) > 0;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = logicalW * 0.5;
    const cy = logicalH * 0.5;
    const brickW = 244;
    const brickH = 92;

    const particles: BurstParticle[] = [];
    let splitSoundPlayed = false;
    let tickIdx = 0;
    const tickTimes = [0.12, 0.28, 0.46, 0.65, 0.85, 1.06, 1.28, 1.44];

    const spawnBurst = () => {
      for (let i = 0; i < 44; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 290;
        particles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * brickH * 0.85,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 2 + Math.random() * 4,
          life: 0.55 + Math.random() * 0.65,
          maxLife: 1.2,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? rarityCfg.color : '#fde68a',
        });
      }
    };

    const drawBrickHalf = (
      side: 'left' | 'right',
      offsetX: number,
      offsetY: number,
      rot: number,
      scale: number,
      seamGlow: number,
      alpha: number,
    ) => {
      const halfW = brickW * 0.5;
      const halfH = brickH * 0.5;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx + offsetX, cy + offsetY);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // Build clean half polygon with subtle realistic jagged split edge along x=0
      ctx.beginPath();
      if (side === 'left') {
        ctx.moveTo(-halfW + 8, -halfH);
        ctx.lineTo(0, -halfH);
        ctx.lineTo(-5, -halfH * 0.48);
        ctx.lineTo(4, 0);
        ctx.lineTo(-4, halfH * 0.5);
        ctx.lineTo(0, halfH);
        ctx.lineTo(-halfW + 8, halfH);
        ctx.quadraticCurveTo(-halfW, halfH, -halfW, halfH - 8);
        ctx.lineTo(-halfW, -halfH + 8);
        ctx.quadraticCurveTo(-halfW, -halfH, -halfW + 8, -halfH);
      } else {
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW - 8, -halfH);
        ctx.quadraticCurveTo(halfW, -halfH, halfW, -halfH + 8);
        ctx.lineTo(halfW, halfH - 8);
        ctx.quadraticCurveTo(halfW, halfH, halfW - 8, halfH);
        ctx.lineTo(0, halfH);
        ctx.lineTo(-4, halfH * 0.5);
        ctx.lineTo(4, 0);
        ctx.lineTo(-5, -halfH * 0.48);
        ctx.lineTo(0, -halfH);
      }
      ctx.closePath();

      // Forged metallic-amber crate brick material (zero shadowBlur for locked 60fps!)
      const bodyGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      bodyGrad.addColorStop(0, '#fcd34d');
      bodyGrad.addColorStop(0.24, '#d97706');
      bodyGrad.addColorStop(0.75, '#78350f');
      bodyGrad.addColorStop(1, '#3b1506');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Clip interior details
      ctx.save();
      ctx.clip();

      // Specular glossy band across top
      const sheen = ctx.createLinearGradient(0, -halfH, 0, 0);
      sheen.addColorStop(0, 'rgba(255, 251, 235, 0.58)');
      sheen.addColorStop(1, 'rgba(255, 251, 235, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-halfW, -halfH, brickW, halfH * 0.9);

      // 3D beveled edges
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillRect(-halfW, -halfH, brickW, 4);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(-halfW, halfH - 5, brickW, 5);

      // Corner rivets
      const rx = side === 'left' ? -halfW + 14 : halfW - 14;
      for (const ry of [-halfH + 14, halfH - 14]) {
        ctx.fillStyle = '#291002';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(rx - 1, ry - 1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Metallic clasp band near center
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(side === 'left' ? -22 : 4, -halfH, 18, brickH);
      ctx.fillStyle = rarityCfg.color;
      ctx.globalAlpha = alpha * (0.45 + seamGlow * 0.55);
      ctx.fillRect(side === 'left' ? -15 : 9, -halfH + 10, 6, brickH - 20);
      ctx.globalAlpha = alpha;

      ctx.restore();

      // Crisp metallic outline & luminous fracture edge
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (seamGlow > 0.05) {
        ctx.strokeStyle = rarityCfg.color;
        ctx.lineWidth = 5 * seamGlow;
        ctx.globalAlpha = alpha * 0.35;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(-5, -halfH * 0.48);
        ctx.lineTo(4, 0);
        ctx.lineTo(-4, halfH * 0.5);
        ctx.lineTo(0, halfH);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.4 * seamGlow;
        ctx.stroke();
      }

      ctx.restore();
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = (now - startTime) / 1000;

      // Play crisp mechanical spin/zoom ticks
      while (tickIdx < tickTimes.length && t >= tickTimes[tickIdx]) {
        soundEngine.playCrateTick();
        tickIdx++;
      }

      ctx.clearRect(0, 0, logicalW, logicalH);

      // Ambient rarity radial halo behind the spinning brick
      const zoomP = clamp01(t / T_ZOOM_END);
      const splitP = clamp01((t - T_SPLIT_START) / (TOTAL_DURATION - T_SPLIT_START));

      const haloRadius = 85 + zoomP * 110 + splitP * 120;
      const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, haloRadius);
      halo.addColorStop(0, rarityCfg.glowColor);
      halo.addColorStop(0.55, rarityCfg.bgTint);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, logicalW, logicalH);

      // Speed rays during zoom-in & split burst
      const rayAlpha = t < T_SPLIT_START ? zoomP * 0.22 : (1 - splitP * 0.5) * 0.45;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.8);
      ctx.strokeStyle = rarityCfg.color;
      ctx.globalAlpha = rayAlpha;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 42, Math.sin(ang) * 42);
        ctx.lineTo(Math.cos(ang) * 260, Math.sin(ang) * 260);
        ctx.stroke();
      }
      ctx.restore();

      // Phase 1: Brick spins (2 full revolutions) while zooming closer toward camera
      if (t < T_SPLIT_START) {
        const easedZoom = easeInOutQuart(zoomP);
        const scale = 0.28 + easedZoom * 0.88; // 0.28 -> 1.16
        // 2 full spins decelerating smoothly to 0 rad upright right before split
        const rotation = (1 - easeOutCubic(zoomP)) * Math.PI * 4;
        const chargeP = clamp01((t - T_ZOOM_END) / (T_SPLIT_START - T_ZOOM_END));

        // Micro tremor during fracture charge
        const shakeX = chargeP > 0 ? (Math.random() - 0.5) * 9 * chargeP : 0;
        const shakeY = chargeP > 0 ? (Math.random() - 0.5) * 9 * chargeP : 0;

        drawBrickHalf('left', shakeX, shakeY, rotation, scale, chargeP, 1);
        drawBrickHalf('right', shakeX, shakeY, rotation, scale, chargeP, 1);

        // Bright vertical laser-like fracture beam slicing down the center right before splitting
        if (chargeP > 0.1) {
          ctx.save();
          const beamH = brickH * scale * (0.4 + chargeP * 0.85);
          ctx.strokeStyle = rarityCfg.color;
          ctx.lineWidth = 8 + chargeP * 8;
          ctx.globalAlpha = chargeP * 0.38;
          ctx.beginPath();
          ctx.moveTo(cx + shakeX, cy - beamH * 0.5 + shakeY);
          ctx.lineTo(cx + shakeX, cy + beamH * 0.5 + shakeY);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 + chargeP * 3.5;
          ctx.globalAlpha = chargeP;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Phase 2: Brick splits cleanly in half down the middle & Power emerges from inside!
        if (!splitSoundPlayed) {
          splitSoundPlayed = true;
          spawnBurst();
          soundEngine.playExplosion();
          soundEngine.playCrateReveal(featuredPower.rarity);
        }

        const easeSplit = easeOutCubic(splitP);
        const sepX = easeSplit * 155;
        const dropY = easeSplit * easeSplit * 36;
        const leftRot = -easeSplit * 0.42;
        const rightRot = easeSplit * 0.42;
        const halfAlpha = clamp01(1 - Math.max(0, splitP - 0.45) / 0.55);

        // Expanding shockwave ring
        if (splitP < 0.72) {
          const swP = splitP / 0.72;
          ctx.save();
          ctx.strokeStyle = rarityCfg.color;
          ctx.globalAlpha = (1 - swP) * 0.9;
          ctx.lineWidth = 5 * (1 - swP) + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, 24 + swP * 195, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Draw the two separated brick halves
        drawBrickHalf('left', -sepX, dropY, leftRot, 1.16, 1 - easeSplit, halfAlpha);
        drawBrickHalf('right', sepX, dropY, rightRot, 1.16, 1 - easeSplit, halfAlpha);

        // Luminous core beam rising out of the center where the power emerges
        const coreGlow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 90 + easeSplit * 50);
        coreGlow.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
        coreGlow.addColorStop(0.35, rarityCfg.glowColor);
        coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 90 + easeSplit * 50, 0, Math.PI * 2);
        ctx.fill();
      }

      // Particles
      for (const p of particles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.save();
        ctx.globalAlpha = clamp01(p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (t >= TOTAL_DURATION) {
        finish();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featuredPower.id]);

  return (
    <div className="relative w-full max-w-2xl flex flex-col items-center justify-center select-none">
      <div className="relative w-full aspect-[16/9.5] flex items-center justify-center">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Power Emblem Emerging Directly From Inside the Split Brick */}
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
          style={{
            animation: 'dxPowerEmerge 2.45s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <div
            style={{
              boxShadow: `0 0 42px ${rarityCfg.glowColor}`,
              borderColor: rarityCfg.color,
            }}
            className="rounded-2xl border-2 p-2 bg-[#0d1018]/90"
          >
            <PowerEmblem
              powerId={featuredPower.id}
              rarity={featuredPower.rarity}
              className="w-20 h-20"
            />
          </div>
          <div
            style={{ color: rarityCfg.color }}
            className="mt-2.5 text-xs font-extrabold tracking-widest"
          >
            {rarityCfg.label}
          </div>
          <div className="font-display text-xl font-extrabold text-white mt-0.5">
            {featuredPower.name}
          </div>
          {pullCount === 10 && (
            <div className="text-xs text-slate-300 mt-0.5">+9 güç daha açılıyor...</div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={finish}
        className="mt-2 px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-300 transition-colors"
      >
        Animasyonu Geç
      </button>

      <style>{`
        @keyframes dxPowerEmerge {
          0%, 62% {
            opacity: 0;
            transform: scale(0.22) translateY(18px);
          }
          76% {
            opacity: 1;
            transform: scale(1.12) translateY(-4px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
