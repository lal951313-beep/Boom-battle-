import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Gift, Lock, Snowflake, Sparkles, X } from 'lucide-react';
import { RARITY_COLORS } from '../data/catalog';
import {
  CHALE_GIFTS,
  SEASON_1_END_LABEL,
  canClaimChaleToday,
  getNextChaleGiftDay,
  getSeasonCountdown,
} from '../data/season1Data';
import { ChaleBoomScene } from '../engine/ChaleBoomScene';
import { PlayerSaveData } from '../types/game';

interface ChaleBoomTabProps {
  save: PlayerSaveData;
  onClaimNextGift: (day: number) => void;
  onClose: () => void;
}

export const ChaleBoomTab: React.FC<ChaleBoomTabProps> = ({ save, onClaimNextGift, onClose }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChaleBoomScene | null>(null);
  const claimedDays = useMemo(() => save.chaleClaimedDays ?? [], [save.chaleClaimedDays]);
  const nextDay = useMemo(() => getNextChaleGiftDay(claimedDays), [claimedDays]);
  const canClaim = useMemo(
    () => canClaimChaleToday(claimedDays, save.lastChaleClaimDate),
    [claimedDays, save.lastChaleClaimDate]
  );

  const [selectedDay, setSelectedDay] = useState<number>(nextDay ?? 10);
  const [countdown, setCountdown] = useState(() => getSeasonCountdown());
  const [nevadinhoEffect, setNevadinhoEffect] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getSeasonCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new ChaleBoomScene(containerRef.current, (day) => setSelectedDay(day));
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.updateState(claimedDays, nextDay, selectedDay, canClaim);
  }, [claimedDays, nextDay, selectedDay, canClaim]);

  const selectedGift = CHALE_GIFTS.find((g) => g.day === selectedDay) ?? CHALE_GIFTS[0];
  const isSelectedClaimed = claimedDays.includes(selectedGift.day);
  const isSelectedNext = selectedGift.day === nextDay;
  const rarityMeta = RARITY_COLORS[selectedGift.rarity];

  const handleOpenToday = () => {
    if (!nextDay || !canClaim) return;
    onClaimNextGift(nextDay);
    setSelectedDay(nextDay);
    if (nextDay === 10) {
      setNevadinhoEffect(true);
      window.setTimeout(() => setNevadinhoEffect(false), 4500);
    }
  };

  return (
    <div
      data-testid="chale-boom-tab"
      className="fixed inset-0 z-40 flex flex-col bg-[#110C18] text-white overflow-hidden"
    >
      {/* Fullscreen Interactive 3D Chalé Scene */}
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {/* Top Header Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-[#140E1D]/92 border-b-2 border-[#EF4444]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#DC2626] border-2 border-[#FDE047] flex items-center justify-center shadow-[3px_3px_0_#090D16]">
            <Gift className="w-5 h-5 text-[#FDE047]" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-2xl tracking-wider text-[#FDE047] leading-none flex items-center gap-2">
              CHALÉ BOOM
              <Snowflake className="w-4 h-4 text-[#7DD3FC]" />
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#BAE6FD]">
              Evento de Natal · 1 presente grátis por dia até {SEASON_1_END_LABEL} ({countdown.formatted})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3 py-1.5 rounded bg-[#0A1324] border-2 border-[#38BDF8] text-xs font-extrabold tracking-wide text-[#E0F2FE]">
            {claimedDays.length} / {CHALE_GIFTS.length} ABERTOS
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1E293B] hover:bg-[#334155] border-2 border-white/25 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            <X className="w-4 h-4" /> Voltar
          </button>
        </div>
      </div>

      {/* Main Overlay: Selected Gift Card on Right */}
      <div className="relative z-10 flex-1 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
        <div className="flex justify-end">
          <div className="pointer-events-auto w-full max-w-xs sm:max-w-sm rounded-xl bg-[#161022]/94 border-2 border-[#FDE047] shadow-[5px_5px_0_#090D16] overflow-hidden">
            <div className="relative h-44 bg-[#0B1220] overflow-hidden border-b-2 border-white/15">
              {selectedGift.imageUrl ? (
                <img
                  src={selectedGift.imageUrl}
                  alt={selectedGift.title}
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#1E293B]">
                  <Gift className="w-16 h-16 text-[#FACC15]" />
                </div>
              )}
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#090D16]/90 border border-[#FDE047] text-[10px] font-black uppercase tracking-wider text-[#FDE047]">
                DIA {selectedGift.day} · {selectedGift.typeLabel}
              </div>
              <div
                className="absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-[#090D16]"
                style={{ backgroundColor: rarityMeta.hex }}
              >
                {rarityMeta.label}
              </div>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div>
                <h2 className="font-display text-xl tracking-wide text-white leading-tight">
                  {selectedGift.title}
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-snug">{selectedGift.description}</p>
              </div>

              {isSelectedClaimed ? (
                <div className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#15803D] border-2 border-[#4ADE80] text-xs font-black uppercase tracking-wider text-white">
                  <Check className="w-4 h-4" /> Presente Resgatado!
                </div>
              ) : isSelectedNext && canClaim ? (
                <button
                  onClick={handleOpenToday}
                  data-testid="chale-claim-btn"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#FFE600] hover:bg-[#FEF08A] text-[#090D16] border-2 border-[#090D16] shadow-[3px_3px_0_#090D16] text-sm font-black uppercase tracking-wider cursor-pointer active:translate-y-0.5"
                >
                  <Sparkles className="w-4 h-4" /> Abrir Presente do Dia {selectedGift.day}
                </button>
              ) : isSelectedNext && !canClaim ? (
                <div className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1E293B] border-2 border-[#FACC15]/50 text-xs font-black uppercase tracking-wider text-[#FDE047]">
                  <Lock className="w-3.5 h-3.5" /> Volte amanhã para abrir o Dia {selectedGift.day}
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0F172A] border border-white/20 text-xs font-bold uppercase tracking-wider text-slate-300">
                  <Lock className="w-3.5 h-3.5" /> Abra o Dia {nextDay ?? selectedGift.day} primeiro
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom 10-Day Gift Calendar Strip */}
        <div className="pointer-events-auto rounded-xl bg-[#130E1D]/92 border-2 border-white/20 p-2.5 sm:p-3">
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {CHALE_GIFTS.map((gift) => {
              const claimed = claimedDays.includes(gift.day);
              const isNext = gift.day === nextDay && canClaim;
              const active = gift.day === selectedDay;
              return (
                <button
                  key={gift.day}
                  onClick={() => setSelectedDay(gift.day)}
                  data-testid={`chale-day-${gift.day}`}
                  className={`relative flex flex-col items-center rounded-lg overflow-hidden border-2 transition-transform cursor-pointer ${
                    active
                      ? 'border-[#38BDF8] scale-[1.04]'
                      : isNext
                        ? 'border-[#FFE600]'
                        : claimed
                          ? 'border-[#22C55E]'
                          : 'border-white/20 hover:border-white/50'
                  } bg-[#0B1220]`}
                >
                  <div className="w-full aspect-square relative bg-[#0F172A]">
                    {gift.imageUrl ? (
                      <img
                        src={gift.imageUrl}
                        alt={gift.title}
                        onError={(e) => {
                          e.currentTarget.style.visibility = 'hidden';
                        }}
                        className={`w-full h-full object-cover object-top ${claimed ? 'opacity-100' : isNext ? 'opacity-85' : 'opacity-45 grayscale'}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Gift className="w-6 h-6 text-[#FACC15]" />
                      </div>
                    )}
                    {claimed && (
                      <div className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#22C55E] flex items-center justify-center">
                        <Check className="w-3 h-3 text-[#052E16]" />
                      </div>
                    )}
                    {isNext && (
                      <div className="absolute top-0.5 right-0.5 px-1 rounded bg-[#FFE600] text-[#090D16] text-[8px] font-black">
                        HOJE
                      </div>
                    )}
                  </div>
                  <div className="w-full py-1 px-0.5 text-center bg-[#090D16]">
                    <div className="text-[9px] font-black text-[#FDE047] leading-none">DIA {gift.day}</div>
                    <div className="text-[8px] font-bold text-slate-200 truncate mt-0.5">{gift.title}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {nevadinhoEffect && (
        <div
          data-testid="nevadinho-unlock-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/85 p-4 pointer-events-auto"
          onClick={() => setNevadinhoEffect(false)}
        >
          <div className="max-w-sm w-full rounded-2xl bg-gradient-to-b from-[#1E3A8A] via-[#0F172A] to-[#111827] border-4 border-[#38BDF8] shadow-[0_0_50px_rgba(56,189,248,0.55)] p-6 text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#38BDF8] text-[#090D16] text-[10px] font-black uppercase tracking-wider">
              <Snowflake className="w-3.5 h-3.5" /> Recompensa Final · Mítica
            </div>
            <h2 className="font-display text-3xl tracking-wider text-[#FFE600]">NEVADINHO!</h2>
            <p className="text-xs text-sky-100 leading-relaxed">
              Você abriu todos os 10 presentes do Chalé Boom e desbloqueou a skin natalina mais rara da Temporada 1!
            </p>
            <button
              type="button"
              onClick={() => setNevadinhoEffect(false)}
              className="w-full py-2.5 rounded-xl bg-[#FFE600] text-[#090D16] font-black text-xs uppercase cursor-pointer"
            >
              Celebrar!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
