import * as THREE from 'three';

export interface MaterialLibrary {
  blocks: Record<string, THREE.Material[]>;
  waterMaterial: THREE.MeshPhysicalMaterial;
  dragonScaleTex: THREE.CanvasTexture;
  dragonWingTex: THREE.CanvasTexture;
  grassBladeTex: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic pixel hash for crisp repeatable Minecraft pixel art
function pxHash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

interface GeneratedMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

function createMinecraftBlockMaps(
  kind: string,
  maxAnisotropy: number,
  trackedTextures: THREE.Texture[]
): GeneratedMaps {
  const size = 16;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const metalCanvas = kind.includes('_ore') || kind === 'dragon_egg' ? document.createElement('canvas') : null;

  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;
  if (metalCanvas) {
    metalCanvas.width = size;
    metalCanvas.height = size;
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const mCtx = metalCanvas ? metalCanvas.getContext('2d')! : null;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const mImg = mCtx ? mCtx.createImageData(size, size) : null;

  // Classic Minecraft-inspired grass lip overhang per column
  const grassLip = [3, 4, 3, 5, 4, 3, 2, 4, 5, 3, 4, 5, 3, 4, 3, 4];

  // Classic Minecraft ore cluster masks (16x16)
  const isOrePixel = (x: number, y: number): boolean => {
    const spots = [
      [3, 3], [4, 3], [3, 4],
      [10, 2], [11, 2], [11, 3], [12, 3],
      [6, 7], [7, 7], [6, 8], [7, 8], [8, 8],
      [2, 11], [3, 11], [3, 12],
      [11, 10], [12, 10], [12, 11], [11, 12],
    ];
    return spots.some(([sx, sy]) => sx === x && sy === y);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const h = pxHash(x, y, 17);
      const h2 = pxHash(x, y, 53);

      let r = 128;
      let g = 128;
      let b = 128;
      let a = 255;
      let bump = 128;
      let rough = 215;
      let metal = 0;

      if (kind === 'grass_top') {
        const palettes: [number, number, number][] = [
          [91, 155, 52],
          [79, 138, 43],
          [106, 176, 61],
          [68, 122, 36],
        ];
        const p = palettes[Math.floor(h * palettes.length)];
        r = p[0];
        g = p[1];
        b = p[2];
        bump = 110 + h * 90;
        rough = 195 + h2 * 40;
      } else if (kind === 'grass_side') {
        const lip = grassLip[x];
        if (y < lip) {
          const isEdge = y === lip - 1;
          r = isEdge ? 72 : 91 + h * 18;
          g = isEdge ? 128 : 155 + h * 22;
          b = isEdge ? 38 : 52 + h * 10;
          bump = 170 + h * 40;
          rough = 190;
        } else {
          // Dirt pixels with tiny pebble flecks
          const pebble = h > 0.87;
          r = pebble ? 120 : 112 + h * 28;
          g = pebble ? 114 : 78 + h * 20;
          b = pebble ? 108 : 52 + h * 14;
          bump = pebble ? 175 : 85 + h * 80;
          rough = 230;
        }
      } else if (kind === 'dirt') {
        const pebble = h > 0.88;
        const dark = h < 0.16;
        r = pebble ? 124 : dark ? 92 : 118 + h * 26;
        g = pebble ? 116 : dark ? 64 : 82 + h * 18;
        b = pebble ? 110 : dark ? 42 : 55 + h * 14;
        bump = pebble ? 175 : 90 + h * 85;
        rough = 232;
      } else if (kind === 'stone' || kind.includes('_ore')) {
        // Classic pixel cobble/stone blocks
        const band = ((x + Math.floor(y / 2) * 3) % 5 === 0) ? -14 : 0;
        const shade = 114 + Math.floor(h * 4) * 11 + band;
        r = shade;
        g = shade;
        b = shade + 2;
        bump = 100 + h * 85;
        rough = 215;

        if (kind.includes('_ore') && isOrePixel(x, y)) {
          const bright = h2 > 0.45;
          if (kind === 'diamond_ore') {
            r = bright ? 122 : 42;
            g = bright ? 245 : 196;
            b = bright ? 255 : 226;
            rough = 38;
            metal = 195;
          } else if (kind === 'gold_ore') {
            r = bright ? 252 : 212;
            g = bright ? 222 : 158;
            b = bright ? 72 : 28;
            rough = 48;
            metal = 238;
          } else {
            r = bright ? 228 : 178;
            g = bright ? 186 : 132;
            b = bright ? 152 : 102;
            rough = 78;
            metal = 210;
          }
          bump = 225;
        }
      } else if (kind === 'wood_log_side') {
        const ridge = (x % 4 === 0 || (x + y) % 9 === 0) ? -20 : 0;
        const grain = Math.floor(h * 3) * 8;
        r = 96 + grain + ridge;
        g = 68 + grain * 0.7 + ridge * 0.7;
        b = 38 + grain * 0.4 + ridge * 0.5;
        bump = 110 + (ridge === 0 ? 55 : -30);
        rough = 220;
      } else if (kind === 'wood_log_top') {
        const dx = Math.abs(x - 7.5);
        const dy = Math.abs(y - 7.5);
        const ringDist = Math.max(dx, dy);
        if (ringDist >= 6.5) {
          r = 88;
          g = 60;
          b = 34;
          bump = 190;
          rough = 225;
        } else {
          const isRing = Math.floor(ringDist) % 2 === 0;
          r = isRing ? 186 : 162;
          g = isRing ? 148 : 124;
          b = isRing ? 94 : 74;
          bump = isRing ? 145 : 115;
          rough = 195;
        }
      } else if (kind === 'leaves') {
        if (h < 0.24) {
          a = 0;
        }
        const palettes: [number, number, number][] = [
          [66, 128, 42],
          [50, 102, 30],
          [82, 148, 52],
          [38, 82, 24],
        ];
        const p = palettes[Math.floor(h2 * palettes.length)];
        r = p[0];
        g = p[1];
        b = p[2];
        bump = 90 + h2 * 125;
        rough = 190;
      } else if (kind === 'brick') {
        const row = Math.floor(y / 4);
        const offsetX = (row % 2) * 4;
        const isMortar = y % 4 === 0 || (x + offsetX) % 8 === 0;
        if (isMortar) {
          r = 196 + h * 12;
          g = 192 + h * 12;
          b = 182 + h * 12;
          bump = 65;
          rough = 240;
        } else {
          const tint = pxHash(Math.floor((x + offsetX) / 8), row, 91) * 24;
          r = 154 + h * 24 + tint;
          g = 64 + h * 16 + tint * 0.3;
          b = 48 + h * 12;
          bump = 160 + h * 50;
          rough = 200;
        }
      } else if (kind === 'sand') {
        const palettes: [number, number, number][] = [
          [228, 209, 139],
          [216, 196, 124],
          [238, 220, 154],
          [204, 184, 114],
        ];
        const p = palettes[Math.floor(h * palettes.length)];
        r = p[0];
        g = p[1];
        b = p[2];
        bump = 100 + h * 75;
        rough = 205;
      } else if (kind === 'glass') {
        const border = x === 0 || x === 15 || y === 0 || y === 15;
        const glint = (x === 3 && y === 3) || (x === 4 && y === 2) || (x === 2 && y === 4) || (x === 11 && y === 12) || (x === 12 && y === 11);
        if (border) {
          r = 185;
          g = 228;
          b = 245;
          a = 215;
          bump = 185;
          rough = 75;
        } else if (glint) {
          r = 255;
          g = 255;
          b = 255;
          a = 225;
          bump = 135;
          rough = 15;
        } else {
          r = 205;
          g = 240;
          b = 255;
          a = 68;
          bump = 128;
          rough = 18;
        }
      } else if (kind === 'dragon_egg') {
        // Iconic Minecraft obsidian-violet spotted Dragon Egg
        const spot = (x + y * 3) % 7 === 0 || (x * 2 + y) % 11 === 0;
        r = spot ? 98 : 22 + h * 14;
        g = spot ? 32 : 10 + h * 8;
        b = spot ? 138 : 34 + h * 18;
        bump = spot ? 195 : 110;
        rough = spot ? 55 : 95;
        metal = spot ? 170 : 40;
      }

      cImg.data[idx] = clampByte(r);
      cImg.data[idx + 1] = clampByte(g);
      cImg.data[idx + 2] = clampByte(b);
      cImg.data[idx + 3] = clampByte(a);

      const bVal = clampByte(bump);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = clampByte(rough);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      if (mImg) {
        const mVal = clampByte(metal);
        mImg.data[idx] = mVal;
        mImg.data[idx + 1] = mVal;
        mImg.data[idx + 2] = mVal;
        mImg.data[idx + 3] = 255;
      }
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  if (mCtx && mImg) mCtx.putImageData(mImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.magFilter = THREE.NearestFilter;
  bumpMap.minFilter = THREE.NearestFilter;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.magFilter = THREE.NearestFilter;
  roughnessMap.minFilter = THREE.NearestFilter;

  trackedTextures.push(map, bumpMap, roughnessMap);

  let metalnessMap: THREE.CanvasTexture | undefined;
  if (metalCanvas) {
    metalnessMap = new THREE.CanvasTexture(metalCanvas);
    metalnessMap.magFilter = THREE.NearestFilter;
    metalnessMap.minFilter = THREE.NearestFilter;
    trackedTextures.push(metalnessMap);
  }

  return { map, bumpMap, roughnessMap, metalnessMap };
}

function createEnderScaleTexture(maxAnisotropy: number, trackedTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = pxHash(x, y, 313);
      const isEdge = x % 4 === 0 || y % 4 === 0;
      const v = isEdge ? 190 : 215 + h * 40;
      const idx = (y * size + x) * 4;
      img.data[idx] = clampByte(v);
      img.data[idx + 1] = clampByte(v);
      img.data[idx + 2] = clampByte(v);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAnisotropy;
  trackedTextures.push(tex);
  return tex;
}

function createEnderWingTexture(maxAnisotropy: number, trackedTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = pxHash(x, y, 409);
      const vein = x === 0 || y === 0 || (x + y) % 7 === 0;
      const v = vein ? 160 : 220 + h * 35;
      const idx = (y * size + x) * 4;
      img.data[idx] = clampByte(v);
      img.data[idx + 1] = clampByte(v);
      img.data[idx + 2] = clampByte(v);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAnisotropy;
  trackedTextures.push(tex);
  return tex;
}

function createWaterNormalBumpTexture(maxAnisotropy: number, trackedTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const w1 = Math.sin(nx * Math.PI * 4 + ny * Math.PI * 2) * 0.5 + 0.5;
      const w2 = Math.cos(ny * Math.PI * 4 - nx * Math.PI * 2) * 0.5 + 0.5;
      const v = clampByte((w1 * 0.5 + w2 * 0.5) * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAnisotropy;
  trackedTextures.push(tex);
  return tex;
}

function createGrassBladeTexture(maxAnisotropy: number, trackedTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Crisp blocky Minecraft tall-grass pixel tufts
  const blades = [
    { x: 2, h: 9, c: '#4d8a2c' },
    { x: 4, h: 12, c: '#5ea337' },
    { x: 7, h: 14, c: '#4c862a' },
    { x: 10, h: 11, c: '#66ad3d' },
    { x: 13, h: 8, c: '#3f7322' },
  ];
  blades.forEach((b) => {
    ctx.fillStyle = b.c;
    ctx.fillRect(b.x, size - b.h, 2, b.h);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAnisotropy;
  trackedTextures.push(tex);
  return tex;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): MaterialLibrary {
  const maxAnisotropy = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const trackedTextures: THREE.Texture[] = [];
  const trackedMaterials: THREE.Material[] = [];
  const blocks: Record<string, THREE.Material[]> = {};

  const makeBlockMat = (maps: GeneratedMaps, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    const params: THREE.MeshStandardMaterialParameters = {
      map: maps.map,
      bumpMap: maps.bumpMap,
      bumpScale: 0.04,
      roughnessMap: maps.roughnessMap,
      roughness: 1.0,
      metalness: maps.metalnessMap ? 1.0 : 0.04,
      envMapIntensity: 0.65,
      ...opts,
    };
    if (maps.metalnessMap) {
      params.metalnessMap = maps.metalnessMap;
    }
    const mat = new THREE.MeshStandardMaterial(params);
    trackedMaterials.push(mat);
    return mat;
  };

  const grassTop = makeBlockMat(createMinecraftBlockMaps('grass_top', maxAnisotropy, trackedTextures));
  const grassSide = makeBlockMat(createMinecraftBlockMaps('grass_side', maxAnisotropy, trackedTextures));
  const dirtMat = makeBlockMat(createMinecraftBlockMaps('dirt', maxAnisotropy, trackedTextures));
  blocks.grass = [grassSide, grassSide, grassTop, dirtMat, grassSide, grassSide];
  blocks.dirt = Array(6).fill(dirtMat);

  const woodSide = makeBlockMat(createMinecraftBlockMaps('wood_log_side', maxAnisotropy, trackedTextures), { bumpScale: 0.06 });
  const woodTop = makeBlockMat(createMinecraftBlockMaps('wood_log_top', maxAnisotropy, trackedTextures));
  blocks.wood_log = [woodSide, woodSide, woodTop, woodTop, woodSide, woodSide];

  const leavesMat = makeBlockMat(createMinecraftBlockMaps('leaves', maxAnisotropy, trackedTextures), {
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });
  blocks.leaves = Array(6).fill(leavesMat);

  const glassMaps = createMinecraftBlockMaps('glass', maxAnisotropy, trackedTextures);
  const glassMat = new THREE.MeshPhysicalMaterial({
    map: glassMaps.map,
    transparent: true,
    opacity: isSoftwareGl ? 0.5 : 0.56,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    depthWrite: false,
    envMapIntensity: 1.2,
  });
  trackedMaterials.push(glassMat);
  blocks.glass = Array(6).fill(glassMat);

  const eggMaps = createMinecraftBlockMaps('dragon_egg', maxAnisotropy, trackedTextures);
  const eggMat = new THREE.MeshPhysicalMaterial({
    map: eggMaps.map,
    bumpMap: eggMaps.bumpMap,
    bumpScale: 0.06,
    roughnessMap: eggMaps.roughnessMap,
    roughness: 0.35,
    metalnessMap: eggMaps.metalnessMap,
    metalness: 0.4,
    iridescence: 0.85,
    clearcoat: 0.9,
    emissive: new THREE.Color('#4a1275'),
    emissiveIntensity: 0.45,
  });
  trackedMaterials.push(eggMat);
  blocks.dragon_egg = Array(6).fill(eggMat);

  ['stone', 'brick', 'sand', 'diamond_ore', 'gold_ore', 'iron_ore'].forEach((type) => {
    const maps = createMinecraftBlockMaps(type, maxAnisotropy, trackedTextures);
    const mat = makeBlockMat(maps, {
      bumpScale: type.includes('_ore') ? 0.06 : 0.045,
      envMapIntensity: type.includes('_ore') ? 1.15 : 0.55,
    });
    blocks[type] = Array(6).fill(mat);
  });

  const waterBump = createWaterNormalBumpTexture(maxAnisotropy, trackedTextures);
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#13658a'),
    roughness: 0.14,
    metalness: 0.04,
    bumpMap: waterBump,
    bumpScale: 0.12,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 1.3,
  });
  trackedMaterials.push(waterMaterial);

  const dragonScaleTex = createEnderScaleTexture(maxAnisotropy, trackedTextures);
  const dragonWingTex = createEnderWingTexture(maxAnisotropy, trackedTextures);
  const grassBladeTex = createGrassBladeTexture(maxAnisotropy, trackedTextures);

  return {
    blocks,
    waterMaterial,
    dragonScaleTex,
    dragonWingTex,
    grassBladeTex,
    dispose: () => {
      trackedMaterials.forEach((m) => m.dispose());
      trackedTextures.forEach((t) => t.dispose());
    },
  };
}
