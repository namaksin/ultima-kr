import { WORLD_W, WORLD_H } from '../games/ultima1/data/worldgen.js';

/**
 * 2D 타일맵 + Ultima V 실시간 시야(LOS) + 동적 횃불 광원 + VFX 렌더러
 * 울티마 1 & 울티마 2 (5개 시대 + 9개 행성 + 마을/성/던전/탑) 공용 지원
 * 논리 뷰포트: 15 x 11 타일 × 32px = 480 x 352 (16x16 스프라이트의 정확한 2배 정수 스케일)
 */

export const VIEW_COLS = 15;
export const VIEW_ROWS = 11;
export const TILE_PX = 32;

const DEFAULT_OW_KEYS = [
  'deep_water',
  'shallow_water',
  'grass',
  'forest',
  'hills',
  'mountain',
  'swamp',
  'road',
  'castle',
  'town',
  'dungeon',
  'landmark',
  'time_machine',
];

const DEFAULT_INT_KEYS = [
  'grass',
  'wall',
  'floor',
  'wood',
  'door_closed',
  'door_locked',
  'door_open',
  'bars',
  'counter',
  'throne',
  'shallow_water',
  'forcefield',
  'gem_immortality',
  'chest',
  'enilno_pedestal',
];

const DNG_TILE_KEYS = [
  'floor',
  'wall',
  'door_closed',
  'wall', // secret_wall looks like wall until searched
  'ladder_up',
  'ladder_down',
  'chest',
  'coffin',
  'enilno_pedestal',
];

