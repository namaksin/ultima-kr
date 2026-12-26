import { PLANETS } from './definitions.js';

/**
 * 울티마 II: 5개 지구 시대(각 64x64) + 9개 외계 행성 표면(각 48x48) 결정론적 생성기
 */

export const U2_ERA_W = 64;
export const U2_ERA_H = 64;
export const U2_PLANET_W = 48;
export const U2_PLANET_H = 48;

export const U2_TILES = {
  DEEP_WATER: 0,
  SHALLOW_WATER: 1,
  GRASS: 2,
  FOREST: 3,
  HILLS: 4,
  MOUNTAIN: 5,
  SWAMP: 6,
  ROAD: 7,
  WASTELAND: 8,
  CRATER: 9,
  CASTLE: 10,
  TOWN: 11,
  DUNGEON: 12,
  TOWER: 13,
  TIME_DOOR: 14,
  HOTEL: 15,
  LAUNCHPAD: 16,
};

export const U2_TILE_KEYS = [
  'deep_water',
  'shallow_water',
  'grass',
  'forest',
  'hills',
  'mountain',
  'swamp',
  'road',
  'wasteland',
  'crater',
  'castle',
  'town',
  'dungeon',
  'tower',
  'time_door',
  'hotel',
  'launchpad',
];

function hash2d(x, y, seed) {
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

function buildTerrain(w, h, seed, style) {
  const tiles = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const nx = (x - w / 2) / (w * 0.44);
      const ny = (y - h / 2) / (h * 0.44);

      if (style === 'planet') {
        const dist = Math.hypot(nx, ny);
        const warp = (smoothNoise(x, y, 6, seed) - 0.5) * 0.35;
        const elev = smoothNoise(x, y, 5, seed + 55);
        if (dist + warp > 1.08) tiles[idx] = U2_TILES.MOUNTAIN;
        else if (elev > 0.76) tiles[idx] = U2_TILES.MOUNTAIN;
        else if (elev > 0.52) tiles[idx] = U2_TILES.CRATER;
        else tiles[idx] = U2_TILES.WASTELAND;
        continue;
      }

      let score = -99;
      if (style === 'pangea' || style === 'legends') {
        const d = Math.hypot(nx, ny);
        score = 1.0 - d + (smoothNoise(x, y, 7, seed) - 0.5) * 0.42;
      } else {
        // 지구형 다대륙 (서반구 + 동반구)
        const d1 = Math.hypot((x - w * 0.3) / (w * 0.24), (y - h * 0.5) / (h * 0.36));
        const d2 = Math.hypot((x - w * 0.72) / (w * 0.24), (y - h * 0.46) / (h * 0.34));
        score = Math.max(1.0 - d1, 1.0 - d2) + (smoothNoise(x, y, 6.5, seed) - 0.5) * 0.38;
      }

      if (score < 0.0) {
        tiles[idx] = score > -0.15 ? U2_TILES.SHALLOW_WATER : U2_TILES.DEEP_WATER;
      } else {
        const elev = smoothNoise(x, y, 5.5, seed + 101);
        const moist = smoothNoise(x, y, 6.5, seed + 202);
        if (elev > 0.78 && score > 0.22) tiles[idx] = U2_TILES.MOUNTAIN;
        else if (style === '2112_ad') {
          tiles[idx] = elev > 0.62 ? U2_TILES.HILLS : moist > 0.65 ? U2_TILES.SWAMP : U2_TILES.WASTELAND;
        } else if (style === 'legends') {
          tiles[idx] = elev > 0.64 ? U2_TILES.HILLS : moist > 0.6 ? U2_TILES.SWAMP : U2_TILES.WASTELAND;
        } else if (elev > 0.65) tiles[idx] = U2_TILES.HILLS;
        else if (moist > 0.76 && elev < 0.42) tiles[idx] = U2_TILES.SWAMP;
        else if (moist > 0.52) tiles[idx] = U2_TILES.FOREST;
        else tiles[idx] = U2_TILES.GRASS;
      }
    }
  }

  return tiles;
}

