import {
  BattlePassReward,
  CosmeticItem,
  FriendProfile,
  POIDefinition,
  QuestDefinition,
  Rarity,
  WeaponSpec,
} from '../types/game';

export const MAP_SIZE = 2200;
export const MAP_HALF = MAP_SIZE / 2; // 1100m half-extent around 3D Battle Royale Map.glb

export const MAP_GLB_URL = '/3D%20Battle%20Royale%20Map.glb';
export const MAP_GLB_FALLBACK_URL =
  'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/3D%20Battle%20Royale%20Map.glb';

export const BATTLE_PASS_PRICE = 15_000_000;
export const BATTLE_PASS_BUNDLE_PRICE = 25_000_000;

export const BCOIN_GLB_URL = 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/B-Coin.glb';

// Exact Gold Boom Drop Probabilities (ONLY from Chests, NEVER in Shop)
export const GOLD_BOOM_PICKAXE_CHANCE = 0.00000322; // 0,000322%
export const GOLD_BOOM_SKIN_CHANCE = 0.00000000232; // 0,000000232%
export const GOLD_BOOM_AR67_CHANCE = 0.0023; // 0,230%
export const GOLD_BOOM_BACKBLING_CHANCE = 0.00000456; // 0,000456%

export const RARITY_COLORS: Record<Rarity, { label: string; hex: string; bg: string; border: string }> = {
  common: {
    label: 'Comum',
    hex: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.22)',
    border: '#94A3B8',
  },
  uncommon: {
    label: 'Incomum',
    hex: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.22)',
    border: '#22C55E',
  },
  rare: {
    label: 'Rara',
    hex: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.22)',
    border: '#38BDF8',
  },
  epic: {
    label: 'Épica',
    hex: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.22)',
    border: '#C084FC',
  },
  legendary: {
    label: 'Lendária',
    hex: '#FACC15',
    bg: 'rgba(250, 204, 21, 0.24)',
    border: '#FACC15',
  },
  mythic: {
    label: 'Mítica Arco-Íris',
    hex: '#FDE047',
    bg: 'linear-gradient(135deg, rgba(255,46,136,0.34), rgba(0,212,255,0.34), rgba(250,204,21,0.38))',
    border: '#FDE047',
  },
};

export const BOSS_MIDGARD_SPAWN = {
  x: -460,
  z: 240,
};

export const BOSS_KING_SPAWN = {
  x: 420,
  z: -380,
};

export const POIS: POIDefinition[] = [
  {
    id: 'pico_norte',
    name: 'Pico do Norte',
    subtitle: 'Cordilheira elevada ao norte com vista panorâmica da ilha e baús de topo',
    x: 65,
    z: -540,
    radius: 185,
    themeColor: '#38BDF8',
    groundColor: '#64748B',
  },
  {
    id: 'arena_central',
    name: 'Vale Central',
    subtitle: 'Coração estratégico da ilha com cruzamentos abertos, veículos e confrontos intensos',
    x: -40,
    z: 20,
    radius: 190,
    themeColor: '#FFE600',
    groundColor: '#22C55E',
  },
  {
    id: 'baia_oeste',
    name: 'Costa Oeste',
    subtitle: 'Enseada ocidental onde o Chefão Midgärd e seus soldados patrulham',
    x: -520,
    z: 210,
    radius: 185,
    themeColor: '#0EA5E9',
    groundColor: '#16A34A',
  },
  {
    id: 'bastiao_nordeste',
    name: 'Bastião Nordeste',
    subtitle: 'Território guardado pelo Rei Britânico e sua Guarda Real de elite',
    x: 440,
    z: -390,
    radius: 185,
    themeColor: '#FACC15',
    groundColor: '#CBD5E1',
  },
  {
    id: 'colina_sul',
    name: 'Colinas do Sul',
    subtitle: 'Encostas verdes ao sul repletas de árvores, pedras e baús ocultos',
    x: -120,
    z: 560,
    radius: 185,
    themeColor: '#22C55E',
    groundColor: '#15803D',
  },
  {
    id: 'planalto_leste',
    name: 'Planalto Leste',
    subtitle: 'Terreno elevado oriental ideal para pousos rápidos e emboscadas',
    x: 560,
    z: 140,
    radius: 185,
    themeColor: '#F97316',
    groundColor: '#D97706',
  },
];

