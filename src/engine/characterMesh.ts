import * as THREE from 'three';
import { getCosmetic, resolveLobbyPreviewSkin } from '../data/catalog';
import { FacialExpression, HairStyle } from '../types/game';
import {
  createBrickTexture,
  createFabricFoldBump,
  createMetalPBR,
  createStylizedMaterial,
  createStylizedMesh,
} from './celMaterials';
import {
  GlbAnimState,
  GlbCharacterInstance,
  createNoModelCube,
  getCachedGlbAsset,
  hasFailedGlbAsset,
  instantiateGlbCharacter,
  instantiateGlbProp,
  loadGlbAsset,
} from './glbLoader';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  chestMesh: THREE.Mesh;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftCalfPivot: THREE.Group;
  rightCalfPivot: THREE.Group;
  pickaxeGroup: THREE.Group;
  weaponGroup: THREE.Group;
  swordGroup?: THREE.Group;
  gliderGroup: THREE.Group;
  backBlingGroup: THREE.Group;
  hairLocks: Array<{ mesh: THREE.Object3D; baseRotX: number; baseRotZ: number; phase: number }>;
  setHandGrip: (leftGrip: number, rightGrip: number) => void;
  setExpression: (expr: FacialExpression) => void;
  setWeaponWrap: (wrapId: string) => void;
  setEquippedWeapon?: (specId: string, colorHex?: string) => void;
  setAllyRingColor?: (colorHex: string) => void;
  blink: (amt: number) => void;
  update?: (dt: number, state?: GlbAnimState) => void;
  dispose?: () => void;
  attachRightHandObject?: (obj: THREE.Object3D, pos?: [number, number, number], rotX?: number) => void;
  isGlb?: boolean;
  allyRing?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  rainbowMaterials?: THREE.MeshStandardMaterial[];
}

export interface VehicleRig {
  kind: 'sport_red' | 'jeep_green' | 'gold_rare';
  root: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  doorPivot: THREE.Group;
  steeringWheel: THREE.Group;
  headlightSpots: THREE.SpotLight[];
  headlightLensMats: THREE.MeshStandardMaterial[];
}

// Shared sculpted BufferGeometries (ZERO BoxGeometry for any body limb or head!)
let sharedHeadGeo: THREE.BufferGeometry | null = null;
let sharedTorsoGeo: THREE.LatheGeometry | null = null;
let sharedCollarGeo: THREE.TorusGeometry | null = null;
let sharedBeltGeo: THREE.LatheGeometry | null = null;
let sharedUpperArmGeo: THREE.LatheGeometry | null = null;
let sharedForearmGeo: THREE.LatheGeometry | null = null;
let sharedThighGeo: THREE.LatheGeometry | null = null;
let sharedCalfGeo: THREE.LatheGeometry | null = null;
let sharedShoeUpperGeo: THREE.ExtrudeGeometry | null = null;
let sharedShoeSoleGeo: THREE.ExtrudeGeometry | null = null;
let sharedPocketGeo: THREE.ExtrudeGeometry | null = null;
let sharedHairStrandGeo: THREE.ExtrudeGeometry | null = null;
let sharedPalmGeo: THREE.SphereGeometry | null = null;
let sharedFingerGeo: THREE.CapsuleGeometry | null = null;
let sharedShoulderGeo: THREE.LatheGeometry | null = null;
let sharedBreastplateGeo: THREE.ExtrudeGeometry | null = null;

function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.165, 22, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.88;
    y *= 1.12;
    if (y < 0) {
      const t = Math.min(1, -y / 0.18);
      x *= 1 - t * 0.34;
      if (z > 0) z += t * 0.025;
      if (z < 0) z *= 1 - t * 0.25;
    }
    if (z > 0.11 && y > -0.04 && y < 0.07) {
      z *= 0.96;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createBomberTorsoGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.19, 0.02),
    new THREE.Vector2(0.185, 0.08),
    new THREE.Vector2(0.225, 0.14),
    new THREE.Vector2(0.21, 0.32),
    new THREE.Vector2(0.275, 0.52),
    new THREE.Vector2(0.29, 0.64),
    new THREE.Vector2(0.18, 0.72),
    new THREE.Vector2(0.095, 0.74),
    new THREE.Vector2(0.0, 0.74),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.12, 1.0, 0.74);
  return geo;
}

function createBreastplateGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.54);
  s.lineTo(-0.08, 0.60);
  s.quadraticCurveTo(0, 0.52, 0.08, 0.60);
  s.lineTo(0.22, 0.54);
  s.lineTo(0.18, 0.22);
  s.quadraticCurveTo(0, 0.12, -0.18, 0.22);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createSculptedLimb(rTop: number, rMid: number, rBot: number, len: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(rBot, 0.02),
    new THREE.Vector2(rMid, len * 0.48),
    new THREE.Vector2(rTop, len * 0.96),
    new THREE.Vector2(0, len),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.translate(0, -len, 0);
  return geo;
}

function createShoeProfileGeometry(height: number, inflate: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.08 - inflate, 0);
  s.lineTo(0.14 + inflate, 0);
  s.quadraticCurveTo(0.18 + inflate, height * 0.45, 0.11 + inflate, height * 0.78);
  s.quadraticCurveTo(0.02, height * 1.05, -0.07 - inflate, height * 0.95);
  s.quadraticCurveTo(-0.095 - inflate, height * 0.5, -0.08 - inflate, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.11 + inflate * 2,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.center();
  return geo;
}

function createPocketGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.042, 0.05);
  s.lineTo(0.042, 0.05);
  s.lineTo(0.045, -0.045);
  s.quadraticCurveTo(0, -0.06, -0.045, -0.045);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createHairStrandGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.028, 0);
  s.quadraticCurveTo(-0.036, -0.10, 0.005, -0.22);
  s.quadraticCurveTo(0.042, -0.11, 0.028, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.013);
  return geo;
}

function ensureSharedCharGeos() {
  if (!sharedHeadGeo) sharedHeadGeo = createSculptedHeadGeometry();
  if (!sharedTorsoGeo) sharedTorsoGeo = createBomberTorsoGeometry();
  if (!sharedCollarGeo) sharedCollarGeo = new THREE.TorusGeometry(0.145, 0.042, 8, 16, Math.PI * 1.48);
  if (!sharedBeltGeo) {
    const pts = [
      new THREE.Vector2(0.195, 0),
      new THREE.Vector2(0.215, 0.03),
      new THREE.Vector2(0.215, 0.08),
      new THREE.Vector2(0.195, 0.1),
    ];
    sharedBeltGeo = new THREE.LatheGeometry(pts, 16);
    sharedBeltGeo.scale(1.12, 1, 0.76);
  }
  if (!sharedUpperArmGeo) {
    // Sculpted bicep/tricep upper arm profile
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.066, 0.02),
      new THREE.Vector2(0.088, 0.11),
      new THREE.Vector2(0.095, 0.18),
      new THREE.Vector2(0.084, 0.28),
      new THREE.Vector2(0, 0.31),
    ];
    sharedUpperArmGeo = new THREE.LatheGeometry(pts, 14);
    sharedUpperArmGeo.translate(0, -0.31, 0);
  }
  if (!sharedForearmGeo) {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.048, 0.02),
      new THREE.Vector2(0.062, 0.12),
      new THREE.Vector2(0.075, 0.21),
      new THREE.Vector2(0.068, 0.27),
      new THREE.Vector2(0, 0.28),
    ];
    sharedForearmGeo = new THREE.LatheGeometry(pts, 14);
    sharedForearmGeo.translate(0, -0.28, 0);
  }
  if (!sharedThighGeo) {
    // Sculpted quadriceps + hamstring contour
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.09, 0.03),
      new THREE.Vector2(0.118, 0.18),
      new THREE.Vector2(0.132, 0.31),
      new THREE.Vector2(0.124, 0.42),
      new THREE.Vector2(0, 0.44),
    ];
    sharedThighGeo = new THREE.LatheGeometry(pts, 14);
    sharedThighGeo.translate(0, -0.44, 0);
  }
  if (!sharedCalfGeo) {
    // Sculpted gastrocnemius calf + ankle taper
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.065, 0.03),
      new THREE.Vector2(0.082, 0.14),
      new THREE.Vector2(0.108, 0.26),
      new THREE.Vector2(0.094, 0.40),
      new THREE.Vector2(0, 0.42),
    ];
    sharedCalfGeo = new THREE.LatheGeometry(pts, 14);
    sharedCalfGeo.translate(0, -0.42, 0);
  }
  if (!sharedShoeUpperGeo) sharedShoeUpperGeo = createShoeProfileGeometry(0.11, 0);
  if (!sharedShoeSoleGeo) sharedShoeSoleGeo = createShoeProfileGeometry(0.042, 0.012);
  if (!sharedPocketGeo) sharedPocketGeo = createPocketGeometry();
  if (!sharedHairStrandGeo) sharedHairStrandGeo = createHairStrandGeometry();
  if (!sharedPalmGeo) {
    sharedPalmGeo = new THREE.SphereGeometry(0.056, 10, 8);
    sharedPalmGeo.scale(0.82, 1.05, 1.12);
  }
  if (!sharedFingerGeo) sharedFingerGeo = new THREE.CapsuleGeometry(0.011, 0.042, 4, 6);
  if (!sharedShoulderGeo) {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0.02),
      new THREE.Vector2(0.13, 0.08),
      new THREE.Vector2(0.08, 0.13),
      new THREE.Vector2(0, 0.14),
    ];
    sharedShoulderGeo = new THREE.LatheGeometry(pts, 12);
  }
  if (!sharedBreastplateGeo) sharedBreastplateGeo = createBreastplateGeometry();
  const sharedGeos = [
    sharedHeadGeo,
    sharedTorsoGeo,
    sharedCollarGeo,
    sharedBeltGeo,
    sharedUpperArmGeo,
    sharedForearmGeo,
    sharedThighGeo,
    sharedCalfGeo,
    sharedShoeUpperGeo,
    sharedShoeSoleGeo,
    sharedPocketGeo,
    sharedHairStrandGeo,
    sharedPalmGeo,
    sharedFingerGeo,
    sharedShoulderGeo,
    sharedBreastplateGeo,
  ];
  for (const g of sharedGeos) {
    if (g) {
      g.userData = g.userData || {};
      g.userData.__sharedResource = true;
    }
  }
}

interface HandRig {
  group: THREE.Group;
  setGrip: (grip: number) => void;
}

function createFiveFingerHand(side: -1 | 1, skinTone: string, gloveColor: string, isMetallicSkin = false): HandRig {
  const hand = new THREE.Group();
  const palm = createStylizedMesh(sharedPalmGeo!, gloveColor, {
    roughness: isMetallicSkin ? 0.25 : 0.42,
    metalness: isMetallicSkin ? 0.8 : 0.14,
    outline: true,
    outlineScale: 1.08,
  });
  hand.add(palm);

  const fingers: Array<{ pivot: THREE.Group; baseRotX: number }> = [];
  const fingerDefs: Array<[number, number, number]> = [
    [-0.026, -0.042, 0.035],
    [-0.008, -0.045, 0.015],
    [0.010, -0.043, -0.005],
    [0.026, -0.038, -0.024],
  ];
  fingerDefs.forEach(([fx, fy, fz], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(fx * side, fy, fz);
    const fMesh = createStylizedMesh(sharedFingerGeo!, skinTone, {
      roughness: isMetallicSkin ? 0.22 : 0.55,
      metalness: isMetallicSkin ? 0.85 : 0.02,
      outline: true,
      outlineScale: 1.1,
    });
    fMesh.position.y = -0.022;
    fMesh.scale.setScalar(idx === 3 ? 0.86 : 1.0);
    pivot.add(fMesh);
    const baseRotX = 0.28 + idx * 0.04;
    pivot.rotation.x = baseRotX;
    hand.add(pivot);
    fingers.push({ pivot, baseRotX });
  });

  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-side * 0.044, -0.014, 0.038);
  const thumb = createStylizedMesh(sharedFingerGeo!, skinTone, {
    roughness: isMetallicSkin ? 0.22 : 0.55,
    metalness: isMetallicSkin ? 0.85 : 0.02,
    outline: true,
    outlineScale: 1.1,
  });
  thumb.position.y = -0.018;
  thumbPivot.rotation.z = side * 0.68;
  thumbPivot.rotation.x = 0.28;
  thumbPivot.add(thumb);
  hand.add(thumbPivot);

  const setGrip = (grip: number) => {
    const g = THREE.MathUtils.clamp(grip, 0, 1);
    for (let i = 0; i < fingers.length; i++) {
      fingers[i].pivot.rotation.x = fingers[i].baseRotX + g * 1.15;
    }
    thumbPivot.rotation.x = 0.28 + g * 0.72;
    thumbPivot.rotation.z = side * (0.68 - g * 0.42);
  };

  return { group: hand, setGrip };
}

function addHairByStyle(
  headGroup: THREE.Group,
  style: HairStyle,
  hairColor: string,
  tipColor: string,
  hairLocks: CharacterRig['hairLocks'],
  lengthMult = 1.0
) {
  if (style === 'careca') return;

  const hairMat = createStylizedMaterial(hairColor, { roughness: 0.36, metalness: 0.08 });
  const tipMat = createStylizedMaterial(tipColor, { roughness: 0.32, metalness: 0.16 });

  const scalp = new THREE.Mesh(
    new THREE.SphereGeometry(0.169, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  scalp.scale.set(0.9, 1.05, 1.0);
  scalp.rotation.x = -0.35;
  scalp.position.set(0, 0.05, -0.015);
  headGroup.add(scalp);

  const pushStrand = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    scX: number,
    scY: number,
    scZ: number,
    useTip = false,
    geo: THREE.BufferGeometry = sharedHairStrandGeo!
  ) => {
    const lock = new THREE.Mesh(geo, useTip ? tipMat : hairMat);
    lock.castShadow = true;
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    lock.scale.set(scX, scY * lengthMult, scZ);
    headGroup.add(lock);
    hairLocks.push({
      mesh: lock,
      baseRotX: rx,
      baseRotZ: rz,
      phase: hairLocks.length * 0.37,
    });
  };

  if (style === 'blackpower') {
    // 24 volumetric spherical curls
    const curlGeo = new THREE.IcosahedronGeometry(0.068, 1);
    for (let i = 0; i < 24; i++) {
      const phi = Math.acos(1 - ((i + 0.5) / 24) * 1.18);
      const theta = i * 2.39996;
      const r = 0.185;
      pushStrand(
        Math.sin(phi) * Math.cos(theta) * r * 0.95,
        0.04 + Math.cos(phi) * r,
        -0.02 + Math.sin(phi) * Math.sin(theta) * r,
        0,
        0,
        0,
        0.9 + (i % 3) * 0.12,
        0.9 + (i % 2) * 0.14,
        0.9,
        i % 7 === 0,
        curlGeo
      );
    }
    return;
  }

  if (style === 'cacheado') {
    // 22 bouncy curls framing face & back
    const curlGeo = new THREE.SphereGeometry(0.048, 8, 8);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const row = i % 2;
      const rad = row === 0 ? 0.165 : 0.145;
      const y = row === 0 ? 0.115 : 0.165;
      pushStrand(
        Math.sin(a) * rad * 0.92,
        y + (Math.cos(a) > 0.4 ? -0.02 : 0.01),
        Math.cos(a) * rad - 0.01,
        0.15,
        a,
        0,
        1.05,
        1.15,
        1.05,
        i % 5 === 0,
        curlGeo
      );
    }
    return;
  }

  if (style === 'coque') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
    bun.position.set(0, 0.215, -0.115);
    headGroup.add(bun);
  } else if (style === 'rabo') {
    for (let t = 0; t < 8; t++) {
      pushStrand(
        (t - 3.5) * 0.014,
        0.14 - t * 0.01,
        -0.16 - t * 0.008,
        0.38 + t * 0.04,
        Math.PI,
        (t - 3.5) * 0.05,
        0.92,
        1.45,
        0.92,
        t % 3 === 0
      );
    }
  } else if (style === 'moicano') {
    for (let m = 0; m < 12; m++) {
      const t = m / 11;
      pushStrand(
        0,
        0.18 + Math.sin(t * Math.PI) * 0.04,
        0.13 - t * 0.28,
        -Math.PI * 0.65 - t * 0.45,
        0,
        (m % 2 === 0 ? 1 : -1) * 0.06,
        0.95,
        1.25,
        1.2,
        m % 2 === 1
      );
    }
  }

  // 22 sculpted individual locks around crown, fringe, temples & nape
  const lockCount = 22;
  for (let i = 0; i < lockCount; i++) {
    const ring = i < 12 ? 0 : 1;
    const t = ring === 0 ? i / 12 : (i - 12) / 10;
    const ang = t * Math.PI * 2 + ring * 0.28;
    const rad = ring === 0 ? 0.148 : 0.105;
    const isFront = Math.cos(ang) > 0.35;
    const baseY = ring === 0 ? (isFront ? 0.155 : 0.145) : 0.182;

    let tiltX = isFront ? -0.45 : 0.36;
    let scY = 1.0;
    if (style === 'curto') {
      scY = 0.62;
      tiltX *= 0.72;
    } else if (style === 'franja' && isFront) {
      scY = 1.18;
      tiltX = -0.24;
    } else if (style === 'liso') {
      scY = isFront ? 0.95 : 1.38;
      tiltX = isFront ? -0.22 : 0.18;
    } else if (style === 'spiky') {
      scY = 1.05;
      tiltX = isFront ? -0.95 : -0.75;
    } else if (style === 'tranca') {
      scY = isFront ? 0.85 : 1.55;
      tiltX = isFront ? -0.2 : 0.16;
    } else if (style === 'real') {
      scY = 0.9;
    }

    pushStrand(
      Math.sin(ang) * rad * 0.9,
      baseY,
      Math.cos(ang) * rad - 0.015,
      tiltX,
      ang,
      Math.sin(ang) * 0.12,
      0.85 + (i % 3) * 0.09,
      scY,
      0.9,
      i % 4 === 1
    );
  }
}

