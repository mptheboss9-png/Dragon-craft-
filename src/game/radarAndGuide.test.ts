import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canCraftInMode,
  canPlaceBlockInMode,
  computeGuideNpcSteering,
  getContextualGuideTip,
  projectToRadar,
  shouldConsumeResourceInMode,
} from './radarAndGuide';
import { CRAFTING_RECIPES } from './recipes';

test('projectToRadar centers player and rotates heading-up accurately', () => {
  // At yaw = 0, player faces +Z, right is -X
  const ahead = projectToRadar(0, 10, 0, 0, 0, 64, 20);
  assert.equal(ahead.inRange, true);
  assert.ok(Math.abs(ahead.x - 64) < 1e-6);
  assert.ok(ahead.y < 64); // UP on canvas

  const right = projectToRadar(-10, 0, 0, 0, 0, 64, 20);
  assert.equal(right.inRange, true);
  assert.ok(right.x > 64); // RIGHT on canvas
  assert.ok(Math.abs(right.y - 64) < 1e-6);

  // Far entity clamps to radar edge
  const far = projectToRadar(0, 100, 0, 0, 0, 64, 20);
  assert.equal(far.inRange, false);
  assert.ok(Math.abs(far.y - 5) < 1e-6);
});

test('Survival and Creative mode rules govern placement, consumption, and crafting', () => {
  const recipe = CRAFTING_RECIPES[0];

  assert.equal(canPlaceBlockInMode('survival', true, 0), false);
  assert.equal(canPlaceBlockInMode('survival', true, 3), true);
  assert.equal(canPlaceBlockInMode('creative', true, 0), true);
  assert.equal(canPlaceBlockInMode('creative', false, 99), false);

  assert.equal(shouldConsumeResourceInMode('survival'), true);
  assert.equal(shouldConsumeResourceInMode('creative'), false);

  assert.equal(canCraftInMode('survival', recipe, {}), false);
  assert.equal(canCraftInMode('creative', recipe, {}), true);
});

test('computeGuideNpcSteering walks toward flank offset when far and faces player when close', () => {
  const farStep = computeGuideNpcSteering(20, 20, 0, 0, 0);
  assert.equal(farStep.shouldMove, true);
  assert.ok(farStep.dx < 0 && farStep.dz < 0);

  // Near player right-front offset (-2.6, 1.4) when yaw = 0
  const nearStep = computeGuideNpcSteering(-2.5, 1.5, 0, 0, 0);
  assert.equal(nearStep.shouldMove, false);
  assert.ok(Math.abs(nearStep.targetYaw - Math.atan2(2.5, -1.5)) < 1e-6);
});

test('getContextualGuideTip returns mode-appropriate instructions', () => {
  const survTip = getContextualGuideTip('survival', 0, 0);
  assert.equal(survTip.mode, 'survival');

  const creatTip = getContextualGuideTip('creative', 0, 0);
  assert.equal(creatTip.mode, 'creative');
});
