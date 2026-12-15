import * as THREE from 'three';
import { createMossyStonePBR, createStylizedMaterial, createStylizedMesh, createWoodPBR } from './celMaterials';
import { SW_POND_CENTER, WATER_LEVEL } from './proceduralTerrain';
import { groundHeightAt } from './terrain';
import type { ColliderBox, WorldBuildResult } from './worldBuilder';

function addLandmarkCollider(
  colliders: ColliderBox[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number
) {
  colliders.push({
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minY: cy - sy / 2,
    maxY: cy + sy / 2,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2,
  });
}

function buildPalacioReal(scene: THREE.Scene, res: WorldBuildResult, stoneMat: THREE.MeshStandardMaterial) {
  const cx = 0;
  const cz = -20;
  const baseY = groundHeightAt(cx, cz);

  const roofMat = createStylizedMaterial('#1D4ED8', { roughness: 0.35, metalness: 0.25 });
  const goldMat = createStylizedMaterial('#FACC15', { roughness: 0.2, metalness: 0.85, emissive: '#CA8A04', emissiveIntensity: 0.2 });
  const flagMat = createStylizedMaterial('#EF4444', { roughness: 0.55, side: THREE.DoubleSide });
  const trimStone = createStylizedMaterial('#CBD5E1', { roughness: 0.72 });

  // Perimeter Citadel Curtain Walls (North, East, West, and South with wide central gate)
  const wallH = 12;
  const halfSpan = 56;
  const walls: Array<{ x: number; z: number; sx: number; sz: number }> = [
    { x: cx, z: cz - halfSpan, sx: 108, sz: 4.5 }, // North
    { x: cx - halfSpan, z: cz, sx: 4.5, sz: 108 }, // West
    { x: cx + halfSpan, z: cz, sx: 4.5, sz: 108 }, // East
    { x: cx - 33, z: cz + halfSpan, sx: 42, sz: 4.5 }, // South-West segment
    { x: cx + 33, z: cz + halfSpan, sx: 42, sz: 4.5 }, // South-East segment
  ];

  walls.forEach((w) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.sx, wallH, w.sz), stoneMat);
    mesh.position.set(w.x, baseY + wallH / 2, w.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addLandmarkCollider(res.colliders, w.x, baseY + wallH / 2, w.z, w.sx, wallH, w.sz);

    // Battlement merlons
    const count = Math.max(3, Math.floor(Math.max(w.sx, w.sz) / 9));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const mx = w.sx > w.sz ? w.x + t * (w.sx - 6) : w.x;
      const mz = w.sz >= w.sx ? w.z + t * (w.sz - 6) : w.z;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), trimStone);
      merlon.position.set(mx, baseY + wallH + 1.1, mz);
      scene.add(merlon);
    }

    // Walkable battlement rampart top
    res.walkableSurfaces.push({
      minX: w.x - w.sx / 2,
      maxX: w.x + w.sx / 2,
      minZ: w.z - w.sz / 2,
      maxZ: w.z + w.sz / 2,
      y: baseY + wallH,
    });
  });

  // 4 Corner Bastion Towers + 2 South Gatehouse Turrets
  const towerPositions: Array<[number, number, number]> = [
    [cx - halfSpan, cz - halfSpan, 24],
    [cx + halfSpan, cz - halfSpan, 24],
    [cx - halfSpan, cz + halfSpan, 24],
    [cx + halfSpan, cz + halfSpan, 24],
    [cx - 12, cz + halfSpan, 20],
    [cx + 12, cz + halfSpan, 20],
  ];

  towerPositions.forEach(([tx, tz, th], idx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, th, 10), stoneMat);
    tower.position.set(tx, baseY + th / 2, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    scene.add(tower);
    addLandmarkCollider(res.colliders, tx, baseY + th / 2, tz, 11.2, th, 11.2);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 5.8, 2.2, 10), trimStone);
    collar.position.set(tx, baseY + th + 0.8, tz);
    scene.add(collar);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 11, 10), roofMat);
    roof.position.set(tx, baseY + th + 7.2, tz);
    roof.castShadow = true;
    scene.add(roof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 5.5, 6), goldMat);
    spire.position.set(tx, baseY + th + 14.5, tz);
    scene.add(spire);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), idx % 2 === 0 ? flagMat : goldMat);
    flag.position.set(tx + 2.6, baseY + th + 15.8, tz);
    scene.add(flag);
    res.animatedParts.aerialFlags.push(flag);
  });

  // Grand Northern Royal Keep with open colonnade hall, upper terrace & access stairs
  const keepX = cx;
  const keepZ = cz - 34;
  // Side & rear walls creating an explorable royal hall interior
  const hallLeft = new THREE.Mesh(new THREE.BoxGeometry(5.5, 18, 22), stoneMat);
  hallLeft.position.set(keepX - 14.5, baseY + 9, keepZ);
  hallLeft.castShadow = true;
  hallLeft.receiveShadow = true;
  scene.add(hallLeft);
  addLandmarkCollider(res.colliders, keepX - 14.5, baseY + 9, keepZ, 5.5, 18, 22);

  const hallRight = new THREE.Mesh(new THREE.BoxGeometry(5.5, 18, 22), stoneMat);
  hallRight.position.set(keepX + 14.5, baseY + 9, keepZ);
  hallRight.castShadow = true;
  hallRight.receiveShadow = true;
  scene.add(hallRight);
  addLandmarkCollider(res.colliders, keepX + 14.5, baseY + 9, keepZ, 5.5, 18, 22);

  const hallBack = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 4.5), stoneMat);
  hallBack.position.set(keepX, baseY + 9, keepZ - 9.5);
  hallBack.castShadow = true;
  hallBack.receiveShadow = true;
  scene.add(hallBack);
  addLandmarkCollider(res.colliders, keepX, baseY + 9, keepZ - 9.5, 34, 18, 4.5);

  // Upper terrace balcony roof over the royal hall (walkable!)
  const keepTerrace = new THREE.Mesh(new THREE.BoxGeometry(35, 1.8, 24), trimStone);
  keepTerrace.position.set(keepX, baseY + 17.5, keepZ);
  keepTerrace.castShadow = true;
  keepTerrace.receiveShadow = true;
  scene.add(keepTerrace);
  res.walkableSurfaces.push({
    minX: keepX - 17.5,
    maxX: keepX + 17.5,
    minZ: keepZ - 12,
    maxZ: keepZ + 12,
    y: baseY + 18.4,
  });

  // Grand ramp stairs on the East side leading up to the keep terrace
  const stairMesh = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.4, 24), trimStone);
  stairMesh.position.set(keepX + 20.5, baseY + 9.2, keepZ + 10);
  stairMesh.rotation.x = Math.atan2(18.4, 21);
  stairMesh.castShadow = true;
  stairMesh.receiveShadow = true;
  scene.add(stairMesh);
  res.walkableSurfaces.push({
    minX: keepX + 17.2,
    maxX: keepX + 23.8,
    minZ: keepZ - 1,
    maxZ: keepZ + 21,
    y: baseY + 18.4,
    slopeAxis: 'z',
    yEnd: baseY + 0.2,
  });

  // Royal Red Carpet & Throne inside the open hall
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.14, 20),
    createStylizedMaterial('#B91C1C', { roughness: 0.78 })
  );
  carpet.position.set(keepX, baseY + 0.1, keepZ + 2);
  scene.add(carpet);

  const throne = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 2.4), goldMat);
  throne.position.set(keepX, baseY + 1.8, keepZ - 5.2);
  scene.add(throne);
  addLandmarkCollider(res.colliders, keepX, baseY + 1.8, keepZ - 5.2, 3.4, 3.6, 2.4);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(16, 12, 4), roofMat);
  keepRoof.rotation.y = Math.PI / 4;
  keepRoof.position.set(keepX, baseY + 25.5, keepZ - 2);
  scene.add(keepRoof);

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), goldMat);
  crown.position.set(keepX, baseY + 33.5, keepZ - 2);
  scene.add(crown);

  // Courtyard Paved Plaza + Royal Fountain Ring + Hedges
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 36.5, 0.45, 24),
    createStylizedMaterial('#94A3B8', { roughness: 0.78 })
  );
  plaza.position.set(cx, baseY + 0.22, cz + 6);
  plaza.receiveShadow = true;
  scene.add(plaza);

  const fountainPool = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.6, 1.3, 16),
    trimStone
  );
  fountainPool.position.set(cx, baseY + 0.65, cz + 6);
  scene.add(fountainPool);
  addLandmarkCollider(res.colliders, cx, baseY + 0.65, cz + 6, 13.5, 1.4, 13.5);

  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(6.3, 6.3, 1.35, 16),
    createStylizedMaterial('#38BDF8', { emissive: '#0284C7', emissiveIntensity: 0.45, roughness: 0.1 })
  );
  fountainWater.position.set(cx, baseY + 0.72, cz + 6);
  scene.add(fountainWater);

  const gardenMat = createStylizedMaterial('#16A34A', { roughness: 0.85 });
  for (const gx of [-32, 32]) {
    for (const gz of [-6, 22]) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 5.5), gardenMat);
      hedge.position.set(cx + gx, baseY + 1.1, cz + gz);
      scene.add(hedge);
      addLandmarkCollider(res.colliders, cx + gx, baseY + 1.1, cz + gz, 11, 2.2, 5.5);
    }
  }
}

