import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Clock, Coins, Crown, Gift, Lock, Mic, MicOff, Newspaper, Settings, Sparkles, UserCheck } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { shouldRequestMicrophoneCapture, voiceChat, VoiceStatus } from './audio/voiceChat';
import { ChaleBoomTab } from './components/ChaleBoomTab';
import { CosmeticThumbnail } from './components/CosmeticThumbnail';
import { LobbyOverlays } from './components/LobbyOverlays';
import { MatchHud } from './components/MatchHud';
import {
  CHALE_GIFTS,
  NEWS_FEED,
  SEASON_1_END_LABEL,
  getLocalDateKey,
  getSeasonCountdown,
  getUnreadNewsCount,
} from './data/season1Data';
import {
  BATTLE_PASS_BUNDLE_PRICE,
  BATTLE_PASS_PRICE,
  BATTLE_PASS_TIERS,
  COSMETICS,
  getCosmetic,
  QUESTS,
} from './data/catalog';
import { BattleRoyaleEngine } from './engine/BattleRoyaleEngine';
import { LobbySceneController } from './engine/LobbyScene';
import { mergeProgressWithAccount, validateAccountForm } from './state/accountLogic';
import {
  auth,
  linkOrSignInWithGoogle,
  loadAccountProgressFromFirestore,
  registerOrSaveEmailAccount,
  saveAccountProgressToFirestore,
  signOutFirebaseAccount,
  subscribeAuthState,
  subscribeLobbyAccountListen,
} from './state/firebaseClient';
import { shouldKeepLobbyListenActive } from './state/firestoreResilience';
import { getBuyLevelsQuote } from './game/battlePassMath';
import { MODE_PARTY_LIMITS } from './game/rules';
import { roomSync, RoomSyncStatus } from './state/roomSync';
import { loadSaveData, persistSaveData, getLevelFromXp } from './state/storage';
import {
  BattlePassItemEntry,
  BattlePassPageData,
  BattlePassReward,
  BuildPieceType,
  BuildRule,
  ChristmasShopKit,
  CosmeticItem,
  DamagePopup,
  EmoteAnimType,
  GameMode,
  GameSettings,
  GoldBoomDropEvent,
  LobbyTab,
  MatchHudState,
  MatchSummary,
  NpcDialogueState,
  PartyMember,
  PlayerSaveData,
  QuickChatMessage,
  RoomState,
} from './types/game';

