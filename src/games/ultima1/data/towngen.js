import { KINGS } from './definitions.js';

/**
 * 마을(Town), 왕성(Castle), 그리고 몬데인의 성(최종전) 내부 맵 생성기
 */

export const INT_TILES = {
  GRASS: 0,
  WALL: 1,
  FLOOR: 2,
  WOOD: 3,
  DOOR_CLOSED: 4,
  DOOR_LOCKED: 5,
  DOOR_OPEN: 6,
  BARS: 7,
  COUNTER: 8,
  THRONE: 9,
  WATER: 10,
  FORCEFIELD: 11,
  GEM_IMMORTALITY: 12,
  CHEST: 13,
};

function createGrid(w, h, fill = INT_TILES.GRASS) {
  return { w, h, tiles: new Uint8Array(w * h).fill(fill) };
}

function setRect(g, x0, y0, x1, y1, val) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (x >= 0 && y >= 0 && x < g.w && y < g.h) g.tiles[y * g.w + x] = val;
    }
  }
}

function setWallBox(g, x0, y0, x1, y1, wall = INT_TILES.WALL, floor = INT_TILES.FLOOR) {
  setRect(g, x0, y0, x1, y1, floor);
  for (let x = x0; x <= x1; x++) {
    g.tiles[y0 * g.w + x] = wall;
    g.tiles[y1 * g.w + x] = wall;
  }
  for (let y = y0; y <= y1; y++) {
    g.tiles[y * g.w + x0] = wall;
    g.tiles[y * g.w + x1] = wall;
  }
}

export function buildCastleMap(castleLoc) {
  const g = createGrid(25, 21, INT_TILES.GRASS);
  const king = KINGS.find((k) => k.id === castleLoc.kingId) || KINGS[0];

  // 해자 (Moat)
  setRect(g, 1, 1, 23, 19, INT_TILES.WATER);
  setRect(g, 3, 2, 21, 17, INT_TILES.FLOOR);
  // 남쪽 다리
  setRect(g, 11, 17, 13, 20, INT_TILES.WOOD);

  // 외벽
  setWallBox(g, 3, 2, 21, 17, INT_TILES.WALL, INT_TILES.FLOOR);
  g.tiles[17 * g.w + 12] = INT_TILES.DOOR_OPEN;

  // 알현실 왕좌
  setRect(g, 10, 4, 14, 7, INT_TILES.WOOD);
  g.tiles[4 * g.w + 12] = INT_TILES.THRONE;

  // 좌측 감옥 (공주 수감)
  setWallBox(g, 4, 4, 8, 9, INT_TILES.WALL, INT_TILES.FLOOR);
  g.tiles[9 * g.w + 6] = INT_TILES.DOOR_LOCKED;
  g.tiles[6 * g.w + 8] = INT_TILES.BARS;
  g.tiles[7 * g.w + 8] = INT_TILES.BARS;

  // 우측 보물고
  setWallBox(g, 16, 4, 20, 9, INT_TILES.WALL, INT_TILES.FLOOR);
  g.tiles[9 * g.w + 18] = INT_TILES.DOOR_LOCKED;
  g.tiles[5 * g.w + 18] = INT_TILES.CHEST;
  g.tiles[5 * g.w + 19] = INT_TILES.CHEST;

  // 하단 회랑 기둥
  g.tiles[12 * g.w + 7] = INT_TILES.WALL;
  g.tiles[12 * g.w + 17] = INT_TILES.WALL;
  g.tiles[14 * g.w + 7] = INT_TILES.WALL;
  g.tiles[14 * g.w + 17] = INT_TILES.WALL;

  const npcs = [
    {
      id: 'king',
      role: 'king',
      kingId: king.id,
      nameKo: king.kingNameKo,
      nameEn: king.kingNameEn,
      sprite: 'king',
      x: 12,
      y: 5,
      hp: 500,
      hostile: false,
    },
    {
      id: 'princess',
      role: 'princess',
      nameKo: '갇힌 공주',
      nameEn: 'Imprisoned Princess',
      sprite: 'princess',
      x: 6,
      y: 6,
      hp: 60,
      hostile: false,
    },
    {
      id: 'jester',
      role: 'jester',
      nameKo: '궁정 광대',
      nameEn: 'Castle Jester',
      sprite: 'jester',
      x: 10,
      y: 11,
      hp: 45,
      atk: 10,
      def: 6,
      xp: 45,
      gold: 40,
      dropsKey: true,
      hostile: false,
      roam: true,
    },
    {
      id: 'guard_l',
      role: 'guard',
      nameKo: '왕실 경비병',
      nameEn: 'Castle Guard',
      sprite: 'guard',
      x: 10,
      y: 15,
      hp: 95,
      atk: 24,
      def: 14,
      xp: 80,
      gold: 50,
      hostile: false,
    },
    {
      id: 'guard_r',
      role: 'guard',
      nameKo: '왕실 경비병',
      nameEn: 'Castle Guard',
      sprite: 'guard',
      x: 14,
      y: 15,
      hp: 95,
      atk: 24,
      def: 14,
      xp: 80,
      gold: 50,
      hostile: false,
    },
  ];

  return {
    id: castleLoc.id,
    kind: 'castle',
    nameKo: castleLoc.nameKo,
    nameEn: castleLoc.nameEn,
    kingId: king.id,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 12, y: 19 },
    npcs,
    chestsOpened: {},
  };
}

