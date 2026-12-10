import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BCOIN_GLB_URL, getCosmetic, RARITY_COLORS, resolveLobbyPreviewSkin } from '../data/catalog';
import { createStylizedMesh, detectSoftwareWebGL } from './celMaterials';
import {
  createBackBlingModel,
  createCartoonCharacter,
  createGliderModel,
  createLootModel,
  createPickaxeModel,
  createSprayModel,
} from './characterMesh';
import {
  createNoModelCube,
  disposeObject3D,
  getCachedGlbAsset,
  hasFailedGlbAsset,
  instantiateGlbProp,
  onGlbAssetReady,
} from './glbLoader';

const FRAME_COUNT = 12;
const THUMB_SIZE = 144;

const stripCache = new Map<string, HTMLCanvasElement[]>();
const pendingCallbacks = new Map<string, Array<(frames: HTMLCanvasElement[]) => void>>();
const renderQueue: string[] = [];
let queueRunning = false;

let offRenderer: THREE.WebGLRenderer | null = null;
let offScene: THREE.Scene | null = null;
let offCamera: THREE.PerspectiveCamera | null = null;
let offDisabled = false;

function ensureOffscreenPipeline(): boolean {
  if (offDisabled) return false;
  if (offRenderer && offScene && offCamera) return true;

  try {
    const isSoft = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoft,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
    renderer.setPixelRatio(1);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#E0F2FE', '#0F172A', 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFFBEB', 1.75);
    key.position.set(3.5, 5.5, 4.5);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#00E5FF', 1.1);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 30);

    offRenderer = renderer;
    offScene = scene;
    offCamera = cam;
    return true;
  } catch {
    offDisabled = true;
    return false;
  }
}

