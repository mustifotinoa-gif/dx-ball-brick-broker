import { Plus, Zap } from 'lucide-react';
import { MAX_EQUIPPED_SLOTS, POWER_BY_ID, RARITY_CONFIG } from '../game/market';
import { GameState, SlotSkillState } from '../game/types';
import { PowerEmblem } from './PowerEmblem';

interface SidePowerBarProps {
  equippedIds: string[];
  slotSkills: SlotSkillState[];
  gameState: GameState;
  panelBg: string;
  panelBorder: string;
  onTriggerSlot: (slotIndex: number) => void;
  onOpenInventory: () => void;
}

export function SidePowerBar({
  equippedIds,
  slotSkills,
  gameState,
  panelBg,
  panelBorder,
  onTriggerSlot,
  onOpenInventory,
}: SidePowerBarProps) {
  const isPlaying = gameState === 'PLAYING';

  return (
    <aside
      style={{ backgroundColor: panelBg, borderColor: panelBorder }}
      className="shrink-0 w-full md:w-44 lg:w-48 rounded-xl border p-2 md:p-2.5 flex flex-row md:flex-col gap-1.5 md:gap-2 shadow-[0_16px_45px_rgba(0,0,0,0.55)]"
      aria-label="Yanda Güç Kullanma Paneli"
    >
      <div className="hidden md:flex items-center justify-between px-1 pb-1 border-b border-white/10">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>Güç Kullan</span>
        </div>
        <span className="font-mono-num text-[10px] text-slate-400">Tuş 1–5</span>
      </div>

      <div className="flex-1 grid grid-cols-5 md:grid-cols-1 gap-1.5 md:gap-2">
        {Array.from({ length: MAX_EQUIPPED_SLOTS }).map((_, idx) => {
          const powerId = equippedIds[idx];
          const power = powerId ? POWER_BY_ID[powerId] : null;
          const skill = slotSkills[idx];

          if (!power) {
            return (
              <button
                key={idx}
                type="button"
                onClick={onOpenInventory}
                className="group rounded-lg border border-dashed border-white/15 bg-black/25 hover:bg-white/[0.06] hover:border-amber-400/50 p-1.5 md:p-2 flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-2 transition-colors min-h-[54px]"
                title={`Slot ${idx + 1} boş — Envanterden güç tak`}
              >
                <span className="w-6 h-6 rounded-md bg-white/5 flex items-center justify-center text-slate-500 group-hover:text-amber-300 shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                </span>
                <div className="hidden md:block text-left min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-200 truncate">
                    Slot {idx + 1} Boş
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">Envanterden Tak</div>
                </div>
                <span className="md:hidden font-mono-num text-[10px] text-slate-500">
                  {idx + 1}
                </span>
              </button>
            );
          }

          const rarity = RARITY_CONFIG[power.rarity];
          const activeSec = skill?.activeRemaining ?? 0;
          const cdSec = skill?.cooldown ?? 0;
          const maxCd = skill?.maxCooldown || 14;
          const isActive = activeSec > 0;
          const isCooling = !isActive && cdSec > 0;
          const isReady = isPlaying && !isActive && !isCooling;
          const cdPct = isCooling ? Math.max(0, Math.min(100, (cdSec / maxCd) * 100)) : 0;

          return (
            <button
              key={power.id}
              type="button"
              onClick={() => onTriggerSlot(idx)}
              disabled={!isReady}
              style={{
                borderColor: isActive
                  ? '#fde047'
                  : isReady
                    ? rarity.color
                    : 'rgba(255,255,255,0.12)',
                background: isActive
                  ? `linear-gradient(135deg, ${rarity.bgTint} 0%, rgba(250,204,21,0.22) 100%)`
                  : `linear-gradient(180deg, ${rarity.bgTint} 0%, rgba(12,15,22,0.92) 100%)`,
              }}
              className={`relative overflow-hidden rounded-lg border p-1.5 md:p-2 flex flex-col md:flex-row items-center gap-1 md:gap-2 text-left transition-transform ${
                isReady
                  ? 'hover:scale-[1.02] active:scale-[0.98] cursor-pointer'
                  : 'opacity-80 cursor-not-allowed'
              }`}
              title={`${power.name} — Kullanmak için tıkla veya ${idx + 1} tuşuna bas`}
            >
              {/* Cooldown sweep overlay */}
              {isCooling && (
                <div
                  style={{ width: `${cdPct}%` }}
                  className="pointer-events-none absolute inset-y-0 left-0 bg-black/55"
                />
              )}

              <div className="relative shrink-0">
                <PowerEmblem
                  powerId={power.id}
                  rarity={power.rarity}
                  className="w-8 h-8 md:w-9 md:h-9"
                />
                <span className="absolute -top-1 -left-1 w-4 h-4 rounded bg-slate-950/90 border border-white/20 font-mono-num text-[9px] font-bold text-slate-200 flex items-center justify-center">
                  {idx + 1}
                </span>
              </div>

              <div className="relative min-w-0 flex-1 w-full text-center md:text-left">
                <div className="text-[10px] md:text-[11px] font-bold text-white truncate leading-tight">
                  {power.name}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] font-bold truncate">
                  {isActive ? (
                    <span className="text-yellow-300">AKTİF {activeSec.toFixed(1)}s</span>
                  ) : isCooling ? (
                    <span className="text-slate-400">Doluyor {Math.ceil(cdSec)}s</span>
                  ) : isPlaying ? (
                    <span style={{ color: rarity.color }}>KULLAN</span>
                  ) : (
                    <span className="text-slate-400">Hazır</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
