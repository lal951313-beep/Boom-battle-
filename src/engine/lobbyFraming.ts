export interface CameraFraming {
  position: [number, number, number];
  lookAt: [number, number, number];
  pedestalX: number;
}

/**
 * Pure camera framing helper for the Lobby & Battle Pass 3D viewport.
 * Ensures the full-body character (head to feet + pedestal/nameplate) fits comfortably inside the viewport
 * across both wide desktop and narrow mobile aspect ratios.
 */
export function getLobbyCameraFraming(
  aspect: number,
  previewMode: boolean,
  squadCount = 1,
  centerPreview = false
): CameraFraming {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 16 / 9;

  if (previewMode) {
    // Portrait / narrow layout shifts preview toward center and pulls back so full body fits
    const isNarrow = safeAspect < 1.05;
    if (centerPreview) {
      const zPull = isNarrow ? Math.min(7.8, 5.75 / Math.max(0.58, safeAspect)) : 5.05;
      return {
        position: [0, isNarrow ? 1.56 : 1.46, zPull],
        lookAt: [0, isNarrow ? 0.28 : 1.02, 0],
        pedestalX: 0,
      };
    }
    const zPull = isNarrow ? Math.min(8.6, 6.2 / Math.max(0.58, safeAspect)) : 6.1;
    const pedestalX = isNarrow ? 0 : 1.25;
    const camX = isNarrow ? 0 : 0.25;
    const lookX = isNarrow ? 0 : 0.45;
    return {
      position: [camX, 1.72, zPull],
      lookAt: [lookX, 1.12, 0],
      pedestalX,
    };
  }

  // Main Lobby: far enough back so head, nameplate, feet, and full squad pedestals are never clipped
  const portraitScale = safeAspect < 1.2 ? Math.min(1.72, 1.2 / Math.max(0.55, safeAspect)) : 1;
  const clampedSquad = Math.max(1, Math.min(4, Math.round(squadCount)));
  const squadPull = clampedSquad === 1 ? 0 : clampedSquad === 2 ? 0.9 : clampedSquad === 3 ? 1.65 : 2.35;
  const camZ = Number(((8.6 + squadPull) * portraitScale).toFixed(3));
  const camY = Number((1.85 + (portraitScale - 1) * 0.45 + (clampedSquad - 1) * 0.12).toFixed(3));

  return {
    position: [0, camY, camZ],
    lookAt: [0, 1.12, 0],
    pedestalX: 0,
  };
}

/**
 * Computes the next horizontal rotation angle from pointer drag distance.
 * Returns the exact angle without continuous inertia or auto-spin after release.
 */
export function applyDragRotation(currentYaw: number, deltaX: number, sensitivity = 0.01): number {
  if (!Number.isFinite(deltaX)) return currentYaw;
  return currentYaw + deltaX * sensitivity;
}

/**
 * Clamps devicePixelRatio safely so WebGL renderers never exceed max 2x resolution.
 */
export function clampPixelRatio(dpr: number | undefined, cap = 2): number {
  const safeCap = Number.isFinite(cap) && cap > 0 ? Math.min(2, cap) : 2;
  const safeDpr = Number.isFinite(dpr) && (dpr as number) > 0 ? (dpr as number) : 1;
  return Math.max(0.5, Math.min(safeDpr, safeCap));
}
