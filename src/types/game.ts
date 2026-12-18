export type GameMode = 'solo' | 'duo' | 'trio' | 'squad' | 'team_rumble';

export type BuildRule = 'build' | 'no_build';

export type LobbyTab = 'play' | 'news' | 'chale' | 'battlepass' | 'locker' | 'shop' | 'friends' | 'account' | 'settings';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type MaterialType = 'wood' | 'stone' | 'metal';

export type BuildPieceType = 'wall' | 'floor' | 'ramp' | 'roof';

export type GraphicsQuality = 'performance' | 'low' | 'medium' | 'high' | 'ultra' | 'custom';

export type FpsLimitOption = 30 | 60 | 90 | 120 | 144 | 165 | 200;

export type LodDistanceOption = 'short' | 'medium' | 'far';

export type MobileHudControlKey =
  | 'joystick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'reload'
  | 'build'
  | 'interact';

export interface MobileHudControlPlacement {
  offsetX: number;
  offsetY: number;
  scale: number;
  opacity: number;
}

export interface GameSettings {
  adsSensitivity: number;
  cameraSensitivity: number;
  buildSensitivity: number;
  graphicsQuality: GraphicsQuality;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  fpsLimit?: FpsLimitOption;
  resolutionScale?: number;
  enable4K?: boolean;
  performanceMode?: boolean;
  fov?: number;
  cameraDistance?: number;
  shadowsEnabled?: boolean;
  lodDistance?: LodDistanceOption;
  particlesEnabled?: boolean;
  showFpsCounter?: boolean;
  teamRumbleScoreLimit?: 50 | 75 | 100;
  mobileHudLayout?: Partial<Record<MobileHudControlKey, MobileHudControlPlacement>>;
}

export type WeaponCategory =
  | 'ar'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'launcher'
  | 'pistol'
  | 'melee'
  | 'heal'
  | 'ammo'
  | 'material';

export interface WeaponSpec {
  id: string;
  name: string;
  category: WeaponCategory;
  rarity: Rarity;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spread: number;
  pellets?: number;
  projectileSpeed: number;
  isHeal?: boolean;
  healHp?: number;
  healShield?: number;
  maxShieldCap?: number;
  useTime?: number;
  ammoGrant?: number;
  ammoKind?: 'light' | 'heavy';
  materialGrant?: { type: MaterialType; amount: number };
  color: string;
}

export interface InventoryItem {
  specId: string;
  ammoInMag: number;
  count: number; // for stackable heals or 1 for guns
}

export type CosmeticType =
  | 'skin'
  | 'backbling'
  | 'pickaxe'
  | 'glider'
  | 'wrap'
  | 'weapon_skin'
  | 'emote'
  | 'spray'
  | 'music_track'
  | 'loading_screen'
  | 'banner'
  | 'icon';

export type NewsCategory = 'novidades' | 'balanceamento' | 'correcoes' | 'eventos';

export interface NewsEntry {
  id: string;
  title: string;
  category: NewsCategory;
  dateIso: string;
  displayDate: string;
  displayTime: string;
  added: string;
  changed: string;
  fixed: string;
  imageUrl?: string;
}

export interface SeasonCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  ended: boolean;
}

export interface ChaleGift {
  day: number; // 1..10
  title: string;
  typeLabel: string;
  kind: 'cosmetic' | 'bcoins';
  cosmeticId?: string;
  bcoinsAmount?: number;
  rarity: Rarity;
  imageUrl?: string;
  boxColor: string;
  ribbonColor: string;
  description: string;
}

export interface ChristmasShopKit {
  id: string;
  name: string;
  subtitle: string;
  skinId: string;
  pickaxeId: string;
  backblingId: string;
  emoteId: string;
  bundlePrice: number;
  imageUrl: string;
  accentColor: string;
}

