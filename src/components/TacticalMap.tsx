import React from 'react';
import { MAP_HALF, POIS } from '../data/catalog';
import { RIVER_PATHS, ROAD_SEGMENTS } from '../engine/terrain';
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
  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!fullscreen || !onPingMap) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const wx = nx * MAP_HALF * 2 - MAP_HALF;
    const wz = nz * MAP_HALF * 2 - MAP_HALF;
    onPingMap(wx, wz);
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
      className={`w-full h-full block select-none ${fullscreen ? 'cursor-crosshair' : ''}`}
    >
      {/* Ocean background */}
      <rect x="0" y="0" width="100" height="100" fill="#0369A1" />

      {/* Main stylized 3200m island landmass */}
      <path
        d="M12,20 Q30,5 56,8 Q82,10 90,28 Q95,52 84,78 Q66,94 42,92 Q16,89 8,66 Q4,42 12,20 Z"
        fill="#22C55E"
        stroke="#FDE68A"
        strokeWidth="1.6"
      />

      {/* Biome color patches matching 3200m POI coordinates (6 Biomes) */}
      <ellipse cx={worldToPct(-480)} cy={worldToPct(-700)} rx="10" ry="9" fill="#F1F5F9" opacity="0.92" />
      <circle cx={worldToPct(680)} cy={worldToPct(-580)} r="10.5" fill="#3F3F46" />
      <circle cx={worldToPct(680)} cy={worldToPct(-580)} r="3.4" fill="#F97316" />
      <ellipse cx={worldToPct(-640)} cy={worldToPct(480)} rx="9.5" ry="7.5" fill="#06B6D4" opacity="0.88" />
      <ellipse cx={worldToPct(560)} cy={worldToPct(600)} rx="10.5" ry="8.5" fill="#14532D" opacity="0.9" />
      <ellipse cx={worldToPct(1110)} cy={worldToPct(260)} rx="10.5" ry="9" fill="#EA580C" opacity="0.92" />
      <rect
        x={worldToPct(-80) - 6.5}
        y={worldToPct(-60) - 6.5}
        width="13"
        height="13"
        rx="1.5"
        fill="#64748B"
      />

      {/* 4 Winding Rivers */}
      {RIVER_PATHS.map((river, rIdx) => {
        const d = river.points
          .map(([rx, rz], pIdx) => `${pIdx === 0 ? 'M' : 'L'}${worldToPct(rx).toFixed(2)},${worldToPct(rz).toFixed(2)}`)
          .join(' ');
        return (
          <g key={`river_${rIdx}`}>
            <path
              d={d}
              fill="none"
              stroke="#0284C7"
              strokeWidth={fullscreen ? '1.8' : '2.2'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke="#38BDF8"
              strokeWidth={fullscreen ? '0.85' : '1.1'}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.78"
            />
          </g>
        );
      })}

      {/* Road Network connecting POIs */}
      {ROAD_SEGMENTS.map(([ax, az, bx, bz], idx) => (
        <line
          key={idx}
          x1={worldToPct(ax)}
          y1={worldToPct(az)}
          x2={worldToPct(bx)}
          y2={worldToPct(bz)}
          stroke="#334155"
          strokeWidth={fullscreen ? '1.2' : '1.5'}
          strokeLinecap="round"
        />
      ))}
      {ROAD_SEGMENTS.map(([ax, az, bx, bz], idx) => (
        <line
          key={`dash_${idx}`}
          x1={worldToPct(ax)}
          y1={worldToPct(az)}
          x2={worldToPct(bx)}
          y2={worldToPct(bz)}
          stroke="#FACC15"
          strokeWidth={fullscreen ? '0.25' : '0.35'}
          strokeDasharray="1.5 1.2"
        />
      ))}

      {/* Battle Bus Route */}
      {hud.phase === 'bus' && (
        <>
          <line
            x1={worldToPct(-1320)}
            y1={worldToPct(-920)}
            x2={worldToPct(1320)}
            y2={worldToPct(920)}
            stroke="#FFE600"
            strokeWidth="0.8"
            strokeDasharray="2 1.5"
          />
          <circle
            cx={worldToPct(hud.busPos.x)}
            cy={worldToPct(hud.busPos.z)}
            r="2.4"
            fill="#FFE600"
            stroke="#090D16"
            strokeWidth="0.8"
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

      {/* Next Safe Zone */}
      <circle
        cx={ncx}
        cy={ncz}
        r={nr}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={fullscreen ? '0.6' : '0.85'}
        strokeDasharray="1.8 1.4"
      />

      {/* POI Labels + Deserto Ardente */}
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
              fontSize={fullscreen ? '2.7' : '3.2'}
              fontWeight="800"
            >
              {poi.name}
            </text>
          </g>
        );
      })}
      <g>
        <circle cx={worldToPct(1110)} cy={worldToPct(260)} r={fullscreen ? '1.2' : '1.5'} fill="#F97316" stroke="#090D16" strokeWidth="0.5" />
        <text
          x={worldToPct(1110)}
          y={worldToPct(260) - 2.2}
          textAnchor="middle"
          fill="#FED7AA"
          stroke="#090D16"
          strokeWidth={fullscreen ? '0.55' : '0.7'}
          paintOrder="stroke"
          fontSize={fullscreen ? '2.5' : '2.9'}
          fontWeight="800"
        >
          Deserto Ardente
        </text>
      </g>

      {/* Squad Allies & Boss Midgärd Horned Skull */}
      {hud.nearbyAllies.map((ally, i) =>
        ally.kind === 'boss' ? (
          <g key={`boss_${i}`} transform={`translate(${worldToPct(ally.x)}, ${worldToPct(ally.z)})`}>
            <circle r={fullscreen ? '2.4' : '3.0'} fill="#FF2E88" opacity="0.28" />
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
                fontSize="2.3"
                fontWeight="900"
              >
                MIDGÄRD
              </text>
            )}
          </g>
        ) : (
          <circle
            key={i}
            cx={worldToPct(ally.x)}
            cy={worldToPct(ally.z)}
            r={fullscreen ? '1.3' : '1.7'}
            fill="#00E5FF"
            stroke="#090D16"
            strokeWidth="0.6"
          />
        )
      )}

      {/* Map Ping */}
      {hud.mapPing && (
        <g transform={`translate(${worldToPct(hud.mapPing.x)}, ${worldToPct(hud.mapPing.z)})`}>
          <circle r={fullscreen ? '1.9' : '2.4'} fill="#00E5FF" stroke="#FFFFFF" strokeWidth="0.6" />
        </g>
      )}

      {/* Player Directional Arrow */}
      <g transform={`translate(${px}, ${pz}) rotate(${(-hud.playerPos.yaw * 180) / Math.PI})`}>
        <polygon
          points="0,-3.0 2.2,2.2 0,1.2 -2.2,2.2"
          fill="#FFE600"
          stroke="#090D16"
          strokeWidth="0.7"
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090D16]/90 p-4 sm:p-6">
      <div className="relative w-full max-w-2xl bg-[#161F33] comic-plate-lg comic-halftone p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-black italic text-white comic-text-stroke">
              MAPA TÁTICO DA ILHA ROYALE
            </h2>
            <p className="text-xs text-slate-300">
              Toque ou clique para marcar o destino do esquadrão · Pressione M para fechar
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#FFE600] text-[#090D16] font-display font-black text-xs -skew-x-6 comic-plate-sm cursor-pointer hover:bg-white"
            >
              <span className="inline-block skew-x-6">FECHAR</span>
            </button>
          )}
        </div>
        <div className="w-full aspect-square max-h-[68vh] mx-auto comic-plate overflow-hidden">
          {mapSvg}
        </div>
      </div>
    </div>
  );
};