export function createSprayModel(sprayId: string): THREE.Group {
  const cos = getCosmetic(sprayId);
  const group = new THREE.Group();
  const metal = createMetalPBR(4);

  // Heraldic Shield Plaque (ExtrudeGeometry)
  const s = new THREE.Shape();
  s.moveTo(-0.48, 0.56);
  s.lineTo(0.48, 0.56);
  s.lineTo(0.48, 0.02);
  s.quadraticCurveTo(0.42, -0.42, 0, -0.66);
  s.quadraticCurveTo(-0.42, -0.42, -0.48, 0.02);
  s.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  shieldGeo.center();

  const shield = createStylizedMesh(shieldGeo, cos.primaryColor, {
    roughness: 0.24,
    metalness: 0.55,
    bumpMap: metal.bumpMap,
    bumpScale: 0.02,
    clearcoat: 0.6,
  });
  group.add(shield);

  // Colored border frame
  const rim = createStylizedMesh(shieldGeo, cos.secondaryColor, {
    roughness: 0.3,
    metalness: 0.72,
  });
  rim.scale.set(1.07, 1.07, 0.55);
  rim.position.z = -0.02;
  group.add(rim);

  // Central sculpted emblem
  if (sprayId === 'spray_rei') {
    const crownBase = createStylizedMesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 12), cos.accentColor, {
      metalness: 0.9,
      roughness: 0.15,
      emissive: cos.accentColor,
      emissiveIntensity: 0.25,
    });
    crownBase.rotation.x = Math.PI / 2;
    crownBase.position.z = 0.08;
    group.add(crownBase);
    for (let i = -1; i <= 1; i++) {
      const sp = createStylizedMesh(new THREE.ConeGeometry(0.06, 0.2, 6), cos.accentColor, {
        metalness: 0.92,
        roughness: 0.15,
      });
      sp.position.set(i * 0.14, 0.14, 0.09);
      group.add(sp);
    }
  } else if (sprayId === 'spray_leao') {
    const crest = createStylizedMesh(new THREE.OctahedronGeometry(0.24, 1), cos.accentColor, {
      metalness: 0.88,
      roughness: 0.18,
      emissive: cos.accentColor,
      emissiveIntensity: 0.3,
    });
    crest.scale.set(1, 1.15, 0.4);
    crest.position.z = 0.08;
    group.add(crest);
  } else {
    // Crimson British Cross Relief
    const vBar = createStylizedMesh(new THREE.CapsuleGeometry(0.05, 0.62, 4, 8), cos.accentColor, {
      roughness: 0.28,
      metalness: 0.5,
    });
    vBar.position.z = 0.07;
    const hBar = createStylizedMesh(new THREE.CapsuleGeometry(0.05, 0.48, 4, 8), cos.accentColor, {
      roughness: 0.28,
      metalness: 0.5,
    });
    hBar.rotation.z = Math.PI / 2;
    hBar.position.set(0, 0.08, 0.07);
    group.add(vBar, hBar);
  }

  return group;
}

export function createPickaxeModel(pickaxeId: string): THREE.Group {
  const pick = getCosmetic(pickaxeId);
  const pickaxeGroup = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  pickaxeGroup.add(fallbackGroup);
  const metal = createMetalPBR(4);

  const wirePickaxeGlb = () => {
    if (!pick.glbUrl) return;
    const attachGlbPick = (gltf: Parameters<typeof instantiateGlbProp>[0]) => {
      const prop = instantiateGlbProp(gltf, 1.15, 'bottom');
      prop.position.set(0, -0.22, 0);
      pickaxeGroup.add(prop);
      fallbackGroup.visible = false;
    };
    const cached = getCachedGlbAsset(pick.glbUrl);
    if (cached) {
      attachGlbPick(cached);
    } else {
      void loadGlbAsset(pick.glbUrl)
        .then(attachGlbPick)
        .catch(() => {
          fallbackGroup.visible = true;
        });
    }
  };

  if (pickaxeId === 'pick_bisteca_dourada') {
    // GOLD BOOM EXCLUSIVE: Picareta Dourada de Bisteca!
    // Bone handle with sculpted knuckles
    const bonePts = [
      new THREE.Vector2(0.055, 0),
      new THREE.Vector2(0.028, 0.09),
      new THREE.Vector2(0.026, 0.56),
      new THREE.Vector2(0.05, 0.68),
      new THREE.Vector2(0, 0.72),
    ];
    const boneGeo = new THREE.LatheGeometry(bonePts, 12);
    const boneShaft = createStylizedMesh(boneGeo, '#FFFBEB', {
      roughness: 0.3,
      metalness: 0.2,
    });
    boneShaft.position.y = 0.05;
    fallbackGroup.add(boneShaft);

    // Sculpted 3D T-Bone Steak (Bisteca) Head in 24K Gleaming Metallic Gold!
    const steakShape = new THREE.Shape();
    steakShape.moveTo(-0.34, -0.06);
    steakShape.bezierCurveTo(-0.38, 0.16, -0.14, 0.28, 0.12, 0.22);
    steakShape.bezierCurveTo(0.36, 0.18, 0.42, -0.02, 0.28, -0.18);
    steakShape.bezierCurveTo(0.12, -0.26, -0.18, -0.22, -0.34, -0.06);
    steakShape.closePath();

    const steakGeo = new THREE.ExtrudeGeometry(steakShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.025,
      bevelSegments: 3,
    });
    steakGeo.center();

    const goldenSteak = createStylizedMesh(steakGeo, '#FFD400', {
      roughness: 0.12,
      metalness: 0.94,
      clearcoat: 1.0,
      emissive: '#CA8A04',
      emissiveIntensity: 0.42,
      bumpMap: metal.bumpMap,
      bumpScale: 0.015,
      outline: true,
      outlineScale: 1.045,
    });
    goldenSteak.position.set(0.02, 0.80, 0);
    fallbackGroup.add(goldenSteak);

    // Inner T-Bone Crest + Sear Lines on Steak
    const tBone = createStylizedMesh(new THREE.CapsuleGeometry(0.022, 0.26, 4, 8), '#FFFBEB', {
      roughness: 0.25,
      emissive: '#FEF08A',
      emissiveIntensity: 0.35,
    });
    tBone.rotation.z = 0.55;
    tBone.position.set(-0.06, 0.78, 0.07);
    fallbackGroup.add(tBone);

    // Orbiting Golden Sparkle Diamond
    const sparkle = createStylizedMesh(new THREE.OctahedronGeometry(0.065, 0), '#FEF9C3', {
      emissive: '#FFD400',
      emissiveIntensity: 1.25,
      roughness: 0.1,
    });
    sparkle.position.set(0.26, 0.95, 0.08);
    fallbackGroup.add(sparkle);
    wirePickaxeGlb();
    return pickaxeGroup;
  }

  const shaft = createStylizedMesh(new THREE.CylinderGeometry(0.028, 0.035, 1.08, 10), pick.secondaryColor, {
    roughness: 0.38,
    metalness: 0.45,
    outline: true,
    outlineScale: 1.05,
  });
  shaft.position.y = 0.28;
  pickaxeGroup.add(shaft);

  if (pickaxeId === 'pick_obsidian') {
    const stoneHead = createStylizedMesh(new THREE.CylinderGeometry(0.14, 0.16, 0.48, 6), '#18181B', {
      roughness: 0.65,
      metalness: 0.35,
      outline: true,
      outlineScale: 1.05,
    });
    stoneHead.rotation.z = Math.PI / 2;
    stoneHead.position.y = 0.80;

    const emberCore = createStylizedMesh(new THREE.OctahedronGeometry(0.15, 0), '#F97316', {
      emissive: '#EF4444',
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    emberCore.position.y = 0.80;

    for (const s of [-1, 1]) {
      const cap = createStylizedMesh(new THREE.ConeGeometry(0.14, 0.14, 6), '#F97316', {
        emissive: '#EA580C',
        emissiveIntensity: 0.75,
      });
      cap.rotation.z = s * -Math.PI / 2;
      cap.position.set(s * 0.29, 0.80, 0);
      pickaxeGroup.add(cap);
    }
    pickaxeGroup.add(stoneHead, emberCore);
  } else if (pickaxeId === 'pick_brit_espada') {
    // Espada Real Excalibur (White & Silver Broadsword + Gold Guard + Crimson Pommel)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.055, 0);
    bladeShape.lineTo(0.055, 0);
    bladeShape.lineTo(0.04, 0.85);
    bladeShape.lineTo(0, 1.04);
    bladeShape.lineTo(-0.04, 0.85);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0.22, -0.012);
    const swordBlade = createStylizedMesh(bladeGeo, '#FFFFFF', {
      roughness: 0.14,
      metalness: 0.88,
      emissive: '#E2E8F0',
      emissiveIntensity: 0.22,
      bumpMap: metal.bumpMap,
      bumpScale: 0.01,
      outline: true,
      outlineScale: 1.04,
    });
    const guard = createStylizedMesh(new THREE.CapsuleGeometry(0.032, 0.34, 4, 8), pick.accentColor, {
      roughness: 0.18,
      metalness: 0.88,
      outline: true,
      outlineScale: 1.06,
    });
    guard.rotation.z = Math.PI / 2;
    guard.position.y = 0.22;
    const gem = createStylizedMesh(new THREE.OctahedronGeometry(0.05, 0), '#DC2626', {
      emissive: '#991B1B',
      emissiveIntensity: 0.65,
      roughness: 0.1,
    });
    gem.position.set(0, 0.22, 0.03);
    pickaxeGroup.add(swordBlade, guard, gem);
  } else if (pickaxeId === 'pick_brit_cruzado') {
    // Martelo da Guarda Real (White & Gold Crusader Hammer)
    const head = createStylizedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.44, 8), '#F8FAFC', {
      roughness: 0.22,
      metalness: 0.78,
      bumpMap: metal.bumpMap,
      bumpScale: 0.015,
      outline: true,
      outlineScale: 1.05,
    });
    head.rotation.z = Math.PI / 2;
    head.position.y = 0.80;
    const crownBand = createStylizedMesh(new THREE.TorusGeometry(0.135, 0.022, 6, 12), '#FFD400', {
      metalness: 0.9,
      roughness: 0.18,
    });
    crownBand.rotation.y = Math.PI / 2;
    crownBand.position.y = 0.80;
    const topSpike = createStylizedMesh(new THREE.ConeGeometry(0.05, 0.18, 6), '#FFD400', {
      metalness: 0.9,
      roughness: 0.18,
    });
    topSpike.position.y = 0.96;
    pickaxeGroup.add(head, crownBand, topSpike);
  } else if (pickaxeId === 'pick_shop_diamante') {
    const gemHead = createStylizedMesh(new THREE.OctahedronGeometry(0.18, 0), '#38BDF8', {
      roughness: 0.08,
      metalness: 0.45,
      clearcoat: 1.0,
      emissive: '#0284C7',
      emissiveIntensity: 0.65,
      outline: true,
      outlineScale: 1.05,
    });
    gemHead.scale.set(2.1, 0.75, 0.85);
    gemHead.position.y = 0.82;
    const innerCore = createStylizedMesh(new THREE.OctahedronGeometry(0.11, 0), '#E0F2FE', {
      emissive: '#7DD3FC',
      emissiveIntensity: 1.1,
    });
    innerCore.position.y = 0.82;
    pickaxeGroup.add(gemHead, innerCore);
  } else if (pickaxeId === 'pick_shop_fogo') {
    const core = createStylizedMesh(new THREE.BoxGeometry(0.46, 0.14, 0.14), '#18181B', {
      roughness: 0.3,
      metalness: 0.75,
      outline: true,
    });
    core.position.y = 0.80;
    for (const s of [-1, 1]) {
      const flame = createStylizedMesh(new THREE.ConeGeometry(0.11, 0.28, 7), '#F97316', {
        emissive: '#EF4444',
        emissiveIntensity: 1.15,
        roughness: 0.15,
      });
      flame.rotation.z = s * -Math.PI / 2;
      flame.position.set(s * 0.30, 0.80, 0);
      const tip = createStylizedMesh(new THREE.ConeGeometry(0.06, 0.16, 6), '#FACC15', {
        emissive: '#FDE047',
        emissiveIntensity: 1.3,
      });
      tip.rotation.z = s * -Math.PI / 2;
      tip.position.set(s * 0.40, 0.80, 0);
      pickaxeGroup.add(flame, tip);
    }
    pickaxeGroup.add(core);
  } else if (pickaxeId === 'pick_shop_raio_azul') {
    const boltShape = new THREE.Shape();
    boltShape.moveTo(-0.36, 0.06);
    boltShape.lineTo(-0.08, 0.14);
    boltShape.lineTo(0.02, 0.04);
    boltShape.lineTo(0.36, 0.12);
    boltShape.lineTo(0.14, -0.06);
    boltShape.lineTo(0.02, -0.02);
    boltShape.lineTo(-0.22, -0.10);
    boltShape.closePath();
    const boltGeo = new THREE.ExtrudeGeometry(boltShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01 });
    boltGeo.center();
    const boltHead = createStylizedMesh(boltGeo, '#00D4FF', {
      emissive: '#00D4FF',
      emissiveIntensity: 1.1,
      roughness: 0.1,
      metalness: 0.65,
      outline: true,
    });
    boltHead.position.y = 0.82;
    pickaxeGroup.add(boltHead);
  } else if (pickaxeId === 'pick_shop_doce') {
    // Bengala Doce Listrada Rosa/Vermelho e Branco
    const caneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.25, 0),
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(0.14, 0.92, 0),
      new THREE.Vector3(0.30, 0.82, 0),
      new THREE.Vector3(0.28, 0.68, 0),
    ]);
    const cane = createStylizedMesh(new THREE.TubeGeometry(caneCurve, 22, 0.055, 10, false), '#FF2E88', {
      roughness: 0.2,
      clearcoat: 0.9,
      outline: true,
    });
    pickaxeGroup.add(cane);
    for (let s = 0; s < 5; s++) {
      const stripe = createStylizedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10), '#FFFFFF', {
        roughness: 0.25,
      });
      stripe.position.y = -0.1 + s * 0.2;
      pickaxeGroup.add(stripe);
    }
    const bow = createStylizedMesh(new THREE.OctahedronGeometry(0.09, 0), '#FACC15', {
      emissive: '#F59E0B',
      emissiveIntensity: 0.5,
    });
    bow.position.set(0.04, 0.72, 0.06);
    pickaxeGroup.add(bow);
  } else {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.34, 0);
    bladeShape.quadraticCurveTo(0, 0.14, 0.34, 0.03);
    bladeShape.lineTo(0.24, -0.08);
    bladeShape.quadraticCurveTo(0, 0.02, -0.22, -0.09);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    bladeGeo.center();
    const blade = createStylizedMesh(bladeGeo, pick.primaryColor, {
      roughness: 0.2,
      metalness: 0.78,
      bumpMap: metal.bumpMap,
      bumpScale: 0.015,
      outline: true,
      outlineScale: 1.045,
    });
    blade.position.y = 0.80;
    const hub = createStylizedMesh(new THREE.OctahedronGeometry(0.09, 0), pick.accentColor, {
      emissive: pick.accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    hub.position.y = 0.80;
    pickaxeGroup.add(blade, hub);
  }

  return pickaxeGroup;
}

