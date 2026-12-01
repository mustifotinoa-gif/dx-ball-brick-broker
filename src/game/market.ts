import { EquippedModifiers, InventoryPower, RarityId } from './types';

export const CRATE_COST = 100;
export const CRATE_10_COST = 900;
export const LUCK_BOOST_COST = 150;
export const LUCK_BOOST_CHARGES = 5;
export const MAX_EQUIPPED_SLOTS = 5;

export interface RarityConfig {
  id: RarityId;
  label: string;
  weight: number;
  displayChance: string;
  color: string;
  bgTint: string;
  borderColor: string;
  glowColor: string;
}

export const RARITY_CONFIG: Record<RarityId, RarityConfig> = {
  basic: {
    id: 'basic',
    label: 'Basic',
    weight: 56,
    displayChance: '%56',
    color: '#cbd5e1',
    bgTint: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.35)',
    glowColor: 'rgba(148, 163, 184, 0.25)',
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    weight: 53,
    displayChance: '%53',
    color: '#60a5fa',
    bgTint: 'rgba(59, 130, 246, 0.14)',
    borderColor: 'rgba(96, 165, 250, 0.44)',
    glowColor: 'rgba(59, 130, 246, 0.32)',
  },
  epic: {
    id: 'epic',
    label: 'Epic',
    weight: 20,
    displayChance: '%20',
    color: '#c084fc',
    bgTint: 'rgba(168, 85, 247, 0.16)',
    borderColor: 'rgba(192, 132, 252, 0.5)',
    glowColor: 'rgba(168, 85, 247, 0.38)',
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary',
    weight: 1,
    displayChance: '%1',
    color: '#fbbf24',
    bgTint: 'rgba(245, 158, 11, 0.17)',
    borderColor: 'rgba(251, 191, 36, 0.6)',
    glowColor: 'rgba(245, 158, 11, 0.48)',
  },
  mythic: {
    id: 'mythic',
    label: 'Mythic',
    weight: 0.1,
    displayChance: '%0.1',
    color: '#fb7185',
    bgTint: 'rgba(225, 29, 72, 0.2)',
    borderColor: 'rgba(251, 113, 133, 0.72)',
    glowColor: 'rgba(225, 29, 72, 0.58)',
  },
  godly: {
    id: 'godly',
    label: 'Godly',
    weight: 0.01,
    displayChance: '%0.01',
    color: '#22d3ee',
    bgTint: 'rgba(6, 182, 212, 0.22)',
    borderColor: 'rgba(34, 211, 238, 0.82)',
    glowColor: 'rgba(34, 211, 238, 0.68)',
  },
};

export const RARITY_ORDER: RarityId[] = ['basic', 'rare', 'epic', 'legendary', 'mythic', 'godly'];

