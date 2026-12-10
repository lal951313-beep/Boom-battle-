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
  MatchHudState,
  MatchSummary,
  MaterialType,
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
}

const CALLOUTS = [
  'Inimigo à vista!',
  'Vamos para a Zona Segura!',
  'Preciso de escudo!',
  'Construindo cobertura!',
  'Pousando no Vale Central!',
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
}) => {
  const now = performance.now();
  const showHitmarker = now - hud.hitMarkerAt < 180;
  const showCrit = now - hud.critMarkerAt < 220;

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
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden touch-none">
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
                className="px-2.5 py-1 bg-[#090D16]/90 -skew-x-6 comic-plate-sm flex items-center gap-1.5 whitespace-nowrap"
                style={{ borderColor: pm.themeColor }}
              >
                <span
                  className="w-2.5 h-2.5 rotate-45 shrink-0 inline-block skew-x-6"
                  style={{ backgroundColor: pm.themeColor }}
                />
                <span className="skew-x-6 font-display text-[11px] sm:text-xs font-black text-white tracking-wide">
                  {pm.name}
                </span>
                <span className="skew-x-6 font-mono-num text-[10px] font-bold text-[#FFE600]">
                  {pm.distance}m
                </span>
              </div>
              <div
                className="w-0.5 h-4"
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
                  <div className="mb-0.5 px-2 py-0.5 bg-[#FF3366] text-white border border-[#090D16] font-display text-[10px] font-black whitespace-nowrap">
                    CAÍDO! Segure [E]
                  </div>
                )}
                <div
                  className={`font-display text-xs sm:text-sm font-black comic-text-stroke whitespace-nowrap flex items-center gap-1 ${
                    m.isAlly ? 'text-[#38BDF8]' : 'text-[#FF3366]'
                  }`}
                >
                  <span>{m.name}</span>
                  <span className="font-mono-num text-[10px] text-[#FFE600]">{m.distance}m</span>
                </div>
                <div className="w-16 grid grid-cols-2 gap-0.5 mt-0.5">
                  <div className="h-1.5 bg-[#090D16] border border-[#090D16] overflow-hidden">
                    <div className="h-full bg-[#2EE56B]" style={{ width: `${Math.max(0, m.hp)}%` }} />
                  </div>
                  <div className="h-1.5 bg-[#090D16] border border-[#090D16] overflow-hidden">
                    <div className="h-full bg-[#1E90FF]" style={{ width: `${Math.max(0, m.shield)}%` }} />
                  </div>
                </div>
                {m.isDowned && m.reviveProgress > 0 && (
                  <div className="w-16 h-1.5 bg-[#090D16] border border-[#FFE600] mt-0.5 overflow-hidden">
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
                className={`w-6 h-6 rounded-full border-2 border-[#090D16] flex items-center justify-center ${
                  m.isDowned ? 'bg-[#FF3366] text-white' : 'bg-[#00E5FF] text-[#090D16]'
                }`}
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </div>
              <span className="px-1.5 py-0.5 bg-[#090D16]/90 text-[9px] font-display font-black text-[#38BDF8] whitespace-nowrap mt-0.5">
                {m.name} · {m.distance}m
              </span>
            </div>
          );
        })}

      {/* =====================================================================
          TOP-LEFT: ARCADE COMIC SQUAD & VOICE RADIO
         ===================================================================== */}
      <div className="fixed top-2.5 left-2.5 z-20 flex flex-col gap-2 max-w-[195px] sm:max-w-[240px]">
        <div className="boom-metal-bg comic-plate -skew-x-6 px-2.5 py-1.5 flex items-center justify-between gap-2 pointer-events-auto">
          <div className="skew-x-6 flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 flex items-center justify-center border-2 border-[#090D16] shrink-0 ${
                voiceStatus.speaking
                  ? 'bg-[#2EE56B] text-[#090D16]'
                  : voiceStatus.active
                    ? 'bg-[#00E5FF] text-[#090D16]'
                    : 'bg-slate-800 text-slate-300'
              }`}
            >
              {voiceStatus.active ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div
                className={`font-display font-black italic text-xs truncate ${
                  hud.isDev ? 'text-[#FFE600]' : 'text-white'
                }`}
              >
                {hud.isDev ? `👑 ${hud.playerName || 'Paulo_BOOM'} [DEV]` : (hud.playerName || 'VOCÊ')}
              </div>
              <div className="text-[10px] font-bold text-[#00E5FF] truncate">
                {voiceStatus.speaking ? 'NO AR' : 'ESQUADRÃO'}
              </div>
            </div>
          </div>

          <div className="skew-x-6 flex items-center gap-1 shrink-0">
            <button
              onClick={onOpenVoiceWheel}
              className="p-1.5 bg-[#00E5FF] hover:bg-white text-[#090D16] border-2 border-[#090D16] cursor-pointer"
              title="Rádio Esquadrão [G]"
            >
              <Radio className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onExitToLobby}
              className="p-1.5 bg-[#FF3366] hover:bg-rose-400 text-white border-2 border-[#090D16] cursor-pointer"
              title="Sair ao Lobby"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {hud.squadMates.length > 0 && (
          <div className="space-y-1.5">
            {hud.squadMates.map((mate) => (
              <div
                key={mate.id}
                className="bg-[#161F33] comic-plate-sm -skew-x-6 px-2.5 py-1.5"
              >
                <div className="skew-x-6 flex items-center justify-between gap-2 mb-1 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Volume2
                      className={`w-3 h-3 shrink-0 ${
                        mate.speaking ? 'text-[#2EE56B]' : 'text-[#00E5FF]'
                      }`}
                    />
                    <span
                      className={`truncate font-display font-extrabold ${
                        !mate.alive
                          ? 'text-slate-500 line-through'
                          : mate.isDowned
                            ? 'text-[#FF3366]'
                            : 'text-[#38BDF8]'
                      }`}
                    >
                      {mate.name}
                      {mate.isDowned ? ' (CAÍDO)' : ''}
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-[#FFE600]">
                    {mate.distance}m
                  </span>
                </div>
                <div className="skew-x-6 grid grid-cols-2 gap-1">
                  <div className="h-1.5 bg-[#090D16] overflow-hidden border border-[#090D16]">
                    <div
                      className={`h-full ${mate.isDowned ? 'bg-[#FF3366]' : 'bg-[#2EE56B]'}`}
                      style={{ width: `${mate.hp}%` }}
                    />
                  </div>
                  <div className="h-1.5 bg-[#090D16] overflow-hidden border border-[#090D16]">
                    <div className="h-full bg-[#1E90FF]" style={{ width: `${mate.shield}%` }} />
                  </div>
                </div>
                {mate.isDowned && mate.reviveProgress > 0 && (
                  <div className="skew-x-6 h-1.5 bg-[#090D16] border border-[#FFE600] mt-1 overflow-hidden">
                    <div
                      className="h-full bg-[#FFE600]"
                      style={{ width: `${Math.round(mate.reviveProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {voiceStatus.lastCallout && Date.now() - voiceStatus.lastCallout.at < 4500 && (
          <div className="bg-[#FFE600] text-[#090D16] comic-plate-sm -skew-x-6 px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 shrink-0 skew-x-6" />
            <span className="skew-x-6 leading-tight">
              <strong>{voiceStatus.lastCallout.sender}:</strong> {voiceStatus.lastCallout.text}
            </span>
          </div>
        )}
      </div>

      {/* =====================================================================
          TOP-CENTER: ROTATING ARCADE COMPASS + POI TAG + STATUS BANNER
         ===================================================================== */}
      <div className="fixed top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none w-[210px] sm:w-[340px]">
        {/* Compass Strip */}
        <div className="relative w-full h-8 boom-metal-bg comic-plate -skew-x-6 overflow-hidden border-[#FFE600]">
          {/* Center Notch */}
          <div className="absolute left-1/2 top-0 -translate-x-1/2 w-0.5 h-2.5 bg-[#FFE600] z-20" />
          {/* Cardinal Ticks */}
          {COMPASS_TICKS.map((tick) => {
            const diff = wrapAngleDeg(tick.deg - camAzimuthDeg);
            if (Math.abs(diff) > 75) return null;
            const leftPct = 50 + (diff / 75) * 48;
            return (
              <div
                key={tick.label}
                className="absolute top-1 -translate-x-1/2 skew-x-6 flex flex-col items-center"
                style={{ left: `${leftPct}%` }}
              >
                <span
                  className={`font-display text-[10px] sm:text-xs font-black leading-none ${
                    tick.label === 'N' ? 'text-[#FF3366]' : 'text-white'
                  }`}
                >
                  {tick.label}
                </span>
                <span className="w-0.5 h-1.5 bg-white/40 mt-0.5" />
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
                className="absolute bottom-0.5 -translate-x-1/2 skew-x-6 flex items-center gap-0.5"
                style={{ left: `${leftPct}%` }}
              >
                <span
                  className="w-2 h-2 rotate-45 border border-[#090D16]"
                  style={{ backgroundColor: pm.themeColor }}
                />
              </div>
            );
          })}
        </div>

        {/* Current POI Plate */}
        <div className="flex items-center gap-1.5">
          <div className="bg-[#090D16] border-2 border-[#00E5FF] -skew-x-6 px-3 py-0.5 shadow-[2px_2px_0_#00E5FF]">
            <span className="skew-x-6 inline-block font-display text-[11px] sm:text-xs font-black italic tracking-wide text-white whitespace-nowrap">
              {hud.currentPOI.toUpperCase()}
            </span>
          </div>
          {!hud.buildEnabled && (
            <div className="bg-[#FF3366] border-2 border-[#090D16] -skew-x-6 px-2.5 py-0.5">
              <span className="skew-x-6 inline-block font-display text-[10px] font-black text-white whitespace-nowrap">
                SEM CONSTRUÇÃO
              </span>
            </div>
          )}
        </div>

        {hud.statusBanner && (
          <div className="bg-[#FFE600] text-[#090D16] comic-plate -skew-x-6 px-4 py-1 mt-0.5">
            <span className="skew-x-6 inline-block font-display font-black italic text-xs sm:text-sm whitespace-nowrap">
              {hud.statusBanner}
            </span>
          </div>
        )}

        {hud.bossHud && (
          <div className="w-[240px] sm:w-[320px] p-0.5 bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] -skew-x-6 shadow-[3px_3px_0_#090D16] mt-0.5">
            <div className="bg-[#090D16] px-2.5 py-1.5">
              <div className="skew-x-6 flex items-center justify-between gap-2 text-[10px] sm:text-xs font-display font-black">
                <div className="flex items-center gap-1.5 text-white truncate">
                  <BossSkullSvg className="w-4 h-4 shrink-0" />
                  <span className="truncate">{hud.bossHud.name}</span>
                </div>
                <span className="font-mono-num text-[#FFE600] shrink-0">
                  {hud.bossHud.hp} / {hud.bossHud.maxHp} HP · {hud.bossHud.distance}m
                </span>
              </div>
              <div className="skew-x-6 w-full h-2 bg-slate-900 border border-white/20 mt-1 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FF2E88] via-[#FFD400] to-[#00D4FF] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.bossHud.hp / Math.max(1, hud.bossHud.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <div className="skew-x-6 text-[9px] font-display font-black mt-0.5 text-center text-[#00D4FF]">
                {hud.bossHud.active ? 'EM COMBATE!' : 'PASSIVO — ATIRE PARA DESAFIAR'}
              </div>
            </div>
          </div>
        )}

        {hud.royaltyBossHud && (
          <div className="w-[240px] sm:w-[330px] p-0.5 bg-gradient-to-r from-[#DC2626] via-[#FACC15] to-[#DC2626] -skew-x-6 shadow-[3px_3px_0_#090D16] mt-0.5">
            <div className="bg-[#090D16] px-2.5 py-1.5">
              <div className="skew-x-6 flex items-center justify-between gap-2 text-[10px] sm:text-xs font-display font-black">
                <div className="flex items-center gap-1.5 text-[#FACC15] truncate">
                  <Crown className="w-4 h-4 shrink-0" />
                  <span className="truncate">{hud.royaltyBossHud.name}</span>
                </div>
                <span className="font-mono-num text-white shrink-0">
                  {hud.royaltyBossHud.hp} / {hud.royaltyBossHud.maxHp} HP · {hud.royaltyBossHud.distance}m
                </span>
              </div>
              <div className="skew-x-6 w-full h-2 bg-slate-900 border border-[#FACC15]/40 mt-1 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#DC2626] via-[#F59E0B] to-[#FACC15] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.royaltyBossHud.hp / Math.max(1, hud.royaltyBossHud.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <div className="skew-x-6 text-[9px] font-display font-black mt-0.5 text-center text-[#FACC15]">
                {hud.royaltyBossHud.active ? 'BASTIÃO NORDESTE · EM COMBATE!' : 'BASTIÃO NORDESTE · CHEFÃO AGUARDANDO'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          TOP-RIGHT: COMIC MINIMAP + SKEWED ALIVE / ELIMS / STORM BAR
         ===================================================================== */}
      <div className="fixed top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5 pointer-events-auto">
        <button
          onClick={onOpenMap}
          className="relative cursor-pointer"
          title="Abrir Mapa Tático [M]"
        >
          <div className="w-26 h-26 sm:w-34 sm:h-34">
            <TacticalMap hud={hud} fullscreen={false} />
          </div>
          <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 bg-[#FFE600] text-[#090D16] border-2 border-[#090D16] text-[10px] font-display font-black flex items-center gap-0.5">
            <MapIcon className="w-2.5 h-2.5" />
            M
          </span>
        </button>

        <div className="flex items-center gap-2 boom-metal-bg comic-plate-sm -skew-x-6 px-2.5 py-1 text-[11px]">
          <div className="skew-x-6 flex items-center gap-1 font-mono-num font-black text-white">
            <Users className="w-3.5 h-3.5 text-[#00E5FF]" />
            {hud.aliveCount}
          </div>
          <div className="skew-x-6 flex items-center gap-1 font-mono-num font-black text-white">
            <ComicSkullSvg className="w-3.5 h-3.5" />
            {hud.eliminations}
          </div>
          <div
            className={`skew-x-6 flex items-center gap-0.5 font-mono-num font-black ${
              hud.stormShrinking ? 'text-[#C084FC]' : 'text-[#FFE600]'
            }`}
          >
            <ComicStormSvg className="w-3.5 h-3.5" />
            {hud.stormTimer}s
          </div>
        </div>

        <button
          onClick={onCycleTimeOfDay}
          className="px-2.5 py-1 boom-metal-bg comic-plate-sm -skew-x-6 text-[10px] font-display font-black text-white flex items-center gap-1 cursor-pointer hover:text-[#FFD400]"
          title="Alternar Hora do Dia [N]"
        >
          {hud.timeOfDay === 'morning' ? (
            <Sunrise className="w-3 h-3 skew-x-6 text-[#FFD400]" />
          ) : hud.timeOfDay === 'noon' ? (
            <Sun className="w-3 h-3 skew-x-6 text-[#FFD400]" />
          ) : hud.timeOfDay === 'afternoon' ? (
            <Sunset className="w-3 h-3 skew-x-6 text-[#FF2E88]" />
          ) : (
            <Moon className="w-3 h-3 skew-x-6 text-[#00D4FF]" />
          )}
          <span className="skew-x-6">
            {hud.timeOfDay === 'morning'
              ? 'MANHÃ [N]'
              : hud.timeOfDay === 'noon'
                ? 'MEIO-DIA [N]'
                : hud.timeOfDay === 'afternoon'
                  ? 'TARDE [N]'
                  : 'NOITE [N]'}
          </span>
        </button>
      </div>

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
        <div className="fixed left-1/2 top-[39%] -translate-x-1/2 z-20 pointer-events-none px-3.5 py-1 bg-[#090D16]/90 border-2 border-[#FFE600] -skew-x-6">
          <span className="skew-x-6 inline-block font-display text-xs sm:text-sm font-black text-[#FFE600] whitespace-nowrap">
            Você deu {hud.lastDamageNote.amount} de dano
          </span>
        </div>
      )}

      {hud.elimBanner && now - hud.elimBanner.at < 2800 && (
        <div className="fixed left-1/2 top-[27%] -translate-x-1/2 z-30 pointer-events-none px-6 py-2 bg-[#FFE600] text-[#090D16] comic-plate-lg -skew-x-6">
          <span className="skew-x-6 inline-block font-display text-base sm:text-xl font-black italic whitespace-nowrap">
            ELIMINOU {hud.elimBanner.victim.toUpperCase()}! +{hud.elimBanner.xp} XP
          </span>
        </div>
      )}

      {hud.pickupNotice && now - hud.pickupNotice.at < 2200 && (
        <div
          className="fixed left-1/2 bottom-36 -translate-x-1/2 z-20 pointer-events-none px-4 py-1 bg-[#090D16]/95 border-2 -skew-x-6"
          style={{ borderColor: RARITY_COLORS[hud.pickupNotice.rarity].hex }}
        >
          <span
            className="skew-x-6 inline-block font-display text-xs font-black whitespace-nowrap"
            style={{ color: RARITY_COLORS[hud.pickupNotice.rarity].hex }}
          >
            + {hud.pickupNotice.label}
          </span>
        </div>
      )}

      {/* =====================================================================
          MOBILE TOUCH CONTROLS — LEFT THUMB ARCADE PAD
         ===================================================================== */}
      {hud.phase !== 'ended' && (
        <div className="fixed bottom-4 left-4 z-30 flex flex-col items-start gap-2.5 pointer-events-auto">
          {hud.phase === 'combat' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSprintLocked((s) => !s);
                  onTouchSprint();
                }}
                className={`px-3 py-2 min-h-[44px] -skew-x-6 comic-plate-sm text-xs font-display font-black flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                  sprintLocked
                    ? 'bg-[#FFE600] text-[#090D16]'
                    : 'bg-[#161F33] text-white'
                }`}
              >
                <Footprints className="w-4 h-4 skew-x-6" />
                <span className="skew-x-6">CORRER</span>
              </button>

              <button
                onClick={onTouchCrouch}
                className="px-3 py-2 min-h-[44px] -skew-x-6 comic-plate-sm bg-[#161F33] text-xs font-display font-black text-white cursor-pointer active:scale-95"
              >
                <span className="skew-x-6 inline-block">AGACHAR</span>
              </button>
            </div>
          )}

          {/* Arcade Virtual Joystick */}
          {hud.phase !== 'bus' && (
            <div
              ref={joyRef}
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#161F33]/80 border-[3px] border-[#090D16] shadow-[4px_4px_0_#090D16] flex items-center justify-center relative touch-none"
            >
              <div className="absolute inset-2 rounded-full border border-dashed border-[#00E5FF]/40 pointer-events-none" />
              <div
                className="w-12 h-12 rounded-full bg-[#FFE600] border-[2.5px] border-[#090D16] shadow-lg pointer-events-none"
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MOBILE TOUCH CONTROLS — RIGHT THUMB ARCADE ACTION CLUSTER
         ===================================================================== */}
      {hud.phase === 'bus' && (
        <div className="fixed bottom-8 right-5 z-30 pointer-events-auto">
          <button
            onClick={onTouchJumpOrGlider}
            className="px-7 py-4 min-h-[60px] -skew-x-6 comic-plate-lg boom-btn-cta hover:brightness-110 active:scale-95 font-display text-lg font-black italic flex items-center gap-2.5 cursor-pointer"
          >
            <ArrowUp className="w-6 h-6 skew-x-6" />
            <span className="skew-x-6">PULAR DO ÔNIBUS</span>
          </button>
        </div>
      )}

      {hud.phase === 'skydive' && (
        <div className="fixed bottom-8 right-5 z-30 pointer-events-auto">
          <button
            onClick={onTouchJumpOrGlider}
            className="px-6 py-4 min-h-[56px] -skew-x-6 comic-plate-lg bg-[#00E5FF] hover:bg-white active:scale-95 text-[#090D16] font-display text-base font-black italic flex items-center gap-2 cursor-pointer"
          >
            <Wind className="w-5 h-5 skew-x-6" />
            <span className="skew-x-6">
              {hud.gliderOpen ? 'FECHAR PLANADOR' : 'ABRIR PLANADOR'}
            </span>
          </button>
        </div>
      )}

      {hud.phase === 'combat' && (
        <div className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-2.5 pointer-events-auto">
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
              className="px-4 py-3 min-h-[48px] -skew-x-6 comic-plate bg-[#2EE56B] active:bg-[#FFE600] text-[#090D16] font-display font-black text-xs flex items-center gap-2 cursor-pointer touch-none"
            >
              <Heart className="w-4 h-4 skew-x-6" />
              <span className="skew-x-6">REVIVER {hud.canReviveAlly.toUpperCase()} [E]</span>
            </button>
          )}

          {hud.interactPrompt && (
            <button
              onClick={onTouchInteract}
              className="px-4 py-2.5 min-h-[48px] -skew-x-6 comic-plate boom-btn-cta hover:brightness-110 active:scale-95 font-display font-black text-xs flex items-center gap-2 cursor-pointer"
            >
              <PackageOpen className="w-4 h-4 skew-x-6" />
              <span className="skew-x-6">{hud.interactPrompt.toUpperCase()}</span>
            </button>
          )}

          {hud.buildEnabled && hud.buildMode && (
            <div className="flex items-center gap-1.5 bg-[#161F33] p-1.5 comic-plate -skew-x-6">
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
                  className={`px-2.5 py-2 min-h-[40px] text-[11px] font-display font-black cursor-pointer border-2 border-[#090D16] ${
                    hud.selectedBuildPiece === piece
                      ? 'bg-[#00E5FF] text-[#090D16]'
                      : 'bg-slate-800 text-white'
                  }`}
                >
                  <span className="skew-x-6 inline-block">{label}</span>
                </button>
              ))}
              <button
                onClick={onTouchRotateBuild}
                className="p-2 min-h-[40px] min-w-[40px] bg-[#FFE600] text-[#090D16] border-2 border-[#090D16] flex items-center justify-center cursor-pointer"
                title="Girar peça"
              >
                <RotateCw className="w-4 h-4 skew-x-6" />
              </button>
            </div>
          )}

          {hud.inVehicle ? (
            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={onHonkVehicle}
                    className="px-3 h-11 comic-plate-sm bg-[#161F33] text-[#FFE600] flex items-center gap-1 cursor-pointer active:scale-95 font-display text-[11px] font-black"
                    title="Buzina [H]"
                  >
                    <Volume2 className="w-4 h-4" />
                    BUZINA
                  </button>
                  <button
                    onClick={onToggleHeadlights}
                    className={`px-3 h-11 comic-plate-sm flex items-center gap-1 cursor-pointer active:scale-95 font-display text-[11px] font-black ${
                      hud.headlightsOn ? 'bg-[#FFE600] text-[#090D16]' : 'bg-[#161F33] text-white'
                    }`}
                    title="Farol [L]"
                  >
                    <Lightbulb className="w-4 h-4" />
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
                    className={`px-3 h-11 comic-plate-sm font-display text-[11px] font-black cursor-pointer touch-none ${
                      hud.drifting ? 'bg-[#FFE600] text-[#090D16]' : 'bg-[#161F33] text-[#00E5FF]'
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
                  className="h-14 px-5 rounded-xl comic-plate bg-[#161F33] active:bg-[#FF3366] text-white font-display font-black text-xs cursor-pointer touch-none"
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
                className="w-22 h-22 rounded-2xl comic-plate-lg bg-[#2EE56B] active:bg-[#FFE600] text-[#090D16] font-display font-black italic text-xs flex flex-col items-center justify-center cursor-pointer touch-none"
              >
                <Car className="w-7 h-7 mb-0.5" />
                ACELERAR
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-2.5">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={onTouchEmote}
                    className="w-11 h-11 comic-plate-sm bg-[#161F33] text-[#FFE600] flex items-center justify-center cursor-pointer active:scale-95"
                    title="Roda de Emotes [B]"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                  <button
                    onClick={onTouchReload}
                    className="w-11 h-11 comic-plate-sm bg-[#161F33] text-white flex items-center justify-center cursor-pointer active:scale-95 font-display text-xs font-black"
                    title="Recarregar"
                  >
                    R
                  </button>
                  <button
                    onClick={onTouchAds}
                    className={`w-12 h-12 comic-plate-sm flex items-center justify-center cursor-pointer active:scale-95 ${
                      hud.isADS
                        ? 'bg-[#00E5FF] text-[#090D16]'
                        : 'bg-[#161F33] text-white'
                    }`}
                    title="Mirar"
                  >
                    <Crosshair className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 justify-end">
                  {hud.buildEnabled && (
                    <button
                      onClick={onTouchBuildToggle}
                      className={`w-13 h-13 comic-plate-sm flex flex-col items-center justify-center cursor-pointer active:scale-95 ${
                        hud.buildMode
                          ? 'bg-[#00E5FF] text-[#090D16]'
                          : 'bg-[#161F33] text-white'
                      }`}
                      title="Construir"
                    >
                      <Hammer className="w-5 h-5" />
                    </button>
                  )}

                  <button
                    onClick={onTouchJumpOrGlider}
                    className="w-14 h-14 comic-plate-sm bg-[#161F33] text-[#FFE600] flex items-center justify-center cursor-pointer active:scale-95"
                    title="Pular"
                  >
                    <ArrowUp className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Primary Giant Arcade Shoot / Build / Swing Button */}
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
                className="w-20 h-20 rounded-2xl comic-plate-lg bg-[#FF3366] active:bg-[#FFE600] active:text-[#090D16] active:scale-95 text-white font-display font-black italic text-xs flex flex-col items-center justify-center cursor-pointer touch-none"
              >
                <Crosshair className="w-7 h-7 mb-0.5" />
                {hud.buildMode ? 'CRIAR' : hud.activeSlot === -1 ? 'BATER' : 'ATIRAR'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          BOTTOM-CENTER: SEGMENTED ARCADE HP/SHIELD + CUSTOM SVG HOTBAR
         ===================================================================== */}
      {hud.phase === 'combat' && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-auto max-w-[92vw]">
          {hud.inVehicle && hud.vehicleName && (
            <div className="boom-metal-bg comic-plate-sm -skew-x-6 px-3 py-1.5 flex items-center gap-3 text-xs">
              <div className="skew-x-6 flex items-center gap-1.5 font-display font-black text-[#FFE600]">
                <Car className="w-4 h-4" />
                <span>{hud.vehicleName.toUpperCase()}</span>
              </div>
              <div className="skew-x-6 font-mono-num font-black text-[#00E5FF]">
                {hud.vehicleSpeedKmh} KM/H
              </div>
              {hud.drifting && (
                <div className="skew-x-6 px-1.5 py-0.5 bg-[#FFE600] text-[#090D16] font-display text-[10px] font-black">
                  DRIFT!
                </div>
              )}
              <div className="skew-x-6 flex items-center gap-1.5 w-24">
                <div className="flex-1 h-2 bg-[#090D16] border border-[#090D16] overflow-hidden">
                  <div
                    className="h-full bg-[#FFE600]"
                    style={{
                      width: `${hud.vehicleMaxHp > 0 ? Math.round((hud.vehicleHp / hud.vehicleMaxHp) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="font-mono-num text-[10px] font-bold text-white">{hud.vehicleHp}</span>
              </div>
            </div>
          )}

          {(hud.isReloading || hud.isUsingHeal) && (
            <div className="w-44 bg-[#161F33] comic-plate-sm -skew-x-6 p-1.5">
              <div className="skew-x-6 text-[10px] font-display font-black text-[#FFD400] text-center mb-1">
                {hud.isReloading ? 'RECARREGANDO...' : 'APLICANDO CURA...'}
              </div>
              <div className="h-2 bg-[#0A0A0A] border border-[#0A0A0A] overflow-hidden">
                <div
                  className="h-full bg-[#00D4FF]"
                  style={{ width: `${Math.round((hud.isReloading ? hud.reloadProgress : hud.healProgress) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {(hud.isSliding || hud.isSwimming) && (
            <div className="bg-[#0A0A0A] border-2 border-[#00D4FF] -skew-x-6 px-3 py-0.5 text-[10px] font-display font-black text-[#00D4FF] flex items-center gap-1">
              {hud.isSwimming && <Waves className="w-3 h-3 skew-x-6" />}
              <span className="skew-x-6">{hud.isSliding ? 'DESLIZANDO' : 'NADANDO'}</span>
            </div>
          )}

          {/* Skewed HP + Shield + Stamina + Materials Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 boom-metal-bg comic-plate -skew-x-6 px-3 py-1.5">
            <div className="skew-x-6 flex items-center gap-1.5 w-24 sm:w-28">
              <Shield className="w-4 h-4 text-[#1E90FF] shrink-0" />
              <div className="flex-1 h-3 bg-[#090D16] border border-[#090D16] overflow-hidden relative">
                <div className="h-full bg-[#1E90FF]" style={{ width: `${hud.shield}%` }} />
                <div className="absolute inset-x-0 top-0 h-0.5 bg-white/35" />
              </div>
              <span className="font-mono-num text-xs font-black text-[#00E5FF]">{hud.shield}</span>
            </div>

            <div className="skew-x-6 flex items-center gap-1.5 w-24 sm:w-28">
              <Heart className="w-4 h-4 text-[#2EE56B] shrink-0" />
              <div className="flex-1 h-3 bg-[#090D16] border border-[#090D16] overflow-hidden relative">
                <div className="h-full bg-[#2EE56B]" style={{ width: `${hud.hp}%` }} />
                <div className="absolute inset-x-0 top-0 h-0.5 bg-white/35" />
              </div>
              <span className="font-mono-num text-xs font-black text-[#2EE56B]">{hud.hp}</span>
            </div>

            <div className="skew-x-6 flex items-center gap-1 w-20 sm:w-24" title="Energia (Sprint)">
              <Footprints className="w-3.5 h-3.5 text-[#FFD400] shrink-0" />
              <div className="flex-1 h-2.5 bg-[#090D16] border border-[#090D16] overflow-hidden">
                <div
                  className="h-full bg-[#FFD400]"
                  style={{
                    width: `${hud.maxStamina > 0 ? Math.round((hud.stamina / hud.maxStamina) * 100) : 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="skew-x-6 flex items-center gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 bg-[#090D16] border border-[#FFE600] font-mono-num font-black text-[#FFE600]">
                MUN: {hud.ammoReserve}
              </span>
              {hud.buildEnabled &&
                (['wood', 'stone', 'metal'] as MaterialType[]).map((mat) => (
                  <button
                    key={mat}
                    onClick={onCycleMaterial}
                    className={`px-1.5 py-0.5 flex items-center gap-1 font-mono-num font-black cursor-pointer border-2 border-[#090D16] ${
                      hud.selectedMaterial === mat
                        ? 'bg-[#FFE600] text-[#090D16]'
                        : 'bg-[#090D16]/70 text-white'
                    }`}
                  >
                    <MaterialSvgIcon mat={mat} className="w-3.5 h-3.5" />
                    {hud.materials[mat]}
                  </button>
                ))}
            </div>
          </div>

          {/* 5 Large Spaced Inventory Slots (20px gap) + Pickaxe [F] */}
          <div className="flex items-end gap-[20px]">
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
                <div key={idx} className="flex flex-col items-center gap-1">
                  <button
                    onClick={() => onSelectSlot(isPickaxeFallback ? -1 : idx)}
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-md border-[3px] px-1.5 py-1 flex flex-col justify-between text-left cursor-pointer transition-all duration-200 shadow-[3px_3px_0_#090D16] ${
                      active
                        ? 'bg-[#FFE600] text-[#090D16] -translate-y-1.5 border-white'
                        : 'bg-[#161F33]/95 text-white border-[#090D16] hover:border-[#00E5FF]'
                    } ${justPicked ? 'scale-110 ring-2 ring-[#2EE56B] -translate-y-2' : ''}`}
                    style={{
                      borderBottomColor: r ? r.hex : active ? '#FFFFFF' : '#090D16',
                      borderBottomWidth: r ? '5px' : '3px',
                    }}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono-num font-black w-full">
                      <span className={active ? 'text-[#090D16]' : 'text-[#00E5FF]'}>
                        {isPickaxeFallback ? 'F/5' : idx + 1}
                      </span>
                      {slot && spec ? (
                        <span
                          className={`px-1 rounded text-[9px] ${
                            active ? 'bg-[#090D16] text-[#FFE600]' : 'bg-[#090D16]/85 text-[#FFE600]'
                          }`}
                        >
                          {spec.isHeal
                            ? `x${slot.count} (+${spec.healShield || spec.healHp})`
                            : spec.category === 'melee'
                              ? '∞'
                              : `${slot.ammoInMag}`}
                        </span>
                      ) : isPickaxeFallback ? (
                        <span className="px-1 rounded text-[9px] bg-[#090D16]/85 text-[#2EE56B]">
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
                          className="w-12 h-8 drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
                        />
                      ) : isPickaxeFallback ? (
                        <WeaponSilhouette
                          kind="pickaxe"
                          color={active ? '#090D16' : '#00E5FF'}
                          className="w-11 h-8 drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
                        />
                      ) : (
                        <span className="text-xs font-display font-bold text-slate-500">VAZIO</span>
                      )}
                    </div>
                  </button>
                  <span
                    className="max-w-[78px] sm:max-w-[92px] truncate px-1.5 py-0.5 bg-[#090D16]/90 border border-white/15 rounded text-[9px] sm:text-[10px] font-display font-black text-center"
                    style={{ color: r ? r.hex : active ? '#FFE600' : '#E2E8F0' }}
                  >
                    {spec ? spec.name : slotFallbackNames[idx]}
                  </span>
                </div>
              );
            })}

            {hud.inventory[4] !== null && (
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={() => onSelectSlot(-1)}
                  className={`w-14 h-16 sm:w-16 sm:h-20 rounded-md border-[3px] flex items-center justify-center cursor-pointer shadow-[3px_3px_0_#090D16] ${
                    !hud.buildMode && hud.activeSlot === -1
                      ? 'bg-[#FFE600] text-[#090D16] -translate-y-1.5 border-white'
                      : 'bg-[#161F33]/95 text-white border-[#090D16]'
                  }`}
                  title="Picareta [F]"
                >
                  <WeaponSilhouette
                    kind="pickaxe"
                    color={!hud.buildMode && hud.activeSlot === -1 ? '#090D16' : '#00E5FF'}
                    className="w-9 h-8"
                  />
                </button>
                <span className="px-1.5 py-0.5 bg-[#090D16]/90 border border-white/15 rounded text-[9px] font-display font-black text-[#00E5FF]">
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090D16]/75 pointer-events-auto p-4">
          <div className="bg-[#161F33] comic-plate-lg comic-halftone p-5 w-full max-w-md">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-black italic text-white flex items-center gap-2">
                <Radio className="w-5 h-5 text-[#00E5FF]" />
                RÁDIO DO ESQUADRÃO
              </h3>
              <button
                onClick={onCloseVoiceWheel}
                className="px-3 py-1 bg-[#FF3366] text-white text-xs font-black border-2 border-[#090D16] cursor-pointer"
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
                  className="text-left px-4 py-3 min-h-[44px] -skew-x-3 comic-plate-sm bg-[#090D16] hover:bg-[#FFE600] hover:text-[#090D16] text-sm font-bold text-white cursor-pointer transition-colors"
                >
                  <span className="skew-x-3 inline-block">{text}</span>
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
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#090D16]/75 pointer-events-auto p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-[310px] h-[310px] sm:w-[370px] sm:h-[370px] flex items-center justify-center"
          >
            {/* Outer radial wheel plate */}
            <div className="absolute inset-4 rounded-full bg-[#161F33]/95 border-[4px] border-[#FFE600] shadow-[0_0_40px_rgba(0,229,255,0.28)]" />
            <div className="absolute inset-12 rounded-full border-2 border-dashed border-[#00E5FF]/40 pointer-events-none" />

            {/* Central hub */}
            <div className="relative z-20 w-28 h-28 rounded-full bg-[#090D16] border-[3px] border-[#00E5FF] flex flex-col items-center justify-center text-center p-2 shadow-[4px_4px_0_#090D16]">
              <Sparkles className="w-5 h-5 text-[#FFE600] mb-0.5" />
              <span className="font-display text-[11px] font-black text-white leading-tight">
                RODA DE EMOTES
              </span>
              <button
                onClick={() => onCloseEmoteWheel?.()}
                className="mt-1.5 px-2.5 py-0.5 bg-[#FF3366] text-white font-display text-[10px] font-black border border-[#090D16] cursor-pointer"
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
                  className="absolute z-30 -translate-x-1/2 -translate-y-1/2 w-20 sm:w-24 px-2 py-2 bg-[#090D16] hover:bg-[#FFE600] hover:text-[#090D16] text-white border-[3px] shadow-[3px_3px_0_#090D16] flex flex-col items-center justify-center text-center cursor-pointer transition-transform hover:scale-105"
                >
                  <Sparkles className="w-4 h-4 mb-0.5 text-[#FFE600]" />
                  <span className="font-display text-[10px] sm:text-[11px] font-black leading-tight line-clamp-2">
                    {em.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-Match Victory / Elimination Comic Poster */}
      {summary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/90 pointer-events-auto p-4 sm:p-6">
          <div className="bg-[#161F33] comic-plate-lg comic-halftone p-6 sm:p-8 max-w-lg w-full text-center">
            <div className="flex justify-center mb-3">
              {summary.victory ? (
                <div className="p-3 bg-[#FFE600] text-[#090D16] comic-plate -skew-x-6">
                  <Trophy className="w-12 h-12 skew-x-6" />
                </div>
              ) : (
                <div className="p-3 bg-[#FF3366] text-white comic-plate -skew-x-6">
                  <ComicSkullSvg className="w-12 h-12 skew-x-6" />
                </div>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-black italic text-white comic-text-stroke mb-1">
              {summary.victory ? 'VITÓRIA ROYALE!' : `ELIMINADO · #${summary.placement} / ${summary.totalPlayers}`}
            </h2>
            <p className="text-sm text-slate-200 mb-6">
              {summary.victory
                ? 'Você dominou a Ilha Royale contra 99 oponentes!'
                : 'Boa tentativa! Seus B-Coins e XP foram salvos.'}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6 text-left">
              <div className="p-3 bg-[#090D16] comic-plate-sm">
                <div className="text-xs font-bold text-[#00E5FF]">Eliminações</div>
                <div className="font-mono-num text-xl font-black text-white">{summary.eliminations}</div>
              </div>
              <div className="p-3 bg-[#090D16] comic-plate-sm">
                <div className="text-xs font-bold text-[#FF3366]">Dano Causado</div>
                <div className="font-mono-num text-xl font-black text-white">{summary.damageDealt}</div>
              </div>
              <div className="p-3 bg-[#090D16] comic-plate-sm">
                <div className="text-xs font-bold text-[#2EE56B]">Estruturas</div>
                <div className="font-mono-num text-xl font-black text-white">{summary.structuresBuilt}</div>
              </div>
              <div className="p-3 bg-[#090D16] comic-plate-sm">
                <div className="text-xs font-bold text-[#FFE600]">Recompensas</div>
                <div className="font-mono-num text-sm font-black text-[#FFE600]">
                  +{summary.bcoinsEarned} B-Coins · +{summary.xpEarned} XP
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={onExitToLobby}
                className="px-5 py-3 min-h-[48px] -skew-x-6 comic-plate bg-slate-800 hover:bg-slate-700 text-sm font-display font-black text-white cursor-pointer"
              >
                <span className="skew-x-6 inline-block">VOLTAR AO LOBBY</span>
              </button>
              <button
                onClick={onPlayAgain}
                className="px-6 py-3 min-h-[48px] -skew-x-6 comic-plate boom-btn-cta hover:brightness-110 text-sm font-display font-black flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 skew-x-6" />
                <span className="skew-x-6">JOGAR NOVAMENTE</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