export const WEAPONS: Record<string, WeaponSpec> = {
  ar_67: {
    id: 'ar_67',
    name: 'AR-67',
    category: 'ar',
    rarity: 'epic',
    damage: 37,
    headshotMult: 1.65,
    fireRate: 6.2,
    magSize: 30,
    reloadTime: 1.65,
    range: 250,
    spread: 0.013,
    projectileSpeed: 245,
    color: '#C084FC',
  },
  ar_common: {
    id: 'ar_common',
    name: 'Rifle de Assalto',
    category: 'ar',
    rarity: 'common',
    damage: 28,
    headshotMult: 1.5,
    fireRate: 5.5,
    magSize: 30,
    reloadTime: 2.1,
    range: 210,
    spread: 0.022,
    projectileSpeed: 215,
    color: '#94A3B8',
  },
  ar_rare: {
    id: 'ar_rare',
    name: 'Rifle de Assalto Tático',
    category: 'ar',
    rarity: 'rare',
    damage: 34,
    headshotMult: 1.6,
    fireRate: 6.0,
    magSize: 30,
    reloadTime: 1.8,
    range: 230,
    spread: 0.016,
    projectileSpeed: 235,
    color: '#38BDF8',
  },
  ar_legendary: {
    id: 'ar_legendary',
    name: 'Rifle Dourado SCAR',
    category: 'ar',
    rarity: 'legendary',
    damage: 42,
    headshotMult: 1.75,
    fireRate: 6.5,
    magSize: 30,
    reloadTime: 1.5,
    range: 260,
    spread: 0.01,
    projectileSpeed: 260,
    color: '#FACC15',
  },
  shotgun_uncommon: {
    id: 'shotgun_uncommon',
    name: 'Espingarda Cano Duplo',
    category: 'shotgun',
    rarity: 'uncommon',
    damage: 14,
    headshotMult: 1.5,
    fireRate: 1.15,
    magSize: 6,
    reloadTime: 2.3,
    range: 46,
    spread: 0.09,
    pellets: 8,
    projectileSpeed: 170,
    color: '#22C55E',
  },
  shotgun_epic: {
    id: 'shotgun_epic',
    name: 'Espingarda Pesada',
    category: 'shotgun',
    rarity: 'epic',
    damage: 17,
    headshotMult: 1.65,
    fireRate: 1.4,
    magSize: 8,
    reloadTime: 1.9,
    range: 52,
    spread: 0.075,
    pellets: 8,
    projectileSpeed: 185,
    color: '#C084FC',
  },
  shotgun_midgard: {
    id: 'shotgun_midgard',
    name: 'Espingarda Mítica Midgärd',
    category: 'shotgun',
    rarity: 'mythic',
    damage: 25, // 8 pellets * 25 = 200 dano máximo!
    headshotMult: 1.5,
    fireRate: 1.55,
    magSize: 8,
    reloadTime: 1.45,
    range: 62,
    spread: 0.06,
    pellets: 8,
    projectileSpeed: 215,
    color: '#FDE047',
  },
  pistol_rare: {
    id: 'pistol_rare',
    name: 'Pistola Tática Prateada',
    category: 'pistol',
    rarity: 'rare',
    damage: 28,
    headshotMult: 1.75,
    fireRate: 5.2,
    magSize: 16,
    reloadTime: 1.3,
    range: 145,
    spread: 0.018,
    projectileSpeed: 225,
    color: '#38BDF8',
  },
  smg_uncommon: {
    id: 'smg_uncommon',
    name: 'Submetralhadora Compacta',
    category: 'smg',
    rarity: 'uncommon',
    damage: 18,
    headshotMult: 1.5,
    fireRate: 10.5,
    magSize: 32,
    reloadTime: 1.7,
    range: 105,
    spread: 0.04,
    projectileSpeed: 190,
    color: '#22C55E',
  },
  smg_epic: {
    id: 'smg_epic',
    name: 'Submetralhadora P90',
    category: 'smg',
    rarity: 'epic',
    damage: 21,
    headshotMult: 1.5,
    fireRate: 11.5,
    magSize: 40,
    reloadTime: 1.5,
    range: 115,
    spread: 0.032,
    projectileSpeed: 205,
    color: '#C084FC',
  },
  sniper_rare: {
    id: 'sniper_rare',
    name: 'Rifle de Precisão Ferrolho',
    category: 'sniper',
    rarity: 'rare',
    damage: 96,
    headshotMult: 2.2,
    fireRate: 0.65,
    magSize: 1,
    reloadTime: 2.2,
    range: 420,
    spread: 0.002,
    projectileSpeed: 360,
    color: '#38BDF8',
  },
  sniper_legendary: {
    id: 'sniper_legendary',
    name: 'Rifle de Precisão Pesado',
    category: 'sniper',
    rarity: 'legendary',
    damage: 128,
    headshotMult: 2.4,
    fireRate: 0.58,
    magSize: 1,
    reloadTime: 2.4,
    range: 480,
    spread: 0.001,
    projectileSpeed: 400,
    color: '#FACC15',
  },
  launcher_epic: {
    id: 'launcher_epic',
    name: 'Lança-Foguetes Real',
    category: 'launcher',
    rarity: 'epic',
    damage: 105,
    headshotMult: 1.0,
    fireRate: 0.6,
    magSize: 1,
    reloadTime: 2.6,
    range: 200,
    spread: 0.01,
    projectileSpeed: 76,
    color: '#C084FC',
  },
  sword_rei_mitica: {
    id: 'sword_rei_mitica',
    name: 'Espada Mítica do Rei',
    category: 'melee',
    rarity: 'mythic',
    damage: 100,
    headshotMult: 1.25,
    fireRate: 2.2,
    magSize: 0,
    reloadTime: 0,
    range: 5.8,
    spread: 0,
    projectileSpeed: 0,
    color: '#FDE047',
  },
  mini_shield: {
    id: 'mini_shield',
    name: 'Poção de Escudo Pequena',
    category: 'heal',
    rarity: 'uncommon',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    isHeal: true,
    healShield: 25,
    maxShieldCap: 50,
    useTime: 1.5,
    color: '#38BDF8',
  },
  big_shield: {
    id: 'big_shield',
    name: 'Poção de Escudo Grande',
    category: 'heal',
    rarity: 'rare',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    isHeal: true,
    healShield: 50,
    maxShieldCap: 100,
    useTime: 2.5,
    color: '#38BDF8',
  },
  medkit: {
    id: 'medkit',
    name: 'Kit Médico',
    category: 'heal',
    rarity: 'uncommon',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    isHeal: true,
    healHp: 100,
    useTime: 3.0,
    color: '#22C55E',
  },
  bandage: {
    id: 'bandage',
    name: 'Ataduras Rápidas',
    category: 'heal',
    rarity: 'common',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    isHeal: true,
    healHp: 20,
    useTime: 1.4,
    color: '#94A3B8',
  },
  ammo_box: {
    id: 'ammo_box',
    name: 'Caixa de Munição (+40 Balas)',
    category: 'ammo',
    rarity: 'uncommon',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    ammoGrant: 40,
    ammoKind: 'light',
    color: '#F59E0B',
  },
  ammo_light: {
    id: 'ammo_light',
    name: 'Munição Leve (+30)',
    category: 'ammo',
    rarity: 'common',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    ammoGrant: 30,
    ammoKind: 'light',
    color: '#FACC15',
  },
  ammo_heavy: {
    id: 'ammo_heavy',
    name: 'Munição Pesada (+12)',
    category: 'ammo',
    rarity: 'rare',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    ammoGrant: 12,
    ammoKind: 'heavy',
    color: '#EF4444',
  },
  mat_wood: {
    id: 'mat_wood',
    name: 'Tábua de Madeira (+40)',
    category: 'material',
    rarity: 'common',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    materialGrant: { type: 'wood', amount: 40 },
    color: '#A16207',
  },
  mat_stone: {
    id: 'mat_stone',
    name: 'Bloco de Pedra (+35)',
    category: 'material',
    rarity: 'uncommon',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    materialGrant: { type: 'stone', amount: 35 },
    color: '#94A3B8',
  },
  mat_metal: {
    id: 'mat_metal',
    name: 'Placa de Metal (+25)',
    category: 'material',
    rarity: 'rare',
    damage: 0,
    headshotMult: 1,
    fireRate: 1,
    magSize: 1,
    reloadTime: 0,
    range: 0,
    spread: 0,
    projectileSpeed: 0,
    materialGrant: { type: 'metal', amount: 25 },
    color: '#CBD5E1',
  },
};

export const DEFAULT_SKIN_IDS = [
  'default_boomer_jonesy',
  'default_lina',
  'default_careca',
  'default_ruiva',
] as const;

export function resolveMatchSkinId(equippedSkin: string): string {
  if (equippedSkin === 'default') {
    return DEFAULT_SKIN_IDS[Math.floor(Math.random() * DEFAULT_SKIN_IDS.length)];
  }
  return equippedSkin;
}

export function resolveLobbyPreviewSkin(equippedSkin: string): string {
  if (equippedSkin === 'default') {
    return 'default_boomer_jonesy';
  }
  return equippedSkin;
}

