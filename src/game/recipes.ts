import { CraftingRecipe, ItemCategory } from './types';

export interface ResourceMeta {
  id: string;
  name: string;
  icon: string;
  color: string;
  category: Exclude<ItemCategory, 'all'>;
  placeable?: boolean;
  description?: string;
}

export const RESOURCE_META: Record<string, ResourceMeta> = {
  wood_log: { id: 'wood_log', name: 'Oak Log', icon: '🪵', color: '#8b5e34', category: 'block', placeable: true, description: 'Sturdy timber block for building and crafting.' },
  stone: { id: 'stone', name: 'Cobblestone', icon: '🪨', color: '#7f8c8d', category: 'block', placeable: true, description: 'Mined stone used in fortresses and armor.' },
  dirt: { id: 'dirt', name: 'Dirt', icon: '🟫', color: '#7a563a', category: 'block', placeable: true, description: 'Earthy terrain block.' },
  grass: { id: 'grass', name: 'Grass Block', icon: '🟩', color: '#5b9b34', category: 'block', placeable: true, description: 'Lush surface turf block.' },
  sand: { id: 'sand', name: 'Sand', icon: '🟨', color: '#e4d18b', category: 'block', placeable: true, description: 'Coastal sand used for glass and tonics.' },
  leaves: { id: 'leaves', name: 'Oak Leaves', icon: '🍃', color: '#47842c', category: 'block', placeable: true, description: 'Canopy foliage block and potion herb.' },
  brick: { id: 'brick', name: 'Bricks', icon: '🧱', color: '#b8503c', category: 'block', placeable: true, description: 'Kiln-fired masonry block.' },
  glass: { id: 'glass', name: 'Glass', icon: '🪟', color: '#a5e6ff', category: 'block', placeable: true, description: 'Clear voxel glass and alchemy flask material.' },
  iron_ore: { id: 'iron_ore', name: 'Iron Ore', icon: '⚙️', color: '#d8af93', category: 'ore', placeable: true, description: 'Forged into saddles and iron dragon barding.' },
  gold_ore: { id: 'gold_ore', name: 'Gold Ore', icon: '🪙', color: '#f1c40f', category: 'ore', placeable: true, description: 'Precious ore for royal saddles and brews.' },
  diamond_ore: { id: 'diamond_ore', name: 'Diamond', icon: '💎', color: '#3ee8ff', category: 'ore', placeable: true, description: 'Rare crystal for elite dragon armor.' },
  dragon_egg: { id: 'dragon_egg', name: 'Dragon Egg', icon: '🥚', color: '#8e44ad', category: 'gear', placeable: true, description: 'Place and break to hatch a loyal baby dragon.' },
  fish: { id: 'fish', name: 'Raw Salmon', icon: '🐟', color: '#5dade2', category: 'gear', placeable: false, description: 'Feed to wild dragons (F) to tame them.' },
  golden_apple: { id: 'golden_apple', name: 'Golden Apple', icon: '🍎', color: '#f39c12', category: 'gear', placeable: false, description: 'Feed to tamed dragons to heal and grow babies.' },

  // Crafted Equipment & Potions
  dragon_saddle: { id: 'dragon_saddle', name: 'Dragon Saddle', icon: '🏇', color: '#b9770e', category: 'gear', placeable: false, description: '+35% Dragon flight speed.' },
  royal_saddle: { id: 'royal_saddle', name: 'Sky-Rider Saddle', icon: '👑', color: '#f1c40f', category: 'gear', placeable: false, description: '+65% Dragon flight speed.' },
  iron_dragon_armor: { id: 'iron_dragon_armor', name: 'Iron Dragon Armor', icon: '🛡️', color: '#bdc3c7', category: 'gear', placeable: false, description: '+60 Max HP for your dragon.' },
  diamond_dragon_armor: { id: 'diamond_dragon_armor', name: 'Diamond Dragon Armor', icon: '💠', color: '#3ee8ff', category: 'gear', placeable: false, description: '+120 Max HP for your dragon.' },
  ender_dragon_armor: { id: 'ender_dragon_armor', name: 'Ender Dragon Armor', icon: '🟣', color: '#9b59b6', category: 'gear', placeable: false, description: '+180 Max HP for your dragon.' },
  potion_healing: { id: 'potion_healing', name: 'Elixir of Vitality', icon: '❤️', color: '#e74c3c', category: 'potion', placeable: false, description: 'Fully heals all tamed dragons.' },
  potion_swift_flight: { id: 'potion_swift_flight', name: 'Potion of Skywind', icon: '🪶', color: '#38bdf8', category: 'potion', placeable: false, description: '+50% movement and flight speed for 45s.' },
  potion_inferno: { id: 'potion_inferno', name: 'Dragonfire Brew', icon: '🔥', color: '#f97316', category: 'potion', placeable: false, description: 'Doubles dragon breath power for 45s.' },
  potion_night_sight: { id: 'potion_night_sight', name: 'Ender-Eye Tonic', icon: '👁️', color: '#a855f7', category: 'potion', placeable: false, description: 'Brightens night vision for 60s.' },
};

