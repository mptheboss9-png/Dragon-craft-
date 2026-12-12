import { CraftingRecipe, PlayMode } from './types';
import { canCraft } from './rules';

export interface RadarPoint {
  x: number;
  y: number;
  inRange: boolean;
  distance: number;
}

/**
 * Projects a world XZ coordinate onto a player-centered, heading-up 2D radar canvas.
 * Forward (+Z when yaw=0) maps to UP (-Y on canvas), and player's right (-X when yaw=0) maps to RIGHT (+X).
 */
export function projectToRadar(
  targetX: number,
  targetZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  radarRadiusPx: number,
  worldRadiusBlocks: number
): RadarPoint {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;

  const sinY = Math.sin(playerYaw);
  const cosY = Math.cos(playerYaw);

  // Player forward is (sinY, cosY); player screen-right is (-cosY, sinY)
  const forward = dx * sinY + dz * cosY;
  const right = -dx * cosY + dz * sinY;

  const scale = radarRadiusPx / Math.max(1, worldRadiusBlocks);
  const rawX = right * scale;
  const rawY = -forward * scale;
  const distPx = Math.hypot(rawX, rawY);
  const distBlocks = Math.hypot(dx, dz);
  const maxPx = Math.max(1, radarRadiusPx - 5);

  if (distPx <= maxPx) {
    return {
      x: radarRadiusPx + rawX,
      y: radarRadiusPx + rawY,
      inRange: true,
      distance: distBlocks,
    };
  }

  const clampScale = maxPx / distPx;
  return {
    x: radarRadiusPx + rawX * clampScale,
    y: radarRadiusPx + rawY * clampScale,
    inRange: false,
    distance: distBlocks,
  };
}

export function canPlaceBlockInMode(
  mode: PlayMode,
  itemPlaceable: boolean,
  inventoryCount: number
): boolean {
  if (!itemPlaceable) return false;
  if (mode === 'creative') return true;
  return inventoryCount > 0;
}

export function shouldConsumeResourceInMode(mode: PlayMode): boolean {
  return mode === 'survival';
}

export function canCraftInMode(
  mode: PlayMode,
  recipe: CraftingRecipe,
  inventory: Record<string, number>
): boolean {
  if (mode === 'creative') return true;
  return canCraft(recipe, inventory);
}

export interface GuideTip {
  id: string;
  mode: PlayMode | 'both';
  title: string;
  body: string;
  controls: string;
}

export const GUIDE_TIPS: GuideTip[] = [
  {
    id: 'welcome',
    mode: 'both',
    title: 'Welcome to Dragon Craft 3D!',
    body: 'I am Sunny, your sky-island guide. Watch the top-right radar to spot nearby terrain, dragons (emerald = tamed, red = wild), and my golden beacon.',
    controls: 'WASD Move · Drag Look · G Talk to Sunny',
  },
  {
    id: 'survival-gather',
    mode: 'survival',
    title: 'Survival: Mine, Build & Hatch',
    body: 'In Survival Mode, mine blocks to collect resources for building and crafting. Find the glowing Dragon Egg on the stone altar at (3, -3) and break it to hatch a loyal baby dragon!',
    controls: 'Left Click Mine/Hatch · Right Click Place · 1-0 Select Slot',
  },
  {
    id: 'survival-tame',
    mode: 'survival',
    title: 'Survival: Tame & Craft Gear',
    body: 'Hold Raw Salmon (Slot 9) and press F near a wild dragon to tame it. Open the Crafting Workbench (C) to forge Dragon Saddles, Armor, and Potions using mined ores and logs.',
    controls: 'F Tame/Sit · R Mount · C Craft · E Inventory',
  },
  {
    id: 'creative-build',
    mode: 'creative',
    title: 'Creative: Unlimited Building & Crafting',
    body: 'In Creative Mode, every block in your hotbar places infinitely without depleting your pack, and all Saddles, Armor, and Potions in the Crafting Workbench can be forged freely.',
    controls: 'Right Click Unlimited Place · C Free Craft · E Loadout',
  },
  {
    id: 'creative-flight',
    mode: 'creative',
    title: 'Creative: Free Sky Flight',
    body: 'Double-tap Space or press V to toggle Creative Flight anytime. Soar above the archipelago to sculpt floating castles, or open World & Dragons to spawn tameable wyverns.',
    controls: 'V or Double-Space Fly · Space Ascend · Q Descend',
  },
];

export function getContextualGuideTip(
  mode: PlayMode,
  tamedCount: number,
  tipIndex = 0
): GuideTip {
  const relevant = GUIDE_TIPS.filter((t) => t.mode === 'both' || t.mode === mode);
  if (tipIndex > 0) {
    return relevant[tipIndex % relevant.length];
  }
  if (mode === 'creative') {
    return relevant.find((t) => t.id === 'creative-flight') || relevant[0];
  }
  if (tamedCount === 0) {
    return relevant.find((t) => t.id === 'survival-gather') || relevant[0];
  }
  return relevant.find((t) => t.id === 'survival-tame') || relevant[0];
}

export interface GuideFollowStep {
  dx: number;
  dz: number;
  shouldMove: boolean;
  targetYaw: number;
}

/**
 * Computes steering direction for the yellow Guide NPC so it stays comfortably
 * beside the player (~3.2-4.8 blocks away) without crowding or clipping.
 */
export function computeGuideNpcSteering(
  npcX: number,
  npcZ: number,
  playerX: number,
  playerZ: number,
  playerYaw: number
): GuideFollowStep {
  // Desired offset slightly to the player's right-front so the player sees Sunny naturally
  const targetX = playerX - Math.cos(playerYaw) * 2.6 + Math.sin(playerYaw) * 1.4;
  const targetZ = playerZ + Math.sin(playerYaw) * 2.6 + Math.cos(playerYaw) * 1.4;

  const toPlayerX = playerX - npcX;
  const toPlayerZ = playerZ - npcZ;
  const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

  const dx = targetX - npcX;
  const dz = targetZ - npcZ;
  const distToTarget = Math.hypot(dx, dz);

  if (distToPlayer <= 4.4 && distToTarget <= 1.8) {
    // Stand still and face the player
    return {
      dx: 0,
      dz: 0,
      shouldMove: false,
      targetYaw: Math.atan2(toPlayerX, toPlayerZ),
    };
  }

  const inv = 1 / Math.max(0.001, distToTarget);
  return {
    dx: dx * inv,
    dz: dz * inv,
    shouldMove: true,
    targetYaw: Math.atan2(dx, dz),
  };
}
