import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Gauge,
  Grid,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CoinIcon } from './components/CoinIcon';
import { IntroAnimation } from './components/IntroAnimation';
import { LevelSelectModal } from './components/LevelSelectModal';
import { MarketInventoryModal, SummonPullEntry } from './components/MarketInventoryModal';
import {
  OfflineIndicator,
  PWAInstallHeaderButton,
  PWAInstallOverlay,
} from './components/PWAInstallUI';
import { SidePowerBar } from './components/SidePowerBar';
import { DxBallEngine } from './game/engine';
import { LEVELS } from './game/levels';
import {
  computeEquippedModifiers,
  CRATE_COST,
  LUCK_BOOST_CHARGES,
  LUCK_BOOST_COST,
  MAX_EQUIPPED_SLOTS,
  POWER_BY_ID,
  POWER_CATALOG,
} from './game/market';
import { soundEngine } from './game/sound';
import { THEME_LIST, THEMES } from './game/themes';
import { HudSnapshot, SpeedMode, ThemeId } from './game/types';

const STORAGE_KEYS = {
  coins: 'dxball_wallet_coins_v1',
  highCoins: 'dxball_high_coins_v1',
  completedLevels: 'dxball_completed_levels_v1',
  inventory: 'dxball_inventory_counts_v1',
  equipped: 'dxball_equipped_ids_v1',
  luckCharges: 'dxball_luck_charges_v1',
  totalSummons: 'dxball_total_summons_v1',
  theme: 'dxball_theme_v1',
  speedMode: 'dxball_speed_mode_v1',
  muted: 'dxball_muted_v1',
};