function buildPreviewSubject(key: string): { group: THREE.Group; camPos: THREE.Vector3; lookAt: THREE.Vector3 } {
  const group = new THREE.Group();

  if (key === 'bcoins') {
    const cachedCoin = getCachedGlbAsset(BCOIN_GLB_URL);
    if (cachedCoin) {
      const coinProp = instantiateGlbProp(cachedCoin, 1.35, 'center');
      coinProp.position.set(0, 0.35, 0);
      group.add(coinProp);
    } else {
      for (let i = 0; i < 3; i++) {
        const coin = createStylizedMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 22), '#FFE600', {
          roughness: 0.14,
          metalness: 0.88,
          emissive: '#FF8A00',
          emissiveIntensity: 0.35,
        });
        coin.rotation.x = Math.PI / 2;
        coin.position.set((i - 1) * 0.28, 0.2 + i * 0.15, (i - 1) * 0.2);
        const star = createStylizedMesh(new THREE.OctahedronGeometry(0.24, 0), '#FFFBEB', {
          emissive: '#FFE600',
          emissiveIntensity: 0.8,
        });
        star.position.copy(coin.position);
        star.position.z += 0.08;
        group.add(coin, star);
      }
    }
    return {
      group,
      camPos: new THREE.Vector3(0, 0.55, 3.0),
      lookAt: new THREE.Vector3(0, 0.35, 0),
    };
  }

  const cos = getCosmetic(key);
  if (cos.type === 'pickaxe') {
    const pick = createPickaxeModel(cos.id);
    pick.position.set(0, -0.42, 0);
    pick.rotation.z = -0.35;
    group.add(pick);
    return {
      group,
      camPos: new THREE.Vector3(0, 0.35, 2.35),
      lookAt: new THREE.Vector3(0, 0.18, 0),
    };
  }

  if (cos.type === 'glider') {
    const glider = createGliderModel(cos.id);
    glider.rotation.x = 0.42;
    glider.scale.setScalar(0.66);
    group.add(glider);
    return {
      group,
      camPos: new THREE.Vector3(0, 0.85, 3.15),
      lookAt: new THREE.Vector3(0, 0, 0),
    };
  }

  if (cos.type === 'spray') {
    const spray = createSprayModel(cos.id);
    spray.scale.setScalar(0.95);
    group.add(spray);
    return {
      group,
      camPos: new THREE.Vector3(0, 0.1, 2.3),
      lookAt: new THREE.Vector3(0, 0, 0),
    };
  }

  if (cos.type === 'backbling') {
    const back = createBackBlingModel(cos.id === 'back_none' ? 'back_tatico' : cos.id);
    back.scale.setScalar(1.45);
    back.rotation.y = Math.PI;
    group.add(back);
    return {
      group,
      camPos: new THREE.Vector3(0, 0.15, 2.1),
      lookAt: new THREE.Vector3(0, 0, 0),
    };
  }

  if (cos.type === 'wrap') {
    const gun = createLootModel(cos.id === 'weapon_ar67_gold' ? 'ar_67' : 'ar_rare', cos.primaryColor);
    gun.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && cos.id === 'weapon_ar67_gold') {
        const m = (child as THREE.Mesh).material;
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.set('#FFD400');
          m.emissive.set('#CA8A04');
          m.emissiveIntensity = 0.45;
          m.metalness = 0.94;
        }
      }
    });
    gun.scale.setScalar(1.35);
    gun.rotation.y = Math.PI * 0.35;
    group.add(gun);
    return {
      group,
      camPos: new THREE.Vector3(0, 0.45, 2.2),
      lookAt: new THREE.Vector3(0, 0.25, 0),
    };
  }

  // Skin or Emote posed character
  if (cos.type === 'skin' && cos.glbUrl && (hasFailedGlbAsset(cos.glbUrl) || !getCachedGlbAsset(cos.glbUrl))) {
    const noModel = createNoModelCube('center');
    group.add(noModel);
    return {
      group,
      camPos: new THREE.Vector3(1.55, 1.15, 2.35),
      lookAt: new THREE.Vector3(0, 0, 0),
    };
  }

  const skinToUse = cos.type === 'skin' ? resolveLobbyPreviewSkin(cos.id) : 'default_boomer_jonesy';
  const rig = createCartoonCharacter(skinToUse, 'pick_padrao', 'glider_padrao', {
    onGlbError:
      cos.type === 'skin' && cos.glbUrl
        ? (err) => {
            throw err instanceof Error ? err : new Error(String(err));
          }
        : undefined,
  });
  if (cos.type === 'skin' && cos.glbUrl && !rig.isGlb) {
    throw new Error(`Modelo GLB não carregado para ${cos.id}`);
  }
  rig.pickaxeGroup.visible = false;
  rig.weaponGroup.visible = false;
  rig.gliderGroup.visible = false;

  if (cos.type === 'emote') {
    if (cos.emoteAnim === 'wave') {
      rig.rightArm.rotation.z = -2.35;
      rig.leftArm.rotation.z = 0.25;
      rig.headGroup.rotation.z = -0.1;
    } else if (cos.emoteAnim === 'victory') {
      rig.rightArm.rotation.z = -2.65;
      rig.leftArm.rotation.z = 2.65;
      rig.leftLeg.rotation.x = 0.22;
      rig.rightLeg.rotation.x = -0.22;
    } else if (cos.emoteAnim === 'floss') {
      rig.leftArm.rotation.z = -0.75;
      rig.rightArm.rotation.z = -1.15;
      rig.bodyGroup.rotation.y = 0.35;
    } else if (cos.emoteAnim === 'robot') {
      rig.leftArm.rotation.x = -1.4;
      rig.leftForearmPivot.rotation.x = -1.2;
      rig.rightArm.rotation.z = -1.4;
      rig.rightForearmPivot.rotation.x = -1.2;
    } else if (cos.emoteAnim === 'boom') {
      rig.bodyGroup.position.y = 0.22;
      rig.leftArm.rotation.z = 2.1;
      rig.rightArm.rotation.z = -2.1;
      rig.leftLeg.rotation.x = 0.42;
      rig.rightLeg.rotation.x = -0.35;
    } else if (cos.emoteAnim === 'gold_twerk') {
      rig.bodyGroup.rotation.x = 0.25;
      rig.leftArm.rotation.z = 0.9;
      rig.rightArm.rotation.z = -0.9;
      rig.leftLeg.rotation.x = -0.25;
      rig.rightLeg.rotation.x = -0.25;
    } else if (cos.emoteAnim === 'knight_spin') {
      rig.pickaxeGroup.visible = true;
      rig.rightArm.rotation.z = -1.65;
      rig.leftArm.rotation.z = 0.85;
      rig.bodyGroup.rotation.y = 0.45;
    } else if (cos.emoteAnim === 'macarena') {
      rig.leftArm.rotation.x = -1.5;
      rig.rightArm.rotation.x = -1.5;
      rig.leftArm.rotation.z = -0.25;
      rig.rightArm.rotation.z = 0.25;
    } else {
      rig.leftArm.rotation.z = 1.1;
      rig.rightArm.rotation.z = -1.1;
      rig.leftLeg.rotation.x = 0.32;
      rig.rightLeg.rotation.x = -0.25;
      rig.bodyGroup.rotation.y = 0.25;
    }
  }

  group.add(rig.root);
  return {
    group,
    camPos: new THREE.Vector3(0, 1.38, 3.35),
    lookAt: new THREE.Vector3(0, 1.12, 0),
  };
}