export interface NpcDefinition {
  id: string;
  name: string;
  title: string;
  skinId: string;
  portraitUrl: string;
  x: number;
  z: number;
  poiName: string;
  accentColor: string;
  story: string;
  questId: string;
  questTitle: string;
  questRewardBcoins: number;
  questRewardXp: number;
  shopItemLabel: string;
  shopItemType: 'heal_shield' | 'heal_hp' | 'weapon_epic' | 'materials';
  shopPriceBcoins: number;
}

export interface NpcDialogueState {
  npcId: string;
  name: string;
  title: string;
  portraitUrl: string;
  poiName: string;
  accentColor: string;
  story: string;
  questId: string;
  questTitle: string;
  questRewardBcoins: number;
  questRewardXp: number;
  questAccepted: boolean;
  shopItemLabel: string;
  shopItemType: NpcDefinition['shopItemType'];
  shopPriceBcoins: number;
}

export interface StormPhaseConfig {
  phase: number;
  waitTime: number;
  shrinkTime: number;
  targetRadius: number;
  damagePerSec: number;
}

export type BattlePassItemCategory =
  | 'skin'
  | 'spray'
  | 'pickaxe'
  | 'glider'
  | 'emote'
  | 'weapon_skin'
  | 'wrap'
  | 'music_track'
  | 'loading_screen'
  | 'banner'
  | 'icon'
  | 'backbling'
  | 'bcoins';

export interface BattlePassItemEntry {
  id: string;
  page: number; // 1..11
  slot: number; // sequential order within page
  globalIndex: number; // 1..150
  tierRequired: number;
  free: boolean;
  category: BattlePassItemCategory;
  kind: 'cosmetic' | 'bcoins';
  cosmeticId?: string;
  amount?: number;
  label: string;
  rarity: Rarity;
  description: string;
  imageUrl?: string;
  themeColor: string;
}

export interface BattlePassPageData {
  page: number;
  title: string;
  subtitle: string;
  skinId: string;
  skinName: string;
  portraitUrl: string;
  themeColor: string;
  isSecret?: boolean;
  items: BattlePassItemEntry[];
}

export type HairStyle =
  | 'moicano'
  | 'blackpower'
  | 'liso'
  | 'cacheado'
  | 'careca'
  | 'tranca'
  | 'rabo'
  | 'curto'
  | 'franja'
  | 'coque'
  | 'spiky'
  | 'real';

export type FacialExpression = 'normal' | 'smile' | 'angry' | 'scared' | 'dance';

export type TimeOfDay = 'morning' | 'noon' | 'afternoon' | 'night';

export type EmoteAnimType =
  | 'wave'
  | 'dance'
  | 'victory'
  | 'guitar'
  | 'boom'
  | 'floss'
  | 'robot'
  | 'gold_twerk'
  | 'knight_spin'
  | 'macarena';

export interface CosmeticItem {
  id: string;
  name: string;
  description: string;
  type: CosmeticType;
  rarity: Rarity;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  headStyle?: 'cap' | 'helmet' | 'hood' | 'crown' | 'visor' | 'hat' | 'tiara' | 'hobo' | 'hair';
  hairStyle?: HairStyle;
  hairColor?: string;
  skinTone?: string;
  hasGlasses?: boolean;
  hasFreckles?: boolean;
  hasBeard?: boolean;
  isDefaultVariant?: boolean;
  portraitUrl?: string;
  portraitCropIndex?: number;
  glbUrl?: string;
  emoteAnim?: EmoteAnimType;
  isGoldBoomOnly?: boolean;
  isBritishTheme?: boolean;
  isBattlePassExclusive?: boolean;
  isShopExclusive?: boolean;
  isMidgardSecret?: boolean;
}

export interface BattlePassReward {
  tier: number; // 0 to 100
  page: number; // 1 to 10
  xpRequired: number;
  freeReward?: {
    kind: 'bcoins' | 'cosmetic';
    amount?: number;
    cosmeticId?: string;
    label: string;
    rarity: Rarity;
  };
  premiumReward: {
    kind: 'bcoins' | 'cosmetic';
    amount?: number;
    cosmeticId?: string;
    label: string;
    rarity: Rarity;
  };
}

