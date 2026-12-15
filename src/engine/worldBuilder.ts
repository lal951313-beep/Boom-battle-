import * as THREE from 'three';
import { BOSS_KING_SPAWN, BOSS_MIDGARD_SPAWN, POIS } from '../data/catalog';
import { MaterialType } from '../types/game';
import {
  createMetalPBR,
  createMossyStonePBR,
  createSkyDomeRig,
  createStylizedMaterial,
  createStylizedMesh,
  createWoodPBR,
  SkyDomeUniforms,
} from './celMaterials';
import { sampleProceduralTerrain } from './proceduralTerrain';
import { findNearestDryLand, groundHeightAt, terrainSlopeAt } from './terrain';
import { buildAllBritishLandmarks } from './worldLandmarks';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  slopeAxis?: 'x' | 'z';
  yEnd?: number;
}

export interface DoorNode {
  id: string;
  pivot: THREE.Group;
  x: number;
  y: number;
  z: number;
  open: boolean;
  openProgress: number;
  collider: ColliderBox;
}

export interface VehicleSpawn {
  id: string;
  kind: 'sport_red' | 'jeep_green' | 'gold_rare';
  name: string;
  x: number;
  z: number;
  yaw: number;
  maxHp: number;
}

export interface HarvestNode {
  id: string;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  material: MaterialType;
  hp: number;
  maxHp: number;
  yieldAmount: number;
  destroyed: boolean;
}

export type ChestRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ChestNode {
  id: string;
  rarity: ChestRarity;
  mesh: THREE.Group;
  lidPivot: THREE.Group;
  glow: THREE.Mesh;
  lightBeam: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  opened: boolean;
  destroyed: boolean;
  openAnim: number;
}

export interface ThermalVent {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface WorldBuildResult {
  colliders: ColliderBox[];
  walkableSurfaces: WalkableSurface[];
  doors: DoorNode[];
  vehicleSpawns: VehicleSpawn[];
  harvestNodes: HarvestNode[];
  chests: ChestNode[];
  thermalVents: ThermalVent[];
  animatedParts: {
    waterfallStrips: THREE.Mesh[];
    windmillBlades: THREE.Group[];
    ferrisWheel: THREE.Group | null;
    aerialCrests: THREE.Mesh[];
    aerialFlags: THREE.Mesh[];
    lavaPool: THREE.Mesh | null;
    clouds: THREE.Group;
    volcanoSmokePuffs: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }>;
    swampFogLayers: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>;
    sunRays: THREE.Group | null;
    sunDisc: THREE.Mesh | null;
    skyUniforms: SkyDomeUniforms;
    lampBulbMat: THREE.MeshStandardMaterial;
    dustMotes: THREE.Group | null;
    grassUniforms: { uTime: { value: number } };
    detailMeshes?: THREE.Object3D[];
  };
}

function makeSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function addBoxCollider(
  colliders: ColliderBox[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number
): ColliderBox {
  const box: ColliderBox = {
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minY: cy - sy / 2,
    maxY: cy + sy / 2,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2,
  };
  colliders.push(box);
  return box;
}

function createBoomBalloonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#EAB308';
    for (let x = 0; x < 512; x += 64) {
      ctx.fillRect(x, 0, 32, 256);
    }

    for (const cx of [128, 384]) {
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.arc(cx, 128, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#00E5FF';
      ctx.stroke();

      ctx.font = '900 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFE600';
      ctx.fillText('BOOM', cx, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBattleBus(): THREE.Group {
  const bus = new THREE.Group();

  const body = createStylizedMesh(new THREE.BoxGeometry(3.4, 2.35, 9.4), '#0284C7', {
    roughness: 0.28,
    metalness: 0.5,
  });
  body.position.set(0, 2.0, -0.3);
  bus.add(body);

  const hood = createStylizedMesh(new THREE.BoxGeometry(3.1, 1.45, 2.1), '#00D4FF', {
    roughness: 0.25,
    metalness: 0.55,
  });
  hood.position.set(0, 1.55, 5.2);
  bus.add(hood);

  const roof = createStylizedMesh(new THREE.BoxGeometry(3.55, 0.35, 9.6), '#F8FAFC', {
    roughness: 0.3,
  });
  roof.position.set(0, 3.28, -0.3);
  bus.add(roof);

  const neonMat = createStylizedMaterial('#00E5FF', {
    emissive: '#00E5FF',
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  for (const sx of [-1.74, 1.74]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 9.2), neonMat);
    strip.position.set(sx, 1.35, -0.3);
    bus.add(strip);
  }
  const underglow = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.12, 8.8),
    createStylizedMaterial('#FF2E88', { emissive: '#FF2E88', emissiveIntensity: 1.5 })
  );
  underglow.position.set(0, 0.85, -0.3);
  bus.add(underglow);

  const windowGlassMat = createStylizedMaterial('#BAE6FD', {
    roughness: 0.1,
    metalness: 0.35,
    transparent: true,
    opacity: 0.55,
  });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.0, 0.22), windowGlassMat);
  windshield.position.set(0, 2.65, 4.38);
  bus.add(windshield);

  const passengerColors = ['#FFE600', '#FF2E88', '#2EE56B', '#F97316', '#A855F7', '#38BDF8'];
  for (let row = 0; row < 3; row++) {
    const pz = 2.1 - row * 2.2;
    for (const sx of [-1.71, 1.71]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 1.65), windowGlassMat);
      win.position.set(sx, 2.55, pz);
      bus.add(win);
    }
    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col;
      const px = col === 0 ? -0.95 : 0.95;
      const torso = createStylizedMesh(
        new THREE.CapsuleGeometry(0.32, 0.45, 4, 8),
        passengerColors[idx % passengerColors.length],
        { roughness: 0.4 }
      );
      torso.position.set(px, 2.15, pz);
      const head = createStylizedMesh(new THREE.SphereGeometry(0.28, 8, 8), '#FDBA74', { roughness: 0.5 });
      head.position.set(px, 2.7, pz);
      bus.add(torso, head);
    }
  }

  for (const side of [-1, 1]) {
    const wing = createStylizedMesh(new THREE.BoxGeometry(5.6, 0.22, 2.4), '#0EA5E9', {
      roughness: 0.25,
      metalness: 0.65,
    });
    wing.position.set(side * 4.2, 2.0, -0.4);
    wing.rotation.z = side * 0.08;
    const wingTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.26, 2.45),
      createStylizedMaterial('#FFE600', { emissive: '#FFE600', emissiveIntensity: 0.9 })
    );
    wingTip.position.set(side * 6.9, 2.22, -0.4);
    bus.add(wing, wingTip);
  }

  const wheelMat = createStylizedMaterial('#090D16', { roughness: 0.5 });
  const rimGlowMat = createStylizedMaterial('#00E5FF', { emissive: '#00E5FF', emissiveIntensity: 1.4 });
  for (const wx of [-1.85, 1.85]) {
    for (const wz of [-2.9, 3.2]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 14), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.75, wz);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 14), rimGlowMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(wx + (wx > 0 ? 0.28 : -0.28), 0.75, wz);
      bus.add(wheel, rim);
    }
  }

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 3.2, 10),
    createStylizedMaterial('#FB923C', { emissive: '#F97316', emissiveIntensity: 1.15, rimStrength: 0 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 1.85, -6.4);
  bus.add(flame);

  const balloonTex = createBoomBalloonTexture();
  const balloon = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 22, 16),
    createStylizedMaterial('#FFFFFF', { map: balloonTex, roughness: 0.35, metalness: 0.12 })
  );
  balloon.scale.set(1, 1.14, 1.32);
  balloon.position.y = 11.2;
  bus.add(balloon);

  const balloonBand = createStylizedMesh(new THREE.TorusGeometry(5.66, 0.34, 8, 24), '#00E5FF', {
    emissive: '#00E5FF',
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.5,
  });
  balloonBand.rotation.x = Math.PI / 2;
  balloonBand.position.y = 11.2;
  bus.add(balloonBand);

  const cableMat = createStylizedMaterial('#334155', { metalness: 0.75 });
  for (const cx of [-1.6, 1.6]) {
    for (const cz of [-2.8, 2.8]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), cableMat);
      cable.position.set(cx, 5.8, cz);
      bus.add(cable);
    }
  }

  return bus;
}

function pickChestRarity(id: string): ChestRarity {
  if (id.includes('top') || id.includes('boss') || id.includes('pico_0')) {
    return 'legendary';
  }
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100;
  if (h < 14) return 'legendary';
  if (h < 32) return 'epic';
  if (h < 62) return 'rare';
  return 'common';
}

