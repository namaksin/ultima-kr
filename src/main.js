import { I18n } from './core/i18n.js';
import { InputManager } from './core/input.js';
import { AudioEngine } from './audio/synth.js';
import { loadFromSlot, saveToSlot } from './core/save.js';
import { KO } from './games/ultima1/locales/ko.js';
import { EN } from './games/ultima1/locales/en.js';
import { RACES, CLASSES } from './games/ultima1/data/definitions.js';
import { Ultima1Engine } from './games/ultima1/engine.js';
import { buildSpriteAtlas } from './renderer/sprites.js';
import { renderViewport2D, screenToWorldTile } from './renderer/viewport2d.js';
import { renderDungeon3D } from './renderer/dungeon3d.js';
import { renderSpace } from './renderer/space.js';
import { HudController } from './ui/hud.js';

const i18n = new I18n({ ko: KO, en: EN }, 'ko');
const audio = new AudioEngine();
const sprites = buildSpriteAtlas();

let hud = null;
const engine = new Ultima1Engine({
  i18n,
  audio,
  onStateChange: (state) => {
    hud?.updateHud(state);
    if (state && state.turn > 0 && state.turn % 25 === 0) {
      saveToSlot('autosave', engine.serialize());
    }
  },
  onOpenModal: (type, arg) => hud?.openModal(type, arg),
  onVictory: () => {
    saveToSlot('autosave', engine.serialize());
    hud?.openModal('victory');
  },
});

hud = new HudController({
  engine,
  i18n,
  onCommand: (cmd) => engine.handleAction({ type: 'command', command: cmd }),
  onLoadedSave: (data, slotName) => {
    enterGameView();
    engine.deserialize(data);
    engine._log(i18n.t('log.loaded', { slot: slotName }), 'good');
    engine._emit();
  },
});

// ==================== Input Wiring ====================

new InputManager({
  onAction: (action) => {
    if (hud.isModalOpen()) {
      if (action.type === 'cancel') hud.closeModal();
      return;
    }
    if (!engine.state) return;
    engine.handleAction(action);
  },
  onInputModeChange: (device) => {
    const el = document.getElementById('input-indicator');
    if (el) {
      el.textContent = device === 'gamepad' ? '🎮 게임패드' : '⌨ 키보드/마우스';
    }
  },
});

// ==================== Top Header Controls ====================

document.getElementById('btn-lang').addEventListener('click', () => {
  const lang = i18n.toggleLang();
  document.getElementById('header-title').textContent = i18n.t('app.title');
  document.getElementById('btn-lang').textContent = lang === 'ko' ? '한글 / EN' : 'EN / 한글';
  if (engine.state) engine._emit();
});

document.getElementById('btn-audio').addEventListener('click', () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-audio').textContent = muted ? '🔇 음소거' : '🔊 소리 켜짐';
});

document.getElementById('btn-help').addEventListener('click', () => hud.openModal('help'));
document.getElementById('btn-save-top').addEventListener('click', () => hud.openModal('save'));
document.getElementById('btn-dungeon-mode').addEventListener('click', () => {
  engine.handleAction({ type: 'command', command: 'toggle_dungeon_view' });
});

// ==================== Title Screen ====================

function refreshTitleButtons() {
  const auto = loadFromSlot('autosave');
  const contBtn = document.getElementById('btn-continue-game');
  contBtn.disabled = !auto;
  if (auto?.summary) {
    contBtn.textContent = `↻ 이어하기 (${auto.summary.name} Lv.${auto.summary.level})`;
  }
}

document.getElementById('btn-new-game').addEventListener('click', () => {
  audio.unlock();
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('charcreate-screen').classList.remove('hidden');
  renderCharCreate();
});

