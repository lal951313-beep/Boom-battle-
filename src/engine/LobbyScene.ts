import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { BCOIN_GLB_URL, getCosmetic, resolveLobbyPreviewSkin } from '../data/catalog';
import { EmoteAnimType, GameSettings, PartyMember } from '../types/game';
import {
  createMarblePBR,
  createStylizedMaterial,
  createStylizedMesh,
  detectSoftwareWebGL,
} from './celMaterials';
import {
  CharacterRig,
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
  loadGlbAsset,
  unloadUnusedGlbAssets,
} from './glbLoader';
import { applyDragRotation, clampPixelRatio, getLobbyCameraFraming } from './lobbyFraming';

import { resolveGraphicsConfig } from '../game/rules';

function createNameplateSprite(
  name: string,
  level: number,
  hasPremium: boolean,
  isDev = false,
  options?: { isLeader?: boolean; ready?: boolean; isBot?: boolean }
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = isDev ? 720 : 580;
  canvas.height = 156;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const boxW = canvas.width - 48;
  const isLeader = Boolean(options?.isLeader);
  const isReady = options?.ready !== false;
  const isBot = Boolean(options?.isBot);

  // Comic ink plate background
  ctx.fillStyle = '#0A0A0A';
  ctx.beginPath();
  ctx.roundRect(24, 24, boxW, 96, 16);
  ctx.fill();

  ctx.fillStyle = isDev ? '#451A03' : hasPremium ? '#1E1B4B' : '#0B162C';
  ctx.beginPath();
  ctx.roundRect(20, 18, boxW, 96, 16);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = isDev || isLeader || hasPremium ? '#FFD400' : '#00D4FF';
  ctx.stroke();

  // Level badge
  ctx.fillStyle = isDev || isLeader || hasPremium ? '#FFD400' : '#00D4FF';
  ctx.beginPath();
  ctx.roundRect(34, 34, 104, 64, 10);
  ctx.fill();

  ctx.fillStyle = '#0A0A0A';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`NV ${level}`, 86, 67);

  // Player Name
  ctx.fillStyle = isDev ? '#FEF08A' : '#FFFFFF';
  ctx.font = isDev ? '900 31px system-ui, sans-serif' : '900 32px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const crownPrefix = isDev || isLeader ? '👑 ' : '';
  const botSuffix = isBot ? ' [IA]' : isDev ? ' [DEV]' : '';
  const safeName = `${crownPrefix}${(name || 'Jogador').slice(0, 13)}${botSuffix}`;
  ctx.fillText(safeName, 152, 56);

  // Ready status subtitle
  ctx.fillStyle = isReady ? '#4ADE80' : '#FBBF24';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(isReady ? '● PRONTO' : '● AGUARDANDO', 152, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(isDev ? 2.25 : 1.78, 0.48, 1);
  return sprite;
}