export function renderViewport2D(ctx, engine, sprites, nowMs) {
  const state = engine.state;
  const visible = engine.visibleSet;
  const animFrame = Math.floor(nowMs / 480) % 2;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, VIEW_COLS * TILE_PX, VIEW_ROWS * TILE_PX);

  const pos = engine.getPlayerPos();
  const halfX = Math.floor(VIEW_COLS / 2);
  const halfY = Math.floor(VIEW_ROWS / 2);
  const camX = pos.x - halfX;
  const camY = pos.y - halfY;

  const mode = state.mode;
  const owKeys = engine.overworldTileKeys || DEFAULT_OW_KEYS;
  const intKeys = engine.interiorTileKeys || DEFAULT_INT_KEYS;

  // 현재 오버월드 맵 정보 (울티마 1은 단일 world, 울티마 2는 현재 시대/행성 맵 반환)
  const owMap = engine.getCurrentOverworldMap ? engine.getCurrentOverworldMap() : {
    width: WORLD_W,
    height: WORLD_H,
    tiles: engine.world.tiles,
    explored: state.overworld?.explored,
    oobTile: 'deep_water',
  };

  for (let sy = 0; sy < VIEW_ROWS; sy++) {
    for (let sx = 0; sx < VIEW_COLS; sx++) {
      const wx = camX + sx;
      const wy = camY + sy;
      const px = sx * TILE_PX;
      const py = sy * TILE_PX;

      let spriteKey = null;
      let isExplored = false;
      const isVisible = visible.has(`${wx},${wy}`);

      if (mode === 'overworld') {
        if (wx < 0 || wy < 0 || wx >= owMap.width || wy >= owMap.height) {
          const oob = owMap.oobTile || 'deep_water';
          spriteKey = oob === 'deep_water' || oob === 'shallow_water' ? `${oob}_${animFrame}` : oob;
        } else {
          const t = owMap.tiles[wy * owMap.width + wx];
          let base = owKeys[t] || 'grass';
          if (base === 'deep_water' || base === 'shallow_water') base = `${base}_${animFrame}`;
          spriteKey = base;
          isExplored = owMap.explored ? Boolean(owMap.explored[wy * owMap.width + wx]) : true;
        }
      } else if (mode === 'interior' || mode === 'mondain' || mode === 'minax') {
        const map = state.interior;
        if (wx < 0 || wy < 0 || wx >= map.width || wy >= map.height) {
          spriteKey = mode === 'mondain' || mode === 'minax' ? 'wall' : 'grass';
        } else {
          const t = map.tiles[wy * map.width + wx];
          let base = intKeys[t] || 'floor';
          if (base === 'shallow_water') base = `shallow_water_${animFrame}`;
          spriteKey = base;
          isExplored = true;
        }
      } else if (mode === 'dungeon') {
        const floor = state.dungeon.floors[state.dungeon.depth];
        if (wx < 0 || wy < 0 || wx >= floor.width || wy >= floor.height) {
          spriteKey = 'wall';
        } else {
          const t = floor.tiles[wy * floor.width + wx];
          spriteKey = DNG_TILE_KEYS[t] || 'floor';
          isExplored = Boolean(floor.explored[wy * floor.width + wx]);
        }
      }

      if (!isVisible && !isExplored) continue;

      const img = sprites[spriteKey];
      if (img) {
        ctx.drawImage(img, px, py, TILE_PX, TILE_PX);
      }

      if (!isVisible) {
        ctx.fillStyle = mode === 'dungeon' ? 'rgba(6, 8, 14, 0.72)' : 'rgba(8, 11, 20, 0.56)';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
      }
    }
  }

  // 엔티티 렌더링 (가시 영역 내부만 표시)
  const bob = animFrame === 1 ? -1 : 0;

  if (mode === 'overworld') {
    const enemies = state.overworld.enemies || [];
    for (const e of enemies) {
      if (!visible.has(`${e.x},${e.y}`)) continue;
      const sx = e.x - camX;
      const sy = e.y - camY;
      if (sx < 0 || sy < 0 || sx >= VIEW_COLS || sy >= VIEW_ROWS) continue;
      const sp = sprites[e.sprite] || sprites.orc;
      ctx.drawImage(sp, sx * TILE_PX, sy * TILE_PX + bob, TILE_PX, TILE_PX);
      drawHpMiniBar(ctx, sx * TILE_PX, sy * TILE_PX, e.hp, e.maxHp);
    }
  } else if (mode === 'interior' || mode === 'mondain' || mode === 'minax') {
    for (const npc of state.interior.npcs) {
      if (npc.hp <= 0 || !visible.has(`${npc.x},${npc.y}`)) continue;
      const sx = npc.x - camX;
      const sy = npc.y - camY;
      if (sx < 0 || sy < 0 || sx >= VIEW_COLS || sy >= VIEW_ROWS) continue;
      const sp = sprites[npc.sprite] || sprites.merchant;
      ctx.drawImage(sp, sx * TILE_PX, sy * TILE_PX + bob, TILE_PX, TILE_PX);
      if (npc.hostile) drawHpMiniBar(ctx, sx * TILE_PX, sy * TILE_PX, npc.hp, npc.maxHp || 100);
    }
  } else if (mode === 'dungeon') {
    const floor = state.dungeon.floors[state.dungeon.depth];
    for (const e of floor.enemies) {
      if (e.hp <= 0 || !visible.has(`${e.x},${e.y}`)) continue;
      const sx = e.x - camX;
      const sy = e.y - camY;
      if (sx < 0 || sy < 0 || sx >= VIEW_COLS || sy >= VIEW_ROWS) continue;
      const sp = sprites[e.sprite] || sprites.goblin;
      ctx.drawImage(sp, sx * TILE_PX, sy * TILE_PX + bob, TILE_PX, TILE_PX);
      drawHpMiniBar(ctx, sx * TILE_PX, sy * TILE_PX, e.hp, e.maxHp);
    }
  }

  // 플레이어 렌더링
  const heroSpriteKey = mode === 'overworld' && state.hero.vehicleId !== 'foot' ? state.hero.vehicleId : 'hero';
  const heroSprite = sprites[heroSpriteKey] || sprites.hero;
  ctx.drawImage(heroSprite, halfX * TILE_PX, halfY * TILE_PX + bob, TILE_PX, TILE_PX);

  // 따뜻한 횃불 동적 광원
  if (mode === 'dungeon' || mode === 'mondain' || mode === 'minax' || state.hero.torchTurns > 0) {
    const flicker = Math.sin(nowMs / 130) * 6;
    const cx = (halfX + 0.5) * TILE_PX;
    const cy = (halfY + 0.5) * TILE_PX;
    const rad = (state.hero.torchTurns > 0 ? 170 : 110) + flicker;
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, rad);
    grad.addColorStop(0, mode === 'minax' ? 'rgba(210, 120, 255, 0.16)' : 'rgba(255, 195, 98, 0.16)');
    grad.addColorStop(0.55, 'rgba(255, 160, 66, 0.05)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_COLS * TILE_PX, VIEW_ROWS * TILE_PX);
  }

  // Look 커서
  if (state.pendingAction?.type === 'look') {
    const lx = (state.pendingAction.cx - camX) * TILE_PX;
    const ly = (state.pendingAction.cy - camY) * TILE_PX;
    ctx.strokeStyle = '#ffdf78';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx + 1, ly + 1, TILE_PX - 2, TILE_PX - 2);
  }

  // VFX
  engine.vfx = engine.vfx.filter((v) => nowMs - v.bornAt < v.duration);
  for (const v of engine.vfx) {
    const progress = (nowMs - v.bornAt) / v.duration;
    const sx = (v.x - camX) * TILE_PX;
    const sy = (v.y - camY) * TILE_PX;
    if (v.kind === 'slash') {
      ctx.strokeStyle = v.color || '#ffdf78';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy + 5);
      ctx.lineTo(sx + TILE_PX - 5, sy + TILE_PX - 5);
      ctx.moveTo(sx + TILE_PX - 5, sy + 5);
      ctx.lineTo(sx + 5, sy + TILE_PX - 5);
      ctx.stroke();
    } else if (v.kind === 'floatText') {
      ctx.font = 'bold 14px Galmuri11, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText(v.text, sx + TILE_PX / 2 + 1, sy + 6 - progress * 16 + 1);
      ctx.fillStyle = v.color || '#ff7b6b';
      ctx.fillText(v.text, sx + TILE_PX / 2, sy + 6 - progress * 16);
    }
  }
}

function drawHpMiniBar(ctx, px, py, hp, maxHp) {
  if (!maxHp || hp >= maxHp) return;
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(px + 2, py + TILE_PX - 5, TILE_PX - 4, 4);
  ctx.fillStyle = pct > 0.4 ? '#e05a5a' : '#ff2e2e';
  ctx.fillRect(px + 3, py + TILE_PX - 4, Math.round((TILE_PX - 6) * pct), 2);
}

export function screenToWorldTile(engine, canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const relX = ((clientX - rect.left) / rect.width) * canvas.width;
  const relY = ((clientY - rect.top) / rect.height) * canvas.height;
  const sx = Math.floor(relX / TILE_PX);
  const sy = Math.floor(relY / TILE_PX);
  const pos = engine.getPlayerPos();
  return {
    x: pos.x - Math.floor(VIEW_COLS / 2) + sx,
    y: pos.y - Math.floor(VIEW_ROWS / 2) + sy,
  };
}
