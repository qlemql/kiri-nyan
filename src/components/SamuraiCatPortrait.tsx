import { useEffect, useRef } from 'react';
import { BLADES } from '@/constants/gameData';
import {
  drawStylizedSamuraiCat,
  drawStylizedYokaiTarget,
  makePreviewTargetEntity,
} from '@/engine/stylizedCharacterArt';
import { onHeroSpriteReady, onTargetSpriteReady } from '@/engine/spriteAtlas';
import type { BladeId, CatSkinId, TargetKind } from '@/types';

interface SamuraiCatPortraitProps {
  skinId: CatSkinId;
  bladeId?: BladeId;
  size?: number;
  animated?: boolean;
  className?: string;
}

export const SamuraiCatPortrait = ({
  skinId,
  bladeId = 'sakura',
  size = 96,
  animated = false,
  className,
}: SamuraiCatPortraitProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    const dpr = Math.min(3, window.devicePixelRatio || 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const blade = BLADES[bladeId] ?? BLADES.sakura;
    let rafId = 0;
    const startMs = performance.now();

    const renderFrame = (timeSec: number) => {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // 은은한 주홍 수묵 태양 원경 배경 (홈 메달리온 / 스킨 초상화 일체감)
      ctx.save();
      ctx.translate(size * 0.5, size * 0.52);
      const scale = size / 68;
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(223, 75, 63, 0.11)';
      ctx.beginPath();
      ctx.arc(0, -1, 24, 0, Math.PI * 2);
      ctx.fill();

      drawStylizedSamuraiCat(ctx, {
        skinId,
        blade,
        animState: 'idle',
        timeSec,
      });
      ctx.restore();
    };

    if (!animated) {
      renderFrame(1.2);
      return onHeroSpriteReady(skinId, () => renderFrame(1.2));
    }

    const tick = (now: number) => {
      if (typeof document === 'undefined' || !document.hidden) {
        renderFrame((now - startMs) / 1000);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [skinId, bladeId, size, animated]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
      aria-hidden="true"
    />
  );
};

interface YokaiTargetIconProps {
  kind: TargetKind;
  size?: number;
  className?: string;
}

export const YokaiTargetIcon = ({ kind, size = 46, className }: YokaiTargetIconProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const drawIcon = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvas.getContext('2d');
      } catch {
        return;
      }
      if (!ctx) return;

      const dpr = Math.min(3, window.devicePixelRatio || 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      ctx.translate(size * 0.5, size * 0.53);
      const baseRadius = kind === 'boss' ? 16 : kind === 'spike' ? 14 : 16;
      const scale = size / 50;
      ctx.scale(scale, scale);
      const entity = makePreviewTargetEntity(kind, baseRadius);
      drawStylizedYokaiTarget(ctx, entity, 0.8, 18, 22);
      ctx.restore();
    };

    drawIcon();
    return onTargetSpriteReady(kind, drawIcon);
  }, [kind, size]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
      aria-hidden="true"
    />
  );
};
