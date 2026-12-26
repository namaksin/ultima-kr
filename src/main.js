import { I18n } from './core/i18n.js';
import { InputManager } from './core/input.js';
import { AudioEngine } from './audio/synth.js';
import { loadFromSlot, saveToSlot } from './core/save.js';
import { KO as U1_KO } from './games/ultima1/locales/ko.js';
import { EN as U1_EN } from './games/ultima1/locales/en.js';
import { RACES as U1_RACES, CLASSES as U1_CLASSES } from './games/ultima1/data/definitions.js';
import { Ultima1Engine } from './games/ultima1/engine.js';
import { U2_KO } from './games/ultima2/locales/ko.js';
import { U2_EN } from './games/ultima2/locales/en.js';
import { U2_RACES, U2_CLASSES } from './games/ultima2/data/definitions.js';
import { Ultima2Engine } from './games/ultima2/engine.js';
import { buildSpriteAtlas } from './renderer/sprites.js';
import { renderViewport2D, screenToWorldTile } from './renderer/viewport2d.js';
import { renderDungeon3D } from './renderer/dungeon3d.js';
import { renderSpace } from './renderer/space.js';
import { renderUltima2Space } from './renderer/space_u2.js';
import { HudController } from './ui/hud.js';

const audio = new AudioEngine();
const sprites = buildSpriteAtlas();

const i18nMap = {
  ultima1: new I18n({ ko: U1_KO, en: U1_EN }, 'ko'),
  ultima2: new I18n({ ko: U2_KO, en: U2_EN }, 'ko'),
};

let activeGameId = 'ultima1';
let hud = null;

function createCallbacks(gameId) {
  return {
    onStateChange: (state) => {
      if (activeGameId !== gameId) return;
      hud?.updateHud(state);
      if (state && state.turn > 0 && state.turn % 25 === 0) {
        saveToSlot('autosave', engines[gameId].serialize(), gameId);
      }
    },
    onOpenModal: (type, arg) => {
      if (activeGameId === gameId) hud?.openModal(type, arg);
    },
    onVictory: () => {
      if (activeGameId !== gameId) return;
      saveToSlot('autosave', engines[gameId].serialize(), gameId);
      hud?.openModal('victory');
    },
  };
}

const engines = {
  ultima1: new Ultima1Engine({ i18n: i18nMap.ultima1, audio, ...createCallbacks('ultima1') }),
  ultima2: new Ultima2Engine({ i18n: i18nMap.ultima2, audio, ...createCallbacks('ultima2') }),
};

const getEngine = () => engines[activeGameId];
const getI18n = () => i18nMap[activeGameId];

hud = new HudController({
  getEngine,
  getI18n,
  getGameId: () => activeGameId,
  onCommand: (cmd) => getEngine().handleAction({ type: 'command', command: cmd }),
  onLoadedSave: (data, slotName) => {
    enterGameView();
    getEngine().deserialize(data);
    getEngine()._log(getI18n().t('log.loaded', { slot: slotName }), 'good');
    getEngine()._emit();
  },
});

// ==================== Input Wiring ====================

new InputManager({
  onAction: (action) => {
    if (hud.isModalOpen()) {
      if (action.type === 'cancel') hud.closeModal();
      return;
    }
    if (!getEngine().state) return;
    getEngine().handleAction(action);
  },
  onInputModeChange: (device) => {
    const el = document.getElementById('input-indicator');
    if (el) el.textContent = device === 'gamepad' ? '🎮 게임패드' : '⌨ 키보드/마우스';
  },
});

// ==================== Series Selector & Title Screen ====================

const GAME_META = {
  ultima1: {
    heading: '울티마 1 : 제1의 암흑기',
    subtitle: '소사리아를 지배하려는 악의 마법사 몬데인을 막아라.<br />울티마 V 기준 인터페이스 · 깔끔한 모던 픽셀 그래픽 · 완전 한글판',
    features: [
      '⚔ 4대륙 · 8왕국 · 16던전',
      '🚀 우주전 & 스페이스 에이스',
      '⏳ 4색 보석 · 타임머신 · 몬데인 결전',
      '🎮 키보드(U5 A-Z) · 마우스 · 게임패드',
    ],
  },
  ultima2: {
    heading: '울티마 2 : 여마법사의 복수',
    subtitle: '시간을 찢어버린 여마법사 미낙스를 막기 위해 5개 지구 시대와 태양계를 여행하라.<br />울티마 V 기준 인터페이스 · 시간문 · 태양계 10행성 · 신검 에닐노',
    features: [
      '⏳ 5개 지구 시대 (1990 · 2112 · 1423 B.C. · 판게아 · 전설)',
      '🪐 우주 로켓 & 태양계 10행성 (행성 X 안토스 사제)',
      '🏨 호텔 캘리포니아 · 태고의 탑 · 신검 에닐노',
      '🧙 5종족(퍼지 포함) · 섀도우가드 성 미낙스 최종전',
    ],
  },
};

