/**
 * 울티마 II 내부 맵 생성기:
 * - 로드 브리티시 성 (1990 A.D.)
 * - 호텔 캘리포니아 (능력치 훈련 지배인 + 신탁 오라클)
 * - 시대별/행성별 마을 (상점 + 주점)
 * - 행성 X 안토스 사제의 성소 (안토스의 반지 수여)
 * - 섀도우가드 성 (여마법사 미낙스 최종 보스전!)
 */

export const U2_INT_TILES = {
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
  ENILNO_PEDESTAL: 14,
};

function createGrid(w, h, fill = U2_INT_TILES.GRASS) {
  return { w, h, tiles: new Uint8Array(w * h).fill(fill) };
}

function setRect(g, x0, y0, x1, y1, val) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (x >= 0 && y >= 0 && x < g.w && y < g.h) g.tiles[y * g.w + x] = val;
    }
  }
}

function setWallBox(g, x0, y0, x1, y1, wall = U2_INT_TILES.WALL, floor = U2_INT_TILES.FLOOR) {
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

export function buildU2CastleBritish(loc) {
  const g = createGrid(23, 19, U2_INT_TILES.GRASS);
  setRect(g, 1, 1, 21, 17, U2_INT_TILES.WATER);
  setRect(g, 3, 2, 19, 15, U2_INT_TILES.FLOOR);
  setRect(g, 10, 15, 12, 18, U2_INT_TILES.WOOD);
  setWallBox(g, 3, 2, 19, 15, U2_INT_TILES.WALL, U2_INT_TILES.FLOOR);
  g.tiles[15 * g.w + 11] = U2_INT_TILES.DOOR_OPEN;
  setRect(g, 9, 4, 13, 6, U2_INT_TILES.WOOD);
  g.tiles[4 * g.w + 11] = U2_INT_TILES.THRONE;

  return {
    id: loc.id,
    kind: 'castle_british',
    nameKo: loc.nameKo,
    nameEn: loc.nameEn,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 11, y: 17 },
    npcs: [
      { id: 'lb', role: 'u2_lord_british', nameKo: '로드 브리티시', nameEn: 'Lord British', sprite: 'king', x: 11, y: 5, hp: 500, hostile: false },
      { id: 'oracle', role: 'u2_oracle', nameKo: '시간의 현자', nameEn: 'Time Oracle', sprite: 'antos', x: 7, y: 8, hp: 100, hostile: false },
      { id: 'guard1', role: 'guard', nameKo: '근위병', nameEn: 'Royal Guard', sprite: 'guard', x: 9, y: 13, hp: 95, atk: 24, def: 14, hostile: false },
      { id: 'guard2', role: 'guard', nameKo: '근위병', nameEn: 'Royal Guard', sprite: 'guard', x: 13, y: 13, hp: 95, atk: 24, def: 14, hostile: false },
    ],
  };
}

export function buildHotelCalifornia(loc) {
  const g = createGrid(21, 17, U2_INT_TILES.GRASS);
  setWallBox(g, 2, 2, 18, 14, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[14 * g.w + 10] = U2_INT_TILES.DOOR_OPEN;
  setRect(g, 7, 5, 13, 5, U2_INT_TILES.COUNTER);
  g.tiles[4 * g.w + 4] = U2_INT_TILES.CHEST;

  return {
    id: loc.id,
    kind: 'hotel',
    nameKo: loc.nameKo,
    nameEn: loc.nameEn,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 10, y: 15 },
    npcs: [
      { id: 'clerk', role: 'u2_hotel_clerk', nameKo: '호텔 캘리포니아 지배인', nameEn: 'Hotel California Clerk', sprite: 'clerk', x: 10, y: 4, hp: 120, hostile: false },
      { id: 'oracle_h', role: 'u2_oracle', nameKo: '신비한 투숙객 (오라클)', nameEn: 'Mysterious Guest (Oracle)', sprite: 'antos', x: 15, y: 9, hp: 100, hostile: false },
    ],
  };
}

