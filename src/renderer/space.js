/**
 * 리마스터 우주전(SPC) 렌더러
 * - 구역 모드(9x9 하이퍼점프 섹터 레이더, 우주정거장, 적 편대)
 * - 1인칭 콕핏 슈팅 모드(다층 별빛, 셰이딩된 적 전투기, 조준선, 듀얼 레이저, 폭발 파티클)
 */

export function renderSpace(ctx, engine, nowMs) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sp = engine.state.space;

  // 우주 배경 + 별빛
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 65; i++) {
    const sx = ((i * 97 + Math.floor(nowMs / (35 + (i % 4) * 18))) % w + w) % w;
    const sy = (i * 53) % h;
    ctx.fillStyle = i % 5 === 0 ? '#9cc8ff' : i % 3 === 0 ? '#e8e4d5' : '#586685';
    ctx.fillRect(sx, sy, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1);
  }

  if (sp.submode === 'sector') {
    renderSectorMap(ctx, sp, engine.state.hero, w, h, nowMs);
  } else {
    renderCockpitCombat(ctx, sp, engine.state.hero, w, h, nowMs);
  }
}

function renderSectorMap(ctx, sp, hero, w, h, nowMs) {
  const gridSize = 252;
  const cell = gridSize / 9;
  const x0 = Math.floor((w - gridSize) / 2);
  const y0 = 52;

  ctx.fillStyle = 'rgba(12, 18, 32, 0.85)';
  ctx.fillRect(x0 - 8, y0 - 8, gridSize + 16, gridSize + 16);
  ctx.strokeStyle = '#735c2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 - 8, y0 - 8, gridSize + 16, gridSize + 16);

  // 격자
  ctx.strokeStyle = 'rgba(84, 128, 196, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 9; i++) {
    ctx.beginPath();
    ctx.moveTo(x0 + i * cell, y0);
    ctx.lineTo(x0 + i * cell, y0 + gridSize);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, y0 + i * cell);
    ctx.lineTo(x0 + gridSize, y0 + i * cell);
    ctx.stroke();
  }

  // 우주정거장 (녹색 십자)
  for (const p of sp.starports) {
    const cx = x0 + (p.x + 0.5) * cell;
    const cy = y0 + (p.y + 0.5) * cell;
    ctx.fillStyle = '#53e084';
    ctx.fillRect(cx - 6, cy - 2, 12, 4);
    ctx.fillRect(cx - 2, cy - 6, 4, 12);
  }

  // 적 편대 (붉은 펄스)
  const pulse = 0.65 + 0.35 * Math.sin(nowMs / 200);
  for (const sq of sp.squadrons) {
    if (sq.count <= 0) continue;
    const cx = x0 + (sq.x + 0.5) * cell;
    const cy = y0 + (sq.y + 0.5) * cell;
    ctx.fillStyle = `rgba(255, 86, 86, ${pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 플레이어 셔틀
  const px = x0 + (sp.sx + 0.5) * cell;
  const py = y0 + (sp.sy + 0.5) * cell;
  ctx.strokeStyle = '#ffdf78';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py - 8);
  ctx.lineTo(px + 7, py + 7);
  ctx.lineTo(px - 7, py + 7);
  ctx.closePath();
  ctx.stroke();

  // 상단/하단 텔레메트리
  ctx.fillStyle = '#e6be6a';
  ctx.font = 'bold 13px Galmuri11, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('소사리아 궤도 섹터 지도 (HYPERJUMP RADAR)', w / 2, 26);

  ctx.fillStyle = '#a7bad6';
  ctx.font = '12px Galmuri11, monospace';
  ctx.fillText(
    `연료: ${sp.fuel}%   |   선체: ${sp.hull}/${sp.maxHull}   |   격추: ${hero.spaceKills}/20 ${hero.spaceAce ? '★스페이스 에이스' : ''}`,
    w / 2,
    h - 18
  );
}

function renderCockpitCombat(ctx, sp, hero, w, h, nowMs) {
  const c = sp.combat;
  const cx = w / 2;
  const cy = h / 2 - 12;

  // 피격 시 붉은 쉴드 플래시
  if (nowMs - c.shieldFlash < 180) {
    ctx.fillStyle = 'rgba(255, 50, 50, 0.25)';
    ctx.fillRect(0, 0, w, h);
  }

  // 적 우주 전투기 렌더링 (픽셀 TIE/Viper 스타일)
  for (const e of c.enemies) {
    const ex = cx + e.x * (w * 0.42);
    const ey = cy + e.y * (h * 0.38);
    const scale = 28;
    // 날개
    ctx.fillStyle = '#6c7a96';
    ctx.fillRect(ex - scale, ey - scale * 0.55, 6, scale * 1.1);
    ctx.fillRect(ex + scale - 6, ey - scale * 0.55, 6, scale * 1.1);
    // 연결 축
    ctx.fillStyle = '#9aa8c4';
    ctx.fillRect(ex - scale + 6, ey - 3, (scale - 6) * 2, 6);
    // 중앙 콕핏 구
    ctx.fillStyle = '#2d3548';
    ctx.beginPath();
    ctx.arc(ex, ey, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5959';
    ctx.fillRect(ex - 4, ey - 3, 8, 6);
  }

  // 폭발 이펙트
  c.explosions = c.explosions.filter((ex) => nowMs - ex.bornAt < 450);
  for (const exp of c.explosions) {
    const p = (nowMs - exp.bornAt) / 450;
    const ex = cx + exp.x * (w * 0.42);
    const ey = cy + exp.y * (h * 0.38);
    ctx.strokeStyle = `rgba(255, 210, 90, ${1 - p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, 8 + p * 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 조준선 (Reticle)
  const rx = cx + c.reticleX * (w * 0.42);
  const ry = cy + c.reticleY * (h * 0.38);
  ctx.strokeStyle = '#6ef7a2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rx, ry, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx - 22, ry);
  ctx.lineTo(rx - 8, ry);
  ctx.moveTo(rx + 8, ry);
  ctx.lineTo(rx + 22, ry);
  ctx.moveTo(rx, ry - 22);
  ctx.lineTo(rx, ry - 8);
  ctx.moveTo(rx, ry + 8);
  ctx.lineTo(rx, ry + 22);
  ctx.stroke();

  // 듀얼 레이저 발사 광선
  if (nowMs - c.laserFlash < 140) {
    ctx.strokeStyle = '#7ef3ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, h - 42);
    ctx.lineTo(rx, ry);
    ctx.moveTo(w - 42, h - 42);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }

  // 콕핏 계기판 프레임 (황동/스틸 울티마 리마스터 톤)
  ctx.fillStyle = '#181e2c';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 54);
  ctx.lineTo(100, h - 72);
  ctx.lineTo(w - 100, h - 72);
  ctx.lineTo(w, h - 54);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9a252';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f2d99b';
  ctx.font = '12px Galmuri11, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `선체: ${sp.hull}%  |  남은 적기: ${c.enemies.length}  |  누적 격추: ${hero.spaceKills}/20  |  [F]/[Space] 레이저`,
    w / 2,
    h - 28
  );
}
