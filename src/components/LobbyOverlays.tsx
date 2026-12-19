import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Coins,
  Gift,
  Snowflake,
  Crosshair,
  Crown,
  Flame,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Mic,
  MicOff,
  Monitor,
  Newspaper,
  PackageOpen,
  Pencil,
  Play,
  Plus,
  Save,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Shuffle,
  Sliders,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';
import { VoiceStatus } from '../audio/voiceChat';
import {
  BATTLE_PASS_BUNDLE_PRICE,
  BATTLE_PASS_PRICE,
  BATTLE_PASS_TIERS,
  COSMETICS,
  DEFAULT_META,
  getCosmetic,
  getDailyShopSchedule,
  QUESTS,
  RARITY_COLORS,
} from '../data/catalog';
import {
  CHRISTMAS_SHOP_KITS,
  SEASON_1_END_LABEL,
  SEASON_1_PASS_ITEMS,
  SEASON_1_PASS_PAGES,
  getSeasonCountdown,
  getSortedNews,
  getUnreadNewsCount,
  isNewsEntryNew,
} from '../data/season1Data';
import { getAccountStatusSummary } from '../state/accountLogic';
import { QUICK_CHAT_PRESETS } from '../state/roomSync';
import { getLevelFromXp } from '../state/storage';
import { evaluatePartyForMode } from '../game/rules';
import {
  BattlePassReward,
  BuildRule,
  CosmeticItem,
  CosmeticType,
  FpsLimitOption,
  GameMode,
  GameSettings,
  GraphicsQuality,
  LobbyTab,
  LodDistanceOption,
  MobileHudControlKey,
  MobileHudControlPlacement,
  NewsCategory,
  PartyMember,
  PlayerSaveData,
  QuickChatMessage,
  RoomState,
  ChristmasShopKit,
  BattlePassItemEntry,
} from '../types/game';
import { CosmeticThumbnail } from './CosmeticThumbnail';

const MODE_LABELS: Record<GameMode, string> = {
  solo: 'SOLO',
  duo: 'DUPLA',
  trio: 'TRIO',
  squad: 'ESQUADRÃO',
  team_rumble: 'EQUIPE TUMULTO',
};

const FPS_OPTIONS: FpsLimitOption[] = [30, 60, 90, 120, 144, 165, 200];

const MOBILE_HUD_LABELS: Record<MobileHudControlKey, string> = {
  joystick: 'Joystick',
  fire: 'Atirar',
  ads: 'Mirar (ADS)',
  jump: 'Pular',
  sprint: 'Correr',
  crouch: 'Agachar',
  reload: 'Recarregar',
  build: 'Construir',
  interact: 'Interagir',
};

const DEFAULT_MOBILE_PLACEMENT: MobileHudControlPlacement = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  opacity: 0.96,
};

