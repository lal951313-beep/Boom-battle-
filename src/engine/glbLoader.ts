import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface GlbAnimState {
  moving: boolean;
  sprinting: boolean;
  airborne: boolean;
  crouching: boolean;
  sliding: boolean;
  swimming: boolean;
  aiming: boolean;
  holdingGun: boolean;
  pickaxeSwing: boolean;
  emoting: boolean;
  driving: boolean;
  chestOrPickup: boolean;
  leftArmRotX?: number;
  leftArmRotZ?: number;
  rightArmRotX?: number;
  rightArmRotZ?: number;
  leftForearmRotX?: number;
  rightForearmRotX?: number;
  leftLegRotX?: number;
  rightLegRotX?: number;
  leftCalfRotX?: number;
  rightCalfRotX?: number;
  bodyRotX?: number;
  bodyRotY?: number;
  headRotY?: number;
}

export interface GlbCharacterInstance {
  wrapper: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    jump?: THREE.AnimationAction;
  };
  currentActionName: 'idle' | 'walk' | 'run' | 'jump' | 'none';
  bones: {
    hips?: THREE.Object3D;
    spine?: THREE.Object3D;
    chest?: THREE.Object3D;
    head?: THREE.Object3D;
    leftUpperArm?: THREE.Object3D;
    rightUpperArm?: THREE.Object3D;
    leftForeArm?: THREE.Object3D;
    rightForeArm?: THREE.Object3D;
    rightHand?: THREE.Object3D;
    leftHand?: THREE.Object3D;
    leftUpLeg?: THREE.Object3D;
    rightUpLeg?: THREE.Object3D;
    leftLeg?: THREE.Object3D;
    rightLeg?: THREE.Object3D;
  };
  restPose: Map<THREE.Object3D, { pos: THREE.Vector3; quat: THREE.Quaternion }>;
  rightHandAnchor: THREE.Group;
  backAnchor: THREE.Group;
  update: (dt: number, state?: GlbAnimState) => void;
}

const loaderSingleton = (() => {
  const gltfLoader = new GLTFLoader();
  gltfLoader.setCrossOrigin('anonymous');
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.preload();
  gltfLoader.setDRACOLoader(dracoLoader);
  return gltfLoader;
})();

const gltfPromiseCache = new Map<string, Promise<GLTF>>();
const resolvedGltfCache = new Map<string, GLTF>();
const failedGlbCache = new Set<string>();
const onLoadedListeners = new Map<string, Set<() => void>>();

export function loadGlbAsset(url: string): Promise<GLTF> {
  const existing = gltfPromiseCache.get(url);
  if (existing) return existing;

  const p = new Promise<GLTF>((resolve, reject) => {
    loaderSingleton.load(
      url,
      (gltf) => {
        let hasMesh = false;
        gltf.scene?.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) hasMesh = true;
        });
        if (!hasMesh) {
          gltfPromiseCache.delete(url);
          failedGlbCache.add(url);
          const listeners = onLoadedListeners.get(url);
          if (listeners) {
            listeners.forEach((cb) => cb());
            onLoadedListeners.delete(url);
          }
          reject(new Error(`GLB sem geometria/meshes: ${url}`));
          return;
        }
        markGlbResourcesShared(gltf.scene);
        failedGlbCache.delete(url);
        resolvedGltfCache.set(url, gltf);
        const listeners = onLoadedListeners.get(url);
        if (listeners) {
          listeners.forEach((cb) => cb());
          onLoadedListeners.delete(url);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        gltfPromiseCache.delete(url);
        failedGlbCache.add(url);
        const listeners = onLoadedListeners.get(url);
        if (listeners) {
          listeners.forEach((cb) => cb());
          onLoadedListeners.delete(url);
        }
        reject(err);
      }
    );
  });

  gltfPromiseCache.set(url, p);
  return p;
}

export function getCachedGlbAsset(url: string): GLTF | null {
  return resolvedGltfCache.get(url) ?? null;
}

