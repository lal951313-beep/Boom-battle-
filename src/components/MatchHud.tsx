import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Car,
  Crosshair,
  Crown,
  Footprints,
  Hammer,
  Heart,
  Lightbulb,
  LogOut,
  Map as MapIcon,
  Mic,
  MicOff,
  Moon,
  PackageOpen,
  Radio,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trophy,
  Users,
  Volume2,
  Waves,
  Wind,
} from 'lucide-react';
import { VoiceStatus } from '../audio/voiceChat';
import { RARITY_COLORS, WEAPONS } from '../data/catalog';
import {
  BuildPieceType,
  CosmeticItem,
  DamagePopup,
  EmoteAnimType,
  GameSettings,
  MatchHudState,
  MatchSummary,
  MaterialType,
  MobileHudControlKey,
  NpcDialogueState,
} from '../types/game';
import {
  BossSkullSvg,
  ComicSkullSvg,
  ComicStormSvg,
  MaterialSvgIcon,
  WeaponSilhouette,
} from './ArcadeIcons';
import { TacticalMap } from './TacticalMap';

interface MatchHudProps {
  hud: MatchHudState;
  popups: DamagePopup[];
  voiceStatus: VoiceStatus;
  mapOpen: boolean;
  voiceWheelOpen: boolean;
  summary: MatchSummary | null;
  onCloseMap: () => void;
  onOpenMap: () => void;
  onPingMap: (x: number, z: number) => void;
  onSelectSlot: (slot: number) => void;
  onSelectBuildPiece: (piece: BuildPieceType) => void;
  onCycleMaterial: () => void;
  onSendCallout: (text: string) => void;
  onOpenVoiceWheel: () => void;
  onCloseVoiceWheel: () => void;
  onExitToLobby: () => void;
  onPlayAgain: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchFire: (down: boolean) => void;
  onTouchAds: () => void;
  onTouchJumpOrGlider: () => void;
  onTouchSprint: () => void;
  onTouchCrouch: () => void;
  onTouchBuildToggle: () => void;
  onTouchRotateBuild: () => void;
  onTouchReload: () => void;
  onTouchInteract: () => void;
  onTouchEmote: () => void;
  onVehicleThrottle: (t: number) => void;
  onSetDriftHeld: (held: boolean) => void;
  onSetReviveHeld: (held: boolean) => void;
  onHonkVehicle: () => void;
  onToggleHeadlights: () => void;
  onCycleTimeOfDay: () => void;
  emoteWheelOpen?: boolean;
  unlockedEmotes?: CosmeticItem[];
  onCloseEmoteWheel?: () => void;
  onSelectEmote?: (anim: EmoteAnimType) => void;
  settings?: GameSettings;
  connectedPlayersCount?: number;
  playerBcoins?: number;
  onCloseNpcDialogue?: () => void;
  onAcceptNpcQuest?: (npc: NpcDialogueState) => void;
  onBuyNpcItem?: (npc: NpcDialogueState) => void;
}

const CALLOUTS = [
  'Inimigo à vista!',
  'Vamos para a Zona Segura!',
  'Preciso de escudo!',
  'Construindo cobertura!',
  'Pousando no Palácio Real!',
  'Boa eliminação, esquadrão!',
];