export function spawnChest(
  scene: THREE.Scene,
  chests: ChestNode[],
  id: string,
  x: number,
  z: number,
  yOverride?: number,
  forcedRarity?: ChestRarity
) {
  const y = yOverride ?? groundHeightAt(x, z);
  const rarity = forcedRarity ?? pickChestRarity(id);
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const metal = createMetalPBR(4);

  const palette: Record<ChestRarity, { base: string; trim: string; lid: string; beam: string; lock: string }> = {
    common: { base: '#8B5A2B', trim: '#64748B', lid: '#78350F', beam: '#FEF3C7', lock: '#CBD5E1' },
    rare: { base: '#1E3A8A', trim: '#38BDF8', lid: '#1D4ED8', beam: '#38BDF8', lock: '#BAE6FD' },
    epic: { base: '#4C1D95', trim: '#C084FC', lid: '#6D28D9', beam: '#C084FC', lock: '#F0ABFC' },
    legendary: { base: '#B45309', trim: '#FACC15', lid: '#D97706', beam: '#FDE047', lock: '#FEF08A' },
  };
  const pal = palette[rarity];

  const base = createStylizedMesh(new THREE.BoxGeometry(1.45, 0.74, 0.96), pal.base, {
    roughness: rarity === 'common' ? 0.65 : 0.25,
    metalness: rarity === 'common' ? 0.15 : 0.72,
    bumpMap: metal.bumpMap,
    bumpScale: 0.02,
  });
  base.position.y = 0.37;
  group.add(base);

  for (const sx of [-0.56, 0, 0.56]) {
    const band = createStylizedMesh(new THREE.BoxGeometry(0.14, 0.78, 1.02), pal.trim, {
      roughness: 0.18,
      metalness: 0.9,
      emissive: rarity === 'common' ? '#000000' : pal.trim,
      emissiveIntensity: rarity === 'legendary' ? 0.35 : rarity === 'common' ? 0 : 0.22,
    });
    band.position.set(sx, 0.39, 0);
    group.add(band);
  }

  const frontLock = createStylizedMesh(new THREE.OctahedronGeometry(0.14, 0), pal.lock, {
    emissive: pal.beam,
    emissiveIntensity: rarity === 'common' ? 0.2 : 1.0,
    roughness: 0.15,
    metalness: 0.85,
  });
  frontLock.scale.set(1.1, 1.3, 0.55);
  frontLock.position.set(0, 0.68, 0.5);
  group.add(frontLock);

  if (rarity === 'epic' || rarity === 'legendary') {
    for (const rx of [-0.32, 0.32]) {
      const rune = createStylizedMesh(new THREE.BoxGeometry(0.14, 0.22, 0.06), pal.lock, {
        emissive: pal.beam,
        emissiveIntensity: 1.25,
        roughness: 0.1,
      });
      rune.position.set(rx, 0.4, 0.49);
      group.add(rune);
    }
  }

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.1, 0.99),
    new THREE.MeshBasicMaterial({
      color: pal.beam,
      transparent: true,
      opacity: rarity === 'common' ? 0.35 : 0.8,
    })
  );
  glow.position.y = 0.74;
  group.add(glow);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.74, -0.48);

  const lid = createStylizedMesh(
    new THREE.CylinderGeometry(0.48, 0.48, 1.44, 14, 1, false, 0, Math.PI),
    pal.lid,
    {
      roughness: rarity === 'common' ? 0.6 : 0.22,
      metalness: rarity === 'common' ? 0.15 : 0.82,
      bumpMap: metal.bumpMap,
      bumpScale: 0.015,
    }
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.48);
  lidPivot.add(lid);

  for (const sx of [-0.56, 0, 0.56]) {
    const lidBand = createStylizedMesh(
      new THREE.CylinderGeometry(0.505, 0.505, 0.14, 14, 1, false, 0, Math.PI),
      pal.trim,
      { roughness: 0.16, metalness: 0.92 }
    );
    lidBand.rotation.z = Math.PI / 2;
    lidBand.position.set(sx, 0, 0.48);
    lidPivot.add(lidBand);
  }
  group.add(lidPivot);

  const lightBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.75, 4.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: pal.beam,
      transparent: true,
      opacity: rarity === 'legendary' ? 0.65 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  lightBeam.position.y = 2.6;
  lightBeam.visible = false;
  group.add(lightBeam);

  scene.add(group);
  chests.push({
    id,
    rarity,
    mesh: group,
    lidPivot,
    glow,
    lightBeam,
    x,
    y,
    z,
    hp: 100,
    maxHp: 100,
    opened: false,
    destroyed: false,
    openAnim: 0,
  });
}

