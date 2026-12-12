import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceCycleTime,
  createAtmosphereState,
  evaluateAtmosphere,
  formatCycleClock,
  getTimePhase,
  getTimePresetValue,
  shortestCycleDelta,
  wrapCycleTime,
} from './timeOfDay';

test('wrapCycleTime and advanceCycleTime wrap smoothly across 1.0 boundary', () => {
  assert.ok(Math.abs(wrapCycleTime(1.25) - 0.25) < 1e-9);
  assert.ok(Math.abs(wrapCycleTime(-0.1) - 0.9) < 1e-9);

  // Normal cycle duration is 120s, so 1.0s advances by 1/120 across wrap boundary
  const wrapped = advanceCycleTime(0.995, 1.0, 'normal');
  assert.ok(Math.abs(wrapped - (0.995 + 1 / 120 - 1)) < 1e-6);

  // Large dt values are safely clamped to 1.0s
  const clamped = advanceCycleTime(0.0, 60, 'normal');
  assert.ok(Math.abs(clamped - 1 / 120) < 1e-6);

  // Fast cycle duration is 30s, so 0.5s advances by 1/60
  const fastNext = advanceCycleTime(0.0, 0.5, 'fast');
  assert.ok(Math.abs(fastNext - 1 / 60) < 1e-6);
});

test('shortestCycleDelta chooses shortest direction around the 24h loop', () => {
  assert.ok(Math.abs(shortestCycleDelta(0.9, 0.1) - 0.2) < 1e-6);
  assert.ok(Math.abs(shortestCycleDelta(0.1, 0.9) - -0.2) < 1e-6);
  assert.ok(Math.abs(shortestCycleDelta(0.2, 0.5) - 0.3) < 1e-6);
});

test('getTimePhase and formatCycleClock align with sunrise, noon, sunset, midnight', () => {
  assert.equal(getTimePhase(getTimePresetValue('dawn')), 'dawn');
  assert.equal(getTimePhase(getTimePresetValue('day')), 'day');
  assert.equal(getTimePhase(getTimePresetValue('sunset')), 'sunset');
  assert.equal(getTimePhase(getTimePresetValue('night')), 'night');

  assert.equal(formatCycleClock(0.0), '06:00');
  assert.equal(formatCycleClock(0.25), '12:00');
  assert.equal(formatCycleClock(0.5), '18:00');
  assert.equal(formatCycleClock(0.75), '00:00');
});

test('evaluateAtmosphere produces continuous transitions across wrap-around without spikes', () => {
  const beforeWrap = evaluateAtmosphere(0.999, false, createAtmosphereState());
  const afterWrap = evaluateAtmosphere(0.001, false, createAtmosphereState());

  assert.ok(Math.abs(beforeWrap.zenith.r - afterWrap.zenith.r) < 0.02);
  assert.ok(Math.abs(beforeWrap.horizon.g - afterWrap.horizon.g) < 0.02);
  assert.ok(Math.abs(beforeWrap.sunIntensity - afterWrap.sunIntensity) < 0.05);
  assert.ok(Math.abs(beforeWrap.starIntensity - afterWrap.starIntensity) < 0.05);
});

test('evaluateAtmosphere keeps sun overhead at noon and stars bright at midnight', () => {
  const noon = evaluateAtmosphere(0.25, false);
  assert.ok(noon.sunDir.y > 0.85);
  assert.equal(noon.starIntensity, 0);
  assert.equal(noon.sunDiscOpacity, 1);
  assert.equal(noon.moonDiscOpacity, 0);
  assert.ok(noon.sunIntensity > 1.7);

  const midnight = evaluateAtmosphere(0.75, false);
  assert.ok(midnight.moonDir.y > 0.85);
  assert.ok(midnight.keyLightDir.y > 0.85);
  assert.equal(midnight.starIntensity, 1);
  assert.equal(midnight.sunDiscOpacity, 0);
  assert.equal(midnight.moonDiscOpacity, 1);

  const nightSight = evaluateAtmosphere(0.75, true);
  assert.ok(nightSight.hemiIntensity > midnight.hemiIntensity);
  assert.ok(nightSight.exposure > midnight.exposure);
});