export const POWER_CATALOG: InventoryPower[] = [
  // BASIC (6 güç — Weight 56)
  {
    id: 'basic_wide_1',
    name: 'Geniş Raket I',
    rarity: 'basic',
    shortTag: '+%12 Raket',
    description: 'Raket genişliğini kalıcı olarak %12 artırır.',
    sellValue: 25,
    effect: { paddleWidthBonus: 0.12 },
  },
  {
    id: 'basic_magnet_slow',
    name: 'Yavaş Kapsül',
    rarity: 'basic',
    shortTag: '-%18 Düşüş',
    description: 'Tuğlalardan düşen kapsüller %18 daha yavaş iner.',
    sellValue: 25,
    effect: { capsuleSlowFactor: 0.18 },
  },
  {
    id: 'basic_lucky_drop',
    name: 'Şanslı Kırış',
    rarity: 'basic',
    shortTag: '+%7 Kapsül',
    description: 'Tuğlalardan güçlendirici düşme ihtimalini %7 artırır.',
    sellValue: 25,
    effect: { powerUpDropBonus: 0.07 },
  },
  {
    id: 'basic_fast_laser',
    name: 'Seri Lazer',
    rarity: 'basic',
    shortTag: '+%22 Atış',
    description: 'Lazer aktifken atış hızını %22 artırır.',
    sellValue: 25,
    effect: { laserFireRateBonus: 0.22 },
  },
  {
    id: 'basic_big_ball',
    name: 'Büyük Top I',
    rarity: 'basic',
    shortTag: '+%16 Top Boyutu',
    description: 'Top boyutunu %16 büyütür, tuğla isabetini kolaylaştırır.',
    sellValue: 25,
    effect: { ballSizeBonus: 0.16 },
  },
  {
    id: 'basic_coin_spark',
    name: 'Bakır Bereket',
    rarity: 'basic',
    shortTag: '+1 Coin · +%4 Kapsül',
    description: 'Her tuğla vuruşunda +1 ekstra Coin ve +%4 kapsül düşme şansı verir.',
    sellValue: 30,
    effect: { coinBonusPerHit: 1, powerUpDropBonus: 0.04 },
  },

  // RARE (6 güç — Weight 53)
  {
    id: 'rare_wide_2',
    name: 'Geniş Raket II',
    rarity: 'rare',
    shortTag: '+%22 Raket',
    description: 'Raket genişliğini kalıcı olarak %22 artırır.',
    sellValue: 45,
    effect: { paddleWidthBonus: 0.22 },
  },
  {
    id: 'rare_gold_touch',
    name: 'Altın Dokunuş',
    rarity: 'rare',
    shortTag: '+2 Coin/Vuruş',
    description: 'Her tuğla vuruşunda taban 10 Coin üzerine +2 Coin ekler.',
    sellValue: 45,
    effect: { coinBonusPerHit: 2 },
  },
  {
    id: 'rare_double_start',
    name: 'İkiz Başlangıç',
    rarity: 'rare',
    shortTag: '2 Topla Başla',
    description: 'Her bölüme tek top yerine 2 topla başlarsın.',
    sellValue: 50,
    effect: { startingBalls: 2 },
  },
  {
    id: 'rare_armor_pierce',
    name: 'Zırh Delici',
    rarity: 'rare',
    shortTag: '%35 Çift Hasar',
    description: 'Zırhlı tuğlalara %35 ihtimalle tek vuruşta çift hasar verir.',
    sellValue: 50,
    effect: { armoredDoubleHitChance: 0.35 },
  },
  {
    id: 'rare_magnet_pull',
    name: 'Kapsül Mıknatısı',
    rarity: 'rare',
    shortTag: 'Mıknatıslı Çekim',
    description: 'Düşen tüm güçlendirici kapsülleri raketine doğru manyetik olarak çeker.',
    sellValue: 55,
    effect: { capsuleMagnet: true },
  },
  {
    id: 'rare_fire_spark',
    name: 'Kıvılcım Başlangıcı',
    rarity: 'rare',
    shortTag: '9sn Ateş Topu',
    description: 'Her bölüme 9 saniyelik Ateş Topu etkisiyle başlarsın.',
    sellValue: 55,
    effect: { startFireballSeconds: 9 },
  },

  // EPIC (6 güç — Weight 20)
  {
    id: 'epic_laser_start',
    name: 'Lazer Uzmanı',
    rarity: 'epic',
    shortTag: '18sn Lazer',
    description: 'Her bölüme 18 saniyelik aktif Lazer toplarıyla başlarsın.',
    sellValue: 90,
    effect: { startLaserSeconds: 18 },
  },
  {
    id: 'epic_shockwave',
    name: 'Şok Dalgası',
    rarity: 'epic',
    shortTag: '%16 Sıçrama',
    description: 'Kırılan her tuğla %16 ihtimalle yanındaki bir tuğlaya da hasar verir.',
    sellValue: 95,
    effect: { chainSplashChance: 0.16 },
  },
  {
    id: 'epic_gold_rain',
    name: 'Altın Yağmuru',
    rarity: 'epic',
    shortTag: '+5 Coin/Vuruş',
    description: 'Her tuğla vuruşunda +5 ekstra Coin (toplam 15 Coin) kazandırır.',
    sellValue: 100,
    effect: { coinBonusPerHit: 5 },
  },
  {
    id: 'epic_extra_life',
    name: 'Koruyucu Kalkan',
    rarity: 'epic',
    shortTag: '+1 Başlangıç Hakkı',
    description: 'Her bölüme 3 yerine +1 ekstra hakla (4 hak) başlarsın.',
    sellValue: 100,
    effect: { extraStartingLives: 1 },
  },
  {
    id: 'epic_giant_ball',
    name: 'Dev Demir Top',
    rarity: 'epic',
    shortTag: '+%30 Top · %40 Zırh',
    description: 'Top boyutunu %30 büyütür ve zırhlı tuğlalara %40 ihtimalle çift hasar verir.',
    sellValue: 105,
    effect: { ballSizeBonus: 0.3, armoredDoubleHitChance: 0.4 },
  },
  {
    id: 'epic_auto_turret',
    name: 'Otomatik Lazer',
    rarity: 'epic',
    shortTag: '20sn Oto-Ateş',
    description: 'Her bölümde 20 saniye boyunca kendiliğinden ateş eden otomatik lazer açar.',
    sellValue: 110,
    effect: { startLaserSeconds: 20, autoLaser: true },
  },

  // LEGENDARY (6 güç — Weight 1)
  {
    id: 'legendary_phoenix',
    name: 'Anka Alevi',
    rarity: 'legendary',
    shortTag: '16sn Ateş · +%40 Süre',
    description: 'Her bölüme 16 saniyelik Ateş Topu ile başlarsın ve tüm kapsüller %40 uzun sürer.',
    sellValue: 260,
    effect: { startFireballSeconds: 16, powerUpDurationBonus: 0.4 },
  },
  {
    id: 'legendary_treasury',
    name: 'Kraliyet Hazinesi',
    rarity: 'legendary',
    shortTag: '+10 Coin/Vuruş',
    description: 'Her tuğla vuruşunda +10 ekstra Coin kazandırır (vuruş başına 20 Coin!).',
    sellValue: 280,
    effect: { coinBonusPerHit: 10 },
  },
  {
    id: 'legendary_trinity',
    name: 'Üçlü Fırtına',
    rarity: 'legendary',
    shortTag: '3 Topla Başla · +%15 Raket',
    description: 'Her bölüme 3 topla birden başlarsın ve raket +%15 genişler.',
    sellValue: 280,
    effect: { startingBalls: 3, paddleWidthBonus: 0.15 },
  },
  {
    id: 'legendary_titan_paddle',
    name: 'Titan Kalkanı',
    rarity: 'legendary',
    shortTag: '+%32 Raket · +1 Hak · Mıknatıs',
    description: 'Raket genişliğini %32 artırır, +1 başlangıç hakkı ve kapsül mıknatısı kazandırır.',
    sellValue: 290,
    effect: { paddleWidthBonus: 0.32, extraStartingLives: 1, capsuleMagnet: true },
  },
  {
    id: 'legendary_steel_crusher',
    name: 'Çelik Kıran',
    rarity: 'legendary',
    shortTag: 'Çelik Kırar · %65 Zırh',
    description: 'Kırılmaz çelik blokları bile kırabilmeni sağlar ve zırhlı tuğlalara %65 çift hasar verir.',
    sellValue: 300,
    effect: { steelBreaker: true, armoredDoubleHitChance: 0.65 },
  },
  {
    id: 'legendary_storm_barrage',
    name: 'Lazer Fırtınası',
    rarity: 'legendary',
    shortTag: 'Kalıcı Oto-Lazer · +%30 Hız',
    description: 'Her bölümde kalıcı otomatik lazer tareti ve %30 daha hızlı atış hızı sağlar.',
    sellValue: 310,
    effect: { startLaserSeconds: 999, autoLaser: true, laserFireRateBonus: 0.3 },
  },

  // MYTHIC (4 güç — Weight 0.1)
  {
    id: 'mythic_midas',
    name: 'Midas Çekici',
    rarity: 'mythic',
    shortTag: '+20 Coin · +2 Hak · 2x Zırh',
    description:
      'Her vuruşta +20 ekstra Coin, +%28 raket, +2 başlangıç hakkı ve zırhlı tuğlalara %100 çift hasar.',
    sellValue: 850,
    effect: {
      coinBonusPerHit: 20,
      paddleWidthBonus: 0.28,
      extraStartingLives: 2,
      armoredDoubleHitChance: 1.0,
    },
  },
  {
    id: 'mythic_cataclysm',
    name: 'Kıyamet Çekirdeği',
    rarity: 'mythic',
    shortTag: '3 Ateş Topu · Kalıcı Lazer',
    description:
      'Her bölüme 3 Ateş Topu ve kalıcı Lazer toplarıyla başlarsın; kırılan tuğlalar %30 ihtimalle sıçrar.',
    sellValue: 900,
    effect: {
      startingBalls: 3,
      startFireballSeconds: 22,
      startLaserSeconds: 999,
      chainSplashChance: 0.3,
    },
  },
  {
    id: 'mythic_kronos',
    name: 'Kronos Küresi',
    rarity: 'mythic',
    shortTag: '+%40 Dev Top · Çelik Kırar · +15 Coin',
    description:
      'Dev %40 büyük top, kırılmaz çelik blokları tek vuruşta kırar, +15 Coin/vuruş ve kapsül mıknatısı verir.',
    sellValue: 920,
    effect: {
      ballSizeBonus: 0.4,
      steelBreaker: true,
      coinBonusPerHit: 15,
      capsuleMagnet: true,
    },
  },
  {
    id: 'mythic_valkyrie',
    name: 'Altın Valkür',
    rarity: 'mythic',
    shortTag: '3 Top · Oto-Lazer · +18 Coin · +2 Hak',
    description:
      'Her bölüme 3 top, +%35 raket, kalıcı otomatik lazer, +18 Coin/vuruş ve +2 başlangıç hakkıyla başlarsın.',
    sellValue: 980,
    effect: {
      startingBalls: 3,
      paddleWidthBonus: 0.35,
      startLaserSeconds: 999,
      autoLaser: true,
      coinBonusPerHit: 18,
      extraStartingLives: 2,
    },
  },

  // GODLY (3 Süper Güç — Weight 0.01 / %0.01)
  {
    id: 'godly_ten_lives',
    name: 'Tanrısal 10 Hak',
    rarity: 'godly',
    shortTag: 'Süper Güç · 10 Hak',
    description:
      'Süper Güç: Her bölüme tam 10 hak ile başlarsın. Kolay kolay yenilmezsin!',
    sellValue: 2500,
    effect: {
      minStartingLives: 10,
    },
  },
  {
    id: 'godly_yellow_laser',
    name: 'Sarı Düz Lazer',
    rarity: 'godly',
    shortTag: 'Süper Güç · Sarı Düz Işın',
    description:
      'Süper Güç: Raketten yukarıya dümdüz direkt ateş eden parlak sarı lazer ışını açar.',
    sellValue: 2600,
    effect: {
      yellowDirectLaser: true,
    },
  },
  {
    id: 'godly_safety_wall',
    name: '10 Sn Koruma Duvarı',
    rarity: 'godly',
    shortTag: 'Süper Güç · 10sn Alt Duvar',
    description:
      'Süper Güç: Topun düşmesini engelleyen koruma duvarını 10 saniyeliğine aktif eder (E tuşu / butonla tekrar açılır).',
    sellValue: 2500,
    effect: {
      startSafetyWallSeconds: 10,
      safetyWallSkill: true,
    },
  },
];

