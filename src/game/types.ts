import * as THREE from 'three';

export interface BlockColors {
  top: string;
  left: string;
  right: string;
  hasDetails?: boolean;
}

export const BLOCK_COLORS: Record<string, BlockColors> = {
  grass: { top: '#5b9b34', left: '#6d4c33', right: '#553a26' },
  dirt: { top: '#866043', left: '#6b4b33', right: '#533926' },
  stone: { top: '#8a8a8a', left: '#727272', right: '#5b5b5b' },
  wood_log: { top: '#bc9862', left: '#6b4d2b', right: '#4f381e' },
  leaves: { top: '#47842c', left: '#34641f', right: '#264d16' },
  brick: { top: '#b8503c', left: '#9b3a29', right: '#7b2c1f' },
  glass: { top: 'rgba(195,235,255,0.45)', left: 'rgba(175,220,245,0.3)', right: 'rgba(155,205,235,0.2)' },
  sand: { top: '#e4d18b', left: '#cfc074', right: '#b7a55b' },
  diamond_ore: { top: '#7d7d7d', left: '#636363', right: '#4f4f4f', hasDetails: true },
  gold_ore: { top: '#7d7d7d', left: '#636363', right: '#4f4f4f', hasDetails: true },
  iron_ore: { top: '#7d7d7d', left: '#636363', right: '#4f4f4f', hasDetails: true },
  dragon_egg: { top: '#1a0c24', left: '#12071b', right: '#0b0312', hasDetails: true },
};

export interface HotbarItem {
  type: string;
  name: string;
}

export const HOTBAR_ITEMS: HotbarItem[] = [
  { type: 'grass', name: 'Grass Block' },
  { type: 'dirt', name: 'Dirt Block' },
  { type: 'stone', name: 'Cobblestone' },
  { type: 'wood_log', name: 'Oak Log' },
  { type: 'leaves', name: 'Oak Leaves' },
  { type: 'brick', name: 'Bricks' },
  { type: 'glass', name: 'Glass' },
  { type: 'dragon_egg', name: 'Dragon Egg' },
  { type: 'fish', name: 'Raw Salmon (Tame)' },
  { type: 'golden_apple', name: 'Golden Apple (Heal/Grow)' },
];

export type DragonSaddleTier = 'none' | 'leather' | 'royal';
export type DragonArmorTier = 'none' | 'iron' | 'diamond' | 'ender';

export interface DragonTypeInfo {
  type: string;
  color: string;
  bellyColor: string;
  accent: string;
  spineColor: string;
  eyes: string;
  particleColor: string;
  glowColor: string;
  desc: string;
}

export const DRAGON_TYPES: Record<string, DragonTypeInfo> = {
  Ender: {
    type: 'Ender',
    color: '#17171c',
    bellyColor: '#25242d',
    accent: '#121118',
    spineColor: '#7a7a85',
    eyes: '#e056fd',
    particleColor: '#be2edd',
    glowColor: '#e056fd',
    desc: 'Classic obsidian Ender Dragon with glowing violet eyes & breath.',
  },
  Fire: {
    type: 'Fire',
    color: '#3a1414',
    bellyColor: '#63261d',
    accent: '#8c2318',
    spineColor: '#9e532b',
    eyes: '#ff9f1a',
    particleColor: '#ff5722',
    glowColor: '#ff9f1a',
    desc: 'Obsidian-crimson wyvern blazing with molten fire.',
  },
  Forest: {
    type: 'Forest',
    color: '#163822',
    bellyColor: '#275937',
    accent: '#1f4d2d',
    spineColor: '#6ab04c',
    eyes: '#badc58',
    particleColor: '#6ab04c',
    glowColor: '#a3e635',
    desc: 'Emerald-armored guardian of the ancient woods.',
  },
  Ice: {
    type: 'Ice',
    color: '#19374f',
    bellyColor: '#2f5f82',
    accent: '#234c6b',
    spineColor: '#9bd8f5',
    eyes: '#74f2ff',
    particleColor: '#48dbfb',
    glowColor: '#a5f3fc',
    desc: 'Glacial End-drake breathing crystalline frost.',
  },
  Golden: {
    type: 'Golden',
    color: '#4f3a12',
    bellyColor: '#8c6b21',
    accent: '#6b5116',
    spineColor: '#f1c40f',
    eyes: '#ff4757',
    particleColor: '#ffd32a',
    glowColor: '#fff200',
    desc: 'Aurelian royal drake plated in burnished gold scales.',
  },
};

export interface DragonRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  neckSegments: THREE.Group[];
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  wingLInner: THREE.Group;
  wingLOuter: THREE.Group;
  wingRInner: THREE.Group;
  wingROuter: THREE.Group;
  tailSegments: THREE.Group[];
  legs: THREE.Group[];
  breathLight: THREE.PointLight;
  saddleLeatherGroup: THREE.Group;
  saddleRoyalGroup: THREE.Group;
  armorMeshes: THREE.Mesh[];
  armorMat: THREE.MeshStandardMaterial;
}

export interface DragonData {
  id: string;
  name: string;
  type: string;
  color: string;
  tamed: boolean;
  state: 'wander' | 'follow' | 'sit' | 'ride';
  health: number;
  maxHealth: number;
  saddleTier: DragonSaddleTier;
  armorTier: DragonArmorTier;
  position: THREE.Vector3;
  targetPos: THREE.Vector3;
  mesh?: THREE.Group;
  rig?: DragonRig;
  wingPhase: number;
  jawOpen: number;
  bankAngle: number;
  scale: number;
}

export interface PlayerRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  heldItemMesh: THREE.Mesh;
}

export interface GuideNpcRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  beaconMesh: THREE.Mesh;
  lanternLight: THREE.PointLight;
}

export type PlayMode = 'survival' | 'creative';

export type RecipeCategory = 'saddle' | 'armor' | 'potion';

export interface CraftingRecipe {
  id: string;
  name: string;
  category: RecipeCategory;
  icon: string;
  description: string;
  effectLabel: string;
  /** 9-slot 3x3 grid pattern (item id or null) */
  pattern: (string | null)[];
  ingredients: Record<string, number>;
  outputCount: number;
}

export interface ActiveBuffs {
  swiftFlightUntil: number;
  infernoBreathUntil: number;
  nightSightUntil: number;
}

export type GameScreenState = 'title' | 'playing' | 'paused';

export type TimeOfDayPreset = 'dawn' | 'day' | 'sunset' | 'night';

export type TimeCycleSpeed = 'relaxed' | 'normal' | 'fast';

export type SoundtrackId = 'citadel' | 'peaks' | 'starlight';

export type ItemCategory = 'all' | 'block' | 'ore' | 'gear' | 'potion';

export interface GameSettings {
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  soundtrackId: SoundtrackId;
  lookSensitivity: number;
  autoTimeCycle: boolean;
  timeCycleSpeed: TimeCycleSpeed;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  musicEnabled: true,
  musicVolume: 0.65,
  sfxEnabled: true,
  sfxVolume: 0.85,
  soundtrackId: 'citadel',
  lookSensitivity: 1.0,
  autoTimeCycle: true,
  timeCycleSpeed: 'normal',
};