function buildCavernaEsquecida(scene: THREE.Scene, res: WorldBuildResult, stoneMat: THREE.MeshStandardMaterial) {
  const cx = -540;
  const cz = -460;
  const terraceY = groundHeightAt(-522, -440);

  const darkRock = createStylizedMaterial('#1E293B', { roughness: 0.92 });
  const crystalMat = createStylizedMaterial('#38BDF8', {
    emissive: '#0EA5E9',
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.3,
  });
  const amethystMat = createStylizedMaterial('#C084FC', {
    emissive: '#9333EA',
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.3,
  });
  const torchMat = createStylizedMaterial('#F97316', {
    emissive: '#EA580C',
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const wood = createWoodPBR(4);
  const beamMat = createStylizedMaterial('#78350F', { map: wood.map, bumpMap: wood.bumpMap, roughness: 0.8 });

  // Walkable subterranean tunnel corridor from (-524,-446) deep to (-566,-514)
  const corridorPts: Array<[number, number]> = [
    [-532, -456],
    [-544, -476],
    [-556, -496],
    [-566, -512],
  ];
  const floorY = 19.25;
  const caveFloor = new THREE.Mesh(new THREE.BoxGeometry(28, 0.8, 76), darkRock);
  caveFloor.position.set(-548, floorY - 0.35, -482);
  caveFloor.rotation.y = 0.56;
  caveFloor.receiveShadow = true;
  scene.add(caveFloor);
  res.walkableSurfaces.push({
    minX: -578,
    maxX: -518,
    minZ: -522,
    maxZ: -446,
    y: floorY,
  });

  // Tunnel ribs, vaulted stone arches, hanging stalactites & glowing crystal veins
  corridorPts.forEach(([px, pz], idx) => {
    const leftWall = new THREE.Mesh(new THREE.DodecahedronGeometry(11.5, 1), darkRock);
    leftWall.scale.set(0.85, 1.55, 1.15);
    leftWall.position.set(px - 15.5, floorY + 7.5, pz + 7.5);
    scene.add(leftWall);
    addLandmarkCollider(res.colliders, px - 15.5, floorY + 7.5, pz + 7.5, 14, 18, 16);

    const rightWall = new THREE.Mesh(new THREE.DodecahedronGeometry(11.5, 1), darkRock);
    rightWall.scale.set(0.85, 1.55, 1.15);
    rightWall.position.set(px + 15.5, floorY + 7.5, pz - 7.5);
    scene.add(rightWall);
    addLandmarkCollider(res.colliders, px + 15.5, floorY + 7.5, pz - 7.5, 14, 18, 16);

    const vaultRoof = new THREE.Mesh(new THREE.DodecahedronGeometry(17.5, 1), darkRock);
    vaultRoof.scale.set(1.35, 0.58, 1.18);
    vaultRoof.position.set(px, floorY + 17.5, pz);
    scene.add(vaultRoof);

    // Mining timber braces & lantern sconce
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11.5, 1.1), beamMat);
      post.position.set(px + side * 8.8, floorY + 5.7, pz - side * 4.5);
      scene.add(post);
      addLandmarkCollider(res.colliders, px + side * 8.8, floorY + 5.7, pz - side * 4.5, 1.3, 11.5, 1.3);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.65 + (idx % 2) * 0.4, 0),
        (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? crystalMat : amethystMat
      );
      crystal.scale.set(0.7, 2.1, 0.7);
      crystal.rotation.z = side * -0.32;
      crystal.position.set(px + side * 10.2, floorY + 1.8, pz - side * 4.8);
      scene.add(crystal);
    }

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), torchMat);
    lantern.position.set(px, floorY + 11.2, pz);
    scene.add(lantern);
  });

  // Back Chamber Seal Wall behind the crystal shrine
  const backSeal = new THREE.Mesh(new THREE.DodecahedronGeometry(18, 1), darkRock);
  backSeal.scale.set(1.4, 1.3, 0.8);
  backSeal.position.set(-576, floorY + 8, -526);
  scene.add(backSeal);
  addLandmarkCollider(res.colliders, -576, floorY + 8, -526, 28, 18, 14);

  // Ancient Mossy Ruins Columns & Broken Archway on the foreground terrace
  const ruinOffsets: Array<[number, number, number]> = [
    [-22, 28, 9.5],
    [-12, 34, 6.2],
    [22, 26, 11.0],
    [34, 18, 7.4],
  ];
  ruinOffsets.forEach(([ox, oz, h]) => {
    const rx = cx + ox;
    const rz = cz + oz;
    const ry = Math.max(terraceY, groundHeightAt(rx, rz));
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, h, 8), stoneMat);
    col.position.set(rx, ry + h / 2, rz);
    col.castShadow = true;
    scene.add(col);
    addLandmarkCollider(res.colliders, rx, ry + h / 2, rz, 3.2, h, 3.2);
  });
}