export const COSMETICS: CosmeticItem[] = [
  // =========================================================================
  // 4 SKINS DEFAULT OFICIAIS (MESMA ROUPA CINZA CLARA/ESCURA + TÊNIS BRANCO)
  // =========================================================================
  {
    id: 'default_boomer_jonesy',
    name: 'Recruta Clássico (Default 1)',
    description: 'Uniforme oficial padrão: camiseta cinza clara lisa, calça cargo cinza escura e tênis branco.',
    type: 'skin',
    rarity: 'common',
    price: 0,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    accentColor: '#F8FAFC',
    headStyle: 'hair',
    hairStyle: 'curto',
    hairColor: '#18181B',
    skinTone: '#B87A52',
    hasBeard: true,
    isDefaultVariant: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA6853_4d193601.jpg',
    portraitCropIndex: 0,
  },
  {
    id: 'default_lina',
    name: 'Lina Tática (Default 2)',
    description: 'Uniforme oficial padrão: camiseta cinza clara lisa, calça cargo cinza escura, tênis branco e sardas.',
    type: 'skin',
    rarity: 'common',
    price: 0,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    accentColor: '#F8FAFC',
    headStyle: 'hair',
    hairStyle: 'rabo',
    hairColor: '#4A2C1D',
    skinTone: '#F7D3BE',
    hasFreckles: true,
    isDefaultVariant: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA6853_4d193601.jpg',
    portraitCropIndex: 1,
  },
  {
    id: 'default_careca',
    name: 'Guerreiro Careca (Default 3)',
    description: 'Uniforme oficial padrão: guerreiro careca barbado com camiseta cinza clara lisa, calça cargo e tênis branco.',
    type: 'skin',
    rarity: 'common',
    price: 0,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    accentColor: '#F8FAFC',
    headStyle: 'hair',
    hairStyle: 'careca',
    hairColor: '#111827',
    skinTone: '#5C3A28',
    hasBeard: true,
    isDefaultVariant: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA6853_4d193601.jpg',
    portraitCropIndex: 2,
  },
  {
    id: 'default_ruiva',
    name: 'Ruiva da Ilha (Default 4)',
    description: 'Uniforme oficial padrão: cabelo ruivo liso, sardas, camiseta cinza clara lisa, calça cargo e tênis branco.',
    type: 'skin',
    rarity: 'common',
    price: 0,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    accentColor: '#F8FAFC',
    headStyle: 'hair',
    hairStyle: 'liso',
    hairColor: '#C2410C',
    skinTone: '#FAD9C6',
    hasFreckles: true,
    isDefaultVariant: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA6853_4d193601.jpg',
    portraitCropIndex: 3,
  },

  // =========================================================================
  // BOOMER HERO & BASE SKINS
  // =========================================================================
  {
    id: 'skin_recruta',
    name: 'Boomer Clássico',
    description: 'Jaqueta bomber azul-turquesa com ombreira rosa Boom, calça cargo e óculos refletivos.',
    type: 'skin',
    rarity: 'common',
    price: 0,
    primaryColor: '#00D4FF',
    secondaryColor: '#166534',
    accentColor: '#FF2E88',
    headStyle: 'hair',
    hairStyle: 'spiky',
    hairColor: '#18181B',
    skinTone: '#F2C19E',
    hasGlasses: true,
  },

  // =========================================================================
  // TEMPORADA 1: GUERREIROS BRITÂNICOS (EXCLUSIVO DO PASSE — NUNCA NA LOJA!)
  // =========================================================================
  {
    id: 'skin_brit_recruta',
    name: 'Guerreiro Branco Recruta',
    description: 'Skin Nível 1 do Passe carregada via recruta.glb: armadura branca de placas britânica, capacete aberto e escudo da guarda.',
    type: 'skin',
    rarity: 'uncommon',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#CBD5E1',
    accentColor: '#94A3B8',
    headStyle: 'helmet',
    hairStyle: 'curto',
    hairColor: '#3B2314',
    skinTone: '#F1C5A2',
    isBritishTheme: true,
    isBattlePassExclusive: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/recruta.glb',
    portraitUrl: '/assets/aistudio/IMG-20261209-WA5714_e971b90b.jpg',
  },
  {
    id: 'skin_brit_cavaleiro',
    name: 'Cavaleiro da Torre',
    description: 'Skin Nível 20 do Passe carregada via knight.glb: rosto marcado de batalha com armadura em prata polida e manto carmesim da guarda britânica.',
    type: 'skin',
    rarity: 'rare',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#94A3B8',
    accentColor: '#B91C1C',
    headStyle: 'hair',
    hairStyle: 'spiky',
    hairColor: '#18181B',
    skinTone: '#ECC19E',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/knight.glb',
    portraitUrl: '/assets/aistudio/IMG-20261209-WA0649_7a0a4cf7.jpg',
  },
  {
    id: 'skin_brit_arqueiro',
    name: 'Arqueira Verde',
    description: 'Skin Nível 30 do Passe: traje tático verde-floresta, armadura branca nos ombros e aljava real.',
    type: 'skin',
    rarity: 'rare',
    price: 0,
    primaryColor: '#F1F5F9',
    secondaryColor: '#14532D',
    accentColor: '#D4AF37',
    headStyle: 'hair',
    hairStyle: 'tranca',
    hairColor: '#FDE047',
    skinTone: '#F7D3BE',
    hasFreckles: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA5976_9a749ef6.jpg',
  },
  {
    id: 'skin_torres',
    name: 'Lorde das Torres',
    description: 'Armadura branca e dourada nobre com barba prateada, coroa e capa real britânica.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#475569',
    accentColor: '#D4AF37',
    headStyle: 'crown',
    hairStyle: 'liso',
    hairColor: '#E2E8F0',
    skinTone: '#EBC2A4',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA8625_7201f2ca.jpg',
  },
  {
    id: 'skin_brit_rainha',
    name: 'Rainha Blindada',
    description: 'Skin Nível 50 do Passe: traje de batalha marfim, ouro e carmesim com longa trança negra e diadema real.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#991B1B',
    accentColor: '#EAB308',
    headStyle: 'tiara',
    hairStyle: 'tranca',
    hairColor: '#18181B',
    skinTone: '#F5CDB4',
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA7230_0a0bde2a.jpg',
  },
  {
    id: 'skin_brit_magma',
    name: 'Cavaleiro Magma Branco',
    description: 'Armadura branca trincada com fissuras incandescentes de lava, cabelo e barba flamejantes.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#F1F5F9',
    secondaryColor: '#3F3F46',
    accentColor: '#EA580C',
    headStyle: 'hair',
    hairStyle: 'spiky',
    hairColor: '#EA580C',
    skinTone: '#E6B999',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA9244_639055b4.jpg',
  },
  {
    id: 'skin_brit_guardiao',
    name: 'Guardião do Vulcão',
    description: 'Peito musculoso marcado com lava incandescente, barba escura e ombreiras de rocha vulcânica.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#27272A',
    accentColor: '#EA580C',
    headStyle: 'hair',
    hairStyle: 'careca',
    hairColor: '#18181B',
    skinTone: '#8D5524',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA3428_e0b3cc3b.jpg',
  },
  {
    id: 'skin_brit_sentinela',
    name: 'Sentinela de Inverno',
    description: 'Sobretudo tático carvão e branco de gola alta com frascos no cinto e ombreiras geladas.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#334155',
    accentColor: '#00D4FF',
    headStyle: 'hair',
    hairStyle: 'franja',
    hairColor: '#1E293B',
    skinTone: '#EDCCB6',
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA5126_e2e0bf37.jpg',
  },
  {
    id: 'skin_brit_paladino',
    name: 'Paladino da Coroa',
    description: 'Skin Nível 80 do Passe: armadura branca cerimonial com ombreiras de leão dourado, cabelo e barba loiros.',
    type: 'skin',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#B91C1C',
    accentColor: '#FFD400',
    headStyle: 'hair',
    hairStyle: 'real',
    hairColor: '#FACC15',
    skinTone: '#F1C5A2',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA7992_cafd3b4c.jpg',
  },
  {
    id: 'skin_brit_assassino',
    name: 'Assassino Ligeiro',
    description: 'Skin Nível 90 do Passe carregada via assassinoreal.glb: capuz sombrio da guarda real com lâminas ágeis e capa tática.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#1E293B',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    headStyle: 'hood',
    hairStyle: 'curto',
    hairColor: '#0F172A',
    skinTone: '#ECC19E',
    isBritishTheme: true,
    isBattlePassExclusive: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/assassinoreal.glb',
  },
  {
    id: 'skin_rei_britanico',
    name: 'Rei Britânico Dourado Branco',
    description: 'Skin Nível 100 do Passe: armadura branca total, brasão de leão dourado, coroa real e manto carmesim!',
    type: 'skin',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#991B1B',
    accentColor: '#FFD400',
    headStyle: 'crown',
    hairStyle: 'real',
    hairColor: '#475569',
    skinTone: '#ECC19E',
    hasBeard: true,
    isBritishTheme: true,
    isBattlePassExclusive: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA0767_266d08db.jpg',
  },
  {
    id: 'skin_midgard',
    name: 'Midgärd — Armadura de Prata',
    description: 'SKIN EXTRA PÁGINA 11 SECRETA (EXCLUSIVA DO PASSE): armadura de prata polida, elmo com chifres e presença real.',
    type: 'skin',
    rarity: 'mythic',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#94A3B8',
    accentColor: '#38BDF8',
    headStyle: 'helmet',
    hairStyle: 'real',
    isBritishTheme: true,
    isBattlePassExclusive: true,
    isMidgardSecret: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/MIDGARD.glb',
  },

  // =========================================================================
  // 10 SKINS EXCLUSIVAS DA LOJA (NUNCA DO PASSE DE BATALHA)
  // =========================================================================
  {
    id: 'skin_shop_robo_tx3000',
    name: 'Robô TX 3000',
    description: 'Exclusiva da Loja carregada via ROBOTX3000.glb: chassi cibernético blindado TX-3000 com núcleo energético e visor tático.',
    type: 'skin',
    rarity: 'legendary',
    price: 1500,
    primaryColor: '#38BDF8',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    headStyle: 'visor',
    hairStyle: 'real',
    isShopExclusive: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/ROBOTX3000.glb',
  },
  {
    id: 'skin_shop_ninja_roxa',
    name: 'Ninja Sombra Roxa',
    description: 'Exclusiva da Loja: traje shinobi preto/roxo com bandana sombria e katana nas costas.',
    type: 'skin',
    rarity: 'epic',
    price: 1200,
    primaryColor: '#7E22CE',
    secondaryColor: '#0F172A',
    accentColor: '#D946EF',
    headStyle: 'hood',
    hairStyle: 'spiky',
    hairColor: '#18181B',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_bombeiro_lava',
    name: 'Bombeiro Lava',
    description: 'Exclusiva da Loja: uniforme laranja antichamas, capacete reforçado e visor térmico.',
    type: 'skin',
    rarity: 'rare',
    price: 900,
    primaryColor: '#F97316',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    headStyle: 'helmet',
    hairStyle: 'curto',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_astronauta_neon',
    name: 'Astronauta Neon',
    description: 'Exclusiva da Loja: traje espacial branco futurista com visor azul neon brilhante.',
    type: 'skin',
    rarity: 'epic',
    price: 1300,
    primaryColor: '#F8FAFC',
    secondaryColor: '#1E293B',
    accentColor: '#00D4FF',
    headStyle: 'visor',
    hairStyle: 'real',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_palhaco_caos',
    name: 'Palhaço do Caos',
    description: 'Exclusiva da Loja: terno multicolorido caótico, gravata borboleta e cabelo verde espetado.',
    type: 'skin',
    rarity: 'epic',
    price: 1250,
    primaryColor: '#EC4899',
    secondaryColor: '#7C3AED',
    accentColor: '#FACC15',
    headStyle: 'hair',
    hairStyle: 'spiky',
    hairColor: '#22C55E',
    skinTone: '#F8FAFC',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_samurai_dourado',
    name: 'Samurai Dourado Urbano',
    description: 'Exclusiva da Loja: placas de armadura dourada sobre jaqueta jeans urbana estilizada.',
    type: 'skin',
    rarity: 'legendary',
    price: 1600,
    primaryColor: '#FACC15',
    secondaryColor: '#1D4ED8',
    accentColor: '#EF4444',
    headStyle: 'helmet',
    hairStyle: 'coque',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_pirata_fantasma',
    name: 'Pirata Fantasma',
    description: 'Exclusiva da Loja carregada via PIRATAFANTASMA.glb: chapéu tricórnio, casaco azul real e olho de vidro espectral.',
    type: 'skin',
    rarity: 'rare',
    price: 1000,
    primaryColor: '#1E40AF',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    headStyle: 'hat',
    hairStyle: 'liso',
    hairColor: '#0F172A',
    skinTone: '#BAE6FD',
    isShopExclusive: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/PIRATAFANTASMA.glb',
  },
  {
    id: 'skin_shop_hacker_verde',
    name: 'Hacker Verde',
    description: 'Exclusiva da Loja: moletom com capuz escuro e máscara LED verde digital.',
    type: 'skin',
    rarity: 'rare',
    price: 950,
    primaryColor: '#16A34A',
    secondaryColor: '#09090B',
    accentColor: '#4ADE80',
    headStyle: 'hood',
    hairStyle: 'franja',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_viking_gelo',
    name: 'Viking de Gelo',
    description: 'Exclusiva da Loja: armadura azul glacial com elmo nórdico e machado congelado.',
    type: 'skin',
    rarity: 'epic',
    price: 1350,
    primaryColor: '#38BDF8',
    secondaryColor: '#1E3A8A',
    accentColor: '#E0F2FE',
    headStyle: 'helmet',
    hairStyle: 'moicano',
    hairColor: '#E2E8F0',
    isShopExclusive: true,
  },
  {
    id: 'skin_shop_diva_pop',
    name: 'Diva Pop',
    description: 'Exclusiva da Loja: vestido rosa brilhante de palco com estrelas e microfone na mão.',
    type: 'skin',
    rarity: 'legendary',
    price: 1550,
    primaryColor: '#FF2E88',
    secondaryColor: '#F472B6',
    accentColor: '#FACC15',
    headStyle: 'tiara',
    hairStyle: 'rabo',
    hairColor: '#FDE047',
    isShopExclusive: true,
  },
  {
    id: 'skin_cachoeira',
    name: 'Guardiã da Costa',
    description: 'Traje aventureiro inspirado nas águas cristalinas da Costa Oeste.',
    type: 'skin',
    rarity: 'rare',
    price: 800,
    primaryColor: '#00D4FF',
    secondaryColor: '#0F766E',
    accentColor: '#FFFFFF',
    headStyle: 'hair',
    hairStyle: 'coque',
    hairColor: '#0F172A',
    hasGlasses: true,
  },
  {
    id: 'skin_vulcao',
    name: 'Cavaleiro Magma',
    description: 'Armadura escura forjada nas profundezas incandescentes com veios de lava.',
    type: 'skin',
    rarity: 'legendary',
    price: 1500,
    primaryColor: '#DC2626',
    secondaryColor: '#18181B',
    accentColor: '#FB923C',
    headStyle: 'helmet',
    hairStyle: 'moicano',
  },

  // =========================================================================
  // EVENTO GOLD BOOM — 4 ITENS EXCLUSIVOS DE BAÚS (NUNCA NA LOJA!)
  // =========================================================================
  {
    id: 'skin_joreu_dourado',
    name: 'Joréu Dourado',
    description: 'RARÍSSIMO (0,000000232% só nos baús): terno ouro 24K metálico, corrente dourada, cachos e barba dourados!',
    type: 'skin',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FACC15',
    secondaryColor: '#D97706',
    accentColor: '#FEF08A',
    headStyle: 'hair',
    hairStyle: 'cacheado',
    hairColor: '#FACC15',
    skinTone: '#5C341E',
    hasBeard: true,
    isGoldBoomOnly: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA3938_05b0142f.jpg',
  },
  {
    id: 'pick_bisteca_dourada',
    name: 'Picareta Dourada de Bisteca',
    description: 'RARÍSSIMA (0,000322% só nos baús) carregada via picaretaBISTECA.glb: bisteca dourada maciça em cabo cravejado com osso de ouro!',
    type: 'pickaxe',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FACC15',
    secondaryColor: '#FDE68A',
    accentColor: '#FFFBEB',
    isGoldBoomOnly: true,
    glbUrl: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/picaretaBISTECA.glb',
    portraitUrl: '/assets/aistudio/IMG-20261209-WA9077_5a56f921.jpg',
  },
  {
    id: 'weapon_ar67_gold',
    name: 'Skin de Arma AR-67 Dourada',
    description: 'EXCLUSIVO DE BAÚ (0,230%): transforma sua AR-67 em ouro 24K gravado com emblema 67 e raios!',
    type: 'wrap',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FFD400',
    secondaryColor: '#0A0A0A',
    accentColor: '#FEF08A',
    isGoldBoomOnly: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA2424_0fe941d2.jpg',
  },
  {
    id: 'back_raio_red_lock',
    name: 'Mochila de Raio Vermelho do Red Lock',
    description: 'LENDÁRIA ULTRA RARA (0,000456% só nos baús): raio vermelho 3D com borda preta e emblema dourado Red Lock!',
    type: 'backbling',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#DC2626',
    secondaryColor: '#0A0A0A',
    accentColor: '#FACC15',
    isGoldBoomOnly: true,
    portraitUrl: '/assets/aistudio/IMG-20261209-WA7138_6da8d950.jpg',
  },

  // =========================================================================
  // MOCHILAS / BACK BLINGS
  // =========================================================================
  {
    id: 'back_none',
    name: 'Sem Mochila',
    description: 'Visual limpo sem acessório nas costas.',
    type: 'backbling',
    rarity: 'common',
    price: 0,
    primaryColor: '#334155',
    secondaryColor: '#0F172A',
    accentColor: '#94A3B8',
  },
  {
    id: 'back_tatico',
    name: 'Mochila Tática Ilha',
    description: 'Mochila militar azul-turquesa com alças reforçadas e emblema Boom.',
    type: 'backbling',
    rarity: 'rare',
    price: 450,
    primaryColor: '#00D4FF',
    secondaryColor: '#1E293B',
    accentColor: '#FFD400',
  },

  // =========================================================================
  // ENVELOPAMENTOS / WEAPON WRAPS
  // =========================================================================
  {
    id: 'wrap_padrao',
    name: 'Acabamento Tático Padrão',
    description: 'Aço escuro fosco padrão das armas da Ilha Royale.',
    type: 'wrap',
    rarity: 'common',
    price: 0,
    primaryColor: '#1E293B',
    secondaryColor: '#64748B',
    accentColor: '#00D4FF',
  },
  {
    id: 'wrap_neon',
    name: 'Envelopamento Neon Boom',
    description: 'Revestimento turquesa elétrico com detalhes rosa choque nas armas.',
    type: 'wrap',
    rarity: 'epic',
    price: 600,
    primaryColor: '#00D4FF',
    secondaryColor: '#FF2E88',
    accentColor: '#FFD400',
  },

  // =========================================================================
  // PICKAXES (PASSE BRITÂNICO + 4 EXCLUSIVAS DA LOJA)
  // =========================================================================
  {
    id: 'pick_padrao',
    name: 'Picareta Tática',
    description: 'Ferramenta padrão balanceada para madeira, pedra e metal.',
    type: 'pickaxe',
    rarity: 'common',
    price: 0,
    primaryColor: '#64748B',
    secondaryColor: '#334155',
    accentColor: '#CBD5E1',
  },
  {
    id: 'pick_brit_escudeiro',
    name: 'Alabarda de Aço Branco',
    description: 'Lâmina britânica prateada com punho branco e guarda dourada (Exclusiva do Passe).',
    type: 'pickaxe',
    rarity: 'uncommon',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#475569',
    accentColor: '#D4AF37',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'pick_brit_espada',
    name: 'Espada Real Excalibur',
    description: 'Espada longa de prata branca usada pelos cavaleiros da coroa (Exclusiva do Passe).',
    type: 'pickaxe',
    rarity: 'rare',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#991B1B',
    accentColor: '#FACC15',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'pick_brit_cruzado',
    name: 'Martelo da Guarda Real',
    description: 'Martelo cerimonial branco e ouro de inverno britânico (Exclusivo do Passe).',
    type: 'pickaxe',
    rarity: 'epic',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#334155',
    accentColor: '#EAB308',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'pick_shop_diamante',
    name: 'Picareta de Diamante',
    description: 'Exclusiva da Loja: lâmina de cristal de diamante lapidado com brilho azulado.',
    type: 'pickaxe',
    rarity: 'epic',
    price: 850,
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    accentColor: '#E0F2FE',
    isShopExclusive: true,
  },
  {
    id: 'pick_shop_fogo',
    name: 'Picareta de Fogo',
    description: 'Exclusiva da Loja: forjada em brasa viva com chamas laranja na ponta.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 700,
    primaryColor: '#EF4444',
    secondaryColor: '#18181B',
    accentColor: '#FACC15',
    isShopExclusive: true,
  },
  {
    id: 'pick_shop_raio_azul',
    name: 'Picareta de Raio Azul',
    description: 'Exclusiva da Loja: lâmina elétrica com arco de energia azul turquesa.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 750,
    primaryColor: '#00D4FF',
    secondaryColor: '#1E3A8A',
    accentColor: '#FFFFFF',
    isShopExclusive: true,
  },
  {
    id: 'pick_shop_doce',
    name: 'Picareta de Doce',
    description: 'Exclusiva da Loja: bengala doce listrada rosa e branca gigante para quebrar tudo.',
    type: 'pickaxe',
    rarity: 'uncommon',
    price: 550,
    primaryColor: '#FF2E88',
    secondaryColor: '#FFFFFF',
    accentColor: '#FDE047',
    isShopExclusive: true,
  },

  // =========================================================================
  // GLIDERS (EXCLUSIVOS DO PASSE)
  // =========================================================================
  {
    id: 'glider_padrao',
    name: 'Asa-Delta Ilha',
    description: 'Planador tático dobrável para saltos precisos do ônibus.',
    type: 'glider',
    rarity: 'common',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#1E293B',
    accentColor: '#D4AF37',
  },
  {
    id: 'glider_brit_estandarte',
    name: 'Asas da Guarda Branca',
    description: 'Asas metálicas prateadas com estandarte vermelho (Exclusiva do Passe).',
    type: 'glider',
    rarity: 'rare',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#991B1B',
    accentColor: '#FACC15',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'glider_brit_coroa',
    name: 'Planador Soberano Real',
    description: 'Planador majestoso branco marfim com ouro britânico (Exclusivo do Passe).',
    type: 'glider',
    rarity: 'legendary',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#B91C1C',
    accentColor: '#FACC15',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },

  // =========================================================================
  // EMOTES (PASSE + 6 EXCLUSIVOS DA LOJA)
  // =========================================================================
  {
    id: 'emote_aceno',
    name: 'Saudação Real',
    description: 'Cumprimento nobre de cavaleiro para seu esquadrão (Exclusivo do Passe).',
    type: 'emote',
    rarity: 'common',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#1E293B',
    accentColor: '#D4AF37',
    emoteAnim: 'wave',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'emote_danca',
    name: 'Marcha da Vitória',
    description: 'Dança triunfal dos guerreiros britânicos da Ilha Royale (Exclusivo do Passe).',
    type: 'emote',
    rarity: 'rare',
    price: 0,
    primaryColor: '#E2E8F0',
    secondaryColor: '#991B1B',
    accentColor: '#FACC15',
    emoteAnim: 'dance',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'emote_vitoria',
    name: 'Espada ao Alto',
    description: 'Comemoração real para celebrar o primeiro lugar (Exclusivo do Passe).',
    type: 'emote',
    rarity: 'epic',
    price: 0,
    primaryColor: '#FACC15',
    secondaryColor: '#78350F',
    accentColor: '#FFFFFF',
    emoteAnim: 'victory',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'emote_shop_boom',
    name: 'Dança do Boom',
    description: 'Exclusiva da Loja: pula girando e explode em ritmo arcade Boom!',
    type: 'emote',
    rarity: 'epic',
    price: 500,
    primaryColor: '#FFD400',
    secondaryColor: '#FF2E88',
    accentColor: '#00D4FF',
    emoteAnim: 'boom',
    isShopExclusive: true,
  },
  {
    id: 'emote_shop_floss',
    name: 'Floss',
    description: 'Exclusiva da Loja: clássico balanço rápido de braços pra lá e pra cá.',
    type: 'emote',
    rarity: 'rare',
    price: 400,
    primaryColor: '#00D4FF',
    secondaryColor: '#1E293B',
    accentColor: '#FFD400',
    emoteAnim: 'floss',
    isShopExclusive: true,
  },
  {
    id: 'emote_shop_robo',
    name: 'Dança do Robô',
    description: 'Exclusiva da Loja: movimentos mecânicos que travam e destravam no beat.',
    type: 'emote',
    rarity: 'rare',
    price: 400,
    primaryColor: '#94A3B8',
    secondaryColor: '#0F172A',
    accentColor: '#EF4444',
    emoteAnim: 'robot',
    isShopExclusive: true,
  },
  {
    id: 'emote_shop_twerk_ouro',
    name: 'Twerk do Ouro',
    description: 'Exclusiva da Loja: dança dourada brilhante para provocar os adversários.',
    type: 'emote',
    rarity: 'epic',
    price: 550,
    primaryColor: '#FACC15',
    secondaryColor: '#A16207',
    accentColor: '#FEF08A',
    emoteAnim: 'gold_twerk',
    isShopExclusive: true,
  },
  {
    id: 'emote_shop_cavaleiro',
    name: 'Dança do Cavaleiro',
    description: 'Exclusiva da Loja: giro heróico com espada brilhante em punho.',
    type: 'emote',
    rarity: 'rare',
    price: 450,
    primaryColor: '#38BDF8',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    emoteAnim: 'knight_spin',
    isShopExclusive: true,
  },
  {
    id: 'emote_shop_macarena',
    name: 'Macarena Boom',
    description: 'Exclusiva da Loja: passos clássicos sincronizados em 3D para o esquadrão.',
    type: 'emote',
    rarity: 'uncommon',
    price: 300,
    primaryColor: '#FF2E88',
    secondaryColor: '#7C3AED',
    accentColor: '#FFD400',
    emoteAnim: 'macarena',
    isShopExclusive: true,
  },

  // =========================================================================
  // SPRAYS (EXCLUSIVOS DO PASSE)
  // =========================================================================
  {
    id: 'spray_escudo',
    name: 'Spray Escudo Branco',
    description: 'Brasão tático branco e prata da Ordem dos Guerreiros Britânicos.',
    type: 'spray',
    rarity: 'common',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#334155',
    accentColor: '#991B1B',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'spray_leao',
    name: 'Spray Leão da Coroa',
    description: 'Emblema real dourado sobre escudo branco de inverno.',
    type: 'spray',
    rarity: 'rare',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#991B1B',
    accentColor: '#FACC15',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
  {
    id: 'spray_rei',
    name: 'Spray Coroa Suprema',
    description: 'Marca exclusiva do Rei Britânico Dourado Branco.',
    type: 'spray',
    rarity: 'epic',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    isBritishTheme: true,
    isBattlePassExclusive: true,
  },
];

// ============================================================================
// LOJA EXCLUSIVA BOOM BATTLE — ROTAÇÃO DIÁRIA ÀS 21:00 (NUNCA ITENS DO PASSE!)
// ============================================================================
export const SHOP_EXCLUSIVE_SKINS = [
  'skin_shop_robo_tx3000',
  'skin_shop_ninja_roxa',
  'skin_shop_bombeiro_lava',
  'skin_shop_astronauta_neon',
  'skin_shop_palhaco_caos',
  'skin_shop_samurai_dourado',
  'skin_shop_pirata_fantasma',
  'skin_shop_hacker_verde',
  'skin_shop_viking_gelo',
  'skin_shop_diva_pop',
];

export const SHOP_EXCLUSIVE_EMOTES = [
  'emote_shop_boom',
  'emote_shop_floss',
  'emote_shop_robo',
  'emote_shop_twerk_ouro',
  'emote_shop_cavaleiro',
  'emote_shop_macarena',
];

export const SHOP_EXCLUSIVE_PICKAXES = [
  'pick_shop_diamante',
  'pick_shop_fogo',
  'pick_shop_raio_azul',
  'pick_shop_doce',
];

function pickRotatedIds(pool: string[], count: number, offset: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[(offset + i) % pool.length]);
  }
  return out;
}

