import {
  WEAPONS,
  ARMORS,
  SPELLS,
  VEHICLES,
  KINGS,
  LANDMARKS,
  getWeaponById,
  getArmorById,
} from '../games/ultima1/data/definitions.js';
import {
  U2_WEAPONS,
  U2_ARMORS,
  U2_SPELLS,
  U2_VEHICLES,
  ERAS,
  PLANETS,
  getU2Weapon,
  getU2Armor,
} from '../games/ultima2/data/definitions.js';
import { WORLD_W, WORLD_H } from '../games/ultima1/data/worldgen.js';
import { DNG_TILES } from '../games/ultima1/data/dungeongen.js';
import { listSaveSlots, saveToSlot, loadFromSlot, deleteSlot, exportSaveJson } from '../core/save.js';

const MODE_ACTIONS_U1 = {
  overworld: [
    ['A', '공격', 'attack'], ['E', '입장', 'enter', true], ['B', '탑승', 'board'], ['X', '하차', 'exit_vehicle'],
    ['F', '포격', 'fire'], ['K', '우주발사', 'klimb'], ['H', '야영', 'hole_up'], ['C', '마법', 'cast'],
    ['L', '조사', 'look'], ['R', '장비', 'ready'], ['Z', '상태/일지', 'ztats'], ['V', '세계지도', 'view'], ['Q', '저장', 'quit_save'],
  ],
  interior: [
    ['T', '대화', 'talk', true], ['A', '공격', 'attack'], ['O', '열기', 'open'], ['J', '자물쇠', 'jimmy'],
    ['G', '줍기', 'get'], ['L', '조사', 'look'], ['C', '마법', 'cast'], ['R', '장비', 'ready'],
    ['Z', '상태/일지', 'ztats'], ['Shift+S', '훔치기', 'steal'], ['Q', '저장', 'quit_save'],
  ],
  mondain: [
    ['A', '공격', 'attack', true], ['C', '마법', 'cast', true], ['R', '장비', 'ready'], ['M', '마법서', 'magic'],
    ['L', '조사', 'look'], ['Z', '상태', 'ztats'],
  ],
  dungeon: [
    ['A', '공격', 'attack', true], ['I', '횃불', 'ignite', true], ['K', '오르기', 'klimb'], ['D', '내려가기', 'descend'],
    ['S', '탐색', 'search'], ['O', '열기', 'open'], ['C', '마법', 'cast'], ['Tab', '3D/2D전환', 'toggle_dungeon_view'],
    ['V', '오토맵', 'view'], ['Z', '상태', 'ztats'],
  ],
  space: [
    ['F', '레이저', 'fire', true], ['H', '하이퍼점프', 'hole_up'], ['U', '소사리아 착륙', 'use', true], ['Z', '상태', 'ztats'],
  ],
};

const MODE_ACTIONS_U2 = {
  overworld: [
    ['A', '공격', 'attack'], ['E', '입장/시간문', 'enter', true], ['B', '탑승', 'board'], ['X', '하차', 'exit_vehicle'],
    ['F', '포격', 'fire'], ['K', '로켓발사', 'klimb', true], ['H', '야영', 'hole_up'], ['C', '마법', 'cast'],
    ['L', '조사', 'look'], ['R', '장비', 'ready'], ['Z', '상태/일지', 'ztats'], ['V', '시대지도', 'view'], ['Q', '저장', 'quit_save'],
  ],
  interior: [
    ['T', '대화', 'talk', true], ['A', '공격', 'attack'], ['O', '열기', 'open'], ['J', '자물쇠', 'jimmy'],
    ['L', '조사', 'look'], ['C', '마법', 'cast'], ['R', '장비', 'ready'], ['Z', '상태/일지', 'ztats'], ['Q', '저장', 'quit_save'],
  ],
  minax: [
    ['A', '에닐노 공격', 'attack', true], ['C', '마법', 'cast', true], ['R', '장비', 'ready'], ['M', '마법서', 'magic'],
    ['L', '조사', 'look'], ['Z', '상태', 'ztats'],
  ],
  dungeon: [
    ['A', '공격', 'attack', true], ['I', '횃불', 'ignite', true], ['K', '오르기', 'klimb'], ['D', '내려가기', 'descend'],
    ['S', '탐색', 'search'], ['G', '줍기', 'get'], ['C', '마법', 'cast'], ['Tab', '3D/2D전환', 'toggle_dungeon_view'],
    ['V', '오토맵', 'view'], ['Z', '상태', 'ztats'],
  ],
  space: [
    ['H', '행성 변경', 'hole_up', true], ['U', '선택 행성 착륙', 'use', true], ['Z', '상태/일지', 'ztats'],
  ],
};

export class HudController {
  constructor({ getEngine, getI18n, getGameId, onCommand, onLoadedSave }) {
    this.getEngine = getEngine;
    this.getI18n = getI18n;
    this.getGameId = getGameId;
    this.onCommand = onCommand;
    this.onLoadedSave = onLoadedSave;
    this.activeModal = null;
    this._bindModalEvents();
  }

  get engine() { return this.getEngine(); }
  get i18n() { return this.getI18n(); }
  get gameId() { return this.getGameId(); }
  get isU2() { return this.gameId === 'ultima2'; }

