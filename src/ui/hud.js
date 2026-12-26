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
import { TILES, WORLD_W, WORLD_H } from '../games/ultima1/data/worldgen.js';
import { DNG_TILES } from '../games/ultima1/data/dungeongen.js';
import { listSaveSlots, saveToSlot, loadFromSlot, deleteSlot, exportSaveJson } from '../core/save.js';

const MODE_ACTIONS = {
  overworld: [
    ['A', '공격', 'attack'],
    ['E', '입장', 'enter', true],
    ['B', '탑승', 'board'],
    ['X', '하차', 'exit_vehicle'],
    ['F', '포격', 'fire'],
    ['K', '우주발사', 'klimb'],
    ['H', '야영', 'hole_up'],
    ['C', '마법', 'cast'],
    ['L', '조사', 'look'],
    ['R', '장비', 'ready'],
    ['Z', '상태/일지', 'ztats'],
    ['V', '세계지도', 'view'],
    ['Q', '저장', 'quit_save'],
  ],
  interior: [
    ['T', '대화', 'talk', true],
    ['A', '공격', 'attack'],
    ['O', '열기', 'open'],
    ['J', '자물쇠', 'jimmy'],
    ['G', '줍기', 'get'],
    ['L', '조사', 'look'],
    ['C', '마법', 'cast'],
    ['R', '장비', 'ready'],
    ['Z', '상태/일지', 'ztats'],
    ['Shift+S', '훔치기', 'steal'],
    ['Q', '저장', 'quit_save'],
  ],
  mondain: [
    ['A', '공격', 'attack', true],
    ['C', '마법', 'cast', true],
    ['R', '장비', 'ready'],
    ['M', '마법서', 'magic'],
    ['L', '조사', 'look'],
    ['Z', '상태', 'ztats'],
  ],
  dungeon: [
    ['A', '공격', 'attack', true],
    ['I', '횃불', 'ignite', true],
    ['K', '오르기', 'klimb'],
    ['D', '내려가기', 'descend'],
    ['S', '탐색', 'search'],
    ['O', '열기', 'open'],
    ['C', '마법', 'cast'],
    ['Tab', '3D/2D전환', 'toggle_dungeon_view'],
    ['V', '오토맵', 'view'],
    ['Z', '상태', 'ztats'],
  ],
  space: [
    ['F', '레이저', 'fire', true],
    ['H', '하이퍼점프', 'hole_up'],
    ['U', '소사리아 착륙', 'use', true],
    ['Z', '상태', 'ztats'],
  ],
};

export class HudController {
  constructor({ engine, i18n, onCommand, onLoadedSave }) {
    this.engine = engine;
    this.i18n = i18n;
    this.onCommand = onCommand;
    this.onLoadedSave = onLoadedSave;
    this.activeModal = null;
    this._bindModalEvents();
  }

