import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  applyCraftRecipe,
  assignHotbarSlot,
  canCraft,
  consumeItemFromInventory,
  createInitialHotbar,
  getInventoryEntries,
  sanitizeSettings,
} from './rules';
import { CRAFTING_RECIPES, INITIAL_INVENTORY } from './recipes';

test('assignHotbarSlot assigns new item and swaps existing duplicates', () => {
  const hotbar = createInitialHotbar();
  assert.equal(hotbar[0], 'grass');

  // Assign sand (not initially on hotbar) into slot 0
  const withSand = assignHotbarSlot(hotbar, 0, 'sand');
  assert.equal(withSand[0], 'sand');
  assert.equal(withSand.length, 10);

  // Swap slot 1 (dirt) with slot 2 (stone)
  const swapped = assignHotbarSlot(withSand, 1, 'stone');
  assert.equal(swapped[1], 'stone');
  assert.equal(swapped[2], 'dirt');
});

test('addItemToInventory and consumeItemFromInventory update counts safely', () => {
  const start = { stone: 2 };
  const added = addItemToInventory(start, 'stone', 3);
  assert.equal(added.stone, 5);

  const ok = consumeItemFromInventory(added, 'stone', 4);
  assert.equal(ok.success, true);
  assert.equal(ok.inventory.stone, 1);

  const fail = consumeItemFromInventory(ok.inventory, 'stone', 3);
  assert.equal(fail.success, false);
  assert.equal(fail.inventory.stone, 1);
});

test('crafting checks ingredients and produces output without negative counts', () => {
  const saddleRecipe = CRAFTING_RECIPES.find((r) => r.id === 'dragon_saddle')!;
  assert.equal(canCraft(saddleRecipe, INITIAL_INVENTORY), true);

  const result = applyCraftRecipe(saddleRecipe, INITIAL_INVENTORY);
  assert.equal(result.success, true);
  assert.equal(result.inventory.dragon_saddle, 1);
  assert.equal(result.inventory.wood_log, INITIAL_INVENTORY.wood_log - 3);

  const poorInv = { wood_log: 1 };
  assert.equal(canCraft(saddleRecipe, poorInv), false);
  assert.equal(applyCraftRecipe(saddleRecipe, poorInv).success, false);
});

test('getInventoryEntries filters by category and search query', () => {
  const inv = { ...INITIAL_INVENTORY, dragon_saddle: 1, potion_healing: 2 };
  const ores = getInventoryEntries(inv, 'ore');
  assert.equal(ores.length, 3);
  assert.ok(ores.every((e) => e.category === 'ore'));

  const potions = getInventoryEntries(inv, 'potion');
  assert.equal(potions.length, 1);
  assert.equal(potions[0].id, 'potion_healing');

  const searched = getInventoryEntries(inv, 'all', 'diamond');
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'diamond_ore');
});

test('sanitizeSettings clamps volumes and validates soundtrack and time cycle fields', () => {
  const s = sanitizeSettings({
    musicVolume: 2.5,
    sfxVolume: -1,
    lookSensitivity: 10,
    soundtrackId: 'unknown' as never,
    musicEnabled: false,
    autoTimeCycle: false,
    timeCycleSpeed: 'turbo' as never,
  });
  assert.equal(s.musicVolume, 1);
  assert.equal(s.sfxVolume, 0);
  assert.equal(s.lookSensitivity, 2.0);
  assert.equal(s.soundtrackId, 'citadel');
  assert.equal(s.musicEnabled, false);
  assert.equal(s.autoTimeCycle, false);
  assert.equal(s.timeCycleSpeed, 'normal');
});
