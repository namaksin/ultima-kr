import { DNG_TILES } from '../games/ultima1/data/dungeongen.js';

/**
 * 울티마 V 스타일 텍스처 1인칭 3D 던전 렌더러 + 우상단 실시간 오토맵
 * - 거리별 석조 벽돌 명암(Depth Shading) + 횃불 일렁임
 * - 정면/측면 문, 사다리(상/하), 보물상자, 고대 관, 몬스터 스프라이트 빌보드
 */

const DIRS = [
  { dx: 0, dy: -1, label: '북(N)' },
  { dx: 1, dy: 0, label: '동(E)' },
  { dx: 0, dy: 1, label: '남(S)' },
  { dx: -1, dy: 0, label: '서(W)' },
];

function isSolid(tile) {
  return tile === DNG_TILES.WALL || tile === DNG_TILES.SECRET_WALL;
}

export function renderDungeon3D(ctx, engine, sprites, nowMs) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const d = engine.state.dungeon;
  const floor = d.floors[d.depth];
  const hasTorch = engine.state.hero.torchTurns > 0;
  const flicker = hasTorch ? Math.sin(nowMs / 115) * 0.04 : 0;

  // 천장 & 바닥 그라데이션 (깊이감)
  const ceilGrad = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  ceilGrad.addColorStop(0, hasTorch ? '#262120' : '#12151f');
  ceilGrad.addColorStop(1, '#07090e');
  ctx.fillStyle = ceilGrad;
  ctx.fillRect(0, 0, w, h * 0.5);

  const floorGrad = ctx.createLinearGradient(0, h * 0.5, 0, h);
  floorGrad.addColorStop(0, '#090b12');
  floorGrad.addColorStop(1, hasTorch ? '#3a3028' : '#1b2030');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, h * 0.5, w, h * 0.5);

  const fwd = DIRS[d.facing];
  const left = DIRS[(d.facing + 3) % 4];
  const right = DIRS[(d.facing + 1) % 4];

  const maxDepth = hasTorch ? 4 : 2;

  // 깊이별 투영 사각형 (0 = 화면 끝, 4 = 먼 복도 끝)
  const box = (depth) => {
    const scale = [1.0, 0.72, 0.5, 0.34, 0.22, 0.14][depth] || 0.12;
    const bw = w * scale;
    const bh = h * scale;
    return {
      x: (w - bw) / 2,
      y: (h - bh) / 2,
      w: bw,
      h: bh,
    };
  };

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= floor.width || y >= floor.height) return DNG_TILES.WALL;
    return floor.tiles[y * floor.width + x];
  }

  function shadeColor(depth, isSide) {
    const base = Math.max(0.18, (hasTorch ? 0.92 : 0.55) - depth * 0.19 + flicker);
    const sideMul = isSide ? 0.8 : 1.0;
    const f = Math.min(1, Math.max(0.12, base * sideMul));
    const r = Math.round((hasTorch ? 132 : 92) * f);
    const g = Math.round((hasTorch ? 120 : 104) * f);
    const b = Math.round((hasTorch ? 114 : 132) * f);
    return `rgb(${r},${g},${b})`;
  }

  function drawBrickLines(x, y, rw, rh, rows, cols) {
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.45)';
    ctx.lineWidth = 1;
    for (let r = 1; r < rows; r++) {
      const yy = y + (rh / rows) * r;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + rw, yy);
      ctx.stroke();
    }
    for (let c = 1; c < cols; c++) {
      const xx = x + (rw / cols) * c;
      ctx.beginPath();
      ctx.moveTo(xx, y);
      ctx.lineTo(xx, y + rh);
      ctx.stroke();
    }
  }

  // 원거리 → 근거리 화가 알고리즘(Painter's Algorithm)으로 복도 렌더링
  for (let dist = maxDepth; dist >= 0; dist--) {
    const cx = d.x + fwd.dx * dist;
    const cy = d.y + fwd.dy * dist;

    const near = box(dist);
    const far = box(dist + 1);

    const tileCenter = tileAt(cx, cy);
    const tileLeft = tileAt(cx + left.dx, cy + left.dy);
    const tileRight = tileAt(cx + right.dx, cy + right.dy);

    // 좌측 벽
    if (isSolid(tileLeft) || tileLeft === DNG_TILES.DOOR) {
      ctx.fillStyle = shadeColor(dist, true);
      ctx.beginPath();
      ctx.moveTo(near.x, near.y);
      ctx.lineTo(far.x, far.y);
      ctx.lineTo(far.x, far.y + far.h);
      ctx.lineTo(near.x, near.y + near.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (tileLeft === DNG_TILES.DOOR) {
        ctx.fillStyle = '#6b4528';
        const dx0 = near.x + (far.x - near.x) * 0.25;
        const dx1 = near.x + (far.x - near.x) * 0.75;
        const dyTop0 = near.y + (far.y - near.y) * 0.25 + near.h * 0.16;
        const dyTop1 = near.y + (far.y - near.y) * 0.75 + far.h * 0.16;
        const dyBot0 = near.y + near.h - (near.y + near.h - (far.y + far.h)) * 0.25;
        const dyBot1 = near.y + near.h - (near.y + near.h - (far.y + far.h)) * 0.75;
        ctx.beginPath();
        ctx.moveTo(dx0, dyTop0);
        ctx.lineTo(dx1, dyTop1);
        ctx.lineTo(dx1, dyBot1);
        ctx.lineTo(dx0, dyBot0);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 우측 벽
    if (isSolid(tileRight) || tileRight === DNG_TILES.DOOR) {
      ctx.fillStyle = shadeColor(dist, true);
      ctx.beginPath();
      ctx.moveTo(near.x + near.w, near.y);
      ctx.lineTo(far.x + far.w, far.y);
      ctx.lineTo(far.x + far.w, far.y + far.h);
      ctx.lineTo(near.x + near.w, near.y + near.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 정면 오브젝트 (사다리/상자/관/에닐노 제단)
    if (dist >= 1 && !isSolid(tileCenter)) {
      const objSize = far.h * 0.52;
      const ox = w / 2 - objSize / 2;
      if (tileCenter === DNG_TILES.CHEST || tileCenter === DNG_TILES.COFFIN) {
        const sp = sprites[tileCenter === DNG_TILES.CHEST ? 'chest' : 'coffin'];
        if (sp) ctx.drawImage(sp, ox, far.y + far.h - objSize * 0.9, objSize, objSize);
      } else if (tileCenter === 8) {
        const sp = sprites.enilno_pedestal;
        if (sp) ctx.drawImage(sp, ox, far.y + far.h - objSize * 1.15, objSize, objSize * 1.15);
      } else if (tileCenter === DNG_TILES.LADDER_UP) {
        const sp = sprites.ladder_up;
        if (sp) ctx.drawImage(sp, ox, far.y + 4, objSize, far.h - 8);
      } else if (tileCenter === DNG_TILES.LADDER_DOWN) {
        const sp = sprites.ladder_down;
        if (sp) ctx.drawImage(sp, ox, far.y + far.h - objSize * 0.75, objSize, objSize * 0.75);
      }
    }

    // 정면 몬스터 빌보드
    if (dist >= 1 && !isSolid(tileCenter)) {
      const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === cx && e.y === cy);
      if (enemy) {
        const sp = sprites[enemy.sprite] || sprites.goblin;
        const size = far.h * 0.78;
        const bob = Math.sin(nowMs / 240 + dist) * 3;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sp, w / 2 - size / 2, far.y + far.h - size + bob, size, size);
      }
    }

    // 정면 벽 / 정면 문 (현재 칸 바로 앞 벽면)
    const nextTile = tileAt(cx + fwd.dx, cy + fwd.dy);
    if (isSolid(nextTile) || nextTile === DNG_TILES.DOOR) {
      ctx.fillStyle = shadeColor(dist + 0.3, false);
      ctx.fillRect(far.x, far.y, far.w, far.h);
      drawBrickLines(far.x, far.y, far.w, far.h, 5, 4);
      ctx.strokeStyle = '#10131a';
      ctx.lineWidth = 2;
      ctx.strokeRect(far.x, far.y, far.w, far.h);

      if (nextTile === DNG_TILES.DOOR) {
        const dw = far.w * 0.42;
        const dh = far.h * 0.74;
        const dx = far.x + (far.w - dw) / 2;
        const dy = far.y + far.h - dh;
        ctx.fillStyle = '#734a2b';
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeStyle = '#2b1a0e';
        ctx.lineWidth = 2;
        ctx.strokeRect(dx, dy, dw, dh);
        ctx.fillStyle = '#e5b84b';
        ctx.fillRect(dx + dw * 0.78, dy + dh * 0.5, Math.max(3, dw * 0.08), Math.max(3, dw * 0.08));
      }
    }
  }

  // 발밑 사다리 표시 배지
  const curTile = tileAt(d.x, d.y);
  if (curTile === DNG_TILES.LADDER_UP || curTile === DNG_TILES.LADDER_DOWN) {
    ctx.fillStyle = 'rgba(13, 17, 26, 0.85)';
    ctx.fillRect(w / 2 - 110, h - 32, 220, 24);
    ctx.strokeStyle = '#c9a252';
    ctx.strokeRect(w / 2 - 110, h - 32, 220, 24);
    ctx.fillStyle = '#ffdf78';
    ctx.font = '12px Galmuri11, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      curTile === DNG_TILES.LADDER_UP ? '▲ 올라가는 사다리 ([K] / [Enter])' : '▼ 내려가는 사다리 ([D] / [Enter])',
      w / 2,
      h - 16
    );
  }

  // 좌상단 나침반 & 깊이 정보
  ctx.fillStyle = 'rgba(11, 14, 22, 0.82)';
  ctx.fillRect(8, 8, 134, 42);
  ctx.strokeStyle = '#735c2e';
  ctx.lineWidth = 1;
  ctx.strokeRect(8, 8, 134, 42);
  ctx.fillStyle = '#f2d99b';
  ctx.font = '12px Galmuri11, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${d.isTower ? `지상 ${d.depth}층` : `지하 ${d.depth}층`} · ${DIRS[d.facing].label}`, 16, 25);
  ctx.fillStyle = '#9db0cf';
  ctx.fillText(d.isTower ? `탑 탐색 (${d.depth}/${floor.maxDepth || 4}F)` : `전과 회복 +${d.killsThisRun * 18}HP`, 16, 42);

  // 우상단 실시간 오토맵 (U5 리마스터 핵심 QoL!)
  drawDungeonAutomap(ctx, d, floor, w - 104, 8, 96);
}

function drawDungeonAutomap(ctx, d, floor, x0, y0, size) {
  ctx.fillStyle = 'rgba(9, 12, 20, 0.88)';
  ctx.fillRect(x0 - 2, y0 - 2, size + 4, size + 4);
  ctx.strokeStyle = '#735c2e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0 - 2, y0 - 2, size + 4, size + 4);

  const cell = size / floor.width;
  for (let y = 0; y < floor.height; y++) {
    for (let x = 0; x < floor.width; x++) {
      if (!floor.explored[y * floor.width + x]) continue;
      const t = floor.tiles[y * floor.width + x];
      if (t === DNG_TILES.WALL || t === DNG_TILES.SECRET_WALL) ctx.fillStyle = '#47536e';
      else if (t === DNG_TILES.LADDER_UP) ctx.fillStyle = '#6feaff';
      else if (t === DNG_TILES.LADDER_DOWN) ctx.fillStyle = '#e5b84b';
      else if (t === DNG_TILES.DOOR) ctx.fillStyle = '#a8764c';
      else if (t === DNG_TILES.CHEST || t === DNG_TILES.COFFIN) ctx.fillStyle = '#ffdf78';
      else ctx.fillStyle = '#1b2233';
      ctx.fillRect(x0 + x * cell, y0 + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  // 몬스터 점
  for (const e of floor.enemies) {
    if (e.hp > 0 && floor.explored[e.y * floor.width + e.x]) {
      ctx.fillStyle = '#ff5757';
      ctx.fillRect(x0 + e.x * cell + 1, y0 + e.y * cell + 1, Math.max(2, cell - 2), Math.max(2, cell - 2));
    }
  }

  // 플레이어 위치 & 시선 방향
  const px = x0 + (d.x + 0.5) * cell;
  const py = y0 + (d.y + 0.5) * cell;
  ctx.fillStyle = '#7dff9e';
  ctx.fillRect(px - 2, py - 2, 4, 4);
  const f = DIRS[d.facing];
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + f.dx * 5, py + f.dy * 5);
  ctx.stroke();
}
