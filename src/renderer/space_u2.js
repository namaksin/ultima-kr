import { PLANETS } from '../games/ultima2/data/definitions.js';

/**
 * 울티마 II 태양계 항법 & 하이퍼스페이스(H) 렌더러
 * 태양 + 수성~명왕성 + 전설의 행성 X 궤도 시각화 및 로켓 착륙 계기판
 */

export function renderUltima2Space(ctx, engine, nowMs) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sp = engine.state.space;
  const hero = engine.state.hero;
  const selected = PLANETS[sp.selectedIdx] || PLANETS[0];

  // 심우주 배경 & 별빛
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 70; i++) {
    const sx = (i * 89 + 17) % w;
    const sy = (i * 59 + 11) % (h - 70);
    const tw = Math.sin(nowMs / 450 + i) > 0.2 ? 1 : 0.45;
    ctx.fillStyle = `rgba(195, 220, 255, ${tw})`;
    ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }

  // 태양 (좌측 중심)
  const sunX = 48;
  const sunY = (h - 76) / 2 + 12;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 44);
  sunGrad.addColorStop(0, '#fff7c2');
  sunGrad.addColorStop(0.45, '#ffbe42');
  sunGrad.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  // 10개 행성 궤도 및 행성 아이콘 (좌→우 선형/호 궤도)
  PLANETS.forEach((p, idx) => {
    const px = 94 + idx * 38;
    const wobble = Math.sin(nowMs / (900 + idx * 140) + idx * 1.4) * 34;
    const py = sunY + wobble;

    // 궤도 아크
    ctx.strokeStyle = idx === sp.selectedIdx ? 'rgba(230, 190, 106, 0.45)' : 'rgba(84, 114, 170, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sunX, sunY, px - sunX, -0.75, 0.75);
    ctx.stroke();

    // 행성 본체
    const r = p.id === 'jupiter' ? 11 : p.id === 'saturn' ? 10 : p.id === 'planet_x' ? 9 : 7;
    if (p.id === 'saturn') {
      ctx.strokeStyle = '#d9c08c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, 16, 4, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    // 선택된 행성 하이라이트 링 + 로켓 마커
    if (idx === sp.selectedIdx) {
      ctx.strokeStyle = '#ffdf78';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, r + 6, 0, Math.PI * 2);
      ctx.stroke();

      // 로켓 삼각형
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(px, py - r - 18);
      ctx.lineTo(px + 5, py - r - 9);
      ctx.lineTo(px - 5, py - r - 9);
      ctx.closePath();
      ctx.fill();
    }

    // 좌표 번호 및 짧은 라벨
    ctx.fillStyle = idx === sp.selectedIdx ? '#ffdf78' : '#8d9cb8';
    ctx.font = '10px Galmuri11, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(idx), px, py + r + 13);
  });

  // 상단 텔레메트리
  ctx.fillStyle = '#e6be6a';
  ctx.font = 'bold 13px Galmuri11, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('태양계 하이퍼스페이스 항법 장치 (ULTIMA II SOLAR NAV)', w / 2, 22);

  // 하단 로켓 콕핏 계기판
  ctx.fillStyle = '#151b29';
  ctx.fillRect(0, h - 76, w, 76);
  ctx.strokeStyle = '#c9a252';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, h - 76, w - 2, 75);

  const isKo = engine.i18n.lang === 'ko';
  const planetTitle = isKo ? selected.nameKo : selected.nameEn;
  const planetDesc = isKo ? selected.descKo : selected.descEn;
  const armorOk = hero.armorId === 'power_armor' || selected.id === 'earth';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6dfa5';
  ctx.font = 'bold 13px Galmuri11, monospace';
  ctx.fillText(`목표 행성 [${sp.selectedIdx}]: ${planetTitle}`, 14, h - 52);

  ctx.fillStyle = '#a8b8d4';
  ctx.font = '11.5px Galmuri11, monospace';
  ctx.fillText(planetDesc, 14, h - 33);

  ctx.fillStyle = armorOk ? '#7ee39b' : '#f2be63';
  ctx.fillText(
    `트리리튬 연료: ${hero.trilithium}   |   방호복: ${armorOk ? '착륙 안전' : '파워 아머 권장'}   |   [←→] 행성 선택 · [U/Enter] 착륙`,
    14,
    h - 13
  );
}
