import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crosshair,
  Crown,
  Flame,
  Lock,
  Mic,
  MicOff,
  Monitor,
  Newspaper,
  PackageOpen,
  Pencil,
  Play,
  Plus,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Shuffle,
  Sliders,
  Sparkles,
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
import { QUICK_CHAT_PRESETS } from '../state/roomSync';
import { getLevelFromXp } from '../state/storage';
import {
  BattlePassReward,
  BuildRule,
  CosmeticItem,
  CosmeticType,
  GameMode,
  GameSettings,
  GraphicsQuality,
  LobbyTab,
  PartyMember,
  PlayerSaveData,
  QuickChatMessage,
  RoomState,
} from '../types/game';
import { CosmeticThumbnail } from './CosmeticThumbnail';

const MODE_LABELS: Record<GameMode, string> = {
  solo: 'SOLO',
  duo: 'DUPLA',
  trio: 'TRIO',
  squad: 'ESQUADRÃO',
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
}) => {
  const [lockerFilter, setLockerFilter] = useState<CosmeticType | 'pass_exclusive'>('skin');
  const [friendInput, setFriendInput] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(saveData.playerName);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [buyCoinsModalOpen, setBuyCoinsModalOpen] = useState(false);
  const [passPage, setPassPage] = useState(1);
  const [selectedTier, setSelectedTier] = useState(1);
  const [selectedTrack, setSelectedTrack] = useState<'free' | 'premium'>('premium');
  const [shopNow, setShopNow] = useState<Date>(() => new Date());
  const [boughtConfettiAt, setBoughtConfettiAt] = useState(0);
  const [testerPos, setTesterPos] = useState({ x: 50, y: 50 });
  const [testerAds, setTesterAds] = useState(false);
  const testerLastRef = useRef<{ x: number; y: number } | null>(null);

  const { level, currentXp, nextLevelXp } = getLevelFromXp(saveData.xp);

  useEffect(() => {
    setNameDraft(saveData.playerName);
  }, [saveData.playerName]);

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

  const isEquipped = (item: CosmeticItem) => {
    if (item.type === 'skin') return saveData.equippedSkin === item.id;
    if (item.type === 'backbling') return saveData.equippedBackBling === item.id;
    if (item.type === 'pickaxe') return saveData.equippedPickaxe === item.id;
    if (item.type === 'glider') return saveData.equippedGlider === item.id;
    if (item.type === 'wrap') return saveData.equippedWrap === item.id;
    if (item.type === 'spray') return saveData.equippedSpray === item.id;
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

  if (activeTab === 'play') {
    return (
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pt-16 pb-3 px-3 sm:pt-20 sm:pb-6 sm:px-6">
        {/* Top Row: Comic Pass Card & Squad Box */}
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="pointer-events-auto w-52 sm:w-76 boom-metal-bg comic-plate -skew-x-3 p-2.5 sm:p-4">
            <div className="skew-x-3">
              {/* Inline Player Name Editor */}
              <div className="flex items-center justify-between gap-1.5 mb-2 pb-1.5 border-b border-white/15">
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
                      className="flex-1 min-w-0 px-2 py-0.5 bg-[#0A0A0A] border-2 border-[#00D4FF] text-xs font-display font-black text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 bg-[#3DDC00] text-[#0A0A0A] border-2 border-[#0A0A0A] cursor-pointer"
                      title="Salvar nome"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-[10px] font-display font-black text-[#00D4FF]">JOGADOR:</span>
                      <span
                        className={`font-display text-xs sm:text-sm font-black truncate ${
                          saveData.isDev ? 'text-[#FFE600]' : 'text-white'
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
                        className="px-2 py-1 bg-[#0A0A0A] hover:bg-[#FFD400] hover:text-[#0A0A0A] text-[#00D4FF] border border-white/25 cursor-pointer shrink-0 flex items-center gap-1 font-display text-[10px] font-black"
                        title="Editar nome"
                      >
                        <Pencil className="w-3 h-3" />
                        <span className="hidden sm:inline">EDITAR NOME</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center justify-between mb-1.5">
                <h2 className="font-display text-xs sm:text-sm font-black italic text-[#FFD400]">
                  PASSE · NV {level}/100
                </h2>
                <span className="font-mono-num text-[11px] font-bold text-[#00D4FF]">
                  {currentXp}/{nextLevelXp} XP
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#0A0A0A] border border-[#0A0A0A] overflow-hidden mb-2.5">
                <div
                  className="h-full bg-[#FFD400]"
                  style={{ width: `${Math.min(100, (currentXp / nextLevelXp) * 100)}%` }}
                />
              </div>
              <div className="space-y-1.5 hidden sm:block">
                {QUESTS.slice(0, 3).map((q) => {
                  const prog = saveData.questProgress[q.id] ?? 0;
                  const done = saveData.completedQuests.includes(q.id);
                  return (
                    <div key={q.id} className="text-xs flex items-center justify-between text-slate-100">
                      <span className={done ? 'line-through text-slate-400 truncate' : 'truncate font-medium'}>
                        {q.title}
                      </span>
                      <span className="font-mono-num text-[#00E5FF] font-bold ml-1">
                        {Math.min(prog, q.target)}/{q.target}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="sm:mt-2 sm:pt-2 sm:border-t sm:border-white/15 flex items-center justify-between text-[11px] text-slate-300">
                <span>Vitórias: <strong className="text-white font-mono-num">{saveData.stats.wins}</strong></span>
                <span>·</span>
                <span>Elims: <strong className="text-white font-mono-num">{saveData.stats.eliminations}</strong></span>
              </div>
            </div>
          </div>

          {/* Squad & Voice Panel */}
          <div className="pointer-events-auto w-44 sm:w-72 boom-metal-bg comic-plate -skew-x-3 p-2.5 sm:p-4">
            <div className="skew-x-3">
              <div className="flex items-center justify-between gap-1 mb-2">
                <h2 className="font-display text-xs sm:text-sm font-black italic text-white truncate">
                  GRUPO & VOZ
                </h2>
                <button
                  onClick={() =>
                    onUpdateVoiceSettings({ enabled: !saveData.voiceSettings.enabled })
                  }
                  className={`px-2 py-1 text-[11px] font-display font-black flex items-center gap-1 cursor-pointer min-h-[32px] border-2 border-[#090D16] ${
                    saveData.voiceSettings.enabled
                      ? 'bg-[#2EE56B] text-[#090D16]'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {saveData.voiceSettings.enabled ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
                  <span>{saveData.voiceSettings.enabled ? 'VOZ' : 'OFF'}</span>
                </button>
              </div>

              {activeRoom && (
                <div className="mb-2 px-2 py-1 bg-[#090D16] border border-[#FFD400] flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-mono-num font-black text-[#FFD400]">
                    SALA: {activeRoom.code}
                  </span>
                  <button
                    onClick={onLeaveRoom}
                    className="text-slate-300 hover:text-[#FF3366] font-bold cursor-pointer"
                  >
                    Sair
                  </button>
                </div>
              )}

              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {party.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-2 py-1 bg-[#090D16] border border-white/10 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Volume2
                        className={`w-3 h-3 shrink-0 ${
                          m.isPlayer && voiceStatus.speaking ? 'text-[#2EE56B]' : 'text-[#00E5FF]'
                        }`}
                      />
                      <span className="truncate font-bold text-white">{m.name}</span>
                    </div>
                    {!m.isPlayer && (
                      <button
                        onClick={() => onRemoveFromParty(m.id)}
                        className="text-slate-400 hover:text-[#FF3366] cursor-pointer p-0.5"
                      >
                        <UserMinus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Current Skin Card + GOLD BOOM Banner + Island Banner + Mode & Giant Arcade Play CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2.5">
          <div className="flex flex-col gap-2 max-w-md">
            {/* CURRENT SKIN CARD + TROCAR SKIN BUTTON */}
            <div className="pointer-events-auto boom-metal-bg border-2 border-[#00D4FF] shadow-[4px_4px_0_#0A0A0A] -skew-x-3 p-2">
              <div className="skew-x-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CosmeticThumbnail
                    previewKey={saveData.equippedSkin}
                    rarity={getCosmetic(saveData.equippedSkin).rarity}
                    size={52}
                    className="w-10 h-10 border-2 border-[#0A0A0A] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-display font-black text-[#00D4FF] flex items-center gap-1">
                      <Shirt className="w-3 h-3 shrink-0" />
                      SKIN ATUAL
                    </div>
                    <div className="font-display text-xs sm:text-sm font-black text-white truncate">
                      {getCosmetic(saveData.equippedSkin).name}
                    </div>
                    {saveData.equippedSkin === 'default' && (
                      <div className="inline-block mt-0.5 px-1.5 py-0.5 bg-[#00D4FF]/20 border border-[#00D4FF] text-[10px] font-bold text-[#00D4FF]">
                        Você está usando Skin Default
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onNavigateTab?.('locker')}
                  className="px-3 py-1.5 min-h-[36px] bg-[#FFD400] hover:bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] font-display text-[11px] font-black whitespace-nowrap cursor-pointer shrink-0"
                >
                  Trocar Skin
                </button>
              </div>
            </div>

            {/* GOLD BOOM EVENT BANNER */}
            <div className="pointer-events-auto bg-gradient-to-r from-[#451A03]/95 via-[#78350F]/95 to-[#451A03]/95 border-2 border-[#FFD400] shadow-[4px_4px_0_#0A0A0A] -skew-x-3 p-2.5">
              <div className="skew-x-3 flex items-center gap-2.5">
                <div className="flex -space-x-2 shrink-0">
                  <CosmeticThumbnail
                    previewKey="pick_bisteca_dourada"
                    rarity="legendary"
                    size={54}
                    className="w-10 h-10 border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="skin_joreu_dourado"
                    rarity="legendary"
                    size={54}
                    className="w-10 h-10 border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="weapon_ar67_gold"
                    rarity="legendary"
                    size={54}
                    className="w-10 h-10 border-2 border-[#FFD400]"
                  />
                  <CosmeticThumbnail
                    previewKey="back_raio_red_lock"
                    rarity="legendary"
                    size={54}
                    className="w-10 h-10 border-2 border-[#FFD400]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-black italic text-[#FFD400] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      GOLD BOOM - SÓ NOS BAÚS
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#0A0A0A] border border-[#FFD400] text-[10px] font-mono-num font-black text-[#FFD400] whitespace-nowrap">
                      Baús abertos: {saveData.chestsOpened}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-100 leading-tight mt-0.5">
                    Picareta Dourada de Bisteca (0,000322%) · Joréu Dourado (0,000000232%) · AR-67 Dourada (0,230%) · Mochila Raio Red Lock (0,000456%)
                  </div>
                </div>
              </div>
            </div>

            <div className="pointer-events-auto hidden md:block bg-[#161F33] comic-plate-sm -skew-x-6 px-4 py-2 text-xs text-slate-200">
              <div className="skew-x-6">
                <span className="font-display font-black text-[#FFD400]">ILHA 3200m · 8 MONTANHAS · CASTELO REAL · 2 CHEFÕES</span>
                <div className="text-[11px] text-slate-300">
                  Cachoeira Colorida · Torres Inglesas · Fazenda Fria · Castelo Real · Pântano Sombrio · Vulcão Ativo
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-stretch sm:items-end gap-2">
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <button
                onClick={onTriggerEmote}
                className="px-3.5 py-2 min-h-[44px] -skew-x-6 comic-plate-sm bg-[#161F33] hover:bg-slate-800 text-xs font-display font-black text-[#FFE600] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 skew-x-6" />
                <span className="skew-x-6">EMOTE</span>
              </button>

              <button
                onClick={() => setModeModalOpen(true)}
                className="px-4 py-2 min-h-[44px] -skew-x-6 comic-plate-sm bg-[#090D16] hover:bg-[#161F33] border-2 border-[#00E5FF] text-xs font-display font-black text-white flex items-center gap-2 cursor-pointer"
              >
                <span className="skew-x-6 text-[#00E5FF]">SELEÇÃO DE MODO:</span>
                <span className="skew-x-6 text-[#FFE600]">
                  {MODE_LABELS[mode]} · {buildRule === 'build' ? 'COM CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'}
                </span>
              </button>
            </div>

            <button
              onClick={onStartMatch}
              className="w-full sm:w-auto px-9 py-3.5 min-h-[54px] -skew-x-6 comic-plate-lg boom-btn-cta hover:brightness-110 active:scale-[0.98] font-display text-lg sm:text-xl font-black italic tracking-tight flex items-center justify-center gap-2.5 cursor-pointer transition-all"
            >
              <Play className="w-5 h-5 fill-[#090D16] skew-x-6" />
              <span className="skew-x-6">
                JOGAR ({MODE_LABELS[mode]} · {buildRule === 'build' ? 'CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'})
              </span>
            </button>
          </div>
        </div>

        {/* MODAL SELEÇÃO DE MODO (4 TIMES × COM/SEM CONSTRUÇÃO) */}
        {modeModalOpen && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-4">
            <div className="boom-metal-bg comic-plate-lg max-w-3xl w-full p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b-2 border-[#FFD400]/40">
                <div>
                  <div className="text-[11px] font-display font-black text-[#00E5FF]">
                    CONFIGURE SUA PARTIDA NA ILHA ROYALE
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-black italic text-white comic-text-stroke">
                    SELEÇÃO DE MODO
                  </h2>
                </div>
                <button
                  onClick={() => setModeModalOpen(false)}
                  className="px-3 py-1.5 bg-[#FF3366] text-white font-display text-xs font-black border-2 border-[#090D16] cursor-pointer"
                >
                  FECHAR
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                {/* Coluna 1: Tamanho do Time */}
                <div className="bg-[#090D16] comic-plate-sm p-3.5 space-y-2">
                  <div className="text-xs font-display font-black text-[#FFE600] mb-2">
                    1. TAMANHO DO TIME
                  </div>
                  {(
                    [
                      ['solo', 'SOLO', '1 jogador por equipe · Todos contra todos'],
                      ['duo', 'DUPLA', '2 jogadores por equipe · Com sistema de reviver'],
                      ['trio', 'TRIO', '3 jogadores por equipe · Ação tática coordenada'],
                      ['squad', 'ESQUADRÃO', '4 jogadores por equipe · Guerra total na ilha'],
                    ] as Array<[GameMode, string, string]>
                  ).map(([mId, label, desc]) => (
                    <button
                      key={mId}
                      onClick={() => onSelectMode(mId)}
                      className={`w-full text-left p-3 border-2 transition-colors cursor-pointer ${
                        mode === mId
                          ? 'bg-[#00E5FF] text-[#090D16] border-[#FFE600]'
                          : 'bg-[#161F33] text-white border-[#090D16] hover:border-[#00E5FF]'
                      }`}
                    >
                      <div className="font-display text-sm font-black">{label}</div>
                      <div className={`text-[11px] ${mode === mId ? 'text-[#090D16] font-bold' : 'text-slate-300'}`}>
                        {desc}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Coluna 2: Construção */}
                <div className="bg-[#090D16] comic-plate-sm p-3.5 space-y-2 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="text-xs font-display font-black text-[#FFE600] mb-2">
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
                        className={`w-full text-left p-3.5 border-2 transition-colors cursor-pointer ${
                          buildRule === rId
                            ? 'bg-[#FFE600] text-[#090D16] border-white'
                            : 'bg-[#161F33] text-white border-[#090D16] hover:border-[#FFE600]'
                        }`}
                      >
                        <div className="font-display text-sm font-black">{label}</div>
                        <div className={`text-[11px] ${buildRule === rId ? 'text-[#090D16] font-bold' : 'text-slate-300'}`}>
                          {desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="p-3 bg-[#161F33] border-2 border-[#00E5FF] mt-3">
                    <div className="text-[10px] font-display font-black text-[#00E5FF]">RESUMO SELECIONADO</div>
                    <div className="font-display text-base font-black text-white">
                      {MODE_LABELS[mode]} · {buildRule === 'build' ? 'COM CONSTRUÇÃO' : 'SEM CONSTRUÇÃO'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  onClick={() => setModeModalOpen(false)}
                  className="px-5 py-2.5 min-h-[44px] -skew-x-6 comic-plate-sm bg-slate-800 hover:bg-slate-700 text-white font-display text-xs font-black cursor-pointer"
                >
                  <span className="skew-x-6 inline-block">CONFIRMAR</span>
                </button>
                <button
                  onClick={() => {
                    setModeModalOpen(false);
                    onStartMatch();
                  }}
                  className="px-7 py-2.5 min-h-[44px] -skew-x-6 comic-plate boom-btn-cta hover:brightness-110 font-display text-sm font-black cursor-pointer flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-[#090D16] skew-x-6" />
                  <span className="skew-x-6">JOGAR AGORA</span>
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
    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#FFE600]/40">
            <h2 className="font-display text-2xl sm:text-3xl font-black italic text-white comic-text-stroke flex items-center gap-2.5">
              <Newspaper className="w-7 h-7 text-[#FFE600]" />
              JORNAL DA ILHA ROYALE
            </h2>
            <span className="px-3 py-1 bg-[#090D16] border-2 border-[#FFE600] -skew-x-6 text-xs font-mono-num font-black text-[#FFE600]">
              <span className="skew-x-6 inline-block">BAÚS ABERTOS: {saveData.chestsOpened}</span>
            </span>
          </div>

          {/* Animated Seasonal Main Banner */}
          <div className="relative comic-plate-lg overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#7F1D1D] p-5 sm:p-7">
            <div
              className="pointer-events-none absolute -inset-24 opacity-20 animate-spin"
              style={{
                animationDuration: '26s',
                backgroundImage:
                  'conic-gradient(from 0deg, transparent 0deg, #FFE600 18deg, transparent 36deg, transparent 90deg, #FFFFFF 108deg, transparent 126deg)',
              }}
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFE600] text-[#090D16] -skew-x-6 font-display text-xs font-black">
                  <Flame className="w-4 h-4 skew-x-6" />
                  <span className="skew-x-6">ATUALIZAÇÃO V2 · TEMPORADA 1</span>
                </div>

                <h3 className="font-display text-2xl sm:text-4xl font-black italic text-white comic-text-stroke leading-tight">
                  🔥 TEMPORADA 1 - GUERREIROS BRITÂNICOS JÁ DISPONÍVEL!
                </h3>

                <p className="text-sm sm:text-base text-slate-100 leading-relaxed font-medium">
                  Novo Passe de Batalha, 10 Skins, Mapa Atualizado, Evento Gold Boom e muito mais. Disponível na Loja agora!
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => onNavigateTab?.('battlepass')}
                    className="px-6 py-3 min-h-[48px] -skew-x-6 comic-plate boom-btn-cta hover:brightness-110 font-display text-sm sm:text-base font-black cursor-pointer flex items-center gap-2"
                  >
                    <Crown className="w-4 h-4 skew-x-6" />
                    <span className="skew-x-6">VER PASSE</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab?.('shop')}
                    className="px-6 py-3 min-h-[48px] -skew-x-6 comic-plate bg-[#00E5FF] hover:bg-white text-[#090D16] font-display text-sm sm:text-base font-black cursor-pointer flex items-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4 skew-x-6" />
                    <span className="skew-x-6">VER LOJA</span>
                  </button>
                </div>
              </div>

              {/* 3D Featured Map & Skin Showcase */}
              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="bg-[#090D16]/90 comic-plate p-3 flex flex-col items-center text-center">
                  <CosmeticThumbnail
                    previewKey="skin_rei_britanico"
                    rarity="legendary"
                    size={128}
                    className="w-28 h-28 border-2 border-white/60 mb-2"
                  />
                  <span className="font-display text-xs font-black text-white">REI BRITÂNICO</span>
                  <span className="text-[10px] text-[#FFE600] font-bold">Nível 100 do Passe</span>
                </div>
                <div className="bg-[#090D16]/90 comic-plate p-3 flex flex-col items-center text-center border-[#FFE600]">
                  <CosmeticThumbnail
                    previewKey="skin_joreu_dourado"
                    rarity="legendary"
                    size={128}
                    className="w-28 h-28 border-2 border-[#FFE600] mb-2"
                  />
                  <span className="font-display text-xs font-black text-[#FFE600]">JORÉU DOURADO</span>
                  <span className="text-[10px] text-amber-200 font-bold">Evento Gold Boom</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Feature Cards: Map Interiors, Gold Boom & Vehicles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#090D16]/90 comic-plate p-4">
              <div className="text-xs font-display font-black text-[#00E5FF] mb-1">MAPA ATUALIZADO</div>
              <h4 className="font-display text-lg font-black text-white mb-1.5">Interiores 100% Acessíveis</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Abra portas em Torres Inglesas, explore a caverna de cristais na Cachoeira, o celeiro com trator na Fazenda Fria, a cabana do Pântano e a base de lava no Vulcão!
              </p>
            </div>

            <div className="bg-[#090D16]/90 comic-plate p-4 border-[#FFE600]">
              <div className="text-xs font-display font-black text-[#FFE600] mb-1 flex items-center gap-1">
                <PackageOpen className="w-3.5 h-3.5" />
                EVENTO GOLD BOOM
              </div>
              <h4 className="font-display text-lg font-black text-white mb-1.5">Drops Lendários Só nos Baús</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Armas só aparecem em baús dourados e no chão. Cada baú tem chance rara da Picareta Dourada de Bisteca (0,000322%) e do Joréu Dourado (0,000000232%)!
              </p>
            </div>

            <div className="bg-[#090D16]/90 comic-plate p-4">
              <div className="text-xs font-display font-black text-[#2EE56B] mb-1">VEÍCULOS NA ILHA</div>
              <h4 className="font-display text-lg font-black text-white mb-1.5">3 Carros Dirigíveis</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Entre com [E] no Esportivo Vermelho, Jipe Militar ou Carro de Ouro! Use buzina [H], ligue os faróis [L] e ative o modo noturno [N].
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PASSE DE BATALHA ARCADE (NÍVEL 0 A 100 · 10 PÁGINAS + PÁG 11 SECRETA)
  // =========================================================================
  if (activeTab === 'battlepass') {
    const isSecretPage = passPage === 11;
    const pageTiers = BATTLE_PASS_TIERS.filter((t) => t.page === (isSecretPage ? 10 : passPage));
    const activeTierObj =
      BATTLE_PASS_TIERS.find((t) => t.tier === selectedTier) ?? pageTiers[0];
    const activeReward =
      selectedTrack === 'free' && activeTierObj.freeReward
        ? activeTierObj.freeReward
        : activeTierObj.premiumReward;

    const isTierUnlocked = level >= activeTierObj.tier;
    const isClaimed =
      selectedTrack === 'free' && activeTierObj.freeReward
        ? saveData.claimedFreeTiers.includes(activeTierObj.tier)
        : saveData.claimedPremiumTiers.includes(activeTierObj.tier);
    const canClaim =
      isTierUnlocked &&
      !isClaimed &&
      (selectedTrack === 'free' || saveData.hasPremiumPass);

    const activeRarity = RARITY_COLORS[activeReward.rarity];
    const activeCosmetic =
      activeReward.kind === 'cosmetic' && activeReward.cosmeticId
        ? getCosmetic(activeReward.cosmeticId)
        : null;

    const midgardCosmetic = getCosmetic('skin_midgard');
    const midgardChecklist = [
      {
        label: 'Passe de Batalha Premium',
        done: saveData.hasPremiumPass,
        progress: saveData.hasPremiumPass ? 'ATIVO' : '0/1',
      },
      {
        label: 'Nível 100 do Passe',
        done: level >= 100,
        progress: `${Math.min(level, 100)}/100`,
      },
      {
        label: 'Derrotar Chefão Midgärd 1x na Cachoeira Colorida',
        done: saveData.midgardBossKills >= 1,
        progress: `${Math.min(saveData.midgardBossKills, 1)}/1`,
      },
      {
        label: 'Abrir 50 Baús na Ilha',
        done: saveData.chestsOpened >= 50,
        progress: `${Math.min(saveData.chestsOpened, 50)}/50`,
      },
      {
        label: '25 Eliminações com Espingarda',
        done: saveData.shotgunElims >= 25,
        progress: `${Math.min(saveData.shotgunElims, 25)}/25`,
      },
    ];
    const midgardReady = midgardChecklist.every((c) => c.done) && !saveData.midgardClaimed;

    return (
      <BattlePassErrorBoundary resetKey={`${passPage}-${selectedTier}-${selectedTrack}`}>
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 pointer-events-none flex flex-col lg:flex-row justify-between p-3 sm:p-5 gap-4 overflow-y-auto lg:overflow-hidden">
        <div className="pointer-events-auto w-full lg:w-[54%] boom-metal-bg comic-plate-lg p-3 sm:p-4 flex flex-col justify-between max-h-[62vh] lg:max-h-full overflow-y-auto">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b-2 border-[#090D16]">
              <div>
                <div className="text-[11px] font-display font-black text-[#FFE600]">
                  TEMPORADA 1 · GUERREIROS BRITÂNICOS
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black italic text-white comic-text-stroke">
                  PASSE DE BATALHA (0–100)
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right min-w-[115px]">
                  <div className="font-mono-num text-sm font-black text-[#FFE600]">
                    Nível {level} / 100
                  </div>
                  <div className="font-mono-num text-[11px] text-[#00E5FF]">
                    {currentXp}/{nextLevelXp} XP
                  </div>
                  <div className="w-full h-1.5 bg-[#090D16] border border-[#090D16] mt-0.5 overflow-hidden">
                    <div
                      className="h-full bg-[#FFE600]"
                      style={{ width: `${Math.min(100, (currentXp / nextLevelXp) * 100)}%` }}
                    />
                  </div>
                </div>
                {!saveData.hasPremiumPass && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        if (saveData.bcoins < BATTLE_PASS_PRICE) {
                          setBuyCoinsModalOpen(true);
                        } else {
                          onBuyPremiumPass();
                        }
                      }}
                      className="px-3.5 py-2 min-h-[40px] -skew-x-6 comic-plate-sm boom-btn-cta hover:brightness-110 font-display font-black text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-4 h-4 skew-x-6" />
                      <span className="skew-x-6">PASSE - 15.000.000 B-Coins</span>
                    </button>
                    <button
                      onClick={() => {
                        if (saveData.bcoins < BATTLE_PASS_BUNDLE_PRICE) {
                          setBuyCoinsModalOpen(true);
                        } else {
                          onBuyPassBundle50();
                        }
                      }}
                      className="px-3.5 py-2 min-h-[40px] -skew-x-6 comic-plate-sm bg-[#00E5FF] hover:bg-white text-[#090D16] font-display font-black text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 skew-x-6" />
                      <span className="skew-x-6">COMPRAR PASSE NÍVEL 50 - 25.000.000 B-Coins</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 10 Pages + Secret Page 11 Strip */}
            <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
              <button
                onClick={() => {
                  const next = Math.max(1, passPage - 1);
                  setPassPage(next);
                  const first = BATTLE_PASS_TIERS.find((t) => t.page === next);
                  if (first) setSelectedTier(first.tier);
                }}
                className="p-2 bg-[#090D16] text-white border-2 border-[#090D16] cursor-pointer shrink-0 min-h-[38px]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((pg) => {
                const startLvl = pg === 1 ? 0 : (pg - 1) * 10 + 1;
                const endLvl = pg * 10;
                const active = passPage === pg;
                return (
                  <button
                    key={pg}
                    onClick={() => {
                      setPassPage(pg);
                      const first = BATTLE_PASS_TIERS.find((t) => t.page === pg);
                      if (first) setSelectedTier(first.tier);
                    }}
                    className={`px-3 py-1.5 -skew-x-6 border-2 border-[#090D16] text-xs font-display font-black whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                      active
                        ? 'bg-[#00E5FF] text-[#090D16]'
                        : 'bg-[#090D16] text-slate-200 hover:text-[#FFE600]'
                    }`}
                  >
                    <span className="skew-x-6 inline-block">Pág. {pg} ({startLvl}–{endLvl})</span>
                  </button>
                );
              })}

              <button
                onClick={() => setPassPage(11)}
                className={`px-3 py-1.5 -skew-x-6 border-2 text-xs font-display font-black whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] flex items-center gap-1 ${
                  isSecretPage
                    ? 'bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16] border-white'
                    : 'bg-[#090D16] text-[#FF2E88] border-[#FF2E88] hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 skew-x-6 shrink-0" />
                <span className="skew-x-6 inline-block">Pág. 11 · SECRETA</span>
              </button>

              <button
                onClick={() => {
                  const next = Math.min(11, passPage + 1);
                  setPassPage(next);
                  if (next <= 10) {
                    const first = BATTLE_PASS_TIERS.find((t) => t.page === next);
                    if (first) setSelectedTier(first.tier);
                  }
                }}
                className="p-2 bg-[#090D16] text-white border-2 border-[#090D16] cursor-pointer shrink-0 min-h-[38px]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {isSecretPage ? (
              <div className="bg-[#090D16] border-2 border-[#FF2E88] p-4 space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="p-2 bg-gradient-to-br from-[#FF2E88] via-[#FFD400] to-[#00D4FF] border-2 border-[#090D16] shrink-0">
                    <CosmeticThumbnail
                      previewKey="skin_midgard"
                      rarity="mythic"
                      size={144}
                      className="w-32 h-32 bg-[#090D16]"
                    />
                  </div>
                  <div className="space-y-1.5 text-center sm:text-left">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#FF2E88] text-white font-display text-[10px] font-black -skew-x-6">
                      <ShieldCheck className="w-3.5 h-3.5 skew-x-6" />
                      <span className="skew-x-6">EXCLUSIVO DO PASSE — NUNCA VOLTA NA LOJA</span>
                    </span>
                    <h3 className="font-display text-xl sm:text-2xl font-black italic text-white comic-text-stroke">
                      PÁGINA 11 — BÔNUS SECRETA: MIDGÄRD ARCO-ÍRIS
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Armadura de prata nobre, capacete com chifres, olhos azuis brilhantes, capa real e aura arco-íris! Complete os 5 desafios secretos para liberar esta skin mítica extra.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {midgardChecklist.map((req) => (
                    <div
                      key={req.label}
                      className={`p-2.5 border-2 flex items-center justify-between gap-2 ${
                        req.done
                          ? 'bg-[#2EE56B]/15 border-[#2EE56B] text-white'
                          : 'bg-[#161F33] border-[#090D16] text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {req.done ? (
                          <Check className="w-4 h-4 text-[#2EE56B] shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#FF2E88] shrink-0" />
                        )}
                        <span className="text-xs font-bold truncate">{req.label}</span>
                      </div>
                      <span
                        className={`font-mono-num text-xs font-black shrink-0 ${
                          req.done ? 'text-[#2EE56B]' : 'text-[#FFE600]'
                        }`}
                      >
                        {req.progress}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Tier Grid with 360° 3D Miniatures */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {pageTiers.map((tierObj) => {
                  const unlocked = level >= tierObj.tier;
                  const isSelected = selectedTier === tierObj.tier;
                  const mainReward = tierObj.freeReward ?? tierObj.premiumReward;
                  const rColor = RARITY_COLORS[tierObj.premiumReward.rarity];
                  const premClaimed = saveData.claimedPremiumTiers.includes(tierObj.tier);
                  const freeClaimed = saveData.claimedFreeTiers.includes(tierObj.tier);
                  const previewKey =
                    tierObj.premiumReward.kind === 'bcoins'
                      ? 'bcoins'
                      : tierObj.premiumReward.cosmeticId ?? 'skin_recruta';

                  return (
                    <button
                      key={tierObj.tier}
                      onClick={() => {
                        setSelectedTier(tierObj.tier);
                        setSelectedTrack(tierObj.freeReward ? 'free' : 'premium');
                      }}
                      className={`text-left p-2 comic-plate-sm transition-transform cursor-pointer flex flex-col justify-between min-h-[126px] ${
                        isSelected
                          ? 'bg-[#FFE600] text-[#090D16] -translate-y-0.5'
                          : unlocked
                            ? 'bg-[#090D16] text-white hover:bg-slate-900'
                            : 'bg-[#090D16]/85 text-slate-300 opacity-90'
                      }`}
                      style={{
                        borderBottomColor: isSelected ? '#090D16' : rColor.hex,
                        borderBottomWidth: '4px',
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1 w-full">
                        <span className="font-mono-num font-black">NV. {tierObj.tier}</span>
                        {premClaimed || freeClaimed ? (
                          <Check className="w-3.5 h-3.5 text-[#2EE56B]" />
                        ) : !unlocked ? (
                          <Lock className="w-3.5 h-3.5 opacity-60" />
                        ) : null}
                      </div>

                      <div className="flex items-center justify-center my-1">
                        <CosmeticThumbnail
                          previewKey={previewKey}
                          rarity={tierObj.premiumReward.rarity}
                          size={72}
                          className="w-14 h-14 border-2 border-[#090D16]"
                        />
                      </div>

                      <div>
                        <div className="font-display text-[11px] font-black leading-tight line-clamp-1">
                          {tierObj.premiumReward.label}
                        </div>
                        <div
                          className="text-[10px] font-bold"
                          style={{ color: isSelected ? '#090D16' : rColor.hex }}
                        >
                          {mainReward === tierObj.freeReward ? 'Grátis + Premium' : 'Passe Premium'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: 3D Stage Details + Claim CTA */}
        <div className="pointer-events-none w-full lg:w-[44%] flex flex-col justify-end">
          {isSecretPage ? (
            <div className="pointer-events-auto boom-metal-bg comic-plate-lg border-[#FF2E88] p-4 sm:p-5">
              <div className="font-display text-xs font-black uppercase text-[#FF2E88] mb-1">
                MÍTICO · PÁGINA 11 SECRETA DO PASSE
              </div>
              <h3 className="font-display text-2xl font-black italic text-white comic-text-stroke mb-1">
                {midgardCosmetic.name}
              </h3>
              <p className="text-xs text-slate-200 mb-4">{midgardCosmetic.description}</p>

              {saveData.midgardClaimed ? (
                <div className="space-y-2">
                  <div className="w-full py-2.5 bg-[#2EE56B] text-[#090D16] comic-plate-sm font-display font-black text-sm text-center">
                    SKIN EXTRA DESBLOQUEADA!
                  </div>
                  <button
                    onClick={() => onEquipCosmetic(midgardCosmetic)}
                    className="w-full py-3 min-h-[46px] -skew-x-3 comic-plate boom-btn-cta hover:brightness-110 font-display text-sm font-black cursor-pointer"
                  >
                    <span className="skew-x-3 inline-block">
                      {saveData.equippedSkin === 'skin_midgard' ? 'EQUIPADO NO LOBBY' : 'EQUIPAR MIDGÄRD AGORA'}
                    </span>
                  </button>
                </div>
              ) : midgardReady ? (
                <button
                  onClick={onClaimMidgardSecret}
                  className="w-full py-3.5 min-h-[50px] -skew-x-3 comic-plate bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-[#090D16] hover:brightness-110 font-display text-base font-black cursor-pointer"
                >
                  <span className="skew-x-3 inline-block">RESGATAR MIDGÄRD ARCO-ÍRIS!</span>
                </button>
              ) : (
                <div className="w-full py-3 px-3 bg-[#090D16] text-slate-300 comic-plate-sm font-semibold text-xs text-center">
                  Complete todos os 5 requisitos da Página 11 Secreta para resgatar esta skin exclusiva!
                </div>
              )}
            </div>
          ) : (
            <div className="pointer-events-auto boom-metal-bg comic-plate-lg p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="font-display text-xs font-black uppercase" style={{ color: activeRarity.hex }}>
                  {activeRarity.label} · NÍVEL {activeTierObj.tier}
                </div>
                {activeTierObj.freeReward && (
                  <div className="flex items-center gap-1 bg-[#090D16] p-1 border border-white/15">
                    <button
                      onClick={() => setSelectedTrack('free')}
                      className={`px-2.5 py-1 text-[11px] font-display font-black cursor-pointer ${
                        selectedTrack === 'free' ? 'bg-[#00E5FF] text-[#090D16]' : 'text-slate-300'
                      }`}
                    >
                      GRÁTIS
                    </button>
                    <button
                      onClick={() => setSelectedTrack('premium')}
                      className={`px-2.5 py-1 text-[11px] font-display font-black cursor-pointer ${
                        selectedTrack === 'premium' ? 'bg-[#FFE600] text-[#090D16]' : 'text-slate-300'
                      }`}
                    >
                      PREMIUM
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-3 mb-4">
                <CosmeticThumbnail
                  previewKey={activeCosmetic ? activeCosmetic.id : 'bcoins'}
                  rarity={activeReward.rarity}
                  size={108}
                  className="w-24 h-24 border-2 border-[#FFD400] shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-display text-xl sm:text-2xl font-black italic text-white comic-text-stroke mb-1">
                    {activeReward.label}
                  </h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {activeCosmetic
                      ? activeCosmetic.description
                      : 'Moedas oficiais do BOOM BATTLE para desbloquear itens na Loja ou Passe.'}
                  </p>
                </div>
              </div>

              {isClaimed ? (
                <div className="w-full py-3 bg-[#2EE56B] text-[#090D16] comic-plate-sm font-display font-black text-sm text-center">
                  RECOMPENSA RESGATADA
                </div>
              ) : canClaim ? (
                <button
                  onClick={() => onClaimPassReward(activeTierObj.tier, selectedTrack)}
                  className="w-full py-3 min-h-[48px] -skew-x-3 comic-plate boom-btn-cta hover:brightness-110 font-display text-base font-black cursor-pointer"
                >
                  <span className="skew-x-3 inline-block">RESGATAR RECOMPENSA</span>
                </button>
              ) : !isTierUnlocked ? (
                <div className="w-full py-3 bg-[#090D16] text-slate-300 comic-plate-sm font-semibold text-xs text-center">
                  Alcance o Nível {activeTierObj.tier} jogando partidas para desbloquear
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (saveData.bcoins < BATTLE_PASS_PRICE) {
                        setBuyCoinsModalOpen(true);
                      } else {
                        onBuyPremiumPass();
                      }
                    }}
                    className="w-full py-3 min-h-[48px] -skew-x-3 comic-plate boom-btn-cta hover:brightness-110 font-display font-black text-sm cursor-pointer"
                  >
                    <span className="skew-x-3 inline-block">
                      PASSE - 15.000.000 B-Coins
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      if (saveData.bcoins < BATTLE_PASS_BUNDLE_PRICE) {
                        setBuyCoinsModalOpen(true);
                      } else {
                        onBuyPassBundle50();
                      }
                    }}
                    className="w-full py-2.5 min-h-[44px] -skew-x-3 comic-plate-sm bg-[#00E5FF] hover:bg-white text-[#090D16] font-display font-black text-xs cursor-pointer"
                  >
                    <span className="skew-x-3 inline-block">
                      COMPRAR PASSE NÍVEL 50 - 25.000.000 B-Coins
                    </span>
                  </button>
                  {saveData.bcoins < BATTLE_PASS_PRICE && (
                    <div className="w-full py-2 px-3 bg-[#090D16] border border-[#FF3366] text-center font-display font-black text-xs text-[#FF3366]">
                      SALDO INSUFICIENTE · JOGUE PARA GANHAR MAIS B-COINS
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Celebratory Confetti Burst on Pass Unlock */}
        {passCelebration && (
          <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
            {Array.from({ length: 36 }, (_, idx) => {
              const colors = ['#FFE600', '#00E5FF', '#FF2E88', '#2EE56B', '#FFFFFF'];
              return (
                <span
                  key={idx}
                  className="absolute w-3 h-3 border border-[#090D16] animate-bounce"
                  style={{
                    backgroundColor: colors[idx % colors.length],
                    left: `${(idx * 29) % 97}%`,
                    top: `${(idx * 17) % 85}%`,
                    animationDelay: `${(idx % 7) * 0.11}s`,
                  }}
                />
              );
            })}
            <div className="fixed top-20 left-1/2 -translate-x-1/2 px-6 py-3 bg-[#FFE600] text-[#090D16] comic-plate-lg -skew-x-6 font-display text-lg font-black">
              <span className="skew-x-6 inline-block">PASSE PREMIUM DESBLOQUEADO!</span>
            </div>
          </div>
        )}

        {/* Modal Saldo Insuficiente (Sem pacotes grátis de B-Coins) */}
        {buyCoinsModalOpen && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-4">
            <div className="boom-metal-bg comic-plate-lg max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#FF3366]/50">
                <h3 className="font-display text-xl font-black italic text-[#FF3366] flex items-center gap-2">
                  <Coins className="w-5 h-5" />
                  SALDO INSUFICIENTE
                </h3>
                <button
                  onClick={() => setBuyCoinsModalOpen(false)}
                  className="px-3 py-1 bg-[#FF3366] text-white font-display text-xs font-black border-2 border-[#090D16] cursor-pointer"
                >
                  FECHAR
                </button>
              </div>
              <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
                <p>
                  Seu saldo atual é de{' '}
                  <strong className="text-[#FFE600] font-mono-num">
                    {saveData.bcoins.toLocaleString('pt-BR')} B-Coins
                  </strong>
                  .
                </p>
                <p>
                  O Passe Temporada 1 custa{' '}
                  <strong className="text-white">15.000.000 B-Coins</strong> (ou{' '}
                  <strong className="text-[#00E5FF]">25.000.000 B-Coins</strong> para começar direto no Nível 50).
                </p>
                <p className="text-[#2EE56B] font-bold">
                  Jogue partidas, elimine oponentes, vença na Ilha Royale e complete missões para ganhar mais B-Coins!
                </p>
              </div>
              <button
                onClick={() => {
                  setBuyCoinsModalOpen(false);
                  onNavigateTab?.('play');
                }}
                className="w-full py-3 min-h-[46px] -skew-x-6 comic-plate boom-btn-cta font-display text-sm font-black cursor-pointer"
              >
                <span className="skew-x-6 inline-block">JOGAR PARA GANHAR B-COINS</span>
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
        <div className="pointer-events-auto w-full max-w-md boom-metal-bg border-r-[3px] border-[#FFD400] p-4 sm:p-6 overflow-y-auto">
          <h2 className="font-display text-2xl font-black italic text-white comic-text-stroke mb-1">
            VESTIÁRIO
          </h2>
          <p className="text-xs text-slate-300 mb-3">
            Selecione seu visual para ver o retrato oficial e o modelo 3D detalhado ao vivo
          </p>

          <div className="mb-4 p-2.5 bg-[#090D16] border-2 border-[#00D4FF] flex items-center gap-3">
            <CosmeticThumbnail
              previewKey={saveData.equippedSkin}
              rarity={getCosmetic(saveData.equippedSkin).rarity}
              size={104}
              className="w-20 h-20 border-2 border-[#FFD400] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-display font-black text-[#00D4FF]">
                TRAJE EQUIPADO · RETRATO + 3D
              </div>
              <div className="font-display text-base font-black text-white truncate">
                {getCosmetic(saveData.equippedSkin).name}
              </div>
              <div className="text-[11px] text-slate-300 line-clamp-2">
                {getCosmetic(saveData.equippedSkin).description}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0A0A0A] comic-plate-sm mb-5 overflow-x-auto">
            {(
              [
                ['skin', 'Trajes'],
                ['pass_exclusive', 'Passe - Exclusivo'],
                ['backbling', 'Mochilas'],
                ['pickaxe', 'Picaretas'],
                ['glider', 'Planadores'],
                ['wrap', 'Envelopamentos'],
                ['emote', 'Emotes'],
                ['spray', 'Sprays'],
              ] as Array<[CosmeticType | 'pass_exclusive', string]>
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setLockerFilter(k)}
                className={`flex-1 px-2.5 py-2 min-h-[40px] text-xs font-display font-black cursor-pointer whitespace-nowrap ${
                  lockerFilter === k
                    ? k === 'pass_exclusive'
                      ? 'bg-[#FF2E88] text-white'
                      : 'bg-[#FFD400] text-[#0A0A0A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {owned.length === 0 ? (
            <div className="p-4 bg-[#0A0A0A] border-2 border-white/15 text-xs text-slate-300 text-center">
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
                    onClick={() => onEquipCosmetic(item)}
                    className={`text-left p-3 comic-plate-sm transition-transform cursor-pointer flex items-center justify-between gap-3 min-h-[70px] ${
                      eq
                        ? 'bg-[#FFD400] text-[#0A0A0A]'
                        : isDefaultRandom
                          ? 'bg-[#0F1B33] border-[#00D4FF] text-white hover:bg-slate-900'
                          : 'bg-[#0A0A0A] text-white hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CosmeticThumbnail
                        previewKey={item.id}
                        rarity={item.rarity}
                        size={64}
                        className="w-12 h-12 border-2 border-[#0A0A0A] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-display font-black text-sm truncate flex items-center gap-1.5">
                          <span className="truncate">
                            {isDefaultRandom ? 'Default (Aleatório entre 4)' : item.name}
                          </span>
                          {isDefaultRandom && (
                            <Shuffle
                              className={`w-3.5 h-3.5 shrink-0 ${eq ? 'text-[#0A0A0A]' : 'text-[#00D4FF]'}`}
                            />
                          )}
                        </div>
                        {(item.isMidgardSecret || item.isBattlePassExclusive) && (
                          <div
                            className={`inline-block mt-0.5 mb-0.5 px-1.5 py-0.5 text-[9px] font-display font-black ${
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
                        <div className={`text-xs truncate ${eq ? 'text-[#0A0A0A]/80 font-bold' : 'text-slate-400'}`}>
                          {r.label} · {item.description}
                        </div>
                      </div>
                    </div>
                    {eq && <Check className="w-5 h-5 text-[#0A0A0A] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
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
          className="boom-metal-bg comic-plate p-4 flex flex-col justify-between"
          style={{ borderTopColor: r.hex, borderTopWidth: '5px' }}
        >
          <div>
            <div className="h-36 mb-3 border-2 border-[#090D16] bg-[#070E1E] flex items-center justify-center relative overflow-hidden">
              <CosmeticThumbnail
                previewKey={item.id}
                rarity={item.rarity}
                size={136}
                className="w-32 h-32"
              />
              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-[#090D16]/85 border border-[#FFE600] text-[9px] font-mono-num font-black text-[#FFE600]">
                RETRATO + 3D
              </span>
              {owned && (
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-[#2EE56B] text-[#090D16] border border-[#090D16] text-[9px] font-display font-black">
                  JÁ POSSUI
                </span>
              )}
            </div>
            <h3 className="font-display font-black text-base text-white">{item.name}</h3>
            <div className="text-xs font-bold mb-2" style={{ color: r.hex }}>
              {r.label} · EXCLUSIVO DA LOJA
            </div>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">{item.description}</p>
          </div>

          {owned ? (
            <button
              onClick={() => onEquipCosmetic(item)}
              className={`w-full py-2.5 min-h-[44px] -skew-x-3 comic-plate-sm font-display text-xs font-black cursor-pointer ${
                equipped
                  ? 'bg-[#2EE56B] text-[#090D16]'
                  : 'bg-[#090D16] hover:bg-slate-800 text-white'
              }`}
            >
              <span className="skew-x-3 inline-block">{equipped ? 'EQUIPADO' : 'EQUIPAR ITEM'}</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setBoughtConfettiAt(Date.now());
                onBuyCosmetic(item);
              }}
              disabled={!canAfford}
              className="w-full py-2.5 min-h-[44px] -skew-x-3 comic-plate-sm boom-btn-cta hover:brightness-110 disabled:opacity-40 font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 skew-x-3" />
              <span className="skew-x-3">COMPRAR · {item.price}</span>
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
              <h2 className="font-display text-2xl sm:text-3xl font-black italic text-white comic-text-stroke flex items-center gap-2">
                <ShoppingBag className="w-6 h-6 text-[#FFE600]" />
                LOJA EXCLUSIVA 3D
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Itens exclusivos da Loja (skins do Passe nunca aparecem aqui)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-3.5 py-2 bg-[#090D16] comic-plate-sm border-[#00D4FF] -skew-x-6 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#00D4FF] skew-x-6 shrink-0" />
                <div className="skew-x-6 text-xs">
                  <div className="font-display font-black text-[#00D4FF]">
                    Nova Loja em: {shopSchedule.formattedCountdown}
                  </div>
                  <div className="text-[10px] text-slate-300">Atualiza todo dia às 21:00</div>
                </div>
              </div>

              <div className="px-4 py-2 bg-[#071020] comic-plate-sm -skew-x-6 font-mono-num text-base sm:text-lg font-black text-[#FFE600] flex items-center gap-2 border-[#FFE600]">
                <Coins className="w-5 h-5 skew-x-6" />
                <span className="skew-x-6">{saveData.bcoins.toLocaleString('pt-BR')} B-COINS</span>
              </div>
            </div>
          </div>

          {/* LOJA DE HOJE */}
          <div className="mb-8 space-y-6">
            <div>
              <h3 className="font-display text-lg font-black italic text-[#00E5FF] mb-3">
                LOJA DE HOJE · 4 SKINS EXCLUSIVAS
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {todaySkins.map(renderShopCard)}
              </div>
            </div>

            <div>
              <h3 className="font-display text-lg font-black italic text-[#FFE600] mb-3">
                LOJA DE HOJE · 2 EMOTES & 2 PICARETAS EXCLUSIVAS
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

  if (activeTab === 'settings') {
    const s = saveData.settings;
    const qualities: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
      { id: 'low', label: 'Baixa', desc: 'FPS máximo, sombras reduzidas' },
      { id: 'medium', label: 'Média', desc: 'Equilíbrio ideal para qualquer tela' },
      { id: 'high', label: 'Alta', desc: 'Sombras nítidas e alta resolução' },
      { id: 'ultra', label: 'Ultra', desc: 'Máxima fidelidade 3D e sombras 2048px' },
    ];

    return (
      <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-5">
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
                  className="relative h-40 bg-[#090D16] border-2 border-[#00E5FF] overflow-hidden cursor-crosshair select-none"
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
            </div>

            {/* Gráficos + Áudio */}
            <div className="space-y-5">
              <div className="boom-metal-bg comic-plate p-5 space-y-3">
                <h3 className="font-display text-lg font-black italic text-[#FFE600] flex items-center gap-2">
                  <Monitor className="w-5 h-5" />
                  QUALIDADE GRÁFICA
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {qualities.map((q) => {
                    const active = s.graphicsQuality === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onUpdateSettings({ graphicsQuality: q.id })}
                        className={`p-3 border-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#FFE600] text-[#090D16] border-white'
                            : 'bg-[#090D16] text-white border-[#090D16] hover:border-[#00E5FF]'
                        }`}
                      >
                        <div className="font-display text-sm font-black">{q.label}</div>
                        <div className={`text-[11px] ${active ? 'text-[#090D16] font-bold' : 'text-slate-400'}`}>
                          {q.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="boom-metal-bg comic-plate p-5 space-y-4">
                <h3 className="font-display text-lg font-black italic text-[#2EE56B] flex items-center gap-2">
                  <Volume2 className="w-5 h-5" />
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
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-20 boom-metal-bg overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Friends + Room Code */}
        <div className="space-y-5">
          <div className="boom-metal-bg comic-plate p-5">
            <h2 className="font-display text-xl font-black italic text-white comic-text-stroke flex items-center gap-2 mb-1">
              <Users className="w-5 h-5 text-[#00E5FF]" />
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
                className="flex-1 px-3 py-2.5 bg-[#090D16] border-2 border-[#090D16] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 min-h-[44px] -skew-x-6 comic-plate-sm bg-[#00E5FF] hover:bg-white text-[#090D16] font-display font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 skew-x-6" />
                <span className="skew-x-6">ADICIONAR</span>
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
                    className="p-3 bg-[#090D16] border-2 border-[#090D16] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white truncate flex items-center gap-2">
                        <span className="truncate">{f.name}</span>
                        <span className="text-xs text-[#00E5FF] font-mono-num">{f.tag}</span>
                        <span className={`px-1.5 py-0.5 text-[10px] font-display font-black ${statusBadge.cls}`}>
                          {statusBadge.label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">Nível {f.level}</div>
                    </div>

                    {inParty ? (
                      <button
                        onClick={() => onRemoveFromParty(f.id)}
                        className="px-3 py-2 min-h-[40px] bg-slate-800 hover:bg-[#FF3366] text-xs font-display font-black text-white cursor-pointer shrink-0"
                      >
                        NO GRUPO
                      </button>
                    ) : (
                      <button
                        onClick={() => onInviteFriend(f.id)}
                        className="px-3 py-2 min-h-[40px] bg-[#FFE600] hover:bg-white text-[#090D16] text-xs font-display font-black flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        {f.status === 'in_match' ? 'Entrar no Grupo' : 'Convidar para Grupo'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Salas & Código */}
          <div className="boom-metal-bg comic-plate p-5">
            <h3 className="font-display text-lg font-black italic text-[#FFE600] mb-1">
              SALAS COM CÓDIGO (MULTIPLAYER LOCAL/ABA)
            </h3>
            <p className="text-xs text-slate-300 mb-3">
              Crie uma sala e compartilhe o código <strong className="text-white">BOOM-XXXX</strong> ou entre em uma sala existente
            </p>

            <div className="flex flex-wrap gap-2 mb-3">
              <button
                onClick={() => {
                  setRoomError(null);
                  onCreateRoom();
                }}
                className="px-4 py-2.5 min-h-[42px] -skew-x-6 comic-plate-sm boom-btn-cta font-display text-xs font-black cursor-pointer"
              >
                <span className="skew-x-6 inline-block">CRIAR SALA</span>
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
                  className="flex-1 px-3 py-2 bg-[#090D16] border-2 border-[#090D16] text-xs font-mono-num text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-[#00E5FF] hover:bg-white text-[#090D16] font-display text-xs font-black cursor-pointer"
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
