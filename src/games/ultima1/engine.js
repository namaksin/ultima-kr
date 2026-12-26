import { computeVisibility } from '../../core/los.js';
import {
  RACES,
  CLASSES,
  WEAPONS,
  ARMORS,
  SPELLS,
  VEHICLES,
  MONSTERS,
  KINGS,
  LANDMARKS,
  PUB_RUMORS_KO,
  PUB_RUMORS_EN,
  getWeaponById,
  getArmorById,
  getVehicleById,
} from './data/definitions.js';
import { generateSosariaWorld, TILES, getContinentKey, WORLD_W, WORLD_H } from './data/worldgen.js';
import { buildCastleMap, buildTownMap, buildMondainCastleMap, INT_TILES } from './data/towngen.js';
import { generateDungeonFloor, DNG_TILES, DNG_W, DNG_H } from './data/dungeongen.js';

const DIRS = [
  { dx: 0, dy: -1, nameKo: '북', nameEn: 'N' },
  { dx: 1, dy: 0, nameKo: '동', nameEn: 'E' },
  { dx: 0, dy: 1, nameKo: '남', nameEn: 'S' },
  { dx: -1, dy: 0, nameKo: '서', nameEn: 'W' },
];

export class Ultima1Engine {
  constructor({ i18n, audio, onStateChange, onOpenModal, onVictory }) {
    this.i18n = i18n;
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.onOpenModal = onOpenModal;
    this.onVictory = onVictory;
    this.world = generateSosariaWorld();
    this.state = null;
    this.visibleSet = new Set();
    this.vfx = [];
  }

  t(key, params) {
    return this.i18n.t(key, params);
  }

  newGame({ name, raceId, classId, allocated }) {
    const race = RACES.find((r) => r.id === raceId) || RACES[0];
    const cls = CLASSES.find((c) => c.id === classId) || CLASSES[0];
    const stats = {};
    for (const k of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) {
      stats[k] = Math.max(5, 10 + (allocated[k] || 0) + (race.bonus[k] || 0) + (cls.bonus[k] || 0));
    }

    const startHp = 150 + stats.sta * 4;
    const spells = { ...cls.startSpells };
    const firstSpell = Object.keys(spells)[0] || null;

    this.state = {
      mode: 'overworld',
      turn: 0,
      victory: false,
      hero: {
        name: (name || '아바타').trim(),
        raceId: race.id,
        classId: cls.id,
        level: 1,
        xp: 0,
        hp: startHp,
        hpCap: Math.max(startHp, 250),
        food: 200,
        gold: 120,
        torches: 6,
        keys: 0,
        torchTurns: 0,
        shieldTurns: 0,
        stats,
        weaponId: cls.startWeapon,
        armorId: cls.startArmor,
        spellId: firstSpell,
        vehicleId: 'foot',
        ownedWeapons: ['hands', cls.startWeapon],
        ownedArmors: ['skin', cls.startArmor],
        ownedVehicles: ['foot'],
        spells,
        gems: { red: false, green: false, blue: false, white: false },
        activeQuests: {},
        slainTypes: {},
        visitedLandmarks: {},
        princessRescued: false,
        spaceKills: 0,
        spaceAce: false,
      },
      overworld: {
        x: this.world.startPos.x,
        y: this.world.startPos.y,
        explored: Array.from(new Uint8Array(WORLD_W * WORLD_H)),
        enemies: this._initialOverworldEnemies(),
        parkedVehicles: [],
      },
      interior: null,
      dungeon: null,
      space: null,
      pendingAction: null,
      logs: [],
      locationLabel: '',
    };

    this._log(this.t('log.welcome', { name: this.state.hero.name }), 'system');
    this._recomputeVisibility();
    this._syncLocationLabel();
    this.audio.playBgm('overworld');
    this._emit();
  }

  _initialOverworldEnemies() {
    const list = [];
    const seeds = [
      { id: 'goblin', x: 26, y: 31 },
      { id: 'thief', x: 37, y: 27 },
      { id: 'skeleton', x: 25, y: 27 },
      { id: 'orc', x: 36, y: 38 },
      { id: 'ness_creature', x: 52, y: 32 },
      { id: 'giant_squid', x: 64, y: 40 },
      { id: 'orc', x: 90, y: 31 },
      { id: 'wandering_warlock', x: 96, y: 90 },
    ];
    seeds.forEach((s, i) => {
      const def = MONSTERS[s.id];
      list.push({
        uid: `ow_${i}`,
        monsterId: s.id,
        x: s.x,
        y: s.y,
        hp: def.hp,
        maxHp: def.hp,
        atk: def.atk,
        def: def.def,
        xp: def.xp,
        gold: def.gold,
        water: def.water,
        range: def.range || 1,
        sprite: def.sprite,
      });
    });
    return list;
  }

  serialize() {
    if (!this.state) return null;
    this._syncLocationLabel();
    // Deep clone safely
    const clone = JSON.parse(JSON.stringify(this.state));
    // Compact interior/dungeon Uint8Arrays if present
    if (clone.interior?.tiles) clone.interior.tiles = Array.from(this.state.interior.tiles);
    if (clone.dungeon?.floors) {
      for (const d of Object.keys(clone.dungeon.floors)) {
        clone.dungeon.floors[d].tiles = Array.from(this.state.dungeon.floors[d].tiles);
        clone.dungeon.floors[d].explored = Array.from(this.state.dungeon.floors[d].explored);
      }
    }
    return clone;
  }

  deserialize(snapshot) {
    const s = JSON.parse(JSON.stringify(snapshot));
    if (s.interior?.tiles) s.interior.tiles = new Uint8Array(s.interior.tiles);
    if (s.dungeon?.floors) {
      for (const d of Object.keys(s.dungeon.floors)) {
        s.dungeon.floors[d].tiles = new Uint8Array(s.dungeon.floors[d].tiles);
        s.dungeon.floors[d].explored = new Uint8Array(s.dungeon.floors[d].explored);
      }
    }
    this.state = s;
    this.state.pendingAction = null;
    this._recomputeVisibility();
    this._syncLocationLabel();
    this._playModeBgm();
    this._emit();
  }

  _playModeBgm() {
    if (!this.state) return;
    if (this.state.mode === 'overworld') this.audio.playBgm('overworld');
    else if (this.state.mode === 'interior') this.audio.playBgm('town');
    else if (this.state.mode === 'dungeon') this.audio.playBgm('dungeon');
    else if (this.state.mode === 'space') this.audio.playBgm('space');
    else if (this.state.mode === 'mondain') this.audio.playBgm('mondain');
  }

  _emit() {
    this._syncLocationLabel();
    this.onStateChange?.(this.state, this.visibleSet);
  }

  _syncLocationLabel() {
    if (!this.state) return;
    const isKo = this.i18n.lang === 'ko';
    if (this.state.mode === 'overworld') {
      const ck = getContinentKey(this.state.overworld.x, this.state.overworld.y);
      const prefix = isKo ? '소사리아' : 'Sosaria';
      this.state.locationLabel = `${prefix} — ${this.t(`continent.${ck}`)}`;
    } else if (this.state.mode === 'interior' || this.state.mode === 'mondain') {
      this.state.locationLabel = isKo ? this.state.interior.nameKo : this.state.interior.nameEn;
    } else if (this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const nm = isKo ? d.nameKo : d.nameEn;
      this.state.locationLabel = `${nm} — ${isKo ? `지하 ${d.depth}층` : `Level ${d.depth}`}`;
    } else if (this.state.mode === 'space') {
      const sp = this.state.space;
      this.state.locationLabel = isKo
        ? `소사리아 궤도 우주 — 구역 (${sp.sx + 1}, ${sp.sy + 1})`
        : `Sosaria Orbit — Sector (${sp.sx + 1}, ${sp.sy + 1})`;
    }
  }

  _log(text, kind = 'normal') {
    if (!this.state) return;
    this.state.logs.push({ text, kind, turn: this.state.turn });
    if (this.state.logs.length > 80) this.state.logs.shift();
  }

  _addVfx(vfx) {
    this.vfx.push({ ...vfx, bornAt: performance.now(), duration: vfx.duration || 360 });
  }

