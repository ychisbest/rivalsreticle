import { useEffect, useRef, useState } from 'preact/hooks';
import type { ReticleConfig } from '../lib/reticleCodec';
import { drawReticle } from '../lib/reticleCodec';

export type ArenaBackdrop = 'dark' | 'bright' | 'grid' | 'desert';

interface Props {
  config: ReticleConfig;
  backdrop: ArenaBackdrop;
  movingTargets: boolean;
  lockedCenter: boolean;
  onBackdropChange: (next: ArenaBackdrop) => void;
  onFirstFire?: () => void;
}

const BACKDROPS: Array<{ id: ArenaBackdrop; label: string }> = [
  { id: 'dark', label: 'Dark Corridor' },
  { id: 'bright', label: 'Bright Arena' },
  { id: 'grid', label: 'High-Contrast Grid' },
  { id: 'desert', label: 'Warm Desert' },
];

interface Ripple {
  x: number;
  y: number;
  born: number;
  headshot: boolean;
}

export default function RangeCanvas({
  config,
  backdrop,
  movingTargets,
  lockedCenter,
  onBackdropChange,
  onFirstFire,
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arenaImgRef = useRef<HTMLImageElement | null>(null);

  const stateRef = useRef({
    aimX: 0.5,
    aimY: 0.5,
    pointerInside: false,
    firing: false,
    bloom: 0,
    lastShotAt: 0,
    ripples: [] as Ripple[],
    hits: 0,
    headshots: 0,
    firedOnce: false,
    targetX: 0.5,
  });

  const cfgRef = useRef(config);
  cfgRef.current = config;
  const backdropRef = useRef(backdrop);
  backdropRef.current = backdrop;
  const movingRef = useRef(movingTargets);
  movingRef.current = movingTargets;
  const lockRef = useRef(lockedCenter);
  lockRef.current = lockedCenter;

  const [hud, setHud] = useState({ hits: 0, headshots: 0, fps: 60 });

  useEffect(() => {
    const img = new Image();
    img.src = '/images/arena-hero-backdrop.webp';
    img.onload = () => {
      arenaImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let frameCount = 0;
    let fpsTimer = lastTs;
    let currentFps = 60;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      const frame = frameRef.current;
      if (!canvas || !frame) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      frameCount += 1;
      if (now - fpsTimer >= 600) {
        currentFps = Math.round((frameCount * 1000) / (now - fpsTimer));
        frameCount = 0;
        fpsTimer = now;
        setHud({
          hits: stateRef.current.hits,
          headshots: stateRef.current.headshots,
          fps: Math.min(144, Math.max(24, currentFps)),
        });
      }

      const rect = frame.getBoundingClientRect();
      const w = Math.max(280, rect.width);
      const h = Math.max(180, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Update firing bloom decay
      const s = stateRef.current;
      if (s.firing && now - s.lastShotAt > 135) {
        fireAt(w, h, now);
      }
      s.bloom = Math.max(0, s.bloom - dt * 28);

      // Update moving target position
      if (movingRef.current) {
        s.targetX = 0.5 + Math.sin(now / 1150) * 0.28;
      } else {
        s.targetX += (0.5 - s.targetX) * Math.min(1, dt * 8);
      }

      // Draw selected arena background
      const mode = backdropRef.current;
      if (mode === 'dark') {
        const img = arenaImgRef.current;
        if (img && img.complete && img.naturalWidth > 0) {
          const imgRatio = img.naturalWidth / img.naturalHeight;
          const canvasRatio = w / h;
          let dw = w;
          let dh = h;
          let dx = 0;
          let dy = 0;
          if (canvasRatio > imgRatio) {
            dh = w / imgRatio;
            dy = (h - dh) * 0.48;
          } else {
            dw = h * imgRatio;
            dx = (w - dw) * 0.5;
          }
          ctx.drawImage(img, dx, dy, dw, dh);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#16161b');
          g.addColorStop(0.6, '#1f2027');
          g.addColorStop(1, '#101014');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.fillStyle = 'rgba(10, 10, 14, 0.34)';
        ctx.fillRect(0, 0, w, h);
      } else if (mode === 'bright') {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
        sky.addColorStop(0, '#9cc4e8');
        sky.addColorStop(1, '#e6eef7');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        const wall = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.66);
        wall.addColorStop(0, '#cbd5e1');
        wall.addColorStop(1, '#aeb8c6');
        ctx.fillStyle = wall;
        ctx.fillRect(0, h * 0.42, w, h * 0.24);

        const floor = ctx.createLinearGradient(0, h * 0.66, 0, h);
        floor.addColorStop(0, '#d8dce2');
        floor.addColorStop(1, '#9ea6b2');
        ctx.fillStyle = floor;
        ctx.fillRect(0, h * 0.66, w, h * 0.34);

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.lineWidth = 1;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(w / 2 + i * 38, h * 0.66);
          ctx.lineTo(w / 2 + i * 110, h);
          ctx.stroke();
        }
      } else if (mode === 'grid') {
        ctx.fillStyle = '#1b222c';
        ctx.fillRect(0, 0, w, h);
        const step = 28;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.5);
        ctx.lineTo(w, h * 0.5);
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h);
        ctx.stroke();
      } else {
        // Warm desert glare backdrop (tests white/yellow washout)
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
        sky.addColorStop(0, '#f3d29b');
        sky.addColorStop(1, '#fbe6be');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#d9b37c';
        ctx.fillRect(0, h * 0.5, w, h * 0.16);
        const sand = ctx.createLinearGradient(0, h * 0.66, 0, h);
        sand.addColorStop(0, '#c89b60');
        sand.addColorStop(1, '#9c713c');
        ctx.fillStyle = sand;
        ctx.fillRect(0, h * 0.66, w, h * 0.34);

        const glare = ctx.createRadialGradient(w * 0.72, h * 0.22, 10, w * 0.72, h * 0.22, w * 0.42);
        glare.addColorStop(0, 'rgba(255,255,255,0.62)');
        glare.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glare;
        ctx.fillRect(0, 0, w, h);
      }

      // Draw abstract training target silhouette (zero official character art)
      const tx = s.targetX * w;
      const baseH = Math.min(h * 0.56, 230);
      const scaleT = baseH / 180;
      const headY = h * 0.49 - 46 * scaleT;
      const headR = 16 * scaleT;
      const bodyTop = h * 0.49 - 24 * scaleT;
      const bodyW = 46 * scaleT;
      const bodyH = 88 * scaleT;

      // Ground shadow
      ctx.save();
      ctx.fillStyle = mode === 'bright' || mode === 'desert' ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(tx, bodyTop + bodyH + 8 * scaleT, bodyW * 0.7, 7 * scaleT, 0, 0, Math.PI * 2);
      ctx.fill();

      // Torso plate (muted gunmetal so custom crosshair colors pop crisply)
      ctx.fillStyle = '#202128';
      ctx.strokeStyle = mode === 'bright' || mode === 'desert' ? 'rgba(30, 41, 59, 0.55)' : 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx - bodyW * 0.56, bodyTop);
      ctx.lineTo(tx + bodyW * 0.56, bodyTop);
      ctx.lineTo(tx + bodyW * 0.34, bodyTop + bodyH);
      ctx.lineTo(tx - bodyW * 0.34, bodyTop + bodyH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle center chest plate
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.fillRect(tx - 3.5 * scaleT, bodyTop + 18 * scaleT, 7 * scaleT, 44 * scaleT);

      // Head ring
      ctx.beginPath();
      ctx.arc(tx, headY, headR, 0, Math.PI * 2);
      ctx.fillStyle = '#1b1c22';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tx, headY, headR * 0.52, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      // Draw firing hit ripples
      s.ripples = s.ripples.filter((r) => now - r.born < 420);
      for (const rip of s.ripples) {
        const p = (now - rip.born) / 420;
        const rad = 5 + p * (rip.headshot ? 34 : 24);
        ctx.save();
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = rip.headshot
          ? `rgba(251, 191, 36, ${1 - p})`
          : `rgba(244, 244, 246, ${0.85 * (1 - p)})`;
        ctx.lineWidth = rip.headshot ? 2.6 : 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // Draw custom reticle at locked center or tracked cursor
      const cx = lockRef.current || !s.pointerInside ? w * 0.5 : s.aimX * w;
      const cy = lockRef.current || !s.pointerInside ? h * 0.49 - 16 * scaleT : s.aimY * h;
      const effectiveScale = Math.min(1.2, Math.max(0.85, w / 680));
      drawReticle(ctx, cx, cy, cfgRef.current, {
        scale: effectiveScale,
        bloom: s.bloom,
      });

      rafId = requestAnimationFrame(render);
    };

    const fireAt = (w: number, h: number, now: number) => {
      const s = stateRef.current;
      s.lastShotAt = now;
      const dynamicAmp = cfgRef.current.animation >= 0.5 ? 11.5 : 4.2;
      s.bloom = Math.min(18, s.bloom + dynamicAmp);

      const baseH = Math.min(h * 0.56, 230);
      const scaleT = baseH / 180;
      const cx = lockRef.current || !s.pointerInside ? w * 0.5 : s.aimX * w;
      const cy = lockRef.current || !s.pointerInside ? h * 0.49 - 16 * scaleT : s.aimY * h;

      const tx = s.targetX * w;
      const headY = h * 0.49 - 46 * scaleT;
      const headR = 19 * scaleT;
      const bodyTop = h * 0.49 - 24 * scaleT;
      const bodyW = 28 * scaleT;
      const bodyH = 90 * scaleT;

      const dHead = Math.hypot(cx - tx, cy - headY);
      const hitHead = dHead <= headR;
      const hitBody = !hitHead && Math.abs(cx - tx) <= bodyW && cy >= bodyTop && cy <= bodyTop + bodyH;

      if (hitHead || hitBody) {
        s.hits += 1;
        if (hitHead) s.headshots += 1;
      }
      s.ripples.push({ x: cx, y: cy, born: now, headshot: hitHead });
      if (!s.firedOnce) {
        s.firedOnce = true;
        onFirstFire?.();
      }
    };

    // Expose fire trigger for pointer handlers
    if (frameRef.current) {
      (frameRef.current as HTMLDivElement & { __fireNow?: () => void }).__fireNow = () => {
        const rect = frameRef.current?.getBoundingClientRect();
        if (rect) fireAt(rect.width, rect.height, performance.now());
      };
    }

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [onFirstFire]);

  const handlePointerMove = (e: PointerEvent) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    stateRef.current.aimX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    stateRef.current.aimY = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    stateRef.current.pointerInside = true;
  };

  const handlePointerDown = (e: PointerEvent) => {
    handlePointerMove(e);
    stateRef.current.firing = true;
    const el = frameRef.current as (HTMLDivElement & { __fireNow?: () => void }) | null;
    el?.__fireNow?.();
  };

  const handlePointerUp = () => {
    stateRef.current.firing = false;
  };

  return (
    <div
      ref={frameRef}
      class="range-frame"
      style={{ cursor: lockedCenter ? 'pointer' : 'none' }}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        stateRef.current.pointerInside = false;
        stateRef.current.firing = false;
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      role="application"
      aria-label="Interactive firing range preview. Move pointer to aim and click to test firing spread."
    >
      <canvas ref={canvasRef} class="range-canvas" />

      <div class="range-hud-top">
        <span class="hud-badge">
          TARGET: <strong>15M</strong> · {hud.fps} FPS
        </span>
        <span class="hud-badge">
          HITS: <strong>{hud.hits}</strong> · HS: <strong>{hud.headshots}</strong>
        </span>
      </div>

      <div
        class="range-backdrop-bar"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
      >
        {BACKDROPS.map((item) => (
          <button
            key={item.id}
            type="button"
            class={`backdrop-btn${backdrop === item.id ? ' is-active' : ''}`}
            onClick={() => onBackdropChange(item.id)}
            aria-pressed={backdrop === item.id}
          >
            <span class="backdrop-dot" aria-hidden="true"></span>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