export interface DailyShopSchedule {
  cycleDay: number;
  msUntilReset: number;
  formattedCountdown: string;
  todaySkinIds: string[];
  todayEmoteIds: string[];
  todayPickaxeIds: string[];
  tomorrowSkinIds: string[];
  tomorrowEmoteIds: string[];
  tomorrowPickaxeIds: string[];
}

export function getDailyShopSchedule(nowDate: Date = new Date()): DailyShopSchedule {
  // O reset acontece todo dia às 21:00 no horário local
  const lastReset = new Date(nowDate);
  lastReset.setHours(21, 0, 0, 0);
  if (nowDate.getTime() < lastReset.getTime()) {
    lastReset.setDate(lastReset.getDate() - 1);
  }
  const nextReset = new Date(lastReset);
  nextReset.setDate(nextReset.getDate() + 1);

  const cycleDay = Math.floor(lastReset.getTime() / 86_400_000);
  const msUntilReset = Math.max(0, nextReset.getTime() - nowDate.getTime());
  const totalSec = Math.floor(msUntilReset / 1000);
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  const rotatedTodaySkins = pickRotatedIds(SHOP_EXCLUSIVE_SKINS, 4, (cycleDay * 4) % SHOP_EXCLUSIVE_SKINS.length);
  const ensured = [...rotatedTodaySkins];
  if (!ensured.includes('skin_shop_robo_tx3000')) {
    ensured[0] = 'skin_shop_robo_tx3000';
  }
  if (!ensured.includes('skin_shop_pirata_fantasma')) {
    ensured[1] = 'skin_shop_pirata_fantasma';
  }
  const todaySkinIds = Array.from(new Set(ensured)).slice(0, 4);
  const todayEmoteIds = pickRotatedIds(SHOP_EXCLUSIVE_EMOTES, 2, (cycleDay * 2) % SHOP_EXCLUSIVE_EMOTES.length);
  const todayPickaxeIds = pickRotatedIds(SHOP_EXCLUSIVE_PICKAXES, 2, (cycleDay * 2) % SHOP_EXCLUSIVE_PICKAXES.length);

  const nextDay = cycleDay + 1;
  const tomorrowSkinIds = pickRotatedIds(SHOP_EXCLUSIVE_SKINS, 4, (nextDay * 4) % SHOP_EXCLUSIVE_SKINS.length);
  const tomorrowEmoteIds = pickRotatedIds(SHOP_EXCLUSIVE_EMOTES, 2, (nextDay * 2) % SHOP_EXCLUSIVE_EMOTES.length);
  const tomorrowPickaxeIds = pickRotatedIds(SHOP_EXCLUSIVE_PICKAXES, 2, (nextDay * 2) % SHOP_EXCLUSIVE_PICKAXES.length);

  return {
    cycleDay,
    msUntilReset,
    formattedCountdown: `${hours}h ${mins}m ${secs}s`,
    todaySkinIds,
    todayEmoteIds,
    todayPickaxeIds,
    tomorrowSkinIds,
    tomorrowEmoteIds,
    tomorrowPickaxeIds,
  };
}

