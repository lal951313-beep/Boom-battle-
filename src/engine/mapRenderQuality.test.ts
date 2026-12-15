import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyFullQualityMapRendering,
  configureMapTextureFor4K,
  resolveMapRendererPixelRatio,
} from './mapRenderQuality';

test('resolveMapRendererPixelRatio uses exact devicePixelRatio on GPU without downscaling', () => {
  assert.equal(resolveMapRendererPixelRatio(1, false), 1);
  assert.equal(resolveMapRendererPixelRatio(2, false), 2);
  assert.equal(resolveMapRendererPixelRatio(2.5, false), 2.5);
  assert.equal(resolveMapRendererPixelRatio(3, false), 3);
  assert.equal(resolveMapRendererPixelRatio(undefined, false), 1);
  assert.equal(resolveMapRendererPixelRatio(2, true), 1);
});

test('configureMapTextureFor4K applies max anisotropy, LinearMipmapLinearFilter, uncompressed RGBA, and original 4K dimensions', () => {
  const tex = new THREE.Texture({ width: 4096, height: 4096 } as unknown as HTMLImageElement);
  tex.anisotropy = 1;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;

  configureMapTextureFor4K(tex, 16, true);

  assert.equal(tex.anisotropy, 16);
  assert.equal(tex.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(tex.magFilter, THREE.LinearFilter);
  assert.equal(tex.generateMipmaps, true);
  assert.equal(tex.format, THREE.RGBAFormat);
  assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
  assert.equal((tex.image as { width: number }).width, 4096);
  assert.equal((tex.image as { height: number }).height, 4096);
});

test('applyFullQualityMapRendering configures all map meshes without LOD culling or downscaling', () => {
  const albedo = new THREE.Texture({ width: 4096, height: 4096 } as unknown as HTMLImageElement);
  const mrMap = new THREE.Texture({ width: 4096, height: 4096 } as unknown as HTMLImageElement);

  const mat = new THREE.MeshStandardMaterial({
    map: albedo,
    roughnessMap: mrMap,
    metalnessMap: mrMap,
    metalness: 1,
    roughness: 1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat);
  mesh.frustumCulled = true;
  const root = new THREE.Group();
  root.add(mesh);

  const stats = applyFullQualityMapRendering(root, 16);

  assert.equal(stats.meshCount, 1);
  assert.equal(stats.textureCount, 2);
  assert.equal(mesh.frustumCulled, false);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, true);
  assert.equal(albedo.anisotropy, 16);
  assert.equal(albedo.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(albedo.magFilter, THREE.LinearFilter);
  assert.equal(albedo.colorSpace, THREE.SRGBColorSpace);
  assert.equal(mrMap.anisotropy, 16);
  assert.equal(mrMap.colorSpace, THREE.NoColorSpace);
});
