import { U2_MONSTERS } from './definitions.js';

/**
 * 울티마 II 던전(지하 하강) & 마법사의 탑(지상 상승) 생성기 (각 층 15x15)
 * - 판게아 [태고의 탑] 4층 최상단에 전설의 신검 에닐노(Enilno) 제단 배치!
 */

export const U2_DNG_W = 15;
export const U2_DNG_H = 15;

export const U2_DNG_TILES = {
  FLOOR: 0,
  WALL: 1,
  DOOR: 2,
  SECRET_WALL: 3,
  LADDER_UP: 4,
  LADDER_DOWN: 5,
  CHEST: 6,
  COFFIN: 7,
  ENILNO_PEDESTAL: 8,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateU2DungeonFloor(dungeonId, baseSeed, depth, { isTower = false, hasEnilno = false } = {}) {
  const maxDepth = isTower ? 4 : 6;
  const rng = mulberry32(baseSeed + depth * 359);
  const tiles = new Uint8Array(U2_DNG_W * U2_DNG_H).fill(U2_DNG_TILES.WALL);

  const visited = new Set();
  function carve(cx, cy) {
    visited.add(`${cx},${cy}`);
    tiles[cy * U2_DNG_W + cx] = U2_DNG_TILES.FLOOR;
    const dirs = [[0, -2], [2, 0], [0, 2], [-2, 0]];
    for (let i = dirs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < U2_DNG_W - 1 && ny < U2_DNG_H - 1 && !visited.has(`${nx},${ny}`)) {
        tiles[(cy + dy / 2) * U2_DNG_W + (cx + dx / 2)] = U2_DNG_TILES.FLOOR;
        carve(nx, ny);
      }
    }
  }
  carve(1, 1);

  for (let y = 2; y < U2_DNG_H - 2; y++) {
    for (let x = 2; x < U2_DNG_W - 2; x++) {
      if (tiles[y * U2_DNG_W + x] === U2_DNG_TILES.WALL) {
        const horiz = tiles[y * U2_DNG_W + (x - 1)] === U2_DNG_TILES.FLOOR && tiles[y * U2_DNG_W + (x + 1)] === U2_DNG_TILES.FLOOR;
        const vert = tiles[(y - 1) * U2_DNG_W + x] === U2_DNG_TILES.FLOOR && tiles[(y + 1) * U2_DNG_W + x] === U2_DNG_TILES.FLOOR;
        if ((horiz || vert) && rng() < 0.24) {
          const r = rng();
          tiles[y * U2_DNG_W + x] = r < 0.5 ? U2_DNG_TILES.FLOOR : r < 0.82 ? U2_DNG_TILES.DOOR : U2_DNG_TILES.SECRET_WALL;
        }
      }
    }
  }

  // 탑(Tower): 1층 입구에서 위로 상승 (LADDER_DOWN = 돌아가기, LADDER_UP = 다음 위층)
  // 던전(Dungeon): 지하 1층 입구에서 아래로 하강 (LADDER_UP = 돌아가기, LADDER_DOWN = 다음 아래층)
  const entryPos = { x: 1, y: 1 };
  const nextPos = depth < maxDepth ? { x: U2_DNG_W - 2, y: U2_DNG_H - 2 } : null;

  if (isTower) {
    tiles[entryPos.y * U2_DNG_W + entryPos.x] = U2_DNG_TILES.LADDER_DOWN;
    if (nextPos) tiles[nextPos.y * U2_DNG_W + nextPos.x] = U2_DNG_TILES.LADDER_UP;
  } else {
    tiles[entryPos.y * U2_DNG_W + entryPos.x] = U2_DNG_TILES.LADDER_UP;
    if (nextPos) tiles[nextPos.y * U2_DNG_W + nextPos.x] = U2_DNG_TILES.LADDER_DOWN;
  }

  // 판게아 태고의 탑 최상층(4층)에 신검 에닐노 제단 배치!
  if (hasEnilno && depth === maxDepth) {
    const px = U2_DNG_W - 2;
    const py = U2_DNG_H - 2;
    tiles[py * U2_DNG_W + px] = U2_DNG_TILES.ENILNO_PEDESTAL;
  }

  const floorCells = [];
  for (let y = 1; y < U2_DNG_H - 1; y++) {
    for (let x = 1; x < U2_DNG_W - 1; x++) {
      if (tiles[y * U2_DNG_W + x] === U2_DNG_TILES.FLOOR && (x > 2 || y > 2)) {
        floorCells.push({ x, y });
      }
    }
  }

  for (let i = 0; i < 3 && floorCells.length > 4; i++) {
    const cell = floorCells.splice(Math.floor(rng() * floorCells.length), 1)[0];
    tiles[cell.y * U2_DNG_W + cell.x] = U2_DNG_TILES.CHEST;
  }

  const pool = depth >= 4
    ? ['orc', 'mutant', 'daemon', 'balron']
    : depth >= 2
      ? ['goblin', 'skeleton', 'orc', 'gremlin']
      : ['thief', 'goblin', 'skeleton'];

  const enemies = [];
  const count = Math.min(6, 3 + Math.floor(depth * 0.6));
  for (let i = 0; i < count && floorCells.length > 0; i++) {
    const cell = floorCells.splice(Math.floor(rng() * floorCells.length), 1)[0];
    const mId = pool[Math.floor(rng() * pool.length)];
    const def = U2_MONSTERS[mId];
    enemies.push({
      uid: `u2d_${dungeonId}_${depth}_${i}`,
      monsterId: mId,
      x: cell.x,
      y: cell.y,
      hp: def.hp + depth * 6,
      maxHp: def.hp + depth * 6,
      atk: def.atk + depth * 2,
      def: def.def + Math.floor(depth * 0.5),
      xp: def.xp + depth * 10,
      gold: def.gold + depth * 12,
      range: def.range || 1,
      sprite: def.sprite,
    });
  }

  return {
    dungeonId,
    isTower,
    depth,
    maxDepth,
    width: U2_DNG_W,
    height: U2_DNG_H,
    tiles,
    explored: new Uint8Array(U2_DNG_W * U2_DNG_H),
    upPos: isTower ? nextPos : entryPos,
    downPos: isTower ? entryPos : nextPos,
    entryPos,
    nextPos,
    enemies,
  };
}
