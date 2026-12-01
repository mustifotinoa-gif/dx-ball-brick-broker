import { Check, X } from 'lucide-react';
import { LEVELS, parseCell } from '../game/levels';
import { THEMES } from '../game/themes';
import { LevelDefinition, ThemeId } from '../game/types';

interface LevelSelectModalProps {
  currentLevelIndex: number;
  completedLevels: number[];
  themeId: ThemeId;
  onSelectLevel: (index: number) => void;
  onClose: () => void;
}

function LevelMiniGrid({ level, themeId }: { level: LevelDefinition; themeId: ThemeId }) {
  const theme = THEMES[themeId];
  const cellW = 12;
  const cellH = 5;
  const gap = 1.5;
  const totalW = level.cols * (cellW + gap) - gap;
  const totalH = 10 * (cellH + gap) - gap;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="w-full h-16 rounded bg-black/50 p-1.5"
      aria-hidden="true"
    >
      {level.layout.map((rowStr, r) =>
        rowStr.split('').map((ch, c) => {
          const parsed = parseCell(ch);
          if (!parsed) return null;
          let fill = theme.standardPalette[parsed.colorIndex % theme.standardPalette.length].base;
          if (parsed.kind === 'armored2') fill = theme.armored2.light;
          else if (parsed.kind === 'armored3') fill = theme.armored3.base;
          else if (parsed.kind === 'tnt') fill = '#ef4444';
          else if (parsed.kind === 'steel') fill = '#64748b';
          return (
            <rect
              key={`${r}-${c}`}
              x={c * (cellW + gap)}
              y={r * (cellH + gap)}
              width={cellW}
              height={cellH}
              rx={1}
              fill={fill}
            />
          );
        }),
      )}
    </svg>
  );
}

export function LevelSelectModal({
  currentLevelIndex,
  completedLevels,
  themeId,
  onSelectLevel,
  onClose,
}: LevelSelectModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bölüm Seçimi"
    >
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl bg-[#14171d] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Bölüm Seçimi</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              10 farklı tuğla dizilimi · Her bölümde 4 ile 10 arasında değişen sıra sayısı
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {LEVELS.map((level, idx) => {
            const isCurrent = idx === currentLevelIndex;
            const isDone = completedLevels.includes(idx);

            return (
              <button
                key={level.id}
                type="button"
                onClick={() => onSelectLevel(idx)}
                className={`group text-left rounded-lg p-3 border transition-all duration-150 ${
                  isCurrent
                    ? 'bg-amber-500/12 border-amber-400/60'
                    : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-num text-xs font-semibold text-amber-400">
                    Bölüm {level.id}
                  </span>
                  {isDone && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <LevelMiniGrid level={level} themeId={themeId} />

                <div className="mt-2.5">
                  <div className="text-sm font-semibold text-white truncate">{level.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {level.rows} Sıra
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3 border-t border-white/10 bg-black/25 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-4 flex-wrap">
            <span>Zırhlı: 2-3 vuruş</span>
            <span aria-hidden="true">·</span>
            <span>TNT: 3×3 alan patlaması</span>
            <span aria-hidden="true">·</span>
            <span>Çelik: Kırılmaz engel</span>
          </div>
          <span className="font-mono-num text-slate-300">
            {completedLevels.length} / {LEVELS.length} Tamamlandı
          </span>
        </div>
      </div>
    </div>
  );
}