document.getElementById('btn-continue-game').addEventListener('click', () => {
  const auto = loadFromSlot('autosave');
  if (!auto?.data) return;
  audio.unlock();
  enterGameView();
  engine.deserialize(auto.data);
  engine._log(i18n.t('log.loaded', { slot: '자동저장' }), 'good');
  engine._emit();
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
  const used = Object.values(ccState.allocated).reduce((a, b) => a + b, 0);
  return 30 - used;
}

function renderCharCreate() {
  const racesEl = document.getElementById('cc-races');
  racesEl.innerHTML = '';
  for (const r of RACES) {
    const btn = document.createElement('button');
    btn.className = `choice-card${ccState.raceId === r.id ? ' selected' : ''}`;
    btn.innerHTML = `<div class="choice-name">${i18n.t(`race.${r.id}`)}</div><div class="choice-desc">${i18n.t(`race.${r.id}.desc`)}</div>`;
    btn.onclick = () => {
      ccState.raceId = r.id;
      renderCharCreate();
    };
    racesEl.appendChild(btn);
  }

  const classesEl = document.getElementById('cc-classes');
  classesEl.innerHTML = '';
  for (const c of CLASSES) {
    const btn = document.createElement('button');
    btn.className = `choice-card${ccState.classId === c.id ? ' selected' : ''}`;
    btn.innerHTML = `<div class="choice-name">${i18n.t(`class.${c.id}`)}</div><div class="choice-desc">${i18n.t(`class.${c.id}.desc`)}</div>`;
    btn.onclick = () => {
      ccState.classId = c.id;
      ccState.allocated = { ...c.preset };
      renderCharCreate();
    };
    classesEl.appendChild(btn);
  }

  document.getElementById('cc-points-left').textContent = String(pointsRemaining());

  const race = RACES.find((r) => r.id === ccState.raceId);
  const cls = CLASSES.find((c) => c.id === ccState.classId);
  const hints = {
    str: '근접 피해',
    agi: '명중·회피',
    sta: '초기 체력',
    cha: '상점 할인',
    wis: '기도 회복',
    int: '마법 위력',
  };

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
    b.onclick = () => {
      const k = b.dataset.dec;
      if (ccState.allocated[k] > 0) {
        ccState.allocated[k]--;
        renderCharCreate();
      }
    };
  });
  statsEl.querySelectorAll('[data-inc]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.inc;
      if (pointsRemaining() > 0 && ccState.allocated[k] < 20) {
        ccState.allocated[k]++;
        renderCharCreate();
      }
    };
  });

  document.getElementById('cc-summary').innerHTML =
    `시작 장비: <strong>${i18n.t(`weapon.${cls.startWeapon}`)}</strong> · <strong>${i18n.t(`armor.${cls.startArmor}`)}</strong> · 금화 120G · 식량 200 · 횃불 6개`;
}

document.getElementById('btn-cc-preset').addEventListener('click', () => {
  const cls = CLASSES.find((c) => c.id === ccState.classId);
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
  engine.newGame({
    name,
    raceId: ccState.raceId,
    classId: ccState.classId,
    allocated: { ...ccState.allocated },
  });
  saveToSlot('autosave', engine.serialize());
});

function enterGameView() {
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('charcreate-screen').classList.add('hidden');
  document.getElementById('game-screen').classList.remove('hidden');
  document.getElementById('action-bar').classList.remove('hidden');
  document.getElementById('btn-save-top').classList.remove('hidden');
}

// ==================== Canvas Interaction & Render Loop ====================

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

canvas.addEventListener('click', (e) => {
  if (!engine.state || hud.isModalOpen()) return;
  const tile = screenToWorldTile(engine, canvas, e.clientX, e.clientY);
  engine.handleCanvasClick(tile.x, tile.y);
});

function frame(nowMs) {
  if (engine.state) {
    const mode = engine.state.mode;
    if (mode === 'space') {
      renderSpace(ctx, engine, nowMs);
    } else if (mode === 'dungeon' && engine.state.dungeon.viewMode === '3d') {
      renderDungeon3D(ctx, engine, sprites, nowMs);
    } else {
      renderViewport2D(ctx, engine, sprites, nowMs);
    }
  }
  requestAnimationFrame(frame);
}

refreshTitleButtons();
requestAnimationFrame(frame);