export function createGliderModel(gliderId: string): THREE.Group {
  const glider = getCosmetic(gliderId);
  const gliderGroup = new THREE.Group();
  const metal = createMetalPBR(4);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.55);
  wingShape.lineTo(1.65, -0.35);
  wingShape.lineTo(1.35, -0.62);
  wingShape.lineTo(0, -0.18);
  wingShape.lineTo(-1.35, -0.62);
  wingShape.lineTo(-1.65, -0.35);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  const wing = createStylizedMesh(wingGeo, glider.primaryColor, {
    roughness: 0.22,
    metalness: 0.65,
    bumpMap: metal.bumpMap,
    bumpScale: 0.015,
  });
  gliderGroup.add(wing);

  if (gliderId === 'glider_solar') {
    const boltShape = new THREE.Shape();
    boltShape.moveTo(0, 0.28);
    boltShape.lineTo(0.14, 0.04);
    boltShape.lineTo(0.04, 0.04);
    boltShape.lineTo(0.12, -0.25);
    boltShape.lineTo(-0.10, 0.02);
    boltShape.lineTo(0.0, 0.02);
    boltShape.closePath();
    const boltGeo = new THREE.ExtrudeGeometry(boltShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01 });
    boltGeo.rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      const bolt = createStylizedMesh(boltGeo, '#FEF08A', {
        emissive: '#FFE600',
        emissiveIntensity: 1.0,
      });
      bolt.position.set(s * 0.85, 0.08, -0.15);
      bolt.rotation.y = s * -0.45;
      gliderGroup.add(bolt);
    }
  } else if (glider.isBritishTheme) {
    // British Royal Banners & Golden Crest
    for (const s of [-1, 1]) {
      const banner = createStylizedMesh(new THREE.CapsuleGeometry(0.12, 0.72, 4, 8), glider.secondaryColor, {
        roughness: 0.55,
      });
      banner.rotation.x = Math.PI / 2;
      banner.scale.set(1.2, 1, 0.16);
      banner.position.set(s * 0.9, -0.02, -0.58);
      gliderGroup.add(banner);
    }
    const crest = createStylizedMesh(new THREE.OctahedronGeometry(0.22, 0), glider.accentColor, {
      metalness: 0.9,
      roughness: 0.15,
    });
    crest.position.set(0, 0.1, 0.1);
    gliderGroup.add(crest);
  }

  const bar = createStylizedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), glider.secondaryColor, {
    roughness: 0.35,
    metalness: 0.65,
  });
  bar.rotation.z = Math.PI / 2;
  bar.position.y = -0.45;
  gliderGroup.add(bar);

  return gliderGroup;
}

export function createBackBlingModel(backBlingId: string): THREE.Group {
  const group = new THREE.Group();
  if (!backBlingId || backBlingId === 'back_none') {
    return group;
  }

  const metal = createMetalPBR(4);
  if (backBlingId === 'back_raio_red_lock') {
    // GOLD BOOM EXCLUSIVE: Mochila Raio Red Lock (3D Red Lightning Bolt + Black Outline + Yellow "Red Lock" Emblem)
    const boltShape = new THREE.Shape();
    boltShape.moveTo(0.14, 0.42);
    boltShape.lineTo(-0.18, 0.08);
    boltShape.lineTo(-0.02, 0.08);
    boltShape.lineTo(-0.22, -0.14);
    boltShape.lineTo(-0.05, -0.14);
    boltShape.lineTo(-0.18, -0.44);
    boltShape.lineTo(0.22, -0.02);
    boltShape.lineTo(0.05, -0.02);
    boltShape.lineTo(0.24, 0.18);
    boltShape.lineTo(0.06, 0.18);
    boltShape.closePath();

    const blackBorderGeo = new THREE.ExtrudeGeometry(boltShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.028,
      bevelSegments: 2,
    });
    const blackBorder = createStylizedMesh(blackBorderGeo, '#0A0A0A', {
      roughness: 0.35,
      metalness: 0.25,
    });
    blackBorder.position.set(0, 0, -0.02);
    group.add(blackBorder);

    const redBoltGeo = new THREE.ExtrudeGeometry(boltShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    const redBolt = createStylizedMesh(redBoltGeo, '#EF4444', {
      emissive: '#DC2626',
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 0.75,
    });
    redBolt.position.set(0, 0, -0.045);
    group.add(redBolt);

    // Canvas-textured "Red Lock" Yellow Electric Badge on Center
    const textCanvas = document.createElement('canvas');
    textCanvas.width = 256;
    textCanvas.height = 160;
    const tCtx = textCanvas.getContext('2d');
    if (tCtx) {
      tCtx.clearRect(0, 0, 256, 160);
      tCtx.font = '900 italic 60px "Bricolage Grotesque", sans-serif';
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';
      tCtx.lineWidth = 8;
      tCtx.strokeStyle = '#7F1D1D';
      tCtx.strokeText('Red', 128, 52);
      tCtx.strokeText('Lock', 128, 108);
      tCtx.fillStyle = '#FACC15';
      tCtx.fillText('Red', 128, 52);
      tCtx.fillText('Lock', 128, 108);
    }
    const textTex = new THREE.CanvasTexture(textCanvas);
    textTex.colorSpace = THREE.SRGBColorSpace;
    const emblemMat = new THREE.MeshBasicMaterial({
      map: textTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const emblemFront = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), emblemMat);
    emblemFront.position.set(0, 0.0, -0.11);
    emblemFront.rotation.y = Math.PI;
    const emblemBack = emblemFront.clone();
    emblemBack.position.set(0, 0.0, 0.05);
    emblemBack.rotation.y = 0;
    group.add(emblemFront, emblemBack);
    return group;
  }

  // Tactical Boom Backpack (back_tatico / default)
  const cos = getCosmetic(backBlingId);
  const packBody = createStylizedMesh(new THREE.CapsuleGeometry(0.16, 0.22, 6, 10), cos.primaryColor, {
    roughness: 0.45,
    metalness: 0.22,
    bumpMap: metal.bumpMap,
    outline: true,
  });
  packBody.scale.set(1.15, 1.0, 0.65);
  const topFlap = createStylizedMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10), cos.secondaryColor, {
    roughness: 0.55,
  });
  topFlap.rotation.z = Math.PI / 2;
  topFlap.position.y = 0.21;
  const badge = createStylizedMesh(new THREE.OctahedronGeometry(0.065, 0), cos.accentColor, {
    emissive: cos.accentColor,
    emissiveIntensity: 0.45,
    metalness: 0.85,
  });
  badge.position.set(0, 0.02, -0.12);
  group.add(packBody, topFlap, badge);
  return group;
}

export function createLootModel(specId: string, colorHex = '#00D4FF'): THREE.Group {
  const g = new THREE.Group();
  const metal = createMetalPBR(4);

  if (specId === 'ammo_light' || specId === 'ammo_heavy') {
    const isHeavy = specId === 'ammo_heavy';
    const scale = isHeavy ? 1.32 : 0.96;
    const bodyCol = isHeavy ? '#DC2626' : '#FACC15';
    const tipCol = isHeavy ? '#FACC15' : '#EA580C';
    const bulletGroup = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      const shell = createStylizedMesh(new THREE.CylinderGeometry(0.075, 0.082, 0.28, 10), bodyCol, {
        metalness: 0.88,
        roughness: 0.18,
        emissive: bodyCol,
        emissiveIntensity: 0.25,
        outline: true,
      });
      shell.position.set(i * 0.14, 0.24, 0);
      const tip = createStylizedMesh(new THREE.ConeGeometry(0.075, 0.16, 10), tipCol, {
        metalness: 0.92,
        roughness: 0.14,
      });
      tip.position.set(i * 0.14, 0.45, 0);
      bulletGroup.add(shell, tip);
    }
    bulletGroup.scale.setScalar(scale);
    bulletGroup.rotation.z = -0.25;
    g.add(bulletGroup);
    return g;
  }

  if (specId === 'mat_wood') {
    for (let i = 0; i < 3; i++) {
      const plank = createStylizedMesh(new THREE.BoxGeometry(0.56, 0.085, 0.22), i % 2 === 0 ? '#92400E' : '#B45309', {
        roughness: 0.82,
        outline: true,
      });
      plank.position.set(0, 0.14 + i * 0.095, 0);
      plank.rotation.y = (i - 1) * 0.18;
      g.add(plank);
    }
    return g;
  }

  if (specId === 'mat_stone') {
    for (let i = 0; i < 3; i++) {
      const stone = createStylizedMesh(new THREE.DodecahedronGeometry(0.18, 0), i === 1 ? '#64748B' : '#94A3B8', {
        roughness: 0.9,
        outline: true,
      });
      stone.scale.set(1.25, 0.72, 1.0);
      stone.position.set((i - 1) * 0.14, 0.18 + (i === 1 ? 0.14 : 0), 0);
      g.add(stone);
    }
    return g;
  }

  if (specId === 'mat_metal') {
    for (let i = 0; i < 2; i++) {
      const plate = createStylizedMesh(new THREE.BoxGeometry(0.52, 0.07, 0.38), '#CBD5E1', {
        metalness: 0.9,
        roughness: 0.22,
        bumpMap: metal.bumpMap,
        outline: true,
      });
      plate.position.set(0, 0.18 + i * 0.1, 0);
      plate.rotation.y = i * 0.22;
      g.add(plate);
    }
    return g;
  }

  if (specId === 'ammo_box') {
    const crate = createStylizedMesh(new THREE.BoxGeometry(0.62, 0.38, 0.42), '#365314', {
      roughness: 0.42,
      metalness: 0.48,
      bumpMap: metal.bumpMap,
      outline: true,
    });
    crate.position.y = 0.19;
    const band = createStylizedMesh(new THREE.BoxGeometry(0.66, 0.08, 0.46), '#FACC15', {
      roughness: 0.22,
      metalness: 0.88,
      emissive: '#CA8A04',
      emissiveIntensity: 0.3,
    });
    band.position.y = 0.36;
    g.add(crate, band);

    for (let i = -2; i <= 2; i++) {
      const shell = createStylizedMesh(new THREE.CylinderGeometry(0.032, 0.035, 0.14, 8), '#F59E0B', {
        metalness: 0.9,
        roughness: 0.18,
      });
      shell.position.set(i * 0.095, 0.46, 0);
      const tip = createStylizedMesh(new THREE.ConeGeometry(0.032, 0.075, 8), '#EA580C', {
        metalness: 0.85,
        roughness: 0.22,
      });
      tip.position.set(i * 0.095, 0.56, 0);
      g.add(shell, tip);
    }
    return g;
  }

  if (specId === 'bandage' || specId === 'heal_bandage') {
    const roll = createStylizedMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 16), '#F8FAFC', {
      roughness: 0.55,
      outline: true,
    });
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.24;
    const crossV = createStylizedMesh(new THREE.BoxGeometry(0.07, 0.22, 0.04), '#EF4444', {
      emissive: '#DC2626',
      emissiveIntensity: 0.35,
    });
    crossV.position.set(0, 0.24, 0.22);
    const crossH = createStylizedMesh(new THREE.BoxGeometry(0.22, 0.07, 0.04), '#EF4444', {
      emissive: '#DC2626',
      emissiveIntensity: 0.35,
    });
    crossH.position.set(0, 0.24, 0.22);
    g.add(roll, crossV, crossH);
    return g;
  }

  if (specId === 'mini_shield' || specId === 'big_shield' || specId === 'heal_shield') {
    const isMini = specId === 'mini_shield';
    const bottlePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.22, 0.04),
      new THREE.Vector2(0.24, 0.28),
      new THREE.Vector2(0.10, 0.44),
      new THREE.Vector2(0.10, 0.56),
      new THREE.Vector2(0.13, 0.59),
      new THREE.Vector2(0, 0.6),
    ];
    const flask = createStylizedMesh(new THREE.LatheGeometry(bottlePts, 14), isMini ? '#38BDF8' : '#00D4FF', {
      emissive: '#0284C7',
      emissiveIntensity: 0.72,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      outline: true,
    });
    const cork = createStylizedMesh(new THREE.CylinderGeometry(0.08, 0.07, 0.1, 10), '#92400E', {
      roughness: 0.7,
    });
    cork.position.y = 0.63;
    const sub = new THREE.Group();
    sub.add(flask, cork);
    if (isMini) sub.scale.setScalar(0.76);
    g.add(sub);
    return g;
  }

  if (specId === 'medkit' || specId === 'heal_medkit') {
    const box = createStylizedMesh(new THREE.BoxGeometry(0.56, 0.22, 0.44), '#DC2626', {
      roughness: 0.35,
      metalness: 0.2,
      outline: true,
    });
    box.position.y = 0.22;
    const handle = createStylizedMesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12, Math.PI), '#F8FAFC', {
      roughness: 0.3,
    });
    handle.position.set(0, 0.33, -0.18);
    const crossA = createStylizedMesh(new THREE.BoxGeometry(0.26, 0.04, 0.08), '#FFFFFF', {
      emissive: '#FFFFFF',
      emissiveIntensity: 0.3,
    });
    crossA.position.y = 0.34;
    const crossB = createStylizedMesh(new THREE.BoxGeometry(0.08, 0.04, 0.26), '#FFFFFF', {
      emissive: '#FFFFFF',
      emissiveIntensity: 0.3,
    });
    crossB.position.y = 0.34;
    g.add(box, handle, crossA, crossB);
    return g;
  }

  if (specId.startsWith('pistol')) {
    const slide = createStylizedMesh(new THREE.BoxGeometry(0.08, 0.10, 0.42), '#E2E8F0', {
      metalness: 0.88,
      roughness: 0.18,
      outline: true,
    });
    slide.position.set(0, 0.32, 0.04);
    const grip = createStylizedMesh(new THREE.BoxGeometry(0.075, 0.20, 0.10), '#1E293B', {
      roughness: 0.5,
      outline: true,
    });
    grip.position.set(0, 0.20, -0.09);
    grip.rotation.x = -0.22;
    const sight = createStylizedMesh(new THREE.BoxGeometry(0.04, 0.04, 0.06), colorHex, {
      emissive: colorHex,
      emissiveIntensity: 0.9,
    });
    sight.position.set(0, 0.39, 0.18);
    g.add(slide, grip, sight);
    return g;
  }

  if (specId.startsWith('shotgun')) {
    const isMidgardMythic = specId === 'shotgun_midgard';
    const body = createStylizedMesh(
      new THREE.BoxGeometry(0.11, 0.14, 0.56),
      isMidgardMythic ? '#FACC15' : '#78350F',
      {
        roughness: isMidgardMythic ? 0.14 : 0.55,
        metalness: isMidgardMythic ? 0.94 : 0.1,
        emissive: isMidgardMythic ? '#CA8A04' : '#000000',
        emissiveIntensity: isMidgardMythic ? 0.35 : 0,
        outline: true,
      }
    );
    body.position.y = 0.26;
    for (const sx of [-0.032, 0.032]) {
      const barrel = createStylizedMesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.64, 10),
        isMidgardMythic ? '#FEF08A' : '#334155',
        {
          metalness: 0.9,
          roughness: 0.16,
        }
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(sx, 0.32, 0.32);
      g.add(barrel);
    }
    if (isMidgardMythic) {
      const rainbowCols = ['#FF2E88', '#F97316', '#FACC15', '#22C55E', '#00D4FF', '#A855F7'];
      rainbowCols.forEach((rc, idx) => {
        const gem = createStylizedMesh(new THREE.OctahedronGeometry(0.045, 0), rc, {
          emissive: rc,
          emissiveIntensity: 1.0,
        });
        gem.position.set(0, 0.39, -0.14 + idx * 0.10);
        g.add(gem);
      });
    } else {
      const accent = createStylizedMesh(new THREE.BoxGeometry(0.13, 0.05, 0.24), colorHex, {
        emissive: colorHex,
        emissiveIntensity: 0.55,
      });
      accent.position.set(0, 0.28, 0.02);
      g.add(accent);
    }
    g.add(body);
    return g;
  }

  if (specId === 'sword_rei_mitica') {
    const hilt = createStylizedMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.28, 10), '#1E293B', {
      roughness: 0.35,
      outline: true,
    });
    hilt.position.y = 0.18;
    const guard = createStylizedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.09), '#FFD400', {
      metalness: 0.94,
      roughness: 0.14,
      emissive: '#FACC15',
      emissiveIntensity: 0.45,
      outline: true,
    });
    guard.position.y = 0.32;
    const blade = createStylizedMesh(new THREE.BoxGeometry(0.11, 1.05, 0.045), '#FFFBEB', {
      metalness: 0.9,
      roughness: 0.1,
      emissive: '#FDE047',
      emissiveIntensity: 0.9,
      outline: true,
    });
    blade.position.y = 0.85;
    const tip = createStylizedMesh(new THREE.ConeGeometry(0.075, 0.22, 4), '#FFD400', {
      emissive: '#FACC15',
      emissiveIntensity: 1.0,
    });
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.48;
    g.add(hilt, guard, blade, tip);
    g.rotation.z = -0.35;
    return g;
  }

  if (specId.startsWith('launcher')) {
    const tube = createStylizedMesh(new THREE.CylinderGeometry(0.11, 0.125, 1.05, 14), '#334155', {
      metalness: 0.65,
      roughness: 0.32,
      bumpMap: metal.bumpMap,
      outline: true,
    });
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.32, 0.05);
    const bell = createStylizedMesh(new THREE.CylinderGeometry(0.155, 0.11, 0.22, 14), colorHex, {
      metalness: 0.72,
      roughness: 0.24,
      emissive: colorHex,
      emissiveIntensity: 0.35,
      outline: true,
    });
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.32, -0.52);
    const collar = createStylizedMesh(new THREE.TorusGeometry(0.125, 0.025, 8, 16), colorHex, {
      emissive: colorHex,
      emissiveIntensity: 0.75,
    });
    collar.position.set(0, 0.32, 0.45);
    const warhead = createStylizedMesh(new THREE.ConeGeometry(0.088, 0.26, 10), '#F97316', {
      emissive: '#EA580C',
      emissiveIntensity: 0.55,
      outline: true,
    });
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.32, 0.64);
    const grip = createStylizedMesh(new THREE.BoxGeometry(0.08, 0.18, 0.11), '#0F172A', {
      roughness: 0.5,
    });
    grip.position.set(0, 0.16, 0.08);
    g.add(tube, bell, collar, warhead, grip);
    return g;
  }

  if (specId.startsWith('smg')) {
    const body = createStylizedMesh(new THREE.BoxGeometry(0.095, 0.145, 0.44), '#0F172A', {
      metalness: 0.75,
      roughness: 0.24,
      bumpMap: metal.bumpMap,
      outline: true,
    });
    body.position.set(0, 0.28, 0.02);
    const shroud = createStylizedMesh(new THREE.CylinderGeometry(0.032, 0.036, 0.26, 10), '#94A3B8', {
      metalness: 0.88,
      roughness: 0.18,
    });
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.30, 0.31);
    const foregrip = createStylizedMesh(new THREE.BoxGeometry(0.06, 0.13, 0.07), colorHex, {
      emissive: colorHex,
      emissiveIntensity: 0.4,
    });
    foregrip.position.set(0, 0.16, 0.18);
    const extMag = createStylizedMesh(new THREE.BoxGeometry(0.055, 0.24, 0.08), colorHex, {
      emissive: colorHex,
      emissiveIntensity: 0.5,
    });
    extMag.rotation.x = 0.22;
    extMag.position.set(0, 0.10, -0.02);
    const sight = createStylizedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.09), colorHex, {
      emissive: colorHex,
      emissiveIntensity: 0.75,
    });
    sight.position.set(0, 0.38, 0.02);
    g.add(body, shroud, foregrip, extMag, sight);
    return g;
  }

  // Rifles / AR-67 / Sniper 3D Weapon Model
  const isAR67 = specId === 'ar_67';
  const isSniper = specId.startsWith('sniper');
  const receiver = createStylizedMesh(new THREE.BoxGeometry(0.11, 0.16, isSniper ? 0.86 : 0.64), isAR67 ? '#0F172A' : '#1E293B', {
    metalness: 0.72,
    roughness: 0.25,
    bumpMap: metal.bumpMap,
    outline: true,
  });
  receiver.position.y = 0.28;
  const barrel = createStylizedMesh(
    new THREE.CylinderGeometry(0.028, 0.032, isSniper ? 0.68 : 0.44, 10),
    isAR67 ? '#FACC15' : '#94A3B8',
    { metalness: 0.9, roughness: 0.16 }
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.30, isSniper ? 0.62 : 0.44);

  const mag = createStylizedMesh(new THREE.CapsuleGeometry(0.04, 0.18, 4, 8), colorHex, {
    emissive: colorHex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  mag.rotation.x = 0.25;
  mag.position.set(0, 0.12, 0.06);

  const scope = createStylizedMesh(new THREE.CylinderGeometry(0.035, 0.035, isSniper ? 0.38 : 0.20, 10), colorHex, {
    emissive: colorHex,
    emissiveIntensity: 0.6,
  });
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.41, 0.02);

  const stock = createStylizedMesh(new THREE.BoxGeometry(0.09, 0.13, 0.26), isAR67 ? '#7E22CE' : '#334155', {
    roughness: 0.45,
  });
  stock.position.set(0, 0.26, isSniper ? -0.46 : -0.36);

  if (isSniper) {
    for (const bx of [-0.07, 0.07]) {
      const bipod = createStylizedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), '#64748B', {
        metalness: 0.8,
      });
      bipod.position.set(bx, 0.16, 0.36);
      bipod.rotation.z = bx > 0 ? -0.28 : 0.28;
      g.add(bipod);
    }
  }

  if (isAR67) {
    const c67 = document.createElement('canvas');
    c67.width = 128;
    c67.height = 64;
    const ctx67 = c67.getContext('2d');
    if (ctx67) {
      ctx67.fillStyle = '#0F172A';
      ctx67.fillRect(0, 0, 128, 64);
      ctx67.strokeStyle = '#FFD400';
      ctx67.lineWidth = 4;
      ctx67.strokeRect(2, 2, 124, 60);
      ctx67.fillStyle = '#FFD400';
      ctx67.font = '900 44px sans-serif';
      ctx67.textAlign = 'center';
      ctx67.textBaseline = 'middle';
      ctx67.fillText('67', 64, 34);
    }
    const tex67 = new THREE.CanvasTexture(c67);
    tex67.colorSpace = THREE.SRGBColorSpace;
    const plateMat67 = new THREE.MeshBasicMaterial({ map: tex67 });
    for (const sx of [-0.058, 0.058]) {
      const p67 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), plateMat67);
      p67.position.set(sx, 0.29, -0.04);
      p67.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(p67);
    }
  }

  g.add(receiver, barrel, mag, scope, stock);
  return g;
}