export function getLoadedGlbUrls(): string[] {
  return Array.from(resolvedGltfCache.keys());
}

export function hasFailedGlbAsset(url: string): boolean {
  return failedGlbCache.has(url);
}

const TEX_PROP_KEYS = [
  'map',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'normalMap',
  'envMap',
  'aoMap',
  'clearcoatMap',
] as const;

function markGlbResourcesShared(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.userData = mesh.geometry.userData || {};
      mesh.geometry.userData.__sharedResource = true;
    }
    const matOrArr = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (!matOrArr) return;
    const mats = Array.isArray(matOrArr) ? matOrArr : [matOrArr];
    for (const mat of mats) {
      if (!mat) continue;
      mat.userData = mat.userData || {};
      mat.userData.__sharedResource = true;
      const rec = mat as unknown as Record<string, unknown>;
      for (const k of TEX_PROP_KEYS) {
        const tex = rec[k];
        if (tex && tex instanceof THREE.Texture) {
          tex.userData = tex.userData || {};
          tex.userData.__sharedResource = true;
        }
      }
    }
  });
}

function disposeObject3DInternal(root: THREE.Object3D | null | undefined, includeShared: boolean) {
  if (!root) return;
  try {
    root.traverse((obj) => {
      const anyObj = obj as THREE.Mesh & THREE.Sprite;
      if (anyObj.geometry && (includeShared || !anyObj.geometry.userData?.__sharedResource)) {
        try {
          anyObj.geometry.dispose();
        } catch {
          // ignore GPU dispose errors during context loss
        }
      }
      const matOrArr = (anyObj as { material?: THREE.Material | THREE.Material[] }).material;
      if (!matOrArr) return;
      const mats = Array.isArray(matOrArr) ? matOrArr : [matOrArr];
      for (const mat of mats) {
        if (!mat || (!includeShared && mat.userData?.__sharedResource)) continue;
        const rec = mat as unknown as Record<string, unknown>;
        for (const k of TEX_PROP_KEYS) {
          const tex = rec[k];
          if (tex && tex instanceof THREE.Texture && (includeShared || !tex.userData?.__sharedResource)) {
            try {
              tex.dispose();
            } catch {
              // ignore texture dispose errors
            }
          }
        }
        try {
          mat.dispose();
        } catch {
          // ignore material dispose errors
        }
      }
    });
  } catch {
    // ignore traversal errors on partially constructed objects
  }
}

export function disposeObject3D(root: THREE.Object3D | null | undefined) {
  disposeObject3DInternal(root, false);
}

/**
 * Unloads and disposes GPU geometries, materials, and textures of cached GLB assets
 * that are not in `keepUrls` so switching skins never leaks VRAM or hits WebGL Context Lost.
 */
export function unloadUnusedGlbAssets(keepUrls: Set<string>): number {
  let unloaded = 0;
  for (const [url, gltf] of Array.from(resolvedGltfCache.entries())) {
    if (keepUrls.has(url)) continue;
    resolvedGltfCache.delete(url);
    gltfPromiseCache.delete(url);
    onLoadedListeners.delete(url);
    disposeObject3DInternal(gltf.scene, true);
    unloaded += 1;
  }
  return unloaded;
}

export function unloadGlbAsset(url: string): boolean {
  const gltf = resolvedGltfCache.get(url);
  if (!gltf) return false;
  resolvedGltfCache.delete(url);
  gltfPromiseCache.delete(url);
  onLoadedListeners.delete(url);
  disposeObject3DInternal(gltf.scene, true);
  return true;
}