function renderKeySync(key: string): HTMLCanvasElement[] | null {
  if (!ensureOffscreenPipeline() || !offRenderer || !offScene || !offCamera) {
    return null;
  }

  let builtGroup: THREE.Group | null = null;
  const renderFramesForGroup = (group: THREE.Group, camPos: THREE.Vector3, lookAt: THREE.Vector3) => {
    offScene!.add(group);
    offCamera!.position.copy(camPos);
    offCamera!.lookAt(lookAt);

    const frames: HTMLCanvasElement[] = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      group.rotation.y = (i / FRAME_COUNT) * Math.PI * 2;
      offRenderer!.render(offScene!, offCamera!);

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = THUMB_SIZE;
      frameCanvas.height = THUMB_SIZE;
      const fCtx = frameCanvas.getContext('2d');
      if (fCtx) {
        fCtx.drawImage(offRenderer!.domElement, 0, 0);
      }
      frames.push(frameCanvas);
    }

    offScene!.remove(group);
    disposeObject3D(group);
    return frames;
  };

  try {
    const built = buildPreviewSubject(key);
    builtGroup = built.group;
    return renderFramesForGroup(built.group, built.camPos, built.lookAt);
  } catch (err) {
    console.warn('[Mini3DPreview] Falha ao renderizar prévia 3D, exibindo cubo SEM MODELO:', key, err);
    if (builtGroup) {
      offScene.remove(builtGroup);
      disposeObject3D(builtGroup);
    }
    try {
      const fallback = createNoModelCube('center');
      return renderFramesForGroup(fallback, new THREE.Vector3(1.55, 1.15, 2.35), new THREE.Vector3(0, 0, 0));
    } catch {
      return null;
    }
  }
}

function processQueueStep() {
  if (renderQueue.length === 0) {
    queueRunning = false;
    return;
  }
  const key = renderQueue.shift()!;
  let frames = stripCache.get(key);
  if (!frames) {
    const rendered = renderKeySync(key);
    if (rendered) {
      frames = rendered;
      stripCache.set(key, frames);
    }
  }
  const cbs = pendingCallbacks.get(key);
  pendingCallbacks.delete(key);
  if (frames && cbs) {
    cbs.forEach((cb) => cb(frames!));
  }

  if (renderQueue.length > 0) {
    window.setTimeout(processQueueStep, 16);
  } else {
    queueRunning = false;
  }
}

export function request3DPreviewFrames(
  key: string,
  onReady: (frames: HTMLCanvasElement[]) => void
): () => void {
  const cos = key === 'bcoins' ? null : getCosmetic(resolveLobbyPreviewSkin(key));
  const glbUrl = key === 'bcoins' ? BCOIN_GLB_URL : cos?.glbUrl;
  let unsubGlb: (() => void) | null = null;
  let cancelled = false;

  const enqueueRender = () => {
    const cachedNow = stripCache.get(key);
    if (cachedNow) {
      onReady(cachedNow);
      return;
    }
    const list = pendingCallbacks.get(key) ?? [];
    if (!list.includes(onReady)) list.push(onReady);
    pendingCallbacks.set(key, list);

    if (!renderQueue.includes(key)) {
      renderQueue.push(key);
    }
    if (!queueRunning) {
      queueRunning = true;
      window.setTimeout(processQueueStep, 12);
    }
  };

  if (glbUrl && !getCachedGlbAsset(glbUrl)) {
    if (!hasFailedGlbAsset(glbUrl)) {
      unsubGlb = onGlbAssetReady(glbUrl, () => {
        if (cancelled) return;
        stripCache.delete(key);
        enqueueRender();
      });
      return () => {
        cancelled = true;
        unsubGlb?.();
        const arr = pendingCallbacks.get(key);
        if (!arr) return;
        const idx = arr.indexOf(onReady);
        if (idx !== -1) arr.splice(idx, 1);
      };
    }
  }

  enqueueRender();

  return () => {
    cancelled = true;
    const arr = pendingCallbacks.get(key);
    if (!arr) return;
    const idx = arr.indexOf(onReady);
    if (idx !== -1) arr.splice(idx, 1);
  };
}

