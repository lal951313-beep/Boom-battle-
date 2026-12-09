import React, { useEffect, useRef } from 'react';
import { RARITY_COLORS } from '../data/catalog';
import { Rarity } from '../types/game';
import { drawFallbackCosmetic2D, request3DPreviewFrames } from '../engine/mini3dPreview';

interface CosmeticThumbnailProps {
  previewKey: string; // cosmetic ID or 'bcoins'
  rarity?: Rarity;
  className?: string;
  size?: number;
}

export const CosmeticThumbnail: React.FC<CosmeticThumbnailProps> = ({
  previewKey,
  rarity = 'common',
  className = '',
  size = 128,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<HTMLCanvasElement[] | null>(null);

  useEffect(() => {
    framesRef.current = null;
    const cancelRequest = request3DPreviewFrames(previewKey, (frames) => {
      framesRef.current = frames;
    });

    let animId = 0;
    let lastTick = 0;
    let frameIdx = 0;
    let angle = 0;

    const renderLoop = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (now - lastTick >= 75) {
        lastTick = now;
        const frames = framesRef.current;
        if (frames && frames.length > 0) {
          const src = frames[frameIdx % frames.length];
          frameIdx = (frameIdx + 1) % frames.length;
          ctx.clearRect(0, 0, size, size);
          // Subtle metallic radial stage behind the 360° 3D miniature
          const hex = RARITY_COLORS[rarity].hex;
          const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, 4, size * 0.5, size * 0.55, size * 0.55);
          grad.addColorStop(0, hex + '4D');
          grad.addColorStop(0.65, '#0F1E3A');
          grad.addColorStop(1, '#070E1E');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(src, 0, 0, size, size);
        } else {
          angle += 0.16;
          drawFallbackCosmetic2D(ctx, size, size, previewKey, angle);
        }
      }
      animId = requestAnimationFrame(renderLoop);
    };

    animId = requestAnimationFrame(renderLoop);
    return () => {
      cancelRequest();
      cancelAnimationFrame(animId);
    };
  }, [previewKey, rarity, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`block ${className}`}
      aria-label={`Prévia 3D giratória de ${previewKey}`}
    />
  );
};