function getInitialLaunchParams(): {
  screen: 'lobby' | 'match';
  mode: GameMode;
  initialPhase: 'bus' | 'combat';
} {
  if (typeof window === 'undefined') {
    return { screen: 'lobby', mode: 'squad', initialPhase: 'bus' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('mode');
  const validMode: GameMode =
    rawMode === 'solo' ||
    rawMode === 'duo' ||
    rawMode === 'trio' ||
    rawMode === 'squad' ||
    rawMode === 'team_rumble'
      ? rawMode
      : 'squad';
  const autostart = params.get('autostart') === '1';
  const rawPhase = params.get('phase');
  return {
    screen: autostart ? 'match' : 'lobby',
    mode: validMode,
    initialPhase: autostart && rawPhase === 'combat' ? 'combat' : 'bus',
  };
}

export default function App() {
  const initialLaunch = useMemo(() => getInitialLaunchParams(), []);
  const [saveData, setSaveData] = useState<PlayerSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<'lobby' | 'match'>(initialLaunch.screen);
  const [activeTab, setActiveTab] = useState<LobbyTab>('play');
  const [mode, setMode] = useState<GameMode>(initialLaunch.mode);
  const [buildRule, setBuildRule] = useState<BuildRule>('build');
  const [invitedFriendIds, setInvitedFriendIds] = useState<string[]>(['f_lucas', 'f_gabi']);
  const [selfReady, setSelfReady] = useState(true);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [wsStatus, setWsStatus] = useState<RoomSyncStatus>(() => roomSync.getStatus());
  const [quickChats, setQuickChats] = useState<QuickChatMessage[]>([]);
  const [passCelebration, setPassCelebration] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>(() => voiceChat.getStatus());
  const [toast, setToast] = useState<string | null>(null);

  // Match states
  const [matchKey, setMatchKey] = useState(0);
  const [hud, setHud] = useState<MatchHudState | null>(null);
  const [popups, setPopups] = useState<DamagePopup[]>([]);
  const [mapOpen, setMapOpen] = useState(false);
  const [voiceWheelOpen, setVoiceWheelOpen] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [goldBoomDrop, setGoldBoomDrop] = useState<GoldBoomDropEvent | null>(null);
  const [midgardCelebration, setMidgardCelebration] = useState(false);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [devCodeInput, setDevCodeInput] = useState('');
  const [devError, setDevError] = useState<string | null>(null);
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [authUid, setAuthUid] = useState<string | null>(() => auth.currentUser?.uid ?? null);
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  const [seasonCountdown, setSeasonCountdown] = useState(() => getSeasonCountdown());

  useEffect(() => {
    const id = window.setInterval(() => setSeasonCountdown(getSeasonCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const unreadNewsCount = useMemo(
    () => getUnreadNewsCount(saveData.newsReadIds ?? []),
    [saveData.newsReadIds]
  );

  const logoClickRef = useRef<{ count: number; timer: number | null }>({ count: 0, timer: null });
  const lobbyMountRef = useRef<HTMLDivElement | null>(null);
  const lobbyCtrlRef = useRef<LobbySceneController | null>(null);
  const matchMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine | null>(null);
  const saveRef = useRef(saveData);
  saveRef.current = saveData;
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const skipNextCloudUploadRef = useRef(false);

  useEffect(() => {
    persistSaveData(saveData);
    const allowMicCapture = shouldRequestMicrophoneCapture({
      inMatch: screen === 'match',
      voiceEnabled: saveData.voiceSettings.enabled,
      inGroup: mode !== 'solo' || Boolean(activeRoom),
    });
    voiceChat.configure({
      enabled: saveData.voiceSettings.enabled,
      pushToTalk: saveData.voiceSettings.pushToTalk,
      muted: saveData.voiceSettings.muted,
      loopback: saveData.voiceSettings.loopback,
      allowMicCapture,
    });
    soundEngine.setVolumes({
      sfx: saveData.settings.sfxVolume,
      music: saveData.settings.musicVolume,
    });
    voiceChat.setVoiceVolume(saveData.settings.voiceVolume);
    lobbyCtrlRef.current?.setSettings(saveData.settings);
    engineRef.current?.updateSettings(saveData.settings);
    roomSync.identify(saveData.playerName, saveData.equippedSkin);
  }, [saveData, screen, mode, activeRoom]);

  // Auto-save progress every 10 seconds to prevent losing items or match state
  useEffect(() => {
    const id = window.setInterval(() => {
      try {
        persistSaveData(saveRef.current);
      } catch {
        // Ignore storage quota errors silently
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return voiceChat.subscribe(setVoiceStatus);
  }, []);

  useEffect(() => {
    return roomSync.subscribeStatus(setWsStatus);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setIsPageVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setAuthUid(user?.uid ?? null);
      if (!user || !user.email) return;
      void loadAccountProgressFromFirestore(user.uid)
        .then((cloud) => {
          skipNextCloudUploadRef.current = true;
          setSaveData((prev) =>
            mergeProgressWithAccount(prev, cloud, {
              playerName: user.displayName || prev.playerName,
              email: user.email!,
              syncMode: 'cloud',
              uid: user.uid,
              savedAt: Date.now(),
            })
          );
        })
        .catch(() => {
          // Keep existing local save intact if Firestore read fails while offline
        });
    });
    return unsub;
  }, []);

  const lobbyListenActive = shouldKeepLobbyListenActive({
    screen,
    hasCloudAccount: Boolean(saveData.account?.saved && saveData.account?.syncMode === 'cloud'),
    uid: saveData.account?.uid,
    authUid,
    isPageVisible,
  });

  useEffect(() => {
    const uid = saveData.account?.uid;
    const email = saveData.account?.email;
    if (!lobbyListenActive || !uid || !email) return;
    const unsub = subscribeLobbyAccountListen(uid, (cloud) => {
      skipNextCloudUploadRef.current = true;
      setSaveData((prev) =>
        mergeProgressWithAccount(prev, cloud, {
          playerName: prev.playerName,
          email,
          syncMode: 'cloud',
          uid,
          savedAt: prev.account?.savedAt ?? Date.now(),
        })
      );
    });
    return unsub;
  }, [lobbyListenActive, saveData.account?.uid, saveData.account?.email]);

  useEffect(() => {
    if (skipNextCloudUploadRef.current) {
      skipNextCloudUploadRef.current = false;
      return;
    }
    const acc = saveData.account;
    if (!acc?.saved || acc.syncMode !== 'cloud' || !acc.uid) return;
    if (auth.currentUser?.uid !== acc.uid) return;
    const uid = acc.uid;
    const email = acc.email;
    const timer = window.setTimeout(() => {
      void saveAccountProgressToFirestore(uid, email, saveRef.current).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [saveData]);

  useEffect(() => {
    return roomSync.subscribe((ev) => {
      if (ev.kind === 'room_update') {
        if (activeRoomRef.current?.code === ev.room.code) {
          setActiveRoom(ev.room);
          setMode(ev.room.mode);
          setBuildRule(ev.room.buildRule);
        }
      } else if (ev.kind === 'quick_chat') {
        setQuickChats((prev) => [...prev.slice(-14), ev.message]);
      } else if (ev.kind === 'match_launch') {
        if (activeRoomRef.current?.code === ev.code && screenRef.current === 'lobby') {
          setMode(ev.mode);
          setBuildRule(ev.buildRule);
          setMatchKey((k) => k + 1);
          setScreen('match');
        }
      } else if (ev.kind === 'match_players') {
        if (activeRoomRef.current?.code === ev.code && screenRef.current === 'match') {
          engineRef.current?.syncRemotePlayers(ev.players);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (screen !== 'match' || !activeRoom) return;
    const timer = window.setInterval(() => {
      const snap = engineRef.current?.getLocalPlayerSnapshot();
      if (!snap) return;
      roomSync.sendPlayerState({
        ...snap,
        name: saveRef.current.playerName,
        skinId: saveRef.current.equippedSkin,
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [screen, activeRoom?.code]);

  useEffect(() => {
    if (screen !== 'lobby') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') voiceChat.setPushToTalkHeld(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') voiceChat.setPushToTalkHeld(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [screen]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const levelInfo = useMemo(() => getLevelFromXp(saveData.xp), [saveData.xp]);

  const party = useMemo<PartyMember[]>(() => {
    const maxOthers = Math.max(0, MODE_PARTY_LIMITS[mode] - 1);
    const selfMember: PartyMember = {
      id: 'player',
      name: saveData.playerName,
      isPlayer: true,
      skinId: saveData.equippedSkin,
      backBlingId: saveData.equippedBackBling,
      pickaxeId: saveData.equippedPickaxe,
      ready: selfReady,
      speaking: voiceStatus.speaking,
      muted: saveData.voiceSettings.muted,
      isLeader: !activeRoom || activeRoom.hostName === saveData.playerName,
      level: levelInfo.level,
      isBot: false,
    };

    const remoteMembers: PartyMember[] = activeRoom
      ? activeRoom.members
          .filter((m) => m.name !== saveData.playerName)
          .slice(0, maxOthers)
          .map((m) => ({
            id: m.id,
            name: m.name,
            isPlayer: false,
            skinId: m.skinId,
            pickaxeId: 'pick_padrao',
            ready: m.ready,
            speaking: false,
            muted: false,
            isLeader: m.name === activeRoom.hostName,
            level: 12,
            isBot: false,
          }))
      : [];

    const remainingSlots = Math.max(0, maxOthers - remoteMembers.length);
    const friendsInParty: PartyMember[] = invitedFriendIds
      .slice(0, remainingSlots)
      .map((fid) => saveData.friends.find((f) => f.id === fid))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map((f) => ({
        id: f.id,
        name: f.name,
        isPlayer: false,
        skinId: f.skinId,
        pickaxeId: 'pick_padrao',
        ready: true,
        speaking: false,
        muted: false,
        isLeader: false,
        level: f.level,
        isBot: true,
      }));
    return [selfMember, ...remoteMembers, ...friendsInParty];
  }, [mode, invitedFriendIds, saveData, voiceStatus.speaking, selfReady, activeRoom, levelInfo.level]);

  const unlockedEmotes = useMemo(() => {
    const owned = COSMETICS.filter(
      (c) => c.type === 'emote' && saveData.ownedCosmetics.includes(c.id)
    );
    if (owned.length === 0) {
      return COSMETICS.filter((c) => c.type === 'emote').slice(0, 2);
    }
    const equippedIdx = owned.findIndex((c) => c.id === saveData.equippedEmote);
    if (equippedIdx > 0) {
      const copy = [...owned];
      const [eq] = copy.splice(equippedIdx, 1);
      copy.unshift(eq);
      return copy.slice(0, 8);
    }
    return owned.slice(0, 8);
  }, [saveData.ownedCosmetics, saveData.equippedEmote]);

  useEffect(() => {
    if (screen !== 'lobby' || !lobbyMountRef.current) return;
    const ctrl = new LobbySceneController(lobbyMountRef.current);
    lobbyCtrlRef.current = ctrl;
    ctrl.setSettings(saveData.settings);
    ctrl.setParty(
      party,
      saveData.equippedPickaxe,
      saveData.equippedGlider,
      levelInfo.level,
      saveData.hasPremiumPass,
      saveData.equippedBackBling,
      saveData.equippedWrap,
      Boolean(saveData.isDev)
    );
    return () => {
      ctrl.dispose();
      lobbyCtrlRef.current = null;
    };
  }, [screen]);

  useEffect(() => {
    if (screen === 'lobby' && lobbyCtrlRef.current) {
      lobbyCtrlRef.current.setParty(
        party,
        saveData.equippedPickaxe,
        saveData.equippedGlider,
        levelInfo.level,
        saveData.hasPremiumPass,
        saveData.equippedBackBling,
        saveData.equippedWrap,
        Boolean(saveData.isDev)
      );
      if (activeTab !== 'battlepass' && activeTab !== 'locker') {
        try {
          lobbyCtrlRef.current.setBattlePassPreview(false);
        } catch (err) {
          console.warn('[BattlePassPreview] Erro ao limpar prévia:', err);
        }
      }
    }
  }, [
    screen,
    activeTab,
    party,
    saveData.playerName,
    saveData.isDev,
    saveData.equippedSkin,
    saveData.equippedBackBling,
    saveData.equippedPickaxe,
    saveData.equippedGlider,
    saveData.equippedWrap,
    saveData.hasPremiumPass,
    levelInfo.level,
  ]);

  useEffect(() => {
    if (popups.length === 0) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      setPopups((prev) => prev.filter((p) => now - p.createdAt < 750));
    }, 100);
    return () => clearInterval(timer);
  }, [popups.length]);

  const handleQuestEvent = useCallback(
    (metric: 'eliminations' | 'builds' | 'chests' | 'poi_visit', poiId?: string) => {
      setSaveData((prev) => {
        const nextProgress = { ...prev.questProgress };
        const nextCompleted = [...prev.completedQuests];
        let bonusXp = 0;
        let bonusCoins = 0;

        for (const q of QUESTS) {
          if (nextCompleted.includes(q.id)) continue;
          if (q.metric !== metric) continue;
          if (q.poiId && q.poiId !== poiId) continue;

          const val = (nextProgress[q.id] ?? 0) + 1;
          nextProgress[q.id] = val;
          if (val >= q.target) {
            nextCompleted.push(q.id);
            bonusXp += q.xpReward;
            bonusCoins += q.bcoinsReward;
          }
        }

        return {
          ...prev,
          xp: prev.xp + bonusXp,
          bcoins: prev.bcoins + bonusCoins,
          questProgress: nextProgress,
          completedQuests: nextCompleted,
        };
      });
    },
    []
  );

  useEffect(() => {
    if (screen !== 'match' || !matchMountRef.current) return;
    setSummary(null);
    setMapOpen(false);
    setVoiceWheelOpen(false);
    setEmoteWheelOpen(false);

    const engine = new BattleRoyaleEngine(
      matchMountRef.current,
      mode,
      saveRef.current,
      party,
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onDamagePopup: (p) => setPopups((prev) => [...prev.slice(-10), p]),
        onMatchEnd: (res) => {
          setSummary(res);
          setSaveData((prev) => ({
            ...prev,
            xp: prev.xp + res.xpEarned,
            bcoins: prev.bcoins + res.bcoinsEarned,
            stats: {
              matches: prev.stats.matches + 1,
              wins: prev.stats.wins + (res.victory ? 1 : 0),
              eliminations: prev.stats.eliminations + res.eliminations,
              top10: prev.stats.top10 + (res.placement <= 10 ? 1 : 0),
            },
          }));
        },
        onQuestEvent: handleQuestEvent,
        onChestOpened: (drop) => {
          setSaveData((prev) => {
            const nextOwned =
              drop && !prev.ownedCosmetics.includes(drop.cosmeticId)
                ? [...prev.ownedCosmetics, drop.cosmeticId]
                : prev.ownedCosmetics;
            const nextDrops =
              drop && !prev.goldBoomDrops.includes(drop.cosmeticId)
                ? [...prev.goldBoomDrops, drop.cosmeticId]
                : prev.goldBoomDrops;
            return {
              ...prev,
              chestsOpened: prev.chestsOpened + 1,
              ownedCosmetics: nextOwned,
              goldBoomDrops: nextDrops,
            };
          });
          if (drop) {
            soundEngine.playGoldBoomFanfare();
            setGoldBoomDrop(drop);
          }
        },
        onBossMidgardKill: () => {
          setSaveData((prev) => ({
            ...prev,
            midgardBossKills: prev.midgardBossKills + 1,
          }));
          showToast('Chefão Midgärd derrotado! Espingarda Mítica caída!');
        },
        onShotgunElim: () => {
          setSaveData((prev) => ({
            ...prev,
            shotgunElims: prev.shotgunElims + 1,
          }));
        },
        onToggleMap: () => setMapOpen((prev) => !prev),
        onToggleVoiceWheel: () => setVoiceWheelOpen((prev) => !prev),
        onToggleEmoteWheel: () => setEmoteWheelOpen((prev) => !prev),
        onVoicePttChange: (held) => voiceChat.setPushToTalkHeld(held),
      },
      {
        buildEnabled: buildRule === 'build',
        roomCode: activeRoomRef.current?.code ?? null,
        settings: saveRef.current.settings,
        initialPhase: initialLaunch.initialPhase,
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, matchKey]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setOverlayPaused(
        voiceWheelOpen || emoteWheelOpen || Boolean(summary) || Boolean(goldBoomDrop)
      );
    }
    if (mapOpen && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [mapOpen, voiceWheelOpen, emoteWheelOpen, summary, goldBoomDrop]);

  const handleStartMatch = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    const allowMicCapture = shouldRequestMicrophoneCapture({
      inMatch: true,
      voiceEnabled: saveRef.current.voiceSettings.enabled,
      inGroup: mode !== 'solo' || Boolean(activeRoom),
    });
    if (allowMicCapture) {
      voiceChat.configure({
        enabled: saveRef.current.voiceSettings.enabled,
        pushToTalk: saveRef.current.voiceSettings.pushToTalk,
        muted: saveRef.current.voiceSettings.muted,
        loopback: saveRef.current.voiceSettings.loopback,
        allowMicCapture: true,
      });
    }
    if (activeRoom) {
      roomSync.broadcastRoomLaunch(activeRoom.code, mode, buildRule);
    }
    setMatchKey((k) => k + 1);
    setScreen('match');
  };

  const handleEquipCosmetic = (item: CosmeticItem) => {
    soundEngine.playClick();
    setSaveData((prev) => ({
      ...prev,
      equippedSkin: item.type === 'skin' ? item.id : prev.equippedSkin,
      equippedBackBling: item.type === 'backbling' ? item.id : prev.equippedBackBling,
      equippedPickaxe: item.type === 'pickaxe' ? item.id : prev.equippedPickaxe,
      equippedGlider: item.type === 'glider' ? item.id : prev.equippedGlider,
      equippedWrap: item.type === 'wrap' ? item.id : prev.equippedWrap,
      equippedWeaponSkin: item.type === 'weapon_skin' ? item.id : prev.equippedWeaponSkin,
      equippedEmote: item.type === 'emote' ? item.id : prev.equippedEmote,
      equippedSpray: item.type === 'spray' ? item.id : prev.equippedSpray,
      equippedMusic: item.type === 'music_track' ? item.id : prev.equippedMusic,
      equippedLoadingScreen: item.type === 'loading_screen' ? item.id : prev.equippedLoadingScreen,
      equippedBanner: item.type === 'banner' ? item.id : prev.equippedBanner,
      equippedIcon: item.type === 'icon' ? item.id : prev.equippedIcon,
    }));
    if (item.type === 'emote' && lobbyCtrlRef.current) {
      lobbyCtrlRef.current.triggerEmote(item.emoteAnim ?? 'dance');
    }
    showToast(`Equipado: ${item.name}`);
  };

  const handleBuyCosmetic = (item: CosmeticItem) => {
    if (saveData.bcoins < item.price || saveData.ownedCosmetics.includes(item.id)) return;
    soundEngine.playChestOpen();
    setSaveData((prev) => ({
      ...prev,
      bcoins: prev.bcoins - item.price,
      ownedCosmetics: [...prev.ownedCosmetics, item.id],
      equippedSkin: item.type === 'skin' ? item.id : prev.equippedSkin,
      equippedBackBling: item.type === 'backbling' ? item.id : prev.equippedBackBling,
      equippedPickaxe: item.type === 'pickaxe' ? item.id : prev.equippedPickaxe,
      equippedGlider: item.type === 'glider' ? item.id : prev.equippedGlider,
      equippedWrap: item.type === 'wrap' ? item.id : prev.equippedWrap,
      equippedWeaponSkin: item.type === 'weapon_skin' ? item.id : prev.equippedWeaponSkin,
      equippedEmote: item.type === 'emote' ? item.id : prev.equippedEmote,
      equippedSpray: item.type === 'spray' ? item.id : prev.equippedSpray,
      equippedMusic: item.type === 'music_track' ? item.id : prev.equippedMusic,
      equippedLoadingScreen: item.type === 'loading_screen' ? item.id : prev.equippedLoadingScreen,
      equippedBanner: item.type === 'banner' ? item.id : prev.equippedBanner,
      equippedIcon: item.type === 'icon' ? item.id : prev.equippedIcon,
    }));
    showToast(`Item comprado e equipado: ${item.name}!`);
  };

  const handleBuyChristmasKit = (kit: ChristmasShopKit) => {
    if (saveData.bcoins < kit.bundlePrice) return;
    soundEngine.playVictory();
    setSaveData((prev) => ({
      ...prev,
      bcoins: prev.bcoins - kit.bundlePrice,
      ownedCosmetics: Array.from(
        new Set([...prev.ownedCosmetics, kit.skinId, kit.pickaxeId, kit.backblingId, kit.emoteId])
      ),
      equippedSkin: kit.skinId,
      equippedPickaxe: kit.pickaxeId,
      equippedBackBling: kit.backblingId,
      equippedEmote: kit.emoteId,
    }));
    showToast(`Kit Natalino adquirido: ${kit.name}!`);
  };

  const handleClaimChaleGift = (day: number) => {
    const gift = CHALE_GIFTS.find((g) => g.day === day);
    if (!gift) return;
    const todayKey = getLocalDateKey();
    soundEngine.playVictory();
    setSaveData((prev) => {
      const prevClaimed = prev.chaleClaimedDays ?? [];
      if (prevClaimed.includes(day) || prev.lastChaleClaimDate === todayKey) return prev;
      const bcoins = prev.bcoins + (gift.kind === 'bcoins' ? gift.bcoinsAmount ?? 0 : 0);
      const owned =
        gift.kind === 'cosmetic' && gift.cosmeticId && !prev.ownedCosmetics.includes(gift.cosmeticId)
          ? [...prev.ownedCosmetics, gift.cosmeticId]
          : prev.ownedCosmetics;
      return {
        ...prev,
        bcoins,
        ownedCosmetics: owned,
        chaleClaimedDays: [...prevClaimed, day],
        lastChaleClaimDate: todayKey,
      };
    });
    showToast(`Presente do Dia ${day} aberto: ${gift.title}!`);
  };

  const handleClaimPassItem = (item: BattlePassItemEntry) => {
    soundEngine.playChestOpen();
    setSaveData((prev) => {
      const prevClaimed = prev.claimedBattlePassItemIds ?? [];
      if (prevClaimed.includes(item.id)) return prev;
      const bcoins = prev.bcoins + (item.kind === 'bcoins' ? item.amount ?? 0 : 0);
      const owned =
        item.kind === 'cosmetic' && item.cosmeticId && !prev.ownedCosmetics.includes(item.cosmeticId)
          ? [...prev.ownedCosmetics, item.cosmeticId]
          : prev.ownedCosmetics;
      return {
        ...prev,
        bcoins,
        ownedCosmetics: owned,
        claimedBattlePassItemIds: [...prevClaimed, item.id],
      };
    });
    showToast(`Recompensa resgatada: ${item.label}`);
  };

  const handleMarkNewsRead = (id: string) => {
    setSaveData((prev) => {
      const prevIds = prev.newsReadIds ?? [];
      if (prevIds.includes(id)) return prev;
      return { ...prev, newsReadIds: [...prevIds, id] };
    });
  };

  const handleMarkAllNewsRead = () => {
    setSaveData((prev) => ({
      ...prev,
      newsReadIds: NEWS_FEED.map((n) => n.id),
    }));
    showToast('Todas as notícias foram marcadas como lidas.');
  };

  const handleAcceptNpcQuest = (npc: NpcDialogueState) => {
    setSaveData((prev) => {
      const accepted = prev.npcQuestsAccepted ?? [];
      if (accepted.includes(npc.questId)) return prev;
      return { ...prev, npcQuestsAccepted: [...accepted, npc.questId] };
    });
    engineRef.current?.acceptNpcQuest(npc.questId);
    showToast(`Missão aceita: ${npc.questTitle}`);
  };

  const handleBuyNpcItem = (npc: NpcDialogueState) => {
    if (saveRef.current.bcoins < npc.shopPriceBcoins) {
      showToast('B-Coins insuficientes para esta compra!');
      return;
    }
    const ok = engineRef.current?.purchaseNpcItem(npc.shopItemType) ?? false;
    if (ok) {
      setSaveData((prev) => ({
        ...prev,
        bcoins: Math.max(0, prev.bcoins - npc.shopPriceBcoins),
      }));
      showToast(`Comprado de ${npc.name}: ${npc.shopItemLabel}`);
    }
  };

  const handleBuyPremiumPass = () => {
    if (saveData.hasPremiumPass || saveData.bcoins < BATTLE_PASS_PRICE) return;
    soundEngine.playVictory();
    setSaveData((prev) => ({
      ...prev,
      bcoins: prev.bcoins - BATTLE_PASS_PRICE,
      hasPremiumPass: true,
    }));
    setPassCelebration(true);
    window.setTimeout(() => setPassCelebration(false), 3800);
    showToast('Passe de Batalha Premium desbloqueado!');
  };

  const handleBuyPassBundle50 = () => {
    if (saveData.hasPremiumPass || saveData.bcoins < BATTLE_PASS_BUNDLE_PRICE) return;
    soundEngine.playVictory();
    setSaveData((prev) => {
      let bonusBcoins = 0;
      const owned = new Set(prev.ownedCosmetics);
      const claimedFree = new Set(prev.claimedFreeTiers);
      const claimedPrem = new Set(prev.claimedPremiumTiers);

      for (const tier of BATTLE_PASS_TIERS) {
        if (tier.tier > 50) continue;
        if (tier.freeReward && !claimedFree.has(tier.tier)) {
          claimedFree.add(tier.tier);
          if (tier.freeReward.kind === 'bcoins') bonusBcoins += tier.freeReward.amount ?? 0;
          if (tier.freeReward.kind === 'cosmetic' && tier.freeReward.cosmeticId) {
            owned.add(tier.freeReward.cosmeticId);
          }
        }
        if (!claimedPrem.has(tier.tier)) {
          claimedPrem.add(tier.tier);
          if (tier.premiumReward.kind === 'bcoins') bonusBcoins += tier.premiumReward.amount ?? 0;
          if (tier.premiumReward.kind === 'cosmetic' && tier.premiumReward.cosmeticId) {
            owned.add(tier.premiumReward.cosmeticId);
          }
        }
      }

      return {
        ...prev,
        bcoins: prev.bcoins - BATTLE_PASS_BUNDLE_PRICE + bonusBcoins,
        xp: Math.max(prev.xp, 50 * 250),
        hasPremiumPass: true,
        ownedCosmetics: Array.from(owned),
        claimedFreeTiers: Array.from(claimedFree),
        claimedPremiumTiers: Array.from(claimedPrem),
      };
    });
    setPassCelebration(true);
    window.setTimeout(() => setPassCelebration(false), 3800);
    showToast('Passe + Nível 50 ativado! Todas as recompensas até o Nível 50 liberadas!');
  };

  const handleBuyLevels = (requestedLevels: number): boolean => {
    const s = saveRef.current;
    const quote = getBuyLevelsQuote(s.xp, s.bcoins, requestedLevels);
    if (!quote.canBuy) {
      if (quote.reason === 'max_level') {
        showToast('Você já alcançou o Nível 100 do Passe!');
      } else {
        showToast('B-Coins insuficientes para comprar esses níveis.');
      }
      return false;
    }
    soundEngine.playVictory();
    setSaveData((prev) => {
      const q = getBuyLevelsQuote(prev.xp, prev.bcoins, requestedLevels);
      if (!q.canBuy) return prev;
      return {
        ...prev,
        bcoins: prev.bcoins - q.costBcoins,
        xp: q.newXp,
      };
    });
    showToast(`+${quote.actualLevels} ${quote.actualLevels === 1 ? 'nível' : 'níveis'}! Agora você está no Nível ${quote.targetLevel}!`);
    return true;
  };

  const handleGiftPass = (friendName: string): boolean => {
    const s = saveRef.current;
    if (s.bcoins < BATTLE_PASS_PRICE) {
      showToast('B-Coins insuficientes para presentear o Passe.');
      return false;
    }
    soundEngine.playVictory();
    setSaveData((prev) => {
      if (prev.bcoins < BATTLE_PASS_PRICE) return prev;
      return {
        ...prev,
        bcoins: prev.bcoins - BATTLE_PASS_PRICE,
      };
    });
    showToast(`Passe de Batalha presenteado para ${friendName}!`);
    return true;
  };

  const handleLogoSecretClick = () => {
    const tracker = logoClickRef.current;
    tracker.count += 1;
    if (tracker.timer) window.clearTimeout(tracker.timer);
    if (tracker.count >= 5) {
      tracker.count = 0;
      setDevError(null);
      setDevCodeInput('');
      setDevModalOpen(true);
      return;
    }
    tracker.timer = window.setTimeout(() => {
      tracker.count = 0;
    }, 2200);
  };

  const handleActivateDevCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (devCodeInput.trim().toUpperCase() !== 'DEV-PAULO-2026') {
      setDevError('Código DEV inválido. Acesso negado.');
      return;
    }
    soundEngine.playMidgardUnlock();
    const allTiers = Array.from({ length: 101 }, (_, i) => i);
    const goldBoomIds = [
      'pick_bisteca_dourada',
      'skin_joreu_dourado',
      'weapon_ar67_gold',
      'back_raio_red_lock',
    ];
    setSaveData((prev) => ({
      ...prev,
      isDev: true,
      playerName: 'Paulo_BOOM',
      bcoins: 5_000_000_000,
      xp: 25_000,
      hasPremiumPass: true,
      midgardClaimed: true,
      claimedFreeTiers: allTiers,
      claimedPremiumTiers: allTiers,
      ownedCosmetics: Array.from(
        new Set([...prev.ownedCosmetics, ...COSMETICS.map((c) => c.id), ...goldBoomIds])
      ),
      goldBoomDrops: Array.from(new Set([...prev.goldBoomDrops, ...goldBoomIds])),
    }));
    setDevModalOpen(false);
    setDevCodeInput('');
    setDevError(null);
    showToast('👑 Paulo_BOOM [DEV] ativado permanentemente!');
  };

  const handleClaimPassReward = (tierNum: number, track: 'free' | 'premium') => {
    const tier = BATTLE_PASS_TIERS.find((t) => t.tier === tierNum);
    if (!tier) return;
    const reward = track === 'free' ? tier.freeReward : tier.premiumReward;
    if (!reward) return;

    soundEngine.playChestOpen();
    setSaveData((prev) => {
      const claimedFree =
        track === 'free' ? [...prev.claimedFreeTiers, tierNum] : prev.claimedFreeTiers;
      const claimedPrem =
        track === 'premium' ? [...prev.claimedPremiumTiers, tierNum] : prev.claimedPremiumTiers;
      const bcoins = prev.bcoins + (reward.kind === 'bcoins' ? reward.amount ?? 0 : 0);
      const ownedCosmetics =
        reward.kind === 'cosmetic' && reward.cosmeticId && !prev.ownedCosmetics.includes(reward.cosmeticId)
          ? [...prev.ownedCosmetics, reward.cosmeticId]
          : prev.ownedCosmetics;

      return {
        ...prev,
        bcoins,
        ownedCosmetics,
        claimedFreeTiers: claimedFree,
        claimedPremiumTiers: claimedPrem,
      };
    });
    showToast(`Recompensa resgatada: ${reward.label}`);
  };

  const handleClaimMidgardSecret = () => {
    const s = saveRef.current;
    const lvl = getLevelFromXp(s.xp).level;
    if (
      s.midgardClaimed ||
      !s.hasPremiumPass ||
      lvl < 100 ||
      s.midgardBossKills < 1 ||
      s.chestsOpened < 50 ||
      s.shotgunElims < 25
    ) {
      return;
    }
    soundEngine.playMidgardUnlock();
    setSaveData((prev) => ({
      ...prev,
      midgardClaimed: true,
      ownedCosmetics: prev.ownedCosmetics.includes('skin_midgard')
        ? prev.ownedCosmetics
        : [...prev.ownedCosmetics, 'skin_midgard'],
      equippedSkin: 'skin_midgard',
    }));
    setMidgardCelebration(true);
    showToast('SKIN EXTRA DESBLOQUEADA! MIDGÄRD ARCO-ÍRIS!');
  };

  const mapPreviewableType = (
    t: CosmeticItem['type']
  ): 'skin' | 'backbling' | 'pickaxe' | 'glider' | 'wrap' | 'emote' | 'spray' | null => {
    if (t === 'weapon_skin') return 'wrap';
    if (
      t === 'skin' ||
      t === 'backbling' ||
      t === 'pickaxe' ||
      t === 'glider' ||
      t === 'wrap' ||
      t === 'emote' ||
      t === 'spray'
    ) {
      return t;
    }
    return null;
  };

  const handlePreviewBattlePassItem = useCallback(
    (reward: BattlePassReward, track: 'free' | 'premium') => {
      if (!lobbyCtrlRef.current) return;
      try {
        const item = track === 'free' && reward.freeReward ? reward.freeReward : reward.premiumReward;
        if (item.kind === 'bcoins') {
          lobbyCtrlRef.current.setBattlePassPreview(true, { type: 'bcoins' });
        } else if (item.cosmeticId) {
          const cos = getCosmetic(item.cosmeticId);
          const previewType = mapPreviewableType(cos.type);
          if (!previewType) return;
          lobbyCtrlRef.current.setBattlePassPreview(true, {
            type: previewType,
            id: cos.id,
            skinId: saveRef.current.equippedSkin,
          });
        }
      } catch (err) {
        console.warn('[BattlePassPreview] Erro ao exibir item do Passe:', err);
      }
    },
    []
  );

  const handlePreviewPassEntry = useCallback(
    (item: BattlePassItemEntry, pageData: BattlePassPageData) => {
      if (!lobbyCtrlRef.current) return;
      try {
        if (item.kind === 'bcoins') {
          lobbyCtrlRef.current.setBattlePassPreview(true, {
            type: 'bcoins',
            centered: true,
          });
          return;
        }
        if (item.category === 'skin') {
          lobbyCtrlRef.current.setBattlePassPreview(true, {
            type: 'skin',
            id: item.cosmeticId ?? pageData.skinId,
            skinId: pageData.skinId,
            centered: true,
          });
          return;
        }
        if (item.category === 'emote') {
          lobbyCtrlRef.current.setBattlePassPreview(true, {
            type: 'emote',
            id: item.cosmeticId,
            skinId: pageData.skinId,
            centered: true,
          });
          lobbyCtrlRef.current.triggerEmote('dance');
          return;
        }
        if (
          item.category === 'pickaxe' ||
          item.category === 'glider' ||
          item.category === 'spray' ||
          item.category === 'backbling' ||
          item.category === 'wrap' ||
          item.category === 'weapon_skin'
        ) {
          const previewType = item.category === 'weapon_skin' ? 'wrap' : item.category;
          lobbyCtrlRef.current.setBattlePassPreview(true, {
            type: previewType,
            id: item.cosmeticId,
            skinId: pageData.skinId,
            centered: true,
          });
          return;
        }
        // Music tracks, loading screens, banners & icons showcase the page's featured hero skin in 3D
        lobbyCtrlRef.current.setBattlePassPreview(true, {
          type: 'skin',
          id: pageData.skinId,
          skinId: pageData.skinId,
          centered: true,
        });
      } catch (err) {
        console.warn('[BattlePassPreview] Erro ao exibir item da página:', err);
      }
    },
    []
  );

  const handlePreviewLockerItem = useCallback((item: CosmeticItem) => {
    if (!lobbyCtrlRef.current) return;
    try {
      const previewType = mapPreviewableType(item.type);
      if (!previewType) return;
      lobbyCtrlRef.current.setBattlePassPreview(true, {
        type: previewType,
        id: item.id,
        skinId: saveRef.current.equippedSkin,
        centered: false,
      });
    } catch (err) {
      console.warn('[LockerPreview] Erro ao exibir item no palco 3D:', err);
    }
  }, []);

  const handleToggleReady = () => {
    soundEngine.playClick();
    setSelfReady((prev) => {
      const next = !prev;
      roomSync.setReady(next);
      return next;
    });
  };

  const handleTrimPartyToMode = (targetMode: GameMode) => {
    const maxOthers = Math.max(0, MODE_PARTY_LIMITS[targetMode] - 1);
    setInvitedFriendIds((prev) => prev.slice(0, maxOthers));
    showToast(`Grupo ajustado para ${maxOthers + 1} jogador(es).`);
  };

  const handleAddFriend = (name: string) => {
    soundEngine.playClick();
    const id = `friend_${Date.now()}`;
    const newFriend = {
      id,
      name,
      tag: `#BR${Math.floor(10 + Math.random() * 89)}`,
      status: 'online' as const,
      skinId: 'skin_cachoeira',
      level: Math.floor(8 + Math.random() * 25),
    };
    setSaveData((prev) => ({
      ...prev,
      friends: [newFriend, ...prev.friends],
    }));
    showToast(`${name} adicionado à lista de amigos!`);
  };

  const handleInviteFriend = (friendId: string) => {
    soundEngine.playRadioChirp();
    setInvitedFriendIds((prev) => (prev.includes(friendId) ? prev : [...prev, friendId]));
    if (mode === 'solo') setMode('duo');
    else if (mode === 'duo' && invitedFriendIds.length >= 1) setMode('trio');
    else if (mode === 'trio' && invitedFriendIds.length >= 2) setMode('squad');
    showToast('Amigo entrou no seu grupo!');
  };

  const handleRemoveFromParty = (memberId: string) => {
    soundEngine.playClick();
    if (activeRoom?.members.some((m) => m.id === memberId)) {
      roomSync.kickRoomMember(memberId);
      return;
    }
    setInvitedFriendIds((prev) => prev.filter((id) => id !== memberId));
  };

  const handleCreateRoom = () => {
    soundEngine.playRadioChirp();
    const created = roomSync.createRoom(saveData.playerName, saveData.equippedSkin, mode, buildRule);
    setActiveRoom(created);
    showToast(`Sala criada: ${created.code}`);
  };

  const handleJoinRoom = (code: string) => {
    const joined = roomSync.joinRoom(code, saveData.playerName, saveData.equippedSkin);
    if (!joined) return false;
    soundEngine.playRadioChirp();
    setActiveRoom(joined);
    setMode(joined.mode);
    setBuildRule(joined.buildRule);
    showToast(`Entrou na sala ${joined.code}!`);
    return true;
  };

  const handleLeaveRoom = () => {
    soundEngine.playClick();
    roomSync.leaveRoom();
    setActiveRoom(null);
    showToast('Saiu da sala.');
  };

  const handleSendQuickChat = (text: string) => {
    soundEngine.playRadioChirp();
    const msg = roomSync.sendQuickChat(saveData.playerName, text, activeRoom?.code);
    setQuickChats((prev) => [...prev.slice(-14), msg]);
  };

  const handleSendSquadCallout = (text: string) => {
    const ally = party.find((p) => !p.isPlayer);
    const replies = [
      'Entendido, seguindo com você!',
      'Cobertura pronta, avançando!',
      'Recebido no rádio!',
    ];
    voiceChat.sendSquadCallout(
      saveData.playerName,
      text,
      ally
        ? {
            sender: ally.name,
            text: replies[Math.floor(Math.random() * replies.length)],
          }
        : undefined
    );
    engineRef.current?.setBotSpeaking('any_ally');
  };

  const handleSaveAccount = async (name: string, email: string, password: string) => {
    const validation = validateAccountForm(name, email, password);
    if (!validation.valid) {
      setAccountError(validation.error ?? 'Verifique os campos da conta.');
      setAccountNotice(null);
      return;
    }

    setAccountSaving(true);
    setAccountError(null);
    setAccountNotice(null);

    try {
      const result = await registerOrSaveEmailAccount(
        validation.normalizedName,
        validation.normalizedEmail,
        password,
        saveRef.current
      );
      if (result.kind === 'cloud_saved') {
        setSaveData(result.mergedSave);
        setAccountNotice(
          `Conta salva na nuvem para ${result.mergedSave.account?.email}. Todo o seu progresso foi preservado!`
        );
        showToast('Conta salva na nuvem! Progresso protegido.');
      } else if (result.kind === 'local_fallback_provider_disabled') {
        setSaveData(result.mergedSave);
        setAccountNotice(
          'Conta salva com todo o seu progresso neste dispositivo. Para sincronizar via email/senha entre aparelhos, ative Email/Senha no Firebase Console ou use "Sincronizar com Google".'
        );
        showToast('Conta salva! Progresso atual preservado.');
      } else {
        setAccountError(result.message);
      }
    } finally {
      setAccountSaving(false);
    }
  };

  const handleGoogleSyncAccount = async () => {
    setAccountSaving(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      const result = await linkOrSignInWithGoogle(saveRef.current);
      if (result.kind === 'cloud_saved') {
        setSaveData(result.mergedSave);
        setAccountNotice(
          `Sincronizado na nuvem via Google (${result.mergedSave.account?.email})! Progresso preservado.`
        );
        showToast('Conta sincronizada com Google!');
      } else if (result.kind === 'error') {
        setAccountError(result.message);
      }
    } finally {
      setAccountSaving(false);
    }
  };

  const handleSignOutAccount = async () => {
    setAccountSaving(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      await signOutFirebaseAccount().catch(() => {});
      setSaveData((prev) => ({
        ...prev,
        account: undefined,
      }));
      showToast('Conta desconectada. Seu progresso local foi mantido.');
    } finally {
      setAccountSaving(false);
    }
  };

  return (
    <div
      className="relative w-full h-full bg-[#0B1220] overflow-hidden"
      data-screen={screen}
      data-mode={mode}
      data-phase={hud?.phase ?? 'lobby'}
      data-lobby-listen={String(lobbyListenActive)}
    >
      {screen === 'lobby' ? (
        <>
          <div ref={lobbyMountRef} className="fixed inset-0 z-0" />

          {/* FORTNITE-STYLE TOP BAR */}
          <header className="fixed top-0 inset-x-0 z-30 h-11 [@media(min-height:520px)]:h-14 sm:[@media(min-height:520px)]:h-16 px-2 sm:px-4 lg:px-6 flex items-center justify-between gap-2 lg:gap-6 bg-gradient-to-b from-[#0F244A]/95 to-[#08132B]/95 border-b-[3px] border-[#FFD400] shadow-[0_6px_22px_rgba(0,0,0,0.48)]">
            <span
              onClick={handleLogoSecretClick}
              className="font-hud text-base sm:text-xl lg:text-2xl font-black italic uppercase tracking-wide text-[#FFE600] fn-text-outline whitespace-nowrap shrink-0 select-none cursor-pointer"
            >
              BOOM BATTLE
            </span>

            <nav className="flex-1 min-w-0 flex items-center justify-start lg:justify-center gap-1 sm:gap-1.5 lg:gap-2.5 overflow-x-auto py-1">
              {(
                [
                  ['play', 'Jogar'],
                  ['news', 'Notícias'],
                  ['chale', 'Chalé Boom'],
                  ['battlepass', 'Passe'],
                  ['locker', 'Vestiário'],
                  ['shop', 'Loja'],
                  ['friends', 'Amigos'],
                  ['account', 'Conta'],
                  ['settings', 'Configurações'],
                ] as Array<[LobbyTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  data-testid={`nav-tab-${tab}`}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setActiveTab(tab);
                  }}
                  className={`relative fn-btn px-2 sm:px-3 lg:px-3.5 py-1 [@media(min-height:520px)]:py-1.5 lg:py-2 rounded-xl text-[11px] lg:text-xs font-hud font-black uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer border-2 flex items-center gap-1 shadow-[0_4px_12px_rgba(0,0,0,0.38)] ${
                    activeTab === tab
                      ? 'bg-gradient-to-b from-[#FFE600] via-[#FFC400] to-[#FF9500] border-white/80 text-white fn-text-outline shadow-[0_6px_18px_rgba(255,196,0,0.45)]'
                      : tab === 'chale'
                        ? 'bg-gradient-to-b from-[#DC2626] to-[#991B1B] text-[#FDE047] border-[#FDE047]/80 hover:brightness-110'
                        : 'bg-[#102246]/80 text-white border-white/15 hover:border-[#38BDF8] hover:bg-[#173060] fn-text-outline'
                  }`}
                >
                  {tab === 'news' && <Newspaper className="w-3 h-3 lg:w-3.5 lg:h-3.5 hud-icon-shadow" />}
                  {tab === 'chale' && <Gift className="w-3 h-3 lg:w-3.5 lg:h-3.5" />}
                  {tab === 'account' && <UserCheck className="w-3 h-3 lg:w-3.5 lg:h-3.5 hud-icon-shadow" />}
                  {tab === 'settings' && <Settings className="w-3 h-3 lg:w-3.5 lg:h-3.5 hud-icon-shadow" />}
                  <span>{label}</span>
                  {tab === 'news' && unreadNewsCount > 0 && (
                    <span
                      data-testid="news-bell-badge"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-[#FF2E88] text-white text-[9px] font-black leading-tight border border-white/70"
                    >
                      <Bell className="w-2.5 h-2.5" />
                      {unreadNewsCount}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {saveData.isDev && (
                <div className="hidden lg:flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-[#FFE600] to-[#FF9500] border-2 border-white/75 text-xs font-hud font-black text-white fn-text-outline whitespace-nowrap shadow-md">
                  <Crown className="w-3.5 h-3.5 hud-icon-shadow" />
                  <span>{saveData.playerName} [DEV]</span>
                </div>
              )}

              <button
                onClick={() =>
                  setSaveData((prev) => ({
                    ...prev,
                    voiceSettings: { ...prev.voiceSettings, enabled: !prev.voiceSettings.enabled },
                  }))
                }
                className={`fn-btn p-2 rounded-full hud-btn-fn cursor-pointer hidden md:flex ${
                  saveData.voiceSettings.enabled
                    ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white'
                    : 'bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-slate-200'
                }`}
                title="Alternar Chat de Voz"
              >
                {saveData.voiceSettings.enabled ? (
                  <Mic className="w-4 h-4 hud-icon-shadow" />
                ) : (
                  <MicOff className="w-4 h-4 hud-icon-shadow" />
                )}
              </button>

              <div className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1 [@media(min-height:520px)]:py-1.5 rounded-full bg-gradient-to-b from-[#152B56] to-[#09152E] border-2 border-[#FFE600] shadow-[0_4px_14px_rgba(255,212,0,0.35)] text-xs lg:text-sm font-mono-num font-black text-[#FFE600] whitespace-nowrap shrink-0">
                <Coins className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#FFE600] hud-icon-shadow" />
                <span className="fn-text-outline !text-[#FFE600]">{saveData.bcoins.toLocaleString('pt-BR')}</span>
              </div>
            </div>
          </header>

          {/* Compact Live Season 1 Countdown Pill in Lobby */}
          {activeTab === 'play' && (
            <div
              data-testid="lobby-season-countdown"
              className="fixed top-12 [@media(min-height:520px)]:top-16 sm:[@media(min-height:520px)]:top-[68px] left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#090D16]/92 border-2 border-[#FFE600] flex items-center gap-2 text-[10px] sm:text-xs font-hud font-black uppercase whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
            >
              <Clock className="w-3.5 h-3.5 text-[#FFE600] shrink-0" />
              <span className="text-[#FFE600]">TEMPORADA 1 TERMINA EM {SEASON_1_END_LABEL}</span>
              <span className="font-mono-num text-white">{seasonCountdown.formatted}</span>
            </div>
          )}

          {activeTab === 'chale' && (
            <ChaleBoomTab
              save={saveData}
              onClaimNextGift={handleClaimChaleGift}
              onClose={() => setActiveTab('play')}
            />
          )}

          <LobbyOverlays
            activeTab={activeTab}
            saveData={saveData}
            mode={mode}
            buildRule={buildRule}
            party={party}
            voiceStatus={voiceStatus}
            activeRoom={activeRoom}
            quickChats={quickChats}
            passCelebration={passCelebration}
            selfReady={selfReady}
            wsConnected={wsStatus.connected}
            wsOnlineCount={wsStatus.onlineCount}
            onToggleReady={handleToggleReady}
            onTrimPartyToMode={handleTrimPartyToMode}
            onSelectMode={(m) => {
              soundEngine.playClick();
              setMode(m);
              if (activeRoom) roomSync.syncRoomMode(m, buildRule);
            }}
            onSelectBuildRule={(rule) => {
              soundEngine.playClick();
              setBuildRule(rule);
              if (activeRoom) roomSync.syncRoomMode(mode, rule);
            }}
            onStartMatch={handleStartMatch}
            onTriggerEmote={() => {
              soundEngine.playClick();
              const emote = getCosmetic(saveData.equippedEmote);
              lobbyCtrlRef.current?.triggerEmote(emote.emoteAnim ?? 'dance');
            }}
            onBuyCosmetic={handleBuyCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onBuyPremiumPass={handleBuyPremiumPass}
            onBuyPassBundle50={handleBuyPassBundle50}
            onBuyLevels={handleBuyLevels}
            onGiftPass={handleGiftPass}
            onClaimPassReward={handleClaimPassReward}
            onPreviewBattlePassItem={handlePreviewBattlePassItem}
            onPreviewPassEntry={handlePreviewPassEntry}
            onPreviewLockerItem={handlePreviewLockerItem}
            onAddFriend={handleAddFriend}
            onInviteFriend={handleInviteFriend}
            onRemoveFromParty={handleRemoveFromParty}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onLeaveRoom={handleLeaveRoom}
            onSendQuickChat={handleSendQuickChat}
            onUpdateVoiceSettings={(patch) =>
              setSaveData((prev) => ({
                ...prev,
                voiceSettings: { ...prev.voiceSettings, ...patch },
              }))
            }
            onUpdateSettings={(patch: Partial<GameSettings>) =>
              setSaveData((prev) => ({
                ...prev,
                settings: { ...prev.settings, ...patch },
              }))
            }
            onUpdatePlayerName={(rawName) => {
              if (saveRef.current.isDev) return;
              const trimmed = rawName.trim().slice(0, 15);
              if (!trimmed) return;
              soundEngine.playClick();
              setSaveData((prev) => ({ ...prev, playerName: trimmed }));
              showToast(`Nome atualizado: ${trimmed}`);
            }}
            onClaimMidgardSecret={handleClaimMidgardSecret}
            onNavigateTab={(t) => {
              soundEngine.playClick();
              setActiveTab(t);
            }}
            accountSaving={accountSaving}
            accountError={accountError}
            accountNotice={accountNotice}
            onSaveAccount={handleSaveAccount}
            onGoogleSyncAccount={handleGoogleSyncAccount}
            onSignOutAccount={handleSignOutAccount}
            onMarkNewsRead={handleMarkNewsRead}
            onMarkAllNewsRead={handleMarkAllNewsRead}
            onBuyChristmasKit={handleBuyChristmasKit}
            onClaimPassItem={handleClaimPassItem}
          />
        </>
      ) : (
        <>
          <div ref={matchMountRef} className="fixed inset-0 z-0" />
          {hud && (
            <MatchHud
              hud={hud}
              popups={popups}
              voiceStatus={voiceStatus}
              mapOpen={mapOpen}
              voiceWheelOpen={voiceWheelOpen}
              summary={summary}
              onCloseMap={() => setMapOpen(false)}
              onOpenMap={() => setMapOpen(true)}
              onPingMap={(x, z) => engineRef.current?.setMapPing(x, z)}
              onSelectSlot={(slot) => engineRef.current?.selectHotbarSlot(slot)}
              onSelectBuildPiece={(piece: BuildPieceType) => engineRef.current?.selectBuildPiece(piece)}
              onCycleMaterial={() => engineRef.current?.cycleMaterial()}
              onSendCallout={handleSendSquadCallout}
              onOpenVoiceWheel={() => setVoiceWheelOpen(true)}
              onCloseVoiceWheel={() => setVoiceWheelOpen(false)}
              onExitToLobby={() => {
                soundEngine.playClick();
                setScreen('lobby');
              }}
              onPlayAgain={handleStartMatch}
              onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onTouchLook={(dx, dy) => engineRef.current?.applyLookDelta(dx, dy)}
              onTouchFire={(down) => engineRef.current?.setTouchFire(down)}
              onTouchAds={() => engineRef.current?.toggleTouchADS()}
              onTouchJumpOrGlider={() => engineRef.current?.triggerJumpOrGlider()}
              onTouchSprint={() => engineRef.current?.toggleSprint()}
              onTouchCrouch={() => engineRef.current?.toggleCrouch()}
              onTouchBuildToggle={() => engineRef.current?.toggleBuildMode()}
              onTouchRotateBuild={() => engineRef.current?.rotateBuildPiece()}
              onTouchReload={() => engineRef.current?.triggerReload()}
              onTouchInteract={() => engineRef.current?.triggerInteract()}
              onTouchEmote={() => setEmoteWheelOpen((prev) => !prev)}
              onVehicleThrottle={(t) => engineRef.current?.setTouchVehicleThrottle(t)}
              onSetDriftHeld={(held) => engineRef.current?.setDriftHeld(held)}
              onSetReviveHeld={(held) => engineRef.current?.setReviveHeld(held)}
              onHonkVehicle={() => engineRef.current?.honkVehicle()}
              onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
              onCycleTimeOfDay={() => {}}
              emoteWheelOpen={emoteWheelOpen}
              unlockedEmotes={unlockedEmotes}
              onCloseEmoteWheel={() => setEmoteWheelOpen(false)}
              onSelectEmote={(anim: EmoteAnimType) => {
                engineRef.current?.triggerEmote(anim);
                setEmoteWheelOpen(false);
              }}
              settings={saveData.settings}
              connectedPlayersCount={wsStatus.onlineCount}
              playerBcoins={saveData.bcoins}
              onCloseNpcDialogue={() => engineRef.current?.closeNpcDialogue()}
              onAcceptNpcQuest={handleAcceptNpcQuest}
              onBuyNpcItem={handleBuyNpcItem}
            />
          )}
        </>
      )}

      {/* GOLD BOOM LEGENDARY CHEST DROP MODAL */}
      {goldBoomDrop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 overflow-hidden">
          {/* Spinning Golden Light Rays */}
          <div
            className="pointer-events-none absolute w-[160vmax] h-[160vmax] opacity-35 animate-spin"
            style={{
              animationDuration: '18s',
              backgroundImage:
                'conic-gradient(from 0deg, transparent 0deg, #FFE600 12deg, transparent 24deg, transparent 60deg, #F59E0B 72deg, transparent 84deg, transparent 120deg, #FFE600 132deg, transparent 144deg, transparent 180deg, #F59E0B 192deg, transparent 204deg, transparent 240deg, #FFE600 252deg, transparent 264deg, transparent 300deg, #F59E0B 312deg, transparent 324deg)',
            }}
          />

          {/* Golden Confetti Particles */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden">
            {Array.from({ length: 24 }, (_, idx) => (
              <span
                key={idx}
                className="absolute w-2.5 h-2.5 bg-[#FFE600] border border-[#090D16] animate-bounce"
                style={{
                  left: `${(idx * 41) % 96}%`,
                  top: `${(idx * 23) % 88}%`,
                  animationDelay: `${(idx % 6) * 0.14}s`,
                }}
              />
            ))}
          </div>

          <div className="relative z-10 max-w-md w-full fn-card rounded-3xl border-[#FFE600] p-6 text-center">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FFE600] to-[#FF9500] text-white fn-text-outline font-hud text-xs font-black uppercase mb-2 shadow">
              <Sparkles className="w-4 h-4 hud-icon-shadow" />
              <span>DROP ULTRA RARO DE BAÚ</span>
            </div>

            <h2 className="font-hud text-3xl sm:text-4xl font-black uppercase text-[#FFE600] fn-text-outline mb-2">
              VOCÊ CONSEGUIU! GOLD BOOM!
            </h2>

            <div className="flex justify-center my-4">
              <div className="p-2 rounded-2xl bg-[#090D16] border-4 border-[#FFE600] shadow-[0_0_32px_rgba(255,230,0,0.55)]">
                <CosmeticThumbnail
                  previewKey={goldBoomDrop.cosmeticId}
                  rarity="legendary"
                  size={200}
                  className="w-48 h-48 rounded-xl"
                />
              </div>
            </div>

            <h3 className="font-hud text-2xl font-black text-white fn-text-outline mb-1">{goldBoomDrop.name}</h3>
            <p className="text-xs text-amber-200 font-semibold mb-4">
              Salvo permanentemente no seu inventário · Baús abertos: {saveData.chestsOpened}
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  const cos = getCosmetic(goldBoomDrop.cosmeticId);
                  handleEquipCosmetic(cos);
                  setGoldBoomDrop(null);
                }}
                className="fn-btn px-6 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
              >
                <span>EQUIPAR AGORA</span>
              </button>
              <button
                onClick={() => setGoldBoomDrop(null)}
                className="fn-btn px-5 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-white font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
              >
                <span>FECHAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MIDGÄRD SECRET PAGE 11 UNLOCK CELEBRATION MODAL */}
      {midgardCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/95 p-4 overflow-hidden">
          <div
            className="pointer-events-none absolute w-[160vmax] h-[160vmax] opacity-40 animate-spin"
            style={{
              animationDuration: '16s',
              backgroundImage:
                'conic-gradient(from 0deg, transparent 0deg, #FF2E88 12deg, transparent 24deg, transparent 60deg, #E2E8F0 72deg, transparent 84deg, transparent 120deg, #FFD400 132deg, transparent 144deg, transparent 180deg, #38BDF8 192deg, transparent 204deg, transparent 240deg, #A855F7 252deg, transparent 264deg, transparent 300deg, #E2E8F0 312deg, transparent 324deg)',
            }}
          />

          <div className="relative z-10 max-w-md w-full fn-card rounded-3xl border-[#FF2E88] p-6 text-center">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] text-white fn-text-outline font-hud text-xs font-black uppercase mb-2 shadow">
              <Sparkles className="w-4 h-4 hud-icon-shadow" />
              <span>PÁGINA 11 SECRETA DO PASSE</span>
            </div>

            <h2 className="font-hud text-3xl sm:text-4xl font-black uppercase text-white fn-text-outline mb-2">
              SKIN EXTRA DESBLOQUEADA!
            </h2>

            <div className="flex justify-center my-4">
              <div className="p-2 rounded-2xl bg-gradient-to-br from-[#FF2E88] via-[#FFD400] to-[#00D4FF] border-4 border-white shadow-[0_0_36px_rgba(255,46,136,0.65)]">
                <CosmeticThumbnail
                  previewKey="skin_midgard"
                  rarity="mythic"
                  size={200}
                  className="w-48 h-48 rounded-xl bg-[#090D16]"
                />
              </div>
            </div>

            <h3 className="font-hud text-2xl font-black text-[#FFE600] fn-text-outline mb-1">
              MIDGÄRD — GUERREIRO ARCO-ÍRIS
            </h3>
            <p className="text-xs text-slate-200 font-semibold mb-4">
              Exclusivo do Passe · Nunca volta na Loja · Equipado automaticamente no seu lobby!
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  handleEquipCosmetic(getCosmetic('skin_midgard'));
                  setMidgardCelebration(false);
                }}
                className="fn-btn px-6 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
              >
                <span>EQUIPAR NO LOBBY</span>
              </button>
              <button
                onClick={() => setMidgardCelebration(false)}
                className="fn-btn px-5 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3158] to-[#0E1A33] text-white font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
              >
                <span>FECHAR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECRET DEV CODE MODAL (5x click on BOOM BATTLE logo) */}
      {devModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/90 p-4">
          <form
            onSubmit={handleActivateDevCode}
            className="max-w-sm w-full fn-card rounded-3xl border-[#FFD400] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
              <h2 className="font-hud text-2xl font-black uppercase text-[#FFE600] fn-text-outline flex items-center gap-2">
                <Lock className="w-5 h-5 hud-icon-shadow" />
                CÓDIGO DEV
              </h2>
              <button
                type="button"
                onClick={() => setDevModalOpen(false)}
                className="fn-btn px-3 py-1 rounded-xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white font-hud text-xs font-black hud-btn-fn fn-text-outline cursor-pointer"
              >
                FECHAR
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Acesso exclusivo do desenvolvedor. Insira o código privado para autenticar a conta.
            </p>
            <input
              type="password"
              value={devCodeInput}
              onChange={(e) => setDevCodeInput(e.target.value)}
              placeholder="Digite o código DEV..."
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border-2 border-[#FFD400] font-mono-num text-sm text-white placeholder-slate-500 focus:outline-none"
            />
            {devError && <p className="text-xs font-bold text-[#FF3366]">{devError}</p>}
            <button
              type="submit"
              className="fn-btn w-full py-3 min-h-[44px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] font-hud text-base font-black uppercase fn-text-outline cursor-pointer"
            >
              <span>ATIVAR CONTA DEV</span>
            </button>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white fn-text-outline font-hud font-black text-sm uppercase tracking-wide whitespace-nowrap">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
