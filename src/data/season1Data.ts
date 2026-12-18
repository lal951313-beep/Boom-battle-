import {
  BattlePassItemEntry,
  BattlePassPageData,
  ChaleGift,
  ChristmasShopKit,
  CosmeticItem,
  NewsCategory,
  NewsEntry,
  NpcDefinition,
  Rarity,
  SeasonCountdown,
  StormPhaseConfig,
} from '../types/game';

// ============================================================================
// TEMPORADA 1: GUERREIROS BRITÂNICOS — DATA FINAL & CONTAGEM AO VIVO
// ============================================================================
export const SEASON_1_END_ISO = '2026-12-29T23:59:59-03:00';
export const SEASON_1_END_LABEL = '29/12/2026';

export function getSeasonCountdown(nowMs: number = Date.now()): SeasonCountdown {
  const endMs = new Date(SEASON_1_END_ISO).getTime();
  const diff = Math.max(0, endMs - nowMs);
  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '00d 00h 00m 00s',
      ended: true,
    };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    days,
    hours,
    minutes,
    seconds,
    formatted: `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
    ended: false,
  };
}

export function isWinterEventActive(nowMs: number = Date.now()): boolean {
  return nowMs <= new Date(SEASON_1_END_ISO).getTime();
}

// ============================================================================
// IMAGENS REAIS ANEXADAS — RETRATOS E ARTE OFICIAL
// ============================================================================
export const SEASON_PORTRAITS = {
  recruta: '/assets/aistudio/Screenshot_2026-12-18-11-20-21-221_com.whatsapp_ab8fee24.jpg',
  cavaleiro: '/assets/aistudio/Screenshot_2026-12-18-11-20-15-701_com.whatsapp_abaabb92.jpg',
  arqueira: '/assets/aistudio/Screenshot_2026-12-18-11-20-28-812_com.whatsapp_7d14fe83.jpg',
  lorde: '/assets/aistudio/IMG-20261209-WA8625_7201f2ca.jpg',
  rainha: '/assets/aistudio/Screenshot_2026-12-18-11-20-10-999_com.whatsapp_d83ebb59.jpg',
  magma: '/assets/aistudio/Screenshot_2026-12-18-11-20-04-492_com.whatsapp_fefb64ea.jpg',
  guardiao: '/assets/aistudio/Screenshot_2026-12-18-11-20-33-604_com.whatsapp_a15c2d75.jpg',
  paladino: '/assets/aistudio/Screenshot_2026-12-18-11-20-37-815_com.whatsapp_a4677412.jpg',
  assassino: '/assets/aistudio/Screenshot_2026-12-18-11-20-46-780_com.whatsapp_988cf707.jpg',
  rei: '/assets/aistudio/IMG-20261209-WA0767_266d08db.jpg',
  midgard: '/assets/aistudio/Screenshot_2026-12-18-11-20-43-092_com.whatsapp_a7e30881.jpg',
  // Chalé Boom
  nevadinho: '/assets/aistudio/IMG-20261218-WA7737_ad824665.jpg',
  cenouraGelo: '/assets/aistudio/IMG-20261218-WA7317_e65d92ed.jpg',
  mochilaNevada: '/assets/aistudio/IMG-20261218-WA5341_34773872.jpg',
  miniNevadinho: '/assets/aistudio/IMG-20261218-WA7135_2386ee38.jpg',
  scaliburIce: '/assets/aistudio/IMG-20261218-WA2200_9c14a993.jpg',
  chaleBoomScreen: '/assets/aistudio/IMG-20261218-WA8976_cd1cc237.jpg',
  gelidaDoce: '/assets/aistudio/IMG-20261218-WA8618_9123509c.jpg',
  joiaNevado: '/assets/aistudio/IMG-20261218-WA4877_c8f97f62.jpg',
  christmasBoom: '/assets/aistudio/IMG-20261218-WA6370_848af644.jpg',
  // Loja Natal Fixa
  mechaNoel: '/assets/aistudio/IMG-20261218-WA5654_37e33504.jpg',
  capitaoFlocos: '/assets/aistudio/IMG-20261218-WA7148_70d30798.jpg',
  arvoreMaldita: '/assets/aistudio/IMG-20261218-WA5653_4a4c9d47.jpg',
  noelTracoeiro: '/assets/aistudio/IMG-20261218-WA1324_c3a62029.jpg',
  principeNoel: '/assets/aistudio/IMG-20261218-WA1739_8301b327.jpg',
} as const;

// ============================================================================
// PASSE DE BATALHA — 150 ITENS ÚNICOS EM 11 PÁGINAS (ZERO REPETIÇÃO!)
// Páginas 1..7 têm 14 itens cada (98) + Páginas 8..11 têm 13 itens cada (52) = 150
// Cada página contém obrigatoriamente:
// Skin, Spray, Picareta, Asa-Delta, Emote, Skin de Arma, Wrap, Trilha,
// Tela de Carregamento, Banner, Ícone, Mochila e B-Coins com valor único!
// ============================================================================
interface PageBlueprint {
  page: number;
  title: string;
  subtitle: string;
  skinId: string;
  skinName: string;
  portraitUrl: string;
  rarity: Rarity;
  themeColor: string;
  secondaryColor: string;
  accentColor: string;
  bcoins: number;
  tierStart: number;
  isSecret?: boolean;
  pickaxe: string;
  glider: string;
  emote: string;
  spray: string;
  weaponSkin: string;
  wrap: string;
  music: string;
  loading: string;
  banner: string;
  icon: string;
  backbling: string;
  extra?: {
    category: 'spray' | 'emote' | 'wrap' | 'banner' | 'icon' | 'weapon_skin' | 'pickaxe';
    label: string;
    description: string;
    rarity: Rarity;
  };
}

const PAGE_BLUEPRINTS: PageBlueprint[] = [
  {
    page: 1,
    title: 'Vanguarda de Aço',
    subtitle: 'Início da Ordem dos Guerreiros Britânicos',
    skinId: 'skin_brit_recruta',
    skinName: 'Guerreiro Branco Recruta',
    portraitUrl: SEASON_PORTRAITS.recruta,
    rarity: 'uncommon',
    themeColor: '#E2E8F0',
    secondaryColor: '#475569',
    accentColor: '#38BDF8',
    bcoins: 50,
    tierStart: 1,
    pickaxe: 'Alabarda de Aço Branco',
    glider: 'Asas da Guarda Branca',
    emote: 'Saudação do Recruta',
    spray: 'Brasão da Vanguarda',
    weaponSkin: 'Rifle Guarda de Prata',
    wrap: 'Aço Marfim Britânico',
    music: 'Toque do Alvorecer Real',
    loading: 'Chegada ao Palácio Branco',
    banner: 'Estandarte do Escudeiro',
    icon: 'Elmo do Recruta',
    backbling: 'Escudo do Alistado',
    extra: {
      category: 'spray',
      label: 'Marca do Batalhão I',
      description: 'Insignia numerada exclusiva do primeiro esquadrão de inverno.',
      rarity: 'common',
    },
  },
  {
    page: 2,
    title: 'Muralha da Torre',
    subtitle: 'Defensores implacáveis da ponte e do bastião',
    skinId: 'skin_brit_cavaleiro',
    skinName: 'Cavaleiro da Torre',
    portraitUrl: SEASON_PORTRAITS.cavaleiro,
    rarity: 'rare',
    themeColor: '#94A3B8',
    secondaryColor: '#991B1B',
    accentColor: '#FACC15',
    bcoins: 75,
    tierStart: 10,
    pickaxe: 'Maça da Torre Negra',
    glider: 'Estandarte do Bastião',
    emote: 'Juramento da Torre',
    spray: 'Portão de Ferro',
    weaponSkin: 'Escopeta Bastião Real',
    wrap: 'Cota de Malha Carmesim',
    music: 'Tambores da Fortaleza',
    loading: 'Vigília na Ponte Britânica',
    banner: 'Ameias do Norte',
    icon: 'Brasão da Torre',
    backbling: 'Manto do Sentinela',
    extra: {
      category: 'banner',
      label: 'Selo de Pedra Antiga',
      description: 'Estandarte esculpido na muralha leste da Torre Britânica.',
      rarity: 'rare',
    },
  },
  {
    page: 3,
    title: 'Bosque Esmeralda',
    subtitle: 'Precisão silenciosa entre as árvores e a cachoeira',
    skinId: 'skin_brit_arqueiro',
    skinName: 'Arqueira Verde',
    portraitUrl: SEASON_PORTRAITS.arqueira,
    rarity: 'rare',
    themeColor: '#22C55E',
    secondaryColor: '#14532D',
    accentColor: '#FDE047',
    bcoins: 100,
    tierStart: 20,
    pickaxe: 'Arco da Floresta',
    glider: 'Flecha Verde',
    emote: 'Mira Perfeita',
    spray: 'Alvo Verde',
    weaponSkin: 'Arco Sniper Floresta',
    wrap: 'Folhagem da Caçadora',
    music: 'Brisa do Bosque Real',
    loading: 'Emboscada na Cachoeira Colorida',
    banner: 'Pena Esmeralda',
    icon: 'Alvo Esmeralda',
    backbling: 'Aljava da Mata',
    extra: {
      category: 'emote',
      label: 'Disparo Imaginário',
      description: 'Puxa a corda invisível com precisão milimétrica antes do abate.',
      rarity: 'rare',
    },
  },
  {
    page: 4,
    title: 'Cidadela Alta',
    subtitle: 'O comando estratégico das sete fortalezas',
    skinId: 'skin_torres',
    skinName: 'Lorde das Torres',
    portraitUrl: SEASON_PORTRAITS.lorde,
    rarity: 'epic',
    themeColor: '#CBD5E1',
    secondaryColor: '#334155',
    accentColor: '#D4AF37',
    bcoins: 125,
    tierStart: 30,
    pickaxe: 'Cetro da Fortaleza',
    glider: 'Ponte Alada do Lorde',
    emote: 'Comando Real',
    spray: 'Torre de Xadrez Dourada',
    weaponSkin: 'AR-67 Soberano das Torres',
    wrap: 'Mármore e Ouro Antigo',
    music: 'Marcha das Muralhas',
    loading: 'Conselho do Castelo Real',
    banner: 'Coroa da Fortaleza',
    icon: 'Sinete do Lorde',
    backbling: 'Relicário das Torres',
    extra: {
      category: 'wrap',
      label: 'Pedra Rúnica Branca',
      description: 'Textura entalhada com inscrições antigas das torres do norte.',
      rarity: 'epic',
    },
  },
  {
    page: 5,
    title: 'Trono de Marfim',
    subtitle: 'Elegância blindada no coração do Palácio Real',
    skinId: 'skin_brit_rainha',
    skinName: 'Rainha Blindada',
    portraitUrl: SEASON_PORTRAITS.rainha,
    rarity: 'epic',
    themeColor: '#F8FAFC',
    secondaryColor: '#9F1239',
    accentColor: '#FACC15',
    bcoins: 150,
    tierStart: 40,
    pickaxe: 'Lança de Marfim Real',
    glider: 'Véu de Seda Blindada',
    emote: 'Reverência da Rainha',
    spray: 'Rosa de Aço Carmesim',
    weaponSkin: 'SMG Coroa de Marfim',
    wrap: 'Veludo Real Dourado',
    music: 'Valsa de Guerra',
    loading: 'Salão do Trono Blindado',
    banner: 'Diadema de Rubi',
    icon: 'Coroa de Marfim',
    backbling: 'Capa de Armínio Rubro',
    extra: {
      category: 'icon',
      label: 'Rosa Blindada',
      description: 'Ícone delicado e mortal com pétalas forjadas em prata.',
      rarity: 'rare',
    },
  },
  {
    page: 6,
    title: 'Forja Incandescente',
    subtitle: 'Armadura trincada pelo calor do Vulcão Ativo',
    skinId: 'skin_brit_magma',
    skinName: 'Cavaleiro Magma Branco',
    portraitUrl: SEASON_PORTRAITS.magma,
    rarity: 'epic',
    themeColor: '#F97316',
    secondaryColor: '#3F3F46',
    accentColor: '#FDE047',
    bcoins: 175,
    tierStart: 50,
    pickaxe: 'Lâmina de Magma Branco',
    glider: 'Asas de Brasa Viva',
    emote: 'Fúria Vulcânica',
    spray: 'Fissura Incandescente',
    weaponSkin: 'Fuzil Cinza e Lava',
    wrap: 'Porcelana Vulcânica',
    music: 'Rugido da Cratera',
    loading: 'Descida ao Vulcão Ativo',
    banner: 'Chama da Forja',
    icon: 'Elmo em Brasa',
    backbling: 'Núcleo de Lava Selado',
    extra: {
      category: 'weapon_skin',
      label: 'Pistola Faísca Branca',
      description: 'Acabamento de cerâmica branca com trincas quentes no cano.',
      rarity: 'epic',
    },
  },
  {
    page: 7,
    title: 'Colosso de Obsidiana',
    subtitle: 'A força bruta que guarda os túneis de magma',
    skinId: 'skin_brit_guardiao',
    skinName: 'Guardião do Vulcão',
    portraitUrl: SEASON_PORTRAITS.guardiao,
    rarity: 'epic',
    themeColor: '#EA580C',
    secondaryColor: '#18181B',
    accentColor: '#FB923C',
    bcoins: 200,
    tierStart: 60,
    pickaxe: 'Martelo de Basalto',
    glider: 'Meteorito Planador',
    emote: 'Golpe Sísmico',
    spray: 'Punho de Obsidiana',
    weaponSkin: 'Escopeta Cratera Negra',
    wrap: 'Rocha Basáltica Quente',
    music: 'Pulso do Subsolo',
    loading: 'Erupção no Nordeste',
    banner: 'Cratera do Guardião',
    icon: 'Símbolo de Basalto',
    backbling: 'Forja Portátil',
    extra: {
      category: 'pickaxe',
      label: 'Machado de Escória',
      description: 'Versão pesada talhada direto da rocha escura do vulcão.',
      rarity: 'epic',
    },
  },
  {
    page: 8,
    title: 'Ordem Dourada',
    subtitle: 'Luz sagrada que corta a nevasca de inverno',
    skinId: 'skin_brit_paladino',
    skinName: 'Paladino da Coroa',
    portraitUrl: SEASON_PORTRAITS.paladino,
    rarity: 'legendary',
    themeColor: '#FACC15',
    secondaryColor: '#B91C1C',
    accentColor: '#FFFFFF',
    bcoins: 225,
    tierStart: 70,
    pickaxe: 'Martelo da Guarda Real',
    glider: 'Auréola Alada de Ouro',
    emote: 'Brado do Paladino',
    spray: 'Leão da Coroa',
    weaponSkin: 'Rifle Aurora Dourada',
    wrap: 'Luz da Guarda Sagrada',
    music: 'Hino da Aliança',
    loading: 'Patrulha da Fazenda Fria',
    banner: 'Leão Solar',
    icon: 'Escudo do Paladino',
    backbling: 'Asas Douradas do Leão',
  },
  {
    page: 9,
    title: 'Lâmina Silenciosa',
    subtitle: 'Espionagem noturna pelas ruas do castelo',
    skinId: 'skin_brit_assassino',
    skinName: 'Assassino Ligeiro',
    portraitUrl: SEASON_PORTRAITS.assassino,
    rarity: 'epic',
    themeColor: '#38BDF8',
    secondaryColor: '#0F172A',
    accentColor: '#94A3B8',
    bcoins: 250,
    tierStart: 80,
    pickaxe: 'Adagas Gêmeas da Sombra',
    glider: 'Manto Planar Noturno',
    emote: 'Passo Fantasma',
    spray: 'Adaga Silenciada',
    weaponSkin: 'Sniper Véu da Noite',
    wrap: 'Aço Azulado Furtivo',
    music: 'Sussurros da Neve',
    loading: 'Sombras na Caverna Esquecida',
    banner: 'Capuz da Meia-Noite',
    icon: 'Olho do Assassino',
    backbling: 'Bainha Cruzada Tática',
  },
  {
    page: 10,
    title: 'Soberano Britânico',
    subtitle: 'O ápice real da Temporada 1: Ouro e Marfim',
    skinId: 'skin_rei_britanico',
    skinName: 'Rei Britânico Dourado Branco',
    portraitUrl: SEASON_PORTRAITS.rei,
    rarity: 'legendary',
    themeColor: '#FFD400',
    secondaryColor: '#991B1B',
    accentColor: '#FFFFFF',
    bcoins: 300,
    tierStart: 90,
    pickaxe: 'Espada Real Excalibur',
    glider: 'Planador Soberano Real',
    emote: 'Espada ao Alto',
    spray: 'Coroa Suprema',
    weaponSkin: 'Rifle Majestade Imperial',
    wrap: 'Ouro Imperial Britânico',
    music: 'Coroação em Boom Battle',
    loading: 'O Reinado da Ilha',
    banner: 'Selo Supremo do Rei',
    icon: 'Coroa Imperial',
    backbling: 'Estandarte Real Supremo',
  },
  {
    page: 11,
    title: 'SECRETA · Midgård',
    subtitle: 'Armadura de prata, chifres nórdicos, olhos azuis e aura arco-íris',
    skinId: 'skin_midgard',
    skinName: 'MIDGÅRD ARCO-ÍRIS',
    portraitUrl: SEASON_PORTRAITS.midgard,
    rarity: 'mythic',
    themeColor: '#38BDF8',
    secondaryColor: '#E2E8F0',
    accentColor: '#FDE047',
    bcoins: 500,
    tierStart: 100,
    isSecret: true,
    pickaxe: 'Lança Bifrost de Prata',
    glider: 'Ponte Arco-Íris de Midgård',
    emote: 'Despertar da Aura',
    spray: 'Chifres do Infinito',
    weaponSkin: 'Rifle Prisma de Midgård',
    wrap: 'Cromado Arco-Íris Nórdico',
    music: 'Eco de Midgård',
    loading: 'Segredo da Caverna Congelada',
    banner: 'Runa da Ponte Arco-Íris',
    icon: 'Olhos de Midgård',
    backbling: 'Capa Real Prismática',
  },
];

function buildSeason1Pass(): {
  pages: BattlePassPageData[];
  allItems: BattlePassItemEntry[];
  generatedCosmetics: CosmeticItem[];
} {
  const pages: BattlePassPageData[] = [];
  const allItems: BattlePassItemEntry[] = [];
  const generatedCosmetics: CosmeticItem[] = [];
  let globalIndex = 0;

  for (const bp of PAGE_BLUEPRINTS) {
    const items: BattlePassItemEntry[] = [];
    let slot = 0;

    const addCosmeticItem = (
      category: BattlePassItemEntry['category'],
      cosmeticId: string,
      label: string,
      rarity: Rarity,
      description: string,
      opts?: { free?: boolean; imageUrl?: string; registerCosmetic?: boolean }
    ) => {
      slot += 1;
      globalIndex += 1;
      items.push({
        id: `bp_p${bp.page}_${category}_${slot}`,
        page: bp.page,
        slot,
        globalIndex,
        tierRequired: bp.page === 1 && category === 'skin' ? 0 : bp.tierStart + Math.min(9, slot - 1),
        free: Boolean(opts?.free),
        category,
        kind: 'cosmetic',
        cosmeticId,
        label,
        rarity,
        description,
        imageUrl: opts?.imageUrl ?? bp.portraitUrl,
        themeColor: bp.themeColor,
      });

      if (opts?.registerCosmetic !== false && category !== 'bcoins' && category !== 'skin') {
        generatedCosmetics.push({
          id: cosmeticId,
          name: label,
          description,
          type: category,
          rarity,
          price: 0,
          primaryColor: bp.themeColor,
          secondaryColor: bp.secondaryColor,
          accentColor: bp.accentColor,
          portraitUrl: opts?.imageUrl ?? (category === 'loading_screen' ? bp.portraitUrl : undefined),
          isBritishTheme: true,
          isBattlePassExclusive: true,
          isMidgardSecret: bp.isSecret,
        });
      }
    };

    // 1. Skin (with exact real photo!)
    addCosmeticItem(
      'skin',
      bp.skinId,
      bp.skinName,
      bp.rarity,
      bp.isSecret
        ? 'Skin Secreta Página 11: armadura de prata, capacete com chifres, olhos azuis, capa real e aura arco-íris.'
        : `Skin exclusiva da Página ${bp.page} (${bp.title}) do Passe Temporada 1.`,
      { free: bp.page === 1, imageUrl: bp.portraitUrl, registerCosmetic: false }
    );

    // 2. Picareta
    addCosmeticItem(
      'pickaxe',
      bp.page === 1 ? 'pick_brit_escudeiro' : bp.page === 8 ? 'pick_brit_cruzado' : bp.page === 10 ? 'pick_brit_espada' : `pick_bp_p${bp.page}`,
      bp.pickaxe,
      bp.rarity,
      `Picareta temática exclusiva de ${bp.skinName}.`,
      { registerCosmetic: bp.page !== 1 && bp.page !== 8 && bp.page !== 10 }
    );

    // 3. Asa-Delta
    addCosmeticItem(
      'glider',
      bp.page === 1 ? 'glider_brit_estandarte' : bp.page === 10 ? 'glider_brit_coroa' : `glider_bp_p${bp.page}`,
      bp.glider,
      bp.rarity,
      `Asa-Delta temática exclusiva de ${bp.skinName}.`,
      { registerCosmetic: bp.page !== 1 && bp.page !== 10 }
    );

    // 4. Emote
    addCosmeticItem(
      'emote',
      bp.page === 1 ? 'emote_aceno' : bp.page === 10 ? 'emote_vitoria' : `emote_bp_p${bp.page}`,
      bp.emote,
      bp.rarity,
      `Emote exclusivo inspirado no estilo de ${bp.skinName}.`,
      { free: bp.page === 3, registerCosmetic: bp.page !== 1 && bp.page !== 10 }
    );

    // 5. Spray
    addCosmeticItem(
      'spray',
      bp.page === 1 ? 'spray_escudo' : bp.page === 8 ? 'spray_leao' : bp.page === 10 ? 'spray_rei' : `spray_bp_p${bp.page}`,
      bp.spray,
      'rare',
      `Spray exclusivo de ${bp.skinName} para marcar suas vitórias.`,
      { free: bp.page === 2 || bp.page === 6, registerCosmetic: bp.page !== 1 && bp.page !== 8 && bp.page !== 10 }
    );

    // 6. Skin de Arma
    addCosmeticItem(
      'weapon_skin',
      `ws_bp_p${bp.page}_arma`,
      bp.weaponSkin,
      bp.rarity,
      `Visual exclusivo de arma desenhado para ${bp.skinName}.`
    );

    // 7. Wrap (Envelopamento)
    addCosmeticItem(
      'wrap',
      `wrap_bp_p${bp.page}`,
      bp.wrap,
      'rare',
      `Envelopamento tático único da página ${bp.title}.`
    );

    // 8. Trilha (Música de Lobby)
    addCosmeticItem(
      'music_track',
      `music_bp_p${bp.page}`,
      bp.music,
      'rare',
      `Trilha sonora exclusiva de ${bp.skinName} para o lobby.`
    );

    // 9. Tela de Carregamento
    addCosmeticItem(
      'loading_screen',
      `load_bp_p${bp.page}`,
      bp.loading,
      'uncommon',
      `Arte oficial de carregamento da página ${bp.page}: ${bp.title}.`,
      { imageUrl: bp.portraitUrl }
    );

    // 10. Banner
    addCosmeticItem(
      'banner',
      `banner_bp_p${bp.page}`,
      bp.banner,
      'uncommon',
      `Banner heráldico exclusivo de ${bp.skinName}.`
    );

    // 11. Ícone
    addCosmeticItem(
      'icon',
      `icon_bp_p${bp.page}`,
      bp.icon,
      'uncommon',
      `Ícone de perfil exclusivo da página ${bp.title}.`
    );

    // 12. Mochila
    addCosmeticItem(
      'backbling',
      `back_bp_p${bp.page}`,
      bp.backbling,
      bp.rarity,
      `Mochila temática exclusiva de ${bp.skinName}.`
    );

    // 13. B-Coins (valor ÚNICO por página!)
    slot += 1;
    globalIndex += 1;
    items.push({
      id: `bp_p${bp.page}_bcoins`,
      page: bp.page,
      slot,
      globalIndex,
      tierRequired: bp.tierStart + 8,
      free: bp.page % 2 === 1,
      category: 'bcoins',
      kind: 'bcoins',
      amount: bp.bcoins,
      label: `${bp.bcoins} B-Coins`,
      rarity: bp.bcoins >= 250 ? 'legendary' : bp.bcoins >= 150 ? 'epic' : 'rare',
      description: `Bônus exclusivo de ${bp.bcoins} B-Coins da Página ${bp.page}.`,
      themeColor: '#FFD400',
    });

    // 14. Item extra único nas páginas 1..7 para fechar exatamente 150 itens!
    if (bp.extra) {
      addCosmeticItem(
        bp.extra.category,
        `${bp.extra.category}_bp_p${bp.page}_extra`,
        bp.extra.label,
        bp.extra.rarity,
        bp.extra.description
      );
    }

    pages.push({
      page: bp.page,
      title: bp.title,
      subtitle: bp.subtitle,
      skinId: bp.skinId,
      skinName: bp.skinName,
      portraitUrl: bp.portraitUrl,
      themeColor: bp.themeColor,
      isSecret: bp.isSecret,
      items,
    });
    allItems.push(...items);
  }

  return { pages, allItems, generatedCosmetics };
}

const builtPass = buildSeason1Pass();
export const SEASON_1_PASS_PAGES = builtPass.pages;
export const SEASON_1_PASS_ITEMS = builtPass.allItems;
export const SEASON_1_PASS_COSMETICS = builtPass.generatedCosmetics;

// ============================================================================
// EVENTO DE NATAL: CHALÉ BOOM (10 PRESENTES DIÁRIOS ATÉ 29/12/2026)
// ============================================================================
export const CHALE_GIFTS: ChaleGift[] = [
  {
    day: 1,
    title: '1000 B-Coins',
    typeLabel: 'Bônus de Natal',
    kind: 'bcoins',
    bcoinsAmount: 1000,
    rarity: 'legendary',
    imageUrl: SEASON_PORTRAITS.christmasBoom,
    boxColor: '#FACC15',
    ribbonColor: '#DC2626',
    description: 'Comece o Natal no Chalé Boom com 1000 B-Coins grátis!',
  },
  {
    day: 2,
    title: 'CENOURA DE GELO',
    typeLabel: 'Picareta',
    kind: 'cosmetic',
    cosmeticId: 'pick_chale_cenoura_gelo',
    rarity: 'rare',
    imageUrl: SEASON_PORTRAITS.cenouraGelo,
    boxColor: '#38BDF8',
    ribbonColor: '#FFFFFF',
    description: 'Picareta glacial com lâmina de gelo sólido e ponta de cenoura.',
  },
  {
    day: 3,
    title: 'MOCHILA NEVADA',
    typeLabel: 'Mochila',
    kind: 'cosmetic',
    cosmeticId: 'back_chale_nevada',
    rarity: 'rare',
    imageUrl: SEASON_PORTRAITS.mochilaNevada,
    boxColor: '#16A34A',
    ribbonColor: '#EF4444',
    description: 'Mochila festiva coberta de neve fresca com laço dourado.',
  },
  {
    day: 4,
    title: 'MINI NEVADINHO',
    typeLabel: 'Mochila',
    kind: 'cosmetic',
    cosmeticId: 'back_chale_mini_nevadinho',
    rarity: 'epic',
    imageUrl: SEASON_PORTRAITS.miniNevadinho,
    boxColor: '#F97316',
    ribbonColor: '#FFFFFF',
    description: 'Um pequeno boneco de neve companheiro para suas costas.',
  },
  {
    day: 5,
    title: 'SCALIBUR-ICE',
    typeLabel: 'Envelopamento',
    kind: 'cosmetic',
    cosmeticId: 'wrap_chale_scalibur_ice',
    rarity: 'epic',
    imageUrl: SEASON_PORTRAITS.scaliburIce,
    boxColor: '#0EA5E9',
    ribbonColor: '#FACC15',
    description: 'Envelopamento festivo de neve, cenouras e bolinhas de Natal.',
  },
  {
    day: 6,
    title: 'CHALÉ BOOM',
    typeLabel: 'Tela de Carregamento',
    kind: 'cosmetic',
    cosmeticId: 'load_chale_boom',
    rarity: 'rare',
    imageUrl: SEASON_PORTRAITS.chaleBoomScreen,
    boxColor: '#B91C1C',
    ribbonColor: '#FDE047',
    description: 'Arte especial da cabana nevada iluminada ao pé da montanha.',
  },
  {
    day: 7,
    title: 'GÉLIDA DOCE',
    typeLabel: 'Picareta',
    kind: 'cosmetic',
    cosmeticId: 'pick_chale_gelida_doce',
    rarity: 'rare',
    imageUrl: SEASON_PORTRAITS.gelidaDoce,
    boxColor: '#EC4899',
    ribbonColor: '#FFFFFF',
    description: 'Bengala doce congelada com brilho cristalino de inverno.',
  },
  {
    day: 8,
    title: 'JÓIA NEVADO',
    typeLabel: 'Spray',
    kind: 'cosmetic',
    cosmeticId: 'spray_chale_joia_nevado',
    rarity: 'uncommon',
    imageUrl: SEASON_PORTRAITS.joiaNevado,
    boxColor: '#7C3AED',
    ribbonColor: '#FDE047',
    description: 'Spray exclusivo de Natal com o selo brilhante de Nevadinho.',
  },
  {
    day: 9,
    title: 'CHRISTMAS BOOM',
    typeLabel: 'Música de Lobby Natalina',
    kind: 'cosmetic',
    cosmeticId: 'music_chale_christmas_boom',
    rarity: 'epic',
    imageUrl: SEASON_PORTRAITS.christmasBoom,
    boxColor: '#059669',
    ribbonColor: '#FACC15',
    description: 'Trilha festiva especial de Natal para embalar seu esquadrão no lobby.',
  },
  {
    day: 10,
    title: 'NEVADINHO',
    typeLabel: 'Skin · Última e Mais Rara',
    kind: 'cosmetic',
    cosmeticId: 'skin_chale_nevadinho',
    rarity: 'mythic',
    imageUrl: SEASON_PORTRAITS.nevadinho,
    boxColor: '#EF4444',
    ribbonColor: '#FACC15',
    description: 'ÚLTIMA E MAIS RARA recompensa do Chalé Boom! Desbloqueio especial de inverno.',
  },
];

export function getLocalDateKey(nowDate: Date = new Date()): string {
  const y = nowDate.getFullYear();
  const m = String(nowDate.getMonth() + 1).padStart(2, '0');
  const d = String(nowDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimChaleToday(
  claimedDays: number[],
  lastClaimDate: string | null | undefined,
  nowDate: Date = new Date()
): boolean {
  if (!isWinterEventActive(nowDate.getTime())) return false;
  if (claimedDays.length >= CHALE_GIFTS.length) return false;
  const todayKey = getLocalDateKey(nowDate);
  return lastClaimDate !== todayKey;
}

export function getNextChaleGiftDay(claimedDays: number[]): number | null {
  for (const gift of CHALE_GIFTS) {
    if (!claimedDays.includes(gift.day)) return gift.day;
  }
  return null;
}

export const CHALE_COSMETICS: CosmeticItem[] = [
  {
    id: 'skin_chale_nevadinho',
    name: 'NEVADINHO',
    description: 'Presente Dia 1 do Chalé Boom: boneco de neve tático de inverno.',
    type: 'skin',
    rarity: 'epic',
    price: 0,
    primaryColor: '#F8FAFC',
    secondaryColor: '#F97316',
    accentColor: '#38BDF8',
    headStyle: 'hat',
    portraitUrl: SEASON_PORTRAITS.nevadinho,
    isBritishTheme: false,
  },
  {
    id: 'pick_chale_cenoura_gelo',
    name: 'CENOURA DE GELO',
    description: 'Presente Dia 2 do Chalé Boom: picareta glacial com ponta de cenoura.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 0,
    primaryColor: '#BAE6FD',
    secondaryColor: '#F97316',
    accentColor: '#16A34A',
    portraitUrl: SEASON_PORTRAITS.cenouraGelo,
  },
  {
    id: 'back_chale_nevada',
    name: 'MOCHILA NEVADA',
    description: 'Presente Dia 3 do Chalé Boom: mochila coberta de neve festiva.',
    type: 'backbling',
    rarity: 'rare',
    price: 0,
    primaryColor: '#E0F2FE',
    secondaryColor: '#1E293B',
    accentColor: '#EF4444',
    portraitUrl: SEASON_PORTRAITS.mochilaNevada,
  },
  {
    id: 'back_chale_mini_nevadinho',
    name: 'MINI NEVADINHO',
    description: 'Presente Dia 4 do Chalé Boom: bonequinho de neve companheiro nas costas.',
    type: 'backbling',
    rarity: 'epic',
    price: 0,
    primaryColor: '#FFFFFF',
    secondaryColor: '#F97316',
    accentColor: '#0EA5E9',
    portraitUrl: SEASON_PORTRAITS.miniNevadinho,
  },
  {
    id: 'wrap_chale_scalibur_ice',
    name: 'SCALIBUR-ICE',
    description: 'Presente Dia 5 do Chalé Boom: envelopamento natalino com neve e cenouras.',
    type: 'wrap',
    rarity: 'epic',
    price: 0,
    primaryColor: '#F97316',
    secondaryColor: '#F8FAFC',
    accentColor: '#16A34A',
    portraitUrl: SEASON_PORTRAITS.scaliburIce,
  },
  {
    id: 'load_chale_boom',
    name: 'CHALÉ BOOM',
    description: 'Presente Dia 6 do Chalé Boom: tela de carregamento natalina.',
    type: 'loading_screen',
    rarity: 'rare',
    price: 0,
    primaryColor: '#B91C1C',
    secondaryColor: '#1E3A8A',
    accentColor: '#FACC15',
    portraitUrl: SEASON_PORTRAITS.chaleBoomScreen,
  },
  {
    id: 'pick_chale_gelida_doce',
    name: 'GÉLIDA DOCE',
    description: 'Presente Dia 7 do Chalé Boom: bengala doce congelada.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 0,
    primaryColor: '#EC4899',
    secondaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    portraitUrl: SEASON_PORTRAITS.gelidaDoce,
  },
  {
    id: 'spray_chale_joia_nevado',
    name: 'JÓIA NEVADO',
    description: 'Presente Dia 8 do Chalé Boom: spray exclusivo de Natal.',
    type: 'spray',
    rarity: 'uncommon',
    price: 0,
    primaryColor: '#38BDF8',
    secondaryColor: '#FFFFFF',
    accentColor: '#FACC15',
    portraitUrl: SEASON_PORTRAITS.joiaNevado,
  },
  {
    id: 'music_chale_christmas_boom',
    name: 'CHRISTMAS BOOM',
    description: 'Presente Dia 9 do Chalé Boom: música de lobby natalina.',
    type: 'music_track',
    rarity: 'epic',
    price: 0,
    primaryColor: '#16A34A',
    secondaryColor: '#DC2626',
    accentColor: '#FACC15',
    portraitUrl: SEASON_PORTRAITS.christmasBoom,
  },
];

// ============================================================================
// LOJA: 4 KITS DE NATAL FIXOS ATÉ 29/12/2026 (NÃO SAEM NA ROTAÇÃO DIÁRIA!)
// ============================================================================
export const CHRISTMAS_SHOP_KITS: ChristmasShopKit[] = [
  {
    id: 'kit_mecha_noel',
    name: 'MECHA-NOEL',
    subtitle: 'Kit Completo · Fixo até 29/12/2026',
    skinId: 'skin_xmas_mecha_noel',
    pickaxeId: 'pick_xmas_mecha_noel',
    backblingId: 'back_xmas_mecha_noel',
    emoteId: 'emote_xmas_mecha_noel',
    bundlePrice: 2200,
    imageUrl: SEASON_PORTRAITS.mechaNoel,
    accentColor: '#EF4444',
  },
  {
    id: 'kit_capitao_flocos',
    name: 'CAPITÃO FLOCOS',
    subtitle: 'Kit Completo · Fixo até 29/12/2026',
    skinId: 'skin_xmas_capitao_flocos',
    pickaxeId: 'pick_xmas_capitao_flocos',
    backblingId: 'back_xmas_capitao_flocos',
    emoteId: 'emote_xmas_capitao_flocos',
    bundlePrice: 1900,
    imageUrl: SEASON_PORTRAITS.capitaoFlocos,
    accentColor: '#38BDF8',
  },
  {
    id: 'kit_arvore_maldita',
    name: 'ÁRVORE MALDITA',
    subtitle: 'Kit Completo · Fixo até 29/12/2026',
    skinId: 'skin_xmas_arvore_maldita',
    pickaxeId: 'pick_xmas_arvore_maldita',
    backblingId: 'back_xmas_arvore_maldita',
    emoteId: 'emote_xmas_arvore_maldita',
    bundlePrice: 1850,
    imageUrl: SEASON_PORTRAITS.arvoreMaldita,
    accentColor: '#22C55E',
  },
  {
    id: 'kit_noel_tracoeiro',
    name: 'NOEL TRAÇOEIRO',
    subtitle: 'Kit Completo · Fixo até 29/12/2026',
    skinId: 'skin_xmas_noel_tracoeiro',
    pickaxeId: 'pick_xmas_noel_tracoeiro',
    backblingId: 'back_xmas_noel_tracoeiro',
    emoteId: 'emote_xmas_noel_tracoeiro',
    bundlePrice: 2000,
    imageUrl: SEASON_PORTRAITS.noelTracoeiro,
    accentColor: '#FACC15',
  },
];

export const CHRISTMAS_SHOP_COSMETICS: CosmeticItem[] = [
  // MECHA-NOEL
  {
    id: 'skin_xmas_mecha_noel',
    name: 'MECHA-NOEL',
    description: 'Armadura cibernética natalina blindada com reator ártico.',
    type: 'skin',
    rarity: 'legendary',
    price: 1500,
    primaryColor: '#DC2626',
    secondaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    headStyle: 'helmet',
    portraitUrl: SEASON_PORTRAITS.mechaNoel,
    isShopExclusive: true,
  },
  {
    id: 'pick_xmas_mecha_noel',
    name: 'Machado Turbo-Noel',
    description: 'Lâmina mecânica aquecida a vapor natalino.',
    type: 'pickaxe',
    rarity: 'epic',
    price: 700,
    primaryColor: '#EF4444',
    secondaryColor: '#334155',
    accentColor: '#38BDF8',
    isShopExclusive: true,
  },
  {
    id: 'back_xmas_mecha_noel',
    name: 'Saco Reator Polar',
    description: 'Mochila propulsora cheia de presentes blindados.',
    type: 'backbling',
    rarity: 'epic',
    price: 500,
    primaryColor: '#DC2626',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    isShopExclusive: true,
  },
  {
    id: 'emote_xmas_mecha_noel',
    name: 'Protocolo Ho-Ho-Ho',
    description: 'Saudação robótica natalina com lasers vermelhos e verdes.',
    type: 'emote',
    rarity: 'rare',
    price: 400,
    primaryColor: '#EF4444',
    secondaryColor: '#22C55E',
    accentColor: '#FFFFFF',
    emoteAnim: 'robot',
    isShopExclusive: true,
  },
  // CAPITÃO FLOCOS
  {
    id: 'skin_xmas_capitao_flocos',
    name: 'CAPITÃO FLOCOS',
    description: 'Corsário dos mares congelados com tricórnio natalino.',
    type: 'skin',
    rarity: 'epic',
    price: 1400,
    primaryColor: '#B91C1C',
    secondaryColor: '#0F172A',
    accentColor: '#BAE6FD',
    headStyle: 'hat',
    portraitUrl: SEASON_PORTRAITS.capitaoFlocos,
    isShopExclusive: true,
  },
  {
    id: 'pick_xmas_capitao_flocos',
    name: 'Âncora de Gelo',
    description: 'Âncora naval congelada nas nevascas do norte.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 650,
    primaryColor: '#38BDF8',
    secondaryColor: '#1E293B',
    accentColor: '#E0F2FE',
    isShopExclusive: true,
  },
  {
    id: 'back_xmas_capitao_flocos',
    name: 'Baú do Floco Perdido',
    description: 'Tesouro ártico amarrado com corrente de prata.',
    type: 'backbling',
    rarity: 'rare',
    price: 450,
    primaryColor: '#0284C7',
    secondaryColor: '#78350F',
    accentColor: '#FDE047',
    isShopExclusive: true,
  },
  {
    id: 'emote_xmas_capitao_flocos',
    name: 'Dança do Convés Gelado',
    description: 'Passos marujos animados sob flocos de neve.',
    type: 'emote',
    rarity: 'rare',
    price: 400,
    primaryColor: '#38BDF8',
    secondaryColor: '#FFFFFF',
    accentColor: '#FACC15',
    emoteAnim: 'dance',
    isShopExclusive: true,
  },
  // ÁRVORE MALDITA
  {
    id: 'skin_xmas_arvore_maldita',
    name: 'ÁRVORE MALDITA',
    description: 'Pinheiro encantado pelas luzes sombrias do Chalé Boom.',
    type: 'skin',
    rarity: 'epic',
    price: 1350,
    primaryColor: '#15803D',
    secondaryColor: '#14532D',
    accentColor: '#FACC15',
    headStyle: 'crown',
    portraitUrl: SEASON_PORTRAITS.arvoreMaldita,
    isShopExclusive: true,
  },
  {
    id: 'pick_xmas_arvore_maldita',
    name: 'Estrela Cortante',
    description: 'Ponteira dourada afiada arrancada do topo da árvore.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 600,
    primaryColor: '#FACC15',
    secondaryColor: '#166534',
    accentColor: '#EF4444',
    isShopExclusive: true,
  },
  {
    id: 'back_xmas_arvore_maldita',
    name: 'Guirlanda Sombria',
    description: 'Coroa de galhos vivos com pisca-pisca assustador.',
    type: 'backbling',
    rarity: 'rare',
    price: 450,
    primaryColor: '#166534',
    secondaryColor: '#EF4444',
    accentColor: '#FACC15',
    isShopExclusive: true,
  },
  {
    id: 'emote_xmas_arvore_maldita',
    name: 'Pisca-Pisca Caótico',
    description: 'Balança os galhos piscando luzes de todas as cores.',
    type: 'emote',
    rarity: 'uncommon',
    price: 350,
    primaryColor: '#22C55E',
    secondaryColor: '#FACC15',
    accentColor: '#EF4444',
    emoteAnim: 'boom',
    isShopExclusive: true,
  },
  // NOEL TRAÇOEIRO
  {
    id: 'skin_xmas_noel_tracoeiro',
    name: 'NOEL TRAÇOEIRO',
    description: 'Especialista tático de óculos verdes pronto para emboscadas de Natal.',
    type: 'skin',
    rarity: 'legendary',
    price: 1500,
    primaryColor: '#DC2626',
    secondaryColor: '#16A34A',
    accentColor: '#FACC15',
    headStyle: 'hat',
    portraitUrl: SEASON_PORTRAITS.noelTracoeiro,
    isShopExclusive: true,
  },
  {
    id: 'pick_xmas_noel_tracoeiro',
    name: 'Bengala Tática',
    description: 'Bengala de caramelo reforçada para combate corpo a corpo.',
    type: 'pickaxe',
    rarity: 'rare',
    price: 650,
    primaryColor: '#EF4444',
    secondaryColor: '#FFFFFF',
    accentColor: '#22C55E',
    isShopExclusive: true,
  },
  {
    id: 'back_xmas_noel_tracoeiro',
    name: 'Mochila de Carvão Explosivo',
    description: 'Bolsa tática para quem não se comportou neste ano.',
    type: 'backbling',
    rarity: 'epic',
    price: 500,
    primaryColor: '#18181B',
    secondaryColor: '#DC2626',
    accentColor: '#FACC15',
    isShopExclusive: true,
  },
  {
    id: 'emote_xmas_noel_tracoeiro',
    name: 'Risada Traçoeira',
    description: 'Ajeita os óculos verdes e celebra o golpe surpresa.',
    type: 'emote',
    rarity: 'rare',
    price: 400,
    primaryColor: '#22C55E',
    secondaryColor: '#DC2626',
    accentColor: '#FFFFFF',
    emoteAnim: 'victory',
    isShopExclusive: true,
  },
  // Bônus de Inverno (usa IMG-20261218-WA1739)
  {
    id: 'skin_xmas_principe_noel',
    name: 'Príncipe Noel',
    description: 'Edição especial de inverno com casaco carmesim e pelagem real.',
    type: 'skin',
    rarity: 'epic',
    price: 1200,
    primaryColor: '#B91C1C',
    secondaryColor: '#F8FAFC',
    accentColor: '#FACC15',
    headStyle: 'hair',
    portraitUrl: SEASON_PORTRAITS.principeNoel,
    isShopExclusive: true,
  },
];

// ============================================================================
// ABA NOTÍCIAS — FEED EM TEMPO REAL COM FILTROS & BADGE "NOVO" (24h)
// ============================================================================
export const NEWS_FEED: NewsEntry[] = [
  {
    id: 'news_20261218_temple_perf',
    title: 'OTIMIZAÇÃO LAZY GLB, TEMPLO GREGO & MODO DESEMPENHO',
    category: 'correcoes',
    dateIso: '2026-12-18T14:30:00-03:00',
    displayDate: '18/12/2026',
    displayTime: '14:30',
    added: 'Tela de carregamento com barra de progresso, Templo Grego (<150m), ânforas quebráveis, 3 casas próximas por vez, árvores e grama por distância com cache único.',
    changed: 'Preset Gráficos: Baixo / Médio / Alto / Desempenho (ligado por padrão em celular fraco) travado em 30/60 FPS. Chalé Boom: Dia 1 = 1000 B-Coins e Dia 10 = NEVADINHO.',
    fixed: 'Corrigida tela cinza/travamentos ao carregar GLBs, adicionado auto-save a cada 10s, descarregamento automático por distância e removido controle manual de horário.',
    imageUrl: SEASON_PORTRAITS.nevadinho,
  },
  {
    id: 'news_20261218_s1_mega',
    title: 'ATUALIZAÇÃO MASSIVA — TEMPORADA 1 & CHALÉ BOOM',
    category: 'novidades',
    dateIso: '2026-12-18T11:30:00-03:00',
    displayDate: '18/12/2026',
    displayTime: '11:30',
    added: 'Passe refeito com 150 itens únicos em 11 páginas (incluindo MIDGÅRD ARCO-ÍRIS), Chalé Boom 3D com 10 presentes diários, 4 kits de Natal fixos na Loja e 11 NPCs com história no mapa.',
    changed: '40% da ilha agora está coberta de neve com árvores de Natal iluminadas, neve caindo e lagos congelados até 29/12/2026.',
    fixed: 'Minimapa agora sempre exibe o Norte (N), linha branca pontilhada da próxima safe, aliados, pings e ícones de NPCs sem sumir.',
    imageUrl: SEASON_PORTRAITS.chaleBoomScreen,
  },
  {
    id: 'news_20261218_safe_balance',
    title: 'NOVO SISTEMA DE TEMPESTADE & DANO PROGRESSIVO',
    category: 'balanceamento',
    dateIso: '2026-12-18T09:15:00-03:00',
    displayDate: '18/12/2026',
    displayTime: '09:15',
    added: 'Safe Zone estilo Battle Royale em 7 fases com temporizador de espera e fechamento, mais contador de dano por segundo direto na tela.',
    changed: 'Dano da tempestade agora escala de 1/s na Fase 1 até 25/s na fase final, com círculo inicial maior para facilitar a exploração.',
    fixed: 'Distância e linha guia até o próximo círculo seguro recalculadas em tempo real durante toda a partida.',
    imageUrl: SEASON_PORTRAITS.christmasBoom,
  },
  {
    id: 'news_20261217_christmas_event',
    title: 'EVENTO DE NATAL: CHALÉ BOOM ATÉ 29/12',
    category: 'eventos',
    dateIso: '2026-12-17T21:00:00-03:00',
    displayDate: '17/12/2026',
    displayTime: '21:00',
    added: 'Aba exclusiva Chalé Boom no lobby com lareira, árvore iluminada e 10 caixas de presente: NEVADINHO, SCALIBUR-ICE, CHRISTMAS BOOM e 1000 B-Coins.',
    changed: 'Kits MECHA-NOEL, CAPITÃO FLOCOS, ÁRVORE MALDITA e NOEL TRAÇOEIRO ficam fixos na Loja até o final da Temporada 1.',
    fixed: 'Dias perdidos podem ser resgatados no dia seguinte mantendo o limite de 1 presente grátis por dia.',
    imageUrl: SEASON_PORTRAITS.mechaNoel,
  },
  {
    id: 'news_20261216_perf_fix',
    title: 'OTIMIZAÇÃO DE RENDERIZAÇÃO E ÁUDIO NO LOBBY',
    category: 'correcoes',
    dateIso: '2026-12-16T18:40:00-03:00',
    displayDate: '16/12/2026',
    displayTime: '18:40',
    added: 'Reconexão silenciosa automática do salvamento em nuvem com cache local instantâneo.',
    changed: 'Troca de modelos 3D no lobby agora libera memória do modelo anterior e limita a taxa de pixels para estabilidade no celular.',
    fixed: 'Microfone não solicita mais permissão ao abrir o lobby; só ativa ao entrar na partida com voz ligada.',
  },
  {
    id: 'news_20261215_npc_story',
    title: 'A HISTÓRIA DA TEMPORADA 1 NAS RUÍNAS E NO CASTELO',
    category: 'eventos',
    dateIso: '2026-12-15T14:00:00-03:00',
    displayDate: '15/12/2026',
    displayTime: '14:00',
    added: 'Os 11 Guerreiros Britânicos chegaram à ilha como NPCs interativos com balões de fala, missões exclusivas e loja de campo.',
    changed: 'Aproxime-se e pressione [E] para descobrir o segredo de Midgård Arco-Íris e a guerra entre o Vulcão e o Palácio.',
    fixed: 'Ícones de balão de fala adicionados tanto no mundo 3D quanto no minimapa tático.',
    imageUrl: SEASON_PORTRAITS.midgard,
  },
];

export function isNewsEntryNew(entry: NewsEntry, nowMs: number = Date.now()): boolean {
  const ts = new Date(entry.dateIso).getTime();
  return nowMs - ts >= 0 && nowMs - ts <= 24 * 60 * 60 * 1000;
}

export function getSortedNews(category: NewsCategory | 'todos' = 'todos'): NewsEntry[] {
  const sorted = [...NEWS_FEED].sort(
    (a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime()
  );
  if (category === 'todos') return sorted;
  return sorted.filter((n) => n.category === category);
}

export function getUnreadNewsCount(readIds: string[] = []): number {
  const readSet = new Set(readIds);
  return NEWS_FEED.filter((n) => !readSet.has(n.id)).length;
}

// ============================================================================
// SISTEMA DE SAFE ZONE ESTILO FORTNITE (7 FASES · DANO ESCALÁVEL)
// ============================================================================
export const FORTNITE_STORM_PHASES: StormPhaseConfig[] = [
  { phase: 1, waitTime: 40, shrinkTime: 35, targetRadius: 940, damagePerSec: 1 },
  { phase: 2, waitTime: 35, shrinkTime: 30, targetRadius: 680, damagePerSec: 2 },
  { phase: 3, waitTime: 30, shrinkTime: 26, targetRadius: 460, damagePerSec: 5 },
  { phase: 4, waitTime: 25, shrinkTime: 24, targetRadius: 290, damagePerSec: 8 },
  { phase: 5, waitTime: 20, shrinkTime: 20, targetRadius: 170, damagePerSec: 12 },
  { phase: 6, waitTime: 16, shrinkTime: 18, targetRadius: 85, damagePerSec: 18 },
  { phase: 7, waitTime: 12, shrinkTime: 15, targetRadius: 26, damagePerSec: 25 },
];

export function getStormDamagePerSec(stormPhase: number): number {
  const clamped = Math.max(1, Math.min(FORTNITE_STORM_PHASES.length, stormPhase));
  return FORTNITE_STORM_PHASES[clamped - 1].damagePerSec;
}

// ============================================================================
// 11 NPCs NO MAPA — AS 11 SKINS DO PASSE COM HISTÓRIA, MISSÃO & LOJA
// ============================================================================
export const SEASON_NPCS: NpcDefinition[] = [
  {
    id: 'npc_recruta',
    name: 'Guerreiro Branco Recruta',
    title: 'Vanguarda Real',
    skinId: 'skin_brit_recruta',
    portraitUrl: SEASON_PORTRAITS.recruta,
    x: -75,
    z: 65,
    poiName: 'Palácio Real',
    accentColor: '#E2E8F0',
    story: 'Meu primeiro inverno na ilha! O Rei mandou reforçar as muralhas antes que a tempestade engula os campos.',
    questId: 'npc_q_recruta',
    questTitle: 'Abra 3 baús perto do Palácio Real',
    questRewardBcoins: 80,
    questRewardXp: 350,
    shopItemLabel: 'Kit Médico + Poção de Escudo',
    shopItemType: 'heal_shield',
    shopPriceBcoins: 40,
  },
  {
    id: 'npc_cavaleiro',
    name: 'Cavaleiro da Torre',
    title: 'Defensor da Ponte',
    skinId: 'skin_brit_cavaleiro',
    portraitUrl: SEASON_PORTRAITS.cavaleiro,
    x: 470,
    z: 20,
    poiName: 'Ponte Britânica',
    accentColor: '#94A3B8',
    story: 'A guerra começou quando os guardiões do Vulcão cruzaram a Ponte Britânica. Nenhum traidor passa pela minha guarda hoje!',
    questId: 'npc_q_cavaleiro',
    questTitle: 'Defenda a Ponte Britânica eliminando 2 inimigos',
    questRewardBcoins: 100,
    questRewardXp: 400,
    shopItemLabel: 'Pacote de Materiais (Pedra + Madeira)',
    shopItemType: 'materials',
    shopPriceBcoins: 35,
  },
  {
    id: 'npc_arqueira',
    name: 'Arqueira Verde',
    title: 'Vigia do Bosque',
    skinId: 'skin_brit_arqueiro',
    portraitUrl: SEASON_PORTRAITS.arqueira,
    x: 340,
    z: 420,
    poiName: 'Cachoeira Colorida',
    accentColor: '#22C55E',
    story: 'Ouvi passos nas águas coloridas da cachoeira. A neve chegou até a mata, mas minha flecha nunca erra o alvo.',
    questId: 'npc_q_arqueira',
    questTitle: 'Visite a Cachoeira Colorida e sobreviva ao Top 25',
    questRewardBcoins: 110,
    questRewardXp: 420,
    shopItemLabel: 'Rifle Tático Épico (AR-67)',
    shopItemType: 'weapon_epic',
    shopPriceBcoins: 120,
  },
  {
    id: 'npc_lorde',
    name: 'Lorde das Torres',
    title: 'Estrategista do Norte',
    skinId: 'skin_torres',
    portraitUrl: SEASON_PORTRAITS.lorde,
    x: -45,
    z: -415,
    poiName: 'Castelo Real',
    accentColor: '#D4AF37',
    story: 'Cada torre deste castelo guarda um mapa secreto das antigas tempestades. Se quiser vencer, domine o terreno alto!',
    questId: 'npc_q_lorde',
    questTitle: 'Construa 10 peças defensivas no Castelo Real',
    questRewardBcoins: 120,
    questRewardXp: 450,
    shopItemLabel: 'Pacote de Materiais (Pedra + Madeira)',
    shopItemType: 'materials',
    shopPriceBcoins: 35,
  },
  {
    id: 'npc_rainha',
    name: 'Rainha Blindada',
    title: 'Dama da Coroa',
    skinId: 'skin_brit_rainha',
    portraitUrl: SEASON_PORTRAITS.rainha,
    x: 52,
    z: -62,
    poiName: 'Palácio Real',
    accentColor: '#F43F5E',
    story: 'A coroa não é feita de ouro, mas de coragem. Se o Rei cair diante das forças do magma, serei eu a proteger nosso reino.',
    questId: 'npc_q_rainha',
    questTitle: 'Conquiste escudo completo (100) no Palácio',
    questRewardBcoins: 130,
    questRewardXp: 480,
    shopItemLabel: 'Kit Médico + Poção de Escudo',
    shopItemType: 'heal_shield',
    shopPriceBcoins: 45,
  },
  {
    id: 'npc_magma',
    name: 'Cavaleiro Magma Branco',
    title: 'Forjado em Brasa',
    skinId: 'skin_brit_magma',
    portraitUrl: SEASON_PORTRAITS.magma,
    x: 420,
    z: -395,
    poiName: 'Vulcão Ativo',
    accentColor: '#F97316',
    story: 'Mesmo com metade da ilha coberta de gelo, minha armadura jamais esfria. O Vulcão está acordando para o final da temporada.',
    questId: 'npc_q_magma',
    questTitle: 'Cause 300 de dano perto do Vulcão Ativo',
    questRewardBcoins: 140,
    questRewardXp: 500,
    shopItemLabel: 'Rifle Tático Épico (AR-67)',
    shopItemType: 'weapon_epic',
    shopPriceBcoins: 110,
  },
  {
    id: 'npc_guardiao',
    name: 'Guardião do Vulcão',
    title: 'Colosso de Lava',
    skinId: 'skin_brit_guardiao',
    portraitUrl: SEASON_PORTRAITS.guardiao,
    x: 585,
    z: -410,
    poiName: 'Vulcão Ativo',
    accentColor: '#EA580C',
    story: 'A lava é minha aliada. Antes de enfrentar o Rei, muitos guerreiros caíram nas encostas de obsidiana ao meu lado.',
    questId: 'npc_q_guardiao',
    questTitle: 'Quebre estruturas ou colete recursos no nordeste',
    questRewardBcoins: 140,
    questRewardXp: 500,
    shopItemLabel: 'Cura Rápida de Combate (+60 HP)',
    shopItemType: 'heal_hp',
    shopPriceBcoins: 30,
  },
  {
    id: 'npc_paladino',
    name: 'Paladino da Coroa',
    title: 'Guardião do Templo Grego',
    skinId: 'skin_brit_paladino',
    portraitUrl: SEASON_PORTRAITS.paladino,
    x: 210,
    z: -258,
    poiName: 'Templo Grego',
    accentColor: '#FACC15',
    story: 'Este antigo Templo Grego guarda relíquias mais velhas que o Castelo Real. Cuidado ao quebrar as ânforas — elas escondem suprimentos valiosos!',
    questId: 'npc_q_paladino',
    questTitle: 'Visite o Templo Grego e quebre 3 ânforas',
    questRewardBcoins: 150,
    questRewardXp: 520,
    shopItemLabel: 'Kit Médico + Poção de Escudo',
    shopItemType: 'heal_shield',
    shopPriceBcoins: 40,
  },
  {
    id: 'npc_assassino',
    name: 'Assassino Ligeiro',
    title: 'Sombra do Norte',
    skinId: 'skin_brit_assassino',
    portraitUrl: SEASON_PORTRAITS.assassino,
    x: -365,
    z: -335,
    poiName: 'Caverna Esquecida',
    accentColor: '#38BDF8',
    story: 'Ninguém entra na Caverna Esquecida sem que eu saiba. Vi rastros prateados rumo ao altar... Midgård está mais perto do que pensam.',
    questId: 'npc_q_assassino',
    questTitle: 'Elimine um oponente sem ser visto',
    questRewardBcoins: 160,
    questRewardXp: 540,
    shopItemLabel: 'Rifle Tático Épico (AR-67)',
    shopItemType: 'weapon_epic',
    shopPriceBcoins: 100,
  },
  {
    id: 'npc_rei',
    name: 'Rei Britânico Dourado Branco',
    title: 'Soberano da Ilha',
    skinId: 'skin_rei_britanico',
    portraitUrl: SEASON_PORTRAITS.rei,
    x: -18,
    z: -120,
    poiName: 'Palácio Real',
    accentColor: '#FFD400',
    story: 'O trono será testado até 29 de dezembro! Reúna seu esquadrão, enfrente a tempestade e conquiste a glória da Temporada 1.',
    questId: 'npc_q_rei',
    questTitle: 'Fique entre os 10 últimos vivos da partida',
    questRewardBcoins: 200,
    questRewardXp: 650,
    shopItemLabel: 'Kit Médico + Poção de Escudo',
    shopItemType: 'heal_shield',
    shopPriceBcoins: 50,
  },
  {
    id: 'npc_midgard',
    name: 'MIDGÅRD ARCO-ÍRIS',
    title: 'Segredo da Temporada',
    skinId: 'skin_midgard',
    portraitUrl: SEASON_PORTRAITS.midgard,
    x: -468,
    z: -480,
    poiName: 'Caverna Esquecida',
    accentColor: '#A855F7',
    story: 'Você encontrou o verdadeiro segredo da Temporada 1! A aura arco-íris une o fogo do Vulcão e o gelo do Chalé Boom antes do grande desfecho.',
    questId: 'npc_q_midgard',
    questTitle: 'Revele o Segredo Arco-Íris na Caverna Esquecida',
    questRewardBcoins: 300,
    questRewardXp: 900,
    shopItemLabel: 'Rifle Tático Épico (AR-67)',
    shopItemType: 'weapon_epic',
    shopPriceBcoins: 90,
  },
];
