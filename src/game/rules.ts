import {
  CraftingRecipe,
  DEFAULT_GAME_SETTINGS,
  GameSettings,
  HOTBAR_ITEMS,
  ItemCategory,
  SoundtrackId,
  TimeCycleSpeed,
} from './types';
import { RESOURCE_META } from './recipes';

export const SOUNDTRACK_META: Record<SoundtrackId, { title: string; subtitle: string; bpm: number }> = {
  citadel: {
    title: 'Skyward Citadel',
    subtitle: 'Warm sunlit Lydian harp & airy pads',
    bpm: 76,
  },
  peaks: {
    title: 'Ember Peaks',
    subtitle: 'Heroic Dorian synth brass & rhythmic pulse',
    bpm: 84,
  },
  starlight: {
    title: 'Starlight Isles',
    subtitle: 'Dreamy nocturnal celesta & soft chimes',
    bpm: 66,
  },
};

export function createInitialHotbar(): string[] {
  return HOTBAR_ITEMS.map((item) => item.type);
}

export function assignHotbarSlot(hotbar: string[], slotIndex: number, itemId: string): string[] {
  if (slotIndex < 0 || slotIndex >= hotbar.length) return hotbar;
  if (!RESOURCE_META[itemId]) return hotbar;

  const next = [...hotbar];
  const existingIdx = next.indexOf(itemId);
  if (existingIdx !== -1 && existingIdx !== slotIndex) {
    // Swap so no duplicate slot clutter occurs
    const prevItem = next[slotIndex];
    next[existingIdx] = prevItem;
  }
  next[slotIndex] = itemId;
  return next;
}

export function addItemToInventory(
  inventory: Record<string, number>,
  itemId: string,
  amount = 1
): Record<string, number> {
  if (amount <= 0) return inventory;
  return {
    ...inventory,
    [itemId]: (inventory[itemId] || 0) + amount,
  };
}

export function consumeItemFromInventory(
  inventory: Record<string, number>,
  itemId: string,
  amount = 1
): { success: boolean; inventory: Record<string, number> } {
  const current = inventory[itemId] || 0;
  if (amount <= 0 || current < amount) {
    return { success: false, inventory };
  }
  return {
    success: true,
    inventory: {
      ...inventory,
      [itemId]: current - amount,
    },
  };
}

export function canCraft(recipe: CraftingRecipe, inventory: Record<string, number>): boolean {
  return Object.entries(recipe.ingredients).every(([itemId, qty]) => (inventory[itemId] || 0) >= qty);
}

export function applyCraftRecipe(
  recipe: CraftingRecipe,
  inventory: Record<string, number>
): { success: boolean; inventory: Record<string, number> } {
  if (!canCraft(recipe, inventory)) {
    return { success: false, inventory };
  }
  const next = { ...inventory };
  Object.entries(recipe.ingredients).forEach(([itemId, qty]) => {
    next[itemId] = Math.max(0, (next[itemId] || 0) - qty);
  });
  next[recipe.id] = (next[recipe.id] || 0) + recipe.outputCount;
  return { success: true, inventory: next };
}

export function getInventoryEntries(
  inventory: Record<string, number>,
  category: ItemCategory = 'all',
  searchQuery = ''
): Array<{ id: string; count: number; name: string; icon: string; category: string; placeable: boolean; description: string }> {
  const q = searchQuery.trim().toLowerCase();
  return Object.entries(RESOURCE_META)
    .map(([id, meta]) => ({
      id,
      count: inventory[id] || 0,
      name: meta.name,
      icon: meta.icon,
      category: meta.category,
      placeable: Boolean(meta.placeable),
      description: meta.description || '',
    }))
    .filter((entry) => entry.count > 0)
    .filter((entry) => category === 'all' || entry.category === category)
    .filter((entry) => !q || entry.name.toLowerCase().includes(q) || entry.id.toLowerCase().includes(q));
}

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  if (!raw) return { ...DEFAULT_GAME_SETTINGS };
  const clamp01 = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  const sens =
    typeof raw.lookSensitivity === 'number' && Number.isFinite(raw.lookSensitivity)
      ? Math.min(2.0, Math.max(0.4, raw.lookSensitivity))
      : DEFAULT_GAME_SETTINGS.lookSensitivity;
  const soundtrackId: SoundtrackId =
    raw.soundtrackId === 'citadel' || raw.soundtrackId === 'peaks' || raw.soundtrackId === 'starlight'
      ? raw.soundtrackId
      : DEFAULT_GAME_SETTINGS.soundtrackId;
  const timeCycleSpeed: TimeCycleSpeed =
    raw.timeCycleSpeed === 'relaxed' || raw.timeCycleSpeed === 'normal' || raw.timeCycleSpeed === 'fast'
      ? raw.timeCycleSpeed
      : DEFAULT_GAME_SETTINGS.timeCycleSpeed;

  return {
    musicEnabled: typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_GAME_SETTINGS.musicEnabled,
    musicVolume: clamp01(raw.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume),
    sfxEnabled: typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : DEFAULT_GAME_SETTINGS.sfxEnabled,
    sfxVolume: clamp01(raw.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume),
    soundtrackId,
    lookSensitivity: sens,
    autoTimeCycle:
      typeof raw.autoTimeCycle === 'boolean' ? raw.autoTimeCycle : DEFAULT_GAME_SETTINGS.autoTimeCycle,
    timeCycleSpeed,
  };
}