interface LobbyOverlaysProps {
  activeTab: LobbyTab;
  saveData: PlayerSaveData;
  mode: GameMode;
  buildRule: BuildRule;
  party: PartyMember[];
  voiceStatus: VoiceStatus;
  activeRoom: RoomState | null;
  quickChats: QuickChatMessage[];
  passCelebration: boolean;
  selfReady?: boolean;
  wsConnected?: boolean;
  wsOnlineCount?: number;
  onToggleReady?: () => void;
  onTrimPartyToMode?: (mode: GameMode) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectBuildRule: (rule: BuildRule) => void;
  onStartMatch: () => void;
  onTriggerEmote: () => void;
  onBuyCosmetic: (item: CosmeticItem) => void;
  onEquipCosmetic: (item: CosmeticItem) => void;
  onBuyPremiumPass: () => void;
  onBuyPassBundle50: () => void;
  onClaimPassReward: (tier: number, track: 'free' | 'premium') => void;
  onPreviewBattlePassItem: (reward: BattlePassReward, track: 'free' | 'premium') => void;
  onPreviewLockerItem?: (item: CosmeticItem) => void;
  onAddFriend: (name: string) => void;
  onInviteFriend: (friendId: string) => void;
  onRemoveFromParty: (memberId: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => boolean;
  onLeaveRoom: () => void;
  onSendQuickChat: (text: string) => void;
  onUpdateVoiceSettings: (patch: Partial<PlayerSaveData['voiceSettings']>) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdatePlayerName: (name: string) => void;
  onClaimMidgardSecret: () => void;
  onNavigateTab?: (tab: LobbyTab) => void;
  accountSaving?: boolean;
  accountError?: string | null;
  accountNotice?: string | null;
  onSaveAccount?: (name: string, email: string, password: string) => void | Promise<void>;
  onGoogleSyncAccount?: () => void | Promise<void>;
  onSignOutAccount?: () => void | Promise<void>;
  onMarkNewsRead?: (id: string) => void;
  onMarkAllNewsRead?: () => void;
  onBuyChristmasKit?: (kit: ChristmasShopKit) => void;
  onClaimPassItem?: (item: BattlePassItemEntry) => void;
}

interface BattlePassErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface BattlePassErrorBoundaryState {
  hasError: boolean;
}

class BattlePassErrorBoundary extends React.Component<
  BattlePassErrorBoundaryProps,
  BattlePassErrorBoundaryState
> {
  constructor(props: BattlePassErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BattlePassErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[BattlePassErrorBoundary] Erro capturado no Passe de Batalha:', error);
  }

  componentDidUpdate(prevProps: BattlePassErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 pointer-events-none flex items-center justify-center p-4">
          <div className="pointer-events-auto max-w-md w-full boom-metal-bg comic-plate-lg border-[#FFE600] p-6 text-center space-y-4">
            <div className="mx-auto w-24 h-24 bg-[#64748B] border-4 border-[#0A0A0A] flex flex-col items-center justify-center shadow-[4px_4px_0_#0A0A0A]">
              <span className="font-display text-xs font-black text-white leading-tight">SEM</span>
              <span className="font-display text-sm font-black text-[#FFE600] leading-tight">MODELO</span>
            </div>
            <h3 className="font-display text-xl font-black italic text-white comic-text-stroke">
              PRÉVIA 3D INDISPONÍVEL NESTA SKIN
            </h3>
            <p className="text-xs text-slate-200 leading-relaxed">
              O modelo 3D deste item falhou ao carregar, mas o Passe de Batalha continua funcionando normalmente.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-6 py-2.5 min-h-[44px] -skew-x-6 comic-plate boom-btn-cta font-display text-sm font-black cursor-pointer"
            >
              <span className="skew-x-6 inline-block">TENTAR NOVAMENTE</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const LobbyOverlays: React.FC<LobbyOverlaysProps> = ({
  activeTab,
  saveData,
  mode,
  buildRule,
  party,
  voiceStatus,
  activeRoom,
  quickChats,
  passCelebration,
  onSelectMode,
  onSelectBuildRule,
  onStartMatch,
  onTriggerEmote,
  onBuyCosmetic,
  onEquipCosmetic,
  onBuyPremiumPass,
  onBuyPassBundle50,
  onClaimPassReward,
  onPreviewBattlePassItem,
  onAddFriend,
  onInviteFriend,
  onRemoveFromParty,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendQuickChat,
  onUpdateVoiceSettings,
  onUpdateSettings,
  onUpdatePlayerName,
  onClaimMidgardSecret,
  onNavigateTab,
  accountSaving = false,
  accountError = null,
  accountNotice = null,
  onSaveAccount,
  onGoogleSyncAccount,
  onSignOutAccount,
  selfReady = true,
  wsConnected = false,
  wsOnlineCount = 1,
  onToggleReady,
  onTrimPartyToMode,
  onPreviewLockerItem,
  onMarkNewsRead,
  onMarkAllNewsRead,
  onBuyChristmasKit,
  onClaimPassItem,
}) => {
  const [lockerFilter, setLockerFilter] = useState<CosmeticType | 'pass_exclusive'>('skin');
  const [selectedHudControl, setSelectedHudControl] = useState<MobileHudControlKey>('fire');
  const [friendInput, setFriendInput] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(saveData.playerName);
  const [accName, setAccName] = useState(saveData.account?.displayName ?? saveData.playerName);
  const [accEmail, setAccEmail] = useState(saveData.account?.email ?? '');
  const [accPassword, setAccPassword] = useState('');
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [buyCoinsModalOpen, setBuyCoinsModalOpen] = useState(false);
  const [passPage, setPassPage] = useState(1);
  const [selectedTier, setSelectedTier] = useState(1);
  const [selectedPassItemId, setSelectedPassItemId] = useState<string>(SEASON_1_PASS_ITEMS[0].id);
  const [selectedTrack, setSelectedTrack] = useState<'free' | 'premium'>('premium');
  const [newsFilter, setNewsFilter] = useState<NewsCategory | 'todos'>('todos');
  const [seasonCountdown, setSeasonCountdown] = useState(() => getSeasonCountdown());
  const [shopNow, setShopNow] = useState<Date>(() => new Date());
  const [boughtConfettiAt, setBoughtConfettiAt] = useState(0);
  const [testerPos, setTesterPos] = useState({ x: 50, y: 50 });
  const [testerAds, setTesterAds] = useState(false);
  const testerLastRef = useRef<{ x: number; y: number } | null>(null);

  const { level, currentXp, nextLevelXp } = getLevelFromXp(saveData.xp);
  const accountStatus = getAccountStatusSummary(saveData);
  const partyFit = evaluatePartyForMode(mode, party);

  useEffect(() => {
    setNameDraft(saveData.playerName);
  }, [saveData.playerName]);

  useEffect(() => {
    if (saveData.account?.email) {
      setAccEmail(saveData.account.email);
    }
    if (saveData.account?.displayName) {
      setAccName(saveData.account.displayName);
    }
  }, [saveData.account?.email, saveData.account?.displayName]);

  useEffect(() => {
    if (activeTab !== 'shop') return;
    setShopNow(new Date());
    const id = window.setInterval(() => setShopNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [activeTab]);

  useEffect(() => {
    if (!boughtConfettiAt) return;
    const id = window.setTimeout(() => setBoughtConfettiAt(0), 1800);
    return () => window.clearTimeout(id);
  }, [boughtConfettiAt]);

  useEffect(() => {
    const id = window.setInterval(() => setSeasonCountdown(getSeasonCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const isEquipped = (item: CosmeticItem) => {
    if (item.type === 'skin') return saveData.equippedSkin === item.id;
    if (item.type === 'backbling') return saveData.equippedBackBling === item.id;
    if (item.type === 'pickaxe') return saveData.equippedPickaxe === item.id;
    if (item.type === 'glider') return saveData.equippedGlider === item.id;
    if (item.type === 'wrap') return saveData.equippedWrap === item.id;
    if (item.type === 'weapon_skin') return saveData.equippedWeaponSkin === item.id;
    if (item.type === 'spray') return saveData.equippedSpray === item.id;
    if (item.type === 'music_track') return saveData.equippedMusic === item.id;
    if (item.type === 'loading_screen') return saveData.equippedLoadingScreen === item.id;
    if (item.type === 'banner') return saveData.equippedBanner === item.id;
    if (item.type === 'icon') return saveData.equippedIcon === item.id;
    return saveData.equippedEmote === item.id;
  };

  useEffect(() => {
    if (activeTab !== 'battlepass') return;
    try {
      if (passPage === 11) {
        onPreviewBattlePassItem(
          {
            tier: 100,
            page: 10,
            xpRequired: 0,
            premiumReward: {
              kind: 'cosmetic',
              cosmeticId: 'skin_midgard',
              label: 'Midgärd — Guerreiro Arco-Íris',
              rarity: 'mythic',
            },
          },
          'premium'
        );
        return;
      }
      const tierObj = BATTLE_PASS_TIERS.find((t) => t.tier === selectedTier) ?? BATTLE_PASS_TIERS[0];
      const effectiveTrack =
        selectedTrack === 'free' && !tierObj.freeReward ? 'premium' : selectedTrack;
      onPreviewBattlePassItem(tierObj, effectiveTrack);
    } catch (err) {
      console.warn('[BattlePass] Erro ao atualizar prévia 3D:', err);
    }
  }, [activeTab, passPage, selectedTier, selectedTrack, onPreviewBattlePassItem]);

  useEffect(() => {
    if (activeTab !== 'locker' || !onPreviewLockerItem) return;
    const activeId =
      lockerFilter === 'backbling'
        ? saveData.equippedBackBling
        : lockerFilter === 'pickaxe'
          ? saveData.equippedPickaxe
          : lockerFilter === 'glider'
            ? saveData.equippedGlider
            : lockerFilter === 'wrap'
              ? saveData.equippedWrap
              : lockerFilter === 'emote'
                ? saveData.equippedEmote
                : lockerFilter === 'spray'
                  ? saveData.equippedSpray
                  : saveData.equippedSkin;
    onPreviewLockerItem(getCosmetic(activeId));
  }, [
    activeTab,
    lockerFilter,
    saveData.equippedSkin,
    saveData.equippedBackBling,
    saveData.equippedPickaxe,
    saveData.equippedGlider,
    saveData.equippedWrap,
    saveData.equippedEmote,
    saveData.equippedSpray,
    onPreviewLockerItem,
  ]);

  if (activeTab === 'play') {
    return (
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pt-12 pb-2 px-2.5 [@media(min-height:540px)]:pt-20 [@media(min-height:540px)]:pb-6 [@media(min-height:540px)]:px-6">
        {/* Top Row: Fortnite Pass Card & Squad Box */}
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="pointer-events-auto w-52 [@media(min-height:540px)]:w-76 fn-card rounded-2xl p-2 [@media(min-height:540px)]:p-4">
            <div>
              {/* Inline Player Name Editor */}
              <div className="flex items-center justify-between gap-1.5 mb-1.5 [@media(min-height:540px)]:mb-2 pb-1 [@media(min-height:540px)]:pb-1.5 border-b border-white/15">
                {editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (nameDraft.trim()) {
                        onUpdatePlayerName(nameDraft.trim());
                      }
                      setEditingName(false);
                    }}
                    className="flex items-center gap-1 w-full"
                  >
                    <input
                      type="text"
                      maxLength={15}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      autoFocus
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#081226] border-2 border-[#00D4FF] text-xs font-hud font-black text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="fn-btn px-2.5 py-1 rounded-lg bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white hud-btn-fn cursor-pointer"
                      title="Salvar nome"
                    >
                      <Check className="w-3.5 h-3.5 hud-icon-shadow" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-[10px] [@media(min-height:540px)]:text-[11px] font-hud font-black text-[#38BDF8] fn-text-outline">JOGADOR:</span>
                      <span
                        className={`font-hud text-xs [@media(min-height:540px)]:text-sm font-black truncate fn-text-outline ${
                          saveData.isDev ? '!text-[#FFE600]' : 'text-white'
                        }`}
                      >
                        {saveData.isDev ? `👑 ${saveData.playerName} [DEV]` : saveData.playerName}
                      </span>
                    </div>
                    {!saveData.isDev && (
                      <button
                        onClick={() => {
                          setNameDraft(saveData.playerName);
                          setEditingName(true);
                        }}
                        className="fn-btn px-2 [@media(min-height:540px)]:px-2.5 py-0.5 [@media(min-height:540px)]:py-1 rounded-xl bg-gradient-to-b from-[#1A3360] to-[#0D1E3D] hover:from-[#FFE600] hover:to-[#FF9500] text-white border border-white/25 cursor-pointer shrink-0 flex items-center gap-1 font-hud text-[10px] [@media(min-height:540px)]:text-[11px] font-black fn-text-outline shadow-md"
                        title="Editar nome"
                      >
                        <Pencil className="w-3 h-3 hud-icon-shadow" />
                        <span className="hidden [@media(min-height:540px)]:inline">EDITAR NOME</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center justify-between mb-1 [@media(min-height:540px)]:mb-1.5">
                <h2 className="font-hud text-[11px] [@media(min-height:540px)]:text-sm font-black uppercase text-[#FFE600] fn-text-outline !text-[#FFE600]">
                  PASSE · NV {level}/100
                </h2>
                <span className="font-mono-num text-[10px] [@media(min-height:540px)]:text-[11px] font-black text-[#38BDF8] fn-text-outline !text-[#38BDF8]">
                  {currentXp}/{nextLevelXp} XP
                </span>
              </div>
              <div className="w-full h-2 [@media(min-height:540px)]:h-3 rounded-full bg-[#060D1A] border border-white/20 overflow-hidden mb-1.5 [@media(min-height:540px)]:mb-2.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FFE600] via-[#FFC400] to-[#FF9500]"
                  style={{ width: `${Math.min(100, (currentXp / nextLevelXp) * 100)}%` }}
                />
              </div>
              <div className="space-y-1.5 hidden [@media(min-height:540px)]:block">
                {QUESTS.slice(0, 3).map((q) => {
                  const prog = saveData.questProgress[q.id] ?? 0;
                  const done = saveData.completedQuests.includes(q.id);
                  return (
                    <div key={q.id} className="text-xs flex items-center justify-between text-slate-100">
                      <span className={done ? 'line-through text-slate-400 truncate' : 'truncate font-medium'}>
                        {q.title}
                      </span>
                      <span className="font-mono-num text-[#38BDF8] font-bold ml-1">
                        {Math.min(prog, q.target)}/{q.target}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="hidden [@media(min-height:540px)]:flex mt-2 pt-2 border-t border-white/15 items-center justify-between text-[11px] text-slate-200">
                <span>Vitórias: <strong className="text-white font-mono-num">{saveData.stats.wins}</strong></span>
                <span>·</span>
                <span>Elims: <strong className="text-white font-mono-num">{saveData.stats.eliminations}</strong></span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab?.('account')}
                className={`fn-btn mt-1 [@media(min-height:540px)]:mt-2 w-full px-2.5 [@media(min-height:540px)]:px-3 py-1 [@media(min-height:540px)]:py-1.5 rounded-xl border-2 flex items-center justify-between gap-1.5 text-[10px] [@media(min-height:540px)]:text-[11px] font-hud font-black uppercase tracking-wide cursor-pointer shadow-md fn-text-outline ${
                  accountStatus.isSaved
                    ? 'bg-gradient-to-r from-[#16A34A]/85 to-[#22C55E]/85 border-white/50 text-white'
                    : 'bg-gradient-to-r from-[#E11D48]/90 to-[#FF416C]/90 border-white/60 text-white'
                }`}
              >
                <span className="flex items-center gap-1 truncate">
                  {accountStatus.isSaved ? (
                    <Cloud className="w-3 h-3 [@media(min-height:540px)]:w-3.5 [@media(min-height:540px)]:h-3.5 shrink-0 hud-icon-shadow" />
                  ) : (
                    <CloudOff className="w-3 h-3 [@media(min-height:540px)]:w-3.5 [@media(min-height:540px)]:h-3.5 shrink-0 hud-icon-shadow" />
                  )}
                  <span className="truncate">{accountStatus.badgeLabel}</span>
                </span>
                <span className="underline shrink-0">
                  {accountStatus.isSaved ? 'VER' : 'SALVAR'}
                </span>
              </button>
            </div>
          </div>

          {/* Squad & Voice Panel */}
          <div className="pointer-events-auto w-52 [@media(min-height:540px)]:w-80 fn-card rounded-2xl p-2 [@media(min-height:540px)]:p-4">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1.5 [@media(min-height:540px)]:mb-2">
                <h2 className="font-hud text-[11px] [@media(min-height:540px)]:text-sm font-black uppercase text-white fn-text-outline truncate">
                  GRUPO & VOZ ({party.length}/{partyFit.maxMembers})
                </h2>
                <div className="flex items-center gap-1">
                  {onToggleReady && (
                    <button
                      type="button"
                      onClick={onToggleReady}
                      className={`fn-btn px-2 py-0.5 [@media(min-height:540px)]:py-1 rounded-xl text-[10px] font-hud font-black cursor-pointer min-h-[26px] [@media(min-height:540px)]:min-h-[30px] hud-btn-fn fn-text-outline ${
                        selfReady
                          ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white'
                          : 'bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white'
                      }`}
                    >
                      {selfReady ? 'PRONTO' : 'PAUSA'}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      onUpdateVoiceSettings({ enabled: !saveData.voiceSettings.enabled })
                    }
                    className={`fn-btn px-2 py-0.5 [@media(min-height:540px)]:py-1 rounded-xl text-[10px] font-hud font-black flex items-center gap-1 cursor-pointer min-h-[26px] [@media(min-height:540px)]:min-h-[30px] hud-btn-fn fn-text-outline ${
                      saveData.voiceSettings.enabled
                        ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white'
                        : 'bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-slate-200'
                    }`}
                  >
                    {saveData.voiceSettings.enabled ? <Mic className="w-3 h-3 hud-icon-shadow" /> : <MicOff className="w-3 h-3 hud-icon-shadow" />}
                    <span>{saveData.voiceSettings.enabled ? 'VOZ' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              {activeRoom && (
                <div className="mb-1.5 px-2.5 py-1 rounded-xl bg-[#081226] border border-[#FFD400] flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-mono-num font-black text-[#FFE600] truncate">
                    SALA: {activeRoom.code} · {wsConnected ? `WS (${wsOnlineCount})` : 'ABA'}
                  </span>
                  <button
                    onClick={onLeaveRoom}
                    className="text-slate-300 hover:text-[#FF3366] font-bold cursor-pointer shrink-0"
                  >
                    Sair
                  </button>
                </div>
              )}

              <div className="space-y-1 [@media(min-height:540px)]:space-y-1.5 max-h-20 [@media(min-height:540px)]:max-h-28 overflow-y-auto">
                {party.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-2 [@media(min-height:540px)]:px-2.5 py-0.5 [@media(min-height:540px)]:py-1 rounded-xl bg-[#081226]/90 border border-white/15 text-[10px] [@media(min-height:540px)]:text-[11px] gap-1"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Volume2
                        className={`w-3 h-3 shrink-0 hud-icon-shadow ${
                          m.isPlayer && voiceStatus.speaking ? 'text-[#2EE56B]' : 'text-[#38BDF8]'
                        }`}
                      />
                      {(m.isLeader || m.isPlayer) && (
                        <Crown className="w-3 h-3 shrink-0 text-[#FFE600]" />
                      )}
                      <span className="truncate font-bold text-white fn-text-outline">{m.name}</span>
                      {m.isBot && (
                        <span className="px-1 py-0.5 rounded bg-slate-700 text-[9px] font-mono-num font-bold text-slate-200 shrink-0">
                          IA
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          m.ready ? 'bg-[#2EE56B]' : 'bg-[#FBBF24]'
                        }`}
                        title={m.ready ? 'Pronto' : 'Aguardando'}
                      />
                      {!m.isPlayer && (
                        <button
                          onClick={() => onRemoveFromParty(m.id)}
                          className="text-slate-400 hover:text-[#FF3366] cursor-pointer p-0.5"
                          title="Remover do grupo"
                        >
                          <UserMinus className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Current Skin Card + GOLD BOOM Banner + Island Banner + Mode & Giant Fortnite Play CTA */}
        <div className="flex flex-row items-end justify-between gap-2 sm:gap-2.5">
          <div className="flex flex-col gap-1.5 sm:gap-2 max-w-[235px] sm:max-w-md">
            {/* CURRENT SKIN CARD + TROCAR SKIN BUTTON */}
            <div className="pointer-events-auto fn-card rounded-2xl border-[#00D4FF]/80 p-1.5 [@media(min-height:540px)]:p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CosmeticThumbnail
                    previewKey={saveData.equippedSkin}
                    rarity={getCosmetic(saveData.equippedSkin).rarity}
                    size={52}
                    className="w-8 h-8 [@media(min-height:540px)]:w-10 [@media(min-height:540px)]:h-10 rounded-xl border-2 border-white/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[9px] [@media(min-height:540px)]:text-[10px] font-hud font-black text-[#38BDF8] flex items-center gap-1 fn-text-outline !text-[#38BDF8]">
                      <Shirt className="w-3 h-3 shrink-0 hud-icon-shadow" />
                      SKIN ATUAL
                    </div>
                    <div className="font-hud text-xs [@media(min-height:540px)]:text-sm font-black text-white truncate fn-text-outline">
                      {getCosmetic(saveData.equippedSkin).name}
                    </div>
                    {saveData.equippedSkin === 'default' && (
                      <div className="hidden [@media(min-height:540px)]:inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#00D4FF]/20 border border-[#00D4FF] text-[10px] font-bold text-[#38BDF8]">
                        Você está usando Skin Default
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onNavigateTab?.('locker')}
                  className="fn-btn px-2.5 [@media(min-height:540px)]:px-4 py-1 [@media(min-height:540px)]:py-1.5 min-h-[30px] [@media(min-height:540px)]:min-h-[38px] rounded-xl bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white hud-btn-fn fn-text-outline font-hud text-[11px] [@media(min-height:540px)]:text-xs font-black uppercase whitespace-nowrap cursor-pointer shrink-0"
                >
                  Trocar Skin
                </button>
              </div>
            </div>

            {/* GOLD BOOM EVENT BANNER */}
            <div className="hidden [@media(min-height:460px)]:block pointer-events-auto rounded-2xl bg-gradient-to-r from-[#451A03]/95 via-[#78350F]/95 to-[#451A03]/95 border-2 border-[#FFD400] shadow-[0_8px_22px_rgba(0,0,0,0.5)] p-1.5 [@media(min-height:540px)]:p-2.5">
              <div className="flex items-center gap-2">
                <div className="flex -space-x-2 shrink-0">
                  <CosmeticThumbnail
                    previewKey="pick_bisteca_dourada"
                    rarity="legendary"
                    size={54}
                    className="w-8 h-8 [@media(min-height:540px)]:w-10 [@media(min-height:540px)]:h-10 rounded-xl border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="skin_joreu_dourado"
                    rarity="legendary"
                    size={54}
                    className="w-8 h-8 [@media(min-height:540px)]:w-10 [@media(min-height:540px)]:h-10 rounded-xl border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="weapon_ar67_gold"
                    rarity="legendary"
                    size={54}
                    className="w-8 h-8 [@media(min-height:540px)]:w-10 [@media(min-height:540px)]:h-10 rounded-xl border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="back_raio_red_lock"
                    rarity="legendary"
                    size={54}
                    className="w-8 h-8 [@media(min-height:540px)]:w-10 [@media(min-height:540px)]:h-10 rounded-xl border-2 border-[#FFD400]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-xs [@media(min-height:540px)]:text-sm font-black uppercase text-[#FFE600] flex items-center gap-1 fn-text-outline !text-[#FFE600]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 hud-icon-shadow" />
                      GOLD BOOM - SÓ NOS BAÚS
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#0A0A0A]/85 border border-[#FFD400] text-[10px] font-mono-num font-black text-[#FFE600] whitespace-nowrap">
                      Baús: {saveData.chestsOpened}
                    </span>
                  </div>
                  <div className="hidden [@media(min-height:580px)]:block text-[10px] text-amber-100 leading-tight mt-0.5">
                    Picareta Dourada de Bisteca (0,000322%) · Joréu Dourado (0,000000232%) · AR-67 Dourada (0,230%) · Mochila Raio Red Lock (0,000456%)
                  </div>
                </div>
              </div>
            </div>

              <div className="hidden [@media(min-height:620px)]:block pointer-events-auto fn-card rounded-2xl px-4 py-2 text-xs text-slate-200">
              <div>
                <span className="font-hud text-sm font-black text-[#FFE600] fn-text-outline !text-[#FFE600]">
                  ILHA 2200m · 7 POIs + CASTELO REAL · 2 CHEFÕES
                </span>
                <div className="text-[11px] text-slate-300">
                  Caverna Esquecida · Vulcão Ativo · Fazenda Fria · Palácio Real · Castelo Real · Cachoeira Colorida · Ponte Britânica
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-1.5 [@media(min-height:540px)]:gap-2 shrink-0">
            <div className="flex items-center justify-end gap-1.5 [@media(min-height:540px)]:gap-2">
              <button
                onClick={onTriggerEmote}
                className="fn-btn px-3 [@media(min-height:540px)]:px-4 py-1.5 [@media(min-height:540px)]:py-2 min-h-[34px] [@media(min-height:540px)]:min-h-[46px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0E1E3B] text-[11px] [@media(min-height:540px)]:text-sm font-hud font-black uppercase text-[#FFE600] fn-text-outline !text-[#FFE600] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 [@media(min-height:540px)]:w-4 [@media(min-height:540px)]:h-4 hud-icon-shadow" />
                <span>EMOTE</span>
              </button>

              <button
                onClick={() => setModeModalOpen(true)}
                className="fn-btn px-3 [@media(min-height:540px)]:px-4 py-1.5 [@media(min-height:540px)]:py-2 min-h-[34px] [@media(min-height:540px)]:min-h-[46px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#0E254B] to-[#08152E] border-[#00E5FF] text-[11px] [@media(min-height:540px)]:text-sm font-hud font-black uppercase text-white fn-text-outline flex items-center gap-1.5 cursor-pointer"
              >
                <span className="text-[#38BDF8]">MODO:</span>
                <span className="text-[#FFE600] max-w-[165px] sm:max-w-none truncate">
                  {MODE_LABELS[mode]} · {buildRule === 'build' ? 'COM CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'}
                </span>
              </button>
            </div>

            <button
              onClick={onStartMatch}
              className="fn-btn w-auto px-5 [@media(min-height:540px)]:px-11 py-2 [@media(min-height:540px)]:py-4 min-h-[44px] [@media(min-height:540px)]:min-h-[60px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] via-[#FFC400] to-[#FF9500] border-2 border-white/85 shadow-[0_10px_28px_rgba(255,170,0,0.48)] font-hud text-base [@media(min-height:540px)]:text-2xl font-black uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer fn-text-outline whitespace-nowrap"
            >
              <Play className="w-5 h-5 [@media(min-height:540px)]:w-6 [@media(min-height:540px)]:h-6 fill-white hud-icon-shadow" />
              <span>
                JOGAR ({MODE_LABELS[mode]} · {buildRule === 'build' ? 'CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'})
              </span>
            </button>
          </div>
        </div>

        {/* MODAL SELEÇÃO DE MODO (5 MODOS INCLUINDO EQUIPE TUMULTO 20v20 × COM/SEM CONSTRUÇÃO) */}
        {modeModalOpen && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-3 sm:p-4 overflow-y-auto">
            <div className="fn-card rounded-3xl max-w-3xl w-full p-4 sm:p-6 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b-2 border-[#FFD400]/40">
                <div>
                  <div className="text-xs font-hud font-black uppercase text-[#38BDF8] fn-text-outline !text-[#38BDF8]">
                    CONFIGURE SUA PARTIDA NA ILHA ROYALE
                  </div>
                  <h2 className="font-hud text-2xl sm:text-3xl font-black uppercase text-white fn-text-outline">
                    SELEÇÃO DE MODO
                  </h2>
                </div>
                <button
                  onClick={() => setModeModalOpen(false)}
                  className="fn-btn px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white font-hud text-xs font-black hud-btn-fn fn-text-outline cursor-pointer"
                >
                  FECHAR
                </button>
              </div>

              {!partyFit.allowed && partyFit.reason && (
                <div className="mb-4 p-3 rounded-2xl bg-[#FF3366]/15 border-2 border-[#FF3366] flex flex-wrap items-center justify-between gap-2 text-xs text-white">
                  <span className="font-bold">{partyFit.reason}</span>
                  {onTrimPartyToMode && (
                    <button
                      type="button"
                      onClick={() => onTrimPartyToMode(mode)}
                      className="fn-btn px-3 py-1.5 rounded-xl bg-[#FFE600] text-[#090D16] font-hud font-black uppercase cursor-pointer"
                    >
                      Ajustar grupo para {partyFit.maxMembers}
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                {/* Coluna 1: Modos de Jogo */}
                <div className="bg-[#081226]/90 rounded-2xl border border-white/15 p-3.5 space-y-2">
                  <div className="text-xs font-hud font-black uppercase text-[#FFE600] mb-2 fn-text-outline !text-[#FFE600]">
                    1. MODO & TAMANHO DO TIME
                  </div>
                  {(
                    [
                      ['solo', 'SOLO', '1 jogador por equipe · Todos contra todos'],
                      ['duo', 'DUPLA', '2 jogadores por equipe · Com sistema de reviver'],
                      ['trio', 'TRIO', '3 jogadores por equipe · Ação tática coordenada'],
                      ['squad', 'ESQUADRÃO', '4 jogadores por equipe · Guerra total na ilha'],
                      ['team_rumble', 'EQUIPE TUMULTO (20v20)', '20 vs 20 com respawn instantâneo e meta de abates!'],
                    ] as Array<[GameMode, string, string]>
                  ).map(([mId, label, desc]) => (
                    <button
                      key={mId}
                      onClick={() => onSelectMode(mId)}
                      className={`fn-btn w-full text-left p-3 rounded-xl border-2 cursor-pointer ${
                        mode === mId
                          ? mId === 'team_rumble'
                            ? 'bg-gradient-to-r from-[#FF2E88] to-[#7C3AED] text-white border-white/85 shadow-lg'
                            : 'bg-gradient-to-r from-[#00E5FF] to-[#0284C7] text-white border-white/80 shadow-lg'
                          : 'bg-[#122447] text-white border-white/10 hover:border-[#38BDF8]'
                      }`}
                    >
                      <div className="font-hud text-base font-black fn-text-outline">{label}</div>
                      <div className={`text-[11px] ${mode === mId ? 'text-sky-50 font-bold' : 'text-slate-300'}`}>
                        {desc}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Coluna 2: Construção & Meta Equipe Tumulto */}
                <div className="bg-[#081226]/90 rounded-2xl border border-white/15 p-3.5 space-y-2 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="text-xs font-hud font-black uppercase text-[#FFE600] mb-2 fn-text-outline !text-[#FFE600]">
                      2. REGRA DE CONSTRUÇÃO
                    </div>
                    {(
                      [
                        ['build', 'COM CONSTRUÇÃO', 'Construa paredes, pisos, rampas e cones com madeira, pedra e metal.'],
                        ['no_build', 'SEM CONSTRUÇÃO', 'Combate puro focado em mira, terreno, interiores e cobertura natural!'],
                      ] as Array<[BuildRule, string, string]>
                    ).map(([rId, label, desc]) => (
                      <button
                        key={rId}
                        onClick={() => onSelectBuildRule(rId)}
                        className={`fn-btn w-full text-left p-3.5 rounded-xl border-2 cursor-pointer ${
                          buildRule === rId
                            ? 'bg-gradient-to-r from-[#FFE600] to-[#FF9500] text-white border-white/85 shadow-lg'
                            : 'bg-[#122447] text-white border-white/10 hover:border-[#FFE600]'
                        }`}
                      >
                        <div className="font-hud text-base font-black fn-text-outline">{label}</div>
                        <div className={`text-[11px] ${buildRule === rId ? 'text-amber-50 font-bold' : 'text-slate-300'}`}>
                          {desc}
                        </div>
                      </button>
                    ))}

                    {mode === 'team_rumble' && (
                      <div className="p-3 rounded-xl bg-[#122447] border border-[#FF2E88]/70 space-y-2 mt-2">
                        <div className="text-[11px] font-hud font-black uppercase text-[#FFE600]">
                          META DE ABATES (EQUIPE TUMULTO)
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {([50, 75, 100] as const).map((limit) => {
                            const active = (saveData.settings.teamRumbleScoreLimit ?? 50) === limit;
                            return (
                              <button
                                key={limit}
                                type="button"
                                onClick={() => onUpdateSettings({ teamRumbleScoreLimit: limit })}
                                className={`fn-btn py-2 rounded-lg font-mono-num text-xs font-black border cursor-pointer ${
                                  active
                                    ? 'bg-[#FF2E88] text-white border-white'
                                    : 'bg-[#081226] text-slate-300 border-white/15'
                                }`}
                              >
                                {limit} ABATES
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-[#122447] border-2 border-[#00E5FF] mt-3">
                    <div className="text-[10px] font-hud font-black text-[#38BDF8]">RESUMO SELECIONADO</div>
                    <div className="font-hud text-base font-black text-white fn-text-outline">
                      {MODE_LABELS[mode]} · {buildRule === 'build' ? 'COM CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  onClick={() => setModeModalOpen(false)}
                  className="fn-btn px-5 py-2.5 min-h-[44px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-white font-hud text-sm font-black uppercase fn-text-outline cursor-pointer"
                >
                  <span>CONFIRMAR</span>
                </button>
                <button
                  onClick={() => {
                    if (!partyFit.allowed && onTrimPartyToMode) {
                      onTrimPartyToMode(mode);
                    }
                    setModeModalOpen(false);
                    onStartMatch();
                  }}
                  className="fn-btn px-7 py-2.5 min-h-[44px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-base font-black uppercase fn-text-outline cursor-pointer flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-white hud-icon-shadow" />
                  <span>JOGAR AGORA</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ABA NOTÍCIAS — TEMPORADA 1 GUERREIROS BRITÂNICOS & GOLD BOOM
  // =========================================================================
  if (activeTab === 'news') {
    const readIds = saveData.newsReadIds ?? [];
    const unreadCount = getUnreadNewsCount(readIds);
    const filteredNews = getSortedNews(newsFilter);
    const CATEGORY_META: Record<NewsCategory | 'todos', { label: string; color: string }> = {
      todos: { label: 'Todos', color: '#FFE600' },
      novidades: { label: 'Novidades', color: '#00E5FF' },
      balanceamento: { label: 'Balanceamento', color: '#F97316' },
      correcoes: { label: 'Correções', color: '#22C55E' },
      eventos: { label: 'Eventos', color: '#EC4899' },
    };

    return (
      <div
        data-testid="news-tab"
        className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6"
      >
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#FFE600]/40">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-black italic text-white comic-text-stroke flex items-center gap-2.5">
                <Newspaper className="w-7 h-7 text-[#FFE600]" />
                NOTÍCIAS EM TEMPO REAL
                {unreadCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF2E88] text-white text-xs font-hud not-italic">
                    <Bell className="w-3.5 h-3.5" /> {unreadCount}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Histórico salvo · Atualizações ordenadas da mais recente para a mais antiga
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={() => onMarkAllNewsRead?.()}
                  className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] border border-[#38BDF8] text-xs font-hud font-black text-[#38BDF8] cursor-pointer"
                >
                  Marcar tudo como lido
                </button>
              )}
              <button
                onClick={() => onNavigateTab?.('chale')}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] border-2 border-[#FDE047] text-xs font-hud font-black text-[#FDE047] cursor-pointer flex items-center gap-1"
              >
                <Gift className="w-3.5 h-3.5" /> CHALÉ BOOM
              </button>
            </div>
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(['todos', 'novidades', 'balanceamento', 'correcoes', 'eventos'] as Array<NewsCategory | 'todos'>).map(
              (cat) => {
                const active = newsFilter === cat;
                const meta = CATEGORY_META[cat];
                return (
                  <button
                    key={cat}
                    onClick={() => setNewsFilter(cat)}
                    data-testid={`news-filter-${cat}`}
                    className={`px-3 py-1.5 rounded-xl border-2 text-xs font-hud font-black uppercase cursor-pointer ${
                      active
                        ? 'bg-[#FFE600] text-[#090D16] border-white'
                        : 'bg-[#091224] text-slate-200 border-white/20 hover:border-[#38BDF8]'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              }
            )}
          </div>

          {/* Chronological news cards */}
          <div className="space-y-4">
            {filteredNews.map((entry, idx) => {
              const isNew = isNewsEntryNew(entry);
              const isUnread = !readIds.includes(entry.id);
              const catMeta = CATEGORY_META[entry.category];
              return (
                <article
                  key={entry.id}
                  onClick={() => onMarkNewsRead?.(entry.id)}
                  className={`rounded-2xl overflow-hidden bg-[#0B1220] border-2 transition-colors cursor-pointer ${
                    idx === 0 ? 'border-[#FFE600] shadow-[4px_4px_0_#090D16]' : isUnread ? 'border-[#38BDF8]' : 'border-white/20'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    {entry.imageUrl && (
                      <div className="md:col-span-4 h-44 md:h-auto bg-[#070E1E] relative overflow-hidden">
                        <img
                          src={entry.imageUrl}
                          alt={entry.title}
                          onError={(e) => {
                            e.currentTarget.style.visibility = 'hidden';
                          }}
                          className="w-full h-full object-cover object-top"
                        />
                        {isNew && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#FF2E88] text-white text-[10px] font-black uppercase">
                            NOVO
                          </span>
                        )}
                      </div>
                    )}
                    <div className={`${entry.imageUrl ? 'md:col-span-8' : 'md:col-span-12'} p-4 sm:p-5 space-y-3`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-black uppercase text-[#090D16]"
                            style={{ backgroundColor: catMeta.color }}
                          >
                            {catMeta.label}
                          </span>
                          {!entry.imageUrl && isNew && (
                            <span className="px-2 py-0.5 rounded bg-[#FF2E88] text-white text-[10px] font-black uppercase">
                              NOVO
                            </span>
                          )}
                          {isUnread && (
                            <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" title="Não lida" />
                          )}
                        </div>
                        <span className="font-mono-num text-xs font-bold text-[#FDE047]">
                          {entry.displayDate} · {entry.displayTime}
                        </span>
                      </div>

                      <h3 className="font-display text-xl sm:text-2xl font-black italic text-white leading-tight">
                        {entry.title}
                      </h3>

                      <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200">
                        <li>
                          <strong className="text-[#22C55E] uppercase">• O QUE ENTROU:</strong>{' '}
                          {entry.added}
                        </li>
                        <li>
                          <strong className="text-[#FACC15] uppercase">• O QUE MUDOU:</strong>{' '}
                          {entry.changed}
                        </li>
                        <li>
                          <strong className="text-[#38BDF8] uppercase">• O QUE CORRIGIU:</strong>{' '}
                          {entry.fixed}
                        </li>
                      </ul>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // =========================================================================
  // PASSE DE BATALHA TEMPORADA 1: 150 ITENS ÚNICOS · 11 PÁGINAS + SECRETA
  // =========================================================================
  if (activeTab === 'battlepass') {
    const activePageData =
      SEASON_1_PASS_PAGES.find((p) => p.page === passPage) ?? SEASON_1_PASS_PAGES[0];
    const isSecretPage = Boolean(activePageData.isSecret);
    const activeItem =
      activePageData.items.find((it) => it.id === selectedPassItemId) ?? activePageData.items[0];
    const claimedItemIds = saveData.claimedBattlePassItemIds ?? [];
    const isItemClaimed = claimedItemIds.includes(activeItem.id);
    const isItemUnlocked = level >= activeItem.tierRequired;
    const canClaimItem =
      isItemUnlocked && !isItemClaimed && (activeItem.free || saveData.hasPremiumPass);

    const activeRarity = RARITY_COLORS[activeItem.rarity];
    const activeCosmetic =
      activeItem.kind === 'cosmetic' && activeItem.cosmeticId
        ? getCosmetic(activeItem.cosmeticId)
        : null;

    const CAT_LABELS: Record<BattlePassItemEntry['category'], string> = {
      skin: 'Skin',
      spray: 'Spray',
      pickaxe: 'Picareta',
      glider: 'Asa-Delta',
      emote: 'Emote',
      weapon_skin: 'Skin de Arma',
      wrap: 'Wrap',
      music_track: 'Trilha',
      loading_screen: 'Tela de Carr.',
      banner: 'Banner',
      icon: 'Ícone',
      backbling: 'Mochila',
      bcoins: 'B-Coins',
    };

    const midgardCosmetic = getCosmetic('skin_midgard');
    const midgardChecklist = [
      { label: 'Passe de Batalha Premium', done: saveData.hasPremiumPass, progress: saveData.hasPremiumPass ? 'ATIVO' : '0/1' },
      { label: 'Nível 100 do Passe', done: level >= 100, progress: `${Math.min(level, 100)}/100` },
      { label: 'Derrotar Chefão Midgärd 1x na Caverna Esquecida', done: saveData.midgardBossKills >= 1, progress: `${Math.min(saveData.midgardBossKills, 1)}/1` },
      { label: 'Abrir 50 Baús na Ilha', done: saveData.chestsOpened >= 50, progress: `${Math.min(saveData.chestsOpened, 50)}/50` },
      { label: '25 Eliminações com Espingarda', done: saveData.shotgunElims >= 25, progress: `${Math.min(saveData.shotgunElims, 25)}/25` },
    ];
    const midgardReady = midgardChecklist.every((c) => c.done) && !saveData.midgardClaimed;

    return (
      <BattlePassErrorBoundary resetKey={`${passPage}-${activeItem.id}`}>
        <div
          data-testid="battlepass-tab"
          className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 pointer-events-none flex flex-col lg:flex-row justify-between p-3 sm:p-5 gap-4 overflow-y-auto lg:overflow-hidden"
        >
          <div className="pointer-events-auto w-full lg:w-[60%] fn-card rounded-3xl p-3 sm:p-4 flex flex-col max-h-[68vh] lg:max-h-full overflow-y-auto">
            {/* Season 1 Live Countdown Banner */}
            <div className="mb-3 px-3 py-2 rounded-xl bg-gradient-to-r from-[#7F1D1D] via-[#0F172A] to-[#0C4A6E] border-2 border-[#FFE600] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-hud font-black uppercase text-[#FFE600]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>TEMPORADA 1 TERMINA EM {SEASON_1_END_LABEL}</span>
              </div>
              <span
                data-testid="bp-season-countdown"
                className="font-mono-num text-xs sm:text-sm font-black text-white"
              >
                {seasonCountdown.formatted}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/15">
              <div>
                <div className="text-[11px] font-hud font-black uppercase text-[#FFE600]">
                  TEMPORADA 1 · {SEASON_1_PASS_ITEMS.length} ITENS ÚNICOS · 11 PÁGINAS (ZERO REPETIÇÃO)
                </div>
                <h2 className="font-hud text-xl sm:text-2xl font-black uppercase text-white fn-text-outline">
                  PÁG. {activePageData.page} — {activePageData.title}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right min-w-[108px]">
                  <div className="font-mono-num text-sm font-black text-[#FFE600]">
                    Nível {level} / 100
                  </div>
                  <div className="font-mono-num text-[10px] text-[#38BDF8]">
                    {currentXp}/{nextLevelXp} XP
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#090D16] border border-white/20 mt-0.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FFE600] to-[#FF9500]"
                      style={{ width: `${Math.min(100, (currentXp / nextLevelXp) * 100)}%` }}
                    />
                  </div>
                </div>
                {!saveData.hasPremiumPass && (
                  <button
                    onClick={() => {
                      if (saveData.bcoins < BATTLE_PASS_PRICE) setBuyCoinsModalOpen(true);
                      else onBuyPremiumPass();
                    }}
                    className="fn-btn px-3 py-2 rounded-xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud font-black text-[11px] uppercase fn-text-outline flex items-center gap-1 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>COMPRAR PASSE</span>
                  </button>
                )}
              </div>
            </div>

            {/* 11 Pages Strip */}
            <div className="flex items-center gap-1.5 mb-3 overflow-x-auto py-1 shrink-0 min-h-[50px]">
              <button
                onClick={() => {
                  const next = Math.max(1, passPage - 1);
                  setPassPage(next);
                  setSelectedPassItemId(SEASON_1_PASS_PAGES[next - 1].items[0].id);
                }}
                className="fn-btn p-2 rounded-xl bg-[#091224] text-white border border-white/25 cursor-pointer shrink-0 min-h-[36px]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {SEASON_1_PASS_PAGES.map((pg) => {
                const active = passPage === pg.page;
                return (
                  <button
                    key={pg.page}
                    data-testid={`bp-page-${pg.page}`}
                    onClick={() => {
                      setPassPage(pg.page);
                      setSelectedPassItemId(pg.items[0].id);
                    }}
                    className={`fn-btn flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 text-[11px] font-hud font-black whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                      active
                        ? pg.isSecret
                          ? 'bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16] border-white'
                          : 'bg-[#FFE600] text-[#090D16] border-white'
                        : pg.isSecret
                          ? 'bg-[#091224] text-[#FF2E88] border-[#FF2E88]'
                          : 'bg-[#091224] border-white/15 text-slate-200 hover:border-[#38BDF8]'
                    }`}
                  >
                    <img
                      src={pg.portraitUrl}
                      alt={pg.skinName}
                      onError={(e) => {
                        e.currentTarget.style.visibility = 'hidden';
                      }}
                      className="w-5 h-5 rounded object-cover object-top border border-black/40 bg-[#1E293B]"
                    />
                    <span>{pg.isSecret ? '11 · SECRETA' : `Pág. ${pg.page}`}</span>
                  </button>
                );
              })}

              <button
                onClick={() => {
                  const next = Math.min(11, passPage + 1);
                  setPassPage(next);
                  setSelectedPassItemId(SEASON_1_PASS_PAGES[next - 1].items[0].id);
                }}
                className="fn-btn p-2 rounded-xl bg-[#091224] text-white border border-white/25 cursor-pointer shrink-0 min-h-[36px]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Page Hero Skin Banner with Real Photo */}
            <div
              className="mb-3 rounded-2xl p-3 border-2 flex items-center gap-3 bg-[#090D16]/90 shrink-0"
              style={{ borderColor: activePageData.themeColor }}
            >
              <img
                src={activePageData.portraitUrl}
                alt={activePageData.skinName}
                onError={(e) => {
                  e.currentTarget.style.visibility = 'hidden';
                }}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover object-top border-2 border-white/70 shrink-0 bg-[#1E293B]"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-hud font-black uppercase text-[#FFE600]">
                  {isSecretPage
                    ? 'SECRETA · PÁGINA 11 · EXCLUSIVA'
                    : `SKIN DA PÁGINA ${activePageData.page} · ${activePageData.items.length} ITENS ÚNICOS`}
                </div>
                <div className="font-display text-lg sm:text-xl font-black italic text-white leading-tight truncate">
                  {activePageData.skinName}
                </div>
                <div className="text-xs text-slate-300 truncate">{activePageData.subtitle}</div>
              </div>
            </div>

            {/* Unique Themed Items Grid (All mandatory categories!) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {activePageData.items.map((item) => {
                const selected = item.id === activeItem.id;
                const unlocked = level >= item.tierRequired;
                const claimed = claimedItemIds.includes(item.id);
                const rColor = RARITY_COLORS[item.rarity];
                const showPhoto =
                  item.category === 'skin' || item.category === 'loading_screen';

                return (
                  <button
                    key={item.id}
                    onClick={() => setSelectedPassItemId(item.id)}
                    className={`text-left p-2 rounded-xl border-2 cursor-pointer flex flex-col justify-between min-h-[118px] transition-transform ${
                      selected
                        ? 'bg-[#FFE600] text-[#090D16] border-white -translate-y-0.5'
                        : 'bg-[#090D16] text-white border-white/15 hover:border-[#38BDF8]'
                    }`}
                    style={{
                      borderBottomColor: selected ? '#090D16' : rColor.hex,
                      borderBottomWidth: '4px',
                    }}
                  >
                    <div className="flex items-center justify-between text-[9px] font-black w-full">
                      <span className={selected ? 'text-[#090D16]' : 'text-[#FDE047]'}>
                        #{item.globalIndex} · {CAT_LABELS[item.category]}
                      </span>
                      {claimed ? (
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                      ) : !unlocked ? (
                        <Lock className="w-3 h-3 opacity-60" />
                      ) : null}
                    </div>

                    <div className="flex items-center justify-center my-1">
                      {item.kind === 'bcoins' ? (
                        <div className="w-12 h-12 rounded-lg bg-[#1E293B] border border-[#FACC15] flex items-center justify-center">
                          <Coins className="w-7 h-7 text-[#FACC15]" />
                        </div>
                      ) : showPhoto && item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.label}
                          onError={(e) => {
                            e.currentTarget.style.visibility = 'hidden';
                          }}
                          className="w-12 h-12 rounded-lg object-cover object-top border border-white/40 bg-[#1E293B]"
                        />
                      ) : (
                        <CosmeticThumbnail
                          previewKey={item.cosmeticId ?? 'bcoins'}
                          rarity={item.rarity}
                          size={64}
                          autoSpin={false}
                          className="w-12 h-12 rounded-lg border border-white/30"
                        />
                      )}
                    </div>

                    <div>
                      <div className="font-display text-[10px] font-black leading-tight line-clamp-1">
                        {item.label}
                      </div>
                      <div
                        className="text-[9px] font-bold"
                        style={{ color: selected ? '#090D16' : rColor.hex }}
                      >
                        {item.free ? 'Grátis' : 'Premium'} · Nv.{item.tierRequired}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {isSecretPage && (
              <div className="mt-3 p-3 rounded-xl bg-[#090D16] border-2 border-[#FF2E88] space-y-1.5">
                <div className="text-[11px] font-hud font-black text-[#FF2E88]">
                  DESAFIOS SECRETOS DE MIDGÅRD ARCO-ÍRIS
                </div>
                {midgardChecklist.map((req) => (
                  <div key={req.label} className="flex items-center justify-between text-[11px]">
                    <span className={req.done ? 'text-[#4ADE80] font-bold' : 'text-slate-300'}>
                      {req.done ? '✓ ' : '• '} {req.label}
                    </span>
                    <span className="font-mono-num font-black text-[#FFE600]">{req.progress}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Panel: Selected Reward Preview */}
          <div className="pointer-events-none w-full lg:w-[38%] flex flex-col justify-end">
            <div className="pointer-events-auto fn-card rounded-3xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-hud text-xs font-black uppercase" style={{ color: activeRarity.hex }}>
                  {activeRarity.label} · {CAT_LABELS[activeItem.category]} · ITEM #{activeItem.globalIndex}/150
                </span>
                <span className="px-2 py-0.5 rounded bg-[#090D16] border border-white/20 text-[10px] font-bold text-[#FFE600]">
                  {activeItem.free ? 'GRÁTIS' : 'PREMIUM'}
                </span>
              </div>

              <div className="flex items-start gap-3 mb-4">
                {activeItem.kind === 'bcoins' ? (
                  <div className="w-24 h-24 rounded-2xl bg-[#1E293B] border-2 border-[#FACC15] flex items-center justify-center shrink-0">
                    <Coins className="w-12 h-12 text-[#FACC15]" />
                  </div>
                ) : activeItem.imageUrl &&
                  (activeItem.category === 'skin' || activeItem.category === 'loading_screen') ? (
                  <img
                    src={activeItem.imageUrl}
                    alt={activeItem.label}
                    onError={(e) => {
                      e.currentTarget.style.visibility = 'hidden';
                    }}
                    className="w-24 h-24 rounded-2xl object-cover object-top border-2 border-[#FFD400] shrink-0 bg-[#1E293B]"
                  />
                ) : (
                  <CosmeticThumbnail
                    previewKey={activeCosmetic ? activeCosmetic.id : 'bcoins'}
                    rarity={activeItem.rarity}
                    size={108}
                    autoSpin={false}
                    className="w-24 h-24 rounded-2xl border-2 border-[#FFD400] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="font-hud text-xl font-black uppercase text-white fn-text-outline mb-1">
                    {activeItem.label}
                  </h3>
                  <p className="text-xs text-slate-200 leading-relaxed">{activeItem.description}</p>
                </div>
              </div>

              {isSecretPage && midgardReady && activeItem.category === 'skin' ? (
                <button
                  onClick={onClaimMidgardSecret}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16] font-hud font-black text-sm uppercase cursor-pointer"
                >
                  RESGATAR MIDGÅRD ARCO-ÍRIS!
                </button>
              ) : isItemClaimed ? (
                <div className="w-full py-3 rounded-2xl bg-[#16A34A] text-white font-hud font-black text-sm text-center">
                  RECOMPENSA RESGATADA
                </div>
              ) : canClaimItem ? (
                <button
                  onClick={() => onClaimPassItem?.(activeItem)}
                  className="fn-btn w-full py-3 min-h-[46px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
                >
                  RESGATAR ITEM
                </button>
              ) : !isItemUnlocked ? (
                <div className="w-full py-3 rounded-2xl bg-[#090D16] text-slate-300 border border-white/15 font-semibold text-xs text-center">
                  Alcance o Nível {activeItem.tierRequired} para desbloquear
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (saveData.bcoins < BATTLE_PASS_PRICE) setBuyCoinsModalOpen(true);
                      else onBuyPremiumPass();
                    }}
                    className="fn-btn w-full py-2.5 rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud font-black text-xs uppercase fn-text-outline cursor-pointer"
                  >
                    PASSE - 15.000.000 B-Coins
                  </button>
                  <button
                    onClick={() => {
                      if (saveData.bcoins < BATTLE_PASS_BUNDLE_PRICE) setBuyCoinsModalOpen(true);
                      else onBuyPassBundle50();
                    }}
                    className="fn-btn w-full py-2.5 rounded-2xl hud-btn-fn bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white font-hud font-black text-xs uppercase cursor-pointer"
                  >
                    PASSE NÍVEL 50 - 25.000.000 B-Coins
                  </button>
                </div>
              )}
            </div>
          </div>

          {passCelebration && (
            <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center pt-20">
              <div className="px-6 py-3 bg-[#FFE600] text-[#090D16] comic-plate-lg font-display text-lg font-black">
                PASSE PREMIUM DESBLOQUEADO!
              </div>
            </div>
          )}

          {buyCoinsModalOpen && (
            <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-4">
              <div className="boom-metal-bg comic-plate-lg max-w-md w-full p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#FF3366]/50">
                  <h3 className="font-display text-xl font-black italic text-[#FF3366] flex items-center gap-2">
                    <Coins className="w-5 h-5" /> SALDO INSUFICIENTE
                  </h3>
                  <button
                    onClick={() => setBuyCoinsModalOpen(false)}
                    className="px-3 py-1 bg-[#FF3366] text-white font-display text-xs font-black border-2 border-[#090D16] cursor-pointer"
                  >
                    FECHAR
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Saldo atual:{' '}
                  <strong className="text-[#FFE600] font-mono-num">
                    {saveData.bcoins.toLocaleString('pt-BR')} B-Coins
                  </strong>
                  . Jogue partidas e complete missões para acumular mais B-Coins!
                </p>
                <button
                  onClick={() => {
                    setBuyCoinsModalOpen(false);
                    onNavigateTab?.('play');
                  }}
                  className="w-full py-3 rounded-xl bg-[#FFE600] text-[#090D16] font-display text-sm font-black cursor-pointer"
                >
                  JOGAR AGORA
                </button>
              </div>
            </div>
          )}
        </div>
      </BattlePassErrorBoundary>
    );
  }

  if (activeTab === 'locker') {
    const ownedBase =
      lockerFilter === 'pass_exclusive'
        ? COSMETICS.filter(
            (c) => c.isBattlePassExclusive && saveData.ownedCosmetics.includes(c.id)
          )
        : COSMETICS.filter(
            (c) => c.type === lockerFilter && saveData.ownedCosmetics.includes(c.id)
          );
    const owned = lockerFilter === 'skin' ? [DEFAULT_META, ...ownedBase] : ownedBase;
    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 pointer-events-none flex">
        <div className="pointer-events-auto w-full max-w-md fn-card border-r-[3px] border-[#FFD400] p-4 sm:p-6 overflow-y-auto">
          <h2 className="font-hud text-3xl font-black uppercase text-white fn-text-outline mb-1">
            VESTIÁRIO
          </h2>
          <p className="text-xs text-slate-300 mb-3">
            Selecione seu visual para ver o retrato oficial e o modelo 3D detalhado ao vivo
          </p>

          <div className="mb-4 p-2.5 rounded-2xl bg-[#081226] border-2 border-[#00D4FF] flex items-center gap-3 shadow-md">
            <CosmeticThumbnail
              previewKey={saveData.equippedSkin}
              rarity={getCosmetic(saveData.equippedSkin).rarity}
              size={104}
              className="w-20 h-20 rounded-xl border-2 border-[#FFD400] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-hud font-black text-[#38BDF8]">
                TRAJE EQUIPADO · RETRATO + 3D
              </div>
              <div className="font-hud text-lg font-black text-white truncate fn-text-outline">
                {getCosmetic(saveData.equippedSkin).name}
              </div>
              <div className="text-[11px] text-slate-300 line-clamp-2">
                {getCosmetic(saveData.equippedSkin).description}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#081226] border border-white/15 mb-4">
            {(
              [
                ['skin', 'Trajes'],
                ['pass_exclusive', 'Passe - Exclusivo'],
                ['backbling', 'Mochilas'],
                ['pickaxe', 'Picaretas'],
                ['glider', 'Planadores'],
                ['weapon_skin', 'Armas'],
                ['wrap', 'Wraps'],
                ['emote', 'Emotes'],
                ['spray', 'Sprays'],
                ['music_track', 'Trilhas'],
                ['loading_screen', 'Telas'],
                ['banner', 'Banners'],
                ['icon', 'Ícones'],
              ] as Array<[CosmeticType | 'pass_exclusive', string]>
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setLockerFilter(k)}
                className={`fn-btn px-2.5 py-1.5 rounded-xl min-h-[36px] text-[11px] font-hud font-black uppercase cursor-pointer whitespace-nowrap fn-text-outline ${
                  lockerFilter === k
                    ? k === 'pass_exclusive'
                      ? 'bg-gradient-to-b from-[#FF2E88] to-[#DB2777] text-white'
                      : 'bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {owned.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#081226] border border-white/15 text-xs text-slate-300 text-center">
              Nenhum item exclusivo desbloqueado nesta categoria ainda. Suba o Passe de Batalha para desbloquear!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {owned.map((item) => {
                const eq = isEquipped(item);
                const r = RARITY_COLORS[item.rarity];
                const isDefaultRandom = item.id === 'default';
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onEquipCosmetic(item);
                      onPreviewLockerItem?.(item);
                    }}
                    className={`fn-btn text-left p-3 rounded-2xl border-2 cursor-pointer flex items-center justify-between gap-3 min-h-[70px] shadow-md ${
                      eq
                        ? 'bg-gradient-to-r from-[#FFE600] to-[#FF9500] border-white text-white'
                        : isDefaultRandom
                          ? 'bg-[#0F1F3D] border-[#00D4FF] text-white hover:bg-[#173060]'
                          : 'bg-[#081226] border-white/15 text-white hover:border-[#38BDF8]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CosmeticThumbnail
                        previewKey={item.id}
                        rarity={item.rarity}
                        size={64}
                        className="w-12 h-12 rounded-xl border-2 border-white/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-hud font-black text-base truncate flex items-center gap-1.5 fn-text-outline">
                          <span className="truncate">
                            {isDefaultRandom ? 'Default (Aleatório entre 4)' : item.name}
                          </span>
                          {isDefaultRandom && (
                            <Shuffle
                              className={`w-3.5 h-3.5 shrink-0 ${eq ? 'text-white' : 'text-[#38BDF8]'}`}
                            />
                          )}
                        </div>
                        {(item.isMidgardSecret || item.isBattlePassExclusive) && (
                          <div
                            className={`inline-block mt-0.5 mb-0.5 px-2 py-0.5 rounded-full text-[9px] font-hud font-black ${
                              item.isMidgardSecret
                                ? 'bg-[#FF2E88] text-white'
                                : 'bg-[#00D4FF] text-[#090D16]'
                            }`}
                          >
                            {item.isMidgardSecret
                              ? 'EXTRA — EXCLUSIVO DO PASSE — NUNCA VOLTA'
                              : 'EXCLUSIVO DO PASSE'}
                          </div>
                        )}
                        <div className={`text-xs truncate ${eq ? 'text-amber-50 font-bold' : 'text-slate-400'}`}>
                          {r.label} · {item.description}
                        </div>
                      </div>
                    </div>
                    {eq && <Check className="w-5 h-5 text-white shrink-0 hud-icon-shadow" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 3D Live Preview Stage Hint */}
        <div className="hidden lg:flex flex-1 items-end justify-center pb-8 pointer-events-none">
          <div className="fn-card rounded-2xl px-4 py-2 border-[#00E5FF] text-center">
            <div className="font-hud text-sm font-black text-[#FFE600] uppercase fn-text-outline !text-[#FFE600]">
              PALCO 3D AO VIVO · ARRASTE PARA GIRAR 360°
            </div>
            <div className="text-[11px] text-slate-200">
              Inspecione trajes, mochilas, picaretas, planadores, envelopamentos, emotes e sprays
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'shop') {
    const shopSchedule = getDailyShopSchedule(shopNow);
    const todaySkins = shopSchedule.todaySkinIds.map(getCosmetic);
    const todayEmotes = shopSchedule.todayEmoteIds.map(getCosmetic);
    const todayPickaxes = shopSchedule.todayPickaxeIds.map(getCosmetic);

    const tomorrowItems = [
      ...shopSchedule.tomorrowSkinIds,
      ...shopSchedule.tomorrowEmoteIds,
      ...shopSchedule.tomorrowPickaxeIds,
    ].map(getCosmetic);

    const renderShopCard = (item: CosmeticItem) => {
      const owned = saveData.ownedCosmetics.includes(item.id);
      const equipped = isEquipped(item);
      const r = RARITY_COLORS[item.rarity];
      const canAfford = saveData.bcoins >= item.price;

      return (
        <div
          key={item.id}
          className="fn-card rounded-2xl p-4 flex flex-col justify-between"
          style={{ borderTopColor: r.hex, borderTopWidth: '5px' }}
        >
          <div>
            <div className="h-36 mb-3 rounded-xl border-2 border-white/15 bg-[#070E1E] flex items-center justify-center relative overflow-hidden">
              <CosmeticThumbnail
                previewKey={item.id}
                rarity={item.rarity}
                size={136}
                className="w-32 h-32 rounded-lg"
              />
              <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#090D16]/85 border border-[#FFE600] text-[9px] font-mono-num font-black text-[#FFE600]">
                RETRATO + 3D
              </span>
              {owned && (
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#2EE56B] text-[#090D16] text-[9px] font-hud font-black">
                  JÁ POSSUI
                </span>
              )}
            </div>
            <h3 className="font-hud font-black text-lg text-white fn-text-outline">{item.name}</h3>
            <div className="text-xs font-bold mb-2" style={{ color: r.hex }}>
              {r.label} · EXCLUSIVO DA LOJA
            </div>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">{item.description}</p>
          </div>

          {owned ? (
            <button
              onClick={() => onEquipCosmetic(item)}
              className={`fn-btn w-full py-2.5 min-h-[44px] rounded-xl hud-btn-fn font-hud text-sm font-black uppercase fn-text-outline cursor-pointer ${
                equipped
                  ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white'
                  : 'bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-white'
              }`}
            >
              <span>{equipped ? 'EQUIPADO' : 'EQUIPAR ITEM'}</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setBoughtConfettiAt(Date.now());
                onBuyCosmetic(item);
              }}
              disabled={!canAfford}
              className="fn-btn w-full py-2.5 min-h-[44px] rounded-xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] disabled:opacity-40 font-hud font-black text-sm uppercase fn-text-outline flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-4 h-4 hud-icon-shadow" />
              <span>COMPRAR · {item.price}</span>
            </button>
          )}
        </div>
      );
    };

    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
        {boughtConfettiAt > 0 && (
          <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
            {Array.from({ length: 28 }, (_, idx) => {
              const colors = ['#FFE600', '#00D4FF', '#FF2E88', '#2EE56B', '#FFFFFF'];
              return (
                <span
                  key={idx}
                  className="absolute w-3 h-3 border border-[#090D16] animate-bounce"
                  style={{
                    backgroundColor: colors[idx % colors.length],
                    left: `${(idx * 37) % 96}%`,
                    top: `${(idx * 19) % 86}%`,
                    animationDelay: `${(idx % 6) * 0.1}s`,
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b-2 border-[#FFE600]/40">
            <div>
              <h2 className="font-hud text-2xl sm:text-3xl font-black uppercase text-white fn-text-outline flex items-center gap-2">
                <ShoppingBag className="w-6 h-6 text-[#FFE600] hud-icon-shadow" />
                LOJA EXCLUSIVA 3D
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Itens exclusivos da Loja (skins do Passe nunca aparecem aqui)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2 rounded-2xl fn-card border-[#00D4FF] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#38BDF8] shrink-0 hud-icon-shadow" />
                <div className="text-xs">
                  <div className="font-hud font-black text-[#38BDF8]">
                    Nova Loja em: {shopSchedule.formattedCountdown}
                  </div>
                  <div className="text-[10px] text-slate-300">Atualiza todo dia às 21:00</div>
                </div>
              </div>

              <div className="px-4 py-2 rounded-full fn-card font-mono-num text-base sm:text-lg font-black text-[#FFE600] flex items-center gap-2 border-[#FFE600]">
                <Coins className="w-5 h-5 hud-icon-shadow" />
                <span className="fn-text-outline !text-[#FFE600]">{saveData.bcoins.toLocaleString('pt-BR')} B-COINS</span>
              </div>
            </div>
          </div>

          {/* NATAL FIXO ATÉ 29/12/2026 — 4 KITS COMPLETOS */}
          <div className="mb-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg sm:text-xl font-black italic text-[#FDE047] flex items-center gap-2">
                <Snowflake className="w-5 h-5 text-[#7DD3FC]" />
                ESPECIAL DE NATAL · FIXO ATÉ {SEASON_1_END_LABEL}
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-[#DC2626] border border-[#FDE047] text-[10px] font-black text-white uppercase">
                NÃO SAI NA ROTAÇÃO DIÁRIA
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CHRISTMAS_SHOP_KITS.map((kit) => {
                const skinOwned = saveData.ownedCosmetics.includes(kit.skinId);
                const fullOwned =
                  skinOwned &&
                  saveData.ownedCosmetics.includes(kit.pickaxeId) &&
                  saveData.ownedCosmetics.includes(kit.backblingId) &&
                  saveData.ownedCosmetics.includes(kit.emoteId);
                const canAfford = saveData.bcoins >= kit.bundlePrice;
                return (
                  <div
                    key={kit.id}
                    data-testid={`shop-kit-${kit.id}`}
                    className="fn-card rounded-2xl overflow-hidden flex flex-col justify-between border-2"
                    style={{ borderColor: kit.accentColor }}
                  >
                    <div>
                      <div className="h-44 relative bg-[#070E1E] overflow-hidden">
                        <img
                          src={kit.imageUrl}
                          alt={kit.name}
                          onError={(e) => {
                            e.currentTarget.style.visibility = 'hidden';
                          }}
                          className="w-full h-full object-cover object-top"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#DC2626] text-white text-[9px] font-black uppercase">
                          FIXO NATAL
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1.5">
                        <h4 className="font-hud font-black text-lg text-white leading-none">
                          {kit.name}
                        </h4>
                        <p className="text-[11px] font-bold text-[#7DD3FC]">
                          Kit: Skin + Picareta + Mochila + Emote
                        </p>
                        <ul className="text-[10px] text-slate-300 space-y-0.5">
                          <li>• {getCosmetic(kit.pickaxeId).name}</li>
                          <li>• {getCosmetic(kit.backblingId).name}</li>
                          <li>• {getCosmetic(kit.emoteId).name}</li>
                        </ul>
                      </div>
                    </div>
                    <div className="p-3.5 pt-0">
                      {fullOwned ? (
                        <button
                          onClick={() => onEquipCosmetic(getCosmetic(kit.skinId))}
                          className="w-full py-2.5 rounded-xl bg-[#16A34A] text-white font-hud font-black text-xs uppercase cursor-pointer"
                        >
                          {saveData.equippedSkin === kit.skinId ? 'KIT EQUIPADO' : 'EQUIPAR SKIN'}
                        </button>
                      ) : (
                        <button
                          disabled={!canAfford}
                          onClick={() => {
                            setBoughtConfettiAt(Date.now());
                            onBuyChristmasKit?.(kit);
                          }}
                          className="w-full py-2.5 rounded-xl bg-[#FFE600] hover:bg-[#FEF08A] disabled:opacity-45 text-[#090D16] font-hud font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Coins className="w-4 h-4" />
                          <span>COMPRAR KIT · {kit.bundlePrice}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* LOJA DE HOJE */}
          <div className="mb-8 space-y-6">
            <div>
              <h3 className="font-display text-lg font-black italic text-[#00E5FF] mb-3">
                ROTAÇÃO DIÁRIA (21:00) · 4 SKINS EXCLUSIVAS
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {todaySkins.map(renderShopCard)}
              </div>
            </div>

            <div>
              <h3 className="font-display text-lg font-black italic text-[#FFE600] mb-3">
                ROTAÇÃO DIÁRIA (21:00) · 2 EMOTES & 2 PICARETAS
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...todayEmotes, ...todayPickaxes].map(renderShopCard)}
              </div>
            </div>
          </div>

          {/* AMANHÃ VEM — PRÉVIA DA ROTAÇÃO */}
          <div className="pt-5 border-t-2 border-white/15">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-lg font-black italic text-[#FF2E88]">
                AMANHÃ VEM · PRÉVIA DA ROTAÇÃO DAS 21:00
              </h3>
              <span className="text-xs font-bold text-slate-300">
                4 Skins + 2 Emotes + 2 Picaretas entrando amanhã às 21:00
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              {tomorrowItems.map((item) => {
                const r = RARITY_COLORS[item.rarity];
                return (
                  <div
                    key={item.id}
                    className="bg-[#090D16] border-2 border-[#090D16] p-2 text-center opacity-90"
                    style={{ borderTopColor: r.hex, borderTopWidth: '3px' }}
                  >
                    <div className="flex justify-center mb-1.5">
                      <CosmeticThumbnail
                        previewKey={item.id}
                        rarity={item.rarity}
                        size={72}
                        className="w-14 h-14 border border-white/15"
                      />
                    </div>
                    <div className="font-display text-[11px] font-black text-white leading-tight line-clamp-1">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-mono-num font-bold text-[#FFE600]">
                      {item.price} B-Coins
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'account') {
    const unlockedSkinsCount = saveData.ownedCosmetics.filter((id) => {
      const item = COSMETICS.find((c) => c.id === id);
      return item?.type === 'skin';
    }).length;

    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#FFD400]/40">
            <div>
              <h2 className="font-hud text-2xl sm:text-3xl font-black uppercase text-white fn-text-outline flex items-center gap-2.5">
                <UserCheck className="w-7 h-7 text-[#FFD400] hud-icon-shadow" />
                CONTA DO JOGADOR
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Registre seu nome, email e senha para proteger seus B-Coins, skins e nível sem perder seu progresso atual.
              </p>
            </div>

            <div
              data-testid="account-status-badge"
              className={`px-4 py-2 rounded-full border-2 font-hud text-xs sm:text-sm font-black uppercase flex items-center gap-2 shadow-md fn-text-outline ${
                accountStatus.isSaved
                  ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white border-white/70'
                  : 'bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white border-white/70'
              }`}
            >
              {accountStatus.isSaved ? (
                <Cloud className="w-4 h-4 hud-icon-shadow" />
              ) : (
                <CloudOff className="w-4 h-4 hud-icon-shadow" />
              )}
              <span>{accountStatus.badgeLabel}</span>
            </div>
          </div>

          {/* Account Save Status Banner */}
          <div
            className={`fn-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              accountStatus.isSaved ? 'border-[#2EE56B]' : 'border-[#FF3366]'
            }`}
          >
            <div className="space-y-1">
              <div
                className={`font-hud text-base sm:text-lg font-black uppercase fn-text-outline ${
                  accountStatus.isSaved ? '!text-[#38EF7D]' : '!text-[#FFE600]'
                }`}
              >
                {accountStatus.isSaved
                  ? accountStatus.isCloudSynced
                    ? 'CONTA SALVA E SINCRONIZADA NA NUVEM'
                    : 'CONTA SALVA COM PROGRESSO PRESERVADO'
                  : 'ATENÇÃO: CONTA AINDA NÃO SALVA'}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{accountStatus.description}</p>
            </div>

            {accountStatus.isSaved && (
              <button
                type="button"
                disabled={accountSaving}
                onClick={() => void onSignOutAccount?.()}
                className="fn-btn px-4 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-b from-[#1D3158] to-[#0E1A33] hover:from-[#FF416C] hover:to-[#E11D48] text-white hud-btn-fn fn-text-outline font-hud text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <LogOut className="w-4 h-4 hud-icon-shadow" />
                SAIR DA CONTA
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Registration / Save Account Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onSaveAccount?.(accName, accEmail, accPassword);
              }}
              className="lg:col-span-7 fn-card rounded-3xl p-5 space-y-4"
            >
              <h3 className="font-hud text-xl font-black uppercase text-[#38BDF8] fn-text-outline !text-[#38BDF8] flex items-center gap-2">
                <Save className="w-5 h-5 hud-icon-shadow" />
                REGISTRAR OU ATUALIZAR CONTA
              </h3>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-name-input"
                  className="block text-xs font-hud font-black uppercase text-white fn-text-outline"
                >
                  NOME DO JOGADOR
                </label>
                <div className="relative">
                  <input
                    id="account-name-input"
                    type="text"
                    maxLength={15}
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    placeholder="Seu apelido no jogo"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#081226] border-2 border-white/15 focus:border-[#00E5FF] text-sm font-bold text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-email-input"
                  className="block text-xs font-hud font-black uppercase text-white fn-text-outline flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#38BDF8]" />
                  EMAIL
                </label>
                <input
                  id="account-email-input"
                  type="email"
                  value={accEmail}
                  onChange={(e) => setAccEmail(e.target.value)}
                  placeholder="jogador@email.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#081226] border-2 border-white/15 focus:border-[#00E5FF] text-sm font-bold text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-password-input"
                  className="block text-xs font-hud font-black uppercase text-white fn-text-outline flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#FFD400]" />
                  SENHA (MÍNIMO 6 CARACTERES)
                </label>
                <input
                  id="account-password-input"
                  type="password"
                  value={accPassword}
                  onChange={(e) => setAccPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#081226] border-2 border-white/15 focus:border-[#FFD400] text-sm font-bold text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              {accountError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FF3366]/15 border-2 border-[#FF3366] text-xs font-bold text-white"
                >
                  {accountError}
                </div>
              )}

              {accountNotice && (
                <div className="p-3 rounded-xl bg-[#2EE56B]/15 border-2 border-[#2EE56B] text-xs font-bold text-[#2EE56B]">
                  {accountNotice}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={accountSaving}
                  className="fn-btn flex-1 min-w-[180px] py-3 px-5 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] disabled:opacity-60 font-hud text-base font-black uppercase fn-text-outline flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 hud-icon-shadow" />
                  <span>
                    {accountSaving ? 'SALVANDO...' : 'Salvar Conta'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={accountSaving}
                  onClick={() => void onGoogleSyncAccount?.()}
                  className="fn-btn py-3 px-4 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white fn-text-outline disabled:opacity-60 font-hud text-sm font-black uppercase cursor-pointer"
                >
                  <span>Sincronizar com Google</span>
                </button>
              </div>
            </form>

            {/* Preserved Current Progress Summary */}
            <div className="lg:col-span-5 fn-card rounded-3xl p-5 space-y-4">
              <h3 className="font-hud text-xl font-black uppercase text-[#FFE600] fn-text-outline !text-[#FFE600] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 hud-icon-shadow" />
                PROGRESSO ATUAL PRESERVADO
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ao salvar sua conta, todos os itens e conquistas que você já ganhou antes de criar conta continuam 100% intactos:
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#081226] border border-white/15">
                  <div className="text-[10px] font-hud font-black text-[#FFE600]">B-COINS</div>
                  <div className="font-mono-num text-lg font-black text-white fn-text-outline">
                    {saveData.bcoins.toLocaleString('pt-BR')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#081226] border border-white/15">
                  <div className="text-[10px] font-hud font-black text-[#38BDF8]">NÍVEL DO PASSE</div>
                  <div className="font-mono-num text-lg font-black text-white fn-text-outline">
                    NV. {level} ({saveData.xp} XP)
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#081226] border border-white/15">
                  <div className="text-[10px] font-hud font-black text-[#4ADE80]">SKINS DESBLOQUEADAS</div>
                  <div className="font-mono-num text-lg font-black text-white fn-text-outline">
                    {unlockedSkinsCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#081226] border border-white/15">
                  <div className="text-[10px] font-hud font-black text-[#FF2E88]">VITÓRIAS · BAÚS</div>
                  <div className="font-mono-num text-lg font-black text-white fn-text-outline">
                    {saveData.stats.wins} · {saveData.chestsOpened}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#081226] border border-[#00E5FF]/50 text-[11px] text-slate-300 leading-relaxed">
                Dica: sua senha é usada apenas para autenticação segura e nunca é exibida ou salva em texto puro no navegador.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'settings') {
    const s = saveData.settings;
    const qualities: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
      { id: 'performance', label: 'Desempenho', desc: 'Sem sombras/partículas · 30/60 FPS estável' },
      { id: 'low', label: 'Baixa', desc: 'FPS máximo, sombras reduzidas' },
      { id: 'medium', label: 'Média', desc: 'Equilíbrio ideal para qualquer tela' },
      { id: 'high', label: 'Alta', desc: 'Sombras nítidas e alta resolução' },
      { id: 'ultra', label: 'Ultra', desc: 'Máxima fidelidade 3D e sombras 2048px' },
      { id: 'custom', label: 'Personalizada', desc: 'Ajuste FPS, 4K, sombras, FOV e LOD' },
    ];
    const activeHudPlacement: MobileHudControlPlacement = {
      ...DEFAULT_MOBILE_PLACEMENT,
      ...(s.mobileHudLayout?.[selectedHudControl] ?? {}),
    };
    const updateControlPlacement = (patch: Partial<MobileHudControlPlacement>) => {
      onUpdateSettings({
        mobileHudLayout: {
          ...(s.mobileHudLayout ?? {}),
          [selectedHudControl]: {
            ...activeHudPlacement,
            ...patch,
          },
        },
      });
    };

    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-5 pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#FFE600]/40">
            <h2 className="font-display text-2xl sm:text-3xl font-black italic text-white comic-text-stroke flex items-center gap-2.5">
              <Sliders className="w-7 h-7 text-[#FFE600]" />
              CONFIGURAÇÕES DO JOGO
            </h2>
            <span className="px-3 py-1 bg-[#090D16] border border-[#2EE56B] text-xs font-display font-black text-[#2EE56B]">
              SALVO AUTOMATICAMENTE
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Sensibilidade + Teste Interativo */}
            <div className="boom-metal-bg comic-plate p-5 space-y-4">
              <h3 className="font-display text-lg font-black italic text-[#00E5FF] flex items-center gap-2">
                <Crosshair className="w-5 h-5" />
                SENSIBILIDADE (0.1 A 10.0)
              </h3>

              {(
                [
                  ['adsSensitivity', 'Sensibilidade da Mira (ADS)', s.adsSensitivity],
                  ['cameraSensitivity', 'Sensibilidade da Câmera', s.cameraSensitivity],
                  ['buildSensitivity', 'Sensibilidade de Construção', s.buildSensitivity],
                ] as Array<[keyof GameSettings, string, number]>
              ).map(([key, label, value]) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-display font-black">
                    <span className="text-white">{label}</span>
                    <span className="font-mono-num text-[#FFE600]">{value.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={10}
                    step={0.1}
                    value={value}
                    onChange={(e) =>
                      onUpdateSettings({ [key]: Number(parseFloat(e.target.value).toFixed(1)) })
                    }
                    className="w-full accent-[#FFE600] cursor-pointer"
                  />
                </div>
              ))}

              {/* Testador de Sensibilidade ao Vivo */}
              <div className="pt-2 border-t border-white/15">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-display font-black text-[#2EE56B]">
                    TESTE DE SENSIBILIDADE AO VIVO
                  </span>
                  <button
                    type="button"
                    onClick={() => setTesterPos({ x: 50, y: 50 })}
                    className="px-2 py-0.5 bg-[#090D16] border border-[#00E5FF] text-[10px] font-display font-black text-[#00E5FF] cursor-pointer"
                  >
                    CENTRALIZAR
                  </button>
                </div>
                <div
                  onMouseMove={(e) => {
                    const last = testerLastRef.current;
                    if (!last) {
                      testerLastRef.current = { x: e.clientX, y: e.clientY };
                      return;
                    }
                    const dx = e.clientX - last.x;
                    const dy = e.clientY - last.y;
                    testerLastRef.current = { x: e.clientX, y: e.clientY };
                    const mult = (testerAds ? s.adsSensitivity : s.cameraSensitivity) * 0.22;
                    setTesterPos((p) => ({
                      x: Math.max(6, Math.min(94, p.x + dx * mult)),
                      y: Math.max(8, Math.min(92, p.y + dy * mult)),
                    }));
                  }}
                  onMouseLeave={() => {
                    testerLastRef.current = null;
                    setTesterAds(false);
                  }}
                  onMouseDown={() => setTesterAds(true)}
                  onMouseUp={() => setTesterAds(false)}
                  className="relative h-36 bg-[#090D16] border-2 border-[#00E5FF] overflow-hidden cursor-crosshair select-none"
                >
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-16 h-16 rounded-full border border-dashed border-white/25 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-[#FF3366]/70" />
                    </div>
                  </div>
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ left: `${testerPos.x}%`, top: `${testerPos.y}%` }}
                  >
                    <div className="w-6 h-6 flex items-center justify-center">
                      <div className="w-5 h-0.5 bg-[#FFE600] absolute" />
                      <div className="h-5 w-0.5 bg-[#FFE600] absolute" />
                      <div className="w-2 h-2 rounded-full border border-[#090D16] bg-[#2EE56B]" />
                    </div>
                  </div>
                  <div className="absolute bottom-1.5 left-2 text-[10px] text-slate-300 pointer-events-none">
                    Passe o mouse (segure clique para testar ADS{' '}
                    <strong className="text-[#FFE600]">
                      {testerAds ? s.adsSensitivity.toFixed(1) : s.cameraSensitivity.toFixed(1)}x
                    </strong>
                    )
                  </div>
                </div>
              </div>

              {/* Câmera & HUD Mobile */}
              <div className="pt-3 border-t border-white/15 space-y-3">
                <h4 className="font-hud text-base font-black uppercase text-[#FFE600]">
                  CÂMERA & VISÃO
                </h4>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-display font-black">
                    <span className="text-white">Campo de Visão (FOV)</span>
                    <span className="font-mono-num text-[#38BDF8]">{s.fov ?? 75}°</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={105}
                    step={1}
                    value={s.fov ?? 75}
                    onChange={(e) => onUpdateSettings({ fov: Number(e.target.value) })}
                    className="w-full accent-[#00E5FF] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-display font-black">
                    <span className="text-white">Distância da Câmera</span>
                    <span className="font-mono-num text-[#38BDF8]">{(s.cameraDistance ?? 5.4).toFixed(1)}m</span>
                  </div>
                  <input
                    type="range"
                    min={4.0}
                    max={7.2}
                    step={0.2}
                    value={s.cameraDistance ?? 5.4}
                    onChange={(e) =>
                      onUpdateSettings({ cameraDistance: Number(parseFloat(e.target.value).toFixed(1)) })
                    }
                    className="w-full accent-[#00E5FF] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Gráficos Avançados + FPS + Áudio */}
            <div className="space-y-5">
              <div className="fn-card rounded-3xl p-5 space-y-4">
                <h3 className="font-hud text-xl font-black uppercase text-[#FFE600] fn-text-outline !text-[#FFE600] flex items-center gap-2">
                  <Monitor className="w-5 h-5 hud-icon-shadow" />
                  GRÁFICOS, 4K & FPS (ATÉ 200 FPS)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {qualities.map((q) => {
                    const active = s.graphicsQuality === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings(
                            q.id === 'performance'
                              ? {
                                  graphicsQuality: 'performance',
                                  performanceMode: true,
                                  shadowsEnabled: false,
                                  particlesEnabled: false,
                                  lodDistance: 'short',
                                  fpsLimit: (s.fpsLimit ?? 60) >= 60 ? 60 : 30,
                                }
                              : { graphicsQuality: q.id, performanceMode: false }
                          )
                        }
                        className={`fn-btn p-2.5 rounded-xl border-2 text-left cursor-pointer ${
                          active
                            ? 'bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white border-white shadow-md'
                            : 'bg-[#081226] text-white border-white/15 hover:border-[#38BDF8]'
                        }`}
                      >
                        <div className="font-hud text-sm font-black fn-text-outline">{q.label}</div>
                        <div className={`text-[10px] ${active ? 'text-amber-50 font-bold' : 'text-slate-400'}`}>
                          {q.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* MODO DESEMPENHO Toggle */}
                <button
                  type="button"
                  data-testid="toggle-performance-mode"
                  onClick={() => {
                    const nextPerf = !(s.performanceMode || s.graphicsQuality === 'performance');
                    onUpdateSettings(
                      nextPerf
                        ? {
                            performanceMode: true,
                            graphicsQuality: 'performance',
                            shadowsEnabled: false,
                            particlesEnabled: false,
                            lodDistance: 'short',
                            fpsLimit: 60,
                          }
                        : {
                            performanceMode: false,
                            graphicsQuality: 'medium',
                            shadowsEnabled: true,
                            particlesEnabled: true,
                            lodDistance: 'medium',
                            fpsLimit: 60,
                          }
                    );
                  }}
                  className={`fn-btn w-full p-3 rounded-xl border-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                    s.performanceMode || s.graphicsQuality === 'performance'
                      ? 'bg-gradient-to-r from-[#16A34A] to-[#22C55E] border-white text-white shadow-md'
                      : 'bg-[#081226] border-[#22C55E]/50 text-slate-200 hover:border-[#22C55E]'
                  }`}
                >
                  <div>
                    <div className="font-hud text-sm font-black uppercase">
                      MODO DESEMPENHO: {s.performanceMode || s.graphicsQuality === 'performance' ? 'LIGADO' : 'DESLIGADO'}
                    </div>
                    <div className="text-[10px] text-slate-100/90">
                      Desliga sombras/partículas, reduz grama/árvores e trava em 30/60 FPS estável (auto em celulares fracos)
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#090D16]/70 border border-white/40 text-[10px] font-black uppercase shrink-0">
                    {s.performanceMode || s.graphicsQuality === 'performance' ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* FPS Limit Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-hud font-black">
                    <span className="text-white">LIMITE DE FPS</span>
                    <span className="font-mono-num text-[#2EE56B]">{s.fpsLimit ?? 60} FPS</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {FPS_OPTIONS.map((fps) => {
                      const active = (s.fpsLimit ?? 60) === fps;
                      return (
                        <button
                          key={fps}
                          type="button"
                          onClick={() => onUpdateSettings({ fpsLimit: fps })}
                          className={`fn-btn py-1.5 rounded-lg border font-mono-num text-xs font-black cursor-pointer ${
                            active
                              ? 'bg-[#2EE56B] text-[#090D16] border-white'
                              : 'bg-[#081226] text-slate-200 border-white/15 hover:border-[#2EE56B]'
                          }`}
                        >
                          {fps}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    O navegador limita a taxa real máxima à frequência (Hz) da sua tela.
                  </p>
                </div>

                {/* 4K Ultra + Resolution Scale */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        enable4K: !s.enable4K,
                        graphicsQuality: 'custom',
                      })
                    }
                    className={`fn-btn p-3 rounded-xl border-2 text-left cursor-pointer ${
                      s.enable4K
                        ? 'bg-gradient-to-r from-[#00E5FF] to-[#0284C7] text-white border-white'
                        : 'bg-[#081226] text-slate-200 border-white/15'
                    }`}
                  >
                    <div className="font-hud text-sm font-black">MODO 4K ULTRA</div>
                    <div className="text-[10px] opacity-90">
                      {s.enable4K ? 'ATIVO · Máxima nitidez 4K' : 'DESATIVADO · Padrão adaptativo'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ showFpsCounter: !(s.showFpsCounter ?? true) })}
                    className={`fn-btn p-3 rounded-xl border-2 text-left cursor-pointer ${
                      s.showFpsCounter ?? true
                        ? 'bg-gradient-to-r from-[#38EF7D] to-[#16A34A] text-white border-white'
                        : 'bg-[#081226] text-slate-200 border-white/15'
                    }`}
                  >
                    <div className="font-hud text-sm font-black">CONTADOR DE FPS NA HUD</div>
                    <div className="text-[10px] opacity-90">
                      {s.showFpsCounter ?? true ? 'VISÍVEL NA PARTIDA' : 'OCULTO'}
                    </div>
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-display font-black">
                    <span className="text-white">Escala de Resolução</span>
                    <span className="font-mono-num text-[#FFE600]">
                      {Math.round((s.resolutionScale ?? 1.0) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.65}
                    max={2.0}
                    step={0.05}
                    value={s.resolutionScale ?? 1.0}
                    onChange={(e) =>
                      onUpdateSettings({
                        resolutionScale: Number(parseFloat(e.target.value).toFixed(2)),
                        graphicsQuality: 'custom',
                      })
                    }
                    className="w-full accent-[#FFE600] cursor-pointer"
                  />
                </div>

                {/* Shadows, Particles & LOD */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        shadowsEnabled: !(s.shadowsEnabled ?? true),
                        graphicsQuality: 'custom',
                      })
                    }
                    className={`fn-btn py-2 px-3 rounded-xl border font-hud text-xs font-black cursor-pointer ${
                      s.shadowsEnabled ?? true
                        ? 'bg-[#FFE600] text-[#090D16] border-white'
                        : 'bg-[#081226] text-slate-300 border-white/15'
                    }`}
                  >
                    SOMBRAS: {s.shadowsEnabled ?? true ? 'LIGADAS' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        particlesEnabled: !(s.particlesEnabled ?? true),
                        graphicsQuality: 'custom',
                      })
                    }
                    className={`fn-btn py-2 px-3 rounded-xl border font-hud text-xs font-black cursor-pointer ${
                      s.particlesEnabled ?? true
                        ? 'bg-[#00E5FF] text-[#090D16] border-white'
                        : 'bg-[#081226] text-slate-300 border-white/15'
                    }`}
                  >
                    PARTÍCULAS: {s.particlesEnabled ?? true ? 'LIGADAS' : 'OFF'}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-hud font-black text-white">DISTÂNCIA DE DETALHES (LOD)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['short', 'Curta'],
                        ['medium', 'Média'],
                        ['far', 'Longa'],
                      ] as Array<[LodDistanceOption, string]>
                    ).map(([lodId, label]) => (
                      <button
                        key={lodId}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ lodDistance: lodId, graphicsQuality: 'custom' })
                        }
                        className={`fn-btn py-1.5 rounded-lg border font-hud text-xs font-black cursor-pointer ${
                          (s.lodDistance ?? 'far') === lodId
                            ? 'bg-[#FFE600] text-[#090D16] border-white'
                            : 'bg-[#081226] text-slate-300 border-white/15'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="fn-card rounded-3xl p-5 space-y-4">
                <h3 className="font-hud text-xl font-black uppercase text-[#38EF7D] fn-text-outline !text-[#38EF7D] flex items-center gap-2">
                  <Volume2 className="w-5 h-5 hud-icon-shadow" />
                  ÁUDIO & VOLUMES
                </h3>

                {(
                  [
                    ['musicVolume', 'Volume da Música', s.musicVolume],
                    ['sfxVolume', 'Volume dos Efeitos (SFX)', s.sfxVolume],
                    ['voiceVolume', 'Volume do Chat de Voz', s.voiceVolume],
                  ] as Array<[keyof GameSettings, string, number]>
                ).map(([key, label, value]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-display font-black">
                      <span className="text-white">{label}</span>
                      <span className="font-mono-num text-[#2EE56B]">{Math.round(value * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={value}
                      onChange={(e) =>
                        onUpdateSettings({ [key]: Number(parseFloat(e.target.value).toFixed(2)) })
                      }
                      className="w-full accent-[#2EE56B] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile HUD Touch Layout Customizer */}
          <div className="fn-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-hud text-xl font-black uppercase text-[#38BDF8] fn-text-outline !text-[#38BDF8]">
                  PERSONALIZAR HUD MOBILE (ANDROID PAISAGEM)
                </h3>
                <p className="text-xs text-slate-300">
                  Ajuste posição, tamanho e opacidade de cada botão tátil da partida
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ mobileHudLayout: {} })}
                className="fn-btn px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white font-hud text-xs font-black uppercase cursor-pointer"
              >
                Resetar HUD Padrão
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(MOBILE_HUD_LABELS) as MobileHudControlKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedHudControl(key)}
                  className={`fn-btn px-3 py-1.5 rounded-xl border text-xs font-hud font-black uppercase cursor-pointer ${
                    selectedHudControl === key
                      ? 'bg-[#FFE600] text-[#090D16] border-white'
                      : 'bg-[#081226] text-slate-200 border-white/15'
                  }`}
                >
                  {MOBILE_HUD_LABELS[key]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Posição X</span>
                  <span className="font-mono-num text-[#FFE600]">{activeHudPlacement.offsetX}px</span>
                </div>
                <input
                  type="range"
                  min={-80}
                  max={80}
                  step={2}
                  value={activeHudPlacement.offsetX}
                  onChange={(e) => updateControlPlacement({ offsetX: Number(e.target.value) })}
                  className="w-full accent-[#FFE600] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Posição Y</span>
                  <span className="font-mono-num text-[#FFE600]">{activeHudPlacement.offsetY}px</span>
                </div>
                <input
                  type="range"
                  min={-80}
                  max={80}
                  step={2}
                  value={activeHudPlacement.offsetY}
                  onChange={(e) => updateControlPlacement({ offsetY: Number(e.target.value) })}
                  className="w-full accent-[#FFE600] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Tamanho</span>
                  <span className="font-mono-num text-[#38BDF8]">{activeHudPlacement.scale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={activeHudPlacement.scale}
                  onChange={(e) =>
                    updateControlPlacement({ scale: Number(parseFloat(e.target.value).toFixed(2)) })
                  }
                  className="w-full accent-[#00E5FF] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>Opacidade</span>
                  <span className="font-mono-num text-[#2EE56B]">
                    {Math.round(activeHudPlacement.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={1.0}
                  step={0.05}
                  value={activeHudPlacement.opacity}
                  onChange={(e) =>
                    updateControlPlacement({ opacity: Number(parseFloat(e.target.value).toFixed(2)) })
                  }
                  className="w-full accent-[#2EE56B] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Friends + Room Code */}
        <div className="space-y-5">
          <div className="fn-card rounded-3xl p-5">
            <h2 className="font-hud text-2xl font-black uppercase text-white fn-text-outline flex items-center gap-2 mb-1">
              <Users className="w-5 h-5 text-[#38BDF8] hud-icon-shadow" />
              AMIGOS & GRUPO
            </h2>
            <p className="text-xs text-slate-300 mb-4">
              Adicione amigos pelo nome e convide para seu grupo ou entre com código da sala
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!friendInput.trim()) return;
                onAddFriend(friendInput.trim());
                setFriendInput('');
              }}
              className="flex gap-2 mb-4"
            >
              <input
                type="text"
                value={friendInput}
                onChange={(e) => setFriendInput(e.target.value)}
                placeholder="Nome do amigo (ex: JoaoRoyale)"
                className="flex-1 px-3 py-2.5 rounded-xl bg-[#081226] border-2 border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
              />
              <button
                type="submit"
                className="fn-btn px-4 py-2.5 min-h-[44px] rounded-xl hud-btn-fn bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white fn-text-outline font-hud font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 hud-icon-shadow" />
                <span>ADICIONAR</span>
              </button>
            </form>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {saveData.friends.map((f) => {
                const inParty = party.some((m) => m.id === f.id);
                const statusBadge =
                  f.status === 'online'
                    ? { label: 'Online', cls: 'bg-[#2EE56B] text-[#090D16]' }
                    : f.status === 'in_match'
                      ? { label: 'Em Partida', cls: 'bg-[#00E5FF] text-[#090D16]' }
                      : { label: 'Offline', cls: 'bg-slate-700 text-slate-300' };

                return (
                  <div
                    key={f.id}
                    className="p-3 rounded-2xl bg-[#081226] border border-white/15 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-hud font-bold text-base text-white truncate flex items-center gap-2 fn-text-outline">
                        <span className="truncate">{f.name}</span>
                        <span className="text-xs text-[#38BDF8] font-mono-num">{f.tag}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-hud font-black ${statusBadge.cls}`} style={{ WebkitTextStroke: '0px' }}>
                          {statusBadge.label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">Nível {f.level}</div>
                    </div>

                    {inParty ? (
                      <button
                        onClick={() => onRemoveFromParty(f.id)}
                        className="fn-btn px-3 py-2 min-h-[40px] rounded-xl bg-gradient-to-b from-[#1D3158] to-[#0E1A33] hover:from-[#FF416C] hover:to-[#E11D48] text-xs font-hud font-black uppercase text-white hud-btn-fn fn-text-outline cursor-pointer shrink-0"
                      >
                        NO GRUPO
                      </button>
                    ) : (
                      <button
                        onClick={() => onInviteFriend(f.id)}
                        className="fn-btn px-3 py-2 min-h-[40px] rounded-xl bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white hud-btn-fn fn-text-outline text-xs font-hud font-black uppercase flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5 hud-icon-shadow" />
                        {f.status === 'in_match' ? 'Entrar no Grupo' : 'Convidar para Grupo'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Salas & Código */}
          <div className="fn-card rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="font-hud text-xl font-black uppercase text-[#FFE600] fn-text-outline !text-[#FFE600]">
                SALAS COM CÓDIGO (MULTIPLAYER ONLINE)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono-num font-black whitespace-nowrap shrink-0 ${
                  wsConnected ? 'bg-[#2EE56B] text-[#090D16]' : 'bg-slate-700 text-slate-200'
                }`}
              >
                {wsConnected ? `ONLINE · ${wsOnlineCount} CONECTADO(S)` : 'MODO ABA/LOCAL'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mb-3">
              Crie uma sala em tempo real via WebSocket e compartilhe o código <strong className="text-white">BOOM-XXXX</strong> com outros jogadores
            </p>

            <div className="flex flex-wrap gap-2 mb-3">
              <button
                onClick={() => {
                  setRoomError(null);
                  onCreateRoom();
                }}
                className="fn-btn px-4 py-2.5 min-h-[42px] rounded-xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-xs font-black uppercase fn-text-outline cursor-pointer"
              >
                <span>CRIAR SALA</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const ok = onJoinRoom(roomCodeInput);
                  if (!ok) {
                    setRoomError('Código inválido! Use o formato BOOM-1234.');
                  } else {
                    setRoomError(null);
                    setRoomCodeInput('');
                  }
                }}
                className="flex-1 flex gap-2 min-w-[200px]"
              >
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="BOOM-1234"
                  className="flex-1 px-3 py-2 rounded-xl bg-[#090D16] border-2 border-white/15 text-xs font-mono-num text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
                />
                <button
                  type="submit"
                  className="fn-btn px-4 py-2 rounded-xl hud-btn-fn bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white fn-text-outline font-hud text-xs font-black uppercase cursor-pointer"
                >
                  ENTRAR COM CÓDIGO
                </button>
              </form>
            </div>

            {roomError && <p className="text-xs text-[#FF3366] font-bold mb-2">{roomError}</p>}

            {activeRoom && (
              <div className="p-3 bg-[#090D16] border-2 border-[#FFD400]">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="text-[10px] text-[#00E5FF] font-display font-black">SALA ATIVA</div>
                    <div className="font-mono-num text-lg font-black text-[#FFE600]">{activeRoom.code}</div>
                  </div>
                  <button
                    onClick={onLeaveRoom}
                    className="px-3 py-1 bg-[#FF3366] text-white font-display text-xs font-black cursor-pointer"
                  >
                    SAIR DA SALA
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeRoom.members.map((m) => (
                    <span
                      key={m.id}
                      className="px-2 py-1 bg-[#161F33] border border-[#00E5FF] text-[11px] font-bold text-white"
                    >
                      {m.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Chat + Voice Chat */}
        <div className="space-y-5">
          <div className="boom-metal-bg comic-plate p-5">
            <h2 className="font-display text-xl font-black italic text-white comic-text-stroke mb-1">
              CHAT RÁPIDO DO GRUPO
            </h2>
            <p className="text-xs text-slate-300 mb-3">
              Envie mensagens instantâneas para seu grupo antes da partida
            </p>
            <div className="flex flex-wrap gap-2 mb-3">
              {QUICK_CHAT_PRESETS.map((msg) => (
                <button
                  key={msg}
                  onClick={() => onSendQuickChat(msg)}
                  className="px-3 py-2 min-h-[38px] -skew-x-6 comic-plate-sm bg-[#FFE600] hover:bg-white text-[#090D16] font-display text-xs font-black cursor-pointer"
                >
                  <span className="skew-x-6 inline-block">{msg}</span>
                </button>
              ))}
            </div>
            <div className="bg-[#090D16] border-2 border-[#090D16] p-3 h-36 overflow-y-auto space-y-1.5">
              {quickChats.length === 0 ? (
                <div className="text-xs text-slate-500">Nenhuma mensagem enviada ainda...</div>
              ) : (
                quickChats.map((qc) => (
                  <div key={qc.id} className="text-xs text-slate-100">
                    <strong className="text-[#00E5FF]">{qc.sender}:</strong> {qc.text}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="boom-metal-bg comic-plate p-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-xl font-black italic text-white comic-text-stroke flex items-center gap-2 mb-1">
                <Mic className="w-5 h-5 text-[#2EE56B]" />
                CHAT DE VOZ INTEGRADO
              </h2>
              <p className="text-xs text-slate-300 mb-4">
                Comunicação de esquadrão via microfone com Push-to-Talk [T] e roda de rádio [G]
              </p>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-[#090D16] border-2 border-[#090D16]">
                  <div>
                    <div className="text-sm font-bold text-white">Chat de Voz</div>
                    <div className="text-xs text-slate-400">Captura de áudio do navegador</div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateVoiceSettings({ enabled: !saveData.voiceSettings.enabled })
                    }
                    className={`px-4 py-2 min-h-[40px] font-display text-xs font-black cursor-pointer ${
                      saveData.voiceSettings.enabled
                        ? 'bg-[#2EE56B] text-[#090D16]'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {saveData.voiceSettings.enabled ? 'LIGADO' : 'DESLIGADO'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 bg-[#090D16] border-2 border-[#090D16]">
                  <div>
                    <div className="text-sm font-bold text-white">Modo de Transmissão</div>
                    <div className="text-xs text-slate-400">Segurar [T] ou Microfone Aberto</div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateVoiceSettings({ pushToTalk: !saveData.voiceSettings.pushToTalk })
                    }
                    className="px-3 py-2 min-h-[40px] bg-slate-800 hover:bg-slate-700 font-display text-xs font-black text-white cursor-pointer"
                  >
                    {saveData.voiceSettings.pushToTalk ? 'PUSH-TO-TALK [T]' : 'MIC ABERTO'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 bg-[#090D16] border-2 border-[#090D16]">
                  <div>
                    <div className="text-sm font-bold text-white">Ouvir Retorno (Teste)</div>
                    <div className="text-xs text-slate-400">Reproduz sua voz com filtro de rádio</div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateVoiceSettings({ loopback: !saveData.voiceSettings.loopback })
                    }
                    className={`px-3 py-2 min-h-[40px] font-display text-xs font-black cursor-pointer ${
                      saveData.voiceSettings.loopback
                        ? 'bg-[#00E5FF] text-[#090D16]'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {saveData.voiceSettings.loopback ? 'ATIVADO' : 'DESATIVADO'}
                  </button>
                </div>

                <div className="p-3 bg-[#090D16] border-2 border-[#090D16]">
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                    <span>Nível do Microfone</span>
                    <span className="font-mono-num text-[#2EE56B] font-bold">
                      {Math.round(voiceStatus.level * 100)}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-900 border border-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2EE56B]"
                      style={{ width: `${Math.round(voiceStatus.level * 100)}%` }}
                    />
                  </div>
                  {voiceStatus.micError && (
                    <p className="text-xs text-[#FFE600] mt-2">{voiceStatus.micError}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