export function createVehicleMesh(kind: 'sport_red' | 'jeep_green' | 'gold_rare'): VehicleRig {
  const root = new THREE.Group();
  const metal = createMetalPBR(4);

  const isJeep = kind === 'jeep_green';
  const isGold = kind === 'gold_rare';
  const bodyColor = isGold ? '#FACC15' : isJeep ? '#365314' : '#EF4444';
  const trimColor = isGold ? '#FEF08A' : isJeep ? '#18181B' : '#0F172A';

  // 3 Distinct Sculpted Chassis Silhouettes
  const chassisShape = new THREE.Shape();
  if (isJeep) {
    // Tall rugged 4x4 Jeep silhouette
    chassisShape.moveTo(-2.2, 0.58);
    chassisShape.lineTo(2.2, 0.58);
    chassisShape.lineTo(2.26, 1.38);
    chassisShape.lineTo(1.25, 1.44);
    chassisShape.lineTo(0.85, 2.25);
    chassisShape.lineTo(-1.85, 2.25);
    chassisShape.lineTo(-2.18, 1.48);
    chassisShape.closePath();
  } else if (isGold) {
    // Stretched 24K Gold Luxury Limousine / Hyper-Coupe
    chassisShape.moveTo(-2.75, 0.34);
    chassisShape.lineTo(2.75, 0.34);
    chassisShape.quadraticCurveTo(2.9, 0.76, 2.45, 0.94);
    chassisShape.lineTo(1.35, 1.08);
    chassisShape.lineTo(0.65, 1.62);
    chassisShape.lineTo(-1.45, 1.62);
    chassisShape.lineTo(-2.35, 1.08);
    chassisShape.lineTo(-2.78, 0.86);
    chassisShape.closePath();
  } else {
    // Low Wide Aerodynamic Supercar ("Relâmpago Boom")
    chassisShape.moveTo(-2.38, 0.24);
    chassisShape.lineTo(2.42, 0.24);
    chassisShape.quadraticCurveTo(2.58, 0.62, 2.1, 0.78);
    chassisShape.lineTo(0.95, 0.92);
    chassisShape.lineTo(0.28, 1.34);
    chassisShape.lineTo(-1.15, 1.32);
    chassisShape.lineTo(-2.1, 0.92);
    chassisShape.lineTo(-2.42, 0.72);
    chassisShape.closePath();
  }

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: isJeep ? 1.98 : isGold ? 2.04 : 2.1,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  chassisGeo.translate(0, 0, isJeep ? -0.99 : isGold ? -1.02 : -1.05);
  chassisGeo.rotateY(-Math.PI / 2);

  const chassis = createStylizedMesh(chassisGeo, bodyColor, {
    roughness: isGold ? 0.1 : isJeep ? 0.48 : 0.14,
    metalness: isGold ? 0.98 : isJeep ? 0.25 : 0.72,
    clearcoat: isJeep ? 0.2 : 1.0,
    clearcoatRoughness: 0.05,
    bumpMap: metal.bumpMap,
    bumpScale: 0.01,
    envMapIntensity: isGold ? 2.4 : 1.75,
  });
  root.add(chassis);

  // Reflective Tinted Windshield + Cabin Glass
  const cabinGlass = createStylizedMesh(
    new THREE.BoxGeometry(1.78, isJeep ? 0.68 : 0.42, isJeep ? 2.25 : isGold ? 2.25 : 1.65),
    '#0F172A',
    {
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.7,
    }
  );
  cabinGlass.position.set(0, isJeep ? 1.84 : isGold ? 1.35 : 1.12, isJeep ? -0.38 : -0.2);
  root.add(cabinGlass);

  // Steering Wheel visible inside cabin!
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.44, isJeep ? 1.48 : 1.04, 0.52);
  steeringWheel.rotation.x = -0.35;
  const sRim = createStylizedMesh(new THREE.TorusGeometry(0.18, 0.032, 6, 14), '#0A0A0A', { roughness: 0.5 });
  const sSpoke = createStylizedMesh(new THREE.BoxGeometry(0.32, 0.04, 0.03), isGold ? '#FFD400' : '#00D4FF', {
    metalness: 0.8,
  });
  steeringWheel.add(sRim, sSpoke);
  root.add(steeringWheel);

  // Articulated Driver Door Pivot (swings open on Enter/Exit!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.08, isJeep ? 0.96 : 0.68, 0.72);
  const doorPanel = createStylizedMesh(new THREE.BoxGeometry(0.1, isJeep ? 0.78 : 0.56, 1.1), bodyColor, {
    roughness: isGold ? 0.12 : 0.25,
    metalness: isGold ? 0.95 : 0.55,
    clearcoat: 0.85,
  });
  doorPanel.position.set(0, 0, -0.55);
  const doorHandle = createStylizedMesh(new THREE.BoxGeometry(0.14, 0.06, 0.2), '#E2E8F0', { metalness: 0.9 });
  doorHandle.position.set(-0.02, 0.14, -0.88);
  doorPivot.add(doorPanel, doorHandle);
  root.add(doorPivot);

  if (isJeep) {
    // Giant Steel Bull-Bar Front Bumper + Roof Rack Lights + Rear Spare Tire
    const bullBar = createStylizedMesh(new THREE.TorusGeometry(0.55, 0.075, 8, 16, Math.PI), '#18181B', {
      metalness: 0.85,
      roughness: 0.3,
    });
    bullBar.position.set(0, 0.85, 2.38);
    const roofBar = createStylizedMesh(new THREE.BoxGeometry(1.75, 0.12, 0.24), '#18181B', { metalness: 0.8 });
    roofBar.position.set(0, 2.36, 0.35);
    const spareTire = createStylizedMesh(new THREE.TorusGeometry(0.38, 0.14, 8, 16), '#09090B', {
      roughness: 0.75,
    });
    spareTire.position.set(0, 1.25, -2.35);
    root.add(bullBar, roofBar, spareTire);
  } else if (isGold) {
    // Gold Crown Hood Crest + Twin Luxury Exhausts
    const crown = createStylizedMesh(new THREE.OctahedronGeometry(0.16, 0), '#FFFBEB', {
      emissive: '#FFD400',
      emissiveIntensity: 0.95,
      metalness: 0.95,
    });
    crown.position.set(0, 1.06, 2.38);
    root.add(crown);
  } else {
    // Relâmpago Boom: Giant Rear Spoiler + Glowing Blue Neon Underglow Strip!
    const wing = createStylizedMesh(new THREE.BoxGeometry(2.22, 0.1, 0.48), '#00D4FF', {
      roughness: 0.18,
      metalness: 0.82,
      emissive: '#0284C7',
      emissiveIntensity: 0.45,
    });
    wing.position.set(0, 1.32, -2.18);
    root.add(wing);
    for (const sx of [-0.72, 0.72]) {
      const strut = createStylizedMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 6), trimColor, {
        metalness: 0.8,
      });
      strut.position.set(sx, 1.08, -2.18);
      root.add(strut);
    }
    const neonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.08, 3.8),
      new THREE.MeshBasicMaterial({ color: '#00D4FF' })
    );
    neonStrip.position.set(0, 0.22, 0);
    root.add(neonStrip);
  }

  const frontZ = isGold ? 2.72 : 2.36;
  const rearZ = isGold ? -2.72 : -2.36;
  const grille = createStylizedMesh(new THREE.BoxGeometry(1.42, 0.28, 0.14), trimColor, {
    roughness: 0.25,
    metalness: 0.82,
  });
  grille.position.set(0, isJeep ? 0.85 : 0.62, frontZ);
  root.add(grille);

  for (const sx of [-0.54, 0.54]) {
    const pipe = createStylizedMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 8), '#CBD5E1', {
      metalness: 0.9,
      roughness: 0.18,
    });
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, 0.4, rearZ);
    root.add(pipe);

    const taillight = createStylizedMesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), '#EF4444', {
      emissive: '#DC2626',
      emissiveIntensity: 0.95,
      roughness: 0.15,
    });
    taillight.position.set(sx * 1.35, isJeep ? 1.08 : 0.80, rearZ + 0.03);
    root.add(taillight);
  }

  // Headlights + Real SpotLights
  const headlightSpots: THREE.SpotLight[] = [];
  const headlightLensMats: THREE.MeshStandardMaterial[] = [];
  for (const sx of [-0.74, 0.74]) {
    const lensMat = createStylizedMaterial('#FEF9C3', {
      emissive: '#FEF08A',
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.5,
    });
    headlightLensMats.push(lensMat);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx, isJeep ? 1.02 : 0.72, frontZ);
    root.add(lens);

    const spot = new THREE.SpotLight('#FFFBEB', 0, 64, Math.PI * 0.26, 0.48, 1.2);
    spot.position.set(sx, isJeep ? 1.08 : 0.78, frontZ + 0.06);
    const target = new THREE.Object3D();
    target.position.set(sx * 1.4, -0.8, 26);
    root.add(target);
    spot.target = target;
    root.add(spot);
    headlightSpots.push(spot);
  }

  // 4 Wheels (Oversized knobby wheels on Jeep!)
  const wheelR = isJeep ? 0.56 : 0.42;
  const wheelW = isJeep ? 0.42 : 0.34;
  const wheelX = isJeep ? 1.12 : 1.08;
  const wheelZ = isGold ? 1.78 : 1.45;
  const wheelMeshes: THREE.Object3D[] = [];
  const buildWheel = () => {
    const wGroup = new THREE.Group();
    const tire = createStylizedMesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 16), '#111827', {
      roughness: 0.78,
      metalness: 0.08,
    });
    tire.rotation.z = Math.PI / 2;
    const rim = createStylizedMesh(
      new THREE.CylinderGeometry(wheelR * 0.58, wheelR * 0.58, wheelW + 0.02, 10),
      isGold ? '#FACC15' : isJeep ? '#94A3B8' : '#00D4FF',
      { roughness: 0.18, metalness: 0.9 }
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    return wGroup;
  };

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-wheelX, wheelR, wheelZ);
  const flWheel = buildWheel();
  frontLeftPivot.add(flWheel);
  root.add(frontLeftPivot);
  wheelMeshes.push(flWheel);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(wheelX, wheelR, wheelZ);
  const frWheel = buildWheel();
  frontRightPivot.add(frWheel);
  root.add(frontRightPivot);
  wheelMeshes.push(frWheel);

  for (const sx of [-wheelX, wheelX]) {
    const rw = buildWheel();
    rw.position.set(sx, wheelR, -wheelZ);
    root.add(rw);
    wheelMeshes.push(rw);
  }

  return {
    kind,
    root,
    wheelMeshes,
    frontLeftPivot,
    frontRightPivot,
    doorPivot,
    steeringWheel,
    headlightSpots,
    headlightLensMats,
  };
}

