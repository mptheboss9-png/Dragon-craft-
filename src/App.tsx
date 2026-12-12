import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Backpack,
  Compass,
  Volume2,
  VolumeX,
  Heart,
  X,
  Flame,
  HelpCircle,
  Eye,
  Hammer,
  Shield,
  Sparkles,
  Pause,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  Feather,
  MessageSquare,
} from 'lucide-react';
import {
  ActiveBuffs,
  BLOCK_COLORS,
  CraftingRecipe,
  DEFAULT_GAME_SETTINGS,
  DRAGON_TYPES,
  DragonArmorTier,
  DragonData,
  DragonSaddleTier,
  GameScreenState,
  GameSettings,
  GuideNpcRig,
  PlayMode,
  PlayerRig,
  RecipeCategory,
  TimeCycleSpeed,
  TimeOfDayPreset,
} from './game/types';
import { GameAudio } from './game/audio';
import { createMaterialLibrary, MaterialLibrary } from './game/textures';
import {
  applyDragonGearVisuals,
  buildDragonMesh,
  buildGuideNpcModel,
  buildPlayerModel,
  buildSkyAndAtmosphere,
  SkySystem,
} from './game/models';
import { CRAFTING_RECIPES, INITIAL_INVENTORY, RESOURCE_META } from './game/recipes';
import {
  addItemToInventory,
  applyCraftRecipe,
  assignHotbarSlot,
  canCraft,
  consumeItemFromInventory,
  createInitialHotbar,
  sanitizeSettings,
} from './game/rules';
import {
  advanceCycleTime,
  createAtmosphereState,
  evaluateAtmosphere,
  formatCycleClock,
  getTimePresetValue,
  shortestCycleDelta,
  wrapCycleTime,
} from './game/timeOfDay';
import {
  canCraftInMode,
  canPlaceBlockInMode,
  computeGuideNpcSteering,
  getContextualGuideTip,
  projectToRadar,
  shouldConsumeResourceInMode,
} from './game/radarAndGuide';
import { isVoxelExposed, raycastVoxel } from './game/voxelRaycaster';
import { BlockIcon } from './components/BlockIcon';
import { StarterScreen } from './components/StarterScreen';
import { SettingsModal } from './components/SettingsModal';
import { InventoryModal } from './components/InventoryModal';
import { PauseModal } from './components/PauseModal';
import { GuideModal } from './components/GuideModal';

const audio = new GameAudio();
const SETTINGS_STORAGE_KEY = 'dragoncraft_settings_v1';

function loadInitialSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

