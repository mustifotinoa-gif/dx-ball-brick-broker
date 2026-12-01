import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  FastForward,
  PackageOpen,
  RefreshCw,
  Shield,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  computeEquippedModifiers,
  CRATE_10_COST,
  CRATE_COST,
  getFeaturedBanner,
  LUCK_BOOST_CHARGES,
  LUCK_BOOST_COST,
  MAX_EQUIPPED_SLOTS,
  POWER_BY_ID,
  POWER_CATALOG,
  RARITY_CONFIG,
  RARITY_ORDER,
  rollCratePower,
} from '../game/market';
import { soundEngine } from '../game/sound';
import { InventoryPower, RarityId } from '../game/types';
import { CoinIcon } from './CoinIcon';
import { CrateOpeningAnimation } from './CrateOpeningAnimation';
import { PowerEmblem } from './PowerEmblem';

export interface SummonPullEntry {
  power: InventoryPower;
  autoSold: boolean;
  isNew: boolean;
}

interface MarketInventoryModalProps {
  initialTab: 'market' | 'inventory';
  coins: number;
  inventoryCounts: Record<string, number>;
  equippedIds: string[];
  luckCharges: number;
  totalSummons: number;
  onSummonBatch: (cost: number, pulls: SummonPullEntry[], refundCoins: number, usedLuckCount: number) => boolean;
  onBuyLuckBoost: () => boolean;
  onToggleEquip: (powerId: string) => void;
  onSellDuplicate: (powerId: string) => void;
  onSellAllDuplicates: () => void;
  onClose: () => void;
}

const BANNER_CYCLE_SECONDS = 180; // 3-minute live rotating showcase

