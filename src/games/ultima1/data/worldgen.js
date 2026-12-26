import { KINGS, LANDMARKS } from './definitions.js';

/**
 * 결정론적 소사리아(Sosaria) 4대륙 오버월드 생성기 (128 x 128)
 * - 북서: 로드 브리티시의 땅
 * - 북동: 봉건 영주의 땅
 * - 남서: 어둠의 미지의 땅
 * - 남동: 위험과 절망의 땅
 */

export const WORLD_W = 128;
export const WORLD_H = 128;

export const TILES = {
  DEEP_WATER: 0,
  SHALLOW_WATER: 1,
  GRASS: 2,
  FOREST: 3,
  HILLS: 4,
  MOUNTAIN: 5,
  SWAMP: 6,
  ROAD: 7,
  CASTLE: 8,
  TOWN: 9,
  DUNGEON: 10,
  LANDMARK: 11,
  TIME_MACHINE: 12,
};

function hash2d(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, y, scale, seed) {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(x0, y0, seed);
  const b = hash2d(x0 + 1, y0, seed);
  const c = hash2d(x0, y0 + 1, seed);
  const d = hash2d(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function getContinentKey(x, y) {
  const east = x >= WORLD_W / 2;
  const south = y >= WORLD_H / 2;
  if (!east && !south) return 'lord_british';
  if (east && !south) return 'feudal_lords';
  if (!east && south) return 'dark_unknown';
  return 'danger_despair';
}

export function generateSosariaWorld() {
  const tiles = new Uint8Array(WORLD_W * WORLD_H);

  // 4개 대륙 중심점
  const centers = [
    { cx: 32, cy: 32, rx: 24, ry: 23 },
    { cx: 96, cy: 32, rx: 24, ry: 23 },
    { cx: 32, cy: 96, rx: 24, ry: 23 },
    { cx: 96, cy: 96, rx: 24, ry: 23 },
  ];

  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      let landScore = -99;
      for (const c of centers) {
        const dx = (x - c.cx) / c.rx;
        const dy = (y - c.cy) / c.ry;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const coastWarp = (smoothNoise(x, y, 8, 101) - 0.5) * 0.42;
        const score = 1.0 - dist + coastWarp;
        if (score > landScore) landScore = score;
      }

      const idx = y * WORLD_W + x;
      if (landScore < 0.0) {
        tiles[idx] = landScore > -0.14 ? TILES.SHALLOW_WATER : TILES.DEEP_WATER;
      } else {
        const elev = smoothNoise(x, y, 6.5, 202);
        const moist = smoothNoise(x, y, 7.5, 303);
        if (elev > 0.78 && landScore > 0.25) tiles[idx] = TILES.MOUNTAIN;
        else if (elev > 0.64 && landScore > 0.16) tiles[idx] = TILES.HILLS;
        else if (moist > 0.76 && elev < 0.42) tiles[idx] = TILES.SWAMP;
        else if (moist > 0.52) tiles[idx] = TILES.FOREST;
        else tiles[idx] = TILES.GRASS;
      }
    }
  }

  const locations = [];
  const locMap = new Map();

  function placeLoc(loc) {
    const { x, y, tile } = loc;
    // 주변 3x3을 안전한 초원으로 정리하고 위치 배치
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx > 1 && ny > 1 && nx < WORLD_W - 2 && ny < WORLD_H - 2) {
          const cur = tiles[ny * WORLD_W + nx];
          if (cur === TILES.MOUNTAIN || cur === TILES.DEEP_WATER || cur === TILES.SHALLOW_WATER || cur === TILES.SWAMP) {
            tiles[ny * WORLD_W + nx] = TILES.GRASS;
          }
        }
      }
    }
    tiles[y * WORLD_W + x] = tile;
    locations.push(loc);
    locMap.set(`${x},${y}`, loc);
  }

  // 8개 왕성 배치 (대륙별 2곳)
  const castleCoords = [
    { x: 30, y: 28 }, { x: 40, y: 40 },
    { x: 92, y: 26 }, { x: 102, y: 40 },
    { x: 28, y: 92 }, { x: 42, y: 102 },
    { x: 92, y: 90 }, { x: 104, y: 102 },
  ];
  KINGS.forEach((king, i) => {
    placeLoc({
      id: king.id,
      type: 'castle',
      tile: TILES.CASTLE,
      x: castleCoords[i].x,
      y: castleCoords[i].y,
      nameKo: king.castleNameKo,
      nameEn: king.castleNameEn,
      kingId: king.id,
    });
  });

  // 16개 주요 마을 배치 (대륙별 4곳, 항구 마을 포함)
  const towns = [
    // NW (Lord British)
    { id: 'town_britain',  nameKo: '브리튼 마을',   nameEn: 'Britain',     x: 34, y: 31, port: true },
    { id: 'town_paws',     nameKo: '포우즈 마을',   nameEn: 'Paws',        x: 24, y: 36, port: false },
    { id: 'town_moon',     nameKo: '문 마을',       nameEn: 'Moon',        x: 38, y: 22, port: false },
    { id: 'town_tun',      nameKo: '툰 항구',       nameEn: 'Tun',         x: 47, y: 34, port: true },
    // NE (Feudal Lords)
    { id: 'town_fawn',     nameKo: '폰 항구',       nameEn: 'Fawn',        x: 82, y: 32, port: true },
    { id: 'town_montor',   nameKo: '몬토르 마을',   nameEn: 'Montor',      x: 98, y: 24, port: false },
    { id: 'town_arnold',   nameKo: '아놀드 마을',   nameEn: 'Arnold',      x: 106, y: 34, port: false },
    { id: 'town_owen',     nameKo: '오웬 마을',     nameEn: 'Owen',        x: 90, y: 42, port: true },
    // SW (Dark Unknown)
    { id: 'town_yew',      nameKo: '유 마을',       nameEn: 'Yew',         x: 24, y: 86, port: false },
    { id: 'town_grey',     nameKo: '그레이 항구',   nameEn: 'Grey',        x: 45, y: 92, port: true },
    { id: 'town_clear',    nameKo: '클리어워터',    nameEn: 'Clearwater',  x: 34, y: 106, port: false },
    { id: 'town_barren',   nameKo: '배런 마을',     nameEn: 'Barren',      x: 22, y: 100, port: false },
    // SE (Danger & Despair)
    { id: 'town_gulch',    nameKo: '데스 걸치',     nameEn: 'Death Gulch', x: 84, y: 94, port: true },
    { id: 'town_gorlab',   nameKo: '고르랩 마을',   nameEn: 'Gorlab',      x: 98, y: 84, port: false },
    { id: 'town_nassau',   nameKo: '나소 마을',     nameEn: 'Nassau',      x: 108, y: 96, port: false },
    { id: 'town_hell',     nameKo: '헬파이어 전초', nameEn: 'Hellfire',    x: 94, y: 108, port: false },
  ];
  towns.forEach((t) => {
    placeLoc({ ...t, type: 'town', tile: TILES.TOWN });
  });

  // 16개 던전 배치 (대륙별 4곳, 권장 깊이 특성 포함)
  const dungeons = [
    { id: 'dng_perinia',   nameKo: '페리니아 동굴',     nameEn: 'Perinia Depths',    x: 22, y: 24, tier: 1 },
    { id: 'dng_unholy',    nameKo: '불경한 지하굴',     nameEn: 'Unholy Hole',       x: 34, y: 44, tier: 1 },
    { id: 'dng_montor',    nameKo: '몬토르 탄광',       nameEn: 'Mines of Mt. Drash',x: 44, y: 24, tier: 2 },
    { id: 'dng_doom',      nameKo: '파멸의 미궁',       nameEn: 'Dungeon of Doom',   x: 20, y: 42, tier: 2 },
    { id: 'dng_viper',     nameKo: '독사의 소굴',       nameEn: 'Viper Pit',         x: 86, y: 22, tier: 2 },
    { id: 'dng_gorgon',    nameKo: '고르곤의 동굴',     nameEn: 'Gorgon Hole',       x: 108, y: 26, tier: 3 },
    { id: 'dng_skull',     nameKo: '해골의 구덩이',     nameEn: 'Skull Pit',         x: 96, y: 46, tier: 3 },
    { id: 'dng_mad',       nameKo: '광기의 지하실',     nameEn: 'Mad Mage Crypt',    x: 82, y: 42, tier: 3 },
    { id: 'dng_dread',     nameKo: '공포의 심연',       nameEn: 'Dread Abyss',       x: 20, y: 82, tier: 4 },
    { id: 'dng_lich',      nameKo: '리치의 납골당',     nameEn: 'Lich Catacombs',    x: 36, y: 84, tier: 4 },
    { id: 'dng_shadow',    nameKo: '그림자 균열',       nameEn: 'Shadow Rift',       x: 28, y: 108, tier: 5 },
    { id: 'dng_lost',      nameKo: '망각의 지하묘지',   nameEn: 'Lost Crypt',        x: 46, y: 106, tier: 5 },
    { id: 'dng_flame',     nameKo: '화염의 용광로',     nameEn: 'Flame Cavern',      x: 86, y: 84, tier: 6 },
    { id: 'dng_balron',    nameKo: '발론의 화구',       nameEn: 'Balron Caldera',    x: 106, y: 86, tier: 7 },
    { id: 'dng_despair',   nameKo: '절망의 나락',       nameEn: 'Pit of Despair',    x: 84, y: 106, tier: 7 },
    { id: 'dng_mondain',   nameKo: '암흑의 성소',       nameEn: 'Dark Sanctum',      x: 106, y: 108, tier: 8 },
  ];
  dungeons.forEach((d, idx) => {
    placeLoc({ ...d, type: 'dungeon', tile: TILES.DUNGEON, seed: 5000 + idx * 97 });
  });

  // 8개 고대 기념비/이정표 배치
  const landmarkCoords = [
    { x: 18, y: 32 }, { x: 42, y: 30 },
    { x: 96, y: 33 }, { x: 110, y: 39 },
    { x: 32, y: 97 }, { x: 40, y: 88 },
    { x: 98, y: 95 }, { x: 88, y: 100 },
  ];
  LANDMARKS.forEach((lm, i) => {
    placeLoc({
      id: lm.id,
      type: 'landmark',
      tile: TILES.LANDMARK,
      x: landmarkCoords[i].x,
      y: landmarkCoords[i].y,
      nameKo: lm.nameKo,
      nameEn: lm.nameEn,
    });
  });

  // 타임머신 배치 (브리티시 성 북서쪽 고대 유적지)
  const timeMachineLoc = {
    id: 'time_machine',
    type: 'time_machine',
    tile: TILES.TIME_MACHINE,
    x: 26,
    y: 22,
    nameKo: '고대 타임머신',
    nameEn: 'Ancient Time Machine',
  };
  placeLoc(timeMachineLoc);

  // 브리티시 성 ↔ 브리튼 마을 사이 도로 연결
  for (let x = 30; x <= 34; x++) {
    if (tiles[30 * WORLD_W + x] === TILES.GRASS || tiles[30 * WORLD_W + x] === TILES.FOREST) {
      tiles[30 * WORLD_W + x] = TILES.ROAD;
    }
  }
  tiles[29 * WORLD_W + 30] = TILES.ROAD;

  return {
    width: WORLD_W,
    height: WORLD_H,
    tiles,
    locations,
    locMap,
    startPos: { x: 31, y: 30 },
    timeMachinePos: { x: timeMachineLoc.x, y: timeMachineLoc.y },
  };
}