export const SHOP_FEATURED_IDS = SHOP_EXCLUSIVE_SKINS.slice(0, 4);
export const SHOP_DAILY_IDS = [...SHOP_EXCLUSIVE_EMOTES.slice(0, 2), ...SHOP_EXCLUSIVE_PICKAXES.slice(0, 2)];

// ============================================================================
// PASSE DE BATALHA TEMPORADA 1: GUERREIROS BRITÂNICOS (100 NÍVEIS · 10 PÁGINAS)
// ============================================================================
const PAGE_SKINS: Array<{ tier: number; id: string; label: string; rarity: Rarity }> = [
  { tier: 1, id: 'skin_brit_recruta', label: 'Guerreiro Branco Recruta', rarity: 'uncommon' },
  { tier: 20, id: 'skin_brit_cavaleiro', label: 'Cavaleiro da Torre', rarity: 'rare' },
  { tier: 30, id: 'skin_brit_arqueiro', label: 'Arqueira Verde', rarity: 'rare' },
  { tier: 40, id: 'skin_torres', label: 'Lorde das Torres', rarity: 'epic' },
  { tier: 50, id: 'skin_brit_rainha', label: 'Rainha Blindada', rarity: 'epic' },
  { tier: 60, id: 'skin_brit_magma', label: 'Cavaleiro Magma Branco', rarity: 'epic' },
  { tier: 70, id: 'skin_brit_guardiao', label: 'Guardião do Vulcão', rarity: 'epic' },
  { tier: 80, id: 'skin_brit_paladino', label: 'Paladino da Coroa', rarity: 'legendary' },
  { tier: 90, id: 'skin_brit_assassino', label: 'Assassino Ligeiro', rarity: 'epic' },
  { tier: 100, id: 'skin_rei_britanico', label: 'Rei Britânico Dourado Branco', rarity: 'legendary' },
];