export function MarketInventoryModal({
  initialTab,
  coins,
  inventoryCounts,
  equippedIds,
  luckCharges,
  totalSummons,
  onSummonBatch,
  onBuyLuckBoost,
  onToggleEquip,
  onSellDuplicate,
  onSellAllDuplicates,
  onClose,
}: MarketInventoryModalProps) {
  const [activeTab, setActiveTab] = useState<'market' | 'inventory'>(initialTab);
  const [rarityFilter, setRarityFilter] = useState<RarityId | 'all'>('all');
  const [autoSell, setAutoSell] = useState<Record<'basic' | 'rare' | 'epic', boolean>>({
    basic: false,
    rare: false,
    epic: false,
  });
  const [skipAnim, setSkipAnim] = useState(false);
  const [showDropTable, setShowDropTable] = useState(true);

  // Rotating Banner Timer
  const [bannerTick, setBannerTick] = useState(() => Math.floor(Date.now() / (BANNER_CYCLE_SECONDS * 1000)));
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const rem = BANNER_CYCLE_SECONDS - (Math.floor(Date.now() / 1000) % BANNER_CYCLE_SECONDS);
    return rem;
  });

  // Summon animation & result overlay state
  const [summonPhase, setSummonPhase] = useState<'idle' | 'opening' | 'revealed'>('idle');
  const [openingFeaturedPower, setOpeningFeaturedPower] = useState<InventoryPower | null>(null);
  const [lastPulls, setLastPulls] = useState<SummonPullEntry[]>([]);
  const [lastRefund, setLastRefund] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const featured = useMemo(() => getFeaturedBanner(bannerTick), [bannerTick]);
  const modifiers = useMemo(() => computeEquippedModifiers(equippedIds), [equippedIds]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setBannerTick((t) => t + 1);
          return BANNER_CYCLE_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSummon = (count: 1 | 10) => {
    if (summonPhase === 'opening') return;
    const cost = count === 10 ? CRATE_10_COST : CRATE_COST;
    if (coins < cost) {
      setStatusNote(`${count}x kasa için ${cost} Coin gerekli.`);
      return;
    }

    clearTimers();
    setStatusNote(null);

    const pulls: SummonPullEntry[] = [];
    let refundCoins = 0;
    let remainingLuck = luckCharges;
    let usedLuckCount = 0;
    const tempOwned = { ...inventoryCounts };

    for (let i = 0; i < count; i++) {
      const useLuck = remainingLuck > 0;
      if (useLuck) {
        remainingLuck -= 1;
        usedLuckCount += 1;
      }
      const power = rollCratePower({ luckBoost: useLuck, featured });
      const shouldAutoSell =
        (power.rarity === 'basic' && autoSell.basic) ||
        (power.rarity === 'rare' && autoSell.rare) ||
        (power.rarity === 'epic' && autoSell.epic);

      const isNew = !shouldAutoSell && (tempOwned[power.id] || 0) === 0;
      if (shouldAutoSell) {
        refundCoins += power.sellValue;
      } else {
        tempOwned[power.id] = (tempOwned[power.id] || 0) + 1;
      }

      pulls.push({ power, autoSold: shouldAutoSell, isNew });
    }

    const ok = onSummonBatch(cost, pulls, refundCoins, usedLuckCount);
    if (!ok) return;

    // Determine best rarity pulled for reveal sound
    const bestPull = pulls.reduce((best, cur) =>
      RARITY_ORDER.indexOf(cur.power.rarity) > RARITY_ORDER.indexOf(best.power.rarity) ? cur : best,
    );

    setLastPulls(pulls);
    setLastRefund(refundCoins);

    if (skipAnim) {
      setSummonPhase('revealed');
      soundEngine.playCrateReveal(bestPull.power.rarity);
      return;
    }

    // Launch spinning-zooming brick-split crate opening animation
    setOpeningFeaturedPower(bestPull.power);
    setSummonPhase('opening');
  };

  const handleActivateLuck = () => {
    if (coins < LUCK_BOOST_COST) {
      setStatusNote(`2x Şans Takviyesi için ${LUCK_BOOST_COST} Coin gerekli.`);
      return;
    }
    setStatusNote(null);
    const bought = onBuyLuckBoost();
    if (bought) {
      soundEngine.playPowerUp();
    }
  };

  // Duplicate total coin value for bulk sell button in Inventory
  const duplicateSellTotal = useMemo(() => {
    return POWER_CATALOG.reduce((sum, p) => {
      const count = inventoryCounts[p.id] || 0;
      if (count > 1) return sum + (count - 1) * p.sellValue;
      return sum;
    }, 0);
  }, [inventoryCounts]);

  const ownedPowers = useMemo(() => {
    return POWER_CATALOG.filter((p) => {
      const owned = (inventoryCounts[p.id] || 0) > 0;
      if (!owned) return false;
      if (rarityFilter !== 'all' && p.rarity !== rarityFilter) return false;
      return true;
    }).sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
  }, [inventoryCounts, rarityFilter]);

  const featuredCards: Array<{ roleLabel: string; power: InventoryPower; isCenter?: boolean }> = [
    { roleLabel: 'Öne Çıkan Legendary', power: featured.legendary },
    { roleLabel: 'Öne Çıkan Godly · Süper Güç', power: featured.godly, isCenter: true },
    { roleLabel: 'Öne Çıkan Mythic', power: featured.mythic },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Güç Çağırma Marketi ve Envanter"
    >
      <div className="relative w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl bg-[#11141b] border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#161a24] border-b border-white/10">
          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-black/45 border border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('market')}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-bold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'market'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Güç Marketi</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`inline-flex items-center gap-2 px-4 py-1.5 text-sm font-bold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'inventory'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Envanter</span>
              <span className="font-mono-num text-xs opacity-85">
                ({equippedIds.length}/{MAX_EQUIPPED_SLOTS})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-mono-num">
              <span>Açılan Kasa:</span>
              <span className="text-slate-200 font-semibold">{totalSummons}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/45 border border-amber-400/30 font-mono-num text-sm font-bold text-amber-300">
              <CoinIcon className="w-4 h-4" />
              <span>{coins.toLocaleString('tr-TR')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={summonPhase === 'opening'}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'market' ? (
            <>
              {/* TD-Style Summon Banner Stage */}
              <div className="rounded-xl bg-gradient-to-b from-[#1a2030] via-[#131722] to-[#0e1118] border border-white/12 p-5">
                {/* Banner Header Strip */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                      Altın Kırıcı Güç Çağırma Vitrini
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {POWER_CATALOG.length} benzersiz güç · Nadirlik oranları aşağıda alt alta listelenmiştir
                    </p>
                  </div>

                  {/* Restock Countdown & Manual Cycle */}
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/45 border border-white/10 text-xs text-slate-300 font-mono-num">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Vitrin: {formatTimer(secondsLeft)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBannerTick((t) => t + 1);
                        setSecondsLeft(BANNER_CYCLE_SECONDS);
                      }}
                      className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 transition-colors"
                      title="Vitrindeki öne çıkan güçleri değiştir"
                      aria-label="Vitrini Yenile"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Vertically Stacked Rarities Table (Alt Alta Nadirlik Sıralaması) */}
                <div className="mt-4 rounded-lg bg-black/35 border border-white/10 divide-y divide-white/8 overflow-hidden">
                  {RARITY_ORDER.map((rId) => {
                    const cfg = RARITY_CONFIG[rId];
                    const totalInTier = POWER_CATALOG.filter((p) => p.rarity === rId).length;
                    const ownedInTier = POWER_CATALOG.filter(
                      (p) => p.rarity === rId && (inventoryCounts[p.id] || 0) > 0,
                    ).length;
                    const boosted =
                      luckCharges > 0 &&
                      (rId === 'legendary' || rId === 'mythic' || rId === 'godly');
                    const displayPct =
                      boosted && rId === 'legendary'
                        ? '%2 (2x Şans)'
                        : boosted && rId === 'mythic'
                          ? '%0.2 (2x Şans)'
                          : boosted && rId === 'godly'
                            ? '%0.02 (2x Şans)'
                            : cfg.displayChance;

                    return (
                      <div
                        key={rId}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            style={{ backgroundColor: cfg.color }}
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            aria-hidden="true"
                          />
                          <span style={{ color: cfg.color }} className="font-extrabold w-20 shrink-0">
                            {cfg.label}
                          </span>
                          <span className="text-slate-400 truncate hidden sm:inline">
                            {totalInTier} farklı güç
                          </span>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 font-mono-num">
                          <span className="text-slate-400 text-[11px]">
                            Açılan: <span className="text-slate-200">{ownedInTier}/{totalInTier}</span>
                          </span>
                          <span
                            style={{ color: boosted ? '#fde047' : cfg.color }}
                            className="font-bold min-w-[54px] text-right"
                          >
                            {displayPct}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 3-Podium Featured Showcase (Tower Defense Banner Style) */}
                <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                  {featuredCards.map(({ roleLabel, power, isCenter }) => {
                    const r = RARITY_CONFIG[power.rarity];
                    const owned = inventoryCounts[power.id] || 0;
                    return (
                      <div
                        key={power.id}
                        style={{
                          background: `linear-gradient(180deg, ${r.bgTint} 0%, rgba(12,15,22,0.92) 100%)`,
                          borderColor: r.borderColor,
                          boxShadow: isCenter ? `0 0 28px ${r.glowColor}` : 'none',
                        }}
                        className={`rounded-xl border-2 p-4 flex flex-col justify-between transition-transform ${
                          isCenter ? 'md:-translate-y-1' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span style={{ color: r.color }} className="font-extrabold tracking-wide">
                            {roleLabel}
                          </span>
                          <span className="font-mono-num text-slate-300">
                            {luckCharges > 0 &&
                            (power.rarity === 'godly' ||
                              power.rarity === 'mythic' ||
                              power.rarity === 'legendary')
                              ? power.rarity === 'godly'
                                ? '%0.02'
                                : power.rarity === 'mythic'
                                  ? '%0.2'
                                  : '%2'
                              : r.displayChance}
                          </span>
                        </div>

                        <div className="my-3.5 flex items-center gap-3.5">
                          <PowerEmblem
                            powerId={power.id}
                            rarity={power.rarity}
                            className={isCenter ? 'w-14 h-14' : 'w-12 h-12'}
                          />
                          <div className="min-w-0">
                            <div className="font-display text-base font-extrabold text-white truncate">
                              {power.name}
                            </div>
                            <div
                              style={{ color: r.color }}
                              className="text-xs font-semibold mt-0.5 truncate"
                            >
                              {power.shortTag}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{power.description}</p>

                        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Vitrin Oran Artışı Aktif</span>
                          <span className="font-mono-num text-slate-200">
                            {owned > 0 ? `Sende: ×${owned}` : 'Kilitli'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* TD Controls Row: Auto-Sell + 2x Luck Boost + Fast Open */}
                <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  {/* Auto-Sell Checkboxes */}
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-xs font-semibold text-slate-400 mr-1">Oto-Sat:</span>
                    {(['basic', 'rare', 'epic'] as const).map((rId) => {
                      const cfg = RARITY_CONFIG[rId];
                      const active = autoSell[rId];
                      return (
                        <button
                          key={rId}
                          type="button"
                          onClick={() =>
                            setAutoSell((prev) => ({ ...prev, [rId]: !prev[rId] }))
                          }
                          style={{
                            borderColor: active ? cfg.color : 'rgba(255,255,255,0.12)',
                            backgroundColor: active ? cfg.bgTint : 'rgba(255,255,255,0.03)',
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center ${
                              active ? 'bg-amber-400 border-amber-400 text-slate-950' : 'border-slate-500'
                            }`}
                          >
                            {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span style={{ color: cfg.color }}>{cfg.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 2x Luck Boost & Skip Animation */}
                  <div className="flex items-center flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleActivateLuck}
                      disabled={coins < LUCK_BOOST_COST}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-bold transition-colors whitespace-nowrap ${
                        luckCharges > 0
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30'
                          : 'bg-white/6 border-white/15 text-slate-200 hover:bg-white/12 disabled:opacity-45'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {luckCharges > 0
                          ? `2x Şans Aktif (${luckCharges} Kasa)`
                          : `2x Şans Al · ${LUCK_BOOST_COST} Coin (${LUCK_BOOST_CHARGES} Kasa)`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSkipAnim((s) => !s)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap ${
                        skipAnim
                          ? 'bg-emerald-500/18 border-emerald-400/60 text-emerald-300'
                          : 'bg-white/5 border-white/12 text-slate-300 hover:text-white'
                      }`}
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      <span>Hızlı Aç</span>
                    </button>
                  </div>
                </div>

                {statusNote && <p className="text-xs text-rose-400 mt-3">{statusNote}</p>}

                {/* Big TD Summon Action Buttons (1x & 10x) */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSummon(1)}
                    disabled={summonPhase === 'opening' || coins < CRATE_COST}
                    className="group relative flex items-center justify-between px-5 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-yellow-300 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold transition-all shadow-lg cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2.5">
                      <PackageOpen className="w-5 h-5" />
                      <div className="text-left">
                        <div className="text-sm leading-tight">1x Kasa Çağır</div>
                        <div className="text-[11px] font-semibold opacity-75">Tekli Güç Çağırma</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num text-sm">
                      <CoinIcon className="w-4 h-4" />
                      <span>{CRATE_COST}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSummon(10)}
                    disabled={summonPhase === 'opening' || coins < CRATE_10_COST}
                    className="group relative flex items-center justify-between px-5 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 hover:brightness-110 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-extrabold transition-all shadow-lg cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2.5">
                      <Zap className="w-5 h-5" />
                      <div className="text-left">
                        <div className="text-sm leading-tight">10x Kasa Çağır</div>
                        <div className="text-[11px] font-semibold opacity-85">%10 İndirim · Toplu Açılış</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num text-sm">
                      <CoinIcon className="w-4 h-4" />
                      <span>{CRATE_10_COST}</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Full Drop Table Grouped Vertically by Rarity (Alt Alta) */}
              <div className="rounded-xl border border-white/10 bg-black/25 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDropTable((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.03] transition-colors"
                >
                  <span>Kasa İçeriği — Nadirliğe Göre Alt Alta ({POWER_CATALOG.length} Güç)</span>
                  <span className="font-mono-num text-slate-400">{showDropTable ? 'Gizle' : 'Aç'}</span>
                </button>

                {showDropTable && (
                  <div className="p-4 pt-2 space-y-4">
                    {RARITY_ORDER.map((rId) => {
                      const r = RARITY_CONFIG[rId];
                      const tierPowers = POWER_CATALOG.filter((p) => p.rarity === rId);
                      return (
                        <div key={rId} className="space-y-2">
                          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                style={{ backgroundColor: r.color }}
                                className="w-2.5 h-2.5 rounded-sm"
                                aria-hidden="true"
                              />
                              <span style={{ color: r.color }} className="text-xs font-extrabold">
                                {r.label}
                              </span>
                            </div>
                            <span className="font-mono-num text-[11px] text-slate-400">
                              Şans: <span style={{ color: r.color }} className="font-bold">{r.displayChance}</span> · {tierPowers.length} Güç
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {tierPowers.map((power) => {
                              const owned = inventoryCounts[power.id] || 0;
                              return (
                                <div
                                  key={power.id}
                                  style={{ borderColor: r.borderColor }}
                                  className="rounded-lg bg-[#141822] border p-3 flex items-start gap-3"
                                >
                                  <PowerEmblem
                                    powerId={power.id}
                                    rarity={power.rarity}
                                    className="w-10 h-10"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-bold text-white truncate">
                                        {power.name}
                                      </span>
                                      {owned > 0 && (
                                        <span className="font-mono-num text-[11px] text-emerald-400 shrink-0">
                                          ×{owned}
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ color: r.color }} className="text-[11px] font-semibold truncate">
                                      {power.shortTag}
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                      {power.description}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* INVENTORY: TD 5-SLOT UNIT LOADOUT HOTBAR */}
              <div className="rounded-xl bg-[#161b26] border border-white/12 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      Aktif Güç Dizilimi ({equippedIds.length}/{MAX_EQUIPPED_SLOTS} Slot)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Seçtiğin 5 güç oyun içinde raketini, coin kazancını ve toplarını doğrudan güçlendirir.
                    </p>
                  </div>
                  <div className="font-mono-num text-xs text-slate-200 flex items-center flex-wrap gap-x-2.5 gap-y-1">
                    <span className="text-amber-300 font-bold">+{modifiers.coinPerHit} Coin/Vuruş</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={modifiers.startingLives >= 10 ? 'text-cyan-300 font-bold' : ''}>
                      {modifiers.startingLives} Hak
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>Raket %{Math.round(modifiers.paddleWidthMultiplier * 100)}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>{modifiers.startingBalls} Top</span>
                    {modifiers.yellowDirectLaser && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-yellow-300 font-bold">Sarı Düz Lazer</span>
                      </>
                    )}
                    {modifiers.safetyWallSkill && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-cyan-300 font-bold">10sn Duvar</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {Array.from({ length: MAX_EQUIPPED_SLOTS }).map((_, slotIdx) => {
                    const id = equippedIds[slotIdx];
                    const power = id ? POWER_BY_ID[id] : null;
                    const r = power ? RARITY_CONFIG[power.rarity] : null;

                    return power && r ? (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => onToggleEquip(power.id)}
                        style={{
                          background: `linear-gradient(180deg, ${r.bgTint} 0%, rgba(12,15,22,0.95) 100%)`,
                          borderColor: r.color,
                        }}
                        className="group rounded-xl border-2 p-3 flex flex-col items-center text-center gap-2 transition-transform hover:scale-[1.02]"
                        title="Çıkarmak için tıkla"
                      >
                        <div className="w-full flex items-center justify-between text-[10px] font-bold">
                          <span style={{ color: r.color }}>SLOT {slotIdx + 1}</span>
                          <X className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                        </div>
                        <PowerEmblem powerId={power.id} rarity={power.rarity} className="w-12 h-12" />
                        <div className="w-full">
                          <div className="text-xs font-bold text-white truncate">{power.name}</div>
                          <div style={{ color: r.color }} className="text-[11px] font-semibold truncate">
                            {power.shortTag}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <div
                        key={slotIdx}
                        className="rounded-xl border-2 border-dashed border-white/15 bg-black/25 p-3 min-h-[132px] flex flex-col items-center justify-center text-center"
                      >
                        <span className="font-mono-num text-[11px] font-semibold text-slate-500">
                          SLOT {slotIdx + 1}
                        </span>
                        <span className="text-xs text-slate-500 mt-1">Boş</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filter Tabs & Bulk Sell Duplicates */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRarityFilter('all')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      rarityFilter === 'all'
                        ? 'bg-white text-slate-950'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    Tümü
                  </button>
                  {[...RARITY_ORDER].reverse().map((rId) => {
                    const cfg = RARITY_CONFIG[rId];
                    const active = rarityFilter === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        onClick={() => setRarityFilter(rId)}
                        style={{
                          color: active ? '#0b0d11' : cfg.color,
                          backgroundColor: active ? cfg.color : 'rgba(255,255,255,0.05)',
                        }}
                        className="px-3 py-1.5 rounded-md text-xs font-bold transition-colors"
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>

                {duplicateSellTotal > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllDuplicates}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Fazlaları Toplu Sat (+{duplicateSellTotal} Coin)</span>
                  </button>
                )}
              </div>

              {/* Inventory Grouped Vertically by Rarity (Alt Alta) */}
              {ownedPowers.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-black/25 p-10 text-center">
                  <p className="text-sm font-semibold text-slate-200">
                    {rarityFilter === 'all'
                      ? 'Envanterin henüz boş.'
                      : 'Bu nadirlikte henüz gücün yok.'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Güç Marketi sekmesinden 100 Coin ile kasa çağırarak koleksiyonunu oluştur.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('market')}
                    className="mt-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                  >
                    Güç Marketine Git
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {[...RARITY_ORDER].reverse().map((rId) => {
                    const tierOwned = ownedPowers.filter((p) => p.rarity === rId);
                    if (tierOwned.length === 0) return null;
                    const r = RARITY_CONFIG[rId];

                    return (
                      <div key={rId} className="space-y-2.5">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              style={{ backgroundColor: r.color }}
                              className="w-2.5 h-2.5 rounded-sm"
                              aria-hidden="true"
                            />
                            <span style={{ color: r.color }} className="text-xs font-extrabold">
                              {r.label}
                            </span>
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-400">
                            {tierOwned.length} Güç
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {tierOwned.map((power) => {
                            const count = inventoryCounts[power.id] || 0;
                            const isEquipped = equippedIds.includes(power.id);
                            const slotsFull =
                              equippedIds.length >= MAX_EQUIPPED_SLOTS && !isEquipped;

                            return (
                              <div
                                key={power.id}
                                style={{
                                  borderColor: isEquipped ? r.color : r.borderColor,
                                  background: `linear-gradient(180deg, ${r.bgTint} 0%, rgba(16,19,27,0.96) 55%)`,
                                }}
                                className="rounded-xl border-2 p-3 flex flex-col justify-between gap-2.5"
                              >
                                <div className="flex items-center justify-between text-[11px]">
                                  <span style={{ color: r.color }} className="font-extrabold">
                                    {r.label}
                                  </span>
                                  <span className="font-mono-num text-slate-300 font-bold">
                                    ×{count}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2.5">
                                  <PowerEmblem
                                    powerId={power.id}
                                    rarity={power.rarity}
                                    className="w-11 h-11"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white leading-tight truncate">
                                      {power.name}
                                    </div>
                                    <div
                                      style={{ color: r.color }}
                                      className="text-[11px] font-semibold mt-0.5 truncate"
                                    >
                                      {power.shortTag}
                                    </div>
                                  </div>
                                </div>

                                <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                                  {power.description}
                                </p>

                                <div className="flex items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onToggleEquip(power.id)}
                                    disabled={slotsFull}
                                    className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                                      isEquipped
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 hover:bg-emerald-500/30'
                                        : slotsFull
                                          ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                                          : 'bg-white text-slate-950 hover:bg-slate-200'
                                    }`}
                                  >
                                    {isEquipped && <Check className="w-3.5 h-3.5" />}
                                    <span>
                                      {isEquipped ? 'Takılı' : slotsFull ? 'Dolu' : 'Kuşan'}
                                    </span>
                                  </button>

                                  {count > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => onSellDuplicate(power.id)}
                                      className="inline-flex items-center gap-1 py-1.5 px-2 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-mono-num text-xs font-bold transition-colors"
                                      title="1 fazla kopyayı sat"
                                    >
                                      <span>+{power.sellValue}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* TD Summon Burst / Results Overlay */}
        {summonPhase !== 'idle' && (
          <div className="absolute inset-0 z-30 bg-[#0b0e15]/96 backdrop-blur-md flex flex-col items-center justify-center p-5">
            {summonPhase === 'opening' && openingFeaturedPower ? (
              <CrateOpeningAnimation
                featuredPower={openingFeaturedPower}
                pullCount={lastPulls.length === 10 ? 10 : 1}
                onComplete={() => {
                  setSummonPhase('revealed');
                  setOpeningFeaturedPower(null);
                }}
              />
            ) : (
              <div className="w-full max-w-4xl flex flex-col items-center max-h-full overflow-y-auto">
                <div className="text-center mb-4">
                  <h3 className="font-display text-2xl font-extrabold text-white">
                    {lastPulls.length === 1 ? 'Çağrı Sonucu' : '10x Çağrı Sonuçları'}
                  </h3>
                  {lastRefund > 0 && (
                    <p className="text-xs text-amber-300 font-mono-num mt-1">
                      Oto-Sat ile +{lastRefund} Coin hesabına geri eklendi
                    </p>
                  )}
                </div>

                {lastPulls.length === 1 ? (
                  (() => {
                    const entry = lastPulls[0];
                    const r = RARITY_CONFIG[entry.power.rarity];
                    const isEquipped = equippedIds.includes(entry.power.id);
                    const canEquip =
                      !entry.autoSold && !isEquipped && equippedIds.length < MAX_EQUIPPED_SLOTS;

                    return (
                      <div
                        style={{
                          background: `linear-gradient(180deg, ${r.bgTint} 0%, rgba(16,19,28,0.98) 100%)`,
                          borderColor: r.color,
                          boxShadow: `0 0 42px ${r.glowColor}`,
                        }}
                        className="w-full max-w-sm rounded-2xl border-2 p-6 text-center flex flex-col items-center"
                      >
                        <span style={{ color: r.color }} className="text-xs font-extrabold tracking-wider">
                          {r.label}
                          {entry.isNew ? ' · YENİ GÜÇ' : entry.autoSold ? ' · OTO-SATILDI' : ''}
                        </span>
                        <div className="my-4">
                          <PowerEmblem
                            powerId={entry.power.id}
                            rarity={entry.power.rarity}
                            className="w-20 h-20"
                          />
                        </div>
                        <div className="font-display text-2xl font-extrabold text-white">
                          {entry.power.name}
                        </div>
                        <div style={{ color: r.color }} className="text-xs font-bold mt-1">
                          {entry.power.shortTag}
                        </div>
                        <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                          {entry.power.description}
                        </p>

                        {entry.autoSold ? (
                          <div className="mt-4 font-mono-num text-xs font-bold text-amber-300">
                            +{entry.power.sellValue} Coin olarak satıldı
                          </div>
                        ) : (
                          canEquip && (
                            <button
                              type="button"
                              onClick={() => onToggleEquip(entry.power.id)}
                              className="mt-4 px-5 py-2 rounded-lg bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs transition-colors"
                            >
                              Hemen Slota Tak
                            </button>
                          )
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <div className="w-full grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {lastPulls.map((entry, idx) => {
                      const r = RARITY_CONFIG[entry.power.rarity];
                      const isEquipped = equippedIds.includes(entry.power.id);
                      const canEquip =
                        !entry.autoSold && !isEquipped && equippedIds.length < MAX_EQUIPPED_SLOTS;

                      return (
                        <div
                          key={`${entry.power.id}-${idx}`}
                          style={{
                            background: `linear-gradient(180deg, ${r.bgTint} 0%, rgba(14,17,24,0.96) 100%)`,
                            borderColor: r.color,
                            boxShadow:
                              entry.power.rarity === 'mythic' || entry.power.rarity === 'legendary'
                                ? `0 0 22px ${r.glowColor}`
                                : 'none',
                          }}
                          className="rounded-xl border-2 p-2.5 flex flex-col items-center text-center justify-between gap-1.5"
                        >
                          <div className="w-full flex items-center justify-between text-[10px] font-extrabold">
                            <span style={{ color: r.color }}>{r.label}</span>
                            {entry.isNew && <span className="text-emerald-300">YENİ</span>}
                            {entry.autoSold && (
                              <span className="text-amber-300 font-mono-num">
                                +{entry.power.sellValue}
                              </span>
                            )}
                          </div>
                          <PowerEmblem
                            powerId={entry.power.id}
                            rarity={entry.power.rarity}
                            className="w-11 h-11"
                          />
                          <div className="w-full">
                            <div className="text-xs font-bold text-white truncate">
                              {entry.power.name}
                            </div>
                            <div className="text-[10px] text-slate-300 truncate">
                              {entry.power.shortTag}
                            </div>
                          </div>
                          {canEquip && (
                            <button
                              type="button"
                              onClick={() => onToggleEquip(entry.power.id)}
                              className="w-full py-1 rounded bg-white/90 hover:bg-white text-slate-950 font-bold text-[10px] transition-colors"
                            >
                              Tak
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Result Footer Actions */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSummon(lastPulls.length === 10 ? 10 : 1)}
                    disabled={coins < (lastPulls.length === 10 ? CRATE_10_COST : CRATE_COST)}
                    className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-sm transition-colors whitespace-nowrap"
                  >
                    Tekrar {lastPulls.length}x Çağır (
                    {lastPulls.length === 10 ? CRATE_10_COST : CRATE_COST} Coin)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSummonPhase('idle');
                      setActiveTab('inventory');
                    }}
                    className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-white font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Envantere Git
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummonPhase('idle')}
                    className="px-4 py-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-slate-200 font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Vitrime Dön
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