function buildVulcaoAtivo(scene: THREE.Scene, res: WorldBuildResult) {
  const vx = 520;
  const vz = -480;

  // Glowing Lava Pool sitting inside the sunken caldera (~y = 58.2)
  const lavaPool = new THREE.Mesh(
    new THREE.CylinderGeometry(34, 34, 1.5, 24),
    createStylizedMaterial('#FF5500', {
      emissive: '#FF4500',
      emissiveIntensity: 1.8,
      roughness: 0.22,
      rimStrength: 0,
    })
  );
  lavaPool.position.set(vx, 58.2, vz);
  lavaPool.userData.baseY = 58.2;
  scene.add(lavaPool);
  res.animatedParts.lavaPool = lavaPool;

  // Jagged Obsidian Spire Rocks around Caldera Rim
  const obsidianMat = createStylizedMaterial('#18181B', { roughness: 0.65, metalness: 0.25 });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.3;
    const rx = vx + Math.cos(ang) * 48;
    const rz = vz + Math.sin(ang) * 48;
    const ry = groundHeightAt(rx, rz);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(6.5, 17, 6), obsidianMat);
    spire.position.set(rx, ry + 5.5, rz);
    spire.rotation.set((i % 2 === 0 ? 1 : -1) * 0.16, ang, 0.12);
    spire.castShadow = true;
    scene.add(spire);
    addLandmarkCollider(res.colliders, rx, ry + 5, rz, 10, 14, 10);
  }

  // Rising Volcanic Smoke Plume
  const smokeMat = createStylizedMaterial('#475569', {
    transparent: true,
    opacity: 0.62,
    roughness: 0.95,
    rimStrength: 0,
  });
  for (let i = 0; i < 9; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + (i % 3) * 3, 1), smokeMat);
    puff.userData.baseY = 68;
    puff.position.set(vx, 68 + i * 14, vz);
    scene.add(puff);
    res.animatedParts.volcanoSmokePuffs.push({
      mesh: puff,
      baseX: vx,
      baseZ: vz,
      phase: i / 9,
    });
  }

  // 2 Thermal Vents on the lower volcanic flanks for aerial rotations
  const ventCoords: Array<[number, number]> = [
    [vx - 118, vz + 108],
    [vx + 96, vz + 122],
  ];
  ventCoords.forEach(([tx, tz]) => {
    const ty = groundHeightAt(tx, tz);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 1.1, 8, 16),
      createStylizedMaterial('#F97316', { emissive: '#EA580C', emissiveIntensity: 0.85, roughness: 0.4 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(tx, ty + 0.4, tz);
    scene.add(ring);
    res.thermalVents.push({ x: tx, y: ty, z: tz, radius: 5.5 });
  });
}

