import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { BCOIN_GLB_URL, getCosmetic, resolveLobbyPreviewSkin } from '../data/catalog';
import { EmoteAnimType, GameSettings, PartyMember } from '../types/game';
import {
  createMarblePBR,
  createSkyDome,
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
} from './glbLoader';

function createNameplateSprite(name: string, level: number, hasPremium: boolean, isDev = false): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = isDev ? 680 : 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const boxW = canvas.width - 48;

  // Comic ink plate background
  ctx.fillStyle = '#0A0A0A';
  ctx.beginPath();
  ctx.roundRect(24, 24, boxW, 92, 16);
  ctx.fill();

  ctx.fillStyle = isDev ? '#451A03' : hasPremium ? '#1E1B4B' : '#0B162C';
  ctx.beginPath();
  ctx.roundRect(20, 18, boxW, 92, 16);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = isDev || hasPremium ? '#FFD400' : '#00D4FF';
  ctx.stroke();

  // Level badge
  ctx.fillStyle = isDev || hasPremium ? '#FFD400' : '#00D4FF';
  ctx.beginPath();
  ctx.roundRect(34, 32, 108, 64, 10);
  ctx.fill();

  ctx.fillStyle = '#0A0A0A';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`NV ${level}`, 88, 65);

  // Player Name
  ctx.fillStyle = isDev ? '#FEF08A' : '#FFFFFF';
  ctx.font = isDev ? '900 33px system-ui, sans-serif' : '900 36px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const safeName = isDev ? `👑 ${name || 'Paulo_BOOM'} [DEV]` : (name || 'Paulo_BR').slice(0, 15);
  ctx.fillText(safeName, 158, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(isDev ? 2.15 : 1.65, 0.46, 1);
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
  private clock = new THREE.Clock();

  private partyGroup = new THREE.Group();
  private previewGroup = new THREE.Group();
  private rigs: Array<{ rig: CharacterRig; isPlayer: boolean }> = [];
  private previewRig: CharacterRig | null = null;
  private orbitYaw = 0.15;
  private dragging = false;
  private lastPointerX = 0;
  private emoteTimeLeft = 0;
  private emoteKind: EmoteAnimType = 'wave';
  private previewMode = false;
  private previewSeq = 0;
  private contextLost = false;
  private reflector: Reflector | null = null;

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1E3A8A');
    this.scene.fog = new THREE.FogExp2('#1E3A8A', 0.012);
    this.scene.add(createSkyDome());

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 2000);
    this.camera.position.set(0, 2.35, 6.2);
    this.camera.lookAt(0, 1.35, 0);

    const hemi = new THREE.HemisphereLight('#BAE6FD', '#0F172A', 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.55);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 0.9);
    rimLight.position.set(-6, 5, -7);
    this.scene.add(rimLight);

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
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.orbitYaw += dx * 0.009;
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('resize', this.onResizeBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.tick();
  }

  private buildLobbyEnvironment() {
    const marble = createMarblePBR(4);
    marble.map.repeat.set(16, 16);
    marble.bumpMap.repeat.set(16, 16);

    if (!this.isSoftwareGl) {
      // Live Planar Reflector beneath translucent polished marble floor
      const reflector = new Reflector(new THREE.CircleGeometry(42, 48), {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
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

    // Stylized distant island hills
    const bgHills: Array<[number, number, number, string]> = [
      [-16, -24, 9, '#1D4ED8'],
      [18, -26, 11, '#0F766E'],
      [0, -34, 15, '#312E81'],
    ];
    bgHills.forEach(([hx, hz, r, col]) => {
      const hill = createStylizedMesh(new THREE.IcosahedronGeometry(r, 1), col, {
        roughness: 0.8,
        castShadow: false,
        receiveShadow: false,
      });
      hill.scale.set(1.2, 0.75, 1.2);
      hill.position.set(hx, r * 0.25, hz);
      this.scene.add(hill);
    });
  }

  public setSettings(settings: GameSettings) {
    if (this.disposed) return;
    const q = settings.graphicsQuality;
    const pr = this.isSoftwareGl
      ? 1
      : q === 'low'
        ? 0.75
        : q === 'medium'
          ? 1
          : q === 'ultra'
            ? Math.min(window.devicePixelRatio, 2)
            : Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.handleResize();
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
    while (this.partyGroup.children.length > 0) {
      const child = this.partyGroup.children[0];
      this.partyGroup.remove(child);
      disposeObject3D(child);
    }
    this.rigs = [];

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
                [-1.7, 0, -0.45],
                [1.7, 0, -0.45],
              ]
            : [
                [-0.75, 0, 0.4],
                [0.85, 0, 0.2],
                [-2.25, 0, -0.6],
                [2.3, 0, -0.6],
              ];

    members.forEach((m, idx) => {
      const [ox, oy, oz] = offsets[idx] ?? [idx * 1.4, 0, 0];
      const disc = createStylizedMesh(
        new THREE.CylinderGeometry(0.82, 0.94, 0.16, 20),
        m.isPlayer ? '#00D4FF' : '#334155',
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

      if (m.isPlayer) {
        const nameplate = createNameplateSprite(m.name, playerLevel, hasPremium, isDev);
        nameplate.position.set(0, 2.25, 0);
        rig.root.add(nameplate);
      }

      this.rigs.push({ rig, isPlayer: m.isPlayer });
    });
  }

  public setBattlePassPreview(
    active: boolean,
    cosmetic?: {
      type: 'skin' | 'pickaxe' | 'glider' | 'emote' | 'spray' | 'backbling' | 'wrap' | 'bcoins';
      id?: string;
      skinId?: string;
    }
  ) {
    const seq = ++this.previewSeq;
    this.previewMode = active;
    this.partyGroup.visible = !active;
    this.previewGroup.visible = active;
    if (this.reflector) {
      this.reflector.visible = !active;
    }

    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0];
      this.previewGroup.remove(child);
      disposeObject3D(child);
    }
    this.previewRig = null;

    if (!active || !cosmetic) {
      this.camera.position.set(0, 2.35, 6.2);
      this.camera.lookAt(0, 1.35, 0);
      return;
    }

    // Offset to the right half of screen so left Battle Pass cards don't overlap!
    const ped = createStylizedMesh(new THREE.CylinderGeometry(1.1, 1.25, 0.2, 24), '#0F1E3A', {
      roughness: 0.22,
      metalness: 0.75,
    });
    ped.position.set(1.25, 0.1, 0);
    this.previewGroup.add(ped);

    const showNoModelFallback = () => {
      if (this.disposed || seq !== this.previewSeq) return;
      for (let i = this.previewGroup.children.length - 1; i >= 1; i--) {
        const child = this.previewGroup.children[i];
        this.previewGroup.remove(child);
        disposeObject3D(child);
      }
      this.previewRig = null;
      const fallbackCube = createNoModelCube('bottom');
      fallbackCube.position.set(1.25, 0.2, 0);
      this.previewGroup.add(fallbackCube);
    };

    try {
      if (cosmetic.type === 'bcoins') {
        const bcoinGroup = new THREE.Group();
        bcoinGroup.position.set(1.25, 0.25, 0);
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
        pickModel.position.set(1.25, 0.75, 0);
        pickModel.rotation.z = -0.35;
        this.previewGroup.add(pickModel);
      } else if (cosmetic.type === 'glider' && cosmetic.id) {
        const gliderModel = createGliderModel(cosmetic.id);
        gliderModel.scale.setScalar(0.85);
        gliderModel.position.set(1.25, 1.55, 0);
        gliderModel.rotation.x = 0.28;
        this.previewGroup.add(gliderModel);
      } else if (cosmetic.type === 'spray' && cosmetic.id) {
        const sprayModel = createSprayModel(cosmetic.id);
        sprayModel.scale.setScalar(1.35);
        sprayModel.position.set(1.25, 1.45, 0);
        this.previewGroup.add(sprayModel);
      } else if (cosmetic.type === 'backbling' && cosmetic.id) {
        const backModel = createBackBlingModel(cosmetic.id);
        backModel.scale.setScalar(2.15);
        backModel.position.set(1.25, 1.45, 0);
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
        wrapModel.position.set(1.25, 1.15, 0);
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
          rig.root.position.set(1.25, 0.2, 0);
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

    this.camera.position.set(0.35, 2.1, 4.9);
    this.camera.lookAt(0.55, 1.35, 0);
  }

  public triggerEmote(anim: EmoteAnimType = 'dance') {
    this.emoteKind = anim;
    this.emoteTimeLeft = 3.8;
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    if (this.emoteTimeLeft > 0) {
      this.emoteTimeLeft = Math.max(0, this.emoteTimeLeft - dt);
    }

    if (this.previewMode) {
      this.previewGroup.children.forEach((child, idx) => {
        if (idx > 0) {
          child.rotation.y += dt * 0.85;
        }
      });
      if (this.previewRig) {
        const previewBlinkPhase = (t * 0.34) % 1;
        const previewBlink = previewBlinkPhase > 0.94 ? Math.sin(((previewBlinkPhase - 0.94) / 0.06) * Math.PI) : 0;
        this.previewRig.blink(previewBlink);
        this.previewRig.hairLocks.forEach((h) => {
          h.mesh.rotation.x = h.baseRotX + Math.sin(t * 2.4 + h.phase) * 0.06;
        });
        this.previewRig.rainbowMaterials?.forEach((mat, i) => {
          mat.emissive.setHSL(((t * 0.35 + i * 0.14) % 1), 0.95, 0.55);
        });
        if (this.emoteTimeLeft > 0) {
          this.previewRig.leftArm.rotation.z = 0.6 + Math.sin(t * 9) * 0.7;
          this.previewRig.rightArm.rotation.z = -0.6 + Math.cos(t * 9) * 0.7;
        } else {
          this.previewRig.headGroup.rotation.y = Math.sin(t * 0.75) * 0.09;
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
          fallbackCube.position.set(1.25, 0.2, 0);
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
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('resize', this.onResizeBound);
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
    this.renderer.dispose();
  }
}
