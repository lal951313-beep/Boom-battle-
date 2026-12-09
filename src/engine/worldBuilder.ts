import * as THREE from 'three';
import { POIS } from '../data/catalog';
import { MaterialType } from '../types/game';
import {
  createAnimatedWaterMaterial,
  createBrickPBR,
  createCrackedStonePBR,
  createMarblePBR,
  createMetalPBR,
  createMossyStonePBR,
  createSkyDomeRig,
  createStylizedMaterial,
  createStylizedMesh,
  createWoodPBR,
  SkyDomeUniforms,
} from './celMaterials';
import { BRIDGE_CROSSINGS, distanceToRiver, distanceToRoad, groundHeightAt, MOUNTAIN_PEAKS, ROAD_SEGMENTS, WATER_LEVEL } from './terrain';

export const WATERFALL_CENTER = { x: -640, z: 480 };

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

    // Stripes
    ctx.fillStyle = '#EAB308';
    for (let x = 0; x < 512; x += 64) {
      ctx.fillRect(x, 0, 32, 256);
    }

    // Center dark boom badge + bold yellow/red BOOM text on both sides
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

  // Turquoise-Blue School Bus Main Body
  const body = createStylizedMesh(new THREE.BoxGeometry(3.4, 2.35, 9.4), '#0284C7', {
    roughness: 0.28,
    metalness: 0.5,
  });
  body.position.set(0, 2.0, -0.3);
  bus.add(body);

  // Classic front engine nose
  const hood = createStylizedMesh(new THREE.BoxGeometry(3.1, 1.45, 2.1), '#00D4FF', {
    roughness: 0.25,
    metalness: 0.55,
  });
  hood.position.set(0, 1.55, 5.2);
  bus.add(hood);

  // School bus roof cap + neon rail
  const roof = createStylizedMesh(new THREE.BoxGeometry(3.55, 0.35, 9.6), '#F8FAFC', {
    roughness: 0.3,
  });
  roof.position.set(0, 3.28, -0.3);
  bus.add(roof);

  // Bright Neon Side Trim + Underglow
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

  // Side windows + Visible Seated Passengers inside!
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
    // Two visible seated passengers per row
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

  // Airplane Wings mounted to flanks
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

  // 4 Glowing Wheels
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

  // Rear Jet Flame
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 3.2, 10),
    createStylizedMaterial('#FB923C', { emissive: '#F97316', emissiveIntensity: 1.15, rimStrength: 0 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 1.85, -6.4);
  bus.add(flame);

  // Giant Yellow Balloon with BOOM logo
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

/**
 * Baú Dourado estilo Fortnite:
 * Tampa curva articulada, metal dourado com brilho, runas frontais, luz vazando pelas frestas
 * e cone de luz vertical que sobe ao abrir.
 */
function pickChestRarity(id: string): ChestRarity {
  if (id.includes('top') || id.includes('caverna') || id.includes('vulcao_0') || id.includes('midgard')) {
    return 'legendary';
  }
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100;
  if (h < 12) return 'legendary';
  if (h < 28) return 'epic';
  if (h < 58) return 'rare';
  return 'common';
}

function spawnChest(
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
  frontLock.position.set(0, 0.68, 0.50);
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

  // 4m Vertical Light Beam (visible when opened!)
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

function addInteriorFurniture(
  group: THREE.Group,
  w: number,
  d: number,
  floorY: number,
  style: 'house' | 'hall' | 'barn' | 'swamp' | 'volcano'
) {
  const wood = createWoodPBR(4);
  const metal = createMetalPBR(4);

  // Warm Interior Window Light Beams
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#FEF08A',
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.0, 5.2, 8, 1, true), beamMat);
    beam.position.set(sx * (w * 0.28), floorY + 2.1, -d * 0.1);
    beam.rotation.z = sx * 0.52;
    group.add(beam);
  }

  // Table in center/left
  const tableTop = createStylizedMesh(new THREE.BoxGeometry(2.6, 0.18, 1.5), '#92400E', {
    map: wood.map,
    bumpMap: wood.bumpMap,
    roughness: 0.55,
  });
  tableTop.position.set(-w * 0.22, floorY + 0.92, -d * 0.12);
  group.add(tableTop);
  for (const lx of [-1.1, 1.1]) {
    for (const lz of [-0.6, 0.6]) {
      const leg = createStylizedMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), '#78350F', { roughness: 0.7 });
      leg.position.set(-w * 0.22 + lx, floorY + 0.45, -d * 0.12 + lz);
      group.add(leg);
    }
  }

  // Sofa
  const sofaBase = createStylizedMesh(new THREE.BoxGeometry(3.2, 0.55, 1.3), '#991B1B', { roughness: 0.78 });
  sofaBase.position.set(w * 0.22, floorY + 0.28, -d * 0.25);
  const sofaBack = createStylizedMesh(new THREE.BoxGeometry(3.2, 0.8, 0.35), '#7F1D1D', { roughness: 0.78 });
  sofaBack.position.set(w * 0.22, floorY + 0.72, -d * 0.25 - 0.48);
  group.add(sofaBase, sofaBack);

  // Bed
  const bedFrame = createStylizedMesh(new THREE.BoxGeometry(2.1, 0.45, 3.0), '#78350F', {
    map: wood.map,
    roughness: 0.65,
  });
  bedFrame.position.set(w * 0.28, floorY + 0.24, d * 0.2);
  const mattress = createStylizedMesh(new THREE.BoxGeometry(1.9, 0.25, 2.8), '#F8FAFC', { roughness: 0.85 });
  mattress.position.set(w * 0.28, floorY + 0.55, d * 0.2);
  const blanket = createStylizedMesh(new THREE.BoxGeometry(1.94, 0.12, 1.7), '#1D4ED8', { roughness: 0.8 });
  blanket.position.set(w * 0.28, floorY + 0.68, d * 0.2 + 0.52);
  const pillow = createStylizedMesh(new THREE.BoxGeometry(1.3, 0.18, 0.55), '#FFFFFF', { roughness: 0.85 });
  pillow.position.set(w * 0.28, floorY + 0.72, d * 0.2 - 0.95);
  group.add(bedFrame, mattress, blanket, pillow);

  // Kitchen Counter (Cozinha) along left back wall
  const counter = createStylizedMesh(new THREE.BoxGeometry(3.4, 1.05, 1.15), '#E2E8F0', {
    roughness: 0.35,
    metalness: 0.25,
  });
  counter.position.set(-w * 0.22, floorY + 0.52, -d * 0.36);
  const counterTop = createStylizedMesh(new THREE.BoxGeometry(3.5, 0.12, 1.25), '#334155', {
    roughness: 0.2,
    metalness: 0.65,
  });
  counterTop.position.set(-w * 0.22, floorY + 1.08, -d * 0.36);
  group.add(counter, counterTop);

  if (style === 'hall') {
    // Torres Inglesas Grand Hall: Fireplace + Framed Paintings!
    const hearth = createStylizedMesh(new THREE.BoxGeometry(3.6, 3.2, 1.4), '#475569', { roughness: 0.8 });
    hearth.position.set(0, floorY + 1.6, -d / 2 + 0.95);
    const fireEmber = createStylizedMesh(new THREE.DodecahedronGeometry(0.65, 0), '#F97316', {
      emissive: '#EF4444',
      emissiveIntensity: 1.4,
    });
    fireEmber.position.set(0, floorY + 0.65, -d / 2 + 1.25);
    group.add(hearth, fireEmber);

    // Framed Paintings (Quadros)
    for (const px of [-w * 0.28, w * 0.28]) {
      const frame = createStylizedMesh(new THREE.BoxGeometry(2.2, 1.6, 0.16), '#D4AF37', {
        metalness: 0.85,
        roughness: 0.2,
      });
      frame.position.set(px, floorY + 2.8, -d / 2 + 0.32);
      const canvasArt = createStylizedMesh(new THREE.BoxGeometry(1.85, 1.25, 0.18), '#1D4ED8', {
        roughness: 0.5,
      });
      canvasArt.position.set(px, floorY + 2.8, -d / 2 + 0.34);
      group.add(frame, canvasArt);
    }
  } else if (style === 'barn') {
    // Fazenda Fria Barn: Hay Bales (Feno) & 3D Tractor!
    for (const [hx, hz] of [
      [-w * 0.34, d * 0.18],
      [-w * 0.34, d * 0.32],
      [-w * 0.24, d * 0.25],
    ]) {
      const hay = createStylizedMesh(new THREE.BoxGeometry(1.6, 1.0, 1.2), '#EAB308', { roughness: 0.92 });
      hay.position.set(hx, floorY + 0.5, hz);
      group.add(hay);
    }

    // 3D Parked Tractor inside Barn
    const tractor = new THREE.Group();
    tractor.position.set(-w * 0.08, floorY, d * 0.15);
    const hood = createStylizedMesh(new THREE.BoxGeometry(1.8, 1.35, 2.4), '#DC2626', {
      roughness: 0.28,
      metalness: 0.45,
    });
    hood.position.set(0, 1.2, 0.5);
    const cab = createStylizedMesh(new THREE.BoxGeometry(1.7, 1.6, 1.5), '#38BDF8', {
      roughness: 0.1,
      metalness: 0.7,
      transparent: true,
      opacity: 0.78,
    });
    cab.position.set(0, 2.1, -0.8);
    tractor.add(hood, cab);
    for (const sx of [-1.05, 1.05]) {
      const rearWheel = createStylizedMesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 14), '#18181B', {
        roughness: 0.8,
      });
      rearWheel.rotation.z = Math.PI / 2;
      rearWheel.position.set(sx, 0.85, -0.85);
      const frontWheel = createStylizedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.38, 12), '#18181B', {
        roughness: 0.8,
      });
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(sx * 0.85, 0.5, 1.15);
      tractor.add(rearWheel, frontWheel);
    }
    group.add(tractor);
  } else if (style === 'swamp') {
    // Pântano Sombrio Cabin: Potion Brewing Table + Neon Tank!
    const potTank = createStylizedMesh(new THREE.CylinderGeometry(0.85, 0.85, 2.2, 12), '#06B6D4', {
      emissive: '#22C55E',
      emissiveIntensity: 0.65,
      metalness: 0.5,
      roughness: 0.2,
    });
    potTank.position.set(-w * 0.3, floorY + 1.1, d * 0.22);
    group.add(potTank);

    for (const px of [-0.5, 0, 0.5]) {
      const flask = createStylizedMesh(new THREE.SphereGeometry(0.22, 10, 8), px === 0 ? '#22C55E' : '#38BDF8', {
        emissive: px === 0 ? '#22C55E' : '#38BDF8',
        emissiveIntensity: 0.9,
        roughness: 0.1,
      });
      flask.position.set(-w * 0.22 + px, floorY + 1.2, -d * 0.12);
      group.add(flask);
    }
  } else if (style === 'volcano') {
    // Vulcão Ativo Stone Base: Glowing Lava Trough inside Bunker!
    const lavaChannel = createStylizedMesh(new THREE.BoxGeometry(2.4, 0.35, d * 0.5), '#F97316', {
      emissive: '#EF4444',
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    lavaChannel.position.set(0, floorY + 0.15, -d * 0.1);
    const grate = createStylizedMesh(new THREE.BoxGeometry(2.6, 0.12, d * 0.52), '#27272A', {
      metalness: 0.85,
      roughness: 0.25,
      bumpMap: metal.bumpMap,
    });
    grate.position.set(0, floorY + 0.38, -d * 0.1);
    group.add(lavaChannel, grate);
  }
}

function buildEnterableBuilding(
  scene: THREE.Scene,
  colliders: ColliderBox[],
  walkableSurfaces: WalkableSurface[],
  doors: DoorNode[],
  chests: ChestNode[],
  id: string,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wallColor: string,
  trimColor: string,
  roofColor: string,
  furnitureStyle: 'house' | 'hall' | 'barn' | 'swamp' | 'volcano',
  options?: {
    yBase?: number;
    useBrickMap?: boolean;
    pitchedRoof?: boolean;
    hasChestInside?: boolean;
    noDoorLeaf?: boolean;
  }
) {
  const gy = options?.yBase ?? groundHeightAt(x, z);
  const group = new THREE.Group();
  group.position.set(x, gy, z);

  const wood = createWoodPBR(4);
  const brick = createBrickPBR(4);
  const crackedStone = createCrackedStonePBR(4);
  const wallT = 0.5;
  const doorW = 3.2;
  const doorH = 3.3;

  // Interior Hardwood Floor
  const floorMesh = createStylizedMesh(new THREE.BoxGeometry(w - 0.2, 0.28, d - 0.2), '#FFFFFF', {
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.025,
    roughness: 0.65,
  });
  floorMesh.position.y = 0.14;
  group.add(floorMesh);

  walkableSurfaces.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
    y: gy + 0.28,
  });

  const wallMatOpts = options?.useBrickMap
    ? { map: brick.map, bumpMap: brick.bumpMap, bumpScale: 0.045, roughness: 0.62 }
    : furnitureStyle === 'barn'
      ? { map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.035, roughness: 0.65 }
      : { map: crackedStone.map, bumpMap: crackedStone.bumpMap, bumpScale: 0.04, roughness: 0.68 };

  // Back Wall (-Z)
  const backWall = createStylizedMesh(new THREE.BoxGeometry(w, h, wallT), wallColor, wallMatOpts);
  backWall.position.set(0, h / 2, -d / 2 + wallT / 2);
  group.add(backWall);
  addBoxCollider(colliders, x, gy + h / 2, z - d / 2 + wallT / 2, w, h, wallT);

  // Left & Right Side Walls with Reflective Glass Windows
  const winMat = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.04,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.58,
  });
  for (const sx of [-1, 1]) {
    const sideWall = createStylizedMesh(new THREE.BoxGeometry(wallT, h, d), wallColor, wallMatOpts);
    sideWall.position.set(sx * (w / 2 - wallT / 2), h / 2, 0);
    group.add(sideWall);
    addBoxCollider(colliders, x + sx * (w / 2 - wallT / 2), gy + h / 2, z, wallT, h, d);

    const windowPane = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.7, d * 0.42), winMat);
    windowPane.position.set(sx * (w / 2 - wallT / 2), 2.3, 0);
    group.add(windowPane);
  }

  // Front Wall (+Z) split around Doorway (Left Segment, Right Segment, Upper Lintel)
  const sideSpan = Math.max(1.2, (w - doorW) / 2);
  const leftFront = createStylizedMesh(new THREE.BoxGeometry(sideSpan, h, wallT), wallColor, wallMatOpts);
  leftFront.position.set(-w / 2 + sideSpan / 2, h / 2, d / 2 - wallT / 2);
  group.add(leftFront);
  addBoxCollider(colliders, x - w / 2 + sideSpan / 2, gy + h / 2, z + d / 2 - wallT / 2, sideSpan, h, wallT);

  const rightFront = createStylizedMesh(new THREE.BoxGeometry(sideSpan, h, wallT), wallColor, wallMatOpts);
  rightFront.position.set(w / 2 - sideSpan / 2, h / 2, d / 2 - wallT / 2);
  group.add(rightFront);
  addBoxCollider(colliders, x + w / 2 - sideSpan / 2, gy + h / 2, z + d / 2 - wallT / 2, sideSpan, h, wallT);

  const lintelH = Math.max(0.8, h - doorH);
  const lintel = createStylizedMesh(new THREE.BoxGeometry(doorW, lintelH, wallT), wallColor, wallMatOpts);
  lintel.position.set(0, doorH + lintelH / 2, d / 2 - wallT / 2);
  group.add(lintel);
  addBoxCollider(colliders, x, gy + doorH + lintelH / 2, z + d / 2 - wallT / 2, doorW, lintelH, wallT);

  // Interactive Hinged Door in Doorway
  if (!options?.noDoorLeaf) {
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW / 2, 0.25, d / 2 - wallT / 2);
    const doorLeaf = createStylizedMesh(new THREE.BoxGeometry(doorW - 0.1, doorH - 0.28, 0.16), '#78350F', {
      map: wood.map,
      bumpMap: wood.bumpMap,
      roughness: 0.55,
    });
    doorLeaf.position.set((doorW - 0.1) / 2, (doorH - 0.28) / 2, 0);
    const handle = createStylizedMesh(new THREE.SphereGeometry(0.11, 8, 8), '#FACC15', {
      metalness: 0.9,
      roughness: 0.15,
    });
    handle.position.set(doorW - 0.42, 1.35, 0.12);
    doorPivot.add(doorLeaf, handle);
    group.add(doorPivot);

    const doorCol = addBoxCollider(colliders, x, gy + doorH / 2, z + d / 2 - wallT / 2, doorW, doorH, 0.5);
    doors.push({
      id: `door_${id}`,
      pivot: doorPivot,
      x,
      y: gy,
      z: z + d / 2 - wallT / 2,
      open: false,
      openProgress: 0,
      collider: doorCol,
    });
  }

  // Roof & Trim
  if (options?.pitchedRoof) {
    const roof = createStylizedMesh(new THREE.CylinderGeometry(w * 0.65, w * 0.65, d + 0.8, 3), roofColor, {
      roughness: 0.42,
    });
    roof.rotation.x = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = h + w * 0.26;
    group.add(roof);
  } else {
    const trim = createStylizedMesh(new THREE.BoxGeometry(w + 0.6, 0.7, d + 0.6), trimColor, { roughness: 0.4 });
    trim.position.y = h + 0.35;
    const roof = createStylizedMesh(new THREE.BoxGeometry(w - 0.3, 0.55, d - 0.3), roofColor, { roughness: 0.55 });
    roof.position.y = h + 0.8;
    group.add(trim, roof);
  }

  // Interior Furniture
  addInteriorFurniture(group, w, d, 0.28, furnitureStyle);

  scene.add(group);

  if (options?.hasChestInside !== false) {
    spawnChest(scene, chests, `chest_in_${id}`, x - w * 0.28, z + d * 0.22, gy + 0.28);
  }
}