export function buildU2Town(loc) {
  const g = createGrid(25, 21, U2_INT_TILES.GRASS);
  setWallBox(g, 1, 1, 23, 19, U2_INT_TILES.WALL, U2_INT_TILES.GRASS);
  g.tiles[19 * g.w + 12] = U2_INT_TILES.DOOR_OPEN;
  setRect(g, 11, 3, 13, 18, U2_INT_TILES.FLOOR);
  setRect(g, 3, 10, 21, 11, U2_INT_TILES.FLOOR);

  // 4개 상점 + 주점
  setWallBox(g, 3, 3, 9, 8, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[8 * g.w + 6] = U2_INT_TILES.DOOR_CLOSED;
  setRect(g, 4, 5, 8, 5, U2_INT_TILES.COUNTER);

  setWallBox(g, 15, 3, 21, 8, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[8 * g.w + 18] = U2_INT_TILES.DOOR_CLOSED;
  setRect(g, 16, 5, 20, 5, U2_INT_TILES.COUNTER);

  setWallBox(g, 3, 13, 9, 17, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[13 * g.w + 6] = U2_INT_TILES.DOOR_CLOSED;
  setRect(g, 4, 15, 8, 15, U2_INT_TILES.COUNTER);

  setWallBox(g, 15, 13, 21, 17, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[13 * g.w + 18] = U2_INT_TILES.DOOR_CLOSED;
  setRect(g, 16, 15, 20, 15, U2_INT_TILES.COUNTER);

  setWallBox(g, 10, 2, 14, 5, U2_INT_TILES.WALL, U2_INT_TILES.WOOD);
  g.tiles[5 * g.w + 12] = U2_INT_TILES.DOOR_CLOSED;

  return {
    id: loc.id,
    kind: 'town',
    tech: loc.tech || 1,
    nameKo: loc.nameKo,
    nameEn: loc.nameEn,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 12, y: 18 },
    npcs: [
      { id: 'shop_w', role: 'u2_shop_weapon', nameKo: '무기 상인', nameEn: 'Weapon Merchant', sprite: 'merchant', x: 6, y: 4, hp: 80, hostile: false },
      { id: 'shop_a', role: 'u2_shop_armor', nameKo: '방어구 상인', nameEn: 'Armor Smith', sprite: 'merchant', x: 18, y: 4, hp: 80, hostile: false },
      { id: 'shop_g', role: 'u2_shop_supply', nameKo: '식량·트리리튬 보급상', nameEn: 'Supplies & Tri-Lithium', sprite: 'merchant', x: 6, y: 16, hp: 80, hostile: false },
      { id: 'shop_m', role: 'u2_shop_magic', nameKo: '마법·비행·로켓 상인', nameEn: 'Magic & Transport', sprite: 'clerk', x: 18, y: 16, hp: 80, hostile: false },
      { id: 'pub', role: 'u2_pub', nameKo: '주점 주인', nameEn: 'Barkeep', sprite: 'barkeep', x: 12, y: 3, hp: 80, hostile: false },
      { id: 'guard', role: 'guard', nameKo: '경비병', nameEn: 'Town Guard', sprite: 'guard', x: 10, y: 12, hp: 95, atk: 24, def: 14, hostile: false, roam: true },
    ],
  };
}

export function buildAntosSanctuary(loc) {
  const g = createGrid(19, 17, U2_INT_TILES.FLOOR);
  setWallBox(g, 1, 1, 17, 15, U2_INT_TILES.WALL, U2_INT_TILES.FLOOR);
  g.tiles[15 * g.w + 9] = U2_INT_TILES.DOOR_OPEN;
  setRect(g, 7, 3, 11, 5, U2_INT_TILES.WOOD);
  g.tiles[3 * g.w + 9] = U2_INT_TILES.THRONE;

  return {
    id: loc.id,
    kind: 'antos_sanctuary',
    nameKo: loc.nameKo,
    nameEn: loc.nameEn,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 9, y: 15 },
    npcs: [
      { id: 'father_antos', role: 'u2_father_antos', nameKo: '안토스 사제', nameEn: 'Father Antos', sprite: 'antos', x: 9, y: 4, hp: 500, hostile: false },
    ],
  };
}

export function buildShadowguardCastle(loc) {
  const g = createGrid(21, 19, U2_INT_TILES.WALL);
  setWallBox(g, 1, 1, 19, 17, U2_INT_TILES.WALL, U2_INT_TILES.FLOOR);

  // 암흑 역장 방벽 & 기둥
  setRect(g, 4, 7, 8, 7, U2_INT_TILES.FORCEFIELD);
  setRect(g, 12, 7, 16, 7, U2_INT_TILES.FORCEFIELD);
  g.tiles[3 * g.w + 10] = U2_INT_TILES.THRONE;

  return {
    id: loc.id,
    kind: 'minax',
    nameKo: loc.nameKo,
    nameEn: loc.nameEn,
    width: g.w,
    height: g.h,
    tiles: g.tiles,
    entryPos: { x: 10, y: 15 },
    npcs: [
      {
        id: 'minax',
        role: 'minax',
        monsterId: 'minax',
        nameKo: '여마법사 미낙스',
        nameEn: 'Minax the Enchantress',
        sprite: 'minax',
        x: 10,
        y: 4,
        hp: 420,
        maxHp: 420,
        atk: 48,
        def: 18,
        range: 4,
        xp: 2000,
        gold: 0,
        hostile: true,
      },
      {
        id: 'sg_demon_1',
        role: 'demon',
        monsterId: 'daemon',
        nameKo: '섀도우 악마',
        nameEn: 'Shadow Daemon',
        sprite: 'demon',
        x: 6,
        y: 10,
        hp: 130,
        maxHp: 130,
        atk: 28,
        def: 12,
        range: 3,
        xp: 160,
        gold: 120,
        hostile: true,
      },
      {
        id: 'sg_demon_2',
        role: 'demon',
        monsterId: 'daemon',
        nameKo: '섀도우 악마',
        nameEn: 'Shadow Daemon',
        sprite: 'demon',
        x: 14,
        y: 10,
        hp: 130,
        maxHp: 130,
        atk: 28,
        def: 12,
        range: 3,
        xp: 160,
        gold: 120,
        hostile: true,
      },
    ],
  };
}
