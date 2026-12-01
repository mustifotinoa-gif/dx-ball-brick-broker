import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/sound';

interface IntroAnimationProps {
  onComplete: () => void;
}

interface Star {
  x: number;
  y: number;
  size: number;
  layer: number; // 0.35 (far) to 1.4 (near)
  twinklePhase: number;
  twinkleSpeed: number;
  tint: string;
}

interface BrickShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  pts: Array<{ x: number; y: number }>;
  color: string;
  highlight: string;
  dark: string;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  isCoin?: boolean;
}

const DURATION_TOTAL = 4.55;
const T_IMPACT_BRICK = 2.55;
const T_SHATTER_PEAK = 3.25;
const T_HIT_CAMERA = 4.22;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuart(t: number): number {
  return t * t * t * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function IntroAnimation({ onComplete }: IntroAnimationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const [fadingOut, setFadingOut] = useState(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 260);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const isMobile = width <= 820 || (navigator.maxTouchPoints || 0) > 0;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75);
    let bgGrad: CanvasGradient = ctx.createLinearGradient(0, 0, 0, height);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const compact = width <= 820 || (navigator.maxTouchPoints || 0) > 0;
      dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#04060c');
      bgGrad.addColorStop(0.55, '#0a0f1c');
      bgGrad.addColorStop(1, '#121622');
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed multi-depth realistic starfield (scaled cleanly for mobile GPUs)
    const starTints = ['#ffffff', '#dbeafe', '#fef3c7', '#e2e8f0', '#fde68a'];
    const starCount = isMobile ? 105 : 165;
    const stars: Star[] = Array.from({ length: starCount }, () => {
      const layer = 0.35 + Math.random() * 1.1;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: (0.6 + Math.random() * 1.7) * (0.5 + layer * 0.55),
        layer,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.5 + Math.random() * 3.2,
        tint: starTints[Math.floor(Math.random() * starTints.length)],
      };
    });

    const shards: BrickShard[] = [];
    const sparks: Spark[] = [];
    let brickShattered = false;
    let cameraHitTriggered = false;

    const brickW = Math.min(310, width * 0.44);
    const brickH = Math.round(brickW * 0.34);

    const createBrickShards = (cx: number, cy: number) => {
      const cols = 6;
      const rows = 3;
      const cellW = brickW / cols;
      const cellH = brickH / rows;
      const x0 = cx - brickW * 0.5;
      const y0 = cy - brickH * 0.5;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = x0 + c * cellW + cellW * 0.5;
          const sy = y0 + r * cellH + cellH * 0.5;
          const dx = sx - cx;
          const dy = sy - cy;
          const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.55;
          const speed = 150 + Math.random() * 340;

          // Jagged polygonal realistic shard shape
          const hw = cellW * (0.45 + Math.random() * 0.22);
          const hh = cellH * (0.45 + Math.random() * 0.25);
          const pts = [
            { x: -hw, y: -hh * (0.6 + Math.random() * 0.5) },
            { x: hw * (0.5 + Math.random() * 0.5), y: -hh },
            { x: hw, y: hh * (0.4 + Math.random() * 0.6) },
            { x: -hw * (0.2 + Math.random() * 0.7), y: hh },
          ];

          shards.push({
            x: sx,
            y: sy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 90 - Math.random() * 110,
            rot: (Math.random() - 0.5) * 0.4,
            vRot: (Math.random() - 0.5) * 10,
            pts,
            color: (r + c) % 2 === 0 ? '#b45309' : '#d97706',
            highlight: '#fde68a',
            dark: '#451a03',
            alpha: 1,
          });
        }
      }

      // Incandescent sparks + spinning gold coin glints
      for (let i = 0; i < 48; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 440;
        const isCoin = i < 12;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          life: 0.7 + Math.random() * 0.85,
          maxLife: 1.55,
          size: isCoin ? 5.5 + Math.random() * 3 : 2 + Math.random() * 3.5,
          color: isCoin ? '#f59e0b' : i % 2 === 0 ? '#fef08a' : '#fb923c',
          isCoin,
        });
      }
    };

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
    ) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const drawRealisticBrick = (cx: number, cy: number, crackAmount: number, flashAmount: number) => {
      const x = cx - brickW * 0.5;
      const y = cy - brickH * 0.5;

      ctx.save();

      // Deep ambient drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      drawRoundedRect(x + 6, y + 12, brickW, brickH, 8);
      ctx.fill();

      // Metallic forged amber-gold ceramic brick body
      const grad = ctx.createLinearGradient(x, y, x, y + brickH);
      grad.addColorStop(0, '#fbbf24');
      grad.addColorStop(0.24, '#d97706');
      grad.addColorStop(0.76, '#92400e');
      grad.addColorStop(1, '#451a03');
      ctx.fillStyle = grad;
      drawRoundedRect(x, y, brickW, brickH, 8);
      ctx.fill();

      // Clip interior for specular glaze, bevels, rivets & fracture cracks
      ctx.save();
      drawRoundedRect(x, y, brickW, brickH, 8);
      ctx.clip();

      // Top studio reflection sheen
      const sheen = ctx.createLinearGradient(x, y, x, y + brickH * 0.45);
      sheen.addColorStop(0, 'rgba(255, 251, 235, 0.58)');
      sheen.addColorStop(1, 'rgba(255, 251, 235, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x + 4, y + 3, brickW - 8, brickH * 0.42);

      // 3D chamfer edges
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(x, y, brickW, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x, y, 4, brickH);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(x, y + brickH - 5, brickW, 5);
      ctx.fillRect(x + brickW - 4, y, 4, brickH);

      // Recessed inner forged panel & corner rivets
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(x + 14, y + 12, brickW - 28, brickH - 24, 4);
      ctx.stroke();

      const rivets = [
        [x + 12, y + 12],
        [x + brickW - 12, y + 12],
        [x + 12, y + brickH - 12],
        [x + brickW - 12, y + brickH - 12],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = '#291002';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(rx - 1, ry - 1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp stamped emblem text on brick
      ctx.fillStyle = 'rgba(255, 251, 235, 0.88)';
      ctx.font = '800 18px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DX-BALL', cx, cy + 1);

      // Rapid propagating cracks right before shatter
      if (crackAmount > 0) {
        ctx.strokeStyle = '#1c0a00';
        ctx.lineWidth = 2.4;
        const rays = [
          [0, 0, -55, -24, -108, -42],
          [0, 0, 48, -28, 118, -36],
          [0, 0, -40, 26, -96, 48],
          [0, 0, 52, 22, 112, 44],
          [0, 0, -10, -32, -16, -54],
          [0, 0, 14, 30, 28, 52],
        ];
        ctx.beginPath();
        for (const [x1, y1, x2, y2, x3, y3] of rays) {
          ctx.moveTo(cx + x1, cy + y1);
          const p1 = clamp01(crackAmount * 2);
          ctx.lineTo(cx + x2 * p1, cy + y2 * p1);
          if (crackAmount > 0.45) {
            const p2 = clamp01((crackAmount - 0.45) / 0.55);
            ctx.lineTo(cx + x2 + (x3 - x2) * p2, cy + y2 + (y3 - y2) * p2);
          }
        }
        ctx.stroke();

        // Glowing hot fracture light seeping through cracks
        ctx.strokeStyle = `rgba(254, 240, 138, ${crackAmount * 0.75})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (flashAmount > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAmount * 0.85})`;
        ctx.fillRect(x, y, brickW, brickH);
      }

      ctx.restore();

      ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
      ctx.lineWidth = 1.2;
      drawRoundedRect(x, y, brickW, brickH, 8);
      ctx.stroke();

      ctx.restore();
    };

    const drawChromeBall = (bx: number, by: number, radius: number, glowIntensity = 0) => {
      ctx.save();

      if (glowIntensity > 0) {
        const aura = ctx.createRadialGradient(bx, by, radius * 0.4, bx, by, radius * 2.1);
        aura.addColorStop(0, `rgba(254, 240, 138, ${0.42 * glowIntensity})`);
        aura.addColorStop(0.6, `rgba(245, 158, 11, ${0.18 * glowIntensity})`);
        aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(bx, by, radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      const sphereGrad = ctx.createRadialGradient(
        bx - radius * 0.34,
        by - radius * 0.34,
        radius * 0.08,
        bx,
        by,
        radius,
      );
      sphereGrad.addColorStop(0, '#ffffff');
      sphereGrad.addColorStop(0.28, '#e2e8f0');
      sphereGrad.addColorStop(0.68, '#64748b');
      sphereGrad.addColorStop(0.92, '#1e293b');
      sphereGrad.addColorStop(1, '#090b10');

      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(bx, by, radius, 0, Math.PI * 2);
      ctx.fill();

      // Studio specular reflection crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(
        bx - radius * 0.3,
        by - radius * 0.32,
        radius * 0.25,
        radius * 0.14,
        -Math.PI * 0.24,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Warm golden horizon reflection bounce on bottom edge
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = Math.max(1.5, radius * 0.045);
      ctx.beginPath();
      ctx.arc(bx, by, radius * 0.88, 0.2, Math.PI * 0.72);
      ctx.stroke();

      ctx.restore();
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const t = (now - startTime) / 1000;

      // 1. Deep night sky backdrop (cached gradient — zero per-frame allocation)
      const descentProgress = easeOutCubic(clamp01(t / 2.2));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Camera shake around brick impact & viewer hit
      let shakeX = 0;
      let shakeY = 0;
      if (t >= T_IMPACT_BRICK && t < T_IMPACT_BRICK + 0.42) {
        const decay = 1 - (t - T_IMPACT_BRICK) / 0.42;
        shakeX = (Math.random() - 0.5) * 18 * decay;
        shakeY = (Math.random() - 0.5) * 18 * decay;
      } else if (t >= T_HIT_CAMERA) {
        const decay = 1 - clamp01((t - T_HIT_CAMERA) / 0.3);
        shakeX = (Math.random() - 0.5) * 26 * decay;
        shakeY = (Math.random() - 0.5) * 26 * decay;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 2. Parallax downward-camera starfield (stars scroll UP as we descend!)
      const panSpeed =
        t < 2.15
          ? 240 * Math.sin(clamp01(t / 2.15) * Math.PI) + 45
          : 18;
      for (const star of stars) {
        star.y -= panSpeed * star.layer * dt;
        if (star.y < -8) {
          star.y = height + 8;
          star.x = Math.random() * width;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(t * star.twinkleSpeed + star.twinklePhase);
        ctx.globalAlpha = twinkle * (0.4 + star.layer * 0.45);
        ctx.fillStyle = star.tint;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();

        // Cross flare on brightest stars
        if (star.size > 2.2) {
          ctx.strokeStyle = star.tint;
          ctx.globalAlpha = twinkle * 0.3;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(star.x - star.size * 2.5, star.y);
          ctx.lineTo(star.x + star.size * 2.5, star.y);
          ctx.moveTo(star.x, star.y - star.size * 2.5);
          ctx.lineTo(star.x, star.y + star.size * 2.5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Upper sky opening title fading smoothly upward during descent
      if (t < 1.95) {
        const titleAlpha =
          t < 0.45
            ? t / 0.45
            : t > 1.25
              ? clamp01(1 - (t - 1.25) / 0.7)
              : 1;
        const titleY = height * 0.44 - descentProgress * 170;
        ctx.save();
        ctx.globalAlpha = titleAlpha;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText('ALTIN KIRICI', width * 0.5, titleY - 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 44px "Outfit", sans-serif';
        ctx.fillText('DX-BALL', width * 0.5, titleY + 6);
        ctx.restore();
      }

      // 3. Giant Realistic Brick rises into center as we descend
      const brickTargetY = height * 0.48;
      const brickRise = easeOutCubic(clamp01((t - 1.15) / 1.05));
      const brickY = height + 110 + (brickTargetY - (height + 110)) * brickRise;
      const brickX = width * 0.5;

      if (t >= 1.15 && !brickShattered) {
        const crackAmt = t >= T_IMPACT_BRICK ? clamp01((t - T_IMPACT_BRICK) / 0.2) : 0;
        const flashAmt = t >= T_IMPACT_BRICK ? clamp01(1 - (t - T_IMPACT_BRICK) / 0.22) : 0;
        drawRealisticBrick(brickX, brickY, crackAmt, flashAmt);
      }

      // Trigger realistic shatter right after hairline cracks rip across brick
      if (t >= T_IMPACT_BRICK + 0.14 && !brickShattered) {
        brickShattered = true;
        createBrickShards(brickX, brickTargetY);
        soundEngine.playExplosion();
      }

      // Shockwave ring on brick impact
      if (t >= T_IMPACT_BRICK && t < T_IMPACT_BRICK + 0.65) {
        const swP = (t - T_IMPACT_BRICK) / 0.65;
        ctx.save();
        ctx.strokeStyle = '#fde68a';
        ctx.globalAlpha = (1 - swP) * 0.85;
        ctx.lineWidth = 5 * (1 - swP) + 1;
        ctx.beginPath();
        ctx.arc(brickX, brickTargetY, 22 + swP * 260, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Update & Draw Realistic Tumbling Brick Shards + Sparks
      for (const sh of shards) {
        sh.vy += 680 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += sh.vRot * dt;
        sh.alpha = Math.max(0, sh.alpha - dt * 0.55);

        ctx.save();
        ctx.globalAlpha = sh.alpha;
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);

        ctx.fillStyle = sh.color;
        ctx.beginPath();
        sh.pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = sh.highlight;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      for (const sp of sparks) {
        sp.life -= dt;
        if (sp.life <= 0) continue;
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;

        ctx.save();
        ctx.globalAlpha = clamp01(sp.life / sp.maxLife);
        if (sp.isCoin) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.ellipse(
            sp.x,
            sp.y,
            Math.max(1.5, Math.abs(Math.cos(t * 14 + sp.size)) * sp.size),
            sp.size,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Chrome Ball: rises to strike brick, then rockets straight AT THE VIEWER!
      if (t >= 1.95 && t < T_IMPACT_BRICK) {
        const approach = easeInQuart(clamp01((t - 1.95) / (T_IMPACT_BRICK - 1.95)));
        const startY = height + 40;
        const targetY = brickTargetY + brickH * 0.45;
        const bx = width * 0.5 - (1 - approach) * 55;
        const by = startY + (targetY - startY) * approach;

        // Glowing motion trail
        for (let i = 1; i <= 6; i++) {
          ctx.fillStyle = `rgba(251, 191, 36, ${0.06 * (7 - i)})`;
          ctx.beginPath();
          ctx.arc(bx - i * 4, by + i * 15, 16 - i * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawChromeBall(bx, by, 18, 0.7);
      } else if (t >= T_IMPACT_BRICK) {
        // Ball recoils slightly then launches directly into the camera lens!
        const flyP = clamp01((t - T_IMPACT_BRICK) / (T_HIT_CAMERA - T_IMPACT_BRICK));
        const zoomCurve = easeInQuart(flyP);
        const maxRadius = Math.hypot(width, height) * 0.62;
        const ballRadius = 18 + (maxRadius - 18) * zoomCurve;

        // Slight parabolic dip before surging straight at screen center
        const bx = width * 0.5;
        const by = brickTargetY + Math.sin(flyP * Math.PI) * 34;

        // Radial speed-lines as the ball rushes toward our eyes
        if (flyP > 0.35) {
          const lineAlpha = clamp01((flyP - 0.35) / 0.5) * 0.35;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 251, 235, ${lineAlpha})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + 0.15;
            const r1 = ballRadius * 0.95;
            const r2 = Math.max(width, height);
            ctx.beginPath();
            ctx.moveTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1);
            ctx.lineTo(bx + Math.cos(ang) * r2, by + Math.sin(ang) * r2);
            ctx.stroke();
          }
          ctx.restore();
        }

        drawChromeBall(bx, by, ballRadius, 0.55 + flyP * 0.6);

        // Camera impact thud + white-gold lens flash -> open the game!
        if (t >= T_HIT_CAMERA && !cameraHitTriggered) {
          cameraHitTriggered = true;
          soundEngine.playPaddleHit('metal');
        }

        if (t >= T_HIT_CAMERA) {
          const flashP = clamp01((t - T_HIT_CAMERA) / (DURATION_TOTAL - T_HIT_CAMERA));
          // Radial crack + bright impact flash before transitioning into the game
          ctx.save();
          ctx.fillStyle = `rgba(255, 251, 235, ${Math.min(1, flashP * 1.45)})`;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      }

      ctx.restore();

      if (t >= DURATION_TOTAL) {
        finishIntro();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#04060c] transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      <button
        type="button"
        onClick={finishIntro}
        className="fixed bottom-5 right-5 z-10 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-slate-200 backdrop-blur-sm transition-colors"
      >
        Geç (Boşluk)
      </button>
    </div>
  );
}