function selectSeriesGame(gameId) {
  activeGameId = gameId;
  document.querySelectorAll('.series-tab[data-game]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.game === gameId);
  });
  const meta = GAME_META[gameId];
  document.getElementById('header-title').textContent = getI18n().t('app.title');
  document.getElementById('title-heading').textContent = meta.heading;
  document.getElementById('title-subtitle').innerHTML = meta.subtitle;
  document.getElementById('title-features').innerHTML = meta.features.map((f) => `<span>${f}</span>`).join('');
  refreshTitleButtons();
}

document.querySelectorAll('.series-tab[data-game]').forEach((btn) => {
  btn.addEventListener('click', () => selectSeriesGame(btn.dataset.game));
});

function refreshTitleButtons() {
  const auto = loadFromSlot('autosave', activeGameId);
  const contBtn = document.getElementById('btn-continue-game');
  contBtn.disabled = !auto;
  contBtn.textContent = auto?.summary
    ? `↻ 이어하기 (${auto.summary.name} Lv.${auto.summary.level})`
    : '↻ 이어하기 (자동저장 없음)';
}

// ==================== Top Header Controls ====================

document.getElementById('btn-back-title').addEventListener('click', () => {
  if (getEngine().state) {
    saveToSlot('autosave', getEngine().serialize(), activeGameId);
  }
  audio.stopBgm();
  document.getElementById('game-screen').classList.add('hidden');
  document.getElementById('action-bar').classList.add('hidden');
  document.getElementById('btn-save-top').classList.add('hidden');
  document.getElementById('btn-back-title').classList.add('hidden');
  document.getElementById('btn-dungeon-mode').classList.add('hidden');
  document.getElementById('title-screen').classList.remove('hidden');
  refreshTitleButtons();
});

document.getElementById('btn-lang').addEventListener('click', () => {
  const nextLang = getI18n().lang === 'ko' ? 'en' : 'ko';
  i18nMap.ultima1.setLang(nextLang);
  i18nMap.ultima2.setLang(nextLang);
  document.getElementById('header-title').textContent = getI18n().t('app.title');
  document.getElementById('btn-lang').textContent = nextLang === 'ko' ? '한글 / EN' : 'EN / 한글';
  if (getEngine().state) getEngine()._emit();
});

document.getElementById('btn-audio').addEventListener('click', () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-audio').textContent = muted ? '🔇 음소거' : '🔊 소리 켜짐';
});

document.getElementById('btn-help').addEventListener('click', () => hud.openModal('help'));
document.getElementById('btn-save-top').addEventListener('click', () => hud.openModal('save'));
document.getElementById('btn-dungeon-mode').addEventListener('click', () => {
  getEngine().handleAction({ type: 'command', command: 'toggle_dungeon_view' });
});

// ==================== Title Buttons ====================

document.getElementById('btn-new-game').addEventListener('click', () => {
  audio.unlock();
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('charcreate-screen').classList.remove('hidden');
  ccState.raceId = 'human';
  ccState.classId = 'fighter';
  const clsList = activeGameId === 'ultima2' ? U2_CLASSES : U1_CLASSES;
  ccState.allocated = { ...clsList[0].preset };
  renderCharCreate();
});

document.getElementById('btn-continue-game').addEventListener('click', () => {
  const auto = loadFromSlot('autosave', activeGameId);
  if (!auto?.data) return;
  audio.unlock();
  enterGameView();
  getEngine().deserialize(auto.data);
  getEngine()._log(getI18n().t('log.loaded', { slot: '자동저장' }), 'good');
  getEngine()._emit();
});

document.getElementById('btn-load-menu').addEventListener('click', () => {
  audio.unlock();
  hud.openModal('save');
});

document.getElementById('btn-cc-back').addEventListener('click', () => {
  document.getElementById('charcreate-screen').classList.add('hidden');
  document.getElementById('title-screen').classList.remove('hidden');
  refreshTitleButtons();
});

// ==================== Character Creation ====================

const ccState = {
  raceId: 'human',
  classId: 'fighter',
  allocated: { str: 10, agi: 8, sta: 8, cha: 2, wis: 1, int: 1 },
};

function pointsRemaining() {
  return 30 - Object.values(ccState.allocated).reduce((a, b) => a + b, 0);
}