export const POWER_BY_ID: Record<string, InventoryPower> = Object.fromEntries(
  POWER_CATALOG.map((p) => [p.id, p]),
);

export interface FeaturedBanner {
  godly: InventoryPower;
  mythic: InventoryPower;
  legendary: InventoryPower;
  epic: InventoryPower;
}

export function getFeaturedBanner(rotationTick: number): FeaturedBanner {
  const godlies = POWER_CATALOG.filter((p) => p.rarity === 'godly');
  const mythics = POWER_CATALOG.filter((p) => p.rarity === 'mythic');
  const legendaries = POWER_CATALOG.filter((p) => p.rarity === 'legendary');
  const epics = POWER_CATALOG.filter((p) => p.rarity === 'epic');

  return {
    godly: godlies[rotationTick % godlies.length],
    mythic: mythics[rotationTick % mythics.length],
    legendary: legendaries[rotationTick % legendaries.length],
    epic: epics[rotationTick % epics.length],
  };
}

/**
 * Weighted crate roll using exact user-specified weights:
 * Basic: 56, Rare: 53, Epic: 20, Legendary: 1, Mythic: 0.1, Godly: 0.01
 */
export function rollCratePower(options?: {
  luckBoost?: boolean;
  featured?: FeaturedBanner;
}): InventoryPower {
  const luckMult = options?.luckBoost ? 2 : 1;
  const weights: Record<RarityId, number> = {
    basic: RARITY_CONFIG.basic.weight,
    rare: RARITY_CONFIG.rare.weight,
    epic: RARITY_CONFIG.epic.weight,
    legendary: RARITY_CONFIG.legendary.weight * luckMult,
    mythic: RARITY_CONFIG.mythic.weight * luckMult,
    godly: RARITY_CONFIG.godly.weight * luckMult,
  };

  const totalWeight =
    weights.basic +
    weights.rare +
    weights.epic +
    weights.legendary +
    weights.mythic +
    weights.godly;
  const roll = Math.random() * totalWeight;

  let cursor = 0;
  let chosenRarity: RarityId = 'basic';
  const reversed: RarityId[] = ['godly', 'mythic', 'legendary', 'epic', 'rare', 'basic'];
  for (const r of reversed) {
    cursor += weights[r];
    if (roll < cursor) {
      chosenRarity = r;
      break;
    }
  }

  if (options?.featured && Math.random() < 0.65) {
    if (chosenRarity === 'godly') return options.featured.godly;
    if (chosenRarity === 'mythic') return options.featured.mythic;
    if (chosenRarity === 'legendary') return options.featured.legendary;
    if (chosenRarity === 'epic') return options.featured.epic;
  }

  const pool = POWER_CATALOG.filter((p) => p.rarity === chosenRarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function computeEquippedModifiers(equippedIds: string[]): EquippedModifiers {
  let paddleWidthBonus = 0;
  let capsuleSlowFactor = 0;
  let powerUpDropBonus = 0;
  let laserFireRateBonus = 0;
  let coinBonusPerHit = 0;
  let startingBalls = 1;
  let armoredDoubleHitChance = 0;
  let startLaserSeconds = 0;
  let startFireballSeconds = 0;
  let powerUpDurationBonus = 0;
  let chainSplashChance = 0;
  let extraStartingLives = 0;
  let minStartingLives = 0;
  let ballSizeBonus = 0;
  let capsuleMagnet = false;
  let steelBreaker = false;
  let autoLaser = false;
  let yellowDirectLaser = false;
  let startSafetyWallSeconds = 0;
  let safetyWallSkill = false;

  for (const id of equippedIds.slice(0, MAX_EQUIPPED_SLOTS)) {
    const power = POWER_BY_ID[id];
    if (!power) continue;
    const e = power.effect;
    if (e.paddleWidthBonus) paddleWidthBonus += e.paddleWidthBonus;
    if (e.capsuleSlowFactor) capsuleSlowFactor = Math.min(0.45, capsuleSlowFactor + e.capsuleSlowFactor);
    if (e.powerUpDropBonus) powerUpDropBonus += e.powerUpDropBonus;
    if (e.laserFireRateBonus) laserFireRateBonus += e.laserFireRateBonus;
    if (e.coinBonusPerHit) coinBonusPerHit += e.coinBonusPerHit;
    if (e.startingBalls) startingBalls = Math.max(startingBalls, e.startingBalls);
    if (e.armoredDoubleHitChance) {
      armoredDoubleHitChance = Math.min(1, armoredDoubleHitChance + e.armoredDoubleHitChance);
    }
    if (e.startLaserSeconds) {
      startLaserSeconds = Math.max(startLaserSeconds, e.startLaserSeconds);
    }
    if (e.startFireballSeconds) {
      startFireballSeconds = Math.max(startFireballSeconds, e.startFireballSeconds);
    }
    if (e.powerUpDurationBonus) powerUpDurationBonus += e.powerUpDurationBonus;
    if (e.chainSplashChance) {
      chainSplashChance = Math.min(0.6, chainSplashChance + e.chainSplashChance);
    }
    if (e.extraStartingLives) extraStartingLives += e.extraStartingLives;
    if (e.minStartingLives) minStartingLives = Math.max(minStartingLives, e.minStartingLives);
    if (e.ballSizeBonus) ballSizeBonus += e.ballSizeBonus;
    if (e.capsuleMagnet) capsuleMagnet = true;
    if (e.steelBreaker) steelBreaker = true;
    if (e.autoLaser) autoLaser = true;
    if (e.yellowDirectLaser) yellowDirectLaser = true;
    if (e.startSafetyWallSeconds) {
      startSafetyWallSeconds = Math.max(startSafetyWallSeconds, e.startSafetyWallSeconds);
    }
    if (e.safetyWallSkill) safetyWallSkill = true;
  }

  const baseLivesWithExtra = Math.min(6, 3 + extraStartingLives);
  const startingLives =
    minStartingLives > 0
      ? Math.min(15, minStartingLives + extraStartingLives)
      : baseLivesWithExtra;

  return {
    paddleWidthMultiplier: Math.min(1.75, 1 + paddleWidthBonus),
    capsuleFallMultiplier: Math.max(0.55, 1 - capsuleSlowFactor),
    powerUpDropBonus: Math.min(0.32, powerUpDropBonus),
    laserCooldownMultiplier: Math.max(0.4, 1 / (1 + laserFireRateBonus)),
    coinPerHit: 10 + coinBonusPerHit,
    startingBalls,
    armoredDoubleHitChance,
    startLaserSeconds,
    startFireballSeconds,
    powerUpDurationMultiplier: 1 + powerUpDurationBonus,
    chainSplashChance,
    startingLives,
    ballSizeMultiplier: Math.min(1.55, 1 + ballSizeBonus),
    capsuleMagnet,
    steelBreaker,
    autoLaser,
    yellowDirectLaser,
    startSafetyWallSeconds,
    safetyWallSkill,
  };
}
