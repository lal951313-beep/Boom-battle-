import React, { useRef, useState } from 'react';
import { ZoomIn, ZoomOut, X } from 'lucide-react';
import { MAP_HALF, POIS } from '../data/catalog';
import { MatchHudState } from '../types/game';

interface TacticalMapProps {
  hud: MatchHudState;
  fullscreen: boolean;
  onPingMap?: (worldX: number, worldZ: number) => void;
  onClose?: () => void;
}

function worldToPct(val: number): number {
  return ((val + MAP_HALF) / (MAP_HALF * 2)) * 100;
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  hud,
  fullscreen,
  onPingMap,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!fullscreen || !onPingMap || dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const wx = nx * MAP_HALF * 2 - MAP_HALF;
    const wz = nz * MAP_HALF * 2 - MAP_HALF;
    onPingMap(wx, wz);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!fullscreen) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!fullscreen || !dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) {
      dragRef.current.moved = true;
    }
    const maxPan = (zoom - 1) * 260;
    setPan({
      x: Math.max(-maxPan, Math.min(maxPan, dragRef.current.origX + dx)),
      y: Math.max(-maxPan, Math.min(maxPan, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      else {
        const maxPan = (next - 1) * 260;
        setPan((p) => ({
          x: Math.max(-maxPan, Math.min(maxPan, p.x)),
          y: Math.max(-maxPan, Math.min(maxPan, p.y)),
        }));
      }
      return next;
    });
  };

  const px = worldToPct(hud.playerPos.x);
  const pz = worldToPct(hud.playerPos.z);
  const scx = worldToPct(hud.stormCenter.x);
  const scz = worldToPct(hud.stormCenter.z);
  const sr = (hud.stormRadius / (MAP_HALF * 2)) * 100;

  const ncx = worldToPct(hud.nextStormCenter.x);
  const ncz = worldToPct(hud.nextStormCenter.z);
  const nr = (hud.nextStormRadius / (MAP_HALF * 2)) * 100;

  const mapSvg = (
    <svg
      viewBox="0 0 100 100"
      onClick={handleSvgClick}
      style={
        fullscreen
          ? {
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }
          : undefined
      }
      className={`w-full h-full block select-none ${
        fullscreen ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      {/* Ocean background */}
      <rect x="0" y="0" width="100" height="100" fill="#0369A1" />

      {/* Top-down satellite terrain captured directly from 3D island */}
      {hud.mapMinimapUrl ? (
        <image
          href={hud.mapMinimapUrl}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
        />
      ) : (
        <g>
          <path
            d="M22,22 Q45,10 72,18 Q88,36 84,60 Q82,82 58,86 Q34,88 18,70 Q10,45 22,22 Z"
            fill="#15803D"
            stroke="#38BDF8"
            strokeWidth="1.2"
          />
          <path
            d="M18,70 Q10,45 22,22 Q40,14 52,32 Q42,58 34,84 Z"
            fill="#E0F2FE"
            opacity="0.72"
          />
          <circle cx="74" cy="28" r="10" fill="#334155" />
          <circle cx="74" cy="28" r="4" fill="#F97316" />
        </g>
      )}

      {/* Battle Bus Route */}
      {hud.phase === 'bus' && (
        <>
          <line
            x1={worldToPct(-840)}
            y1={worldToPct(-660)}
            x2={worldToPct(840)}
            y2={worldToPct(660)}
            stroke="#FFE600"
            strokeWidth="0.85"
            strokeDasharray="2 1.5"
          />
          <circle
            cx={worldToPct(hud.busPos.x)}
            cy={worldToPct(hud.busPos.z)}
            r="2.4"
            fill="#0284C7"
            stroke="#FFE600"
            strokeWidth="0.9"
          />
        </>
      )}

      {/* Storm Ring */}
      <circle
        cx={scx}
        cy={scz}
        r={sr}
        fill="none"
        stroke="#C084FC"
        strokeWidth={fullscreen ? '1.0' : '1.4'}
      />

      {/* Next Safe Zone (White Dashed Circle) */}
      <circle
        cx={ncx}
        cy={ncz}
        r={nr}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={fullscreen ? '0.95' : '1.15'}
        strokeDasharray="2.2 1.4"
      />

      {/* White dashed guide line from player to next safe center when outside next safe */}
      {Math.hypot(hud.playerPos.x - hud.nextStormCenter.x, hud.playerPos.z - hud.nextStormCenter.z) >
        hud.nextStormRadius && (
        <line
          x1={px}
          y1={pz}
          x2={ncx}
          y2={ncz}
          stroke="#FFFFFF"
          strokeWidth={fullscreen ? '0.65' : '0.85'}
          strokeDasharray="1.8 1.4"
          opacity="0.92"
        />
      )}

      {/* POI Labels */}
      {POIS.map((poi) => {
        const ix = worldToPct(poi.x);
        const iz = worldToPct(poi.z);
        return (
          <g key={poi.id}>
            <circle cx={ix} cy={iz} r={fullscreen ? '1.3' : '1.6'} fill={poi.themeColor} stroke="#090D16" strokeWidth="0.5" />
            <text
              x={ix}
              y={iz - 2.3}
              textAnchor="middle"
              fill="#FFFFFF"
              stroke="#090D16"
              strokeWidth={fullscreen ? '0.55' : '0.7'}
              paintOrder="stroke"
              fontSize={fullscreen ? '2.5' : '3.0'}
              fontWeight="800"
            >
              {poi.name}
            </text>
          </g>
        );
      })}

      {/* Squad Allies & Bosses (King Crown / Midgärd Skull) */}
      {hud.nearbyAllies.map((ally, i) => {
        if (ally.kind === 'boss') {
          const isKing = ally.label?.toUpperCase().includes('REI');
          return (
            <g key={`boss_${i}`} transform={`translate(${worldToPct(ally.x)}, ${worldToPct(ally.z)})`}>
              <circle r={fullscreen ? '2.5' : '3.1'} fill={isKing ? '#FACC15' : '#FF2E88'} opacity="0.32" />
              {isKing ? (
                <>
                  <polygon
                    points="-1.8,1.2 -2.2,-1.3 -0.9,-0.2 0,-1.8 0.9,-0.2 2.2,-1.3 1.8,1.2"
                    fill="#FACC15"
                    stroke="#090D16"
                    strokeWidth="0.45"
                  />
                  {fullscreen && (
                    <text
                      y="3.6"
                      textAnchor="middle"
                      fill="#FACC15"
                      stroke="#090D16"
                      strokeWidth="0.55"
                      paintOrder="stroke"
                      fontSize="2.2"
                      fontWeight="900"
                    >
                      REI BRITÂNICO
                    </text>
                  )}
                </>
              ) : (
                <>
                  <path d="M-1.8,-1.2 L-2.8,-3.1 L-0.8,-2.0 Z" fill="#FDE047" stroke="#090D16" strokeWidth="0.35" />
                  <path d="M1.8,-1.2 L2.8,-3.1 L0.8,-2.0 Z" fill="#FDE047" stroke="#090D16" strokeWidth="0.35" />
                  <circle r={fullscreen ? '1.6' : '2.0'} fill="#FF2E88" stroke="#FDE047" strokeWidth="0.45" />
                  <circle cx="-0.55" cy="-0.2" r="0.35" fill="#00D4FF" />
                  <circle cx="0.55" cy="-0.2" r="0.35" fill="#00D4FF" />
                  {fullscreen && (
                    <text
                      y="3.6"
                      textAnchor="middle"
                      fill="#FDE047"
                      stroke="#090D16"
                      strokeWidth="0.55"
                      paintOrder="stroke"
                      fontSize="2.2"
                      fontWeight="900"
                    >
                      MIDGÄRD
                    </text>
                  )}
                </>
              )}
            </g>
          );
        }

        if (ally.kind === 'npc') {
          return (
            <g
              key={`npc_${i}`}
              transform={`translate(${worldToPct(ally.x)}, ${worldToPct(ally.z)})`}
            >
              <rect
                x={fullscreen ? -1.8 : -2.1}
                y={fullscreen ? -1.8 : -2.1}
                width={fullscreen ? 3.6 : 4.2}
                height={fullscreen ? 2.7 : 3.2}
                rx="0.9"
                fill="#FFFFFF"
                stroke="#090D16"
                strokeWidth="0.4"
              />
              <polygon points="-0.5,0.8 0.5,0.8 0,1.7" fill="#FFFFFF" stroke="#090D16" strokeWidth="0.3" />
              <circle cx="-0.75" cy="-0.4" r="0.35" fill="#090D16" />
              <circle cx="0" cy="-0.4" r="0.35" fill="#090D16" />
              <circle cx="0.75" cy="-0.4" r="0.35" fill="#090D16" />
            </g>
          );
        }

        if (ally.kind === 'temple') {
          return (
            <g
              key={`temple_${i}`}
              transform={`translate(${worldToPct(ally.x)}, ${worldToPct(ally.z)})`}
            >
              <polygon
                points="-2.4,-0.8 0,-2.6 2.4,-0.8"
                fill="#FDE68A"
                stroke="#090D16"
                strokeWidth="0.4"
              />
              <rect
                x="-2.0"
                y="-0.8"
                width="4.0"
                height="2.4"
                fill="#F8FAFC"
                stroke="#090D16"
                strokeWidth="0.4"
              />
              <line x1="-1.1" y1="-0.8" x2="-1.1" y2="1.6" stroke="#94A3B8" strokeWidth="0.4" />
              <line x1="0" y1="-0.8" x2="0" y2="1.6" stroke="#94A3B8" strokeWidth="0.4" />
              <line x1="1.1" y1="-0.8" x2="1.1" y2="1.6" stroke="#94A3B8" strokeWidth="0.4" />
            </g>
          );
        }

        if (ally.kind === 'house') {
          return (
            <g
              key={`house_${i}`}
              transform={`translate(${worldToPct(ally.x)}, ${worldToPct(ally.z)})`}
            >
              <polygon
                points="-1.6,-0.2 0,-1.8 1.6,-0.2"
                fill="#EA580C"
                stroke="#090D16"
                strokeWidth="0.35"
              />
              <rect
                x="-1.25"
                y="-0.2"
                width="2.5"
                height="1.7"
                fill="#FDE68A"
                stroke="#090D16"
                strokeWidth="0.35"
              />
            </g>
          );
        }

        return (
          <circle
            key={i}
            cx={worldToPct(ally.x)}
            cy={worldToPct(ally.z)}
            r={fullscreen ? '1.4' : '1.8'}
            fill="#38BDF8"
            stroke="#090D16"
            strokeWidth="0.6"
          />
        );
      })}

      {/* Map Ping */}
      {hud.mapPing && (
        <g transform={`translate(${worldToPct(hud.mapPing.x)}, ${worldToPct(hud.mapPing.z)})`}>
          <circle r={fullscreen ? '1.9' : '2.4'} fill="#00E5FF" stroke="#FFFFFF" strokeWidth="0.6" />
        </g>
      )}

      {/* Player Directional Arrow (Seta Verde) */}
      <g transform={`translate(${px}, ${pz}) rotate(${(-hud.playerPos.yaw * 180) / Math.PI})`}>
        <polygon
          points="0,-3.2 2.4,2.4 0,1.2 -2.4,2.4"
          fill="#22C55E"
          stroke="#FFFFFF"
          strokeWidth="0.65"
        />
      </g>
    </svg>
  );

  if (!fullscreen) {
    return (
      <div
        data-testid="minimap-box"
        className="relative w-full h-full overflow-hidden rounded-2xl bg-[#0369A1] border-2 border-white/40 shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
      >
        {mapSvg}
        {/* Explicit North Indicator */}
        <span
          data-testid="minimap-north"
          className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 px-1.5 rounded bg-[#090D16]/90 border border-[#FFE600] text-[9px] font-black leading-tight text-[#FF4D6D]"
        >
          N
        </span>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060D1A]/80 p-4 sm:p-6 pointer-events-auto">
      <div className="relative w-full max-w-2xl hud-panel-fn rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3 gap-3">
          <div>
            <h2 className="font-hud text-2xl sm:text-3xl font-black uppercase tracking-wide text-white fn-text-outline">
              MAPA TÁTICO DA ILHA ROYALE
            </h2>
            <p className="text-xs font-semibold text-sky-200/90">
              Arraste para mover · Zoom + / - · Continue andando [WASD] com o mapa aberto
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Fechar Mapa"
              className="fn-btn w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#FF4B6E] to-[#E11D48] text-white hud-btn-fn font-hud font-black text-xl cursor-pointer shrink-0"
            >
              <X className="w-7 h-7 stroke-[3] hud-icon-shadow" />
            </button>
          )}
        </div>

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={(e) => {
            e.preventDefault();
            adjustZoom(e.deltaY < 0 ? 0.4 : -0.4);
          }}
          className="relative w-full aspect-square max-h-[66vh] mx-auto rounded-2xl border-2 border-white/25 shadow-[0_10px_28px_rgba(0,0,0,0.7)] overflow-hidden touch-none"
        >
          {mapSvg}

          {/* North Badge on Fullscreen Map */}
          <span className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#090D16]/92 border-2 border-[#FFE600] text-xs font-black text-[#FF4D6D] z-10">
            N · NORTE
          </span>

          {/* Map Legend Strip */}
          <div className="absolute bottom-2.5 left-2.5 px-3 py-1.5 rounded-xl bg-[#091224]/92 border border-white/25 text-xs font-hud font-bold tracking-wide text-white flex flex-wrap items-center gap-3 pointer-events-none shadow-lg">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E] inline-block" /> Você
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] inline-block" /> Time
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-white border-dashed inline-block" /> Próx. Safe
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-white inline-block" /> NPCs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FACC15] inline-block" /> Chefões
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#EA580C] inline-block" /> Casas
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FDE68A] inline-block" /> Templo Grego
            </span>
            {hud.teamRumble && (
              <span className="px-2 py-0.5 rounded-full bg-[#FF2E88] text-white font-black text-[10px]">
                EQUIPE TUMULTO {hud.teamRumble.blueScore}×{hud.teamRumble.redScore}
              </span>
            )}
          </div>

          {/* Zoom + / - Controls */}
          <div className="absolute bottom-2.5 right-2.5 flex flex-col gap-1.5 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                adjustZoom(0.5);
              }}
              className="fn-btn w-10 h-10 rounded-xl bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white hud-btn-fn flex items-center justify-center font-black cursor-pointer"
              title="Zoom +"
            >
              <ZoomIn className="w-5 h-5 hud-icon-shadow" />
            </button>
            <div className="px-1.5 py-0.5 rounded-lg bg-[#091224]/95 border border-[#00E5FF]/60 text-center font-mono-num text-[11px] font-black text-[#38BDF8]">
              {zoom.toFixed(1)}x
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                adjustZoom(-0.5);
              }}
              className="fn-btn w-10 h-10 rounded-xl bg-gradient-to-b from-[#FFE600] to-[#FF9E00] text-white hud-btn-fn flex items-center justify-center font-black cursor-pointer"
              title="Zoom -"
            >
              <ZoomOut className="w-5 h-5 hud-icon-shadow" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
