import { useEffect, useRef } from 'preact/hooks';
import { drawReticle, parseReticle } from '../lib/reticleCodec';

interface Props {
  code: string;
  size?: number;
  scale?: number;
  className?: string;
}

export default function ReticleThumb({ code, size = 56, scale = 0.72, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || size;
    const height = canvas.clientHeight || size;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const parsed = parseReticle(code);
    if (!parsed.ok) return;
    drawReticle(ctx, width / 2, height / 2, parsed.config, { scale, bloom: 0 });
  }, [code, size, scale]);

  return (
    <canvas
      ref={ref}
      class={className}
      width={size}
      height={size}
      style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
      aria-hidden="true"
    />
  );
}
