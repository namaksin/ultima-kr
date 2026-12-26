import { MONSTERS } from './definitions.js';

/**
 * 결정론적 10층 던전 생성기 (각 층 15 x 15 그리드)
 * - 사다리 상/하, 문, 비밀문, 보물상자, 깊이별 몬스터 및 4색 보석 퀘스트 몬스터 배치
 */

export const DNG_W = 15;
export const DNG_H = 15;

export const DNG_TILES = {
  FLOOR: 0,
  WALL: 1,
  DOOR: 2,
  SECRET_WALL: 3,
  LADDER_UP: 4,
  LADDER_DOWN: 5,
  CHEST: 6,
  COFFIN: 7,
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

export function generateDungeonFloor(dungeonId, baseSeed, depth) {
  const rng = mulberry32(baseSeed + depth * 313);
  const tiles = new Uint8Array(DNG_W * DNG_H).fill(DNG_TILES.WALL);

  // 미로 + 방 조각(Recursive backtracker on odd coordinates)
  const visited = new Set();
  function carve(cx, cy) {
    visited.add(`${cx},${cy}`);
    tiles[cy * DNG_W + cx] = DNG_TILES.FLOOR;
    const dirs = [
      [0, -2],
      [2, 0],
      [0, 2],
      [-2, 0],
    ];
    for (let i = dirs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < DNG_W - 1 && ny < DNG_H - 1 && !visited.has(`${nx},${ny}`)) {
        tiles[(cy + dy / 2) * DNG_W + (cx + dx / 2)] = DNG_TILES.FLOOR;
        carve(nx, ny);
      }
    }
  }
  carve(1, 1);

  // 추가 루프 통로 및 문/비밀문 생성 (울티마 1~5 던전의 순환 구조)
  for (let y = 2; y < DNG_H - 2; y++) {
    for (let x = 2; x < DNG_W - 2; x++) {
      if (tiles[y * DNG_W + x] === DNG_TILES.WALL) {
        const horiz = tiles[y * DNG_W + (x - 1)] === DNG_TILES.FLOOR && tiles[y * DNG_W + (x + 1)] === DNG_TILES.FLOOR;
        const vert = tiles[(y - 1) * DNG_W + x] === DNG_TILES.FLOOR && tiles[(y + 1) * DNG_W + x] === DNG_TILES.FLOOR;
        if ((horiz || vert) && rng() < 0.22) {
          const r = rng();
          if (r < 0.45) tiles[y * DNG_W + x] = DNG_TILES.FLOOR;
          else if (r < 0.8) tiles[y * DNG_W + x] = DNG_TILES.DOOR;
          else tiles[y * DNG_W + x] = DNG_TILES.SECRET_WALL;
        }
      }
    }
  }

  // 올라가는 사다리(항상 1,1) & 내려가는 사다리(최대 10층)
  const upPos = { x: 1, y: 1 };
  tiles[upPos.y * DNG_W + upPos.x] = DNG_TILES.LADDER_UP;

  let downPos = null;
  if (depth < 10) {
    downPos = { x: DNG_W - 2, y: DNG_H - 2 };
    tiles[downPos.y * DNG_W + downPos.x] = DNG_TILES.LADDER_DOWN;
  }

  // 보물상자 & 관 배치
  const floorCells = [];
  for (let y = 1; y < DNG_H - 1; y++) {
    for (let x = 1; x < DNG_W - 1; x++) {
      if (tiles[y * DNG_W + x] === DNG_TILES.FLOOR && (x !== 1 || y !== 1) && (!downPos || x !== downPos.x || y !== downPos.y)) {
        floorCells.push({ x, y });
      }
    }
  }

  for (let i = 0; i < 3 && floorCells.length > 5; i++) {
    const pickIdx = Math.floor(rng() * floorCells.length);
    const cell = floorCells.splice(pickIdx, 1)[0];
    tiles[cell.y * DNG_W + cell.x] = rng() < 0.65 ? DNG_TILES.CHEST : DNG_TILES.COFFIN;
  }

  // 깊이별 몬스터 스폰 (4색 보석 퀘스트 몬스터 보장)
  const pool = Object.values(MONSTERS).filter(
    (m) => !m.water && !m.boss && !m.dropsKey && m.id !== 'guard' && m.minDepth >= 1 && m.minDepth <= depth
  );

  const enemies = [];
  const spawnCount = Math.min(7, 3 + Math.floor(depth * 0.6));

  // 깊이별 퀘스트 대상 몬스터 1체 확정 배치
  const guaranteedByDepth = {
    2: 'gelatinous_cube',
    3: 'gelatinous_cube',
    4: 'carrion_creeper',
    5: 'carrion_creeper',
    6: 'lich',
    7: 'lich',
    8: 'balron',
    9: 'balron',
    10: 'balron',
  };
  if (guaranteedByDepth[depth] && floorCells.length > 0) {
    const mDef = MONSTERS[guaranteedByDepth[depth]];
    const idx = Math.floor(rng() * floorCells.length);
    const cell = floorCells.splice(idx, 1)[0];
    enemies.push({
      uid: `${dungeonId}_${depth}_q`,
      monsterId: mDef.id,
      x: cell.x,
      y: cell.y,
      hp: mDef.hp,
      maxHp: mDef.hp,
      atk: mDef.atk,
      def: mDef.def,
      xp: mDef.xp,
      gold: mDef.gold,
      stealsFood: Boolean(mDef.stealsFood),
      range: mDef.range || 1,
      sprite: mDef.sprite,
    });
  }

  for (let i = 0; i < spawnCount && floorCells.length > 0; i++) {
    const cellIdx = Math.floor(rng() * floorCells.length);
    const cell = floorCells.splice(cellIdx, 1)[0];
    if (Math.abs(cell.x - 1) + Math.abs(cell.y - 1) <= 2) continue;
    const mDef = pool[Math.floor(rng() * pool.length)] || MONSTERS.goblin;
    enemies.push({
      uid: `${dungeonId}_${depth}_${i}`,
      monsterId: mDef.id,
      x: cell.x,
      y: cell.y,
      hp: mDef.hp + depth * 4,
      maxHp: mDef.hp + depth * 4,
      atk: mDef.atk + Math.floor(depth * 1.2),
      def: mDef.def + Math.floor(depth * 0.5),
      xp: mDef.xp + depth * 6,
      gold: mDef.gold + depth * 8,
      stealsFood: Boolean(mDef.stealsFood),
      range: mDef.range || 1,
      sprite: mDef.sprite,
    });
  }

  return {
    dungeonId,
    depth,
    width: DNG_W,
    height: DNG_H,
    tiles,
    explored: new Uint8Array(DNG_W * DNG_H),
    upPos,
    downPos,
    enemies,
  };
}