function buildFazendaFria(scene: THREE.Scene, res: WorldBuildResult) {
  const fx = -500;
  const fz = 460;
  const wood = createWoodPBR(4);

  const barnMat = createStylizedMaterial('#B91C1C', { roughness: 0.62 });
  const snowRoofMat = createStylizedMaterial('#F1F5F9', { roughness: 0.42 });
  const timberMat = createStylizedMaterial('#78350F', { map: wood.map, bumpMap: wood.bumpMap, roughness: 0.78 });
  const hayMat = createStylizedMaterial('#FACC15', { roughness: 0.88 });

  // Red Medieval Barn with Snowy Pitched Roof
  const bx = fx - 24;
  const bz = fz - 14;
  const by = groundHeightAt(bx, bz);
  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(18, 9.5, 24), barnMat);
  barnBody.position.set(bx, by + 4.75, bz);
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  scene.add(barnBody);
  addLandmarkCollider(res.colliders, bx, by + 4.75, bz, 18, 9.5, 24);

  const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(16, 8, 4), snowRoofMat);
  barnRoof.rotation.y = Math.PI / 4;
  barnRoof.scale.set(1.0, 1.0, 1.35);
  barnRoof.position.set(bx, by + 13.5, bz);
  scene.add(barnRoof);

  // Two Medieval Windmills with Rotating Blades
  const millSpots: Array<[number, number]> = [
    [fx + 32, fz - 28],
    [fx - 48, fz + 36],
  ];
  millSpots.forEach(([mx, mz]) => {
    const my = groundHeightAt(mx, mz);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 17, 8), timberMat);
    tower.position.set(mx, my + 8.5, mz);
    tower.castShadow = true;
    scene.add(tower);
    addLandmarkCollider(res.colliders, mx, my + 8.5, mz, 8.2, 17, 8.2);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.5, 8), snowRoofMat);
    cap.position.set(mx, my + 19, mz);
    scene.add(cap);

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(mx, my + 14.5, mz + 3.9);
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10.5, 0.25), snowRoofMat);
      arm.rotation.z = (b * Math.PI) / 2;
      arm.position.set(
        Math.sin((b * Math.PI) / 2) * -5.2,
        Math.cos((b * Math.PI) / 2) * 5.2,
        0
      );
      bladeGroup.add(arm);
    }
    scene.add(bladeGroup);
    res.animatedParts.windmillBlades.push(bladeGroup);
  });

  // Farmhouse Cabin
  const cx = fx + 18;
  const cz = fz + 24;
  const cy = groundHeightAt(cx, cz);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(12, 6.8, 10), timberMat);
  cabin.position.set(cx, cy + 3.4, cz);
  cabin.castShadow = true;
  scene.add(cabin);
  addLandmarkCollider(res.colliders, cx, cy + 3.4, cz, 12, 6.8, 10);

  const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 5.2, 4), snowRoofMat);
  cabinRoof.rotation.y = Math.PI / 4;
  cabinRoof.position.set(cx, cy + 9.2, cz);
  scene.add(cabinRoof);

  // Golden Hay Bales, Crop Fields & Timber Picket Fences
  for (let i = 0; i < 6; i++) {
    const hx = fx + (i - 2.5) * 14;
    const hz = fz + (i % 2 === 0 ? 4 : -18);
    const hy = groundHeightAt(hx, hz);
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 10), hayMat);
    bale.rotation.z = Math.PI / 2;
    bale.position.set(hx, hy + 1.25, hz);
    scene.add(bale);
    addLandmarkCollider(res.colliders, hx, hy + 1.25, hz, 2.6, 2.6, 2.6);
  }

  // Snow-dusted Golden Wheat Crop Rows
  const soilMat = createStylizedMaterial('#5C3A21', { roughness: 0.92 });
  const cropMat = createStylizedMaterial('#EAB308', { roughness: 0.78 });
  for (let row = 0; row < 4; row++) {
    const rx = fx + 8;
    const rz = fz - 38 + row * 5.2;
    const ry = groundHeightAt(rx, rz);
    const furrow = new THREE.Mesh(new THREE.BoxGeometry(22, 0.55, 2.4), soilMat);
    furrow.position.set(rx, ry + 0.25, rz);
    scene.add(furrow);
    for (let s = -9; s <= 9; s += 3) {
      const wheat = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 5), cropMat);
      wheat.position.set(rx + s, ry + 1.15, rz);
      scene.add(wheat);
    }
  }

  // Timber Pasture Fence Posts
  for (let p = 0; p < 8; p++) {
    const px = fx - 44 + p * 8.5;
    const pz = fz + 44;
    const py = groundHeightAt(px, pz);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.4, 0.65), timberMat);
    post.position.set(px, py + 1.2, pz);
    scene.add(post);
    if (p < 7) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.28, 0.25), timberMat);
      rail.position.set(px + 4.25, py + 1.6, pz);
      scene.add(rail);
    }
  }

  // Translucent Frozen Ice Disc over SW Pond
  const pondIce = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 0.35, 24),
    createStylizedMaterial('#BAE6FD', {
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
    })
  );
  pondIce.position.set(SW_POND_CENTER.x, 16.05, SW_POND_CENTER.z);
  scene.add(pondIce);
}