  _bindModalEvents() {
    const backdrop = document.getElementById('modal-backdrop');
    const closeBtn = document.getElementById('modal-close');
    closeBtn.addEventListener('click', () => this.closeModal());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.closeModal();
    });
  }

  isModalOpen() { return this.activeModal !== null; }

  closeModal() {
    this.activeModal = null;
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  updateHud(state) {
    if (!state) return;
    const h = state.hero;
    const t = (k, p) => this.i18n.t(k, p);

    document.getElementById('vp-location').textContent = state.locationLabel;
    const pos = this.engine.getPlayerPos();
    const coordEl = document.getElementById('vp-coords');
    if (state.mode === 'space') {
      coordEl.textContent = this.isU2
        ? `행성 [${state.space.selectedIdx}]`
        : `구역 (${state.space.sx + 1}, ${state.space.sy + 1})`;
    } else if (state.mode === 'dungeon') {
      const prefix = state.dungeon.isTower ? '' : 'B';
      coordEl.textContent = `${prefix}${state.dungeon.depth}F (${pos.x}, ${pos.y})`;
    } else {
      coordEl.textContent = `X: ${pos.x}, Y: ${pos.y}`;
    }

    const dngBtn = document.getElementById('btn-dungeon-mode');
    if (state.mode === 'dungeon') {
      dngBtn.classList.remove('hidden');
      dngBtn.textContent = state.dungeon.viewMode === '3d' ? '시점: 1인칭 3D' : '시점: 탑다운 2D';
    } else {
      dngBtn.classList.add('hidden');
    }

    const promptEl = document.getElementById('prompt-banner');
    if (state.pendingAction?.prompt) {
      promptEl.textContent = state.pendingAction.prompt;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }

    document.getElementById('hud-hero-name').textContent = h.name;
    document.getElementById('hud-hero-meta').textContent = `Lv.${h.level} ${t(`race.${h.raceId}`)} ${t(`class.${h.classId}`)}`;

    const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.hpCap)) * 100));
    document.getElementById('bar-hp').style.width = `${hpPct}%`;
    document.getElementById('val-hp').textContent = `${h.hp}`;

    const foodPct = Math.max(0, Math.min(100, (h.food / 250) * 100));
    document.getElementById('bar-food').style.width = `${foodPct}%`;
    document.getElementById('val-food').textContent = `${h.food}`;

    document.getElementById('val-gold').textContent = `${h.gold.toLocaleString()} G`;
    document.getElementById('val-xp').textContent = `${h.xp.toLocaleString()}`;
    document.getElementById('val-turn').textContent = `${state.turn}`;

    document.getElementById('val-weapon').textContent = t(`weapon.${h.weaponId}`);
    document.getElementById('val-armor').textContent = t(`armor.${h.armorId}`);
    document.getElementById('val-spell').textContent = h.spellId
      ? `${t(`spell.${h.spellId}`)} (x${h.spells[h.spellId] || 0})`
      : '없음';

    document.getElementById('val-vehicle').textContent = t(`vehicle.${h.vehicleId}`);
    document.getElementById('val-torch').textContent =
      h.torchTurns > 0 ? `점화 (${h.torchTurns}턴 / 잔여 ${h.torches})` : `꺼짐 (보유 ${h.torches})`;

    // U1 vs U2 Context Rows
    const u1Rows = document.getElementById('u1-context-rows');
    const u2Rows = document.getElementById('u2-context-rows');
    if (this.isU2) {
      u1Rows.classList.add('hidden');
      u2Rows.classList.remove('hidden');
      document.getElementById('val-u2-tri').textContent = `${h.trilithium ?? 0}`;
      const ringEl = document.getElementById('val-u2-ring');
      ringEl.className = h.hasRing ? 'badge-ok' : 'badge-muted';
      ringEl.textContent = h.hasRing ? '안토스의 반지 보유' : '안토스의 반지 미획득';

      const eraCnt = Object.keys(h.visitedEras || {}).length;
      document.getElementById('val-u2-eras').textContent = `${eraCnt} / 5`;
      const hasEnilno = h.ownedWeapons.includes('enilno');
      const enEl = document.getElementById('val-u2-enilno');
      enEl.className = hasEnilno ? 'badge-ok' : 'badge-muted';
      enEl.textContent = hasEnilno ? '신검 에닐노 보유' : '신검 에닐노 미획득';
    } else {
      u1Rows.classList.remove('hidden');
      u2Rows.classList.add('hidden');
      const dots = document.getElementById('hud-gems').querySelectorAll('.gem-dot');
      ['red', 'green', 'blue', 'white'].forEach((c, idx) => dots[idx]?.classList.toggle('owned', Boolean(h.gems[c])));
      document.getElementById('val-space-kills').textContent = h.spaceAce
        ? `${h.spaceKills}/20 ★에이스`
        : `${h.spaceKills} / 20`;
      const pBadge = document.getElementById('val-princess-badge');
      if (h.princessRescued) {
        pBadge.className = 'badge-ok';
        pBadge.textContent = '공주 구출 완료';
      } else {
        pBadge.className = 'badge-muted';
        pBadge.textContent = h.keys > 0 ? `열쇠 보유 (${h.keys})` : '공주 미구출';
      }
    }

    const logEl = document.getElementById('message-log');
    logEl.innerHTML = '';
    for (const entry of state.logs.slice(-40)) {
      const div = document.createElement('div');
      div.className = `log-entry ${entry.kind || 'normal'}`;
      div.textContent = `> ${entry.text}`;
      logEl.appendChild(div);
    }
    logEl.scrollTop = logEl.scrollHeight;

    document.getElementById('cmd-prompt').textContent = state.pendingAction
      ? `> ${state.pendingAction.prompt}`
      : '> 명령을 입력하시오 (방향키 이동 · A-Z 울티마 V 커맨드 · Enter 자동행동)';

    this._renderActionBar(state.mode);
  }

  _renderActionBar(mode) {
    const bar = document.getElementById('action-bar');
    const table = this.isU2 ? MODE_ACTIONS_U2 : MODE_ACTIONS_U1;
    const actions = table[mode] || table.overworld;
    bar.innerHTML = '';
    for (const [key, label, cmd, hl] of actions) {
      const btn = document.createElement('button');
      btn.className = `action-key-btn${hl ? ' highlight' : ''}`;
      btn.innerHTML = `<span class="k">[${key}]</span><span>${label}</span>`;
      btn.addEventListener('click', () => this.onCommand(cmd));
      bar.appendChild(btn);
    }
  }

  // ==================== Modals ====================

  openModal(type, arg = null) {
    this.activeModal = type;
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footerEl = document.getElementById('modal-footer');

    backdrop.classList.remove('hidden');
    footerEl.innerHTML = '';

    if (type === 'ztats') this._renderZtatsModal(titleEl, bodyEl, arg ?? 0);
    else if (type === 'ready') this._renderReadyModal(titleEl, bodyEl);
    else if (type === 'magic') this._renderZtatsModal(titleEl, bodyEl, 2);
    else if (type === 'npc') this._renderNpcModal(titleEl, bodyEl, arg);
    else if (type === 'map') this._renderMapModal(titleEl, bodyEl);
    else if (type === 'save') this._renderSaveModal(titleEl, bodyEl);
    else if (type === 'help') this._renderHelpModal(titleEl, bodyEl);
    else if (type === 'victory') this._renderVictoryModal(titleEl, bodyEl);
  }

  _getWeapon(id) { return this.isU2 ? getU2Weapon(id) : getWeaponById(id); }
  _getArmor(id) { return this.isU2 ? getU2Armor(id) : getArmorById(id); }
  _getSpells() { return this.isU2 ? U2_SPELLS : SPELLS; }

  _renderZtatsModal(titleEl, bodyEl, tabIdx = 0) {
    const h = this.engine.state.hero;
    const t = (k) => this.i18n.t(k);
    titleEl.textContent = `상세 상태창 & 모험 일지 (Ztats) — ${h.name}`;
    const tabs = ['1. 능력치/칭호', '2. 장비/탈것', '3. 마법서', this.isU2 ? '4. 모험 일지 (시대·행성·유물)' : '4. 모험 일지 (보석·퀘스트)'];

    const renderTab = (idx) => {
      bodyEl.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'tab-bar';
      tabs.forEach((label, i) => {
        const b = document.createElement('button');
        b.className = `tab-btn${i === idx ? ' active' : ''}`;
        b.textContent = label;
        b.onclick = () => renderTab(i);
        bar.appendChild(b);
      });
      bodyEl.appendChild(bar);

      const content = document.createElement('div');
      if (idx === 0) {
        const w = this._getWeapon(h.weaponId);
        const a = this._getArmor(h.armorId);
        content.innerHTML = `
          <table class="list-table">
            <tr><th>이름 / 칭호</th><td>${h.name} ${h.spaceAce ? '★ [스페이스 에이스]' : ''} ${h.hasRing ? '★ [안토스의 반지]' : ''}</td></tr>
            <tr><th>종족 / 직업</th><td>${t(`race.${h.raceId}`)} / ${t(`class.${h.classId}`)} (레벨 ${h.level})</td></tr>
            <tr><th>체력 / 식량 / 금화</th><td>HP ${h.hp} · 식량 ${h.food} · 금화 ${h.gold.toLocaleString()} G · 경험치 ${h.xp}</td></tr>
            <tr><th>힘 (STR) / 민첩 (AGI)</th><td>${h.stats.str} / ${h.stats.agi}</td></tr>
            <tr><th>체력 (STA) / 매력 (CHA)</th><td>${h.stats.sta} / ${h.stats.cha}</td></tr>
            <tr><th>지혜 (WIS) / 지능 (INT)</th><td>${h.stats.wis} / ${h.stats.int}</td></tr>
            <tr><th>장착 무기 / 방어구</th><td>${t(`weapon.${w.id}`)} (공격 ${w.power}, 사거리 ${w.range}) / ${t(`armor.${a.id}`)} (방어 ${a.defense})</td></tr>
            <tr><th>보급품</th><td>횃불 ${h.torches}개 ${this.isU2 ? `· 트리리튬 연료 ${h.trilithium}개` : `· 감옥 열쇠 ${h.keys}개`}</td></tr>
          </table>`;
      } else if (idx === 1) {
        content.innerHTML = `
          <h4 style="margin:4px 0 8px;color:#e6be6a">보유 무기 (${h.ownedWeapons.length})</h4>
          <p>${h.ownedWeapons.map((id) => (id === h.weaponId ? `★${t(`weapon.${id}`)}` : t(`weapon.${id}`))).join(' · ')}</p>
          <h4 style="margin:12px 0 8px;color:#e6be6a">보유 방어구 (${h.ownedArmors.length})</h4>
          <p>${h.ownedArmors.map((id) => (id === h.armorId ? `★${t(`armor.${id}`)}` : t(`armor.${id}`))).join(' · ')}</p>
          <h4 style="margin:12px 0 8px;color:#e6be6a">보유 탈것 (${h.ownedVehicles.length})</h4>
          <p>${h.ownedVehicles.map((id) => (id === h.vehicleId ? `★${t(`vehicle.${id}`)}` : t(`vehicle.${id}`))).join(' · ')}</p>
          <div style="margin-top:12px"><button id="ztats-open-ready" class="u5-btn primary">장비 교체 창 열기 [R]</button></div>`;
        setTimeout(() => {
          const btn = document.getElementById('ztats-open-ready');
          if (btn) btn.onclick = () => this.openModal('ready');
        }, 0);
      } else if (idx === 2) {
        const rows = this._getSpells().map((sp) => {
          const cnt = h.spells[sp.id] || 0;
          const active = h.spellId === sp.id ? '★ 준비됨' : '';
          return `<tr>
            <td>${t(`spell.${sp.id}`)} ${active}</td>
            <td>${cnt}회</td>
            <td>${this.i18n.lang === 'ko' ? sp.descKo : sp.descEn}</td>
            <td>${cnt > 0 ? `<button class="u5-btn small" data-spell="${sp.id}">준비</button>` : '-'}</td>
          </tr>`;
        }).join('');
        content.innerHTML = `<table class="list-table"><tr><th>주문</th><th>보유</th><th>효과</th><th>선택</th></tr>${rows}</table>`;
        setTimeout(() => {
          content.querySelectorAll('[data-spell]').forEach((b) => {
            b.onclick = () => { this.engine.readySpell(b.dataset.spell); renderTab(2); };
          });
        }, 0);
      } else if (this.isU2) {
        const hasEnilno = h.ownedWeapons.includes('enilno');
        const hasRocket = h.ownedVehicles.includes('rocket');
        const hasPowerArmor = h.ownedArmors.includes('power_armor');
        const eraRows = ERAS.map((e) => `<tr><td>${e.nameKo}</td><td>${h.visitedEras?.[e.id] ? '✅ 방문함' : '미방문'}</td></tr>`).join('');
        content.innerHTML = `
          <div class="dialogue-box">
            <div><strong>1. 우주 로켓 & 파워 아머 (2112년 컴퓨터 캠프):</strong> ${hasRocket ? '✅ 로켓 보유' : '❌ 로켓 미보유'} / ${hasPowerArmor ? '✅ 파워 아머 보유' : '❌ 파워 아머 미보유'} / 트리리튬 ${h.trilithium}개</div>
            <div style="margin-top:6px"><strong>2. 안토스의 반지 (태양계 9번 행성 X):</strong> ${h.hasRing ? '✅ 보유 — 전설의 시대 시간문 개방 가능!' : '❌ 미획득 (우주 로켓 [K] 발사 → 행성 X 착륙 → 안토스 사제)'}</div>
            <div style="margin-top:6px"><strong>3. 신검 에닐노 (판게아 태고의 탑 4층):</strong> ${hasEnilno ? '✅ 보유 — 미낙스에게 유일하게 통하는 전설의 검!' : '❌ 미획득 (판게아의 [태고의 탑] 꼭대기 탐색)'}</div>
            <div style="margin-top:6px"><strong>4. 최종 목표:</strong> 전설의 시대 → <strong>섀도우가드 성</strong>에서 여마법사 <strong>미낙스</strong> 격파!</div>
          </div>
          <table class="list-table"><tr><th>지구 5개 시대</th><th>탐험 상태</th></tr>${eraRows}</table>`;
      } else {
        const tm = this.engine.world.timeMachinePos;
        const gemList = ['red', 'green', 'blue', 'white'].map((c) => `${t(`gem.${c}`)}: ${h.gems[c] ? '✅ 보유' : '❌ 미획득'}`).join(' | ');
        const questRows = KINGS.filter((k) => k.questType === 'kill').map((k) => {
          const slain = (h.slainTypes[k.targetMonster] || 0) > 0;
          const done = h.activeQuests[k.id]?.completed;
          const st = done ? '✅ 완료 (보석 획득)' : slain ? '★ 처치 완료! 왕에게 보고' : '진행 중';
          return `<tr><td>${k.castleNameKo} (${k.kingNameKo})</td><td>${t(`monster.${k.targetMonster}`)} 토벌</td><td>${t(`gem.${k.rewardGem}`)}</td><td>${st}</td></tr>`;
        }).join('');
        content.innerHTML = `
          <div class="dialogue-box">
            <div><strong>4색 보석:</strong> ${gemList}</div>
            <div style="margin-top:6px"><strong>우주전(스페이스 에이스):</strong> 적기 ${h.spaceKills} / 20 격추 ${h.spaceAce ? '✅ 칭호 획득!' : '(우주왕복선 탑승 후 [K] 발사)'}</div>
            <div style="margin-top:6px"><strong>공주 구출 & 타임머신:</strong> ${h.princessRescued ? `✅ 공주 구출 완료! 타임머신 위치: (${tm.x}, ${tm.y})` : '❌ 성 안 광대를 처치해 열쇠를 얻어 감옥의 공주를 구출하시오.'}</div>
            <div style="margin-top:6px"><strong>고대 기념비 순례:</strong> ${Object.keys(h.visitedLandmarks).length} / ${LANDMARKS.length}곳 방문</div>
          </div>
          <table class="list-table"><tr><th>왕성</th><th>임무 대상</th><th>보상</th><th>상태</th></tr>${questRows}</table>`;
      }
      bodyEl.appendChild(content);
    };

    renderTab(tabIdx);
  }

  _renderReadyModal(titleEl, bodyEl) {
    const h = this.engine.state.hero;
    const t = (k) => this.i18n.t(k);
    const curW = this._getWeapon(h.weaponId);
    const curA = this._getArmor(h.armorId);

    titleEl.textContent = '장비 착용 (Ready [R])';
    const wRows = h.ownedWeapons.map((id) => {
      const w = this._getWeapon(id);
      const diff = w.power - curW.power;
      const eq = id === h.weaponId;
      return `<tr><td>${t(`weapon.${id}`)}</td><td>${w.power} (${diff >= 0 ? '+' + diff : diff})</td><td>사거리 ${w.range}</td>
        <td>${eq ? '★ 장착중' : `<button class="u5-btn small" data-eqw="${id}">장착</button>`}</td></tr>`;
    }).join('');

    const aRows = h.ownedArmors.map((id) => {
      const a = this._getArmor(id);
      const diff = a.defense - curA.defense;
      const eq = id === h.armorId;
      return `<tr><td>${t(`armor.${id}`)}</td><td>${a.defense} (${diff >= 0 ? '+' + diff : diff})</td><td>${a.spaceSafe ? '우주/행성 대응' : '지상용'}</td>
        <td>${eq ? '★ 장착중' : `<button class="u5-btn small" data-eqa="${id}">장착</button>`}</td></tr>`;
    }).join('');

    bodyEl.innerHTML = `
      <h4 style="margin:0 0 6px;color:#e6be6a">무기 선택</h4>
      <table class="list-table"><tr><th>무기</th><th>공격력</th><th>사거리</th><th>동작</th></tr>${wRows}</table>
      <h4 style="margin:14px 0 6px;color:#e6be6a">방어구 선택</h4>
      <table class="list-table"><tr><th>방어구</th><th>방어력</th><th>특성</th><th>동작</th></tr>${aRows}</table>`;

    bodyEl.querySelectorAll('[data-eqw]').forEach((b) => {
      b.onclick = () => { this.engine.equipWeapon(b.dataset.eqw); this._renderReadyModal(titleEl, bodyEl); };
    });
    bodyEl.querySelectorAll('[data-eqa]').forEach((b) => {
      b.onclick = () => { this.engine.equipArmor(b.dataset.eqa); this._renderReadyModal(titleEl, bodyEl); };
    });
  }

  _renderNpcModal(titleEl, bodyEl, npc) {
    const h = this.engine.state.hero;
    const t = (k) => this.i18n.t(k);
    const isKo = this.i18n.lang === 'ko';
    titleEl.textContent = isKo ? npc.nameKo : npc.nameEn;

    // ---- Ultima II Special NPCs ----
    if (npc.role === 'u2_lord_british') {
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">로드 브리티시 (1990 A.D.)</div>
          <div>"몬데인의 제자 미낙스가 시공을 찢어놓았소! 시간문을 넘어 2112년에서 우주 로켓을 얻고, 행성 X의 안토스 사제에게 반지를 받아 전설의 시대로 향하시오!"</div>
          <div style="margin-top:8px;color:#83d2e8;font-size:12px">현재 금화: ${h.gold}G · 헌금 시 체력(HP) 영구 증가</div>
        </div>
        <div class="dialogue-actions">
          <button id="u2-lb-50" class="u5-btn primary" ${h.gold < 50 ? 'disabled' : ''}>50G 헌금 (+85 HP)</button>
          <button id="u2-lb-150" class="u5-btn primary" ${h.gold < 150 ? 'disabled' : ''}>150G 헌금 (+255 HP)</button>
          <button id="u2-lb-300" class="u5-btn primary" ${h.gold < 300 ? 'disabled' : ''}>300G 헌금 (+510 HP)</button>
        </div>`;
      [50, 150, 300].forEach((amt) => {
        const b = document.getElementById(`u2-lb-${amt}`);
        if (b) b.onclick = () => { if (this.engine.offerGoldToKing(amt)) this._renderNpcModal(titleEl, bodyEl, npc); };
      });
      return;
    }

    if (npc.role === 'u2_hotel_clerk') {
      const statBtns = ['str', 'agi', 'sta', 'cha', 'wis', 'int'].map((k) =>
        `<button class="u5-btn primary" data-train="${k}" ${h.gold < 80 ? 'disabled' : ''}>${t(`stat.${k}`)} +3 (현재 ${h.stats[k]} · 80G)</button>`
      ).join('');
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">호텔 캘리포니아 지배인</div>
          <div>"호텔 캘리포니아에 오신 것을 환영합니다! 원하는 만큼 머물며 능력을 단련하실 수 있습니다. (소지 금화: <strong>${h.gold}G</strong>)"</div>
        </div>
        <div class="dialogue-actions">${statBtns}</div>`;
      bodyEl.querySelectorAll('[data-train]').forEach((b) => {
        b.onclick = () => { if (this.engine.trainStatAtHotel(b.dataset.train)) this._renderNpcModal(titleEl, bodyEl, npc); };
      });
      return;
    }

    if (npc.role === 'u2_father_antos') {
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">안토스 사제 (행성 X)</div>
          <div>${h.hasRing
            ? '"그대는 이미 나의 반지를 지니고 있소. 판게아 태고의 탑에서 신검 에닐노를 얻어 전설의 시대로 가서 미낙스를 막아주시오!"'
            : '"먼 태양계 끝 행성 X까지 찾아온 용감한 영웅이여! 나의 축복이 깃든 [안토스의 반지]를 내어주겠노라. 이 반지가 있으면 봉인된 [전설의 시대] 시간문을 열 수 있을 것이오!"'}</div>
        </div>
        <div class="dialogue-actions">
          <button id="u2-get-ring" class="u5-btn primary" ${h.hasRing ? 'disabled' : ''}>${h.hasRing ? '✅ 안토스의 반지 수여 완료' : '★ 안토스의 반지 받기'}</button>
        </div>`;
      document.getElementById('u2-get-ring').onclick = () => {
        this.engine.grantFatherAntosRing();
        this._renderNpcModal(titleEl, bodyEl, npc);
      };
      return;
    }

    if (npc.role === 'u2_oracle' || npc.role === 'u2_pub' || npc.role === 'pub') {
      const rumor = this.engine.getRandomRumor();
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">${isKo ? npc.nameKo : npc.nameEn}</div>
          <div id="pub-rumor">"${rumor}"</div>
        </div>
        <div class="dialogue-actions">
          <button id="pub-drink" class="u5-btn primary" ${h.gold < 5 ? 'disabled' : ''}>5G 내고 다른 단서 듣기</button>
        </div>`;
      document.getElementById('pub-drink').onclick = () => {
        if (h.gold >= 5) {
          h.gold -= 5;
          this.engine.audio.sfx('coin');
          this.engine._emit();
          document.getElementById('pub-rumor').textContent = `"${this.engine.getRandomRumor()}"`;
        }
      };
      return;
    }

    // ---- Ultima I King ----
    if (npc.role === 'king') {
      const king = KINGS.find((k) => k.id === npc.kingId) || KINGS[0];
      const qRec = h.activeQuests[king.id];
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">${isKo ? king.kingNameKo : king.kingNameEn}</div>
          <div>"${isKo ? king.quoteKo : king.quoteEn}"</div>
          <div style="margin-top:8px;color:#83d2e8;font-size:12px">현재 금화: ${h.gold}G · 헌금 시 영웅 체력(HP) 증가</div>
        </div>
        <div class="dialogue-actions">
          <button id="king-quest-btn" class="u5-btn primary">${qRec?.completed ? '임무 완료됨' : '임무 수령 / 완료 보고'}</button>
          <button id="king-offer-50" class="u5-btn" ${h.gold < 50 ? 'disabled' : ''}>50G 헌금 (+80 HP)</button>
          <button id="king-offer-150" class="u5-btn" ${h.gold < 150 ? 'disabled' : ''}>150G 헌금 (+240 HP)</button>
          <button id="king-offer-300" class="u5-btn" ${h.gold < 300 ? 'disabled' : ''}>300G 헌금 (+480 HP)</button>
        </div>
        <div id="king-feedback" style="margin-top:10px;color:#7ee39b"></div>`;
      document.getElementById('king-quest-btn').onclick = () => {
        const res = this.engine.interactKingQuest(king.id);
        const fb = document.getElementById('king-feedback');
        fb.textContent = res.status === 'completed_now' ? '★ 임무 완료! 약속한 보상을 하사하노라!' : res.status === 'already_done' ? '이미 임무를 완수하였소.' : '임무를 수락했다! 모험 일지([Z])를 확인하시오.';
      };
      [50, 150, 300].forEach((amt) => {
        const b = document.getElementById(`king-offer-${amt}`);
        if (b) b.onclick = () => { if (this.engine.offerGoldToKing(amt)) this._renderNpcModal(titleEl, bodyEl, npc); };
      });
      return;
    }

    // ---- Shared Shop Rendering (U1 & U2) ----
    const weapons = this.isU2 ? U2_WEAPONS : WEAPONS;
    const armors = this.isU2 ? U2_ARMORS : ARMORS;
    const spells = this.isU2 ? U2_SPELLS : SPELLS;
    const vehicles = this.isU2 ? U2_VEHICLES : VEHICLES;

    let rowsHtml = '';
    if (npc.role === 'shop_weapon' || npc.role === 'u2_shop_weapon') {
      rowsHtml = weapons.filter((w) => w.price > 0).map((w) => {
        const cost = this.engine.getPrice(w.price);
        const locked = h.level < w.minLevel;
        const owned = h.ownedWeapons.includes(w.id);
        return `<tr><td>${t(`weapon.${w.id}`)}</td><td>공격 ${w.power} · 사거리 ${w.range}</td><td>Lv.${w.minLevel}+</td><td>${cost}G</td>
          <td><button class="u5-btn small" data-buy="weapon:${w.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td></tr>`;
      }).join('');
    } else if (npc.role === 'shop_armor' || npc.role === 'u2_shop_armor') {
      rowsHtml = armors.filter((a) => a.price > 0).map((a) => {
        const cost = this.engine.getPrice(a.price);
        const locked = h.level < a.minLevel;
        const owned = h.ownedArmors.includes(a.id);
        return `<tr><td>${t(`armor.${a.id}`)}</td><td>방어 ${a.defense} ${a.spaceSafe ? '· 우주/행성 대응' : ''}</td><td>Lv.${a.minLevel}+</td><td>${cost}G</td>
          <td><button class="u5-btn small" data-buy="armor:${a.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td></tr>`;
      }).join('');
    } else if (npc.role === 'shop_grocery' || npc.role === 'u2_shop_supply') {
      rowsHtml = `
        <tr><td>모험가 식량 묶음 (+50 식량)</td><td>보유: ${h.food}</td><td>전체</td><td>15G</td>
            <td><button class="u5-btn small" data-buy="food:pack" ${h.gold < 15 ? 'disabled' : ''}>구입</button></td></tr>
        <tr><td>던전 횃불 묶음 (+3 횃불)</td><td>보유: ${h.torches}</td><td>전체</td><td>12G</td>
            <td><button class="u5-btn small" data-buy="torch:pack" ${h.gold < 12 ? 'disabled' : ''}>구입</button></td></tr>` +
        (this.isU2 ? `<tr><td>트리리튬 로켓 연료 (+2개)</td><td>보유: ${h.trilithium}</td><td>전체</td><td>40G</td>
            <td><button class="u5-btn small" data-buy="trilithium:pack" ${h.gold < 40 ? 'disabled' : ''}>구입</button></td></tr>` : '');
    } else if (npc.role === 'shop_magic' || npc.role === 'u2_shop_magic') {
      const sRows = spells.map((sp) => {
        const cost = this.engine.getPrice(sp.price);
        return `<tr><td>[주문] ${t(`spell.${sp.id}`)}</td><td>${sp.descKo} (보유 ${h.spells[sp.id] || 0})</td><td>전체</td><td>${cost}G</td>
          <td><button class="u5-btn small" data-buy="spell:${sp.id}" ${h.gold < cost ? 'disabled' : ''}>구입</button></td></tr>`;
      }).join('');
      const vRows = vehicles.filter((v) => v.price > 0).map((v) => {
        const cost = this.engine.getPrice(v.price);
        const locked = h.level < v.minLevel;
        const owned = h.ownedVehicles.includes(v.id);
        const tag = v.space ? '비행·우주발사' : v.fly ? '비행·포격' : v.water ? '해상항해' : '육상이동';
        return `<tr><td>[탈것] ${t(`vehicle.${v.id}`)}</td><td>${tag}</td><td>Lv.${v.minLevel}+</td><td>${cost}G</td>
          <td><button class="u5-btn small" data-buy="vehicle:${v.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td></tr>`;
      }).join('');
      rowsHtml = sRows + vRows;
    }

    bodyEl.innerHTML = `
      <div style="margin-bottom:8px;color:#e6be6a">소지 금화: <strong>${h.gold.toLocaleString()} G</strong> (매력 ${h.stats.cha} 할인 적용)</div>
      <table class="list-table"><tr><th>품목</th><th>정보</th><th>조건</th><th>가격</th><th>거래</th></tr>${rowsHtml}</table>`;

    bodyEl.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const [cat, id] = b.dataset.buy.split(':');
        if (this.engine.buyItem(cat, id)) this._renderNpcModal(titleEl, bodyEl, npc);
      };
    });
  }

  _renderMapModal(titleEl, bodyEl) {
    const state = this.engine.state;
    const isDng = state.mode === 'dungeon';
    titleEl.textContent = isDng ? `오토맵 — ${state.locationLabel}` : `지도 보기 — ${state.locationLabel}`;

    bodyEl.innerHTML = `<canvas id="modal-map-canvas" class="world-map-canvas" width="256" height="256"></canvas>
      <div class="map-legend">
        <span>🟡 현재 위치</span><span>🟥 성/성소</span><span>🟦 마을/호텔</span><span>🟪 던전/탑</span>
        ${this.isU2 ? '<span>🩵 시간문 / 발사대</span>' : '<span>🟩 기념비</span>'}
      </div>`;

    const c = document.getElementById('modal-map-canvas');
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, 256, 256);

    if (isDng) {
      const d = state.dungeon;
      const fl = d.floors[d.depth];
      const cell = Math.floor(256 / fl.width);
      for (let y = 0; y < fl.height; y++) {
        for (let x = 0; x < fl.width; x++) {
          if (!fl.explored[y * fl.width + x]) continue;
          const t = fl.tiles[y * fl.width + x];
          ctx.fillStyle = t === DNG_TILES.WALL || t === DNG_TILES.SECRET_WALL ? '#505c78'
            : t === DNG_TILES.LADDER_UP ? '#6feaff'
            : t === DNG_TILES.LADDER_DOWN ? '#e6be6a'
            : t === 8 ? '#7ef3ff' : '#1e2538';
          ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
        }
      }
      ctx.fillStyle = '#7dff9e';
      ctx.fillRect(d.x * cell + 2, d.y * cell + 2, cell - 5, cell - 5);
      return;
    }

    const map = this.isU2 ? this.engine.getCurrentOverworldMap() : { width: WORLD_W, height: WORLD_H, tiles: this.engine.world.tiles, locations: this.engine.world.locations };
    const scale = 256 / map.width;
    const tileColors = [
      '#142e57', '#245896', '#3d7340', '#264d2b', '#7d6846',
      '#6c7891', '#485936', '#9e815c', '#574638', '#66534f',
      '#e64c4c', '#53a2ff', '#b563ff', '#c978ff', '#7ef3ff', '#f5c75d', '#9ba8c2',
    ];
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        ctx.fillStyle = tileColors[map.tiles[y * map.width + x]] || '#3d7340';
        ctx.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
    for (const loc of map.locations) {
      if (loc.type === 'time_machine' && !state.hero.princessRescued) continue;
      ctx.fillStyle =
        loc.type.includes('castle') || loc.type === 'shadowguard' || loc.type === 'antos_sanctuary' ? '#ff5959' :
        loc.type === 'town' || loc.type === 'hotel' ? '#63b3ff' :
        loc.type === 'dungeon' || loc.type === 'tower' ? '#c578ff' :
        loc.type === 'time_door' || loc.type === 'time_machine' || loc.type === 'launchpad' ? '#7ef3ff' : '#53e084';
      ctx.fillRect(loc.x * scale - 2, loc.y * scale - 2, 6, 6);
    }
    ctx.fillStyle = '#ffef78';
    ctx.fillRect(state.overworld.x * scale - 3, state.overworld.y * scale - 3, 7, 7);
  }

  _renderSaveModal(titleEl, bodyEl) {
    const gId = this.gameId;
    titleEl.textContent = `${this.isU2 ? '울티마 II' : '울티마 I'} 저장 / 불러오기 (Quit & Save [Q])`;
    const slots = listSaveSlots(gId);
    const canSave = Boolean(this.engine.state);

    const rows = slots.map((s) => {
      const label = s.slotKey === 'autosave' ? '자동 저장' : `슬롯 ${s.slotKey.slice(-1)}`;
      const extra = this.isU2
        ? (s.summary?.hasRing ? '반지✓ ' : '') + (s.summary?.hasEnilno ? '에닐노✓' : '')
        : `보석 ${s.summary?.gemsCount || 0}/4`;
      const info = s.exists
        ? `${s.summary.name} (Lv.${s.summary.level}) · ${s.summary.location} · ${extra} · ${new Date(s.savedAt).toLocaleString()}`
        : '비어 있음';
      return `<tr><td><strong>${label}</strong></td><td>${info}</td><td style="white-space:nowrap">
        ${canSave && s.slotKey !== 'autosave' ? `<button class="u5-btn small primary" data-save="${s.slotKey}">저장</button>` : ''}
        <button class="u5-btn small" data-load="${s.slotKey}" ${s.exists ? '' : 'disabled'}>불러오기</button>
        <button class="u5-btn small danger" data-del="${s.slotKey}" ${s.exists ? '' : 'disabled'}>삭제</button>
      </td></tr>`;
    }).join('');

    bodyEl.innerHTML = `
      <table class="list-table"><tr><th>슬롯</th><th>저장 정보</th><th>동작</th></tr>${rows}</table>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
        ${canSave ? '<button id="btn-export-json" class="u5-btn">JSON 파일 내보내기</button>' : ''}
        <label class="u5-btn" style="display:inline-block">JSON 파일 가져오기 <input id="inp-import-json" type="file" accept=".json" style="display:none" /></label>
      </div>`;

    bodyEl.querySelectorAll('[data-save]').forEach((b) => {
      b.onclick = () => {
        saveToSlot(b.dataset.save, this.engine.serialize(), gId);
        this.engine._log(this.i18n.t('log.saved', { slot: b.dataset.save }), 'good');
        this.engine._emit();
        this._renderSaveModal(titleEl, bodyEl);
      };
    });
    bodyEl.querySelectorAll('[data-load]').forEach((b) => {
      b.onclick = () => {
        const loaded = loadFromSlot(b.dataset.load, gId);
        if (loaded?.data) { this.onLoadedSave?.(loaded.data, b.dataset.load); this.closeModal(); }
      };
    });
    bodyEl.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = () => { deleteSlot(b.dataset.del, gId); this._renderSaveModal(titleEl, bodyEl); };
    });
    const expBtn = document.getElementById('btn-export-json');
    if (expBtn) expBtn.onclick = () => exportSaveJson(this.engine.serialize(), gId);
    const imp = document.getElementById('inp-import-json');
    if (imp) {
      imp.onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const p = JSON.parse(String(r.result));
            const data = p.data || p;
            if (data?.hero) { this.onLoadedSave?.(data, 'JSON'); this.closeModal(); }
          } catch { alert('올바른 세이브 JSON 파일이 아닙니다.'); }
        };
        r.readAsText(f);
      };
    }
  }

  _renderHelpModal(titleEl, bodyEl) {
    titleEl.textContent = `${this.isU2 ? '울티마 II' : '울티마 I'} — 울티마 V 표준 조작법 & 클리어 가이드`;
    const guide = this.isU2
      ? `<div class="dialogue-box">
          <div class="dialogue-speaker">울티마 II 클리어 핵심 가이드 (여마법사의 복수)</div>
          1. <strong>1990년 지구</strong>에서 시작해 <strong>시간문([E])</strong>을 넘어 <strong>2112년 · 1423 B.C. · 판게아</strong>를 탐험하시오.<br/>
          2. <strong>호텔 캘리포니아</strong>에서 능력치를 훈련하고, <strong>2112년 컴퓨터 캠프</strong>에서 <strong>우주 로켓 · 파워 아머 · 트리리튬</strong>을 확보하시오.<br/>
          3. <strong>우주 로켓</strong> 탑승([B]) → 발사([K]) → 태양계 <strong>9번 행성 X</strong> 착륙([U]) → <strong>안토스 사제</strong>에게서 <strong>안토스의 반지</strong> 획득!<br/>
          4. <strong>판게아 [태고의 탑] 4층</strong> 꼭대기에서 전설의 <strong>신검 에닐노(Enilno)</strong>를 손에 넣으시오.<br/>
          5. 봉인된 시간문으로 <strong>전설의 시대</strong>에 진입해 <strong>섀도우가드 성</strong>에서 <strong>에닐노</strong>로 <strong>미낙스</strong>를 격파하시오!
        </div>`
      : `<div class="dialogue-box">
          <div class="dialogue-speaker">울티마 I 클리어 핵심 가이드 (제1의 암흑기)</div>
          1. 4개 왕성에서 퀘스트를 받아 던전 괴물을 토벌하고 <strong>4색 보석</strong>을 모으시오.<br/>
          2. 왕에게 <strong>헌금</strong>하거나 던전 귀환 보너스로 체력을 키우시오.<br/>
          3. <strong>우주왕복선</strong> 탑승([B]) → 발사([K]) → 적기 <strong>20기 격추(스페이스 에이스)</strong>!<br/>
          4. 성의 <strong>광대</strong>에게서 열쇠를 얻어 감옥의 <strong>공주</strong>를 구출하면 타임머신 좌표가 공개됩니다.<br/>
          5. <strong>타임머신</strong>으로 1,000년 전으로 이동해 <strong>불멸의 보석</strong> 파괴 후 <strong>몬데인</strong>을 쓰러뜨리시오!
        </div>`;

    bodyEl.innerHTML = guide + `
      <table class="list-table">
        <tr><th>키</th><th>울티마 V 표준 기능</th><th>키</th><th>울티마 V 표준 기능</th></tr>
        <tr><td>방향키 / 클릭</td><td>이동 / 1인칭 회전 / 행성 선택</td><td>Enter</td><td>스마트 자동 행동</td></tr>
        <tr><td>A / F</td><td>공격 / 탈것·우주 포격</td><td>T / L</td><td>NPC 대화·상점 / 살펴보기</td></tr>
        <tr><td>E / K / D</td><td>입장·시간문 / 오르기·우주발사 / 내려가기</td><td>I / S</td><td>횃불 점화 / 비밀문 탐색</td></tr>
        <tr><td>O / J / G</td><td>문·상자 열기 / 자물쇠 따기 / 줍기</td><td>B / X</td><td>탈것 탑승 / 하차</td></tr>
        <tr><td>R / M / C</td><td>장비 착용 / 마법서 / 주문 시전</td><td>Z / V / Q</td><td>상태·일지 / 지도 / 저장</td></tr>
        <tr><td>Tab / H / U</td><td>던전 3D↔2D / 야영·하이퍼 / 착륙·사용</td><td>N</td><td>소리 음소거</td></tr>
      </table>`;
  }

  _renderVictoryModal(titleEl, bodyEl) {
    const h = this.engine.state.hero;
    if (this.isU2) {
      titleEl.textContent = '✦ 승리! 시공을 복원한 영웅 ✦';
      bodyEl.innerHTML = `
        <div class="dialogue-box" style="text-align:center;padding:22px">
          <div style="font-size:22px;color:#f6dca0;margin-bottom:12px">★ 여마법사 미낙스가 쓰러졌습니다 ★</div>
          <p>전설의 신검 <strong>에닐노(Enilno)</strong>의 일격으로 미낙스의 암흑 마법이 무너지고, 찢어졌던 지구의 시간선이 하나로 복원되었습니다.</p>
          <p>위대한 영웅 <strong>${h.name}</strong> (레벨 ${h.level} · 총 ${this.engine.state.turn}턴)의 영웅담은<br/>
          소사리아와 지구, 그리고 다가올 엑소더스의 시대로 이어집니다.</p>
          <p style="color:#83d2e8;margin-top:16px">다음 여정: 《울티마 III : 엑소더스》 (개발 예정)</p>
        </div>`;
    } else {
      titleEl.textContent = '✦ 승리! 소사리아의 구원자 ✦';
      bodyEl.innerHTML = `
        <div class="dialogue-box" style="text-align:center;padding:22px">
          <div style="font-size:22px;color:#f6dca0;margin-bottom:12px">★ 제1의 암흑기가 끝났습니다 ★</div>
          <p>불멸의 보석이 산산조각 나고 악의 마법사 <strong>몬데인</strong>은 역사의 어둠 속으로 사라졌습니다.</p>
          <p>위대한 영웅 <strong>${h.name}</strong> (레벨 ${h.level} · 총 ${this.engine.state.turn}턴 · 우주 격추 ${h.spaceKills}기)의 이름이 소사리아 연대기에 영원히 새겨졌습니다.</p>
          <p style="color:#83d2e8;margin-top:16px">이제 시리즈 선택 화면에서 《울티마 II : 여마법사의 복수》를 바로 플레이할 수 있습니다!</p>
        </div>`;
    }
  }
}
