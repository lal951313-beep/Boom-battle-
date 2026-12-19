import React, { useEffect, useRef, useState } from 'react';
import { COSMETICS, DEFAULT_META, RARITY_COLORS } from '../data/catalog';
import { drawFallbackCosmetic2D, request3DPreviewFrames } from '../engine/mini3dPreview';
import { CosmeticItem, Rarity } from '../types/game';

interface CosmeticThumbnailProps {
  previewKey: string; // cosmetic ID or 'bcoins'
  rarity?: Rarity;
  className?: string;
  size?: number;
  hybrid?: boolean;
  autoSpin?: boolean;
}

const Mini3DCanvas: React.FC<{
  previewKey: string;
  rarity: Rarity;
  size: number;
  className?: string;
  autoSpin?: boolean;
}> = ({ previewKey, rarity, size, className = '', autoSpin = true }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<HTMLCanvasElement[] | null>(null);

  useEffect(() => {
    framesRef.current = null;
    let animId = 0;
    let lastTick = 0;
    let frameIdx = 0;
    let angle = 0;
    let unmounted = false;

    const drawStaticOrFrame = (idx: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const frames = framesRef.current;
      if (frames && frames.length > 0) {
        const src = frames[idx % frames.length];
        ctx.clearRect(0, 0, size, size);
        const hex = RARITY_COLORS[rarity].hex;
        const grad = ctx.createRadialGradient(
          size * 0.5,
          size * 0.45,
          4,
          size * 0.5,
          size * 0.55,
          size * 0.55
        );
        grad.addColorStop(0, hex + '4D');
        grad.addColorStop(0.65, '#0F1E3A');
        grad.addColorStop(1, '#070E1E');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(src, 0, 0, size, size);
      } else {
        drawFallbackCosmetic2D(ctx, size, size, previewKey, autoSpin ? angle : 0);
      }
    };

    drawStaticOrFrame(0);

    const cancelRequest = request3DPreviewFrames(previewKey, (frames) => {
      if (unmounted) return;
      framesRef.current = frames;
      if (!autoSpin) {
        drawStaticOrFrame(0);
      }
    });

    if (!autoSpin) {
      return () => {
        unmounted = true;
        cancelRequest();
      };
    }

    const renderLoop = (now: number) => {
      if (now - lastTick >= 75) {
        lastTick = now;
        const frames = framesRef.current;
        if (frames && frames.length > 0) {
          drawStaticOrFrame(frameIdx);
          frameIdx = (frameIdx + 1) % frames.length;
        } else {
          angle += 0.16;
          drawStaticOrFrame(0);
        }
      }
      animId = requestAnimationFrame(renderLoop);
    };

    animId = requestAnimationFrame(renderLoop);
    return () => {
      unmounted = true;
      cancelRequest();
      cancelAnimationFrame(animId);
    };
  }, [previewKey, rarity, size, autoSpin]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`block ${className}`}
      aria-label={`Prévia 3D de ${previewKey}`}
    />
  );
};

export const CosmeticThumbnail: React.FC<CosmeticThumbnailProps> = ({
  previewKey,
  rarity = 'common',
  className = '',
  size = 128,
  hybrid = true,
  autoSpin = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [previewKey]);

  const cosmetic: CosmeticItem | null =
    COSMETICS.find((c) => c.id === previewKey) ??
    (previewKey === 'default'
      ? { ...DEFAULT_META, portraitUrl: '/assets/aistudio/IMG-20261209-WA6853_4d193601.jpg' }
      : null);

  const portraitUrl = cosmetic?.portraitUrl;
  const cropIdx = cosmetic?.portraitCropIndex;

  if (!portraitUrl || imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#64748B] ${className}`}>
        <Mini3DCanvas
          previewKey={previewKey}
          rarity={rarity}
          size={size}
          autoSpin={autoSpin}
          className="w-full h-full"
        />
      </div>
    );
  }

  const showCorner3D = hybrid && size >= 92 && !hovered;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative overflow-hidden bg-[#64748B] ${className}`}
    >
      {hovered ? (
        <Mini3DCanvas
          previewKey={previewKey}
          rarity={rarity}
          size={size}
          autoSpin={autoSpin}
          className="w-full h-full"
        />
      ) : typeof cropIdx === 'number' ? (
        <div className="w-full h-full overflow-hidden">
          <img
            src={portraitUrl}
            alt={cosmetic?.name ?? previewKey}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-[400%] max-w-none object-cover object-top select-none"
            style={{ marginLeft: `-${cropIdx * 100}%` }}
          />
        </div>
      ) : (
        <img
          src={portraitUrl}
          alt={cosmetic?.name ?? previewKey}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-top select-none"
        />
      )}

      {showCorner3D && (
        <div className="absolute bottom-1 right-1 w-10 h-10 rounded border-2 border-[#FFE600] bg-[#070E1E] overflow-hidden shadow-[2px_2px_0_#090D16] pointer-events-none">
          <Mini3DCanvas
            previewKey={previewKey}
            rarity={rarity}
            size={64}
            autoSpin={autoSpin}
            className="w-full h-full"
          />
        </div>
      )}
    </div>
  );
};