// Pre-allocated math helpers (zero GC inside 60 FPS loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);
  const radarCoordsRef = useRef<HTMLSpanElement>(null);

  const [gameState, setGameState] = useState<GameScreenState>(() =>
    typeof window !== 'undefined' && window.location.search.includes('autostart=1')
      ? 'playing'
      : 'title'
  );
  const [settings, setSettings] = useState<GameSettings>(() => loadInitialSettings());
  const [playMode, setPlayMode] = useState<PlayMode>('survival');
  const [creativeFlying, setCreativeFlying] = useState(false);

  const [hotbar, setHotbar] = useState<string[]>(() => createInitialHotbar());
  const [activeSlot, setActiveSlot] = useState(0);
  const [activeMenu, setActiveMenu] = useState<
    'none' | 'world' | 'settings' | 'controls' | 'craft' | 'inventory' | 'guide'
  >('none');
  const [craftFilter, setCraftFilter] = useState<'all' | RecipeCategory>('all');
  const [selectedRecipe, setSelectedRecipe] = useState<CraftingRecipe>(CRAFTING_RECIPES[0]);
  const [inventory, setInventory] = useState<Record<string, number>>(() => ({ ...INITIAL_INVENTORY }));
  const [buffs, setBuffs] = useState<ActiveBuffs>({
    swiftFlightUntil: 0,
    infernoBreathUntil: 0,
    nightSightUntil: 0,
  });
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [craftNotice, setCraftNotice] = useState<string | null>(null);

  const [cameraMode, setCameraMode] = useState<'first' | 'third'>('third');
  const [worldType, setWorldType] = useState<'hills' | 'mountains' | 'flat'>('hills');
  const [timePhase, setTimePhase] = useState<TimeOfDayPreset>('day');
  const [timeClock, setTimeClock] = useState<string>('10:15');
  const [spawnType, setSpawnType] = useState<string>('Ender');
  const [tamedDragonsList, setTamedDragonsList] = useState<DragonData[]>([]);
  const [nearDragon, setNearDragon] = useState<DragonData | null>(null);
  const [nearGuideNpc, setNearGuideNpc] = useState(false);
  const [guideTipDismissed, setGuideTipDismissed] = useState(false);
  const [guideTipIndex, setGuideTipIndex] = useState(0);
  const [ridingDragon, setRidingDragon] = useState<DragonData | null>(null);
  const [joystickActive, setJoystickActive] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    scene: null as THREE.Scene | null,
    camera: null as THREE.PerspectiveCamera | null,
    renderer: null as THREE.WebGLRenderer | null,
    hemiLight: null as THREE.HemisphereLight | null,
    sunLight: null as THREE.DirectionalLight | null,
    rimLight: null as THREE.DirectionalLight | null,
    sky: null as SkySystem | null,
    matLib: null as MaterialLibrary | null,
    isSoftwareGl: false,

    blocks: new Map<string, string>(),
    topSurfaceCache: new Map<string, { y: number; type: string }>(),
    renderedBlockTypes: new Map<string, string>(),
    blockBuckets: new Map<
      string,
      {
        mesh: THREE.InstancedMesh;
        keys: string[];
        keyToIndex: Map<string, number>;
        capacity: number;
      }
    >(),
    blockGeometry: new THREE.BoxGeometry(1, 1, 1),
    grassTuftMesh: null as THREE.InstancedMesh | null,
    grassTuftIndices: new Map<string, number[]>(),

    playerPos: new THREE.Vector3(0, 12, 0),
    playerVelocity: new THREE.Vector3(0, 0, 0),
    playerYaw: 0,
    playerPitch: -0.15,
    playerOnGround: false,
    playerRig: null as PlayerRig | null,
    camSmoothPos: new THREE.Vector3(0, 12, 8),
    camInitialized: false,
    playMode: 'survival' as PlayMode,
    creativeFlying: false,
    lastSpacePressMs: 0,

    guideNpc: {
      pos: new THREE.Vector3(2.4, 10, 2.4),
      yaw: Math.PI,
      walkPhase: 0,
      rig: null as GuideNpcRig | null,
    },
    nearGuideNpc: false,
    lastRadarDrawMs: 0,

    dragons: [] as DragonData[],
    heartParticles: [] as Particle[],
    fireParticles: [] as Particle[],
    breakParticles: [] as Particle[],
    sharedHeartGeo: null as THREE.BufferGeometry | null,
    sharedFireGeo: null as THREE.BufferGeometry | null,
    sharedBreakGeo: null as THREE.BufferGeometry | null,
    particleMaterials: new Map<string, THREE.Material>(),

    selectionBox: null as THREE.LineSegments | null,
    selectedBlockCoords: null as { x: number; y: number; z: number; faceNormal: THREE.Vector3 } | null,

    keys: {} as Record<string, boolean>,
    touchStart: { x: 0, y: 0 },
    joystickDir: { x: 0, y: 0 },
    mouseDragging: false,
    dragDistance: 0,
    prevMousePos: { x: 0, y: 0 },
    cameraMode: 'third' as 'first' | 'third',
    cycleTime: 0.18,
    targetCycleTime: null as number | null,
    autoTimeCycle: settings.autoTimeCycle,
    timeCycleSpeed: settings.timeCycleSpeed as TimeCycleSpeed,
    atmosphere: createAtmosphereState(),
    lastHudTimeKey: '',
    gameState: (typeof window !== 'undefined' && window.location.search.includes('autostart=1')
      ? 'playing'
      : 'title') as GameScreenState,
    lookSensitivity: 1.0,
    nearDragonId: null as string | null,
    worldInitialized: false,
    buffs: { swiftFlightUntil: 0, infernoBreathUntil: 0, nightSightUntil: 0 } as ActiveBuffs,
  });

  // Sync game state to DOM body attribute & simulation ref
  useEffect(() => {
    document.body.dataset.state = gameState;
    stateRef.current.gameState = gameState;
  }, [gameState]);

  // Sync settings to audio engine, time cycle, and localStorage
  useEffect(() => {
    stateRef.current.lookSensitivity = settings.lookSensitivity;
    stateRef.current.autoTimeCycle = settings.autoTimeCycle;
    stateRef.current.timeCycleSpeed = settings.timeCycleSpeed;
    audio.setAudioPreferences({
      musicEnabled: settings.musicEnabled,
      musicVolume: settings.musicVolume,
      sfxEnabled: settings.sfxEnabled,
      sfxVolume: settings.sfxVolume,
      soundtrackId: settings.soundtrackId,
    });
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Update buff countdown ticker only while at least one potion buff is active
  useEffect(() => {
    const now = Math.floor(Date.now() / 1000);
    const hasActiveBuff =
      buffs.swiftFlightUntil > now ||
      buffs.infernoBreathUntil > now ||
      buffs.nightSightUntil > now;
    if (!hasActiveBuff) return;
    setNowSec(now);
    const id = window.setInterval(() => {
      const current = Math.floor(Date.now() / 1000);
      setNowSec(current);
      if (
        buffs.swiftFlightUntil <= current &&
        buffs.infernoBreathUntil <= current &&
        buffs.nightSightUntil <= current
      ) {
        window.clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [buffs]);

  useEffect(() => {
    stateRef.current.buffs = buffs;
  }, [buffs]);

  const showToast = (msg: string) => {
    setCraftNotice(msg);
    window.setTimeout(() => {
      setCraftNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => sanitizeSettings({ ...prev, ...patch }));
  };

  const selectTimePreset = (preset: TimeOfDayPreset) => {
    stateRef.current.targetCycleTime = getTimePresetValue(preset);
    setTimePhase(preset);
    setTimeClock(formatCycleClock(getTimePresetValue(preset)));
  };

  const changePlayMode = (nextMode: PlayMode) => {
    stateRef.current.playMode = nextMode;
    document.body.dataset.playMode = nextMode;
    setPlayMode(nextMode);
    if (nextMode === 'survival') {
      stateRef.current.creativeFlying = false;
      setCreativeFlying(false);
    }
    showToast(
      nextMode === 'creative'
        ? 'Creative Mode: Unlimited blocks, free crafting & V/double-Space flight!'
        : 'Survival Mode: Gather blocks, craft recipes & tame dragons!'
    );
  };

  const toggleCreativeFlight = () => {
    if (stateRef.current.playMode !== 'creative') return;
    const next = !stateRef.current.creativeFlying;
    stateRef.current.creativeFlying = next;
    if (next) stateRef.current.playerVelocity.y = 0;
    setCreativeFlying(next);
  };

  const callSunnyNearby = () => {
    const state = stateRef.current;
    const colX = Math.floor(state.playerPos.x + 2.5);
    const colZ = Math.floor(state.playerPos.z + 2.0);
    const col = state.topSurfaceCache.get(`${colX},${colZ}`);
    const gy = col ? col.y + 1 : Math.max(2, state.playerPos.y);
    state.guideNpc.pos.set(colX + 0.5, gy, colZ + 0.5);
    state.guideNpc.rig?.root.position.copy(state.guideNpc.pos);
    spawnHeartParticles(state.guideNpc.pos, 0xfacc15);
    audio.playTameSuccess();
    showToast('Sunny is right beside you!');
  };

  const startSinglePlayer = () => {
    document.body.dataset.state = 'playing';
    stateRef.current.gameState = 'playing';
    stateRef.current.camInitialized = false;
    stateRef.current.keys = {};
    stateRef.current.mouseDragging = false;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveMenu('none');
    setGameState('playing');
    if (settings.musicEnabled) {
      audio.startMusic();
    }
  };

  const toggleMusicFromStarter = () => {
    const next = !settings.musicEnabled;
    updateSettings({ musicEnabled: next });
    if (next) {
      audio.setAudioPreferences({ ...settings, musicEnabled: true });
      audio.startMusic();
    } else {
      audio.stopMusic();
    }
  };

  const toggleAllAudio = () => {
    const currentlyMuted = !settings.musicEnabled && !settings.sfxEnabled;
    if (currentlyMuted) {
      updateSettings({ musicEnabled: true, sfxEnabled: true });
      audio.startMusic();
    } else {
      updateSettings({ musicEnabled: false, sfxEnabled: false });
      audio.stopMusic();
    }
  };

  const hasSolidBlock = (x: number, y: number, z: number) => {
    const key = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    return stateRef.current.blocks.has(key);
  };

  const checkCollision = (pos: THREE.Vector3, sizeX = 0.58, sizeY = 1.75, sizeZ = 0.58): boolean => {
    const halfX = sizeX / 2;
    const halfZ = sizeZ / 2;
    const minX = Math.floor(pos.x - halfX);
    const maxX = Math.floor(pos.x + halfX);
    const minY = Math.floor(pos.y);
    const maxY = Math.floor(pos.y + sizeY);
    const minZ = Math.floor(pos.z - halfZ);
    const maxZ = Math.floor(pos.z + halfZ);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          if (hasSolidBlock(cx, cy, cz)) return true;
        }
      }
    }
    return false;
  };

  const getOrCreateBlockBucket = (type: string, minCapacity: number) => {
    const state = stateRef.current;
    const existing = state.blockBuckets.get(type);
    if (existing && existing.capacity >= minCapacity) {
      return existing;
    }

    const capacity = Math.max(minCapacity + 128, existing ? existing.capacity * 2 : 256);
    const materials = state.matLib!.blocks[type] || state.matLib!.blocks.stone;
    const instanced = new THREE.InstancedMesh(state.blockGeometry, materials, capacity);
    instanced.receiveShadow = true;
    instanced.castShadow = !state.isSoftwareGl && type !== 'glass' && type !== 'sand';
    instanced.frustumCulled = false;
    instanced.count = 0;

    if (existing) {
      for (let i = 0; i < existing.keys.length; i++) {
        existing.mesh.getMatrixAt(i, _dummy.matrix);
        instanced.setMatrixAt(i, _dummy.matrix);
      }
      instanced.count = existing.keys.length;
      instanced.instanceMatrix.needsUpdate = true;
      state.scene?.remove(existing.mesh);
      existing.mesh.dispose();
    }

    const bucket = {
      mesh: instanced,
      keys: existing ? existing.keys : [],
      keyToIndex: existing ? existing.keyToIndex : new Map<string, number>(),
      capacity,
    };
    state.scene?.add(instanced);
    state.blockBuckets.set(type, bucket);
    return bucket;
  };

  const addBlockInstance = (x: number, y: number, z: number, type: string) => {
    const state = stateRef.current;
    const key = `${x},${y},${z}`;
    if (state.renderedBlockTypes.has(key) || !state.matLib) return;
    if (!isVoxelExposed(x, y, z, (nx, ny, nz) => state.blocks.get(`${nx},${ny},${nz}`))) return;

    const currentLen = state.blockBuckets.get(type)?.keys.length ?? 0;
    const bucket = getOrCreateBlockBucket(type, currentLen + 1);
    const idx = bucket.keys.length;
    _dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    bucket.mesh.setMatrixAt(idx, _dummy.matrix);
    bucket.keys.push(key);
    bucket.keyToIndex.set(key, idx);
    bucket.mesh.count = bucket.keys.length;
    bucket.mesh.instanceMatrix.needsUpdate = true;
    state.renderedBlockTypes.set(key, type);
  };

  const removeBlockInstance = (key: string) => {
    const state = stateRef.current;
    const prevType = state.renderedBlockTypes.get(key);
    if (!prevType) return;
    state.renderedBlockTypes.delete(key);

    const bucket = state.blockBuckets.get(prevType);
    if (!bucket) return;
    const idx = bucket.keyToIndex.get(key);
    if (idx === undefined) return;

    const lastIdx = bucket.keys.length - 1;
    if (idx !== lastIdx) {
      const lastKey = bucket.keys[lastIdx];
      bucket.mesh.getMatrixAt(lastIdx, _dummy.matrix);
      bucket.mesh.setMatrixAt(idx, _dummy.matrix);
      bucket.keys[idx] = lastKey;
      bucket.keyToIndex.set(lastKey, idx);
    }
    bucket.keys.pop();
    bucket.keyToIndex.delete(key);
    bucket.mesh.count = bucket.keys.length;
    bucket.mesh.instanceMatrix.needsUpdate = true;
  };

  const refreshTopSurfaceColumn = (x: number, z: number) => {
    const state = stateRef.current;
    const colKey = `${x},${z}`;
    for (let y = 24; y >= 0; y--) {
      const type = state.blocks.get(`${x},${y},${z}`);
      if (type) {
        state.topSurfaceCache.set(colKey, { y, type });
        return;
      }
    }
    state.topSurfaceCache.delete(colKey);
  };

  const rebuildTopSurfaceCache = () => {
    const state = stateRef.current;
    state.topSurfaceCache.clear();
    state.blocks.forEach((type, key) => {
      const [bx, by, bz] = key.split(',').map(Number);
      const colKey = `${bx},${bz}`;
      const prev = state.topSurfaceCache.get(colKey);
      if (!prev || by > prev.y) {
        state.topSurfaceCache.set(colKey, { y: by, type });
      }
    });
  };

  const getGroundHeightAt = (x: number, z: number) => {
    const entry = stateRef.current.topSurfaceCache.get(`${Math.floor(x)},${Math.floor(z)}`);
    return entry ? entry.y + 1 : 1.65;
  };

  const updateVoxelRenderingAround = (x: number, y: number, z: number) => {
    const state = stateRef.current;
    const key = `${x},${y},${z}`;
    refreshTopSurfaceColumn(x, z);

    if (!state.blocks.has(key)) {
      removeBlockInstance(key);
      const tuftIds = state.grassTuftIndices.get(key);
      if (tuftIds && state.grassTuftMesh) {
        tuftIds.forEach((id) => state.grassTuftMesh!.setMatrixAt(id, _zeroMatrix));
        state.grassTuftMesh.instanceMatrix.needsUpdate = true;
        state.grassTuftIndices.delete(key);
      }
    }

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let oz = -1; oz <= 1; oz++) {
          const cx = x + ox;
          const cy = y + oy;
          const cz = z + oz;
          const nKey = `${cx},${cy},${cz}`;
          const blockType = state.blocks.get(nKey);
          if (!blockType) continue;

          const exposed = isVoxelExposed(cx, cy, cz, (nx, ny, nz) =>
            state.blocks.get(`${nx},${ny},${nz}`)
          );
          if (exposed) {
            if (!state.renderedBlockTypes.has(nKey)) {
              addBlockInstance(cx, cy, cz, blockType);
            }
          } else {
            removeBlockInstance(nKey);
          }
        }
      }
    }
  };

  const rebuildGrassTufts = () => {
    const state = stateRef.current;
    if (!state.scene || !state.matLib) return;

    if (state.grassTuftMesh) {
      state.scene.remove(state.grassTuftMesh);
      state.grassTuftMesh.geometry.dispose();
      (state.grassTuftMesh.material as THREE.Material).dispose();
      state.grassTuftMesh = null;
    }
    state.grassTuftIndices.clear();

    const candidates: { x: number; y: number; z: number; key: string }[] = [];
    state.blocks.forEach((type, key) => {
      if (type !== 'grass') return;
      const [bx, by, bz] = key.split(',').map(Number);
      if (!state.blocks.has(`${bx},${by + 1},${bz}`) && by >= 2 && Math.random() < 0.42) {
        candidates.push({ x: bx, y: by, z: bz, key });
      }
    });

    if (candidates.length === 0) return;

    const plane1 = new THREE.PlaneGeometry(0.62, 0.45);
    plane1.translate(0, 0.22, 0);
    const plane2 = plane1.clone().rotateY(Math.PI / 2);

    const geo = new THREE.BufferGeometry();
    const pos1 = plane1.attributes.position.array as Float32Array;
    const pos2 = plane2.attributes.position.array as Float32Array;
    const positions = new Float32Array(pos1.length + pos2.length);
    positions.set(pos1, 0);
    positions.set(pos2, pos1.length);

    const uv1 = plane1.attributes.uv.array as Float32Array;
    const uv2 = plane2.attributes.uv.array as Float32Array;
    const uvs = new Float32Array(uv1.length + uv2.length);
    uvs.set(uv1, 0);
    uvs.set(uv2, uv1.length);

    const norm1 = plane1.attributes.normal.array as Float32Array;
    const norm2 = plane2.attributes.normal.array as Float32Array;
    const normals = new Float32Array(norm1.length + norm2.length);
    normals.set(norm1, 0);
    normals.set(norm2, norm1.length);

    const idx1 = Array.from(plane1.index!.array);
    const idx2 = Array.from(plane2.index!.array).map((v) => v + 4);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex([...idx1, ...idx2]);
    plane1.dispose();
    plane2.dispose();

    const mat = new THREE.MeshStandardMaterial({
      map: state.matLib.grassBladeTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0,
    });

    const instanced = new THREE.InstancedMesh(geo, mat, candidates.length);
    instanced.receiveShadow = true;

    const tint = new THREE.Color();
    candidates.forEach((c, idx) => {
      _dummy.position.set(
        c.x + 0.25 + Math.random() * 0.5,
        c.y + 0.99,
        c.z + 0.25 + Math.random() * 0.5
      );
      _dummy.rotation.set(0, Math.random() * Math.PI, 0);
      const s = 0.78 + Math.random() * 0.42;
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      instanced.setMatrixAt(idx, _dummy.matrix);

      tint.setHSL(0.26 + (Math.random() - 0.5) * 0.04, 0.45, 0.5 + (Math.random() - 0.5) * 0.1);
      instanced.setColorAt(idx, tint);

      state.grassTuftIndices.set(c.key, [idx]);
    });

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    instanced.computeBoundingSphere();

    state.scene.add(instanced);
    state.grassTuftMesh = instanced;
  };

  const buildVoxelMap = (genType: 'hills' | 'mountains' | 'flat') => {
    const state = stateRef.current;

    state.blockBuckets.forEach((b) => {
      state.scene?.remove(b.mesh);
      b.mesh.dispose();
    });
    state.blockBuckets.clear();
    state.renderedBlockTypes.clear();
    state.blocks.clear();

    const half = 15;
    for (let x = -half; x <= half; x++) {
      for (let z = -half; z <= half; z++) {
        const edgeDist = Math.max(Math.abs(x), Math.abs(z));
        const coastFalloff = Math.max(0, (edgeDist - 11) / 4);

        let height = 3;
        if (genType === 'hills') {
          height = Math.round(
            5.5 +
              Math.sin(x * 0.17) * Math.cos(z * 0.17) * 3.6 +
              Math.sin((x + z) * 0.11) * 1.4 -
              coastFalloff * 4.5
          );
        } else if (genType === 'mountains') {
          height = Math.round(
            7.5 +
              Math.sin(x * 0.12) * Math.sin(z * 0.12) * 5.8 +
              Math.cos(x * 0.08 - z * 0.06) * 2.5 -
              coastFalloff * 6.0
          );
        } else {
          height = Math.round(3.5 - coastFalloff * 2.0);
        }

        height = Math.max(1, Math.min(15, height));

        for (let y = 0; y <= height; y++) {
          let type = 'stone';
          if (y === height) {
            type = height <= 2 ? 'sand' : 'grass';
          } else if (y >= height - 2) {
            type = height <= 2 ? 'sand' : 'dirt';
          }

          if (type === 'stone' && y < height - 1) {
            const r = Math.random();
            if (r < 0.06) type = 'diamond_ore';
            else if (r < 0.12) type = 'gold_ore';
            else if (r < 0.22) type = 'iron_ore';
          }

          state.blocks.set(`${x},${y},${z}`, type);
        }

        if (height > 2 && Math.random() < 0.025 && Math.abs(x) < 12 && Math.abs(z) < 12) {
          const treeY = height + 1;
          for (let ty = 0; ty < 4; ty++) {
            state.blocks.set(`${x},${treeY + ty},${z}`, 'wood_log');
          }
          for (let lx = -2; lx <= 2; lx++) {
            for (let lz = -2; lz <= 2; lz++) {
              for (let ly = 2; ly <= 4; ly++) {
                if (Math.abs(lx) === 2 && Math.abs(lz) === 2) continue;
                if (ly === 4 && (Math.abs(lx) > 1 || Math.abs(lz) > 1)) continue;
                state.blocks.set(`${x + lx},${treeY + ly},${z + lz}`, 'leaves');
              }
            }
          }
        }
      }
    }

    // Dragon Altar Stone Pedestal
    const cx = 3;
    const cz = -3;
    let altarBaseY = 4;
    for (let y = 15; y >= 1; y--) {
      if (state.blocks.has(`${cx},${y},${cz}`)) {
        altarBaseY = y;
        break;
      }
    }
    state.blocks.set(`${cx},${altarBaseY + 1},${cz}`, 'stone');
    state.blocks.set(`${cx + 1},${altarBaseY},${cz}`, 'stone');
    state.blocks.set(`${cx},${altarBaseY},${cz + 1}`, 'stone');
    state.blocks.set(`${cx},${altarBaseY + 2},${cz}`, 'dragon_egg');

    // Batch all exposed voxels by block type into InstancedMesh buckets
    const grouped = new Map<string, { x: number; y: number; z: number; key: string }[]>();
    const getBlock = (nx: number, ny: number, nz: number) => state.blocks.get(`${nx},${ny},${nz}`);
    state.blocks.forEach((type, key) => {
      const [bx, by, bz] = key.split(',').map(Number);
      if (!isVoxelExposed(bx, by, bz, getBlock)) return;
      let arr = grouped.get(type);
      if (!arr) {
        arr = [];
        grouped.set(type, arr);
      }
      arr.push({ x: bx, y: by, z: bz, key });
    });

    grouped.forEach((entries, type) => {
      const bucket = getOrCreateBlockBucket(type, entries.length);
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        _dummy.position.set(entry.x + 0.5, entry.y + 0.5, entry.z + 0.5);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        bucket.mesh.setMatrixAt(i, _dummy.matrix);
        bucket.keys.push(entry.key);
        bucket.keyToIndex.set(entry.key, i);
        state.renderedBlockTypes.set(entry.key, type);
      }
      bucket.mesh.count = entries.length;
      bucket.mesh.instanceMatrix.needsUpdate = true;
    });

    rebuildTopSurfaceCache();
    rebuildGrassTufts();
    state.guideNpc.pos.set(2.4, getGroundHeightAt(2.4, 2.4), 2.4);
  };

  const getCachedParticleMaterial = (key: string, factory: () => THREE.Material) => {
    const cache = stateRef.current.particleMaterials;
    let mat = cache.get(key);
    if (!mat) {
      mat = factory();
      cache.set(key, mat);
    }
    return mat;
  };

  const spawnHeartParticles = (pos: THREE.Vector3, colorHex = 0xff4d6d) => {
    const state = stateRef.current;
    if (!state.sharedHeartGeo) {
      state.sharedHeartGeo = new THREE.OctahedronGeometry(0.11, 0);
    }
    const material = getCachedParticleMaterial(
      `heart_${colorHex}`,
      () => new THREE.MeshBasicMaterial({ color: colorHex })
    );
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(state.sharedHeartGeo, material);
      mesh.position.copy(pos).add(
        _v1.set((Math.random() - 0.5) * 0.9, Math.random() * 0.6 + 0.4, (Math.random() - 0.5) * 0.9)
      );
      state.scene?.add(mesh);
      state.heartParticles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 2 + 1.2, (Math.random() - 0.5) * 1.4),
        life: 1.0,
        maxLife: 1.0,
      });
    }
  };

  const spawnBreakParticles = (pos: THREE.Vector3, type: string) => {
    const state = stateRef.current;
    if (!state.sharedBreakGeo) {
      state.sharedBreakGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    }
    const color = BLOCK_COLORS[type]?.top || '#7f8c8d';
    const material = getCachedParticleMaterial(
      `break_${color}`,
      () => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85 })
    );
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(state.sharedBreakGeo, material);
      mesh.position.copy(pos).add(
        _v1.set((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45)
      );
      state.scene?.add(mesh);
      state.breakParticles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 2 + 1, (Math.random() - 0.5) * 2.4),
        life: 0.65,
        maxLife: 0.65,
      });
    }
  };

  const spawnFireParticles = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    pColorHex: string,
    glowHex: string,
    boosted = false
  ) => {
    const state = stateRef.current;
    if (!state.sharedFireGeo) {
      state.sharedFireGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    }
    const coreMat = getCachedParticleMaterial(
      `fire_core_${glowHex}`,
      () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(glowHex),
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
    );
    const outerMat = getCachedParticleMaterial(
      `fire_outer_${pColorHex}`,
      () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(pColorHex),
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
    );

    const count = boosted ? 11 : 6;
    const spread = boosted ? 2.1 : 1.3;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(state.sharedFireGeo, i % 2 === 0 ? coreMat : outerMat);
      mesh.position.copy(origin).add(
        _v1.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)
      );
      state.scene?.add(mesh);
      const force = dir
        .clone()
        .multiplyScalar((boosted ? 10 : 7.5) + Math.random() * 2.5)
        .add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread));
      state.fireParticles.push({
        mesh,
        vel: force,
        life: boosted ? 0.95 : 0.75,
        maxLife: boosted ? 0.95 : 0.75,
      });
    }
  };

  const syncTamedDragons = () => {
    setTamedDragonsList([...stateRef.current.dragons.filter((d) => d.tamed)]);
  };

  const spawnDragon = (type: string, name?: string, tamed = false, playSfx = true) => {
    const state = stateRef.current;
    const id = Math.random().toString(36).slice(2, 11);
    const names = ['Jean', 'Obsidia', 'Ignis', 'Sylva', 'Glacia', 'Aureum', 'Cinder', 'Vex', 'Enderis'];
    const dName = name || names[Math.floor(Math.random() * names.length)];
    const config = DRAGON_TYPES[type] || DRAGON_TYPES.Ender;

    const rx = state.playerPos.x + (Math.random() - 0.5) * 14;
    const rz = state.playerPos.z + (Math.random() - 0.5) * 14;
    const ry = Math.max(9, state.playerPos.y + 4 + Math.random() * 4);

    const scale = tamed ? 1.05 : 0.95;
    const { mesh, rig } = buildDragonMesh(
      config,
      scale,
      state.matLib?.dragonScaleTex,
      state.matLib?.dragonWingTex
    );
    mesh.position.set(rx, ry, rz);
    state.scene?.add(mesh);

    const d: DragonData = {
      id,
      name: dName,
      type,
      color: config.color,
      tamed,
      state: tamed ? 'follow' : 'wander',
      health: 100,
      maxHealth: 100,
      saddleTier: 'none',
      armorTier: 'none',
      position: new THREE.Vector3(rx, ry, rz),
      targetPos: new THREE.Vector3(rx, ry, rz),
      mesh,
      rig,
      wingPhase: Math.random() * Math.PI * 2,
      jawOpen: 0.85,
      bankAngle: 0,
      scale,
    };

    state.dragons.push(d);
    if (playSfx) audio.playRoar();
    syncTamedDragons();
  };

  const hatchEggAt = (x: number, y: number, z: number) => {
    const state = stateRef.current;
    const key = `${x},${y},${z}`;
    if (state.blocks.get(key) !== 'dragon_egg') return;

    audio.playTameSuccess();
    state.blocks.delete(key);
    updateVoxelRenderingAround(x, y, z);

    const types = Object.keys(DRAGON_TYPES);
    const chosenType = types[Math.floor(Math.random() * types.length)];
    const config = DRAGON_TYPES[chosenType];
    const id = Math.random().toString(36).slice(2, 11);
    const babyName = `Baby ${chosenType}`;

    const { mesh, rig } = buildDragonMesh(
      config,
      0.52,
      state.matLib?.dragonScaleTex,
      state.matLib?.dragonWingTex
    );
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    state.scene?.add(mesh);

    const baby: DragonData = {
      id,
      name: babyName,
      type: chosenType,
      color: config.color,
      tamed: true,
      state: 'follow',
      health: 40,
      maxHealth: 40,
      saddleTier: 'none',
      armorTier: 'none',
      position: new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5),
      targetPos: new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5),
      mesh,
      rig,
      wingPhase: 0,
      jawOpen: 0.6,
      bankAngle: 0,
      scale: 0.52,
    };

    state.dragons.push(baby);
    spawnHeartParticles(baby.position);
    syncTamedDragons();
  };

  // Craft Item from Recipe
  const canCraftRecipe = (recipe: CraftingRecipe): boolean => {
    return canCraftInMode(playMode, recipe, inventory);
  };

  const handleCraft = (recipe: CraftingRecipe) => {
    if (playMode === 'creative') {
      audio.playCraft();
      setInventory((prev) => addItemToInventory(prev, recipe.id, recipe.outputCount));
      showToast(`Creative Crafted ${recipe.outputCount}× ${recipe.name}`);
      return;
    }
    const result = applyCraftRecipe(recipe, inventory);
    if (!result.success) return;
    audio.playCraft();
    setInventory(result.inventory);
    showToast(`Crafted ${recipe.outputCount}× ${recipe.name}`);
  };

  const handleAssignHotbar = (slotIdx: number, itemId: string) => {
    setHotbar((prev) => assignHotbarSlot(prev, slotIdx, itemId));
    showToast(`Assigned ${RESOURCE_META[itemId]?.name || itemId} to Slot ${slotIdx + 1 === 10 ? 0 : slotIdx + 1}`);
  };

  // Equip Saddle or Armor onto a Tamed Dragon
  const equipSaddleOnDragon = (dragonId: string, itemId: 'dragon_saddle' | 'royal_saddle') => {
    if ((inventory[itemId] || 0) <= 0) return;
    const d = stateRef.current.dragons.find((item) => item.id === dragonId);
    if (!d || !d.rig) return;

    const newTier: DragonSaddleTier = itemId === 'royal_saddle' ? 'royal' : 'leather';
    d.saddleTier = newTier;
    applyDragonGearVisuals(d.rig, d.saddleTier, d.armorTier);
    setInventory((prev) => ({ ...prev, [itemId]: Math.max(0, (prev[itemId] || 0) - 1) }));
    audio.playCraft();
    spawnHeartParticles(d.position, 0xf1c40f);
    syncTamedDragons();
    if (nearDragon?.id === d.id) setNearDragon({ ...d });
    showToast(`Equipped ${RESOURCE_META[itemId].name} on ${d.name}`);
  };

  const equipArmorOnDragon = (
    dragonId: string,
    itemId: 'iron_dragon_armor' | 'diamond_dragon_armor' | 'ender_dragon_armor'
  ) => {
    if ((inventory[itemId] || 0) <= 0) return;
    const d = stateRef.current.dragons.find((item) => item.id === dragonId);
    if (!d || !d.rig) return;

    const tierMap: Record<string, { tier: DragonArmorTier; maxHp: number }> = {
      iron_dragon_armor: { tier: 'iron', maxHp: 160 },
      diamond_dragon_armor: { tier: 'diamond', maxHp: 220 },
      ender_dragon_armor: { tier: 'ender', maxHp: 280 },
    };
    const spec = tierMap[itemId];
    d.armorTier = spec.tier;
    d.maxHealth = spec.maxHp;
    d.health = Math.min(d.maxHealth, d.health + 60);
    applyDragonGearVisuals(d.rig, d.saddleTier, d.armorTier);
    setInventory((prev) => ({ ...prev, [itemId]: Math.max(0, (prev[itemId] || 0) - 1) }));
    audio.playCraft();
    spawnHeartParticles(d.position, 0x3ee8ff);
    syncTamedDragons();
    if (nearDragon?.id === d.id) setNearDragon({ ...d });
    showToast(`Equipped ${RESOURCE_META[itemId].name} on ${d.name}`);
  };

  const drinkPotion = (potionId: string) => {
    if ((inventory[potionId] || 0) <= 0) return;
    audio.playPotion();
    setInventory((prev) => ({ ...prev, [potionId]: Math.max(0, (prev[potionId] || 0) - 1) }));
    const now = Math.floor(Date.now() / 1000);

    if (potionId === 'potion_healing') {
      stateRef.current.dragons.forEach((d) => {
        if (d.tamed) {
          d.health = d.maxHealth;
          spawnHeartParticles(d.position, 0xff4d6d);
        }
      });
      spawnHeartParticles(stateRef.current.playerPos, 0x2ecc71);
      syncTamedDragons();
      showToast('Elixir of Vitality: All tamed dragons healed!');
    } else if (potionId === 'potion_swift_flight') {
      setBuffs((prev) => ({ ...prev, swiftFlightUntil: now + 45 }));
      spawnHeartParticles(stateRef.current.playerPos, 0x38bdf8);
      showToast('Potion of Skywind active for 45s!');
    } else if (potionId === 'potion_inferno') {
      setBuffs((prev) => ({ ...prev, infernoBreathUntil: now + 45 }));
      spawnHeartParticles(stateRef.current.playerPos, 0xf97316);
      showToast('Dragonfire Brew active for 45s!');
    } else if (potionId === 'potion_night_sight') {
      setBuffs((prev) => ({ ...prev, nightSightUntil: now + 60 }));
      spawnHeartParticles(stateRef.current.playerPos, 0xa855f7);
      showToast('Ender-Eye Tonic active for 60s!');
    }
  };

  const interactNearDragon = () => {
    if (!nearDragon) return;
    const state = stateRef.current;
    const selectedItemId = hotbar[activeSlot];
    const actualD = state.dragons.find((d) => d.id === nearDragon.id);
    if (!actualD) return;

    if (selectedItemId === 'fish' && !actualD.tamed) {
      if (shouldConsumeResourceInMode(playMode) && (inventory.fish || 0) <= 0) {
        showToast('Out of Raw Salmon!');
        return;
      }
      if (shouldConsumeResourceInMode(playMode)) {
        setInventory((prev) => consumeItemFromInventory(prev, 'fish', 1).inventory);
      }
      audio.playTameAttempt();
      if (Math.random() < 0.45) {
        actualD.tamed = true;
        actualD.state = 'follow';
        actualD.scale = 1.05;
        actualD.mesh?.scale.setScalar(1.05);
        actualD.jawOpen = 0.7;
        spawnHeartParticles(actualD.position);
        audio.playTameSuccess();
        showToast(`Tamed ${actualD.name}!`);
      } else {
        spawnBreakParticles(actualD.position, 'brick');
      }
      syncTamedDragons();
      setNearDragon({ ...actualD });
    } else if (selectedItemId === 'golden_apple' && actualD.tamed) {
      if (shouldConsumeResourceInMode(playMode) && (inventory.golden_apple || 0) <= 0) {
        showToast('Out of Golden Apples!');
        return;
      }
      if (shouldConsumeResourceInMode(playMode)) {
        setInventory((prev) => consumeItemFromInventory(prev, 'golden_apple', 1).inventory);
      }
      audio.playTameSuccess();
      if (actualD.scale < 1.05) {
        actualD.scale = 1.05;
        actualD.mesh?.scale.setScalar(1.05);
        actualD.name = actualD.name.replace('Baby ', '');
      }
      actualD.health = Math.min(actualD.maxHealth, actualD.health + 25);
      spawnHeartParticles(actualD.position);
      syncTamedDragons();
      setNearDragon({ ...actualD });
    } else if (actualD.tamed) {
      if (actualD.state === 'follow') actualD.state = 'sit';
      else if (actualD.state === 'sit') actualD.state = 'follow';
      else if (actualD.state === 'ride') {
        setRidingDragon(null);
        actualD.state = 'follow';
      }
      syncTamedDragons();
      setNearDragon({ ...actualD });
    }
  };

  const triggerDismount = () => {
    if (!ridingDragon) return;
    const actualD = stateRef.current.dragons.find((d) => d.id === ridingDragon.id);
    if (actualD) {
      actualD.state = 'follow';
      setRidingDragon(null);
    }
  };

  useEffect(() => {
    const rig = stateRef.current.playerRig;
    if (!rig) return;
    const itemId = hotbar[activeSlot];
    const mat = rig.heldItemMesh.material as THREE.MeshStandardMaterial;
    if (itemId === 'fish') mat.color.set('#5dade2');
    else if (itemId === 'golden_apple') mat.color.set('#f1c40f');
    else mat.color.set(BLOCK_COLORS[itemId]?.top || RESOURCE_META[itemId]?.color || '#7f8c8d');
  }, [activeSlot, hotbar]);

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    const clearInputs = () => {
      stateRef.current.keys = {};
      stateRef.current.mouseDragging = false;
    };

    const target = e.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
    if (isTyping) return;

    // Title screen keyboard handshake
    if (gameState === 'title') {
      if (e.code === 'Escape' && activeMenu !== 'none') {
        setActiveMenu('none');
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && activeMenu === 'none') {
        e.preventDefault();
        startSinglePlayer();
      }
      return;
    }

    // Pause menu toggle
    if (e.code === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (activeMenu !== 'none') {
        setActiveMenu('none');
      } else {
        clearInputs();
        setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      }
      return;
    }

    if (gameState !== 'playing') return;

    // Inventory modal shortcut (E when not riding, or I anytime)
    if (e.key === 'i' || e.key === 'I' || ((e.key === 'e' || e.key === 'E') && !ridingDragon)) {
      clearInputs();
      setActiveMenu((prev) => (prev === 'inventory' ? 'none' : 'inventory'));
      return;
    }

    if (e.key === 'c' || e.key === 'C') {
      clearInputs();
      setActiveMenu((prev) => (prev === 'craft' ? 'none' : 'craft'));
      return;
    }

    if (e.key === 'g' || e.key === 'G') {
      clearInputs();
      setActiveMenu((prev) => (prev === 'guide' ? 'none' : 'guide'));
      return;
    }

    if (activeMenu !== 'none') return;

    if (e.code === 'Space' && !e.repeat && stateRef.current.playMode === 'creative' && !ridingDragon) {
      const now = performance.now();
      if (now - stateRef.current.lastSpacePressMs < 320) {
        toggleCreativeFlight();
        stateRef.current.lastSpacePressMs = 0;
      } else {
        stateRef.current.lastSpacePressMs = now;
      }
    }

    if ((e.key === 'v' || e.key === 'V') && stateRef.current.playMode === 'creative' && !ridingDragon) {
      toggleCreativeFlight();
      return;
    }

    stateRef.current.keys[e.code] = true;
    if (e.key >= '1' && e.key <= '9') setActiveSlot(parseInt(e.key, 10) - 1);
    if (e.key === '0') setActiveSlot(9);
    if (e.key === 'f' || e.key === 'F') interactNearDragon();
    if (e.key === 'r' || e.key === 'R') {
      if (nearDragon && nearDragon.tamed) {
        const actualD = stateRef.current.dragons.find((d) => d.id === nearDragon.id);
        if (actualD) {
          actualD.state = 'ride';
          setRidingDragon(actualD);
        }
      }
    }
    if (e.key === 'Shift' && ridingDragon) triggerDismount();
  };

  useEffect(() => {
    const clearInputs = () => {
      stateRef.current.keys = {};
      stateRef.current.mouseDragging = false;
    };
    const handleKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, []);

  useEffect(() => {
    stateRef.current.cameraMode = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    if (stateRef.current.worldInitialized && stateRef.current.scene) {
      buildVoxelMap(worldType);
    }
  }, [worldType]);

  // Main 3D WebGL Lifecycle
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const state = stateRef.current;
    state.dragons = [];
    state.heartParticles = [];
    state.breakParticles = [];
    state.fireParticles = [];
    state.nearDragonId = null;
    state.camInitialized = false;
    state.blockGeometry = new THREE.BoxGeometry(1, 1, 1);

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    state.isSoftwareGl = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    state.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xb8dcf2, 0.015);
    state.scene = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      68,
      (canvas.clientWidth || window.innerWidth) / (canvas.clientHeight || window.innerHeight),
      0.1,
      220
    );
    camera.position.set(0, 12, 8);
    state.camera = camera;

    const hemiLight = new THREE.HemisphereLight(0x9bd3ff, 0x4b3b2a, 0.72);
    scene.add(hemiLight);
    state.hemiLight = hemiLight;

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 1.85);
    sunLight.position.set(22, 34, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    const shadowBound = 22;
    sunLight.shadow.camera.left = -shadowBound;
    sunLight.shadow.camera.right = shadowBound;
    sunLight.shadow.camera.top = shadowBound;
    sunLight.shadow.camera.bottom = -shadowBound;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);
    state.sunLight = sunLight;

    const rimLight = new THREE.DirectionalLight(0x7fb3e8, 0.48);
    rimLight.position.set(-20, 14, -22);
    scene.add(rimLight);
    state.rimLight = rimLight;

    const sky = buildSkyAndAtmosphere(scene);
    state.sky = sky;

    const matLib = createMaterialLibrary(renderer, isSoftwareGl);
    state.matLib = matLib;

    const seabedGeo = new THREE.CircleGeometry(132, 48);
    seabedGeo.rotateX(-Math.PI / 2);
    const seabedMat = new THREE.MeshStandardMaterial({ color: 0x163847, roughness: 0.95 });
    const seabed = new THREE.Mesh(seabedGeo, seabedMat);
    seabed.position.y = 0.35;
    seabed.receiveShadow = true;
    scene.add(seabed);

    const oceanGeo = new THREE.CircleGeometry(132, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, matLib.waterMaterial);
    ocean.position.y = 1.65;
    ocean.receiveShadow = true;
    scene.add(ocean);

    const selectGeo = new THREE.BoxGeometry(1.015, 1.015, 1.015);
    const edges = new THREE.EdgesGeometry(selectGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const selectionBox = new THREE.LineSegments(edges, lineMat);
    selectionBox.visible = false;
    scene.add(selectionBox);
    state.selectionBox = selectionBox;

    buildVoxelMap(worldType);
    state.worldInitialized = true;

    // Initial Ender Dragon + elemental companions (silent on initial mount before gesture)
    spawnDragon('Ender', 'Jean', false, false);
    spawnDragon('Fire', 'Ignis', false, false);
    spawnDragon('Ice', 'Glacia', false, false);

    const playerRig = buildPlayerModel();
    scene.add(playerRig.root);
    state.playerRig = playerRig;

    const guideRig = buildGuideNpcModel();
    scene.add(guideRig.root);
    state.guideNpc.rig = guideRig;
    state.guideNpc.pos.set(2.4, getGroundHeightAt(2.4, 2.4), 2.4);
    guideRig.root.position.copy(state.guideNpc.pos);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactShadowGeo = new THREE.PlaneGeometry(1.1, 1.1);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const playerShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    scene.add(playerShadow);
    const guideShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    scene.add(guideShadow);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let lastFrameMs = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) return;
        const syncState = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastFrameMs) / 1000, 0.05);
      lastFrameMs = nowMs;
      elapsed += dt;
      const unixNow = Math.floor(Date.now() / 1000);
      const swiftActive = state.buffs.swiftFlightUntil > unixNow;
      const infernoActive = state.buffs.infernoBreathUntil > unixNow;
      const nightSightActive = state.buffs.nightSightUntil > unixNow;

      // 1. Automatic Continuous Dynamic Time-of-Day Sky & Lighting
      if (state.targetCycleTime !== null) {
        const delta = shortestCycleDelta(state.cycleTime, state.targetCycleTime);
        if (Math.abs(delta) < 0.002) {
          state.cycleTime = state.targetCycleTime;
          state.targetCycleTime = null;
        } else {
          state.cycleTime = wrapCycleTime(state.cycleTime + delta * Math.min(1, dt * 4.5));
        }
      } else if (state.gameState !== 'paused' && state.autoTimeCycle) {
        state.cycleTime = advanceCycleTime(state.cycleTime, dt, state.timeCycleSpeed);
      }

      const atmo = evaluateAtmosphere(state.cycleTime, nightSightActive, state.atmosphere);
      sky.uniforms.uZenith.value.setRGB(atmo.zenith.r, atmo.zenith.g, atmo.zenith.b);
      sky.uniforms.uHorizon.value.setRGB(atmo.horizon.r, atmo.horizon.g, atmo.horizon.b);
      sky.uniforms.uSunColor.value.setRGB(atmo.sunGlow.r, atmo.sunGlow.g, atmo.sunGlow.b);
      sky.uniforms.uSunDir.value.set(atmo.sunDir.x, atmo.sunDir.y, atmo.sunDir.z);
      sky.uniforms.uStarIntensity.value = atmo.starIntensity;

      sunLight.color.setRGB(atmo.sunLightColor.r, atmo.sunLightColor.g, atmo.sunLightColor.b);
      sunLight.intensity = atmo.sunIntensity;
      hemiLight.color.setRGB(atmo.hemiSky.r, atmo.hemiSky.g, atmo.hemiSky.b);
      hemiLight.groundColor.setRGB(atmo.hemiGround.r, atmo.hemiGround.g, atmo.hemiGround.b);
      hemiLight.intensity = atmo.hemiIntensity;
      rimLight.color.setRGB(atmo.rimColor.r, atmo.rimColor.g, atmo.rimColor.b);
      rimLight.intensity = atmo.rimIntensity;

      (sky.distantMountains.material as THREE.MeshStandardMaterial).color.setRGB(
        atmo.mountainColor.r,
        atmo.mountainColor.g,
        atmo.mountainColor.b
      );
      matLib.waterMaterial.color.setRGB(atmo.waterColor.r, atmo.waterColor.g, atmo.waterColor.b);
      sky.cloudMaterial.color.setRGB(atmo.cloudColor.r, atmo.cloudColor.g, atmo.cloudColor.b);
      sky.cloudMaterial.opacity = atmo.cloudOpacity;

      const fog = scene.fog as THREE.FogExp2;
      fog.color.setRGB(atmo.horizon.r, atmo.horizon.g, atmo.horizon.b);
      fog.density = atmo.fogDensity;
      renderer.toneMappingExposure = atmo.exposure;

      sky.sunDisc.position.set(atmo.sunDir.x * 115, atmo.sunDir.y * 115, atmo.sunDir.z * 115);
      sky.sunDisc.lookAt(0, 0, 0);
      const sunDiscMat = sky.sunDisc.material as THREE.MeshBasicMaterial;
      sunDiscMat.color.setRGB(atmo.sunGlow.r, atmo.sunGlow.g, atmo.sunGlow.b);
      sunDiscMat.opacity = atmo.sunDiscOpacity;
      sky.sunDisc.visible = atmo.sunDiscOpacity > 0.02;

      sky.moonDisc.position.set(atmo.moonDir.x * 115, atmo.moonDir.y * 115, atmo.moonDir.z * 115);
      sky.moonDisc.lookAt(0, 0, 0);
      const moonDiscMat = sky.moonDisc.material as THREE.MeshBasicMaterial;
      moonDiscMat.opacity = atmo.moonDiscOpacity;
      sky.moonDisc.visible = atmo.moonDiscOpacity > 0.02;

      // Update HUD time readout only on quantized 15-minute or phase change (never 60Hz)
      const clockStr = formatCycleClock(atmo.cycleTime);
      const hudTimeKey = `${atmo.phase}_${clockStr}`;
      if (hudTimeKey !== state.lastHudTimeKey) {
        state.lastHudTimeKey = hudTimeKey;
        document.body.dataset.timePhase = atmo.phase;
        document.body.dataset.timeClock = clockStr;
        if (state.targetCycleTime === null) {
          setTimePhase(atmo.phase);
          setTimeClock(clockStr);
        }
      }

      sky.clouds.rotation.y += dt * 0.008;

      if (matLib.waterMaterial.bumpMap) {
        matLib.waterMaterial.bumpMap.offset.x += dt * 0.024;
        matLib.waterMaterial.bumpMap.offset.y += dt * 0.016;
      }

      // 2. Player Physics (active only in 'playing')
      const currentRiding = state.dragons.find((d) => d.state === 'ride');
      const speedMult = swiftActive ? 1.5 : 1.0;

      if (state.gameState === 'playing') {
        if (!currentRiding) {
          const isFlying = state.playMode === 'creative' && state.creativeFlying;
          if (!isFlying) {
            state.playerVelocity.y -= 17 * dt;
          }

          _v1.set(0, 0, 0);
          if (state.keys.KeyW || state.keys.ArrowUp) _v1.z += 1;
          if (state.keys.KeyS || state.keys.ArrowDown) _v1.z -= 1;
          if (state.keys.KeyA || state.keys.ArrowLeft) _v1.x += 1;
          if (state.keys.KeyD || state.keys.ArrowRight) _v1.x -= 1;

          if (state.joystickDir.x !== 0 || state.joystickDir.y !== 0) {
            _v1.z = -state.joystickDir.y;
            _v1.x = -state.joystickDir.x;
          }

          const moveBase = isFlying ? 9.6 : 6.4;
          if (_v1.lengthSq() > 0) {
            _v1.normalize();
            const theta = state.playerYaw;
            const rx = _v1.x * Math.cos(theta) - _v1.z * Math.sin(theta);
            const rz = _v1.x * Math.sin(theta) + _v1.z * Math.cos(theta);
            state.playerVelocity.x = rx * moveBase * speedMult;
            state.playerVelocity.z = rz * moveBase * speedMult;

            const swing = Math.sin(elapsed * 11 * speedMult) * (isFlying ? 0.28 : 0.6);
            playerRig.armL.rotation.x = swing;
            playerRig.armR.rotation.x = -swing;
            playerRig.legL.rotation.x = -swing;
            playerRig.legR.rotation.x = swing;
            playerRig.torsoGroup.position.y = 0.92 + Math.abs(Math.sin(elapsed * 11)) * 0.04;
          } else {
            state.playerVelocity.x *= Math.exp(-12 * dt);
            state.playerVelocity.z *= Math.exp(-12 * dt);
            playerRig.armL.rotation.x = THREE.MathUtils.damp(playerRig.armL.rotation.x, 0, 10, dt);
            playerRig.armR.rotation.x = THREE.MathUtils.damp(playerRig.armR.rotation.x, 0, 10, dt);
            playerRig.legL.rotation.x = THREE.MathUtils.damp(playerRig.legL.rotation.x, 0, 10, dt);
            playerRig.legR.rotation.x = THREE.MathUtils.damp(playerRig.legR.rotation.x, 0, 10, dt);
            playerRig.torsoGroup.position.y = 0.92 + Math.sin(elapsed * 2.2) * 0.015;
          }

          if (isFlying) {
            let vyTarget = 0;
            if (state.keys.Space || state.keys.JumpButton) vyTarget += 7.2 * speedMult;
            if (state.keys.ShiftLeft || state.keys.ShiftRight || state.keys.KeyQ) vyTarget -= 7.2 * speedMult;
            state.playerVelocity.y = THREE.MathUtils.damp(state.playerVelocity.y, vyTarget, 10, dt);
          } else if ((state.keys.Space || state.keys.JumpButton) && state.playerOnGround) {
            state.playerVelocity.y = swiftActive ? 8.8 : 6.4;
            state.playerOnGround = false;
          }

          _v2.copy(state.playerPos).add(_v3.set(state.playerVelocity.x * dt, 0, 0));
          if (checkCollision(_v2)) state.playerVelocity.x = 0;
          else state.playerPos.x = _v2.x;

          _v2.copy(state.playerPos).add(_v3.set(0, 0, state.playerVelocity.z * dt));
          if (checkCollision(_v2)) state.playerVelocity.z = 0;
          else state.playerPos.z = _v2.z;

          _v2.copy(state.playerPos).add(_v3.set(0, state.playerVelocity.y * dt, 0));
          if (checkCollision(_v2)) {
            if (state.playerVelocity.y < 0) {
              state.playerOnGround = true;
              if (state.creativeFlying) {
                state.creativeFlying = false;
                setCreativeFlying(false);
              }
            }
            state.playerVelocity.y = 0;
          } else {
            state.playerPos.y = _v2.y;
            _v2.copy(state.playerPos).add(_v3.set(0, -0.06, 0));
            state.playerOnGround = checkCollision(_v2);
          }

          if (!isFlying && state.playerPos.y < 1.35 && !checkCollision(state.playerPos)) {
            state.playerVelocity.y += 12 * dt;
          }
          if (state.playerPos.y < -12) {
            state.playerPos.set(0, 14, 0);
            state.playerVelocity.set(0, 0, 0);
          }

          playerRig.root.position.copy(state.playerPos);
          playerRig.root.rotation.y = state.playerYaw;
          playerRig.headGroup.rotation.x = THREE.MathUtils.clamp(-state.playerPitch * 0.5, -0.45, 0.45);
          playerRig.root.visible = state.cameraMode === 'third';

          playerShadow.visible = state.cameraMode === 'third' && state.playerOnGround;
          playerShadow.position.set(state.playerPos.x, Math.floor(state.playerPos.y) + 0.02, state.playerPos.z);
        } else {
          playerShadow.visible = false;
        }
      } else {
        playerRig.root.visible = false;
        playerShadow.visible = false;
      }

      // 3. Ender Dragons AI & Flight (frozen only when paused)
      let closestDragon: DragonData | null = null;
      let minDistance = 4.2;

      if (state.gameState !== 'paused') {

      state.dragons.forEach((d) => {
        if (!d.mesh || !d.rig) return;
        const rig = d.rig;

        d.jawOpen = THREE.MathUtils.damp(d.jawOpen, 0, 4.5, dt);
        rig.jawGroup.rotation.x = d.jawOpen * 0.58;
        rig.breathLight.intensity = THREE.MathUtils.damp(rig.breathLight.intensity, 0, 6.0, dt);
        rig.breathLight.visible = rig.breathLight.intensity > 0.02;

        if (d.state === 'ride') {
          state.playerPos.copy(d.position).add(_v1.set(0, 1.0 * d.scale, 0));
          playerRig.root.position.copy(state.playerPos);
          playerRig.root.rotation.y = d.mesh.rotation.y;
          playerRig.root.visible = true;

          const saddleBoost = d.saddleTier === 'royal' ? 1.65 : d.saddleTier === 'leather' ? 1.35 : 1.0;
          const totalFlyMult = saddleBoost * speedMult;

          let steerYaw = 0;
          let flySpeed = 0;
          let flyUpSpeed = 0;

          if (state.keys.KeyW || state.keys.ArrowUp) flySpeed = 10.5 * totalFlyMult;
          if (state.keys.KeyS || state.keys.ArrowDown) flySpeed = -5 * totalFlyMult;
          if (state.keys.KeyA || state.keys.ArrowLeft) steerYaw = 2.1;
          if (state.keys.KeyD || state.keys.ArrowRight) steerYaw = -2.1;
          if (state.keys.Space) flyUpSpeed = 6.5 * totalFlyMult;
          if (state.keys.KeyE) flyUpSpeed = -6.5 * totalFlyMult;

          if (state.joystickDir.y !== 0) flySpeed = state.joystickDir.y * 10.5 * totalFlyMult;
          if (state.joystickDir.x !== 0) steerYaw = -state.joystickDir.x * 2.3;

          d.mesh.rotation.y += steerYaw * dt;
          d.bankAngle = THREE.MathUtils.damp(d.bankAngle, -steerYaw * 0.24, 6, dt);
          rig.bodyGroup.rotation.z = d.bankAngle;

          // Flap wings actively while riding
          d.wingPhase += dt * (flySpeed > 0 ? 10.5 : 7.5);
          const curSin = Math.sin(d.wingPhase);
          rig.wingLInner.rotation.z = curSin * 0.52;
          rig.wingLOuter.rotation.z = Math.sin(d.wingPhase - 0.6) * 0.45;
          rig.wingRInner.rotation.z = -curSin * 0.52;
          rig.wingROuter.rotation.z = -Math.sin(d.wingPhase - 0.6) * 0.45;

          _v1.set(0, 0, 1).applyQuaternion(d.mesh.quaternion);
          d.position.addScaledVector(_v1, flySpeed * dt);
          d.position.y = Math.max(2.2, d.position.y + flyUpSpeed * dt);
          d.mesh.position.copy(d.position);

          if (state.keys.ShootButton || state.keys.KeyF) {
            const config = DRAGON_TYPES[d.type] || DRAGON_TYPES.Ender;
            _v2.copy(d.position).addScaledVector(_v1, 2.7 * d.scale).add(_v3.set(0, 0.9 * d.scale, 0));
            spawnFireParticles(_v2, _v1, config.particleColor, config.glowColor, infernoActive);
            d.jawOpen = 1.0;
            rig.breathLight.intensity = infernoActive ? 15.0 : 9.0;
            if (Math.random() < 0.08) audio.playBreath();
            state.keys.ShootButton = false;
          }
        } else if (d.state === 'sit') {
          rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, 0.52, 6, dt);
          rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, 0, 6, dt);
          rig.wingLInner.rotation.z = THREE.MathUtils.damp(rig.wingLInner.rotation.z, -0.95, 5, dt);
          rig.wingLOuter.rotation.z = THREE.MathUtils.damp(rig.wingLOuter.rotation.z, 1.35, 5, dt);
          rig.wingRInner.rotation.z = THREE.MathUtils.damp(rig.wingRInner.rotation.z, 0.95, 5, dt);
          rig.wingROuter.rotation.z = THREE.MathUtils.damp(rig.wingROuter.rotation.z, -1.35, 5, dt);
          rig.legs.forEach((leg) => {
            leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0.12, 6, dt);
          });
        } else {
          const flapSpeed = d.state === 'follow' ? 8.2 : 6.0;
          const prevSin = Math.sin(d.wingPhase);
          d.wingPhase += dt * flapSpeed;
          const curSin = Math.sin(d.wingPhase);
          if (state.gameState === 'playing' && prevSin > 0 && curSin <= 0 && Math.random() < 0.16) {
            audio.playWing();
          }

          const innerFlap = curSin * 0.56;
          const outerWhip = Math.sin(d.wingPhase - 0.65) * 0.48;
          rig.wingLInner.rotation.z = innerFlap;
          rig.wingLOuter.rotation.z = outerWhip;
          rig.wingRInner.rotation.z = -innerFlap;
          rig.wingROuter.rotation.z = -outerWhip;

          rig.bodyGroup.position.y = 0.85 - curSin * 0.08;
          rig.legs.forEach((leg) => {
            leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0.65, 5, dt);
          });

          if (d.tamed && d.state === 'follow') {
            _v4.copy(state.playerPos).add(
              _v1.set(Math.sin(elapsed * 0.9) * 3.0, 2.6 + Math.sin(elapsed * 1.8) * 1.0, Math.cos(elapsed * 0.9) * 3.0)
            );
            if (d.position.distanceTo(state.playerPos) > 28) {
              d.position.copy(state.playerPos).add(_v1.set(0, 4, -2));
              d.targetPos.copy(d.position);
              d.mesh.position.copy(d.position);
            }
          } else {
            if (d.position.distanceTo(d.targetPos) < 2.4 || Math.random() < 0.005) {
              d.targetPos.set(
                state.playerPos.x + (Math.random() - 0.5) * 26,
                Math.max(7.5, state.playerPos.y + 3.5 + Math.random() * 6),
                state.playerPos.z + (Math.random() - 0.5) * 26
              );
            }
            _v4.copy(d.targetPos);
          }

          _v2.copy(_v4).sub(d.position);
          if (_v2.lengthSq() > 0.64) {
            _v2.normalize();
            const speed = d.tamed ? 5.2 : 3.2;
            d.position.addScaledVector(_v2, speed * dt);
            d.mesh.position.copy(d.position);

            const targetAngle = Math.atan2(_v2.x, _v2.z);
            let angleDiff = targetAngle - d.mesh.rotation.y;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            d.mesh.rotation.y += angleDiff * Math.min(1, 3.5 * dt);

            d.bankAngle = THREE.MathUtils.damp(
              d.bankAngle,
              THREE.MathUtils.clamp(-angleDiff * 0.45, -0.35, 0.35),
              5,
              dt
            );
            rig.bodyGroup.rotation.z = d.bankAngle;
          }
        }

        // Ender Dragon sinuous neck & tail wave
        rig.neckSegments.forEach((seg, idx) => {
          seg.rotation.y = Math.sin(elapsed * 2.2 - idx * 0.4) * 0.045;
          seg.rotation.x = (idx === 0 ? -0.22 : 0.04) + Math.cos(elapsed * 2.0 - idx * 0.35) * 0.025;
        });
        rig.tailSegments.forEach((seg, idx) => {
          seg.rotation.y = Math.sin(elapsed * 3.8 - idx * 0.55) * 0.11;
          seg.rotation.x = Math.cos(elapsed * 2.6 - idx * 0.45) * 0.045;
        });

        const distToPlayer = d.position.distanceTo(state.playerPos);
        if (state.gameState === 'playing' && distToPlayer < minDistance) {
          minDistance = distToPlayer;
          closestDragon = d;
        }
      });
      }

      const closestId = closestDragon ? (closestDragon as DragonData).id : null;
      if (closestId !== state.nearDragonId) {
        state.nearDragonId = closestId;
        setNearDragon(closestDragon ? { ...(closestDragon as DragonData) } : null);
      }

      // 3b. Yellow AI Guide NPC (Sunny) Steering & Animation
      const npc = state.guideNpc;
      if (npc.rig) {
        if (state.gameState !== 'paused') {
          if (state.gameState === 'playing') {
            const distXZ = Math.hypot(npc.pos.x - state.playerPos.x, npc.pos.z - state.playerPos.z);
            if (distXZ > 28) {
              const rx = Math.floor(state.playerPos.x + 2.5);
              const rz = Math.floor(state.playerPos.z + 2.5);
              npc.pos.set(rx + 0.5, getGroundHeightAt(rx, rz), rz + 0.5);
            } else {
              const steer = computeGuideNpcSteering(
                npc.pos.x,
                npc.pos.z,
                state.playerPos.x,
                state.playerPos.z,
                state.playerYaw
              );
              let angleDiff = steer.targetYaw - npc.yaw;
              while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
              while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
              npc.yaw += angleDiff * Math.min(1, 6 * dt);

              if (steer.shouldMove) {
                npc.pos.x += steer.dx * 3.8 * dt;
                npc.pos.z += steer.dz * 3.8 * dt;
                npc.walkPhase += dt * 9.5;
                const swing = Math.sin(npc.walkPhase) * 0.55;
                npc.rig.armL.rotation.x = swing;
                npc.rig.armR.rotation.x = -swing * 0.6;
                npc.rig.legL.rotation.x = -swing;
                npc.rig.legR.rotation.x = swing;
                npc.rig.torsoGroup.position.y = 0.9 + Math.abs(Math.sin(npc.walkPhase)) * 0.04;
              } else {
                npc.rig.armL.rotation.x = THREE.MathUtils.damp(npc.rig.armL.rotation.x, 0, 8, dt);
                npc.rig.legL.rotation.x = THREE.MathUtils.damp(npc.rig.legL.rotation.x, 0, 8, dt);
                npc.rig.legR.rotation.x = THREE.MathUtils.damp(npc.rig.legR.rotation.x, 0, 8, dt);
                npc.rig.armR.rotation.x = -0.35 + Math.sin(elapsed * 3.2) * 0.16;
                npc.rig.torsoGroup.position.y = 0.9 + Math.sin(elapsed * 2.4) * 0.015;
              }
            }
          } else {
            // Gentle idle wave on title screen flyover
            npc.rig.armR.rotation.x = -0.3 + Math.sin(elapsed * 2.6) * 0.14;
            npc.rig.torsoGroup.position.y = 0.9 + Math.sin(elapsed * 2.0) * 0.015;
          }

          const targetGroundY = getGroundHeightAt(npc.pos.x, npc.pos.z);
          npc.pos.y = THREE.MathUtils.damp(npc.pos.y, targetGroundY, 10, dt);
          npc.rig.beaconMesh.rotation.y += dt * 2.2;
          npc.rig.beaconMesh.position.y = 0.58 + Math.sin(elapsed * 3.4) * 0.06;
        }

        npc.rig.root.position.copy(npc.pos);
        npc.rig.root.rotation.y = npc.yaw;
        guideShadow.position.set(npc.pos.x, npc.pos.y + 0.02, npc.pos.z);
        guideShadow.visible = true;

        const isNearNpc =
          state.gameState === 'playing' &&
          !currentRiding &&
          npc.pos.distanceTo(state.playerPos) < 4.5;
        if (isNearNpc !== state.nearGuideNpc) {
          state.nearGuideNpc = isNearNpc;
          setNearGuideNpc(isNearNpc);
        }
      }

      // 4. Shadow Tracking (tracks active celestial body: sun by day, moon by night)
      sunLight.target.position.set(state.playerPos.x, state.playerPos.y, state.playerPos.z);
      sunLight.position
        .set(atmo.keyLightDir.x, atmo.keyLightDir.y, atmo.keyLightDir.z)
        .multiplyScalar(42)
        .add(sunLight.target.position);

      // 5. Camera Choreography
      if (state.gameState === 'title') {
        const orbitAngle = elapsed * 0.14;
        const radius = 21.5;
        camera.position.set(
          Math.sin(orbitAngle) * radius,
          14.5 + Math.sin(elapsed * 0.32) * 1.4,
          Math.cos(orbitAngle) * radius
        );
        camera.lookAt(0, 5.2, 0);
      } else if (currentRiding) {
        const dAngle = currentRiding.mesh!.rotation.y;
        const offsetDist = 8.4 * currentRiding.scale;
        const camHeight = 3.2 * currentRiding.scale;
        _v1.set(
          currentRiding.position.x - Math.sin(dAngle) * offsetDist,
          currentRiding.position.y + camHeight,
          currentRiding.position.z - Math.cos(dAngle) * offsetDist
        );
        if (!state.camInitialized) {
          state.camSmoothPos.copy(_v1);
          state.camInitialized = true;
        } else {
          state.camSmoothPos.x = THREE.MathUtils.damp(state.camSmoothPos.x, _v1.x, 9, dt);
          state.camSmoothPos.y = THREE.MathUtils.damp(state.camSmoothPos.y, _v1.y, 9, dt);
          state.camSmoothPos.z = THREE.MathUtils.damp(state.camSmoothPos.z, _v1.z, 9, dt);
        }
        camera.position.copy(state.camSmoothPos);
        camera.lookAt(currentRiding.position.x, currentRiding.position.y + 0.8 * currentRiding.scale, currentRiding.position.z);
      } else if (state.cameraMode === 'first') {
        camera.position.copy(state.playerPos).add(_v1.set(0, 1.5, 0));
        state.camSmoothPos.copy(camera.position);
        state.camInitialized = true;
        _v2.copy(camera.position).add(
          _v3.set(
            Math.sin(state.playerYaw) * Math.cos(state.playerPitch),
            Math.sin(state.playerPitch),
            Math.cos(state.playerYaw) * Math.cos(state.playerPitch)
          )
        );
        camera.lookAt(_v2);
      } else {
        const orbitDist = 5.4;
        const pitch = state.playerPitch;
        const yaw = state.playerYaw;
        const ox = Math.sin(yaw) * Math.cos(pitch) * orbitDist;
        const oz = Math.cos(yaw) * Math.cos(pitch) * orbitDist;
        const oy = -Math.sin(pitch) * orbitDist + 1.55;

        _v1.copy(state.playerPos).add(_v3.set(-ox, Math.max(0.4, oy), -oz));
        if (!state.camInitialized) {
          state.camSmoothPos.copy(_v1);
          state.camInitialized = true;
        } else {
          state.camSmoothPos.x = THREE.MathUtils.damp(state.camSmoothPos.x, _v1.x, 14, dt);
          state.camSmoothPos.y = THREE.MathUtils.damp(state.camSmoothPos.y, _v1.y, 14, dt);
          state.camSmoothPos.z = THREE.MathUtils.damp(state.camSmoothPos.z, _v1.z, 14, dt);
        }
        camera.position.copy(state.camSmoothPos);
        camera.lookAt(state.playerPos.x, state.playerPos.y + 1.05, state.playerPos.z);
      }

      // 6. Fast O(1) 3D DDA Voxel Raycast (Zero Allocations)
      if (state.gameState === 'playing') {
        camera.getWorldDirection(_v1);
        const hit = raycastVoxel(camera.position, _v1, 7.0, (bx, by, bz) =>
          state.blocks.has(`${bx},${by},${bz}`)
        );

        if (hit) {
          selectionBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
          selectionBox.visible = true;
          if (!state.selectedBlockCoords) {
            state.selectedBlockCoords = {
              x: hit.x,
              y: hit.y,
              z: hit.z,
              faceNormal: new THREE.Vector3(hit.faceNormal.x, hit.faceNormal.y, hit.faceNormal.z),
            };
          } else {
            state.selectedBlockCoords.x = hit.x;
            state.selectedBlockCoords.y = hit.y;
            state.selectedBlockCoords.z = hit.z;
            state.selectedBlockCoords.faceNormal.set(
              hit.faceNormal.x,
              hit.faceNormal.y,
              hit.faceNormal.z
            );
          }
        } else {
          selectionBox.visible = false;
          state.selectedBlockCoords = null;
        }
      } else {
        selectionBox.visible = false;
        state.selectedBlockCoords = null;
      }

      // 7. Particles
      for (let i = state.heartParticles.length - 1; i >= 0; i--) {
        const p = state.heartParticles[i];
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.y += dt * 3;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          state.heartParticles.splice(i, 1);
        }
      }

      for (let i = state.breakParticles.length - 1; i >= 0; i--) {
        const p = state.breakParticles[i];
        p.life -= dt;
        p.vel.y -= 11 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 5;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          state.breakParticles.splice(i, 1);
        }
      }

      for (let i = state.fireParticles.length - 1; i >= 0; i--) {
        const p = state.fireParticles[i];
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const t = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(0.6 + t * 2.2);
        if (p.life <= 0) {
          scene.remove(p.mesh);
          state.fireParticles.splice(i, 1);
        }
      }

      // 8. Real-Time Top-Right Mini-Map Radar (~15 FPS direct canvas draw, zero React re-renders)
      const radarCanvas = radarCanvasRef.current;
      if (state.gameState === 'playing' && radarCanvas && nowMs - state.lastRadarDrawMs >= 65) {
        state.lastRadarDrawMs = nowMs;
        const ctx = radarCanvas.getContext('2d');
        if (ctx) {
          const size = radarCanvas.width;
          const r = size / 2;
          const worldRadius = 18;
          const pxPerBlock = r / worldRadius;
          const px = state.playerPos.x;
          const pz = state.playerPos.z;

          ctx.clearRect(0, 0, size, size);
          ctx.save();
          ctx.beginPath();
          ctx.arc(r, r, r - 2, 0, Math.PI * 2);
          ctx.clip();

          // Ocean background
          ctx.fillStyle = '#0b2b40';
          ctx.fillRect(0, 0, size, size);

          // Rotated heading-up nearby block tiles
          ctx.save();
          ctx.translate(r, r);
          ctx.rotate(state.playerYaw);
          ctx.scale(-1, -1);

          const minBx = Math.floor(px - worldRadius - 1);
          const maxBx = Math.ceil(px + worldRadius + 1);
          const minBz = Math.floor(pz - worldRadius - 1);
          const maxBz = Math.ceil(pz + worldRadius + 1);
          const tileSize = pxPerBlock + 0.65;

          let eggPos: { x: number; z: number } | null = null;
          for (let bx = minBx; bx <= maxBx; bx++) {
            for (let bz = minBz; bz <= maxBz; bz++) {
              const col = state.topSurfaceCache.get(`${bx},${bz}`);
              if (!col) continue;
              if (col.type === 'dragon_egg') {
                eggPos = { x: bx + 0.5, z: bz + 0.5 };
              }
              ctx.fillStyle = BLOCK_COLORS[col.type]?.top || '#7f8c8d';
              ctx.fillRect((bx - px) * pxPerBlock, (bz - pz) * pxPerBlock, tileSize, tileSize);
            }
          }
          ctx.restore();

          // Subtle radar range ring & crosshair ticks
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(r, r, r * 0.5, 0, Math.PI * 2);
          ctx.stroke();

          // Altar Dragon Egg marker (if still unhatched nearby)
          if (eggPos) {
            const eggPt = projectToRadar(eggPos.x, eggPos.z, px, pz, state.playerYaw, r, worldRadius);
            ctx.beginPath();
            ctx.moveTo(eggPt.x, eggPt.y - 4.2);
            ctx.lineTo(eggPt.x + 3.6, eggPt.y);
            ctx.lineTo(eggPt.x, eggPt.y + 4.2);
            ctx.lineTo(eggPt.x - 3.6, eggPt.y);
            ctx.closePath();
            ctx.fillStyle = '#c084fc';
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }

          // Wild & Tamed Dragons
          for (let i = 0; i < state.dragons.length; i++) {
            const d = state.dragons[i];
            const pt = projectToRadar(d.position.x, d.position.z, px, pz, state.playerYaw, r, worldRadius);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, d.tamed ? 4.2 : 3.6, 0, Math.PI * 2);
            ctx.fillStyle = d.tamed ? '#34d399' : '#f43f5e';
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = d.tamed ? '#ffffff' : '#0f172a';
            ctx.stroke();
          }

          // Yellow AI Guide NPC (Sunny)
          if (state.guideNpc.rig) {
            const npcPt = projectToRadar(
              state.guideNpc.pos.x,
              state.guideNpc.pos.z,
              px,
              pz,
              state.playerYaw,
              r,
              worldRadius
            );
            ctx.beginPath();
            ctx.arc(npcPt.x, npcPt.y, 4.2, 0, Math.PI * 2);
            ctx.fillStyle = '#facc15';
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = '#0f172a';
            ctx.stroke();
          }

          // North ('N') marker on radar rim (-Z direction)
          const northPt = projectToRadar(px, pz - 30, px, pz, state.playerYaw, r - 6, worldRadius);
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('N', northPt.x, northPt.y);

          // Centered Player Directional Arrow (always points UP)
          ctx.beginPath();
          ctx.moveTo(r, r - 6);
          ctx.lineTo(r + 4.5, r + 4.5);
          ctx.lineTo(r, r + 2);
          ctx.lineTo(r - 4.5, r + 4.5);
          ctx.closePath();
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();

          ctx.restore();
        }
        if (radarCoordsRef.current) {
          radarCoordsRef.current.textContent = `${Math.round(state.playerPos.x)}, ${Math.round(state.playerPos.z)}`;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    const handleResize = () => {
      if (!canvasRef.current || !renderer || !camera) return;
      const w = canvasRef.current.clientWidth || window.innerWidth;
      const h = canvasRef.current.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    if (containerRef.current) resizeObserver.observe(containerRef.current);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      state.worldInitialized = false;
      state.blockGeometry.dispose();
      seabedGeo.dispose();
      seabedMat.dispose();
      oceanGeo.dispose();
      selectGeo.dispose();
      edges.dispose();
      lineMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      state.sharedHeartGeo?.dispose();
      state.sharedFireGeo?.dispose();
      state.sharedBreakGeo?.dispose();
      envTex.dispose();
      sky.dispose();
      matLib.dispose();

      state.blockBuckets.forEach((b) => {
        b.mesh.dispose();
      });
      state.blockBuckets.clear();
      state.renderedBlockTypes.clear();
      state.particleMaterials.forEach((m) => m.dispose());
      state.particleMaterials.clear();

      if (state.grassTuftMesh) {
        state.grassTuftMesh.geometry.dispose();
        (state.grassTuftMesh.material as THREE.Material).dispose();
      }
      state.dragons = [];
      renderer.dispose();
    };
  }, []);

  const handleBlockAction = (action: 'mine' | 'place') => {
    const state = stateRef.current;
    if (state.gameState !== 'playing' || !state.selectedBlockCoords) return;

    const { x, y, z, faceNormal } = state.selectedBlockCoords;
    const itemId = hotbar[activeSlot];
    const itemMeta = RESOURCE_META[itemId];

    if (action === 'mine') {
      const blockKey = `${x},${y},${z}`;
      const type = state.blocks.get(blockKey);
      if (type) {
        audio.playBreak();
        spawnBreakParticles(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), type);
        if (type === 'dragon_egg') {
          hatchEggAt(x, y, z);
          return;
        }
        state.blocks.delete(blockKey);
        updateVoxelRenderingAround(x, y, z);
        setInventory((prev) => addItemToInventory(prev, type, 1));
      }
    } else {
      const px = x + Math.round(faceNormal.x);
      const py = y + Math.round(faceNormal.y);
      const pz = z + Math.round(faceNormal.z);
      const blockKey = `${px},${py},${pz}`;
      const nextPos = new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5);
      const isPlayerClipping = state.playerPos.distanceTo(nextPos) < 1.05;

      if (!canPlaceBlockInMode(playMode, Boolean(itemMeta?.placeable), inventory[itemId] || 0)) {
        if (itemMeta?.placeable) {
          showToast(`Out of ${itemMeta.name} — mine blocks to gather more!`);
        }
        return;
      }

      if (!state.blocks.has(blockKey) && !isPlayerClipping) {
        audio.playPlace();
        state.blocks.set(blockKey, itemId);
        updateVoxelRenderingAround(px, py, pz);
        if (shouldConsumeResourceInMode(playMode)) {
          setInventory((prev) => consumeItemFromInventory(prev, itemId, 1).inventory);
        }
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const state = stateRef.current;
    if (state.gameState !== 'playing') return;
    state.mouseDragging = true;
    state.dragDistance = 0;
    state.prevMousePos = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const state = stateRef.current;
    if (state.gameState !== 'playing' || !state.mouseDragging) return;
    const deltaX = e.clientX - state.prevMousePos.x;
    const deltaY = e.clientY - state.prevMousePos.y;
    state.dragDistance += Math.hypot(deltaX, deltaY);
    state.prevMousePos = { x: e.clientX, y: e.clientY };

    const lookSpeed = 0.0065 * state.lookSensitivity;
    state.playerYaw -= deltaX * lookSpeed;
    state.playerPitch = Math.max(-1.25, Math.min(1.25, state.playerPitch - deltaY * lookSpeed));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const state = stateRef.current;
    if (state.gameState === 'playing' && state.mouseDragging && state.dragDistance < 6) {
      if (e.button === 0) handleBlockAction('mine');
      else if (e.button === 2) handleBlockAction('place');
    }
    state.mouseDragging = false;
  };

  const handleJoystickStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    stateRef.current.touchStart = { x: touch.clientX, y: touch.clientY };
    setJoystickActive(true);
  };

  const handleJoystickMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    const dx = touch.clientX - stateRef.current.touchStart.x;
    const dy = touch.clientY - stateRef.current.touchStart.y;
    const distance = Math.hypot(dx, dy);
    const maxDist = 48;
    const angle = Math.atan2(dy, dx);
    const scale = Math.min(distance / maxDist, 1.0);
    stateRef.current.joystickDir = {
      x: Math.cos(angle) * scale,
      y: -Math.sin(angle) * scale,
    };
  };

  const handleJoystickEnd = () => {
    stateRef.current.joystickDir = { x: 0, y: 0 };
    setJoystickActive(false);
  };

  const activeItemId = hotbar[activeSlot] || 'grass';
  const activeItemMeta = RESOURCE_META[activeItemId] || RESOURCE_META.grass;
  const isAudioMuted = !settings.musicEnabled && !settings.sfxEnabled;
  const filteredRecipes = CRAFTING_RECIPES.filter((r) => craftFilter === 'all' || r.category === craftFilter);
  const ownedPotions = CRAFTING_RECIPES.filter((r) => r.category === 'potion' && (inventory[r.id] || 0) > 0);
  const ownedSaddles = (['dragon_saddle', 'royal_saddle'] as const).filter((id) => (inventory[id] || 0) > 0);
  const ownedArmor = (['iron_dragon_armor', 'diamond_dragon_armor', 'ender_dragon_armor'] as const).filter(
    (id) => (inventory[id] || 0) > 0
  );

  const swiftRem = Math.max(0, buffs.swiftFlightUntil - nowSec);
  const infernoRem = Math.max(0, buffs.infernoBreathUntil - nowSec);
  const nightRem = Math.max(0, buffs.nightSightUntil - nowSec);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* 3D WebGL Viewport */}
      <div
        ref={containerRef}
        id="canvas_container"
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          stateRef.current.mouseDragging = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} data-testid="game-canvas" className="w-full h-full block" />
      </div>

      {contextLost && (
        <div className="absolute inset-0 bg-slate-950 flex items-center justify-center p-6 z-50">
          <div className="max-w-sm text-center space-y-2">
            <h2 className="font-display text-xl font-semibold text-white">3D Renderer Paused</h2>
            <p className="text-sm text-slate-400">Graphics context was interrupted. Waiting for restoration.</p>
          </div>
        </div>
      )}

      {/* Starter Screen (Live 3D Flyover Backdrop) */}
      {gameState === 'title' && (
        <StarterScreen
          onStartSinglePlayer={startSinglePlayer}
          onOpenSettings={() => setActiveMenu('settings')}
          onOpenControls={() => setActiveMenu('controls')}
          musicEnabled={settings.musicEnabled}
          soundtrackId={settings.soundtrackId}
          onToggleMusic={toggleMusicFromStarter}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState !== 'title' && (
        <>
          {/* Centered Target Crosshair */}
          {!ridingDragon && activeMenu === 'none' && gameState === 'playing' && (
            <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center opacity-75">
              <div className="w-4 h-[1.5px] bg-white shadow-sm absolute" />
              <div className="h-4 w-[1.5px] bg-white shadow-sm absolute" />
            </div>
          )}

          {/* Top HUD Bar */}
          <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-start justify-between gap-2 sm:gap-3 pointer-events-none z-10">
            <div className="flex flex-col gap-2 pointer-events-auto shrink-0 max-w-[185px] sm:max-w-xs">
              <div className="bg-slate-950/90 border border-white/10 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-lg">
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap">
                    Dragon Craft 3D
                  </h1>
                  <div
                    data-testid="hud-time-badge"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-200 sm:border-l sm:border-white/15 sm:pl-2.5 whitespace-nowrap"
                  >
                    {timePhase === 'dawn' ? (
                      <Sunrise className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    ) : timePhase === 'sunset' ? (
                      <Sunset className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    ) : timePhase === 'night' ? (
                      <Moon className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    )}
                    <span className="capitalize">{timePhase}</span>
                    <span className="font-mono-num text-slate-400">{timeClock}</span>
                  </div>
                  <button
                    type="button"
                    data-testid="hud-mode-badge"
                    onClick={() => changePlayMode(playMode === 'survival' ? 'creative' : 'survival')}
                    title="Click to switch between Survival and Creative mode"
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize transition-colors whitespace-nowrap ${
                      playMode === 'creative'
                        ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/30'
                        : 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                    }`}
                  >
                    {playMode}
                    {playMode === 'creative' && creativeFlying ? ' · Flying' : ''}
                  </button>
                </div>
                {ridingDragon ? (
                  <div className="mt-1 flex items-center gap-2 text-xs text-purple-300">
                    <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Riding {ridingDragon.name} · WASD Fly · Space Up · F Fire · Shift Dismount
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mt-0.5 hidden sm:block">
                    {playMode === 'creative'
                      ? 'V / 2×Space Fly · G Sunny Guide · C Craft · Esc Pause'
                      : 'WASD Move · G Sunny Guide · E Pack · C Craft · Esc Pause'}
                  </p>
                )}
              </div>

              {/* Sunny Guide Onboarding Tip Card (Dismissible) */}
              {!guideTipDismissed && activeMenu === 'none' && gameState === 'playing' && (() => {
                const tip = getContextualGuideTip(playMode, tamedDragonsList.length, guideTipIndex);
                return (
                  <div
                    data-testid="sunny-tip-card"
                    className="bg-slate-950/92 border border-yellow-400/35 rounded-xl px-3.5 py-2.5 shadow-xl flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-yellow-300">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Sunny: {tip.title}</span>
                      </div>
                      <button
                        type="button"
                        aria-label="Dismiss Sunny tip"
                        onClick={() => setGuideTipDismissed(true)}
                        className="p-0.5 text-slate-400 hover:text-white rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{tip.body}</p>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setGuideTipIndex((i) => i + 1)}
                        className="text-[11px] font-semibold text-slate-300 hover:text-white"
                      >
                        Next tip →
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveMenu('guide')}
                        className="px-2 py-0.5 rounded bg-yellow-400 text-slate-950 text-[11px] font-bold hover:bg-yellow-300 transition-colors"
                      >
                        Open Guide (G)
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Active Magic Potion Effects */}
              {(swiftRem > 0 || infernoRem > 0 || nightRem > 0) && (
                <div className="bg-slate-950/90 border border-purple-500/30 rounded-xl px-3.5 py-2 flex items-center gap-3 text-xs text-slate-200 shadow-lg">
                  {swiftRem > 0 && <span className="font-mono-num">🪶 Skywind {swiftRem}s</span>}
                  {infernoRem > 0 && <span className="font-mono-num">🔥 Inferno {infernoRem}s</span>}
                  {nightRem > 0 && <span className="font-mono-num">👁️ Ender-Eye {nightRem}s</span>}
                </div>
              )}
            </div>

            {/* Top-Right Cluster: Utility Buttons + Real-Time Mini-Map Radar */}
            <div className="flex items-start justify-end gap-2 sm:gap-3 min-w-0">
              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 pointer-events-auto">
                <button
                  type="button"
                  id="toggle_audio"
                  onClick={toggleAllAudio}
                  aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                  className="p-2 sm:p-2.5 bg-slate-950/90 border border-white/10 rounded-xl hover:bg-slate-900 text-slate-200 transition-colors shadow-lg"
                  title={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                >
                  {isAudioMuted ? <VolumeX className="w-4 h-4" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  id="toggle_camera"
                  onClick={() => setCameraMode((p) => (p === 'first' ? 'third' : 'first'))}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-950/90 border border-white/10 rounded-xl hover:bg-slate-900 text-slate-200 transition-colors flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 shadow-lg"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span className="hidden sm:inline">{cameraMode === 'first' ? '1st Person' : '3rd Person'}</span>
                  <span className="sm:hidden">{cameraMode === 'first' ? '1st' : '3rd'}</span>
                </button>

                <button
                  type="button"
                  id="open_guide"
                  onClick={() => setActiveMenu(activeMenu === 'guide' ? 'none' : 'guide')}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-2 bg-yellow-400 hover:bg-yellow-300 rounded-xl text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-lg"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Guide (G)</span>
                  <span className="sm:hidden">Guide</span>
                </button>

                <button
                  type="button"
                  id="open_inventory"
                  onClick={() => setActiveMenu(activeMenu === 'inventory' ? 'none' : 'inventory')}
                  className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-slate-950/90 hover:bg-slate-900 border border-white/15 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-lg"
                >
                  <Backpack className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Inventory (E)</span>
                  <span className="sm:hidden">Pack</span>
                </button>

                <button
                  type="button"
                  id="open_craft"
                  onClick={() => setActiveMenu(activeMenu === 'craft' ? 'none' : 'craft')}
                  className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-purple-600 hover:bg-purple-500 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-lg"
                >
                  <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Craft (C)</span>
                  <span className="sm:hidden">Craft</span>
                </button>

                <button
                  type="button"
                  id="open_menu"
                  onClick={() => setActiveMenu(activeMenu === 'world' ? 'none' : 'world')}
                  className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-amber-600 hover:bg-amber-500 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-lg"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">World & Dragons</span>
                  <span className="sm:hidden">World</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveMenu(activeMenu === 'controls' ? 'none' : 'controls')}
                  aria-label="Controls Guide"
                  className="p-2 sm:p-2.5 bg-slate-950/90 border border-white/10 rounded-xl hover:bg-slate-900 text-slate-200 transition-colors shadow-lg"
                  title="Controls Guide"
                >
                  <HelpCircle className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  id="pause_game"
                  onClick={() => setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'))}
                  aria-label="Pause Game"
                  className="p-2 sm:p-2.5 bg-slate-950/90 border border-white/10 rounded-xl hover:bg-slate-900 text-slate-200 transition-colors shadow-lg"
                  title="Pause (Esc)"
                >
                  <Pause className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Real-Time Top-Right Mini-Map Radar */}
              <div
                aria-label="Mini-map radar"
                className="relative shrink-0 flex flex-col items-center pointer-events-auto"
              >
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-slate-950/95 border-2 border-amber-400/50 shadow-2xl overflow-hidden flex items-center justify-center">
                  <canvas
                    ref={radarCanvasRef}
                    data-testid="minimap-radar"
                    width={128}
                    height={128}
                    className="w-full h-full block"
                  />
                </div>
                <span
                  ref={radarCoordsRef}
                  className="font-mono-num -mt-2.5 px-2 py-0.5 rounded-md bg-slate-950/95 border border-white/15 text-[10px] text-slate-200 shadow"
                >
                  0, 0
                </span>
              </div>
            </div>
          </div>

          {/* Craft / Action Toast */}
          {craftNotice && (
            <div className="absolute top-36 right-4 bg-slate-950/92 border border-purple-400/40 rounded-xl px-4 py-2 text-xs font-medium text-purple-200 shadow-xl z-20">
              {craftNotice}
            </div>
          )}

          {/* Sunny (Yellow Guide NPC) Nearby Greeting Prompt */}
          {nearGuideNpc && !nearDragon && !ridingDragon && activeMenu === 'none' && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-slate-950/94 border border-yellow-400/50 rounded-xl px-4 py-2.5 shadow-2xl flex items-center gap-3 z-10">
              <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <span className="font-semibold text-yellow-200">Sunny (Guide)</span>
                <span className="text-slate-300 ml-1.5">Need help with Survival or Creative mode?</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveMenu('guide')}
                className="px-3 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
              >
                Talk (G)
              </button>
            </div>
          )}

          {/* Dragon Interaction Prompt */}
          {nearDragon && !ridingDragon && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-slate-950/94 border border-white/15 rounded-xl px-5 py-3.5 shadow-2xl flex flex-col items-center gap-2.5 text-center z-10 max-w-md">
              <div className="flex items-center gap-2">
                <Heart className={`w-4 h-4 ${nearDragon.tamed ? 'text-rose-500 fill-rose-500' : 'text-slate-400'}`} />
                <h2 className="font-display font-semibold text-sm text-white">
                  {nearDragon.tamed ? nearDragon.name : `Wild ${nearDragon.type} Dragon`}
                </h2>
                {nearDragon.tamed && (
                  <span className="font-mono-num text-xs text-slate-400">
                    {nearDragon.health}/{nearDragon.maxHealth} HP
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-300">
                {nearDragon.tamed
                  ? `Mode: ${nearDragon.state} · Saddle: ${nearDragon.saddleTier} · Armor: ${nearDragon.armorTier}`
                  : 'Select Raw Salmon and press F to tame'}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {!nearDragon.tamed ? (
                  <button
                    type="button"
                    onClick={interactNearDragon}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Feed Salmon (F)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={interactNearDragon}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors"
                    >
                      {nearDragon.state === 'sit' ? 'Follow' : 'Sit'} (F)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const actualD = stateRef.current.dragons.find((d) => d.id === nearDragon.id);
                        if (actualD) {
                          actualD.state = 'ride';
                          setRidingDragon(actualD);
                        }
                      }}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                    >
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ride (R)</span>
                    </button>
                    {ownedSaddles.map((sId) => (
                      <button
                        type="button"
                        key={sId}
                        onClick={() => equipSaddleOnDragon(nearDragon.id, sId)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        Equip {RESOURCE_META[sId].icon} {RESOURCE_META[sId].name}
                      </button>
                    ))}
                    {ownedArmor.map((aId) => (
                      <button
                        type="button"
                        key={aId}
                        onClick={() => equipArmorOnDragon(nearDragon.id, aId)}
                        className="px-3 py-1.5 bg-sky-700 hover:bg-sky-600 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                      >
                        <Shield className="w-3 h-3" aria-hidden="true" />
                        <span>{RESOURCE_META[aId].name}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Action Controls (Right) */}
          <div className="absolute right-5 bottom-24 flex flex-col gap-2 pointer-events-none z-10">
            <button
              type="button"
              onPointerDown={() => handleBlockAction('mine')}
              className="w-12 h-12 rounded-full bg-slate-950/90 hover:bg-rose-700 border border-white/15 text-white font-semibold flex items-center justify-center text-[11px] shadow-lg pointer-events-auto active:scale-95 transition-transform"
            >
              Mine
            </button>
            <button
              type="button"
              onPointerDown={() => handleBlockAction('place')}
              className="w-12 h-12 rounded-full bg-slate-950/90 hover:bg-emerald-700 border border-white/15 text-white font-semibold flex items-center justify-center text-[11px] shadow-lg pointer-events-auto active:scale-95 transition-transform"
            >
              Place
            </button>
            {ridingDragon && (
              <button
                type="button"
                onPointerDown={() => {
                  stateRef.current.keys.ShootButton = true;
                }}
                className="w-12 h-12 rounded-full bg-purple-600 hover:bg-purple-500 border border-purple-400/50 text-white font-semibold flex items-center justify-center text-[11px] shadow-lg pointer-events-auto active:scale-95 transition-transform"
              >
                Fire
              </button>
            )}
            {playMode === 'creative' && !ridingDragon && (
              <button
                type="button"
                onPointerDown={toggleCreativeFlight}
                className={`w-12 h-12 rounded-full border text-white font-semibold flex items-center justify-center text-[11px] shadow-lg pointer-events-auto active:scale-95 transition-transform ${
                  creativeFlying
                    ? 'bg-sky-500 border-sky-300 text-slate-950'
                    : 'bg-slate-950/90 hover:bg-sky-700 border-white/15'
                }`}
              >
                <Feather className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onPointerDown={() => {
                stateRef.current.keys.JumpButton = true;
              }}
              onPointerUp={() => {
                stateRef.current.keys.JumpButton = false;
              }}
              className="w-12 h-12 rounded-full bg-slate-950/90 hover:bg-slate-800 border border-white/15 text-white font-semibold flex items-center justify-center text-[11px] shadow-lg pointer-events-auto active:scale-95 transition-transform"
            >
              Jump
            </button>
          </div>

          {/* Touch Joystick (Left) */}
          <div
            className="absolute left-5 bottom-24 w-20 h-20 bg-slate-950/60 border border-white/10 rounded-full flex items-center justify-center pointer-events-auto touch-none z-10 sm:hidden"
            onTouchStart={handleJoystickStart}
            onTouchMove={handleJoystickMove}
            onTouchEnd={handleJoystickEnd}
          >
            <div
              className={`w-8 h-8 bg-slate-200/80 rounded-full shadow transition-transform duration-75 ${
                joystickActive ? 'scale-110' : ''
              }`}
              style={{
                transform: joystickActive
                  ? `translate(${stateRef.current.joystickDir.x * 20}px, ${-stateRef.current.joystickDir.y * 20}px)`
                  : 'translate(0px, 0px)',
              }}
            />
          </div>

          {/* Unified Bottom Hotbar + Crafted Potions Quick-Use */}
          <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-10 w-full max-w-[calc(100vw-1rem)] sm:w-auto sm:max-w-[95%]">
            <div className="flex items-center gap-2 pointer-events-auto max-w-full overflow-x-auto px-1">
              <div className="px-3 py-1 bg-slate-950/90 border border-white/10 rounded-lg text-xs font-medium text-slate-200 shadow whitespace-nowrap shrink-0">
                {activeItemMeta.name}
                <span className="font-mono-num text-slate-400 ml-2">
                  {playMode === 'creative' ? '∞' : `×${inventory[activeItemId] || 0}`}
                </span>
              </div>

              {ownedPotions.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => drinkPotion(p.id)}
                  className="px-2.5 py-1 bg-purple-950/90 hover:bg-purple-800 border border-purple-400/35 rounded-lg text-xs font-medium text-purple-100 shadow flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  title={`Drink ${p.name}: ${p.effectLabel}`}
                >
                  <span>{p.icon}</span>
                  <span>Use</span>
                  <span className="font-mono-num text-purple-300">×{inventory[p.id]}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-start sm:justify-center gap-1 sm:gap-1.5 p-1.5 bg-slate-950/92 border border-white/12 rounded-xl shadow-2xl pointer-events-auto max-w-full overflow-x-auto">
              {hotbar.map((itemId, idx) => {
                const isActive = activeSlot === idx;
                const itemMeta = RESOURCE_META[itemId];
                const qty = inventory[itemId] || 0;
                const displayQty = playMode === 'creative' ? '∞' : qty;
                return (
                  <button
                    type="button"
                    key={`${idx}-${itemId}`}
                    id={`hotbar_slot_${idx}`}
                    onClick={() => setActiveSlot(idx)}
                    aria-label={`Slot ${idx + 1}: ${itemMeta?.name || itemId} (${displayQty})`}
                    className={`relative flex flex-col items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-lg border transition-all duration-150 shrink-0 ${
                      isActive
                        ? 'bg-amber-500/20 border-amber-400 scale-105'
                        : 'bg-slate-900/85 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <BlockIcon type={itemId} />
                    <span className="font-mono-num absolute top-0.5 left-1 text-[9px] text-slate-400 leading-none">
                      {idx + 1 === 10 ? 0 : idx + 1}
                    </span>
                    <span className="font-mono-num absolute bottom-0.5 right-1 text-[10px] text-slate-200 leading-none">
                      {displayQty}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && activeMenu === 'none' && (
        <PauseModal
          tamedCount={tamedDragonsList.length}
          inventoryKinds={(Object.values(inventory) as number[]).filter((c) => c > 0).length}
          onResume={() => setGameState('playing')}
          onOpenSettings={() => setActiveMenu('settings')}
          onOpenWorldMenu={() => setActiveMenu('world')}
          onReturnToTitle={() => {
            setActiveMenu('none');
            setGameState('title');
          }}
        />
      )}

      {/* Inventory Modal */}
      {activeMenu === 'inventory' && (
        <InventoryModal
          inventory={inventory}
          hotbar={hotbar}
          activeSlot={activeSlot}
          tamedDragons={tamedDragonsList}
          onSelectHotbarSlot={setActiveSlot}
          onAssignToHotbar={handleAssignHotbar}
          onUsePotion={drinkPotion}
          onEquipSaddle={equipSaddleOnDragon}
          onEquipArmor={equipArmorOnDragon}
          onOpenCrafting={() => setActiveMenu('craft')}
          onClose={() => setActiveMenu('none')}
        />
      )}

      {/* Sunny Guide NPC Modal */}
      {activeMenu === 'guide' && (
        <GuideModal
          playMode={playMode}
          tamedCount={tamedDragonsList.length}
          creativeFlying={creativeFlying}
          onChangePlayMode={changePlayMode}
          onToggleCreativeFlight={toggleCreativeFlight}
          onCallSunny={callSunnyNearby}
          onOpenCrafting={() => setActiveMenu('craft')}
          onOpenWorldMenu={() => setActiveMenu('world')}
          onClose={() => setActiveMenu('none')}
        />
      )}

      {/* Settings Modal (Soundtrack, Audio, World, Camera) */}
      {activeMenu === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          playMode={playMode}
          onChangePlayMode={changePlayMode}
          worldType={worldType}
          onChangeWorldType={setWorldType}
          timePhase={timePhase}
          timeClock={timeClock}
          onSelectTimePreset={selectTimePreset}
          cameraMode={cameraMode}
          onChangeCameraMode={setCameraMode}
          onPreviewMusic={() => audio.startMusic()}
          onClose={() => setActiveMenu('none')}
        />
      )}

      {/* Crafting Table Modal */}
      {activeMenu === 'craft' && (
        <div className="absolute inset-0 bg-slate-950/78 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-white/12 rounded-2xl w-full max-w-3xl p-6 flex flex-col gap-5 shadow-2xl max-h-[88vh]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Hammer className="w-5 h-5 text-purple-400" />
                <h3 className="font-display font-semibold text-lg text-white">Crafting Workbench</h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-white/8">
                  {(['all', 'saddle', 'armor', 'potion'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCraftFilter(cat)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                        craftFilter === cat
                          ? 'bg-purple-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat === 'all' ? 'All' : cat === 'saddle' ? 'Saddles' : cat === 'armor' ? 'Armor' : 'Potions'}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setActiveMenu('none')}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 overflow-hidden">
              {/* Recipe Book List */}
              <div className="md:col-span-6 flex flex-col gap-2 overflow-y-auto max-h-[46vh] pr-1">
                {filteredRecipes.map((recipe) => {
                  const craftable = canCraftRecipe(recipe);
                  const isSelected = selectedRecipe.id === recipe.id;
                  const ownedQty = inventory[recipe.id] || 0;
                  return (
                    <button
                      key={recipe.id}
                      onClick={() => setSelectedRecipe(recipe)}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-purple-500/15 border-purple-400/70'
                          : 'bg-slate-950/60 border-white/8 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl shrink-0">{recipe.icon}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white truncate">{recipe.name}</span>
                            {ownedQty > 0 && (
                              <span className="font-mono-num text-[11px] text-purple-300">×{ownedQty}</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">{recipe.effectLabel}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          craftable ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {craftable ? 'Ready' : 'Need mats'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 3x3 Minecraft Crafting Grid + Ingredients */}
              <div className="md:col-span-6 bg-slate-950/70 border border-white/8 rounded-xl p-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{selectedRecipe.icon}</span>
                      <div>
                        <h4 className="font-display font-semibold text-sm text-white">{selectedRecipe.name}</h4>
                        <p className="text-xs text-purple-300">{selectedRecipe.effectLabel}</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mb-4">{selectedRecipe.description}</p>

                  {/* 3x3 Grid -> Output */}
                  <div className="flex items-center justify-center gap-4 mb-4">
                    <div className="grid grid-cols-3 gap-1.5 p-2 bg-slate-900 border border-white/10 rounded-xl">
                      {selectedRecipe.pattern.map((slotId, i) => {
                        const meta = slotId ? RESOURCE_META[slotId] : null;
                        return (
                          <div
                            key={i}
                            className="w-11 h-11 bg-slate-950 border border-white/10 rounded-lg flex items-center justify-center text-lg"
                            title={meta ? meta.name : 'Empty'}
                          >
                            {meta ? meta.icon : ''}
                          </div>
                        );
                      })}
                    </div>

                    <span className="text-slate-400 text-lg font-bold">→</span>

                    <div className="w-14 h-14 bg-purple-950/70 border-2 border-purple-400/60 rounded-xl flex flex-col items-center justify-center relative">
                      <span className="text-2xl">{selectedRecipe.icon}</span>
                      <span className="font-mono-num absolute bottom-0.5 right-1.5 text-[10px] text-purple-200">
                        {selectedRecipe.outputCount}
                      </span>
                    </div>
                  </div>

                  {/* Ingredient Requirements */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-400">Required Materials</span>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(selectedRecipe.ingredients).map(([matId, need]) => {
                        const have = inventory[matId] || 0;
                        const ok = playMode === 'creative' || have >= need;
                        const meta = RESOURCE_META[matId];
                        return (
                          <div
                            key={matId}
                            className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 ${
                              ok
                                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                                : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                            }`}
                          >
                            <span>{meta?.icon}</span>
                            <span>{meta?.name}</span>
                            <span className="font-mono-num">
                              {playMode === 'creative' ? 'Free' : `${have}/${need}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => handleCraft(selectedRecipe)}
                    disabled={!canCraftRecipe(selectedRecipe)}
                    className={`w-full py-2.5 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 ${
                      canCraftRecipe(selectedRecipe)
                        ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {playMode === 'creative' ? 'Free Craft' : 'Craft'} {selectedRecipe.outputCount}× {selectedRecipe.name}
                    </span>
                  </button>

                  {selectedRecipe.category === 'potion' && (inventory[selectedRecipe.id] || 0) > 0 && (
                    <button
                      onClick={() => drinkPotion(selectedRecipe.id)}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-semibold text-xs text-white transition-colors"
                    >
                      Drink {selectedRecipe.name} Now (Owned: {inventory[selectedRecipe.id]})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Resource Satchel */}
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">
                  Mined Resources & Crafted Gear (Mine blocks in the world to gather more)
                </span>
              </div>
              <div className="flex flex-wrap gap-2 max-h-20 overflow-y-auto">
                {(Object.entries(inventory) as [string, number][])
                  .filter(([, count]) => count > 0)
                  .map(([id, count]) => {
                    const meta = RESOURCE_META[id];
                    if (!meta) return null;
                    return (
                      <div
                        key={id}
                        className="px-2.5 py-1 bg-slate-950/80 border border-white/8 rounded-lg text-xs flex items-center gap-1.5 text-slate-200"
                      >
                        <span>{meta.icon}</span>
                        <span>{meta.name}</span>
                        <span className="font-mono-num text-slate-400">×{count}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Controls Guide Modal */}
      {activeMenu === 'controls' && (
        <div
          className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="controls-modal-title"
        >
          <div className="bg-slate-900 border border-white/12 rounded-2xl w-full max-w-md p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 id="controls-modal-title" className="font-display font-semibold text-lg text-white">
                Controls & Guide
              </h3>
              <button
                type="button"
                aria-label="Close Controls Guide"
                onClick={() => setActiveMenu('none')}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Look Around</span>
                <span className="font-mono-num text-xs text-white">Drag Mouse / Touch</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Move & Jump</span>
                <span className="font-mono-num text-xs text-white">WASD + Space</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mine & Gather / Hatch Egg</span>
                <span className="font-mono-num text-xs text-white">Left Click</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Place Block</span>
                <span className="font-mono-num text-xs text-white">Right Click</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Open Inventory & Loadout</span>
                <span className="font-mono-num text-xs text-white">E or I Key</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Open Crafting Workbench</span>
                <span className="font-mono-num text-xs text-white">C Key</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Tame / Sit / Breathe Fire</span>
                <span className="font-mono-num text-xs text-white">F Key</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Sunny Guide & Modes</span>
                <span className="font-mono-num text-xs text-white">G Key</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Creative Flight</span>
                <span className="font-mono-num text-xs text-white">V or 2×Space</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mount / Dismount</span>
                <span className="font-mono-num text-xs text-white">R / Shift</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Pause Menu</span>
                <span className="font-mono-num text-xs text-white">Esc or P Key</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* World & Dragon Spawner Modal */}
      {activeMenu === 'world' && (
        <div
          className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="world-modal-title"
        >
          <div className="bg-slate-900 border border-white/12 rounded-2xl w-full max-w-lg p-6 flex flex-col gap-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Compass className="w-5 h-5" aria-hidden="true" />
                <h3 id="world-modal-title" className="font-display font-semibold text-lg text-white">
                  World & Dragons
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close World & Dragons"
                onClick={() => setActiveMenu('none')}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-5 overflow-y-auto max-h-[68vh] pr-1">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-slate-400">Spawn Dragon</span>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(DRAGON_TYPES).map(([key, info]) => (
                    <button
                      key={key}
                      onClick={() => setSpawnType(key)}
                      className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-colors ${
                        spawnType === key
                          ? 'bg-purple-500/15 border-purple-500/70'
                          : 'bg-slate-950/60 border-white/8 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-white">{info.type}</span>
                        <span
                          className="w-3 h-3 rounded-full border border-white/25"
                          style={{ backgroundColor: info.eyes }}
                        />
                      </div>
                      <span className="text-xs text-slate-400 line-clamp-1">{info.desc}</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 mt-1">
                  <button
                    onClick={() => {
                      spawnDragon(spawnType, undefined, false);
                      setActiveMenu('none');
                    }}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-semibold text-xs text-white transition-colors"
                  >
                    Spawn Wild {spawnType}
                  </button>
                  <button
                    onClick={() => {
                      spawnDragon(spawnType, undefined, true);
                      setActiveMenu('none');
                    }}
                    className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 rounded-xl font-semibold text-xs text-white transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Heart className="w-3.5 h-3.5 fill-white" />
                    <span>Spawn Tamed</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
                <span className="text-xs font-medium text-slate-400">Terrain</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['hills', 'mountains', 'flat'] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setWorldType(type)}
                      className={`py-2 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                        worldType === type
                          ? 'bg-amber-500/15 border-amber-500/70 text-amber-300'
                          : 'bg-slate-950/50 border-white/8 text-slate-400 hover:text-white'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">
                    Atmosphere & Time (<span className="capitalize text-slate-200">{timePhase}</span>{' '}
                    <span className="font-mono-num text-slate-300">{timeClock}</span>)
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSettings({ autoTimeCycle: !settings.autoTimeCycle })}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      settings.autoTimeCycle
                        ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                        : 'bg-slate-950/60 border border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Auto Cycle: {settings.autoTimeCycle ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['dawn', 'day', 'sunset', 'night'] as const).map((tod) => (
                    <button
                      type="button"
                      key={tod}
                      onClick={() => selectTimePreset(tod)}
                      className={`py-2 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                        timePhase === tod
                          ? 'bg-amber-500/15 border-amber-500/70 text-amber-300'
                          : 'bg-slate-950/50 border-white/8 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tod}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
                <span className="text-xs font-medium text-slate-400">
                  Tamed Dragons ({tamedDragonsList.length})
                </span>
                {tamedDragonsList.length === 0 ? (
                  <p className="p-3 bg-slate-950/50 border border-white/8 rounded-xl text-xs text-slate-400 text-center">
                    Feed Raw Salmon to wild dragons or break a Dragon Egg to hatch a companion.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2 max-h-44 overflow-y-auto pr-1">
                    {tamedDragonsList.map((d) => (
                      <div
                        key={d.id}
                        className="flex flex-col gap-2 px-3 py-2.5 bg-slate-950/60 border border-white/8 rounded-xl text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                            <span className="font-semibold text-white">{d.name}</span>
                            <span className="text-slate-400">
                              · {d.type} · {d.health}/{d.maxHealth} HP
                            </span>
                          </div>
                          <button
                            onClick={() => {
                              const actual = stateRef.current.dragons.find((item) => item.id === d.id);
                              if (actual) {
                                actual.position.copy(stateRef.current.playerPos).add(new THREE.Vector3(0, 3, -2));
                                actual.targetPos.copy(actual.position);
                                actual.mesh?.position.copy(actual.position);
                                spawnHeartParticles(actual.position);
                                audio.playTameSuccess();
                                setActiveMenu('none');
                              }
                            }}
                            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 rounded-lg font-semibold text-white transition-colors"
                          >
                            Call
                          </button>
                        </div>

                        {(ownedSaddles.length > 0 || ownedArmor.length > 0) && (
                          <div className="flex flex-wrap gap-1.5">
                            {ownedSaddles.map((sId) => (
                              <button
                                key={sId}
                                onClick={() => equipSaddleOnDragon(d.id, sId)}
                                className="px-2 py-1 bg-amber-600/80 hover:bg-amber-500 rounded text-[11px] font-medium text-white"
                              >
                                + {RESOURCE_META[sId].name}
                              </button>
                            ))}
                            {ownedArmor.map((aId) => (
                              <button
                                key={aId}
                                onClick={() => equipArmorOnDragon(d.id, aId)}
                                className="px-2 py-1 bg-sky-700/80 hover:bg-sky-600 rounded text-[11px] font-medium text-white"
                              >
                                + {RESOURCE_META[aId].name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3 flex justify-end">
              <button
                onClick={() => setActiveMenu('none')}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-semibold text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