const PICKAXE_CYCLE = ['pick_brit_escudeiro', 'pick_brit_espada', 'pick_brit_cruzado'];
const GLIDER_CYCLE = ['glider_brit_estandarte', 'glider_brit_coroa'];
const EMOTE_CYCLE = ['emote_aceno', 'emote_danca', 'emote_vitoria'];
const SPRAY_CYCLE = ['spray_escudo', 'spray_leao', 'spray_rei'];

export const BATTLE_PASS_TIERS: BattlePassReward[] = Array.from({ length: 101 }, (_, tier) => {
  const page = tier === 0 ? 1 : Math.min(10, Math.ceil(tier / 10));
  const xpRequired = tier * 250;

  const skinEntry = PAGE_SKINS.find((s) => s.tier === tier);
  const posInPage = tier === 0 ? 0 : ((tier - 1) % 10) + 1;

  let premItem: BattlePassReward['premiumReward'];
  if (tier === 0) {
    premItem = { kind: 'cosmetic', cosmeticId: 'spray_escudo', label: 'Spray Escudo Branco', rarity: 'common' };
  } else if (skinEntry) {
    premItem = { kind: 'cosmetic', cosmeticId: skinEntry.id, label: skinEntry.label, rarity: skinEntry.rarity };
  } else if (posInPage === 2 || (page === 1 && tier === 3)) {
    const pid = PICKAXE_CYCLE[(page - 1) % PICKAXE_CYCLE.length];
    const cos = COSMETICS.find((c) => c.id === pid)!;
    premItem = { kind: 'cosmetic', cosmeticId: cos.id, label: cos.name, rarity: cos.rarity };
  } else if (posInPage === 4) {
    const gid = GLIDER_CYCLE[(page - 1) % GLIDER_CYCLE.length];
    const cos = COSMETICS.find((c) => c.id === gid)!;
    premItem = { kind: 'cosmetic', cosmeticId: cos.id, label: cos.name, rarity: cos.rarity };
  } else if (posInPage === 6) {
    const eid = EMOTE_CYCLE[(page - 1) % EMOTE_CYCLE.length];
    const cos = COSMETICS.find((c) => c.id === eid)!;
    premItem = { kind: 'cosmetic', cosmeticId: cos.id, label: cos.name, rarity: cos.rarity };
  } else if (posInPage === 8) {
    const sid = SPRAY_CYCLE[(page - 1) % SPRAY_CYCLE.length];
    const cos = COSMETICS.find((c) => c.id === sid)!;
    premItem = { kind: 'cosmetic', cosmeticId: cos.id, label: cos.name, rarity: cos.rarity };
  } else if (tier === 10) {
    premItem = { kind: 'cosmetic', cosmeticId: 'pick_brit_espada', label: 'Espada Real Excalibur', rarity: 'rare' };
  } else {
    const amt = posInPage === 5 || posInPage === 9 ? 200 : 100;
    premItem = {
      kind: 'bcoins',
      amount: amt,
      label: `${amt} B-Coins`,
      rarity: amt >= 200 ? 'epic' : 'rare',
    };
  }

  let freeItem: BattlePassReward['freeReward'] = undefined;
  if (tier === 0) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'emote_aceno', label: 'Saudação Real', rarity: 'common' };
  } else if (tier === 1) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'skin_brit_recruta', label: 'Guerreiro Branco Recruta', rarity: 'uncommon' };
  } else if (tier % 10 === 5) {
    freeItem = { kind: 'bcoins', amount: 100, label: '100 B-Coins', rarity: 'uncommon' };
  } else if (tier === 25) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'pick_brit_escudeiro', label: 'Alabarda de Aço Branco', rarity: 'uncommon' };
  } else if (tier === 45) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'glider_brit_estandarte', label: 'Asas da Guarda Branca', rarity: 'rare' };
  } else if (tier === 65) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'spray_leao', label: 'Spray Leão da Coroa', rarity: 'rare' };
  } else if (tier === 85) {
    freeItem = { kind: 'cosmetic', cosmeticId: 'emote_danca', label: 'Marcha da Vitória', rarity: 'rare' };
  }

  return {
    tier,
    page,
    xpRequired,
    freeReward: freeItem,
    premiumReward: premItem,
  };
});