export function buildTownMap(townLoc) {
  const g = createGrid(25, 21, INT_TILES.GRASS);

  // 성벽 둘레
  setWallBox(g, 1, 1, 23, 19, INT_TILES.WALL, INT_TILES.GRASS);
  g.tiles[19 * g.w + 12] = INT_TILES.DOOR_OPEN;
  g.tiles[19 * g.w + 11] = INT_TILES.FLOOR;
  g.tiles[19 * g.w + 13] = INT_TILES.FLOOR;

  // 중앙 석재 광장 & 도로
  setRect(g, 11, 3, 13, 18, INT_TILES.FLOOR);
  setRect(g, 3, 10, 21, 11, INT_TILES.FLOOR);

  // 1) 무기점 (좌상)
  setWallBox(g, 3, 3, 9, 8, INT_TILES.WALL, INT_TILES.WOOD);
  g.tiles[8 * g.w + 6] = INT_TILES.DOOR_CLOSED;
  setRect(g, 4, 5, 8, 5, INT_TILES.COUNTER);

  // 2) 방어구점 (우상)
  setWallBox(g, 15, 3, 21, 8, INT_TILES.WALL, INT_TILES.WOOD);
  g.tiles[8 * g.w + 18] = INT_TILES.DOOR_CLOSED;
  setRect(g, 16, 5, 20, 5, INT_TILES.COUNTER);

  // 3) 잡화·식량·횃불 상점 (좌하)
  setWallBox(g, 3, 13, 9, 17, INT_TILES.WALL, INT_TILES.WOOD);
  g.tiles[13 * g.w + 6] = INT_TILES.DOOR_CLOSED;
  setRect(g, 4, 15, 8, 15, INT_TILES.COUNTER);

  // 4) 마법 상점 & 교통수단 상점 (우하)
  setWallBox(g, 15, 13, 21, 17, INT_TILES.WALL, INT_TILES.WOOD);
  g.tiles[13 * g.w + 18] = INT_TILES.DOOR_CLOSED;
  setRect(g, 16, 15, 20, 15, INT_TILES.COUNTER);

  // 5) 중앙 주점 (북측 중앙)
  setWallBox(g, 10, 2, 14, 5, INT_TILES.WALL, INT_TILES.WOOD);
  g.tiles[5 * g.w + 12] = INT_TILES.DOOR_CLOSED;

  const npcs = [
    { id: 'shop_weapon', role: 'shop_weapon', nameKo: '무기 상인', nameEn: 'Armorer (Weapons)', sprite: 'merchant', x: 6, y: 4, hp: 80, hostile: false },
    { id: 'shop_armor', role: 'shop_armor', nameKo: '방어구 상인', nameEn: 'Armor Smith', sprite: 'merchant', x: 18, y: 4, hp: 80, hostile: false },
    { id: 'shop_grocery', role: 'shop_grocery', nameKo: '식량·잡화 상인', nameEn: 'Grocer', sprite: 'merchant', x: 6, y: 16, hp: 80, hostile: false },
    { id: 'shop_magic', role: 'shop_magic', nameKo: '마법·탈것 상인', nameEn: 'Magic & Transport', sprite: 'merchant', x: 18, y: 16, hp: 80, hostile: false },
    { id: 'barkeep', role: 'pub', nameKo: '주점 주인', nameEn: 'Barkeep', sprite: 'barkeep', x: 12, y: 3, hp: 80, hostile: false },
    { id: 'town_guard', role: 'guard', nameKo: '마을 경비병', nameEn: 'Town Guard', sprite: 'guard', x: 10, y: 12, hp: 95, atk: 24, def: 14, xp: 80, gold: 40, hostile: false, roam: true },
  ];

  return {
    id: townLoc.id,
    kind: 'town',
    nameKo: townLoc.nameKo,
    nameEn: townLoc.nameEn,
    port: Boolean(townLoc.port),
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 12, y: 18 },
    npcs,
    chestsOpened: {},
  };
}

export function buildMondainCastleMap() {
  const g = createGrid(21, 19, INT_TILES.WALL);
  setWallBox(g, 1, 1, 19, 17, INT_TILES.WALL, INT_TILES.FLOOR);

  // 기둥 및 역장 방벽
  setRect(g, 5, 6, 15, 6, INT_TILES.FORCEFIELD);
  g.tiles[6 * g.w + 10] = INT_TILES.FLOOR; // 중앙 통로

  setRect(g, 4, 11, 6, 11, INT_TILES.WALL);
  setRect(g, 14, 11, 16, 11, INT_TILES.WALL);

  // 제단 위 불멸의 보석
  g.tiles[3 * g.w + 10] = INT_TILES.GEM_IMMORTALITY;

  const npcs = [
    {
      id: 'mondain',
      role: 'mondain',
      monsterId: 'mondain',
      nameKo: '악의 마법사 몬데인',
      nameEn: 'Mondain the Wizard',
      sprite: 'mondain',
      x: 10,
      y: 4,
      hp: 360,
      maxHp: 360,
      atk: 46,
      def: 18,
      range: 4,
      xp: 1000,
      gold: 0,
      hostile: true,
      batForm: false,
    },
  ];

  return {
    id: 'mondain_castle',
    kind: 'mondain',
    nameKo: '1,000년 전 — 몬데인의 성',
    nameEn: '1,000 Years Ago — Mondain\'s Castle',
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 10, y: 15 },
    gemPos: { x: 10, y: 3 },
    gemHp: 90,
    gemBroken: false,
    npcs,
    chestsOpened: {},
  };
}