export function buildWorldAtmosphere(scene: THREE.Scene): WorldBuildResult {
  const rand = makeSeededRandom(20261210);
  const skyRig = createSkyDomeRig();
  scene.add(skyRig.mesh);

  const dustMotes = new THREE.Group();
  const dustMat = new THREE.MeshBasicMaterial({
    color: '#FEF9C3',
    transparent: true,
    opacity: 0.48,
  });
  const dustGeo = new THREE.SphereGeometry(0.14, 5, 5);
  for (let d = 0; d < 64; d++) {
    const mote = new THREE.Mesh(dustGeo, dustMat);
    mote.position.set((rand() - 0.5) * 600, 3 + rand() * 18, (rand() - 0.5) * 600);
    dustMotes.add(mote);
  }
  scene.add(dustMotes);

  const sunDir = new THREE.Vector3(0.55, 0.62, 0.45).normalize();
  const sunPos = sunDir.clone().multiplyScalar(2900);
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(115, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  sunDisc.position.copy(sunPos);
  scene.add(sunDisc);

  const sunRays = new THREE.Group();
  sunRays.position.copy(sunPos);
  sunRays.lookAt(0, 0, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: '#FDE047',
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(280, 1600, 8, 1, true), rayMat);
    ray.position.set(Math.cos((i / 6) * Math.PI * 2) * 85, Math.sin((i / 6) * Math.PI * 2) * 85, 760);
    ray.rotation.x = Math.PI / 2;
    ray.rotation.z = (i / 6) * Math.PI;
    sunRays.add(ray);
  }
  scene.add(sunRays);

  const clouds = new THREE.Group();
  const cloudMat = createStylizedMaterial('#FFFFFF', { roughness: 0.9, rimStrength: 0 });
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    const px = (rand() - 0.5) * 2400;
    const pz = (rand() - 0.5) * 2400;
    const py = 185 + rand() * 44;
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(14 + rand() * 8, 10, 8), cloudMat);
      puff.position.set((p - 1) * 14, rand() * 3.5, (rand() - 0.5) * 7);
      puff.scale.y = 0.52;
      cg.add(puff);
    }
    cg.position.set(px, py, pz);
    clouds.add(cg);
  }
  scene.add(clouds);

  const lampBulbMat = createStylizedMaterial('#FEF08A', {
    emissive: '#FACC15',
    emissiveIntensity: 0.9,
    rimStrength: 0,
  });

  return {
    colliders: [],
    walkableSurfaces: [],
    doors: [],
    vehicleSpawns: [],
    harvestNodes: [],
    chests: [],
    thermalVents: [],
    animatedParts: {
      waterfallStrips: [],
      windmillBlades: [],
      ferrisWheel: null,
      aerialCrests: [],
      aerialFlags: [],
      lavaPool: null,
      clouds,
      volcanoSmokePuffs: [],
      swampFogLayers: [],
      sunRays,
      sunDisc,
      skyUniforms: skyRig.uniforms,
      lampBulbMat,
      dustMotes,
      grassUniforms: { uTime: { value: 0 } },
    },
  };
}