export function buildWorldPropsAndPOIs(scene: THREE.Scene): WorldBuildResult {
  const rand = makeSeededRandom(20261209);
  const colliders: ColliderBox[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const doors: DoorNode[] = [];
  const harvestNodes: HarvestNode[] = [];
  const chests: ChestNode[] = [];
  const thermalVents: ThermalVent[] = [];
  const waterfallStrips: THREE.Mesh[] = [];
  const windmillBlades: THREE.Group[] = [];
  const aerialCrests: THREE.Mesh[] = [];
  const volcanoSmokePuffs: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  const swampFogLayers: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  let ferrisWheel: THREE.Group | null = null;
  let lavaPool: THREE.Mesh | null = null;

  const brick = createBrickPBR(4);
  const wood = createWoodPBR(4);
  const metal = createMetalPBR(4);
  const mossyStone = createMossyStonePBR(4);
  const crackedStone = createCrackedStonePBR(4);
  const marble = createMarblePBR(4);

  const skyRig = createSkyDomeRig();
  scene.add(skyRig.mesh);

  // Floating airborne dust motes across island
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

  // Glowing Sun Disc & Volumetric Sun Rays scaled for 3200m map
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

  // 0. AERIAL SKY BEACONS + ROTATING CRESTS OVER ALL 5 POIS
  POIS.forEach((poi) => {
    const gy = groundHeightAt(poi.x, poi.z);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 5.2, 240, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: poi.themeColor,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(poi.x, gy + 125, poi.z);
    scene.add(beam);

    const crest = new THREE.Mesh(
      new THREE.OctahedronGeometry(8.5, 0),
      createStylizedMaterial(poi.themeColor, {
        emissive: poi.themeColor,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.75,
        rimStrength: 0,
      })
    );
    crest.position.set(poi.x, Math.max(108, gy + 92), poi.z);
    scene.add(crest);
    aerialCrests.push(crest);
  });

  // Highway Streetlamps along road network (skipping rivers)
  const lampPoleMat = createStylizedMaterial('#1E293B', { metalness: 0.65, roughness: 0.3 });
  const lampBulbMat = createStylizedMaterial('#FEF08A', { emissive: '#FACC15', emissiveIntensity: 0.9, rimStrength: 0 });
  ROAD_SEGMENTS.forEach(([ax, az, bx, bz]) => {
    for (let s = 0.12; s <= 0.88; s += 0.11) {
      const rx = THREE.MathUtils.lerp(ax, bx, s);
      const rz = THREE.MathUtils.lerp(az, bz, s);
      const ang = Math.atan2(bz - az, bx - ax) + Math.PI / 2;
      const lx = rx + Math.cos(ang) * 14;
      const lz = rz + Math.sin(ang) * 14;
      const ly = groundHeightAt(lx, lz);
      if (ly < 1.2 || distanceToRiver(lx, lz).dist < 34) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 7.2, 6), lampPoleMat);
      pole.position.set(lx, ly + 3.6, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), lampBulbMat);
      bulb.position.set(lx, ly + 7.3, lz);
      scene.add(pole, bulb);
    }
  });

  // 0B. 3 WOODEN BRIDGES OVER THE 3 RIVERS
  BRIDGE_CROSSINGS.forEach((b) => {
    const deckY = 2.6;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(b.x, deckY, b.z);
    bridgeGroup.rotation.y = b.yaw;

    const mainDeck = createStylizedMesh(new THREE.BoxGeometry(b.width, 0.75, b.length), '#92400E', {
      map: wood.map,
      bumpMap: wood.bumpMap,
      roughness: 0.68,
    });
    bridgeGroup.add(mainDeck);

    // Side guardrails
    for (const sx of [-b.width / 2 + 0.45, b.width / 2 - 0.45]) {
      const railTop = createStylizedMesh(new THREE.BoxGeometry(0.42, 0.35, b.length), '#78350F', {
        map: wood.map,
        roughness: 0.7,
      });
      railTop.position.set(sx, 1.45, 0);
      bridgeGroup.add(railTop);

      for (let pz = -b.length / 2 + 3; pz <= b.length / 2 - 3; pz += 8) {
        const post = createStylizedMesh(new THREE.BoxGeometry(0.45, 1.5, 0.45), '#78350F', { roughness: 0.72 });
        post.position.set(sx, 0.85, pz);
        bridgeGroup.add(post);

        const piling = createStylizedMesh(new THREE.CylinderGeometry(0.48, 0.58, 7.5, 8), '#451A03', {
          roughness: 0.85,
        });
        piling.position.set(sx * 0.9, -3.5, pz);
        bridgeGroup.add(piling);
      }
    }

    // Approach planks sloping gently down onto the riverbanks
    for (const dir of [-1, 1]) {
      const approach = createStylizedMesh(new THREE.BoxGeometry(b.width, 0.65, 12), '#92400E', {
        map: wood.map,
        roughness: 0.72,
      });
      approach.position.set(0, -0.75, dir * (b.length / 2 + 5.2));
      approach.rotation.x = dir * 0.14;
      bridgeGroup.add(approach);
    }

    scene.add(bridgeGroup);

    // Overlapping AABB walkable tiles along bridge length + approaches so players & vehicles cross cleanly
    const sinY = Math.sin(b.yaw);
    const cosY = Math.cos(b.yaw);
    const spanSteps = 9;
    const totalSpan = b.length + 18;
    for (let i = 0; i <= spanSteps; i++) {
      const t = (i / spanSteps - 0.5) * totalSpan;
      const wx = b.x + sinY * t;
      const wz = b.z + cosY * t;
      const edgeFrac = Math.max(0, (Math.abs(t) - b.length * 0.48) / 10);
      const tileY = deckY + 0.38 - edgeFrac * 1.3;
      walkableSurfaces.push({
        minX: wx - 8.5,
        maxX: wx + 8.5,
        minZ: wz - 8.5,
        maxZ: wz + 8.5,
        y: tileY,
      });
    }
  });

  // =========================================================================
  // 1. TORRES INGLESAS (-80, -60) — 3x Larger Complex
  // Twin 76m Clock Towers + Skybridge + Grand Hall + Giant Ferris Wheel + 6 Houses
  // =========================================================================
  {
    const tx = -80;
    const tz = -60;
    const ty = groundHeightAt(tx, tz);

    const buildClockTower = (cx: number, cz: number, heightBase: number, enterableWithStairs: boolean) => {
      const baseY = groundHeightAt(cx, cz);
      const tw = 16.0;

      if (enterableWithStairs) {
        buildEnterableBuilding(
          scene,
          colliders,
          walkableSurfaces,
          doors,
          chests,
          'torres_left_base',
          cx,
          cz,
          tw,
          16,
          tw,
          '#FFFFFF',
          '#F59E0B',
          '#FFFFFF',
          'hall',
          { useBrickMap: true, hasChestInside: false }
        );

        const rampA = createStylizedMesh(new THREE.BoxGeometry(4.2, 0.4, 12.2), '#92400E', {
          map: wood.map,
          bumpMap: wood.bumpMap,
          roughness: 0.6,
        });
        rampA.position.set(cx - 4.0, baseY + 4.3, cz - 0.5);
        rampA.rotation.x = Math.atan2(8.0, 9.5);
        scene.add(rampA);
        walkableSurfaces.push({
          minX: cx - 6.2,
          maxX: cx - 1.8,
          minZ: cz - 6.2,
          maxZ: cz + 5.0,
          y: baseY + 0.45,
          slopeAxis: 'z',
          yEnd: baseY + 8.4,
        });

        const midDeck = createStylizedMesh(new THREE.BoxGeometry(12.6, 0.4, 4.4), '#78350F', {
          map: wood.map,
          roughness: 0.6,
        });
        midDeck.position.set(cx, baseY + 8.4, cz - 5.2);
        scene.add(midDeck);
        walkableSurfaces.push({
          minX: cx - 6.3,
          maxX: cx + 6.3,
          minZ: cz - 7.4,
          maxZ: cz - 3.0,
          y: baseY + 8.6,
        });

        const rampB = createStylizedMesh(new THREE.BoxGeometry(4.2, 0.4, 12.2), '#92400E', {
          map: wood.map,
          roughness: 0.6,
        });
        rampB.position.set(cx + 4.0, baseY + 12.6, cz - 0.2);
        rampB.rotation.x = -Math.atan2(8.3, 9.5);
        scene.add(rampB);
        walkableSurfaces.push({
          minX: cx + 1.8,
          maxX: cx + 6.2,
          minZ: cz - 5.5,
          maxZ: cz + 5.0,
          y: baseY + 16.9,
          slopeAxis: 'z',
          yEnd: baseY + 8.6,
        });

        const upperShaft = createStylizedMesh(new THREE.BoxGeometry(14.0, heightBase - 16, 14.0), '#FFFFFF', {
          map: brick.map,
          bumpMap: brick.bumpMap,
          bumpScale: 0.04,
          roughness: 0.65,
        });
        upperShaft.position.set(cx, baseY + 17 + (heightBase - 16) / 2, cz);
        scene.add(upperShaft);
        addBoxCollider(colliders, cx, baseY + 17 + (heightBase - 16) / 2, cz, 14.0, heightBase - 16, 14.0);

        spawnChest(scene, chests, 'chest_torres_top', cx, cz + 2.0, baseY + 17.05);
      } else {
        const towerBase = createStylizedMesh(new THREE.BoxGeometry(14.5, heightBase, 14.5), '#FFFFFF', {
          map: brick.map,
          bumpMap: brick.bumpMap,
          bumpScale: 0.04,
          roughness: 0.65,
        });
        towerBase.position.set(cx, baseY + heightBase / 2, cz);
        scene.add(towerBase);
        addBoxCollider(colliders, cx, baseY + heightBase / 2, cz, 14.5, heightBase, 14.5);
      }

      const clockBox = createStylizedMesh(new THREE.BoxGeometry(15.8, 11.4, 15.8), '#F59E0B', {
        roughness: 0.28,
        metalness: 0.45,
        bumpMap: metal.bumpMap,
      });
      clockBox.position.set(cx, baseY + heightBase + 5.2, cz);
      scene.add(clockBox);

      const spire = createStylizedMesh(new THREE.ConeGeometry(10.8, 21, 4), '#1E293B', {
        roughness: 0.28,
        metalness: 0.65,
      });
      spire.rotation.y = Math.PI / 4;
      spire.position.set(cx, baseY + heightBase + 20.5, cz);
      scene.add(spire);

      const dialMat = createStylizedMaterial('#FEF9C3', {
        emissive: '#FFE600',
        emissiveIntensity: 0.85,
        rimStrength: 0,
      });
      for (const [dx, dz, ry] of [
        [0, 8.0, 0],
        [0, -8.0, Math.PI],
        [8.0, 0, Math.PI / 2],
        [-8.0, 0, -Math.PI / 2],
      ]) {
        const dial = new THREE.Mesh(new THREE.CircleGeometry(4.4, 18), dialMat);
        dial.position.set(cx + dx, baseY + heightBase + 5.2, cz + dz);
        dial.rotation.y = ry;
        scene.add(dial);
      }
    };

    buildClockTower(tx - 26, tz, 56, true);
    buildClockTower(tx + 26, tz, 56, false);

    // Grand Hall ("Salão Real das Torres")
    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'torres_salao',
      tx,
      tz - 42,
      28,
      11,
      22,
      '#FFFFFF',
      '#D97706',
      '#1E293B',
      'hall',
      { useBrickMap: true, hasChestInside: true }
    );

    // Volumetric Sunbeam Shafts inside Salão Real das Torres
    const hallBeamMat = new THREE.MeshBasicMaterial({
      color: '#FEF08A',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const sx of [-1, 1]) {
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(3.4, 12, 8, 1, true), hallBeamMat);
      shaft.position.set(tx + sx * 6.5, ty + 4.8, tz - 42);
      shaft.rotation.z = sx * 0.55;
      sunRays.add(shaft);
    }

    // Elevated Skybridge connecting Twin Clock Towers
    const skybridgeDeck = createStylizedMesh(new THREE.BoxGeometry(36, 1.8, 7.6), '#1E293B', {
      roughness: 0.35,
      metalness: 0.65,
    });
    skybridgeDeck.position.set(tx, ty + 42, tz);
    const skybridgeGlass = createStylizedMesh(new THREE.BoxGeometry(34, 4.4, 6.8), '#38BDF8', {
      roughness: 0.1,
      metalness: 0.8,
      emissive: '#0284C7',
      emissiveIntensity: 0.25,
    });
    skybridgeGlass.position.set(tx, ty + 44.8, tz);
    const skybridgeRoof = createStylizedMesh(new THREE.BoxGeometry(36, 1.1, 8.0), '#FFE600', {
      roughness: 0.3,
      metalness: 0.5,
    });
    skybridgeRoof.position.set(tx, ty + 47.4, tz);
    scene.add(skybridgeDeck, skybridgeGlass, skybridgeRoof);

    // Giant Rotating Ferris Wheel
    const fx = tx + 68;
    const fz = tz - 24;
    const fy = groundHeightAt(fx, fz);
    for (const s of [-1, 1]) {
      const leg = createStylizedMesh(new THREE.CylinderGeometry(0.75, 1.1, 38, 8), '#E2E8F0', {
        metalness: 0.65,
        roughness: 0.3,
      });
      leg.position.set(fx + s * 8, fy + 18, fz);
      leg.rotation.z = s * 0.22;
      scene.add(leg);
    }
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(fx, fy + 36, fz);
    const rim = createStylizedMesh(new THREE.TorusGeometry(26, 0.95, 8, 28), '#38BDF8', {
      emissive: '#0284C7',
      emissiveIntensity: 0.35,
      metalness: 0.7,
    });
    wheelGroup.add(rim);
    const podColors = ['#FACC15', '#EC4899', '#22C55E', '#38BDF8'];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const spoke = createStylizedMesh(new THREE.CylinderGeometry(0.22, 0.22, 52, 6), '#94A3B8', { metalness: 0.6 });
      spoke.rotation.z = ang;
      wheelGroup.add(spoke);
      const pod = createStylizedMesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), podColors[i % podColors.length], {
        roughness: 0.3,
      });
      pod.position.set(Math.cos(ang) * 26, Math.sin(ang) * 26, 0);
      wheelGroup.add(pod);
    }
    scene.add(wheelGroup);
    ferrisWheel = wheelGroup;

    // 6 Large Enterable Urban Townhouses around Torres Inglesas
    const houses: Array<[string, number, number, number, number, number, string, string]> = [
      ['torres_h1', tx - 64, tz - 58, 18, 9, 18, '#DC2626', '#991B1B'],
      ['torres_h2', tx + 44, tz - 82, 18, 9, 16, '#2563EB', '#1E3A8A'],
      ['torres_h3', tx - 68, tz + 48, 18, 8.5, 18, '#D97706', '#92400E'],
      ['torres_h4', tx - 102, tz - 12, 18, 9.5, 18, '#475569', '#1E293B'],
      ['torres_h5', tx + 52, tz + 48, 18, 8.5, 16, '#059669', '#065F46'],
      ['torres_h6', tx - 12, tz + 76, 20, 8.5, 16, '#7C3AED', '#4C1D95'],
    ];
    houses.forEach(([hid, hx, hz, hw, hh, hd, wc, rc]) => {
      buildEnterableBuilding(
        scene,
        colliders,
        walkableSurfaces,
        doors,
        chests,
        hid,
        hx,
        hz,
        hw,
        hh,
        hd,
        wc,
        '#F8FAFC',
        rc,
        'house',
        { useBrickMap: true, hasChestInside: true }
      );
    });
    spawnChest(scene, chests, 'chest_torres_plaza', tx, tz + 14);
    spawnChest(scene, chests, 'chest_torres_east', tx + 44, tz + 12);
  }

  // =========================================================================
  // 2. CACHOEIRA COLORIDA (-640, 480) — 80m Mountain Waterfall + Deep Pool + Cave
  // =========================================================================
  {
    const cx = -640;
    const cz = 480;

    // Behind-Falls Crystal Cave built safely inside carved alcove (y = 2.0)
    const caveFloorY = 2.0;
    const caveFloor = createStylizedMesh(new THREE.BoxGeometry(34, 0.6, 46), '#475569', { roughness: 0.85 });
    caveFloor.position.set(cx - 32, caveFloorY - 0.25, cz);
    scene.add(caveFloor);
    walkableSurfaces.push({
      minX: cx - 50,
      maxX: cx - 14,
      minZ: cz - 23,
      maxZ: cz + 23,
      y: caveFloorY + 0.06,
    });

    const caveBack = createStylizedMesh(new THREE.BoxGeometry(5, 26, 48), '#334155', { roughness: 0.88 });
    caveBack.position.set(cx - 50, 14, cz);
    const caveLeft = createStylizedMesh(new THREE.BoxGeometry(36, 26, 5), '#334155', { roughness: 0.88 });
    caveLeft.position.set(cx - 32, 14, cz - 23);
    const caveRight = createStylizedMesh(new THREE.BoxGeometry(36, 26, 5), '#334155', { roughness: 0.88 });
    caveRight.position.set(cx - 32, 14, cz + 23);
    const caveRoof = createStylizedMesh(new THREE.BoxGeometry(40, 14, 52), '#334155', { roughness: 0.85 });
    caveRoof.position.set(cx - 30, 32, cz);
    scene.add(caveBack, caveLeft, caveRight, caveRoof);
    addBoxCollider(colliders, cx - 50, 14, cz, 5, 26, 48);
    addBoxCollider(colliders, cx - 32, 14, cz - 23, 36, 26, 5);
    addBoxCollider(colliders, cx - 32, 14, cz + 23, 36, 26, 5);

    // Glowing Prismatic Crystals inside Cave + 2 Secret Chests
    const crystalCols = ['#38BDF8', '#C084FC', '#FACC15', '#22D3EE', '#EC4899'];
    for (let i = 0; i < 14; i++) {
      const col = crystalCols[i % crystalCols.length];
      const crys = createStylizedMesh(new THREE.OctahedronGeometry(1.4 + (i % 3) * 0.55, 0), col, {
        emissive: col,
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.45,
      });
      crys.scale.set(0.75, 2.4, 0.75);
      crys.position.set(cx - 43 + (i % 4) * 6.0, caveFloorY + 1.8, cz - 17 + i * 2.5);
      crys.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.22;
      scene.add(crys);
    }
    spawnChest(scene, chests, 'chest_cach_caverna', cx - 35, cz - 4, caveFloorY + 0.06);
    spawnChest(scene, chests, 'chest_cach_caverna_2', cx - 30, cz + 8, caveFloorY + 0.06);

    // Upper Mountain River Lip feeding the 80m Waterfall!
    const topLip = new THREE.Mesh(
      new THREE.BoxGeometry(34, 1.5, 48),
      createAnimatedWaterMaterial()
    );
    topLip.position.set(cx - 32, 81.5, cz);
    scene.add(topLip);

    // Giant 80m Mountain Waterfall Cascade Strips (from y=82 down to y=-1)
    const wfColors = ['#38BDF8', '#22D3EE', '#A855F7', '#EC4899', '#FACC15', '#38BDF8', '#22D3EE'];
    wfColors.forEach((col, i) => {
      const strip = new THREE.Mesh(
        new THREE.CapsuleGeometry(3.8, 78, 8, 10),
        createStylizedMaterial(col, {
          emissive: col,
          emissiveIntensity: 0.55,
          roughness: 0.12,
          metalness: 0.3,
          transparent: true,
          opacity: 0.84,
        })
      );
      strip.position.set(cx - 10, 40.5, cz - 21 + i * 7.0);
      strip.rotation.z = -0.16;
      scene.add(strip);
      waterfallStrips.push(strip);
    });

    // Plunge Lagoon Foam Ring & Mist Cloud Bank at the 80m drop base
    const foamRing = new THREE.Mesh(
      new THREE.TorusGeometry(28, 3.6, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#E0F7FA', transparent: true, opacity: 0.72 })
    );
    foamRing.rotation.x = Math.PI / 2;
    foamRing.position.set(cx + 8, WATER_LEVEL + 0.35, cz);
    scene.add(foamRing);

    const mistMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.36 });
    for (let m = 0; m < 8; m++) {
      const mist = new THREE.Mesh(new THREE.SphereGeometry(8 + (m % 3) * 3.5, 10, 8), mistMat);
      mist.scale.set(1.4, 0.55, 1.4);
      mist.position.set(cx + 2 + (m % 2) * 10, 2.2 + (m % 3) * 1.4, cz - 24 + m * 6.8);
      scene.add(mist);
    }

    // Colossal 105m Rainbow Arching over the Plunge Lagoon
    wfColors.slice(0, 5).forEach((col, i) => {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(92 - i * 3.2, 1.8, 8, 36, Math.PI),
        createStylizedMaterial(col, { emissive: col, emissiveIntensity: 0.65, rimStrength: 0 })
      );
      arch.position.set(cx + 38, 4, cz);
      arch.rotation.y = Math.PI / 5;
      scene.add(arch);
    });

    // Observation Boardwalk Pier overlooking the Lagoon
    const pier = createStylizedMesh(new THREE.BoxGeometry(88, 1.0, 9.0), '#92400E', {
      map: wood.map,
      roughness: 0.7,
    });
    pier.position.set(cx + 42, 4.4, cz + 64);
    scene.add(pier);
    walkableSurfaces.push({
      minX: cx - 2,
      maxX: cx + 86,
      minZ: cz + 59.5,
      maxZ: cz + 68.5,
      y: 4.95,
    });

    // 3 Enterable Tropical Villas around Lagoon
    for (const [vid, vx, vz, rCol] of [
      ['cach_v1', cx + 96, cz - 46, '#0F766E'],
      ['cach_v2', cx + 48, cz + 104, '#EC4899'],
      ['cach_v3', cx + 114, cz + 42, '#0284C7'],
    ] as Array<[string, number, number, string]>) {
      buildEnterableBuilding(
        scene,
        colliders,
        walkableSurfaces,
        doors,
        chests,
        vid,
        vx,
        vz,
        16,
        7.5,
        16,
        '#F8FAFC',
        '#FACC15',
        rCol,
        'house',
        { pitchedRoof: true, hasChestInside: true }
      );
    }
    spawnChest(scene, chests, 'chest_cach_center', cx + 42, cz + 64, 4.95);

    // Arena de Pedra do Chefão Midgärd no Topo da Cachoeira (-690, 480, y=82)
    const arenaX = -690;
    const arenaZ = 480;
    const arenaY = 82.0;
    const stoneFloor = createStylizedMesh(new THREE.CylinderGeometry(30, 32, 1.2, 24), '#64748B', {
      map: mossyStone.map,
      bumpMap: mossyStone.bumpMap,
      roughness: 0.72,
    });
    stoneFloor.position.set(arenaX, arenaY - 0.5, arenaZ);
    scene.add(stoneFloor);
    walkableSurfaces.push({
      minX: arenaX - 28,
      maxX: arenaX + 28,
      minZ: arenaZ - 28,
      maxZ: arenaZ + 28,
      y: arenaY + 0.15,
    });

    const ringCols = ['#FF2E88', '#F97316', '#FACC15', '#22C55E', '#00D4FF', '#3B82F6', '#A855F7', '#EC4899'];
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * Math.PI * 2;
      const rx = arenaX + Math.cos(ang) * 26;
      const rz = arenaZ + Math.sin(ang) * 26;
      const pillar = createStylizedMesh(new THREE.BoxGeometry(2.8, 7.5, 2.8), '#334155', {
        map: mossyStone.map,
        roughness: 0.8,
      });
      pillar.position.set(rx, arenaY + 3.75, rz);
      const rune = createStylizedMesh(new THREE.OctahedronGeometry(1.1, 0), ringCols[r], {
        emissive: ringCols[r],
        emissiveIntensity: 1.0,
      });
      rune.position.set(rx, arenaY + 8.5, rz);
      scene.add(pillar, rune);
      addBoxCollider(colliders, rx, arenaY + 3.75, rz, 2.8, 7.5, 2.8);
    }
    spawnChest(scene, chests, 'chest_midgard_summit', arenaX - 18, arenaZ + 14, arenaY + 0.15, 'legendary');
  }

  // =========================================================================
  // 3. FAZENDA FRIA (-480, -700) — 3x Larger Farm Complex
  // =========================================================================
  {
    const fx = -480;
    const fz = -700;

    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'fazenda_celeiro',
      fx,
      fz,
      28,
      13,
      36,
      '#F8FAFC',
      '#DC2626',
      '#DC2626',
      'barn',
      { pitchedRoof: true, hasChestInside: true }
    );

    const soilMat = createStylizedMaterial('#78350F', { roughness: 0.9, rimStrength: 0.1 });
    const wheatMat = createStylizedMaterial('#FACC15', { roughness: 0.6, rimStrength: 0.25 });
    for (let r = 0; r < 10; r++) {
      const rx = fx - 26 + r * 5.8;
      const rz = fz + 52;
      const ry = groundHeightAt(rx, rz);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 42), soilMat);
      ridge.position.set(rx, ry + 0.35, rz);
      ridge.receiveShadow = true;
      scene.add(ridge);
      for (let s = -18; s <= 18; s += 4.5) {
        const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6), wheatMat);
        stalk.position.set(rx, groundHeightAt(rx, rz + s) + 1.4, rz + s);
        stalk.castShadow = true;
        scene.add(stalk);
      }
    }

    // 3 Tall Silver Silos
    for (const [sx, sz] of [
      [fx + 32, fz - 28],
      [fx + 32, fz - 46],
      [fx + 48, fz - 36],
    ]) {
      const sy = groundHeightAt(sx, sz);
      const silo = createStylizedMesh(new THREE.CylinderGeometry(6.0, 6.0, 28, 16), '#CBD5E1', {
        roughness: 0.22,
        metalness: 0.78,
        bumpMap: metal.bumpMap,
      });
      silo.position.set(sx, sy + 14, sz);
      const dome = createStylizedMesh(new THREE.SphereGeometry(6.0, 16, 10), '#DC2626', {
        roughness: 0.25,
        metalness: 0.55,
      });
      dome.position.set(sx, sy + 28, sz);
      scene.add(silo, dome);
      addBoxCollider(colliders, sx, sy + 14, sz, 11.5, 28, 11.5);
    }

    // Twin Giant 42m Windmills
    for (const [wx, wz] of [
      [fx - 48, fz + 36],
      [fx + 56, fz - 26],
    ]) {
      const wy = groundHeightAt(wx, wz);
      const millTower = createStylizedMesh(new THREE.CylinderGeometry(3.2, 6.0, 38, 12), '#94A3B8', {
        roughness: 0.45,
        metalness: 0.35,
      });
      millTower.position.set(wx, wy + 19, wz);
      scene.add(millTower);
      addBoxCollider(colliders, wx, wy + 19, wz, 8.5, 38, 8.5);

      const bladesGroup = new THREE.Group();
      bladesGroup.position.set(wx, wy + 34.5, wz + 3.6);
      for (let i = 0; i < 4; i++) {
        const arm = createStylizedMesh(new THREE.BoxGeometry(2.1, 15.5, 0.45), '#F8FAFC', { roughness: 0.35 });
        arm.position.y = 8.0;
        const pivot = new THREE.Group();
        pivot.rotation.z = (i * Math.PI) / 2;
        pivot.add(arm);
        bladesGroup.add(pivot);
      }
      scene.add(bladesGroup);
      windmillBlades.push(bladesGroup);
    }

    // 3 Enterable Farmhouses around Barn
    for (const [fid, fhx, fhz, rc] of [
      ['fazenda_casa1', fx - 44, fz - 42, '#0284C7'],
      ['fazenda_casa2', fx + 58, fz + 42, '#DC2626'],
      ['fazenda_casa3', fx - 64, fz + 8, '#0F766E'],
    ] as Array<[string, number, number, string]>) {
      buildEnterableBuilding(
        scene,
        colliders,
        walkableSurfaces,
        doors,
        chests,
        fid,
        fhx,
        fhz,
        16,
        7.5,
        16,
        '#E2E8F0',
        '#38BDF8',
        rc,
        'house',
        { pitchedRoof: true, hasChestInside: true }
      );
    }

    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 30, 0.4, 24),
      createStylizedMaterial('#BAE6FD', {
        roughness: 0.08,
        metalness: 0.6,
        emissive: '#38BDF8',
        emissiveIntensity: 0.2,
      })
    );
    pond.position.set(fx + 52, groundHeightAt(fx + 52, fz + 48) + 0.2, fz + 48);
    scene.add(pond);

    spawnChest(scene, chests, 'chest_fazenda_outside', fx + 24, fz - 16);
    spawnChest(scene, chests, 'chest_fazenda_field', fx, fz + 52);
  }

  // =========================================================================
  // 4. PÂNTANO SOMBRIO (560, 600) — 3x Larger Swamp Complex
  // =========================================================================
  {
    const px = 560;
    const pz = 600;
    const swampWater = new THREE.Mesh(
      new THREE.CylinderGeometry(148, 148, 0.45, 32),
      createStylizedMaterial('#14532D', {
        emissive: '#22C55E',
        emissiveIntensity: 0.28,
        roughness: 0.12,
        metalness: 0.45,
        transparent: true,
        opacity: 0.88,
      })
    );
    swampWater.position.set(px, 2.25, pz);
    scene.add(swampWater);

    const fogMat = new THREE.MeshBasicMaterial({
      color: '#4ADE80',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    for (let f = 0; f < 12; f++) {
      const ang = (f / 12) * Math.PI * 2;
      const dist = 36 + (f % 3) * 34;
      const fogDisc = new THREE.Mesh(new THREE.CylinderGeometry(26, 30, 0.9, 14), fogMat);
      const baseY = 3.1 + (f % 2) * 1.2;
      fogDisc.position.set(px + Math.cos(ang) * dist, baseY, pz + Math.sin(ang) * dist);
      scene.add(fogDisc);
      swampFogLayers.push({ mesh: fogDisc, baseY, phase: f * 0.8 });
    }

    const deadWoodMat = createStylizedMaterial('#27272A', { roughness: 0.9, rimStrength: 0.2 });
    for (let dt = 0; dt < 24; dt++) {
      const ang = (dt / 24) * Math.PI * 2 + 0.15;
      const dist = 54 + (dt % 4) * 28;
      const dtx = px + Math.cos(ang) * dist;
      const dtz = pz + Math.sin(ang) * dist;
      const dty = Math.max(2.0, groundHeightAt(dtx, dtz));
      const deadTree = new THREE.Group();
      deadTree.position.set(dtx, dty, dtz);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.05, 9.5, 6), deadWoodMat);
      trunk.position.y = 4.6;
      trunk.rotation.z = (dt % 2 === 0 ? 1 : -1) * 0.14;
      trunk.castShadow = true;
      deadTree.add(trunk);

      for (let b = 0; b < 3; b++) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 4.6, 5), deadWoodMat);
        branch.position.set(Math.cos(b * 2.1) * 1.3, 6.4 + b * 1.0, Math.sin(b * 2.1) * 1.3);
        branch.rotation.z = (b % 2 === 0 ? -1 : 1) * 0.78;
        branch.rotation.y = b * 2.1;
        branch.castShadow = true;
        deadTree.add(branch);
      }
      scene.add(deadTree);
    }

    for (const [tx, tz] of [
      [px - 28, pz - 28],
      [px, pz - 28],
      [px + 28, pz - 28],
      [px + 54, pz - 28],
    ]) {
      const tank = createStylizedMesh(new THREE.CylinderGeometry(7.8, 7.8, 28, 16), '#06B6D4', {
        emissive: '#22C55E',
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.65,
      });
      tank.position.set(tx, 16.5, tz);
      const cap = createStylizedMesh(new THREE.SphereGeometry(7.8, 14, 10), '#1E293B', {
        metalness: 0.75,
        roughness: 0.25,
      });
      cap.position.set(tx, 30.5, tz);
      scene.add(tank, cap);
      addBoxCollider(colliders, tx, 16.5, tz, 15.6, 30, 15.6);
    }

    const pipe = createStylizedMesh(new THREE.CylinderGeometry(1.8, 1.8, 92, 10), '#4ADE80', {
      emissive: '#22C55E',
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(px + 13, 25, pz - 28);
    scene.add(pipe);

    // 5 Enterable Swamp Stilt Cabins with Access Ramps!
    for (const [cid, sx, sz] of [
      ['pantano_cab1', px - 48, pz + 28],
      ['pantano_cab2', px + 46, pz + 24],
      ['pantano_cab3', px - 4, pz + 68],
      ['pantano_cab4', px - 68, pz - 42],
      ['pantano_cab5', px + 64, pz - 58],
    ] as Array<[string, number, number]>) {
      const dockY = 4.6;
      const platform = createStylizedMesh(new THREE.BoxGeometry(20, 0.7, 21), '#78350F', {
        map: wood.map,
        roughness: 0.75,
      });
      platform.position.set(sx, dockY - 0.35, sz);
      scene.add(platform);
      walkableSurfaces.push({
        minX: sx - 10,
        maxX: sx + 10,
        minZ: sz - 10.5,
        maxZ: sz + 10.5,
        y: dockY,
      });

      const ramp = createStylizedMesh(new THREE.BoxGeometry(4.8, 0.35, 7.0), '#78350F', {
        map: wood.map,
        roughness: 0.75,
      });
      ramp.position.set(sx, 3.4, sz + 13.6);
      ramp.rotation.x = Math.atan2(2.4, 6.6);
      scene.add(ramp);
      walkableSurfaces.push({
        minX: sx - 2.4,
        maxX: sx + 2.4,
        minZ: sz + 10.5,
        maxZ: sz + 17.0,
        y: dockY,
        slopeAxis: 'z',
        yEnd: 2.1,
      });

      buildEnterableBuilding(
        scene,
        colliders,
        walkableSurfaces,
        doors,
        chests,
        cid,
        sx,
        sz,
        15,
        7.2,
        15,
        '#365314',
        '#1E293B',
        '#14532D',
        'swamp',
        { yBase: dockY, pitchedRoof: true, hasChestInside: true }
      );
    }

    for (let i = 0; i < 16; i++) {
      const bx = px + (rand() - 0.5) * 180;
      const bz = pz + (rand() - 0.5) * 180;
      const by = Math.max(2.3, groundHeightAt(bx, bz));
      const barrel = createStylizedMesh(new THREE.CylinderGeometry(1.15, 1.15, 2.5, 12), '#06B6D4', {
        roughness: 0.2,
        metalness: 0.65,
        emissive: '#22C55E',
        emissiveIntensity: 0.4,
      });
      barrel.position.set(bx, by + 1.25, bz);
      scene.add(barrel);
      harvestNodes.push({
        id: `slurry_${i}`,
        mesh: barrel,
        x: bx,
        y: by,
        z: bz,
        radius: 1.4,
        height: 2.5,
        material: 'metal',
        hp: 60,
        maxHp: 60,
        yieldAmount: 26,
        destroyed: false,
      });
    }
  }

  // =========================================================================
  // 5. VULCÃO ATIVO (680, -580) — Colossal Crater + 2 Stone Bases + Thermal Vents
  // =========================================================================
  {
    const vx = 680;
    const vz = -580;
    lavaPool = new THREE.Mesh(
      new THREE.CylinderGeometry(72, 72, 1.6, 28),
      createStylizedMaterial('#F97316', {
        emissive: '#EF4444',
        emissiveIntensity: 1.35,
        roughness: 0.2,
      })
    );
    lavaPool.position.set(vx, 42.5, vz);
    scene.add(lavaPool);

    // 2 Enterable Volcano Basalt Stone Bases
    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'vulcao_base_1',
      vx - 118,
      vz + 82,
      20,
      9,
      20,
      '#27272A',
      '#EA580C',
      '#18181B',
      'volcano',
      { hasChestInside: true }
    );
    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'vulcao_base_2',
      vx + 115,
      vz + 76,
      18,
      8.5,
      18,
      '#27272A',
      '#EA580C',
      '#18181B',
      'volcano',
      { hasChestInside: true }
    );

    const plume = new THREE.Mesh(
      new THREE.CylinderGeometry(38, 14, 115, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FB923C',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    plume.position.set(vx, 102, vz);
    scene.add(plume);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#3F3F46',
      transparent: true,
      opacity: 0.55,
    });
    for (let s = 0; s < 9; s++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(11 + (s % 3) * 4.5, 1), smokeMat);
      const sx = vx + (rand() - 0.5) * 28;
      const sz = vz + (rand() - 0.5) * 28;
      puff.position.set(sx, 58 + s * 14, sz);
      scene.add(puff);
      volcanoSmokePuffs.push({ mesh: puff, baseX: sx, baseZ: sz, phase: s / 9 });
    }

    for (let b = 0; b < 22; b++) {
      const ang = (b / 22) * Math.PI * 2;
      const dist = 122 + (b % 3) * 28;
      const bx = vx + Math.cos(ang) * dist;
      const bz = vz + Math.sin(ang) * dist;
      const by = groundHeightAt(bx, bz);
      const basalt = createStylizedMesh(new THREE.DodecahedronGeometry(4.8 + (b % 3) * 1.8, 0), '#09090B', {
        roughness: 0.72,
        metalness: 0.25,
      });
      basalt.position.set(bx, by + 2.0, bz);
      basalt.rotation.set(b, b * 0.7, 0);
      scene.add(basalt);
    }

    const ventCoords: Array<[number, number]> = [
      [vx, vz],
      [vx - 115, vz + 38],
      [vx + 112, vz - 48],
      [vx + 16, vz + 124],
    ];
    ventCoords.forEach(([tvx, tvz]) => {
      const tvy = tvx === vx && tvz === vz ? 43.2 : groundHeightAt(tvx, tvz);
      const ring = createStylizedMesh(new THREE.TorusGeometry(4.2, 0.9, 8, 18), '#18181B', {
        roughness: 0.4,
        metalness: 0.5,
      });
      ring.rotation.x = Math.PI / 2;
      ring.position.set(tvx, tvy + 0.45, tvz);
      const steam = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 2.2, 8.2, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.38, side: THREE.DoubleSide })
      );
      steam.position.set(tvx, tvy + 4.2, tvz);
      scene.add(ring, steam);
      thermalVents.push({ x: tvx, y: tvy, z: tvz, radius: 5.5 });
    });

    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + 0.25;
      const rx = vx + Math.cos(ang) * 92;
      const rz = vz + Math.sin(ang) * 92;
      const ry = groundHeightAt(rx, rz);
      const spireH = i % 2 === 0 ? 32 : 20;
      const pillar = createStylizedMesh(new THREE.CylinderGeometry(3.4, 5.8, spireH, 6), '#18181B', {
        roughness: 0.25,
        metalness: 0.65,
      });
      pillar.position.set(rx, ry + spireH / 2, rz);
      const magmaCrystal = createStylizedMesh(new THREE.OctahedronGeometry(3.0, 0), '#F97316', {
        emissive: '#EF4444',
        emissiveIntensity: 0.9,
        roughness: 0.15,
      });
      magmaCrystal.position.set(rx, ry + spireH + 2.8, rz);
      scene.add(pillar, magmaCrystal);
      addBoxCollider(colliders, rx, ry + spireH / 2, rz, 8, spireH, 8);
      if (i < 5) {
        spawnChest(scene, chests, `chest_vulcao_${i}`, rx + 7, rz + 7);
      }
    }
  }

  // =========================================================================
  // 5B. DESERTO ARDENTE (1110, 260) — Cactos 3D, Rochas Arenito e Postos Avançados
  // =========================================================================
  {
    const dx = 1110;
    const dz = 260;
    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'deserto_posto_1',
      dx - 38,
      dz - 24,
      18,
      8.0,
      18,
      '#FDE68A',
      '#B45309',
      '#D97706',
      'house',
      { hasChestInside: true }
    );
    buildEnterableBuilding(
      scene,
      colliders,
      walkableSurfaces,
      doors,
      chests,
      'deserto_posto_2',
      dx + 48,
      dz + 36,
      16,
      7.5,
      16,
      '#FDBA74',
      '#9A3412',
      '#EA580C',
      'house',
      { hasChestInside: true }
    );
    spawnChest(scene, chests, 'chest_deserto_oasis', dx + 8, dz - 8);

    const cactusMat = createStylizedMaterial('#15803D', { roughness: 0.72, rimStrength: 0.25 });
    for (let c = 0; c < 36; c++) {
      const ang = rand() * Math.PI * 2;
      const dist = 35 + rand() * 185;
      const cx = dx + Math.cos(ang) * dist;
      const cz = dz + Math.sin(ang) * dist;
      const cy = groundHeightAt(cx, cz);
      if (cy < 1.5 || Math.hypot(cx - (dx - 38), cz - (dz - 24)) < 18 || Math.hypot(cx - (dx + 48), cz - (dz + 36)) < 16)
        continue;
      const cGroup = new THREE.Group();
      const ch = 3.2 + rand() * 2.2;
      const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, ch, 6, 8), cactusMat);
      trunk.position.y = ch * 0.55;
      trunk.castShadow = true;
      cGroup.add(trunk);
      for (const s of [-1, 1]) {
        const armH = 1.2 + rand() * 0.8;
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, armH, 5, 7), cactusMat);
        arm.position.set(s * 0.72, ch * (s === 1 ? 0.62 : 0.48), 0);
        arm.rotation.z = s * -0.25;
        cGroup.add(arm);
      }
      cGroup.position.set(cx, cy, cz);
      scene.add(cGroup);
      addBoxCollider(colliders, cx, cy + ch * 0.5, cz, 1.3, ch + 1, 1.3);
      harvestNodes.push({
        id: `cactus_${c}`,
        mesh: cGroup,
        x: cx,
        y: cy,
        z: cz,
        radius: 1.5,
        height: ch,
        material: 'wood',
        hp: 65,
        maxHp: 65,
        yieldAmount: 24,
        destroyed: false,
      });
    }
  }

  // =========================================================================
  // 5C. CASTELO REAL (165, -835) — Castelo Medieval 120m + Masmorra + Salão do Trono
  // =========================================================================
  const aerialFlags: THREE.Mesh[] = [];
  {
    const cx = 165;
    const cz = -835;
    const y0 = 14.0;

    // Courtyard paved plaza + Moat accent ring
    const courtyardFloor = createStylizedMesh(new THREE.BoxGeometry(102, 0.6, 114), '#E2E8F0', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.045,
      roughness: 0.65,
    });
    courtyardFloor.position.set(cx, y0 + 0.15, cz - 8);
    scene.add(courtyardFloor);
    walkableSurfaces.push({ minX: cx - 51, maxX: cx + 51, minZ: cz - 65, maxZ: cz + 49, y: y0 + 0.45 });

    // South Drawbridge (Ponte Levadiça) across moat channel
    const moatWater = new THREE.Mesh(
      new THREE.RingGeometry(60, 74, 32),
      createAnimatedWaterMaterial()
    );
    moatWater.rotation.x = -Math.PI / 2;
    moatWater.position.set(cx, y0 - 0.15, cz - 4);
    scene.add(moatWater);

    const drawbridge = createStylizedMesh(new THREE.BoxGeometry(14, 0.75, 24), '#92400E', {
      map: wood.map,
      bumpMap: wood.bumpMap,
      roughness: 0.68,
    });
    drawbridge.position.set(cx, y0 + 0.35, cz + 60);
    scene.add(drawbridge);
    walkableSurfaces.push({ minX: cx - 7, maxX: cx + 7, minZ: cz + 48, maxZ: cz + 72, y: y0 + 0.72 });

    // Gatehouse Wall + Opening Iron/Oak Gate + Twin Front Gate Towers (62m)
    const gateLeft = createStylizedMesh(new THREE.BoxGeometry(36, 13, 3.6), '#CBD5E1', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.05,
      roughness: 0.7,
    });
    gateLeft.position.set(cx - 28, y0 + 6.5, cz + 46);
    const gateRight = gateLeft.clone();
    gateRight.position.set(cx + 28, y0 + 6.5, cz + 46);
    const gateArchTop = createStylizedMesh(new THREE.BoxGeometry(20, 6.0, 3.8), '#94A3B8', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      roughness: 0.7,
    });
    gateArchTop.position.set(cx, y0 + 11.5, cz + 46);
    scene.add(gateLeft, gateRight, gateArchTop);
    addBoxCollider(colliders, cx - 28, y0 + 6.5, cz + 46, 36, 13, 3.8);
    addBoxCollider(colliders, cx + 28, y0 + 6.5, cz + 46, 36, 13, 3.8);

    // Hinged Castle Main Gate (DoorNode)
    const gatePivot = new THREE.Group();
    gatePivot.position.set(cx - 4.5, y0, cz + 46);
    const gatePanel = createStylizedMesh(new THREE.BoxGeometry(9.0, 8.2, 0.75), '#78350F', {
      map: wood.map,
      bumpMap: wood.bumpMap,
      roughness: 0.62,
    });
    gatePanel.position.set(4.5, 4.1, 0);
    gatePivot.add(gatePanel);
    scene.add(gatePivot);
    const gateCollider = addBoxCollider(colliders, cx, y0 + 4.1, cz + 46, 9.0, 8.2, 1.1);
    doors.push({
      id: 'door_castelo_portao',
      pivot: gatePivot,
      x: cx,
      y: y0,
      z: cz + 46,
      open: false,
      openProgress: 0,
      collider: gateCollider,
    });

    // Side & Back Curtain Walls
    const westWall = createStylizedMesh(new THREE.BoxGeometry(3.6, 14, 114), '#CBD5E1', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.05,
    });
    westWall.position.set(cx - 48, y0 + 7, cz - 8);
    const eastWall = westWall.clone();
    eastWall.position.set(cx + 48, y0 + 7, cz - 8);
    const northWall = createStylizedMesh(new THREE.BoxGeometry(98, 14, 3.6), '#CBD5E1', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.05,
    });
    northWall.position.set(cx, y0 + 7, cz - 64);
    scene.add(westWall, eastWall, northWall);
    addBoxCollider(colliders, cx - 48, y0 + 7, cz - 8, 3.8, 14, 114);
    addBoxCollider(colliders, cx + 48, y0 + 7, cz - 8, 3.8, 14, 114);
    addBoxCollider(colliders, cx, y0 + 7, cz - 64, 98, 14, 3.8);

    // 4 Corner Royal Turrets (72m-86m)
    for (const [tx, tz, th] of [
      [cx - 48, cz + 46, 72],
      [cx + 48, cz + 46, 72],
      [cx - 48, cz - 64, 84],
      [cx + 48, cz - 64, 84],
    ]) {
      const turret = createStylizedMesh(new THREE.CylinderGeometry(6.8, 7.6, th, 14), '#E2E8F0', {
        map: crackedStone.map,
        bumpMap: crackedStone.bumpMap,
        bumpScale: 0.045,
        roughness: 0.68,
      });
      turret.position.set(tx, y0 + th / 2, tz);
      const spire = createStylizedMesh(new THREE.ConeGeometry(8.2, 16, 14), '#991B1B', { roughness: 0.35 });
      spire.position.set(tx, y0 + th + 8, tz);
      scene.add(turret, spire);
      addBoxCollider(colliders, tx, y0 + th / 2, tz, 14.5, th, 14.5);
    }

    // Courtyard Fountain (Fonte do Pátio) + Golden Royal Statue (Estátua Real)
    const fountainBase = createStylizedMesh(new THREE.CylinderGeometry(8.5, 9.2, 1.8, 18), '#F8FAFC', {
      map: marble.map,
      bumpMap: marble.bumpMap,
      roughness: 0.16,
      clearcoat: 0.75,
    });
    fountainBase.position.set(cx, y0 + 0.9, cz + 18);
    const fountainWater = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.6, 0.5, 18),
      createAnimatedWaterMaterial()
    );
    fountainWater.position.set(cx, y0 + 1.65, cz + 18);
    const fountainSpout = createStylizedMesh(new THREE.CylinderGeometry(1.2, 2.0, 5.2, 12), '#F8FAFC', {
      map: marble.map,
      roughness: 0.18,
      clearcoat: 0.7,
    });
    fountainSpout.position.set(cx, y0 + 3.2, cz + 18);
    scene.add(fountainBase, fountainWater, fountainSpout);
    addBoxCollider(colliders, cx, y0 + 2.0, cz + 18, 17, 4.5, 17);

    // Royal Statue on Marble Pedestal
    const pedestal = createStylizedMesh(new THREE.BoxGeometry(5.5, 4.2, 5.5), '#F8FAFC', {
      map: marble.map,
      bumpMap: marble.bumpMap,
      roughness: 0.15,
      clearcoat: 0.85,
    });
    pedestal.position.set(cx - 28, y0 + 2.1, cz + 18);
    const statueBody = createStylizedMesh(new THREE.CylinderGeometry(1.1, 1.4, 5.5, 10), '#FACC15', {
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 0.85,
      bumpMap: metal.bumpMap,
    });
    statueBody.position.set(cx - 28, y0 + 6.9, cz + 18);
    const statueCrown = createStylizedMesh(new THREE.CylinderGeometry(1.25, 0.95, 1.2, 8), '#FDE047', {
      emissive: '#FACC15',
      emissiveIntensity: 0.4,
    });
    statueCrown.position.set(cx - 28, y0 + 10.6, cz + 18);
    scene.add(pedestal, statueBody, statueCrown);
    addBoxCollider(colliders, cx - 28, y0 + 4.5, cz + 18, 5.6, 9, 5.6);

    // =========================================================================
    // SALÃO DO TRONO + QUARTO DO REI (2º ANDAR) + MASMORRA (ALA OESTE) + TORRE 120M
    // =========================================================================
    const kx = cx;
    const kz = cz - 26;
    const keepW = 46;
    const keepD = 42;
    const keepH = 24;

    // Keep Ground Floor (Polished Marble PBR!) & Second Floor Deck & Roof Rampart
    const keepFloor = createStylizedMesh(new THREE.BoxGeometry(keepW, 0.7, keepD), '#FFFFFF', {
      map: marble.map,
      bumpMap: marble.bumpMap,
      bumpScale: 0.02,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.85,
      envMapIntensity: 1.85,
    });
    keepFloor.position.set(kx, y0 + 0.35, kz);
    const secondFloor = createStylizedMesh(new THREE.BoxGeometry(keepW - 2, 0.7, 16), '#F8FAFC', {
      map: marble.map,
      bumpMap: marble.bumpMap,
      roughness: 0.18,
      clearcoat: 0.75,
    });
    secondFloor.position.set(kx, y0 + 14.0, kz - 11);
    const keepRoof = createStylizedMesh(new THREE.BoxGeometry(keepW + 2, 1.2, keepD + 2), '#CBD5E1', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      roughness: 0.65,
    });
    keepRoof.position.set(kx, y0 + keepH, kz);
    scene.add(keepFloor, secondFloor, keepRoof);
    walkableSurfaces.push({ minX: kx - keepW / 2, maxX: kx + keepW / 2, minZ: kz - keepD / 2, maxZ: kz + keepD / 2, y: y0 + 0.7 });
    walkableSurfaces.push({ minX: kx - keepW / 2 + 1, maxX: kx + keepW / 2 - 1, minZ: kz - 19, maxZ: kz - 3, y: y0 + 14.35 });
    walkableSurfaces.push({ minX: kx - keepW / 2 - 1, maxX: kx + keepW / 2 + 1, minZ: kz - keepD / 2 - 1, maxZ: kz + keepD / 2 + 1, y: y0 + keepH + 0.6 });

    // Front Keep Wall with clean 9m wide open entrance
    const fWallL = createStylizedMesh(new THREE.BoxGeometry(18.5, keepH, 2.2), '#F1F5F9', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.045,
    });
    fWallL.position.set(kx - 13.75, y0 + keepH / 2, kz + keepD / 2);
    const fWallR = fWallL.clone();
    fWallR.position.set(kx + 13.75, y0 + keepH / 2, kz + keepD / 2);
    const fWallTop = createStylizedMesh(new THREE.BoxGeometry(10, keepH - 9.5, 2.2), '#F1F5F9', { map: mossyStone.map });
    fWallTop.position.set(kx, y0 + 9.5 + (keepH - 9.5) / 2, kz + keepD / 2);
    scene.add(fWallL, fWallR, fWallTop);
    addBoxCollider(colliders, kx - 13.75, y0 + keepH / 2, kz + keepD / 2, 18.5, keepH, 2.4);
    addBoxCollider(colliders, kx + 13.75, y0 + keepH / 2, kz + keepD / 2, 18.5, keepH, 2.4);

    // Back & Side Keep Walls (West Wall leaves a doorway into the Dungeon) + Throne Hall God Rays
    const backKeepWall = createStylizedMesh(new THREE.BoxGeometry(keepW, keepH, 2.2), '#F1F5F9', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.045,
    });
    backKeepWall.position.set(kx, y0 + keepH / 2, kz - keepD / 2);
    const eastKeepWall = createStylizedMesh(new THREE.BoxGeometry(2.2, keepH, keepD), '#F1F5F9', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
      bumpScale: 0.045,
    });
    eastKeepWall.position.set(kx + keepW / 2, y0 + keepH / 2, kz);
    const westKeepN = createStylizedMesh(new THREE.BoxGeometry(2.2, keepH, 16), '#F1F5F9', {
      map: crackedStone.map,
      bumpMap: crackedStone.bumpMap,
    });
    westKeepN.position.set(kx - keepW / 2, y0 + keepH / 2, kz - 13);
    const westKeepS = westKeepN.clone();
    westKeepS.position.set(kx - keepW / 2, y0 + keepH / 2, kz + 13);
    scene.add(backKeepWall, eastKeepWall, westKeepN, westKeepS);
    addBoxCollider(colliders, kx, y0 + keepH / 2, kz - keepD / 2, keepW, keepH, 2.4);
    addBoxCollider(colliders, kx + keepW / 2, y0 + keepH / 2, kz, 2.4, keepH, keepD);
    addBoxCollider(colliders, kx - keepW / 2, y0 + keepH / 2, kz - 13, 2.4, keepH, 16);
    addBoxCollider(colliders, kx - keepW / 2, y0 + keepH / 2, kz + 13, 2.4, keepH, 16);

    // Tall Cathedral Glass Windows + Volumetric God Rays inside Salão do Trono
    const castleWinMat = new THREE.MeshPhysicalMaterial({
      color: '#FEF08A',
      roughness: 0.05,
      metalness: 0.25,
      clearcoat: 1.0,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.65,
      emissive: '#FACC15',
      emissiveIntensity: 0.35,
    });
    const throneRayMat = new THREE.MeshBasicMaterial({
      color: '#FEF08A',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const wz of [kz - 8, kz + 6]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.5, 4.2), castleWinMat);
      win.position.set(kx + keepW / 2, y0 + 10.5, wz);
      scene.add(win);
      const godShaft = new THREE.Mesh(new THREE.ConeGeometry(4.6, 18, 8, 1, true), throneRayMat);
      godShaft.position.set(kx + keepW / 2 - 6.5, y0 + 5.8, wz);
      godShaft.rotation.z = 0.62;
      sunRays.add(godShaft);
    }

    // Red Royal Carpet & Golden Throne
    const carpet = createStylizedMesh(new THREE.BoxGeometry(6.5, 0.14, 34), '#B91C1C', { roughness: 0.8 });
    carpet.position.set(kx, y0 + 0.78, kz);
    const throneBase = createStylizedMesh(new THREE.BoxGeometry(6.4, 2.4, 4.4), '#FACC15', {
      metalness: 0.75,
      roughness: 0.25,
    });
    throneBase.position.set(kx, y0 + 1.9, kz - 15);
    const throneBack = createStylizedMesh(new THREE.BoxGeometry(4.2, 6.2, 1.0), '#B91C1C', { roughness: 0.4 });
    throneBack.position.set(kx, y0 + 5.2, kz - 16.5);
    scene.add(carpet, throneBase, throneBack);
    addBoxCollider(colliders, kx, y0 + 3.5, kz - 15.5, 6.4, 7.0, 4.4);

    // Dungeon Wing (Masmorra) on West Side of Keep
    const dungX = kx - 33;
    const dungZ = kz;
    const dungFloor = createStylizedMesh(new THREE.BoxGeometry(18, 0.6, 22), '#334155', { roughness: 0.8 });
    dungFloor.position.set(dungX, y0 + 0.3, dungZ);
    const dungRoof = createStylizedMesh(new THREE.BoxGeometry(18, 1.0, 22), '#475569', { roughness: 0.75 });
    dungRoof.position.set(dungX, y0 + 9.5, dungZ);
    const dungW = createStylizedMesh(new THREE.BoxGeometry(1.8, 9.5, 22), '#334155', { map: mossyStone.map });
    dungW.position.set(dungX - 8.2, y0 + 4.75, dungZ);
    const dungN = createStylizedMesh(new THREE.BoxGeometry(18, 9.5, 1.8), '#334155', { map: mossyStone.map });
    dungN.position.set(dungX, y0 + 4.75, dungZ - 10.2);
    const dungS = dungN.clone();
    dungS.position.set(dungX, y0 + 4.75, dungZ + 10.2);
    scene.add(dungFloor, dungRoof, dungW, dungN, dungS);
    walkableSurfaces.push({ minX: dungX - 9, maxX: dungX + 9, minZ: dungZ - 11, maxZ: dungZ + 11, y: y0 + 0.6 });
    addBoxCollider(colliders, dungX - 8.2, y0 + 4.75, dungZ, 2.0, 9.5, 22);
    addBoxCollider(colliders, dungX, y0 + 4.75, dungZ - 10.2, 18, 9.5, 2.0);
    addBoxCollider(colliders, dungX, y0 + 4.75, dungZ + 10.2, 18, 9.5, 2.0);

    // Iron cell bars inside Dungeon
    for (let b = 0; b < 5; b++) {
      const bar = createStylizedMesh(new THREE.CylinderGeometry(0.14, 0.14, 8.6, 6), '#0F172A', { metalness: 0.8 });
      bar.position.set(dungX - 4.5 + b * 2.2, y0 + 4.6, dungZ - 5.2);
      scene.add(bar);
    }

    // Walkable Spiral Staircase (Escada em Espiral) inside Keep East Side up to King's Chamber & Roof
    const stairCenterX = kx + 16;
    const stairCenterZ = kz + 2;
    const stepCount = 20;
    for (let s = 0; s < stepCount; s++) {
      const ang = (s / stepCount) * Math.PI * 3.0;
      const sy = y0 + 0.85 + (s + 1) * (keepH / stepCount);
      const sx = stairCenterX + Math.cos(ang) * 4.2;
      const sz = stairCenterZ + Math.sin(ang) * 4.2;
      const tread = createStylizedMesh(new THREE.BoxGeometry(3.8, 0.55, 3.8), '#F1F5F9', { roughness: 0.5 });
      tread.position.set(sx, sy, sz);
      scene.add(tread);
      walkableSurfaces.push({
        minX: sx - 2.1,
        maxX: sx + 2.1,
        minZ: sz - 2.1,
        maxZ: sz + 2.1,
        y: sy + 0.28,
      });
    }

    // 120m Colossal Royal Central Spire + Waving Red Flag!
    const grandSpire = createStylizedMesh(new THREE.CylinderGeometry(6.5, 9.2, 92, 16), '#F8FAFC', {
      map: mossyStone.map,
      roughness: 0.55,
    });
    grandSpire.position.set(kx, y0 + keepH + 46, kz - 14);
    const spireCone = createStylizedMesh(new THREE.ConeGeometry(9.6, 20, 16), '#991B1B', { roughness: 0.3 });
    spireCone.position.set(kx, y0 + keepH + 102, kz - 14);
    const pole = createStylizedMesh(new THREE.CylinderGeometry(0.32, 0.32, 14, 8), '#FACC15', { metalness: 0.85 });
    pole.position.set(kx, y0 + keepH + 114, kz - 14);
    const royalFlag = createStylizedMesh(new THREE.PlaneGeometry(11, 6, 10, 4), '#DC2626', {
      roughness: 0.45,
      emissive: '#991B1B',
      emissiveIntensity: 0.25,
    });
    royalFlag.position.set(kx + 5.6, y0 + keepH + 118, kz - 14);
    scene.add(grandSpire, spireCone, pole, royalFlag);
    aerialFlags.push(royalFlag);
    addBoxCollider(colliders, kx, y0 + keepH + 46, kz - 14, 15, 92, 15);

    // Gardens, hedges, flowers & cypress trees around Castelo Real
    for (let g = 0; g < 16; g++) {
      const side = g % 2 === 0 ? -1 : 1;
      const gx = cx + side * (22 + (g % 4) * 7);
      const gz = cz + 56 + Math.floor(g / 4) * 14;
      const gy = groundHeightAt(gx, gz);
      const trunk = createStylizedMesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 6), '#78350F');
      trunk.position.set(gx, gy + 1.1, gz);
      const cypress = createStylizedMesh(new THREE.ConeGeometry(1.5, 6.2, 8), g % 3 === 0 ? '#16A34A' : '#15803D');
      cypress.position.set(gx, gy + 5.0, gz);
      scene.add(trunk, cypress);
      addBoxCollider(colliders, gx, gy + 3.0, gz, 1.8, 6.5, 1.8);
    }

    // 6 Castle Chests (Dungeon, Throne Hall, King's Chamber, Roof, Garden)
    spawnChest(scene, chests, 'chest_castelo_masmorra_1', dungX - 2, dungZ - 2, y0 + 0.65, 'legendary');
    spawnChest(scene, chests, 'chest_castelo_masmorra_2', dungX + 3, dungZ + 4, y0 + 0.65, 'legendary');
    spawnChest(scene, chests, 'chest_castelo_trono', kx + 10, kz - 12, y0 + 0.72, 'epic');
    spawnChest(scene, chests, 'chest_castelo_quarto', kx - 12, kz - 11, y0 + 14.38, 'legendary');
    spawnChest(scene, chests, 'chest_castelo_topo', kx - 10, kz + 6, y0 + keepH + 0.65, 'legendary');
    spawnChest(scene, chests, 'chest_castelo_jardim', cx + 26, cz + 20, y0 + 0.46, 'rare');
  }

  // =========================================================================
  // 6. RICH BIOME VEGETATION: 1200 TREES, 2500 BUSHES, 5000 GRASS TUFTS, FLOWERS & LOGS
  // =========================================================================
  const oakAndPalmLimit = 900;
  const pineLimit = 300;
  const trunkGeo = new THREE.CylinderGeometry(0.38, 0.68, 3.6, 7);
  const trunkMat = createStylizedMaterial('#78350F', { roughness: 0.85, rimStrength: 0.2 });
  const canopyGeo = new THREE.IcosahedronGeometry(2.85, 1);
  const canopyMat = createStylizedMaterial('#FFFFFF', { roughness: 0.72, rimStrength: 0.25 });
  const pineGeo = new THREE.ConeGeometry(2.8, 5.4, 7);
  const pineMat = createStylizedMaterial('#FFFFFF', { roughness: 0.65, rimStrength: 0.2 });

  const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakAndPalmLimit + pineLimit);
  const instCanopies = new THREE.InstancedMesh(canopyGeo, canopyMat, oakAndPalmLimit);
  const instUpperPuffs = new THREE.InstancedMesh(canopyGeo, canopyMat, oakAndPalmLimit);
  const instPines = new THREE.InstancedMesh(pineGeo, pineMat, pineLimit);
  instTrunks.castShadow = true;
  instCanopies.castShadow = true;
  instCanopies.receiveShadow = true;
  instPines.castShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placedTrunks = 0;
  let placedCanopies = 0;
  let placedPines = 0;

  for (let attempt = 0; attempt < 7200 && placedTrunks < 1200; attempt++) {
    const x = (rand() - 0.5) * 2680;
    const z = (rand() - 0.5) * 2680;
    const radial = Math.sqrt(x * x + z * z);
    if (radial > 1300) continue;
    const y = groundHeightAt(x, z);
    if (y < 1.3) continue;

    if (distanceToRoad(x, z) < 20) continue;
    if (distanceToRiver(x, z).dist < 36) continue;
    if (Math.hypot(x + 80, z + 60) < 165) continue;
    if (Math.hypot(x - 680, z + 580) < 165) continue;
    if (Math.hypot(x - 560, z - 600) < 160) continue;
    if (Math.hypot(x - 165, z + 835) < 155) continue;
    if (Math.hypot(x - 1110, z - 260) < 235) continue;

    const inFazenda = Math.hypot(x + 480, z + 700) < 250 || y > 48;
    const inTorresSnow = Math.hypot(x + 80, z + 60) < 245 && Math.hypot(x + 80, z + 60) >= 165;
    const inCachoeira = Math.hypot(x + 640, z - 480) < 285;
    if (inCachoeira && y > 24) continue;

    if ((inFazenda || inTorresSnow) && placedPines < pineLimit) {
      const scale = 1.0 + rand() * 0.65;
      dummy.position.set(x, y + 1.8 * scale, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instTrunks.setMatrixAt(placedTrunks++, dummy.matrix);

      dummy.position.set(x, y + 5.2 * scale, z);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instPines.setMatrixAt(placedPines, dummy.matrix);
      cTmp.set(rand() > 0.45 ? '#E2E8F0' : '#0F766E');
      instPines.setColorAt(placedPines, cTmp);
      placedPines++;
      addBoxCollider(colliders, x, y + 2.5, z, 1.35 * scale, 5.5, 1.35 * scale);
    } else if (placedCanopies < oakAndPalmLimit) {
      const isPalm = inCachoeira || radial > 1120;
      const scale = (isPalm ? 1.2 : 0.92) + rand() * 0.6;
      const trunkStretch = isPalm ? 1.75 : 1.08;
      dummy.position.set(x, y + 1.7 * scale * trunkStretch, z);
      dummy.rotation.set(isPalm ? (rand() - 0.5) * 0.18 : 0, rand() * Math.PI * 2, 0);
      dummy.scale.set(scale, scale * trunkStretch, scale);
      dummy.updateMatrix();
      instTrunks.setMatrixAt(placedTrunks++, dummy.matrix);

      dummy.position.set(x, y + (isPalm ? 7.0 : 4.8) * scale, z);
      dummy.scale.set(
        scale * (isPalm ? 1.45 : 1.15),
        scale * (isPalm ? 0.48 : 0.88),
        scale * (isPalm ? 1.45 : 1.15)
      );
      dummy.updateMatrix();
      instCanopies.setMatrixAt(placedCanopies, dummy.matrix);

      dummy.position.set(x + 0.4 * scale, y + (isPalm ? 8.1 : 6.4) * scale, z - 0.3 * scale);
      dummy.scale.set(scale * 0.78, scale * 0.66, scale * 0.78);
      dummy.updateMatrix();
      instUpperPuffs.setMatrixAt(placedCanopies, dummy.matrix);

      if (Math.hypot(x - 560, z - 600) < 250) {
        cTmp.set('#14532D');
      } else if (isPalm) {
        cTmp.set(rand() > 0.45 ? '#10B981' : '#06B6D4');
      } else {
        cTmp.set(rand() > 0.5 ? '#16A34A' : '#22C55E');
      }
      instCanopies.setColorAt(placedCanopies, cTmp);
      instUpperPuffs.setColorAt(placedCanopies, cTmp.clone().offsetHSL(0, 0, 0.06));
      placedCanopies++;
      addBoxCollider(colliders, x, y + 2.5, z, 1.35 * scale, 5.5, 1.35 * scale);
    } else {
      continue;
    }

    if (placedTrunks <= 420) {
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

  // 2500 Lush Stylized Bushes
  const bushCount = 2500;
  const bushGeo = new THREE.DodecahedronGeometry(1.35, 1);
  const bushMat = createStylizedMaterial('#FFFFFF', { roughness: 0.78, rimStrength: 0.22 });
  const instBushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  instBushes.castShadow = true;
  instBushes.receiveShadow = true;
  let placedBushes = 0;
  for (let attempt = 0; attempt < 7200 && placedBushes < bushCount; attempt++) {
    const x = (rand() - 0.5) * 2680;
    const z = (rand() - 0.5) * 2680;
    if (Math.hypot(x, z) > 1280) continue;
    const y = groundHeightAt(x, z);
    if (y < 1.1 || distanceToRoad(x, z) < 16 || distanceToRiver(x, z).dist < 30) continue;
    if (Math.hypot(x - 680, z + 580) < 135 || Math.hypot(x - 1110, z - 260) < 220) continue;
    const sc = 0.75 + rand() * 0.75;
    dummy.position.set(x, y + 0.6 * sc, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * 1.25, sc * 0.85, sc * 1.25);
    dummy.updateMatrix();
    instBushes.setMatrixAt(placedBushes, dummy.matrix);
    cTmp.set(Math.hypot(x - 560, z - 600) < 250 ? '#166534' : rand() > 0.5 ? '#22C55E' : '#15803D');
    instBushes.setColorAt(placedBushes, cTmp);
    placedBushes++;
  }
  instBushes.count = placedBushes;
  instBushes.instanceMatrix.needsUpdate = true;
  if (instBushes.instanceColor) instBushes.instanceColor.needsUpdate = true;
  instBushes.computeBoundingSphere();
  scene.add(instBushes);

  // 5000 Swaying Tall Grass Tufts (Wind-Animated via Shader Uniform!)
  const grassUniforms = { uTime: { value: 0 } };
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
  bladeMat.customProgramCacheKey = () => 'boom_swaying_grass_v3';

  const grassCount = 5000;
  const instGrass = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  let placedGrass = 0;
  for (let attempt = 0; attempt < 9500 && placedGrass < grassCount; attempt++) {
    const x = (rand() - 0.5) * 2550;
    const z = (rand() - 0.5) * 2550;
    if (Math.hypot(x, z) > 1250) continue;
    const y = groundHeightAt(x, z);
    if (y < 1.2 || distanceToRoad(x, z) < 15 || distanceToRiver(x, z).dist < 28) continue;
    if (
      Math.hypot(x - 680, z + 580) < 140 ||
      Math.hypot(x + 80, z + 60) < 150 ||
      Math.hypot(x - 1110, z - 260) < 220
    )
      continue;
    const sc = 0.8 + rand() * 0.9;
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

  // 600 Colorful Wildflowers & Forest Mushrooms + 80 Fallen Logs
  const flowerCount = 600;
  const flowerGeo = new THREE.CylinderGeometry(0.42, 0.14, 0.45, 6);
  const flowerMat = createStylizedMaterial('#FFFFFF', { roughness: 0.4, emissive: '#FFFFFF', emissiveIntensity: 0.18 });
  const instFlowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let placedFlowers = 0;
  const flowerPalette = ['#FACC15', '#FF2E88', '#38BDF8', '#FB923C', '#E879F9'];
  for (let attempt = 0; attempt < 2400 && placedFlowers < flowerCount; attempt++) {
    const x = (rand() - 0.5) * 2400;
    const z = (rand() - 0.5) * 2400;
    if (Math.hypot(x, z) > 1220) continue;
    const y = groundHeightAt(x, z);
    if (y < 1.4 || distanceToRoad(x, z) < 16 || distanceToRiver(x, z).dist < 28 || Math.hypot(x - 1110, z - 260) < 220)
      continue;
    dummy.position.set(x, y + 0.28, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.85 + rand() * 0.65);
    dummy.updateMatrix();
    instFlowers.setMatrixAt(placedFlowers, dummy.matrix);
    cTmp.set(flowerPalette[placedFlowers % flowerPalette.length]);
    instFlowers.setColorAt(placedFlowers, cTmp);
    placedFlowers++;
  }
  instFlowers.count = placedFlowers;
  instFlowers.instanceMatrix.needsUpdate = true;
  if (instFlowers.instanceColor) instFlowers.instanceColor.needsUpdate = true;
  instFlowers.computeBoundingSphere();
  scene.add(instFlowers);

  const logGeo = new THREE.CylinderGeometry(0.42, 0.48, 3.8, 7);
  logGeo.rotateZ(Math.PI / 2);
  const instLogs = new THREE.InstancedMesh(logGeo, trunkMat, 80);
  let placedLogs = 0;
  for (let attempt = 0; attempt < 600 && placedLogs < 80; attempt++) {
    const x = (rand() - 0.5) * 2200;
    const z = (rand() - 0.5) * 2200;
    const y = groundHeightAt(x, z);
    if (y < 1.8 || distanceToRoad(x, z) < 20 || distanceToRiver(x, z).dist < 34) continue;
    dummy.position.set(x, y + 0.35, z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(0.9 + rand() * 0.5);
    dummy.updateMatrix();
    instLogs.setMatrixAt(placedLogs++, dummy.matrix);
  }
  instLogs.count = placedLogs;
  instLogs.instanceMatrix.needsUpdate = true;
  instLogs.computeBoundingSphere();
  scene.add(instLogs);

  // Harvestable Rocks & Metal Crates
  for (let i = 0; i < 120; i++) {
    const rx = (rand() - 0.5) * 2460;
    const rz = (rand() - 0.5) * 2460;
    const ry = groundHeightAt(rx, rz);
    if (ry < 1.5 || distanceToRoad(rx, rz) < 18 || distanceToRiver(rx, rz).dist < 32 || Math.hypot(rx - 680, rz + 580) < 95)
      continue;
    const isMetal = i % 3 === 0;
    if (isMetal) {
      const box = createStylizedMesh(new THREE.BoxGeometry(3.4, 2.4, 2.2), i % 2 === 0 ? '#0284C7' : '#DC2626', {
        roughness: 0.3,
        metalness: 0.7,
        bumpMap: metal.bumpMap,
      });
      box.position.set(rx, ry + 1.2, rz);
      box.rotation.y = rand() * Math.PI;
      scene.add(box);
      addBoxCollider(colliders, rx, ry + 1.2, rz, 3.2, 2.4, 3.2);
      harvestNodes.push({
        id: `metal_${i}`,
        mesh: box,
        x: rx,
        y: ry,
        z: rz,
        radius: 2.2,
        height: 2.6,
        material: 'metal',
        hp: 110,
        maxHp: 110,
        yieldAmount: 32,
        destroyed: false,
      });
    } else {
      const rock = createStylizedMesh(new THREE.DodecahedronGeometry(1.9 + rand() * 0.8, 1), '#FFFFFF', {
        map: mossyStone.map,
        bumpMap: mossyStone.bumpMap,
        bumpScale: 0.08,
        roughness: 0.78,
      });
      rock.position.set(rx, ry + 1.0, rz);
      rock.scale.set(1.2, 0.78, 1.1);
      rock.rotation.set(rand(), rand(), rand());
      scene.add(rock);
      addBoxCollider(colliders, rx, ry + 1.2, rz, 3.8, 3.0, 3.8);
      harvestNodes.push({
        id: `rock_${i}`,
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
  }

  // Alpine Mountain Peak Boulders & Summit Snow Pines (with solid colliders)
  for (let m = 0; m < MOUNTAIN_PEAKS.length; m++) {
    const mt = MOUNTAIN_PEAKS[m];
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + m * 0.6;
      const dist = 24 + b * 18;
      const bx = mt.x + Math.cos(ang) * dist;
      const bz = mt.z + Math.sin(ang) * dist;
      const by = groundHeightAt(bx, bz);
      const rScale = 2.6 + (b % 3) * 0.9;
      const boulder = createStylizedMesh(new THREE.DodecahedronGeometry(rScale, 1), by > 65 ? '#E2E8F0' : '#64748B', {
        map: mossyStone.map,
        bumpMap: mossyStone.bumpMap,
        roughness: 0.8,
      });
      boulder.position.set(bx, by + rScale * 0.55, bz);
      boulder.rotation.set(b, m, 0.4);
      scene.add(boulder);
      addBoxCollider(colliders, bx, by + rScale * 0.55, bz, rScale * 1.75, rScale * 1.7, rScale * 1.75);
    }
  }

  // Wild Chests scattered across the 3200m island
  for (let i = 0; i < 36; i++) {
    const cx = (rand() - 0.5) * 2350;
    const cz = (rand() - 0.5) * 2350;
    const cy = groundHeightAt(cx, cz);
    if (cy < 1.5 || distanceToRiver(cx, cz).dist < 30 || Math.hypot(cx - 680, cz + 580) < 90) continue;
    spawnChest(scene, chests, `chest_wild_${i}`, cx, cz);
  }

  // 3 Distinct Driveable Vehicles on Highway Roads
  const vehicleSpawns: VehicleSpawn[] = [
    {
      id: 'veh_sport_red',
      kind: 'sport_red',
      name: 'Relâmpago Boom',
      x: -80,
      z: 22,
      yaw: Math.PI * 0.35,
      maxHp: 620,
    },
    {
      id: 'veh_jeep_green',
      kind: 'jeep_green',
      name: 'Jipe do Pântano',
      x: -255,
      z: -345,
      yaw: 0.55,
      maxHp: 950,
    },
    {
      id: 'veh_gold_rare',
      kind: 'gold_rare',
      name: 'Carro de Ouro',
      x: -225,
      z: 82,
      yaw: -0.78,
      maxHp: 780,
    },
  ];

  // Soft stylized clouds high above the 3200m island
  const clouds = new THREE.Group();
  const cloudMat = createStylizedMaterial('#FFFFFF', { roughness: 0.9, rimStrength: 0 });
  for (let i = 0; i < 32; i++) {
    const cg = new THREE.Group();
    const px = (rand() - 0.5) * 3000;
    const pz = (rand() - 0.5) * 3000;
    const py = 175 + rand() * 44;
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

  return {
    colliders,
    walkableSurfaces,
    doors,
    vehicleSpawns,
    harvestNodes,
    chests,
    thermalVents,
    animatedParts: {
      waterfallStrips,
      windmillBlades,
      ferrisWheel,
      aerialCrests,
      aerialFlags,
      lavaPool,
      clouds,
      volcanoSmokePuffs,
      swampFogLayers,
      sunRays,
      sunDisc,
      skyUniforms: skyRig.uniforms,
      lampBulbMat,
      dustMotes,
      grassUniforms,
    },
  };
}