export function createNoModelCube(align: 'bottom' | 'center' = 'bottom'): THREE.Group {
  const group = new THREE.Group();
  group.name = 'NoModelFallbackCube';

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#64748B';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#475569';
    ctx.fillRect(14, 14, 228, 228);

    ctx.strokeStyle = '#0A0A0A';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 236, 236);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 216, 216);

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(28, 78, 200, 100);
    ctx.strokeStyle = '#FFE600';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 78, 200, 100);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SEM', 128, 108);
    ctx.fillStyle = '#FFE600';
    ctx.fillText('MODELO', 128, 148);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const size = 1.05;
  const geo = new THREE.BoxGeometry(size, size, size);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.55,
    metalness: 0.15,
  });
  const cube = new THREE.Mesh(geo, mat);
  cube.castShadow = true;
  cube.receiveShadow = true;

  const outlineGeo = new THREE.BoxGeometry(size * 1.05, size * 1.05, size * 1.05);
  const outlineMat = new THREE.MeshBasicMaterial({
    color: '#0A0A0A',
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(outlineGeo, outlineMat);
  cube.add(outline);

  cube.position.y = align === 'bottom' ? size * 0.58 : 0;
  group.add(cube);

  return group;
}

export function onGlbAssetReady(url: string, cb: () => void): () => void {
  if (resolvedGltfCache.has(url) || failedGlbCache.has(url)) {
    cb();
    return () => {};
  }
  let set = onLoadedListeners.get(url);
  if (!set) {
    set = new Set();
    onLoadedListeners.set(url, set);
  }
  set.add(cb);
  void loadGlbAsset(url).catch(() => {});
  return () => {
    set?.delete(cb);
  };
}

function findBoneByCandidates(root: THREE.Object3D, candidates: string[]): THREE.Object3D | undefined {
  let found: THREE.Object3D | undefined;
  const lowered = candidates.map((c) => c.toLowerCase());
  root.traverse((obj) => {
    if (found) return;
    if (!(obj as THREE.Bone).isBone && obj.children.length === 0) return;
    const clean = obj.name.replace(/^mixamorig:?/i, '').replace(/[_.\-\s]/g, '').toLowerCase();
    for (const c of lowered) {
      if (clean === c || clean.endsWith(c)) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

function findClip(clips: THREE.AnimationClip[], keywords: string[]): THREE.AnimationClip | undefined {
  const lowerKeys = keywords.map((k) => k.toLowerCase());
  for (const k of lowerKeys) {
    const exact = clips.find((c) => c.name.toLowerCase() === k);
    if (exact) return exact;
  }
  for (const k of lowerKeys) {
    const partial = clips.find((c) => c.name.toLowerCase().includes(k));
    if (partial) return partial;
  }
  return undefined;
}

const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();

function applyBoneAdditiveRotation(
  bone: THREE.Object3D | undefined,
  restPose: Map<THREE.Object3D, { pos: THREE.Vector3; quat: THREE.Quaternion }>,
  rx: number,
  ry: number,
  rz: number,
  blend = 1
) {
  if (!bone) return;
  const rest = restPose.get(bone);
  if (!rest) return;
  _tmpEuler.set(rx, ry, rz);
  _tmpQuat.setFromEuler(_tmpEuler);
  const targetQuat = rest.quat.clone().multiply(_tmpQuat);
  if (blend >= 0.999) {
    bone.quaternion.copy(targetQuat);
  } else {
    bone.quaternion.slerp(targetQuat, blend);
  }
}

export function instantiateGlbProp(
  gltf: GLTF,
  targetSize = 1.15,
  align: 'center' | 'bottom' = 'center'
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'GlbPropWrapper';

  const model = gltf.scene.clone(true);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.05);
  const uniformScale = targetSize / maxDim;
  model.scale.multiplyScalar(uniformScale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  model.position.x -= scaledCenter.x;
  model.position.z -= scaledCenter.z;
  model.position.y -= align === 'bottom' ? scaledBox.min.y : scaledCenter.y;

  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && 'envMapIntensity' in m) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = Math.max(
            1.45,
            (m as THREE.MeshStandardMaterial).envMapIntensity ?? 1
          );
        }
      });
    }
  });

  wrapper.add(model);
  return wrapper;
}

