import * as THREE from 'three';

const COLOR_TEX_KEYS = ['map', 'emissiveMap'] as const;
const DATA_TEX_KEYS = [
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'bumpMap',
  'alphaMap',
  'clearcoatMap',
] as const;

export function resolveMapRendererPixelRatio(
  devicePixelRatio: number | undefined,
  isSoftwareGl: boolean
): number {
  if (isSoftwareGl) return 1;
  if (typeof devicePixelRatio !== 'number' || !Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) {
    return 1;
  }
  return Math.max(1, devicePixelRatio);
}

export function configureMapTextureFor4K(
  texture: THREE.Texture,
  maxAnisotropy: number,
  isColorTexture: boolean
): void {
  const targetAniso = Math.max(1, Math.floor(maxAnisotropy || 1));
  texture.anisotropy = targetAniso;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  // WebGL2 TEXTURE_MAG_FILTER only permits LinearFilter or NearestFilter (LinearMipmapLinearFilter raises INVALID_ENUM).
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;

  if (!(texture as THREE.CompressedTexture).isCompressedTexture) {
    texture.format = THREE.RGBAFormat;
  }

  texture.colorSpace = isColorTexture ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
}

export function applyFullQualityMapRendering(
  mapRoot: THREE.Object3D,
  maxAnisotropy: number
): { meshCount: number; textureCount: number } {
  let meshCount = 0;
  const configuredTextures = new Set<THREE.Texture>();

  mapRoot.traverse((obj) => {
    if ((obj as THREE.LOD).isLOD) {
      obj.visible = true;
    }

    if (!(obj as THREE.Mesh).isMesh) return;
    meshCount += 1;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Never cull or swap map meshes onto low-detail LODs
    mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const rec = mat as unknown as Record<string, unknown>;

      for (const key of COLOR_TEX_KEYS) {
        const tex = rec[key];
        if (tex && (tex as THREE.Texture).isTexture) {
          const t = tex as THREE.Texture;
          configureMapTextureFor4K(t, maxAnisotropy, true);
          configuredTextures.add(t);
        }
      }

      for (const key of DATA_TEX_KEYS) {
        const tex = rec[key];
        if (tex && (tex as THREE.Texture).isTexture) {
          const t = tex as THREE.Texture;
          configureMapTextureFor4K(t, maxAnisotropy, false);
          configuredTextures.add(t);
        }
      }

      if ('envMapIntensity' in mat) {
        const std = mat as THREE.MeshStandardMaterial;
        std.envMapIntensity = 1.05;
        if (std.metalness > 0.45) std.metalness = 0.35;
        if (std.roughness < 0.45) std.roughness = 0.65;
        std.needsUpdate = true;
      }
    }
  });

  return { meshCount, textureCount: configuredTextures.size };
}