function buildCachoeiraColorida(scene: THREE.Scene, res: WorldBuildResult, stoneMat: THREE.MeshStandardMaterial) {
  const cliffX = 524;
  const cliffZ = 408;
  const lagoonX = 472;
  const lagoonZ = 452;

  // Dramatic Rock Boulders framing the falls
  for (const [bx, bz, s] of [
    [504, 412, 11],
    [538, 434, 12],
    [452, 428, 7.5],
    [496, 480, 8],
  ] as Array<[number, number, number]>) {
    const by = groundHeightAt(bx, bz);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), stoneMat);
    boulder.scale.set(1.1, 1.3, 1.0);
    boulder.position.set(bx, by + s * 0.45, bz);
    boulder.castShadow = true;
    scene.add(boulder);
    addLandmarkCollider(res.colliders, bx, by + s * 0.45, bz, s * 1.4, s * 1.6, s * 1.4);
  }

  // Colorful Rainbow Waterfall Ribbons cascading down from cliff (524, 408) to lagoon (472, 452)
  const ribbonColors = ['#38BDF8', '#EC4899', '#A855F7', '#22D3EE', '#34D399'];
  const dx = lagoonX - cliffX;
  const dz = lagoonZ - cliffZ;
  const yaw = Math.atan2(dx, dz);

  ribbonColors.forEach((col, idx) => {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 42),
      createStylizedMaterial(col, {
        emissive: col,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        rimStrength: 0,
      })
    );
    const lateral = (idx - 2) * 4.2;
    const midX = (cliffX + lagoonX) / 2 + Math.cos(yaw) * lateral;
    const midZ = (cliffZ + lagoonZ) / 2 - Math.sin(yaw) * lateral;
    strip.position.set(midX, 20.5, midZ);
    strip.rotation.order = 'YXZ';
    strip.rotation.y = yaw;
    strip.rotation.x = 0.48;
    strip.userData.baseY = 20.5;
    scene.add(strip);
    res.animatedParts.waterfallStrips.push(strip);
  });

  // Glowing Turquoise Plunge Pool Splash Ring
  const splashPool = new THREE.Mesh(
    new THREE.CylinderGeometry(30, 32, 0.4, 24),
    createStylizedMaterial('#22D3EE', {
      emissive: '#06B6D4',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.78,
    })
  );
  splashPool.position.set(lagoonX, WATER_LEVEL + 0.15, lagoonZ);
  scene.add(splashPool);

  // Rainbow Crystal Clusters around the overlook & lagoon
  const crystalPalette = ['#EC4899', '#38BDF8', '#FACC15', '#A855F7', '#2EE56B'];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 1.4 + 1.5;
    const cx = 425 + Math.cos(ang) * (24 + (i % 3) * 11);
    const cz = 470 + Math.sin(ang) * (24 + (i % 3) * 11);
    const cy = groundHeightAt(cx, cz);
    if (cy < WATER_LEVEL + 0.5) continue;
    const cMat = createStylizedMaterial(crystalPalette[i % crystalPalette.length], {
      emissive: crystalPalette[i % crystalPalette.length],
      emissiveIntensity: 0.9,
      roughness: 0.16,
    });
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), cMat);
    spire.scale.set(0.75, 2.3, 0.75);
    spire.position.set(cx, cy + 2.2, cz);
    scene.add(spire);
    addLandmarkCollider(res.colliders, cx, cy + 2, cz, 2.5, 4.5, 2.5);
  }

  // Scenic Wooden Viewing Pier at (428, 466)
  const wood = createWoodPBR(4);
  const pierMat = createStylizedMaterial('#B45309', { map: wood.map, bumpMap: wood.bumpMap, roughness: 0.76 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 18), pierMat);
  const pierY = Math.max(WATER_LEVEL + 2.2, groundHeightAt(428, 466) + 0.5);
  pier.position.set(428, pierY, 466);
  scene.add(pier);
  res.walkableSurfaces.push({
    minX: 422,
    maxX: 434,
    minZ: 457,
    maxZ: 475,
    y: pierY + 0.4,
  });
}