export const QUESTS: QuestDefinition[] = [
  {
    id: 'q_vale',
    title: 'Explore o Vale Central na nova ilha 3D',
    target: 1,
    xpReward: 450,
    bcoinsReward: 100,
    metric: 'poi_visit',
    poiId: 'arena_central',
  },
  {
    id: 'q_pico',
    title: 'Alcance o topo do Pico do Norte',
    target: 1,
    xpReward: 450,
    bcoinsReward: 100,
    metric: 'poi_visit',
    poiId: 'pico_norte',
  },
  {
    id: 'q_builds',
    title: 'Construa 15 estruturas em partidas',
    target: 15,
    xpReward: 550,
    bcoinsReward: 150,
    metric: 'builds',
  },
  {
    id: 'q_elims',
    title: 'Elimine 5 oponentes na Ilha',
    target: 5,
    xpReward: 700,
    bcoinsReward: 200,
    metric: 'eliminations',
  },
  {
    id: 'q_chests',
    title: 'Abra 6 baús dourados (Evento Gold Boom)',
    target: 6,
    xpReward: 500,
    bcoinsReward: 120,
    metric: 'chests',
  },
];

export const DEFAULT_FRIENDS: FriendProfile[] = [
  { id: 'f_lucas', name: 'LucasBuilder', tag: '#BR01', status: 'online', skinId: 'skin_torres', level: 18 },
  { id: 'f_ana', name: 'AnaReal', tag: '#BR42', status: 'online', skinId: 'skin_brit_rainha', level: 24 },
  { id: 'f_pedro', name: 'PedroGuardiao', tag: '#BR77', status: 'in_match', skinId: 'skin_brit_guardiao', level: 31 },
  { id: 'f_gabi', name: 'GabiArqueira', tag: '#BR15', status: 'online', skinId: 'skin_brit_arqueiro', level: 14 },
  { id: 'f_rafa', name: 'RafaPaladino', tag: '#BR88', status: 'offline', skinId: 'skin_brit_paladino', level: 27 },
];