export function createCartoonCharacter(
  skinId: string,
  pickaxeId = 'pick_padrao',
  gliderId = 'glider_padrao',
  options?: { isAlly?: boolean; backBlingId?: string; wrapId?: string; onGlbError?: (err: unknown) => void }
): CharacterRig {
  ensureSharedCharGeos();
  const resolvedId = resolveLobbyPreviewSkin(skinId);
  const skin = getCosmetic(resolvedId);
  const hairLocks: CharacterRig['hairLocks'] = [];

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  // Proportion 1:7.5 -> 1.80m authentic character height
  bodyGroup.scale.setScalar(0.88);
  root.add(bodyGroup);

  const fabricBump = createFabricFoldBump();
  const metalPBR = createMetalPBR(4);

  const isMagmaKnight = resolvedId === 'skin_vulcao' || resolvedId === 'skin_brit_magma';
  const isTowerLord = resolvedId === 'skin_torres';
  const isBoomer = resolvedId === 'skin_recruta';
  const isMidgard = resolvedId === 'skin_midgard';
  const isBritish = Boolean(skin.isBritishTheme);
  const isKing = resolvedId === 'skin_rei_britanico';
  const isJoreu = resolvedId === 'skin_joreu_dourado';
  const isDefault = Boolean(skin.isDefaultVariant);
  const isVolcanoGuardian = resolvedId === 'skin_brit_guardiao';
  const isArcher = resolvedId === 'skin_brit_arqueiro';
  const isSentinel = resolvedId === 'skin_brit_sentinela';
  const isAstro = resolvedId === 'skin_shop_astronauta_neon';
  const rainbowMaterials: THREE.MeshStandardMaterial[] = [];

  const jacketColor = skin.primaryColor;
  const pantsColor = skin.secondaryColor;
  const accentColor = skin.accentColor;
  const skinTone = skin.skinTone ?? (isJoreu ? '#5C341E' : '#F4C19D');
  const torsoBaseColor = isVolcanoGuardian ? skinTone : jacketColor;

  // 1. Torso (Sculpted with Defined Pectorals + Fabric Fold Bump or Armor + #0A0A0A Ink Outline)
  const chestMesh = createStylizedMesh(sharedTorsoGeo!, torsoBaseColor, {
    roughness: isJoreu || isMidgard ? 0.14 : isBritish || isMagmaKnight ? 0.24 : 0.48,
    metalness: isJoreu ? 0.92 : isMidgard ? 0.88 : isBritish && !isVolcanoGuardian ? 0.58 : 0.06,
    bumpMap: isBritish && !isVolcanoGuardian ? metalPBR.bumpMap : fabricBump,
    bumpScale: isBritish ? 0.025 : 0.04,
    outline: true,
    outlineScale: 1.035,
  });
  chestMesh.position.y = 0.94;
  bodyGroup.add(chestMesh);

  for (const s of [-1, 1]) {
    const pec = createStylizedMesh(new THREE.SphereGeometry(0.092, 12, 10), torsoBaseColor, {
      roughness: isJoreu ? 0.16 : isBritish && !isVolcanoGuardian ? 0.25 : 0.48,
      metalness: isJoreu ? 0.92 : isMidgard ? 0.88 : isBritish && !isVolcanoGuardian ? 0.55 : 0.05,
      bumpMap: fabricBump,
      bumpScale: 0.025,
    });
    pec.scale.set(1.14, 0.84, 0.56);
    pec.position.set(s * 0.094, 1.46, 0.168);
    bodyGroup.add(pec);
  }

  // Sculpted 6-Pack Ab Muscles + Trapezius & Neck Anatomy
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1]) {
      const abPad = createStylizedMesh(new THREE.SphereGeometry(0.044, 8, 8), torsoBaseColor, {
        roughness: isBritish && !isVolcanoGuardian ? 0.26 : 0.5,
        metalness: isJoreu ? 0.9 : isBritish && !isVolcanoGuardian ? 0.65 : 0.05,
        bumpMap: fabricBump,
      });
      abPad.scale.set(1.05, 0.72, 0.48);
      abPad.position.set(side * 0.048, 1.32 - row * 0.088, 0.178 - row * 0.008);
      bodyGroup.add(abPad);
    }
  }
  const neck = createStylizedMesh(new THREE.CylinderGeometry(0.062, 0.078, 0.16, 12), skinTone, {
    roughness: 0.46,
    metalness: 0.02,
  });
  neck.position.set(0, 1.72, 0.01);
  bodyGroup.add(neck);
  for (const s of [-1, 1]) {
    const trap = createStylizedMesh(new THREE.CapsuleGeometry(0.056, 0.14, 5, 8), torsoBaseColor, {
      roughness: 0.45,
      metalness: isJoreu ? 0.9 : isBritish && !isVolcanoGuardian ? 0.55 : 0.06,
    });
    trap.position.set(s * 0.125, 1.66, -0.02);
    trap.rotation.z = s * 0.92;
    bodyGroup.add(trap);
  }

  if (isVolcanoGuardian) {
    // Glowing magma chest tattoos/fissures over bare muscular torso!
    for (let i = 0; i < 3; i++) {
      const glowScar = createStylizedMesh(
        new THREE.TorusGeometry(0.14 - i * 0.02, 0.012, 5, 10, Math.PI * 0.62),
        '#FF6B00',
        { emissive: '#FF4500', emissiveIntensity: 1.4, roughness: 0.2 }
      );
      glowScar.position.set(0, 1.44 - i * 0.11, 0.15);
      glowScar.rotation.x = 0.22;
      bodyGroup.add(glowScar);
    }
  } else if (isBritish || isMagmaKnight || resolvedId === 'skin_shop_samurai_dourado' || resolvedId === 'skin_shop_viking_gelo') {
    const plateCol = isArcher ? '#14532D' : isSentinel ? '#334155' : isKing ? '#FFFFFF' : isMidgard ? '#E2E8F0' : jacketColor;
    const plate = createStylizedMesh(sharedBreastplateGeo!, plateCol, {
      roughness: isArcher || isSentinel ? 0.45 : 0.16,
      metalness: isMidgard ? 0.94 : isArcher ? 0.2 : 0.78,
      clearcoat: isMidgard ? 0.9 : 0.65,
      bumpMap: metalPBR.bumpMap,
      bumpScale: 0.02,
      outline: true,
      outlineScale: 1.04,
    });
    plate.position.set(0, 1.38, 0.165);
    bodyGroup.add(plate);

    const crest = createStylizedMesh(new THREE.OctahedronGeometry(0.055, 0), accentColor, {
      metalness: 0.9,
      roughness: 0.15,
      emissive: isMagmaKnight ? '#EA580C' : accentColor,
      emissiveIntensity: isMagmaKnight || isMidgard ? 0.95 : 0.25,
    });
    crest.scale.set(1, 1.25, 0.45);
    crest.position.set(0, 1.44, 0.22);
    bodyGroup.add(crest);

    if (isArcher) {
      // Quiver + belt pouches for Arqueiro Real
      const quiver = createStylizedMesh(new THREE.CylinderGeometry(0.06, 0.05, 0.48, 8), '#78350F', {
        roughness: 0.65,
        outline: true,
      });
      quiver.position.set(0.18, 1.04, 0.02);
      quiver.rotation.z = -0.25;
      bodyGroup.add(quiver);
      for (const px of [-0.14, 0.12]) {
        const pouch = createStylizedMesh(sharedPocketGeo!, '#78350F', { roughness: 0.6 });
        pouch.position.set(px, 0.98, 0.2);
        bodyGroup.add(pouch);
      }
    } else if (isSentinel) {
      // Glowing cyan potion vials on belt
      for (const vx of [-0.14, 0.14]) {
        const vial = createStylizedMesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 6), '#00D4FF', {
          emissive: '#0284C7',
          emissiveIntensity: 1.0,
        });
        vial.position.set(vx, 0.99, 0.21);
        bodyGroup.add(vial);
      }
    }
  } else if (isJoreu) {
    // Tailored 24K Gold Suit Blazer Lapels + Gold Necktie + Heavy Gold Chain!
    for (const s of [-1, 1]) {
      const lapel = createStylizedMesh(new THREE.BoxGeometry(0.06, 0.34, 0.03), '#FEF08A', {
        roughness: 0.12,
        metalness: 0.95,
        clearcoat: 0.9,
      });
      lapel.position.set(s * 0.065, 1.48, 0.205);
      lapel.rotation.z = s * 0.24;
      bodyGroup.add(lapel);
    }
    const tie = createStylizedMesh(new THREE.ConeGeometry(0.042, 0.36, 4), '#FFD400', {
      roughness: 0.1,
      metalness: 0.96,
      emissive: '#CA8A04',
      emissiveIntensity: 0.25,
      outline: true,
    });
    tie.rotation.z = Math.PI;
    tie.scale.set(1, 1, 0.45);
    tie.position.set(0, 1.42, 0.22);
    const goldChain = createStylizedMesh(new THREE.TorusGeometry(0.115, 0.015, 8, 16, Math.PI * 1.15), '#FFE600', {
      roughness: 0.08,
      metalness: 0.98,
      emissive: '#FACC15',
      emissiveIntensity: 0.35,
    });
    goldChain.rotation.x = Math.PI * 0.62;
    goldChain.rotation.z = Math.PI * 0.92;
    goldChain.position.set(0, 1.63, 0.07);
    bodyGroup.add(tie, goldChain);
  } else if (!isDefault) {
    const zipper = createStylizedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.64, 6), '#E2E8F0', {
      metalness: 0.85,
      roughness: 0.2,
    });
    zipper.position.set(0, 1.30, 0.215);
    bodyGroup.add(zipper);

    for (const s of [-1, 1]) {
      const chestPocket = createStylizedMesh(sharedPocketGeo!, isBoomer ? '#0891B2' : pantsColor, {
        roughness: 0.52,
        bumpMap: fabricBump,
      });
      chestPocket.scale.set(0.95, 0.85, 0.8);
      chestPocket.position.set(s * 0.11, 1.43, 0.195);
      chestPocket.rotation.y = s * 0.18;

      const btn = createStylizedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 8), '#FFD400', {
        metalness: 0.88,
        roughness: 0.18,
      });
      btn.rotation.x = Math.PI / 2;
      btn.position.set(s * 0.11, 1.45, 0.212);
      bodyGroup.add(chestPocket, btn);
    }
  }

  // Unique Shop Skin Torso/Back Accessories
  if (resolvedId === 'skin_shop_ninja_roxa') {
    const scabbard = createStylizedMesh(new THREE.CylinderGeometry(0.025, 0.022, 0.96, 8), '#0F172A', {
      metalness: 0.7,
      outline: true,
    });
    scabbard.position.set(0.06, 1.32, -0.24);
    scabbard.rotation.z = -0.62;
    const hilt = createStylizedMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8), '#D946EF', {
      emissive: '#A21CAF',
      emissiveIntensity: 0.6,
    });
    hilt.position.set(0.35, 1.68, -0.24);
    hilt.rotation.z = -0.62;
    bodyGroup.add(scabbard, hilt);
  } else if (resolvedId === 'skin_shop_astronauta_neon') {
    const lifeSupport = createStylizedMesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), '#CBD5E1', {
      metalness: 0.6,
      outline: true,
    });
    lifeSupport.position.set(0, 1.38, -0.24);
    const tube = createStylizedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 8), '#00D4FF', {
      emissive: '#00D4FF',
      emissiveIntensity: 0.9,
    });
    tube.position.set(0, 1.38, -0.32);
    bodyGroup.add(lifeSupport, tube);
  } else if (resolvedId === 'skin_shop_palhaco_caos') {
    const bowtie = createStylizedMesh(new THREE.OctahedronGeometry(0.065, 0), '#22C55E', {
      emissive: '#16A34A',
      emissiveIntensity: 0.3,
    });
    bowtie.scale.set(1.8, 0.7, 0.5);
    bowtie.position.set(0, 1.62, 0.17);
    bodyGroup.add(bowtie);
  } else if (resolvedId === 'skin_shop_diva_pop') {
    const skirt = createStylizedMesh(new THREE.CylinderGeometry(0.22, 0.36, 0.38, 16), '#FF2E88', {
      roughness: 0.2,
      metalness: 0.45,
      emissive: '#DB2777',
      emissiveIntensity: 0.25,
      outline: true,
    });
    skirt.position.y = 0.88;
    bodyGroup.add(skirt);
  } else if (resolvedId === 'skin_shop_viking_gelo') {
    const backAxe = createPickaxeModel('pick_shop_diamante');
    backAxe.scale.setScalar(0.82);
    backAxe.position.set(0.18, 1.15, -0.25);
    backAxe.rotation.z = 0.55;
    bodyGroup.add(backAxe);
  }

  const collar = createStylizedMesh(
    sharedCollarGeo!,
    isDefault ? '#CBD5E1' : isBoomer ? '#0E7490' : isVolcanoGuardian ? skinTone : pantsColor,
    {
      roughness: 0.45,
      metalness: isBritish && !isVolcanoGuardian ? 0.5 : 0.08,
      outline: !isDefault,
    }
  );
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.26;
  collar.position.set(0, 1.66, -0.01);
  bodyGroup.add(collar);

  if (isMagmaKnight) {
    for (let i = -1; i <= 1; i++) {
      const lavaVein = createStylizedMesh(
        new THREE.TorusGeometry(0.16, 0.014, 6, 12, Math.PI * 0.65),
        '#FB923C',
        { emissive: '#FF4500', emissiveIntensity: 1.35, roughness: 0.2 }
      );
      lavaVein.position.set(0, 1.36 + i * 0.09, 0.14);
      lavaVein.rotation.x = 0.3;
      bodyGroup.add(lavaVein);
    }
  }

  // Midgärd explicitly has NO cape and NO sword on base skin!
  if (
    !isMidgard &&
    (isTowerLord ||
      isKing ||
      isArcher ||
      resolvedId === 'skin_brit_cavaleiro' ||
      resolvedId === 'skin_brit_paladino' ||
      resolvedId === 'skin_brit_sentinela' ||
      isVolcanoGuardian)
  ) {
    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.24, 0);
    capeShape.lineTo(0.24, 0);
    capeShape.lineTo(0.36, -1.12);
    capeShape.lineTo(-0.36, -1.12);
    capeShape.closePath();
    const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01 });
    const capeCol = isTowerLord
      ? '#FFFFFF'
      : isArcher
        ? '#14532D'
        : isVolcanoGuardian
          ? '#1F2937'
          : resolvedId === 'skin_brit_sentinela'
            ? '#F8FAFC'
            : '#991B1B';
    const cape = createStylizedMesh(capeGeo, capeCol, {
      map: isTowerLord ? createBrickTexture(4) : null,
      bumpMap: fabricBump,
      bumpScale: 0.03,
      roughness: 0.7,
      outline: true,
    });
    cape.position.set(0, 1.62, -0.22);
    cape.rotation.x = 0.14;
    bodyGroup.add(cape);

    if (isKing) {
      const furTrim = createStylizedMesh(new THREE.TorusGeometry(0.22, 0.055, 8, 16, Math.PI * 1.1), '#FFFFFF', {
        roughness: 0.85,
      });
      furTrim.rotation.x = Math.PI / 2;
      furTrim.rotation.z = Math.PI * 0.95;
      furTrim.position.set(0, 1.66, -0.1);
      bodyGroup.add(furTrim);

      const backSword = createPickaxeModel('pick_brit_espada');
      backSword.scale.setScalar(0.85);
      backSword.position.set(-0.24, 1.05, -0.26);
      backSword.rotation.z = -0.58;
      bodyGroup.add(backSword);
    }
  }

  // Leather Belt + Metallic Buckle (skipped on plain Default t-shirt/cargo waist)
  if (!isDefault) {
    const belt = createStylizedMesh(sharedBeltGeo!, isJoreu ? '#D97706' : '#0A0A0A', {
      roughness: 0.35,
      metalness: isJoreu ? 0.88 : 0.15,
      clearcoat: 0.45,
    });
    belt.position.y = 0.94;
    const buckle = createStylizedMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 8), accentColor, {
      roughness: 0.2,
      metalness: 0.88,
    });
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(0, 0.99, 0.185);
    bodyGroup.add(belt, buckle);
  }

  // 2. Sculpted Humanoid Head (1:7.5) + Ears + Nose w/ 2 Nostrils + Eyelashes + Eyelid Blinking + 5 Expressions + 12 Hair Styles
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.92;
  bodyGroup.add(headGroup);

  const headMesh = createStylizedMesh(sharedHeadGeo!, skinTone, {
    roughness: 0.46,
    metalness: 0.02,
    outline: true,
    outlineScale: 1.04,
  });
  headGroup.add(headMesh);

  for (const s of [-1, 1]) {
    const ear = createStylizedMesh(new THREE.SphereGeometry(0.034, 8, 8), skinTone, {
      roughness: 0.5,
      outline: true,
    });
    ear.scale.set(0.48, 1.25, 0.75);
    ear.position.set(s * 0.15, -0.01, -0.01);
    headGroup.add(ear);
  }

  // Sculpted 3D Nose + 2 Distinct Nostrils
  const nose = createStylizedMesh(new THREE.ConeGeometry(0.021, 0.052, 6), skinTone, {
    roughness: 0.48,
  });
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, -0.012, 0.165);
  headGroup.add(nose);

  const nostrilMat = createStylizedMaterial('#3B1D14', { roughness: 0.8, rimStrength: 0 });
  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), nostrilMat);
    nostril.position.set(s * 0.009, -0.028, 0.166);
    headGroup.add(nostril);
  }

  // Optional Freckles (Ruiva Default 4)
  if (skin.hasFreckles) {
    const freckleMat = createStylizedMaterial('#B45309', { roughness: 0.7, rimStrength: 0 });
    const fCoords: Array<[number, number, number]> = [
      [-0.062, -0.012, 0.146],
      [-0.044, -0.016, 0.153],
      [-0.072, -0.022, 0.140],
      [0.062, -0.012, 0.146],
      [0.044, -0.016, 0.153],
      [0.072, -0.022, 0.140],
      [0, -0.004, 0.162],
    ];
    fCoords.forEach(([fx, fy, fz]) => {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.004, 5, 5), freckleMat);
      f.position.set(fx, fy, fz);
      headGroup.add(f);
    });
  }

  // 5 Dynamic Facial Expression Meshes
  const mouthNeutral = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.006, 0.042, 4, 6),
    createStylizedMaterial('#7C2D12', { roughness: 0.5, rimStrength: 0 })
  );
  mouthNeutral.rotation.z = Math.PI / 2;
  mouthNeutral.position.set(0, -0.068, 0.152);

  const mouthSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.0085, 6, 10, Math.PI * 0.75),
    createStylizedMaterial('#7C2D12', { roughness: 0.5, rimStrength: 0 })
  );
  mouthSmile.rotation.z = Math.PI + 0.42;
  mouthSmile.position.set(0, -0.064, 0.148);

  const mouthAngry = new THREE.Mesh(
    new THREE.TorusGeometry(0.034, 0.008, 6, 10, Math.PI * 0.7),
    createStylizedMaterial('#7C2D12', { roughness: 0.5, rimStrength: 0 })
  );
  mouthAngry.rotation.z = 0.48;
  mouthAngry.position.set(0, -0.082, 0.148);

  const mouthOpen = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 8, 8),
    createStylizedMaterial('#3B0712', { roughness: 0.7, rimStrength: 0 })
  );
  mouthOpen.scale.set(1.1, 1.35, 0.4);
  mouthOpen.position.set(0, -0.070, 0.151);

  if (isJoreu) {
    // JORÉU DOURADO beaming white smile + golden sculpted beard!
    const mouthCavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 12, 10),
      createStylizedMaterial('#3B0712', { roughness: 0.7, rimStrength: 0 })
    );
    mouthCavity.scale.set(1.25, 0.55, 0.38);
    mouthCavity.position.set(0, -0.068, 0.145);
    headGroup.add(mouthCavity);

    const teethRow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.068, 4, 8),
      createStylizedMaterial('#FFFFFF', { roughness: 0.15, rimStrength: 0 })
    );
    teethRow.rotation.z = Math.PI / 2;
    teethRow.position.set(0, -0.064, 0.16);
    headGroup.add(teethRow);
  } else {
    headGroup.add(mouthNeutral, mouthSmile, mouthAngry, mouthOpen);
    mouthNeutral.visible = false;
    mouthAngry.visible = false;
    mouthOpen.visible = false;
  }

  // Glossy Stylized Eyes + Eyelashes + Eyelid Blink Pivots + Expressive 3D Eyebrows
  const scleraMat = createStylizedMaterial('#FFFFFF', { roughness: 0.12, rimStrength: 0 });
  const irisMat = createStylizedMaterial(
    isJoreu ? '#FEF08A' : isMidgard ? '#38BDF8' : isBoomer ? '#00D4FF' : resolvedId === 'default_ruiva' ? '#16A34A' : isBritish ? '#2563EB' : accentColor,
    {
      roughness: 0.1,
      rimStrength: 0,
      emissive: isMidgard ? '#38BDF8' : isJoreu ? '#FACC15' : '#000000',
      emissiveIntensity: isMidgard ? 1.4 : isJoreu ? 0.9 : 0,
    }
  );
  const pupilMat = createStylizedMaterial(isMidgard ? '#E0F2FE' : isJoreu ? '#FEF9C3' : '#0A0A0A', { roughness: 0.08, rimStrength: 0 });
  const glintMat = createStylizedMaterial('#FFFFFF', {
    emissive: '#FFFFFF',
    emissiveIntensity: 1.0,
    rimStrength: 0,
  });
  const hairCol =
    skin.hairColor ??
    (isJoreu
      ? '#FACC15'
      : isBoomer
        ? '#18181B'
        : isKing || isMidgard
          ? '#E2E8F0'
          : isTowerLord
            ? '#78350F'
            : resolvedId === 'skin_brit_rainha'
              ? '#18181B'
              : '#27272A');
  const browMat = createStylizedMaterial(hairCol, { roughness: 0.45, rimStrength: 0 });
  const lashMat = createStylizedMaterial('#0A0A0A', { roughness: 0.35, rimStrength: 0 });
  const lidMat = createStylizedMaterial(skinTone, { roughness: 0.46, rimStrength: 0.08 });
  const browMeshes: THREE.Mesh[] = [];
  const eyelidPivots: THREE.Group[] = [];

  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), scleraMat);
    sclera.scale.set(1.05, 1.2, 0.48);
    sclera.position.set(s * 0.056, 0.025, 0.142);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), irisMat);
    iris.scale.set(1.0, 1.15, 0.52);
    iris.position.set(s * 0.055, 0.025, 0.153);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), pupilMat);
    pupil.position.set(s * 0.055, 0.025, 0.161);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), glintMat);
    glint.position.set(s * 0.055 + 0.01, 0.036, 0.167);

    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0045, 5, 8, Math.PI * 0.72), lashMat);
    lash.rotation.z = 0.44;
    lash.position.set(s * 0.055, 0.036, 0.152);

    const eyelidPivot = new THREE.Group();
    eyelidPivot.position.set(s * 0.056, 0.025, 0.144);
    const lidGeo = new THREE.SphereGeometry(0.0385, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.scale.set(1.06, 1.22, 0.56);
    eyelidPivot.add(lidMesh);
    eyelidPivot.rotation.x = -0.92; // Open by default
    eyelidPivots.push(eyelidPivot);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.044, 4, 6), browMat);
    brow.rotation.z = Math.PI / 2 + s * -0.12;
    brow.position.set(s * 0.056, 0.074, 0.152);
    browMeshes.push(brow);

    headGroup.add(sclera, iris, pupil, glint, lash, eyelidPivot, brow);
  }

  // Sculpted Facial Beard / Stubble when skin.hasBeard is set
  if (skin.hasBeard) {
    const beardMat = createStylizedMaterial(hairCol, { roughness: 0.65, rimStrength: 0.12 });
    const jawTufts = isDefault && resolvedId === 'default_boomer_jonesy' ? 3 : 5;
    for (let b = -jawTufts; b <= jawTufts; b++) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.026 + (b === 0 ? 0.008 : 0), 0), beardMat);
      tuft.scale.set(0.9, 1.05, 0.6);
      tuft.position.set(b * 0.02, -0.105 + Math.abs(b) * 0.011, 0.132 - Math.abs(b) * 0.012);
      headGroup.add(tuft);
    }
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.052, 4, 6), beardMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.046, 0.156);
    headGroup.add(stache);
  }

  if (skin.hasGlasses) {
    const frameMat = createStylizedMaterial('#0A0A0A', { roughness: 0.22, metalness: 0.85 });
    const lensMat = createStylizedMaterial('#00D4FF', {
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.016, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(s * 0.056, 0.027, 0.172);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 12), frameMat);
      rim.position.set(s * 0.056, 0.027, 0.174);
      headGroup.add(lens, rim);
    }
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.036, 4, 6), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.032, 0.174);
    headGroup.add(bridge);
  }

  const setExpression = (expr: FacialExpression) => {
    if (!isJoreu) {
      mouthNeutral.visible = expr === 'normal';
      mouthSmile.visible = expr === 'smile' || expr === 'dance';
      mouthAngry.visible = expr === 'angry';
      mouthOpen.visible = expr === 'scared';
    }
    if (browMeshes.length === 2) {
      const lBrow = browMeshes[0];
      const rBrow = browMeshes[1];
      if (expr === 'angry') {
        lBrow.rotation.z = Math.PI / 2 - 0.34;
        rBrow.rotation.z = Math.PI / 2 + 0.34;
        lBrow.position.y = 0.066;
        rBrow.position.y = 0.066;
      } else if (expr === 'scared') {
        lBrow.rotation.z = Math.PI / 2 + 0.25;
        rBrow.rotation.z = Math.PI / 2 - 0.25;
        lBrow.position.y = 0.088;
        rBrow.position.y = 0.088;
      } else {
        lBrow.rotation.z = Math.PI / 2 + 0.12;
        rBrow.rotation.z = Math.PI / 2 - 0.12;
        lBrow.position.y = 0.074;
        rBrow.position.y = 0.074;
      }
    }
  };

  // Headwear / Hair / Helmets / Shop Headgear
  const activeHairStyle: HairStyle = skin.hairStyle ?? 'curto';
  if (resolvedId === 'skin_vulcao') {
    const helm = createStylizedMesh(new THREE.SphereGeometry(0.195, 16, 14), '#18181B', {
      roughness: 0.25,
      metalness: 0.72,
      outline: true,
    });
    helm.scale.set(0.95, 1.12, 1.05);
    const visorSlit = createStylizedMesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.055, 16, 1, false, -0.95, 1.9),
      '#FF6B00',
      { emissive: '#FF4500', emissiveIntensity: 1.2, roughness: 0.1 }
    );
    visorSlit.position.set(0, 0.03, 0.02);
    headGroup.add(helm, visorSlit);
    for (const s of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.15, 0.09, 0.0),
        new THREE.Vector3(s * 0.26, 0.19, 0.05),
        new THREE.Vector3(s * 0.22, 0.31, 0.12),
      ]);
      const horn = createStylizedMesh(new THREE.TubeGeometry(hornCurve, 10, 0.034, 8, false), '#F97316', {
        emissive: '#DC2626',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        outline: true,
      });
      headGroup.add(horn);
    }
  } else if (isMidgard || resolvedId === 'skin_shop_viking_gelo') {
    const helmCol = isMidgard ? '#E2E8F0' : '#38BDF8';
    const helm = createStylizedMesh(
      new THREE.SphereGeometry(0.194, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      helmCol,
      { roughness: 0.14, metalness: 0.92, clearcoat: 0.85, bumpMap: metalPBR.bumpMap, outline: true }
    );
    helm.scale.set(0.95, 1.12, 1.06);
    helm.rotation.x = -0.22;
    helm.position.set(0, 0.03, -0.01);
    headGroup.add(helm);
    for (const s of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.15, 0.10, 0.0),
        new THREE.Vector3(s * 0.27, 0.22, 0.04),
        new THREE.Vector3(s * 0.21, 0.35, 0.10),
      ]);
      const horn = createStylizedMesh(
        new THREE.TubeGeometry(hornCurve, 10, 0.034, 8, false),
        isMidgard ? '#F1F5F9' : '#E0F2FE',
        {
          metalness: isMidgard ? 0.94 : 0.4,
          roughness: 0.14,
          clearcoat: 0.9,
          outline: true,
        }
      );
      headGroup.add(horn);
    }
  } else if (isAstro) {
    const dome = createStylizedMesh(new THREE.SphereGeometry(0.205, 16, 14), jacketColor, {
      roughness: 0.14,
      metalness: 0.45,
      outline: true,
    });
    dome.scale.set(0.98, 1.12, 1.08);
    const visor = createStylizedMesh(
      new THREE.SphereGeometry(0.175, 14, 12, -0.85, 1.7, 0.45, 0.95),
      '#00D4FF',
      {
        emissive: '#0284C7',
        emissiveIntensity: 1.1,
        roughness: 0.05,
        metalness: 0.8,
      }
    );
    visor.position.set(0, 0.01, 0.05);
    headGroup.add(dome, visor);
  } else if (resolvedId === 'skin_shop_pirata_fantasma') {
    addHairByStyle(headGroup, activeHairStyle, hairCol, accentColor, hairLocks);
    const hatBrim = createStylizedMesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 3), '#0F172A', {
      roughness: 0.55,
      outline: true,
    });
    hatBrim.position.set(0, 0.16, 0.01);
    const hatCrown = createStylizedMesh(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 8), '#1E40AF', {
      roughness: 0.45,
    });
    hatCrown.position.set(0, 0.22, 0);
    const skull = createStylizedMesh(new THREE.OctahedronGeometry(0.045, 0), '#38BDF8', {
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
    });
    skull.position.set(0, 0.21, 0.16);
    headGroup.add(hatBrim, hatCrown, skull);
  } else if (resolvedId === 'skin_shop_bombeiro_lava') {
    const helm = createStylizedMesh(new THREE.SphereGeometry(0.195, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), '#F97316', {
      roughness: 0.22,
      metalness: 0.35,
      outline: true,
    });
    helm.position.set(0, 0.05, 0);
    const brim = createStylizedMesh(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 14), '#FACC15', {
      roughness: 0.25,
    });
    brim.position.set(0, 0.11, -0.03);
    brim.rotation.x = -0.15;
    headGroup.add(helm, brim);
  } else if (resolvedId === 'skin_shop_palhaco_caos') {
    addHairByStyle(headGroup, 'spiky', '#22C55E', '#4ADE80', hairLocks, 1.15);
    const clownNose = createStylizedMesh(new THREE.SphereGeometry(0.035, 10, 8), '#EF4444', {
      emissive: '#DC2626',
      emissiveIntensity: 0.55,
      roughness: 0.15,
    });
    clownNose.position.set(0, -0.01, 0.18);
    headGroup.add(clownNose);
  } else if (resolvedId === 'skin_shop_hacker_verde' || resolvedId === 'skin_shop_ninja_roxa') {
    addHairByStyle(headGroup, activeHairStyle, hairCol, accentColor, hairLocks);
    const hood = createStylizedMesh(
      new THREE.SphereGeometry(0.204, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      pantsColor,
      { roughness: 0.62, bumpMap: fabricBump, outline: true }
    );
    hood.scale.set(0.96, 1.14, 1.1);
    hood.rotation.x = -0.4;
    hood.position.set(0, 0.03, -0.02);
    const mask = createStylizedMesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.09, 12, 1, false, -0.9, 1.8),
      resolvedId === 'skin_shop_hacker_verde' ? '#4ADE80' : '#D946EF',
      { emissive: resolvedId === 'skin_shop_hacker_verde' ? '#22C55E' : '#A21CAF', emissiveIntensity: 0.95 }
    );
    mask.position.set(0, -0.02, 0.03);
    headGroup.add(hood, mask);
  } else if (isJoreu) {
    // Rich golden afro curls matching Joréu Dourado portrait (no hobo hat!)
    addHairByStyle(headGroup, 'cacheado', '#FACC15', '#FEF08A', hairLocks, 1.18);
  } else if (isBritish && skin.headStyle === 'helmet') {
    const helm = createStylizedMesh(
      new THREE.SphereGeometry(0.192, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      jacketColor,
      { roughness: 0.18, metalness: 0.78, bumpMap: metalPBR.bumpMap, bumpScale: 0.015, outline: true }
    );
    helm.scale.set(0.95, 1.12, 1.06);
    helm.rotation.x = -0.22;
    helm.position.set(0, 0.03, -0.01);
    headGroup.add(helm);

    for (const s of [-1, 1]) {
      const cheek = createStylizedMesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 6), pantsColor, {
        metalness: 0.75,
        roughness: 0.22,
      });
      cheek.position.set(s * 0.135, -0.04, 0.06);
      headGroup.add(cheek);
    }

    const plume = createStylizedMesh(
      new THREE.TorusGeometry(0.14, 0.028, 6, 14, Math.PI * 0.85),
      isMagmaKnight ? '#EA580C' : accentColor,
      {
        metalness: 0.6,
        roughness: 0.25,
        emissive: isMagmaKnight ? '#EA580C' : '#000000',
        emissiveIntensity: isMagmaKnight ? 0.9 : 0,
      }
    );
    plume.rotation.y = Math.PI / 2;
    plume.rotation.z = 0.2;
    plume.position.set(0, 0.14, -0.02);
    headGroup.add(plume);
  } else if (isBritish && skin.headStyle === 'hood') {
    addHairByStyle(headGroup, activeHairStyle, hairCol, accentColor, hairLocks);
    const hood = createStylizedMesh(
      new THREE.SphereGeometry(0.202, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      pantsColor,
      { roughness: 0.68, bumpMap: fabricBump, bumpScale: 0.03, outline: true }
    );
    hood.scale.set(0.96, 1.15, 1.1);
    hood.rotation.x = -0.45;
    hood.position.set(0, 0.03, -0.02);
    headGroup.add(hood);
  } else {
    addHairByStyle(
      headGroup,
      activeHairStyle,
      hairCol,
      isBoomer ? '#FF2E88' : accentColor,
      hairLocks,
      resolvedId === 'skin_brit_rainha' ? 1.3 : 1.0
    );

    if (skin.headStyle === 'crown' || skin.headStyle === 'tiara') {
      const crownRing = createStylizedMesh(new THREE.TorusGeometry(0.145, 0.026, 8, 16), '#FFD400', {
        roughness: 0.14,
        metalness: 0.92,
        outline: true,
      });
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.set(0, 0.185, 0);
      headGroup.add(crownRing);
      const spikes = skin.headStyle === 'tiara' ? 3 : 6;
      for (let i = 0; i < spikes; i++) {
        const a = skin.headStyle === 'tiara' ? (i - 1) * 0.45 + Math.PI / 2 : (i / spikes) * Math.PI * 2;
        const spike = createStylizedMesh(new THREE.ConeGeometry(0.028, 0.105, 6), '#FFD400', {
          roughness: 0.14,
          metalness: 0.92,
        });
        spike.position.set(Math.cos(a) * 0.14, 0.235, Math.sin(a) * 0.14);
        headGroup.add(spike);
      }
    }
  }

  // 3. Sculpted Pants / Greaves + Knee Joint Pivot + Boots with Soles & Laces
  const buildLeg = (side: -1 | 1): { leg: THREE.Group; calfPivot: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, 0.94, 0);

    const thigh = createStylizedMesh(sharedThighGeo!, pantsColor, {
      roughness: isJoreu ? 0.3 : 0.58,
      metalness: isJoreu ? 0.78 : isBritish ? 0.22 : 0.04,
      bumpMap: fabricBump,
      bumpScale: 0.032,
      outline: true,
      outlineScale: 1.045,
    });

    const calfPivot = new THREE.Group();
    calfPivot.position.y = -0.43;

    const kneeCap = createStylizedMesh(new THREE.SphereGeometry(0.088, 10, 8), pantsColor, {
      roughness: 0.52,
      bumpMap: fabricBump,
    });
    calfPivot.add(kneeCap);

    const calf = createStylizedMesh(sharedCalfGeo!, isBritish ? jacketColor : pantsColor, {
      roughness: isBritish ? 0.25 : 0.58,
      metalness: isBritish ? 0.65 : isJoreu ? 0.78 : 0.04,
      bumpMap: isBritish ? metalPBR.bumpMap : fabricBump,
      bumpScale: 0.025,
      outline: true,
      outlineScale: 1.045,
    });
    calfPivot.add(calf);

    if (!isDefault) {
      const pocketOffsets: Array<[number, number, number, number]> = [
        [side * 0.115, -0.22, 0.02, side * Math.PI / 2],
        [side * 0.015, -0.18, 0.105, 0],
      ];
      pocketOffsets.forEach(([px, py, pz, ry]) => {
        const p = createStylizedMesh(
          sharedPocketGeo!,
          isBoomer ? '#166534' : isBritish ? accentColor : jacketColor,
          { roughness: 0.5, metalness: isBritish ? 0.65 : 0.05 }
        );
        p.position.set(px, py, pz);
        p.rotation.y = ry;
        leg.add(p);
      });

      const lowerPocket = createStylizedMesh(
        sharedPocketGeo!,
        isBoomer ? '#166534' : isBritish ? accentColor : jacketColor,
        { roughness: 0.5, metalness: isBritish ? 0.65 : 0.05 }
      );
      lowerPocket.position.set(side * 0.095, -0.13, 0.01);
      lowerPocket.rotation.y = (side * Math.PI) / 2;
      calfPivot.add(lowerPocket);
    } else {
      // Single clean cargo side pocket on upper thigh for all 4 Defaults
      const cargoPocket = createStylizedMesh(sharedPocketGeo!, '#334155', { roughness: 0.6 });
      cargoPocket.position.set(side * 0.11, -0.22, 0.01);
      cargoPocket.rotation.y = (side * Math.PI) / 2;
      leg.add(cargoPocket);
    }

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.41, 0.04);
    const shoeUpper = createStylizedMesh(
      sharedShoeUpperGeo!,
      isDefault
        ? '#F8FAFC'
        : isMagmaKnight
          ? '#18181B'
          : isJoreu
            ? '#FACC15'
            : '#FFFFFF',
      { roughness: isJoreu ? 0.14 : 0.28, metalness: isBritish || isJoreu ? 0.85 : 0.08, outline: true, outlineScale: 1.05 }
    );
    const shoeSole = createStylizedMesh(
      sharedShoeSoleGeo!,
      isDefault ? '#FFFFFF' : isMagmaKnight ? '#F97316' : isBritish ? '#334155' : '#0A0A0A',
      { roughness: 0.55 }
    );
    shoeSole.position.y = -0.055;
    shoeGroup.add(shoeUpper, shoeSole);

    for (let l = 0; l < 3; l++) {
      const lace = createStylizedMesh(
        new THREE.CapsuleGeometry(0.008, 0.06, 4, 6),
        isDefault ? '#FFFFFF' : accentColor,
        { roughness: 0.4 }
      );
      lace.rotation.z = Math.PI / 2;
      lace.position.set(0, 0.04 - l * 0.012, 0.025 + l * 0.032);
      shoeGroup.add(lace);
    }

    calfPivot.add(shoeGroup);
    leg.add(thigh, calfPivot);
    bodyGroup.add(leg);
    return { leg, calfPivot };
  };
  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);

  // 4. Sculpted Arms + Elbow Joint Pivot + Armor Pauldrons + Real 5-Finger Articulated Hands
  const buildArm = (side: -1 | 1): { arm: THREE.Group; forearmPivot: THREE.Group; handRig: HandRig } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 1.59, 0);

    if ((isBoomer && side === -1) || isMagmaKnight || isBritish) {
      const shoulderPad = createStylizedMesh(
        sharedShoulderGeo!,
        isBoomer ? accentColor : isVolcanoGuardian ? '#3F3F46' : isKing ? '#FFD400' : jacketColor,
        {
          roughness: isVolcanoGuardian ? 0.82 : 0.22,
          metalness: isVolcanoGuardian ? 0.15 : isBritish || isMagmaKnight ? 0.72 : 0.35,
          bumpMap: metalPBR.bumpMap,
          bumpScale: 0.015,
          outline: true,
        }
      );
      shoulderPad.rotation.z = side * -0.45;
      shoulderPad.position.set(side * 0.02, 0.02, 0);
      arm.add(shoulderPad);
    }

    const upperArm = createStylizedMesh(sharedUpperArmGeo!, isVolcanoGuardian ? skinTone : jacketColor, {
      roughness: isBritish && !isVolcanoGuardian ? 0.3 : isJoreu ? 0.16 : 0.46,
      metalness: isJoreu ? 0.92 : isBritish && !isVolcanoGuardian ? 0.55 : 0.05,
      bumpMap: fabricBump,
      bumpScale: 0.025,
      outline: true,
      outlineScale: 1.05,
    });

    const forearmPivot = new THREE.Group();
    forearmPivot.position.y = -0.30;

    const elbowJoint = createStylizedMesh(
      new THREE.SphereGeometry(0.062, 8, 8),
      isDefault || isVolcanoGuardian ? skinTone : jacketColor,
      { roughness: 0.46, metalness: isJoreu ? 0.9 : 0.05 }
    );
    forearmPivot.add(elbowJoint);

    if (!isDefault && !isVolcanoGuardian) {
      const cuff = createStylizedMesh(
        new THREE.TorusGeometry(0.068, 0.018, 6, 12),
        isBoomer ? '#0E7490' : isJoreu ? '#FEF08A' : accentColor,
        { roughness: 0.4, metalness: isBritish || isJoreu ? 0.82 : 0.2 }
      );
      cuff.rotation.x = Math.PI / 2;
      forearmPivot.add(cuff);
    }

    const forearm = createStylizedMesh(
      sharedForearmGeo!,
      (isBritish && !isVolcanoGuardian) || isJoreu ? jacketColor : skinTone,
      {
        roughness: isJoreu ? 0.16 : isBritish && !isVolcanoGuardian ? 0.25 : 0.55,
        metalness: isJoreu ? 0.92 : isBritish && !isVolcanoGuardian ? 0.65 : 0.02,
        outline: true,
        outlineScale: 1.05,
      }
    );
    forearmPivot.add(forearm);

    // Subtle forearm vein/tendon anatomical ridge on exposed forearms
    if ((!isBritish || isVolcanoGuardian) && !isJoreu) {
      const veinRidge = createStylizedMesh(new THREE.CapsuleGeometry(0.008, 0.15, 4, 6), skinTone, {
        roughness: 0.45,
      });
      veinRidge.position.set(side * 0.016, -0.14, 0.052);
      veinRidge.rotation.z = side * 0.12;
      forearmPivot.add(veinRidge);
    }

    const handRig = createFiveFingerHand(
      side,
      skinTone,
      isBritish && !isVolcanoGuardian ? pantsColor : skinTone,
      false
    );
    handRig.group.position.set(0, -0.29, 0.01);
    forearmPivot.add(handRig.group);

    arm.add(upperArm, forearmPivot);
    bodyGroup.add(arm);
    return { arm, forearmPivot, handRig };
  };
  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);

  // 5. Pickaxe + Multi-Part Stylized Tactical Rifle attached to Forearm Pivot + Glider
  const pickaxeGroup = createPickaxeModel(pickaxeId);
  pickaxeGroup.position.set(0, -0.31, 0.08);
  pickaxeGroup.rotation.x = Math.PI / 2.2;
  rightArmBuilt.forearmPivot.add(pickaxeGroup);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.31, 0.24);
  const recPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.062, 0.25),
    new THREE.Vector2(0.048, 0.45),
    new THREE.Vector2(0, 0.46),
  ];
  const recGeo = new THREE.LatheGeometry(recPts, 10);
  recGeo.rotateX(Math.PI / 2);
  recGeo.translate(0, 0, -0.22);
  const receiver = createStylizedMesh(recGeo, '#1E293B', { roughness: 0.28, metalness: 0.72, outline: true });
  const barrel = createStylizedMesh(new THREE.CylinderGeometry(0.022, 0.028, 0.42, 8), '#E2E8F0', {
    roughness: 0.15,
    metalness: 0.88,
    outline: true,
  });
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.36);
  const mag = createStylizedMesh(new THREE.CapsuleGeometry(0.032, 0.14, 4, 6), '#FFD400', {
    roughness: 0.3,
    metalness: 0.55,
  });
  mag.rotation.x = 0.24;
  mag.position.set(0, -0.11, 0.09);
  const scope = createStylizedMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 8), '#00D4FF', {
    emissive: '#00D4FF',
    emissiveIntensity: 0.35,
    roughness: 0.12,
  });
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.09, 0.02);
  weaponGroup.add(receiver, barrel, mag, scope);
  weaponGroup.visible = false;
  rightArmBuilt.forearmPivot.add(weaponGroup);

  const gliderGroup = createGliderModel(gliderId);
  gliderGroup.position.set(0, 2.30, 0);
  gliderGroup.visible = false;
  root.add(gliderGroup);

  const backBlingGroup = createBackBlingModel(options?.backBlingId ?? 'back_none');
  backBlingGroup.position.set(0, 1.36, -0.22);
  bodyGroup.add(backBlingGroup);

  const setWeaponWrap = (wrapId: string) => {
    const recMat = receiver.material as THREE.MeshStandardMaterial;
    const barMat = barrel.material as THREE.MeshStandardMaterial;
    const magMat = mag.material as THREE.MeshStandardMaterial;
    const scopeMat = scope.material as THREE.MeshStandardMaterial;
    if (wrapId === 'weapon_ar67_gold') {
      recMat.color.set('#FFD400');
      recMat.emissive.set('#CA8A04');
      recMat.emissiveIntensity = 0.42;
      recMat.metalness = 0.96;
      recMat.roughness = 0.12;
      barMat.color.set('#FEF08A');
      barMat.metalness = 0.96;
      magMat.color.set('#F59E0B');
      scopeMat.color.set('#FFD400');
      scopeMat.emissive.set('#FACC15');
    } else if (wrapId === 'wrap_neon') {
      recMat.color.set('#0F172A');
      recMat.emissive.set('#0284C7');
      recMat.emissiveIntensity = 0.22;
      recMat.metalness = 0.72;
      recMat.roughness = 0.25;
      barMat.color.set('#00D4FF');
      magMat.color.set('#FF2E88');
      scopeMat.color.set('#00D4FF');
      scopeMat.emissive.set('#00D4FF');
    } else {
      recMat.color.set('#1E293B');
      recMat.emissive.set('#000000');
      recMat.emissiveIntensity = 0;
      recMat.metalness = 0.72;
      recMat.roughness = 0.28;
      barMat.color.set('#E2E8F0');
      magMat.color.set('#FFD400');
      scopeMat.color.set('#00D4FF');
      scopeMat.emissive.set('#00D4FF');
    }
  };
  setWeaponWrap(options?.wrapId ?? 'wrap_padrao');

  // Subtle Ground Contact Shadow Disc
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 18),
    new THREE.MeshBasicMaterial({ color: '#0A0A0A', transparent: true, opacity: 0.34, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Espada Mítica do Rei attached to hand (visible when sword_rei_mitica equipped)
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.32, 0.12);
  swordGroup.rotation.x = Math.PI / 2.15;
  const sHilt = createStylizedMesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), '#1E293B', { roughness: 0.4 });
  sHilt.position.y = 0.04;
  const sGuard = createStylizedMesh(new THREE.BoxGeometry(0.32, 0.048, 0.065), '#FFD400', {
    metalness: 0.94,
    roughness: 0.14,
    emissive: '#FACC15',
    emissiveIntensity: 0.45,
    outline: true,
  });
  sGuard.position.y = 0.18;
  const sBlade = createStylizedMesh(new THREE.BoxGeometry(0.088, 0.96, 0.036), '#FFFBEB', {
    metalness: 0.9,
    roughness: 0.1,
    emissive: '#FDE047',
    emissiveIntensity: 0.85,
    outline: true,
  });
  sBlade.position.y = 0.68;
  const sTip = createStylizedMesh(new THREE.ConeGeometry(0.062, 0.18, 4), '#FFD400', {
    emissive: '#FACC15',
    emissiveIntensity: 0.95,
  });
  sTip.rotation.y = Math.PI / 4;
  sTip.position.y = 1.24;
  swordGroup.add(sHilt, sGuard, sBlade, sTip);
  swordGroup.visible = false;
  rightArmBuilt.forearmPivot.add(swordGroup);

  // Enable real shadows across all sculpted meshes
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== contactShadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  let auraRing: THREE.Mesh | undefined;
  if (isJoreu || isMidgard || isKing) {
    const auraGeo = new THREE.TorusGeometry(0.70, 0.045, 8, 28);
    auraGeo.rotateX(Math.PI / 2);
    const auraMat = createStylizedMaterial(
      isMidgard ? '#38BDF8' : isKing ? '#FFFFFF' : '#FFD400',
      {
        emissive: isMidgard ? '#FF2E88' : isKing ? '#FDE047' : '#FEF08A',
        emissiveIntensity: 1.4,
        transparent: true,
        opacity: 0.78,
        rimStrength: 0,
      }
    );
    if (isMidgard) rainbowMaterials.push(auraMat);
    auraRing = new THREE.Mesh(auraGeo, auraMat);
    auraRing.position.y = 0.08;
    root.add(auraRing);
  }

  let allyRing: THREE.Mesh | undefined;
  if (options?.isAlly) {
    const ringGeo = new THREE.RingGeometry(0.50, 0.66, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = createStylizedMaterial('#00D4FF', {
      emissive: '#00D4FF',
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
      rimStrength: 0,
    });
    allyRing = new THREE.Mesh(ringGeo, ringMat);
    allyRing.position.y = 0.04;
    root.add(allyRing);
  }

  // Diva Pop holds a handheld glowing microphone!
  if (resolvedId === 'skin_shop_diva_pop') {
    const micHandle = createStylizedMesh(new THREE.CylinderGeometry(0.016, 0.014, 0.22, 8), '#0F172A', {
      metalness: 0.85,
    });
    micHandle.position.set(0, -0.30, 0.06);
    micHandle.rotation.x = Math.PI / 2.2;
    const micHead = createStylizedMesh(new THREE.SphereGeometry(0.04, 10, 8), '#FDE047', {
      metalness: 0.9,
      emissive: '#FF2E88',
      emissiveIntensity: 0.65,
    });
    micHead.position.set(0, -0.28, 0.17);
    leftArmBuilt.forearmPivot.add(micHandle, micHead);
  }

  const dynamicWeaponHolder = new THREE.Group();
  dynamicWeaponHolder.position.set(0, -0.26, -0.04);
  dynamicWeaponHolder.scale.setScalar(0.84);
  dynamicWeaponHolder.visible = false;
  weaponGroup.add(dynamicWeaponHolder);
  let lastEquippedSpec = '';

  const setEquippedWeapon = (specId: string, colorHex = '#38BDF8') => {
    const key = `${specId}|${colorHex}`;
    if (key === lastEquippedSpec) return;
    lastEquippedSpec = key;
    while (dynamicWeaponHolder.children.length > 0) {
      const ch = dynamicWeaponHolder.children[0];
      dynamicWeaponHolder.remove(ch);
    }
    const useCustomMesh =
      specId &&
      (specId.startsWith('pistol') ||
        specId.startsWith('shotgun') ||
        specId.startsWith('smg') ||
        specId.startsWith('sniper') ||
        specId.startsWith('launcher') ||
        specId === 'ar_67');
    receiver.visible = !useCustomMesh;
    barrel.visible = !useCustomMesh;
    mag.visible = !useCustomMesh;
    scope.visible = !useCustomMesh;
    dynamicWeaponHolder.visible = Boolean(useCustomMesh);
    if (useCustomMesh) {
      const model = createLootModel(specId, colorHex);
      dynamicWeaponHolder.add(model);
    }
  };

  const setAllyRingColor = (colorHex: string) => {
    if (!allyRing) return;
    const m = allyRing.material as THREE.MeshStandardMaterial;
    m.color.set(colorHex);
    if (m.emissive) m.emissive.set(colorHex);
  };

  const rig: CharacterRig = {
    root,
    bodyGroup,
    chestMesh,
    headGroup,
    leftArm: leftArmBuilt.arm,
    rightArm: rightArmBuilt.arm,
    leftForearmPivot: leftArmBuilt.forearmPivot,
    rightForearmPivot: rightArmBuilt.forearmPivot,
    leftLeg: leftLegBuilt.leg,
    rightLeg: rightLegBuilt.leg,
    leftCalfPivot: leftLegBuilt.calfPivot,
    rightCalfPivot: rightLegBuilt.calfPivot,
    pickaxeGroup,
    weaponGroup,
    swordGroup,
    gliderGroup,
    backBlingGroup,
    hairLocks,
    setHandGrip: (leftGrip, rightGrip) => {
      leftArmBuilt.handRig.setGrip(leftGrip);
      rightArmBuilt.handRig.setGrip(rightGrip);
    },
    setExpression,
    setWeaponWrap,
    setEquippedWeapon,
    setAllyRingColor,
    blink: (amt: number) => {
      const clamped = Math.max(0, Math.min(1, amt));
      const rotX = -0.92 + clamped * 0.98;
      for (const piv of eyelidPivots) {
        piv.rotation.x = rotX;
      }
    },
    isGlb: false,
    allyRing,
    auraRing,
    rainbowMaterials,
  };

  let rigDisposed = false;
  let glbInst: GlbCharacterInstance | null = null;
  const extraRightHandObjs: Array<{ obj: THREE.Object3D; pos: [number, number, number]; rotX: number }> = [];

  rig.dispose = () => {
    rigDisposed = true;
    glbInst?.mixer?.stopAllAction();
  };

  const attachGlbModel = (gltf: Parameters<typeof instantiateGlbCharacter>[0]) => {
    if (glbInst || rigDisposed) return;
    glbInst = instantiateGlbCharacter(gltf, 1.82);
    root.add(glbInst.wrapper);
    bodyGroup.visible = false;
    rig.isGlb = true;

    // Re-parent combat gear onto GLB hand & back anchors
    pickaxeGroup.position.set(0, -0.02, 0.04);
    pickaxeGroup.rotation.x = Math.PI / 2.2;
    glbInst.rightHandAnchor.add(pickaxeGroup);

    weaponGroup.position.set(0, -0.02, 0.22);
    glbInst.rightHandAnchor.add(weaponGroup);

    swordGroup.position.set(0, -0.02, 0.08);
    swordGroup.rotation.x = Math.PI / 2.15;
    glbInst.rightHandAnchor.add(swordGroup);

    for (const extra of extraRightHandObjs) {
      extra.obj.position.set(extra.pos[0], extra.pos[1], extra.pos[2]);
      extra.obj.rotation.x = extra.rotX;
      glbInst.rightHandAnchor.add(extra.obj);
    }

    backBlingGroup.position.set(0, 0, 0);
    glbInst.backAnchor.add(backBlingGroup);
  };

  rig.attachRightHandObject = (
    obj: THREE.Object3D,
    pos: [number, number, number] = [0, -0.02, 0.10],
    rotX = Math.PI / 2.1
  ) => {
    if (glbInst) {
      obj.position.set(pos[0], pos[1], pos[2]);
      obj.rotation.x = rotX;
      glbInst.rightHandAnchor.add(obj);
    } else {
      extraRightHandObjs.push({ obj, pos, rotX });
      rightArmBuilt.forearmPivot.add(obj);
    }
  };

  if (skin.glbUrl) {
    let noModelFallbackAttached = false;
    const attachNoModelFallback = (err: unknown) => {
      if (rigDisposed) return;
      bodyGroup.visible = false;
      pickaxeGroup.visible = false;
      weaponGroup.visible = false;
      swordGroup.visible = false;
      gliderGroup.visible = false;
      backBlingGroup.visible = false;
      if (options?.onGlbError) {
        options.onGlbError(err);
        return;
      }
      if (!noModelFallbackAttached) {
        noModelFallbackAttached = true;
        root.add(createNoModelCube('bottom'));
      }
    };

    const cachedGltf = getCachedGlbAsset(skin.glbUrl);
    if (cachedGltf) {
      bodyGroup.visible = false;
      try {
        attachGlbModel(cachedGltf);
      } catch (err) {
        console.warn('[GLB] Falha ao instanciar modelo em cache, exibindo cubo SEM MODELO:', skin.glbUrl, err);
        attachNoModelFallback(err);
      }
    } else if (hasFailedGlbAsset(skin.glbUrl)) {
      attachNoModelFallback(new Error(`GLB falhou anteriormente: ${skin.glbUrl}`));
    } else {
      void loadGlbAsset(skin.glbUrl)
        .then((gltf) => {
          if (rigDisposed || !root.parent) return;
          try {
            attachGlbModel(gltf);
          } catch (err) {
            console.warn('[GLB] Falha ao instanciar modelo carregado, exibindo cubo SEM MODELO:', skin.glbUrl, err);
            attachNoModelFallback(err);
          }
        })
        .catch((err) => {
          if (rigDisposed || !root.parent) return;
          console.warn('[GLB] Erro ao carregar modelo, exibindo cubo SEM MODELO:', skin.glbUrl, err);
          attachNoModelFallback(err);
        });
    }
  }

  rig.update = (dt: number, state?: GlbAnimState) => {
    if (glbInst) {
      glbInst.update(dt, state);
    }
  };

  return rig;
}