function clearAndPlace(tiles, w, h, loc, baseGround = U2_TILES.GRASS) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = loc.x + dx;
      const ny = loc.y + dy;
      if (nx > 1 && ny > 1 && nx < w - 2 && ny < h - 2) {
        const cur = tiles[ny * w + nx];
        if (cur === U2_TILES.MOUNTAIN || cur === U2_TILES.DEEP_WATER || cur === U2_TILES.SHALLOW_WATER) {
          tiles[ny * w + nx] = baseGround;
        }
      }
    }
  }
  tiles[loc.y * w + loc.x] = loc.tile;
}

export function generateUltima2Universe() {
  const eras = {};

  function createEra(id, seed, style, baseGround, locs, startPos) {
    const tiles = buildTerrain(U2_ERA_W, U2_ERA_H, seed, style);
    const locMap = new Map();
    for (const loc of locs) {
      clearAndPlace(tiles, U2_ERA_W, U2_ERA_H, loc, baseGround);
      locMap.set(`${loc.x},${loc.y}`, loc);
    }
    eras[id] = {
      id,
      kind: 'era',
      width: U2_ERA_W,
      height: U2_ERA_H,
      tiles,
      locations: locs,
      locMap,
      startPos,
      oobTile: 'deep_water',
    };
  }

  // 1) 1990 A.D. (시작 시대)
  createEra(
    '1990_ad',
    1990,
    'earth',
    U2_TILES.GRASS,
    [
      { id: 'u2_castle_british', type: 'castle_british', tile: U2_TILES.CASTLE, x: 18, y: 28, nameKo: '로드 브리티시 성 (1990)', nameEn: 'Castle British (1990)' },
      { id: 'u2_new_san_antonio', type: 'town', tile: U2_TILES.TOWN, x: 22, y: 31, nameKo: '뉴 샌안토니오', nameEn: 'New San Antonio', tech: 1 },
      { id: 'u2_port_bonifice', type: 'town', tile: U2_TILES.TOWN, x: 46, y: 28, nameKo: '포트 보니파스', nameEn: 'Port Bonifice', tech: 2 },
      { id: 'u2_hotel_1990', type: 'hotel', tile: U2_TILES.HOTEL, x: 14, y: 34, nameKo: '호텔 캘리포니아 (1990)', nameEn: 'Hotel California' },
      { id: 'u2_dng_1990', type: 'dungeon', tile: U2_TILES.DUNGEON, x: 24, y: 22, nameKo: '텍사스 지하 동굴', nameEn: 'Texas Caverns', seed: 1101, isTower: false },
      { id: 'u2_td_to_2112', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 25, y: 30, nameKo: '시간문 → 2112년 핵전쟁 이후', nameEn: 'Time Door → 2112 A.D.', targetEra: '2112_ad' },
      { id: 'u2_td_to_1423', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 16, y: 24, nameKo: '시간문 → 기원전 1423년', nameEn: 'Time Door → 1423 B.C.', targetEra: '1423_bc' },
      { id: 'u2_td_to_pangea', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 44, y: 34, nameKo: '시간문 → 태고의 판게아', nameEn: 'Time Door → Pangea', targetEra: 'pangea' },
      { id: 'u2_td_to_legends', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 20, y: 20, nameKo: '봉인된 시간문 → 전설의 시대', nameEn: 'Sealed Time Door → Time of Legends', targetEra: 'legends', requiresRing: true },
    ],
    { x: 20, y: 30 }
  );

  // 2) 2112 A.D. Aftermath (핵전쟁 이후 — 우주 로켓 & 파워 아머!)
  createEra(
    '2112_ad',
    2112,
    '2112_ad',
    U2_TILES.WASTELAND,
    [
      { id: 'u2_computer_camp', type: 'town', tile: U2_TILES.TOWN, x: 22, y: 30, nameKo: '컴퓨터 캠프 (2112)', nameEn: 'Computer Camp', tech: 3 },
      { id: 'u2_pirates_harbour', type: 'town', tile: U2_TILES.TOWN, x: 46, y: 30, nameKo: '해적 항구 (2112)', nameEn: 'Pirates Harbour', tech: 3 },
      { id: 'u2_launchpad_2112', type: 'launchpad', tile: U2_TILES.LAUNCHPAD, x: 26, y: 28, nameKo: '2112 우주 로켓 기지', nameEn: '2112 Rocket Launch Pad' },
      { id: 'u2_dng_2112', type: 'dungeon', tile: U2_TILES.DUNGEON, x: 18, y: 36, nameKo: '방사능 지하 벙커', nameEn: 'Fallout Bunker', seed: 2202, isTower: false },
      { id: 'u2_td_2112_to_1990', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 20, y: 28, nameKo: '시간문 → 1990년 지구', nameEn: 'Time Door → 1990 A.D.', targetEra: '1990_ad' },
      { id: 'u2_td_2112_to_pangea', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 44, y: 26, nameKo: '시간문 → 태고의 판게아', nameEn: 'Time Door → Pangea', targetEra: 'pangea' },
    ],
    { x: 21, y: 29 }
  );

  // 3) 1423 B.C. (고대 문명 시대)
  createEra(
    '1423_bc',
    1423,
    'earth',
    U2_TILES.GRASS,
    [
      { id: 'u2_lydia', type: 'town', tile: U2_TILES.TOWN, x: 20, y: 30, nameKo: '고대 도시 리디아', nameEn: 'Lydia (1423 B.C.)', tech: 1 },
      { id: 'u2_tower_1423', type: 'tower', tile: U2_TILES.TOWER, x: 45, y: 28, nameKo: '고대 예언자의 탑', nameEn: 'Tower of Prophecy', seed: 3303, isTower: true },
      { id: 'u2_dng_1423', type: 'dungeon', tile: U2_TILES.DUNGEON, x: 24, y: 36, nameKo: '잊혀진 지하 신전', nameEn: 'Ancient Catacombs', seed: 3304, isTower: false },
      { id: 'u2_td_1423_to_1990', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 18, y: 26, nameKo: '시간문 → 1990년 지구', nameEn: 'Time Door → 1990 A.D.', targetEra: '1990_ad' },
      { id: 'u2_td_1423_to_pangea', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 24, y: 26, nameKo: '시간문 → 태고의 판게아', nameEn: 'Time Door → Pangea', targetEra: 'pangea' },
    ],
    { x: 19, y: 28 }
  );

  // 4) Pangea (태고의 초대륙 — 호텔 캘리포니아 & 신검 에닐노가 안치된 태고의 탑!)
  createEra(
    'pangea',
    9001,
    'pangea',
    U2_TILES.GRASS,
    [
      { id: 'u2_hotel_pangea', type: 'hotel', tile: U2_TILES.HOTEL, x: 28, y: 32, nameKo: '호텔 캘리포니아 (판게아)', nameEn: 'Hotel California (Pangea)' },
      { id: 'u2_tommersville', type: 'town', tile: U2_TILES.TOWN, x: 34, y: 34, nameKo: '토머스빌', nameEn: 'Tommersville', tech: 2 },
      { id: 'u2_tower_enilno', type: 'tower', tile: U2_TILES.TOWER, x: 32, y: 22, nameKo: '태고의 탑 (신검 에닐노)', nameEn: 'Tower of Pangea (Enilno)', seed: 4404, isTower: true, hasEnilno: true },
      { id: 'u2_td_pangea_to_1990', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 26, y: 28, nameKo: '시간문 → 1990년 지구', nameEn: 'Time Door → 1990 A.D.', targetEra: '1990_ad' },
      { id: 'u2_td_pangea_to_legends', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 38, y: 26, nameKo: '봉인된 시간문 → 전설의 시대', nameEn: 'Sealed Time Door → Time of Legends', targetEra: 'legends', requiresRing: true },
    ],
    { x: 28, y: 30 }
  );

  // 5) Time of Legends (전설의 시대 — 미낙스의 섀도우가드 성!)
  createEra(
    'legends',
    7777,
    'legends',
    U2_TILES.WASTELAND,
    [
      { id: 'u2_shadowguard', type: 'shadowguard', tile: U2_TILES.CASTLE, x: 32, y: 24, nameKo: '섀도우가드 성 (여마법사 미낙스)', nameEn: 'Castle Shadowguard (Minax)' },
      { id: 'u2_td_legends_to_1990', type: 'time_door', tile: U2_TILES.TIME_DOOR, x: 32, y: 38, nameKo: '시간문 → 1990년 지구', nameEn: 'Time Door → 1990 A.D.', targetEra: '1990_ad' },
    ],
    { x: 32, y: 36 }
  );

  // 외계 행성 9개 표면 맵 생성 (행성 X에 안토스 사제의 성소 배치!)
  const planets = {};
  for (const p of PLANETS) {
    if (p.id === 'earth') continue;
    const tiles = buildTerrain(U2_PLANET_W, U2_PLANET_H, 8000 + p.idx * 73, 'planet');
    const locs = [];
    const locMap = new Map();

    if (p.id === 'planet_x') {
      const sanctuary = {
        id: 'u2_antos_sanctuary',
        type: 'antos_sanctuary',
        tile: U2_TILES.CASTLE,
        x: 24,
        y: 20,
        nameKo: '안토스 사제의 성소 (행성 X)',
        nameEn: 'Sanctuary of Father Antos',
      };
      clearAndPlace(tiles, U2_PLANET_W, U2_PLANET_H, sanctuary, U2_TILES.WASTELAND);
      locs.push(sanctuary);
      locMap.set(`${sanctuary.x},${sanctuary.y}`, sanctuary);
    } else {
      const outpost = {
        id: `u2_outpost_${p.id}`,
        type: 'town',
        tile: U2_TILES.TOWN,
        x: 24,
        y: 22,
        nameKo: `${p.nameKo.split(' ')[0]} 개척 기지`,
        nameEn: `${p.nameEn} Outpost`,
        tech: 3,
      };
      clearAndPlace(tiles, U2_PLANET_W, U2_PLANET_H, outpost, U2_TILES.WASTELAND);
      locs.push(outpost);
      locMap.set(`${outpost.x},${outpost.y}`, outpost);

      const dng = {
        id: `u2_dng_${p.id}`,
        type: 'dungeon',
        tile: U2_TILES.DUNGEON,
        x: 30,
        y: 26,
        nameKo: `${p.nameKo.split(' ')[0]} 트리리튬 광산`,
        nameEn: `${p.nameEn} Tri-Lithium Mine`,
        seed: 8800 + p.idx * 41,
        isTower: false,
      };
      clearAndPlace(tiles, U2_PLANET_W, U2_PLANET_H, dng, U2_TILES.WASTELAND);
      locs.push(dng);
      locMap.set(`${dng.x},${dng.y}`, dng);
    }

    // 착륙장
    const pad = {
      id: `u2_pad_${p.id}`,
      type: 'launchpad',
      tile: U2_TILES.LAUNCHPAD,
      x: 24,
      y: 25,
      nameKo: `${p.nameKo.split(' ')[0]} 착륙장`,
      nameEn: `${p.nameEn} Landing Pad`,
    };
    clearAndPlace(tiles, U2_PLANET_W, U2_PLANET_H, pad, U2_TILES.WASTELAND);
    locs.push(pad);
    locMap.set(`${pad.x},${pad.y}`, pad);

    planets[p.id] = {
      id: p.id,
      kind: 'planet',
      planetDef: p,
      width: U2_PLANET_W,
      height: U2_PLANET_H,
      tiles,
      locations: locs,
      locMap,
      startPos: { x: 24, y: 25 },
      oobTile: 'crater',
    };
  }

  return { eras, planets };
}