export function instantiateGlbCharacter(gltf: GLTF, targetHeight = 1.82): GlbCharacterInstance {
  const wrapper = new THREE.Group();
  wrapper.name = 'GlbCharacterWrapper';

  const motionPivot = new THREE.Group();
  motionPivot.name = 'GlbMotionPivot';
  wrapper.add(motionPivot);

  let hasSkinned = false;
  gltf.scene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
  });

  // Only invoke SkeletonUtils.clone when rigged; unrigged high-poly meshes share geometry cleanly
  const model = hasSkinned ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());

  const safeHeight = size.y > 0.05 ? size.y : 1.8;
  const uniformScale = targetHeight / safeHeight;
  model.scale.multiplyScalar(uniformScale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  model.position.x -= scaledCenter.x;
  model.position.z -= scaledCenter.z;
  model.position.y -= scaledBox.min.y;

  let meshCount = 0;
  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshCount++;
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && 'envMapIntensity' in m) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = Math.max(
            1.45,
            (m as THREE.MeshStandardMaterial).envMapIntensity ?? 1
          );
        }
      });
    }
  });

  if (meshCount === 0) {
    throw new Error('GLB de personagem sem geometria/meshes');
  }

  motionPivot.add(model);

  const bones: GlbCharacterInstance['bones'] = {
    hips: findBoneByCandidates(model, ['hips', 'pelvis', 'rootbone']),
    spine: findBoneByCandidates(model, ['spine', 'spine1']),
    chest: findBoneByCandidates(model, ['chest', 'upperchest', 'spine2', 'torso']),
    head: findBoneByCandidates(model, ['head']),
    leftUpperArm: findBoneByCandidates(model, ['leftupperarm', 'leftarm', 'upperarml', 'shoulderl']),
    rightUpperArm: findBoneByCandidates(model, ['rightupperarm', 'rightarm', 'upperarmr', 'shoulderr']),
    leftForeArm: findBoneByCandidates(model, ['leftforearm', 'forearml', 'leftlowerarm']),
    rightForeArm: findBoneByCandidates(model, ['rightforearm', 'forearmr', 'rightlowerarm']),
    leftHand: findBoneByCandidates(model, ['lefthand', 'handl']),
    rightHand: findBoneByCandidates(model, ['righthand', 'handr']),
    leftUpLeg: findBoneByCandidates(model, ['leftupleg', 'leftthigh', 'thighl']),
    rightUpLeg: findBoneByCandidates(model, ['rightupleg', 'rightthigh', 'thighr']),
    leftLeg: findBoneByCandidates(model, ['leftleg', 'leftshin', 'leftcalf', 'shiml', 'calfl']),
    rightLeg: findBoneByCandidates(model, ['rightleg', 'rightshin', 'rightcalf', 'shinr', 'calfr']),
  };

  const hasSkeletonBones = Boolean(bones.hips || bones.chest || bones.leftUpLeg || bones.rightUpperArm);

  const restPose = new Map<THREE.Object3D, { pos: THREE.Vector3; quat: THREE.Quaternion }>();
  Object.values(bones).forEach((b) => {
    if (b) {
      restPose.set(b, { pos: b.position.clone(), quat: b.quaternion.clone() });
    }
  });

  const rightHandAnchor = new THREE.Group();
  rightHandAnchor.name = 'GlbRightHandAnchor';
  if (bones.rightHand) {
    bones.rightHand.add(rightHandAnchor);
    rightHandAnchor.position.set(0, -0.04, 0.04);
  } else if (bones.rightForeArm) {
    bones.rightForeArm.add(rightHandAnchor);
    rightHandAnchor.position.set(0, -0.24, 0.05);
  } else {
    motionPivot.add(rightHandAnchor);
    rightHandAnchor.position.set(0.32, 0.98, 0.16);
  }

  const backAnchor = new THREE.Group();
  backAnchor.name = 'GlbBackAnchor';
  if (bones.chest) {
    bones.chest.add(backAnchor);
    backAnchor.position.set(0, 0.12, -0.20);
  } else {
    motionPivot.add(backAnchor);
    backAnchor.position.set(0, 1.32, -0.24);
  }

  let mixer: THREE.AnimationMixer | null = null;
  const actions: GlbCharacterInstance['actions'] = {};
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    const idleClip = findClip(gltf.animations, ['idle', 'stand', 'breath']) ?? gltf.animations[0];
    const walkClip = findClip(gltf.animations, ['walk', 'jog']);
    const runClip = findClip(gltf.animations, ['run', 'sprint']);
    const jumpClip = findClip(gltf.animations, ['jump', 'fall', 'air']);

    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    if (walkClip) actions.walk = mixer.clipAction(walkClip);
    if (runClip) actions.run = mixer.clipAction(runClip);
    if (jumpClip) actions.jump = mixer.clipAction(jumpClip);

    if (actions.idle) {
      actions.idle.play();
    }
  }

  let elapsed = 0;

  const instance: GlbCharacterInstance = {
    wrapper,
    model,
    mixer,
    actions,
    currentActionName: actions.idle ? 'idle' : 'none',
    bones,
    restPose,
    rightHandAnchor,
    backAnchor,
    update: (dt: number, state?: GlbAnimState) => {
      elapsed += dt;
      if (!state) {
        if (mixer) mixer.update(dt);
        return;
      }

      if (!hasSkeletonBones && !mixer) {
        // Static unrigged GLB mesh (like sculpted knight.glb): drive lively whole-body locomotion & combat pose
        const freq = state.sprinting ? 14 : 10.5;
        let targetY = Math.sin(elapsed * 2.2) * 0.014;
        let targetScaleY = 1;
        let targetRotX = 0;
        let targetRotZ = 0;
        let targetRotY = state.bodyRotY ?? 0;

        if (state.driving) {
          targetY = -0.22;
          targetScaleY = 0.86;
          targetRotX = 0.08;
        } else if (state.sliding) {
          targetY = -0.36;
          targetScaleY = 0.84;
          targetRotX = -0.42;
        } else if (state.swimming) {
          targetY = -0.25 + Math.sin(elapsed * 6) * 0.06;
          targetRotX = 1.05;
        } else if (state.emoting) {
          targetY = Math.abs(Math.sin(elapsed * 7)) * 0.16;
          targetRotZ = Math.sin(elapsed * 8) * 0.08;
        } else if (state.crouching) {
          targetY = state.moving ? Math.abs(Math.sin(elapsed * 8)) * 0.03 : 0;
          targetScaleY = 0.76;
          targetRotX = state.moving ? 0.15 : 0.06;
        } else if (state.airborne) {
          targetY = 0.04;
          targetRotX = -0.09;
        } else if (state.moving) {
          targetY = Math.abs(Math.sin(elapsed * freq)) * (state.sprinting ? 0.075 : 0.048);
          targetRotX = state.sprinting ? 0.18 : 0.10;
          targetRotZ = Math.sin(elapsed * freq) * 0.055;
          targetRotY += Math.cos(elapsed * freq) * 0.06;
        } else if (state.aiming) {
          targetRotX = 0.05;
        }

        motionPivot.position.y = THREE.MathUtils.damp(motionPivot.position.y, targetY, 14, dt);
        motionPivot.scale.y = THREE.MathUtils.damp(motionPivot.scale.y, targetScaleY, 14, dt);
        motionPivot.rotation.x = THREE.MathUtils.damp(motionPivot.rotation.x, targetRotX, 14, dt);
        motionPivot.rotation.z = THREE.MathUtils.damp(motionPivot.rotation.z, targetRotZ, 14, dt);
        motionPivot.rotation.y = THREE.MathUtils.damp(motionPivot.rotation.y, targetRotY, 14, dt);

        // Keep equipped weapon/pickaxe/sword aligned with aiming or swing angle
        if (state.rightArmRotX !== undefined) {
          rightHandAnchor.rotation.x = state.rightArmRotX + (state.holdingGun ? 1.35 : 0.45);
        } else {
          rightHandAnchor.rotation.x = THREE.MathUtils.damp(rightHandAnchor.rotation.x, 0, 12, dt);
        }
        return;
      }

      const useFullProceduralOverride =
        state.emoting ||
        state.driving ||
        state.swimming ||
        state.sliding ||
        state.crouching ||
        state.chestOrPickup ||
        state.pickaxeSwing ||
        state.aiming ||
        state.holdingGun;

      let targetClip: 'idle' | 'walk' | 'run' | 'jump' = 'idle';
      if (state.airborne && actions.jump) {
        targetClip = 'jump';
      } else if (state.moving && state.sprinting && actions.run) {
        targetClip = 'run';
      } else if (state.moving && (actions.walk || actions.run)) {
        targetClip = actions.walk ? 'walk' : 'run';
      }

      if (mixer) {
        if (targetClip !== instance.currentActionName) {
          const prevAction =
            instance.currentActionName !== 'none' ? actions[instance.currentActionName] : undefined;
          const nextAction = actions[targetClip] ?? actions.idle;
          if (nextAction && nextAction !== prevAction) {
            nextAction.reset().fadeIn(0.16).play();
            prevAction?.fadeOut(0.16);
          }
          instance.currentActionName = targetClip;
        }
        mixer.update(dt);
      }

      if (state.headRotY !== undefined) {
        applyBoneAdditiveRotation(bones.head, restPose, 0, state.headRotY, 0, 0.75);
      }

      if (useFullProceduralOverride || !mixer) {
        if (state.emoting || state.driving || state.swimming || state.sliding || state.crouching || !mixer) {
          if (state.bodyRotX !== undefined || state.bodyRotY !== undefined) {
            applyBoneAdditiveRotation(
              bones.chest ?? bones.spine,
              restPose,
              state.bodyRotX ?? 0,
              state.bodyRotY ?? 0,
              0,
              0.85
            );
          }
          if (state.leftLegRotX !== undefined) {
            applyBoneAdditiveRotation(bones.leftUpLeg, restPose, state.leftLegRotX, 0, 0, 0.9);
          }
          if (state.rightLegRotX !== undefined) {
            applyBoneAdditiveRotation(bones.rightUpLeg, restPose, state.rightLegRotX, 0, 0, 0.9);
          }
          if (state.leftCalfRotX !== undefined) {
            applyBoneAdditiveRotation(bones.leftLeg, restPose, state.leftCalfRotX, 0, 0, 0.9);
          }
          if (state.rightCalfRotX !== undefined) {
            applyBoneAdditiveRotation(bones.rightLeg, restPose, state.rightCalfRotX, 0, 0, 0.9);
          }
        }

        if (state.rightArmRotX !== undefined || state.rightArmRotZ !== undefined) {
          applyBoneAdditiveRotation(
            bones.rightUpperArm,
            restPose,
            state.rightArmRotX ?? 0,
            0,
            state.rightArmRotZ ?? 0,
            0.95
          );
        }
        if (state.rightForearmRotX !== undefined) {
          applyBoneAdditiveRotation(bones.rightForeArm, restPose, state.rightForearmRotX, 0, 0, 0.95);
        }
        if (
          state.aiming ||
          state.chestOrPickup ||
          state.emoting ||
          state.driving ||
          state.swimming ||
          state.sliding ||
          !mixer
        ) {
          if (state.leftArmRotX !== undefined || state.leftArmRotZ !== undefined) {
            applyBoneAdditiveRotation(
              bones.leftUpperArm,
              restPose,
              state.leftArmRotX ?? 0,
              0,
              state.leftArmRotZ ?? 0,
              0.95
            );
          }
          if (state.leftForearmRotX !== undefined) {
            applyBoneAdditiveRotation(bones.leftForeArm, restPose, state.leftForearmRotX, 0, 0, 0.95);
          }
        }
      }
    },
  };

  return instance;
}