export function createMidgardBossRig(): CharacterRig & { swordGroup: THREE.Group } {
  const rig = createCartoonCharacter('skin_midgard', 'pick_brit_espada', 'glider_padrao');
  rig.root.scale.setScalar(1.94); // ~3.5m de altura colossais!
  rig.pickaxeGroup.visible = false;
  rig.weaponGroup.visible = false;

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.32, 0.14);
  swordGroup.rotation.x = Math.PI / 2.1;

  const guard = createStylizedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), '#FACC15', {
    metalness: 0.92,
    roughness: 0.16,
    emissive: '#CA8A04',
    emissiveIntensity: 0.4,
    outline: true,
  });
  guard.position.y = 0.20;
  const hilt = createStylizedMesh(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 8), '#1E293B', {
    roughness: 0.4,
  });
  hilt.position.y = 0.04;
  const blade = createStylizedMesh(new THREE.BoxGeometry(0.11, 1.48, 0.045), '#38BDF8', {
    metalness: 0.85,
    roughness: 0.12,
    emissive: '#FF2E88',
    emissiveIntensity: 1.1,
    outline: true,
  });
  blade.position.y = 0.96;
  const tip = createStylizedMesh(new THREE.ConeGeometry(0.075, 0.24, 4), '#FDE047', {
    emissive: '#00D4FF',
    emissiveIntensity: 1.2,
  });
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 1.82;

  swordGroup.add(hilt, guard, blade, tip);
  rig.rainbowMaterials?.push(blade.material as THREE.MeshStandardMaterial);
  if (rig.attachRightHandObject) {
    rig.attachRightHandObject(swordGroup, [0, -0.02, 0.10], Math.PI / 2.1);
  } else {
    rig.rightForearmPivot.add(swordGroup);
  }

  return { ...rig, swordGroup };
}

