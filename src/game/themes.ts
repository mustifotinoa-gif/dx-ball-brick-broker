import { ThemeId } from './types';

export interface BrickPalette {
  base: string;
  light: string;
  dark: string;
  specular: string;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
  backdropImage: string;
  cropRect?: { sx: number; sy: number; sw: number; sh: number };
  arenaFallbackBg: string;
  frameOuter: string;
  frameInner: string;
  frameAccent: string;
  pageBg: string;
  panelBg: string;
  panelBorder: string;
  accentColor: string;
  brickTextureStyle: 'ceramic' | 'clay' | 'marble';
  standardPalette: BrickPalette[];
  armored2: BrickPalette;
  armored3: BrickPalette;
  steel: BrickPalette;
  tnt: BrickPalette;
  paddleBody: [string, string, string];
  paddleEdge: string;
  paddleGlow: string;
  ballCore: string;
  ballMid: string;
  ballEdge: string;
  ballTrail: string;
  ambientTint: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  metal: {
    id: 'metal',
    name: 'Metal & Seramik',
    shortName: 'Metal',
    description: 'Fırçalanmış titanyum arena, parlak sırlı seramik tuğlalar ve krom top.',
    backdropImage: '/src/assets/images/arena_metal_ceramic_1796132788883.jpg',
    arenaFallbackBg: '#14171c',
    frameOuter: '#2d333d',
    frameInner: '#4b5563',
    frameAccent: '#94a3b8',
    pageBg: '#0c0e12',
    panelBg: '#151921',
    panelBorder: 'rgba(148, 163, 184, 0.16)',
    accentColor: '#f59e0b',
    brickTextureStyle: 'ceramic',
    standardPalette: [
      { base: '#c92a2a', light: '#f05252', dark: '#7f1d1d', specular: 'rgba(255,255,255,0.48)' },
      { base: '#d97706', light: '#fbbf24', dark: '#92400e', specular: 'rgba(255,255,255,0.45)' },
      { base: '#0f766e', light: '#2dd4bf', dark: '#115e59', specular: 'rgba(255,255,255,0.42)' },
      { base: '#1d4ed8', light: '#60a5fa', dark: '#1e3a8a', specular: 'rgba(255,255,255,0.45)' },
      { base: '#15803d', light: '#4ade80', dark: '#14532d', specular: 'rgba(255,255,255,0.42)' },
      { base: '#6d28d9', light: '#a78bfa', dark: '#4c1d95', specular: 'rgba(255,255,255,0.45)' },
    ],
    armored2: { base: '#64748b', light: '#cbd5e1', dark: '#334155', specular: 'rgba(255,255,255,0.55)' },
    armored3: { base: '#3f4756', light: '#94a3b8', dark: '#1e2430', specular: 'rgba(226,232,240,0.48)' },
    steel: { base: '#272c35', light: '#6b7280', dark: '#111419', specular: 'rgba(255,255,255,0.35)' },
    tnt: { base: '#b91c1c', light: '#f97316', dark: '#450a0a', specular: 'rgba(255,237,213,0.5)' },
    paddleBody: ['#e2e8f0', '#94a3b8', '#475569'],
    paddleEdge: '#b45309',
    paddleGlow: 'rgba(245, 158, 11, 0.32)',
    ballCore: '#ffffff',
    ballMid: '#cbd5e1',
    ballEdge: '#475569',
    ballTrail: 'rgba(203, 213, 225, 0.35)',
    ambientTint: 'rgba(15, 23, 42, 0.36)',
  },
  stone: {
    id: 'stone',
    name: 'Taş & Kil',
    shortName: 'Taş & Kil',
    description: 'Doğal arduvaz taş duvar, fırınlanmış kil tuğlalar ve sıcak kıvılcımlar.',
    backdropImage: '/src/assets/images/arena_stone_clay_1796132790277.jpg',
    arenaFallbackBg: '#161311',
    frameOuter: '#3b2e26',
    frameInner: '#6b4f3d',
    frameAccent: '#d97706',
    pageBg: '#100d0b',
    panelBg: '#1b1613',
    panelBorder: 'rgba(217, 119, 6, 0.2)',
    accentColor: '#ea580c',
    brickTextureStyle: 'clay',
    standardPalette: [
      { base: '#a63a28', light: '#d66853', dark: '#661f14', specular: 'rgba(255,235,215,0.28)' },
      { base: '#b86228', light: '#e08e4e', dark: '#733812', specular: 'rgba(255,235,215,0.26)' },
      { base: '#8c6d3f', light: '#bfa06b', dark: '#543f20', specular: 'rgba(255,240,210,0.25)' },
      { base: '#576b56', light: '#829980', dark: '#324031', specular: 'rgba(235,245,235,0.24)' },
      { base: '#4c5d70', light: '#778ca3', dark: '#2c3745', specular: 'rgba(230,240,250,0.25)' },
      { base: '#7c4d52', light: '#a8747a', dark: '#4a292d', specular: 'rgba(250,235,235,0.24)' },
    ],
    armored2: { base: '#736b63', light: '#a89f96', dark: '#423c37', specular: 'rgba(255,245,235,0.32)' },
    armored3: { base: '#4a4541', light: '#7a726b', dark: '#262220', specular: 'rgba(255,240,220,0.3)' },
    steel: { base: '#2e2a28', light: '#635b56', dark: '#171412', specular: 'rgba(255,210,170,0.28)' },
    tnt: { base: '#991b1b', light: '#ef4444', dark: '#450a0a', specular: 'rgba(254,215,170,0.45)' },
    paddleBody: ['#d6c5b3', '#8c7662', '#4a3c30'],
    paddleEdge: '#c2410c',
    paddleGlow: 'rgba(234, 88, 12, 0.36)',
    ballCore: '#fff7ed',
    ballMid: '#fdba74',
    ballEdge: '#9a3412',
    ballTrail: 'rgba(251, 146, 60, 0.38)',
    ambientTint: 'rgba(18, 12, 8, 0.44)',
  },
  marble: {
    id: 'marble',
    name: 'Ahşap & Mermer',
    shortName: 'Mermer',
    description: 'Siyah damarlı mermer masa, cilalı ceviz çerçeve ve pirinç detaylar.',
    backdropImage: '/src/assets/images/arena_wood_marble_1796132791574.jpg',
    cropRect: { sx: 0.24, sy: 0.16, sw: 0.52, sh: 0.68 },
    arenaFallbackBg: '#121110',
    frameOuter: '#4a2e1b',
    frameInner: '#8a5d3b',
    frameAccent: '#d4af37',
    pageBg: '#0e0c0a',
    panelBg: '#191512',
    panelBorder: 'rgba(212, 175, 55, 0.22)',
    accentColor: '#d4af37',
    brickTextureStyle: 'marble',
    standardPalette: [
      { base: '#8c2332', light: '#c44b5c', dark: '#4f101a', specular: 'rgba(255,245,230,0.46)' },
      { base: '#b0862e', light: '#e2be67', dark: '#6b4e13', specular: 'rgba(255,250,235,0.52)' },
      { base: '#1e5c4c', light: '#3f967f', dark: '#0e362b', specular: 'rgba(240,255,250,0.44)' },
      { base: '#21426e', light: '#4b77ad', dark: '#102440', specular: 'rgba(240,248,255,0.44)' },
      { base: '#c9bfb0', light: '#f2ece1', dark: '#877d6e', specular: 'rgba(255,255,255,0.6)' },
      { base: '#63386b', light: '#9964a3', dark: '#391b3e', specular: 'rgba(252,240,255,0.44)' },
    ],
    armored2: { base: '#9e8453', light: '#dbc391', dark: '#5e4b28', specular: 'rgba(255,250,230,0.58)' },
    armored3: { base: '#594b3b', light: '#96826a', dark: '#2e251c', specular: 'rgba(255,245,220,0.46)' },
    steel: { base: '#2b2824', light: '#6e6559', dark: '#141210', specular: 'rgba(255,235,190,0.38)' },
    tnt: { base: '#9b1c1c', light: '#e85d04', dark: '#450a0a', specular: 'rgba(255,235,205,0.5)' },
    paddleBody: ['#f3e2b3', '#c89e4c', '#6e4e1c'],
    paddleEdge: '#5c3317',
    paddleGlow: 'rgba(212, 175, 55, 0.36)',
    ballCore: '#fffbeb',
    ballMid: '#e8d08b',
    ballEdge: '#785a20',
    ballTrail: 'rgba(212, 175, 55, 0.36)',
    ambientTint: 'rgba(12, 10, 8, 0.38)',
  },
};

export const THEME_LIST: ThemeConfig[] = [THEMES.metal, THEMES.stone, THEMES.marble];