const COMPASS_TICKS: Array<{ deg: number; label: string }> = [
  { deg: 0, label: 'N' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'L' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S' },
  { deg: -135, label: 'SO' },
  { deg: -90, label: 'O' },
  { deg: -45, label: 'NO' },
];

function wrapAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  return a;
}

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  popups,
  voiceStatus,
  mapOpen,
  voiceWheelOpen,
  summary,
  onCloseMap,
  onOpenMap,
  onPingMap,
  onSelectSlot,
  onSelectBuildPiece,
  onCycleMaterial,
  onSendCallout,
  onOpenVoiceWheel,
  onCloseVoiceWheel,
  onExitToLobby,
  onPlayAgain,
  onTouchMove,
  onTouchLook,
  onTouchFire,
  onTouchAds,
  onTouchJumpOrGlider,
  onTouchSprint,
  onTouchCrouch,
  onTouchBuildToggle,
  onTouchRotateBuild,
  onTouchReload,
  onTouchInteract,
  onTouchEmote,
  onVehicleThrottle,
  onSetDriftHeld,
  onSetReviveHeld,
  onHonkVehicle,
  onToggleHeadlights,
  onCycleTimeOfDay,
  emoteWheelOpen = false,
  unlockedEmotes = [],
  onCloseEmoteWheel,
  onSelectEmote,
  settings,
  connectedPlayersCount = 1,
  playerBcoins = 0,
  onCloseNpcDialogue,
  onAcceptNpcQuest,
  onBuyNpcItem,
}) => {
  const now = performance.now();
  const showHitmarker = now - hud.hitMarkerAt < 180;
  const showCrit = now - hud.critMarkerAt < 220;

  const getMobilePlacementStyle = (key: MobileHudControlKey): React.CSSProperties | undefined => {
    const cfg = settings?.mobileHudLayout?.[key];
    if (!cfg) return undefined;
    return {
      transform: `translate(${cfg.offsetX}px, ${cfg.offsetY}px) scale(${cfg.scale})`,
      opacity: cfg.opacity,
    };
  };

  // Virtual Joystick state (tracked by pointerId)
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  // Right-side Touch Look state (separate pointerId)
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onTouchMove(dx / maxR, -dy / maxR);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onTouchLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  // Camera forward bearing in degrees (0=N, 90=E, 180=S, -90=W)
  const camAzimuthDeg = wrapAngleDeg((-hud.playerPos.yaw * 180) / Math.PI);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden touch-none"
      data-snow-active={String(Boolean(hud.snowCoverageActive))}
      data-npc-count={String(hud.npcCount ?? 0)}
      data-map-ready={String(Boolean(hud.mapReady))}
    >
      {/* Match Loading Screen with Progress Bar (prevents broken/gray screen while streaming GLBs) */}
      {!hud.mapReady && (
        <div
          data-testid="match-loading-screen"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#0B1933] via-[#0E254B] to-[#071022] text-white p-6 pointer-events-auto"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#0F244A]/92 border-2 border-[#FFE600] p-6 text-center space-y-4 shadow-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFE600] text-[#090D16] text-[11px] font-hud font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Temporada 1 · Guerreiros Britânicos
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black italic tracking-wide text-white">
              CARREGANDO PARTIDA...
            </h2>
            <p className="text-xs text-sky-200 font-semibold">
              {hud.mapLoadingLabel ?? 'Preparando terreno e streaming otimizado...'}
            </p>
            <div className="w-full h-4 rounded-full bg-[#060D1A] border-2 border-[#38BDF8]/70 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00E5FF] via-[#FFE600] to-[#22C55E] transition-all duration-300"
                style={{ width: `${Math.max(8, Math.min(100, Math.round(hud.mapLoadingProgress ?? 18)))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono-num font-black text-[#FFE600]">
              <span>Carregando...</span>
              <span>{Math.max(8, Math.min(100, Math.round(hud.mapLoadingProgress ?? 18)))}%</span>
            </div>
            <p className="text-[10px] text-slate-300 leading-snug">
              Modelos pesados (casas, templo, árvores e grama) carregam por proximidade para evitar travamentos.
            </p>
          </div>
        </div>
      )}

      {/* Full-Screen Touch Look Surface behind HUD controls */}
      {!mapOpen && !voiceWheelOpen && !emoteWheelOpen && hud.phase !== 'ended' && (
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="fixed inset-0 z-0 pointer-events-auto touch-none"
          aria-label="Arraste para olhar ao redor"
        />
      )}

      {/* Storm Screen Edge Tint */}
      {hud.inStorm && hud.phase === 'combat' && (
        <div className="fixed inset-0 border-[10px] border-purple-500/50 pointer-events-none z-10" />
      )}

      {/* =====================================================================
          FLOATING 3D->2D AERIAL POI MARKERS (Visible during Bus & Skydive!)
         ===================================================================== */}
      {(hud.phase === 'bus' || hud.phase === 'skydive') &&
        hud.poiMarkers.map((pm) => {
          if (!pm.onScreen) return null;
          return (
            <div
              key={pm.id}
              className="fixed z-10 pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center"
              style={{ left: `${pm.screenX}%`, top: `${pm.screenY}%` }}
            >
              <div
                className="px-3 py-1 rounded-full bg-[#091224]/92 border-2 shadow-[0_4px_12px_rgba(0,0,0,0.65)] flex items-center gap-1.5 whitespace-nowrap"
                style={{ borderColor: pm.themeColor }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 inline-block shadow"
                  style={{ backgroundColor: pm.themeColor }}
                />
                <span className="font-hud text-xs sm:text-sm font-black uppercase text-white hud-text-shadow">
                  {pm.name}
                </span>
                <span className="font-mono-num text-[11px] font-black text-[#FFE600] hud-text-shadow">
                  {pm.distance}m
                </span>
              </div>
              <div
                className="w-0.5 h-4 rounded-full"
                style={{ backgroundColor: pm.themeColor }}
              />
            </div>
          );
        })}

      {/* =====================================================================
          FORTNITE OVERHEAD NAMEPLATES (ALLIES BLUE <= 80m + AIMED ENEMIES RED)
         ===================================================================== */}
      {hud.phase === 'combat' &&
        hud.actorMarkers.map((m) => {
          if (m.onScreen) {
            return (
              <div
                key={m.id}
                className="fixed z-10 pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center"
                style={{ left: `${m.screenX}%`, top: `${m.screenY}%` }}
              >
                {m.isDowned && m.isAlly && (
                  <div className="mb-0.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FF416C] to-[#FF4B2B] text-white border border-white/40 font-hud text-[11px] font-black whitespace-nowrap shadow-md">
                    CAÍDO! Segure [E]
                  </div>
                )}
                <div
                  className={`font-hud text-sm sm:text-base font-black hud-text-shadow whitespace-nowrap flex items-center gap-1.5 ${
                    m.isAlly ? 'text-[#38BDF8]' : 'text-[#FF4D6D]'
                  }`}
                >
                  <span>{m.name}</span>
                  <span className="font-mono-num text-[11px] text-[#FFE600]">{m.distance}m</span>
                </div>
                <div className="w-16 grid grid-cols-2 gap-0.5 mt-0.5">
                  <div className="h-1.5 rounded-full bg-[#090D16] border border-white/20 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#38EF7D] to-[#22C55E]" style={{ width: `${Math.max(0, m.hp)}%` }} />
                  </div>
                  <div className="h-1.5 rounded-full bg-[#090D16] border border-white/20 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#00C6FF] to-[#0072FF]" style={{ width: `${Math.max(0, m.shield)}%` }} />
                  </div>
                </div>
                {m.isDowned && m.reviveProgress > 0 && (
                  <div className="w-16 h-1.5 rounded-full bg-[#090D16] border border-[#FFE600] mt-0.5 overflow-hidden">
                    <div
                      className="h-full bg-[#FFE600]"
                      style={{ width: `${Math.round(m.reviveProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          }

          if (!m.isAlly) return null;
          const edgeX = Math.max(8, Math.min(92, 50 + Math.cos(m.edgeAngle) * 42));
          const edgeY = Math.max(14, Math.min(84, 50 + Math.sin(m.edgeAngle) * 35));
          const deg = (m.edgeAngle * 180) / Math.PI + 90;

          return (
            <div
              key={m.id}
              className="fixed z-10 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${edgeX}%`, top: `${edgeY}%` }}
            >
              <div
                className={`w-7 h-7 rounded-full border-2 border-white/50 shadow-lg flex items-center justify-center ${
                  m.isDowned ? 'bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white' : 'bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white'
                }`}
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <ArrowUp className="w-3.5 h-3.5 hud-icon-shadow" />
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#091224]/92 border border-white/15 text-[10px] font-hud font-black text-[#38BDF8] whitespace-nowrap mt-0.5 hud-text-shadow">
                {m.name} · {m.distance}m
              </span>
            </div>
          );
        })}

      {/* =====================================================================
          TOP-LEFT: FORTNITE SQUAD & VOICE RADIO
         ===================================================================== */}
      <div className="fixed top-2.5 left-2.5 z-20 flex flex-col gap-2 max-w-[195px] sm:max-w-[240px]">
        <div className="hud-panel-fn rounded-2xl px-3 py-2 flex items-center justify-between gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center border-2 border-white/25 shadow-md shrink-0 ${
                voiceStatus.speaking
                  ? 'bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-[#051B11]'
                  : voiceStatus.active
                    ? 'bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white'
                    : 'bg-slate-800/90 text-slate-200'
              }`}
            >
              {voiceStatus.active ? (
                <Mic className="w-4 h-4 hud-icon-shadow" />
              ) : (
                <MicOff className="w-4 h-4 hud-icon-shadow" />
              )}
            </div>
            <div className="min-w-0">
              <div
                className={`font-hud font-black uppercase text-sm tracking-wide truncate fn-text-outline ${
                  hud.isDev ? '!text-[#FFE600]' : 'text-white'
                }`}
              >
                {hud.isDev ? `👑 ${hud.playerName || 'Paulo_BOOM'} [DEV]` : (hud.playerName || 'VOCÊ')}
              </div>
              <div className="text-[10px] font-extrabold tracking-wider text-[#38BDF8] truncate">
                {voiceStatus.speaking ? 'NO AR' : 'ESQUADRÃO'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onOpenVoiceWheel}
              className="fn-btn p-2 rounded-xl bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white hud-btn-fn cursor-pointer"
              title="Rádio Esquadrão [G]"
            >
              <Radio className="w-3.5 h-3.5 hud-icon-shadow" />
            </button>
            <button
              onClick={onExitToLobby}
              className="fn-btn p-2 rounded-xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white hud-btn-fn cursor-pointer"
              title="Sair ao Lobby"
            >
              <LogOut className="w-3.5 h-3.5 hud-icon-shadow" />
            </button>
          </div>
        </div>

        {hud.squadMates.length > 0 && (
          <div className="space-y-1.5">
            {hud.squadMates.slice(0, 4).map((mate, idx) => (
              <div
                key={mate.id}
                className={`hud-panel-fn rounded-xl px-2.5 py-1 [@media(min-height:500px)]:px-3 [@media(min-height:500px)]:py-1.5 ${
                  idx >= 2 ? 'hidden [@media(min-height:460px)]:block' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Volume2
                      className={`w-3.5 h-3.5 shrink-0 hud-icon-shadow ${
                        mate.speaking ? 'text-[#4ADE80]' : 'text-[#38BDF8]'
                      }`}
                    />
                    <span
                      className={`truncate font-hud font-black tracking-wide hud-text-shadow ${
                        !mate.alive
                          ? 'text-slate-400 line-through'
                          : mate.isDowned
                            ? 'text-[#FF4D6D]'
                            : 'text-[#38BDF8]'
                      }`}
                    >
                      {mate.name}
                      {mate.isDowned ? ' (CAÍDO)' : ''}
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] font-black text-[#FFE600] hud-text-shadow">
                    {mate.distance}m
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="h-2 rounded-full bg-[#090D16]/90 overflow-hidden border border-white/15">
                    <div
                      className={`h-full rounded-full ${
                        mate.isDowned
                          ? 'bg-gradient-to-r from-[#FF416C] to-[#FF4B2B]'
                          : 'bg-gradient-to-r from-[#38EF7D] to-[#22C55E]'
                      }`}
                      style={{ width: `${mate.hp}%` }}
                    />
                  </div>
                  <div className="h-2 rounded-full bg-[#090D16]/90 overflow-hidden border border-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00C6FF] to-[#0072FF]"
                      style={{ width: `${mate.shield}%` }}
                    />
                  </div>
                </div>
                {mate.isDowned && mate.reviveProgress > 0 && (
                  <div className="h-1.5 rounded-full bg-[#090D16] border border-[#FFE600] mt-1 overflow-hidden">
                    <div
                      className="h-full bg-[#FFE600]"
                      style={{ width: `${Math.round(mate.reviveProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
            {hud.squadMates.length > 4 && (
              <div className="hud-panel-fn rounded-full px-2.5 py-0.5 text-[10px] font-hud font-black text-[#38BDF8] inline-block">
                +{hud.squadMates.length - 4} aliados no time
              </div>
            )}
          </div>
        )}

        {voiceStatus.lastCallout && Date.now() - voiceStatus.lastCallout.at < 4500 && (
          <div className="rounded-xl bg-gradient-to-r from-[#FFE600] to-[#FFB800] text-[#090D16] border-2 border-white/60 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5">
            <Radio className="w-4 h-4 shrink-0 hud-icon-shadow text-[#090D16]" />
            <span className="leading-tight">
              <strong>{voiceStatus.lastCallout.sender}:</strong> {voiceStatus.lastCallout.text}
            </span>
          </div>
        )}
      </div>

      {/* =====================================================================
          TOP-CENTER: ROTATING FORTNITE COMPASS + POI TAG + STATUS BANNER
         ===================================================================== */}
      <div className="fixed top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none w-[210px] sm:w-[340px]">
        {/* Compass Strip */}
        <div className="relative w-full h-9 hud-panel-fn rounded-full overflow-hidden border-[#FFE600]/65">
          {/* Center Notch */}
          <div className="absolute left-1/2 top-0 -translate-x-1/2 w-1 h-2.5 rounded-b-full bg-[#FFE600] shadow-[0_0_8px_#FFE600] z-20" />
          {/* Cardinal Ticks */}
          {COMPASS_TICKS.map((tick) => {
            const diff = wrapAngleDeg(tick.deg - camAzimuthDeg);
            if (Math.abs(diff) > 75) return null;
            const leftPct = 50 + (diff / 75) * 48;
            return (
              <div
                key={tick.label}
                className="absolute top-1.5 -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${leftPct}%` }}
              >
                <span
                  className={`font-hud text-xs sm:text-sm font-black leading-none fn-text-outline ${
                    tick.label === 'N' ? '!text-[#FF4D6D]' : 'text-white'
                  }`}
                >
                  {tick.label}
                </span>
                <span className="w-0.5 h-1.5 rounded-full bg-white/50 mt-0.5" />
              </div>
            );
          })}

          {/* POI Icons inside Compass */}
          {hud.poiMarkers.map((pm) => {
            const diff = wrapAngleDeg(pm.bearingDeg - camAzimuthDeg);
            if (Math.abs(diff) > 75) return null;
            const leftPct = 50 + (diff / 75) * 48;
            return (
              <div
                key={pm.id}
                className="absolute bottom-1 -translate-x-1/2 flex items-center gap-0.5"
                style={{ left: `${leftPct}%` }}
              >
                <span
                  className="w-2 h-2 rounded-full border border-white/60 shadow"
                  style={{ backgroundColor: pm.themeColor }}
                />
              </div>
            );
          })}
        </div>

        {/* Current POI Plate */}
        <div className="flex items-center gap-1.5">
          <div className="bg-[#0B1528]/92 border-2 border-[#00E5FF]/75 rounded-full px-3.5 py-0.5 shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
            <span className="inline-block font-hud text-xs sm:text-sm font-black uppercase tracking-wider text-white fn-text-outline whitespace-nowrap">
              {hud.currentPOI.toUpperCase()}
            </span>
          </div>
          {!hud.buildEnabled && (
            <div className="bg-gradient-to-r from-[#FF416C] to-[#FF4B2B] border-2 border-white/40 rounded-full px-3 py-0.5 shadow-md">
              <span className="inline-block font-hud text-[11px] font-black uppercase text-white fn-text-outline whitespace-nowrap">
                SEM CONSTRUÇÃO
              </span>
            </div>
          )}
        </div>

        {hud.statusBanner && (
          <div className="bg-gradient-to-r from-[#FFE600] via-[#FFC400] to-[#FF9500] rounded-full border-2 border-white/80 shadow-[0_6px_18px_rgba(0,0,0,0.6)] px-5 py-1 mt-0.5">
            <span className="inline-block font-hud font-black uppercase text-sm sm:text-base tracking-wide text-white fn-text-outline whitespace-nowrap">
              {hud.statusBanner}
            </span>
          </div>
        )}

        {hud.teamRumble && (
          <div className="w-[230px] sm:w-[330px] hud-panel-fn rounded-2xl px-3 py-1.5 mt-0.5">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-hud font-black">
              <span className="text-[#38BDF8] font-mono-num">
                AZUL {hud.teamRumble.blueScore}
              </span>
              <span className="text-[#FFE600] font-mono-num">
                {Math.floor(hud.teamRumble.timeRemaining / 60)}:
                {String(Math.floor(hud.teamRumble.timeRemaining % 60)).padStart(2, '0')} · META{' '}
                {hud.teamRumble.scoreLimit}
              </span>
              <span className="text-[#FF4D6D] font-mono-num">
                {hud.teamRumble.redScore} VERM
              </span>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1 h-2">
              <div className="rounded-full bg-[#060D1A] overflow-hidden flex justify-end border border-white/15">
                <div
                  className="h-full bg-gradient-to-l from-[#38BDF8] to-[#0284C7]"
                  style={{
                    width: `${Math.min(100, (hud.teamRumble.blueScore / Math.max(1, hud.teamRumble.scoreLimit)) * 100)}%`,
                  }}
                />
              </div>
              <div className="rounded-full bg-[#060D1A] overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-[#FF416C] to-[#E11D48]"
                  style={{
                    width: `${Math.min(100, (hud.teamRumble.redScore / Math.max(1, hud.teamRumble.scoreLimit)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {hud.bossHud && (
          <div className="w-[240px] sm:w-[320px] p-0.5 rounded-2xl bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] shadow-[0_6px_18px_rgba(0,0,0,0.65)] mt-0.5">
            <div className="bg-[#091224] rounded-[14px] px-3 py-1.5">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-hud font-black">
                <div className="flex items-center gap-1.5 text-white truncate hud-text-shadow">
                  <BossSkullSvg className="w-4 h-4 shrink-0 hud-icon-shadow" />
                  <span className="truncate">{hud.bossHud.name}</span>
                </div>
                <span className="font-mono-num text-[11px] text-[#FFE600] shrink-0">
                  {hud.bossHud.hp} / {hud.bossHud.maxHp} HP · {hud.bossHud.distance}m
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900 border border-white/25 mt-1 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <div className="text-[10px] font-hud font-black mt-0.5 text-center text-[#38BDF8] tracking-wide">
                {hud.bossHud.active ? 'EM COMBATE!' : 'PASSIVO — ATIRE PARA DESAFIAR'}
              </div>
            </div>
          </div>
        )}

        {hud.royaltyBossHud && (
          <div className="w-[240px] sm:w-[330px] p-0.5 rounded-2xl bg-gradient-to-r from-[#DC2626] via-[#FACC15] to-[#DC2626] shadow-[0_6px_18px_rgba(0,0,0,0.65)] mt-0.5">
            <div className="bg-[#091224] rounded-[14px] px-3 py-1.5">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-hud font-black">
                <div className="flex items-center gap-1.5 text-[#FACC15] truncate hud-text-shadow">
                  <Crown className="w-4 h-4 shrink-0 hud-icon-shadow" />
                  <span className="truncate">{hud.royaltyBossHud.name}</span>
                </div>
                <span className="font-mono-num text-[11px] text-white shrink-0">
                  {hud.royaltyBossHud.hp} / {hud.royaltyBossHud.maxHp} HP · {hud.royaltyBossHud.distance}m
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900 border border-[#FACC15]/45 mt-1 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#DC2626] via-[#F59E0B] to-[#FACC15] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.royaltyBossHud.hp / Math.max(1, hud.royaltyBossHud.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <div className="text-[10px] font-hud font-black mt-0.5 text-center text-[#FACC15] tracking-wide">
                {hud.royaltyBossHud.active ? 'BASTIÃO NORDESTE · EM COMBATE!' : 'BASTIÃO NORDESTE · CHEFÃO AGUARDANDO'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          TOP-RIGHT: FORTNITE MINIMAP + ALIVE / ELIMS / STORM BAR
         ===================================================================== */}
      <div className="fixed top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5 pointer-events-auto">
        <button
          onClick={onOpenMap}
          className="fn-btn relative cursor-pointer"
          title="Abrir Mapa Tático [M]"
        >
          <div className="w-20 h-20 sm:w-28 sm:h-28 md:w-34 md:h-34 [@media(max-height:480px)]:w-20 [@media(max-height:480px)]:h-20">
            <TacticalMap hud={hud} fullscreen={false} />
          </div>
          <span className="absolute -bottom-1.5 -right-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white fn-text-outline border-2 border-white/85 shadow-md text-[11px] font-hud font-black flex items-center gap-0.5">
            <MapIcon className="w-3 h-3 hud-icon-shadow" />
            M
          </span>
        </button>

        <div className="flex items-center gap-2.5 hud-panel-fn rounded-full px-3 py-1 text-[11px] sm:text-xs">
          <div className="flex items-center gap-1 font-mono-num font-black text-white fn-text-outline">
            <Users className="w-3.5 h-3.5 text-[#38BDF8] hud-icon-shadow" />
            {hud.aliveCount}
          </div>
          <div className="flex items-center gap-1 font-mono-num font-black text-white fn-text-outline">
            <ComicSkullSvg className="w-3.5 h-3.5 hud-icon-shadow" />
            {hud.eliminations}
          </div>
          <div
            data-testid="storm-timer-badge"
            className={`flex items-center gap-1 font-mono-num font-black fn-text-outline ${
              hud.stormShrinking ? '!text-[#D8B4FE]' : '!text-[#FFE600]'
            }`}
          >
            <ComicStormSvg className="w-3.5 h-3.5 hud-icon-shadow" />
            {hud.stormTimer}s
          </div>
        </div>

        {/* Storm Phase & Damage Display */}
        <div
          data-testid="storm-info-bar"
          className={`px-2.5 py-1 rounded-xl border-2 text-[10px] font-hud font-black uppercase flex items-center gap-2 shadow-md ${
            hud.inStorm
              ? 'bg-[#581C87]/92 border-[#E879F9] text-white'
              : 'bg-[#091224]/92 border-[#A855F7]/70 text-[#E9D5FF]'
          }`}
        >
          <span>FASE {hud.stormPhase}/{hud.stormTotalPhases ?? 7}</span>
          <span>·</span>
          <span>{hud.stormShrinking ? 'FECHANDO' : 'ESPERA'}</span>
          <span>·</span>
          <span className="text-[#F87171]">{hud.stormDamagePerSec ?? 1} DANO/S</span>
        </div>

        {hud.isOutsideNextSafe && (hud.nextSafeDistance ?? 0) > 5 && (
          <div className="px-2.5 py-0.5 rounded-full bg-[#091224]/92 border border-white/60 text-[10px] font-mono-num font-black text-white">
            PRÓX. SAFE: {Math.round(hud.nextSafeDistance ?? 0)}m
          </div>
        )}

        <div
          data-testid="match-time-fixed"
          className="px-3 py-1 rounded-full hud-panel-fn text-[10px] sm:text-[11px] font-hud font-black tracking-wide text-white flex items-center gap-1.5 [@media(max-height:460px)]:hidden"
          title="Horário sincronizado automaticamente com o sistema"
        >
          {hud.timeOfDay === 'morning' ? (
            <Sunrise className="w-3.5 h-3.5 text-[#FFE600] hud-icon-shadow" />
          ) : hud.timeOfDay === 'noon' ? (
            <Sun className="w-3.5 h-3.5 text-[#FFE600] hud-icon-shadow" />
          ) : hud.timeOfDay === 'afternoon' ? (
            <Sunset className="w-3.5 h-3.5 text-[#FF4D8D] hud-icon-shadow" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[#38BDF8] hud-icon-shadow" />
          )}
          <span className="fn-text-outline">
            {hud.timeOfDay === 'morning'
              ? 'MANHÃ'
              : hud.timeOfDay === 'noon'
                ? 'MEIO-DIA'
                : hud.timeOfDay === 'afternoon'
                  ? 'TARDE'
                  : 'NOITE'}
          </span>
        </div>

        {(settings?.showFpsCounter ?? true) && (
          <div className="px-2.5 py-0.5 rounded-full hud-panel-fn text-[10px] font-mono-num font-black text-[#4ADE80] flex items-center gap-1.5">
            <span>{hud.liveFps ?? 60} FPS</span>
            <span className="text-slate-300">·</span>
            <span className="text-[#38BDF8]">{hud.renderScaleLabel ?? 'HD'}</span>
            {connectedPlayersCount > 1 && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-[#FFE600]">{connectedPlayersCount} ON</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* NPC Interactive Dialogue / Quest / Shop Card */}
      {hud.npcDialogue && (
        <div
          data-testid="npc-dialogue-modal"
          className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-3 pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-[#0B1220]/96 border-2 border-[#FFE600] shadow-[0_12px_32px_rgba(0,0,0,0.75)] p-4 text-white space-y-3">
            <div className="flex items-start gap-3">
              <img
                src={hud.npcDialogue.portraitUrl}
                alt={hud.npcDialogue.name}
                onError={(e) => {
                  e.currentTarget.style.visibility = 'hidden';
                }}
                className="w-16 h-16 rounded-xl object-cover object-top border-2 shrink-0 bg-[#1E293B]"
                style={{ borderColor: hud.npcDialogue.accentColor }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-hud font-black uppercase"
                    style={{ color: hud.npcDialogue.accentColor }}
                  >
                    {hud.npcDialogue.title} · {hud.npcDialogue.poiName}
                  </span>
                  <button
                    onClick={() => onCloseNpcDialogue?.()}
                    className="px-2 py-0.5 rounded bg-[#1E293B] hover:bg-[#334155] text-[10px] font-black cursor-pointer"
                  >
                    FECHAR [ESC]
                  </button>
                </div>
                <h3 className="font-display text-lg font-black italic leading-tight">
                  {hud.npcDialogue.name}
                </h3>
                <p className="text-xs text-slate-200 mt-1 leading-snug">
                  “{hud.npcDialogue.story}”
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => onAcceptNpcQuest?.(hud.npcDialogue!)}
                disabled={hud.npcDialogue.questAccepted}
                className="p-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-65 border-2 border-[#38BDF8] text-left cursor-pointer"
              >
                <div className="text-[10px] font-hud font-black text-[#38BDF8] uppercase">
                  {hud.npcDialogue.questAccepted ? '✓ MISSÃO ACEITA' : 'MISSÃO DA TEMPORADA'}
                </div>
                <div className="text-xs font-bold text-white leading-tight mt-0.5">
                  {hud.npcDialogue.questTitle}
                </div>
                <div className="text-[10px] font-mono-num text-[#FFE600] mt-1">
                  +{hud.npcDialogue.questRewardXp} XP · +{hud.npcDialogue.questRewardBcoins} B-Coins
                </div>
              </button>

              <button
                onClick={() => onBuyNpcItem?.(hud.npcDialogue!)}
                disabled={playerBcoins < hud.npcDialogue.shopPriceBcoins}
                className="p-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-45 border-2 border-[#FACC15] text-left cursor-pointer"
              >
                <div className="text-[10px] font-hud font-black text-[#FACC15] uppercase">
                  COMPRAR ITEM EM CAMPO
                </div>
                <div className="text-xs font-bold text-white leading-tight mt-0.5">
                  {hud.npcDialogue.shopItemLabel}
                </div>
                <div className="text-[10px] font-mono-num text-[#4ADE80] mt-1">
                  Preço: {hud.npcDialogue.shopPriceBcoins} B-Coins
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Center Crosshair */}
      {hud.phase === 'combat' && (() => {
        const spreadPx = Math.max(4, Math.min(26, hud.crosshairSpread));
        return (
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10">
            {hud.isADS && WEAPONS[hud.inventory[hud.activeSlot]?.specId ?? '']?.category === 'sniper' ? (
              <div className="w-40 h-40 rounded-full border-2 border-[#00E5FF] flex items-center justify-center">
                <div className="w-full h-px bg-[#00E5FF]/50" />
                <div className="h-full w-px bg-[#00E5FF]/50 absolute" />
                <div className="w-2 h-2 rounded-full bg-[#FF3366]" />
              </div>
            ) : (
              <div className="relative w-12 h-12 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-[#FFE600] border border-[#090D16]" />
                <div
                  className="absolute w-0.5 h-2 bg-white shadow-[0_0_2px_#090D16]"
                  style={{ transform: `translateY(-${spreadPx}px)` }}
                />
                <div
                  className="absolute w-0.5 h-2 bg-white shadow-[0_0_2px_#090D16]"
                  style={{ transform: `translateY(${spreadPx}px)` }}
                />
                <div
                  className="absolute h-0.5 w-2 bg-white shadow-[0_0_2px_#090D16]"
                  style={{ transform: `translateX(-${spreadPx}px)` }}
                />
                <div
                  className="absolute h-0.5 w-2 bg-white shadow-[0_0_2px_#090D16]"
                  style={{ transform: `translateX(${spreadPx}px)` }}
                />
              </div>
            )}

            {showHitmarker && (
              <div
                className={`absolute inset-0 flex items-center justify-center font-display text-xl font-black comic-text-stroke ${
                  showCrit ? 'text-[#FFE600] scale-125' : 'text-[#FF3366]'
                }`}
              >
                ✕
              </div>
            )}
          </div>
        );
      })()}

      {/* Floating Damage Popups */}
      {popups.map((p) => (
        <div
          key={p.id}
          className={`fixed z-20 font-display font-black italic text-xl pointer-events-none comic-text-stroke ${
            p.isCrit ? 'text-[#FFE600] text-2xl' : p.isShield ? 'text-[#00E5FF]' : 'text-white'
          }`}
          style={{ left: p.screenX, top: p.screenY, transform: 'translate(-50%, -100%)' }}
        >
          {p.value}
        </div>
      ))}

      {/* Center Damage Banner + Elimination Banner + Pickup Notice */}
      {hud.lastDamageNote && now - hud.lastDamageNote.at < 1500 && (
        <div className="fixed left-1/2 top-[39%] -translate-x-1/2 z-20 pointer-events-none px-4 py-1 rounded-full bg-[#091224]/92 border-2 border-[#FFE600] shadow-lg">
          <span className="inline-block font-hud text-sm sm:text-base font-black text-[#FFE600] hud-text-shadow whitespace-nowrap">
            Você deu {hud.lastDamageNote.amount} de dano
          </span>
        </div>
      )}

      {hud.elimBanner && now - hud.elimBanner.at < 2800 && (
        <div className="fixed left-1/2 top-[27%] -translate-x-1/2 z-30 pointer-events-none px-6 py-2 rounded-2xl bg-gradient-to-r from-[#FFE600] via-[#FFC400] to-[#FF9500] text-[#090D16] border-2 border-white/80 shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
          <span className="inline-block font-hud text-lg sm:text-2xl font-black uppercase tracking-wide whitespace-nowrap">
            ELIMINOU {hud.elimBanner.victim.toUpperCase()}! +{hud.elimBanner.xp} XP
          </span>
        </div>
      )}

      {hud.pickupNotice && now - hud.pickupNotice.at < 2200 && (
        <div
          className="fixed left-1/2 bottom-36 -translate-x-1/2 z-20 pointer-events-none px-4 py-1 rounded-full bg-[#091224]/95 border-2 shadow-lg"
          style={{ borderColor: RARITY_COLORS[hud.pickupNotice.rarity].hex }}
        >
          <span
            className="inline-block font-hud text-xs sm:text-sm font-black tracking-wide hud-text-shadow whitespace-nowrap"
            style={{ color: RARITY_COLORS[hud.pickupNotice.rarity].hex }}
          >
            + {hud.pickupNotice.label}
          </span>
        </div>
      )}

      {/* Team Rumble Respawn Countdown Banner */}
      {hud.teamRumble && hud.teamRumble.respawningIn > 0 && (
        <div className="fixed inset-x-0 top-[34%] z-30 flex justify-center pointer-events-none">
          <div className="px-6 py-3 rounded-2xl bg-[#091224]/95 border-2 border-[#00E5FF] shadow-2xl text-center">
            <div className="font-hud text-lg sm:text-2xl font-black text-[#FFE600] fn-text-outline">
              RENASCENDO EM {Math.ceil(hud.teamRumble.respawningIn)}s...
            </div>
            <div className="text-xs text-slate-200">
              Seu inventário e munição serão preservados!
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MOBILE TOUCH CONTROLS — LEFT THUMB FORTNITE PAD
         ===================================================================== */}
      {hud.phase !== 'ended' && (
        <div className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-30 flex flex-col items-start gap-2 pointer-events-auto">
          {hud.phase === 'combat' && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div style={getMobilePlacementStyle('sprint')}>
                <button
                  onClick={() => {
                    setSprintLocked((s) => !s);
                    onTouchSprint();
                  }}
                  className={`fn-btn px-2.5 sm:px-4 py-1 sm:py-2 min-h-[34px] sm:min-h-[46px] rounded-2xl hud-btn-fn text-[11px] sm:text-sm font-hud font-black tracking-wide flex items-center gap-1 cursor-pointer fn-text-outline ${
                    sprintLocked
                      ? 'bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white'
                      : 'bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-white'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5 sm:w-4 sm:h-4 hud-icon-shadow" />
                  <span>CORRER</span>
                </button>
              </div>

              <div style={getMobilePlacementStyle('crouch')}>
                <button
                  onClick={onTouchCrouch}
                  className="fn-btn px-2.5 sm:px-4 py-1 sm:py-2 min-h-[34px] sm:min-h-[46px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-[11px] sm:text-sm font-hud font-black tracking-wide text-white cursor-pointer fn-text-outline"
                >
                  <span>AGACHAR</span>
                </button>
              </div>
            </div>
          )}

          {/* Virtual Joystick */}
          {hud.phase !== 'bus' && (
            <div style={getMobilePlacementStyle('joystick')}>
              <div
                ref={joyRef}
                onPointerDown={handleJoyDown}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyUp}
                onPointerCancel={handleJoyUp}
                className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 [@media(max-height:480px)]:w-20 [@media(max-height:480px)]:h-20 rounded-full bg-[#0D1A33]/82 border-2 border-white/25 shadow-[0_8px_22px_rgba(0,0,0,0.65)] flex items-center justify-center relative touch-none"
              >
                <div className="absolute inset-2 rounded-full border border-dashed border-[#38BDF8]/50 pointer-events-none" />
                <div
                  className="w-10 h-10 sm:w-12 sm:h-12 [@media(max-height:480px)]:w-8 [@media(max-height:480px)]:h-8 rounded-full bg-gradient-to-b from-[#FFE600] to-[#FF9E00] border-2 border-white/80 shadow-[0_4px_12px_rgba(0,0,0,0.65)] pointer-events-none"
                  style={{
                    transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MOBILE TOUCH CONTROLS — RIGHT THUMB FORTNITE ACTION CLUSTER
         ===================================================================== */}
      {hud.phase === 'bus' && (
        <div className="fixed bottom-8 right-5 z-30 pointer-events-auto">
          <button
            onClick={onTouchJumpOrGlider}
            className="fn-btn px-7 py-4 min-h-[60px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] via-[#FFC400] to-[#FF8C00] text-white fn-text-outline font-hud text-xl font-black uppercase tracking-wide flex items-center gap-2.5 cursor-pointer"
          >
            <ArrowUp className="w-6 h-6 hud-icon-shadow" />
            <span>PULAR DO ÔNIBUS</span>
          </button>
        </div>
      )}

      {hud.phase === 'skydive' && (
        <div className="fixed bottom-8 right-5 z-30 pointer-events-auto">
          <button
            onClick={onTouchJumpOrGlider}
            className="fn-btn px-6 py-4 min-h-[56px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white font-hud text-lg font-black uppercase tracking-wide flex items-center gap-2 cursor-pointer fn-text-outline"
          >
            <Wind className="w-5 h-5 hud-icon-shadow" />
            <span>
              {hud.gliderOpen ? 'FECHAR PLANADOR' : 'ABRIR PLANADOR'}
            </span>
          </button>
        </div>
      )}

      {hud.phase === 'combat' && (
        <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 flex flex-col items-end gap-2 pointer-events-auto">
          {hud.canReviveAlly && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onSetReviveHeld(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onSetReviveHeld(false);
              }}
              onPointerCancel={() => onSetReviveHeld(false)}
              onPointerLeave={() => onSetReviveHeld(false)}
              className="fn-btn px-4 py-2.5 min-h-[44px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#38EF7D] to-[#16A34A] text-white fn-text-outline font-hud font-black text-xs sm:text-sm tracking-wide flex items-center gap-2 cursor-pointer touch-none"
            >
              <Heart className="w-4 h-4 hud-icon-shadow" />
              <span>REVIVER {hud.canReviveAlly.toUpperCase()} [E]</span>
            </button>
          )}

          {hud.interactPrompt && (
            <div style={getMobilePlacementStyle('interact')}>
              <button
                onClick={onTouchInteract}
                className="fn-btn px-4 py-2 min-h-[42px] sm:min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white fn-text-outline font-hud font-black text-xs sm:text-sm tracking-wide flex items-center gap-2 cursor-pointer"
              >
                <PackageOpen className="w-4 h-4 hud-icon-shadow" />
                <span>{hud.interactPrompt.toUpperCase()}</span>
              </button>
            </div>
          )}

          {hud.buildEnabled && hud.buildMode && (
            <div className="flex items-center gap-1.5 hud-panel-fn rounded-2xl p-1.5">
              {(
                [
                  ['wall', 'Parede'],
                  ['floor', 'Piso'],
                  ['ramp', 'Rampa'],
                  ['roof', 'Cone'],
                ] as Array<[BuildPieceType, string]>
              ).map(([piece, label]) => (
                <button
                  key={piece}
                  onClick={() => onSelectBuildPiece(piece)}
                  className={`fn-btn px-3 py-2 min-h-[40px] rounded-xl text-xs font-hud font-black tracking-wide cursor-pointer border-2 fn-text-outline ${
                    hud.selectedBuildPiece === piece
                      ? 'bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white border-white/75 shadow-md'
                      : 'bg-slate-800/90 text-slate-200 border-white/15'
                  }`}
                >
                  <span>{label}</span>
                </button>
              ))}
              <button
                onClick={onTouchRotateBuild}
                className="fn-btn p-2 min-h-[40px] min-w-[40px] rounded-xl bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white hud-btn-fn flex items-center justify-center cursor-pointer"
                title="Girar peça"
              >
                <RotateCw className="w-4 h-4 hud-icon-shadow" />
              </button>
            </div>
          )}

          {hud.inVehicle ? (
            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={onHonkVehicle}
                    className="fn-btn px-3 h-11 rounded-xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-[#FFE600] fn-text-outline !text-[#FFE600] flex items-center gap-1 cursor-pointer font-hud text-xs font-black tracking-wide"
                    title="Buzina [H]"
                  >
                    <Volume2 className="w-4 h-4 hud-icon-shadow" />
                    BUZINA
                  </button>
                  <button
                    onClick={onToggleHeadlights}
                    className={`fn-btn px-3 h-11 rounded-xl hud-btn-fn flex items-center gap-1 cursor-pointer font-hud text-xs font-black tracking-wide fn-text-outline ${
                      hud.headlightsOn
                        ? 'bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white'
                        : 'bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-white'
                    }`}
                    title="Farol [L]"
                  >
                    <Lightbulb className="w-4 h-4 hud-icon-shadow" />
                    FAROL
                  </button>
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSetDriftHeld(true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      onSetDriftHeld(false);
                    }}
                    onPointerCancel={() => onSetDriftHeld(false)}
                    onPointerLeave={() => onSetDriftHeld(false)}
                    className={`fn-btn px-3 h-11 rounded-xl hud-btn-fn font-hud text-xs font-black tracking-wide cursor-pointer touch-none fn-text-outline ${
                      hud.drifting
                        ? 'bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white'
                        : 'bg-gradient-to-b from-[#1D3560] to-[#0D1A33] !text-[#38BDF8]'
                    }`}
                    title="Drift [Espaço]"
                  >
                    DRIFT
                  </button>
                </div>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onVehicleThrottle(-1);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onVehicleThrottle(0);
                  }}
                  onPointerCancel={() => onVehicleThrottle(0)}
                  onPointerLeave={() => onVehicleThrottle(0)}
                  className="fn-btn h-14 px-5 rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] active:from-[#FF416C] active:to-[#E11D48] text-white font-hud font-black text-sm tracking-wide cursor-pointer touch-none fn-text-outline"
                >
                  FREAR / RÉ
                </button>
              </div>

              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onVehicleThrottle(1);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onVehicleThrottle(0);
                }}
                onPointerCancel={() => onVehicleThrottle(0)}
                onPointerLeave={() => onVehicleThrottle(0)}
                className="fn-btn w-22 h-22 rounded-full hud-btn-fn bg-gradient-to-b from-[#38EF7D] to-[#16A34A] active:from-[#FFE600] active:to-[#FF9E00] text-white fn-text-outline font-hud font-black text-sm tracking-wide flex flex-col items-center justify-center cursor-pointer touch-none"
              >
                <Car className="w-7 h-7 mb-0.5 hud-icon-shadow" />
                ACELERAR
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-1.5 sm:gap-2.5">
              <div className="flex flex-col gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={onTouchEmote}
                    className="fn-btn w-9 h-9 sm:w-11 sm:h-11 rounded-full hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-[#FFE600] flex items-center justify-center cursor-pointer"
                    title="Roda de Emotes [B]"
                  >
                    <Sparkles className="w-4 h-4 hud-icon-shadow" />
                  </button>
                  <div style={getMobilePlacementStyle('reload')}>
                    <button
                      onClick={onTouchReload}
                      className="fn-btn w-9 h-9 sm:w-11 sm:h-11 rounded-full hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-white flex items-center justify-center cursor-pointer font-hud text-xs sm:text-sm font-black fn-text-outline"
                      title="Recarregar"
                    >
                      R
                    </button>
                  </div>
                  <div style={getMobilePlacementStyle('ads')}>
                    <button
                      onClick={onTouchAds}
                      className={`fn-btn w-10 h-10 sm:w-12 sm:h-12 rounded-full hud-btn-fn flex items-center justify-center cursor-pointer ${
                        hud.isADS
                          ? 'bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white'
                          : 'bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-white'
                      }`}
                      title="Mirar"
                    >
                      <Crosshair className="w-4 h-4 sm:w-5 sm:h-5 hud-icon-shadow" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1 sm:gap-2 justify-end">
                  {hud.buildEnabled && (
                    <div style={getMobilePlacementStyle('build')}>
                      <button
                        onClick={onTouchBuildToggle}
                        className={`fn-btn w-10 h-10 sm:w-13 sm:h-13 rounded-2xl hud-btn-fn flex flex-col items-center justify-center cursor-pointer ${
                          hud.buildMode
                            ? 'bg-gradient-to-b from-[#00E5FF] to-[#0284C7] text-white'
                            : 'bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-white'
                        }`}
                        title="Construir"
                      >
                        <Hammer className="w-4 h-4 sm:w-5 sm:h-5 hud-icon-shadow" />
                      </button>
                    </div>
                  )}

                  <div style={getMobilePlacementStyle('jump')}>
                    <button
                      onClick={onTouchJumpOrGlider}
                      className="fn-btn w-11 h-11 sm:w-14 sm:h-14 rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-[#FFE600] flex items-center justify-center cursor-pointer"
                      title="Pular"
                    >
                      <ArrowUp className="w-5 h-5 sm:w-6 sm:h-6 hud-icon-shadow" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary Giant Fortnite Shoot / Build / Swing Button */}
              <div style={getMobilePlacementStyle('fire')}>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onTouchFire(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onTouchFire(false);
                  }}
                  onPointerCancel={() => onTouchFire(false)}
                  onPointerLeave={() => onTouchFire(false)}
                  className="fn-btn w-16 h-16 sm:w-20 sm:h-20 [@media(max-height:480px)]:w-14 [@media(max-height:480px)]:h-14 rounded-full hud-btn-fn bg-gradient-to-b from-[#FF416C] to-[#FF4B2B] active:from-[#FFE600] active:to-[#FF9E00] text-white font-hud font-black text-[11px] sm:text-sm tracking-wide flex flex-col items-center justify-center cursor-pointer touch-none fn-text-outline"
                >
                  <Crosshair className="w-5 h-5 sm:w-7 sm:h-7 mb-0.5 hud-icon-shadow" />
                  {hud.buildMode ? 'CRIAR' : hud.activeSlot === -1 ? 'BATER' : 'ATIRAR'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          BOTTOM-CENTER: FORTNITE HP/SHIELD + ROUNDED HOTBAR
         ===================================================================== */}
      {hud.phase === 'combat' && (
        <div className="fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 sm:gap-1.5 pointer-events-auto max-w-[92vw]">
          {hud.inVehicle && hud.vehicleName && (
            <div className="hud-panel-fn rounded-full px-4 py-1.5 flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 font-hud font-black text-[#FFE600] hud-text-shadow">
                <Car className="w-4 h-4 hud-icon-shadow" />
                <span>{hud.vehicleName.toUpperCase()}</span>
              </div>
              <div className="font-mono-num font-black text-[#38BDF8] hud-text-shadow">
                {hud.vehicleSpeedKmh} KM/H
              </div>
              {hud.drifting && (
                <div className="px-2 py-0.5 rounded-full bg-[#FFE600] text-[#090D16] font-hud text-[11px] font-black">
                  DRIFT!
                </div>
              )}
              <div className="flex items-center gap-1.5 w-24">
                <div className="flex-1 h-2.5 rounded-full bg-[#090D16] border border-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFE600] to-[#FF9500]"
                    style={{
                      width: `${hud.vehicleMaxHp > 0 ? Math.round((hud.vehicleHp / hud.vehicleMaxHp) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-black text-white">{hud.vehicleHp}</span>
              </div>
            </div>
          )}

          {(hud.isReloading || hud.isUsingHeal) && (
            <div className="w-48 hud-panel-fn rounded-2xl p-2">
              <div className="text-xs font-hud font-black tracking-wide text-[#FFE600] text-center mb-1 hud-text-shadow">
                {hud.isReloading ? 'RECARREGANDO...' : 'APLICANDO CURA...'}
              </div>
              <div className="h-2.5 rounded-full bg-[#090D16] border border-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00C6FF] to-[#0072FF]"
                  style={{ width: `${Math.round((hud.isReloading ? hud.reloadProgress : hud.healProgress) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {(hud.isSliding || hud.isSwimming) && (
            <div className="bg-[#0B1528]/92 border-2 border-[#00E5FF] rounded-full px-3.5 py-0.5 text-xs font-hud font-black text-[#38BDF8] flex items-center gap-1 shadow-md">
              {hud.isSwimming && <Waves className="w-3.5 h-3.5 hud-icon-shadow" />}
              <span>{hud.isSliding ? 'DESLIZANDO' : 'NADANDO'}</span>
            </div>
          )}

          {/* Rounded HP + Shield + Stamina + Materials Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 [@media(max-height:480px)]:gap-1 [@media(max-height:480px)]:max-w-[330px] hud-panel-fn rounded-2xl px-3.5 py-2 [@media(max-height:480px)]:px-2 [@media(max-height:480px)]:py-1">
            <div className="flex items-center gap-1 w-24 sm:w-28 [@media(max-height:480px)]:w-16">
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] shrink-0 hud-icon-shadow" />
              <div className="flex-1 h-4 [@media(max-height:480px)]:h-2.5 rounded-full bg-[#060D1A] border border-white/25 overflow-hidden relative shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#0072FF] transition-all duration-150"
                  style={{ width: `${hud.shield}%` }}
                />
                <div className="absolute inset-x-0 top-0 h-1.5 bg-white/30 rounded-full" />
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-black text-[#38BDF8] fn-text-outline !text-[#38BDF8]">
                {hud.shield}
              </span>
            </div>

            <div className="flex items-center gap-1 w-24 sm:w-28 [@media(max-height:480px)]:w-16">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4ADE80] shrink-0 hud-icon-shadow" />
              <div className="flex-1 h-4 [@media(max-height:480px)]:h-2.5 rounded-full bg-[#060D1A] border border-white/25 overflow-hidden relative shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38EF7D] to-[#16A34A] transition-all duration-150"
                  style={{ width: `${hud.hp}%` }}
                />
                <div className="absolute inset-x-0 top-0 h-1.5 bg-white/30 rounded-full" />
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-black text-[#4ADE80] fn-text-outline !text-[#4ADE80]">
                {hud.hp}
              </span>
            </div>

            <div className="flex items-center gap-1 w-20 sm:w-24 [@media(max-height:480px)]:w-12" title="Energia (Sprint)">
              <Footprints className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFE600] shrink-0 hud-icon-shadow" />
              <div className="flex-1 h-3 [@media(max-height:480px)]:h-2 rounded-full bg-[#060D1A] border border-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FFE600] to-[#FF8C00] transition-all duration-150"
                  style={{
                    width: `${hud.maxStamina > 0 ? Math.round((hud.stamina / hud.maxStamina) * 100) : 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1 text-[11px] [@media(max-height:480px)]:text-[10px]">
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#060D1A]/90 border border-[#FFE600]/65 font-mono-num font-black text-[#FFE600]">
                MUN: {hud.ammoReserve}
              </span>
              {hud.buildEnabled &&
                (['wood', 'stone', 'metal'] as MaterialType[]).map((mat) => (
                  <button
                    key={mat}
                    onClick={onCycleMaterial}
                    className={`fn-btn px-1.5 sm:px-2 py-0.5 rounded-full flex items-center gap-1 font-mono-num font-black cursor-pointer border fn-text-outline ${
                      hud.selectedMaterial === mat
                        ? 'bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white border-white/80'
                        : 'bg-[#060D1A]/80 text-white border-white/20 hover:border-[#38BDF8]'
                    }`}
                  >
                    <MaterialSvgIcon mat={mat} className="w-3 h-3 hud-icon-shadow" />
                    {hud.materials[mat]}
                  </button>
                ))}
            </div>
          </div>

          {/* 5 Large Spaced Rounded Inventory Slots + Pickaxe [F] */}
          <div className="flex items-end gap-2 sm:gap-3 md:gap-[20px] [@media(max-height:480px)]:gap-1">
            {hud.inventory.map((slot, idx) => {
              const spec = slot ? WEAPONS[slot.specId] : null;
              const isPickaxeFallback = idx === 4 && !spec;
              const active =
                !hud.buildMode &&
                (hud.activeSlot === idx || (isPickaxeFallback && hud.activeSlot === -1));
              const r = spec ? RARITY_COLORS[spec.rarity] : null;
              const justPicked =
                hud.lastPickupSlot === idx && now - (hud.lastPickupAt ?? 0) < 900;
              const slotFallbackNames = [
                'Arma Principal',
                'Arma Secundária',
                'Cura',
                'Escudo',
                'Material / Picareta',
              ];
              const totalMats = hud.materials.wood + hud.materials.stone + hud.materials.metal;

              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center gap-1 transition-transform duration-200 ${
                    justPicked ? '-translate-y-2 scale-110' : active ? '-translate-y-1.5' : ''
                  }`}
                >
                  <button
                    onClick={() => onSelectSlot(isPickaxeFallback ? -1 : idx)}
                    className={`fn-btn w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 [@media(max-height:480px)]:w-11 [@media(max-height:480px)]:h-11 rounded-2xl border-2 px-1.5 py-1 flex flex-col justify-between text-left cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.65)] ${
                      active
                        ? 'bg-gradient-to-b from-[#FFE600] to-[#FFAA00] text-white border-white'
                        : 'bg-gradient-to-b from-[#162747]/95 to-[#0B1528]/95 text-white border-white/20 hover:border-[#38BDF8]'
                    } ${justPicked ? 'ring-2 ring-[#4ADE80]' : ''}`}
                    style={{
                      borderBottomColor: r ? r.hex : active ? '#FFFFFF' : 'rgba(255,255,255,0.25)',
                      borderBottomWidth: r ? '5px' : '2px',
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-num font-black w-full">
                      <span className={active ? 'text-white fn-text-outline' : 'text-[#38BDF8]'}>
                        {isPickaxeFallback ? 'F/5' : idx + 1}
                      </span>
                      {slot && spec ? (
                        <span
                          className={`px-1.5 rounded-md text-[10px] ${
                            active ? 'bg-[#090D16] text-[#FFE600]' : 'bg-[#060D1A]/90 text-[#FFE600]'
                          }`}
                        >
                          {spec.isHeal
                            ? `x${slot.count} (+${spec.healShield || spec.healHp})`
                            : spec.category === 'melee'
                              ? '∞'
                              : `${slot.ammoInMag}`}
                        </span>
                      ) : isPickaxeFallback ? (
                        <span className="px-1.5 rounded-md text-[10px] bg-[#060D1A]/90 text-[#4ADE80]">
                          {totalMats}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-center flex-1 w-full">
                      {spec ? (
                        <WeaponSilhouette
                          kind={spec.category}
                          specId={spec.id}
                          color={active ? '#090D16' : r?.hex ?? '#FFFFFF'}
                          className="w-12 h-8 hud-icon-shadow"
                        />
                      ) : isPickaxeFallback ? (
                        <WeaponSilhouette
                          kind="pickaxe"
                          color={active ? '#090D16' : '#38BDF8'}
                          className="w-11 h-8 hud-icon-shadow"
                        />
                      ) : (
                        <span className="text-xs font-hud font-bold tracking-wider text-slate-400">VAZIO</span>
                      )}
                    </div>
                  </button>
                  <span className="max-w-[64px] sm:max-w-[78px] md:max-w-[92px] truncate px-2 py-0.5 bg-[#091224]/92 border border-white/15 rounded-full text-[9px] sm:text-[10px] font-hud font-black tracking-wide text-center fn-text-outline [@media(max-height:480px)]:hidden"
                    style={{ color: r ? r.hex : active ? '#FFE600' : '#E2E8F0' }}
                  >
                    {spec ? spec.name : slotFallbackNames[idx]}
                  </span>
                </div>
              );
            })}

            {hud.inventory[4] !== null && (
              <div
                className={`flex flex-col items-center gap-1 transition-transform duration-200 ${
                  !hud.buildMode && hud.activeSlot === -1 ? '-translate-y-1.5' : ''
                }`}
              >
                <button
                  onClick={() => onSelectSlot(-1)}
                  className={`fn-btn w-12 h-12 sm:w-16 sm:h-16 md:w-16 md:h-20 [@media(max-height:480px)]:w-12 [@media(max-height:480px)]:h-12 rounded-2xl border-2 flex items-center justify-center cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.65)] ${
                    !hud.buildMode && hud.activeSlot === -1
                      ? 'bg-gradient-to-b from-[#FFE600] to-[#FFAA00] text-white border-white'
                      : 'bg-gradient-to-b from-[#162747]/95 to-[#0B1528]/95 text-white border-white/20 hover:border-[#38BDF8]'
                  }`}
                  title="Picareta [F]"
                >
                  <WeaponSilhouette
                    kind="pickaxe"
                    color={!hud.buildMode && hud.activeSlot === -1 ? '#090D16' : '#38BDF8'}
                    className="w-8 h-7 sm:w-9 sm:h-8 hud-icon-shadow"
                  />
                </button>
                <span className="px-2 py-0.5 bg-[#091224]/92 border border-white/15 rounded-full text-[10px] font-hud font-black text-[#38BDF8] fn-text-outline !text-[#38BDF8] [@media(max-height:480px)]:hidden">
                  Picareta [F]
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tactical Map Fullscreen [M] */}
      {mapOpen && (
        <TacticalMap
          hud={hud}
          fullscreen={true}
          onPingMap={onPingMap}
          onClose={onCloseMap}
        />
      )}

      {/* Squad Voice Callout Wheel [G] */}
      {voiceWheelOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D1A]/80 pointer-events-auto p-4">
          <div className="hud-panel-fn rounded-3xl p-5 w-full max-w-md">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-hud text-xl font-black uppercase tracking-wide text-white flex items-center gap-2 hud-text-shadow">
                <Radio className="w-5 h-5 text-[#38BDF8] hud-icon-shadow" />
                RÁDIO DO ESQUADRÃO
              </h3>
              <button
                onClick={onCloseVoiceWheel}
                className="fn-btn px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white text-xs font-hud font-black hud-btn-fn fn-text-outline cursor-pointer"
              >
                FECHAR
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {CALLOUTS.map((text) => (
                <button
                  key={text}
                  onClick={() => {
                    onSendCallout(text);
                    onCloseVoiceWheel();
                  }}
                  className="fn-btn text-left px-4 py-3 min-h-[44px] rounded-xl border border-white/15 bg-[#0B1528]/90 hover:bg-gradient-to-r hover:from-[#FFE600] hover:to-[#FFAA00] text-sm font-hud font-bold tracking-wide text-white fn-text-outline cursor-pointer"
                >
                  <span>{text}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Circular Radial Emote Wheel [B] (Up to 8 unlocked emotes) */}
      {emoteWheelOpen && (
        <div
          onClick={() => onCloseEmoteWheel?.()}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D1A]/80 pointer-events-auto p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-[310px] h-[310px] sm:w-[370px] sm:h-[370px] flex items-center justify-center"
          >
            {/* Outer radial wheel plate */}
            <div className="absolute inset-4 rounded-full bg-[#0D1A33]/95 border-[4px] border-[#FFE600] shadow-[0_0_40px_rgba(0,229,255,0.28)]" />
            <div className="absolute inset-12 rounded-full border-2 border-dashed border-[#38BDF8]/40 pointer-events-none" />

            {/* Central hub */}
            <div className="relative z-20 w-28 h-28 rounded-full bg-[#091224] border-[3px] border-[#38BDF8] flex flex-col items-center justify-center text-center p-2 shadow-xl">
              <Sparkles className="w-5 h-5 text-[#FFE600] mb-0.5 hud-icon-shadow" />
              <span className="font-hud text-xs font-black text-white leading-tight hud-text-shadow">
                RODA DE EMOTES
              </span>
              <button
                onClick={() => onCloseEmoteWheel?.()}
                className="mt-1.5 px-3 py-0.5 rounded-full bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white font-hud text-[11px] font-black border border-white/40 cursor-pointer"
              >
                FECHAR [B]
              </button>
            </div>

            {/* Up to 8 radial slots */}
            {unlockedEmotes.slice(0, 8).map((em, idx, arr) => {
              const total = Math.max(1, arr.length);
              const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
              const radiusPct = 39;
              const leftPct = 50 + Math.cos(angle) * radiusPct;
              const topPct = 50 + Math.sin(angle) * radiusPct;
              const rColor = RARITY_COLORS[em.rarity];

              return (
                <button
                  key={em.id}
                  onClick={() => {
                    onSelectEmote?.(em.emoteAnim ?? 'dance');
                    onCloseEmoteWheel?.();
                  }}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    borderColor: rColor.hex,
                  }}
                  className="absolute z-30 -translate-x-1/2 -translate-y-1/2 w-20 sm:w-24 px-2 py-2 rounded-2xl bg-[#091224] hover:bg-gradient-to-b hover:from-[#FFE600] hover:to-[#FFAA00] hover:text-[#090D16] text-white border-2 shadow-lg flex flex-col items-center justify-center text-center cursor-pointer transition-transform hover:scale-105"
                >
                  <Sparkles className="w-4 h-4 mb-0.5 text-[#FFE600] hud-icon-shadow" />
                  <span className="font-hud text-[11px] sm:text-xs font-black leading-tight line-clamp-2">
                    {em.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-Match Victory / Elimination Fortnite Poster */}
      {summary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060D1A]/90 pointer-events-auto p-4 sm:p-6">
          <div className="hud-panel-fn rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center">
            <div className="flex justify-center mb-3">
              {summary.victory ? (
                <div className="p-4 rounded-2xl bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-[#090D16] hud-btn-fn">
                  <Trophy className="w-12 h-12 hud-icon-shadow" />
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-gradient-to-b from-[#FF416C] to-[#E11D48] text-white hud-btn-fn">
                  <ComicSkullSvg className="w-12 h-12 hud-icon-shadow" />
                </div>
              )}
            </div>
            <h2 className="font-hud text-3xl sm:text-5xl font-black uppercase tracking-wide text-white fn-text-outline mb-1">
              {summary.teamRumbleResult
                ? summary.teamRumbleResult.winnerTeam === 'blue'
                  ? 'VITÓRIA DA EQUIPE AZUL!'
                  : summary.teamRumbleResult.winnerTeam === 'red'
                    ? 'VITÓRIA DA EQUIPE VERMELHA!'
                    : 'EMPATE NO TUMULTO!'
                : summary.victory
                  ? 'VITÓRIA ROYALE!'
                  : `ELIMINADO · #${summary.placement} / ${summary.totalPlayers}`}
            </h2>
            <p className="text-sm text-sky-100/90 mb-6">
              {summary.teamRumbleResult
                ? `Placar Final: Azul ${summary.teamRumbleResult.blueScore} × ${summary.teamRumbleResult.redScore} Vermelho`
                : summary.victory
                  ? 'Você dominou a Ilha Royale contra 99 oponentes!'
                  : 'Boa tentativa! Seus B-Coins e XP foram salvos.'}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6 text-left">
              <div className="p-3 rounded-2xl bg-[#091224]/90 border border-white/15">
                <div className="text-xs font-hud font-bold tracking-wide text-[#38BDF8]">Eliminações</div>
                <div className="font-mono-num text-xl font-black text-white fn-text-outline">{summary.eliminations}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#091224]/90 border border-white/15">
                <div className="text-xs font-hud font-bold tracking-wide text-[#FF4D6D]">Dano Causado</div>
                <div className="font-mono-num text-xl font-black text-white fn-text-outline">{summary.damageDealt}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#091224]/90 border border-white/15">
                <div className="text-xs font-hud font-bold tracking-wide text-[#4ADE80]">Estruturas</div>
                <div className="font-mono-num text-xl font-black text-white fn-text-outline">{summary.structuresBuilt}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#091224]/90 border border-white/15">
                <div className="text-xs font-hud font-bold tracking-wide text-[#FFE600]">Recompensas</div>
                <div className="font-mono-num text-sm font-black text-[#FFE600] fn-text-outline !text-[#FFE600]">
                  +{summary.bcoinsEarned} B-Coins · +{summary.xpEarned} XP
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={onExitToLobby}
                className="fn-btn px-5 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#1D3560] to-[#0D1A33] text-sm font-hud font-black tracking-wide text-white fn-text-outline cursor-pointer"
              >
                <span>VOLTAR AO LOBBY</span>
              </button>
              <button
                onClick={onPlayAgain}
                className="fn-btn px-6 py-3 min-h-[48px] rounded-2xl hud-btn-fn bg-gradient-to-b from-[#FFE600] to-[#FF9500] text-white fn-text-outline text-sm font-hud font-black tracking-wide flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 hud-icon-shadow" />
                <span>JOGAR NOVAMENTE</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