function readNumber(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw !== null ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DxBallEngine | null>(null);
  const wasPlayingBeforeModalRef = useRef(false);

  // Persistent progression & settings
  const [walletCoins, setWalletCoins] = useState<number>(() => readNumber(STORAGE_KEYS.coins, 0));
  const [highCoins, setHighCoins] = useState<number>(() => readNumber(STORAGE_KEYS.highCoins, 0));
  const [completedLevels, setCompletedLevels] = useState<number[]>(() =>
    readJson<number[]>(STORAGE_KEYS.completedLevels, []),
  );
  const [inventoryCounts, setInventoryCounts] = useState<Record<string, number>>(() =>
    readJson<Record<string, number>>(STORAGE_KEYS.inventory, {}),
  );
  const [equippedIds, setEquippedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.equipped, []).slice(0, MAX_EQUIPPED_SLOTS),
  );
  const [luckCharges, setLuckCharges] = useState<number>(() =>
    readNumber(STORAGE_KEYS.luckCharges, 0),
  );
  const [totalSummons, setTotalSummons] = useState<number>(() =>
    readNumber(STORAGE_KEYS.totalSummons, 0),
  );
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === 'metal' || saved === 'stone' || saved === 'marble') return saved;
    } catch {
      // ignore
    }
    return 'metal';
  });
  const [speedMode, setSpeedMode] = useState<SpeedMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.speedMode);
      if (saved === 'progressive' || saved === 'fixed') return saved;
    } catch {
      // ignore
    }
    return 'progressive';
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
    } catch {
      return false;
    }
  });

  // Modals & Intro
  const [showIntro, setShowIntro] = useState(true);
  const [levelModalOpen, setLevelModalOpen] = useState(false);
  const [marketModalTab, setMarketModalTab] = useState<'market' | 'inventory' | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const modifiers = useMemo(() => computeEquippedModifiers(equippedIds), [equippedIds]);

  const [hud, setHud] = useState<HudSnapshot>({
    gameState: 'TITLE',
    levelIndex: 0,
    levelName: LEVELS[0].name,
    levelRows: LEVELS[0].rows,
    coins: walletCoins,
    levelCoins: 0,
    highCoins,
    lives: modifiers.startingLives,
    maxLivesBase: modifiers.startingLives,
    bricksRemaining: 48,
    totalBreakableBricks: 48,
    activeTimers: { expand: 0, fireball: 0, laser: 0, safetyWall: 0, slowball: 0, coin2x: 0 },
    safetyWallCooldown: 0,
    hasSafetyWallSkill: modifiers.safetyWallSkill,
    yellowLaserActive: modifiers.yellowDirectLaser,
    slotSkills: [],
    ballStuck: true,
  });

  // Debounced coin persistence to avoid synchronous localStorage disk I/O freezes on mobile/PC
  const coinsRef = useRef({ walletCoins, highCoins });
  coinsRef.current = { walletCoins, highCoins };
  const suspendedByUiRef = useRef(showIntro || levelModalOpen || marketModalTab !== null);
  suspendedByUiRef.current = showIntro || levelModalOpen || marketModalTab !== null;

  useEffect(() => {
    engineRef.current?.syncWallet(walletCoins, highCoins);
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.coins, String(walletCoins));
        localStorage.setItem(STORAGE_KEYS.highCoins, String(highCoins));
      } catch {
        // ignore
      }
    }, 650);
    return () => window.clearTimeout(id);
  }, [walletCoins, highCoins]);

  useEffect(() => {
    const flushStorage = () => {
      try {
        localStorage.setItem(STORAGE_KEYS.coins, String(coinsRef.current.walletCoins));
        localStorage.setItem(STORAGE_KEYS.highCoins, String(coinsRef.current.highCoins));
      } catch {
        // ignore
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        flushStorage();
        engineRef.current?.setSuspended(true);
      } else if (!suspendedByUiRef.current) {
        engineRef.current?.setSuspended(false);
      }
    };
    window.addEventListener('pagehide', flushStorage);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      flushStorage();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.completedLevels, JSON.stringify(completedLevels));
    } catch {
      // ignore
    }
  }, [completedLevels]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventoryCounts));
      localStorage.setItem(STORAGE_KEYS.equipped, JSON.stringify(equippedIds));
      localStorage.setItem(STORAGE_KEYS.luckCharges, String(luckCharges));
      localStorage.setItem(STORAGE_KEYS.totalSummons, String(totalSummons));
    } catch {
      // ignore
    }
  }, [inventoryCounts, equippedIds, luckCharges, totalSummons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, themeId);
    } catch {
      // ignore
    }
    engineRef.current?.setTheme(themeId);
  }, [themeId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.speedMode, speedMode);
    } catch {
      // ignore
    }
    engineRef.current?.setSpeedMode(speedMode);
  }, [speedMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.muted, String(muted));
    } catch {
      // ignore
    }
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    engineRef.current?.updateModifiers(modifiers, equippedIds);
  }, [modifiers, equippedIds]);

  // Suspend engine RAF loop completely while Intro or full-screen Modals are active (0% idle GPU drain)
  useEffect(() => {
    const shouldSuspend = showIntro || levelModalOpen || marketModalTab !== null;
    engineRef.current?.setSuspended(shouldSuspend || document.hidden);
  }, [showIntro, levelModalOpen, marketModalTab]);

  // Initialize Canvas Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new DxBallEngine(canvas, walletCoins, highCoins, modifiers, equippedIds, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onCoinsEarned: (delta) => {
        setWalletCoins((prev) => {
          const next = prev + delta;
          setHighCoins((prevHigh) => (next > prevHigh ? next : prevHigh));
          return next;
        });
      },
      onLevelCleared: (lvlIdx) => {
        setCompletedLevels((prev) => (prev.includes(lvlIdx) ? prev : [...prev, lvlIdx]));
      },
    });

    engine.setTheme(themeId);
    engine.setSpeedMode(speedMode);
    if (!showIntro) {
      engine.startLoop();
    } else {
      engine.setSuspended(true);
    }
    engineRef.current = engine;

    const handleResize = () => engine.setupCanvasDpr();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard Controls (Arrow Keys, A/D, Space, Pause)
  useEffect(() => {
    if (showIntro) return;
    const isModalOpen = levelModalOpen || marketModalTab !== null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) {
        if (e.key === 'Escape') {
          closeAllModals();
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        engineRef.current?.setKeyState('left', true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        engineRef.current?.setKeyState('right', true);
      } else if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        engineRef.current?.setKeyState('space', true);
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        engineRef.current?.activateSafetyWallSkill();
      } else if (e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        engineRef.current?.triggerEquippedPower(Number(e.key) - 1);
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        engineRef.current?.togglePause();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engineRef.current?.setKeyState('left', false);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engineRef.current?.setKeyState('right', false);
      } else if (e.key === ' ' || e.key === 'ArrowUp') {
        engineRef.current?.setKeyState('space', false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [showIntro, levelModalOpen, marketModalTab]);

  const openModalSafely = useCallback(
    (openFn: () => void) => {
      if (hud.gameState === 'PLAYING') {
        wasPlayingBeforeModalRef.current = true;
        engineRef.current?.pauseForModal();
      } else {
        wasPlayingBeforeModalRef.current = false;
      }
      openFn();
    },
    [hud.gameState],
  );

  const closeAllModals = useCallback(() => {
    setLevelModalOpen(false);
    setMarketModalTab(null);
    if (wasPlayingBeforeModalRef.current) {
      wasPlayingBeforeModalRef.current = false;
      engineRef.current?.resumeFromModal();
    }
  }, []);

  const handleSelectLevel = (idx: number) => {
    wasPlayingBeforeModalRef.current = false;
    setLevelModalOpen(false);
    engineRef.current?.startLevel(idx);
  };

  const handleSummonBatch = (
    cost: number,
    pulls: SummonPullEntry[],
    refundCoins: number,
    usedLuckCount: number,
  ): boolean => {
    if (walletCoins < cost) return false;
    setWalletCoins((prev) => {
      const next = Math.max(0, prev - cost + refundCoins);
      setHighCoins((prevHigh) => (next > prevHigh ? next : prevHigh));
      return next;
    });
    if (usedLuckCount > 0) {
      setLuckCharges((prev) => Math.max(0, prev - usedLuckCount));
    }
    setTotalSummons((prev) => prev + pulls.length);

    setInventoryCounts((prev) => {
      const next = { ...prev };
      for (const entry of pulls) {
        if (!entry.autoSold) {
          next[entry.power.id] = (next[entry.power.id] || 0) + 1;
        }
      }
      return next;
    });
    return true;
  };

  const handleBuyLuckBoost = (): boolean => {
    if (walletCoins < LUCK_BOOST_COST) return false;
    setWalletCoins((prev) => Math.max(0, prev - LUCK_BOOST_COST));
    setLuckCharges((prev) => prev + LUCK_BOOST_CHARGES);
    return true;
  };

  const handleToggleEquip = (powerId: string) => {
    setEquippedIds((prev) => {
      if (prev.includes(powerId)) {
        return prev.filter((id) => id !== powerId);
      }
      if (prev.length >= MAX_EQUIPPED_SLOTS) return prev;
      return [...prev, powerId];
    });
  };

  const handleSellDuplicate = (powerId: string) => {
    const power = POWER_BY_ID[powerId];
    if (!power) return;
    const count = inventoryCounts[powerId] || 0;
    if (count <= 1) return;

    setInventoryCounts((prev) => ({
      ...prev,
      [powerId]: Math.max(1, (prev[powerId] || 1) - 1),
    }));
    setWalletCoins((prev) => {
      const next = prev + power.sellValue;
      setHighCoins((prevHigh) => (next > prevHigh ? next : prevHigh));
      return next;
    });
    soundEngine.playPowerUp();
  };

  const handleSellAllDuplicates = () => {
    let earned = 0;
    const nextCounts: Record<string, number> = { ...inventoryCounts };
    for (const p of POWER_CATALOG) {
      const count = nextCounts[p.id] || 0;
      if (count > 1) {
        earned += (count - 1) * p.sellValue;
        nextCounts[p.id] = 1;
      }
    }
    if (earned <= 0) return;

    setInventoryCounts(nextCounts);
    setWalletCoins((prev) => {
      const next = prev + earned;
      setHighCoins((prevHigh) => (next > prevHigh ? next : prevHigh));
      return next;
    });
    soundEngine.playPowerUp();
  };

  const currentTheme = THEMES[themeId];
  const hasEnoughForCrate = walletCoins >= CRATE_COST;

  return (
    <div
      style={{ backgroundColor: currentTheme.pageBg }}
      className="h-screen w-screen overflow-hidden flex flex-col select-none transition-colors duration-300"
    >
      {/* Top HUD Bar */}
      <header
        style={{
          backgroundColor: currentTheme.panelBg,
          borderColor: currentTheme.panelBorder,
        }}
        className="h-14 shrink-0 px-4 lg:px-6 border-b flex items-center justify-between gap-4"
      >
        {/* Left: Brand & Active Level Metadata */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => engineRef.current?.returnToTitle()}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            DX-Ball: Altın Kırıcı
          </button>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 truncate">
            <span className="font-mono-num text-slate-200 font-semibold whitespace-nowrap">
              Bölüm {hud.levelIndex + 1}/{LEVELS.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{hud.levelName}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{hud.levelRows} Sıra</span>
          </div>
        </div>

        {/* Center: Unboxed Tabular Core Metrics (Coin, Rekor, Hak) */}
        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          <div className="flex items-center gap-2">
            <CoinIcon className="w-4 h-4" />
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
                {walletCoins.toLocaleString('tr-TR')}
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">Coin</span>
            </div>
          </div>

          <div className="h-4 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

          <div className="hidden sm:flex items-center gap-1.5 text-xs">
            <Trophy className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">Rekor</span>
            <span className="font-mono-num font-semibold text-slate-200">
              {highCoins.toLocaleString('tr-TR')}
            </span>
          </div>

          <div className="h-4 w-px bg-white/10" aria-hidden="true" />

          <div className="flex items-center gap-2" aria-label={`Kalan Hak: ${hud.lives}`}>
            <span className="text-xs text-slate-400 hidden sm:inline">Hak</span>
            {Math.max(hud.maxLivesBase, hud.lives) <= 6 ? (
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.max(hud.maxLivesBase, hud.lives) }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-2.5 h-2.5 rounded-full transition-opacity ${
                      i < hud.lives
                        ? 'bg-gradient-to-br from-white via-slate-300 to-slate-500 shadow-[0_0_6px_rgba(255,255,255,0.45)]'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-cyan-200 via-cyan-400 to-amber-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
            )}
            <span
              className={`font-mono-num text-xs font-bold ${
                hud.lives >= 10 ? 'text-cyan-300' : 'text-white'
              }`}
            >
              {hud.lives}
            </span>
          </div>
        </div>

        {/* Right: Primary Functional Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallHeaderButton onOpenIOSGuide={() => setIosGuideOpen(true)} />

          <button
            type="button"
            onClick={() => openModalSafely(() => setMarketModalTab('market'))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              hasEnoughForCrate
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-white/8 hover:bg-white/14 text-slate-200'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Market</span>
          </button>

          <button
            type="button"
            onClick={() => openModalSafely(() => setMarketModalTab('inventory'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Envanter</span>
            <span className="font-mono-num text-amber-300">
              {equippedIds.length}/{MAX_EQUIPPED_SLOTS}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openModalSafely(() => setLevelModalOpen(true))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Bölümler</span>
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-slate-200 transition-colors"
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {(hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="p-2 rounded-lg bg-white/8 hover:bg-white/14 text-slate-200 transition-colors"
              aria-label={hud.gameState === 'PAUSED' ? 'Devam Et' : 'Duraklat'}
              title={hud.gameState === 'PAUSED' ? 'Devam Et (P)' : 'Duraklat (P)'}
            >
              {hud.gameState === 'PAUSED' ? (
                <Play className="w-4 h-4 text-amber-400" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Arena Stage + Side Power Bar ("Yanda Güç Kullanma") */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row items-center justify-center gap-2 sm:gap-3 p-2 sm:p-3.5 overflow-hidden">
        <div className="relative flex-1 min-h-0 min-w-0 w-full md:w-auto h-full flex items-center justify-center">
          <div className="relative max-h-full max-w-full aspect-[4/3] h-full flex items-center justify-center rounded-xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-white/10">
            <canvas
              ref={canvasRef}
              onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX)}
              onPointerDown={(e) => {
                engineRef.current?.handlePointerMove(e.clientX);
                engineRef.current?.handlePrimaryAction();
              }}
              className="w-full h-full block touch-none cursor-crosshair"
            />

          {/* TITLE OVERLAY */}
          {hud.gameState === 'TITLE' && (
            <div className="absolute inset-0 bg-black/68 backdrop-blur-[3px] flex items-center justify-center p-5">
              <div className="w-full max-w-lg rounded-xl bg-[#13161c]/95 border border-white/12 p-6 sm:p-7 shadow-2xl">
                <div className="text-xs font-semibold text-amber-400 tracking-wide">
                  Klasik DX-Ball Deneyimi · 10 Bölüm
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-1">
                  DX-Ball: Altın Kırıcı
                </h1>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Raketi fare veya ok tuşlarıyla yönet, tuğlaları kırarak vuruş başına{' '}
                  <span className="font-mono-num font-bold text-amber-300">
                    +{modifiers.coinPerHit} Coin
                  </span>{' '}
                  kazan. Her bölümde{' '}
                  <span className="font-mono-num font-bold text-white">{modifiers.startingLives}</span>{' '}
                  hakkın var; 100 Coin ile Marketten kasa açıp 5 envanter slotunu güçlendir.
                </p>

                {/* Theme Picker */}
                <div className="mt-5">
                  <div className="text-xs font-medium text-slate-400 mb-2">Gerçekçi Grafik Teması</div>
                  <div className="grid grid-cols-3 gap-2">
                    {THEME_LIST.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemeId(t.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left ${
                          themeId === t.id
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="truncate">{t.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Speed Mode Picker */}
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-400">Top Hızı Modu</span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-black/45 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setSpeedMode('progressive')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        speedMode === 'progressive'
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Bölümle Artan
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpeedMode('fixed')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        speedMode === 'fixed'
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Sabit Hız
                    </button>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startLevel(hud.levelIndex)}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Oyuna Başla (Bölüm {hud.levelIndex + 1})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLevelModalOpen(true)}
                    className="px-4 py-3 rounded-lg bg-white/10 hover:bg-white/16 text-white font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Bölümler
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketModalTab('market')}
                    className="px-4 py-3 rounded-lg bg-white/10 hover:bg-white/16 text-amber-300 font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Market
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                  <span>Yıldızlı giriş sinematiğini tekrar izle</span>
                  <button
                    type="button"
                    onClick={() => setShowIntro(true)}
                    className="text-slate-300 hover:text-amber-300 font-semibold transition-colors"
                  >
                    Girişi İzle
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PAUSED OVERLAY */}
          {hud.gameState === 'PAUSED' && !levelModalOpen && marketModalTab === null && (
            <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-5">
              <div className="w-full max-w-sm rounded-xl bg-[#13161c]/95 border border-white/12 p-6 text-center shadow-2xl">
                <h2 className="font-display text-2xl font-bold text-white">Oyun Duraklatıldı</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Bölüm {hud.levelIndex + 1} · {hud.levelName} · Kalan Tuğla: {hud.bricksRemaining}
                </p>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
                  >
                    Devam Et
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.restartCurrentLevel()}
                    className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-white font-semibold text-sm transition-colors"
                  >
                    Bölümü Tekrarla
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalSafely(() => setMarketModalTab('market'))}
                    className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-amber-300 font-semibold text-sm transition-colors"
                  >
                    Market & Envanter
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="w-full py-2 rounded-lg text-slate-400 hover:text-white text-xs font-medium transition-colors"
                  >
                    Ana Menüye Dön
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LEVEL WON / GRAND VICTORY OVERLAY ("Kazandın!") */}
          {(hud.gameState === 'LEVEL_WON' || hud.gameState === 'GAME_WON') && (
            <div className="absolute inset-0 bg-black/68 backdrop-blur-[2px] flex items-center justify-center p-5">
              <div className="w-full max-w-md rounded-xl bg-[#13161c]/95 border border-amber-400/45 p-7 text-center shadow-2xl">
                <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mb-3">
                  <Trophy className="w-6 h-6 text-amber-400" />
                </div>
                <h2 className="font-display text-4xl font-extrabold text-amber-300 tracking-tight">
                  Kazandın!
                </h2>
                <p className="text-sm text-slate-200 mt-1.5">
                  {hud.gameState === 'GAME_WON'
                    ? '10 bölümün tamamındaki tüm tuğlaları başarıyla kırdın!'
                    : `Bölüm ${hud.levelIndex + 1} (${hud.levelName}) tüm tuğlaları temizledin.`}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg bg-black/35 border border-white/10 p-3.5">
                  <div>
                    <div className="text-[11px] text-slate-400">Bu Bölüm</div>
                    <div className="font-mono-num text-sm font-bold text-amber-300 mt-0.5">
                      +{hud.levelCoins} Coin
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Toplam Coin</div>
                    <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                      {walletCoins.toLocaleString('tr-TR')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Kalan Hak</div>
                    <div className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
                      {hud.lives}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                  {hud.gameState === 'LEVEL_WON' ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.nextLevel()}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                    >
                      Sonraki Bölüm ({hud.levelIndex + 2}/{LEVELS.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startLevel(0)}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                    >
                      Yeniden Oyna
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMarketModalTab('market')}
                    className="py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/16 text-amber-300 font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    Market ({CRATE_COST} Coin)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME OVER OVERLAY */}
          {hud.gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-black/72 backdrop-blur-[2px] flex items-center justify-center p-5">
              <div className="w-full max-w-sm rounded-xl bg-[#13161c]/95 border border-rose-500/35 p-6 text-center shadow-2xl">
                <h2 className="font-display text-3xl font-extrabold text-white">Oyun Bitti</h2>
                <p className="text-sm text-slate-300 mt-1.5">
                  Bölüm {hud.levelIndex + 1} · {hud.levelName} bölümünde hakların tükendi.
                </p>

                <div className="mt-4 flex items-center justify-center gap-4 text-xs text-slate-300 font-mono-num">
                  <span>Kazanılan: +{hud.levelCoins} Coin</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Toplam: {walletCoins} Coin</span>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.restartCurrentLevel()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Bölümü Tekrarla ({modifiers.startingLives} Hak)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketModalTab('market')}
                    className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-amber-300 font-semibold text-sm transition-colors"
                  >
                    Marketten Güç Al
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="w-full py-2 rounded-lg text-slate-400 hover:text-white text-xs font-medium transition-colors"
                  >
                    Ana Menü
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Right Side / Bottom Mobile Active Power Usage Panel */}
        <SidePowerBar
          equippedIds={equippedIds}
          slotSkills={hud.slotSkills}
          gameState={hud.gameState}
          panelBg={currentTheme.panelBg}
          panelBorder={currentTheme.panelBorder}
          onTriggerSlot={(idx) => engineRef.current?.triggerEquippedPower(idx)}
          onOpenInventory={() => openModalSafely(() => setMarketModalTab('inventory'))}
        />
      </main>

      {/* Bottom Live Control & Active Buffs Strip */}
      <footer
        style={{
          backgroundColor: currentTheme.panelBg,
          borderColor: currentTheme.panelBorder,
        }}
        className="h-11 shrink-0 px-4 lg:px-6 border-t flex items-center justify-between gap-4 text-xs"
      >
        {/* Left: Instant Theme & Speed Controls */}
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="flex items-center gap-1">
            {THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  themeId === t.id
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.shortName}
              </button>
            ))}
          </div>

          <div className="h-3.5 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setSpeedMode((m) => (m === 'progressive' ? 'fixed' : 'progressive'))}
            className="hidden sm:inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            title="Top hızı modunu değiştir"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
            <span>{speedMode === 'progressive' ? 'Hız: Artan' : 'Hız: Sabit'}</span>
          </button>
        </div>

        {/* Center: Live Active Power-Up Timers, Godly Skills, or Brick Progress */}
        <div className="flex items-center gap-3 font-mono-num text-xs whitespace-nowrap">
          {hud.activeTimers.safetyWall > 0 && (
            <span className="text-cyan-300 font-bold">
              Duvar {hud.activeTimers.safetyWall.toFixed(1)}s
            </span>
          )}
          {hud.hasSafetyWallSkill &&
            hud.activeTimers.safetyWall <= 0 &&
            hud.gameState === 'PLAYING' && (
              <button
                type="button"
                onClick={() => engineRef.current?.activateSafetyWallSkill()}
                disabled={hud.safetyWallCooldown > 0}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                  hud.safetyWallCooldown > 0
                    ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                    : 'bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-200'
                }`}
              >
                {hud.safetyWallCooldown > 0
                  ? `Duvar (${Math.ceil(hud.safetyWallCooldown)}s)`
                  : '10sn Duvar Aç (E)'}
              </button>
            )}
          {hud.yellowLaserActive && (
            <span className="text-yellow-300 font-bold">Sarı Lazer</span>
          )}
          {hud.activeTimers.slowball > 0 && (
            <span className="text-sky-400 font-semibold">
              Yavaş {Math.ceil(hud.activeTimers.slowball)}s
            </span>
          )}
          {hud.activeTimers.coin2x > 0 && (
            <span className="text-amber-300 font-bold">
              2x Coin {Math.ceil(hud.activeTimers.coin2x)}s
            </span>
          )}
          {hud.activeTimers.expand > 0 && (
            <span className="text-emerald-400 font-semibold">
              Geniş {Math.ceil(hud.activeTimers.expand)}s
            </span>
          )}
          {hud.activeTimers.fireball > 0 && (
            <span className="text-orange-400 font-semibold">
              Ateş {Math.ceil(hud.activeTimers.fireball)}s
            </span>
          )}
          {hud.activeTimers.laser > 0 && (
            <span className="text-rose-400 font-semibold">
              Lazer {hud.activeTimers.laser >= 900 ? '∞' : `${Math.ceil(hud.activeTimers.laser)}s`}
            </span>
          )}
          {hud.activeTimers.expand === 0 &&
            hud.activeTimers.fireball === 0 &&
            hud.activeTimers.laser === 0 &&
            hud.activeTimers.safetyWall === 0 &&
            hud.activeTimers.slowball === 0 &&
            hud.activeTimers.coin2x === 0 &&
            !hud.yellowLaserActive && (
              <span className="text-slate-400">
                Tuğla: <span className="text-slate-200">{hud.bricksRemaining}</span> /{' '}
                {hud.totalBreakableBricks}
              </span>
            )}
        </div>

        {/* Right: Concise Controls Hint */}
        <div className="hidden lg:flex items-center gap-2 text-slate-400 whitespace-nowrap">
          <span>Fare veya ← →</span>
          <span aria-hidden="true">·</span>
          <span>1–5: Yandaki Güçler</span>
          <span aria-hidden="true">·</span>
          <span>P: Duraklat</span>
        </div>
      </footer>

      {/* Level Selector Modal */}
      {levelModalOpen && (
        <LevelSelectModal
          currentLevelIndex={hud.levelIndex}
          completedLevels={completedLevels}
          themeId={themeId}
          onSelectLevel={handleSelectLevel}
          onClose={closeAllModals}
        />
      )}

      {/* Market & 5-Slot Inventory Modal */}
      {marketModalTab !== null && (
        <MarketInventoryModal
          initialTab={marketModalTab}
          coins={walletCoins}
          inventoryCounts={inventoryCounts}
          equippedIds={equippedIds}
          luckCharges={luckCharges}
          totalSummons={totalSummons}
          onSummonBatch={handleSummonBatch}
          onBuyLuckBoost={handleBuyLuckBoost}
          onToggleEquip={handleToggleEquip}
          onSellDuplicate={handleSellDuplicate}
          onSellAllDuplicates={handleSellAllDuplicates}
          onClose={closeAllModals}
        />
      )}

      {/* Android Auto-Install Banner, iPhone Safari Install Guide & Offline Indicator */}
      <PWAInstallOverlay
        introActive={showIntro}
        forceIOSGuide={iosGuideOpen}
        onCloseIOSGuide={() => setIosGuideOpen(false)}
      />
      <OfflineIndicator />

      {/* Cinematic Opening Intro Animation */}
      {showIntro && <IntroAnimation onComplete={() => setShowIntro(false)} />}
    </div>
  );
}