export const BOT_NAMES = [
  'Kaua_BR', 'MarianaGG', 'ThiagoRush', 'LeticiaPlay', 'BrunoSniper', 'CamilaBuild',
  'VitorStorm', 'SofiaTilted', 'MatheusXP', 'JulianaPro', 'FelipeNoScope', 'BeatrizTop1',
  'GabrielLoot', 'Larissa99', 'HenriqueShot', 'AmandaRoyale', 'IgorRamp', 'FernandaV',
  'CaioMagma', 'YasminFria', 'DaniloPantano', 'ClaraTorres', 'ArthurRio', 'LuizaCachoeira',
  'EnzoClutch', 'ValentinaGG', 'DiegoEdit', 'HelenaRush', 'MuriloPump', 'BiancaScar',
  'GustavoMax', 'RaquelBox', 'RodrigoAim', 'MelissaDrop', 'ErickGlider', 'NicoleStorm',
  'SamirPro', 'AliceTactical', 'OtavioMeta', 'BrendaSolo', 'LuanSquad', 'PaulaDuo',
  'RenanFort', 'EstelaV', 'NatanPeak', 'LorenaShield', 'BrenoLlama', 'MarinaPick',
  'TallesZone', 'GiovanaWin',
];

export const DEFAULT_META: CosmeticItem = {
  id: 'default',
  name: 'Default',
  description: 'Sorteia aleatoriamente 1 das 4 skins Default (Jonesy do Boom, Garota Default, Guerreiro Careca ou Menina Ruiva) ao iniciar a partida.',
  type: 'skin',
  rarity: 'common',
  price: 0,
  primaryColor: '#00D4FF',
  secondaryColor: '#FFD400',
  accentColor: '#FF2E88',
  headStyle: 'hair',
  hairStyle: 'curto',
  isDefaultVariant: true,
};

export function getCosmetic(id: string): CosmeticItem {
  if (id === 'default') return DEFAULT_META;
  return COSMETICS.find((c) => c.id === id) ?? COSMETICS[0];
}