/**
 * Rich shaded 2D Canvas artwork fallback (gradients, drop shadow, rim gloss, custom silhouettes)
 * Ensures there is NEVER a plain flat colored square even before 3D frames finish loading.
 */
export function drawFallbackCosmetic2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  key: string,
  angleRad: number
) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;

  const isCoins = key === 'bcoins';
  const cos = isCoins ? null : getCosmetic(key);
  const primary = isCoins ? '#FFE600' : cos!.primaryColor;
  const secondary = isCoins ? '#FF8A00' : cos!.secondaryColor;
  const accent = isCoins ? '#FFFBEB' : cos!.accentColor;
  const rarityHex = isCoins ? '#FFE600' : RARITY_COLORS[cos!.rarity].hex;

  // Radial studio glow backdrop
  const bg = ctx.createRadialGradient(cx, cy * 0.85, 6, cx, cy, w * 0.52);
  bg.addColorStop(0, rarityHex + '55');
  bg.addColorStop(0.65, secondary + 'CC');
  bg.addColorStop(1, '#090D16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Drop shadow on floor
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.84, w * 0.24, h * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.86 + Math.cos(angleRad) * 0.14, 1);

  const grad = ctx.createLinearGradient(-w * 0.25, -h * 0.3, w * 0.25, h * 0.3);
  grad.addColorStop(0, accent);
  grad.addColorStop(0.45, primary);
  grad.addColorStop(1, secondary);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#090D16';
  ctx.lineWidth = 3;

  if (isCoins) {
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090D16';
    ctx.font = `900 ${Math.round(w * 0.22)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', 0, 2);
  } else if (cos?.type === 'pickaxe') {
    ctx.rotate(-0.45);
    ctx.fillRect(-4, -h * 0.28, 8, h * 0.56);
    ctx.strokeRect(-4, -h * 0.28, 8, h * 0.56);
    ctx.beginPath();
    ctx.roundRect(-w * 0.24, -h * 0.32, w * 0.48, h * 0.16, 6);
    ctx.fill();
    ctx.stroke();
  } else if (cos?.type === 'glider') {
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.22);
    ctx.lineTo(w * 0.36, h * 0.1);
    ctx.lineTo(w * 0.12, h * 0.18);
    ctx.lineTo(0, h * 0.06);
    ctx.lineTo(-w * 0.12, h * 0.18);
    ctx.lineTo(-w * 0.36, h * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cos?.type === 'spray') {
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.26);
    ctx.lineTo(w * 0.24, -h * 0.16);
    ctx.lineTo(w * 0.2, h * 0.12);
    ctx.lineTo(0, h * 0.28);
    ctx.lineTo(-w * 0.2, h * 0.12);
    ctx.lineTo(-w * 0.24, -h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cos?.type === 'backbling') {
    ctx.beginPath();
    ctx.roundRect(-w * 0.18, -h * 0.22, w * 0.36, h * 0.44, 12);
    ctx.fill();
    ctx.stroke();
  } else if (cos?.type === 'wrap') {
    ctx.fillRect(-w * 0.28, -h * 0.08, w * 0.56, h * 0.16);
    ctx.strokeRect(-w * 0.28, -h * 0.08, w * 0.56, h * 0.16);
  } else {
    // Stylized Hero Silhouette bust
    ctx.beginPath();
    ctx.arc(0, -h * 0.16, w * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-w * 0.2, -h * 0.01, w * 0.4, h * 0.3, 10);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
