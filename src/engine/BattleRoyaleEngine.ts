import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  BOSS_KING_SPAWN,
  BOSS_MIDGARD_SPAWN,
  BOT_NAMES,
  COSMETICS,
  getCosmetic,
  GOLD_BOOM_AR67_CHANCE,
  GOLD_BOOM_BACKBLING_CHANCE,
  GOLD_BOOM_PICKAXE_CHANCE,
  GOLD_BOOM_SKIN_CHANCE,
  MAP_HALF,
  POIS,
  RARITY_COLORS,
  resolveMatchSkinId,
  WEAPONS,
} from '../data/catalog';
import {
  FORTNITE_STORM_PHASES,
  isWinterEventActive,
  SEASON_NPCS,
} from '../data/season1Data';
import {
  ActorScreenMarker,
  BossHudInfo,
  BuildPieceType,
  DamagePopup,
  EmoteAnimType,
  GameMode,
  GameSettings,
  GoldBoomDropEvent,
  GraphicsQuality,
  InventoryItem,
  KillFeedEntry,
  MatchHudState,
  MatchSummary,
  MaterialType,
  MinimapMarker,
  NpcDefinition,
  NpcDialogueState,
  PartyMember,
  PlayerSaveData,
  Rarity,
  TimeOfDay,
} from '../types/game';
import {
  createProceduralBuildTexture,
  createStylizedMaterial,
  detectSoftwareWebGL,
  updateWaterTime,
} from './celMaterials';
import {
  CharacterRig,
  createCartoonCharacter,
  createKingBossRig,
  createLootModel,
  createMidgardBossRig,
  createRoyalGuardRig,
  createSilverSoldierRig,
  createVehicleMesh,
  VehicleRig,
} from './characterMesh';
import { disposeObject3D, instantiateGlbProp, loadGlbAsset, unloadGlbAsset } from './glbLoader';
import {
  AMPHORA_LOAD_DIST,
  AMPHORA_UNLOAD_DIST,
  GRASS_LOAD_DIST,
  GRASS_UNLOAD_DIST,
  HOUSE_LOAD_DIST,
  HOUSE_UNLOAD_DIST,
  MAX_VISIBLE_HOUSES,
  TEMPLE_UNLOAD_DIST,
  TREE_LOAD_DIST,
  TREE_UNLOAD_DIST,
  WORLD_GLB_URLS,
  getMaxVisibleGrass,
  getMaxVisibleTrees,
  selectNearestIndices,
  shouldLoadTemple,
  shouldUnloadDistance,
} from './lazyWorldStreamer';
import { sampleProceduralTerrain } from './proceduralTerrain';
import { applyFullQualityMapRendering, resolveMapRendererPixelRatio } from './mapRenderQuality';
import {
  buildOceanWaterMesh,
  findNearestDryLand,
  getCurrentPOIId,
  getCurrentPOIName,
  getExactGlbSurfaceY,
  getGlbMinimapImageUrl,
  groundHeightAt,
  isGlbMapReady,
  isInWaterAt,
  loadBattleRoyaleGlbMap,
  terrainSlopeAt,
  WATER_LEVEL,
} from './terrain';
import {
  applyTeamRumbleKill,
  createTeamRumbleState,
  resolveGraphicsConfig,
  rollChestLootTable,
  TeamRumbleState,
  tickTeamRumbleTimer,
} from '../game/rules';
import {
  buildWorldAtmosphere,
  ChestNode,
  ChestRarity,
  ColliderBox,
  createBattleBus,
  DoorNode,
  HarvestNode,
  populateGlbWorldProps,
  ThermalVent,
  WalkableSurface,
  WorldBuildResult,
} from './worldBuilder';

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  skinId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  shield: number;
  weaponId: string;
  isAlly: boolean;
  phase: string;
}

const BUILD_GRID = 4.0;
const BUILD_HEIGHT = 3.4;

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

interface BuiltPiece {
  id: string;
  type: BuildPieceType;
  material: MaterialType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  animProgress: number;
  mesh: THREE.Mesh;
}

interface LootPickup {
  id: string;
  specId: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  arcStart?: THREE.Vector3;
  arcEnd?: THREE.Vector3;
  arcAge?: number;
  arcDur?: number;
}

interface VehicleActor {
  id: string;
  kind: 'sport_red' | 'jeep_green' | 'gold_rare';
  name: string;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  headlightsOn: boolean;
  doorAnim: number;
}

interface Projectile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ownerId: string;
  ownerTeam: number;
  ownerName: string;
  weaponName: string;
  damage: number;
  headshotMult: number;
  isRocket: boolean;
  life: number;
  mesh: THREE.Mesh;
}

interface ExplosionFx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  isSmoke?: boolean;
  vy?: number;
}

interface BotActor {
  id: string;
  name: string;
  teamId: number;
  isAlly: boolean;
  skinId: string;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  shield: number;
  alive: boolean;
  isDowned: boolean;
  reviveProgress: number;
  dropped: boolean;
  dropDelay: number;
  weaponId: string;
  fireCooldown: number;
  buildCooldown: number;
  roamX: number;
  roamZ: number;
  speakingUntil: number;
  respawnTimer?: number;
}

const STORM_PHASES = FORTNITE_STORM_PHASES;

