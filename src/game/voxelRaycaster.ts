export interface VoxelHit {
  x: number;
  y: number;
  z: number;
  faceNormal: { x: number; y: number; z: number };
  distance: number;
}

/**
 * Fast O(1) 3D Amanatides-Woo DDA voxel raycaster.
 * Replaces per-frame Three.js triangle raycasting over thousands of block meshes.
 */
export function raycastVoxel(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDistance: number,
  hasBlock: (x: number, y: number, z: number) => boolean
): VoxelHit | null {
  const lenSq = dir.x * dir.x + dir.y * dir.y + dir.z * dir.z;
  if (lenSq < 1e-12 || maxDistance <= 0) return null;
  const invLen = 1 / Math.sqrt(lenSq);
  const dx = dir.x * invLen;
  const dy = dir.y * invLen;
  const dz = dir.z * invLen;

  let vx = Math.floor(origin.x);
  let vy = Math.floor(origin.y);
  let vz = Math.floor(origin.z);

  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity;

  let tMaxX =
    stepX > 0
      ? (vx + 1 - origin.x) * tDeltaX
      : stepX < 0
      ? (origin.x - vx) * tDeltaX
      : Infinity;
  let tMaxY =
    stepY > 0
      ? (vy + 1 - origin.y) * tDeltaY
      : stepY < 0
      ? (origin.y - vy) * tDeltaY
      : Infinity;
  let tMaxZ =
    stepZ > 0
      ? (vz + 1 - origin.z) * tDeltaZ
      : stepZ < 0
      ? (origin.z - vz) * tDeltaZ
      : Infinity;

  let t = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  // Step through voxel grid until exceeding maxDistance (safety cap 64 steps)
  for (let iter = 0; iter < 64; iter++) {
    if (t > maxDistance) return null;

    if (iter > 0 && hasBlock(vx, vy, vz)) {
      return {
        x: vx,
        y: vy,
        z: vz,
        faceNormal: { x: nx, y: ny, z: nz },
        distance: t,
      };
    }

    if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
      t = tMaxX;
      tMaxX += tDeltaX;
      vx += stepX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (tMaxY <= tMaxZ) {
      t = tMaxY;
      tMaxY += tDeltaY;
      vy += stepY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      t = tMaxZ;
      tMaxZ += tDeltaZ;
      vz += stepZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
  }

  return null;
}

export function isVoxelExposed(
  x: number,
  y: number,
  z: number,
  getBlock: (nx: number, ny: number, nz: number) => string | undefined
): boolean {
  if (y <= 0) return true;
  const neighbors: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const [ox, oy, oz] of neighbors) {
    const neighbor = getBlock(x + ox, y + oy, z + oz);
    if (!neighbor || neighbor === 'glass' || neighbor === 'leaves') {
      return true;
    }
  }
  return false;
}