  _recomputeVisibility() {
    if (!this.state) return;
    const m = this.state.mode;
    if (m === 'overworld') {
      const { x, y, explored } = this.state.overworld;
      const radius = 8;
      this.visibleSet = computeVisibility(x, y, radius, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return true;
        const tile = this.world.tiles[ty * WORLD_W + tx];
        return tile === TILES.MOUNTAIN || tile === TILES.FOREST;
      });
      for (const key of this.visibleSet) {
        const [kx, ky] = key.split(',').map(Number);
        if (kx >= 0 && ky >= 0 && kx < WORLD_W && ky < WORLD_H) {
          explored[ky * WORLD_W + kx] = 1;
        }
      }
    } else if (m === 'interior' || m === 'mondain') {
      const map = this.state.interior;
      const radius = m === 'mondain' ? 9 : 8;
      this.visibleSet = computeVisibility(map.playerX, map.playerY, radius, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
        const tile = map.tiles[ty * map.width + tx];
        return tile === INT_TILES.WALL || tile === INT_TILES.DOOR_CLOSED || tile === INT_TILES.DOOR_LOCKED;
      });
    } else if (m === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      const radius = this.state.hero.torchTurns > 0 ? 5 : 2;
      this.visibleSet = computeVisibility(d.x, d.y, radius, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return true;
        const tile = floor.tiles[ty * floor.width + tx];
        return tile === DNG_TILES.WALL || tile === DNG_TILES.SECRET_WALL || tile === DNG_TILES.DOOR;
      });
      for (const key of this.visibleSet) {
        const [kx, ky] = key.split(',').map(Number);
        if (kx >= 0 && ky >= 0 && kx < floor.width && ky < floor.height) {
          floor.explored[ky * floor.width + kx] = 1;
        }
      }
    } else {
      this.visibleSet = new Set();
    }
  }

  // ==================== Action Dispatcher ====================

  handleAction(action) {
    if (!this.state || this.state.victory) return;
    this.audio.unlock();

    if (action.type === 'cancel') {
      if (this.state.pendingAction) {
        this.state.pendingAction = null;
        this._log(this.i18n.lang === 'ko' ? '명령을 취소했다.' : 'Cancelled.', 'system');
        this._emit();
      }
      return;
    }

    if (action.type === 'dir') {
      this._handleDirection(action.dx, action.dy);
      return;
    }

    if (action.type === 'command') {
      this._handleCommand(action.command);
    }
  }

  handleCanvasClick(tileX, tileY) {
    if (!this.state || this.state.victory) return;
    this.audio.unlock();

    if (this.state.mode === 'space') {
      if (this.state.space.submode === 'combat') {
        this._fireSpaceLaser();
      }
      return;
    }

    if (this.state.mode === 'dungeon' && this.state.dungeon.viewMode === '3d') {
      // 1인칭 뷰 클릭 시 전방 스마트 액션
      this._handleCommand('smart_action');
      return;
    }

    const pos = this.getPlayerPos();
    const dx = tileX - pos.x;
    const dy = tileY - pos.y;

    if (this.state.pendingAction?.type === 'look') {
      this.state.pendingAction.cx = tileX;
      this.state.pendingAction.cy = tileY;
      this._inspectTile(tileX, tileY);
      this._emit();
      return;
    }

    if (dx === 0 && dy === 0) {
      this._handleCommand('smart_action');
      return;
    }

    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
    this._handleDirection(stepX, stepY);
  }

  getPlayerPos() {
    if (!this.state) return { x: 0, y: 0 };
    if (this.state.mode === 'overworld') return { x: this.state.overworld.x, y: this.state.overworld.y };
    if (this.state.mode === 'interior' || this.state.mode === 'mondain') {
      return { x: this.state.interior.playerX, y: this.state.interior.playerY };
    }
    if (this.state.mode === 'dungeon') return { x: this.state.dungeon.x, y: this.state.dungeon.y };
    return { x: 0, y: 0 };
  }

  _handleDirection(dx, dy) {
    const pending = this.state.pendingAction;
    if (pending) {
      if (pending.type === 'look') {
        pending.cx += dx;
        pending.cy += dy;
        this._inspectTile(pending.cx, pending.cy);
        this._emit();
        return;
      }
      if (pending.type === 'dir_cmd') {
        const cmd = pending.cmd;
        this.state.pendingAction = null;
        this._executeDirectionalCommand(cmd, dx, dy);
        return;
      }
    }

    const mode = this.state.mode;
    if (mode === 'overworld') this._moveOverworld(dx, dy);
    else if (mode === 'interior' || mode === 'mondain') this._moveInterior(dx, dy);
    else if (mode === 'dungeon') this._moveDungeon(dx, dy);
    else if (mode === 'space') this._moveSpace(dx, dy);
  }

  _handleCommand(cmd) {
    const mode = this.state.mode;
    const isKo = this.i18n.lang === 'ko';

    if (cmd === 'mute') {
      const muted = this.audio.toggleMute();
      this._log(muted ? (isKo ? '소리를 껐다.' : 'Sound OFF.') : (isKo ? '소리를 켰다.' : 'Sound ON.'), 'system');
      this._emit();
      return;
    }
    if (cmd === 'help') { this.onOpenModal?.('help'); return; }
    if (cmd === 'ztats') { this.onOpenModal?.('ztats'); return; }
    if (cmd === 'ready') { this.onOpenModal?.('ready'); return; }
    if (cmd === 'magic') { this.onOpenModal?.('magic'); return; }
    if (cmd === 'quit_save') { this.onOpenModal?.('save'); return; }
    if (cmd === 'view') {
      if (mode === 'space') {
        if (this.state.space.submode === 'combat') {
          this._log(isKo ? '교전 중에는 구역 지도로 전환할 수 없다!' : 'Cannot switch view in combat!', 'warn');
        } else {
          this._log(isKo ? '우주 구역 레이더: 녹색 십자=우주정거장, 붉은 점=적 편대' : 'Green Cross = Starport, Red Dot = Enemy Squadron', 'info');
        }
        this._emit();
        return;
      }
      this.onOpenModal?.('map');
      return;
    }

    if (cmd === 'toggle_dungeon_view' && mode === 'dungeon') {
      this.state.dungeon.viewMode = this.state.dungeon.viewMode === '3d' ? 'topdown' : '3d';
      this._log(
        this.state.dungeon.viewMode === '3d'
          ? (isKo ? '던전 시점: 울티마 V 1인칭 3D + 오토맵' : 'Dungeon View: 1st-Person 3D + Automap')
          : (isKo ? '던전 시점: 탑다운 2D + 횃불 시야' : 'Dungeon View: Top-Down 2D + Torch LOS'),
        'system'
      );
      this._emit();
      return;
    }

    if (cmd === 'pass') {
      if (mode === 'space' && this.state.space.submode === 'combat') {
        this._fireSpaceLaser();
        return;
      }
      this._log(this.t('log.pass'), 'normal');
      this._advanceTurn();
      return;
    }

    if (cmd === 'ignite') {
      if (this.state.hero.torches <= 0) {
        this._log(this.t('log.torch_none'), 'warn');
      } else {
        this.state.hero.torches--;
        this.state.hero.torchTurns = 120;
        this.audio.sfx('spell');
        this._log(this.t('log.torch_lit', { left: this.state.hero.torches }), 'good');
        this._recomputeVisibility();
      }
      this._emit();
      return;
    }

    if (cmd === 'look') {
      if (mode === 'space') {
        this._log(isKo ? '광활한 소사리아 궤도 우주 공간이다.' : 'Deep orbit above Sosaria.', 'info');
        this._emit();
        return;
      }
      const pos = this.getPlayerPos();
      this.state.pendingAction = {
        type: 'look',
        cx: pos.x,
        cy: pos.y,
        prompt: isKo ? '[조사 모드] 방향키/클릭으로 대상을 살펴보시오 (Esc 종료)' : '[LOOK] Move cursor to inspect (Esc to exit)',
      };
      this._inspectTile(pos.x, pos.y);
      this._emit();
      return;
    }

    if (cmd === 'enter') {
      this._tryEnter();
      return;
    }

    if (cmd === 'klimb') {
      this._tryKlimb('up');
      return;
    }

    if (cmd === 'descend') {
      this._tryKlimb('down');
      return;
    }

    if (cmd === 'board') {
      this._tryBoard();
      return;
    }

    if (cmd === 'exit_vehicle') {
      this._tryExitVehicle();
      return;
    }

    if (cmd === 'search') {
      this._trySearch();
      return;
    }

    if (cmd === 'hole_up') {
      if (mode === 'space') {
        this._spaceHyperjump();
      } else {
        this._tryCamp();
      }
      return;
    }

    if (cmd === 'use') {
      this._tryUse();
      return;
    }

    if (cmd === 'fire') {
      if (mode === 'space') {
        this._fireSpaceLaser();
        return;
      }
      this._startDirectionalCommand('fire', isKo ? '[포격/발사] 방향을 선택하시오 (Esc 취소)' : '[FIRE] Choose direction');
      return;
    }

    if (cmd === 'cast') {
      this._tryCast();
      return;
    }

    if (cmd === 'smart_action') {
      this._trySmartAction();
      return;
    }

    // Directional U5 Commands
    if (cmd === 'attack') {
      if (mode === 'dungeon' && this.state.dungeon.viewMode === '3d') {
        const d = DIRS[this.state.dungeon.facing];
        this._executeDirectionalCommand('attack', d.dx, d.dy);
      } else {
        this._startDirectionalCommand('attack', isKo ? '[공격] 방향을 선택하시오 (Esc 취소)' : '[ATTACK] Choose direction');
      }
      return;
    }
    if (cmd === 'talk') {
      this._tryTalkQuickOrPrompt();
      return;
    }
    if (cmd === 'open') {
      if (mode === 'dungeon' && this.state.dungeon.viewMode === '3d') {
        const d = DIRS[this.state.dungeon.facing];
        this._executeDirectionalCommand('open', d.dx, d.dy);
      } else {
        this._startDirectionalCommand('open', isKo ? '[열기] 문이나 상자 방향을 선택하시오' : '[OPEN] Choose direction');
      }
      return;
    }
    if (cmd === 'jimmy') {
      this._startDirectionalCommand('jimmy', isKo ? '[자물쇠 따기] 잠긴 문 방향을 선택하시오' : '[JIMMY] Choose locked door direction');
      return;
    }
    if (cmd === 'get') {
      this._tryGet();
      return;
    }
    if (cmd === 'steal') {
      this._startDirectionalCommand('steal', isKo ? '[훔치기 - 주의: 경비병 적대] 대상 방향을 선택하시오' : '[STEAL - Warning] Choose direction');
      return;
    }
    if (cmd === 'push') {
      this._log(isKo ? '울티마 1에는 밀 수 있는 오브젝트가 적다. (울티마 5 표준 예약 명령)' : 'Nothing movable here.', 'info');
      this._emit();
    }
  }

  _startDirectionalCommand(cmd, prompt) {
    this.state.pendingAction = { type: 'dir_cmd', cmd, prompt };
    this._emit();
  }

  // ==================== Overworld Movement & Spawning ====================

  _canEnterOverworldTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return false;
    const tile = this.world.tiles[ty * WORLD_W + tx];
    const veh = getVehicleById(this.state.hero.vehicleId);
    if (veh.fly) return true;
    const isWater = tile === TILES.DEEP_WATER || tile === TILES.SHALLOW_WATER;
    if (isWater) return veh.water;
    if (tile === TILES.MOUNTAIN) return false;
    return veh.land;
  }

  _moveOverworld(dx, dy) {
    const ow = this.state.overworld;
    const nx = ow.x + dx;
    const ny = ow.y + dy;

    // 적과 부딪히면 바로 공격
    const enemy = ow.enemies.find((e) => e.x === nx && e.y === ny);
    if (enemy) {
      this._attackOverworldTarget(enemy, dx, dy);
      return;
    }

    if (!this._canEnterOverworldTile(nx, ny)) {
      this.audio.sfx('bump');
      this._log(this.t('log.blocked'), 'warn');
      this._emit();
      return;
    }

    ow.x = nx;
    ow.y = ny;
    this.audio.sfx('step');

    const loc = this.world.locMap.get(`${nx},${ny}`);
    if (loc) {
      const nm = this.i18n.lang === 'ko' ? loc.nameKo : loc.nameEn;
      this._log(
        this.i18n.lang === 'ko'
          ? `${nm} 앞에 도착했다. [E] 또는 [Enter]로 입장할 수 있다.`
          : `Arrived at ${nm}. Press [E] or [Enter] to enter.`,
        'info'
      );
    }

    this._advanceTurn();
  }

  // ==================== Interior (Town / Castle / Mondain) ====================

  _moveInterior(dx, dy) {
    const map = this.state.interior;
    const nx = map.playerX + dx;
    const ny = map.playerY + dy;

    // 맵 경계 밖으로 나가면 오버월드 복귀 (몬데인의 성 제외)
    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
      if (this.state.mode === 'mondain') {
        this._log(this.i18n.lang === 'ko' ? '몬데인을 쓰러뜨리기 전에는 돌아갈 수 없다!' : 'You cannot flee from Mondain!', 'warn');
        this._emit();
        return;
      }
      const placeName = this.i18n.lang === 'ko' ? map.nameKo : map.nameEn;
      this.state.mode = 'overworld';
      this.state.interior = null;
      this._log(this.t('log.leave_place', { place: placeName }), 'system');
      this.audio.playBgm('overworld');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    // NPC 충돌
    const npc = map.npcs.find((n) => n.hp > 0 && n.x === nx && n.y === ny);
    if (npc) {
      if (npc.hostile) {
        this._attackInteriorNpc(npc);
      } else {
        this._openNpcInteraction(npc);
      }
      return;
    }

    const tile = map.tiles[ny * map.width + nx];
    if (tile === INT_TILES.DOOR_CLOSED) {
      map.tiles[ny * map.width + nx] = INT_TILES.DOOR_OPEN;
      this.audio.sfx('door');
      this._log(this.t('log.door_open'), 'normal');
      this._recomputeVisibility();
      this._emit();
      return;
    }
    if (tile === INT_TILES.DOOR_LOCKED) {
      this.audio.sfx('bump');
      this._log(this.t('log.door_locked'), 'warn');
      this._emit();
      return;
    }
    if (tile === INT_TILES.GEM_IMMORTALITY) {
      this._attackGemOfImmortality();
      return;
    }
    if (tile === INT_TILES.CHEST) {
      this._openInteriorChest(nx, ny);
      return;
    }
    if (
      tile === INT_TILES.WALL ||
      tile === INT_TILES.BARS ||
      tile === INT_TILES.COUNTER ||
      tile === INT_TILES.WATER ||
      tile === INT_TILES.FORCEFIELD
    ) {
      this.audio.sfx('bump');
      this._log(this.t('log.blocked'), 'warn');
      this._emit();
      return;
    }

    map.playerX = nx;
    map.playerY = ny;
    this.audio.sfx('step');
    this._advanceTurn();
  }

  // ==================== Dungeon Movement ====================

  _moveDungeon(dx, dy) {
    const d = this.state.dungeon;
    const floor = d.floors[d.depth];

    let stepDx = dx;
    let stepDy = dy;

    if (d.viewMode === '3d') {
      // 1인칭 조작: 좌/우는 90도 회전, 상은 전진, 하는 후진
      if (dx === -1) {
        d.facing = (d.facing + 3) % 4;
        this._emit();
        return;
      }
      if (dx === 1) {
        d.facing = (d.facing + 1) % 4;
        this._emit();
        return;
      }
      const fwd = DIRS[d.facing];
      if (dy === -1) {
        stepDx = fwd.dx;
        stepDy = fwd.dy;
      } else if (dy === 1) {
        stepDx = -fwd.dx;
        stepDy = -fwd.dy;
      }
    } else {
      // 탑다운 모드에서는 이동 방향을 facing에도 반영
      if (dy === -1) d.facing = 0;
      else if (dx === 1) d.facing = 1;
      else if (dy === 1) d.facing = 2;
      else if (dx === -1) d.facing = 3;
    }

    const nx = d.x + stepDx;
    const ny = d.y + stepDy;

    const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === nx && e.y === ny);
    if (enemy) {
      this._attackDungeonEnemy(enemy);
      return;
    }

    if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) {
      this.audio.sfx('bump');
      return;
    }

    const tile = floor.tiles[ny * floor.width + nx];
    if (tile === DNG_TILES.WALL || tile === DNG_TILES.SECRET_WALL) {
      this.audio.sfx('bump');
      this._log(this.t('log.blocked'), 'warn');
      this._emit();
      return;
    }

    if (tile === DNG_TILES.DOOR) {
      floor.tiles[ny * floor.width + nx] = DNG_TILES.FLOOR;
      this.audio.sfx('door');
      this._log(this.t('log.door_open'), 'normal');
    }

    d.x = nx;
    d.y = ny;
    this.audio.sfx('step');

    if (tile === DNG_TILES.CHEST || tile === DNG_TILES.COFFIN) {
      this._lootDungeonContainer(nx, ny, tile);
    } else if (tile === DNG_TILES.LADDER_UP) {
      this._log(
        this.i18n.lang === 'ko'
          ? '위로 올라가는 사다리가 있다. [K] 또는 [Enter]로 올라갈 수 있다.'
          : 'Ladder Up here. Press [K] or [Enter] to climb.',
        'info'
      );
    } else if (tile === DNG_TILES.LADDER_DOWN) {
      this._log(
        this.i18n.lang === 'ko'
          ? '아래로 내려가는 사다리가 있다. [D] 또는 [Enter]로 내려갈 수 있다.'
          : 'Ladder Down here. Press [D] or [Enter] to descend.',
        'info'
      );
    }

    this._advanceTurn();
  }

  // ==================== Space Mode ====================

  _enterSpace() {
    this.state.mode = 'space';
    this.state.space = {
      submode: 'sector',
      sx: 4,
      sy: 4,
      fuel: 100,
      hull: 100,
      maxHull: 100,
      starports: [
        { x: 4, y: 4 },
        { x: 1, y: 2 },
        { x: 7, y: 6 },
      ],
      squadrons: this._spawnSpaceSquadrons(),
      combat: null,
    };
    this.audio.sfx('fanfare');
    this.audio.playBgm('space');
    this._log(this.t('log.space_launch'), 'good');
    this._log(
      this.i18n.lang === 'ko'
        ? '[우주 조작] 방향키: 구역 이동 / 적 편대 조우 시 1인칭 전투([F]/[Space] 레이저) / [U] 소사리아 착륙 / [H] 하이퍼점프'
        : '[SPACE] Arrows: Move/Aim, [F]/[Space]: Fire Lasers, [H]: Hyperjump, [U]: Land on Sosaria',
      'info'
    );
    this._emit();
  }

  _spawnSpaceSquadrons() {
    const sq = [];
    const coords = [
      [2, 2], [6, 2], [3, 5], [7, 3], [1, 6], [5, 7], [8, 5], [4, 1], [6, 7], [2, 7],
    ];
    coords.forEach(([x, y], i) => {
      sq.push({ id: `sq_${i}`, x, y, count: 3 });
    });
    return sq;
  }

  _moveSpace(dx, dy) {
    const sp = this.state.space;
    if (sp.submode === 'combat') {
      const c = sp.combat;
      c.reticleX = Math.max(-1, Math.min(1, c.reticleX + dx * 0.22));
      c.reticleY = Math.max(-0.8, Math.min(0.8, c.reticleY + dy * 0.22));
      this._stepSpaceCombat(false);
      this._emit();
      return;
    }

    const nx = sp.sx + dx;
    const ny = sp.sy + dy;
    if (nx < 0 || ny < 0 || nx > 8 || ny > 8) {
      this.audio.sfx('bump');
      return;
    }
    sp.sx = nx;
    sp.sy = ny;
    sp.fuel = Math.max(0, sp.fuel - 2);
    this.audio.sfx('step');

    const port = sp.starports.find((p) => p.x === nx && p.y === ny);
    if (port) {
      sp.fuel = 100;
      sp.hull = sp.maxHull;
      this.audio.sfx('coin');
      this._log(
        this.i18n.lang === 'ko'
          ? '우주정거장에 도킹했다! 연료와 선체가 100% 보급되었다.'
          : 'Docked at Starport! Fuel & Hull restored to 100%.',
        'good'
      );
    }

    const sq = sp.squadrons.find((s) => s.x === nx && s.y === ny && s.count > 0);
    if (sq) {
      this._startSpaceCombat(sq);
    }
    this._emit();
  }

  _spaceHyperjump() {
    const sp = this.state.space;
    if (sp.submode === 'combat') {
      sp.submode = 'sector';
      sp.combat = null;
      this._log(this.i18n.lang === 'ko' ? '긴급 하이퍼점프로 교전을 이탈했다!' : 'Emergency Hyperjump away from combat!', 'warn');
      this._emit();
      return;
    }
    sp.sx = Math.floor(Math.random() * 9);
    sp.sy = Math.floor(Math.random() * 9);
    sp.fuel = Math.max(5, sp.fuel - 10);
    if (sp.squadrons.every((s) => s.count <= 0)) {
      sp.squadrons = this._spawnSpaceSquadrons();
    }
    this.audio.sfx('spell');
    this._log(
      this.i18n.lang === 'ko'
        ? `하이퍼점프 완료! 구역 (${sp.sx + 1}, ${sp.sy + 1})로 도약했다.`
        : `Hyperjumped to Sector (${sp.sx + 1}, ${sp.sy + 1}).`,
      'info'
    );
    const sq = sp.squadrons.find((s) => s.x === sp.sx && s.y === sp.sy && s.count > 0);
    if (sq) this._startSpaceCombat(sq);
    this._emit();
  }

  _startSpaceCombat(squadron) {
    const sp = this.state.space;
    sp.submode = 'combat';
    const enemies = [];
    for (let i = 0; i < squadron.count; i++) {
      enemies.push({
        id: `ef_${i}`,
        x: (i - 1) * 0.45 + (Math.random() - 0.5) * 0.15,
        y: (Math.random() - 0.5) * 0.4,
        z: 0.35 + i * 0.22,
        vx: (Math.random() < 0.5 ? -1 : 1) * 0.08,
        vy: (Math.random() - 0.5) * 0.06,
        hp: 2,
      });
    }
    sp.combat = {
      squadronId: squadron.id,
      reticleX: 0,
      reticleY: 0,
      enemies,
      laserFlash: 0,
      shieldFlash: 0,
      explosions: [],
    };
    this._log(
      this.i18n.lang === 'ko'
        ? `적 우주 전투기 ${squadron.count}기 출현! 방향키로 조준 후 [F] 또는 [Space]로 발사하라!`
        : `${squadron.count} enemy fighters detected! Aim with Arrows & Fire with [F]/[Space]!`,
      'combat'
    );
  }

  _fireSpaceLaser() {
    const sp = this.state.space;
    if (sp.submode !== 'combat' || !sp.combat) {
      this._log(this.i18n.lang === 'ko' ? '현재 사격할 적이 없다. 붉은 편대 구역으로 이동하시오.' : 'No enemies in sight.', 'info');
      this._emit();
      return;
    }
    this.audio.sfx('laser');
    this._stepSpaceCombat(true);
    this._emit();
  }

  _stepSpaceCombat(fired) {
    const sp = this.state.space;
    const c = sp.combat;
    if (!c) return;
    c.laserFlash = fired ? performance.now() : c.laserFlash;

    if (fired) {
      // 조준선 반경 내 가장 가까운 적 명중 판정
      let hit = null;
      let bestDist = 0.26;
      for (const e of c.enemies) {
        const dist = Math.hypot(e.x - c.reticleX, e.y - c.reticleY);
        if (dist < bestDist) {
          bestDist = dist;
          hit = e;
        }
      }
      if (hit) {
        hit.hp--;
        if (hit.hp <= 0) {
          c.explosions.push({ x: hit.x, y: hit.y, bornAt: performance.now() });
          c.enemies = c.enemies.filter((e) => e !== hit);
          this.state.hero.spaceKills++;
          this.state.hero.xp += 35;
          this.state.hero.gold += 30;
          this.audio.sfx('kill');
          this._log(
            this.i18n.lang === 'ko'
              ? `적 우주 전투기 격추! (총 격추: ${this.state.hero.spaceKills}/20)`
              : `Enemy fighter destroyed! (${this.state.hero.spaceKills}/20)`,
            'good'
          );
          if (this.state.hero.spaceKills >= 20 && !this.state.hero.spaceAce) {
            this.state.hero.spaceAce = true;
            this.audio.sfx('fanfare');
            this._log(this.t('log.space_ace'), 'good');
          }
          this._checkLevelUp();
        } else {
          this.audio.sfx('hit');
          this._log(this.i18n.lang === 'ko' ? '적 전투기에 레이저 명중!' : 'Direct hit on enemy fighter!', 'combat');
        }
      } else {
        this._log(this.i18n.lang === 'ko' ? '레이저가 빗나갔다. 조준선을 적기 중앙에 맞추라!' : 'Laser missed!', 'normal');
      }
    }

    // 남은 적기 기동 및 반격
    for (const e of c.enemies) {
      e.x += e.vx;
      e.y += e.vy;
      if (e.x < -0.78 || e.x > 0.78) e.vx *= -1;
      if (e.y < -0.55 || e.y > 0.55) e.vy *= -1;
      if (Math.random() < 0.28) {
        const dmg = 6 + Math.floor(Math.random() * 6);
        sp.hull = Math.max(0, sp.hull - dmg);
        c.shieldFlash = performance.now();
        this.audio.sfx('hurt');
        this._log(
          this.i18n.lang === 'ko'
            ? `적기 반격으로 선체 -${dmg} (남은 선체: ${sp.hull})`
            : `Enemy laser hit hull -${dmg} (Hull: ${sp.hull})`,
          'combat'
        );
      }
    }

    if (sp.hull <= 0) {
      sp.submode = 'sector';
      sp.combat = null;
      this.state.mode = 'overworld';
      this.state.hero.hp = Math.max(20, Math.floor(this.state.hero.hp * 0.5));
      this._log(this.i18n.lang === 'ko' ? '선체 파손! 비상 탈출 포드로 소사리아에 귀환했다!' : 'Hull critical! Emergency return to Sosaria!', 'warn');
      this.audio.playBgm('overworld');
      this._recomputeVisibility();
      return;
    }

    if (c.enemies.length === 0) {
      const sq = sp.squadrons.find((s) => s.id === c.squadronId);
      if (sq) sq.count = 0;
      sp.submode = 'sector';
      sp.combat = null;
      if (sp.squadrons.every((s) => s.count <= 0)) {
        sp.squadrons = this._spawnSpaceSquadrons();
      }
      this._log(this.i18n.lang === 'ko' ? '구역의 적 편대를 전멸시켰다!' : 'Sector cleared of hostiles!', 'good');
    }
  }

  // ==================== Commands Implementation ====================

  _tryEnter() {
    if (this.state.mode !== 'overworld') {
      this._log(this.i18n.lang === 'ko' ? '여기서는 입장할 곳이 없다.' : 'Nothing to enter here.', 'info');
      this._emit();
      return;
    }
    const { x, y } = this.state.overworld;
    const loc = this.world.locMap.get(`${x},${y}`);
    if (!loc) {
      this._log(this.i18n.lang === 'ko' ? '성, 마을, 던전, 기념비 위에서 [E]를 누르시오.' : 'Stand on a Castle, Town, Dungeon, or Landmark.', 'info');
      this._emit();
      return;
    }

    const name = this.i18n.lang === 'ko' ? loc.nameKo : loc.nameEn;

    if (loc.type === 'castle') {
      const map = buildCastleMap(loc);
      map.playerX = map.entryPos.x;
      map.playerY = map.entryPos.y;
      if (this.state.hero.princessRescued) {
        map.npcs = map.npcs.filter((n) => n.role !== 'princess');
      }
      this.state.mode = 'interior';
      this.state.interior = map;
      this._log(this.t('log.enter_place', { place: name }), 'system');
      this.audio.playBgm('town');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if (loc.type === 'town') {
      const map = buildTownMap(loc);
      map.playerX = map.entryPos.x;
      map.playerY = map.entryPos.y;
      this.state.mode = 'interior';
      this.state.interior = map;
      this._log(this.t('log.enter_place', { place: name }), 'system');
      this.audio.playBgm('town');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if (loc.type === 'dungeon') {
      const floor1 = generateDungeonFloor(loc.id, loc.seed, 1);
      this.state.mode = 'dungeon';
      this.state.dungeon = {
        locId: loc.id,
        nameKo: loc.nameKo,
        nameEn: loc.nameEn,
        seed: loc.seed,
        depth: 1,
        x: floor1.upPos.x,
        y: floor1.upPos.y,
        facing: 1,
        killsThisRun: 0,
        viewMode: '3d',
        floors: { 1: floor1 },
      };
      this._log(this.t('log.enter_place', { place: name }), 'system');
      this._log(
        this.i18n.lang === 'ko'
          ? '어두운 던전이다! [I] 횃불 점화, [Tab] 1인칭/탑다운 전환, [K]/[D] 사다리 이동.'
          : 'Dark dungeon! [I] Ignite Torch, [Tab] toggle 3D/Top-Down, [K]/[D] Ladders.',
        'info'
      );
      this.audio.playBgm('dungeon');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if (loc.type === 'landmark') {
      const lm = LANDMARKS.find((l) => l.id === loc.id);
      if (lm) {
        if (this.state.hero.visitedLandmarks[lm.id]) {
          this._log(
            this.i18n.lang === 'ko'
              ? `${lm.nameKo}: 이미 고대의 축복을 받은 장소다.`
              : `${lm.nameEn}: You have already received this blessing.`,
            'info'
          );
        } else {
          this.state.hero.visitedLandmarks[lm.id] = true;
          const b = lm.bonus;
          for (const st of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) {
            if (b[st]) this.state.hero.stats[st] += b[st];
          }
          if (b.gold) this.state.hero.gold += b.gold;
          if (b.food) this.state.hero.food += b.food;
          if (b.weapon && !this.state.hero.ownedWeapons.includes(b.weapon)) {
            this.state.hero.ownedWeapons.push(b.weapon);
          }
          if (b.spell) {
            this.state.hero.spells[b.spell] = (this.state.hero.spells[b.spell] || 0) + 3;
          }
          this.audio.sfx('fanfare');
          this._log(this.t('log.landmark_bonus', { name: lm.nameKo, bonus: lm.bonusTextKo }), 'good');
        }
      }
      this._emit();
      return;
    }

    if (loc.type === 'time_machine') {
      const gemsOwned = Object.values(this.state.hero.gems).filter(Boolean).length;
      if (gemsOwned < 4 || !this.state.hero.spaceAce) {
        this._log(this.t('log.time_machine_locked', { gems: gemsOwned }), 'warn');
        this._emit();
        return;
      }
      // 1,000년 전 몬데인의 성으로 시간 도약!
      const map = buildMondainCastleMap();
      map.playerX = map.entryPos.x;
      map.playerY = map.entryPos.y;
      this.state.mode = 'mondain';
      this.state.interior = map;
      this.audio.sfx('fanfare');
      this.audio.playBgm('mondain');
      this._log(this.t('log.time_travel'), 'good');
      this._log(
        this.i18n.lang === 'ko'
          ? '제단 위의 [불멸의 보석]을 먼저 공격해 파괴한 뒤 몬데인을 쓰러뜨려라!'
          : 'Destroy the [Gem of Immortality] on the altar before finishing Mondain!',
        'warn'
      );
      this._recomputeVisibility();
      this._emit();
    }
  }

  _tryKlimb(direction) {
    if (this.state.mode === 'overworld') {
      if (this.state.hero.vehicleId === 'shuttle') {
        const armor = getArmorById(this.state.hero.armorId);
        if (!armor.spaceSafe) {
          this._log(
            this.i18n.lang === 'ko'
              ? '우주 진출에는 진공 방호복(Vacuum) 이상 방어구가 권장되나, 선체 보호막으로 강행 발사한다!'
              : 'Launching with shuttle life-support shield!',
            'warn'
          );
        }
        this._enterSpace();
      } else {
        this._log(this.t('log.need_shuttle_space'), 'info');
        this._emit();
      }
      return;
    }

    if (this.state.mode !== 'dungeon') {
      this._log(this.i18n.lang === 'ko' ? '오르내릴 사다리가 없다.' : 'No ladder here.', 'info');
      this._emit();
      return;
    }

    const d = this.state.dungeon;
    const floor = d.floors[d.depth];
    const tile = floor.tiles[d.y * floor.width + d.x];

    if ((direction === 'up' && tile === DNG_TILES.LADDER_UP) || (direction === 'smart' && tile === DNG_TILES.LADDER_UP)) {
      if (d.depth === 1) {
        // 던전 탈출 + 원작 U1 귀환 HP 보너스!
        const bonusHp = d.killsThisRun * 18;
        const placeName = this.i18n.lang === 'ko' ? d.nameKo : d.nameEn;
        this.state.mode = 'overworld';
        this.state.dungeon = null;
        this._log(this.t('log.leave_place', { place: placeName }), 'system');
        if (bonusHp > 0) {
          this.state.hero.hp += bonusHp;
          this.state.hero.hpCap = Math.max(this.state.hero.hpCap, this.state.hero.hp);
          this.audio.sfx('fanfare');
          this._log(this.t('log.dungeon_bonus', { hp: bonusHp }), 'good');
        }
        this.audio.playBgm('overworld');
        this._recomputeVisibility();
        this._emit();
        return;
      }
      d.depth--;
      const prev = d.floors[d.depth];
      d.x = prev.downPos.x;
      d.y = prev.downPos.y;
      this.audio.sfx('door');
      this._log(this.i18n.lang === 'ko' ? `지하 ${d.depth}층으로 올라갔다.` : `Climbed up to Level ${d.depth}.`, 'info');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if ((direction === 'down' || direction === 'up' || direction === 'smart') && tile === DNG_TILES.LADDER_DOWN) {
      d.depth++;
      if (!d.floors[d.depth]) {
        d.floors[d.depth] = generateDungeonFloor(d.locId, d.seed, d.depth);
      }
      const next = d.floors[d.depth];
      d.x = next.upPos.x;
      d.y = next.upPos.y;
      this.audio.sfx('door');
      this._log(this.i18n.lang === 'ko' ? `지하 ${d.depth}층으로 내려갔다.` : `Descended to Level ${d.depth}.`, 'info');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    this._log(this.i18n.lang === 'ko' ? '사다리 위에서 [K] 또는 [D]를 누르시오.' : 'Stand on a ladder first.', 'info');
    this._emit();
  }

  _tryBoard() {
    if (this.state.mode !== 'overworld') {
      this._log(this.i18n.lang === 'ko' ? '탈것은 오버월드에서만 탑승할 수 있다.' : 'Vehicles can only be boarded on the overworld.', 'info');
      this._emit();
      return;
    }
    const owned = this.state.hero.ownedVehicles.filter((v) => v !== 'foot');
    if (owned.length === 0) {
      this._log(this.i18n.lang === 'ko' ? '보유한 탈것이 없다. 마을 상점에서 구입하시오.' : 'You own no vehicles.', 'warn');
      this._emit();
      return;
    }
    const curIdx = owned.indexOf(this.state.hero.vehicleId);
    const nextId = owned[(curIdx + 1) % owned.length];
    this.state.hero.vehicleId = nextId;
    this.audio.sfx('door');
    this._log(this.t('log.board', { vehicle: this.t(`vehicle.${nextId}`) }), 'good');
    if (nextId === 'shuttle') {
      this._log(this.i18n.lang === 'ko' ? '팁: 우주왕복선에 탑승한 상태에서 [K]를 누르면 우주로 발사한다!' : 'Tip: Press [K] while aboard Shuttle to launch into Space!', 'info');
    }
    this._emit();
  }

  _tryExitVehicle() {
    if (this.state.mode === 'space') {
      this._landFromSpace();
      return;
    }
    if (this.state.hero.vehicleId === 'foot') {
      this._log(this.i18n.lang === 'ko' ? '현재 도보 이동 중이다.' : 'Already on foot.', 'info');
      this._emit();
      return;
    }
    const ow = this.state.overworld;
    const tile = this.world.tiles[ow.y * WORLD_W + ow.x];
    if (tile === TILES.DEEP_WATER || tile === TILES.SHALLOW_WATER || tile === TILES.MOUNTAIN) {
      this._log(this.i18n.lang === 'ko' ? '바다나 산 위에서는 내릴 수 없다!' : 'Cannot exit over water or mountains!', 'warn');
      this._emit();
      return;
    }
    const oldName = this.t(`vehicle.${this.state.hero.vehicleId}`);
    this.state.hero.vehicleId = 'foot';
    this.audio.sfx('step');
    this._log(this.t('log.exit_vehicle', { vehicle: oldName }), 'normal');
    this._emit();
  }

  _landFromSpace() {
    this.state.mode = 'overworld';
    this.state.space = null;
    this.audio.playBgm('overworld');
    this._log(this.t('log.space_land'), 'good');
    this._recomputeVisibility();
    this._emit();
  }

  _trySearch() {
    if (this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      let found = false;
      for (const dir of DIRS) {
        const tx = d.x + dir.dx;
        const ty = d.y + dir.dy;
        if (tx >= 0 && ty >= 0 && tx < floor.width && ty < floor.height) {
          if (floor.tiles[ty * floor.width + tx] === DNG_TILES.SECRET_WALL) {
            floor.tiles[ty * floor.width + tx] = DNG_TILES.DOOR;
            found = true;
          }
        }
      }
      if (found) {
        this.audio.sfx('fanfare');
        this._log(this.t('log.search_secret'), 'good');
        this._recomputeVisibility();
      } else {
        this._log(this.t('log.search_nothing'), 'normal');
      }
      this._advanceTurn();
      return;
    }
    this._log(this.t('log.search_nothing'), 'normal');
    this._advanceTurn();
  }

  _tryCamp() {
    if (this.state.mode !== 'overworld') {
      this._log(this.i18n.lang === 'ko' ? '야영은 안전한 야외에서만 가능하다.' : 'You can only camp outdoors.', 'warn');
      this._emit();
      return;
    }
    if (this.state.hero.food < 5) {
      this._log(this.i18n.lang === 'ko' ? '야영할 식량이 부족하다 (최소 5 필요).' : 'Need at least 5 food to camp.', 'warn');
      this._emit();
      return;
    }
    this.state.hero.food -= 5;
    const heal = 25 + Math.floor(this.state.hero.stats.sta * 1.2);
    this.state.hero.hp = Math.min(this.state.hero.hpCap, this.state.hero.hp + heal);
    this.audio.sfx('spell');
    this._log(
      this.i18n.lang === 'ko'
        ? `야영하여 식량 5를 소비하고 체력을 +${heal} 회복했다.`
        : `Camped (-5 food) and recovered +${heal} HP.`,
      'good'
    );
    this._advanceTurn();
  }

  _tryUse() {
    if (this.state.mode === 'space') {
      this._landFromSpace();
      return;
    }
    if (this.state.mode === 'overworld') {
      const loc = this.world.locMap.get(`${this.state.overworld.x},${this.state.overworld.y}`);
      if (loc?.type === 'time_machine') {
        this._tryEnter();
        return;
      }
      if (this.state.hero.vehicleId === 'shuttle') {
        this._enterSpace();
        return;
      }
    }
    this.onOpenModal?.('ztats', 3);
  }

  _tryGet() {
    if (this.state.mode === 'interior') {
      const map = this.state.interior;
      for (const dir of [{ dx: 0, dy: 0 }, ...DIRS]) {
        const tx = map.playerX + dir.dx;
        const ty = map.playerY + dir.dy;
        if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && map.tiles[ty * map.width + tx] === INT_TILES.CHEST) {
          this._openInteriorChest(tx, ty);
          return;
        }
      }
    } else if (this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      for (const dir of [{ dx: 0, dy: 0 }, ...DIRS]) {
        const tx = d.x + dir.dx;
        const ty = d.y + dir.dy;
        if (tx >= 0 && ty >= 0 && tx < floor.width && ty < floor.height) {
          const tile = floor.tiles[ty * floor.width + tx];
          if (tile === DNG_TILES.CHEST || tile === DNG_TILES.COFFIN) {
            this._lootDungeonContainer(tx, ty, tile);
            this._emit();
            return;
          }
        }
      }
    }
    this._log(this.i18n.lang === 'ko' ? '주변에 주울 물건이 없다.' : 'Nothing to get nearby.', 'info');
    this._emit();
  }

  _tryTalkQuickOrPrompt() {
    if (this.state.mode !== 'interior') {
      this._log(this.i18n.lang === 'ko' ? '주변에 대화할 사람이 없다.' : 'No one to talk to here.', 'info');
      this._emit();
      return;
    }
    const map = this.state.interior;
    // 인접 1~2칸(카운터 너머 포함) NPC 자동 탐지
    const candidates = map.npcs.filter(
      (n) => n.hp > 0 && !n.hostile && Math.abs(n.x - map.playerX) + Math.abs(n.y - map.playerY) <= 2
    );
    if (candidates.length === 1) {
      this._openNpcInteraction(candidates[0]);
      return;
    }
    if (candidates.length > 1) {
      candidates.sort(
        (a, b) =>
          Math.abs(a.x - map.playerX) + Math.abs(a.y - map.playerY) -
          (Math.abs(b.x - map.playerX) + Math.abs(b.y - map.playerY))
      );
      this._openNpcInteraction(candidates[0]);
      return;
    }
    this._log(this.i18n.lang === 'ko' ? '대화할 상대에게 더 가까이 다가가시오.' : 'Move closer to talk.', 'info');
    this._emit();
  }

  _trySmartAction() {
    const mode = this.state.mode;
    if (mode === 'space') {
      if (this.state.space.submode === 'combat') this._fireSpaceLaser();
      else this._spaceHyperjump();
      return;
    }
    if (mode === 'overworld') {
      const loc = this.world.locMap.get(`${this.state.overworld.x},${this.state.overworld.y}`);
      if (loc) {
        this._tryEnter();
        return;
      }
      if (this.state.hero.vehicleId === 'shuttle') {
        this._enterSpace();
        return;
      }
      // 인접 적 있으면 공격
      const nearEnemy = this.state.overworld.enemies.find(
        (e) => Math.abs(e.x - this.state.overworld.x) + Math.abs(e.y - this.state.overworld.y) === 1
      );
      if (nearEnemy) {
        this._attackOverworldTarget(nearEnemy, nearEnemy.x - this.state.overworld.x, nearEnemy.y - this.state.overworld.y);
        return;
      }
      this._log(this.i18n.lang === 'ko' ? '현재 위치에서 즉시 실행할 행동이 없다. [L] 조사 또는 [Z] 상태를 확인하시오.' : 'Nothing to interact with here.', 'info');
      this._emit();
      return;
    }
    if (mode === 'interior' || mode === 'mondain') {
      const map = this.state.interior;
      // 인접 적대 몬스터 / 불멸의 보석
      if (mode === 'mondain' && !map.gemBroken) {
        const distGem = Math.abs(map.gemPos.x - map.playerX) + Math.abs(map.gemPos.y - map.playerY);
        if (distGem <= getWeaponById(this.state.hero.weaponId).range) {
          this._attackGemOfImmortality();
          return;
        }
      }
      const hostile = map.npcs.find((n) => n.hp > 0 && n.hostile && Math.abs(n.x - map.playerX) + Math.abs(n.y - map.playerY) <= 1);
      if (hostile) {
        this._attackInteriorNpc(hostile);
        return;
      }
      // 인접 잠긴 문
      for (const dir of DIRS) {
        const tx = map.playerX + dir.dx;
        const ty = map.playerY + dir.dy;
        if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height) {
          const tile = map.tiles[ty * map.width + tx];
          if (tile === INT_TILES.DOOR_LOCKED) {
            this._executeDirectionalCommand('jimmy', dir.dx, dir.dy);
            return;
          }
          if (tile === INT_TILES.CHEST) {
            this._openInteriorChest(tx, ty);
            return;
          }
        }
      }
      this._tryTalkQuickOrPrompt();
      return;
    }
    if (mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      const curTile = floor.tiles[d.y * floor.width + d.x];
      if (curTile === DNG_TILES.LADDER_UP || curTile === DNG_TILES.LADDER_DOWN) {
        this._tryKlimb('smart');
        return;
      }
      const fwd = DIRS[d.facing];
      const fx = d.x + fwd.dx;
      const fy = d.y + fwd.dy;
      const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === fx && e.y === fy);
      if (enemy) {
        this._attackDungeonEnemy(enemy);
        return;
      }
      this._trySearch();
    }
  }

  // ==================== Directional Command Execution ====================

  _executeDirectionalCommand(cmd, dx, dy) {
    const mode = this.state.mode;

    if (cmd === 'attack' || cmd === 'fire') {
      const isVehicleFire = cmd === 'fire';
      const weapon = getWeaponById(this.state.hero.weaponId);
      const vehicle = getVehicleById(this.state.hero.vehicleId);
      const range = isVehicleFire ? (vehicle.cannons > 0 ? 5 : 0) : weapon.range;

      if (isVehicleFire && range === 0) {
        this._log(this.i18n.lang === 'ko' ? '무장된 탈것(범선·에어카·셔틀)에 탑승해야 포격할 수 있다.' : 'Need an armed vehicle to fire.', 'warn');
        this._emit();
        return;
      }

      if (mode === 'overworld') {
        const ow = this.state.overworld;
        for (let step = 1; step <= range; step++) {
          const tx = ow.x + dx * step;
          const ty = ow.y + dy * step;
          const target = ow.enemies.find((e) => e.x === tx && e.y === ty);
          if (target) {
            this._attackOverworldTarget(target, dx, dy, isVehicleFire ? vehicle.cannons : null);
            return;
          }
        }
        this._log(this.i18n.lang === 'ko' ? '그 방향 사거리 내에 적이 없다.' : 'No target in range.', 'normal');
        this._advanceTurn();
        return;
      }

      if (mode === 'interior' || mode === 'mondain') {
        const map = this.state.interior;
        for (let step = 1; step <= range; step++) {
          const tx = map.playerX + dx * step;
          const ty = map.playerY + dy * step;
          if (mode === 'mondain' && !map.gemBroken && tx === map.gemPos.x && ty === map.gemPos.y) {
            this._attackGemOfImmortality();
            return;
          }
          const npc = map.npcs.find((n) => n.hp > 0 && n.x === tx && n.y === ty);
          if (npc) {
            this._attackInteriorNpc(npc);
            return;
          }
          if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && map.tiles[ty * map.width + tx] === INT_TILES.WALL) break;
        }
        this._log(this.i18n.lang === 'ko' ? '그 방향 사거리 내에 대상이 없다.' : 'No target in range.', 'normal');
        this._advanceTurn();
        return;
      }

      if (mode === 'dungeon') {
        const d = this.state.dungeon;
        const floor = d.floors[d.depth];
        for (let step = 1; step <= range; step++) {
          const tx = d.x + dx * step;
          const ty = d.y + dy * step;
          const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === tx && e.y === ty);
          if (enemy) {
            this._attackDungeonEnemy(enemy);
            return;
          }
          if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height || floor.tiles[ty * floor.width + tx] === DNG_TILES.WALL) break;
        }
        this._log(this.i18n.lang === 'ko' ? '그 방향에 적이 없다.' : 'No enemy in that direction.', 'normal');
        this._advanceTurn();
        return;
      }
    }

    if (cmd === 'open') {
      if (mode === 'interior') {
        const map = this.state.interior;
        const tx = map.playerX + dx;
        const ty = map.playerY + dy;
        const tile = map.tiles[ty * map.width + tx];
        if (tile === INT_TILES.DOOR_CLOSED) {
          map.tiles[ty * map.width + tx] = INT_TILES.DOOR_OPEN;
          this.audio.sfx('door');
          this._log(this.t('log.door_open'), 'normal');
          this._recomputeVisibility();
        } else if (tile === INT_TILES.DOOR_LOCKED) {
          this._log(this.t('log.door_locked'), 'warn');
        } else if (tile === INT_TILES.CHEST) {
          this._openInteriorChest(tx, ty);
        } else {
          this._log(this.i18n.lang === 'ko' ? '열 수 있는 대상이 없다.' : 'Nothing to open there.', 'info');
        }
        this._emit();
        return;
      }
      if (mode === 'dungeon') {
        const d = this.state.dungeon;
        const floor = d.floors[d.depth];
        const tx = d.x + dx;
        const ty = d.y + dy;
        const tile = floor.tiles[ty * floor.width + tx];
        if (tile === DNG_TILES.DOOR) {
          floor.tiles[ty * floor.width + tx] = DNG_TILES.FLOOR;
          this.audio.sfx('door');
          this._log(this.t('log.door_open'), 'normal');
          this._recomputeVisibility();
        } else if (tile === DNG_TILES.CHEST || tile === DNG_TILES.COFFIN) {
          this._lootDungeonContainer(tx, ty, tile);
        }
        this._emit();
        return;
      }
    }

    if (cmd === 'jimmy') {
      if (mode === 'interior') {
        const map = this.state.interior;
        const tx = map.playerX + dx;
        const ty = map.playerY + dy;
        if (map.tiles[ty * map.width + tx] === INT_TILES.DOOR_LOCKED) {
          const isThief = this.state.hero.classId === 'thief';
          if (this.state.hero.keys > 0) {
            this.state.hero.keys--;
            map.tiles[ty * map.width + tx] = INT_TILES.DOOR_OPEN;
            this.audio.sfx('door');
            this._log(this.t('log.unlock_ok'), 'good');
            this._recomputeVisibility();
          } else if (Math.random() < (isThief ? 0.8 : 0.35 + this.state.hero.stats.agi * 0.01)) {
            map.tiles[ty * map.width + tx] = INT_TILES.DOOR_OPEN;
            this.audio.sfx('door');
            this._log(this.t('log.unlock_ok'), 'good');
            this._recomputeVisibility();
          } else {
            this.audio.sfx('bump');
            this._log(this.t('log.unlock_fail'), 'warn');
          }
          this._advanceTurn();
          return;
        }
      }
      this._log(this.i18n.lang === 'ko' ? '그 방향에 잠긴 문이 없다.' : 'No locked door there.', 'info');
      this._emit();
      return;
    }

    if (cmd === 'steal') {
      if (mode === 'interior') {
        const map = this.state.interior;
        const tx = map.playerX + dx;
        const ty = map.playerY + dy;
        const tile = map.tiles[ty * map.width + tx];
        if (tile === INT_TILES.COUNTER || tile === INT_TILES.CHEST) {
          const chance = (this.state.hero.classId === 'thief' ? 0.65 : 0.3) + this.state.hero.stats.agi * 0.01;
          if (Math.random() < chance) {
            const stolen = 35 + Math.floor(Math.random() * 55);
            this.state.hero.gold += stolen;
            this.audio.sfx('coin');
            this._log(this.i18n.lang === 'ko' ? `몰래 금화 ${stolen}G를 훔쳤다!` : `Stole ${stolen}G!`, 'good');
          } else {
            map.npcs.forEach((n) => {
              if (n.role === 'guard') n.hostile = true;
            });
            this.audio.sfx('hurt');
            this._log(this.i18n.lang === 'ko' ? '들켰다! 경비병들이 무기를 뽑아 들고 달려온다!' : 'Caught! Guards turn hostile!', 'combat');
          }
          this._advanceTurn();
          return;
        }
      }
      this._log(this.i18n.lang === 'ko' ? '그 방향에는 훔칠 물건이 없다.' : 'Nothing to steal there.', 'info');
      this._emit();
    }
  }

  // ==================== Combat & Magic ====================

  _computePlayerDamage(overridePower = null) {
    const weapon = getWeaponById(this.state.hero.weaponId);
    const power = overridePower ?? weapon.power;
    const strBonus = Math.floor(this.state.hero.stats.str * 0.65);
    const dmg = Math.max(2, Math.floor((power + strBonus) * (0.88 + Math.random() * 0.25)));
    return { dmg, weaponName: overridePower ? this.t(`vehicle.${this.state.hero.vehicleId}`) : this.t(`weapon.${weapon.id}`) };
  }

  _attackOverworldTarget(enemy, dx, dy, vehiclePower = null) {
    const { dmg, weaponName } = this._computePlayerDamage(vehiclePower);
    const finalDmg = Math.max(1, dmg - Math.floor(enemy.def * 0.5));
    const targetName = this.t(`monster.${enemy.monsterId}`);
    const hitChance = Math.min(0.95, 0.72 + this.state.hero.stats.agi * 0.008);

    this._addVfx({ kind: 'slash', x: enemy.x, y: enemy.y, color: '#ffe082' });

    if (Math.random() <= hitChance) {
      enemy.hp -= finalDmg;
      this.audio.sfx(vehiclePower ? 'laser' : 'hit');
      this._addVfx({ kind: 'floatText', x: enemy.x, y: enemy.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
      this._log(this.t('log.attack_hit', { weapon: weaponName, target: targetName, dmg: finalDmg }), 'combat');

      if (enemy.hp <= 0) {
        this.state.overworld.enemies = this.state.overworld.enemies.filter((e) => e !== enemy);
        this._rewardKill(enemy.monsterId, enemy.xp, enemy.gold);
      }
    } else {
      this._log(this.t('log.attack_miss', { target: targetName }), 'normal');
    }
    this._advanceTurn();
  }

  _attackInteriorNpc(npc) {
    if (npc.role === 'king' || npc.role === 'princess') {
      this._log(this.i18n.lang === 'ko' ? '왕이나 공주는 공격할 수 없다! 소사리아의 명예를 지키시오.' : 'Cannot attack Royalty!', 'warn');
      this._emit();
      return;
    }

    const { dmg, weaponName } = this._computePlayerDamage();
    const targetName = this.i18n.lang === 'ko' ? npc.nameKo : npc.nameEn;
    this._addVfx({ kind: 'slash', x: npc.x, y: npc.y, color: '#ffe082' });

    // 몬데인 불사 판정!
    if (npc.role === 'mondain' && !this.state.interior.gemBroken) {
      this.audio.sfx('spell');
      this._log(this.t('log.mondain_immortal'), 'warn');
      this._advanceTurn();
      return;
    }

    const finalDmg = Math.max(2, dmg - Math.floor((npc.def || 4) * 0.5));
    npc.hp -= finalDmg;
    npc.hostile = true;
    this.audio.sfx('hit');
    this._addVfx({ kind: 'floatText', x: npc.x, y: npc.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
    this._log(this.t('log.attack_hit', { weapon: weaponName, target: targetName, dmg: finalDmg }), 'combat');

    // 몬데인 박쥐 변신 페이즈
    if (npc.role === 'mondain' && !npc.batForm && npc.hp > 0 && npc.hp <= 140) {
      npc.batForm = true;
      npc.sprite = 'mondain_bat';
      npc.nameKo = '박쥐 화신 몬데인';
      npc.nameEn = 'Mondain (Bat Form)';
      this._log(this.t('log.mondain_bat'), 'warn');
    }

    if (npc.hp <= 0) {
      if (npc.dropsKey) {
        this.state.hero.keys++;
        this.audio.sfx('fanfare');
        this._log(this.t('log.jester_key'), 'good');
      }
      if (npc.role === 'mondain') {
        this.state.victory = true;
        this.audio.sfx('fanfare');
        this._log(
          this.i18n.lang === 'ko'
            ? '★ 악의 마법사 몬데인을 쓰러뜨리고 소사리아에 평화를 되찾았다!'
            : '★ Mondain is vanquished! Sosaria is saved!',
          'good'
        );
        this._emit();
        this.onVictory?.(this.state);
        return;
      }
      this._rewardKill(npc.monsterId || npc.role, npc.xp || 40, npc.gold || 30);
    }

    this._advanceTurn();
  }

  _attackGemOfImmortality() {
    const map = this.state.interior;
    if (map.gemBroken) return;
    const { dmg } = this._computePlayerDamage();
    map.gemHp = Math.max(0, map.gemHp - dmg);
    this.audio.sfx('hit');
    this._addVfx({ kind: 'slash', x: map.gemPos.x, y: map.gemPos.y, color: '#7ef3ff' });
    this._addVfx({ kind: 'floatText', x: map.gemPos.x, y: map.gemPos.y, text: `-${dmg}`, color: '#7ef3ff', duration: 700 });

    if (map.gemHp <= 0) {
      map.gemBroken = true;
      map.tiles[map.gemPos.y * map.width + map.gemPos.x] = INT_TILES.FLOOR;
      this.audio.sfx('fanfare');
      this._log(this.t('log.gem_immortality_broken'), 'good');
    } else {
      this._log(this.t('log.gem_immortality_hit', { hp: map.gemHp }), 'info');
    }
    this._advanceTurn();
  }

  _attackDungeonEnemy(enemy) {
    const { dmg, weaponName } = this._computePlayerDamage();
    const finalDmg = Math.max(2, dmg - Math.floor(enemy.def * 0.5));
    const targetName = this.t(`monster.${enemy.monsterId}`);
    const hitChance = Math.min(0.95, 0.74 + this.state.hero.stats.agi * 0.008);

    this._addVfx({ kind: 'slash', x: enemy.x, y: enemy.y, color: '#ffe082' });

    if (Math.random() <= hitChance) {
      enemy.hp -= finalDmg;
      this.audio.sfx('hit');
      this._addVfx({ kind: 'floatText', x: enemy.x, y: enemy.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
      this._log(this.t('log.attack_hit', { weapon: weaponName, target: targetName, dmg: finalDmg }), 'combat');

      if (enemy.hp <= 0) {
        const floor = this.state.dungeon.floors[this.state.dungeon.depth];
        floor.enemies = floor.enemies.filter((e) => e !== enemy);
        this.state.dungeon.killsThisRun++;
        this._rewardKill(enemy.monsterId, enemy.xp, enemy.gold);
      }
    } else {
      this._log(this.t('log.attack_miss', { target: targetName }), 'normal');
    }
    this._advanceTurn();
  }

  _rewardKill(monsterId, xp, gold) {
    const targetName = this.t(`monster.${monsterId}`);
    this.state.hero.xp += xp;
    this.state.hero.gold += gold;
    this.state.hero.slainTypes[monsterId] = (this.state.hero.slainTypes[monsterId] || 0) + 1;
    this.audio.sfx('kill');
    this._log(this.t('log.enemy_killed', { target: targetName, xp, gold }), 'good');
    this._checkLevelUp();
  }

  _checkLevelUp() {
    const h = this.state.hero;
    const needed = h.level * 180;
    while (h.xp >= needed && h.level < 10) {
      h.level++;
      for (const k of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) {
        h.stats[k] = Math.min(99, h.stats[k] + 2);
      }
      h.hp += 40;
      h.hpCap = Math.max(h.hpCap, h.hp);
      this.audio.sfx('fanfare');
      this._log(this.t('log.level_up', { level: h.level }), 'good');
      break;
    }
  }

  _tryCast() {
    const spellId = this.state.hero.spellId;
    if (!spellId || (this.state.hero.spells[spellId] || 0) <= 0) {
      this.onOpenModal?.('magic');
      return;
    }

    const mode = this.state.mode;
    const h = this.state.hero;

    if (spellId === 'prayer') {
      h.spells[spellId]--;
      const heal = 35 + h.stats.wis * 2;
      h.hp = Math.min(h.hpCap, h.hp + heal);
      this.audio.sfx('spell');
      this._log(this.i18n.lang === 'ko' ? `기도 주문으로 체력을 +${heal} 회복했다!` : `Prayer healed +${heal} HP!`, 'good');
      this._advanceTurn();
      return;
    }

    if (spellId === 'create') {
      h.spells[spellId]--;
      h.shieldTurns = 20;
      this.audio.sfx('spell');
      this._log(this.i18n.lang === 'ko' ? '마력 보호막이 20턴간 몸을 감싼다!' : 'Arcane shield surrounds you for 20 turns!', 'good');
      this._advanceTurn();
      return;
    }

    if (spellId === 'ladder_up' || spellId === 'ladder_down') {
      if (mode !== 'dungeon') {
        this._log(this.i18n.lang === 'ko' ? '사다리 마법은 던전 안에서만 사용할 수 있다.' : 'Dungeon-only spell.', 'warn');
        this._emit();
        return;
      }
      h.spells[spellId]--;
      const d = this.state.dungeon;
      if (spellId === 'ladder_up') {
        if (d.depth === 1) {
          d.floors[1].tiles[d.y * DNG_W + d.x] = DNG_TILES.LADDER_UP;
          this._tryKlimb('up');
          return;
        }
        d.depth--;
        const f = d.floors[d.depth];
        d.x = f.downPos.x;
        d.y = f.downPos.y;
      } else if (d.depth < 10) {
        d.depth++;
        if (!d.floors[d.depth]) d.floors[d.depth] = generateDungeonFloor(d.locId, d.seed, d.depth);
        const f = d.floors[d.depth];
        d.x = f.upPos.x;
        d.y = f.upPos.y;
      }
      this.audio.sfx('spell');
      this._log(this.i18n.lang === 'ko' ? `마법 사다리로 지하 ${d.depth}층으로 이동했다!` : `Warped to Dungeon Level ${d.depth}!`, 'good');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if (spellId === 'magic_missile' || spellId === 'kill') {
      const target = this._findNearestVisibleEnemy();
      if (!target) {
        this._log(this.i18n.lang === 'ko' ? '시야 내에 공격할 적이 없다.' : 'No enemy in sight.', 'warn');
        this._emit();
        return;
      }
      h.spells[spellId]--;
      const dmg = spellId === 'kill' ? 95 + h.stats.int * 2 : 28 + h.stats.int;
      this.audio.sfx('spell');
      if (mode === 'overworld') {
        target.hp -= dmg;
        this._addVfx({ kind: 'floatText', x: target.x, y: target.y, text: `-${dmg}`, color: '#83d2ff', duration: 700 });
        this._log(this.t('log.attack_hit', { weapon: this.t(`spell.${spellId}`), target: this.t(`monster.${target.monsterId}`), dmg }), 'combat');
        if (target.hp <= 0) {
          this.state.overworld.enemies = this.state.overworld.enemies.filter((e) => e !== target);
          this._rewardKill(target.monsterId, target.xp, target.gold);
        }
      } else if (mode === 'dungeon') {
        target.hp -= dmg;
        this._addVfx({ kind: 'floatText', x: target.x, y: target.y, text: `-${dmg}`, color: '#83d2ff', duration: 700 });
        this._log(this.t('log.attack_hit', { weapon: this.t(`spell.${spellId}`), target: this.t(`monster.${target.monsterId}`), dmg }), 'combat');
        if (target.hp <= 0) {
          const fl = this.state.dungeon.floors[this.state.dungeon.depth];
          fl.enemies = fl.enemies.filter((e) => e !== target);
          this.state.dungeon.killsThisRun++;
          this._rewardKill(target.monsterId, target.xp, target.gold);
        }
      } else if (mode === 'mondain' || mode === 'interior') {
        if (target.role === 'mondain' && !this.state.interior.gemBroken) {
          this._log(this.t('log.mondain_immortal'), 'warn');
        } else {
          target.hp -= dmg;
          this._addVfx({ kind: 'floatText', x: target.x, y: target.y, text: `-${dmg}`, color: '#83d2ff', duration: 700 });
          this._log(this.t('log.attack_hit', { weapon: this.t(`spell.${spellId}`), target: target.nameKo, dmg }), 'combat');
          if (target.hp <= 0 && target.role === 'mondain') {
            this.state.victory = true;
            this.audio.sfx('fanfare');
            this._emit();
            this.onVictory?.(this.state);
            return;
          }
        }
      }
      this._advanceTurn();
      return;
    }

    if (spellId === 'open' || spellId === 'unlock') {
      h.spells[spellId]--;
      this.audio.sfx('spell');
      if (mode === 'interior') {
        const map = this.state.interior;
        let opened = 0;
        for (const dir of DIRS) {
          const tx = map.playerX + dir.dx;
          const ty = map.playerY + dir.dy;
          if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height) {
            if (map.tiles[ty * map.width + tx] === INT_TILES.DOOR_LOCKED || map.tiles[ty * map.width + tx] === INT_TILES.DOOR_CLOSED) {
              map.tiles[ty * map.width + tx] = INT_TILES.DOOR_OPEN;
              opened++;
            }
          }
        }
        this._log(opened > 0 ? this.t('log.unlock_ok') : (this.i18n.lang === 'ko' ? '주변에 잠긴 문이 없다.' : 'No locked doors nearby.'), 'good');
        this._recomputeVisibility();
      }
      this._advanceTurn();
      return;
    }

    // blink / steal
    h.spells[spellId]--;
    this.audio.sfx('spell');
    if (spellId === 'steal') {
      const gained = 30 + h.stats.int;
      h.gold += gained;
      this._log(this.i18n.lang === 'ko' ? `원격 탈취로 금화 ${gained}G를 얻었다!` : `Remote steal gained ${gained}G!`, 'good');
    } else {
      this._log(this.i18n.lang === 'ko' ? `${this.t(`spell.${spellId}`)} 주문을 시전했다!` : `Cast ${this.t(`spell.${spellId}`)}!`, 'info');
    }
    this._advanceTurn();
  }

  _findNearestVisibleEnemy() {
    const mode = this.state.mode;
    const pos = this.getPlayerPos();
    let list = [];
    if (mode === 'overworld') list = this.state.overworld.enemies;
    else if (mode === 'dungeon') list = this.state.dungeon.floors[this.state.dungeon.depth].enemies.filter((e) => e.hp > 0);
    else if (mode === 'interior' || mode === 'mondain') list = this.state.interior.npcs.filter((n) => n.hp > 0 && n.hostile);

    let best = null;
    let bestD = 7;
    for (const e of list) {
      if (!this.visibleSet.has(`${e.x},${e.y}`)) continue;
      const dist = Math.hypot(e.x - pos.x, e.y - pos.y);
      if (dist < bestD) {
        bestD = dist;
        best = e;
      }
    }
    return best;
  }

  // ==================== Chests, NPCs & Look ====================

  _openInteriorChest(x, y) {
    const map = this.state.interior;
    map.tiles[y * map.width + x] = INT_TILES.FLOOR;
    const gold = 60 + Math.floor(Math.random() * 80);
    const food = 15 + Math.floor(Math.random() * 20);
    this.state.hero.gold += gold;
    this.state.hero.food += food;
    this.audio.sfx('coin');
    this._log(this.t('log.chest_loot', { gold, food }), 'good');
    this._emit();
  }

  _lootDungeonContainer(x, y, tile) {
    const d = this.state.dungeon;
    const floor = d.floors[d.depth];
    floor.tiles[y * floor.width + x] = DNG_TILES.FLOOR;
    const gold = 25 + d.depth * 18 + Math.floor(Math.random() * 35);
    const food = 8 + Math.floor(Math.random() * 14);
    this.state.hero.gold += gold;
    this.state.hero.food += food;
    if (Math.random() < 0.35) this.state.hero.torches++;
    this.audio.sfx('coin');
    this._log(this.t('log.chest_loot', { gold, food }), 'good');
    if (tile === DNG_TILES.COFFIN && Math.random() < 0.25) {
      const trapDmg = 6 + d.depth * 2;
      this.state.hero.hp = Math.max(1, this.state.hero.hp - trapDmg);
      this._log(this.i18n.lang === 'ko' ? `고대 관의 함정이 발동해 ${trapDmg}의 피해를 입었다!` : `Coffin trap dealt ${trapDmg} damage!`, 'combat');
    }
  }

  _openNpcInteraction(npc) {
    if (npc.role === 'princess') {
      const map = this.state.interior;
      // 감옥 문이 열려 있어야 구출 가능
      if (map.tiles[9 * map.width + 6] === INT_TILES.DOOR_LOCKED) {
        this._log(
          this.i18n.lang === 'ko'
            ? '공주: "살려주세요! 광대가 가진 열쇠로 이 철문을 열어 주세요!"'
            : 'Princess: "Help! Get the key from the Jester to unlock this gate!"',
          'info'
        );
        this._emit();
        return;
      }
      this.state.hero.princessRescued = true;
      this.state.hero.gold += 300;
      this.state.hero.xp += 150;
      map.npcs = map.npcs.filter((n) => n !== npc);
      this.audio.sfx('fanfare');
      this._log(
        this.t('log.princess_saved', {
          x: this.world.timeMachinePos.x,
          y: this.world.timeMachinePos.y,
        }),
        'good'
      );
      this._checkLevelUp();
      this._emit();
      return;
    }

    if (npc.role === 'jester') {
      this._log(
        this.i18n.lang === 'ko'
          ? '광대: "히히! 감옥 열쇠가 필요해? 나를 쓰러뜨려 빼앗아 보시지!" ([A]로 공격)'
          : 'Jester: "Hehe! Want the Cell Key? Fight me for it!"',
        'info'
      );
      this._emit();
      return;
    }

    if (npc.role === 'guard') {
      this._log(
        this.i18n.lang === 'ko'
          ? '경비병: "왕국의 법을 준수하시오. 훔치기를 시도하면 용서치 않겠소."'
          : 'Guard: "Obey the laws of the realm."',
        'info'
      );
      this._emit();
      return;
    }

    this.onOpenModal?.('npc', npc);
  }

  _inspectTile(tx, ty) {
    const mode = this.state.mode;
    const isKo = this.i18n.lang === 'ko';
    let desc = '';

    if (mode === 'overworld') {
      if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return;
      const enemy = this.state.overworld.enemies.find((e) => e.x === tx && e.y === ty);
      const loc = this.world.locMap.get(`${tx},${ty}`);
      if (enemy) {
        desc = `${this.t(`monster.${enemy.monsterId}`)} (HP ${enemy.hp}/${enemy.maxHp})`;
      } else if (loc) {
        desc = `${isKo ? loc.nameKo : loc.nameEn} (${tx}, ${ty})`;
      } else {
        const names = [
          'deep_water', 'shallow_water', 'grass', 'forest', 'hills',
          'mountain', 'swamp', 'road', 'castle', 'town', 'dungeon', 'landmark', 'time_machine',
        ];
        const tKey = names[this.world.tiles[ty * WORLD_W + tx]] || 'grass';
        desc = `${this.t(`tile.${tKey}`)} (${tx}, ${ty})`;
      }
    } else if (mode === 'interior' || mode === 'mondain') {
      const map = this.state.interior;
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return;
      const npc = map.npcs.find((n) => n.hp > 0 && n.x === tx && n.y === ty);
      if (npc) {
        desc = `${isKo ? npc.nameKo : npc.nameEn}${npc.hostile ? ` (HP ${npc.hp})` : ''}`;
      } else {
        const names = [
          'grass', 'wall', 'floor', 'wood', 'door_closed', 'door_locked',
          'door_open', 'bars', 'counter', 'throne', 'shallow_water', 'forcefield', 'gem_immortality', 'chest',
        ];
        desc = this.t(`tile.${names[map.tiles[ty * map.width + tx]] || 'floor'}`);
      }
    } else if (mode === 'dungeon') {
      const floor = this.state.dungeon.floors[this.state.dungeon.depth];
      if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return;
      const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === tx && e.y === ty);
      if (enemy) {
        desc = `${this.t(`monster.${enemy.monsterId}`)} (HP ${enemy.hp}/${enemy.maxHp})`;
      } else {
        const names = ['floor', 'wall', 'door_closed', 'secret_wall', 'ladder_up', 'ladder_down', 'chest', 'coffin'];
        desc = this.t(`tile.${names[floor.tiles[ty * floor.width + tx]] || 'floor'}`);
      }
    }

    if (desc) this._log(this.t('log.look_result', { desc }), 'info');
  }

  // ==================== Economy & Quest Actions (Called by HUD Modals) ====================

  getPrice(basePrice) {
    const discount = Math.min(0.35, this.state.hero.stats.cha * 0.006);
    return Math.max(1, Math.round(basePrice * (1 - discount)));
  }

  buyItem(category, itemId) {
    const h = this.state.hero;
    if (category === 'weapon') {
      const w = getWeaponById(itemId);
      const cost = this.getPrice(w.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedWeapons.includes(w.id)) h.ownedWeapons.push(w.id);
      h.weaponId = w.id;
    } else if (category === 'armor') {
      const a = getArmorById(itemId);
      const cost = this.getPrice(a.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedArmors.includes(a.id)) h.ownedArmors.push(a.id);
      h.armorId = a.id;
    } else if (category === 'spell') {
      const s = SPELLS.find((sp) => sp.id === itemId);
      if (!s) return false;
      const cost = this.getPrice(s.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      h.spells[s.id] = (h.spells[s.id] || 0) + 1;
      if (!h.spellId) h.spellId = s.id;
    } else if (category === 'vehicle') {
      const v = getVehicleById(itemId);
      const cost = this.getPrice(v.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedVehicles.includes(v.id)) h.ownedVehicles.push(v.id);
    } else if (category === 'food') {
      const cost = 15;
      if (h.gold < cost) return false;
      h.gold -= cost;
      h.food += 50;
    } else if (category === 'torch') {
      const cost = 12;
      if (h.gold < cost) return false;
      h.gold -= cost;
      h.torches += 3;
    }
    this.audio.sfx('coin');
    this._emit();
    return true;
  }

  offerGoldToKing(amount) {
    const h = this.state.hero;
    if (h.gold < amount) return false;
    h.gold -= amount;
    const hpGain = Math.round(amount * 1.6);
    h.hp += hpGain;
    h.hpCap = Math.max(h.hpCap, h.hp);
    this.audio.sfx('fanfare');
    this._log(
      this.i18n.lang === 'ko'
        ? `왕에게 금화 ${amount}G를 헌금하여 체력이 +${hpGain} 증가했다!`
        : `Offered ${amount}G to the King and gained +${hpGain} HP!`,
      'good'
    );
    this._emit();
    return true;
  }

  interactKingQuest(kingId) {
    const king = KINGS.find((k) => k.id === kingId);
    if (!king) return { status: 'none' };
    const h = this.state.hero;
    const rec = h.activeQuests[king.id] || { accepted: false, completed: false };

    if (rec.completed) return { status: 'already_done' };

    const isDone =
      king.questType === 'kill'
        ? (h.slainTypes[king.targetMonster] || 0) > 0
        : Boolean(h.visitedLandmarks[king.targetLandmark]);

    if (isDone) {
      rec.accepted = true;
      rec.completed = true;
      h.activeQuests[king.id] = rec;
      if (king.rewardGem) {
        h.gems[king.rewardGem] = true;
        this.audio.sfx('fanfare');
        this._log(
          this.t('log.gem_earned', {
            king: this.i18n.lang === 'ko' ? king.kingNameKo : king.kingNameEn,
            gem: this.t(`gem.${king.rewardGem}`),
          }),
          'good'
        );
      } else if (king.rewardBonus) {
        for (const [k, v] of Object.entries(king.rewardBonus)) {
          h.stats[k] = (h.stats[k] || 10) + v;
        }
        this.audio.sfx('fanfare');
        this._log(
          this.i18n.lang === 'ko'
            ? `★ ${king.kingNameKo}의 축복으로 능력치가 영구 상승했다!`
            : `★ ${king.kingNameEn} blessed your attributes!`,
          'good'
        );
      }
      this._emit();
      return { status: 'completed_now' };
    }

    rec.accepted = true;
    h.activeQuests[king.id] = rec;
    this._emit();
    return { status: 'accepted' };
  }

  getRandomRumor() {
    const pool = this.i18n.lang === 'ko' ? PUB_RUMORS_KO : PUB_RUMORS_EN;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  equipWeapon(id) {
    if (this.state.hero.ownedWeapons.includes(id)) {
      this.state.hero.weaponId = id;
      this.audio.sfx('step');
      this._emit();
    }
  }

  equipArmor(id) {
    if (this.state.hero.ownedArmors.includes(id)) {
      this.state.hero.armorId = id;
      this.audio.sfx('step');
      this._emit();
    }
  }

  readySpell(id) {
    if ((this.state.hero.spells[id] || 0) > 0) {
      this.state.hero.spellId = id;
      this.audio.sfx('step');
      this._emit();
    }
  }

  // ==================== Turn Advancement & Enemy AI ====================

  _advanceTurn() {
    const h = this.state.hero;
    this.state.turn++;

    // 식량 소모 (오버월드 6턴당 1, 던전 10턴당 1)
    const foodRate = this.state.mode === 'dungeon' ? 10 : this.state.mode === 'overworld' ? 6 : 20;
    if (this.state.turn % foodRate === 0) {
      if (h.food > 0) {
        h.food--;
        if (h.food === 20 || h.food === 5) this._log(this.t('log.low_food'), 'warn');
      } else {
        h.hp = Math.max(0, h.hp - 5);
        this._log(this.t('log.starving'), 'combat');
      }
    }

    // 횃불 및 보호막 턴 감소
    if (h.torchTurns > 0) {
      h.torchTurns--;
      if (h.torchTurns === 0) this._log(this.t('log.torch_out'), 'warn');
    }
    if (h.shieldTurns > 0) h.shieldTurns--;

    // AI 이동 및 공격
    this._stepEnemies();

    // 사망 처리
    if (h.hp <= 0) {
      this._handleDeath();
      return;
    }

    this._recomputeVisibility();
    this._emit();
  }

  _stepEnemies() {
    const mode = this.state.mode;
    const pos = this.getPlayerPos();

    if (mode === 'overworld') {
      const ow = this.state.overworld;
      // 주기적 야외 몬스터 스폰 (최대 14체 유지)
      if (this.state.turn % 18 === 0 && ow.enemies.length < 14) {
        const rx = Math.max(2, Math.min(WORLD_W - 3, ow.x + Math.floor(Math.random() * 19) - 9));
        const ry = Math.max(2, Math.min(WORLD_H - 3, ow.y + Math.floor(Math.random() * 19) - 9));
        if (Math.hypot(rx - ow.x, ry - ow.y) >= 5) {
          const tile = this.world.tiles[ry * WORLD_W + rx];
          const isWater = tile === TILES.DEEP_WATER || tile === TILES.SHALLOW_WATER;
          const pool = isWater ? ['ness_creature', 'giant_squid'] : ['goblin', 'thief', 'skeleton', 'orc', 'spider'];
          const mId = pool[Math.floor(Math.random() * pool.length)];
          const def = MONSTERS[mId];
          if (tile !== TILES.MOUNTAIN && !this.world.locMap.has(`${rx},${ry}`)) {
            ow.enemies.push({
              uid: `ow_${this.state.turn}`,
              monsterId: mId,
              x: rx,
              y: ry,
              hp: def.hp,
              maxHp: def.hp,
              atk: def.atk,
              def: def.def,
              xp: def.xp,
              gold: def.gold,
              water: def.water,
              range: def.range || 1,
              sprite: def.sprite,
            });
          }
        }
      }

      for (const e of ow.enemies) {
        const dist = Math.abs(e.x - pos.x) + Math.abs(e.y - pos.y);
        if (dist > 9) continue;
        if (dist <= 1) {
          this._enemyAttackHero(e, this.t(`monster.${e.monsterId}`));
        } else {
          const dx = Math.sign(pos.x - e.x);
          const dy = Math.sign(pos.y - e.y);
          const tryCoords = Math.abs(pos.x - e.x) >= Math.abs(pos.y - e.y) ? [[e.x + dx, e.y], [e.x, e.y + dy]] : [[e.x, e.y + dy], [e.x + dx, e.y]];
          for (const [nx, ny] of tryCoords) {
            const tile = this.world.tiles[ny * WORLD_W + nx];
            const isWater = tile === TILES.DEEP_WATER || tile === TILES.SHALLOW_WATER;
            const valid = e.water ? isWater : !isWater && tile !== TILES.MOUNTAIN && !this.world.locMap.has(`${nx},${ny}`);
            if (valid && !(nx === pos.x && ny === pos.y) && !ow.enemies.some((o) => o !== e && o.x === nx && o.y === ny)) {
              e.x = nx;
              e.y = ny;
              break;
            }
          }
        }
      }
    } else if (mode === 'dungeon') {
      const floor = this.state.dungeon.floors[this.state.dungeon.depth];
      for (const e of floor.enemies) {
        if (e.hp <= 0) continue;
        const dist = Math.abs(e.x - pos.x) + Math.abs(e.y - pos.y);
        if (dist > 7) continue;
        if (dist <= 1) {
          if (e.stealsFood && this.state.hero.food > 0 && Math.random() < 0.35) {
            const stolen = Math.min(this.state.hero.food, 8);
            this.state.hero.food -= stolen;
            this._log(this.t('log.gremlin_steal', { amount: stolen }), 'warn');
          } else {
            this._enemyAttackHero(e, this.t(`monster.${e.monsterId}`));
          }
        } else {
          const dx = Math.sign(pos.x - e.x);
          const dy = Math.sign(pos.y - e.y);
          const tries = [[e.x + dx, e.y], [e.x, e.y + dy]];
          for (const [nx, ny] of tries) {
            const t = floor.tiles[ny * floor.width + nx];
            if (
              t !== DNG_TILES.WALL &&
              t !== DNG_TILES.SECRET_WALL &&
              !(nx === pos.x && ny === pos.y) &&
              !floor.enemies.some((o) => o !== e && o.hp > 0 && o.x === nx && o.y === ny)
            ) {
              e.x = nx;
              e.y = ny;
              break;
            }
          }
        }
      }
    } else if (mode === 'interior' || mode === 'mondain') {
      const map = this.state.interior;
      for (const npc of map.npcs) {
        if (npc.hp <= 0) continue;
        if (npc.hostile) {
          const dist = Math.abs(npc.x - pos.x) + Math.abs(npc.y - pos.y);
          if (dist <= (npc.range || 1)) {
            this._enemyAttackHero(npc, this.i18n.lang === 'ko' ? npc.nameKo : npc.nameEn);
          } else if (dist <= 10) {
            const dx = Math.sign(pos.x - npc.x);
            const dy = Math.sign(pos.y - npc.y);
            const tries = [[npc.x + dx, npc.y], [npc.x, npc.y + dy]];
            for (const [nx, ny] of tries) {
              const t = map.tiles[ny * map.width + nx];
              if (
                (t === INT_TILES.FLOOR || t === INT_TILES.WOOD || t === INT_TILES.DOOR_OPEN || t === INT_TILES.GRASS) &&
                !(nx === pos.x && ny === pos.y) &&
                !map.npcs.some((o) => o !== npc && o.hp > 0 && o.x === nx && o.y === ny)
              ) {
                npc.x = nx;
                npc.y = ny;
                break;
              }
            }
          }
        } else if (npc.roam && Math.random() < 0.35) {
          const dir = DIRS[Math.floor(Math.random() * 4)];
          const nx = npc.x + dir.dx;
          const ny = npc.y + dir.dy;
          const t = map.tiles[ny * map.width + nx];
          if (
            (t === INT_TILES.FLOOR || t === INT_TILES.GRASS) &&
            !(nx === pos.x && ny === pos.y) &&
            !map.npcs.some((o) => o !== npc && o.hp > 0 && o.x === nx && o.y === ny)
          ) {
            npc.x = nx;
            npc.y = ny;
          }
        }
      }
    }
  }

  _enemyAttackHero(enemy, attackerName) {
    const armor = getArmorById(this.state.hero.armorId);
    const shield = this.state.hero.shieldTurns > 0 ? 8 : 0;
    const dodge = Math.min(0.35, this.state.hero.stats.agi * 0.006);
    if (Math.random() < dodge) {
      this._log(this.t('log.enemy_miss', { attacker: attackerName }), 'normal');
      return;
    }
    const raw = (enemy.atk || 10) * (0.85 + Math.random() * 0.3);
    const dmg = Math.max(1, Math.floor(raw - (armor.defense + shield) * 0.65));
    this.state.hero.hp = Math.max(0, this.state.hero.hp - dmg);
    this.audio.sfx('hurt');
    this._log(this.t('log.enemy_hit', { attacker: attackerName, dmg }), 'combat');
  }

  _handleDeath() {
    this.audio.sfx('hurt');
    this._log(this.t('log.dead'), 'combat');
    // 로드 브리티시 성문 앞 부활 (원작의 부드러운 소프트락 방지)
    this.state.mode = 'overworld';
    this.state.interior = null;
    this.state.dungeon = null;
    this.state.space = null;
    this.state.overworld.x = this.world.startPos.x;
    this.state.overworld.y = this.world.startPos.y;
    this.state.hero.hp = Math.max(100, Math.floor(this.state.hero.hpCap * 0.6));
    this.state.hero.food = Math.max(this.state.hero.food, 80);
    this.state.hero.gold = Math.floor(this.state.hero.gold * 0.75);
    this.audio.playBgm('overworld');
    this._recomputeVisibility();
    this._emit();
  }
}
