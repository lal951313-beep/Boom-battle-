import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Eye,
  Gift,
  Lock,
  MoveHorizontal,
  Play,
  Rotate3d,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  BATTLE_PASS_BUNDLE_PRICE,
  BATTLE_PASS_PRICE,
  RARITY_COLORS,
  getCosmetic,
} from '../data/catalog';
import {
  SEASON_1_END_LABEL,
  SEASON_1_PASS_ITEMS,
  SEASON_1_PASS_PAGES,
  getSeasonCountdown,
} from '../data/season1Data';
import {
  BATTLE_PASS_LEVEL_PRICE,
  BUY_LEVEL_PRESETS,
  findNextRewardItem,
  getBuyLevelsQuote,
  getPageProgressSummary,
} from '../game/battlePassMath';
import { getLevelFromXp } from '../state/storage';
import type {
  BattlePassItemEntry,
  BattlePassPageData,
  LobbyTab,
  PlayerSaveData,
} from '../types/game';
import { CosmeticThumbnail } from './CosmeticThumbnail';

const CAT_LABELS: Record<BattlePassItemEntry['category'], string> = {
  skin: 'Skin',
  spray: 'Spray',
  pickaxe: 'Picareta',
  glider: 'Asa-Delta',
  emote: 'Emote',
  weapon_skin: 'Skin de Arma',
  wrap: 'Envelopamento',
  music_track: 'Trilha',
  loading_screen: 'Tela de Carregamento',
  banner: 'Banner',
  icon: 'Ícone',
  backbling: 'Mochila',
  bcoins: 'B-Coins',
};

interface BattlePassScreenProps {
  saveData: PlayerSaveData;
  passCelebration: boolean;
  onBuyPremiumPass: () => void;
  onBuyPassBundle50: () => void;
  onBuyLevels: (levels: number) => boolean;
  onGiftPass: (friendName: string) => boolean;
  onClaimPassItem?: (item: BattlePassItemEntry) => void;
  onClaimMidgardSecret: () => void;
  onPreviewPassEntry?: (item: BattlePassItemEntry, pageData: BattlePassPageData) => void;
  onNavigateTab?: (tab: LobbyTab) => void;
}

type BpViewMode = 'overview' | 'reward';

function RewardThumbnail({
  item,
  sizeClass = 'w-14 h-14 sm:w-16 sm:h-16',
  thumbSize = 84,
}: {
  item: BattlePassItemEntry;
  sizeClass?: string;
  thumbSize?: number;
}) {
  const showPhoto = item.category === 'skin' || item.category === 'loading_screen';

  if (item.kind === 'bcoins') {
    return (
      <div
        className={`${sizeClass} rounded-lg bg-gradient-to-br from-[#451A03] via-[#78350F] to-[#1C1917] flex flex-col items-center justify-center shrink-0`}
      >
        <Coins className="w-1/2 h-1/2 text-[#FFE600] drop-shadow-[0_2px_6px_rgba(255,230,0,0.45)]" />
      </div>
    );
  }

  if (showPhoto && item.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.label}
        referrerPolicy="no-referrer"
        onError={(e) => {
          e.currentTarget.style.visibility = 'hidden';
        }}
        className={`${sizeClass} rounded-lg object-cover object-top bg-[#0F1E3A] shrink-0`}
      />
    );
  }

  return (
    <CosmeticThumbnail
      previewKey={item.cosmeticId ?? 'bcoins'}
      rarity={item.rarity}
      size={thumbSize}
      autoSpin={false}
      className={`${sizeClass} rounded-lg shrink-0`}
    />
  );
}