export function createKingBossRig(): CharacterRig & { swordGroup: THREE.Group } {
  const rig = createCartoonCharacter('skin_rei_britanico', 'pick_brit_espada', 'glider_padrao');
  rig.root.scale.setScalar(2.22); // 4.0m Rei Britânico Boss!
  rig.pickaxeGroup.visible = false;
  rig.weaponGroup.visible = false;
  if (rig.swordGroup) rig.swordGroup.visible = false;

  // Giant Golden Royal Sword in Right Hand
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.32, 0.14);
  swordGroup.rotation.x = Math.PI / 2.1;

  const hilt = createStylizedMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 8), '#78350F', { roughness: 0.4 });
  hilt.position.y = 0.04;
  const guard = createStylizedMesh(new THREE.BoxGeometry(0.46, 0.07, 0.09), '#FFD400', {
    metalness: 0.94,
    roughness: 0.14,
    emissive: '#CA8A04',
    emissiveIntensity: 0.5,
    outline: true,
  });
  guard.position.y = 0.20;
  const blade = createStylizedMesh(new THREE.BoxGeometry(0.12, 1.56, 0.048), '#FFFBEB', {
    metalness: 0.9,
    roughness: 0.1,
    emissive: '#FDE047',
    emissiveIntensity: 0.95,
    outline: true,
  });
  blade.position.y = 1.0;
  const tip = createStylizedMesh(new THREE.ConeGeometry(0.085, 0.26, 4), '#FFD400', {
    emissive: '#FACC15',
    emissiveIntensity: 1.1,
  });
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 1.88;
  swordGroup.add(hilt, guard, blade, tip);
  rig.rightForearmPivot.add(swordGroup);

  // Royal Lion Shield on Left Forearm
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.08, -0.22, 0.12);
  shieldGroup.rotation.y = -0.35;
  const shieldPlate = createStylizedMesh(new THREE.CylinderGeometry(0.32, 0.24, 0.06, 10), '#FFFFFF', {
    metalness: 0.78,
    roughness: 0.2,
    outline: true,
  });
  shieldPlate.rotation.x = Math.PI / 2;
  const lionBoss = createStylizedMesh(new THREE.OctahedronGeometry(0.12, 0), '#FFD400', {
    metalness: 0.94,
    emissive: '#FACC15',
    emissiveIntensity: 0.55,
  });
  lionBoss.position.z = 0.05;
  shieldGroup.add(shieldPlate, lionBoss);
  rig.leftForearmPivot.add(shieldGroup);

  return { ...rig, swordGroup };
}

export function createRoyalGuardRig(): CharacterRig {
  const rig = createCartoonCharacter('skin_brit_paladino', 'pick_brit_espada', 'glider_padrao');
  rig.root.scale.setScalar(1.0);
  rig.pickaxeGroup.visible = true;
  rig.weaponGroup.visible = false;
  return rig;
}

export function createSilverSoldierRig(): CharacterRig {
  const rig = createCartoonCharacter('skin_brit_cavaleiro', 'pick_brit_espada', 'glider_padrao');
  rig.root.scale.setScalar(0.95);
  rig.pickaxeGroup.visible = true;
  rig.weaponGroup.visible = false;
  return rig;
}
