export type GameState =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_WON'
  | 'GAME_WON'
  | 'GAME_OVER';

export type ThemeId = 'metal' | 'stone' | 'marble';

export type SpeedMode = 'progressive' | 'fixed';

export type BrickKind = 'standard' | 'armored2' | 'armored3' | 'tnt' | 'steel';

export type PowerUpType = 'slowball' | 'lightning' | 'coin2x' | 'split';

export type RarityId = 'basic' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'godly';

export interface PowerEffect {
  paddleWidthBonus?: number; // e.g. 0.12 = +12%
  capsuleSlowFactor?: number; // e.g. 0.15 = 15% slower falling capsules
  powerUpDropBonus?: number; // e.g. 0.06 = +6% drop rate
  laserFireRateBonus?: number; // e.g. 0.2 = 20% faster fire rate
  coinBonusPerHit?: number; // extra coins added to base 10 coin
  startingBalls?: number; // 2 or 3 balls on level start
  armoredDoubleHitChance?: number; // 0..1 chance to deal 2 dmg to armored bricks
  startLaserSeconds?: number; // start level with laser active (999 = permanent)
  startFireballSeconds?: number; // start level with fireball active
  powerUpDurationBonus?: number; // e.g. 0.4 = +40% duration
  chainSplashChance?: number; // 0..1 chance for broken brick to damage neighbor
  extraStartingLives?: number; // added to base 3 lives per level
  minStartingLives?: number; // guarantees at least N starting lives (e.g. 10 for Godly Super Power)
  ballSizeBonus?: number; // e.g. 0.25 = +25% bigger ball
  capsuleMagnet?: boolean; // pulls falling power-up capsules toward paddle
  steelBreaker?: boolean; // allows breaking indestructible steel blocks
  autoLaser?: boolean; // fires lasers automatically while laser is active
  yellowDirectLaser?: boolean; // fires straight yellow direct laser beam upward from paddle
  startSafetyWallSeconds?: number; // activates bottom safety wall for N seconds
  safetyWallSkill?: boolean; // allows reactivating 10s safety wall with E / button
}

export interface InventoryPower {
  id: string;
  name: string;
  rarity: RarityId;
  shortTag: string;
  description: string;
  sellValue: number;
  effect: PowerEffect;
}

export interface EquippedModifiers {
  paddleWidthMultiplier: number;
  capsuleFallMultiplier: number;
  powerUpDropBonus: number;
  laserCooldownMultiplier: number;
  coinPerHit: number;
  startingBalls: number;
  armoredDoubleHitChance: number;
  startLaserSeconds: number;
  startFireballSeconds: number;
  powerUpDurationMultiplier: number;
  chainSplashChance: number;
  startingLives: number;
  ballSizeMultiplier: number;
  capsuleMagnet: boolean;
  steelBreaker: boolean;
  autoLaser: boolean;
  yellowDirectLaser: boolean;
  startSafetyWallSeconds: number;
  safetyWallSkill: boolean;
}

export interface Brick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  colorIndex: number;
  hitFlash: number;
  crackSeed: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  stuckToPaddle: boolean;
  stuckOffset: number;
  fireball: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  baseWidth: number;
  targetWidth: number;
  height: number;
  vx: number;
  laserActive: boolean;
  laserCooldown: number;
  hitRecoil: number;
}

export interface PowerUpCapsule {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  type: PowerUpType;
  phase: number;
}

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  secondaryColor?: string;
  shape: 'shard' | 'spark' | 'smoke' | 'coin';
  gravity: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingReward {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  isCoin: boolean;
  color: string;
}

export interface YellowLaserBeam {
  x: number;
  topY: number;
  bottomY: number;
  intensity: number; // 0..1 visual brightness pulse
  hitBrick: boolean;
}

export interface ActiveTimers {
  expand: number;
  fireball: number;
  laser: number;
  safetyWall: number;
  slowball: number;
  coin2x: number;
}

export interface SlotSkillState {
  powerId: string;
  cooldown: number;
  maxCooldown: number;
  activeRemaining: number;
}

export interface LevelDefinition {
  id: number;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  layout: string[];
}

export interface HudSnapshot {
  gameState: GameState;
  levelIndex: number;
  levelName: string;
  levelRows: number;
  coins: number;
  levelCoins: number;
  highCoins: number;
  lives: number;
  maxLivesBase: number;
  bricksRemaining: number;
  totalBreakableBricks: number;
  activeTimers: ActiveTimers;
  safetyWallCooldown: number;
  hasSafetyWallSkill: boolean;
  yellowLaserActive: boolean;
  slotSkills: SlotSkillState[];
  ballStuck: boolean;
}