export const BattlePassScreen: React.FC<BattlePassScreenProps> = ({
  saveData,
  passCelebration,
  onBuyPremiumPass,
  onBuyPassBundle50,
  onBuyLevels,
  onGiftPass,
  onClaimPassItem,
  onClaimMidgardSecret,
  onPreviewPassEntry,
  onNavigateTab,
}) => {
  const [viewMode, setViewMode] = useState<BpViewMode>('overview');
  const [passPage, setPassPage] = useState<number>(1);
  const [selectedItemId, setSelectedItemId] = useState<string>(SEASON_1_PASS_ITEMS[0].id);
  const [showArtOverlay, setShowArtOverlay] = useState<boolean>(false);
  const [buyLevelsOpen, setBuyLevelsOpen] = useState<boolean>(false);
  const [selectedBuyLevels, setSelectedBuyLevels] = useState<number>(5);
  const [giftModalOpen, setGiftModalOpen] = useState<boolean>(false);
  const [selectedFriendId, setSelectedFriendId] = useState<string>(saveData.friends[0]?.id ?? '');
  const [buyCoinsModalOpen, setBuyCoinsModalOpen] = useState<boolean>(false);
  const [seasonCountdown, setSeasonCountdown] = useState(() => getSeasonCountdown());
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const { level, currentXp, nextLevelXp } = getLevelFromXp(saveData.xp);
  const xpPercent = Math.min(100, Math.round((currentXp / Math.max(1, nextLevelXp)) * 100));
  const claimedIds = saveData.claimedBattlePassItemIds ?? [];

  useEffect(() => {
    const id = window.setInterval(() => setSeasonCountdown(getSeasonCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const activePageData = useMemo(
    () => SEASON_1_PASS_PAGES.find((p) => p.page === passPage) ?? SEASON_1_PASS_PAGES[0],
    [passPage]
  );

  const activeItem = useMemo(
    () => activePageData.items.find((it) => it.id === selectedItemId) ?? activePageData.items[0],
    [activePageData, selectedItemId]
  );

  const isSecretPage = Boolean(activePageData.isSecret);
  const isItemClaimed = claimedIds.includes(activeItem.id);
  const isItemUnlocked = level >= activeItem.tierRequired;
  const canClaimItem =
    isItemUnlocked && !isItemClaimed && (activeItem.free || saveData.hasPremiumPass);
  const activeRarity = RARITY_COLORS[activeItem.rarity];

  const isArtCentricItem =
    activeItem.category === 'loading_screen' && Boolean(activeItem.imageUrl);

  // Sync live 3D showcase whenever page, selected item, or view changes
  useEffect(() => {
    setShowArtOverlay(false);
    if (!onPreviewPassEntry) return;
    if (viewMode === 'overview') {
      const heroSkinItem =
        activePageData.items.find((it) => it.category === 'skin') ?? activeItem;
      // Show selected 3D-compatible item immediately, or hero skin if overview just loaded page
      onPreviewPassEntry(
        activeItem.category === 'skin' ||
          activeItem.category === 'pickaxe' ||
          activeItem.category === 'glider' ||
          activeItem.category === 'emote' ||
          activeItem.category === 'backbling' ||
          activeItem.category === 'wrap' ||
          activeItem.category === 'weapon_skin' ||
          activeItem.kind === 'bcoins'
          ? activeItem
          : heroSkinItem,
        activePageData
      );
    } else {
      onPreviewPassEntry(activeItem, activePageData);
    }
  }, [viewMode, activePageData, activeItem, onPreviewPassEntry]);

  // Keep active reward visible inside horizontal carousel without scrolling vertical page containers
  useEffect(() => {
    const scroller = carouselRef.current;
    if (!scroller) return;
    const btn = scroller.querySelector(`[data-reward-id="${activeItem.id}"]`) as HTMLElement | null;
    if (!btn) return;
    const targetLeft = btn.offsetLeft - (scroller.clientWidth - btn.clientWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [activeItem.id, passPage, viewMode]);

  const nextReward = useMemo(() => {
    const pick = findNextRewardItem(
      SEASON_1_PASS_ITEMS,
      level,
      claimedIds,
      saveData.hasPremiumPass
    );
    if (pick && pick.id === activeItem.id) {
      return (
        findNextRewardItem(
          SEASON_1_PASS_ITEMS.filter((it) => it.id !== activeItem.id),
          level,
          claimedIds,
          saveData.hasPremiumPass
        ) ?? pick
      );
    }
    return pick;
  }, [level, claimedIds, saveData.hasPremiumPass, activeItem.id]);

  const formatTierLabel = (tier: number) => (tier <= 0 ? 'Inicial' : `Nv. ${tier}`);

  const midgardChecklist = useMemo(
    () => [
      {
        label: 'Passe Premium ativo',
        done: saveData.hasPremiumPass,
        progress: saveData.hasPremiumPass ? 'Ativo' : '0/1',
      },
      {
        label: 'Alcançar Nível 100',
        done: level >= 100,
        progress: `${Math.min(level, 100)}/100`,
      },
      {
        label: 'Derrotar Midgärd na Caverna',
        done: saveData.midgardBossKills >= 1,
        progress: `${Math.min(saveData.midgardBossKills, 1)}/1`,
      },
      {
        label: 'Abrir 50 baús na ilha',
        done: saveData.chestsOpened >= 50,
        progress: `${Math.min(saveData.chestsOpened, 50)}/50`,
      },
      {
        label: '25 eliminações com espingarda',
        done: saveData.shotgunElims >= 25,
        progress: `${Math.min(saveData.shotgunElims, 25)}/25`,
      },
    ],
    [saveData.hasPremiumPass, level, saveData.midgardBossKills, saveData.chestsOpened, saveData.shotgunElims]
  );
  const midgardDoneCount = midgardChecklist.filter((c) => c.done).length;
  const midgardReady = midgardDoneCount === midgardChecklist.length && !saveData.midgardClaimed;

  const buyLevelsQuote = getBuyLevelsQuote(saveData.xp, saveData.bcoins, selectedBuyLevels);
  const selectedFriend =
    saveData.friends.find((f) => f.id === selectedFriendId) ?? saveData.friends[0] ?? null;

  const selectPage = (nextPageNum: number, openReward = false) => {
    const clamped = Math.max(1, Math.min(SEASON_1_PASS_PAGES.length, nextPageNum));
    const pageObj = SEASON_1_PASS_PAGES[clamped - 1];
    setPassPage(clamped);
    setSelectedItemId(pageObj.items[0].id);
    if (openReward) setViewMode('reward');
  };

  const scrollCarouselBy = (delta: number) => {
    carouselRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const jumpToItem = (item: BattlePassItemEntry, openReward = false) => {
    setPassPage(item.page);
    setSelectedItemId(item.id);
    if (openReward) setViewMode('reward');
  };

  const handlePrimaryBuyPass = () => {
    if (saveData.bcoins < BATTLE_PASS_PRICE) {
      setBuyCoinsModalOpen(true);
    } else {
      onBuyPremiumPass();
    }
  };

  const handlePrimaryBuyBundle = () => {
    if (saveData.bcoins < BATTLE_PASS_BUNDLE_PRICE) {
      setBuyCoinsModalOpen(true);
    } else {
      onBuyPassBundle50();
    }
  };

  const activeCosmeticMeta =
    activeItem.kind === 'cosmetic' && activeItem.cosmeticId
      ? getCosmetic(activeItem.cosmeticId)
      : null;

  const totalClaimedCount = claimedIds.length;
  const activePageProgress = getPageProgressSummary(
    activePageData,
    level,
    claimedIds,
    saveData.hasPremiumPass
  );

  const renderPrimaryAction = (large = false) => {
    const cls = large ? 'py-3.5 text-base min-h-[48px]' : 'py-2.5 text-sm min-h-[44px]';
    if (isSecretPage && midgardReady && activeItem.category === 'skin') {
      return (
        <button
          type="button"
          onClick={onClaimMidgardSecret}
          className={`w-full ${cls} px-5 bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16] font-hud font-black uppercase tracking-wider rounded-sm cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 shadow-[0_8px_24px_rgba(255,46,136,0.35)] whitespace-nowrap`}
        >
          Resgatar Midgärd
        </button>
      );
    }
    if (isItemClaimed) {
      return (
        <div
          className={`w-full ${cls} px-5 bg-[#15803D]/90 text-white font-hud font-black uppercase tracking-wider rounded-sm flex items-center justify-center gap-2 whitespace-nowrap`}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>Recompensa resgatada</span>
        </div>
      );
    }
    if (canClaimItem) {
      return (
        <button
          type="button"
          data-testid="bp-claim-btn"
          onClick={() => onClaimPassItem?.(activeItem)}
          className={`w-full ${cls} px-5 bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] font-hud font-black uppercase tracking-wider rounded-sm cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 shadow-[0_10px_28px_rgba(255,196,0,0.35)] whitespace-nowrap`}
        >
          Resgatar recompensa
        </button>
      );
    }
    if (!isItemUnlocked) {
      return (
        <button
          type="button"
          onClick={() => setBuyLevelsOpen(true)}
          className={`w-full ${cls} px-5 bg-white/10 hover:bg-white/15 border border-white/25 text-white font-hud font-black uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-2 whitespace-nowrap`}
        >
          <Lock className="w-4 h-4 text-[#FFE600] shrink-0" />
          <span>Desbloqueia no Nv. {activeItem.tierRequired}</span>
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={handlePrimaryBuyPass}
        className={`w-full ${cls} px-5 bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] font-hud font-black uppercase tracking-wider rounded-sm cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 shadow-[0_10px_28px_rgba(255,196,0,0.35)] whitespace-nowrap`}
      >
        Comprar passe
      </button>
    );
  };

  return (
    <div
      data-testid="battlepass-tab"
      data-bp-view={viewMode}
      className="fixed inset-x-0 top-11 [@media(min-height:520px)]:top-14 sm:[@media(min-height:520px)]:top-16 bottom-0 z-20 pointer-events-none select-none overflow-y-auto lg:overflow-hidden"
    >
      {/* Atmospheric Full-Screen Vignette Scrims — Center stays clear for the live 3D Hero! */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 hidden lg:block"
        style={{
          background:
            'radial-gradient(ellipse 48% 64% at 50% 42%, rgba(8,19,43,0) 0%, rgba(7,15,34,0.38) 64%, rgba(4,9,22,0.84) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[40%] z-0 hidden lg:block bg-gradient-to-t from-[#050B1A] via-[#060E21]/80 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 w-[34%] z-0 hidden lg:block bg-gradient-to-r from-[#050B1A]/90 via-[#060E21]/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 right-0 w-[32%] z-0 hidden lg:block bg-gradient-to-l from-[#050B1A]/90 via-[#060E21]/55 to-transparent"
      />
      {/* Subtle drifting seasonal accent aura */}
      <div
        aria-hidden="true"
        className="bp-ambient-layer pointer-events-none fixed left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[110px] z-0 hidden lg:block"
        style={{ backgroundColor: `${activePageData.themeColor}26` }}
      />

      {/* Full-screen art preview toggle on Individual Reward Page (for Loading Screens) */}
      {viewMode === 'reward' && showArtOverlay && isArtCentricItem && activeItem.imageUrl && (
        <div className="pointer-events-auto fixed inset-x-0 top-14 sm:top-16 bottom-36 z-10 flex items-center justify-center p-6 lg:px-[24%]">
          <div className="relative max-w-2xl w-full aspect-video rounded-md overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] ring-1 ring-white/25 bp-anim-pop">
            <img
              src={activeItem.imageUrl}
              alt={activeItem.label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* MAIN RESPONSIVE LAYOUT */}
      <div className="relative z-10 flex flex-col justify-between min-h-full lg:h-full px-3 sm:px-5 lg:px-7 pt-3 lg:pt-4 pb-3 gap-3 lg:gap-2">
        {/* TOP 3-COLUMN STAGE (Left Info | Open Center 3D Hero | Right Progress/Actions) */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[318px_minmax(0,1fr)_286px] xl:grid-cols-[348px_minmax(0,1fr)_308px] gap-4 lg:gap-5 items-stretch">
          {/* Mobile Hero Spacer so centered 3D skin is clearly visible above controls */}
          <div className="lg:hidden h-[380px] sm:h-[420px] shrink-0 relative flex flex-col justify-end items-center pb-1 pointer-events-none">
            <div className="text-center px-4 py-2 bg-gradient-to-t from-[#050B1A]/90 via-[#050B1A]/45 to-transparent w-full">
              <div
                className="text-[11px] font-hud font-bold uppercase tracking-[0.16em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                style={{ color: activeRarity.hex }}
              >
                {activeRarity.label} · {CAT_LABELS[activeItem.category]}
              </div>
              <div className="font-hud text-2xl sm:text-3xl font-black italic uppercase text-white leading-none drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]">
                {viewMode === 'overview' ? activePageData.skinName : activeItem.label}
              </div>
            </div>
          </div>

          {/* Mobile dark backing wraps below the clear 3D stage */}
          <div className="contents lg:contents">

          {/* LEFT COLUMN */}
          {viewMode === 'overview' ? (
            <aside className="pointer-events-auto bp-anim-left flex flex-col justify-start lg:justify-between gap-3.5 max-w-full bg-[#050B1A]/88 lg:bg-transparent p-3.5 lg:p-0 rounded-sm lg:rounded-none border border-white/10 lg:border-0">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-hud font-bold uppercase tracking-[0.14em] text-[#FFE600]">
                  <span>Capítulo 1</span>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                  <span>Temporada 1</span>
                </div>

                <h1
                  className="font-hud text-4xl sm:text-5xl xl:text-[56px] font-black italic uppercase leading-[0.88] tracking-tight text-white drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
                  style={{ textWrap: 'balance' }}
                >
                  Passe de Batalha
                </h1>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-200/90">
                  <span className="font-semibold text-white">Guerreiros Britânicos</span>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                  <span>Até {SEASON_1_END_LABEL}</span>
                </div>

                <div className="text-xs text-slate-300 flex items-center gap-2 font-mono-num">
                  <span className="text-[#FFE600] font-semibold" data-testid="bp-season-countdown">
                    {seasonCountdown.formatted}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>{totalClaimedCount}/150 itens</span>
                </div>

                {/* Season Page Artwork Key Strip */}
                <button
                  type="button"
                  onClick={() => setViewMode('reward')}
                  className="group w-full flex items-center gap-3 p-2 rounded-sm bg-[#09152E]/75 hover:bg-[#0D1E42]/90 border border-white/15 hover:border-[#FFE600]/60 transition-colors cursor-pointer text-left"
                >
                  <img
                    src={activePageData.portraitUrl}
                    alt={activePageData.skinName}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.visibility = 'hidden';
                    }}
                    className="w-12 h-12 rounded-sm object-cover object-top bg-[#1E293B] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-hud font-bold uppercase tracking-wider text-slate-300">
                      Página {activePageData.page} de 11 · {activePageProgress.claimedCount}/
                      {activePageProgress.totalCount}
                    </div>
                    <div className="font-hud text-base font-black italic uppercase text-white leading-tight truncate group-hover:text-[#FFE600] transition-colors">
                      {activePageData.title}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#FFE600] shrink-0" />
                </button>
              </div>

              {/* Left Action Stack */}
              <div className="space-y-2 pt-1">
                {!saveData.hasPremiumPass ? (
                  <button
                    type="button"
                    data-testid="bp-buy-pass-btn"
                    onClick={handlePrimaryBuyPass}
                    className="w-full min-h-[46px] px-4 py-3 bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] font-hud font-black text-base uppercase tracking-wider rounded-sm cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 shadow-[0_10px_28px_rgba(255,196,0,0.32)] flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>Comprar passe</span>
                  </button>
                ) : (
                  <div className="w-full min-h-[44px] px-4 py-2.5 bg-[#0C1F42]/80 border border-[#FFE600]/45 rounded-sm flex items-center justify-between text-xs font-hud font-bold uppercase tracking-wider">
                    <span className="flex items-center gap-2 text-[#FFE600]">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      Passe Premium ativo
                    </span>
                    <span className="text-slate-300 font-mono-num">11 págs.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="bp-buy-levels-btn"
                    onClick={() => setBuyLevelsOpen(true)}
                    className="min-h-[44px] px-3 py-2 bg-[#0A1733]/85 hover:bg-[#122652] border border-white/20 hover:border-[#FFE600]/65 text-white font-hud font-black text-xs sm:text-[13px] uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-[#FFE600] shrink-0" />
                    <span>Comprar níveis</span>
                  </button>

                  <button
                    type="button"
                    data-testid="bp-gift-pass-btn"
                    onClick={() => setGiftModalOpen(true)}
                    className="min-h-[44px] px-3 py-2 bg-[#0A1733]/85 hover:bg-[#122652] border border-white/20 hover:border-[#38BDF8]/65 text-white font-hud font-black text-xs sm:text-[13px] uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Gift className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    <span>Presentear</span>
                  </button>
                </div>

                {!saveData.hasPremiumPass && (
                  <button
                    type="button"
                    onClick={handlePrimaryBuyBundle}
                    className="w-full min-h-[40px] px-3 py-2 bg-transparent hover:bg-white/8 border border-white/15 text-slate-200 hover:text-white font-hud font-bold text-xs uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-between gap-2"
                  >
                    <span>Pacote +50 níveis</span>
                    <span className="font-mono-num text-[#38BDF8] whitespace-nowrap">
                      {(BATTLE_PASS_BUNDLE_PRICE / 1_000_000).toFixed(0)}M B-Coins
                    </span>
                  </button>
                )}

                <div className="pt-1 text-[11px] text-slate-300/90 leading-snug">
                  <span className="text-[#FFE600] font-semibold">Clube Boom:</span>{' '}
                  {saveData.hasPremiumPass
                    ? 'Acesso completo a todas as recompensas gratuitas e premium.'
                    : `Desbloqueie por ${BATTLE_PASS_PRICE.toLocaleString('pt-BR')} B-Coins e resgate itens exclusivos.`}
                </div>
              </div>
            </aside>
          ) : (
            /* INDIVIDUAL REWARD PAGE — LEFT INFO */
            <aside className="pointer-events-auto bp-anim-left flex flex-col justify-start lg:justify-center gap-4 bg-[#050B1A]/88 lg:bg-transparent p-3.5 lg:p-0 rounded-sm lg:rounded-none border border-white/10 lg:border-0">
              <button
                type="button"
                data-testid="bp-back-btn"
                onClick={() => setViewMode('overview')}
                className="self-start min-h-[44px] px-3.5 py-2 bg-[#09152E]/85 hover:bg-[#132954] border border-white/20 hover:border-white/50 text-white font-hud font-bold text-xs uppercase tracking-widest rounded-sm cursor-pointer transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Voltar ao passe</span>
              </button>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-hud font-bold uppercase tracking-[0.14em]">
                  <span style={{ color: activeRarity.hex }}>{activeRarity.label}</span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span className="text-slate-200">{CAT_LABELS[activeItem.category]}</span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span className="text-[#FFE600]">
                    {activeItem.free ? 'Grátis' : 'Premium'}
                  </span>
                </div>

                <h1
                  className="font-hud text-3xl sm:text-[38px] xl:text-[42px] font-black italic uppercase leading-[0.92] text-white drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]"
                  style={{ textWrap: 'balance' }}
                >
                  {activeItem.label}
                </h1>

                <p className="text-sm text-slate-200/95 leading-relaxed max-w-[30ch]">
                  {activeItem.description}
                </p>

                <div className="pt-1 flex items-center gap-2 text-xs text-slate-300 font-mono-num">
                  <span>Item #{activeItem.globalIndex}/150</span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span>Página {activePageData.page}</span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span>{formatTierLabel(activeItem.tierRequired)}</span>
                </div>

                {activeCosmeticMeta && activeItem.kind === 'cosmetic' && (
                  <div className="text-xs text-slate-300/85">
                    Conjunto: <span className="text-white font-semibold">{activePageData.title}</span>
                  </div>
                )}

                {isArtCentricItem && (
                  <button
                    type="button"
                    onClick={() => setShowArtOverlay((prev) => !prev)}
                    className="mt-2 min-h-[40px] px-3.5 py-2 bg-[#0A1733]/85 hover:bg-[#132954] border border-white/25 text-white font-hud font-bold text-xs uppercase tracking-wider rounded-sm cursor-pointer transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    {showArtOverlay ? (
                      <>
                        <Rotate3d className="w-4 h-4 text-[#FFE600]" />
                        <span>Mostrar personagem 3D</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4 text-[#38BDF8]" />
                        <span>Ampliar arte</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {isSecretPage && (
                <div className="pt-2 border-t border-[#FF2E88]/40 space-y-1.5">
                  <div className="text-xs font-hud font-black uppercase tracking-wider text-[#FF2E88]">
                    Desafios de Midgärd ({midgardDoneCount}/5)
                  </div>
                  {midgardChecklist.map((req) => (
                    <div
                      key={req.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className={req.done ? 'text-[#4ADE80]' : 'text-slate-300'}>
                        {req.done ? '✓ ' : '· '}
                        {req.label}
                      </span>
                      <span className="font-mono-num text-[#FFE600] font-semibold shrink-0">
                        {req.progress}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}

          {/* CENTER COLUMN — COMPLETELY OPEN FOR LIVE ROTATABLE 3D HERO */}
          <div className="hidden lg:flex flex-col justify-end items-center pb-0 pointer-events-none min-w-0">
            <div
              className="text-center max-w-lg px-6 pt-3 pb-1.5 bp-anim-up"
              key={`${viewMode}-${activeItem.id}`}
              style={{
                background:
                  'radial-gradient(ellipse 80% 90% at 50% 60%, rgba(5,11,26,0.72) 0%, rgba(5,11,26,0) 78%)',
              }}
            >
              <div
                className="text-xs font-hud font-black uppercase tracking-[0.18em] mb-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                style={{ color: activeRarity.hex }}
              >
                {activeRarity.label} ·{' '}
                {viewMode === 'overview' ? activePageData.title : CAT_LABELS[activeItem.category]}
              </div>
              <div className="font-hud text-3xl xl:text-4xl font-black italic uppercase tracking-wide text-white leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
                {viewMode === 'overview' ? activePageData.skinName : activeItem.label}
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-200/90 tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                <MoveHorizontal className="w-3.5 h-3.5 text-[#FFE600]" />
                <span>Arraste para girar em 3D</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          {viewMode === 'overview' ? (
            <aside className="pointer-events-auto bp-anim-right flex flex-col justify-start lg:justify-between gap-3.5 bg-[#050B1A]/88 lg:bg-transparent p-3.5 lg:p-0 rounded-sm lg:rounded-none border border-white/10 lg:border-0">
              {/* Current Level & XP Bar */}
              <div className="space-y-2">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-hud font-bold uppercase tracking-[0.16em] text-slate-300">
                      Seu progresso
                    </div>
                    <div className="font-hud text-3xl xl:text-4xl font-black italic uppercase text-white leading-none">
                      Nível <span className="font-mono-num text-[#FFE600]">{level}</span>
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div className="text-white font-semibold">
                      {currentXp} / {nextLevelXp} XP
                    </div>
                    <div className="text-[11px] text-slate-400">Máx. Nv. 100</div>
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-sm bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#FFE600] via-[#FFC400] to-[#FF9500] transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.02, xpPercent / 100)})` }}
                  />
                </div>
              </div>

              {/* Next Reward Unlock */}
              {nextReward && (
                <button
                  type="button"
                  onClick={() => jumpToItem(nextReward, true)}
                  className="group w-full text-left p-2.5 bg-[#09152E]/78 hover:bg-[#0F234A]/92 border border-white/15 hover:border-[#FFE600]/60 rounded-sm transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-hud font-bold uppercase tracking-[0.14em]">
                    <span className="text-[#FFE600]">
                      {level >= nextReward.tierRequired && !claimedIds.includes(nextReward.id)
                        ? 'Pronta para resgate'
                        : 'Próxima recompensa'}
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {formatTierLabel(nextReward.tierRequired)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <RewardThumbnail
                      item={nextReward}
                      sizeClass="w-14 h-14"
                      thumbSize={72}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-hud text-base font-black italic uppercase text-white leading-tight truncate group-hover:text-[#FFE600] transition-colors">
                        {nextReward.label}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {CAT_LABELS[nextReward.category]} ·{' '}
                        {nextReward.free ? 'Grátis' : 'Premium'}
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {/* Bonus / Secret Rewards Section */}
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="bp-secret-shortcut"
                  onClick={() => selectPage(11, false)}
                  className={`group w-full text-left p-2.5 rounded-sm border transition-colors cursor-pointer ${
                    isSecretPage
                      ? 'bg-[#2B0A22]/85 border-[#FF2E88]'
                      : 'bg-[#09152E]/78 hover:bg-[#230E24]/85 border-white/15 hover:border-[#FF2E88]/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-hud font-bold uppercase tracking-[0.14em] mb-1">
                    <span className="flex items-center gap-1.5 text-[#FF5CA8]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      Recompensa secreta
                    </span>
                    <span className="font-mono-num text-white">{midgardDoneCount}/5</span>
                  </div>
                  <div className="font-hud text-base font-black italic uppercase text-white leading-tight group-hover:text-[#FF9ECA] transition-colors">
                    Midgärd Arco-Íris
                  </div>
                  <div className="w-full h-1.5 mt-1.5 rounded-sm bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] origin-left"
                      style={{ transform: `scaleX(${Math.max(0.04, midgardDoneCount / 5)})` }}
                    />
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="bp-inspect-reward-btn"
                  onClick={() => setViewMode('reward')}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-white/10 hover:bg-white/18 border border-white/25 hover:border-[#FFE600] text-white font-hud font-black text-sm uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 text-[#FFE600] shrink-0" />
                  <span>Ver recompensa</span>
                </button>
              </div>
            </aside>
          ) : (
            /* INDIVIDUAL REWARD PAGE — RIGHT ACTIONS & PROGRESSION */
            <aside className="pointer-events-auto bp-anim-right flex flex-col justify-start lg:justify-center gap-3 bg-[#050B1A]/88 lg:bg-transparent p-3.5 lg:p-0 rounded-sm lg:rounded-none border border-white/10 lg:border-0">
              <div className="space-y-1.5 pb-2 border-b border-white/15">
                <div className="flex items-center justify-between text-xs font-hud font-bold uppercase tracking-wider text-slate-300">
                  <span>Progresso de desbloqueio</span>
                  <span className="font-mono-num text-[#FFE600]">
                    Nv. {level} / {Math.max(1, activeItem.tierRequired)}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-sm bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#FFE600] to-[#FF9500] origin-left"
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0.03, level / Math.max(1, activeItem.tierRequired)))})`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-slate-300 font-mono-num">
                  {isItemUnlocked
                    ? 'Nível atingido — pronto para resgatar'
                    : `Faltam ${Math.max(0, activeItem.tierRequired - level)} níveis`}
                </div>
              </div>

              {renderPrimaryAction(true)}

              <button
                type="button"
                onClick={() => setBuyLevelsOpen(true)}
                className="w-full min-h-[46px] px-4 py-3 bg-[#0A1733]/90 hover:bg-[#132954] border border-white/25 hover:border-[#FFE600] text-white font-hud font-black text-sm uppercase tracking-wider rounded-sm cursor-pointer transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <TrendingUp className="w-4 h-4 text-[#FFE600] shrink-0" />
                <span>Comprar níveis</span>
              </button>

              {isItemClaimed && activeItem.kind === 'cosmetic' && (
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('locker')}
                  className="w-full min-h-[42px] px-4 py-2 bg-white/8 hover:bg-white/15 border border-white/20 text-slate-100 font-hud font-bold text-xs uppercase tracking-wider rounded-sm cursor-pointer transition-colors whitespace-nowrap"
                >
                  Ver no Vestiário
                </button>
              )}

              {!saveData.hasPremiumPass && (
                <button
                  type="button"
                  onClick={handlePrimaryBuyPass}
                  className="w-full min-h-[42px] px-4 py-2 bg-transparent hover:bg-[#FFE600]/10 border border-[#FFE600]/50 text-[#FFE600] font-hud font-bold text-xs uppercase tracking-wider rounded-sm cursor-pointer transition-colors whitespace-nowrap"
                >
                  Desbloquear Passe Premium
                </button>
              )}
            </aside>
          )}
          </div>
        </div>

        {/* BOTTOM DOCK — 11 PAGES + HORIZONTAL REWARD PROGRESSION CAROUSEL */}
        <section className="pointer-events-auto bp-anim-up space-y-2 pt-2 lg:pt-1 pb-1 shrink-0 bg-[#050B1A]/90 lg:bg-transparent px-2 lg:px-0 rounded-sm lg:rounded-none">
          {/* Pages Navigation Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto bp-scrollbar-hidden py-0.5 min-w-0">
              <button
                type="button"
                aria-label="Página anterior"
                onClick={() => selectPage(passPage - 1)}
                disabled={passPage <= 1}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#09152E]/85 hover:bg-[#132954] disabled:opacity-35 border border-white/20 text-white rounded-sm cursor-pointer disabled:cursor-not-allowed shrink-0 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {SEASON_1_PASS_PAGES.map((pg) => {
                const active = pg.page === passPage;
                const progress = getPageProgressSummary(
                  pg,
                  level,
                  claimedIds,
                  saveData.hasPremiumPass
                );
                return (
                  <button
                    key={pg.page}
                    type="button"
                    data-testid={`bp-page-${pg.page}`}
                    onClick={() => selectPage(pg.page)}
                    className={`relative min-h-[34px] px-2.5 sm:px-3 font-hud text-xs font-black uppercase tracking-wider rounded-sm cursor-pointer shrink-0 transition-colors whitespace-nowrap ${
                      active
                        ? pg.isSecret
                          ? 'bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16]'
                          : 'bg-[#FFE600] text-[#090D16]'
                        : pg.isSecret
                          ? 'bg-[#230E24]/85 text-[#FF8DC1] border border-[#FF2E88]/60 hover:bg-[#3A143C]'
                          : 'bg-[#09152E]/80 text-slate-200 border border-white/15 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    <span>{pg.isSecret ? 'Secreta' : `${pg.page}`}</span>
                    {!active && progress.claimableCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#FFE600] align-middle"
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                aria-label="Próxima página"
                onClick={() => selectPage(passPage + 1)}
                disabled={passPage >= SEASON_1_PASS_PAGES.length}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#09152E]/85 hover:bg-[#132954] disabled:opacity-35 border border-white/20 text-white rounded-sm cursor-pointer disabled:cursor-not-allowed shrink-0 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Rolar carrossel para esquerda"
                onClick={() => scrollCarouselBy(-360)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#09152E]/80 hover:bg-[#132954] border border-white/15 text-slate-200 rounded-sm cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Rolar carrossel para direita"
                onClick={() => scrollCarouselBy(360)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-[#09152E]/80 hover:bg-[#132954] border border-white/15 text-slate-200 rounded-sm cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal Reward Carousel */}
          <div
            ref={carouselRef}
            className="flex items-stretch gap-2.5 overflow-x-auto bp-scrollbar-hidden scroll-smooth snap-x snap-mandatory pb-1"
          >
            {activePageData.items.map((item) => {
              const selected = item.id === activeItem.id;
              const unlocked = level >= item.tierRequired;
              const claimed = claimedIds.includes(item.id);
              const claimable = unlocked && !claimed && (item.free || saveData.hasPremiumPass);
              const rColor = RARITY_COLORS[item.rarity];

              return (
                <button
                  key={item.id}
                  type="button"
                  data-reward-id={item.id}
                  data-testid={`bp-reward-${item.globalIndex}`}
                  onClick={() => setSelectedItemId(item.id)}
                  onDoubleClick={() => {
                    setSelectedItemId(item.id);
                    setViewMode('reward');
                  }}
                  className={`group relative snap-start shrink-0 w-[96px] sm:w-[108px] flex flex-col text-left cursor-pointer transition-transform duration-150 ${
                    selected ? '-translate-y-1' : 'hover:-translate-y-0.5'
                  }`}
                >
                  {/* Animated Premium Selection Ring */}
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="bp-select-ring pointer-events-none absolute -inset-[2px] rounded-sm border-2 border-[#FFE600] shadow-[0_0_20px_rgba(255,230,0,0.45)] z-20"
                    />
                  )}

                  {/* Square Thumbnail Frame */}
                  <div
                    className={`relative w-full aspect-square rounded-sm overflow-hidden flex items-center justify-center p-1.5 border ${
                      selected
                        ? 'bg-[#10234A] border-[#FFE600]'
                        : claimed
                          ? 'bg-[#092018]/85 border-[#22C55E]/50'
                          : claimable
                            ? 'bg-[#132954]/90 border-[#FFE600]/65'
                            : 'bg-[#08132B]/88 border-white/15'
                    }`}
                    style={{
                      borderBottomColor: selected ? '#FFE600' : rColor.hex,
                      borderBottomWidth: '3px',
                    }}
                  >
                    <RewardThumbnail
                      item={item}
                      sizeClass={`w-full h-full ${!unlocked && !claimed ? 'opacity-65' : ''}`}
                      thumbSize={96}
                    />

                    {/* Subtle state indicator corner */}
                    {claimed ? (
                      <span
                        aria-label="Resgatada"
                        className="absolute top-1 right-1 w-5 h-5 rounded-sm bg-[#16A34A] text-white flex items-center justify-center shadow"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : !unlocked ? (
                      <span
                        aria-label="Bloqueada"
                        className="absolute top-1 right-1 w-5 h-5 rounded-sm bg-[#090D16]/80 text-slate-300 flex items-center justify-center"
                      >
                        <Lock className="w-3 h-3" />
                      </span>
                    ) : claimable ? (
                      <span
                        aria-label="Pronta"
                        className="absolute bottom-1 right-1 px-1 py-0.5 rounded-sm bg-[#FFE600] text-[#090D16] font-hud text-[8px] font-black uppercase leading-none shadow"
                      >
                        Resgatar
                      </span>
                    ) : null}

                    {item.free && !claimed && (
                      <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded-sm bg-[#090D16]/85 text-[#4ADE80] font-hud text-[8px] font-black uppercase leading-none">
                        Grátis
                      </span>
                    )}
                  </div>

                  {/* Level Requirement + Short Name Below Thumbnail */}
                  <div className="mt-1 px-0.5">
                    <div
                      className={`font-mono-num text-[10px] font-bold leading-none uppercase ${
                        selected
                          ? 'text-[#FFE600]'
                          : unlocked
                            ? 'text-slate-200'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatTierLabel(item.tierRequired)}
                    </div>
                    <div
                      className={`font-hud text-[11px] font-bold uppercase leading-tight truncate mt-0.5 ${
                        selected ? 'text-white' : 'text-slate-300 group-hover:text-white'
                      }`}
                    >
                      {CAT_LABELS[item.category]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* CELEBRATION BANNER */}
      {passCelebration && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center pt-20">
          <div className="px-6 py-3 bg-[#FFE600] text-[#090D16] font-hud text-xl font-black italic uppercase tracking-wider rounded-sm shadow-[0_14px_40px_rgba(255,212,0,0.5)] bp-anim-pop">
            Passe Premium desbloqueado
          </div>
        </div>
      )}

      {/* MODAL: COMPRAR NÍVEIS */}
      {buyLevelsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Comprar níveis do Passe"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040916]/82 backdrop-blur-sm p-4"
        >
          <div className="max-w-md w-full bg-[#09152E] border border-[#FFE600]/60 rounded-sm p-5 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] bp-anim-pop">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/15">
              <div>
                <div className="text-[11px] font-hud font-bold uppercase tracking-[0.16em] text-[#FFE600]">
                  Progressão rápida
                </div>
                <h3 className="font-hud text-2xl font-black italic uppercase text-white leading-tight">
                  Comprar níveis
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setBuyLevelsOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white bg-white/5 hover:bg-white/15 rounded-sm cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {BUY_LEVEL_PRESETS.map((preset) => {
                const active = selectedBuyLevels === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSelectedBuyLevels(preset)}
                    className={`min-h-[44px] py-2 font-hud text-sm font-black uppercase rounded-sm cursor-pointer transition-colors border ${
                      active
                        ? 'bg-[#FFE600] text-[#090D16] border-[#FFE600]'
                        : 'bg-white/5 text-white border-white/15 hover:border-[#FFE600]/60'
                    }`}
                  >
                    +{preset}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 py-2 border-y border-white/10 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Evolução</span>
                <span className="font-mono-num font-bold text-white">
                  Nv. {buyLevelsQuote.currentLevel} → Nv. {buyLevelsQuote.targetLevel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Preço por nível</span>
                <span className="font-mono-num text-slate-200">
                  {BATTLE_PASS_LEVEL_PRICE.toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Custo total</span>
                <span className="font-mono-num font-black text-[#FFE600] flex items-center gap-1.5">
                  <Coins className="w-4 h-4" />
                  {buyLevelsQuote.costBcoins.toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Seu saldo</span>
                <span className="font-mono-num text-slate-300">
                  {saveData.bcoins.toLocaleString('pt-BR')} B-Coins
                </span>
              </div>
            </div>

            {buyLevelsQuote.reason === 'max_level' ? (
              <div className="text-center text-xs font-semibold text-[#4ADE80] py-2">
                Você já alcançou o nível máximo (100).
              </div>
            ) : buyLevelsQuote.reason === 'insufficient_funds' ? (
              <div className="space-y-2">
                <div className="text-xs text-[#FDA4AF] text-center">
                  Saldo insuficiente para +{buyLevelsQuote.actualLevels} níveis.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBuyLevelsOpen(false);
                    onNavigateTab?.('play');
                  }}
                  className="w-full min-h-[44px] bg-white/10 hover:bg-white/20 text-white font-hud font-black text-sm uppercase tracking-wider rounded-sm cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 text-[#FFE600]" />
                  <span>Jogar para ganhar B-Coins</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="bp-confirm-buy-levels"
                onClick={() => {
                  const ok = onBuyLevels(selectedBuyLevels);
                  if (ok) setBuyLevelsOpen(false);
                }}
                className="w-full min-h-[46px] bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] font-hud font-black text-base uppercase tracking-wider rounded-sm cursor-pointer hover:brightness-105"
              >
                Confirmar +{buyLevelsQuote.actualLevels} níveis
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL: PRESENTEAR PASSE */}
      {giftModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Presentear Passe de Batalha"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040916]/82 backdrop-blur-sm p-4"
        >
          <div className="max-w-md w-full bg-[#09152E] border border-[#38BDF8]/60 rounded-sm p-5 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] bp-anim-pop">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/15">
              <div>
                <div className="text-[11px] font-hud font-bold uppercase tracking-[0.16em] text-[#38BDF8]">
                  Enviar para amigo
                </div>
                <h3 className="font-hud text-2xl font-black italic uppercase text-white leading-tight">
                  Presentear passe
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setGiftModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white bg-white/5 hover:bg-white/15 rounded-sm cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {saveData.friends.length === 0 ? (
              <p className="text-xs text-slate-300 text-center py-4">
                Adicione um amigo na aba Amigos para enviar o Passe de Batalha.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {saveData.friends.map((friend) => {
                  const selected = selectedFriend?.id === friend.id;
                  return (
                    <button
                      key={friend.id}
                      type="button"
                      onClick={() => setSelectedFriendId(friend.id)}
                      className={`w-full min-h-[46px] px-3 py-2 rounded-sm border flex items-center justify-between cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#0F2A54] border-[#38BDF8] text-white'
                          : 'bg-white/5 border-white/10 text-slate-200 hover:border-white/30'
                      }`}
                    >
                      <div className="text-left">
                        <div className="font-hud text-sm font-black uppercase leading-tight">
                          {friend.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          Nv. {friend.level} · {friend.tag}
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#38BDF8] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
              <span className="text-slate-300">Valor do presente</span>
              <span className="font-mono-num font-black text-[#FFE600]">
                {BATTLE_PASS_PRICE.toLocaleString('pt-BR')} B-Coins
              </span>
            </div>

            {saveData.bcoins < BATTLE_PASS_PRICE ? (
              <div className="space-y-2">
                <div className="text-xs text-[#FDA4AF] text-center">
                  Saldo atual: {saveData.bcoins.toLocaleString('pt-BR')} B-Coins.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGiftModalOpen(false);
                    onNavigateTab?.('play');
                  }}
                  className="w-full min-h-[44px] bg-white/10 hover:bg-white/20 text-white font-hud font-black text-sm uppercase tracking-wider rounded-sm cursor-pointer"
                >
                  Jogar para ganhar B-Coins
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!selectedFriend}
                onClick={() => {
                  if (!selectedFriend) return;
                  const ok = onGiftPass(selectedFriend.name);
                  if (ok) setGiftModalOpen(false);
                }}
                className="w-full min-h-[46px] bg-gradient-to-b from-[#38BDF8] to-[#0284C7] disabled:opacity-40 text-white font-hud font-black text-base uppercase tracking-wider rounded-sm cursor-pointer"
              >
                Enviar para {selectedFriend?.name ?? 'amigo'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL: SALDO INSUFICIENTE */}
      {buyCoinsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saldo insuficiente"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040916]/82 backdrop-blur-sm p-4"
        >
          <div className="max-w-md w-full bg-[#09152E] border border-[#FF3366]/60 rounded-sm p-5 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] bp-anim-pop">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/15">
              <h3 className="font-hud text-2xl font-black italic uppercase text-[#FF5C85] flex items-center gap-2">
                <Coins className="w-5 h-5" /> Saldo insuficiente
              </h3>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setBuyCoinsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white bg-white/5 hover:bg-white/15 rounded-sm cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Saldo atual:{' '}
              <strong className="text-[#FFE600] font-mono-num">
                {saveData.bcoins.toLocaleString('pt-BR')} B-Coins
              </strong>
              . Jogue partidas e complete missões para acumular mais B-Coins.
            </p>
            <button
              type="button"
              onClick={() => {
                setBuyCoinsModalOpen(false);
                onNavigateTab?.('play');
              }}
              className="w-full min-h-[46px] bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] font-hud text-base font-black uppercase tracking-wider rounded-sm cursor-pointer"
            >
              Jogar agora
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