export interface EngineCallbacks {
  onHudUpdate: (hud: MatchHudState) => void;
  onDamagePopup: (popup: DamagePopup) => void;
  onMatchEnd: (summary: MatchSummary) => void;
  onQuestEvent: (metric: 'eliminations' | 'builds' | 'chests' | 'poi_visit', poiId?: string) => void;
  onChestOpened?: (goldBoomDrop: GoldBoomDropEvent | null) => void;
  onBossMidgardKill?: () => void;
  onShotgunElim?: () => void;
  onToggleMap: () => void;
  onToggleVoiceWheel: () => void;
  onToggleEmoteWheel?: () => void;
  onVoicePttChange: (held: boolean) => void;
}

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private mode: GameMode;
  private buildEnabled: boolean;
  private roomCode: string | null;
  private saveData: PlayerSaveData;
  private party: PartyMember[];

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;
  private frameId = 0;
  private timer = new THREE.Timer();
  private hudThrottle = 0;
  private settings: GameSettings;

  // World
  private mapRoot: THREE.Group | null = null;
  private mapReady = false;
  private mapLoadingProgress = 12;
  private mapLoadingLabel = 'Preparando terreno da Ilha Royale...';
  private streamThrottle = 0;
  private templePos = { x: 210, z: -260 };
  private templeGroup: THREE.Group | null = null;
  private templeFallback: THREE.Group | null = null;
  private templeGlbFailed = false;
  private templeLoading = false;
  private amphorasLoaded = false;
  private amphorasFailed = false;
  private amphorasLoading = false;
  private greekAmphoras: Array<{
    mesh: THREE.Object3D;
    glbMesh: THREE.Object3D | null;
    x: number;
    y: number;
    z: number;
    hp: number;
    broken: boolean;
  }> = [];
  private houseSlots: Array<{
    x: number;
    z: number;
    rotY: number;
    glbObj: THREE.Object3D | null;
    fallback: THREE.Group | null;
    loading: boolean;
    failed: boolean;
  }> = [];
  private treeSlots: Array<{
    x: number;
    z: number;
    kind: 'leaf' | 'fantasy' | 'mushroom';
    scale: number;
    rotY: number;
    obj: THREE.Object3D | null;
    fallback: THREE.Group | null;
    loading: boolean;
    failed: boolean;
  }> = [];
  private grassGroup: THREE.Group | null = null;
  private grassLoaded = false;
  private grassFailed = false;
  private grassLoading = false;
  private worldRes!: WorldBuildResult;
  private colliders: ColliderBox[] = [];
  private walkableSurfaces: WalkableSurface[] = [];
  private doors: DoorNode[] = [];
  private doorColliderSet = new Set<ColliderBox>();
  private harvestNodes: HarvestNode[] = [];
  private chests: ChestNode[] = [];
  private thermalVents: ThermalVent[] = [];
  private animatedParts!: WorldBuildResult['animatedParts'];
  private stormMesh!: THREE.Mesh;
  private busMesh!: THREE.Group;
  private ambientLight!: THREE.AmbientLight;
  private hemiLight!: THREE.HemisphereLight;

  // Building system
  private buildMaterials: Record<MaterialType, THREE.MeshStandardMaterial>;
  private buildGeos: Record<BuildPieceType, THREE.BufferGeometry>;
  private builtPieces: BuiltPiece[] = [];
  private ghostMesh!: THREE.Mesh;
  private ghostValidMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private ghostInvalidMat = new THREE.MeshBasicMaterial({
    color: '#EF4444',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Player state
  private playerRig!: CharacterRig;
  private phase: 'bus' | 'skydive' | 'combat' | 'ended' = 'bus';
  private initialPhase: 'bus' | 'combat' = 'bus';
  private px = -840;
  private py = 205;
  private pz = -660;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private camYaw = -Math.PI * 0.72;
  private camPitch = 0.14;
  private currentFov = 75;
  private jumpBob = 0;
  private hp = 100;
  private shield = 25;
  private stamina = 100;
  private maxStamina = 100;
  private sprintExhausted = false;
  private fallPeakY = 0;
  private wasAirborne = false;
  private crosshairSpread = 12;
  private ammoReserve = 60;
  private materials: Record<MaterialType, number> = { wood: 80, stone: 30, metal: 10 };
  private selectedMaterial: MaterialType = 'wood';
  private buildMode = false;
  private selectedBuildPiece: BuildPieceType = 'wall';
  private buildRotIndex = 0;
  // Ninguém começa com arma! Apenas Picareta básica (-1)
  private inventory: (InventoryItem | null)[] = [null, null, null, null, null];
  private activeSlot = -1;
  private fireCooldown = 0;
  private pickaxeSwing = 0;
  private pickupAnimTimer = 0;
  private chestOpenAnimTimer = 0;
  private slidingTimer = 0;
  private crouchToggled = false;
  private isSwimming = false;
  private smileTimer = 0;
  private isReloading = false;
  private reloadElapsed = 0;
  private isUsingHeal = false;
  private healElapsed = 0;
  private gliderOpen = false;
  private emoteTimer = 0;
  private activeEmoteAnim: EmoteAnimType = 'dance';
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private liveFps = 60;
  private lastRenderTimeMs = 0;
  private stridePhase = 0;
  private prevStepCycle = 0;
  private landSquashTimer = 0;
  private resolvedGraphics = resolveGraphicsConfig({}, 1, false);
  private teamRumbleState: TeamRumbleState | null = null;
  private playerRespawnTimer = 0;
  private remotePlayers = new Map<string, { snap: RemotePlayerSnapshot; rig: CharacterRig }>();
  private autoPerfTier: 0 | 1 | 2 = 0;
  private shadowFrameTick = 0;
  private eliminations = 0;
  private damageDealt = 0;
  private structuresBuilt = 0;
  private hitMarkerAt = 0;
  private critMarkerAt = 0;
  private lastDamageNote: { amount: number; at: number } | null = null;
  private elimBanner: { victim: string; xp: number; at: number } | null = null;
  private pickupNotice: { label: string; rarity: Rarity; at: number } | null = null;
  private lastPickupSlot: number | null = null;
  private lastPickupAt = 0;
  private statusBanner: string | null = 'Toque em PULAR DO ÔNIBUS ou pressione ESPAÇO!';
  private statusBannerTimer = 6;
  private matchElapsed = 0;
  private visitedPois = new Set<string>();

  // Boss Midgärd & 3 Silver Soldiers
  private bossRig!: CharacterRig & { swordGroup: THREE.Group };
  private boss = {
    x: BOSS_MIDGARD_SPAWN.x,
    y: 4,
    z: BOSS_MIDGARD_SPAWN.z,
    vy: 0,
    yaw: 0.4,
    hp: 1000,
    maxHp: 1000,
    alive: true,
    active: false, // Passivo até levar o primeiro tiro!
    respawnTimer: 0,
    attackCooldown: 1.4,
    attackCycle: 0,
    leaping: false,
    leapDamaged: false,
    swingTimer: 0,
  };
  private bossShockwaves: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; hitPlayer: boolean }> = [];
  private silverSoldiers: Array<{
    id: string;
    rig: CharacterRig;
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    alive: boolean;
    attackCd: number;
  }> = [];

  // Boss Rei Britânico at Bastião Nordeste + 4 Royal Guards
  private kingBossRig!: CharacterRig & { swordGroup: THREE.Group };
  private kingBoss = {
    x: BOSS_KING_SPAWN.x,
    y: 4,
    z: BOSS_KING_SPAWN.z,
    yaw: 0,
    hp: 2000,
    maxHp: 2000,
    alive: true,
    active: false,
    respawnTimer: 0,
    attackCooldown: 1.5,
    attackCycle: 0,
    swingTimer: 0,
    healedOnce: false,
  };
  private kingShockwaves: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; hitPlayer: boolean }> = [];
  private royalGuards: Array<{
    id: string;
    rig: CharacterRig;
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    alive: boolean;
    attackCd: number;
  }> = [];

  // Bus state
  private busStart = new THREE.Vector3(-840, 205, -660);
  private busEnd = new THREE.Vector3(840, 205, 660);
  private busProgress = 0;
  private busDuration = 32;
  private busSmokeCooldown = 0;
  private busMotorCooldown = 0;

  // Storm state
  private stormPhase = 0;
  private stormTimer = STORM_PHASES[0].waitTime;
  private stormShrinking = false;
  private stormCenter = { x: 0, z: 0 };
  private stormRadius = 1050;
  private stormStartRadius = 1050;
  private stormStartCenter = { x: 0, z: 0 };
  private nextStormCenter = { x: 30, z: -30 };
  private nextStormRadius = STORM_PHASES[0].targetRadius;
  private stormDamageTick = 0;
  private mapPing: { x: number; z: number } | null = null;
  private pingBeam: THREE.Mesh;

  // Season 1 NPCs & Winter Event Atmosphere
  private npcs: Array<{
    def: NpcDefinition;
    rig: CharacterRig;
    bubble: THREE.Sprite;
    baseBubbleY: number;
    x: number;
    y: number;
    z: number;
  }> = [];
  private activeNpcDialogue: NpcDialogueState | null = null;
  private acceptedNpcQuestIds = new Set<string>();
  private snowPoints: THREE.Points | null = null;
  private xmasLights: THREE.Mesh[] = [];
  private winterEventActive = isWinterEventActive();

  // Combatants & Pool
  private bots: BotActor[] = [];
  private rigPool: CharacterRig[] = [];
  private projectiles: Projectile[] = [];
  private explosions: ExplosionFx[] = [];
  private lootPickups: LootPickup[] = [];
  private killFeed: KillFeedEntry[] = [];
  private botSkirmishTimer = 0;
  private keyLight!: THREE.DirectionalLight;
  private recoilKick = 0;
  private dustPoints!: THREE.Points;
  private dustBaseOffsets: Float32Array = new Float32Array(0);

  private vehicles: VehicleActor[] = [];
  private activeVehicle: VehicleActor | null = null;
  private drifting = false;
  private driftCharge = 0;
  private driftSoundCooldown = 0;
  private tireSmokeCooldown = 0;
  private timeOfDay: TimeOfDay = 'noon';
  private nightMode = false;
  private manualTimeOfDay = false;
  private chestHumCooldown = 0;
  private engineSoundCooldown = 0;
  private exhaustSmokeCooldown = 0;

  // Input state (Keyboard + Mouse + Mobile Touch!)
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchVehicleThrottle = 0;
  private touchFireDown = false;
  private touchAdsActive = false;
  private touchSprintActive = false;
  private touchCrouchActive = false;
  private touchDriftHeld = false;
  private touchReviveHeld = false;
  private pointerLocked = false;
  private pausedOverlayOpen = false;

  // Event handlers
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onResizeBound: () => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;

  constructor(
    container: HTMLElement,
    mode: GameMode,
    saveData: PlayerSaveData,
    party: PartyMember[],
    callbacks: EngineCallbacks,
    options?: {
      buildEnabled?: boolean;
      roomCode?: string | null;
      settings?: GameSettings;
      initialPhase?: 'bus' | 'combat';
    }
  ) {
    this.container = container;
    this.mode = mode;
    this.buildEnabled = options?.buildEnabled ?? true;
    this.roomCode = options?.roomCode ?? null;
    this.initialPhase = options?.initialPhase ?? 'bus';
    this.saveData = saveData;
    this.settings = options?.settings ?? saveData.settings ?? {
      adsSensitivity: 1.0,
      cameraSensitivity: 1.0,
      buildSensitivity: 1.0,
      graphicsQuality: 'high',
      musicVolume: 0.7,
      sfxVolume: 0.85,
      voiceVolume: 0.9,
    };
    this.party = party;
    this.callbacks = callbacks;

    this.timer.connect(document);
    this.isSoftwareGl = detectSoftwareWebGL();
    this.resolvedGraphics = resolveGraphicsConfig(
      this.settings,
      window.devicePixelRatio || 1,
      this.isSoftwareGl
    );
    if (this.mode === 'team_rumble') {
      this.teamRumbleState = createTeamRumbleState(
        this.settings.teamRumbleScoreLimit ?? 50,
        480,
        'blue'
      );
      this.stormCenter = { x: 0, z: -220 };
      this.nextStormCenter = { x: 0, z: -220 };
      this.stormRadius = 560;
      this.nextStormRadius = 320;
    }
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.resolvedGraphics.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#38BDF8');
    this.scene.fog = new THREE.FogExp2('#93C5FD', 0.0002);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(75, w / h, 0.2, 4800);

    this.ambientLight = new THREE.AmbientLight('#F8FAFC', 0.34);
    this.scene.add(this.ambientLight);

    const hemi = new THREE.HemisphereLight('#BAE6FD', '#15803D', 0.85);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#FFFBEB', 1.65);
    this.keyLight.position.set(120, 220, 90);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    const d = 115;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 450;
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.03;
    this.keyLight.shadow.radius = 2.5;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.buildMaterials = {
      wood: createStylizedMaterial('#FFFFFF', {
        map: createProceduralBuildTexture('wood', maxAniso),
        side: THREE.DoubleSide,
        roughness: 0.72,
      }),
      stone: createStylizedMaterial('#FFFFFF', {
        map: createProceduralBuildTexture('stone', maxAniso),
        side: THREE.DoubleSide,
        roughness: 0.85,
      }),
      metal: createStylizedMaterial('#FFFFFF', {
        map: createProceduralBuildTexture('metal', maxAniso),
        side: THREE.DoubleSide,
        roughness: 0.25,
        metalness: 0.72,
      }),
    };

    const rampGeo = new THREE.BoxGeometry(BUILD_GRID, 0.28, Math.hypot(BUILD_GRID, BUILD_HEIGHT));
    rampGeo.rotateX(-Math.atan2(BUILD_HEIGHT, BUILD_GRID));
    rampGeo.translate(0, BUILD_HEIGHT / 2, 0);

    const floorGeo = new THREE.BoxGeometry(BUILD_GRID, 0.25, BUILD_GRID);
    const wallGeo = new THREE.BoxGeometry(BUILD_GRID, BUILD_HEIGHT, 0.28);
    wallGeo.translate(0, BUILD_HEIGHT / 2, 0);

    const roofGeo = new THREE.ConeGeometry(BUILD_GRID * 0.72, BUILD_HEIGHT * 0.72, 4);
    roofGeo.rotateY(Math.PI / 4);
    roofGeo.translate(0, BUILD_HEIGHT * 0.36, 0);

    this.buildGeos = { wall: wallGeo, floor: floorGeo, ramp: rampGeo, roof: roofGeo };

    this.ghostMesh = new THREE.Mesh(this.buildGeos.wall, this.ghostValidMat);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    const waterMesh = buildOceanWaterMesh();
    this.scene.add(waterMesh);
    const worldRes = buildWorldAtmosphere(this.scene);
    this.worldRes = worldRes;
    this.colliders = worldRes.colliders;
    this.walkableSurfaces = worldRes.walkableSurfaces;
    this.doors = worldRes.doors;
    this.harvestNodes = worldRes.harvestNodes;
    this.chests = worldRes.chests;
    this.thermalVents = worldRes.thermalVents;
    this.animatedParts = worldRes.animatedParts;

    const stormGeo = new THREE.CylinderGeometry(1, 1, 320, 44, 1, true);
    const stormMat = new THREE.MeshBasicMaterial({
      color: '#9333EA',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.stormMesh = new THREE.Mesh(stormGeo, stormMat);
    this.stormMesh.position.set(0, 120, 0);
    this.stormMesh.scale.set(this.stormRadius, 1, this.stormRadius);
    this.scene.add(this.stormMesh);

    this.pingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 220, 10),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.55, depthWrite: false })
    );
    this.pingBeam.visible = false;
    this.scene.add(this.pingBeam);

    this.busMesh = createBattleBus();
    this.busMesh.position.copy(this.busStart);
    this.busMesh.lookAt(this.busEnd);
    this.scene.add(this.busMesh);

    this.acceptedNpcQuestIds = new Set(saveData.npcQuestsAccepted ?? []);
    const resolvedPlayerSkin = resolveMatchSkinId(saveData.equippedSkin);
    if (saveData.equippedSkin === 'default') {
      const skinMeta = getCosmetic(resolvedPlayerSkin);
      this.statusBanner = `Skin Default Sorteada: ${skinMeta.name}! Pule do ônibus!`;
      this.statusBannerTimer = 5.5;
    }

    this.playerRig = createCartoonCharacter(
      resolvedPlayerSkin,
      saveData.equippedPickaxe,
      saveData.equippedGlider,
      {
        backBlingId: saveData.equippedBackBling,
        wrapId: saveData.equippedWrap,
      }
    );
    this.playerRig.root.visible = false;
    this.scene.add(this.playerRig.root);
    this.updateWeaponVisibility();
    this.applyTimeOfDay('noon');

    this.initMidgardBoss();
    this.initKingBoss();
    this.initCombatants();
    this.initRigPool();
    this.initAmbientDust();
    this.applyGraphicsQuality(this.settings.graphicsQuality);

    if (!isGlbMapReady()) {
      this.statusBanner = 'Carregando Mapa 3D Royale...';
      this.statusBannerTimer = 15;
    }

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => this.handleMouseUp(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onPointerLockChangeBound = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.pointerLocked) {
        this.mouseDownLeft = false;
        this.mouseDownRight = false;
      }
      this.emitHud();
    };
    this.onResizeBound = () => this.handleResize();
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.statusBanner = 'Recuperando gráficos...';
      this.statusBannerTimer = 6;
      this.emitHud();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.initGlbMap();

    this.emitHud();
    this.tick();
  }

  private getTargetPixelRatio(): number {
    return this.resolvedGraphics?.pixelRatio ?? resolveMapRendererPixelRatio(window.devicePixelRatio, this.isSoftwareGl);
  }

  private initGlbMap() {
    this.mapLoadingProgress = 25;
    this.mapLoadingLabel = 'Carregando ilha 3D principal...';
    this.emitHud();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    loadBattleRoyaleGlbMap(maxAniso)
      .then((loaded) => {
        if (this.disposed) return;
        this.mapLoadingProgress = 65;
        this.mapLoadingLabel = 'Posicionando estruturas e baús...';
        this.emitHud();
        this.attachGlbMap(loaded.mapRoot);
      })
      .catch((err) => {
        console.error('[Terrain] Falha ao gerar o mapa procedural:', err);
        if (this.disposed) return;
        this.mapLoadingProgress = 100;
        this.mapLoadingLabel = 'Mapa pronto em modo de segurança.';
        this.mapReady = true;
        this.statusBanner = 'Mapa carregado em modo de segurança.';
        this.statusBannerTimer = 8;
        this.emitHud();
      });
  }

  private attachGlbMap(mapRoot: THREE.Group) {
    if (this.disposed || this.mapReady) return;
    applyFullQualityMapRendering(mapRoot, this.renderer.capabilities.getMaxAnisotropy());
    this.mapRoot = mapRoot;
    this.scene.add(mapRoot);

    populateGlbWorldProps(this.scene, this.worldRes);
    this.worldRes.doors.forEach((d) => this.doorColliderSet.add(d.collider));

    // Spawn 3 Driveable Vehicles snapped onto walkable dry ground
    this.worldRes.vehicleSpawns.forEach((vs) => {
      const rig = createVehicleMesh(vs.kind);
      const vy = groundHeightAt(vs.x, vs.z);
      rig.root.position.set(vs.x, vy, vs.z);
      rig.root.rotation.y = vs.yaw;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: vs.id,
        kind: vs.kind,
        name: vs.name,
        rig,
        x: vs.x,
        y: vy,
        z: vs.z,
        yaw: vs.yaw,
        speed: 0,
        steer: 0,
        hp: vs.maxHp,
        maxHp: vs.maxHp,
        destroyed: false,
        headlightsOn: false,
        doorAnim: 0,
      });
    });

    // Snap Boss Midgärd to dry terrain near Costa Oeste
    const midSpot = findNearestDryLand(BOSS_MIDGARD_SPAWN.x, BOSS_MIDGARD_SPAWN.z, 2.0, 0.55);
    this.boss.x = midSpot.x;
    this.boss.y = midSpot.y;
    this.boss.z = midSpot.z;
    this.bossRig.root.position.set(this.boss.x, this.boss.y, this.boss.z);

    // Snap Boss Rei Britânico to dry terrain near Bastião Nordeste
    const kingSpot = findNearestDryLand(BOSS_KING_SPAWN.x, BOSS_KING_SPAWN.z, 2.0, 0.55);
    this.kingBoss.x = kingSpot.x;
    this.kingBoss.y = kingSpot.y;
    this.kingBoss.z = kingSpot.z;
    this.kingBossRig.root.position.set(this.kingBoss.x, this.kingBoss.y, this.kingBoss.z);

    // Re-snap all enemy bots to verified dry land on the new GLB island
    for (const bot of this.bots) {
      if (bot.isAlly) continue;
      const spot = findNearestDryLand(bot.x, bot.z, 1.5, 0.65);
      bot.x = spot.x;
      bot.y = spot.y;
      bot.z = spot.z;
      bot.roamX = THREE.MathUtils.clamp(spot.x + (Math.random() - 0.5) * 110, -900, 900);
      bot.roamZ = THREE.MathUtils.clamp(spot.z + (Math.random() - 0.5) * 110, -900, 900);
    }

    this.spawnExtraGroundLoot();
    this.initSeasonNpcs();
    if (this.winterEventActive) {
      this.initWinterAtmosphere();
    }
    this.mapLoadingProgress = 88;
    this.mapLoadingLabel = 'Preparando streaming por proximidade...';
    this.initLazyWorldSlots();
    this.mapLoadingProgress = 100;
    this.mapLoadingLabel = 'Pronto!';
    this.mapReady = true;

    if (this.initialPhase === 'combat') {
      const startSpot = findNearestDryLand(0, -180, 0);
      this.phase = 'combat';
      this.px = startSpot.x;
      this.py = startSpot.y;
      this.pz = startSpot.z;
      this.pvx = 0;
      this.pvy = 0;
      this.pvz = 0;
      this.camYaw = 0;
      this.camPitch = 0.16;
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.busMesh.visible = false;
      this.statusBanner = null;
      this.statusBannerTimer = 0;
    } else if (this.saveData.equippedSkin === 'default') {
      const skinMeta = getCosmetic(resolveMatchSkinId(this.saveData.equippedSkin));
      this.statusBanner = `Skin Default Sorteada: ${skinMeta.name}! Pule do ônibus!`;
      this.statusBannerTimer = 5.5;
    } else {
      this.statusBanner = 'Toque em PULAR DO ÔNIBUS ou pressione ESPAÇO!';
      this.statusBannerTimer = 5.5;
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.emitHud();
  }

  // =========================================================================
  // MOBILE TOUCH CONTROL APIs (Called by MatchHud multitouch layer)
  // =========================================================================
  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public updateSettings(settings: GameSettings) {
    this.settings = { ...settings };
    this.applyGraphicsQuality(settings.graphicsQuality);
  }

  private applyGraphicsQuality(q: GraphicsQuality) {
    if (this.disposed) return;
    this.autoPerfTier = 0;
    this.resolvedGraphics = resolveGraphicsConfig(
      { ...this.settings, graphicsQuality: q },
      window.devicePixelRatio || 1,
      this.isSoftwareGl
    );
    const isPerfMode = Boolean(this.settings.performanceMode || q === 'performance');
    const effPixelRatio = isPerfMode
      ? Math.min(1.0, this.resolvedGraphics.pixelRatio)
      : this.resolvedGraphics.pixelRatio;
    this.renderer.setPixelRatio(effPixelRatio);
    const shadows = !this.isSoftwareGl && !isPerfMode && this.resolvedGraphics.shadowsEnabled;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.keyLight) {
      this.keyLight.castShadow = shadows;
      const sz = isPerfMode ? 512 : this.resolvedGraphics.shadowMapSize;
      if (this.keyLight.shadow.mapSize.x !== sz) {
        this.keyLight.shadow.mapSize.set(sz, sz);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
      const shadowDist = q === 'ultra' || q === 'high' || this.settings.enable4K ? 115 : 85;
      this.keyLight.shadow.camera.left = -shadowDist;
      this.keyLight.shadow.camera.right = shadowDist;
      this.keyLight.shadow.camera.top = shadowDist;
      this.keyLight.shadow.camera.bottom = -shadowDist;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }
    const allowParticles = !isPerfMode && this.resolvedGraphics.particlesEnabled;
    if (this.dustPoints) {
      this.dustPoints.visible = allowParticles;
    }
    if (this.snowPoints) {
      this.snowPoints.visible = allowParticles && this.winterEventActive;
    }
    if (this.animatedParts?.dustMotes) {
      this.animatedParts.dustMotes.visible = allowParticles;
    }
    if (this.animatedParts?.detailMeshes) {
      const lodOpt = isPerfMode
        ? 'short'
        : (this.settings.lodDistance ?? (q === 'low' ? 'short' : q === 'medium' ? 'medium' : 'far'));
      const factor = lodOpt === 'short' ? 0.35 : lodOpt === 'medium' ? 0.72 : 1.0;
      for (const obj of this.animatedParts.detailMeshes) {
        if (obj instanceof THREE.InstancedMesh) {
          if (typeof obj.userData.fullCount !== 'number') {
            obj.userData.fullCount = obj.count;
          }
          obj.count = Math.max(1, Math.round(obj.userData.fullCount * factor));
        }
      }
    }
    this.camera.far = isPerfMode ? 650 : 4800;
    this.camera.updateProjectionMatrix();
    this.handleResize();
  }

  private createGrayCube(width: number, height: number, depth: number): THREE.Group {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x808080 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.position.y = height * 0.5;
    group.add(mesh);
    return group;
  }

  private removeAndDispose(obj: THREE.Object3D | null | undefined) {
    if (!obj) return;
    this.scene.remove(obj);
    disposeObject3D(obj);
  }

  private applyLowTextureCap(root: THREE.Object3D, isPerfMode: boolean) {
    if (!isPerfMode && !this.isSoftwareGl) return;
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap]) {
          if (tex) {
            tex.anisotropy = 1;
            tex.needsUpdate = true;
          }
        }
      }
    });
  }

  private initLazyWorldSlots() {
    // 1. Templo Grego simple gray cube placeholder (real RAW GLB loads ONLY within 150m!)
    const ty = groundHeightAt(this.templePos.x, this.templePos.z);
    const fallbackTemple = this.createGrayCube(14, 9, 12);
    fallbackTemple.position.set(this.templePos.x, ty, this.templePos.z);
    this.scene.add(fallbackTemple);
    this.templeFallback = fallbackTemple;

    // Guaranteed loot inside Templo Grego
    this.spawnLootPickup('ar_67', this.templePos.x - 2, this.templePos.z - 2);
    this.spawnLootPickup('big_shield', this.templePos.x + 2, this.templePos.z + 1);
    this.spawnLootPickup('shotgun_epic', this.templePos.x, this.templePos.z - 4);

    // 2. Breakable Greek amphora slots around temple (10 slots, real RAW GLB lazy-loaded < 120m)
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const dist = 13 + (i % 2) * 3.5;
      const ax = this.templePos.x + Math.cos(ang) * dist;
      const az = this.templePos.z + Math.sin(ang) * dist;
      const ay = groundHeightAt(ax, az);
      const ampMesh = this.createGrayCube(0.6, 0.9, 0.6);
      ampMesh.position.set(ax, ay, az);
      this.scene.add(ampMesh);
      this.greekAmphoras.push({ mesh: ampMesh, glbMesh: null, x: ax, y: ay, z: az, hp: 35, broken: false });
    }

    // 3. 8 Standardized house slots across the island (ONLY 3 closest loaded/visible!)
    const houseCoords: Array<[number, number, number]> = [
      [18, -140, 0],
      [-55, -195, Math.PI * 0.25],
      [85, -210, -Math.PI * 0.4],
      [-140, -110, Math.PI * 0.5],
      [155, -90, Math.PI],
      [-90, 95, -Math.PI * 0.2],
      [95, 110, Math.PI * 0.75],
      [-210, -240, 0.3],
    ];
    houseCoords.forEach(([hx, hz, rotY], idx) => {
      const hy = groundHeightAt(hx, hz);
      const fallback = this.createGrayCube(7.5, 4.2, 6.5);
      fallback.position.set(hx, hy, hz);
      fallback.rotation.y = rotY;
      fallback.visible = false;
      this.scene.add(fallback);

      // Interactive openable DoorNode inside every standardized house
      const doorPivot = new THREE.Group();
      const doorLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2.5, 0.16),
        new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.75 })
      );
      doorLeaf.position.set(0.75, 1.25, 0);
      doorPivot.add(doorLeaf);
      const dCos = Math.cos(rotY);
      const dSin = Math.sin(rotY);
      const dx = hx + (-0.75 * dCos + 4.05 * dSin);
      const dz = hz + (0.75 * dSin + 4.05 * dCos);
      doorPivot.position.set(dx, hy + 0.35, dz);
      doorPivot.rotation.y = rotY;
      this.scene.add(doorPivot);
      const doorCol: ColliderBox = {
        minX: dx - 1.1,
        maxX: dx + 1.1,
        minY: hy,
        maxY: hy + 3.0,
        minZ: dz - 1.1,
        maxZ: dz + 1.1,
      };
      this.colliders.push(doorCol);
      this.doorColliderSet.add(doorCol);
      this.doors.push({
        id: `house_door_${idx}`,
        pivot: doorPivot,
        x: dx,
        y: hy + 1.5,
        z: dz,
        open: false,
        openProgress: 0,
        collider: doorCol,
      });

      // Loot inside each house
      this.spawnLootPickup(idx % 2 === 0 ? 'ar_rare' : 'shotgun_rare', hx - 1.4, hz);
      this.spawnLootPickup('mini_shield', hx + 1.5, hz - 1.2);

      this.houseSlots.push({ x: hx, z: hz, rotY, glbObj: null, fallback, loading: false, failed: false });
    });

    // 4. 30 Tree slots (lazy-loaded within 175m from official GitHub RAW URLs, capped by Performance Mode / software GL)
    const kinds: Array<'leaf' | 'fantasy' | 'mushroom'> = ['leaf', 'fantasy', 'mushroom'];
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2 + 0.2;
      const dist = 42 + (i % 5) * 48;
      const tx = Math.cos(ang) * dist;
      const tz = -180 + Math.sin(ang) * dist;
      const kind = kinds[i % kinds.length];
      this.treeSlots.push({
        x: tx,
        z: tz,
        kind,
        scale: 0.9 + (i % 4) * 0.16,
        rotY: (i * 1.17) % (Math.PI * 2),
        obj: null,
        fallback: null,
        loading: false,
        failed: false,
      });
    }

    // Immediate first proximity pass
    this.streamThrottle = 2;
  }

  private updateLazyWorldStreaming(dt: number) {
    if (!this.mapReady || this.disposed) return;
    this.streamThrottle += dt;
    if (this.streamThrottle < 1.2) return;
    this.streamThrottle = 0;

    const player = { x: this.px, z: this.pz };
    const isPerfMode = Boolean(this.settings.performanceMode || this.settings.graphicsQuality === 'performance');

    // A) Templo Grego (< 150m load, > 220m real unload from memory)
    if (shouldLoadTemple(player, this.templePos)) {
      if (this.templeGroup) {
        this.templeGroup.visible = true;
        if (this.templeFallback) this.templeFallback.visible = false;
      } else if (!this.templeGlbFailed && !this.templeLoading) {
        this.templeLoading = true;
        loadGlbAsset(WORLD_GLB_URLS.greekTemple)
          .then((gltf) => {
            if (this.disposed) return;
            const obj = instantiateGlbProp(gltf, 26, 'bottom');
            this.applyLowTextureCap(obj, isPerfMode);
            obj.position.set(this.templePos.x, groundHeightAt(this.templePos.x, this.templePos.z), this.templePos.z);
            this.scene.add(obj);
            this.templeGroup = obj;
            if (this.templeFallback) this.templeFallback.visible = false;
          })
          .catch(() => {
            // Failed RAW GLB: keep simple gray cube without crashing
            this.templeGlbFailed = true;
          })
          .finally(() => {
            this.templeLoading = false;
          });
      }
    } else if (shouldUnloadDistance(player, this.templePos, TEMPLE_UNLOAD_DIST)) {
      if (this.templeGroup) {
        this.removeAndDispose(this.templeGroup);
        this.templeGroup = null;
        unloadGlbAsset(WORLD_GLB_URLS.greekTemple);
      }
      if (this.templeFallback) this.templeFallback.visible = true;
    }

    // B) Greek Amphoras (< 120m load, > 180m real unload from memory)
    if (shouldUnloadDistance(player, this.templePos, AMPHORA_UNLOAD_DIST)) {
      let hadGlb = false;
      for (const a of this.greekAmphoras) {
        a.mesh.visible = false;
        if (a.glbMesh) {
          this.removeAndDispose(a.glbMesh);
          a.glbMesh = null;
          hadGlb = true;
        }
      }
      if (hadGlb) {
        this.amphorasLoaded = false;
        unloadGlbAsset(WORLD_GLB_URLS.greekAmphoras);
      }
    } else if (Math.hypot(player.x - this.templePos.x, player.z - this.templePos.z) <= AMPHORA_LOAD_DIST) {
      for (const a of this.greekAmphoras) {
        if (!a.broken) {
          if (a.glbMesh) a.glbMesh.visible = true;
          else a.mesh.visible = true;
        }
      }
      if (!this.amphorasLoaded && !this.amphorasFailed && !this.amphorasLoading) {
        this.amphorasLoading = true;
        loadGlbAsset(WORLD_GLB_URLS.greekAmphoras)
          .then((gltf) => {
            if (this.disposed) return;
            this.amphorasLoaded = true;
            for (const a of this.greekAmphoras) {
              if (a.broken) continue;
              const obj = instantiateGlbProp(gltf, 1.3, 'bottom');
              this.applyLowTextureCap(obj, isPerfMode);
              obj.position.set(a.x, a.y, a.z);
              this.scene.add(obj);
              a.glbMesh = obj;
              a.mesh.visible = false;
            }
          })
          .catch(() => {
            this.amphorasFailed = true;
          })
          .finally(() => {
            this.amphorasLoading = false;
          });
      }
    }

    // C) Standardized Houses: ONLY the 3 closest within 165m loaded; distant unloaded from memory
    const activeHouses = new Set(
      selectNearestIndices(player, this.houseSlots, MAX_VISIBLE_HOUSES, HOUSE_LOAD_DIST)
    );
    let anyHouseGlbMounted = false;
    this.houseSlots.forEach((slot, idx) => {
      const want = activeHouses.has(idx);
      if (want) {
        if (slot.glbObj) {
          slot.glbObj.visible = true;
          if (slot.fallback) slot.fallback.visible = false;
          anyHouseGlbMounted = true;
        } else if (slot.fallback) {
          slot.fallback.visible = true;
          if (!slot.loading && !slot.failed) {
            slot.loading = true;
            loadGlbAsset(WORLD_GLB_URLS.house)
              .then((gltf) => {
                if (this.disposed) return;
                const obj = instantiateGlbProp(gltf, 10.5, 'bottom');
                this.applyLowTextureCap(obj, isPerfMode);
                obj.position.set(slot.x, groundHeightAt(slot.x, slot.z), slot.z);
                obj.rotation.y = slot.rotY;
                this.scene.add(obj);
                slot.glbObj = obj;
                if (slot.fallback) slot.fallback.visible = false;
              })
              .catch(() => {
                slot.failed = true;
              })
              .finally(() => {
                slot.loading = false;
              });
          }
        }
      } else {
        if (slot.glbObj && (shouldUnloadDistance(player, slot, HOUSE_UNLOAD_DIST) || !want)) {
          this.removeAndDispose(slot.glbObj);
          slot.glbObj = null;
        }
        if (slot.fallback) slot.fallback.visible = false;
      }
    });
    if (!anyHouseGlbMounted && this.houseSlots.every((h) => !h.loading && !h.glbObj)) {
      unloadGlbAsset(WORLD_GLB_URLS.house);
    }

    // D) Trees: strictly capped at 30 (12 perf / 8 software GL); distant unloaded from memory
    const maxTrees = getMaxVisibleTrees(isPerfMode, this.isSoftwareGl);
    const activeTrees = new Set(selectNearestIndices(player, this.treeSlots, maxTrees, TREE_LOAD_DIST));
    const mountedTreeKinds = new Set<'leaf' | 'fantasy' | 'mushroom'>();
    this.treeSlots.forEach((slot, idx) => {
      const want = activeTrees.has(idx);
      if (want) {
        if (slot.obj) {
          slot.obj.visible = true;
          mountedTreeKinds.add(slot.kind);
          if (slot.fallback) slot.fallback.visible = false;
        } else if (!slot.loading) {
          if (slot.failed) {
            if (!slot.fallback) {
              const cube = this.createGrayCube(1.4 * slot.scale, 3.6 * slot.scale, 1.4 * slot.scale);
              cube.position.set(slot.x, groundHeightAt(slot.x, slot.z), slot.z);
              this.scene.add(cube);
              slot.fallback = cube;
            }
            slot.fallback.visible = true;
            return;
          }
          slot.loading = true;
          if (!slot.fallback) {
            const cube = this.createGrayCube(1.4 * slot.scale, 3.6 * slot.scale, 1.4 * slot.scale);
            cube.position.set(slot.x, groundHeightAt(slot.x, slot.z), slot.z);
            this.scene.add(cube);
            slot.fallback = cube;
          }
          slot.fallback.visible = true;
          const url =
            slot.kind === 'leaf'
              ? WORLD_GLB_URLS.leafTree
              : slot.kind === 'fantasy'
                ? WORLD_GLB_URLS.fantasyTree
                : WORLD_GLB_URLS.mushroomTree;
          loadGlbAsset(url)
            .then((gltf) => {
              if (this.disposed) return;
              const obj = instantiateGlbProp(gltf, 7.5 * slot.scale, 'bottom');
              this.applyLowTextureCap(obj, isPerfMode);
              obj.position.set(slot.x, groundHeightAt(slot.x, slot.z), slot.z);
              obj.rotation.y = slot.rotY;
              this.scene.add(obj);
              slot.obj = obj;
              if (slot.fallback) slot.fallback.visible = false;
            })
            .catch(() => {
              slot.failed = true;
            })
            .finally(() => {
              slot.loading = false;
            });
        }
      } else if (shouldUnloadDistance(player, slot, TREE_UNLOAD_DIST)) {
        if (slot.obj) {
          this.removeAndDispose(slot.obj);
          slot.obj = null;
        }
        if (slot.fallback) slot.fallback.visible = false;
      } else {
        if (slot.obj) mountedTreeKinds.add(slot.kind);
      }
    });
    const treeUrlMap: Record<'leaf' | 'fantasy' | 'mushroom', string> = {
      leaf: WORLD_GLB_URLS.leafTree,
      fantasy: WORLD_GLB_URLS.fantasyTree,
      mushroom: WORLD_GLB_URLS.mushroomTree,
    };
    for (const kind of ['leaf', 'fantasy', 'mushroom'] as const) {
      if (!mountedTreeKinds.has(kind) && this.treeSlots.every((t) => t.kind !== kind || (!t.loading && !t.obj))) {
        unloadGlbAsset(treeUrlMap[kind]);
      }
    }

    // E) Grass: 1 single cached GLB model instanced up to 200 (40 perf / 0 software GL)
    const maxGrass = getMaxVisibleGrass(isPerfMode, this.isSoftwareGl);
    if (maxGrass <= 0) {
      if (this.grassGroup) {
        this.removeAndDispose(this.grassGroup);
        this.grassGroup = null;
        this.grassLoaded = false;
        unloadGlbAsset(WORLD_GLB_URLS.realisticGrass);
      }
      return;
    }
    const grassAnchor = { x: this.px, z: this.pz };
    if (this.grassGroup) {
      const distMoved = Math.hypot(
        this.px - this.grassGroup.position.x,
        this.pz - this.grassGroup.position.z
      );
      if (distMoved <= GRASS_LOAD_DIST) {
        this.grassGroup.visible = true;
      } else if (distMoved > GRASS_UNLOAD_DIST) {
        this.removeAndDispose(this.grassGroup);
        this.grassGroup = null;
        this.grassLoaded = false;
        unloadGlbAsset(WORLD_GLB_URLS.realisticGrass);
      }
    } else if (!this.grassLoaded && !this.grassFailed && !this.grassLoading) {
      this.grassLoading = true;
      loadGlbAsset(WORLD_GLB_URLS.realisticGrass)
        .then((gltf) => {
          if (this.disposed) return;
          let srcMesh: THREE.Mesh | null = null;
          gltf.scene.traverse((child) => {
            if (!srcMesh && (child as THREE.Mesh).isMesh) {
              srcMesh = child as THREE.Mesh;
            }
          });
          if (!srcMesh) {
            this.grassFailed = true;
            return;
          }
          const baseMesh = srcMesh as THREE.Mesh;
          const geo = baseMesh.geometry.clone();
          const rawMat = Array.isArray(baseMesh.material) ? baseMesh.material[0] : baseMesh.material;
          const mat = rawMat.clone();
          if (isPerfMode || this.isSoftwareGl) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std.map) std.map.anisotropy = 1;
          }
          const box = new THREE.Box3().setFromBufferAttribute(geo.attributes.position as THREE.BufferAttribute);
          const height = Math.max(0.01, box.max.y - box.min.y);
          const normScale = 1.35 / height;
          const yOffset = -box.min.y * normScale;

          const count = Math.min(maxGrass, 200);
          const instanced = new THREE.InstancedMesh(geo, mat, count);
          instanced.castShadow = false;
          instanced.receiveShadow = false;
          const dummy = new THREE.Object3D();
          const tint = new THREE.Color();
          const snowMatTint = new THREE.Color('#E2F1FF');
          for (let i = 0; i < count; i++) {
            const ang = (i * 2.39996) % (Math.PI * 2);
            const r = 6 + Math.sqrt(i / count) * 58;
            const gx = Math.cos(ang) * r;
            const gz = Math.sin(ang) * r;
            const wx = grassAnchor.x + gx;
            const wz = grassAnchor.z + gz;
            dummy.position.set(gx, groundHeightAt(wx, wz) + yOffset, gz);
            dummy.rotation.set(0, ang, 0);
            dummy.scale.setScalar(normScale);
            dummy.updateMatrix();
            instanced.setMatrixAt(i, dummy.matrix);
            const terrain = sampleProceduralTerrain(wx, wz);
            if (terrain.biome === 'snow') {
              tint.copy(snowMatTint);
            } else {
              tint.setHex(0xffffff);
            }
            instanced.setColorAt(i, tint);
          }
          instanced.instanceMatrix.needsUpdate = true;
          if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;

          const group = new THREE.Group();
          group.position.set(grassAnchor.x, 0, grassAnchor.z);
          group.add(instanced);
          this.scene.add(group);
          this.grassGroup = group;
          this.grassLoaded = true;
        })
        .catch(() => {
          this.grassFailed = true;
        })
        .finally(() => {
          this.grassLoading = false;
        });
    }
  }

  public applyLookDelta(dx: number, dy: number) {
    if (this.pausedOverlayOpen || this.phase === 'ended') return;
    const isAds = this.mouseDownRight || this.touchAdsActive;
    const mult = this.buildMode
      ? this.settings.buildSensitivity
      : isAds
        ? this.settings.adsSensitivity
        : this.settings.cameraSensitivity;
    const base = isAds && !this.buildMode ? 0.0024 : 0.0042;
    const sens = base * Math.max(0.1, mult);
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.75, 1.15);
  }

  public setTouchFire(down: boolean) {
    soundEngine.unlock();
    this.touchFireDown = down;
    if (down && this.phase === 'combat') {
      if (this.buildMode) {
        this.placeCurrentBuildPiece();
      } else if (this.activeSlot === -1) {
        this.swingPickaxe();
      } else {
        this.tryFireOrUseSlot();
      }
    }
  }

  public toggleTouchADS() {
    this.touchAdsActive = !this.touchAdsActive;
    this.emitHud();
  }

  public toggleSprint() {
    this.touchSprintActive = !this.touchSprintActive;
    soundEngine.playClick();
    this.emitHud();
  }

  public toggleCrouch() {
    this.crouchToggled = !this.crouchToggled;
    this.touchCrouchActive = this.crouchToggled;
    soundEngine.playClick();
  }

  public triggerJumpOrGlider() {
    soundEngine.unlock();
    if (this.pausedOverlayOpen || this.phase === 'ended') return;
    if (this.phase === 'bus') {
      this.jumpFromBus();
      return;
    }
    if (this.phase === 'skydive') {
      const groundY = groundHeightAt(this.px, this.pz);
      if (this.py - groundY > 18) {
        this.gliderOpen = !this.gliderOpen;
        this.playerRig.gliderGroup.visible = this.gliderOpen;
        this.emitHud();
      }
      return;
    }
    if (this.phase === 'combat' && !this.activeVehicle) {
      const terrainY = Math.max(-0.4, groundHeightAt(this.px, this.pz));
      const floorY = Math.max(terrainY, this.getWalkableFloorHeight(this.px, this.pz, this.py));
      if (this.py <= floorY + 0.18 && this.pvy <= 0.15) {
        this.pvy = 6.2;
      }
    }
  }

  public setTouchVehicleThrottle(t: number) {
    this.touchVehicleThrottle = THREE.MathUtils.clamp(t, -1, 1);
  }

  public setDriftHeld(held: boolean) {
    this.touchDriftHeld = held;
  }

  public setReviveHeld(held: boolean) {
    this.touchReviveHeld = held;
  }

  public honkVehicle() {
    if (!this.activeVehicle) return;
    soundEngine.unlock();
    soundEngine.playCarHorn(this.activeVehicle.kind);
  }

  public toggleHeadlights() {
    if (!this.activeVehicle) return;
    this.activeVehicle.headlightsOn = !this.activeVehicle.headlightsOn;
    this.applyVehicleHeadlights(this.activeVehicle);
    soundEngine.playClick();
    this.emitHud();
  }

  public toggleNightMode() {
    // Fixed to system time-of-day during matches
  }

  public cycleTimeOfDay() {
    // Fixed to system time-of-day during matches
  }

  private applyTimeOfDay(tod: TimeOfDay, showBanner = false) {
    this.timeOfDay = tod;
    this.nightMode = tod === 'night';

    const skyU = this.animatedParts?.skyUniforms;
    const lampMat = this.animatedParts?.lampBulbMat;
    const sunDiscMat = this.animatedParts?.sunDisc?.material as THREE.MeshBasicMaterial | undefined;

    if (tod === 'morning') {
      this.scene.background = new THREE.Color('#FDBA74');
      this.scene.fog = new THREE.FogExp2('#FED7AA', 0.00042);
      this.ambientLight.color.set('#FFFBEB');
      this.ambientLight.intensity = 0.36;
      this.hemiLight.color.set('#FEF3C7');
      this.hemiLight.groundColor.set('#3F6212');
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.set('#FDE68A');
      this.keyLight.intensity = 1.55;
      if (skyU) {
        skyU.uTopColor.value.set('#0284C7');
        skyU.uMidColor.value.set('#38BDF8');
        skyU.uHorizonColor.value.set('#FDE68A');
        skyU.uSunDir.value.set(0.82, 0.32, 0.35).normalize();
      }
      if (sunDiscMat) sunDiscMat.color.set('#FEF08A');
      if (lampMat) lampMat.emissiveIntensity = 0.35;
      if (this.animatedParts?.sunRays) this.animatedParts.sunRays.visible = true;
      if (showBanner) this.statusBanner = 'Horário: Manhã Dourada';
    } else if (tod === 'noon') {
      this.scene.background = new THREE.Color('#38BDF8');
      this.scene.fog = new THREE.FogExp2('#93C5FD', 0.0002);
      this.ambientLight.color.set('#F8FAFC');
      this.ambientLight.intensity = 0.30;
      this.hemiLight.color.set('#BAE6FD');
      this.hemiLight.groundColor.set('#166534');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#FFFBEB');
      this.keyLight.intensity = 1.52;
      if (skyU) {
        skyU.uTopColor.value.set('#0284C7');
        skyU.uMidColor.value.set('#00D4FF');
        skyU.uHorizonColor.value.set('#E0F7FA');
        skyU.uSunDir.value.set(0.45, 0.82, 0.35).normalize();
      }
      if (sunDiscMat) sunDiscMat.color.set('#FFFFFF');
      if (lampMat) lampMat.emissiveIntensity = 0.15;
      if (this.animatedParts?.sunRays) this.animatedParts.sunRays.visible = true;
      if (showBanner) this.statusBanner = 'Horário: Meio-Dia Branco Forte';
    } else if (tod === 'afternoon') {
      this.scene.background = new THREE.Color('#FB923C');
      this.scene.fog = new THREE.FogExp2('#FDBA74', 0.00045);
      this.ambientLight.color.set('#FFEDD5');
      this.ambientLight.intensity = 0.34;
      this.hemiLight.color.set('#FED7AA');
      this.hemiLight.groundColor.set('#7C2D12');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#FB923C');
      this.keyLight.intensity = 1.48;
      if (skyU) {
        skyU.uTopColor.value.set('#1E3A8A');
        skyU.uMidColor.value.set('#F97316');
        skyU.uHorizonColor.value.set('#FDBA74');
        skyU.uSunDir.value.set(-0.78, 0.28, -0.4).normalize();
      }
      if (sunDiscMat) sunDiscMat.color.set('#F97316');
      if (lampMat) lampMat.emissiveIntensity = 0.95;
      if (this.animatedParts?.sunRays) this.animatedParts.sunRays.visible = true;
      if (showBanner) this.statusBanner = 'Horário: Tarde Laranja';
    } else {
      this.scene.background = new THREE.Color('#071024');
      this.scene.fog = new THREE.FogExp2('#0F172A', 0.00082);
      this.ambientLight.color.set('#60A5FA');
      this.ambientLight.intensity = 0.24;
      this.hemiLight.color.set('#38BDF8');
      this.hemiLight.groundColor.set('#0A0A0A');
      this.hemiLight.intensity = 0.42;
      this.keyLight.color.set('#93C5FD');
      this.keyLight.intensity = 0.62;
      if (skyU) {
        skyU.uTopColor.value.set('#020617');
        skyU.uMidColor.value.set('#0F172A');
        skyU.uHorizonColor.value.set('#1E3A8A');
        skyU.uSunDir.value.set(-0.4, 0.55, -0.5).normalize();
      }
      if (sunDiscMat) sunDiscMat.color.set('#E2E8F0');
      if (lampMat) lampMat.emissiveIntensity = 2.4;
      if (this.animatedParts?.sunRays) this.animatedParts.sunRays.visible = false;
      if (this.activeVehicle && !this.activeVehicle.headlightsOn) {
        this.activeVehicle.headlightsOn = true;
        this.applyVehicleHeadlights(this.activeVehicle);
      }
      if (showBanner) this.statusBanner = 'Horário: Noite Neon e Postes Acesos!';
    }

    if (this.animatedParts?.sunDisc && skyU) {
      this.animatedParts.sunDisc.position.copy(skyU.uSunDir.value).multiplyScalar(2900);
    }
    if (showBanner) {
      this.statusBannerTimer = 2.4;
      soundEngine.playClick();
      this.emitHud();
    }
  }

  private applyVehicleHeadlights(veh: VehicleActor) {
    const on = veh.headlightsOn && !veh.destroyed;
    veh.rig.headlightSpots.forEach((sp) => {
      sp.intensity = on ? 6.5 : 0;
    });
    veh.rig.headlightLensMats.forEach((mat) => {
      mat.emissiveIntensity = on ? 1.8 : 0.25;
    });
  }

  public toggleBuildMode() {
    if (!this.buildEnabled || this.phase !== 'combat' || this.activeVehicle) return;
    this.buildMode = !this.buildMode;
    this.updateWeaponVisibility();
    soundEngine.playClick();
    this.emitHud();
  }

  public rotateBuildPiece() {
    if (!this.buildEnabled || !this.buildMode) return;
    this.buildRotIndex = (this.buildRotIndex + 1) % 4;
    soundEngine.playClick();
  }

  public triggerReload() {
    this.startReload();
    this.emitHud();
  }

  public triggerInteract() {
    this.tryInteract();
  }

  public closeNpcDialogue() {
    if (!this.activeNpcDialogue) return;
    this.activeNpcDialogue = null;
    this.emitHud();
  }

  public acceptNpcQuest(questId: string) {
    this.acceptedNpcQuestIds.add(questId);
    if (this.activeNpcDialogue && this.activeNpcDialogue.questId === questId) {
      this.activeNpcDialogue = { ...this.activeNpcDialogue, questAccepted: true };
    }
    soundEngine.playClick();
    this.emitHud();
  }

  public purchaseNpcItem(type: NpcDefinition['shopItemType']): boolean {
    if (type === 'heal_shield') {
      this.hp = 100;
      this.shield = 100;
      soundEngine.playHeal();
      this.pickupNotice = { label: 'Poção Completa (100/100)', rarity: 'epic', at: performance.now() };
    } else if (type === 'heal_hp') {
      this.hp = Math.min(100, this.hp + 60);
      soundEngine.playHeal();
      this.pickupNotice = { label: '+60 Vida Restaurada', rarity: 'rare', at: performance.now() };
    } else if (type === 'materials') {
      this.materials.wood = Math.min(999, this.materials.wood + 120);
      this.materials.stone = Math.min(999, this.materials.stone + 120);
      soundEngine.playPickup();
      this.pickupNotice = { label: '+120 Madeira & Pedra', rarity: 'uncommon', at: performance.now() };
    } else if (type === 'weapon_epic') {
      const spec = WEAPONS['ar_67'];
      if (!spec) return false;
      const emptyIdx = this.inventory.findIndex((s) => s === null);
      const targetIdx = emptyIdx !== -1 ? emptyIdx : Math.max(0, this.activeSlot);
      this.inventory[targetIdx] = {
        specId: 'ar_67',
        ammoInMag: spec.magSize,
        count: 1,
      };
      this.ammoReserve = Math.min(999, this.ammoReserve + 60);
      this.activeSlot = targetIdx;
      this.buildMode = false;
      this.updateWeaponVisibility();
      soundEngine.playPickup();
      this.pickupNotice = { label: spec.name, rarity: spec.rarity, at: performance.now() };
    } else {
      return false;
    }
    this.emitHud();
    return true;
  }

  private createNpcSpeechBubbleTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      // Bubble body
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(16, 18, 96, 68, 22);
      ctx.fill();
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(48, 84);
      ctx.lineTo(64, 110);
      ctx.lineTo(80, 84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cover seam inside bubble
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(46, 76, 36, 12);
      // Three dots
      ctx.fillStyle = '#0F172A';
      for (const dx of [40, 64, 88]) {
        ctx.beginPath();
        ctx.arc(dx, 52, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private initSeasonNpcs() {
    if (this.npcs.length > 0) return;
    const bubbleTex = this.createNpcSpeechBubbleTexture();
    const bubbleMat = new THREE.SpriteMaterial({
      map: bubbleTex,
      transparent: true,
      depthTest: true,
    });
    for (const def of SEASON_NPCS) {
      const spot = findNearestDryLand(def.x, def.z, 1.5, 0.7);
      const rig = createCartoonCharacter(def.skinId, 'pick_padrao', 'glider_padrao');
      rig.root.position.set(spot.x, spot.y, spot.z);
      rig.weaponGroup.visible = false;
      rig.pickaxeGroup.visible = false;
      rig.gliderGroup.visible = false;
      this.scene.add(rig.root);

      const bubble = new THREE.Sprite(bubbleMat);
      const baseBubbleY = spot.y + 3.25;
      bubble.position.set(spot.x, baseBubbleY, spot.z);
      bubble.scale.set(1.35, 1.35, 1);
      this.scene.add(bubble);

      this.npcs.push({
        def,
        rig,
        bubble,
        baseBubbleY,
        x: spot.x,
        y: spot.y,
        z: spot.z,
      });
    }
  }

  private initWinterAtmosphere() {
    if (this.snowPoints) return;

    // 1. Falling snow particle field following the player
    const count = this.isSoftwareGl ? 180 : 480;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 44;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#F0F9FF',
      size: 0.48,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    // 2. Frozen lake surface in SW snow region
    const lakeSpot = findNearestDryLand(-595, 525, 0, 1);
    const iceGeo = new THREE.CircleGeometry(58, 32);
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      emissive: '#38BDF8',
      emissiveIntensity: 0.14,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
    });
    const iceMesh = new THREE.Mesh(iceGeo, iceMat);
    iceMesh.rotation.x = -Math.PI / 2;
    iceMesh.position.set(-595, Math.max(WATER_LEVEL + 0.18, Math.min(lakeSpot.y, WATER_LEVEL + 0.4)), 525);
    this.scene.add(iceMesh);

    // 3. Decorated Christmas trees across snowy regions + Palácio Real plaza
    const treeCoords: Array<[number, number]> = [
      [-510, 440],
      [-590, 460],
      [-430, 520],
      [-640, 380],
      [-320, 360],
      [-260, 210],
      [-390, 140],
      [-520, 60],
      [-470, -140],
      [-320, -290],
      [-180, -390],
      [-70, -490],
      [90, -440],
      [38, -28],
      [-42, 42],
      [28, 72],
    ];
    const bulbColors = ['#EF4444', '#FACC15', '#38BDF8', '#22C55E'];
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.8 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.65 });
    const starMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#FACC15',
      emissiveIntensity: 1.4,
    });

    treeCoords.forEach(([tx, tz], tIdx) => {
      const spot = findNearestDryLand(tx, tz, 1.5, 0.7);
      const tree = new THREE.Group();
      tree.position.set(spot.x, spot.y, spot.z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 2.2, 7), trunkMat);
      trunk.position.y = 1.1;
      tree.add(trunk);

      const tiers: Array<[number, number, number]> = [
        [3.2, 3.2, 2.8],
        [2.4, 2.8, 4.9],
        [1.55, 2.4, 6.8],
      ];
      tiers.forEach(([r, h, y], tierIdx) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), leafMat);
        cone.position.y = y;
        tree.add(cone);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.58, h * 0.28, 8), snowCapMat);
        cap.position.y = y + h * 0.36;
        tree.add(cap);

        const bulbCount = tierIdx === 2 ? 3 : 4;
        for (let b = 0; b < bulbCount; b++) {
          const ang = (b / bulbCount) * Math.PI * 2 + tierIdx * 0.8 + tIdx * 0.4;
          const colorHex = bulbColors[(b + tierIdx + tIdx) % bulbColors.length];
          const bulbMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 1.2,
          });
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), bulbMat);
          bulb.position.set(Math.cos(ang) * (r * 0.78), y - h * 0.22, Math.sin(ang) * (r * 0.78));
          tree.add(bulb);
          this.xmasLights.push(bulb);
        }
      });

      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), starMat);
      star.position.y = 8.4;
      tree.add(star);

      this.scene.add(tree);
    });
  }

  private updateSeasonEnvironment(dt: number, elapsed: number) {
    // Animate NPC speech bubbles & face nearby player
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.bubble.position.y = npc.baseBubbleY + Math.sin(elapsed * 2.8 + i * 0.7) * 0.22;
      const dist = Math.hypot(this.px - npc.x, this.pz - npc.z);
      if (dist < 18) {
        npc.rig.root.rotation.y = Math.atan2(this.px - npc.x, this.pz - npc.z);
      }
    }

    // Drift falling snow particles around the player
    if (this.snowPoints) {
      this.snowPoints.position.set(this.px, Math.max(0, this.py - 10), this.pz);
      const attr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - dt * (3.6 + (i % 5) * 0.75);
        let x = attr.getX(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.9;
        if (y < -4) {
          y = 40;
          x = (Math.random() - 0.5) * 90;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    // Soft twinkle on Christmas tree bulbs
    if (this.xmasLights.length > 0 && !this.isSoftwareGl) {
      for (let i = 0; i < this.xmasLights.length; i++) {
        const mat = this.xmasLights[i].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.65 + Math.max(0, Math.sin(elapsed * 3.1 + i * 0.65)) * 1.35;
      }
    }
  }

  // =========================================================================

  private initCombatants() {
    const isRumble = this.mode === 'team_rumble';
    const teamSize = isRumble
      ? 20
      : this.mode === 'solo'
        ? 1
        : this.mode === 'duo'
          ? 2
          : this.mode === 'trio'
            ? 3
            : 4;
    const alliesNeeded = teamSize - 1;
    const partyAllies = this.party.filter((m) => !m.isPlayer).slice(0, alliesNeeded);

    while (partyAllies.length < alliesNeeded) {
      const idx = partyAllies.length;
      partyAllies.push({
        id: `auto_ally_${idx}`,
        name: BOT_NAMES[(idx + 7) % BOT_NAMES.length],
        isPlayer: false,
        skinId: COSMETICS[(idx + 1) % 6].id,
        pickaxeId: 'pick_padrao',
        ready: true,
        speaking: false,
        muted: false,
        isBot: true,
      });
    }

    const totalBots = isRumble ? 39 : 99;
    const enemyBotCount = totalBots - partyAllies.length;
    const skins = COSMETICS.filter((c) => c.type === 'skin');
    const weaponPool = [
      'ar_common',
      'ar_uncommon',
      'ar_rare',
      'ar_67',
      'shotgun_uncommon',
      'shotgun_rare',
      'smg_uncommon',
      'smg_rare',
      'sniper_rare',
      'pistol_rare',
    ];

    partyAllies.forEach((ally, idx) => {
      const ang = (idx / Math.max(1, partyAllies.length)) * Math.PI * 2;
      const spawnDist = isRumble ? 35 + (idx % 4) * 28 : 18;
      const ax = isRumble ? -140 + Math.cos(ang) * spawnDist : -35 + Math.cos(ang) * spawnDist;
      const az = isRumble ? -180 + Math.sin(ang) * spawnDist : -25 + Math.sin(ang) * spawnDist;
      this.bots.push({
        id: ally.id,
        name: ally.name,
        teamId: 0,
        isAlly: true,
        skinId: ally.skinId,
        x: ax,
        y: isRumble ? Math.max(4, groundHeightAt(ax, az)) : 120,
        z: az,
        vy: 0,
        yaw: 0,
        hp: 100,
        shield: 50,
        alive: true,
        isDowned: false,
        reviveProgress: 0,
        dropped: isRumble,
        dropDelay: isRumble ? 0 : 1.5 + idx * 0.6,
        weaponId: weaponPool[idx % weaponPool.length],
        fireCooldown: 0,
        buildCooldown: 0,
        roamX: isRumble ? Math.cos(ang) * 90 : 0,
        roamZ: isRumble ? -200 + Math.sin(ang) * 90 : 0,
        speakingUntil: 0,
      });
    });

    for (let i = 0; i < enemyBotCount; i++) {
      const teamId = isRumble ? 1 : 1 + Math.floor(i / teamSize);
      const poi = POIS[i % POIS.length];
      const spreadAngle = (i * 2.39996) % (Math.PI * 2);
      const spreadDist = isRumble
        ? 45 + (i % 5) * 30
        : i < 45
          ? 30 + (i % 7) * 24
          : 130 + (i % 14) * 42;
      const anchorX = isRumble ? 140 : poi.x;
      const anchorZ = isRumble ? -220 : poi.z;
      const rx = THREE.MathUtils.clamp(anchorX + Math.cos(spreadAngle) * spreadDist, -900, 900);
      const rz = THREE.MathUtils.clamp(anchorZ + Math.sin(spreadAngle) * spreadDist, -900, 900);
      const baseY = Math.max(2, groundHeightAt(rx, rz));
      const baseName = BOT_NAMES[i % BOT_NAMES.length];
      const suffix = i >= BOT_NAMES.length ? `_${Math.floor(i / BOT_NAMES.length) + 1}` : '';

      this.bots.push({
        id: `bot_${i}`,
        name: `${baseName}${suffix}`,
        teamId,
        isAlly: false,
        skinId: skins[i % skins.length].id,
        x: rx,
        y: baseY,
        z: rz,
        vy: 0,
        yaw: spreadAngle,
        hp: 100,
        shield: i % 3 === 0 || isRumble ? 50 : 0,
        alive: true,
        isDowned: false,
        reviveProgress: 0,
        dropped: true,
        dropDelay: 2 + (i % 16) * 1.4,
        weaponId: weaponPool[i % weaponPool.length],
        fireCooldown: 0.4 + Math.random() * 1.2,
        buildCooldown: 0,
        roamX: THREE.MathUtils.clamp((isRumble ? 0 : rx) + (Math.random() - 0.5) * 140, -900, 900),
        roamZ: THREE.MathUtils.clamp((isRumble ? -210 : rz) + (Math.random() - 0.5) * 140, -900, 900),
        speakingUntil: 0,
      });
    }
  }

  private initRigPool() {
    // 20 pooled high-detail sculpted rigs for nearby actors
    for (let i = 0; i < 20; i++) {
      const rig = createCartoonCharacter(COSMETICS[i % 6].id, 'pick_padrao', 'glider_padrao', {
        isAlly: i < 3,
      });
      rig.root.visible = false;
      rig.weaponGroup.visible = true;
      rig.pickaxeGroup.visible = false;
      this.scene.add(rig.root);
      this.rigPool.push(rig);
    }
  }

  private initMidgardBoss() {
    this.bossRig = createMidgardBossRig();
    const by = groundHeightAt(BOSS_MIDGARD_SPAWN.x, BOSS_MIDGARD_SPAWN.z);
    this.boss.x = BOSS_MIDGARD_SPAWN.x;
    this.boss.y = by;
    this.boss.z = BOSS_MIDGARD_SPAWN.z;
    this.bossRig.root.position.set(this.boss.x, this.boss.y, this.boss.z);
    this.bossRig.root.rotation.y = this.boss.yaw;
    this.scene.add(this.bossRig.root);
  }

  private spawnExtraGroundLoot() {
    const lootIds = [
      'ar_common',
      'ar_uncommon',
      'ar_rare',
      'ar_67',
      'pistol_common',
      'pistol_uncommon',
      'pistol_rare',
      'pistol_epic',
      'shotgun_common',
      'shotgun_uncommon',
      'shotgun_rare',
      'shotgun_epic',
      'smg_common',
      'smg_uncommon',
      'smg_rare',
      'sniper_rare',
      'sniper_epic',
      'launcher_rare',
      'launcher_epic',
      'mini_shield',
      'big_shield',
      'medkit',
      'ammo_light',
      'ammo_heavy',
      'mat_wood',
      'mat_stone',
      'mat_metal',
    ];
    POIS.forEach((poi, pi) => {
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + pi;
        const dist = 22 + (i % 4) * 26;
        const lx = poi.x + Math.cos(ang) * dist;
        const lz = poi.z + Math.sin(ang) * dist;
        this.spawnLootPickup(lootIds[(pi * 7 + i) % lootIds.length], lx, lz);
      }
    });
  }

  private initAmbientDust() {
    const count = 140;
    const pos = new Float32Array(count * 3);
    this.dustBaseOffsets = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * 65;
      const oy = Math.random() * 18;
      const oz = (Math.random() - 0.5) * 65;
      this.dustBaseOffsets[i * 3] = ox;
      this.dustBaseOffsets[i * 3 + 1] = oy;
      this.dustBaseOffsets[i * 3 + 2] = oz;
      pos[i * 3] = ox;
      pos[i * 3 + 1] = oy;
      pos[i * 3 + 2] = oz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#FEF9C3',
      size: 0.24,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private spawnLootPickup(
    specId: string,
    x: number,
    z: number,
    yOverride?: number,
    arcFrom?: { x: number; y: number; z: number }
  ) {
    const spec = WEAPONS[specId];
    if (!spec) return;
    const targetY = (yOverride ?? groundHeightAt(x, z)) + 0.35;
    const rColor = RARITY_COLORS[spec.rarity].hex;

    const group = new THREE.Group();
    const startY = arcFrom ? arcFrom.y + 0.75 : targetY;
    group.position.set(arcFrom ? arcFrom.x : x, startY, arcFrom ? arcFrom.z : z);

    const modelKey =
      specId === 'bandage'
        ? 'heal_bandage'
        : specId === 'mini_shield' || specId === 'big_shield'
          ? 'heal_shield'
          : specId === 'medkit'
            ? 'heal_medkit'
            : specId;
    const model = createLootModel(modelKey, rColor);
    group.add(model);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 18),
      new THREE.MeshBasicMaterial({ color: rColor, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.04;
    group.add(halo);

    this.scene.add(group);
    this.lootPickups.push({
      id: `loot_${Math.random().toString(36).slice(2, 9)}`,
      specId,
      x,
      y: targetY,
      z,
      mesh: group,
      collected: false,
      arcStart: arcFrom ? new THREE.Vector3(arcFrom.x, startY, arcFrom.z) : undefined,
      arcEnd: arcFrom ? new THREE.Vector3(x, targetY, z) : undefined,
      arcAge: 0,
      arcDur: arcFrom ? 0.58 : undefined,
    });
  }

  public requestPointerLock() {
    if (this.phase === 'ended' || this.pausedOverlayOpen) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
  }

  public setOverlayPaused(paused: boolean) {
    this.pausedOverlayOpen = paused;
    if (paused && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public setMapPing(x: number, z: number) {
    this.mapPing = { x, z };
    const gy = groundHeightAt(x, z);
    this.pingBeam.position.set(x, gy + 110, z);
    this.pingBeam.visible = true;
    soundEngine.playRadioChirp();
    this.emitHud();
  }

  public selectHotbarSlot(slot: number) {
    if (slot === -1) {
      this.buildMode = false;
      this.activeSlot = -1;
    } else if (slot >= 0 && slot < 5) {
      this.buildMode = false;
      this.activeSlot = slot;
    }
    this.isReloading = false;
    this.isUsingHeal = false;
    this.updateWeaponVisibility();
    this.emitHud();
  }

  public selectBuildPiece(piece: BuildPieceType) {
    if (!this.buildEnabled) return;
    this.buildMode = true;
    this.selectedBuildPiece = piece;
    this.isReloading = false;
    this.isUsingHeal = false;
    this.updateGhostShape();
    this.emitHud();
  }

  public cycleMaterial() {
    const order: MaterialType[] = ['wood', 'stone', 'metal'];
    const idx = order.indexOf(this.selectedMaterial);
    this.selectedMaterial = order[(idx + 1) % order.length];
    soundEngine.playClick();
    this.emitHud();
  }

  public triggerEmote(anim: EmoteAnimType = 'dance') {
    if (this.phase !== 'combat' || this.activeVehicle) return;
    this.activeEmoteAnim = anim;
    this.emoteTimer = 4.2;
    this.crouchToggled = false;
    this.isUsingHeal = false;
    soundEngine.playEmoteChime();
  }

  public setBotSpeaking(botId: string) {
    const b = this.bots.find((x) => x.id === botId || (x.isAlly && botId === 'any_ally'));
    if (b) {
      b.speakingUntil = this.timer.getElapsed() + 2.5;
    }
  }

  private updateWeaponVisibility() {
    const isPick = !this.buildMode && this.activeSlot === -1;
    this.playerRig.pickaxeGroup.visible = isPick;
    const item = this.activeSlot >= 0 ? this.inventory[this.activeSlot] : null;
    const spec = item ? WEAPONS[item.specId] : null;
    const isMelee = spec?.category === 'melee';
    if (this.playerRig.swordGroup) {
      this.playerRig.swordGroup.visible = !this.buildMode && !isPick && isMelee;
    }
    this.playerRig.weaponGroup.visible = !this.buildMode && !isPick && !!item && !isMelee;
    if (item && spec && !isMelee) {
      this.playerRig.setEquippedWeapon?.(item.specId, RARITY_COLORS[spec.rarity].hex);
    }
    this.ghostMesh.visible = this.buildMode && this.phase === 'combat';
  }

  private updateGhostShape() {
    this.ghostMesh.geometry = this.buildGeos[this.selectedBuildPiece];
  }

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    this.keys.add(code);

    if (code === 'Escape' && this.activeNpcDialogue) {
      e.preventDefault();
      this.closeNpcDialogue();
      return;
    }
    if (code === 'KeyM') {
      e.preventDefault();
      this.callbacks.onToggleMap();
      return;
    }
    if (code === 'KeyG') {
      e.preventDefault();
      this.callbacks.onToggleVoiceWheel();
      return;
    }
    if (code === 'KeyT') {
      this.callbacks.onVoicePttChange(true);
    }

    if (this.pausedOverlayOpen || this.phase === 'ended') return;

    if (this.phase === 'bus' && code === 'Space') {
      this.jumpFromBus();
      return;
    }

    if (this.phase === 'skydive' && code === 'Space') {
      const groundY = groundHeightAt(this.px, this.pz);
      if (this.py - groundY > 18) {
        this.gliderOpen = !this.gliderOpen;
        this.playerRig.gliderGroup.visible = this.gliderOpen;
      }
      return;
    }

    if (this.phase !== 'combat') return;

    if (code === 'KeyQ') {
      if (this.buildEnabled) this.toggleBuildMode();
    } else if (code === 'KeyF' || code === 'Backquote' || code === 'Digit0') {
      this.selectHotbarSlot(-1);
    } else if (code === 'Digit1') {
      if (this.buildMode && this.buildEnabled) this.selectBuildPiece('wall');
      else this.selectHotbarSlot(0);
    } else if (code === 'Digit2') {
      if (this.buildMode && this.buildEnabled) this.selectBuildPiece('floor');
      else this.selectHotbarSlot(1);
    } else if (code === 'Digit3') {
      if (this.buildMode && this.buildEnabled) this.selectBuildPiece('ramp');
      else this.selectHotbarSlot(2);
    } else if (code === 'Digit4') {
      if (this.buildMode && this.buildEnabled) this.selectBuildPiece('roof');
      else this.selectHotbarSlot(3);
    } else if (code === 'Digit5') {
      this.selectHotbarSlot(4);
    } else if (code === 'KeyZ') {
      if (this.buildEnabled) this.selectBuildPiece('wall');
    } else if (code === 'KeyX') {
      if (this.buildEnabled) this.selectBuildPiece('floor');
    } else if (code === 'KeyC') {
      if (!this.activeVehicle) {
        this.crouchToggled = !this.crouchToggled;
        this.emoteTimer = 0;
      }
    } else if (code === 'KeyV') {
      if (this.buildEnabled) this.selectBuildPiece('roof');
    } else if (code === 'KeyR') {
      if (this.buildMode && this.buildEnabled) this.rotateBuildPiece();
      else this.startReload();
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'KeyH') {
      this.honkVehicle();
    } else if (code === 'KeyL') {
      this.toggleHeadlights();
    } else if (code === 'KeyB') {
      e.preventDefault();
      if (this.callbacks.onToggleEmoteWheel) {
        this.callbacks.onToggleEmoteWheel();
      } else {
        this.triggerEmote('dance');
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    if (e.code === 'KeyT') {
      this.callbacks.onVoicePttChange(false);
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (!this.pointerLocked || this.pausedOverlayOpen || this.phase === 'ended') return;
    const isAds = this.mouseDownRight || this.touchAdsActive;
    const mult = this.buildMode
      ? this.settings.buildSensitivity
      : isAds
        ? this.settings.adsSensitivity
        : this.settings.cameraSensitivity;
    const base = isAds && !this.buildMode ? 0.0014 : 0.0023;
    const sens = base * Math.max(0.1, mult);
    this.camYaw -= e.movementX * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sens, -0.75, 1.15);
  }

  private handleMouseDown(e: MouseEvent) {
    soundEngine.unlock();
    if (this.pausedOverlayOpen || this.phase === 'ended') return;
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
      if (this.phase === 'combat') {
        if (this.buildMode) {
          this.placeCurrentBuildPiece();
        } else if (this.activeSlot === -1) {
          this.swingPickaxe();
        } else {
          this.tryFireOrUseSlot();
        }
      }
    } else if (e.button === 2) {
      this.mouseDownRight = true;
      if (this.buildMode && this.phase === 'combat') {
        this.cycleMaterial();
      }
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.mouseDownRight = false;
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'combat' || this.pausedOverlayOpen) return;
    if (this.buildMode) {
      const pieces: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
      const idx = pieces.indexOf(this.selectedBuildPiece);
      const next = (idx + (e.deltaY > 0 ? 1 : -1) + pieces.length) % pieces.length;
      this.selectBuildPiece(pieces[next]);
    } else {
      const slots = [-1, 0, 1, 2, 3, 4];
      const idx = slots.indexOf(this.activeSlot);
      const next = (idx + (e.deltaY > 0 ? 1 : -1) + slots.length) % slots.length;
      this.selectHotbarSlot(slots[next]);
    }
  }

  private jumpFromBus() {
    if (!this.mapReady) return;
    this.phase = 'skydive';
    this.px = this.busMesh.position.x;
    this.py = this.busMesh.position.y - 4;
    this.pz = this.busMesh.position.z;
    this.pvy = -12;
    this.gliderOpen = false;
    this.playerRig.root.visible = true;
    this.playerRig.gliderGroup.visible = false;
    this.statusBanner = 'Toque em PLANADOR ou ESPAÇO para abrir as asas!';
    this.statusBannerTimer = 4.5;
    soundEngine.playClick();
    this.emitHud();
  }

  private startReload() {
    if (this.activeSlot < 0 || this.isReloading) return;
    const item = this.inventory[this.activeSlot];
    if (!item) return;
    const spec = WEAPONS[item.specId];
    if (!spec || spec.isHeal || spec.category === 'ammo' || spec.category === 'material' || item.ammoInMag >= spec.magSize) {
      return;
    }
    if (this.ammoReserve <= 0) {
      this.statusBanner = 'Sem munição reserva! Colete Caixas de Munição!';
      this.statusBannerTimer = 2.0;
      return;
    }
    this.isReloading = true;
    this.reloadElapsed = 0;
    soundEngine.playReloadClick('start');
  }

  private tryInteract() {
    // 0. If currently driving a car -> exit safely to the left with door swing!
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      v.doorAnim = 1.0;
      this.drifting = false;
      this.px = v.x - Math.cos(v.yaw) * 2.8;
      this.pz = v.z + Math.sin(v.yaw) * 2.8;
      this.py = Math.max(groundHeightAt(this.px, this.pz), v.y);
      this.activeVehicle = null;
      this.updateWeaponVisibility();
      soundEngine.playDoorOpen();
      this.emitHud();
      return;
    }

    // 0.5 Revive nearby downed ally!
    for (const bot of this.bots) {
      if (bot.alive && bot.isAlly && bot.isDowned) {
        const d = Math.hypot(bot.x - this.px, bot.z - this.pz);
        if (d < 4.2 && Math.abs(bot.y - this.py) < 3.5) {
          bot.reviveProgress = Math.min(1, bot.reviveProgress + 0.36);
          if (bot.reviveProgress >= 1) {
            bot.isDowned = false;
            bot.hp = 60;
            bot.reviveProgress = 0;
            soundEngine.playHeal();
            this.statusBanner = `${bot.name} foi revivido!`;
            this.statusBannerTimer = 2.6;
          } else {
            this.statusBanner = `Revivendo ${bot.name}... ${Math.round(bot.reviveProgress * 100)}%`;
            this.statusBannerTimer = 1.2;
          }
          this.emitHud();
          return;
        }
      }
    }

    // 1. Check nearby 4-tier Chest (1.2s lid animation + 3 arcing items + Gold Boom roll!)
    let bestChest: ChestNode | null = null;
    let bestDist = 4.6;
    for (const c of this.chests) {
      if (c.opened || c.destroyed) continue;
      const d = Math.hypot(c.x - this.px, c.z - this.pz);
      if (d < bestDist && Math.abs(c.y - this.py) < 4.5) {
        bestDist = d;
        bestChest = c;
      }
    }
    if (bestChest) {
      this.openChest(bestChest, false);
      return;
    }

    // 2. Check nearby Enterable Door
    let bestDoor: DoorNode | null = null;
    let bestDoorDist = 4.2;
    for (const d of this.doors) {
      const dist = Math.hypot(d.x - this.px, d.z - this.pz);
      if (dist < bestDoorDist && Math.abs(d.y - this.py) < 3.5) {
        bestDoorDist = dist;
        bestDoor = d;
      }
    }
    if (bestDoor) {
      bestDoor.open = !bestDoor.open;
      soundEngine.playDoorOpen();
      this.emitHud();
      return;
    }

    // 3. Check nearby Vehicle to Enter
    let bestVeh: VehicleActor | null = null;
    let bestVehDist = 4.8;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dist = Math.hypot(v.x - this.px, v.z - this.pz);
      if (dist < bestVehDist && Math.abs(v.y - this.py) < 3.5) {
        bestVehDist = dist;
        bestVeh = v;
      }
    }
    if (bestVeh) {
      bestVeh.doorAnim = 1.0;
      this.activeVehicle = bestVeh;
      this.wasAirborne = false;
      this.buildMode = false;
      this.isReloading = false;
      this.isUsingHeal = false;
      this.updateWeaponVisibility();
      soundEngine.playDoorOpen();
      soundEngine.playCarHorn(bestVeh.kind);
      this.statusBanner = `Dirigindo: ${bestVeh.name} ([ESPAÇO] Drift · [H] Buzina · [L] Farol · [E] Sair)`;
      this.statusBannerTimer = 3.5;
      this.emitHud();
      return;
    }

    // 4. Check nearby Ground Loot
    let bestLoot: LootPickup | null = null;
    let bestLootDist = 4.0;
    for (const l of this.lootPickups) {
      if (l.collected) continue;
      const d = Math.hypot(l.x - this.px, l.z - this.pz);
      if (d < bestLootDist && Math.abs(l.y - this.py) < 4.0) {
        bestLootDist = d;
        bestLoot = l;
      }
    }
    if (bestLoot) {
      this.collectLoot(bestLoot);
      return;
    }

    // 5. Check nearby Season 1 NPC
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (d < 6.5 && Math.abs(npc.y - this.py) < 4.5) {
        this.activeNpcDialogue = {
          npcId: npc.def.id,
          name: npc.def.name,
          title: npc.def.title,
          portraitUrl: npc.def.portraitUrl,
          poiName: npc.def.poiName,
          accentColor: npc.def.accentColor,
          story: npc.def.story,
          questId: npc.def.questId,
          questTitle: npc.def.questTitle,
          questRewardBcoins: npc.def.questRewardBcoins,
          questRewardXp: npc.def.questRewardXp,
          questAccepted: this.acceptedNpcQuestIds.has(npc.def.questId),
          shopItemLabel: npc.def.shopItemLabel,
          shopItemType: npc.def.shopItemType,
          shopPriceBcoins: npc.def.shopPriceBcoins,
        };
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock();
        }
        soundEngine.playClick();
        this.emitHud();
        return;
      }
    }
  }

  private getChestLootForRarity(rarity: ChestRarity): [string, string, string] {
    const roll = rollChestLootTable(rarity);
    return [roll.weaponId, roll.healId, roll.bonusId];
  }

  private openChest(chest: ChestNode, viaPickaxe: boolean) {
    if (chest.opened || chest.destroyed) return;
    chest.opened = true;
    chest.openAnim = 0;
    this.emoteTimer = 0;
    if (viaPickaxe) {
      chest.destroyed = true;
      chest.mesh.visible = false;
    } else {
      chest.glow.visible = false;
      chest.lightBeam.visible = true;
      this.chestOpenAnimTimer = 1.2;
    }
    soundEngine.playChestOpen();
    this.callbacks.onQuestEvent('chests');

    const sparkCol =
      chest.rarity === 'legendary'
        ? '#FACC15'
        : chest.rarity === 'epic'
          ? '#C084FC'
          : chest.rarity === 'rare'
            ? '#38BDF8'
            : '#CBD5E1';
    for (let gp = 0; gp < 7; gp++) {
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 6, 6),
        new THREE.MeshBasicMaterial({ color: sparkCol, transparent: true, opacity: 0.95 })
      );
      spark.position.set(
        chest.x + (Math.random() - 0.5) * 1.1,
        chest.y + 0.9 + Math.random() * 0.6,
        chest.z + (Math.random() - 0.5) * 1.1
      );
      this.scene.add(spark);
      this.explosions.push({ mesh: spark, age: 0, maxAge: 0.55, isSmoke: true, vy: 2.8 + Math.random() * 1.5 });
    }

    // Exatamente 3 itens saindo em arco girando!
    const itemIds = this.getChestLootForRarity(chest.rarity);
    const origin = { x: chest.x, y: chest.y, z: chest.z };
    itemIds.forEach((specId, idx) => {
      const ang = (idx - 1) * 0.95 + (Math.random() - 0.5) * 0.3;
      const dist = 2.0 + Math.random() * 0.7;
      const tx = chest.x + Math.sin(ang) * dist;
      const tz = chest.z + Math.cos(ang) * dist;
      this.spawnLootPickup(specId, tx, tz, chest.y, origin);
    });

    this.materials.wood += 25;
    this.materials.stone += 15;
    this.materials.metal += 10;

    // Exact Gold Boom Drop Check (ALL 4 ITEMS ONLY from Chests!)
    let drop: GoldBoomDropEvent | null = null;
    if (Math.random() < GOLD_BOOM_SKIN_CHANCE) {
      drop = {
        id: `gb_${Date.now()}`,
        cosmeticId: 'skin_joreu_dourado',
        name: 'Joréu Dourado',
        rarity: 'legendary',
      };
    } else if (Math.random() < GOLD_BOOM_PICKAXE_CHANCE) {
      drop = {
        id: `gb_${Date.now()}`,
        cosmeticId: 'pick_bisteca_dourada',
        name: 'Picareta Dourada de Bisteca',
        rarity: 'legendary',
      };
    } else if (Math.random() < GOLD_BOOM_BACKBLING_CHANCE) {
      drop = {
        id: `gb_${Date.now()}`,
        cosmeticId: 'back_raio_red_lock',
        name: 'Mochila de Raio Vermelho do Red Lock',
        rarity: 'legendary',
      };
    } else if (Math.random() < GOLD_BOOM_AR67_CHANCE) {
      drop = {
        id: `gb_${Date.now()}`,
        cosmeticId: 'weapon_ar67_gold',
        name: 'Skin de Arma AR-67 Dourada',
        rarity: 'legendary',
      };
    }
    this.callbacks.onChestOpened?.(drop);

    const rarityLabel = RARITY_COLORS[chest.rarity].label;
    this.statusBanner = drop
      ? `GOLD BOOM! ${drop.name}!`
      : viaPickaxe
        ? `Baú ${rarityLabel} quebrado! 3 itens dropados!`
        : `Baú ${rarityLabel} aberto! 3 itens + materiais!`;
    this.statusBannerTimer = 3.0;
    this.emitHud();
  }

  private collectLoot(loot: LootPickup) {
    const spec = WEAPONS[loot.specId];
    if (!spec) return;

    if (spec.category === 'material' && spec.materialGrant) {
      const { type, amount } = spec.materialGrant;
      this.materials[type] += amount;
      loot.collected = true;
      loot.mesh.visible = false;
      soundEngine.playHarvest(type);
      this.pickupNotice = { label: `+${amount} ${spec.name}`, rarity: spec.rarity, at: performance.now() };
      this.emitHud();
      return;
    }

    if (spec.category === 'ammo') {
      const grant = spec.ammoGrant ?? 40;
      this.ammoReserve += grant;
      loot.collected = true;
      loot.mesh.visible = false;
      soundEngine.playClick();
      this.pickupNotice = { label: `+${grant} ${spec.name}`, rarity: spec.rarity, at: performance.now() };
      this.emitHud();
      return;
    }

    if (spec.isHeal) {
      for (let i = 0; i < 5; i++) {
        const s = this.inventory[i];
        if (s && s.specId === loot.specId && s.count < 6) {
          s.count += 1;
          loot.collected = true;
          loot.mesh.visible = false;
          this.lastPickupSlot = i;
          this.lastPickupAt = performance.now();
          soundEngine.playClick();
          this.pickupNotice = { label: spec.name, rarity: spec.rarity, at: performance.now() };
          this.emitHud();
          return;
        }
      }
    }

    // Smart 5-slot assignment: 0=Main, 1=Secondary, 2=HP Heal, 3=Shield, 4=Extra
    const preferredOrder = spec.isHeal
      ? spec.healShield
        ? [3, 2, 4, 0, 1]
        : [2, 3, 4, 0, 1]
      : [0, 1, 4, 2, 3];
    let emptyIdx = preferredOrder.find((idx) => this.inventory[idx] === null) ?? -1;
    if (emptyIdx === -1) {
      emptyIdx = this.inventory.findIndex((x) => x === null);
    }
    const targetIdx = emptyIdx !== -1 ? emptyIdx : Math.max(0, this.activeSlot);
    if (emptyIdx === -1 && this.inventory[targetIdx]) {
      this.spawnLootPickup(this.inventory[targetIdx]!.specId, this.px + 1.2, this.pz + 1.2, this.py);
    }

    this.inventory[targetIdx] = {
      specId: loot.specId,
      ammoInMag: spec.magSize,
      count: 1,
    };
    this.activeSlot = targetIdx;
    this.lastPickupSlot = targetIdx;
    this.lastPickupAt = performance.now();
    this.buildMode = false;
    this.updateWeaponVisibility();

    loot.collected = true;
    loot.mesh.visible = false;
    this.pickupAnimTimer = 0.28;
    this.emoteTimer = 0;
    soundEngine.playPickup();
    this.pickupNotice = { label: spec.name, rarity: spec.rarity, at: performance.now() };
    this.statusBanner = `Equipado: ${spec.name}`;
    this.statusBannerTimer = 2.2;
    this.emitHud();
  }

  private swingPickaxe() {
    if (this.fireCooldown > 0) return;
    this.emoteTimer = 0;
    this.fireCooldown = 0.42;
    this.pickaxeSwing = 0.28;

    // 0. Picareta quebra baús (100 HP -> 2 golpes para quebrar e dropar loot!)
    for (const c of this.chests) {
      if (c.opened || c.destroyed) continue;
      if (Math.hypot(c.x - this.px, c.z - this.pz) < 4.4 && Math.abs(c.y - this.py) < 4.5) {
        c.hp -= 50;
        soundEngine.playHarvest('metal');
        this.spawnImpactSpark(c.x, c.y + 0.6, c.z, '#FACC15');
        if (c.hp <= 0) {
          this.openChest(c, true);
        }
        this.emitHud();
        return;
      }
    }

    // 0.25 Picareta quebra ânforas gregas ao redor do Templo Grego e dropa loot pequeno
    for (const amp of this.greekAmphoras) {
      if (amp.broken) continue;
      if (Math.hypot(amp.x - this.px, amp.z - this.pz) < 3.4 && Math.abs(amp.y - this.py) < 4.0) {
        amp.hp -= 35;
        soundEngine.playHarvest('stone');
        this.spawnImpactSpark(amp.x, amp.y + 0.6, amp.z, '#FDE68A');
        if (amp.hp <= 0) {
          amp.broken = true;
          amp.mesh.visible = false;
          if (amp.glbMesh) amp.glbMesh.visible = false;
          this.spawnLootPickup('mini_shield', amp.x, amp.z);
          this.spawnLootPickup('ammo_light', amp.x + 0.6, amp.z + 0.4);
        }
        this.emitHud();
        return;
      }
    }

    // 0.5 Picareta acerta Chefão Midgärd, Rei Britânico ou Guardas se estiverem perto
    if (
      this.boss.alive &&
      Math.hypot(this.boss.x - this.px, this.boss.z - this.pz) < 5.6 &&
      Math.abs(this.boss.y - this.py) < 5.0
    ) {
      this.damageBossMidgard(45, false, 'player');
      this.spawnImpactSpark(this.boss.x, this.boss.y + 1.8, this.boss.z, '#00D4FF');
      return;
    }
    for (const ss of this.silverSoldiers) {
      if (!ss.alive) continue;
      if (Math.hypot(ss.x - this.px, ss.z - this.pz) < 4.2 && Math.abs(ss.y - this.py) < 3.5) {
        this.damageSilverSoldier(ss, 45);
        this.spawnImpactSpark(ss.x, ss.y + 1.2, ss.z, '#CBD5E1');
        return;
      }
    }
    if (
      this.kingBoss.alive &&
      Math.hypot(this.kingBoss.x - this.px, this.kingBoss.z - this.pz) < 5.8 &&
      Math.abs(this.kingBoss.y - this.py) < 5.5
    ) {
      this.damageKingBoss(45, false, 'player');
      this.spawnImpactSpark(this.kingBoss.x, this.kingBoss.y + 1.9, this.kingBoss.z, '#FFD400');
      return;
    }
    for (const rg of this.royalGuards) {
      if (!rg.alive) continue;
      if (Math.hypot(rg.x - this.px, rg.z - this.pz) < 4.2 && Math.abs(rg.y - this.py) < 3.5) {
        this.damageRoyalGuard(rg, 45);
        this.spawnImpactSpark(rg.x, rg.y + 1.2, rg.z, '#FACC15');
        return;
      }
    }

    let hitNode: HarvestNode | null = null;
    let bestDist = 4.6;
    for (const node of this.harvestNodes) {
      if (node.destroyed) continue;
      const d = Math.hypot(node.x - this.px, node.z - this.pz);
      if (d < bestDist && Math.abs(node.y - this.py) < 5.5) {
        bestDist = d;
        hitNode = node;
      }
    }
    if (hitNode) {
      hitNode.hp -= 35;
      const gain = Math.round(hitNode.yieldAmount * 0.45);
      this.materials[hitNode.material] += gain;
      soundEngine.playHarvest(hitNode.material);
      if (hitNode.hp <= 0) {
        hitNode.destroyed = true;
        if (!(hitNode.mesh instanceof THREE.InstancedMesh)) {
          hitNode.mesh.visible = false;
        }
        this.materials[hitNode.material] += Math.round(hitNode.yieldAmount * 0.5);
      }
      this.emitHud();
      return;
    }

    for (let i = this.builtPieces.length - 1; i >= 0; i--) {
      const bp = this.builtPieces[i];
      if (Math.hypot(bp.x - this.px, bp.z - this.pz) < 4.5 && Math.abs(bp.y - this.py) < 4.5) {
        soundEngine.playHarvest(bp.material);
        this.damageBuildPiece(bp, 55);
        return;
      }
    }

    soundEngine.playClick();
  }

  private getGhostTransform(): { x: number; y: number; z: number; rotY: number } {
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const targetX = this.px + fwdX * 3.8;
    const targetZ = this.pz + fwdZ * 3.8;

    const gx = Math.round(targetX / BUILD_GRID) * BUILD_GRID;
    const gz = Math.round(targetZ / BUILD_GRID) * BUILD_GRID;

    const baseGridY = Math.floor((this.py + 0.3) / BUILD_HEIGHT) * BUILD_HEIGHT;
    const groundY = groundHeightAt(gx, gz);
    const gy = Math.max(groundY - 0.1, baseGridY);

    const cardinalYaw = Math.round(this.camYaw / (Math.PI / 2)) * (Math.PI / 2);
    const rotY = cardinalYaw + this.buildRotIndex * (Math.PI / 2);
    return { x: gx, y: gy, z: gz, rotY };
  }

  private placeCurrentBuildPiece() {
    if (!this.buildEnabled) return;
    this.emoteTimer = 0;
    if (this.materials[this.selectedMaterial] < 10) {
      this.statusBanner = 'Sem material (precisa de 10)! Use a Picareta';
      this.statusBannerTimer = 2.0;
      this.emitHud();
      return;
    }
    const { x, y, z, rotY } = this.getGhostTransform();
    const dup = this.builtPieces.find(
      (b) =>
        b.type === this.selectedBuildPiece &&
        Math.abs(b.x - x) < 0.5 &&
        Math.abs(b.y - y) < 0.5 &&
        Math.abs(b.z - z) < 0.5
    );
    if (dup) return;

    this.spawnBuildPiece(this.selectedBuildPiece, this.selectedMaterial, x, y, z, rotY);
    this.materials[this.selectedMaterial] -= 10;
    this.structuresBuilt += 1;
    this.callbacks.onQuestEvent('builds');
    soundEngine.playBuild();
    this.emitHud();
  }

  private spawnBuildPiece(
    type: BuildPieceType,
    material: MaterialType,
    x: number,
    y: number,
    z: number,
    rotY: number
  ) {
    const maxHp = material === 'metal' ? 450 : material === 'stone' ? 280 : 150;
    const mesh = new THREE.Mesh(this.buildGeos[type], this.buildMaterials[material]);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.scale.set(0.35, 0.08, 0.35);
    mesh.castShadow = !this.isSoftwareGl;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    this.builtPieces.push({
      id: `bp_${Math.random().toString(36).slice(2, 9)}`,
      type,
      material,
      x,
      y,
      z,
      rotY,
      hp: maxHp,
      maxHp,
      animProgress: 0,
      mesh,
    });
  }

  private damageBuildPiece(bp: BuiltPiece, dmg: number) {
    bp.hp -= dmg;
    const ratio = Math.max(0.25, bp.hp / bp.maxHp);
    bp.mesh.scale.setScalar(0.92 + 0.08 * ratio);
    if (bp.hp <= 0) {
      this.scene.remove(bp.mesh);
      const idx = this.builtPieces.indexOf(bp);
      if (idx !== -1) this.builtPieces.splice(idx, 1);
    }
  }

  private tryFireOrUseSlot() {
    if (this.activeSlot < 0 || this.isReloading) return;
    this.emoteTimer = 0;
    const item = this.inventory[this.activeSlot];
    if (!item) return;
    const spec = WEAPONS[item.specId];
    if (!spec) return;

    if (spec.isHeal) {
      if (!this.isUsingHeal) {
        const canHealHp = spec.healHp && this.hp < 100;
        const cap = spec.maxShieldCap ?? 100;
        const canHealShield = spec.healShield && this.shield < cap;
        if (canHealHp || canHealShield) {
          this.isUsingHeal = true;
          this.healElapsed = 0;
          soundEngine.playHeal();
        }
      }
      return;
    }

    if (this.fireCooldown > 0) return;

    // Melee Sword Mítica do Rei!
    if (spec.category === 'melee') {
      this.fireCooldown = 1 / spec.fireRate;
      this.pickaxeSwing = 0.34;
      this.recoilKick = 0.55;
      soundEngine.playSwordSwing();
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      this.spawnImpactSpark(this.px + fwdX * 2.2, this.py + 1.4, this.pz + fwdZ * 2.2, '#FFD400');

      const inSlashRange = (tx: number, ty: number, tz: number, reach = 5.4) => {
        const dx = tx - this.px;
        const dz = tz - this.pz;
        const d = Math.hypot(dx, dz);
        if (d > reach || Math.abs(ty - this.py) > 4.5) return false;
        if (d < 1.8) return true;
        return (dx * fwdX + dz * fwdZ) / d > 0.15;
      };

      for (const bot of this.bots) {
        if (!bot.alive || bot.isAlly) continue;
        if (inSlashRange(bot.x, bot.y, bot.z)) {
          this.applyDamageToBot(bot, spec.damage, false, 'player', this.saveData.playerName, spec.name);
        }
      }
      if (this.boss.alive && inSlashRange(this.boss.x, this.boss.y, this.boss.z, 6.2)) {
        this.damageBossMidgard(spec.damage, false, 'player');
      }
      for (const ss of this.silverSoldiers) {
        if (ss.alive && inSlashRange(ss.x, ss.y, ss.z)) {
          this.damageSilverSoldier(ss, spec.damage, false, 'player');
        }
      }
      if (this.kingBoss.alive && inSlashRange(this.kingBoss.x, this.kingBoss.y, this.kingBoss.z, 6.4)) {
        this.damageKingBoss(spec.damage, false, 'player');
      }
      for (const rg of this.royalGuards) {
        if (rg.alive && inSlashRange(rg.x, rg.y, rg.z)) {
          this.damageRoyalGuard(rg, spec.damage, false, 'player');
        }
      }
      for (let bi = this.builtPieces.length - 1; bi >= 0; bi--) {
        const bp = this.builtPieces[bi];
        if (inSlashRange(bp.x, bp.y, bp.z, 5.2)) {
          this.damageBuildPiece(bp, spec.damage * 1.4);
        }
      }
      this.emitHud();
      return;
    }

    if (item.ammoInMag <= 0) {
      this.startReload();
      return;
    }

    item.ammoInMag -= 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilKick = 1.0;
    soundEngine.playShoot(spec.category, spec.rarity);

    const camPos = this.camera.position;
    const camDir = _vec3A.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const aimPoint = _vec3B.copy(camPos).addScaledVector(camDir, 120);

    const muzzleX = this.px + Math.cos(this.camYaw) * 0.45 - Math.sin(this.camYaw) * 0.55;
    const muzzleY = this.py + 1.52;
    const muzzleZ = this.pz - Math.sin(this.camYaw) * 0.45 - Math.cos(this.camYaw) * 0.55;
    const isGoldWrap = this.saveData.equippedWrap === 'weapon_ar67_gold';
    this.spawnMuzzleFx(muzzleX, muzzleY, muzzleZ, isGoldWrap);
    const baseDir = aimPoint.sub(new THREE.Vector3(muzzleX, muzzleY, muzzleZ)).normalize();

    const pellets = spec.pellets ?? 1;
    const isAds = this.mouseDownRight || this.touchAdsActive;
    const isMovingFast = Math.hypot(this.pvx, this.pvz) > 11;
    const adsFactor = isAds ? 0.35 : isMovingFast ? 1.45 : 1.0;

    for (let p = 0; p < pellets; p++) {
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * spec.spread * adsFactor;
      dir.y += (Math.random() - 0.5) * spec.spread * adsFactor;
      dir.z += (Math.random() - 0.5) * spec.spread * adsFactor;
      dir.normalize();

      this.spawnProjectile({
        x: muzzleX,
        y: muzzleY,
        z: muzzleZ,
        vx: dir.x * spec.projectileSpeed,
        vy: dir.y * spec.projectileSpeed,
        vz: dir.z * spec.projectileSpeed,
        ownerId: 'player',
        ownerTeam: 0,
        ownerName: this.saveData.playerName,
        weaponName: spec.name,
        damage: spec.damage,
        headshotMult: spec.headshotMult,
        isRocket: spec.category === 'launcher',
        color: isGoldWrap ? '#FFD400' : spec.color,
      });
    }

    if (item.ammoInMag === 0) {
      this.startReload();
    }
    this.emitHud();
  }

  private spawnMuzzleFx(x: number, y: number, z: number, goldSparks = false) {
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(goldSparks ? 0.28 : 0.22, 6, 6),
      new THREE.MeshBasicMaterial({ color: goldSparks ? '#FFD400' : '#FFE600', transparent: true, opacity: 0.95 })
    );
    flash.position.set(x, y, z);
    this.scene.add(flash);
    this.explosions.push({ mesh: flash, age: 0, maxAge: 0.1 });

    const smoke = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.2, 0),
      new THREE.MeshBasicMaterial({ color: goldSparks ? '#FDE047' : '#CBD5E1', transparent: true, opacity: 0.55 })
    );
    smoke.position.set(x, y + 0.08, z);
    this.scene.add(smoke);
    this.explosions.push({ mesh: smoke, age: 0, maxAge: 0.36, isSmoke: true, vy: 1.8 });
  }

  private spawnProjectile(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    ownerId: string;
    ownerTeam: number;
    ownerName: string;
    weaponName: string;
    damage: number;
    headshotMult: number;
    isRocket: boolean;
    color: string;
  }) {
    const geo = opts.isRocket
      ? new THREE.SphereGeometry(0.32, 8, 8)
      : new THREE.SphereGeometry(0.14, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: opts.isRocket ? '#FB923C' : opts.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(opts.x, opts.y, opts.z);
    this.scene.add(mesh);

    this.projectiles.push({
      x: opts.x,
      y: opts.y,
      z: opts.z,
      vx: opts.vx,
      vy: opts.vy,
      vz: opts.vz,
      ownerId: opts.ownerId,
      ownerTeam: opts.ownerTeam,
      ownerName: opts.ownerName,
      weaponName: opts.weaponName,
      damage: opts.damage,
      headshotMult: opts.headshotMult,
      isRocket: opts.isRocket,
      life: opts.isRocket ? 2.8 : 1.4,
      mesh,
    });
  }

  private triggerExplosion(x: number, y: number, z: number, ownerId: string, ownerTeam: number, ownerName: string) {
    soundEngine.playExplosion();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.75 })
    );
    sphere.position.set(x, y, z);
    this.scene.add(sphere);
    this.explosions.push({ mesh: sphere, age: 0, maxAge: 0.4 });

    for (let i = this.builtPieces.length - 1; i >= 0; i--) {
      const bp = this.builtPieces[i];
      if (Math.hypot(bp.x - x, bp.z - z) < 7.5 && Math.abs(bp.y - y) < 6) {
        this.damageBuildPiece(bp, 250);
      }
    }

    for (const bot of this.bots) {
      if (!bot.alive || bot.teamId === ownerTeam) continue;
      const d = Math.hypot(bot.x - x, bot.z - z);
      if (d < 7.5 && Math.abs(bot.y - y) < 5.5) {
        const dmg = Math.round(105 * (1 - d / 8.5));
        this.applyDamageToBot(bot, dmg, false, ownerId, ownerName, 'Lança-Foguetes');
      }
    }

    if (ownerTeam !== 0) {
      const dp = Math.hypot(this.px - x, this.pz - z);
      if (dp < 7.5 && Math.abs(this.py - y) < 5.5) {
        const dmg = Math.round(85 * (1 - dp / 8.5));
        this.applyDamageToPlayer(dmg, ownerName, 'Lança-Foguetes');
      }
    }
  }

  private applyDamageToBot(
    bot: BotActor,
    amount: number,
    isCrit: boolean,
    attackerId: string,
    attackerName: string,
    weaponName: string
  ) {
    if (!bot.alive) return;

    let remaining = amount;
    const hitShield = bot.shield > 0;
    if (bot.shield > 0) {
      const absorb = Math.min(bot.shield, remaining);
      bot.shield -= absorb;
      remaining -= absorb;
    }
    bot.hp = Math.max(0, bot.hp - remaining);

    if (attackerId === 'player') {
      this.damageDealt += amount;
      this.hitMarkerAt = performance.now();
      if (isCrit) this.critMarkerAt = performance.now();
      this.lastDamageNote = { amount, at: performance.now() };
      soundEngine.playHitmarker(isCrit);

      _projVec.set(bot.x, bot.y + 2.3, bot.z).project(this.camera);
      if (_projVec.z < 1) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.callbacks.onDamagePopup({
          id: `dmg_${Math.random().toString(36).slice(2)}`,
          value: amount,
          isShield: hitShield,
          isCrit,
          screenX: (_projVec.x * 0.5 + 0.5) * w,
          screenY: (-_projVec.y * 0.5 + 0.5) * h,
          createdAt: performance.now(),
        });
      }

      if (this.buildEnabled && bot.alive && bot.buildCooldown <= 0 && bot.dropped) {
        bot.buildCooldown = 5.5;
        const dirToPlayer = Math.atan2(this.px - bot.x, this.pz - bot.z);
        const wx = Math.round((bot.x + Math.sin(dirToPlayer) * 3.0) / BUILD_GRID) * BUILD_GRID;
        const wz = Math.round((bot.z + Math.cos(dirToPlayer) * 3.0) / BUILD_GRID) * BUILD_GRID;
        const wy = groundHeightAt(wx, wz);
        this.spawnBuildPiece('wall', 'wood', wx, wy, wz, dirToPlayer);
      }
    }

    if (bot.hp <= 0) {
      if (bot.isAlly && !bot.isDowned && this.phase === 'combat' && this.mode !== 'team_rumble') {
        bot.isDowned = true;
        bot.hp = 35;
        bot.shield = 0;
        bot.reviveProgress = 0;
        this.statusBanner = `${bot.name} derrubado! Segure [E] para reviver!`;
        this.statusBannerTimer = 3.8;
        return;
      }

      bot.alive = false;
      this.spawnLootPickup(bot.weaponId, bot.x, bot.z, bot.y);
      this.spawnLootPickup(Math.random() > 0.5 ? 'mini_shield' : 'medkit', bot.x + 1, bot.z + 1, bot.y);
      this.spawnLootPickup('ammo_box', bot.x - 1, bot.z + 1, bot.y);

      if (attackerId === 'player') {
        this.eliminations += 1;
        this.smileTimer = 3.2;
        this.callbacks.onQuestEvent('eliminations');
        if (weaponName.toLowerCase().includes('espingarda')) {
          this.callbacks.onShotgunElim?.();
        }
        this.elimBanner = { victim: bot.name, xp: 100, at: performance.now() };
        this.statusBanner = `Eliminou ${bot.name}!`;
        this.statusBannerTimer = 2.6;
      }

      this.pushKillFeed(attackerName, bot.name, weaponName, attackerId === 'player');

      if (this.mode === 'team_rumble' && this.teamRumbleState) {
        bot.respawnTimer = 4.2;
        const killerSide = bot.isAlly ? 'red' : 'blue';
        this.teamRumbleState = applyTeamRumbleKill(this.teamRumbleState, killerSide);
        if (this.teamRumbleState.winnerTeam) {
          this.finishMatch(this.teamRumbleState.winnerTeam === 'blue');
        }
        return;
      }

      this.checkMatchVictory();
    }
  }

  private applyDamageToPlayer(amount: number, attackerName: string, weaponName: string) {
    if (this.phase === 'ended' || this.playerRespawnTimer > 0) return;
    let rem = amount;
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, rem);
      this.shield -= absorb;
      rem -= absorb;
    }
    this.hp = Math.max(0, this.hp - rem);
    if (this.hp <= 0) {
      this.pushKillFeed(attackerName, this.saveData.playerName, weaponName, true);
      if (this.mode === 'team_rumble' && this.teamRumbleState) {
        this.teamRumbleState = applyTeamRumbleKill(this.teamRumbleState, 'red');
        if (this.teamRumbleState.winnerTeam) {
          this.finishMatch(this.teamRumbleState.winnerTeam === 'blue');
          return;
        }
        this.playerRespawnTimer = 3.0;
        this.playerRig.root.visible = false;
        this.statusBanner = 'Eliminado! Renascendo com seu inventário em 3s...';
        this.statusBannerTimer = 3.0;
        this.emitHud();
        return;
      }
      this.finishMatch(false);
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, isPlayerInvolved: boolean) {
    this.killFeed.unshift({
      id: `kf_${Math.random().toString(36).slice(2)}`,
      killer,
      victim,
      weapon,
      isPlayerInvolved,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 4) this.killFeed.length = 4;
  }

  private checkMatchVictory() {
    if (this.phase === 'ended' || this.mode === 'team_rumble') return;
    const enemyAlive = this.bots.some((b) => b.alive && !b.isAlly);
    if (!enemyAlive) {
      this.finishMatch(true);
    }
  }

  private finishMatch(victory: boolean) {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (victory) {
      soundEngine.playVictory();
    }
    const isRumble = this.mode === 'team_rumble' && this.teamRumbleState !== null;
    const aliveCount = 1 + this.bots.filter((b) => b.alive).length;
    const placement = victory ? 1 : isRumble ? 2 : aliveCount;
    const xpEarned =
      (victory ? 550 : Math.max(140, (101 - placement) * 5)) +
      this.eliminations * 110 +
      Math.round(this.matchElapsed * 1.4);
    const bcoinsEarned = (victory ? 300 : placement <= 10 ? 140 : 60) + this.eliminations * 25;

    this.emitHud();
    this.callbacks.onMatchEnd({
      victory,
      placement,
      totalPlayers: isRumble ? 40 : 100,
      eliminations: this.eliminations,
      damageDealt: this.damageDealt,
      structuresBuilt: this.structuresBuilt,
      survivalSeconds: Math.round(this.matchElapsed),
      xpEarned,
      bcoinsEarned,
      completedQuests: [],
      mode: this.mode,
      teamRumbleResult: isRumble && this.teamRumbleState
        ? {
            playerTeam: this.teamRumbleState.playerTeam,
            blueScore: this.teamRumbleState.blueScore,
            redScore: this.teamRumbleState.redScore,
            scoreLimit: this.teamRumbleState.scoreLimit,
            winnerTeam: this.teamRumbleState.winnerTeam ?? (victory ? 'blue' : 'red'),
          }
        : undefined,
    });
  }

  private getWalkableFloorHeight(x: number, z: number, currentY: number): number {
    let bestY = this.getWalkableBuildHeight(x, z, currentY);
    for (const surf of this.walkableSurfaces) {
      if (x >= surf.minX && x <= surf.maxX && z >= surf.minZ && z <= surf.maxZ) {
        let sy = surf.y;
        if (surf.slopeAxis && surf.yEnd !== undefined) {
          const t =
            surf.slopeAxis === 'z'
              ? THREE.MathUtils.clamp((z - surf.minZ) / Math.max(0.1, surf.maxZ - surf.minZ), 0, 1)
              : THREE.MathUtils.clamp((x - surf.minX) / Math.max(0.1, surf.maxX - surf.minX), 0, 1);
          sy = THREE.MathUtils.lerp(surf.y, surf.yEnd, t);
        }
        if (sy <= currentY + 1.45 && sy > bestY) {
          bestY = sy;
        }
      }
    }
    return bestY;
  }

  private getWalkableBuildHeight(x: number, z: number, currentY: number): number {
    let bestY = -999;
    const half = BUILD_GRID * 0.52;
    for (const bp of this.builtPieces) {
      if (bp.type === 'wall') continue;
      if (Math.abs(x - bp.x) <= half && Math.abs(z - bp.z) <= half) {
        let surfaceY = bp.y;
        if (bp.type === 'floor') {
          surfaceY = bp.y + 0.14;
        } else if (bp.type === 'ramp') {
          const dx = x - bp.x;
          const dz = z - bp.z;
          const cosR = Math.cos(-bp.rotY);
          const sinR = Math.sin(-bp.rotY);
          const localZ = -dx * sinR + dz * cosR;
          const t = THREE.MathUtils.clamp((localZ + half) / BUILD_GRID, 0, 1);
          surfaceY = bp.y + (1 - t) * BUILD_HEIGHT;
        } else if (bp.type === 'roof') {
          const distCenter = Math.max(Math.abs(x - bp.x), Math.abs(z - bp.z));
          const t = 1 - THREE.MathUtils.clamp(distCenter / half, 0, 1);
          surfaceY = bp.y + t * BUILD_HEIGHT * 0.72;
        }
        if (surfaceY <= currentY + 1.45 && surfaceY > bestY) {
          bestY = surfaceY;
        }
      }
    }
    return bestY;
  }

  private getTerrainSurfaceY(x: number, z: number, refY: number): number {
    return getExactGlbSurfaceY(x, z, refY);
  }

  private resolveHorizontalCollisions(
    x: number,
    y: number,
    z: number,
    radius = 0.48,
    prevX?: number,
    prevZ?: number
  ): { x: number; z: number; collided: boolean } {
    let nx = x;
    let nz = z;
    let collided = false;

    const steps =
      prevX !== undefined && prevZ !== undefined
        ? Math.max(1, Math.min(8, Math.ceil(Math.hypot(x - prevX, z - prevZ) / 0.38)))
        : 1;
    const startX = prevX ?? x;
    const startZ = prevZ ?? z;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (steps > 1 && s === 1) {
        nx = THREE.MathUtils.lerp(startX, x, t);
        nz = THREE.MathUtils.lerp(startZ, z, t);
      } else if (steps > 1) {
        nx = THREE.MathUtils.lerp(nx, x, 1 / (steps - s + 1));
        nz = THREE.MathUtils.lerp(nz, z, 1 / (steps - s + 1));
      }

      // 3 iterative capsule relaxation passes so corners/thick walls NEVER tunnel!
      for (let pass = 0; pass < 3; pass++) {
        for (const box of this.colliders) {
          if (this.doorColliderSet.has(box)) {
            const door = this.doors.find((d) => d.collider === box);
            if (door && door.openProgress > 0.55) continue;
          }
          if (y + 1.8 < box.minY || y > box.maxY - 0.35) continue;
          const closestX = THREE.MathUtils.clamp(nx, box.minX, box.maxX);
          const closestZ = THREE.MathUtils.clamp(nz, box.minZ, box.maxZ);
          const dx = nx - closestX;
          const dz = nz - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < radius * radius) {
            collided = true;
            if (distSq > 0.0001) {
              const d = Math.sqrt(distSq);
              nx += (dx / d) * (radius - d);
              nz += (dz / d) * (radius - d);
            } else {
              // Inside box: push cleanly out of nearest horizontal face
              const dLeft = Math.abs(nx - box.minX);
              const dRight = Math.abs(box.maxX - nx);
              const dTop = Math.abs(nz - box.minZ);
              const dBottom = Math.abs(box.maxZ - nz);
              const m = Math.min(dLeft, dRight, dTop, dBottom);
              if (m === dLeft) nx = box.minX - radius;
              else if (m === dRight) nx = box.maxX + radius;
              else if (m === dTop) nz = box.minZ - radius;
              else nz = box.maxZ + radius;
            }
          }
        }

        for (const bp of this.builtPieces) {
          if (bp.type !== 'wall') continue;
          if (y + 1.75 < bp.y || y > bp.y + BUILD_HEIGHT - 0.3) continue;
          const dx = nx - bp.x;
          const dz = nz - bp.z;
          const cosR = Math.cos(-bp.rotY);
          const sinR = Math.sin(-bp.rotY);
          const lx = dx * cosR - dz * sinR;
          const lz = dx * sinR + dz * cosR;
          const halfW = BUILD_GRID * 0.52;
          const thick = 0.62;
          if (Math.abs(lx) < halfW && Math.abs(lz) < thick) {
            collided = true;
            const pushZ = lz >= 0 ? thick - lz : -thick - lz;
            const wCos = Math.cos(bp.rotY);
            const wSin = Math.sin(bp.rotY);
            nx += pushZ * wSin;
            nz += pushZ * wCos;
          }
        }
      }
    }

    const clampedX = THREE.MathUtils.clamp(nx, -MAP_HALF + 35, MAP_HALF - 35);
    const clampedZ = THREE.MathUtils.clamp(nz, -MAP_HALF + 35, MAP_HALF - 35);
    if (clampedX !== nx || clampedZ !== nz) collided = true;
    return { x: clampedX, z: clampedZ, collided };
  }

  private segmentHitsStaticCollider(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ): { x: number; y: number; z: number } | null {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    let bestT = 2;

    for (const box of this.colliders) {
      if (this.doorColliderSet.has(box)) {
        const door = this.doors.find((d) => d.collider === box);
        if (door && door.openProgress > 0.55) continue;
      }
      if (
        Math.max(x0, x1) < box.minX ||
        Math.min(x0, x1) > box.maxX ||
        Math.max(y0, y1) < box.minY ||
        Math.min(y0, y1) > box.maxY ||
        Math.max(z0, z1) < box.minZ ||
        Math.min(z0, z1) > box.maxZ
      ) {
        continue;
      }
      let tmin = 0;
      let tmax = 1;
      const checkAxis = (p0: number, d: number, bmin: number, bmax: number) => {
        if (Math.abs(d) < 1e-6) {
          return p0 >= bmin && p0 <= bmax;
        }
        let t1 = (bmin - p0) / d;
        let t2 = (bmax - p0) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        return tmin <= tmax;
      };
      if (
        checkAxis(x0, dx, box.minX, box.maxX) &&
        checkAxis(y0, dy, box.minY, box.maxY) &&
        checkAxis(z0, dz, box.minZ, box.maxZ) &&
        tmin < bestT
      ) {
        bestT = tmin;
      }
    }

    if (bestT <= 1) {
      return {
        x: x0 + dx * bestT,
        y: y0 + dy * bestT,
        z: z0 + dz * bestT,
      };
    }
    return null;
  }

  private spawnImpactSpark(x: number, y: number, z: number, color = '#FDE047') {
    for (let i = 0; i < 4; i++) {
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
      );
      spark.position.set(
        x + (Math.random() - 0.5) * 0.4,
        y + (Math.random() - 0.5) * 0.4,
        z + (Math.random() - 0.5) * 0.4
      );
      this.scene.add(spark);
      this.explosions.push({ mesh: spark, age: 0, maxAge: 0.24, isSmoke: true, vy: 1.8 });
    }
  }

  private updatePlayer(dt: number) {
    if (this.phase === 'bus') {
      if (!this.mapReady) {
        return;
      }
      this.busProgress += dt / this.busDuration;
      if (this.busProgress >= 0.94) {
        this.jumpFromBus();
        return;
      }
      this.busMesh.position.lerpVectors(this.busStart, this.busEnd, this.busProgress);
      this.px = this.busMesh.position.x;
      this.py = this.busMesh.position.y;
      this.pz = this.busMesh.position.z;

      // Colorful exhaust trail & bus motor sound
      this.busSmokeCooldown = Math.max(0, this.busSmokeCooldown - dt);
      if (this.busSmokeCooldown <= 0) {
        this.busSmokeCooldown = 0.08;
        const smokeCols = ['#00E5FF', '#FFE600', '#FF2E88', '#F8FAFC'];
        const col = smokeCols[Math.floor(Math.random() * smokeCols.length)];
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.95, 0),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 })
        );
        const fwd = _vec3A.subVectors(this.busEnd, this.busStart).normalize();
        puff.position.set(
          this.px - fwd.x * 6.5 + (Math.random() - 0.5) * 1.4,
          this.py + 1.1 + (Math.random() - 0.5) * 0.6,
          this.pz - fwd.z * 6.5 + (Math.random() - 0.5) * 1.4
        );
        this.scene.add(puff);
        this.explosions.push({ mesh: puff, age: 0, maxAge: 0.75, isSmoke: true, vy: 1.6 });
      }
      this.busMotorCooldown = Math.max(0, this.busMotorCooldown - dt);
      if (this.busMotorCooldown <= 0) {
        this.busMotorCooldown = 0.16;
        soundEngine.playBusEnginePulse();
      }
      return;
    }

    if (this.busProgress < 1.2) {
      this.busProgress += dt / this.busDuration;
      this.busMesh.position.lerpVectors(this.busStart, this.busEnd, this.busProgress);
    } else {
      this.busMesh.visible = false;
    }

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    let inputForward = 0;
    let inputRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;

    // Combine touch joystick seamlessly
    inputRight += this.touchMoveX;
    inputForward += this.touchMoveY;

    const inputMag = Math.hypot(inputRight, inputForward);
    let moveX = fwdX * inputForward + rightX * inputRight;
    let moveZ = fwdZ * inputForward + rightZ * inputRight;
    const moveLen = Math.hypot(moveX, moveZ);
    if (moveLen > 1.0) {
      moveX /= moveLen;
      moveZ /= moveLen;
    }

    if (this.phase === 'skydive') {
      const groundY = Math.max(
        -0.4,
        groundHeightAt(this.px, this.pz),
        this.getWalkableFloorHeight(this.px, this.pz, this.py)
      );
      const alt = this.py - groundY;
      if (alt < 22 && !this.gliderOpen) {
        this.gliderOpen = true;
        this.playerRig.gliderGroup.visible = true;
      }
      const horizSpeed = this.gliderOpen ? 24 : 20;
      const fallSpeed = this.gliderOpen ? -8.5 : inputForward > 0.3 ? -28 : -19;
      this.px += moveX * horizSpeed * dt;
      this.pz += moveZ * horizSpeed * dt;
      this.pvy = THREE.MathUtils.damp(this.pvy, fallSpeed, 6, dt);
      this.py += this.pvy * dt;

      if (this.py <= groundY + 0.1) {
        this.py = groundY;
        this.pvy = 0;
        this.gliderOpen = false;
        this.playerRig.gliderGroup.visible = false;
        this.phase = 'combat';
        this.updateWeaponVisibility();
        const landedPoi = getCurrentPOIId(this.px, this.pz);
        if (landedPoi && !this.visitedPois.has(landedPoi)) {
          this.visitedPois.add(landedPoi);
          this.callbacks.onQuestEvent('poi_visit', landedPoi);
        }
        this.statusBanner = `Pousou em ${getCurrentPOIName(this.px, this.pz)}!`;
        this.statusBannerTimer = 3.2;
      }
    } else if (this.phase === 'combat' && this.activeVehicle) {
      // VEHICLE DRIVING PHYSICS, DRIFT, DOORS & COLLISIONS
      const veh = this.activeVehicle;
      const throttle =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        this.touchMoveY +
        this.touchVehicleThrottle;
      const steerInput =
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        this.touchMoveX;

      const isDrift = (this.keys.has('Space') || this.touchDriftHeld) && Math.abs(veh.speed) > 9;
      if (!isDrift && this.drifting && this.driftCharge > 0.65) {
        veh.speed = Math.min(veh.kind === 'jeep_green' ? 34 : 44, veh.speed + 8.5);
      }
      this.drifting = isDrift;
      this.driftCharge = isDrift ? this.driftCharge + dt : 0;

      const maxSpd = veh.kind === 'jeep_green' ? 30 : veh.kind === 'gold_rare' ? 38 : 40;
      const accel = veh.kind === 'jeep_green' ? 25 : 34;
      const clampedThr = THREE.MathUtils.clamp(throttle, -1, 1);

      if (Math.abs(clampedThr) > 0.05) {
        veh.speed = THREE.MathUtils.clamp(veh.speed + clampedThr * accel * dt, -14, maxSpd);
      } else {
        veh.speed = THREE.MathUtils.damp(veh.speed, 0, isDrift ? 1.5 : 3.2, dt);
      }

      const steerAmt = THREE.MathUtils.clamp(steerInput, -1, 1);
      veh.steer = THREE.MathUtils.damp(veh.steer, steerAmt * 0.48, 10, dt);
      if (Math.abs(veh.speed) > 0.8) {
        const dirSign = veh.speed >= 0 ? 1 : -1;
        const turnMult = isDrift ? 2.85 : 1.95;
        veh.yaw += steerAmt * turnMult * dirSign * dt * Math.min(1, Math.abs(veh.speed) / 8);
      }

      const vx = Math.sin(veh.yaw) * veh.speed;
      const vz = Math.cos(veh.yaw) * veh.speed;
      const nx = veh.x + vx * dt;
      const nz = veh.z + vz * dt;
      const resolved = this.resolveHorizontalCollisions(nx, veh.y, nz, 1.55, veh.x, veh.z);
      if (resolved.collided && Math.abs(veh.speed) > 4) {
        veh.speed = -veh.speed * 0.28;
        this.spawnImpactSpark(resolved.x, veh.y + 0.8, resolved.z, '#FDE047');
      }

      // Smash weak built walls on high-speed impact!
      for (let bi = this.builtPieces.length - 1; bi >= 0; bi--) {
        const bp = this.builtPieces[bi];
        if (Math.hypot(bp.x - resolved.x, bp.z - resolved.z) < 2.6 && Math.abs(bp.y - veh.y) < 3.5) {
          if (Math.abs(veh.speed) > 12) {
            this.damageBuildPiece(bp, 220);
            veh.hp = Math.max(0, veh.hp - 18);
          }
        }
      }

      veh.x = resolved.x;
      veh.z = resolved.z;
      veh.y = Math.max(
        -0.2,
        groundHeightAt(veh.x, veh.z),
        this.getWalkableFloorHeight(veh.x, veh.z, veh.y)
      );
      veh.rig.root.position.set(veh.x, veh.y, veh.z);
      veh.rig.root.rotation.y = veh.yaw + (isDrift ? steerAmt * 0.28 : 0);
      veh.rig.frontLeftPivot.rotation.y = veh.steer;
      veh.rig.frontRightPivot.rotation.y = veh.steer;
      veh.rig.steeringWheel.rotation.z = -veh.steer * 1.9;
      veh.rig.wheelMeshes.forEach((w) => {
        w.rotation.x += veh.speed * dt * 2.2;
      });

      // Drift Tire Smoke & Screech Audio
      this.tireSmokeCooldown = Math.max(0, this.tireSmokeCooldown - dt);
      this.driftSoundCooldown = Math.max(0, this.driftSoundCooldown - dt);
      if (isDrift && this.tireSmokeCooldown <= 0) {
        this.tireSmokeCooldown = 0.05;
        for (const side of [-0.95, 0.95]) {
          const ts = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.28, 0),
            new THREE.MeshBasicMaterial({ color: '#E2E8F0', transparent: true, opacity: 0.58 })
          );
          ts.position.set(
            veh.x - Math.sin(veh.yaw) * 1.65 + Math.cos(veh.yaw) * side,
            veh.y + 0.35,
            veh.z - Math.cos(veh.yaw) * 1.65 - Math.sin(veh.yaw) * side
          );
          this.scene.add(ts);
          this.explosions.push({ mesh: ts, age: 0, maxAge: 0.42, isSmoke: true, vy: 1.4 });
        }
        if (this.driftSoundCooldown <= 0) {
          this.driftSoundCooldown = 0.14;
          soundEngine.playDriftScreech();
        }
      }

      // Exhaust smoke & Engine pulse audio
      this.exhaustSmokeCooldown = Math.max(0, this.exhaustSmokeCooldown - dt);
      if (Math.abs(veh.speed) > 4 && this.exhaustSmokeCooldown <= 0) {
        this.exhaustSmokeCooldown = 0.08;
        const exMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(veh.hp < veh.maxHp * 0.35 ? 0.38 : 0.24, 0),
          new THREE.MeshBasicMaterial({
            color: veh.hp < veh.maxHp * 0.35 ? '#18181B' : '#CBD5E1',
            transparent: true,
            opacity: 0.45,
          })
        );
        exMesh.position.set(
          veh.x - Math.sin(veh.yaw) * 2.4,
          veh.y + 0.55,
          veh.z - Math.cos(veh.yaw) * 2.4
        );
        this.scene.add(exMesh);
        this.explosions.push({ mesh: exMesh, age: 0, maxAge: 0.45, isSmoke: true, vy: 1.5 });
      }
      this.engineSoundCooldown = Math.max(0, this.engineSoundCooldown - dt);
      if (Math.abs(veh.speed) > 2 && this.engineSoundCooldown <= 0) {
        this.engineSoundCooldown = 0.09;
        soundEngine.playCarEnginePulse(Math.abs(veh.speed) / maxSpd, veh.kind);
      }

      // Ram enemies!
      if (Math.abs(veh.speed) > 9) {
        for (const bot of this.bots) {
          if (!bot.alive || bot.isAlly) continue;
          if (Math.hypot(bot.x - veh.x, bot.z - veh.z) < 2.5 && Math.abs(bot.y - veh.y) < 2.8) {
            const ramDmg = Math.round(Math.abs(veh.speed) * 2.8);
            this.applyDamageToBot(bot, ramDmg, false, 'player', this.saveData.playerName, veh.name);
            bot.x += Math.sin(veh.yaw) * 3.5;
            bot.z += Math.cos(veh.yaw) * 3.5;
            veh.hp = Math.max(0, veh.hp - 12);
          }
        }
      }

      this.px = veh.x;
      this.py = veh.y + 0.35;
      this.pz = veh.z;
      this.pvx = vx;
      this.pvz = vz;
      this.wasAirborne = false;

      if (veh.hp <= 0) {
        veh.destroyed = true;
        veh.rig.root.visible = false;
        this.applyVehicleHeadlights(veh);
        this.activeVehicle = null;
        this.drifting = false;
        this.px += 3.0;
        this.updateWeaponVisibility();
        this.triggerExplosion(veh.x, veh.y + 1.2, veh.z, 'env', -1, 'Explosão de Veículo');
        this.statusBanner = 'Seu veículo explodiu!';
        this.statusBannerTimer = 2.8;
      }
    } else if (this.phase === 'combat') {
      this.drifting = false;
      const isAds = this.mouseDownRight || this.touchAdsActive;
      const wantsSprint =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchSprintActive ||
        inputMag > 0.86;
      const crouching =
        (this.keys.has('ControlLeft') || this.crouchToggled || this.touchCrouchActive) &&
        this.phase === 'combat';

      // Stamina system (100 -> drains while sprinting, regenerates when not sprinting)
      const tryingToMove = moveLen > 0.08;
      if (this.emoteTimer > 0 && (tryingToMove || crouching || this.keys.has('Space'))) {
        this.emoteTimer = 0;
      }
      if (this.stamina <= 0.5) {
        this.sprintExhausted = true;
      } else if (this.stamina >= 18) {
        this.sprintExhausted = false;
      }
      // Allows Sprint + Shoot and Sprint + Heal seamlessly!
      const sprinting = wantsSprint && tryingToMove && !this.sprintExhausted && !crouching && !isAds;
      if (sprinting) {
        this.stamina = Math.max(0, this.stamina - 18 * dt);
      } else {
        this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);
      }

      // Trigger combat slide (3m forward impulse + dust puffs) when crouching while sprinting!
      if (crouching && wantsSprint && tryingToMove && this.slidingTimer <= 0 && !this.isSwimming && this.pvy <= 0.1) {
        this.slidingTimer = 0.65;
        this.spawnImpactSpark(this.px, this.py + 0.15, this.pz, '#E2E8F0');
      }
      if (!crouching || this.isSwimming) {
        this.slidingTimer = Math.max(0, this.slidingTimer - dt * 2.5);
      } else {
        this.slidingTimer = Math.max(0, this.slidingTimer - dt);
        if (this.slidingTimer <= 0 && this.crouchToggled && !this.keys.has('ControlLeft')) {
          // End slide cleanly
          this.crouchToggled = false;
        }
      }

      const rawTerrainY = this.getTerrainSurfaceY(this.px, this.pz, this.py);
      const inWater = isInWaterAt(this.px, this.pz);
      const wasSwimming = this.isSwimming;
      this.isSwimming = inWater && this.py <= -0.1;
      if (this.isSwimming) {
        this.wasAirborne = false;
      }
      if (!wasSwimming && this.isSwimming) {
        soundEngine.playWaterSplash();
        for (let sp = 0; sp < 4; sp++) {
          const drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 6, 6),
            new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.85 })
          );
          drop.position.set(
            this.px + (Math.random() - 0.5) * 1.4,
            0.1,
            this.pz + (Math.random() - 0.5) * 1.4
          );
          this.scene.add(drop);
          this.explosions.push({ mesh: drop, age: 0, maxAge: 0.45, isSmoke: true, vy: 2.6 });
        }
      }

      let baseSpeed = this.slidingTimer > 0
        ? 17.6
        : this.isSwimming
          ? 7.4
          : crouching
            ? 5.8
            : sprinting
              ? 14.2
              : 9.4;

      // Slower walking while healing (allows Sprint + Heal!)
      if (this.isUsingHeal) {
        baseSpeed *= 0.55;
      }

      // Slope physics: walk slower uphill on mountain slopes & slide if extremely steep
      const slopeInfo = terrainSlopeAt(this.px, this.pz);
      const slopeNextY = groundHeightAt(this.px + moveX * 1.0, this.pz + moveZ * 1.0);
      if (tryingToMove && slopeNextY > rawTerrainY + 0.35 && slopeInfo.slope > 0.32) {
        baseSpeed *= THREE.MathUtils.clamp(1.0 - slopeInfo.slope * 0.42, 0.38, 1.0);
      }

      this.pvx = moveX * baseSpeed;
      this.pvz = moveZ * baseSpeed;
      if (slopeInfo.slope > 1.25 && rawTerrainY > 28 && !this.isSwimming) {
        this.pvx += slopeInfo.downX * 6.5;
        this.pvz += slopeInfo.downZ * 6.5;
      }

      const terrainY = Math.max(-0.55, rawTerrainY);
      const floorY = Math.max(terrainY, this.getWalkableFloorHeight(this.px, this.pz, this.py));
      const grounded = this.py <= floorY + 0.16 && this.pvy <= 0.15;

      if (grounded && this.keys.has('Space') && !this.isSwimming) {
        this.pvy = 6.2;
        this.jumpBob = 0.25;
        this.wasAirborne = true;
        this.fallPeakY = this.py;
        this.crouchToggled = false;
        this.touchCrouchActive = false;
        this.emoteTimer = 0;
      } else if (this.isSwimming) {
        this.pvy = THREE.MathUtils.damp(this.pvy, 0, 8, dt);
        this.py = Math.max(-0.55, this.py);
      } else if (grounded && tryingToMove) {
        this.pvy = 0;
      } else if (!grounded) {
        this.pvy -= 9.8 * dt;
      }

      const prevPx = this.px;
      const prevPz = this.pz;
      const nextX = this.px + this.pvx * dt;
      const nextZ = this.pz + this.pvz * dt;
      const resolved = this.resolveHorizontalCollisions(nextX, this.py, nextZ, 0.48, this.px, this.pz);
      this.px = resolved.x;
      this.pz = resolved.z;
      this.py += this.pvy * dt;

      const actualStepDist = Math.hypot(this.px - prevPx, this.pz - prevPz);
      if (grounded && !this.isSwimming && actualStepDist > 0.008) {
        this.stridePhase += actualStepDist * (crouching ? 2.1 : 1.55);
        const stepIdx = Math.floor(this.stridePhase / Math.PI);
        if (stepIdx !== this.prevStepCycle) {
          this.prevStepCycle = stepIdx;
          const surface = isInWaterAt(this.px, this.pz)
            ? 'water'
            : this.px < -300 && this.pz > 300
              ? 'snow'
              : floorY > terrainY + 0.35 || (Math.abs(this.px) < 155 && Math.abs(this.pz + 485) < 155)
                ? 'stone'
                : 'grass';
          soundEngine.playFootstep(surface, sprinting);
        }
      }

      const newTerrainY = Math.max(-0.55, this.getTerrainSurfaceY(this.px, this.pz, this.py));
      const newFloorY = Math.max(
        newTerrainY,
        this.getWalkableFloorHeight(this.px, this.pz, this.py)
      );

      // Step up stairs/ramps/slopes + peak fall tracking
      if (grounded && newFloorY > this.py && newFloorY - this.py <= 1.35) {
        this.py = newFloorY;
        this.pvy = 0;
        this.wasAirborne = false;
      } else if (this.py <= newFloorY) {
        if (this.wasAirborne) {
          const dropHeight = this.fallPeakY - newFloorY;
          this.wasAirborne = false;
          if (dropHeight > 15 && !isInWaterAt(this.px, this.pz)) {
            const fallDmg = Math.min(100, Math.round((dropHeight - 15) * 8.5));
            this.applyDamageToPlayer(fallDmg, 'Queda', 'Gravidade');
            soundEngine.playLanding(true);
            this.spawnImpactSpark(this.px, newFloorY + 0.15, this.pz, '#CBD5E1');
            this.jumpBob = -0.34;
            this.landSquashTimer = 0.26;
          } else if (dropHeight > 2.4) {
            soundEngine.playLanding(false);
            this.spawnImpactSpark(this.px, newFloorY + 0.12, this.pz, '#E2E8F0');
            this.jumpBob = -0.22;
            this.landSquashTimer = 0.22;
          }
        } else if (this.pvy < -5) {
          this.jumpBob = -0.22;
          this.landSquashTimer = 0.18;
        }
        this.py = newFloorY;
        this.pvy = 0;
      } else if (!this.isSwimming) {
        if (!this.wasAirborne) {
          this.wasAirborne = true;
          this.fallPeakY = this.py;
        } else {
          this.fallPeakY = Math.max(this.fallPeakY, this.py);
        }
      }

      // Resgate anti-void caso caia abaixo do terreno ou da ilha
      if (this.py < WATER_LEVEL - 8 || this.py < newTerrainY - 2.5) {
        const rescueY = Math.max(2, groundHeightAt(this.px, this.pz));
        this.py = rescueY + 0.5;
        this.pvy = 0;
        this.wasAirborne = false;
      }

      // Dynamic crosshair spread for HUD
      const activeItem = this.activeSlot >= 0 ? this.inventory[this.activeSlot] : null;
      const activeSpec = activeItem ? WEAPONS[activeItem.specId] : null;
      const baseSpread = activeSpec ? activeSpec.spread * 320 : 10;
      const moveSpread = tryingToMove ? (sprinting ? 14 : 7) : 0;
      const airSpread = this.wasAirborne ? 14 : 0;
      const crouchBonus = crouching ? -4 : 0;
      const adsScale = isAds ? 0.42 : 1;
      const targetSpread = Math.max(
        5,
        (baseSpread + moveSpread + airSpread + crouchBonus + this.recoilKick * 12) * adsScale
      );
      this.crosshairSpread = THREE.MathUtils.damp(this.crosshairSpread, targetSpread, 14, dt);

      // Continuous [E] / Revive button hold for downed allies!
      if (this.keys.has('KeyE') || this.touchReviveHeld) {
        for (const bot of this.bots) {
          if (bot.alive && bot.isAlly && bot.isDowned) {
            const d = Math.hypot(bot.x - this.px, bot.z - this.pz);
            if (d < 4.2 && Math.abs(bot.y - this.py) < 3.5) {
              bot.reviveProgress = Math.min(1, bot.reviveProgress + dt / 2.2);
              if (bot.reviveProgress >= 1) {
                bot.isDowned = false;
                bot.hp = 60;
                bot.reviveProgress = 0;
                soundEngine.playHeal();
                this.statusBanner = `${bot.name} revivido!`;
                this.statusBannerTimer = 2.6;
              }
              break;
            }
          }
        }
      }

      for (const vent of this.thermalVents) {
        if (Math.hypot(this.px - vent.x, this.pz - vent.z) < vent.radius && Math.abs(this.py - vent.y) < 5) {
          this.phase = 'skydive';
          this.wasAirborne = false;
          this.py += 8;
          this.pvy = 32;
          this.gliderOpen = true;
          this.playerRig.gliderGroup.visible = true;
          this.statusBanner = 'Corrente Térmica! Planador aberto!';
          this.statusBannerTimer = 2.6;
          soundEngine.playChestOpen();
          break;
        }
      }

      const poiId = getCurrentPOIId(this.px, this.pz);
      if (poiId && !this.visitedPois.has(poiId)) {
        this.visitedPois.add(poiId);
        this.callbacks.onQuestEvent('poi_visit', poiId);
      }

      if ((this.mouseDownLeft || this.touchFireDown) && !this.buildMode) {
        if (this.activeSlot === -1) {
          this.swingPickaxe();
        } else if (this.activeSlot >= 0) {
          const item = this.inventory[this.activeSlot];
          const spec = item ? WEAPONS[item.specId] : null;
          if (spec && (spec.category === 'ar' || spec.category === 'smg' || spec.category === 'pistol')) {
            this.tryFireOrUseSlot();
          }
        }
      }

      if (this.isReloading && this.activeSlot >= 0) {
        const item = this.inventory[this.activeSlot];
        const spec = item ? WEAPONS[item.specId] : null;
        if (item && spec) {
          this.reloadElapsed += dt;
          if (this.reloadElapsed >= spec.reloadTime) {
            const needed = spec.magSize - item.ammoInMag;
            const take = Math.min(needed, this.ammoReserve);
            item.ammoInMag += take;
            this.ammoReserve -= take;
            this.isReloading = false;
            this.reloadElapsed = 0;
            soundEngine.playReloadClick('finish');
          }
        } else {
          this.isReloading = false;
        }
      }

      if (this.isUsingHeal && this.activeSlot >= 0) {
        const item = this.inventory[this.activeSlot];
        const spec = item ? WEAPONS[item.specId] : null;
        if (item && spec && spec.isHeal) {
          this.healElapsed += dt;
          if (this.healElapsed >= (spec.useTime ?? 2)) {
            if (spec.healHp) this.hp = Math.min(100, this.hp + spec.healHp);
            if (spec.healShield) {
              const cap = spec.maxShieldCap ?? 100;
              this.shield = Math.min(cap, Math.max(this.shield, Math.min(cap, this.shield + spec.healShield)));
            }
            item.count -= 1;
            if (item.count <= 0) {
              this.inventory[this.activeSlot] = null;
            }
            this.isUsingHeal = false;
            this.healElapsed = 0;
            this.updateWeaponVisibility();
          }
        } else {
          this.isUsingHeal = false;
        }
      }

      if (this.buildMode && this.buildEnabled) {
        const { x, y, z, rotY } = this.getGhostTransform();
        this.ghostMesh.visible = true;
        this.ghostMesh.position.set(x, y, z);
        this.ghostMesh.rotation.y = rotY;
        this.ghostMesh.material =
          this.materials[this.selectedMaterial] >= 10 ? this.ghostValidMat : this.ghostInvalidMat;
      } else {
        this.ghostMesh.visible = false;
      }
    }

    // Animate car door swing on all vehicles
    for (const v of this.vehicles) {
      if (v.doorAnim > 0) {
        v.doorAnim = Math.max(0, v.doorAnim - dt * 2.4);
        v.rig.doorPivot.rotation.y = -Math.sin(v.doorAnim * Math.PI) * 1.15;
      }
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.activeVehicle ? this.activeVehicle.yaw : this.camYaw + Math.PI;
    const t = this.timer.getElapsed();
    const speedMag = Math.hypot(this.pvx, this.pvz);
    const moving = speedMag > 0.5 && this.phase === 'combat' && !this.activeVehicle;
    const crouching =
      (this.keys.has('ControlLeft') || this.crouchToggled || this.touchCrouchActive) &&
      this.phase === 'combat';
    const isAds = (this.mouseDownRight || this.touchAdsActive) && !this.buildMode && this.phase === 'combat';
    const airborne = this.phase === 'combat' && !this.activeVehicle && !this.isSwimming && Math.abs(this.pvy) > 1.2;
    const inStorm = Math.hypot(this.px - this.stormCenter.x, this.pz - this.stormCenter.z) > this.stormRadius;

    this.recoilKick = Math.max(0, this.recoilKick - dt * 7.5);
    this.chestOpenAnimTimer = Math.max(0, this.chestOpenAnimTimer - dt);
    this.pickupAnimTimer = Math.max(0, this.pickupAnimTimer - dt);
    this.smileTimer = Math.max(0, this.smileTimer - dt);
    this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
    this.jumpBob = THREE.MathUtils.damp(this.jumpBob, 0, 10, dt);
    this.playerRig.weaponGroup.position.z =
      (this.playerRig.isGlb ? 0.22 : 0.24) - this.recoilKick * 0.08;
    this.playerRig.chestMesh.scale.z = 1 + Math.sin(t * 2.5) * 0.04;

    // Natural ~3.1s periodic blink + subtle idle look-around
    const blinkCycle = (t * 0.32) % 1;
    const blinkAmt = blinkCycle > 0.945 ? Math.sin(((blinkCycle - 0.945) / 0.055) * Math.PI) : 0;
    this.playerRig.blink(blinkAmt);
    const targetHeadYaw =
      !moving && !isAds && !this.activeVehicle && this.emoteTimer <= 0
        ? Math.sin(t * 0.72) * 0.1
        : 0;
    this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(
      this.playerRig.headGroup.rotation.y,
      targetHeadYaw,
      8,
      dt
    );

    // 5 Dynamic Facial Expressions + Hand Finger Grip
    if (this.emoteTimer > 0) {
      this.playerRig.setExpression('dance');
    } else if (this.hp < 35 || inStorm) {
      this.playerRig.setExpression('scared');
    } else if (this.recoilKick > 0.1 || isAds) {
      this.playerRig.setExpression('angry');
    } else if (this.smileTimer > 0) {
      this.playerRig.setExpression('smile');
    } else {
      this.playerRig.setExpression('normal');
    }

    if (this.activeVehicle) {
      this.playerRig.setHandGrip(0.95, 0.95);
      this.playerRig.bodyGroup.position.y = -0.18;
      this.playerRig.bodyGroup.scale.y = 0.88;
      this.playerRig.bodyGroup.rotation.x = 0.08;
      this.playerRig.leftLeg.rotation.x = -1.28;
      this.playerRig.rightLeg.rotation.x = -1.28;
      this.playerRig.leftCalfPivot.rotation.x = 1.1;
      this.playerRig.rightCalfPivot.rotation.x = 1.1;
      this.playerRig.leftArm.rotation.x = -0.95;
      this.playerRig.rightArm.rotation.x = -0.95;
      this.playerRig.leftForearmPivot.rotation.x = -0.45;
      this.playerRig.rightForearmPivot.rotation.x = -0.45;
      this.playerRig.leftArm.rotation.z = 0.12;
      this.playerRig.rightArm.rotation.z = -0.12;
    } else if (this.slidingTimer > 0) {
      this.playerRig.setHandGrip(0.4, 0.9);
      this.playerRig.bodyGroup.position.y = -0.34;
      this.playerRig.bodyGroup.scale.y = 0.82;
      this.playerRig.bodyGroup.rotation.x = -0.42;
      this.playerRig.leftLeg.rotation.x = -1.1;
      this.playerRig.leftCalfPivot.rotation.x = 0.15;
      this.playerRig.rightLeg.rotation.x = 0.25;
      this.playerRig.rightCalfPivot.rotation.x = 1.15;
      this.playerRig.leftArm.rotation.x = 0.55;
      this.playerRig.rightArm.rotation.x = isAds || this.activeSlot >= 0 ? -1.25 : 0.45;
    } else if (this.isSwimming) {
      this.playerRig.setHandGrip(0.15, 0.15);
      this.playerRig.bodyGroup.position.y = -0.25 + Math.sin(t * 6) * 0.06;
      this.playerRig.bodyGroup.rotation.x = 1.05;
      this.playerRig.leftArm.rotation.x = -1.4 + Math.sin(t * 7) * 0.85;
      this.playerRig.rightArm.rotation.x = -1.4 + Math.cos(t * 7) * 0.85;
      this.playerRig.leftLeg.rotation.x = Math.sin(t * 9) * 0.45;
      this.playerRig.rightLeg.rotation.x = -Math.sin(t * 9) * 0.45;
      this.playerRig.leftCalfPivot.rotation.x = 0.2;
      this.playerRig.rightCalfPivot.rotation.x = 0.2;
    } else {
      const landDip = this.landSquashTimer > 0 ? Math.sin((this.landSquashTimer / 0.26) * Math.PI) * 0.14 : 0;
      const targetBodyY = (crouching ? -0.24 : moving ? Math.abs(Math.sin(this.stridePhase)) * 0.055 : Math.sin(t * 2.2) * 0.02) - landDip;
      const targetBodyScaleY = (crouching ? 0.74 : 0.88) - landDip * 0.45;
      this.playerRig.bodyGroup.position.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.position.y, targetBodyY, 14, dt);
      this.playerRig.bodyGroup.scale.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.scale.y, targetBodyScaleY, 14, dt);
      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyGroup.rotation.x,
        this.chestOpenAnimTimer > 0 || this.pickupAnimTimer > 0
          ? 0.24
          : moving
            ? speedMag > 11
              ? 0.18
              : 0.1
            : isAds
              ? 0.05
              : 0,
        12,
        dt
      );

      const hairFlutter = moving ? 0.18 : 0.04;
      const hairVertOffset = THREE.MathUtils.clamp(-this.pvy * 0.015, -0.25, 0.25);
      for (const h of this.playerRig.hairLocks) {
        h.mesh.rotation.x = h.baseRotX + hairVertOffset + Math.sin(t * (moving ? 12 : 2.3) + h.phase) * hairFlutter;
        h.mesh.rotation.z = h.baseRotZ + Math.cos(t * (moving ? 10 : 1.8) + h.phase) * (hairFlutter * 0.65);
      }

      if (this.chestOpenAnimTimer > 0) {
        this.playerRig.setHandGrip(0.85, 0.85);
        this.playerRig.leftArm.rotation.x = -1.15;
        this.playerRig.rightArm.rotation.x = -1.15;
        this.playerRig.leftForearmPivot.rotation.x = -0.35;
        this.playerRig.rightForearmPivot.rotation.x = -0.35;
      } else if (this.pickupAnimTimer > 0) {
        const reach = Math.sin((this.pickupAnimTimer / 0.28) * Math.PI);
        this.playerRig.setHandGrip(0.25, 0.95);
        this.playerRig.rightArm.rotation.x = -1.25 * reach;
        this.playerRig.rightForearmPivot.rotation.x = -0.45 * reach;
      } else if (this.pickaxeSwing > 0) {
        this.playerRig.setHandGrip(0.3, 1.0);
        this.pickaxeSwing = Math.max(0, this.pickaxeSwing - dt);
        this.playerRig.rightArm.rotation.x = -1.6 + Math.sin(this.pickaxeSwing * 22) * 1.1;
        this.playerRig.rightForearmPivot.rotation.x = -0.45;
      } else if (this.emoteTimer > 0) {
        this.playerRig.setHandGrip(0.1, 0.1);
        this.emoteTimer = Math.max(0, this.emoteTimer - dt);
        if (this.activeEmoteAnim === 'wave') {
          this.playerRig.rightArm.rotation.z = -2.4 + Math.sin(t * 10) * 0.4;
          this.playerRig.leftArm.rotation.z = 0.15;
          this.playerRig.bodyGroup.rotation.y = Math.sin(t * 3) * 0.15;
        } else if (this.activeEmoteAnim === 'victory') {
          this.playerRig.rightArm.rotation.z = -2.7;
          this.playerRig.leftArm.rotation.z = 2.7;
          this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(t * 7)) * 0.28;
        } else if (this.activeEmoteAnim === 'floss') {
          const swing = Math.sin(t * 12);
          this.playerRig.leftArm.rotation.z = 0.5 + swing * 0.95;
          this.playerRig.rightArm.rotation.z = -0.5 + swing * 0.95;
          this.playerRig.bodyGroup.rotation.y = swing * 0.25;
        } else if (this.activeEmoteAnim === 'robot') {
          const step = Math.floor(t * 4) % 2 === 0 ? 1 : -1;
          this.playerRig.leftArm.rotation.x = step * -1.1;
          this.playerRig.rightArm.rotation.x = step * 1.1;
          this.playerRig.leftForearmPivot.rotation.x = -1.3;
          this.playerRig.rightForearmPivot.rotation.x = -1.3;
          this.playerRig.headGroup.rotation.y = step * 0.35;
        } else if (this.activeEmoteAnim === 'boom') {
          this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(t * 8)) * 0.42;
          this.playerRig.bodyGroup.rotation.y = t * 5.2;
          this.playerRig.leftArm.rotation.z = 2.1;
          this.playerRig.rightArm.rotation.z = -2.1;
        } else if (this.activeEmoteAnim === 'gold_twerk') {
          this.playerRig.bodyGroup.rotation.x = 0.28;
          this.playerRig.bodyGroup.position.y = Math.sin(t * 16) * 0.08;
          this.playerRig.leftLeg.rotation.x = -0.25;
          this.playerRig.rightLeg.rotation.x = -0.25;
          this.playerRig.leftArm.rotation.z = 0.8;
          this.playerRig.rightArm.rotation.z = -0.8;
        } else if (this.activeEmoteAnim === 'knight_spin') {
          this.playerRig.rightArm.rotation.z = -1.75;
          this.playerRig.bodyGroup.rotation.y = t * 6.0;
        } else if (this.activeEmoteAnim === 'macarena') {
          const phase = Math.floor(t * 3) % 4;
          this.playerRig.leftArm.rotation.x = phase === 0 || phase === 2 ? -1.45 : -0.4;
          this.playerRig.rightArm.rotation.x = phase === 1 || phase === 2 ? -1.45 : -0.4;
          this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(t * 6)) * 0.14;
        } else {
          this.playerRig.leftArm.rotation.z = 0.6 + Math.sin(t * 10) * 0.8;
          this.playerRig.rightArm.rotation.z = -0.6 + Math.cos(t * 10) * 0.8;
          this.playerRig.leftLeg.rotation.x = Math.sin(t * 10) * 0.4;
          this.playerRig.rightLeg.rotation.x = -Math.sin(t * 10) * 0.4;
          this.playerRig.bodyGroup.rotation.y = Math.sin(t * 5) * 0.45;
        }
      } else {
        this.playerRig.bodyGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.rotation.y, 0, 12, dt);
        const holdingGun = this.activeSlot >= 0 && !this.buildMode;
        this.playerRig.setHandGrip(isAds ? 0.9 : 0.2, holdingGun || this.activeSlot === -1 ? 0.95 : 0.2);

        const strideAmp = speedMag > 11 ? 0.74 : crouching ? 0.36 : 0.56;
        const swingSin = Math.sin(this.stridePhase);
        const swingCos = Math.cos(this.stridePhase);
        this.playerRig.leftLeg.rotation.x = airborne ? -0.42 : moving ? swingSin * strideAmp : 0;
        this.playerRig.rightLeg.rotation.x = airborne ? 0.22 : moving ? -swingSin * strideAmp : 0;
        this.playerRig.leftCalfPivot.rotation.x = airborne ? 0.85 : crouching ? 0.65 : moving ? Math.max(0, -swingCos * 0.68) : 0.04;
        this.playerRig.rightCalfPivot.rotation.x = airborne ? 0.72 : crouching ? 0.65 : moving ? Math.max(0, swingCos * 0.68) : 0.04;

        const reloadTilt = this.isReloading ? -0.35 + Math.sin(t * 14) * 0.22 : 0;
        const aimArmX = -1.38 - this.recoilKick * 0.18 + reloadTilt;
        this.playerRig.rightArm.rotation.x = holdingGun ? aimArmX : moving ? swingSin * 0.48 : 0;
        this.playerRig.leftArm.rotation.x = this.isUsingHeal
          ? -1.32 + Math.sin(t * 9) * 0.12
          : this.isReloading
            ? -1.18 - Math.sin(t * 14) * 0.22
            : isAds
              ? -1.1
              : moving
                ? -swingSin * 0.48
                : 0;
        this.playerRig.rightForearmPivot.rotation.x = holdingGun ? -0.32 + reloadTilt * 0.5 : moving ? -0.4 : -0.14;
        this.playerRig.leftForearmPivot.rotation.x = this.isUsingHeal ? -0.65 : this.isReloading ? -0.78 : isAds ? -0.55 : moving ? -0.4 : -0.14;
        this.playerRig.rightArm.rotation.z = -0.1;
        this.playerRig.leftArm.rotation.z = 0.1;
      }
    }

    this.playerRig.update?.(dt, {
      moving,
      sprinting: speedMag > 11,
      airborne,
      crouching,
      sliding: this.slidingTimer > 0,
      swimming: this.isSwimming,
      aiming: isAds,
      holdingGun: this.activeSlot >= 0 && !this.buildMode,
      pickaxeSwing: this.pickaxeSwing > 0,
      emoting: this.emoteTimer > 0,
      driving: Boolean(this.activeVehicle),
      chestOrPickup: this.chestOpenAnimTimer > 0 || this.pickupAnimTimer > 0,
      leftArmRotX: this.playerRig.leftArm.rotation.x,
      leftArmRotZ: this.playerRig.leftArm.rotation.z,
      rightArmRotX: this.playerRig.rightArm.rotation.x,
      rightArmRotZ: this.playerRig.rightArm.rotation.z,
      leftForearmRotX: this.playerRig.leftForearmPivot.rotation.x,
      rightForearmRotX: this.playerRig.rightForearmPivot.rotation.x,
      leftLegRotX: this.playerRig.leftLeg.rotation.x,
      rightLegRotX: this.playerRig.rightLeg.rotation.x,
      leftCalfRotX: this.playerRig.leftCalfPivot.rotation.x,
      rightCalfRotX: this.playerRig.rightCalfPivot.rotation.x,
      bodyRotX: this.playerRig.bodyGroup.rotation.x,
      bodyRotY: this.playerRig.bodyGroup.rotation.y,
      headRotY: this.playerRig.headGroup.rotation.y,
    });
  }

  private updateCamera(dt: number) {
    if (this.phase === 'bus') {
      const targetCam = _vec3A.set(
        this.px + Math.sin(this.camYaw) * 30,
        this.py + 5 + Math.sin(this.camPitch) * 10,
        this.pz + Math.cos(this.camYaw) * 30
      );
      this.camera.position.lerp(targetCam, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(
        this.px - Math.sin(this.camYaw) * 26,
        this.py - 5,
        this.pz - Math.cos(this.camYaw) * 26
      );
      return;
    }

    const ads = (this.mouseDownRight || this.touchAdsActive) && !this.buildMode && !this.activeVehicle && this.phase === 'combat';
    const item = this.activeSlot >= 0 ? this.inventory[this.activeSlot] : null;
    const isSniper = item && WEAPONS[item.specId]?.category === 'sniper';
    const speedMag = Math.hypot(this.pvx, this.pvz);
    const isSprinting = (speedMag > 11.2 || this.slidingTimer > 0) && !ads && !this.activeVehicle;
    const baseFov = this.resolvedGraphics.fov;
    const targetFov = ads
      ? isSniper
        ? 24
        : Math.max(38, baseFov - 28)
      : this.phase === 'skydive'
        ? Math.min(110, baseFov + 9)
        : this.activeVehicle
          ? Math.min(110, baseFov + 2 + Math.min(10, Math.abs(this.activeVehicle.speed) * 0.25))
          : isSprinting
            ? Math.min(110, baseFov + 10)
            : baseFov;

    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 10, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const baseCamDist = this.resolvedGraphics.cameraDistance;
    const camDist = this.phase === 'skydive' ? baseCamDist + 3.1 : this.activeVehicle ? baseCamDist + 3.4 : ads ? Math.max(2.2, baseCamDist * 0.48) : baseCamDist;
    const shoulder = this.activeVehicle ? 0 : ads ? 1.15 : 1.05;
    const horizDist = camDist * Math.cos(this.camPitch);
    const vertDist = camDist * Math.sin(this.camPitch);

    // Exact 0.2 recoil shake amplitude + jump camera bob
    const shakeX = this.recoilKick > 0 ? (Math.random() - 0.5) * 0.2 * this.recoilKick : 0;
    const shakeY = this.recoilKick > 0 ? 0.2 * this.recoilKick : 0;

    let desiredX = this.px + Math.sin(this.camYaw) * horizDist + Math.cos(this.camYaw) * shoulder + shakeX;
    let desiredZ = this.pz + Math.cos(this.camYaw) * horizDist - Math.sin(this.camYaw) * shoulder;
    let desiredY = Math.max(groundHeightAt(desiredX, desiredZ) + 0.6, this.py + (this.activeVehicle ? 2.8 : 2.1) + vertDist + shakeY + this.jumpBob);

    if (this.phase === 'combat') {
      const pivotY = this.py + (this.activeVehicle ? 2.2 : 1.75);
      const wallHit = this.segmentHitsStaticCollider(this.px, pivotY, this.pz, desiredX, desiredY, desiredZ);
      if (wallHit) {
        const dx = wallHit.x - this.px;
        const dy = wallHit.y - pivotY;
        const dz = wallHit.z - this.pz;
        const len = Math.max(0.01, Math.hypot(dx, dy, dz));
        const pull = Math.max(0.45, len - 0.55);
        desiredX = this.px + (dx / len) * pull;
        desiredY = pivotY + (dy / len) * pull;
        desiredZ = this.pz + (dz / len) * pull;
      }
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 18, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredY, 18, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 18, dt);

    const lookFwd = 22;
    _vec3B.set(
      this.px - Math.sin(this.camYaw) * lookFwd + Math.cos(this.camYaw) * (this.activeVehicle ? 0 : 0.4),
      this.py + 1.85 - Math.sin(this.camPitch) * lookFwd + shakeY * 0.6 + this.jumpBob * 0.5,
      this.pz - Math.cos(this.camYaw) * lookFwd - Math.sin(this.camYaw) * (this.activeVehicle ? 0 : 0.4)
    );
    this.camera.lookAt(_vec3B);

    this.keyLight.position.set(this.px + 75, this.py + 130, this.pz + 65);
    this.keyLight.target.position.set(this.px, this.py, this.pz);
  }

  private updateStorm(dt: number) {
    if (this.phase === 'bus' || this.phase === 'ended') return;

    if (this.mode === 'team_rumble' && this.teamRumbleState) {
      this.teamRumbleState = tickTeamRumbleTimer(this.teamRumbleState, dt);
      if (this.teamRumbleState.winnerTeam) {
        this.finishMatch(this.teamRumbleState.winnerTeam === 'blue');
        return;
      }
      this.stormRadius = Math.max(260, this.stormRadius - dt * 1.4);
      this.stormMesh.position.set(this.stormCenter.x, 120, this.stormCenter.z);
      this.stormMesh.scale.set(this.stormRadius, 1, this.stormRadius);
      return;
    }

    const spec = STORM_PHASES[Math.min(this.stormPhase, STORM_PHASES.length - 1)];

    this.stormTimer -= dt;
    if (!this.stormShrinking) {
      if (this.stormTimer <= 0) {
        this.stormShrinking = true;
        this.stormTimer = spec.shrinkTime;
        this.stormStartRadius = this.stormRadius;
        this.stormStartCenter = { ...this.stormCenter };
      }
    } else {
      const t = 1 - THREE.MathUtils.clamp(this.stormTimer / spec.shrinkTime, 0, 1);
      this.stormRadius = THREE.MathUtils.lerp(this.stormStartRadius, this.nextStormRadius, t);
      this.stormCenter.x = THREE.MathUtils.lerp(this.stormStartCenter.x, this.nextStormCenter.x, t);
      this.stormCenter.z = THREE.MathUtils.lerp(this.stormStartCenter.z, this.nextStormCenter.z, t);

      if (this.stormTimer <= 0) {
        this.stormShrinking = false;
        this.stormPhase = Math.min(STORM_PHASES.length - 1, this.stormPhase + 1);
        const nextSpec = STORM_PHASES[this.stormPhase];
        this.stormTimer = nextSpec.waitTime;
        this.nextStormRadius = nextSpec.targetRadius;
        this.nextStormCenter = {
          x: this.stormCenter.x + (Math.random() - 0.5) * this.stormRadius * 0.3,
          z: this.stormCenter.z + (Math.random() - 0.5) * this.stormRadius * 0.3,
        };
      }
    }

    this.stormMesh.position.set(this.stormCenter.x, 120, this.stormCenter.z);
    this.stormMesh.scale.set(Math.max(4, this.stormRadius), 1, Math.max(4, this.stormRadius));

    this.stormDamageTick += dt;
    if (this.stormDamageTick >= 1.0) {
      this.stormDamageTick = 0;
      const distPlayer = Math.hypot(this.px - this.stormCenter.x, this.pz - this.stormCenter.z);
      if (distPlayer > this.stormRadius) {
        this.hp = Math.max(0, this.hp - spec.damagePerSec);
        if (this.hp <= 0) {
          this.pushKillFeed('A Tempestade', this.saveData.playerName, 'Tempestade', true);
          this.finishMatch(false);
        }
      }

      for (const b of this.bots) {
        if (!b.alive) continue;
        if (Math.hypot(b.x - this.stormCenter.x, b.z - this.stormCenter.z) > this.stormRadius + 15) {
          b.hp -= spec.damagePerSec * 2;
          if (b.hp <= 0) {
            b.alive = false;
            this.pushKillFeed('A Tempestade', b.name, 'Tempestade', false);
            this.checkMatchVictory();
          }
        }
      }
    }
  }

  private updateBotsAndPool(dt: number) {
    this.botSkirmishTimer += dt;
    if (this.phase === 'combat' && this.botSkirmishTimer >= 2.1) {
      this.botSkirmishTimer = 0;
      if (this.mode === 'team_rumble' && this.teamRumbleState) {
        const blues = this.bots.filter((b) => b.alive && b.isAlly);
        const reds = this.bots.filter((b) => b.alive && !b.isAlly);
        if (blues.length > 0 && reds.length > 0) {
          const blueKills = Math.random() > 0.48;
          const killer = blueKills ? blues[Math.floor(Math.random() * blues.length)] : reds[Math.floor(Math.random() * reds.length)];
          const victim = blueKills ? reds[Math.floor(Math.random() * reds.length)] : blues[Math.floor(Math.random() * blues.length)];
          if (Math.hypot(victim.x - this.px, victim.z - this.pz) > 125) {
            victim.alive = false;
            victim.respawnTimer = 4.2;
            this.teamRumbleState = applyTeamRumbleKill(this.teamRumbleState, blueKills ? 'blue' : 'red');
            this.pushKillFeed(killer.name, victim.name, WEAPONS[killer.weaponId]?.name ?? 'Rifle', false);
            if (this.teamRumbleState.winnerTeam) {
              this.finishMatch(this.teamRumbleState.winnerTeam === 'blue');
            }
          }
        }
      } else {
        const distantEnemies = this.bots.filter(
          (b) => b.alive && !b.isAlly && Math.hypot(b.x - this.px, b.z - this.pz) > 195
        );
        if (distantEnemies.length >= 2) {
          const a = distantEnemies[Math.floor(Math.random() * distantEnemies.length)];
          const b = distantEnemies[Math.floor(Math.random() * distantEnemies.length)];
          if (a !== b && a.teamId !== b.teamId) {
            b.alive = false;
            this.pushKillFeed(a.name, b.name, WEAPONS[a.weaponId]?.name ?? 'Rifle', false);
            this.checkMatchVictory();
          }
        }
      }
    }

    const nearby: Array<{ bot: BotActor; dist: number }> = [];
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (this.mode === 'team_rumble' && typeof bot.respawnTimer === 'number') {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.respawnTimer = undefined;
            bot.alive = true;
            bot.hp = 100;
            bot.shield = 50;
            const sideX = bot.isAlly ? -120 : 120;
            bot.x = this.stormCenter.x + sideX + (Math.random() - 0.5) * 90;
            bot.z = this.stormCenter.z + (Math.random() - 0.5) * 140;
            bot.y = Math.max(4, groundHeightAt(bot.x, bot.z)) + 24;
          }
        }
        continue;
      }
      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.buildCooldown = Math.max(0, bot.buildCooldown - dt);

      if (!bot.dropped) {
        if (this.phase !== 'bus') {
          bot.dropDelay -= dt;
          if (bot.dropDelay <= 0) {
            bot.dropped = true;
            bot.x = this.px + (Math.random() - 0.5) * 20;
            bot.z = this.pz + (Math.random() - 0.5) * 20;
            bot.y = Math.max(groundHeightAt(bot.x, bot.z), this.py + 12);
          }
        }
        continue;
      }

      const dPlayer = Math.hypot(bot.x - this.px, bot.z - this.pz);

      if (bot.isAlly && bot.isDowned && this.phase === 'combat') {
        bot.hp -= dt * 1.4;
        if (bot.hp <= 0) {
          bot.alive = false;
          this.pushKillFeed('Sangramento', bot.name, 'Derrubado', false);
          continue;
        }
        const dx = this.px - bot.x;
        const dz = this.pz - bot.z;
        const distF = Math.hypot(dx, dz);
        if (distF > 2.4) {
          bot.x += (dx / distF) * 2.2 * dt;
          bot.z += (dz / distF) * 2.2 * dt;
          bot.yaw = Math.atan2(dx, dz);
        }
      } else if (bot.isAlly && this.phase === 'combat') {
        const angle = (parseInt(bot.id.replace(/\D/g, ''), 10) || 1) * 2.1;
        const followX = this.px + Math.cos(angle) * 9;
        const followZ = this.pz + Math.sin(angle) * 9;
        const dx = followX - bot.x;
        const dz = followZ - bot.z;
        const distF = Math.hypot(dx, dz);
        if (distF > 4) {
          const spd = distF > 35 ? 16 : 8.8;
          bot.x += (dx / distF) * spd * dt;
          bot.z += (dz / distF) * spd * dt;
          bot.yaw = Math.atan2(dx, dz);
        }
      } else {
        const distStorm = Math.hypot(bot.x - this.stormCenter.x, bot.z - this.stormCenter.z);
        if (distStorm > this.stormRadius * 0.85) {
          bot.roamX = this.stormCenter.x + (Math.random() - 0.5) * this.stormRadius * 0.5;
          bot.roamZ = this.stormCenter.z + (Math.random() - 0.5) * this.stormRadius * 0.5;
        }
        const dx = bot.roamX - bot.x;
        const dz = bot.roamZ - bot.z;
        const dr = Math.hypot(dx, dz);
        if (dr < 5) {
          bot.roamX = THREE.MathUtils.clamp(bot.x + (Math.random() - 0.5) * 135, -900, 900);
          bot.roamZ = THREE.MathUtils.clamp(bot.z + (Math.random() - 0.5) * 135, -900, 900);
        } else {
          const spd = 6.2;
          bot.x += (dx / dr) * spd * dt;
          bot.z += (dz / dr) * spd * dt;
          bot.yaw = Math.atan2(dx, dz);
        }
      }

      const gy = Math.max(-0.3, groundHeightAt(bot.x, bot.z));
      if (bot.y > gy + 0.3) {
        bot.y = Math.max(gy, bot.y - 18 * dt);
      } else {
        bot.y = gy;
      }

      if (dPlayer < 135 && this.phase === 'combat' && !bot.isDowned) {
        if (bot.isAlly) {
          const enemy = this.bots.find(
            (e) => e.alive && !e.isAlly && Math.hypot(e.x - bot.x, e.z - bot.z) < 85
          );
          if (enemy && bot.fireCooldown <= 0) {
            bot.fireCooldown = 0.75 + Math.random() * 0.5;
            bot.yaw = Math.atan2(enemy.x - bot.x, enemy.z - bot.z);
            const spec = WEAPONS[bot.weaponId];
            this.fireBotShot(bot, enemy.x, enemy.y + 1.3, enemy.z, spec.damage * 0.75, spec.color);
          }
        } else if (dPlayer < 85 && bot.fireCooldown <= 0) {
          bot.fireCooldown = 1.05 + Math.random() * 0.9;
          bot.yaw = Math.atan2(this.px - bot.x, this.pz - bot.z);
          const spec = WEAPONS[bot.weaponId];
          this.fireBotShot(bot, this.px, this.py + 1.3, this.pz, Math.round(spec.damage * 0.42), spec.color);
        }
      }

      if (dPlayer < 175 || bot.isAlly) {
        nearby.push({ bot, dist: dPlayer });
      }
    }

    nearby.sort((a, b) => a.dist - b.dist);
    const activeCount = Math.min(nearby.length, this.rigPool.length);

    for (let i = 0; i < this.rigPool.length; i++) {
      const rig = this.rigPool[i];
      if (i < activeCount) {
        const b = nearby[i].bot;
        rig.root.visible = true;
        rig.root.position.set(b.x, b.y, b.z);
        rig.root.rotation.y = b.yaw;
        rig.gliderGroup.visible = b.y > groundHeightAt(b.x, b.z) + 3.5;
        rig.setEquippedWeapon?.(b.weaponId, '#38BDF8');
        if (rig.allyRing) {
          rig.allyRing.visible = b.isAlly || this.mode === 'team_rumble';
          const ringHex = b.isDowned ? '#EF4444' : b.isAlly ? '#38BDF8' : '#EF4444';
          rig.setAllyRingColor?.(ringHex);
        }
        const t = this.timer.getElapsed();
        if (b.isDowned) {
          rig.bodyGroup.position.y = -0.62;
          rig.bodyGroup.rotation.x = 1.05;
          rig.leftLeg.rotation.x = Math.sin(t * 5) * 0.25;
          rig.rightLeg.rotation.x = -Math.sin(t * 5) * 0.25;
        } else {
          rig.bodyGroup.position.y = 0;
          rig.bodyGroup.rotation.x = 0.08;
          rig.leftLeg.rotation.x = Math.sin(t * 9 + i) * 0.45;
          rig.rightLeg.rotation.x = -Math.sin(t * 9 + i) * 0.45;
        }
        for (const h of rig.hairLocks) {
          h.mesh.rotation.x = h.baseRotX + Math.sin(t * 8 + h.phase + i) * 0.12;
        }
        rig.update?.(0.016, {
          moving: !b.isDowned,
          sprinting: false,
          airborne: b.y > groundHeightAt(b.x, b.z) + 1.5,
          crouching: b.isDowned,
          sliding: false,
          swimming: false,
          aiming: false,
          holdingGun: true,
          pickaxeSwing: false,
          emoting: false,
          driving: false,
          chestOrPickup: false,
          leftLegRotX: rig.leftLeg.rotation.x,
          rightLegRotX: rig.rightLeg.rotation.x,
          bodyRotX: rig.bodyGroup.rotation.x,
        });
      } else {
        rig.root.visible = false;
      }
    }
  }

  private fireBotShot(bot: BotActor, tx: number, ty: number, tz: number, dmg: number, color: string) {
    const dx = tx - bot.x;
    const dy = ty - (bot.y + 1.45);
    const dz = tz - bot.z;
    const len = Math.max(0.01, Math.hypot(dx, dy, dz));
    const speed = 155;
    const spread = 0.085;
    this.spawnProjectile({
      x: bot.x,
      y: bot.y + 1.45,
      z: bot.z,
      vx: (dx / len + (Math.random() - 0.5) * spread) * speed,
      vy: (dy / len + (Math.random() - 0.5) * spread) * speed,
      vz: (dz / len + (Math.random() - 0.5) * spread) * speed,
      ownerId: bot.id,
      ownerTeam: bot.teamId,
      ownerName: bot.name,
      weaponName: WEAPONS[bot.weaponId]?.name ?? 'Rifle',
      damage: dmg,
      headshotMult: 1.25,
      isRocket: false,
      color,
    });
  }

  private updateProjectilesAndLoot(dt: number) {
    const t = this.timer.getElapsed();
    updateWaterTime(t);

    // Animate Hinged Doors
    for (const d of this.doors) {
      const target = d.open ? 1 : 0;
      if (Math.abs(d.openProgress - target) > 0.005) {
        d.openProgress = THREE.MathUtils.damp(d.openProgress, target, 10, dt);
        d.pivot.rotation.y = -d.openProgress * Math.PI * 0.52;
      }
    }

    // Animate 4-Tier Chests (1.2s lid swing, beam rise, proximity hum)
    this.chestHumCooldown = Math.max(0, this.chestHumCooldown - dt);
    let nearUnopenedChest = false;
    for (const c of this.chests) {
      if (c.destroyed) continue;
      if (c.opened) {
        if (c.openAnim < 1) {
          c.openAnim = Math.min(1, c.openAnim + dt / 1.2);
          c.lidPivot.rotation.x = -c.openAnim * 1.85;
        }
        c.lightBeam.rotation.y += dt * 1.6;
        const beamMat = c.lightBeam.material as THREE.MeshBasicMaterial;
        beamMat.opacity = 0.25 + Math.sin(t * 5) * 0.14;
      } else if (this.phase === 'combat') {
        const d = Math.hypot(c.x - this.px, c.z - this.pz);
        if (d < 14 && Math.abs(c.y - this.py) < 5.5) {
          nearUnopenedChest = true;
          (c.glow.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 7) * 0.35;
        }
      }
    }
    if (nearUnopenedChest && this.chestHumCooldown <= 0) {
      this.chestHumCooldown = 1.85;
      soundEngine.playChestHum();
    }

    for (const l of this.lootPickups) {
      if (l.collected) continue;
      if (l.arcStart && l.arcEnd && l.arcDur && (l.arcAge ?? 0) < l.arcDur) {
        l.arcAge = Math.min(l.arcDur, (l.arcAge ?? 0) + dt);
        const p = l.arcAge / l.arcDur;
        l.mesh.position.lerpVectors(l.arcStart, l.arcEnd, p);
        l.mesh.position.y += Math.sin(p * Math.PI) * 1.65;
        l.mesh.rotation.y += dt * 7.5;
        l.mesh.visible = true;
      } else if (Math.hypot(l.x - this.px, l.z - this.pz) < 95) {
        l.mesh.visible = true;
        l.mesh.rotation.y += dt * 1.8;
        l.mesh.position.y = l.y + Math.sin(t * 3 + l.x) * 0.14;
      } else {
        l.mesh.visible = false;
      }
    }

    // Update Chefão Midgärd & 3 Silver Soldiers + Rainbow Shockwaves
    this.updateBossMidgard(dt, t);
    // Update Chefão Rei Britânico & 4 Royal Guards + Golden Shockwaves
    this.updateKingBoss(dt, t);

    this.animatedParts.windmillBlades.forEach((wg) => {
      wg.rotation.z += dt * 1.4;
    });
    if (this.animatedParts.ferrisWheel) {
      this.animatedParts.ferrisWheel.rotation.z += dt * 0.28;
    }
    if (this.animatedParts.sunRays) {
      this.animatedParts.sunRays.rotation.z += dt * 0.04;
    }
    this.animatedParts.aerialCrests.forEach((crest, idx) => {
      crest.rotation.y += dt * 1.2;
      crest.position.y += Math.sin(t * 2.5 + idx) * 0.02;
    });
    this.animatedParts.aerialFlags?.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(t * 3.8 + idx) * 0.24;
    });
    if (this.animatedParts.grassUniforms) {
      this.animatedParts.grassUniforms.uTime.value = t;
    }
    this.animatedParts.waterfallStrips.forEach((ws, idx) => {
      const baseY = typeof ws.userData.baseY === 'number' ? ws.userData.baseY : 20.5;
      ws.position.y = baseY + Math.sin(t * 6 + idx) * 0.7;
    });
    if (this.animatedParts.lavaPool) {
      const baseLavaY =
        typeof this.animatedParts.lavaPool.userData.baseY === 'number'
          ? this.animatedParts.lavaPool.userData.baseY
          : 58.2;
      this.animatedParts.lavaPool.position.y = baseLavaY + Math.sin(t * 2) * 0.35;
    }
    this.animatedParts.volcanoSmokePuffs.forEach((p) => {
      const cycle = (t * 0.14 + p.phase) % 1;
      const baseSmokeY = typeof p.mesh.userData.baseY === 'number' ? p.mesh.userData.baseY : 68;
      p.mesh.position.set(
        p.baseX + Math.sin(t * 1.4 + p.phase * 6) * 5,
        baseSmokeY + cycle * 95,
        p.baseZ + Math.cos(t * 1.2 + p.phase * 6) * 5
      );
      p.mesh.scale.setScalar(0.9 + cycle * 1.8);
    });
    this.animatedParts.swampFogLayers.forEach((f) => {
      f.mesh.position.y = f.baseY + Math.sin(t * 0.9 + f.phase) * 0.45;
    });

    // Airborne Dust Particles around player
    if (this.dustPoints) {
      const posAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = this.dustBaseOffsets[i * 3];
        const by = this.dustBaseOffsets[i * 3 + 1];
        const bz = this.dustBaseOffsets[i * 3 + 2];
        posAttr.setXYZ(
          i,
          this.px + bx + Math.sin(t * 0.7 + i) * 2.5,
          Math.max(1, this.py - 2 + by + Math.cos(t * 0.6 + i) * 1.2),
          this.pz + bz + Math.cos(t * 0.7 + i) * 2.5
        );
      }
      posAttr.needsUpdate = true;
    }

    // Piece-by-piece Build Assembly Pop-In Animation
    for (const bp of this.builtPieces) {
      if (bp.animProgress < 1) {
        bp.animProgress = Math.min(1, bp.animProgress + dt * 4.5);
        const s = bp.animProgress;
        const overshoot = s < 0.8 ? s / 0.8 : 1 + Math.sin(((s - 0.8) / 0.2) * Math.PI) * 0.08;
        bp.mesh.scale.set(0.3 + 0.7 * overshoot, 0.1 + 0.9 * overshoot, 0.3 + 0.7 * overshoot);
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let hit = false;
      const wallHit = this.segmentHitsStaticCollider(prevX, prevY, prevZ, p.x, p.y, p.z);
      if (wallHit) {
        hit = true;
        this.spawnImpactSpark(wallHit.x, wallHit.y, wallHit.z, '#FDE047');
        if (p.ownerId === 'player') soundEngine.playImpactSpark();
      }

      if (!hit && p.y <= groundHeightAt(p.x, p.z)) {
        hit = true;
        this.spawnImpactSpark(p.x, groundHeightAt(p.x, p.z) + 0.08, p.z, '#CBD5E1');
      }

      if (!hit) {
        for (let bi = this.builtPieces.length - 1; bi >= 0; bi--) {
          const bp = this.builtPieces[bi];
          if (Math.hypot(p.x - bp.x, p.z - bp.z) < 2.2 && p.y >= bp.y && p.y <= bp.y + BUILD_HEIGHT) {
            this.damageBuildPiece(bp, p.damage);
            this.spawnImpactSpark(p.x, p.y, p.z, '#FACC15');
            if (p.ownerId === 'player') soundEngine.playImpactSpark();
            hit = true;
            break;
          }
        }
      }

      // Hit Boss Midgärd (colossal ~3.5m hit volume!)
      if (!hit && this.boss.alive && p.ownerTeam === 0) {
        if (
          Math.hypot(p.x - this.boss.x, p.z - this.boss.z) < 1.9 &&
          p.y >= this.boss.y &&
          p.y <= this.boss.y + 3.8
        ) {
          const isCrit = p.y >= this.boss.y + 2.75;
          const finalDmg = Math.round(p.damage * (isCrit ? p.headshotMult : 1));
          if (!p.isRocket) {
            this.damageBossMidgard(finalDmg, isCrit, p.ownerId);
          }
          this.spawnImpactSpark(p.x, p.y, p.z, '#00D4FF');
          hit = true;
        }
      }

      // Hit Boss Rei Britânico (colossal 4.0m hit volume!)
      if (!hit && this.kingBoss.alive && p.ownerTeam === 0) {
        if (
          Math.hypot(p.x - this.kingBoss.x, p.z - this.kingBoss.z) < 2.1 &&
          p.y >= this.kingBoss.y &&
          p.y <= this.kingBoss.y + 4.1
        ) {
          const isCrit = p.y >= this.kingBoss.y + 3.0;
          const finalDmg = Math.round(p.damage * (isCrit ? p.headshotMult : 1));
          if (!p.isRocket) {
            this.damageKingBoss(finalDmg, isCrit, p.ownerId);
          }
          this.spawnImpactSpark(p.x, p.y, p.z, '#FFD400');
          hit = true;
        }
      }

      // Hit Royal Guards
      if (!hit && p.ownerTeam === 0) {
        for (const rg of this.royalGuards) {
          if (!rg.alive) continue;
          if (Math.hypot(p.x - rg.x, p.z - rg.z) < 1.1 && p.y >= rg.y && p.y <= rg.y + 2.3) {
            const isCrit = p.y >= rg.y + 1.6;
            const finalDmg = Math.round(p.damage * (isCrit ? p.headshotMult : 1));
            if (!p.isRocket) {
              this.damageRoyalGuard(rg, finalDmg, isCrit, p.ownerId);
            }
            this.spawnImpactSpark(p.x, p.y, p.z, '#FACC15');
            hit = true;
            break;
          }
        }
      }

      // Hit Silver Soldiers
      if (!hit && p.ownerTeam === 0) {
        for (const ss of this.silverSoldiers) {
          if (!ss.alive) continue;
          if (Math.hypot(p.x - ss.x, p.z - ss.z) < 1.1 && p.y >= ss.y && p.y <= ss.y + 2.3) {
            const isCrit = p.y >= ss.y + 1.6;
            const finalDmg = Math.round(p.damage * (isCrit ? p.headshotMult : 1));
            if (!p.isRocket) {
              this.damageSilverSoldier(ss, finalDmg, isCrit, p.ownerId);
            }
            this.spawnImpactSpark(p.x, p.y, p.z, '#E2E8F0');
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        for (const bot of this.bots) {
          if (!bot.alive || bot.teamId === p.ownerTeam) continue;
          if (Math.hypot(p.x - bot.x, p.z - bot.z) < 1.15 && p.y >= bot.y && p.y <= bot.y + 2.35) {
            const isCrit = p.y >= bot.y + 1.65;
            const finalDmg = Math.round(p.damage * (isCrit ? p.headshotMult : 1));
            if (!p.isRocket) {
              this.applyDamageToBot(bot, finalDmg, isCrit, p.ownerId, p.ownerName, p.weaponName);
            }
            hit = true;
            break;
          }
        }
      }

      if (!hit && p.ownerTeam !== 0 && this.phase === 'combat') {
        if (Math.hypot(p.x - this.px, p.z - this.pz) < 0.95 && p.y >= this.py && p.y <= this.py + 2.2) {
          if (!p.isRocket) {
            this.applyDamageToPlayer(p.damage, p.ownerName, p.weaponName);
          }
          hit = true;
        }
      }

      if (hit) {
        if (p.isRocket) {
          this.triggerExplosion(p.x, p.y, p.z, p.ownerId, p.ownerTeam, p.ownerName);
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age += dt;
      const tNorm = ex.age / ex.maxAge;
      if (ex.isSmoke) {
        ex.mesh.position.y += (ex.vy ?? 1.5) * dt;
        ex.mesh.scale.setScalar(1 + tNorm * 3.2);
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - tNorm);
      } else {
        ex.mesh.scale.setScalar(1 + tNorm * (ex.maxAge < 0.2 ? 1.8 : 7.5));
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - tNorm);
      }
      if (ex.age >= ex.maxAge) {
        this.scene.remove(ex.mesh);
        this.explosions.splice(i, 1);
      }
    }
  }

  private damageBossMidgard(amount: number, isCrit: boolean, attackerId: string) {
    if (!this.boss.alive) return;
    if (!this.boss.active) {
      this.boss.active = true;
      soundEngine.playBossAttack();
      this.statusBanner = 'CHEFÃO MIDGÄRD DESPERTOU NA COSTA OESTE!';
      this.statusBannerTimer = 3.0;
    }

    this.boss.hp = Math.max(0, this.boss.hp - amount);
    if (attackerId === 'player') {
      this.damageDealt += amount;
      this.hitMarkerAt = performance.now();
      if (isCrit) this.critMarkerAt = performance.now();
      this.lastDamageNote = { amount, at: performance.now() };
      soundEngine.playHitmarker(isCrit);

      _projVec.set(this.boss.x, this.boss.y + 3.6, this.boss.z).project(this.camera);
      if (_projVec.z < 1) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.callbacks.onDamagePopup({
          id: `dmg_boss_${Math.random().toString(36).slice(2)}`,
          value: amount,
          isShield: false,
          isCrit,
          screenX: (_projVec.x * 0.5 + 0.5) * w,
          screenY: (-_projVec.y * 0.5 + 0.5) * h,
          createdAt: performance.now(),
        });
      }
    }

    if (this.boss.hp <= 0) {
      this.boss.alive = false;
      this.boss.active = false;
      this.boss.respawnTimer = 300; // 5 minutos
      this.bossRig.root.visible = false;
      soundEngine.playBossDefeat();

      // Drop exclusivo: Espingarda Mítica Midgärd (200 dano) + Escudo + Munição Pesada
      const dropY = groundHeightAt(this.boss.x, this.boss.z);
      this.spawnLootPickup('shotgun_midgard', this.boss.x, this.boss.z, dropY, {
        x: this.boss.x,
        y: dropY + 1.2,
        z: this.boss.z,
      });
      this.spawnLootPickup('big_shield', this.boss.x + 2.2, this.boss.z + 1.5, dropY, {
        x: this.boss.x,
        y: dropY + 1.0,
        z: this.boss.z,
      });
      this.spawnLootPickup('ammo_heavy', this.boss.x - 2.2, this.boss.z + 1.5, dropY, {
        x: this.boss.x,
        y: dropY + 1.0,
        z: this.boss.z,
      });

      this.eliminations += 1;
      this.smileTimer = 4.0;
      this.elimBanner = { victim: 'CHEFÃO MIDGÄRD', xp: 500, at: performance.now() };
      this.statusBanner = 'MIDGÄRD DERROTADO! Espingarda Mítica Midgärd (200 Dano) dropada!';
      this.statusBannerTimer = 4.5;
      this.pushKillFeed(this.saveData.playerName, 'Chefão Midgärd', 'Duelo Épico', true);
      this.callbacks.onBossMidgardKill?.();
    }
  }

  private damageSilverSoldier(
    ss: BattleRoyaleEngine['silverSoldiers'][number],
    amount: number,
    isCrit = false,
    attackerId = 'player'
  ) {
    if (!ss.alive) return;
    ss.hp = Math.max(0, ss.hp - amount);
    if (attackerId === 'player') {
      this.damageDealt += amount;
      this.hitMarkerAt = performance.now();
      if (isCrit) this.critMarkerAt = performance.now();
      soundEngine.playHitmarker(isCrit);
    }
    if (ss.hp <= 0) {
      ss.alive = false;
      ss.rig.root.visible = false;
      this.spawnImpactSpark(ss.x, ss.y + 1.0, ss.z, '#CBD5E1');
      this.spawnLootPickup('ammo_light', ss.x, ss.z, ss.y);
    }
  }

  private updateBossMidgard(dt: number, t: number) {
    // Animate boss rainbow cape & sword sheen
    if (this.bossRig.rainbowMaterials) {
      this.bossRig.rainbowMaterials.forEach((mat, idx) => {
        const hue = (t * 0.35 + idx * 0.16) % 1;
        mat.emissive.setHSL(hue, 0.95, 0.55);
      });
    }

    // Update expanding rainbow shockwave rings
    for (let i = this.bossShockwaves.length - 1; i >= 0; i--) {
      const sw = this.bossShockwaves[i];
      sw.age += dt;
      const p = sw.age / sw.maxAge;
      const radius = 1.5 + p * 18;
      sw.mesh.scale.set(radius, radius, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - p);
      if (!sw.hitPlayer && this.phase === 'combat') {
        const dPlayer = Math.hypot(this.px - sw.mesh.position.x, this.pz - sw.mesh.position.z);
        if (Math.abs(dPlayer - radius) < 2.2 && this.py < sw.mesh.position.y + 1.9) {
          sw.hitPlayer = true;
          this.applyDamageToPlayer(30, 'Chefão Midgärd', 'Onda Arco-Íris');
        }
      }
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        this.bossShockwaves.splice(i, 1);
      }
    }

    // Update Silver Soldiers
    for (let i = this.silverSoldiers.length - 1; i >= 0; i--) {
      const ss = this.silverSoldiers[i];
      if (!ss.alive) continue;
      ss.attackCd = Math.max(0, ss.attackCd - dt);
      const dx = this.px - ss.x;
      const dz = this.pz - ss.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.2 && d < 85 && this.phase === 'combat') {
        ss.x += (dx / d) * 6.8 * dt;
        ss.z += (dz / d) * 6.8 * dt;
        ss.yaw = Math.atan2(dx, dz);
      }
      ss.y = groundHeightAt(ss.x, ss.z);
      ss.rig.root.position.set(ss.x, ss.y, ss.z);
      ss.rig.root.rotation.y = ss.yaw;
      ss.rig.leftLeg.rotation.x = Math.sin(t * 9 + i) * 0.45;
      ss.rig.rightLeg.rotation.x = -Math.sin(t * 9 + i) * 0.45;

      if (d < 3.0 && ss.attackCd <= 0 && this.phase === 'combat') {
        ss.attackCd = 1.45;
        this.applyDamageToPlayer(16, 'Soldado Prateado', 'Espada Prateada');
        this.spawnImpactSpark(this.px, this.py + 1.1, this.pz, '#CBD5E1');
      }
    }

    if (!this.boss.alive) {
      if (this.boss.respawnTimer > 0) {
        this.boss.respawnTimer -= dt;
        if (this.boss.respawnTimer <= 0) {
          this.boss.alive = true;
          this.boss.active = false;
          this.boss.hp = this.boss.maxHp;
          this.boss.x = BOSS_MIDGARD_SPAWN.x;
          this.boss.z = BOSS_MIDGARD_SPAWN.z;
          this.boss.y = groundHeightAt(this.boss.x, this.boss.z);
          this.bossRig.root.position.set(this.boss.x, this.boss.y, this.boss.z);
          this.bossRig.root.visible = true;
        }
      }
      return;
    }

    // Idle animation when passive (passivo até levar o primeiro tiro!)
    if (!this.boss.active || this.phase !== 'combat') {
      this.bossRig.chestMesh.scale.z = 1 + Math.sin(t * 2.2) * 0.04;
      this.bossRig.rightArm.rotation.x = -0.35 + Math.sin(t * 1.5) * 0.06;
      return;
    }

    // Active combat AI on summit stone arena
    const dx = this.px - this.boss.x;
    const dz = this.pz - this.boss.z;
    const distPlayer = Math.hypot(dx, dz);
    this.boss.yaw = Math.atan2(dx, dz);
    this.bossRig.root.rotation.y = this.boss.yaw;

    if (this.boss.leaping) {
      this.boss.vy -= 28 * dt;
      this.boss.y += this.boss.vy * dt;
      this.boss.x += (dx / Math.max(1, distPlayer)) * 9 * dt;
      this.boss.z += (dz / Math.max(1, distPlayer)) * 9 * dt;
      const arenaY = groundHeightAt(this.boss.x, this.boss.z);
      if (this.boss.y <= arenaY) {
        this.boss.y = arenaY;
        this.boss.vy = 0;
        this.boss.leaping = false;
        soundEngine.playBossAttack();
        this.spawnBossShockwave(this.boss.x, this.boss.y + 0.35, this.boss.z);
        if (Math.hypot(this.px - this.boss.x, this.pz - this.boss.z) < 9.5) {
          this.applyDamageToPlayer(70, 'Chefão Midgärd', 'Salto Impacto');
          this.spawnImpactSpark(this.px, this.py + 1.0, this.pz, '#FF2E88');
        }
      }
    } else {
      if (distPlayer > 4.6 && distPlayer < 90) {
        const nextX = this.boss.x + (dx / distPlayer) * 6.4 * dt;
        const nextZ = this.boss.z + (dz / distPlayer) * 6.4 * dt;
        // Keep boss near summit arena
        if (Math.hypot(nextX - BOSS_MIDGARD_SPAWN.x, nextZ - BOSS_MIDGARD_SPAWN.z) < 25) {
          this.boss.x = nextX;
          this.boss.z = nextZ;
        }
        this.boss.y = groundHeightAt(this.boss.x, this.boss.z);
        this.bossRig.leftLeg.rotation.x = Math.sin(t * 7) * 0.45;
        this.bossRig.rightLeg.rotation.x = -Math.sin(t * 7) * 0.45;
      } else {
        this.bossRig.leftLeg.rotation.x = 0;
        this.bossRig.rightLeg.rotation.x = 0;
      }

      this.boss.attackCooldown -= dt;
      if (this.boss.attackCooldown <= 0 && distPlayer < 65) {
        const atk = this.boss.attackCycle % 4;
        this.boss.attackCycle += 1;
        this.boss.attackCooldown = 2.6;

        if (atk === 0) {
          // 1. Golpe Arco-Íris (50 dmg)
          this.boss.swingTimer = 0.5;
          soundEngine.playBossAttack();
          if (distPlayer < 6.8) {
            this.applyDamageToPlayer(50, 'Chefão Midgärd', 'Golpe Arco-Íris');
            this.spawnImpactSpark(this.px, this.py + 1.2, this.pz, '#FDE047');
          }
        } else if (atk === 1) {
          // 2. Onda Arco-Íris (30 dmg expanding ring)
          soundEngine.playBossAttack();
          this.spawnBossShockwave(this.boss.x, this.boss.y + 0.4, this.boss.z);
        } else if (atk === 2) {
          // 3. Invocar 3 Soldados Prateados
          const aliveSoldiers = this.silverSoldiers.filter((s) => s.alive).length;
          if (aliveSoldiers === 0) {
            soundEngine.playBossAttack();
            for (let si = 0; si < 3; si++) {
              const ang = (si / 3) * Math.PI * 2;
              const sx = this.boss.x + Math.cos(ang) * 5.2;
              const sz = this.boss.z + Math.sin(ang) * 5.2;
              const rig = createSilverSoldierRig();
              const sy = groundHeightAt(sx, sz);
              rig.root.position.set(sx, sy, sz);
              this.scene.add(rig.root);
              this.silverSoldiers.push({
                id: `silver_${Date.now()}_${si}`,
                rig,
                x: sx,
                y: sy,
                z: sz,
                yaw: this.boss.yaw,
                hp: 140,
                alive: true,
                attackCd: 1.0,
              });
            }
            this.statusBanner = 'Midgärd invocou 3 Soldados Prateados!';
            this.statusBannerTimer = 2.4;
          } else {
            this.boss.swingTimer = 0.5;
            soundEngine.playBossAttack();
            if (distPlayer < 6.8) {
              this.applyDamageToPlayer(50, 'Chefão Midgärd', 'Golpe Arco-Íris');
            }
          }
        } else {
          // 4. Salto Impacto (70 dmg AoE)
          this.boss.leaping = true;
          this.boss.vy = 16.5;
          soundEngine.playBossAttack();
        }
      }
    }

    if (this.boss.swingTimer > 0) {
      this.boss.swingTimer = Math.max(0, this.boss.swingTimer - dt);
      this.bossRig.rightArm.rotation.x = -2.0 + Math.sin(this.boss.swingTimer * 12) * 1.4;
    } else {
      this.bossRig.rightArm.rotation.x = -0.55;
    }
    this.bossRig.root.position.set(this.boss.x, this.boss.y, this.boss.z);
    this.bossRig.update?.(dt, {
      moving: !this.boss.leaping && distPlayer > 4.6 && distPlayer < 90,
      sprinting: false,
      airborne: this.boss.leaping,
      crouching: false,
      sliding: false,
      swimming: false,
      aiming: false,
      holdingGun: false,
      pickaxeSwing: this.boss.swingTimer > 0,
      emoting: false,
      driving: false,
      chestOrPickup: false,
      rightArmRotX: this.bossRig.rightArm.rotation.x,
    });
  }

  private spawnBossShockwave(x: number, y: number, z: number) {
    const ringGeo = new THREE.RingGeometry(0.75, 1.05, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#00D4FF',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.bossShockwaves.push({ mesh, age: 0, maxAge: 1.35, hitPlayer: false });
  }

  private initKingBoss() {
    this.kingBossRig = createKingBossRig();
    this.kingBoss.x = BOSS_KING_SPAWN.x;
    this.kingBoss.z = BOSS_KING_SPAWN.z;
    this.kingBoss.y = Math.max(2, groundHeightAt(this.kingBoss.x, this.kingBoss.z));
    this.kingBossRig.root.position.set(this.kingBoss.x, this.kingBoss.y, this.kingBoss.z);
    this.kingBossRig.root.rotation.y = this.kingBoss.yaw;
    this.scene.add(this.kingBossRig.root);
  }

  private damageKingBoss(amount: number, isCrit: boolean, attackerId: string) {
    if (!this.kingBoss.alive) return;
    if (!this.kingBoss.active) {
      this.kingBoss.active = true;
      soundEngine.playBossAttack();
      this.statusBanner = 'REI BRITÂNICO DESPERTOU NO BASTIÃO NORDESTE!';
      this.statusBannerTimer = 3.2;
    }

    this.kingBoss.hp = Math.max(0, this.kingBoss.hp - amount);
    if (attackerId === 'player') {
      this.damageDealt += amount;
      this.hitMarkerAt = performance.now();
      if (isCrit) this.critMarkerAt = performance.now();
      this.lastDamageNote = { amount, at: performance.now() };
      soundEngine.playHitmarker(isCrit);

      _projVec.set(this.kingBoss.x, this.kingBoss.y + 3.9, this.kingBoss.z).project(this.camera);
      if (_projVec.z < 1) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.callbacks.onDamagePopup({
          id: `dmg_king_${Math.random().toString(36).slice(2)}`,
          value: amount,
          isShield: false,
          isCrit,
          screenX: (_projVec.x * 0.5 + 0.5) * w,
          screenY: (-_projVec.y * 0.5 + 0.5) * h,
          createdAt: performance.now(),
        });
      }
    }

    // One-time royal self-heal (+100 HP) when below 50%
    if (this.kingBoss.alive && this.kingBoss.hp > 0 && this.kingBoss.hp < this.kingBoss.maxHp * 0.5 && !this.kingBoss.healedOnce) {
      this.kingBoss.healedOnce = true;
      this.kingBoss.hp = Math.min(this.kingBoss.maxHp, this.kingBoss.hp + 100);
      soundEngine.playHeal();
      this.spawnImpactSpark(this.kingBoss.x, this.kingBoss.y + 2.2, this.kingBoss.z, '#22C55E');
      this.statusBanner = 'REI BRITÂNICO se curou (+100 HP)!';
      this.statusBannerTimer = 2.4;
    }

    if (this.kingBoss.hp <= 0) {
      this.kingBoss.alive = false;
      this.kingBoss.active = false;
      this.kingBoss.respawnTimer = 420; // 7 minutos
      this.kingBossRig.root.visible = false;
      soundEngine.playBossDefeat();

      // Golden explosion bursts
      for (let i = 0; i < 6; i++) {
        const burst = new THREE.Mesh(
          new THREE.SphereGeometry(0.65, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#FFD400', transparent: true, opacity: 0.9 })
        );
        burst.position.set(
          this.kingBoss.x + (Math.random() - 0.5) * 2.5,
          this.kingBoss.y + 1.5 + Math.random() * 2.0,
          this.kingBoss.z + (Math.random() - 0.5) * 2.5
        );
        this.scene.add(burst);
        this.explosions.push({ mesh: burst, age: 0, maxAge: 0.65 });
      }

      // Guaranteed 100% drop: Espada Mítica do Rei (100 dano) + Escudo + Kit Médico
      const dropY = Math.max(this.kingBoss.y, groundHeightAt(this.kingBoss.x, this.kingBoss.z));
      this.spawnLootPickup('sword_rei_mitica', this.kingBoss.x, this.kingBoss.z, dropY, {
        x: this.kingBoss.x,
        y: dropY + 1.4,
        z: this.kingBoss.z,
      });
      this.spawnLootPickup('big_shield', this.kingBoss.x + 2.2, this.kingBoss.z + 1.5, dropY, {
        x: this.kingBoss.x,
        y: dropY + 1.1,
        z: this.kingBoss.z,
      });
      this.spawnLootPickup('medkit', this.kingBoss.x - 2.2, this.kingBoss.z + 1.5, dropY, {
        x: this.kingBoss.x,
        y: dropY + 1.1,
        z: this.kingBoss.z,
      });

      this.eliminations += 1;
      this.smileTimer = 4.0;
      this.elimBanner = { victim: 'REI BRITÂNICO', xp: 750, at: performance.now() };
      this.statusBanner = 'REI BRITÂNICO DERROTADO! Espada Mítica do Rei (100 Dano) dropada!';
      this.statusBannerTimer = 4.8;
      this.pushKillFeed(this.saveData.playerName, 'Rei Britânico', 'Palácio Real', true);
    }
  }

  private damageRoyalGuard(
    rg: BattleRoyaleEngine['royalGuards'][number],
    amount: number,
    isCrit = false,
    attackerId = 'player'
  ) {
    if (!rg.alive) return;
    rg.hp = Math.max(0, rg.hp - amount);
    if (attackerId === 'player') {
      this.damageDealt += amount;
      this.hitMarkerAt = performance.now();
      if (isCrit) this.critMarkerAt = performance.now();
      soundEngine.playHitmarker(isCrit);
    }
    if (rg.hp <= 0) {
      rg.alive = false;
      rg.rig.root.visible = false;
      this.spawnImpactSpark(rg.x, rg.y + 1.0, rg.z, '#FACC15');
      this.spawnLootPickup('mini_shield', rg.x, rg.z, rg.y);
    }
  }

  private spawnKingShockwave(x: number, y: number, z: number) {
    const ringGeo = new THREE.RingGeometry(0.8, 1.15, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFD400',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.kingShockwaves.push({ mesh, age: 0, maxAge: 1.45, hitPlayer: false });
  }

  private updateKingBoss(dt: number, t: number) {
    for (let i = this.kingShockwaves.length - 1; i >= 0; i--) {
      const sw = this.kingShockwaves[i];
      sw.age += dt;
      const p = sw.age / sw.maxAge;
      const radius = 1.6 + p * 20;
      sw.mesh.scale.set(radius, radius, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - p);
      if (!sw.hitPlayer && this.phase === 'combat') {
        const dPlayer = Math.hypot(this.px - sw.mesh.position.x, this.pz - sw.mesh.position.z);
        if (Math.abs(dPlayer - radius) < 2.4 && this.py < sw.mesh.position.y + 2.2) {
          sw.hitPlayer = true;
          this.applyDamageToPlayer(60, 'Rei Britânico', 'Onda Real');
        }
      }
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        this.kingShockwaves.splice(i, 1);
      }
    }

    for (let i = this.royalGuards.length - 1; i >= 0; i--) {
      const rg = this.royalGuards[i];
      if (!rg.alive) continue;
      rg.attackCd = Math.max(0, rg.attackCd - dt);
      const dx = this.px - rg.x;
      const dz = this.pz - rg.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.3 && d < 85 && this.phase === 'combat') {
        rg.x += (dx / d) * 6.5 * dt;
        rg.z += (dz / d) * 6.5 * dt;
        rg.yaw = Math.atan2(dx, dz);
      }
      rg.y = Math.max(-0.2, groundHeightAt(rg.x, rg.z));
      rg.rig.root.position.set(rg.x, rg.y, rg.z);
      rg.rig.root.rotation.y = rg.yaw;
      rg.rig.leftLeg.rotation.x = Math.sin(t * 9 + i) * 0.45;
      rg.rig.rightLeg.rotation.x = -Math.sin(t * 9 + i) * 0.45;
      if (d < 3.1 && rg.attackCd <= 0 && this.phase === 'combat') {
        rg.attackCd = 1.4;
        this.applyDamageToPlayer(20, 'Guarda Real', 'Espada Real');
        this.spawnImpactSpark(this.px, this.py + 1.1, this.pz, '#FACC15');
      }
    }

    if (!this.kingBoss.alive) {
      if (this.kingBoss.respawnTimer > 0) {
        this.kingBoss.respawnTimer -= dt;
        if (this.kingBoss.respawnTimer <= 0) {
          this.kingBoss.alive = true;
          this.kingBoss.active = false;
          this.kingBoss.healedOnce = false;
          this.kingBoss.hp = this.kingBoss.maxHp;
          const kingSpot = findNearestDryLand(BOSS_KING_SPAWN.x, BOSS_KING_SPAWN.z, 2.0, 0.55);
          this.kingBoss.x = kingSpot.x;
          this.kingBoss.z = kingSpot.z;
          this.kingBoss.y = kingSpot.y;
          this.kingBossRig.root.position.set(this.kingBoss.x, this.kingBoss.y, this.kingBoss.z);
          this.kingBossRig.root.visible = true;
        }
      }
      return;
    }

    if (!this.kingBoss.active || this.phase !== 'combat') {
      this.kingBossRig.chestMesh.scale.z = 1 + Math.sin(t * 2.1) * 0.04;
      this.kingBossRig.rightArm.rotation.x = -0.3 + Math.sin(t * 1.4) * 0.06;
      return;
    }

    const dx = this.px - this.kingBoss.x;
    const dz = this.pz - this.kingBoss.z;
    const distPlayer = Math.hypot(dx, dz);
    this.kingBoss.yaw = Math.atan2(dx, dz);
    this.kingBossRig.root.rotation.y = this.kingBoss.yaw;

    if (distPlayer > 4.6 && distPlayer < 90) {
      const nextX = this.kingBoss.x + (dx / distPlayer) * 6.0 * dt;
      const nextZ = this.kingBoss.z + (dz / distPlayer) * 6.0 * dt;
      if (Math.hypot(nextX - BOSS_KING_SPAWN.x, nextZ - BOSS_KING_SPAWN.z) < 42) {
        this.kingBoss.x = nextX;
        this.kingBoss.z = nextZ;
        this.kingBoss.y = groundHeightAt(this.kingBoss.x, this.kingBoss.z);
      }
      this.kingBossRig.leftLeg.rotation.x = Math.sin(t * 7) * 0.42;
      this.kingBossRig.rightLeg.rotation.x = -Math.sin(t * 7) * 0.42;
    } else {
      this.kingBossRig.leftLeg.rotation.x = 0;
      this.kingBossRig.rightLeg.rotation.x = 0;
    }

    this.kingBoss.attackCooldown -= dt;
    if (this.kingBoss.attackCooldown <= 0 && distPlayer < 70) {
      const atk = this.kingBoss.attackCycle % 3;
      this.kingBoss.attackCycle += 1;
      this.kingBoss.attackCooldown = 2.5;

      if (atk === 0) {
        // 1. Golpe de Espada Real (80 dmg)
        this.kingBoss.swingTimer = 0.55;
        soundEngine.playSwordSwing();
        if (distPlayer < 7.2) {
          this.applyDamageToPlayer(80, 'Rei Britânico', 'Espada Mítica');
          this.spawnImpactSpark(this.px, this.py + 1.2, this.pz, '#FFD400');
        }
      } else if (atk === 1) {
        // 2. Onda de Choque Dourada (60 dmg AoE)
        soundEngine.playBossAttack();
        this.spawnKingShockwave(this.kingBoss.x, this.kingBoss.y + 0.4, this.kingBoss.z);
      } else {
        // 3. Invocar 4 Guardas Reais
        const aliveGuards = this.royalGuards.filter((g) => g.alive).length;
        if (aliveGuards === 0) {
          soundEngine.playBossAttack();
          for (let gi = 0; gi < 4; gi++) {
            const ang = (gi / 4) * Math.PI * 2;
            const gx = this.kingBoss.x + Math.cos(ang) * 5.8;
            const gz = this.kingBoss.z + Math.sin(ang) * 5.8;
            const rig = createRoyalGuardRig();
            const gy = Math.max(-0.2, groundHeightAt(gx, gz));
            rig.root.position.set(gx, gy, gz);
            this.scene.add(rig.root);
            this.royalGuards.push({
              id: `guard_${Date.now()}_${gi}`,
              rig,
              x: gx,
              y: gy,
              z: gz,
              yaw: this.kingBoss.yaw,
              hp: 160,
              alive: true,
              attackCd: 1.0,
            });
          }
          this.statusBanner = 'Rei Britânico invocou 4 Guardas Reais!';
          this.statusBannerTimer = 2.5;
        } else {
          this.kingBoss.swingTimer = 0.55;
          soundEngine.playSwordSwing();
          if (distPlayer < 7.2) {
            this.applyDamageToPlayer(80, 'Rei Britânico', 'Espada Mítica');
          }
        }
      }
    }

    if (this.kingBoss.swingTimer > 0) {
      this.kingBoss.swingTimer = Math.max(0, this.kingBoss.swingTimer - dt);
      this.kingBossRig.rightArm.rotation.x = -2.1 + Math.sin(this.kingBoss.swingTimer * 12) * 1.4;
    } else {
      this.kingBossRig.rightArm.rotation.x = -0.5;
    }
    this.kingBossRig.root.position.set(this.kingBoss.x, this.kingBoss.y, this.kingBoss.z);
  }

  private getInteractPrompt(): string | null {
    if (this.phase !== 'combat') return null;
    if (this.activeVehicle) {
      return `Sair do ${this.activeVehicle.name} [E]`;
    }
    for (const bot of this.bots) {
      if (bot.alive && bot.isAlly && bot.isDowned) {
        const d = Math.hypot(bot.x - this.px, bot.z - this.pz);
        if (d < 4.2 && Math.abs(bot.y - this.py) < 3.5) {
          return `REVIVER ${bot.name} [E] (${Math.round(bot.reviveProgress * 100)}%)`;
        }
      }
    }
    for (const c of this.chests) {
      if (!c.opened && !c.destroyed && Math.hypot(c.x - this.px, c.z - this.pz) < 4.6 && Math.abs(c.y - this.py) < 4.5) {
        return `Abrir Baú ${RARITY_COLORS[c.rarity].label} [E]`;
      }
    }
    for (const d of this.doors) {
      if (Math.hypot(d.x - this.px, d.z - this.pz) < 4.2 && Math.abs(d.y - this.py) < 3.5) {
        return d.open ? 'Fechar Porta [E]' : 'Abrir Porta [E]';
      }
    }
    for (const v of this.vehicles) {
      if (!v.destroyed && Math.hypot(v.x - this.px, v.z - this.pz) < 4.8 && Math.abs(v.y - this.py) < 3.5) {
        return `Dirigir ${v.name} [E]`;
      }
    }
    for (const l of this.lootPickups) {
      if (!l.collected && Math.hypot(l.x - this.px, l.z - this.pz) < 4.0 && Math.abs(l.y - this.py) < 4.0) {
        const spec = WEAPONS[l.specId];
        return `Pegar ${spec?.name ?? 'Item'}`;
      }
    }
    for (const npc of this.npcs) {
      if (Math.hypot(npc.x - this.px, npc.z - this.pz) < 6.5 && Math.abs(npc.y - this.py) < 4.5) {
        return `Falar com ${npc.def.name} [E]`;
      }
    }
    return null;
  }

  private emitHud() {
    const aliveCount = (this.phase === 'ended' && this.hp <= 0 ? 0 : 1) + this.bots.filter((b) => b.alive).length;
    const activeItem = this.activeSlot >= 0 ? this.inventory[this.activeSlot] : null;
    const activeSpec = activeItem ? WEAPONS[activeItem.specId] : null;
    const now = this.timer.getElapsed();
    const nowMs = performance.now();

    const squadMates = this.bots
      .filter((b) => b.isAlly)
      .map((b) => ({
        id: b.id,
        name: b.name,
        hp: Math.round(b.hp),
        shield: Math.round(b.shield),
        alive: b.alive,
        isDowned: b.isDowned,
        reviveProgress: b.reviveProgress,
        speaking: b.speakingUntil > now,
        distance: Math.round(Math.hypot(b.x - this.px, b.z - this.pz)),
      }));

    let canReviveAlly: string | null = null;
    for (const b of this.bots) {
      if (b.alive && b.isAlly && b.isDowned && Math.hypot(b.x - this.px, b.z - this.pz) < 4.2) {
        canReviveAlly = b.name;
        break;
      }
    }

    const nearbyAllies: MinimapMarker[] = this.bots
      .filter((b) => b.alive && b.isAlly)
      .map((b) => ({ x: b.x, z: b.z, kind: 'ally' as const, label: b.name }));
    if (this.boss.alive) {
      nearbyAllies.push({
        x: this.boss.x,
        z: this.boss.z,
        kind: 'boss',
        label: 'MIDGÄRD',
      });
    }
    if (this.kingBoss.alive) {
      nearbyAllies.push({
        x: this.kingBoss.x,
        z: this.kingBoss.z,
        kind: 'boss',
        label: 'REI BRITÂNICO',
      });
    }
    for (const npc of this.npcs) {
      nearbyAllies.push({
        x: npc.x,
        z: npc.z,
        kind: 'npc',
        label: npc.def.name,
      });
    }
    nearbyAllies.push({
      x: this.templePos.x,
      z: this.templePos.z,
      kind: 'temple',
      label: 'Templo Grego',
    });
    for (const h of this.houseSlots) {
      nearbyAllies.push({ x: h.x, z: h.z, kind: 'house', label: 'Casa' });
    }

    const bossDist = Math.round(Math.hypot(this.boss.x - this.px, this.boss.z - this.pz));
    const bossHud: BossHudInfo | null =
      this.boss.alive && (bossDist < 140 || this.boss.active)
        ? {
            name: 'MIDGÄRD - CHEFÃO',
            hp: Math.round(this.boss.hp),
            maxHp: this.boss.maxHp,
            active: this.boss.active,
            x: this.boss.x,
            z: this.boss.z,
            distance: bossDist,
          }
        : null;

    const kingDist = Math.round(Math.hypot(this.kingBoss.x - this.px, this.kingBoss.z - this.pz));
    const royaltyBossHud: BossHudInfo | null =
      this.kingBoss.alive && (kingDist < 155 || this.kingBoss.active)
        ? {
            name: 'REI BRITÂNICO - BASTIÃO NORDESTE',
            hp: Math.round(this.kingBoss.hp),
            maxHp: this.kingBoss.maxHp,
            active: this.kingBoss.active,
            x: this.kingBoss.x,
            z: this.kingBoss.z,
            distance: kingDist,
          }
        : null;

    // Fortnite-style overhead nameplates:
    // - Allies always shown within 80m (with off-screen arrow)
    // - Enemies hidden until reticle is aimed directly at them
    const actorMarkers: ActorScreenMarker[] = [];
    _camFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const camPos = this.camera.position;

    for (const b of this.bots) {
      if (!b.alive) continue;
      const dist = Math.hypot(b.x - this.px, b.z - this.pz);
      if (b.isAlly) {
        if (dist > 80 && !b.isDowned) continue;
        _projVec.set(b.x, b.y + 2.35, b.z).project(this.camera);
        const behind = _projVec.z > 1;
        const px = behind ? -_projVec.x : _projVec.x;
        const py = behind ? -Math.abs(_projVec.y) : _projVec.y;
        const onScreen = !behind && _projVec.z > -1 && Math.abs(px) <= 0.94 && Math.abs(py) <= 0.88;
        actorMarkers.push({
          id: b.id,
          name: b.name,
          hp: Math.round(b.hp),
          shield: Math.round(b.shield),
          isAlly: true,
          isDowned: b.isDowned,
          reviveProgress: b.reviveProgress,
          distance: Math.round(dist),
          screenX: (px * 0.5 + 0.5) * 100,
          screenY: (-py * 0.5 + 0.5) * 100,
          onScreen,
          edgeAngle: Math.atan2(-py, px),
        });
      } else if (this.phase === 'combat' && dist < 160) {
        _vec3A.set(b.x - camPos.x, b.y + 1.35 - camPos.y, b.z - camPos.z).normalize();
        const dot = _camFwd.dot(_vec3A);
        if (dot > 0.992) {
          _projVec.set(b.x, b.y + 2.35, b.z).project(this.camera);
          if (_projVec.z > -1 && _projVec.z < 1) {
            actorMarkers.push({
              id: b.id,
              name: b.name,
              hp: Math.round(b.hp),
              shield: Math.round(b.shield),
              isAlly: false,
              isDowned: false,
              reviveProgress: 0,
              distance: Math.round(dist),
              screenX: (_projVec.x * 0.5 + 0.5) * 100,
              screenY: (-_projVec.y * 0.5 + 0.5) * 100,
              onScreen: true,
              edgeAngle: 0,
            });
          }
        }
      }
    }

    const poiMarkers = POIS.map((poi) => {
      const dx = poi.x - this.px;
      const dz = poi.z - this.pz;
      const distance = Math.round(Math.hypot(dx, dz));
      const bearingDeg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const anchorY = Math.max(108, groundHeightAt(poi.x, poi.z) + 92);
      _projVec.set(poi.x, anchorY, poi.z).project(this.camera);
      const onScreen =
        _projVec.z > -1 &&
        _projVec.z < 1 &&
        _projVec.x >= -0.92 &&
        _projVec.x <= 0.92 &&
        _projVec.y >= -0.75 &&
        _projVec.y <= 0.85;
      return {
        id: poi.id,
        name: poi.name,
        themeColor: poi.themeColor,
        distance,
        bearingDeg,
        screenX: (_projVec.x * 0.5 + 0.5) * 100,
        screenY: (-_projVec.y * 0.5 + 0.5) * 100,
        onScreen,
      };
    });

    const speedMagNow = Math.hypot(this.pvx, this.pvz);
    const crouchingNow =
      (this.keys.has('ControlLeft') || this.crouchToggled || this.touchCrouchActive) &&
      this.phase === 'combat';

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      buildEnabled: this.buildEnabled,
      aliveCount,
      totalPlayers: this.mode === 'team_rumble' ? 40 : 100,
      eliminations: this.eliminations,
      assists: 0,
      damageDealt: this.damageDealt,
      structuresBuilt: this.structuresBuilt,
      hp: Math.round(this.hp),
      maxHp: 100,
      shield: Math.round(this.shield),
      maxShield: 100,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      crosshairSpread: Math.round(this.crosshairSpread),
      ammoReserve: this.ammoReserve,
      materials: { ...this.materials },
      selectedMaterial: this.selectedMaterial,
      buildMode: this.buildMode && this.buildEnabled,
      selectedBuildPiece: this.selectedBuildPiece,
      inventory: this.inventory.map((i) => (i ? { ...i } : null)),
      activeSlot: this.activeSlot,
      isReloading: this.isReloading,
      reloadProgress:
        this.isReloading && activeSpec && activeSpec.reloadTime > 0
          ? Math.min(1, this.reloadElapsed / activeSpec.reloadTime)
          : 0,
      isUsingHeal: this.isUsingHeal,
      healProgress:
        this.isUsingHeal && activeSpec && activeSpec.useTime
          ? Math.min(1, this.healElapsed / activeSpec.useTime)
          : 0,
      isADS: (this.mouseDownRight || this.touchAdsActive) && !this.buildMode && this.phase === 'combat',
      gliderOpen: this.gliderOpen,
      canJumpFromBus: this.phase === 'bus' && this.mapReady,
      mapReady: this.mapReady,
      mapLoadingProgress: this.mapLoadingProgress,
      mapLoadingLabel: this.mapLoadingLabel,
      mapMinimapUrl: getGlbMinimapImageUrl(),
      currentPOI: getCurrentPOIName(this.px, this.pz),
      poiMarkers,
      actorMarkers,
      stormPhase: this.stormPhase + 1,
      stormTotalPhases: STORM_PHASES.length,
      stormDamagePerSec: STORM_PHASES[Math.min(this.stormPhase, STORM_PHASES.length - 1)].damagePerSec,
      stormTimer: Math.max(0, Math.ceil(this.stormTimer)),
      stormShrinking: this.stormShrinking,
      inStorm: Math.hypot(this.px - this.stormCenter.x, this.pz - this.stormCenter.z) > this.stormRadius,
      stormCenter: { ...this.stormCenter },
      stormRadius: this.stormRadius,
      nextStormCenter: { ...this.nextStormCenter },
      nextStormRadius: this.nextStormRadius,
      nextSafeDistance: Math.max(
        0,
        Math.round(
          Math.hypot(this.px - this.nextStormCenter.x, this.pz - this.nextStormCenter.z) -
            this.nextStormRadius
        )
      ),
      isOutsideNextSafe:
        Math.hypot(this.px - this.nextStormCenter.x, this.pz - this.nextStormCenter.z) >
        this.nextStormRadius,
      nearbyNpcPrompt: (() => {
        for (const npc of this.npcs) {
          if (Math.hypot(npc.x - this.px, npc.z - this.pz) < 6.5 && Math.abs(npc.y - this.py) < 4.5) {
            return { id: npc.def.id, name: npc.def.name };
          }
        }
        return null;
      })(),
      npcDialogue: this.activeNpcDialogue,
      snowCoverageActive: this.winterEventActive,
      npcCount: this.npcs.length,
      playerPos: { x: this.px, y: this.py, z: this.pz, yaw: this.camYaw },
      busPos: {
        x: this.busMesh.position.x,
        z: this.busMesh.position.z,
        yaw: Math.atan2(this.busEnd.x - this.busStart.x, this.busEnd.z - this.busStart.z),
        progress: this.busProgress,
      },
      mapPing: this.mapPing ? { ...this.mapPing } : null,
      interactPrompt: this.getInteractPrompt(),
      canReviveAlly,
      killFeed: [...this.killFeed],
      squadMates,
      nearbyAllies,
      pointerLocked: this.pointerLocked,
      hitMarkerAt: this.hitMarkerAt,
      critMarkerAt: this.critMarkerAt,
      lastDamageNote:
        this.lastDamageNote && nowMs - this.lastDamageNote.at < 2000 ? this.lastDamageNote : null,
      elimBanner:
        this.elimBanner && nowMs - this.elimBanner.at < 3200 ? this.elimBanner : null,
      pickupNotice:
        this.pickupNotice && nowMs - this.pickupNotice.at < 2400 ? this.pickupNotice : null,
      statusBanner: this.statusBannerTimer > 0 ? this.statusBanner : null,
      bossHud,
      royaltyBossHud,
      lastPickupSlot: nowMs - this.lastPickupAt < 950 ? this.lastPickupSlot : null,
      lastPickupAt: this.lastPickupAt,
      playerName: this.saveData.playerName,
      isDev: Boolean(this.saveData.isDev),
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle?.name ?? null,
      vehicleHp: this.activeVehicle ? Math.round(this.activeVehicle.hp) : 0,
      vehicleMaxHp: this.activeVehicle?.maxHp ?? 0,
      vehicleSpeedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      drifting: this.drifting,
      headlightsOn: this.activeVehicle?.headlightsOn ?? false,
      nightMode: this.nightMode,
      timeOfDay: this.timeOfDay,
      isSwimming: this.isSwimming,
      isSliding: this.slidingTimer > 0,
      isCrouching: crouchingNow,
      moveSpeedRatio: Math.min(1, speedMagNow / 14.2),
      liveFps: this.liveFps,
      fpsCap: this.resolvedGraphics.fpsLimit,
      renderScaleLabel: this.settings.enable4K ? '4K ULTRA' : `${Math.round(this.resolvedGraphics.pixelRatio * 100)}%`,
      connectedPlayersCount: 1 + this.remotePlayers.size,
      teamRumble: this.teamRumbleState
        ? {
            blueScore: this.teamRumbleState.blueScore,
            redScore: this.teamRumbleState.redScore,
            scoreLimit: this.teamRumbleState.scoreLimit,
            timeRemaining: Math.ceil(this.teamRumbleState.timeRemaining),
            playerTeam: this.teamRumbleState.playerTeam,
            respawningIn: this.playerRespawnTimer > 0 ? Math.ceil(this.playerRespawnTimer) : 0,
          }
        : null,
    });
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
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

  public getLocalPlayerSnapshot(): Omit<RemotePlayerSnapshot, 'id' | 'name' | 'skinId' | 'isAlly'> {
    const activeItem = this.activeSlot >= 0 ? this.inventory[this.activeSlot] : null;
    return {
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.camYaw + Math.PI,
      hp: Math.round(this.hp),
      shield: Math.round(this.shield),
      weaponId: activeItem?.specId ?? 'pick_padrao',
      phase: this.phase,
    };
  }

  public syncRemotePlayers(snapshots: RemotePlayerSnapshot[]) {
    const seen = new Set<string>();
    for (const snap of snapshots) {
      seen.add(snap.id);
      let entry = this.remotePlayers.get(snap.id);
      if (!entry) {
        const rig = createCartoonCharacter(snap.skinId, 'pick_padrao', 'glider_padrao', {
          isAlly: snap.isAlly,
        });
        rig.setAllyRingColor?.(snap.isAlly ? '#38BDF8' : '#EF4444');
        this.scene.add(rig.root);
        entry = { snap, rig };
        this.remotePlayers.set(snap.id, entry);
      }
      entry.snap = snap;
      entry.rig.root.visible = snap.phase !== 'bus' && snap.hp > 0;
      entry.rig.root.position.lerp(_vec3A.set(snap.x, snap.y, snap.z), 0.45);
      entry.rig.root.rotation.y = snap.yaw;
      if (snap.weaponId && snap.weaponId !== 'pick_padrao') {
        entry.rig.pickaxeGroup.visible = false;
        entry.rig.weaponGroup.visible = true;
        entry.rig.setEquippedWeapon?.(snap.weaponId, '#38BDF8');
      } else {
        entry.rig.pickaxeGroup.visible = true;
        entry.rig.weaponGroup.visible = false;
      }
    }
    for (const [id, entry] of this.remotePlayers.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(entry.rig.root);
        entry.rig.dispose?.();
        this.remotePlayers.delete(id);
      }
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const nowMs = performance.now();
    if (!this.isSoftwareGl && this.lastRenderTimeMs > 0 && this.resolvedGraphics.fpsLimit < 200) {
      const elapsedMs = nowMs - this.lastRenderTimeMs;
      if (elapsedMs + 0.6 < this.resolvedGraphics.frameIntervalMs) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTimeMs = nowMs;

    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());

    this.fpsAccumTime += dt;
    this.fpsAccumFrames += 1;
    if (this.fpsAccumTime >= 0.5) {
      this.liveFps = Math.max(1, Math.round(this.fpsAccumFrames / this.fpsAccumTime));
      this.fpsAccumTime = 0;
      this.fpsAccumFrames = 0;
    }

    if (!this.isSoftwareGl && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.phase !== 'ended') {
      this.matchElapsed += dt;
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.statusBannerTimer > 0) {
        this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
      }

      if (this.playerRespawnTimer > 0) {
        this.playerRespawnTimer = Math.max(0, this.playerRespawnTimer - dt);
        if (this.playerRespawnTimer <= 0) {
          this.hp = 100;
          this.shield = 50;
          this.px = this.stormCenter.x - 110 + (Math.random() - 0.5) * 70;
          this.pz = this.stormCenter.z + (Math.random() - 0.5) * 90;
          this.py = Math.max(24, groundHeightAt(this.px, this.pz) + 88);
          this.pvy = -8;
          this.phase = 'skydive';
          this.gliderOpen = true;
          this.playerRig.root.visible = true;
          this.playerRig.gliderGroup.visible = true;
          this.statusBanner = 'Renascendo! Pouse e volte ao combate!';
          this.statusBannerTimer = 2.8;
        }
      } else {
        this.updatePlayer(dt);
      }

      this.updateCamera(dt);
      this.updateStorm(dt);
      this.updateBotsAndPool(dt);
      this.updateProjectilesAndLoot(dt);
      this.updateSeasonEnvironment(dt, this.timer.getElapsed());
      this.updateLazyWorldStreaming(dt);

      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.12) {
        this.hudThrottle = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);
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
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.playerRig?.dispose?.();
    for (const rig of this.rigPool) {
      rig.dispose?.();
    }
    for (const entry of this.remotePlayers.values()) {
      this.scene.remove(entry.rig.root);
      entry.rig.dispose?.();
    }
    this.remotePlayers.clear();
    if (this.mapRoot) {
      this.scene.remove(this.mapRoot);
      this.mapRoot = null;
    }
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    disposeObject3D(this.scene);
    this.renderer.dispose();
  }
}