export function populateGlbWorldProps(scene: THREE.Scene, res: WorldBuildResult): void {
  const rand = makeSeededRandom(20261211);
  const { colliders, harvestNodes, chests, vehicleSpawns, animatedParts } = res;
  const wood = createWoodPBR(4);
  const metal = createMetalPBR(4);
  const mossyStone = createMossyStonePBR(4);

  // 0. Build the 6 iconic British Knights POIs & landmarks on the continuous island
  buildAllBritishLandmarks(scene, res);

  // 1. Aerial Sky Beacons & Rotating Crests over all POIs
  POIS.forEach((poi) => {
    const gy = Math.max(0, groundHeightAt(poi.x, poi.z));
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 4.8, 220, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: poi.themeColor,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(poi.x, gy + 115, poi.z);
    scene.add(beam);

    const crest = new THREE.Mesh(
      new THREE.OctahedronGeometry(8.0, 0),
      createStylizedMaterial(poi.themeColor, {
        emissive: poi.themeColor,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.75,
        rimStrength: 0,
      })
    );
    crest.position.set(poi.x, Math.max(108, gy + 88), poi.z);
    scene.add(crest);
    animatedParts.aerialCrests.push(crest);
  });

  // 2. Stylized Instanced Trees on walkable slopes of 3D Battle Royale Map.glb
  const oakLimit = 460;
  const pineLimit = 220;
  const totalTrees = oakLimit + pineLimit;

  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.68, 3.6, 7);
  const trunkMat = createStylizedMaterial('#92400E', {
    map: wood.map,
    bumpMap: wood.bumpMap,
    roughness: 0.85,
    rimStrength: 0.15,
  });
  const canopyGeo = new THREE.DodecahedronGeometry(2.55, 1);
  const canopyMat = createStylizedMaterial('#FFFFFF', { roughness: 0.78, rimStrength: 0.25 });
  const upperPuffGeo = new THREE.DodecahedronGeometry(1.75, 1);
  const pineGeo = new THREE.ConeGeometry(2.6, 6.2, 7);
  const pineMat = createStylizedMaterial('#FFFFFF', { roughness: 0.8, rimStrength: 0.22 });

  const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
  const instCanopies = new THREE.InstancedMesh(canopyGeo, canopyMat, oakLimit);
  const instUpperPuffs = new THREE.InstancedMesh(upperPuffGeo, canopyMat, oakLimit);
  const instPines = new THREE.InstancedMesh(pineGeo, pineMat, pineLimit);

  instTrunks.castShadow = true;
  instCanopies.castShadow = true;
  instUpperPuffs.castShadow = true;
  instPines.castShadow = true;
  instCanopies.receiveShadow = true;
  instPines.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placedTrunks = 0;
  let placedCanopies = 0;
  let placedPines = 0;

  for (let attempt = 0; attempt < 5400 && placedTrunks < totalTrees; attempt++) {
    const x = (rand() - 0.5) * 1840;
    const z = (rand() - 0.5) * 1840;
    const sample = sampleProceduralTerrain(x, z);
    const y = sample.height;
    if (y < 2.2) continue;
    if (sample.roadFactor > 0.22 || sample.biome === 'road' || sample.riverFactor > 0.15) continue;
    // Keep Palácio Real, Castelo Real, Caverna grotto, Volcano caldera, and Ponte Britânica span clear
    if (Math.hypot(x, z + 20) < 88) continue;
    if (Math.hypot(x, z + 485) < 88) continue;
    if (Math.hypot(x + 548, z + 482) < 48) continue;
    if (Math.hypot(x - 520, z + 480) < 96) continue;
    if (Math.abs(x - 540) < 28 && z > -75 && z < 155) continue;
    if (Math.hypot(x + 500, z - 460) < 58) continue;

    const { slope } = terrainSlopeAt(x, z);
    if (slope > 0.52) continue;

    // Keep immediate boss spawn arenas clear
    if (Math.hypot(x - BOSS_MIDGARD_SPAWN.x, z - BOSS_MIDGARD_SPAWN.z) < 28) continue;
    if (Math.hypot(x - BOSS_KING_SPAWN.x, z - BOSS_KING_SPAWN.z) < 28) continue;

    const isSnowZone = sample.biome === 'snow' || Math.hypot(x + 500, z - 460) < 220;
    const isColorfulZone = Math.hypot(x - 425, z - 470) < 175;
    const isHighland = y > 32 || isSnowZone;
    if (isHighland && placedPines < pineLimit) {
      const scale = 1.0 + rand() * 0.6;
      dummy.position.set(x, y + 1.8 * scale, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instTrunks.setMatrixAt(placedTrunks++, dummy.matrix);

      dummy.position.set(x, y + 5.1 * scale, z);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instPines.setMatrixAt(placedPines, dummy.matrix);
      cTmp.set(isSnowZone ? (rand() > 0.45 ? '#E2E8F0' : '#0F766E') : rand() > 0.45 ? '#15803D' : '#0F766E');
      instPines.setColorAt(placedPines, cTmp);
      placedPines++;
      addBoxCollider(colliders, x, y + 2.5, z, 1.35 * scale, 5.5, 1.35 * scale);
    } else if (placedCanopies < oakLimit) {
      const isCoastalPalm = y < 5.5;
      const scale = (isCoastalPalm ? 1.15 : 0.92) + rand() * 0.55;
      const trunkStretch = isCoastalPalm ? 1.65 : 1.08;
      dummy.position.set(x, y + 1.7 * scale * trunkStretch, z);
      dummy.rotation.set(isCoastalPalm ? (rand() - 0.5) * 0.16 : 0, rand() * Math.PI * 2, 0);
      dummy.scale.set(scale, scale * trunkStretch, scale);
      dummy.updateMatrix();
      instTrunks.setMatrixAt(placedTrunks++, dummy.matrix);

      dummy.position.set(x, y + (isCoastalPalm ? 6.8 : 4.8) * scale, z);
      dummy.scale.set(
        scale * (isCoastalPalm ? 1.4 : 1.15),
        scale * (isCoastalPalm ? 0.5 : 0.88),
        scale * (isCoastalPalm ? 1.4 : 1.15)
      );
      dummy.updateMatrix();
      instCanopies.setMatrixAt(placedCanopies, dummy.matrix);

      dummy.position.set(x + 0.4 * scale, y + (isCoastalPalm ? 7.9 : 6.4) * scale, z - 0.3 * scale);
      dummy.scale.set(scale * 0.78, scale * 0.66, scale * 0.78);
      dummy.updateMatrix();
      instUpperPuffs.setMatrixAt(placedCanopies, dummy.matrix);

      const canopyHex = isColorfulZone
        ? rand() > 0.5
          ? '#EC4899'
          : '#06B6D4'
        : isCoastalPalm
          ? rand() > 0.5
            ? '#10B981'
            : '#06B6D4'
          : rand() > 0.5
            ? '#16A34A'
            : '#22C55E';
      cTmp.set(canopyHex);
      instCanopies.setColorAt(placedCanopies, cTmp);
      instUpperPuffs.setColorAt(placedCanopies, cTmp.clone().offsetHSL(0, 0, 0.06));
      placedCanopies++;
      addBoxCollider(colliders, x, y + 2.5, z, 1.35 * scale, 5.5, 1.35 * scale);
    } else {
      continue;
    }

    if (placedTrunks <= 360) {
      harvestNodes.push({
        id: `tree_${placedTrunks}`,
        mesh: instTrunks,
        x,
        y,
        z,
        radius: 1.75,
        height: 8,
        material: 'wood',
        hp: 80,
        maxHp: 80,
        yieldAmount: 28,
        destroyed: false,
      });
    }
  }
  instTrunks.count = placedTrunks;
  instCanopies.count = placedCanopies;
  instUpperPuffs.count = placedCanopies;
  instPines.count = placedPines;
  instTrunks.instanceMatrix.needsUpdate = true;
  instCanopies.instanceMatrix.needsUpdate = true;
  instUpperPuffs.instanceMatrix.needsUpdate = true;
  instPines.instanceMatrix.needsUpdate = true;
  if (instCanopies.instanceColor) instCanopies.instanceColor.needsUpdate = true;
  if (instUpperPuffs.instanceColor) instUpperPuffs.instanceColor.needsUpdate = true;
  if (instPines.instanceColor) instPines.instanceColor.needsUpdate = true;
  instTrunks.computeBoundingSphere();
  instCanopies.computeBoundingSphere();
  instUpperPuffs.computeBoundingSphere();
  instPines.computeBoundingSphere();
  scene.add(instTrunks, instCanopies, instUpperPuffs, instPines);

  // 3. Stylized Bushes & Tall Grass Tufts
  const bushCount = 1500;
  const bushGeo = new THREE.DodecahedronGeometry(1.3, 1);
  const bushMat = createStylizedMaterial('#FFFFFF', { roughness: 0.78, rimStrength: 0.22 });
  const instBushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  instBushes.castShadow = true;
  instBushes.receiveShadow = true;
  let placedBushes = 0;
  for (let attempt = 0; attempt < 5600 && placedBushes < bushCount; attempt++) {
    const x = (rand() - 0.5) * 1840;
    const z = (rand() - 0.5) * 1840;
    const sample = sampleProceduralTerrain(x, z);
    const y = sample.height;
    if (y < 1.8 || y > 68) continue;
    if (sample.roadFactor > 0.25 || sample.biome === 'volcanic' || sample.riverFactor > 0.15) continue;
    if (Math.hypot(x, z + 20) < 76) continue;
    if (Math.hypot(x, z + 485) < 76) continue;
    if (Math.hypot(x + 548, z + 482) < 42) continue;
    if (Math.abs(x - 540) < 22 && z > -70 && z < 150) continue;
    if (terrainSlopeAt(x, z).slope > 0.52) continue;
    const sc = 0.75 + rand() * 0.7;
    dummy.position.set(x, y + 0.55 * sc, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * 1.25, sc * 0.85, sc * 1.25);
    dummy.updateMatrix();
    instBushes.setMatrixAt(placedBushes, dummy.matrix);
    const bCol =
      sample.biome === 'snow'
        ? '#CBD5E1'
        : Math.hypot(x - 425, z - 470) < 165
          ? rand() > 0.5
            ? '#34D399'
            : '#F472B6'
          : rand() > 0.5
            ? '#22C55E'
            : '#15803D';
    cTmp.set(bCol);
    instBushes.setColorAt(placedBushes, cTmp);
    placedBushes++;
  }
  instBushes.count = placedBushes;
  instBushes.instanceMatrix.needsUpdate = true;
  if (instBushes.instanceColor) instBushes.instanceColor.needsUpdate = true;
  instBushes.computeBoundingSphere();
  scene.add(instBushes);

  const grassUniforms = animatedParts.grassUniforms;
  const bladeGeo = new THREE.ConeGeometry(0.45, 1.45, 4);
  bladeGeo.translate(0, 0.72, 0);
  const bladeMat = createStylizedMaterial('#3DDC00', { roughness: 0.75, rimStrength: 0.25 });
  bladeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sway = sin(uTime * 2.4 + position.y * 1.5) * 0.22 * clamp(position.y / 1.4, 0.0, 1.0);
         transformed.x += sway;`
      );
  };
  bladeMat.customProgramCacheKey = () => 'boom_swaying_grass_glb_v1';

  const grassCount = 3200;
  const instGrass = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  let placedGrass = 0;
  for (let attempt = 0; attempt < 8200 && placedGrass < grassCount; attempt++) {
    const x = (rand() - 0.5) * 1820;
    const z = (rand() - 0.5) * 1820;
    const sample = sampleProceduralTerrain(x, z);
    const y = sample.height;
    if (y < 1.8 || y > 58) continue;
    if (sample.biome === 'volcanic' || sample.biome === 'snow' || sample.roadFactor > 0.3 || sample.riverFactor > 0.15) {
      continue;
    }
  if (Math.hypot(x, z + 20) < 62) continue;
    if (Math.hypot(x, z + 485) < 62) continue;
    if (Math.hypot(x + 548, z + 482) < 38) continue;
    if (terrainSlopeAt(x, z).slope > 0.48) continue;
    const sc = 0.8 + rand() * 0.85;
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * 1.2, sc, sc * 1.2);
    dummy.updateMatrix();
    instGrass.setMatrixAt(placedGrass, dummy.matrix);
    cTmp.set(rand() > 0.5 ? '#3DDC00' : '#65A30D');
    instGrass.setColorAt(placedGrass, cTmp);
    placedGrass++;
  }
  instGrass.count = placedGrass;
  instGrass.instanceMatrix.needsUpdate = true;
  if (instGrass.instanceColor) instGrass.instanceColor.needsUpdate = true;
  instGrass.computeBoundingSphere();
  scene.add(instGrass);

  // 3B. Colorful Stylized Wildflower Clusters across Meadows & Cachoeira Colorida
  const flowerCount = 900;
  const flowerGeo = new THREE.ConeGeometry(0.32, 0.45, 5);
  flowerGeo.rotateX(Math.PI);
  const flowerMat = createStylizedMaterial('#FFFFFF', { roughness: 0.6, rimStrength: 0.2 });
  const instFlowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerCols = ['#FACC15', '#EC4899', '#38BDF8', '#F97316', '#FFFFFF'];
  let placedFlowers = 0;
  for (let attempt = 0; attempt < 3200 && placedFlowers < flowerCount; attempt++) {
    const x = (rand() - 0.5) * 1700;
    const z = (rand() - 0.5) * 1700;
    const s = sampleProceduralTerrain(x, z);
    if (s.height < 2.2 || s.height > 40 || s.biome !== 'grass' || s.roadFactor > 0.25) continue;
    if (Math.hypot(x, z + 20) < 65 || Math.hypot(x, z + 485) < 65) continue;
    dummy.position.set(x, s.height + 0.35, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.6);
    dummy.updateMatrix();
    instFlowers.setMatrixAt(placedFlowers, dummy.matrix);
    cTmp.set(flowerCols[placedFlowers % flowerCols.length]);
    instFlowers.setColorAt(placedFlowers, cTmp);
    placedFlowers++;
  }
  instFlowers.count = placedFlowers;
  instFlowers.instanceMatrix.needsUpdate = true;
  if (instFlowers.instanceColor) instFlowers.instanceColor.needsUpdate = true;
  instFlowers.computeBoundingSphere();
  scene.add(instFlowers);
  animatedParts.detailMeshes = [instGrass, instFlowers, instBushes];

  // 4. Harvestable Rocks & Supply Metal Crates
  let rockCrateIdx = 0;
  for (let attempt = 0; attempt < 420 && rockCrateIdx < 96; attempt++) {
    const rx = (rand() - 0.5) * 1800;
    const rz = (rand() - 0.5) * 1800;
    const ry = groundHeightAt(rx, rz);
    if (ry < 2.0) continue;
    if (terrainSlopeAt(rx, rz).slope > 0.48) continue;
    if (Math.hypot(rx - BOSS_MIDGARD_SPAWN.x, rz - BOSS_MIDGARD_SPAWN.z) < 20) continue;
    if (Math.hypot(rx - BOSS_KING_SPAWN.x, rz - BOSS_KING_SPAWN.z) < 20) continue;

    const isMetal = rockCrateIdx % 3 === 0;
    if (isMetal) {
      const box = createStylizedMesh(
        new THREE.BoxGeometry(3.2, 2.3, 2.2),
        rockCrateIdx % 2 === 0 ? '#0284C7' : '#DC2626',
        {
          roughness: 0.3,
          metalness: 0.7,
          bumpMap: metal.bumpMap,
        }
      );
      box.position.set(rx, ry + 1.15, rz);
      box.rotation.y = rand() * Math.PI;
      scene.add(box);
      addBoxCollider(colliders, rx, ry + 1.15, rz, 3.0, 2.3, 3.0);
      harvestNodes.push({
        id: `metal_${rockCrateIdx}`,
        mesh: box,
        x: rx,
        y: ry,
        z: rz,
        radius: 2.2,
        height: 2.5,
        material: 'metal',
        hp: 110,
        maxHp: 110,
        yieldAmount: 32,
        destroyed: false,
      });
    } else {
      const rock = createStylizedMesh(new THREE.DodecahedronGeometry(1.9 + rand() * 0.75, 1), '#FFFFFF', {
        map: mossyStone.map,
        bumpMap: mossyStone.bumpMap,
        bumpScale: 0.08,
        roughness: 0.78,
      });
      rock.position.set(rx, ry + 0.95, rz);
      rock.scale.set(1.2, 0.78, 1.1);
      rock.rotation.set(rand(), rand(), rand());
      scene.add(rock);
      addBoxCollider(colliders, rx, ry + 1.15, rz, 3.6, 2.8, 3.6);
      harvestNodes.push({
        id: `rock_${rockCrateIdx}`,
        mesh: rock,
        x: rx,
        y: ry,
        z: rz,
        radius: 2.0,
        height: 2.8,
        material: 'stone',
        hp: 95,
        maxHp: 95,
        yieldAmount: 30,
        destroyed: false,
      });
    }
    rockCrateIdx++;
  }

  // 5. Loot Chests across all 7 POIs + Wild Hillsides
  POIS.forEach((poi, pIdx) => {
    for (let c = 0; c < 4; c++) {
      if (poi.id === 'ponte_britanica' && c === 0) {
        spawnChest(scene, chests, `chest_poi_${poi.id}_${c}`, 540, 40, 13.5, 'legendary');
        continue;
      }
      if (poi.id === 'palacio_real' && c === 0) {
        spawnChest(scene, chests, `chest_poi_${poi.id}_${c}`, 0, -54, groundHeightAt(0, -54) + 0.1, 'legendary');
        continue;
      }
      if (poi.id === 'castelo_real' && c === 0) {
        spawnChest(scene, chests, `chest_poi_${poi.id}_${c}`, 0, -509, groundHeightAt(0, -509) + 0.1, 'legendary');
        continue;
      }
      if (poi.id === 'caverna_esquecida' && c === 0) {
        // Hidden deep inside the walkable crystal grotto!
        spawnChest(scene, chests, `chest_poi_${poi.id}_${c}`, -562, -508, 19.25, 'legendary');
        continue;
      }
      const ang = (c / 4) * Math.PI * 2 + pIdx * 0.6;
      const dist = poi.id === 'vulcao_ativo' ? 88 + c * 14 : c === 0 ? 18 : 38 + c * 18;
      const spot = findNearestDryLand(poi.x + Math.cos(ang) * dist, poi.z + Math.sin(ang) * dist, 1.8, 0.45);
      const forced: ChestRarity | undefined = c === 0 && pIdx === 1 ? 'legendary' : undefined;
      spawnChest(scene, chests, `chest_poi_${poi.id}_${c}`, spot.x, spot.z, spot.y, forced);
    }
  });

  for (let i = 0; i < 24; i++) {
    const cx = (rand() - 0.5) * 1650;
    const cz = (rand() - 0.5) * 1650;
    const spot = findNearestDryLand(cx, cz, 1.8, 0.45);
    spawnChest(scene, chests, `chest_wild_${i}`, spot.x, spot.z, spot.y);
  }

  // 6. 3 Distinct Driveable Vehicles snapped onto road clearings
  const v1 = findNearestDryLand(-165, 145, 2.0, 0.35);
  const v2 = findNearestDryLand(260, 295, 2.0, 0.35);
  const v3 = findNearestDryLand(535, -80, 2.0, 0.35);
  vehicleSpawns.push(
    {
      id: 'veh_sport_red',
      kind: 'sport_red',
      name: 'Relâmpago Boom',
      x: v1.x,
      z: v1.z,
      yaw: Math.PI * 0.35,
      maxHp: 620,
    },
    {
      id: 'veh_jeep_green',
      kind: 'jeep_green',
      name: 'Jipe Real',
      x: v2.x,
      z: v2.z,
      yaw: 0.55,
      maxHp: 950,
    },
    {
      id: 'veh_gold_rare',
      kind: 'gold_rare',
      name: 'Carro de Ouro',
      x: v3.x,
      z: v3.z,
      yaw: 0.05,
      maxHp: 780,
    }
  );
}
