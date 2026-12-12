import test from 'node:test';
import assert from 'node:assert/strict';
import { isVoxelExposed, raycastVoxel } from './voxelRaycaster';

test('raycastVoxel hits block face and returns accurate face normal', () => {
  const world = new Set<string>(['3,5,0']);
  const hit = raycastVoxel(
    { x: 0.5, y: 5.5, z: 0.5 },
    { x: 1, y: 0, z: 0 },
    7,
    (x, y, z) => world.has(`${x},${y},${z}`)
  );

  assert.ok(hit);
  assert.equal(hit.x, 3);
  assert.equal(hit.y, 5);
  assert.equal(hit.z, 0);
  assert.deepEqual(hit.faceNormal, { x: -1, y: 0, z: 0 });
  assert.ok(Math.abs(hit.distance - 2.5) < 1e-6);
});

test('raycastVoxel respects maxDistance and returns null when out of reach', () => {
  const world = new Set<string>(['10,0,0']);
  const miss = raycastVoxel(
    { x: 0.5, y: 0.5, z: 0.5 },
    { x: 1, y: 0, z: 0 },
    7,
    (x, y, z) => world.has(`${x},${y},${z}`)
  );
  assert.equal(miss, null);
});

test('raycastVoxel hits top face when looking downward at ground', () => {
  const world = new Set<string>(['0,4,0']);
  const hit = raycastVoxel(
    { x: 0.5, y: 7.2, z: 0.5 },
    { x: 0, y: -1, z: 0 },
    7,
    (x, y, z) => world.has(`${x},${y},${z}`)
  );

  assert.ok(hit);
  assert.equal(hit.x, 0);
  assert.equal(hit.y, 4);
  assert.equal(hit.z, 0);
  assert.deepEqual(hit.faceNormal, { x: 0, y: 1, z: 0 });
});

test('isVoxelExposed culls completely enclosed interior stone blocks', () => {
  const blocks = new Map<string, string>();
  for (let x = -1; x <= 1; x++) {
    for (let y = 1; y <= 3; y++) {
      for (let z = -1; z <= 1; z++) {
        blocks.set(`${x},${y},${z}`, 'stone');
      }
    }
  }
  const getBlock = (x: number, y: number, z: number) => blocks.get(`${x},${y},${z}`);
  assert.equal(isVoxelExposed(0, 2, 0, getBlock), false);
  assert.equal(isVoxelExposed(0, 3, 0, getBlock), true);

  blocks.set('0,3,0', 'glass');
  assert.equal(isVoxelExposed(0, 2, 0, getBlock), true);
});