function buildPonteBritanica(scene: THREE.Scene, res: WorldBuildResult, stoneMat: THREE.MeshStandardMaterial) {
  // Huge medieval stone bridge running North-South across the Eastern Channel (x = 540, z = -60 .. +140)
  const bx = 540;
  const deckY = 13.5;
  const deckHalfW = 8.5;
  const spanMinZ = -26;
  const spanMaxZ = 106;
  const spanLen = spanMaxZ - spanMinZ;
  const spanMidZ = (spanMinZ + spanMaxZ) / 2; // 40

  const roofMat = createStylizedMaterial('#1D4ED8', { roughness: 0.35, metalness: 0.25 });
  const flagMat = createStylizedMaterial('#EF4444', { roughness: 0.55, side: THREE.DoubleSide });
  const cobbleMat = createStylizedMaterial('#94A3B8', { roughness: 0.78 });

  // Main Flat Stone Bridge Deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(deckHalfW * 2, 1.8, spanLen), cobbleMat);
  deck.position.set(bx, deckY - 0.9, spanMidZ);
  deck.castShadow = true;
  deck.receiveShadow = true;
  scene.add(deck);

  res.walkableSurfaces.push({
    minX: bx - deckHalfW,
    maxX: bx + deckHalfW,
    minZ: spanMinZ,
    maxZ: spanMaxZ,
    y: deckY,
  });

  // Stone Parapets along East & West sides of the bridge deck
  for (const sx of [bx - deckHalfW + 0.7, bx + deckHalfW - 0.7]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, spanLen), stoneMat);
    parapet.position.set(sx, deckY + 1.0, spanMidZ);
    scene.add(parapet);
    addLandmarkCollider(res.colliders, sx, deckY + 1.0, spanMidZ, 1.4, 2.0, spanLen);
  }

  // Massive Stone Bridge Piers anchored down to the riverbed
  for (const pz of [-22, 14, 40, 66, 102]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(deckHalfW * 2 + 1.2, 18.5, 6.2), stoneMat);
    pier.position.set(bx, deckY - 9.25, pz);
    pier.castShadow = true;
    scene.add(pier);
    addLandmarkCollider(res.colliders, bx, deckY - 11.2, pz, deckHalfW * 2, 14.5, 6.2);
  }

  // North Ramp (z = -60 -> -26, rising up to deckY)
  const northGroundY = groundHeightAt(bx, -60);
  const northLen = 34;
  const northRise = deckY - northGroundY;
  const northSlopeLen = Math.hypot(northLen, northRise);
  const northAngle = Math.atan2(northRise, northLen);
  const northRamp = new THREE.Mesh(new THREE.BoxGeometry(deckHalfW * 2, 1.6, northSlopeLen), cobbleMat);
  northRamp.position.set(bx, (northGroundY + deckY) / 2 - 0.8, -43);
  northRamp.rotation.x = -northAngle;
  northRamp.receiveShadow = true;
  scene.add(northRamp);
  res.walkableSurfaces.push({
    minX: bx - deckHalfW,
    maxX: bx + deckHalfW,
    minZ: -60,
    maxZ: spanMinZ,
    y: northGroundY,
    slopeAxis: 'z',
    yEnd: deckY,
  });

  // South Ramp (z = 106 -> 140, descending from deckY down to southGroundY)
  const southGroundY = groundHeightAt(bx, 140);
  const southLen = 34;
  const southRise = deckY - southGroundY;
  const southSlopeLen = Math.hypot(southLen, southRise);
  const southAngle = Math.atan2(southRise, southLen);
  const southRamp = new THREE.Mesh(new THREE.BoxGeometry(deckHalfW * 2, 1.6, southSlopeLen), cobbleMat);
  southRamp.position.set(bx, (deckY + southGroundY) / 2 - 0.8, 123);
  southRamp.rotation.x = southAngle;
  southRamp.receiveShadow = true;
  scene.add(southRamp);
  res.walkableSurfaces.push({
    minX: bx - deckHalfW,
    maxX: bx + deckHalfW,
    minZ: spanMaxZ,
    maxZ: 140,
    y: deckY,
    slopeAxis: 'z',
    yEnd: southGroundY,
  });

  // 4 Medieval Bridge Gatehouse Turrets at the North & South bridgeheads
  const turrets: Array<[number, number]> = [
    [bx - deckHalfW - 1.5, spanMinZ + 1],
    [bx + deckHalfW + 1.5, spanMinZ + 1],
    [bx - deckHalfW - 1.5, spanMaxZ - 1],
    [bx + deckHalfW + 1.5, spanMaxZ - 1],
  ];
  turrets.forEach(([tx, tz]) => {
    const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 22, 8), stoneMat);
    tMesh.position.set(tx, deckY + 1.5, tz);
    tMesh.castShadow = true;
    scene.add(tMesh);
    addLandmarkCollider(res.colliders, tx, deckY + 1.5, tz, 7.2, 22, 7.2);

    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 7.5, 8), roofMat);
    tRoof.position.set(tx, deckY + 16.2, tz);
    scene.add(tRoof);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.0), flagMat);
    flag.position.set(tx + 2.0, deckY + 20.5, tz);
    scene.add(flag);
    res.animatedParts.aerialFlags.push(flag);
  });

  // Stone Arch Rib Accents + Guard Lanterns along Bridge Deck & Riverside Watchpost
  const lanternMat = createStylizedMaterial('#FDE047', {
    emissive: '#FACC15',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (const lz of [-8, 24, 56, 88]) {
    for (const lx of [bx - deckHalfW + 0.7, bx + deckHalfW - 0.7]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), lanternMat);
      lamp.position.set(lx, deckY + 2.6, lz);
      scene.add(lamp);
    }
  }
  const guardHouseX = bx + 22;
  const guardHouseZ = -68;
  const guardHouseY = groundHeightAt(guardHouseX, guardHouseZ);
  const guardHouse = new THREE.Mesh(new THREE.BoxGeometry(10, 7.5, 10), stoneMat);
  guardHouse.position.set(guardHouseX, guardHouseY + 3.75, guardHouseZ);
  guardHouse.castShadow = true;
  scene.add(guardHouse);
  addLandmarkCollider(res.colliders, guardHouseX, guardHouseY + 3.75, guardHouseZ, 10, 7.5, 10);
  const guardRoof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 5.2, 4), roofMat);
  guardRoof.rotation.y = Math.PI / 4;
  guardRoof.position.set(guardHouseX, guardHouseY + 10.1, guardHouseZ);
  scene.add(guardRoof);
}