export const INITIAL_INVENTORY: Record<string, number> = {
  grass: 24,
  dirt: 24,
  stone: 24,
  wood_log: 16,
  leaves: 16,
  brick: 16,
  glass: 12,
  sand: 12,
  iron_ore: 8,
  gold_ore: 6,
  diamond_ore: 6,
  dragon_egg: 2,
  fish: 12,
  golden_apple: 6,
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // SADDLES
  {
    id: 'dragon_saddle',
    name: 'Dragon Saddle',
    category: 'saddle',
    icon: '🏇',
    description: 'Reinforced timber-and-iron saddle forged for dragon backs.',
    effectLabel: '+35% Flight Speed · Visual Saddle',
    pattern: [
      'wood_log', 'wood_log', 'wood_log',
      'iron_ore', 'gold_ore', 'iron_ore',
      null, null, null,
    ],
    ingredients: { wood_log: 3, iron_ore: 2, gold_ore: 1 },
    outputCount: 1,
  },
  {
    id: 'royal_saddle',
    name: 'Sky-Rider Saddle',
    category: 'saddle',
    icon: '👑',
    description: 'Gilded diamond-trimmed saddle built for supersonic soaring.',
    effectLabel: '+65% Flight Speed · Rapid Climb',
    pattern: [
      'gold_ore', 'diamond_ore', 'gold_ore',
      'iron_ore', 'wood_log', 'iron_ore',
      null, 'diamond_ore', null,
    ],
    ingredients: { gold_ore: 2, diamond_ore: 2, iron_ore: 2, wood_log: 1 },
    outputCount: 1,
  },

  // DRAGON ARMOR
  {
    id: 'iron_dragon_armor',
    name: 'Iron Dragon Armor',
    category: 'armor',
    icon: '🛡️',
    description: 'Riveted iron plates guarding your dragon’s chest, neck, and brow.',
    effectLabel: '+60 Max HP · Iron Plating',
    pattern: [
      'iron_ore', null, 'iron_ore',
      'iron_ore', 'stone', 'iron_ore',
      'iron_ore', null, null,
    ],
    ingredients: { iron_ore: 5, stone: 1 },
    outputCount: 1,
  },
  {
    id: 'diamond_dragon_armor',
    name: 'Diamond Dragon Armor',
    category: 'armor',
    icon: '💠',
    description: 'Crystalline diamond barding radiating an iridescent sky sheen.',
    effectLabel: '+120 Max HP · Diamond Plating',
    pattern: [
      'diamond_ore', null, 'diamond_ore',
      'diamond_ore', 'iron_ore', 'diamond_ore',
      'diamond_ore', null, null,
    ],
    ingredients: { diamond_ore: 5, iron_ore: 1 },
    outputCount: 1,
  },
  {
    id: 'ender_dragon_armor',
    name: 'Ender Dragon Armor',
    category: 'armor',
    icon: '🟣',
    description: 'Ancient obsidian-violet barding infused with gold runes.',
    effectLabel: '+180 Max HP · Ender Plating',
    pattern: [
      'diamond_ore', 'gold_ore', 'diamond_ore',
      'stone', 'diamond_ore', 'stone',
      'gold_ore', null, 'gold_ore',
    ],
    ingredients: { diamond_ore: 3, gold_ore: 3, stone: 2 },
    outputCount: 1,
  },

  // MAGIC POTIONS
  {
    id: 'potion_healing',
    name: 'Elixir of Vitality',
    category: 'potion',
    icon: '❤️',
    description: 'Restores full health to your nearby tamed dragon and heals companions.',
    effectLabel: 'Full Heal + Hearts Burst',
    pattern: [
      null, 'golden_apple', null,
      null, 'fish', null,
      null, 'glass', null,
    ],
    ingredients: { golden_apple: 1, fish: 1, glass: 1 },
    outputCount: 2,
  },
  {
    id: 'potion_swift_flight',
    name: 'Potion of Skywind',
    category: 'potion',
    icon: '🪶',
    description: 'Grants feather-light agility, higher jumps, and faster aerial soaring.',
    effectLabel: '+50% Speed & Jump (45s)',
    pattern: [
      null, 'leaves', null,
      null, 'gold_ore', null,
      null, 'glass', null,
    ],
    ingredients: { leaves: 1, gold_ore: 1, glass: 1 },
    outputCount: 2,
  },
  {
    id: 'potion_inferno',
    name: 'Dragonfire Brew',
    category: 'potion',
    icon: '🔥',
    description: 'Supercharges mounted dragon breath into a roaring mega-inferno.',
    effectLabel: '2x Dragon Breath Power (45s)',
    pattern: [
      null, 'diamond_ore', null,
      null, 'wood_log', null,
      null, 'glass', null,
    ],
    ingredients: { diamond_ore: 1, wood_log: 1, glass: 1 },
    outputCount: 2,
  },
  {
    id: 'potion_night_sight',
    name: 'Ender-Eye Tonic',
    category: 'potion',
    icon: '👁️',
    description: 'Illuminates dark night skies and sharpens horizon visibility.',
    effectLabel: 'Night Vision Boost (60s)',
    pattern: [
      null, 'gold_ore', null,
      null, 'sand', null,
      null, 'glass', null,
    ],
    ingredients: { gold_ore: 1, sand: 1, glass: 1 },
    outputCount: 2,
  },
];
