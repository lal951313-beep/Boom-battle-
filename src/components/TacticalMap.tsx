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

      {/* Top-down satellite terrain captured directly from 3D Battle Royale Map.glb */}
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
        <circle cx="50" cy="50" r="38" fill="#15803D" opacity="0.55" />
      )}

      {/* Battle Bus Route */}
      {hud.phase === 'bus' && (
        <>
          <line
            x1={worldToPct(-980)}
            y1={worldToPct(-760)}
            x2={worldToPct(980)}
            y2={worldToPct(760)}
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

      {/* Next Safe Zone (White Circle) */}
      <circle
        cx={ncx}
        cy={ncz}
        r={nr}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={fullscreen ? '0.8' : '0.95'}
        strokeDasharray="1.8 1.2"
      />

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
      <div className="w-full h-full overflow-hidden bg-[#0369A1] comic-plate">
        {mapSvg}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090D16]/75 p-4 sm:p-6 pointer-events-auto">
      <div className="relative w-full max-w-2xl bg-[#161F33] comic-plate-lg comic-halftone p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3 gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-black italic text-white comic-text-stroke">
              MAPA TÁTICO DA ILHA ROYALE
            </h2>
            <p className="text-xs text-slate-300">
              Arraste para mover · Zoom + / - · Continue andando [WASD] com o mapa aberto
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Fechar Mapa"
              className="w-12 h-12 flex items-center justify-center bg-[#FF3366] hover:bg-rose-400 text-white border-2 border-[#090D16] shadow-[3px_3px_0_#090D16] font-display font-black text-xl cursor-pointer shrink-0"
            >
              <X className="w-7 h-7 stroke-[3]" />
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
          className="relative w-full aspect-square max-h-[66vh] mx-auto comic-plate overflow-hidden touch-none"
        >
          {mapSvg}

          {/* Map Legend Strip */}
          <div className="absolute bottom-2 left-2 px-2.5 py-1.5 bg-[#090D16]/90 border border-white/25 text-[10px] font-display font-bold text-white flex flex-wrap items-center gap-3 pointer-events-none">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#22C55E] inline-block" /> Você
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] inline-block" /> Time
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-white inline-block" /> Zona
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#FACC15] inline-block" /> Chefões
            </span>
          </div>

          {/* Zoom + / - Controls */}
          <div className="absolute bottom-2 right-2 flex flex-col gap-1.5 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                adjustZoom(0.5);
              }}
              className="w-10 h-10 bg-[#FFE600] hover:bg-white text-[#090D16] border-2 border-[#090D16] flex items-center justify-center font-black cursor-pointer shadow-[2px_2px_0_#090D16]"
              title="Zoom +"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
            <div className="px-1.5 py-0.5 bg-[#090D16] border border-[#00E5FF] text-center font-mono-num text-[10px] font-black text-[#00E5FF]">
              {zoom.toFixed(1)}x
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                adjustZoom(-0.5);
              }}
              className="w-10 h-10 bg-[#FFE600] hover:bg-white text-[#090D16] border-2 border-[#090D16] flex items-center justify-center font-black cursor-pointer shadow-[2px_2px_0_#090D16]"
              title="Zoom -"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