export class LobbySceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private timer = new THREE.Timer();

  private partyGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private rigs: Array<{ rig: CharacterRig; isPlayer: boolean }> = [];
  private previewRig: CharacterRig | null = null;
  private lastPartyVisualKey = '';
  private lastPreviewVisualKey = '';
  private activePartyGlbUrls = new Set<string>();
  private activePreviewGlbUrls = new Set<string>();
  private orbitYaw = 0.15;
  private previewYaw = 0;
  private previewPedestalX = 1.25;
  private dragging = false;
  private lastPointerX = 0;
  private emoteTimeLeft = 0;
  private emoteKind: EmoteAnimType = 'wave';
  private previewMode = false;
  private previewCentered = false;
  private previewRimLight: THREE.PointLight | null = null;
  private previewBackLight: THREE.PointLight | null = null;
  private previewSeq = 0;
  private squadCount = 1;
  private fpsLimit = 60;
  private frameIntervalMs = 1000 / 60;
  private lastRenderTimeMs = 0;
  private contextLost = false;
  private reflector: Reflector | null = null;
  private castleBanners: Array<{ mesh: THREE.Mesh; phase: number; baseRotY: number }> = [];
  private goldenHalo: THREE.Mesh | null = null;
  private sparklePoints: THREE.Points | null = null;
  private smokePuffs: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];
  private fireworkBursts: Array<{
    points: THREE.Points;
    flash: THREE.Sprite;
    velocities: Float32Array;
    origin: THREE.Vector3;
    age: number;
    duration: number;
    delay: number;
    colorHex: string;
  }> = [];

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.timer.connect(document);
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : clampPixelRatio(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0E173D');
    this.scene.fog = new THREE.FogExp2('#182458', 0.0032);

    // Rich Royal Twilight seasonal sky dome (high contrast for gold castle, flags & fireworks)
    const royalSkyGeo = new THREE.SphereGeometry(900, 32, 20);
    const royalSkyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#0A1132') },
        midColor: { value: new THREE.Color('#1B2F78') },
        horizonColor: { value: new THREE.Color('#5A3D8A') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.28, 0.82, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(royalSkyGeo, royalSkyMat));

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 2000);
    this.applyCameraFraming(w / h);

    const hemi = new THREE.HemisphereLight('#FDE68A', '#1E1B4B', 1.0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3C4', 1.6);
    keyLight.position.set(6, 11, 8);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#F59E0B', 1.15);
    rimLight.position.set(-7, 6, -12);
    this.scene.add(rimLight);

    const royalAccent = new THREE.PointLight('#FFE600', 2.8, 70, 1.1);
    royalAccent.position.set(0, 11.5, -36);
    this.scene.add(royalAccent);

    const previewRimLight = new THREE.PointLight('#FFE600', 0, 12, 1.4);
    previewRimLight.position.set(1.8, 2.4, -2.1);
    this.scene.add(previewRimLight);
    this.previewRimLight = previewRimLight;

    const previewBackLight = new THREE.PointLight('#38BDF8', 0, 11, 1.5);
    previewBackLight.position.set(-2.1, 2.1, -1.8);
    this.scene.add(previewBackLight);
    this.previewBackLight = previewBackLight;

    this.buildLobbyEnvironment();
    this.scene.add(this.partyGroup);
    this.scene.add(this.previewGroup);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
    };
    this.onResizeBound = () => this.handleResize();
    this.onPointerDownBound = (e: PointerEvent) => {
      this.dragging = true;
      this.lastPointerX = e.clientX;
      try {
        this.renderer.domElement.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore synthetic pointer events without capture
      }
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      if (this.previewMode) {
        this.previewYaw = applyDragRotation(this.previewYaw, dx, 0.011);
      } else {
        this.orbitYaw = applyDragRotation(this.orbitYaw, dx, 0.009);
      }
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    window.addEventListener('resize', this.onResizeBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.tick();
  }

  private applyCameraFraming(aspect: number) {
    const framing = getLobbyCameraFraming(
      aspect,
      this.previewMode,
      this.squadCount,
      this.previewCentered
    );
    this.camera.position.set(...framing.position);
    this.camera.lookAt(...framing.lookAt);
    this.previewPedestalX = framing.pedestalX;
    if (this.previewMode && this.previewGroup.children.length > 0) {
      this.previewGroup.children.forEach((child) => {
        child.position.x = framing.pedestalX;
      });
    }
    if (this.previewRimLight) {
      this.previewRimLight.position.set(framing.pedestalX + 1.8, 2.5, -2.1);
      this.previewRimLight.intensity = this.previewMode ? 2.4 : 0;
    }
    if (this.previewBackLight) {
      this.previewBackLight.position.set(framing.pedestalX - 2.1, 2.1, -1.9);
      this.previewBackLight.intensity = this.previewMode ? 1.8 : 0;
    }
  }

  private buildLobbyEnvironment() {
    const marble = createMarblePBR(4);
    marble.map.repeat.set(16, 16);
    marble.bumpMap.repeat.set(16, 16);

    if (!this.isSoftwareGl) {
      // Live Planar Reflector beneath translucent polished marble floor
      const reflector = new Reflector(new THREE.CircleGeometry(42, 48), {
        clipBias: 0.003,
        textureWidth: 256,
        textureHeight: 256,
        color: 0x334155,
      });
      reflector.rotation.x = -Math.PI / 2;
      reflector.position.y = 0;
      this.reflector = reflector;
      this.scene.add(reflector);

      const marbleTop = new THREE.Mesh(
        new THREE.CircleGeometry(65, 48),
        new THREE.MeshPhysicalMaterial({
          color: '#CBD5E1',
          map: marble.map,
          bumpMap: marble.bumpMap,
          bumpScale: 0.03,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 0.9,
          clearcoatRoughness: 0.12,
          transparent: true,
          opacity: 0.68,
        })
      );
      marbleTop.rotation.x = -Math.PI / 2;
      marbleTop.position.y = 0.015;
      marbleTop.receiveShadow = true;
      this.scene.add(marbleTop);
    } else {
      const marbleFallback = new THREE.Mesh(
        new THREE.CircleGeometry(65, 48),
        createStylizedMaterial('#CBD5E1', {
          map: marble.map,
          bumpMap: marble.bumpMap,
          bumpScale: 0.03,
          roughness: 0.18,
          metalness: 0.25,
          clearcoat: 0.75,
          rimStrength: 0,
        })
      );
      marbleFallback.rotation.x = -Math.PI / 2;
      marbleFallback.receiveShadow = true;
      this.scene.add(marbleFallback);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.55, 48),
      createStylizedMaterial('#FFE600', {
        emissive: '#FFE600',
        emissiveIntensity: 0.95,
        side: THREE.DoubleSide,
        rimStrength: 0,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    this.scene.add(ring);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 5.78, 48),
      createStylizedMaterial('#00E5FF', {
        emissive: '#00E5FF',
        emissiveIntensity: 0.75,
        side: THREE.DoubleSide,
        rimStrength: 0,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.025;
    this.scene.add(outerRing);

    // =========================================================================
    // TEMA DA TEMPORADA: CASTELO REAL + LUZ DOURADA + FOGOS + FUMAÇA + PARTÍCULAS
    // =========================================================================
    const castleGroup = new THREE.Group();
    castleGroup.position.set(0, -0.35, -46);
    castleGroup.scale.setScalar(0.54);
    this.scene.add(castleGroup);

    const stoneColor = '#CBD5E1';
    const stoneDarkColor = '#475569';
    const royalRoofColor = '#1D4ED8';
    const crimsonRoofColor = '#E11D48';
    const goldColor = '#FFD400';

    // Golden sun/portal halo glowing behind the Royal Castle
    const haloTexCanvas = document.createElement('canvas');
    haloTexCanvas.width = 256;
    haloTexCanvas.height = 256;
    const hCtx = haloTexCanvas.getContext('2d');
    if (hCtx) {
      const grad = hCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
      grad.addColorStop(0, 'rgba(255, 240, 160, 0.92)');
      grad.addColorStop(0.36, 'rgba(255, 190, 45, 0.48)');
      grad.addColorStop(0.75, 'rgba(245, 158, 11, 0.14)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      hCtx.fillStyle = grad;
      hCtx.fillRect(0, 0, 256, 256);
    }
    const haloTex = new THREE.CanvasTexture(haloTexCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    const haloMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 30),
      new THREE.MeshBasicMaterial({
        map: haloTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    haloMesh.position.set(0, 11.2, -7.5);
    castleGroup.add(haloMesh);
    this.goldenHalo = haloMesh;

    // Soft circular glow texture for fireworks & golden sparkles
    const orbCanvas = document.createElement('canvas');
    orbCanvas.width = 64;
    orbCanvas.height = 64;
    const oCtx = orbCanvas.getContext('2d');
    if (oCtx) {
      const g = oCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.72, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      oCtx.fillStyle = g;
      oCtx.fillRect(0, 0, 64, 64);
    }
    const orbTex = new THREE.CanvasTexture(orbCanvas);
    orbTex.colorSpace = THREE.SRGBColorSpace;

    // Hill terrace foundation under the castle
    const castleTerrace = createStylizedMesh(
      new THREE.CylinderGeometry(20, 25, 2.2, 16),
      '#334155',
      { roughness: 0.85, castShadow: false, receiveShadow: false }
    );
    castleTerrace.position.set(0, 0.6, 0);
    castleGroup.add(castleTerrace);

    // Central Royal Keep
    const mainKeep = createStylizedMesh(new THREE.BoxGeometry(11.5, 10.5, 8.5), stoneColor, {
      roughness: 0.72,
      castShadow: false,
      receiveShadow: false,
    });
    mainKeep.position.set(0, 6.4, -1.5);
    castleGroup.add(mainKeep);

    // Golden belt & Royal Arch Gate
    const keepTrim = createStylizedMesh(new THREE.BoxGeometry(12.0, 0.55, 9.0), goldColor, {
      roughness: 0.25,
      metalness: 0.85,
      emissive: '#F59E0B',
      emissiveIntensity: 0.35,
      castShadow: false,
      receiveShadow: false,
    });
    keepTrim.position.set(0, 11.4, -1.5);
    castleGroup.add(keepTrim);

    const gateFrame = createStylizedMesh(new THREE.BoxGeometry(4.2, 5.2, 1.4), goldColor, {
      roughness: 0.28,
      metalness: 0.8,
      castShadow: false,
      receiveShadow: false,
    });
    gateFrame.position.set(0, 3.8, 2.8);
    castleGroup.add(gateFrame);

    const gateGlow = createStylizedMesh(new THREE.BoxGeometry(3.1, 4.3, 1.55), '#FFE600', {
      emissive: '#FFAE00',
      emissiveIntensity: 1.4,
      castShadow: false,
      receiveShadow: false,
    });
    gateGlow.position.set(0, 3.5, 2.85);
    castleGroup.add(gateGlow);

    // Curtain walls flanking the keep
    [-10.2, 10.2].forEach((wx) => {
      const wall = createStylizedMesh(new THREE.BoxGeometry(9.6, 5.8, 2.6), stoneDarkColor, {
        roughness: 0.75,
        castShadow: false,
        receiveShadow: false,
      });
      wall.position.set(wx, 4.1, 0.4);
      castleGroup.add(wall);

      for (let m = -3; m <= 3; m += 2) {
        const merlon = createStylizedMesh(new THREE.BoxGeometry(1.1, 1.0, 2.8), stoneColor, {
          roughness: 0.7,
          castShadow: false,
          receiveShadow: false,
        });
        merlon.position.set(wx + m * 1.1, 7.5, 0.4);
        castleGroup.add(merlon);
      }
    });

    // Helper to build Royal Castle Towers with warm windows & waving flags
    const buildCastleTower = (
      tx: number,
      tz: number,
      radius: number,
      height: number,
      roofHex: string,
      bannerHex: string,
      hasCrown = false
    ) => {
      const body = createStylizedMesh(
        new THREE.CylinderGeometry(radius * 0.94, radius * 1.08, height, 14),
        stoneColor,
        { roughness: 0.7, castShadow: false, receiveShadow: false }
      );
      body.position.set(tx, height / 2 + 1.2, tz);
      castleGroup.add(body);

      const collar = createStylizedMesh(
        new THREE.CylinderGeometry(radius * 1.12, radius * 1.05, 0.7, 14),
        goldColor,
        { roughness: 0.25, metalness: 0.85, emissive: '#D97706', emissiveIntensity: 0.28, castShadow: false }
      );
      collar.position.set(tx, height + 1.2, tz);
      castleGroup.add(collar);

      const roofH = radius * 2.55;
      const roof = createStylizedMesh(
        new THREE.ConeGeometry(radius * 1.24, roofH, 14),
        roofHex,
        { roughness: 0.42, metalness: 0.15, castShadow: false, receiveShadow: false }
      );
      roof.position.set(tx, height + 1.55 + roofH / 2, tz);
      castleGroup.add(roof);

      // Glowing royal arched windows
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        const win = createStylizedMesh(new THREE.BoxGeometry(0.65, 1.35, 0.35), '#FFFBEB', {
          emissive: '#FFBE0B',
          emissiveIntensity: 1.45,
          castShadow: false,
        });
        win.position.set(tx, height * (0.48 + wIdx * 0.26) + 1.2, tz + radius * 0.96);
        castleGroup.add(win);
      }

      // Spire flagpole & waving royal banner
      const spireY = height + 1.55 + roofH;
      const pole = createStylizedMesh(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 8), goldColor, {
        metalness: 0.9,
        roughness: 0.2,
        castShadow: false,
      });
      pole.position.set(tx, spireY + 1.4, tz);
      castleGroup.add(pole);

      if (hasCrown) {
        const finial = createStylizedMesh(new THREE.OctahedronGeometry(0.65, 0), goldColor, {
          emissive: '#FFE600',
          emissiveIntensity: 1.1,
          castShadow: false,
        });
        finial.position.set(tx, spireY + 3.2, tz);
        castleGroup.add(finial);
      }

      const flagGeo = new THREE.BoxGeometry(2.6, 1.2, 0.1);
      flagGeo.translate(1.3, 0, 0);
      const flag = createStylizedMesh(flagGeo, bannerHex, {
        emissive: bannerHex,
        emissiveIntensity: 0.35,
        roughness: 0.45,
        castShadow: false,
      });
      flag.position.set(tx, spireY + 2.35, tz);
      castleGroup.add(flag);
      this.castleBanners.push({
        mesh: flag,
        phase: tx * 0.35 + tz * 0.2,
        baseRotY: 0.12,
      });
    };

    // Grand Central Royal Spire + 4 Flanking Towers + 2 Outer Bastions
    buildCastleTower(0, -1.5, 2.75, 15.8, royalRoofColor, '#FFE600', true);
    buildCastleTower(-5.8, 1.5, 2.15, 12.2, crimsonRoofColor, '#FF2E88');
    buildCastleTower(5.8, 1.5, 2.15, 12.2, crimsonRoofColor, '#00E5FF');
    buildCastleTower(-14.2, 0.8, 2.0, 9.8, royalRoofColor, '#FFE600');
    buildCastleTower(14.2, 0.8, 2.0, 9.8, royalRoofColor, '#FF2E88');
    buildCastleTower(-8.8, -5.5, 2.25, 13.4, royalRoofColor, '#00E5FF');
    buildCastleTower(8.8, -5.5, 2.25, 13.4, royalRoofColor, '#FFE600');

    // Soft glowing atmospheric smoke puffs drifting behind ramparts
    const smokeDefs: Array<[number, number, number, number]> = [
      [-12, 4.2, -41, 2.6],
      [-5.5, 6.2, -43, 3.0],
      [6.2, 5.8, -42, 2.8],
      [13, 4.4, -41, 2.5],
      [0, 8.6, -49, 3.4],
    ];
    smokeDefs.forEach(([sx, sy, sz, rad], idx) => {
      const puffMat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? '#CBD5E1' : '#FDE68A',
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      });
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), puffMat);
      puff.scale.set(1.65, 0.72, 0.85);
      puff.position.set(sx, sy, sz);
      this.scene.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        baseX: sx,
        baseY: sy,
        speed: 0.35 + (idx % 3) * 0.16,
        phase: idx * 1.4,
      });
    });

    // Colorful sky fireworks & explosions framed around the castle towers
    const burstDefs: Array<{ origin: THREE.Vector3; color: string; startAge: number; duration: number }> = [
      { origin: new THREE.Vector3(-13.5, 11.4, -44), color: '#FFE600', startAge: 0.45, duration: 2.3 },
      { origin: new THREE.Vector3(13.2, 12.0, -45), color: '#00E5FF', startAge: 0.95, duration: 2.4 },
      { origin: new THREE.Vector3(-7.6, 14.3, -47), color: '#FF2E88', startAge: 0.25, duration: 2.35 },
      { origin: new THREE.Vector3(7.8, 14.1, -46), color: '#38EF7D', startAge: 1.35, duration: 2.25 },
      { origin: new THREE.Vector3(-18.5, 9.2, -43), color: '#FF7A00', startAge: 0.7, duration: 2.15 },
    ];
    const sparksPerBurst = 52;
    burstDefs.forEach((b) => {
      const positions = new Float32Array(sparksPerBurst * 3);
      const velocities = new Float32Array(sparksPerBurst * 3);
      for (let i = 0; i < sparksPerBurst; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 2.4 + Math.random() * 2.7;
        velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        velocities[i * 3 + 1] = Math.cos(phi) * speed;
        velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed * 0.4;
        positions[i * 3] = b.origin.x;
        positions[i * 3 + 1] = b.origin.y;
        positions[i * 3 + 2] = b.origin.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: b.color,
        map: orbTex,
        size: 1.35,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const points = new THREE.Points(geo, mat);
      this.scene.add(points);

      const flashMat = new THREE.SpriteMaterial({
        map: orbTex,
        color: b.color,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const flash = new THREE.Sprite(flashMat);
      flash.position.copy(b.origin);
      flash.scale.set(4.5, 4.5, 1);
      this.scene.add(flash);

      this.fireworkBursts.push({
        points,
        flash,
        velocities,
        origin: b.origin,
        age: b.startAge,
        duration: b.duration,
        delay: b.startAge,
        colorHex: b.color,
      });
    });

    // Golden sparkling embers drifting gently across the seasonal backdrop
    const sparkleCount = 110;
    const sparklePos = new Float32Array(sparkleCount * 3);
    for (let i = 0; i < sparkleCount; i++) {
      sparklePos[i * 3] = (Math.random() - 0.5) * 42;
      sparklePos[i * 3 + 1] = 0.6 + Math.random() * 14.5;
      sparklePos[i * 3 + 2] = -3 - Math.random() * 42;
    }
    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
    const sparkleMat = new THREE.PointsMaterial({
      color: '#FFE600',
      map: orbTex,
      size: 0.44,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
    this.scene.add(sparkles);
    this.sparklePoints = sparkles;
  }

  public setSettings(settings: GameSettings) {
    if (this.disposed) return;
    const resolved = resolveGraphicsConfig(settings, window.devicePixelRatio || 1, this.isSoftwareGl);
    this.fpsLimit = resolved.fpsLimit;
    this.frameIntervalMs = resolved.frameIntervalMs;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : clampPixelRatio(resolved.pixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && resolved.shadowsEnabled;
    if (this.sparklePoints) {
      this.sparklePoints.visible = resolved.particlesEnabled;
    }
    this.handleResize();
  }

  private collectGlbKeepSet(): Set<string> {
    return new Set([...this.activePartyGlbUrls, ...this.activePreviewGlbUrls]);
  }

  public setParty(
    members: PartyMember[],
    playerPickaxeId: string,
    playerGliderId: string,
    playerLevel = 1,
    hasPremium = false,
    playerBackBlingId = 'back_none',
    playerWrapId = 'wrap_padrao',
    isDev = false
  ) {
    const partyVisualKey = [
      members
        .map(
          (m, idx) =>
            `${m.id}:${m.name}:${m.isPlayer ? 1 : 0}:${m.isLeader || idx === 0 ? 1 : 0}:${m.ready ? 1 : 0}:${m.isBot ? 1 : 0}:${m.level ?? 1}:${resolveLobbyPreviewSkin(m.skinId)}:${
              m.isPlayer ? playerPickaxeId : m.pickaxeId
            }`
        )
        .join(','),
      playerGliderId,
      playerLevel,
      hasPremium ? 1 : 0,
      playerBackBlingId,
      playerWrapId,
      isDev ? 1 : 0,
    ].join('|');

    if (partyVisualKey === this.lastPartyVisualKey && this.partyGroup.children.length > 0) {
      return;
    }
    this.lastPartyVisualKey = partyVisualKey;
    this.squadCount = Math.max(1, Math.min(4, members.length));
    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    this.applyCameraFraming(w / h);

    for (const item of this.rigs) {
      item.rig.dispose?.();
    }
    while (this.partyGroup.children.length > 0) {
      const child = this.partyGroup.children[0];
      this.partyGroup.remove(child);
      disposeObject3D(child);
    }
    this.rigs = [];

    const nextPartyGlbUrls = new Set<string>();
    members.forEach((m) => {
      const skinMeta = getCosmetic(resolveLobbyPreviewSkin(m.skinId));
      if (skinMeta.glbUrl) nextPartyGlbUrls.add(skinMeta.glbUrl);
      const pickMeta = getCosmetic(m.isPlayer ? playerPickaxeId : m.pickaxeId);
      if (pickMeta.glbUrl) nextPartyGlbUrls.add(pickMeta.glbUrl);
    });
    this.activePartyGlbUrls = nextPartyGlbUrls;
    unloadUnusedGlbAssets(this.collectGlbKeepSet());

    const offsets =
      members.length === 1
        ? [[0, 0, 0]]
        : members.length === 2
          ? [
              [-0.95, 0, 0.25],
              [1.05, 0, -0.35],
            ]
          : members.length === 3
            ? [
                [0, 0, 0.35],
                [-1.72, 0, -0.45],
                [1.72, 0, -0.45],
              ]
            : [
                [-0.78, 0, 0.4],
                [0.85, 0, 0.2],
                [-2.28, 0, -0.55],
                [2.32, 0, -0.55],
              ];

    members.forEach((m, idx) => {
      const [ox, oy, oz] = offsets[idx] ?? [idx * 1.4, 0, 0];
      const disc = createStylizedMesh(
        new THREE.CylinderGeometry(0.82, 0.94, 0.16, 20),
        m.isPlayer ? '#00D4FF' : m.ready ? '#22C55E' : '#334155',
        { roughness: 0.25, metalness: 0.65 }
      );
      disc.position.set(ox, 0.08, oz);
      this.partyGroup.add(disc);

      const previewSkinId = resolveLobbyPreviewSkin(m.skinId);
      const rig = createCartoonCharacter(
        previewSkinId,
        m.isPlayer ? playerPickaxeId : m.pickaxeId,
        playerGliderId,
        {
          isAlly: !m.isPlayer,
          backBlingId: m.isPlayer ? playerBackBlingId : 'back_none',
          wrapId: m.isPlayer ? playerWrapId : 'wrap_padrao',
        }
      );
      rig.setExpression('smile');
      rig.setHandGrip(0.25, 0.25);
      rig.root.position.set(ox, oy + 0.16, oz);
      rig.root.rotation.y = m.isPlayer ? 0 : ox > 0 ? -0.22 : 0.22;
      this.partyGroup.add(rig.root);

      const nameplate = createNameplateSprite(
        m.name,
        m.isPlayer ? playerLevel : m.level ?? 1,
        m.isPlayer ? hasPremium : false,
        m.isPlayer && isDev,
        {
          isLeader: Boolean(m.isLeader ?? m.isPlayer),
          ready: m.ready,
          isBot: Boolean(m.isBot),
        }
      );
      nameplate.position.set(0, 2.28, 0);
      rig.root.add(nameplate);

      this.rigs.push({ rig, isPlayer: m.isPlayer });
    });
  }

  public setBattlePassPreview(
    active: boolean,
    cosmetic?: {
      type: 'skin' | 'pickaxe' | 'glider' | 'emote' | 'spray' | 'backbling' | 'wrap' | 'bcoins';
      id?: string;
      skinId?: string;
      centered?: boolean;
    }
  ) {
    const nextCentered = Boolean(active && cosmetic?.centered);
    const previewVisualKey = active && cosmetic ? `${cosmetic.type}:${cosmetic.id ?? ''}:${cosmetic.skinId ?? ''}:${nextCentered ? 'c' : 'o'}` : '';
    if (active && previewVisualKey === this.lastPreviewVisualKey && this.previewGroup.children.length > 0) {
      return;
    }
    if (!active && !this.previewMode && this.previewGroup.children.length === 0) {
      return;
    }
    this.lastPreviewVisualKey = previewVisualKey;

    const seq = ++this.previewSeq;
    this.previewMode = active;
    this.previewCentered = nextCentered;
    this.previewYaw = 0;
    this.partyGroup.visible = !active;
    this.previewGroup.visible = active;
    if (this.reflector) {
      this.reflector.visible = !active;
    }

    this.previewRig?.dispose?.();
    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0];
      this.previewGroup.remove(child);
      disposeObject3D(child);
    }
    this.previewRig = null;

    const nextPreviewGlbUrls = new Set<string>();
    if (active && cosmetic) {
      if (cosmetic.type === 'bcoins') {
        nextPreviewGlbUrls.add(BCOIN_GLB_URL);
      } else if (cosmetic.type === 'pickaxe' && cosmetic.id) {
        const pickMeta = getCosmetic(cosmetic.id);
        if (pickMeta.glbUrl) nextPreviewGlbUrls.add(pickMeta.glbUrl);
      } else if (
        cosmetic.type !== 'glider' &&
        cosmetic.type !== 'spray' &&
        cosmetic.type !== 'backbling' &&
        cosmetic.type !== 'wrap'
      ) {
        const targetSkinId = resolveLobbyPreviewSkin(
          cosmetic.type === 'skin' && cosmetic.id ? cosmetic.id : cosmetic.skinId ?? 'default_boomer_jonesy'
        );
        const skinMeta = getCosmetic(targetSkinId);
        if (skinMeta.glbUrl) nextPreviewGlbUrls.add(skinMeta.glbUrl);
      }
    }
    this.activePreviewGlbUrls = nextPreviewGlbUrls;
    unloadUnusedGlbAssets(this.collectGlbKeepSet());

    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    this.applyCameraFraming(w / h);

    if (!active || !cosmetic) {
      this.container.dataset.previewGlbActive = 'false';
      return;
    }

    const px = this.previewPedestalX;

    // Pedestal base with gold rim accent (centered for Battle Pass, right-offset for Locker)
    const ped = createStylizedMesh(new THREE.CylinderGeometry(1.12, 1.32, 0.2, 28), '#0C1A36', {
      roughness: 0.22,
      metalness: 0.78,
    });
    ped.position.set(px, 0.1, 0);
    this.previewGroup.add(ped);

    const pedRing = createStylizedMesh(new THREE.TorusGeometry(1.16, 0.032, 10, 48), '#FFD400', {
      roughness: 0.18,
      metalness: 0.85,
      emissive: '#FF9500',
      emissiveIntensity: nextCentered ? 0.65 : 0.35,
    });
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.set(px, 0.205, 0);
    this.previewGroup.add(pedRing);

    const showNoModelFallback = () => {
      if (this.disposed || seq !== this.previewSeq) return;
      for (let i = this.previewGroup.children.length - 1; i >= 2; i--) {
        const child = this.previewGroup.children[i];
        this.previewGroup.remove(child);
        disposeObject3D(child);
      }
      this.previewRig = null;
      const fallbackCube = createNoModelCube('bottom');
      fallbackCube.position.set(px, 0.2, 0);
      this.previewGroup.add(fallbackCube);
    };

    try {
      if (cosmetic.type === 'bcoins') {
        const bcoinGroup = new THREE.Group();
        bcoinGroup.position.set(px, 0.25, 0);
        this.previewGroup.add(bcoinGroup);

        const fallbackCoins = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const coin = createStylizedMesh(new THREE.CylinderGeometry(0.65, 0.65, 0.16, 20), '#FFE600', {
            roughness: 0.16,
            metalness: 0.88,
            emissive: '#F59E0B',
            emissiveIntensity: 0.35,
          });
          coin.rotation.x = Math.PI / 2;
          coin.position.set((i - 1) * 0.4, 0.95 + i * 0.22, (i - 1) * 0.18);
          fallbackCoins.add(coin);
        }
        bcoinGroup.add(fallbackCoins);

        const attachCoinGlb = (gltf: Parameters<typeof instantiateGlbProp>[0]) => {
          if (this.disposed || seq !== this.previewSeq || bcoinGroup.parent !== this.previewGroup) return;
          try {
            const prop = instantiateGlbProp(gltf, 1.35, 'bottom');
            prop.position.set(0, 0.2, 0);
            bcoinGroup.add(prop);
            fallbackCoins.visible = false;
          } catch (err) {
            console.warn('[BattlePassPreview] Erro ao instanciar B-Coin GLB:', err);
          }
        };
        const cached = getCachedGlbAsset(BCOIN_GLB_URL);
        if (cached) {
          attachCoinGlb(cached);
        } else {
          void loadGlbAsset(BCOIN_GLB_URL)
            .then(attachCoinGlb)
            .catch(() => {});
        }
      } else if (cosmetic.type === 'pickaxe' && cosmetic.id) {
        const pickModel = createPickaxeModel(cosmetic.id);
        pickModel.scale.setScalar(1.85);
        pickModel.position.set(px, 0.75, 0);
        pickModel.rotation.z = -0.35;
        this.previewGroup.add(pickModel);
      } else if (cosmetic.type === 'glider' && cosmetic.id) {
        const gliderModel = createGliderModel(cosmetic.id);
        gliderModel.scale.setScalar(0.85);
        gliderModel.position.set(px, 1.55, 0);
        gliderModel.rotation.x = 0.28;
        this.previewGroup.add(gliderModel);
      } else if (cosmetic.type === 'spray' && cosmetic.id) {
        const sprayModel = createSprayModel(cosmetic.id);
        sprayModel.scale.setScalar(1.35);
        sprayModel.position.set(px, 1.45, 0);
        this.previewGroup.add(sprayModel);
      } else if (cosmetic.type === 'backbling' && cosmetic.id) {
        const backModel = createBackBlingModel(cosmetic.id);
        backModel.scale.setScalar(2.15);
        backModel.position.set(px, 1.45, 0);
        backModel.rotation.y = Math.PI;
        this.previewGroup.add(backModel);
      } else if (cosmetic.type === 'wrap' && cosmetic.id) {
        const wrapModel = createLootModel(cosmetic.id === 'weapon_ar67_gold' ? 'ar_67' : 'ar_rare', '#FACC15');
        wrapModel.traverse((child) => {
          if ((child as THREE.Mesh).isMesh && cosmetic.id === 'weapon_ar67_gold') {
            const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            m.color.set('#FFD400');
            m.emissive.set('#CA8A04');
            m.emissiveIntensity = 0.45;
            m.metalness = 0.94;
          }
        });
        wrapModel.scale.setScalar(1.9);
        wrapModel.position.set(px, 1.15, 0);
        this.previewGroup.add(wrapModel);
      } else {
        const targetSkinId = resolveLobbyPreviewSkin(
          cosmetic.type === 'skin' && cosmetic.id ? cosmetic.id : cosmetic.skinId ?? 'default_boomer_jonesy'
        );
        const skinItem = getCosmetic(targetSkinId);
        if (cosmetic.type === 'skin' && skinItem.glbUrl && hasFailedGlbAsset(skinItem.glbUrl)) {
          showNoModelFallback();
        } else {
          const rig = createCartoonCharacter(targetSkinId, 'pick_padrao', 'glider_padrao', {
            onGlbError: cosmetic.type === 'skin' ? () => showNoModelFallback() : undefined,
          });
          if (seq !== this.previewSeq) {
            disposeObject3D(rig.root);
            return;
          }
          // Keep full-body skin & emote showcase clean without the horizontal default pickaxe bar
          if (rig.pickaxeGroup) {
            rig.pickaxeGroup.visible = false;
          }
          rig.root.position.set(px, 0.2, 0);
          this.previewGroup.add(rig.root);
          this.previewRig = rig;
          if (cosmetic.type === 'emote') {
            this.triggerEmote('dance');
          }
        }
      }
    } catch (err) {
      console.warn('[BattlePassPreview] Falha ao renderizar item do Passe, exibindo SEM MODELO:', err);
      showNoModelFallback();
    }
  }

  public triggerEmote(anim: EmoteAnimType = 'dance') {
    this.emoteKind = anim;
    this.emoteTimeLeft = 3.8;
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.applyCameraFraming(w / h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const nowMs = performance.now();
    if (!this.isSoftwareGl && this.lastRenderTimeMs > 0 && this.fpsLimit < 200) {
      const elapsedMs = nowMs - this.lastRenderTimeMs;
      if (elapsedMs + 0.6 < this.frameIntervalMs) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTimeMs = nowMs;

    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    const t = this.timer.getElapsed();

    if (this.emoteTimeLeft > 0) {
      this.emoteTimeLeft = Math.max(0, this.emoteTimeLeft - dt);
    }

    // Animate Castelo Real banners, golden halo, smoke puffs, fireworks & sparkles
    for (const banner of this.castleBanners) {
      banner.mesh.rotation.y = banner.baseRotY + Math.sin(t * 3.1 + banner.phase) * 0.24;
      banner.mesh.rotation.z = Math.cos(t * 2.4 + banner.phase) * 0.06;
    }
    if (this.goldenHalo) {
      const haloScale = 1 + Math.sin(t * 1.6) * 0.05;
      this.goldenHalo.scale.set(haloScale, haloScale, 1);
    }
    for (const puff of this.smokePuffs) {
      puff.mesh.position.x = puff.baseX + Math.sin(t * puff.speed + puff.phase) * 1.65;
      puff.mesh.position.y = puff.baseY + Math.cos(t * puff.speed * 0.8 + puff.phase) * 0.45;
    }
    for (const burst of this.fireworkBursts) {
      burst.age += dt;
      const mat = burst.points.material as THREE.PointsMaterial;
      const flashMat = burst.flash.material as THREE.SpriteMaterial;
      if (burst.age < 0) {
        mat.opacity = 0;
        flashMat.opacity = 0;
        continue;
      }
      if (burst.age >= burst.duration) {
        burst.age = -0.25;
        const posAttr = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          posAttr.setXYZ(i, burst.origin.x, burst.origin.y, burst.origin.z);
        }
        posAttr.needsUpdate = true;
        mat.opacity = 0;
        flashMat.opacity = 0;
        continue;
      }
      const p = burst.age / burst.duration;
      const posAttr = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = burst.velocities[i * 3];
        const vy = burst.velocities[i * 3 + 1];
        const vz = burst.velocities[i * 3 + 2];
        posAttr.setXYZ(
          i,
          burst.origin.x + vx * burst.age,
          burst.origin.y + vy * burst.age - 1.05 * burst.age * burst.age,
          burst.origin.z + vz * burst.age
        );
      }
      posAttr.needsUpdate = true;
      mat.opacity = Math.max(0, (1 - p) * (p < 0.12 ? p / 0.12 : 1));
      const flashSize = 2.6 + Math.min(1, p * 3.5) * 4.8;
      burst.flash.scale.set(flashSize, flashSize, 1);
      flashMat.opacity = Math.max(0, 0.72 * (1 - p * 1.45));
    }
    if (this.sparklePoints) {
      const posAttr = this.sparklePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * (0.45 + (i % 5) * 0.12);
        const x = posAttr.getX(i) + Math.sin(t * 1.4 + i) * dt * 0.25;
        if (y > 16) y = 0.5;
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;
    }

    if (this.previewMode) {
      this.previewGroup.children.forEach((child, idx) => {
        if (idx > 1) {
          child.rotation.y = this.previewYaw;
        }
      });
      if (this.previewRig) {
        const previewBlinkPhase = (t * 0.34) % 1;
        const previewBlink = previewBlinkPhase > 0.94 ? Math.sin(((previewBlinkPhase - 0.94) / 0.06) * Math.PI) : 0;
        this.previewRig.blink(previewBlink);
        this.previewRig.rainbowMaterials?.forEach((mat, i) => {
          mat.emissive.setHSL(((t * 0.35 + i * 0.14) % 1), 0.95, 0.55);
        });
        if (this.emoteTimeLeft > 0) {
          this.previewRig.leftArm.rotation.z = 0.6 + Math.sin(t * 9) * 0.7;
          this.previewRig.rightArm.rotation.z = -0.6 + Math.cos(t * 9) * 0.7;
        } else {
          this.previewRig.headGroup.rotation.y = 0;
        }
        this.previewRig.update?.(dt, {
          moving: false,
          sprinting: false,
          airborne: false,
          crouching: false,
          sliding: false,
          swimming: false,
          aiming: false,
          holdingGun: false,
          pickaxeSwing: false,
          emoting: this.emoteTimeLeft > 0,
          driving: false,
          chestOrPickup: false,
          leftArmRotZ: this.emoteTimeLeft > 0 ? this.previewRig.leftArm.rotation.z : undefined,
          rightArmRotZ: this.emoteTimeLeft > 0 ? this.previewRig.rightArm.rotation.z : undefined,
          headRotY: this.previewRig.headGroup.rotation.y,
        });
      }
    } else {
      this.rigs.forEach(({ rig, isPlayer }, idx) => {
        const breath = Math.sin(t * 2.3 + idx);
        const blinkPhase = (t * 0.31 + idx * 0.27) % 1;
        const blinkAmt = blinkPhase > 0.945 ? Math.sin(((blinkPhase - 0.945) / 0.055) * Math.PI) : 0;
        rig.blink(blinkAmt);
        rig.bodyGroup.position.y = breath * 0.024;
        rig.chestMesh.scale.z = 1 + breath * 0.04;
        rig.hairLocks.forEach((h) => {
          h.mesh.rotation.x = h.baseRotX + Math.sin(t * 2.2 + h.phase + idx) * 0.045;
          h.mesh.rotation.z = h.baseRotZ + Math.cos(t * 1.9 + h.phase) * 0.035;
        });
        rig.rainbowMaterials?.forEach((mat, i) => {
          mat.emissive.setHSL(((t * 0.35 + i * 0.14) % 1), 0.95, 0.55);
        });
        if (isPlayer && this.emoteTimeLeft > 0) {
          rig.setExpression('dance');
          rig.setHandGrip(0.1, 0.1);
          if (this.emoteKind === 'wave') {
            rig.rightArm.rotation.z = -2.4 + Math.sin(t * 10) * 0.4;
            rig.leftArm.rotation.z = 0.15;
            rig.bodyGroup.rotation.y = Math.sin(t * 3) * 0.15;
          } else if (this.emoteKind === 'victory') {
            rig.rightArm.rotation.z = -2.7;
            rig.leftArm.rotation.z = 2.7;
            rig.bodyGroup.position.y = Math.abs(Math.sin(t * 7)) * 0.28;
          } else if (this.emoteKind === 'floss') {
            const swing = Math.sin(t * 12);
            rig.leftArm.rotation.z = 0.5 + swing * 0.95;
            rig.rightArm.rotation.z = -0.5 + swing * 0.95;
            rig.bodyGroup.position.x = swing * 0.08;
            rig.bodyGroup.rotation.y = swing * 0.22;
          } else if (this.emoteKind === 'robot') {
            const step = Math.floor(t * 4) % 2 === 0 ? 1 : -1;
            rig.leftArm.rotation.x = step * -1.1;
            rig.rightArm.rotation.x = step * 1.1;
            rig.leftForearmPivot.rotation.x = -1.3;
            rig.rightForearmPivot.rotation.x = -1.3;
            rig.headGroup.rotation.y = step * 0.35;
          } else if (this.emoteKind === 'boom') {
            rig.bodyGroup.position.y = Math.abs(Math.sin(t * 8)) * 0.42;
            rig.bodyGroup.rotation.y = t * 5.2;
            rig.leftArm.rotation.z = 2.1;
            rig.rightArm.rotation.z = -2.1;
          } else if (this.emoteKind === 'gold_twerk') {
            rig.bodyGroup.rotation.x = 0.28;
            rig.bodyGroup.position.y = Math.sin(t * 16) * 0.08;
            rig.leftLeg.rotation.x = -0.25;
            rig.rightLeg.rotation.x = -0.25;
            rig.leftArm.rotation.z = 0.8;
            rig.rightArm.rotation.z = -0.8;
          } else if (this.emoteKind === 'knight_spin') {
            rig.pickaxeGroup.visible = true;
            rig.rightArm.rotation.z = -1.75;
            rig.bodyGroup.rotation.y = t * 6.0;
          } else if (this.emoteKind === 'macarena') {
            const phase = Math.floor(t * 3) % 4;
            rig.leftArm.rotation.x = phase === 0 || phase === 2 ? -1.45 : -0.4;
            rig.rightArm.rotation.x = phase === 1 || phase === 2 ? -1.45 : -0.4;
            rig.bodyGroup.position.y = Math.abs(Math.sin(t * 6)) * 0.14;
          } else {
            rig.leftArm.rotation.z = 0.6 + Math.sin(t * 9) * 0.7;
            rig.rightArm.rotation.z = -0.6 + Math.cos(t * 9) * 0.7;
            rig.leftLeg.rotation.x = Math.sin(t * 9) * 0.45;
            rig.rightLeg.rotation.x = -Math.sin(t * 9) * 0.45;
            rig.bodyGroup.rotation.y = Math.sin(t * 4.5) * 0.45;
          }
        } else {
          rig.setExpression('smile');
          rig.setHandGrip(0.28, 0.32);
          rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.14, 8, dt);
          rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 8, dt);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 8, dt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 8, dt);
          rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(rig.leftForearmPivot.rotation.x, -0.15, 8, dt);
          rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(rig.rightForearmPivot.rotation.x, -0.15, 8, dt);
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 8, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 8, dt);
          rig.bodyGroup.rotation.y = THREE.MathUtils.damp(rig.bodyGroup.rotation.y, 0, 8, dt);
          rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, 0, 8, dt);
          rig.bodyGroup.position.x = THREE.MathUtils.damp(rig.bodyGroup.position.x, 0, 8, dt);
          rig.headGroup.rotation.y = THREE.MathUtils.damp(
            rig.headGroup.rotation.y,
            Math.sin(t * 0.65 + idx * 1.4) * 0.08,
            6,
            dt
          );
        }

        const isEmotingNow = isPlayer && this.emoteTimeLeft > 0;
        rig.update?.(dt, {
          moving: false,
          sprinting: false,
          airborne: false,
          crouching: false,
          sliding: false,
          swimming: false,
          aiming: false,
          holdingGun: false,
          pickaxeSwing: false,
          emoting: isEmotingNow,
          driving: false,
          chestOrPickup: false,
          leftArmRotX: rig.leftArm.rotation.x,
          leftArmRotZ: rig.leftArm.rotation.z,
          rightArmRotX: rig.rightArm.rotation.x,
          rightArmRotZ: rig.rightArm.rotation.z,
          leftForearmRotX: rig.leftForearmPivot.rotation.x,
          rightForearmRotX: rig.rightForearmPivot.rotation.x,
          leftLegRotX: rig.leftLeg.rotation.x,
          rightLegRotX: rig.rightLeg.rotation.x,
          bodyRotX: rig.bodyGroup.rotation.x,
          bodyRotY: rig.bodyGroup.rotation.y,
          headRotY: rig.headGroup.rotation.y,
        });

        if (isPlayer) {
          rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, this.orbitYaw, 10, dt);
        }
      });
    }

    const lobbyGlb = String(Boolean(this.rigs[0]?.rig.isGlb));
    if (this.container.dataset.lobbyGlbActive !== lobbyGlb) {
      this.container.dataset.lobbyGlbActive = lobbyGlb;
    }
    const previewGlb = String(Boolean(this.previewMode && this.previewRig?.isGlb));
    if (this.container.dataset.previewGlbActive !== previewGlb) {
      this.container.dataset.previewGlbActive = previewGlb;
    }
    const yawStr = this.previewYaw.toFixed(3);
    if (this.container.dataset.previewYaw !== yawStr) {
      this.container.dataset.previewYaw = yawStr;
    }

    if (!this.contextLost) {
      try {
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        console.warn('[LobbyScene] Erro de renderização WebGL capturado:', err);
        if (this.previewMode && this.previewRig) {
          for (let i = this.previewGroup.children.length - 1; i >= 1; i--) {
            const child = this.previewGroup.children[i];
            this.previewGroup.remove(child);
            disposeObject3D(child);
          }
          this.previewRig = null;
          const fallbackCube = createNoModelCube('bottom');
          fallbackCube.position.set(this.previewPedestalX, 0.2, 0);
          this.previewGroup.add(fallbackCube);
        }
      }
    }
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.timer.dispose();
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    for (const item of this.rigs) {
      item.rig.dispose?.();
    }
    this.rigs = [];
    this.previewRig?.dispose?.();
    this.previewRig = null;
    while (this.partyGroup.children.length > 0) {
      const child = this.partyGroup.children[0];
      this.partyGroup.remove(child);
      disposeObject3D(child);
    }
    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0];
      this.previewGroup.remove(child);
      disposeObject3D(child);
    }
    if (this.reflector) {
      this.reflector.dispose();
      this.reflector = null;
    }
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    disposeObject3D(this.scene);
    this.renderer.dispose();
  }
}