function buildCasteloReal(scene: THREE.Scene, res: WorldBuildResult, stoneMat: THREE.MeshStandardMaterial) {
  // Monumental Northern Royal Citadel at (0, -485) — 7th Major POI
  const cx = 0;
  const cz = -485;
  const baseY = groundHeightAt(cx, cz);

  const roofMat = createStylizedMaterial('#1E3A8A', { roughness: 0.34, metalness: 0.28 });
  const goldMat = createStylizedMaterial('#FACC15', {
    roughness: 0.18,
    metalness: 0.88,
    emissive: '#CA8A04',
    emissiveIntensity: 0.25,
  });
  const bannerMat = createStylizedMaterial('#DC2626', { roughness: 0.55, side: THREE.DoubleSide });
  const trimMat = createStylizedMaterial('#E2E8F0', { roughness: 0.68 });
  const hedgeMat = createStylizedMaterial('#15803D', { roughness: 0.82 });

  const wallH = 14;
  const halfSpan = 52;
  const castleWalls: Array<{ x: number; z: number; sx: number; sz: number }> = [
    { x: cx, z: cz - halfSpan, sx: 100, sz: 5 }, // North Curtain Wall
    { x: cx - halfSpan, z: cz, sx: 5, sz: 100 }, // West Curtain Wall
    { x: cx + halfSpan, z: cz, sx: 5, sz: 100 }, // East Curtain Wall
    { x: cx - 30, z: cz + halfSpan, sx: 40, sz: 5 }, // South-West Wall
    { x: cx + 30, z: cz + halfSpan, sx: 40, sz: 5 }, // South-East Wall
  ];

  castleWalls.forEach((w) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.sx, wallH, w.sz), stoneMat);
    mesh.position.set(w.x, baseY + wallH / 2, w.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addLandmarkCollider(res.colliders, w.x, baseY + wallH / 2, w.z, w.sx, wallH, w.sz);
    res.walkableSurfaces.push({
      minX: w.x - w.sx / 2,
      maxX: w.x + w.sx / 2,
      minZ: w.z - w.sz / 2,
      maxZ: w.z + w.sz / 2,
      y: baseY + wallH,
    });
  });

  // Walkable Stone Rampart Staircase along West Courtyard leading onto Curtain Walls
  const rampartStair = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.4, 24), trimMat);
  rampartStair.position.set(cx - 44, baseY + 7.2, cz + 14);
  rampartStair.rotation.x = Math.atan2(wallH, 22);
  scene.add(rampartStair);
  res.walkableSurfaces.push({
    minX: cx - 47.5,
    maxX: cx - 40.5,
    minZ: cz + 2,
    maxZ: cz + 26,
    y: baseY + wallH,
    slopeAxis: 'z',
    yEnd: baseY + 0.2,
  });

  // 4 Grand Corner Bastion Towers + 2 South Gatehouse Towers
  const towers: Array<[number, number, number]> = [
    [cx - halfSpan, cz - halfSpan, 28],
    [cx + halfSpan, cz - halfSpan, 28],
    [cx - halfSpan, cz + halfSpan, 28],
    [cx + halfSpan, cz + halfSpan, 28],
    [cx - 11, cz + halfSpan, 22],
    [cx + 11, cz + halfSpan, 22],
  ];
  towers.forEach(([tx, tz, th], idx) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.8, th, 8), stoneMat);
    body.position.set(tx, baseY + th / 2, tz);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);
    addLandmarkCollider(res.colliders, tx, baseY + th / 2, tz, 11.6, th, 11.6);

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.0, 2.2, 8), trimMat);
    ring.position.set(tx, baseY + th + 0.9, tz);
    scene.add(ring);

    const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 12.5, 8), roofMat);
    spireRoof.position.set(tx, baseY + th + 8.0, tz);
    spireRoof.castShadow = true;
    scene.add(spireRoof);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.8), idx % 2 === 0 ? goldMat : bannerMat);
    flag.position.set(tx + 2.75, baseY + th + 15.8, tz);
    scene.add(flag);
    res.animatedParts.aerialFlags.push(flag);
  });

  // Grand Gatehouse Archway at South Entrance
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(22, 6.5, 5.5), trimMat);
  archTop.position.set(cx, baseY + 13.5, cz + halfSpan);
  scene.add(archTop);

  // Inner Citadel Throne Keep (open front entryway!)
  const keepZ = cz - 24;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(5, 19, 24), stoneMat);
  sideL.position.set(cx - 14, baseY + 9.5, keepZ);
  sideL.castShadow = true;
  scene.add(sideL);
  addLandmarkCollider(res.colliders, cx - 14, baseY + 9.5, keepZ, 5, 19, 24);

  const sideR = new THREE.Mesh(new THREE.BoxGeometry(5, 19, 24), stoneMat);
  sideR.position.set(cx + 14, baseY + 9.5, keepZ);
  sideR.castShadow = true;
  scene.add(sideR);
  addLandmarkCollider(res.colliders, cx + 14, baseY + 9.5, keepZ, 5, 19, 24);

  const backW = new THREE.Mesh(new THREE.BoxGeometry(33, 19, 5), stoneMat);
  backW.position.set(cx, baseY + 9.5, keepZ - 10);
  backW.castShadow = true;
  scene.add(backW);
  addLandmarkCollider(res.colliders, cx, baseY + 9.5, keepZ - 10, 33, 19, 5);

  const keepDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 2, 25), trimMat);
  keepDeck.position.set(cx, baseY + 18.5, keepZ);
  scene.add(keepDeck);
  res.walkableSurfaces.push({
    minX: cx - 17,
    maxX: cx + 17,
    minZ: keepZ - 12.5,
    maxZ: keepZ + 12.5,
    y: baseY + 19.5,
  });

  const keepSpire = new THREE.Mesh(new THREE.ConeGeometry(16.5, 14, 4), roofMat);
  keepSpire.rotation.y = Math.PI / 4;
  keepSpire.position.set(cx, baseY + 26.5, keepZ - 1);
  scene.add(keepSpire);

  const goldenCrown = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), goldMat);
  goldenCrown.position.set(cx, baseY + 35.5, keepZ - 1);
  scene.add(goldenCrown);

  // Courtyard Paved Floor & Royal Garden Hedges
  const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(34, 34.5, 0.4, 20), trimMat);
  courtyard.position.set(cx, baseY + 0.2, cz + 14);
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  for (const hx of [-26, 26]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 16), hedgeMat);
    hedge.position.set(cx + hx, baseY + 1.2, cz + 14);
    scene.add(hedge);
    addLandmarkCollider(res.colliders, cx + hx, baseY + 1.2, cz + 14, 8, 2.4, 16);
  }
}

export function buildAllBritishLandmarks(scene: THREE.Scene, res: WorldBuildResult): void {
  const mossyStone = createMossyStonePBR(4);
  const stoneMat = createStylizedMaterial('#FFFFFF', {
    map: mossyStone.map,
    bumpMap: mossyStone.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
  });

  buildPalacioReal(scene, res, stoneMat);
  buildCavernaEsquecida(scene, res, stoneMat);
  buildVulcaoAtivo(scene, res);
  buildFazendaFria(scene, res);
  buildCachoeiraColorida(scene, res, stoneMat);
  buildPonteBritanica(scene, res, stoneMat);
  buildCasteloReal(scene, res, stoneMat);
}