  _bindModalEvents() {
    const backdrop = document.getElementById('modal-backdrop');
    const closeBtn = document.getElementById('modal-close');
    closeBtn.addEventListener('click', () => this.closeModal());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.closeModal();
    });
  }

  isModalOpen() {
    return this.activeModal !== null;
  }

  closeModal() {
    this.activeModal = null;
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  updateHud(state) {
    if (!state) return;
    const h = state.hero;
    const t = (k, p) => this.i18n.t(k, p);

    // Header & Viewport bar
    document.getElementById('vp-location').textContent = state.locationLabel;
    const pos = this.engine.getPlayerPos();
    const coordEl = document.getElementById('vp-coords');
    if (state.mode === 'space') {
      coordEl.textContent = `구역 (${state.space.sx + 1}, ${state.space.sy + 1})`;
    } else if (state.mode === 'dungeon') {
      coordEl.textContent = `B${state.dungeon.depth}F (${pos.x}, ${pos.y})`;
    } else {
      coordEl.textContent = `X: ${pos.x}, Y: ${pos.y}`;
    }

    // Dungeon view toggle button
    const dngBtn = document.getElementById('btn-dungeon-mode');
    if (state.mode === 'dungeon') {
      dngBtn.classList.remove('hidden');
      dngBtn.textContent = state.dungeon.viewMode === '3d' ? '시점: 1인칭 3D' : '시점: 탑다운 2D';
    } else {
      dngBtn.classList.add('hidden');
    }

    // Mode & Pending prompt banners
    const promptEl = document.getElementById('prompt-banner');
    if (state.pendingAction?.prompt) {
      promptEl.textContent = state.pendingAction.prompt;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }

    // Status panel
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

    // Context panel
    document.getElementById('val-vehicle').textContent = t(`vehicle.${h.vehicleId}`);
    document.getElementById('val-torch').textContent =
      h.torchTurns > 0 ? `점화 (${h.torchTurns}턴 / 잔여 ${h.torches})` : `꺼짐 (보유 ${h.torches})`;

    const gemsContainer = document.getElementById('hud-gems');
    const dots = gemsContainer.querySelectorAll('.gem-dot');
    ['red', 'green', 'blue', 'white'].forEach((color, idx) => {
      dots[idx]?.classList.toggle('owned', Boolean(h.gems[color]));
    });

    document.getElementById('val-space-kills').textContent = h.spaceAce
      ? `${h.spaceKills}/20 ★에이스`
      : `${h.spaceKills} / 20`;

    const pBadge = document.getElementById('val-princess-badge');
    if (h.princessRescued) {
      pBadge.className = 'badge-ok';
      pBadge.textContent = `공주 구출 완료`;
    } else {
      pBadge.className = 'badge-muted';
      pBadge.textContent = h.keys > 0 ? `열쇠 보유 (${h.keys})` : '공주 미구출';
    }

    // Message log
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

    // Bottom Action Bar
    this._renderActionBar(state.mode);
  }

  _renderActionBar(mode) {
    const bar = document.getElementById('action-bar');
    const actions = MODE_ACTIONS[mode] || MODE_ACTIONS.overworld;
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
    else if (type === 'magic') this._renderMagicModal(titleEl, bodyEl);
    else if (type === 'npc') this._renderNpcModal(titleEl, bodyEl, arg);
    else if (type === 'map') this._renderMapModal(titleEl, bodyEl);
    else if (type === 'save') this._renderSaveModal(titleEl, bodyEl);
    else if (type === 'help') this._renderHelpModal(titleEl, bodyEl);
    else if (type === 'victory') this._renderVictoryModal(titleEl, bodyEl);
  }

  _renderZtatsModal(titleEl, bodyEl, tabIdx = 0) {
    const state = this.engine.state;
    const h = state.hero;
    const t = (k) => this.i18n.t(k);

    titleEl.textContent = `상세 상태창 & 모험 일지 (Ztats) — ${h.name}`;
    const tabs = ['1. 능력치/칭호', '2. 장비/탈것', '3. 마법서', '4. 모험 일지 (보석·퀘스트)'];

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
        const w = getWeaponById(h.weaponId);
        const a = getArmorById(h.armorId);
        content.innerHTML = `
          <table class="list-table">
            <tr><th>이름 / 칭호</th><td>${h.name} ${h.spaceAce ? '★ [스페이스 에이스]' : ''}</td></tr>
            <tr><th>종족 / 직업</th><td>${t(`race.${h.raceId}`)} / ${t(`class.${h.classId}`)} (레벨 ${h.level})</td></tr>
            <tr><th>체력 / 식량 / 금화</th><td>HP ${h.hp} · 식량 ${h.food} · 금화 ${h.gold.toLocaleString()} G · 경험치 ${h.xp}</td></tr>
            <tr><th>힘 (STR) / 민첩 (AGI)</th><td>${h.stats.str} / ${h.stats.agi}</td></tr>
            <tr><th>체력 (STA) / 매력 (CHA)</th><td>${h.stats.sta} / ${h.stats.cha}</td></tr>
            <tr><th>지혜 (WIS) / 지능 (INT)</th><td>${h.stats.wis} / ${h.stats.int}</td></tr>
            <tr><th>장착 무기 / 방어구</th><td>${t(`weapon.${w.id}`)} (공격력 ${w.power}, 사거리 ${w.range}) / ${t(`armor.${a.id}`)} (방어력 ${a.defense})</td></tr>
            <tr><th>소지품</th><td>횃불 ${h.torches}개 · 감옥 열쇠 ${h.keys}개</td></tr>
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
        const rows = SPELLS.map((sp) => {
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
            b.onclick = () => {
              this.engine.readySpell(b.dataset.spell);
              renderTab(2);
            };
          });
        }, 0);
      } else {
        const tm = this.engine.world.timeMachinePos;
        const gemList = ['red', 'green', 'blue', 'white']
          .map((c) => `${t(`gem.${c}`)}: ${h.gems[c] ? '✅ 보유' : '❌ 미획득'}`)
          .join(' | ');
        const questRows = KINGS.filter((k) => k.questType === 'kill')
          .map((k) => {
            const slain = (h.slainTypes[k.targetMonster] || 0) > 0;
            const done = h.activeQuests[k.id]?.completed;
            const st = done ? '✅ 완료 (보석 획득)' : slain ? '★ 처치 완료! 왕에게 보고' : '진행 중';
            return `<tr><td>${k.castleNameKo} (${k.kingNameKo})</td><td>${t(`monster.${k.targetMonster}`)} 토벌</td><td>${t(`gem.${k.rewardGem}`)}</td><td>${st}</td></tr>`;
          })
          .join('');
        const lmDone = Object.keys(h.visitedLandmarks).length;
        content.innerHTML = `
          <div class="dialogue-box">
            <div><strong>4색 보석:</strong> ${gemList}</div>
            <div style="margin-top:6px"><strong>우주전(스페이스 에이스):</strong> 적기 ${h.spaceKills} / 20 격추 ${h.spaceAce ? '✅ 칭호 획득!' : '(우주왕복선 탑승 후 [K] 발사)'}</div>
            <div style="margin-top:6px"><strong>공주 구출 & 타임머신:</strong> ${
              h.princessRescued
                ? `✅ 공주 구출 완료! 타임머신 위치: (${tm.x}, ${tm.y})`
                : '❌ 성 안 광대를 처치해 열쇠를 얻어 감옥의 공주를 구출하시오.'
            }</div>
            <div style="margin-top:6px"><strong>고대 기념비 순례:</strong> ${lmDone} / ${LANDMARKS.length}곳 방문</div>
          </div>
          <table class="list-table">
            <tr><th>왕성</th><th>임무 대상</th><th>보상</th><th>상태</th></tr>
            ${questRows}
          </table>`;
      }
      bodyEl.appendChild(content);
    };

    renderTab(tabIdx);
  }

  _renderReadyModal(titleEl, bodyEl) {
    const h = this.engine.state.hero;
    const t = (k) => this.i18n.t(k);
    const curW = getWeaponById(h.weaponId);
    const curA = getArmorById(h.armorId);

    titleEl.textContent = '장비 착용 (Ready [R])';
    const wRows = h.ownedWeapons
      .map((id) => {
        const w = getWeaponById(id);
        const diff = w.power - curW.power;
        const diffTxt = diff > 0 ? `+${diff}` : `${diff}`;
        const eq = id === h.weaponId;
        return `<tr>
          <td>${t(`weapon.${id}`)}</td>
          <td>${w.power} (${diffTxt})</td>
          <td>사거리 ${w.range}</td>
          <td>${eq ? '★ 장착중' : `<button class="u5-btn small" data-eqw="${id}">장착</button>`}</td>
        </tr>`;
      })
      .join('');

    const aRows = h.ownedArmors
      .map((id) => {
        const a = getArmorById(id);
        const diff = a.defense - curA.defense;
        const diffTxt = diff > 0 ? `+${diff}` : `${diff}`;
        const eq = id === h.armorId;
        return `<tr>
          <td>${t(`armor.${id}`)}</td>
          <td>${a.defense} (${diffTxt})</td>
          <td>${a.spaceSafe ? '우주 대응' : '지상용'}</td>
          <td>${eq ? '★ 장착중' : `<button class="u5-btn small" data-eqa="${id}">장착</button>`}</td>
        </tr>`;
      })
      .join('');

    bodyEl.innerHTML = `
      <h4 style="margin:0 0 6px;color:#e6be6a">무기 선택</h4>
      <table class="list-table"><tr><th>무기</th><th>공격력</th><th>사거리</th><th>동작</th></tr>${wRows}</table>
      <h4 style="margin:14px 0 6px;color:#e6be6a">방어구 선택</h4>
      <table class="list-table"><tr><th>방어구</th><th>방어력</th><th>특성</th><th>동작</th></tr>${aRows}</table>`;

    bodyEl.querySelectorAll('[data-eqw]').forEach((b) => {
      b.onclick = () => {
        this.engine.equipWeapon(b.dataset.eqw);
        this._renderReadyModal(titleEl, bodyEl);
      };
    });
    bodyEl.querySelectorAll('[data-eqa]').forEach((b) => {
      b.onclick = () => {
        this.engine.equipArmor(b.dataset.eqa);
        this._renderReadyModal(titleEl, bodyEl);
      };
    });
  }

  _renderMagicModal(titleEl, bodyEl) {
    this._renderZtatsModal(titleEl, bodyEl, 2);
  }

  _renderNpcModal(titleEl, bodyEl, npc) {
    const h = this.engine.state.hero;
    const t = (k) => this.i18n.t(k);
    const isKo = this.i18n.lang === 'ko';
    titleEl.textContent = isKo ? npc.nameKo : npc.nameEn;

    if (npc.role === 'king') {
      const king = KINGS.find((k) => k.id === npc.kingId) || KINGS[0];
      const qRec = h.activeQuests[king.id];
      const quote = isKo ? king.quoteKo : king.quoteEn;

      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">${isKo ? king.kingNameKo : king.kingNameEn}</div>
          <div>"${quote}"</div>
          <div style="margin-top:8px;color:#83d2e8;font-size:12px">
            ※ 울티마 1 고유 규칙: 왕에게 금화를 헌금하면 영웅의 체력(HP)이 크게 증가합니다. (현재 금화: ${h.gold}G)
          </div>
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
        if (res.status === 'completed_now') fb.textContent = '★ 위업을 달성했소! 약속한 보상을 내리겠노라!';
        else if (res.status === 'already_done') fb.textContent = '이미 훌륭히 임무를 완수하였소. 소사리아를 구해주시오.';
        else fb.textContent = '임무를 수락했다! 모험 일지([Z] → 4번 탭)에서 진행 상황을 확인할 수 있다.';
      };
      [50, 150, 300].forEach((amt) => {
        const b = document.getElementById(`king-offer-${amt}`);
        if (b) {
          b.onclick = () => {
            if (this.engine.offerGoldToKing(amt)) this._renderNpcModal(titleEl, bodyEl, npc);
          };
        }
      });
      return;
    }

    if (npc.role === 'pub') {
      const rumor = this.engine.getRandomRumor();
      bodyEl.innerHTML = `
        <div class="dialogue-box">
          <div class="dialogue-speaker">주점 주인</div>
          <div id="pub-rumor">"어서 오게! 한 잔 마시며 소사리아 소식을 들어보게나 — ${rumor}"</div>
        </div>
        <div class="dialogue-actions">
          <button id="pub-drink" class="u5-btn primary" ${h.gold < 5 ? 'disabled' : ''}>에일 한 잔 사기 (5G · 새 소문 듣기)</button>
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

    // 상점 공통 렌더링
    let rowsHtml = '';
    if (npc.role === 'shop_weapon') {
      rowsHtml = WEAPONS.filter((w) => w.price > 0)
        .map((w) => {
          const cost = this.engine.getPrice(w.price);
          const locked = h.level < w.minLevel;
          const owned = h.ownedWeapons.includes(w.id);
          return `<tr>
            <td>${t(`weapon.${w.id}`)}</td>
            <td>공격 ${w.power} · 사거리 ${w.range}</td>
            <td>Lv.${w.minLevel}+</td>
            <td>${cost}G</td>
            <td><button class="u5-btn small" data-buy="weapon:${w.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td>
          </tr>`;
        })
        .join('');
    } else if (npc.role === 'shop_armor') {
      rowsHtml = ARMORS.filter((a) => a.price > 0)
        .map((a) => {
          const cost = this.engine.getPrice(a.price);
          const locked = h.level < a.minLevel;
          const owned = h.ownedArmors.includes(a.id);
          return `<tr>
            <td>${t(`armor.${a.id}`)}</td>
            <td>방어 ${a.defense} ${a.spaceSafe ? '· 우주대응' : ''}</td>
            <td>Lv.${a.minLevel}+</td>
            <td>${cost}G</td>
            <td><button class="u5-btn small" data-buy="armor:${a.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td>
          </tr>`;
        })
        .join('');
    } else if (npc.role === 'shop_grocery') {
      rowsHtml = `
        <tr><td>모험가 식량 묶음 (+50 식량)</td><td>현재 보유: ${h.food}</td><td>전체</td><td>15G</td>
            <td><button class="u5-btn small" data-buy="food:pack" ${h.gold < 15 ? 'disabled' : ''}>구입</button></td></tr>
        <tr><td>던전 횃불 묶음 (+3 횃불)</td><td>현재 보유: ${h.torches}</td><td>전체</td><td>12G</td>
            <td><button class="u5-btn small" data-buy="torch:pack" ${h.gold < 12 ? 'disabled' : ''}>구입</button></td></tr>`;
    } else if (npc.role === 'shop_magic') {
      const spellRows = SPELLS.map((sp) => {
        const cost = this.engine.getPrice(sp.price);
        return `<tr>
          <td>[주문] ${t(`spell.${sp.id}`)}</td>
          <td>${sp.descKo} (보유 ${h.spells[sp.id] || 0})</td>
          <td>전체</td>
          <td>${cost}G</td>
          <td><button class="u5-btn small" data-buy="spell:${sp.id}" ${h.gold < cost ? 'disabled' : ''}>구입</button></td>
        </tr>`;
      }).join('');
      const vehRows = VEHICLES.filter((v) => v.price > 0)
        .map((v) => {
          const cost = this.engine.getPrice(v.price);
          const locked = h.level < v.minLevel;
          const owned = h.ownedVehicles.includes(v.id);
          const tag = v.space ? '비행·우주발사' : v.fly ? '비행·포격' : v.water ? '해상항해' : '육상이동';
          return `<tr>
            <td>[탈것] ${t(`vehicle.${v.id}`)}</td>
            <td>${tag}</td>
            <td>Lv.${v.minLevel}+</td>
            <td>${cost}G</td>
            <td><button class="u5-btn small" data-buy="vehicle:${v.id}" ${locked || owned || h.gold < cost ? 'disabled' : ''}>${owned ? '보유중' : locked ? '레벨부족' : '구입'}</button></td>
          </tr>`;
        })
        .join('');
      rowsHtml = spellRows + vehRows;
    }

    bodyEl.innerHTML = `
      <div style="margin-bottom:8px;color:#e6be6a">소지 금화: <strong>${h.gold.toLocaleString()} G</strong> (매력 ${h.stats.cha} 할인 적용)</div>
      <table class="list-table">
        <tr><th>품목</th><th>정보</th><th>조건</th><th>가격</th><th>거래</th></tr>
        ${rowsHtml}
      </table>`;

    bodyEl.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const [cat, id] = b.dataset.buy.split(':');
        if (this.engine.buyItem(cat, id)) {
          this._renderNpcModal(titleEl, bodyEl, npc);
        }
      };
    });
  }

  _renderMapModal(titleEl, bodyEl) {
    const state = this.engine.state;
    const isDng = state.mode === 'dungeon';
    titleEl.textContent = isDng ? `던전 오토맵 — ${state.locationLabel}` : '소사리아 세계 지도 (View [V])';

    bodyEl.innerHTML = `<canvas id="modal-map-canvas" class="world-map-canvas" width="256" height="256"></canvas>
      <div class="map-legend">
        <span>🟡 현재 위치</span>
        <span>🟥 왕성(8)</span>
        <span>🟦 마을(16)</span>
        <span>🟪 던전(16)</span>
        <span>🟩 기념비(8)</span>
        ${state.hero.princessRescued ? '<span>🩵 타임머신</span>' : ''}
      </div>`;

    const c = document.getElementById('modal-map-canvas');
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, 256, 256);

    if (isDng) {
      const d = state.dungeon;
      const floor = d.floors[d.depth];
      const cell = Math.floor(256 / floor.width);
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          if (!floor.explored[y * floor.width + x]) continue;
          const t = floor.tiles[y * floor.width + x];
          ctx.fillStyle =
            t === DNG_TILES.WALL || t === DNG_TILES.SECRET_WALL
              ? '#505c78'
              : t === DNG_TILES.LADDER_UP
                ? '#6feaff'
                : t === DNG_TILES.LADDER_DOWN
                  ? '#e6be6a'
                  : '#1e2538';
          ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
        }
      }
      ctx.fillStyle = '#7dff9e';
      ctx.fillRect(d.x * cell + 2, d.y * cell + 2, cell - 5, cell - 5);
      return;
    }

    const tileColors = [
      '#142e57', '#245896', '#3d7340', '#264d2b', '#7d6846',
      '#6c7891', '#485936', '#9e815c', '#e64c4c', '#53a2ff',
      '#b563ff', '#53e084', '#6feaff',
    ];
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) {
        const t = this.engine.world.tiles[y * WORLD_W + x];
        ctx.fillStyle = tileColors[t] || '#3d7340';
        ctx.fillRect(x * 2, y * 2, 2, 2);
      }
    }
    // 주요 거점 강조
    for (const loc of this.engine.world.locations) {
      if (loc.type === 'time_machine' && !state.hero.princessRescued) continue;
      ctx.fillStyle =
        loc.type === 'castle' ? '#ff5959' :
        loc.type === 'town' ? '#63b3ff' :
        loc.type === 'dungeon' ? '#c578ff' :
        loc.type === 'time_machine' ? '#7ef3ff' : '#53e084';
      ctx.fillRect(loc.x * 2 - 1, loc.y * 2 - 1, 4, 4);
    }
    // 현재 위치
    ctx.fillStyle = '#ffef78';
    ctx.fillRect(state.overworld.x * 2 - 2, state.overworld.y * 2 - 2, 6, 6);
  }

  _renderSaveModal(titleEl, bodyEl) {
    titleEl.textContent = '모험 저장 / 불러오기 (Quit & Save [Q])';
    const slots = listSaveSlots();
    const canSave = Boolean(this.engine.state);

    const rows = slots
      .map((s) => {
        const label = s.slotKey === 'autosave' ? '자동 저장' : `슬롯 ${s.slotKey.slice(-1)}`;
        const info = s.exists
          ? `${s.summary.name} (Lv.${s.summary.level}) · ${s.summary.location} · 보석 ${s.summary.gemsCount}/4 · ${new Date(s.savedAt).toLocaleString()}`
          : '비어 있음';
        return `<tr>
          <td><strong>${label}</strong></td>
          <td>${info}</td>
          <td style="white-space:nowrap">
            ${canSave && s.slotKey !== 'autosave' ? `<button class="u5-btn small primary" data-save="${s.slotKey}">저장</button>` : ''}
            <button class="u5-btn small" data-load="${s.slotKey}" ${s.exists ? '' : 'disabled'}>불러오기</button>
            <button class="u5-btn small danger" data-del="${s.slotKey}" ${s.exists ? '' : 'disabled'}>삭제</button>
          </td>
        </tr>`;
      })
      .join('');

    bodyEl.innerHTML = `
      <table class="list-table"><tr><th>슬롯</th><th>저장 정보</th><th>동작</th></tr>${rows}</table>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
        ${canSave ? '<button id="btn-export-json" class="u5-btn">JSON 파일 내보내기</button>' : ''}
        <label class="u5-btn" style="display:inline-block">JSON 파일 가져오기 <input id="inp-import-json" type="file" accept=".json" style="display:none" /></label>
      </div>`;

    bodyEl.querySelectorAll('[data-save]').forEach((b) => {
      b.onclick = () => {
        saveToSlot(b.dataset.save, this.engine.serialize());
        this.engine._log(this.i18n.t('log.saved', { slot: b.dataset.save }), 'good');
        this.engine._emit();
        this._renderSaveModal(titleEl, bodyEl);
      };
    });
    bodyEl.querySelectorAll('[data-load]').forEach((b) => {
      b.onclick = () => {
        const loaded = loadFromSlot(b.dataset.load);
        if (loaded?.data) {
          this.onLoadedSave?.(loaded.data, b.dataset.load);
          this.closeModal();
        }
      };
    });
    bodyEl.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = () => {
        deleteSlot(b.dataset.del);
        this._renderSaveModal(titleEl, bodyEl);
      };
    });

    const expBtn = document.getElementById('btn-export-json');
    if (expBtn) expBtn.onclick = () => exportSaveJson(this.engine.serialize());

    const impInput = document.getElementById('inp-import-json');
    if (impInput) {
      impInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            const data = parsed.data || parsed;
            if (data?.hero) {
              this.onLoadedSave?.(data, 'JSON');
              this.closeModal();
            }
          } catch {
            alert('올바른 세이브 JSON 파일이 아닙니다.');
          }
        };
        reader.readAsText(file);
      };
    }
  }

  _renderHelpModal(titleEl, bodyEl) {
    titleEl.textContent = '울티마 V 기준 조작법 & 클리어 가이드';
    bodyEl.innerHTML = `
      <div class="dialogue-box">
        <div class="dialogue-speaker">핵심 클리어 목표 (소사리아 구원 여정)</div>
        1. <strong>브리티시 성</strong> 등 4개 왕성에서 퀘스트를 받아 던전 괴물을 토벌하고 <strong>4색 보석</strong>을 모으시오.<br/>
        2. 왕에게 금화를 <strong>헌금</strong>하거나 던전에서 귀환해 체력(HP)을 키우고 장비를 갖추시오.<br/>
        3. 레벨 3 이상에서 <strong>우주왕복선</strong>을 구입해 탑승([B]) → 발사([K]) 후 적 전투기 <strong>20기 격추(스페이스 에이스)</strong>!<br/>
        4. 성의 <strong>광대</strong>에게서 열쇠를 얻어 감옥의 <strong>공주</strong>를 구출하면 타임머신 좌표가 공개됩니다.<br/>
        5. <strong>타임머신</strong>으로 1,000년 전으로 이동해 <strong>불멸의 보석</strong>을 먼저 부순 뒤 <strong>몬데인</strong>을 쓰러뜨리시오!
      </div>
      <table class="list-table">
        <tr><th>키</th><th>울티마 V 표준 기능</th><th>키</th><th>울티마 V 표준 기능</th></tr>
        <tr><td>방향키 / 클릭</td><td>이동 / 1인칭 회전 / 조준</td><td>Enter</td><td>스마트 자동 행동 (입장·대화·공격)</td></tr>
        <tr><td>A / F</td><td>공격 / 탈것·우주선 포격</td><td>T / L</td><td>NPC 대화·상점 / 타일 살펴보기</td></tr>
        <tr><td>E / K / D</td><td>입장 / 사다리 오르기·우주발사 / 내려가기</td><td>I / S</td><td>횃불 점화 / 비밀문 탐색</td></tr>
        <tr><td>O / J / G</td><td>문·상자 열기 / 자물쇠 따기 / 줍기</td><td>B / X</td><td>탈것 탑승 / 하차</td></tr>
        <tr><td>R / M / C</td><td>장비 착용 / 마법서 / 주문 시전</td><td>Z / V / Q</td><td>상세 상태·일지 / 지도 / 저장</td></tr>
        <tr><td>Tab</td><td>던전 1인칭 3D ↔ 탑다운 2D 전환</td><td>H / N</td><td>야영·하이퍼점프 / 소리 음소거</td></tr>
      </table>`;
  }

  _renderVictoryModal(titleEl, bodyEl) {
    const h = this.engine.state.hero;
    titleEl.textContent = '✦ 승리! 소사리아의 구원자 ✦';
    bodyEl.innerHTML = `
      <div class="dialogue-box" style="text-align:center;padding:22px">
        <div style="font-size:22px;color:#f6dca0;margin-bottom:12px">★ 제1의 암흑기가 끝났습니다 ★</div>
        <p>불멸의 보석이 산산조각 나고 악의 마법사 <strong>몬데인</strong>은 역사의 어둠 속으로 사라졌습니다.</p>
        <p>위대한 영웅 <strong>${h.name}</strong> (레벨 ${h.level} · 총 ${this.engine.state.turn}턴 · 우주 격추 ${h.spaceKills}기)의 이름은<br/>
        소사리아와 다가올 브리타니아의 연대기에 영원히 기록될 것입니다.</p>
        <p style="color:#83d2e8;margin-top:16px">다음 여정: 《울티마 II: 여마법사의 복수》 (개발 예정)</p>
      </div>`;
  }
}
