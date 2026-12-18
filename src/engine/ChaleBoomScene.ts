import * as THREE from 'three';
import { CHALE_GIFTS } from '../data/season1Data';
import { detectSoftwareWebGL } from './celMaterials';

function afterDraw(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

interface GiftRig {
  day: number;
  group: THREE.Group;
  lidGroup: THREE.Group;
  glowRing: THREE.Mesh;
  baseY: number;
}

export class ChaleBoomScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private timer: THREE.Timer;
  private rafId = 0;
  private disposed = false;
  private isSoftwareGl = false;

  private gifts: GiftRig[] = [];
  private starMesh: THREE.Mesh | null = null;
  private fireMesh: THREE.Mesh | null = null;
  private fireLight: THREE.PointLight | null = null;
  private treeLights: THREE.Mesh[] = [];
  private snowPoints: THREE.Points | null = null;
  private claimedSet = new Set<number>();
  private nextDay: number | null = 1;
  private selectedDay = 1;
  private canClaim = true;
  private pointerX = 0;
  private pointerY = 0;

  private raycaster = new THREE.Raycaster();
  private pointerVec = new THREE.Vector2();
  private onSelectDay?: (day: number) => void;

  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, onSelectDay?: (day: number) => void) {
    this.container = container;
    this.onSelectDay = onSelectDay;
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#130F1A');
    this.scene.fog = new THREE.FogExp2('#16111F', 0.032);

    const w = Math.max(320, container.clientWidth || 960);
    const h = Math.max(200, container.clientHeight || 540);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 80);
    this.camera.position.set(0, 3.3, 9.2);
    this.camera.lookAt(0, 1.5, -1.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.buildLights();
    this.buildCabin();
    this.buildFireplace();
    this.buildChristmasTree();
    this.buildWindowSnow();
    this.buildGifts();

    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('click', this.handleClick);
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  public updateState(claimedDays: number[], nextDay: number | null, selectedDay: number, canClaim: boolean): void {
    this.claimedSet = new Set(claimedDays);
    this.nextDay = nextDay;
    this.selectedDay = selectedDay;
    this.canClaim = canClaim;
    this.applyGiftVisuals(0);
  }

  private buildLights(): void {
    const hemi = new THREE.HemisphereLight('#93C5FD', '#7C2D12', 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFE8C2', 1.15);
    key.position.set(4, 7, 6);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 25;
      key.shadow.camera.left = -8;
      key.shadow.camera.right = 8;
      key.shadow.camera.top = 7;
      key.shadow.camera.bottom = -4;
    }
    this.scene.add(key);

    // Cool moonlight rim from frosted window
    const moon = new THREE.DirectionalLight('#7DD3FC', 0.9);
    moon.position.set(-4, 4, -8);
    this.scene.add(moon);

    // Warm fireplace light
    this.fireLight = new THREE.PointLight('#FF7A18', 4.8, 16, 1.5);
    this.fireLight.position.set(3.4, 1.1, -3.2);
    this.scene.add(this.fireLight);
  }

  private buildCabin(): void {
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#5B3A29',
      roughness: 0.78,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 14), floorMat);
    floor.position.set(0, -0.15, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Cozy red Christmas rug
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#991B1B',
      roughness: 0.95,
    });
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.85, 0.04, 36), rugMat);
    rug.position.set(0, 0.02, -0.2);
    rug.receiveShadow = true;
    this.scene.add(rug);

    const rugTrim = new THREE.Mesh(
      new THREE.TorusGeometry(3.75, 0.06, 8, 48),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.5, metalness: 0.3 })
    );
    rugTrim.rotation.x = Math.PI / 2;
    rugTrim.position.set(0, 0.04, -0.2);
    this.scene.add(rugTrim);

    // Log cabin back wall
    const logMat = new THREE.MeshStandardMaterial({
      color: '#6B4226',
      roughness: 0.85,
    });
    for (let i = 0; i < 12; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 16, 10), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.25 + i * 0.52, -4.6);
      log.receiveShadow = true;
      this.scene.add(log);
    }

    // Side walls
    const sideMat = new THREE.MeshStandardMaterial({ color: '#5A351E', roughness: 0.88 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.5, 14), sideMat);
    leftWall.position.set(-7.6, 3.25, 0);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.5, 14), sideMat);
    rightWall.position.set(7.6, 3.25, 0);
    this.scene.add(rightWall);

    // Ceiling beams
    const beamMat = new THREE.MeshStandardMaterial({ color: '#3F2414', roughness: 0.9 });
    for (let x = -5; x <= 5; x += 2.5) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.35, 12), beamMat);
      beam.position.set(x, 5.9, 0);
      this.scene.add(beam);
    }

    // Festive garland on back wall
    const garlandMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.85 });
    for (let i = 0; i < 15; i++) {
      const x = -5.6 + i * 0.8;
      const y = 4.45 - Math.abs(Math.sin((i / 14) * Math.PI * 2)) * 0.45;
      const sprig = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), garlandMat);
      sprig.position.set(x, y, -4.25);
      this.scene.add(sprig);
      if (i % 2 === 0) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshStandardMaterial({
            color: i % 4 === 0 ? '#FACC15' : '#EF4444',
            emissive: i % 4 === 0 ? '#FACC15' : '#EF4444',
            emissiveIntensity: 1.5,
          })
        );
        bulb.position.set(x, y - 0.1, -4.02);
        this.scene.add(bulb);
      }
    }
  }

  private buildFireplace(): void {
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.95 });

    const group = new THREE.Group();
    group.position.set(4.1, 0, -3.7);

    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 1.8), stoneMat);
    base.position.y = 0.2;
    group.add(base);

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 1.5), stoneMat);
    leftPillar.position.set(-1.1, 1.3, 0);
    group.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 1.5), stoneMat);
    rightPillar.position.set(1.1, 1.3, 0);
    group.add(rightPillar);

    const mantle = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.36, 1.75),
      new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.72 })
    );
    mantle.position.set(0, 2.55, 0.08);
    group.add(mantle);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 1.3), stoneMat);
    chimney.position.set(0, 4.4, -0.1);
    group.add(chimney);

    const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.2), darkMat);
    firebox.position.set(0, 1.15, -0.1);
    group.add(firebox);

    // Stockings on mantle
    const stockingColors = ['#DC2626', '#16A34A', '#DC2626'];
    stockingColors.forEach((col, i) => {
      const s = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.56, 0.14),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
      );
      s.position.set(-0.7 + i * 0.7, 2.18, 0.85);
      group.add(s);
    });

    // Fire logs & glowing flame
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: '#3E2723', roughness: 0.95 })
    );
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.52, 0.2);
    group.add(log);

    this.fireMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.15, 8),
      new THREE.MeshStandardMaterial({
        color: '#FB923C',
        emissive: '#FF5500',
        emissiveIntensity: 2.2,
        roughness: 0.3,
      })
    );
    this.fireMesh.position.set(0, 1.05, 0.25);
    group.add(this.fireMesh);

    this.scene.add(group);
  }

  private buildChristmasTree(): void {
    const group = new THREE.Group();
    group.position.set(-0.2, 0, -2.1);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 1.0, 10),
      new THREE.MeshStandardMaterial({ color: '#4E342E', roughness: 0.92 })
    );
    trunk.position.y = 0.5;
    group.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.82 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#E0F2FE', roughness: 0.75 });
    const tiers = [
      { r: 1.95, h: 1.75, y: 1.55 },
      { r: 1.55, h: 1.6, y: 2.6 },
      { r: 1.15, h: 1.45, y: 3.55 },
      { r: 0.72, h: 1.2, y: 4.4 },
    ];
    tiers.forEach((t) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 14), leafMat);
      cone.position.y = t.y;
      cone.castShadow = true;
      group.add(cone);

      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.36, t.h * 0.32, 14), snowMat);
      snowCap.position.y = t.y + t.h * 0.35;
      group.add(snowCap);
    });

    // Colorful ornaments & blinking lights
    const palette = ['#EF4444', '#FACC15', '#38BDF8', '#EC4899', '#22C55E', '#FFFFFF'];
    for (let i = 0; i < 28; i++) {
      const ratio = i / 28;
      const y = 1.0 + ratio * 3.6;
      const radius = 1.72 * (1 - ratio * 0.72);
      const ang = i * 2.35;
      const color = palette[i % palette.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.4,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      bulb.position.set(Math.cos(ang) * radius, y, Math.sin(ang) * radius);
      group.add(bulb);
      this.treeLights.push(bulb);
    }

    // Golden topper star
    this.starMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#FACC15',
        emissiveIntensity: 1.8,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    this.starMesh.position.y = 5.2;
    group.add(this.starMesh);

    this.scene.add(group);
  }

  private buildWindowSnow(): void {
    // Frosted winter window on left-back wall
    const group = new THREE.Group();
    group.position.set(-4.3, 2.7, -4.3);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#3E2723', roughness: 0.78 });
    const skyPane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.5),
      new THREE.MeshBasicMaterial({ color: '#0C4A6E' })
    );
    group.add(skyPane);

    // Frame bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 0.22), frameMat);
    topBar.position.y = 1.3;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.26, 0.34), frameMat);
    botBar.position.y = -1.3;
    const lBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), frameMat);
    lBar.position.x = -1.65;
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), frameMat);
    rBar.position.x = 1.65;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.14), frameMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.14), frameMat);
    group.add(topBar, botBar, lBar, rBar, crossV, crossH);

    // Subtle snowbank sill
    const sillSnow = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.85 })
    );
    sillSnow.position.set(0, -1.16, 0.08);
    group.add(sillSnow);

    this.scene.add(group);

    // Falling snow sparkles across cabin window & foreground
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -6 + Math.random() * 12;
      positions[i * 3 + 1] = Math.random() * 6;
      positions[i * 3 + 2] = -4.2 + Math.random() * 9.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#E0F2FE',
      size: 0.09,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.scene.add(this.snowPoints);
  }

  private buildGifts(): void {
    // 10 gifts laid out in a clean semi-circle in front of the tree
    const count = CHALE_GIFTS.length;
    for (let i = 0; i < count; i++) {
      const gift = CHALE_GIFTS[i];
      const row = i < 5 ? 0 : 1;
      const col = i < 5 ? i : i - 5;
      const x = -3.1 + col * 1.55 + (row === 1 ? 0.15 : -0.15);
      const z = row === 0 ? 1.05 : 2.35;

      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.userData = { day: gift.day };

      const w = 0.86 + (i % 3) * 0.08;
      const h = 0.68 + (i % 2) * 0.12;
      const d = 0.86 + ((i + 1) % 2) * 0.08;

      const boxMat = new THREE.MeshStandardMaterial({
        color: gift.boxColor,
        roughness: 0.48,
        metalness: 0.1,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: gift.ribbonColor,
        roughness: 0.3,
        metalness: 0.45,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData = { day: gift.day };
      group.add(body);

      const ribX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.01, 0.13), ribMat);
      ribX.position.y = h / 2;
      const ribZ = new THREE.Mesh(new THREE.BoxGeometry(0.13, h + 0.01, d + 0.03), ribMat);
      ribZ.position.y = h / 2;
      group.add(ribX, ribZ);

      const lidGroup = new THREE.Group();
      lidGroup.position.set(0, h, -d * 0.48);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), boxMat);
      lid.position.set(0, 0.07, d * 0.48);
      lid.userData = { day: gift.day };
      const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.035, 16, 6), ribMat);
      bow.position.set(0, 0.22, d * 0.48);
      bow.rotation.x = Math.PI / 2;
      lidGroup.add(lid, bow);
      group.add(lidGroup);

      const glowRing = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.72, 24),
        new THREE.MeshBasicMaterial({
          color: '#FDE047',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.05;
      group.add(glowRing);

      group.rotation.y = (col - 2) * -0.14;
      this.scene.add(group);
      this.gifts.push({ day: gift.day, group, lidGroup, glowRing, baseY: 0 });
    }
  }

  private applyGiftVisuals(elapsed: number): void {
    for (const rig of this.gifts) {
      const isClaimed = this.claimedSet.has(rig.day);
      const isNext = rig.day === this.nextDay && this.canClaim;
      const isSelected = rig.day === this.selectedDay;

      // Open lid smoothly when claimed
      const targetLidRot = isClaimed ? -1.45 : 0;
      rig.lidGroup.rotation.x += (targetLidRot - rig.lidGroup.rotation.x) * 0.12;

      // Bounce slightly if next claimable gift
      rig.group.position.y =
        rig.baseY + (isNext ? Math.abs(Math.sin(elapsed * 3.8)) * 0.14 : isSelected ? 0.06 : 0);

      rig.glowRing.visible = isNext || isSelected || isClaimed;
      const mat = rig.glowRing.material as THREE.MeshBasicMaterial;
      if (isNext) {
        mat.color.set('#FACC15');
        mat.opacity = 0.55 + Math.sin(elapsed * 5) * 0.35;
      } else if (isSelected) {
        mat.color.set('#38BDF8');
        mat.opacity = 0.75;
      } else if (isClaimed) {
        mat.color.set('#22C55E');
        mat.opacity = 0.45;
      }
    }
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  };

  private handleClick = (e: MouseEvent): void => {
    if (!this.onSelectDay) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerVec.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointerVec, this.camera);
    const meshes = this.gifts.map((g) => g.group);
    const hits = this.raycaster.intersectObjects(meshes, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (typeof cur.userData?.day === 'number') {
          this.onSelectDay(cur.userData.day);
          return;
        }
        cur = cur.parent;
      }
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth || 960);
    const h = Math.max(200, this.container.clientHeight || 540);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop(): void {
    const tick = async () => {
      if (this.disposed) return;
      this.timer.update();
      const dt = Math.min(0.05, this.timer.getDelta());
      const elapsed = this.timer.getElapsed();

      // Gentle camera parallax
      const targetX = this.pointerX * 0.55;
      const targetY = 3.25 - this.pointerY * 0.25;
      this.camera.position.x += (targetX - this.camera.position.x) * 0.05;
      this.camera.position.y += (targetY - this.camera.position.y) * 0.05;
      this.camera.lookAt(0, 1.45, -1.2);

      // Animate star, fireplace, tree lights, snow
      if (this.starMesh) {
        this.starMesh.rotation.y += dt * 1.1;
      }
      if (this.fireMesh && this.fireLight) {
        const flicker = 0.88 + Math.sin(elapsed * 14) * 0.12 + Math.cos(elapsed * 9) * 0.08;
        this.fireMesh.scale.set(1, flicker, 1);
        this.fireLight.intensity = 4.2 + flicker * 1.4;
      }
      if (this.treeLights.length > 0) {
        for (let i = 0; i < this.treeLights.length; i++) {
          const mat = this.treeLights[i].material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 0.65 + Math.max(0, Math.sin(elapsed * 3.4 + i * 0.9)) * 1.45;
        }
      }
      if (this.snowPoints) {
        const attr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) - dt * (0.45 + (i % 5) * 0.08);
          if (y < 0.05) y = 5.9;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }

      this.applyGiftVisuals(elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        await afterDraw();
        if (this.disposed) return;
      }
      this.rafId = requestAnimationFrame(() => {
        void tick();
      });
    };

    this.rafId = requestAnimationFrame(() => {
      void tick();
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.timer.dispose();
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('click', this.handleClick);
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