export interface QuestDefinition {
  id: string;
  title: string;
  target: number;
  xpReward: number;
  bcoinsReward: number;
  metric: 'eliminations' | 'builds' | 'chests' | 'poi_visit' | 'top_25';
  poiId?: string;
}

export interface FriendProfile {
  id: string;
  name: string;
  tag: string;
  status: 'online' | 'in_match' | 'offline';
  skinId: string;
  level: number;
}

export interface PartyMember {
  id: string;
  name: string;
  isPlayer: boolean;
  skinId: string;
  backBlingId?: string;
  pickaxeId: string;
  ready: boolean;
  speaking: boolean;
  muted: boolean;
  isLeader?: boolean;
  level?: number;
  isBot?: boolean;
}

export interface QuickChatMessage {
  id: string;
  sender: string;
  text: string;
  roomCode?: string;
  at: number;
}

export interface RoomState {
  code: string;
  hostName: string;
  mode: GameMode;
  buildRule: BuildRule;
  members: Array<{ id: string; name: string; skinId: string; ready: boolean }>;
  matchStartingAt?: number;
}

export interface POIDefinition {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  themeColor: string;
  groundColor: string;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface DamagePopup {
  id: string;
  value: number;
  isShield: boolean;
  isCrit: boolean;
  screenX: number;
  screenY: number;
  createdAt: number;
}

export interface SquadMateHud {
  id: string;
  name: string;
  hp: number;
  shield: number;
  alive: boolean;
  isDowned: boolean;
  reviveProgress: number;
  speaking: boolean;
  distance: number;
}

export interface ActorScreenMarker {
  id: string;
  name: string;
  hp: number;
  shield: number;
  isAlly: boolean;
  isDowned: boolean;
  reviveProgress: number;
  distance: number;
  screenX: number;
  screenY: number;
  onScreen: boolean;
  edgeAngle: number;
}

export interface MinimapMarker {
  x: number;
  z: number;
  kind: 'player' | 'ally' | 'enemy' | 'chest' | 'ping' | 'boss' | 'npc' | 'house' | 'temple';
  label?: string;
}

export interface PoiScreenMarker {
  id: string;
  name: string;
  themeColor: string;
  distance: number;
  bearingDeg: number;
  screenX: number;
  screenY: number;
  onScreen: boolean;
}

export interface GoldBoomDropEvent {
  id: string;
  cosmeticId: string;
  name: string;
  rarity: Rarity;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  active: boolean;
  x: number;
  z: number;
  distance: number;
}

export interface MatchHudState {
  phase: 'bus' | 'skydive' | 'combat' | 'ended';
  mode: GameMode;
  buildEnabled: boolean;
  aliveCount: number;
  totalPlayers: number;
  eliminations: number;
  assists: number;
  damageDealt: number;
  structuresBuilt: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  stamina: number;
  maxStamina: number;
  crosshairSpread: number;
  ammoReserve: number;
  materials: Record<MaterialType, number>;
  selectedMaterial: MaterialType;
  buildMode: boolean;
  selectedBuildPiece: BuildPieceType;
  inventory: (InventoryItem | null)[];
  activeSlot: number; // -1 = pickaxe, 0..4 = inventory
  isReloading: boolean;
  reloadProgress: number;
  isUsingHeal: boolean;
  healProgress: number;
  isADS: boolean;
  gliderOpen: boolean;
  canJumpFromBus: boolean;
  currentPOI: string;
  poiMarkers: PoiScreenMarker[];
  actorMarkers: ActorScreenMarker[];
  stormPhase: number;
  stormTimer: number;
  stormShrinking: boolean;
  inStorm: boolean;
  stormCenter: { x: number; z: number };
  stormRadius: number;
  nextStormCenter: { x: number; z: number };
  nextStormRadius: number;
  playerPos: { x: number; y: number; z: number; yaw: number };
  busPos: { x: number; z: number; yaw: number; progress: number };
  mapPing: { x: number; z: number } | null;
  interactPrompt: string | null;
  canReviveAlly: string | null;
  killFeed: KillFeedEntry[];
  squadMates: SquadMateHud[];
  nearbyAllies: MinimapMarker[];
  pointerLocked: boolean;
  hitMarkerAt: number;
  critMarkerAt: number;
  lastDamageNote: { amount: number; at: number } | null;
  elimBanner: { victim: string; xp: number; at: number } | null;
  pickupNotice: { label: string; rarity: Rarity; at: number } | null;
  statusBanner: string | null;
  bossHud: BossHudInfo | null;
  royaltyBossHud?: BossHudInfo | null;
  lastPickupSlot?: number | null;
  lastPickupAt?: number;
  isDev?: boolean;
  playerName?: string;
  // Vehicle state
  inVehicle: boolean;
  vehicleName: string | null;
  vehicleHp: number;
  vehicleMaxHp: number;
  vehicleSpeedKmh: number;
  drifting: boolean;
  headlightsOn: boolean;
  nightMode: boolean;
  timeOfDay: TimeOfDay;
  isSwimming?: boolean;
  isSliding?: boolean;
  isCrouching?: boolean;
  moveSpeedRatio?: number;
  liveFps?: number;
  fpsCap?: number;
  renderScaleLabel?: string;
  connectedPlayersCount?: number;
  teamRumble?: {
    blueScore: number;
    redScore: number;
    scoreLimit: number;
    timeRemaining: number;
    playerTeam: 'blue' | 'red';
    respawningIn: number;
  } | null;
  mapReady?: boolean;
  mapLoadingProgress?: number;
  mapLoadingLabel?: string;
  mapMinimapUrl?: string | null;
  stormDamagePerSec?: number;
  stormTotalPhases?: number;
  nextSafeDistance?: number;
  isOutsideNextSafe?: boolean;
  nearbyNpcPrompt?: { id: string; name: string } | null;
  npcDialogue?: NpcDialogueState | null;
  snowCoverageActive?: boolean;
  npcCount?: number;
}

export interface MatchSummary {
  victory: boolean;
  placement: number;
  totalPlayers: number;
  eliminations: number;
  damageDealt: number;
  structuresBuilt: number;
  survivalSeconds: number;
  xpEarned: number;
  bcoinsEarned: number;
  completedQuests: string[];
  mode: GameMode;
  teamRumbleResult?: {
    playerTeam: 'blue' | 'red';
    blueScore: number;
    redScore: number;
    scoreLimit?: number;
    winnerTeam: 'blue' | 'red' | 'draw';
  } | null;
}

export interface PlayerAccountInfo {
  saved: boolean;
  email: string;
  displayName: string;
  syncMode: 'cloud' | 'local';
  uid?: string;
  savedAt: number;
}

export interface PlayerSaveData {
  playerName: string;
  isDev?: boolean;
  account?: PlayerAccountInfo;
  bcoins: number;
  xp: number;
  hasPremiumPass: boolean;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  ownedCosmetics: string[];
  equippedSkin: string;
  equippedBackBling: string;
  equippedPickaxe: string;
  equippedGlider: string;
  equippedWrap: string;
  equippedWeaponSkin?: string;
  equippedEmote: string;
  equippedSpray: string;
  equippedMusic?: string;
  equippedLoadingScreen?: string;
  equippedBanner?: string;
  equippedIcon?: string;
  chaleClaimedDays?: number[];
  lastChaleClaimDate?: string | null;
  newsReadIds?: string[];
  npcQuestsAccepted?: string[];
  claimedBattlePassItemIds?: string[];
  chestsOpened: number;
  midgardBossKills: number;
  shotgunElims: number;
  midgardClaimed: boolean;
  goldBoomDrops: string[];
  friends: FriendProfile[];
  questProgress: Record<string, number>;
  completedQuests: string[];
  stats: {
    matches: number;
    wins: number;
    eliminations: number;
    top10: number;
  };
  voiceSettings: {
    enabled: boolean;
    pushToTalk: boolean;
    muted: boolean;
    loopback: boolean;
    sensitivity: number;
  };
  settings: GameSettings;
}