function renderCharCreate() {
  const isU2 = activeGameId === 'ultima2';
  const races = isU2 ? U2_RACES : U1_RACES;
  const classes = isU2 ? U2_CLASSES : U1_CLASSES;
  const i18n = getI18n();

  const racesEl = document.getElementById('cc-races');
  racesEl.innerHTML = '';
  for (const r of races) {
    const btn = document.createElement('button');
    btn.className = `choice-card${ccState.raceId === r.id ? ' selected' : ''}`;
    btn.innerHTML = `<div class="choice-name">${i18n.t(`race.${r.id}`)}</div><div class="choice-desc">${i18n.t(`race.${r.id}.desc`)}</div>`;
    btn.onclick = () => { ccState.raceId = r.id; renderCharCreate(); };
    racesEl.appendChild(btn);
  }

  const classesEl = document.getElementById('cc-classes');
  classesEl.innerHTML = '';
  for (const c of classes) {
    const btn = document.createElement('button');
    btn.className = `choice-card${ccState.classId === c.id ? ' selected' : ''}`;
    btn.innerHTML = `<div class="choice-name">${i18n.t(`class.${c.id}`)}</div><div class="choice-desc">${i18n.t(`class.${c.id}.desc`)}</div>`;
    btn.onclick = () => { ccState.classId = c.id; ccState.allocated = { ...c.preset }; renderCharCreate(); };
    classesEl.appendChild(btn);
  }

  document.getElementById('cc-points-left').textContent = String(pointsRemaining());

  const race = races.find((r) => r.id === ccState.raceId) || races[0];
  const cls = classes.find((c) => c.id === ccState.classId) || classes[0];
  const hints = { str: '근접 피해', agi: '명중·회피', sta: '초기 체력', cha: '상점 할인', wis: '기도/치유', int: '마법 위력' };

  const statsEl = document.getElementById('cc-stats');
  statsEl.innerHTML = '';
  for (const key of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) {
    const total = Math.max(5, 10 + ccState.allocated[key] + (race.bonus[key] || 0) + (cls.bonus[key] || 0));
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `
      <span>${i18n.t(`stat.${key}`)}</span>
      <span class="stat-hint">${hints[key]}</span>
      <button class="u5-btn small" data-dec="${key}">-</button>
      <span class="stat-val">${total}</span>
      <button class="u5-btn small" data-inc="${key}">+</button>`;
    statsEl.appendChild(row);
  }

  statsEl.querySelectorAll('[data-dec]').forEach((b) => {
    b.onclick = () => { const k = b.dataset.dec; if (ccState.allocated[k] > 0) { ccState.allocated[k]--; renderCharCreate(); } };
  });
  statsEl.querySelectorAll('[data-inc]').forEach((b) => {
    b.onclick = () => { const k = b.dataset.inc; if (pointsRemaining() > 0 && ccState.allocated[k] < 20) { ccState.allocated[k]++; renderCharCreate(); } };
  });

  document.getElementById('cc-summary').innerHTML = isU2
    ? `시작 장비: <strong>${i18n.t(`weapon.${cls.startWeapon}`)}</strong> · <strong>${i18n.t(`armor.${cls.startArmor}`)}</strong> · 금화 160G · 트리리튬 3개 · 1990년 지구 출발`
    : `시작 장비: <strong>${i18n.t(`weapon.${cls.startWeapon}`)}</strong> · <strong>${i18n.t(`armor.${cls.startArmor}`)}</strong> · 금화 120G · 식량 200 · 횃불 6개`;

  document.getElementById('btn-cc-start').textContent = isU2 ? '⏳ 1990년 지구로 출발하기 (울티마 II)' : '⚔ 소사리아로 출발하기 (울티마 I)';
}

document.getElementById('btn-cc-preset').addEventListener('click', () => {
  const classes = activeGameId === 'ultima2' ? U2_CLASSES : U1_CLASSES;
  const cls = classes.find((c) => c.id === ccState.classId) || classes[0];
  ccState.allocated = { ...cls.preset };
  renderCharCreate();
});

document.getElementById('btn-cc-reset').addEventListener('click', () => {
  ccState.allocated = { str: 0, agi: 0, sta: 0, cha: 0, wis: 0, int: 0 };
  renderCharCreate();
});

document.getElementById('btn-cc-start').addEventListener('click', () => {
  const name = document.getElementById('cc-name').value.trim() || '아바타';
  audio.unlock();
  enterGameView();
  getEngine().newGame({
    name,
    raceId: ccState.raceId,
    classId: ccState.classId,
    allocated: { ...ccState.allocated },
  });
  saveToSlot('autosave', getEngine().serialize(), activeGameId);
});

function enterGameView() {
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('charcreate-screen').classList.add('hidden');
  document.getElementById('game-screen').classList.remove('hidden');
  document.getElementById('action-bar').classList.remove('hidden');
  document.getElementById('btn-save-top').classList.remove('hidden');
  document.getElementById('btn-back-title').classList.remove('hidden');
}

// ==================== Canvas Interaction & Render Loop ====================

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

canvas.addEventListener('click', (e) => {
  const eng = getEngine();
  if (!eng.state || hud.isModalOpen()) return;
  const tile = screenToWorldTile(eng, canvas, e.clientX, e.clientY);
  eng.handleCanvasClick(tile.x, tile.y);
});

function frame(nowMs) {
  const eng = getEngine();
  if (eng.state) {
    const mode = eng.state.mode;
    if (mode === 'space') {
      if (activeGameId === 'ultima2') renderUltima2Space(ctx, eng, nowMs);
      else renderSpace(ctx, eng, nowMs);
    } else if (mode === 'dungeon' && eng.state.dungeon.viewMode === '3d') {
      renderDungeon3D(ctx, eng, sprites, nowMs);
    } else {
      renderViewport2D(ctx, eng, sprites, nowMs);
    }
  }
  requestAnimationFrame(frame);
}

selectSeriesGame('ultima1');
requestAnimationFrame(frame);
