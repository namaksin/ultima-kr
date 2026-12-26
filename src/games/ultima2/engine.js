import { computeVisibility } from '../../core/los.js';
import {
  U2_RACES,
  U2_CLASSES,
  U2_SPELLS,
  U2_MONSTERS,
  PLANETS,
  U2_RUMORS_KO,
  U2_RUMORS_EN,
  getU2Weapon,
  getU2Armor,
  getU2Vehicle,
} from './data/definitions.js';
import { generateUltima2Universe, U2_TILES, U2_TILE_KEYS } from './data/worldgen.js';
import {
  buildU2CastleBritish,
  buildHotelCalifornia,
  buildU2Town,
  buildAntosSanctuary,
  buildShadowguardCastle,
  U2_INT_TILES,
} from './data/towngen.js';
import { generateU2DungeonFloor, U2_DNG_TILES } from './data/dungeongen.js';

const DIRS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

export class Ultima2Engine {
  constructor({ i18n, audio, onStateChange, onOpenModal, onVictory }) {
    this.gameId = 'ultima2';
    this.overworldTileKeys = U2_TILE_KEYS;
    this.i18n = i18n;
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.onOpenModal = onOpenModal;
    this.onVictory = onVictory;
    this.universe = generateUltima2Universe();
    this.state = null;
    this.visibleSet = new Set();
    this.vfx = [];
  }

  t(key, params) {
    return this.i18n.t(key, params);
  }

  newGame({ name, raceId, classId, allocated }) {
    const race = U2_RACES.find((r) => r.id === raceId) || U2_RACES[0];
    const cls = U2_CLASSES.find((c) => c.id === classId) || U2_CLASSES[0];
    const stats = {};
    for (const k of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) {
      stats[k] = Math.max(5, 10 + (allocated[k] || 0) + (race.bonus[k] || 0) + (cls.bonus[k] || 0));
    }

    const startHp = 160 + stats.sta * 4;
    const spells = { ...cls.startSpells };
    const firstSpell = Object.keys(spells)[0] || null;
    const startEra = this.universe.eras['1990_ad'];

    this.state = {
      gameId: 'ultima2',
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
        hpCap: Math.max(startHp, 280),
        food: 220,
        gold: 160,
        torches: 6,
        trilithium: 3,
        torchTurns: 0,
        timeStopTurns: 0,
        stats,
        weaponId: cls.startWeapon,
        armorId: cls.startArmor,
        spellId: firstSpell,
        vehicleId: 'foot',
        ownedWeapons: ['hands', cls.startWeapon],
        ownedArmors: ['skin', cls.startArmor],
        ownedVehicles: ['foot'],
        spells,
        hasRing: false,
        visitedEras: { '1990_ad': true },
        visitedPlanets: { earth: true },
      },
      overworld: {
        worldKind: 'era', // 'era' | 'planet'
        eraId: '1990_ad',
        planetId: 'earth',
        x: startEra.startPos.x,
        y: startEra.startPos.y,
        exploredByMap: {},
        enemies: this._spawnOverworldEnemies(startEra),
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

  getCurrentOverworldMap() {
    if (!this.state) return this.universe.eras['1990_ad'];
    const ow = this.state.overworld;
    const map = ow.worldKind === 'planet'
      ? this.universe.planets[ow.planetId]
      : this.universe.eras[ow.eraId];
    const mapKey = `${ow.worldKind}:${map.id}`;
    if (!ow.exploredByMap[mapKey]) {
      ow.exploredByMap[mapKey] = Array.from(new Uint8Array(map.width * map.height));
    }
    return { ...map, explored: ow.exploredByMap[mapKey] };
  }

  _spawnOverworldEnemies(map) {
    const enemies = [];
    const pool = map.kind === 'planet'
      ? ['alien_drone', 'mutant', 'daemon']
      : map.id === '2112_ad'
        ? ['mutant', 'orc', 'thief']
        : map.id === 'legends'
          ? ['daemon', 'balron', 'orc']
          : ['goblin', 'thief', 'skeleton', 'orc'];

    for (let i = 0; i < 6; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const rx = 4 + Math.floor(Math.random() * (map.width - 8));
        const ry = 4 + Math.floor(Math.random() * (map.height - 8));
        const t = map.tiles[ry * map.width + rx];
        if (
          t !== U2_TILES.DEEP_WATER &&
          t !== U2_TILES.SHALLOW_WATER &&
          t !== U2_TILES.MOUNTAIN &&
          !map.locMap.has(`${rx},${ry}`) &&
          Math.hypot(rx - map.startPos.x, ry - map.startPos.y) >= 5
        ) {
          const mId = pool[i % pool.length];
          const def = U2_MONSTERS[mId];
          enemies.push({
            uid: `u2e_${map.id}_${i}`,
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
          break;
        }
      }
    }
    return enemies;
  }

  serialize() {
    if (!this.state) return null;
    this._syncLocationLabel();
    const clone = JSON.parse(JSON.stringify(this.state));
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
    else if (this.state.mode === 'minax') this.audio.playBgm('mondain');
  }

  _emit() {
    this._syncLocationLabel();
    this.onStateChange?.(this.state, this.visibleSet);
  }

  _syncLocationLabel() {
    if (!this.state) return;
    const isKo = this.i18n.lang === 'ko';
    if (this.state.mode === 'overworld') {
      const ow = this.state.overworld;
      if (ow.worldKind === 'planet') {
        const p = PLANETS.find((x) => x.id === ow.planetId);
        this.state.locationLabel = p ? (isKo ? `태양계 — ${p.nameKo}` : `Solar System — ${p.nameEn}`) : ow.planetId;
      } else {
        this.state.locationLabel = this.t(`era.${ow.eraId}`);
      }
    } else if (this.state.mode === 'interior' || this.state.mode === 'minax') {
      this.state.locationLabel = isKo ? this.state.interior.nameKo : this.state.interior.nameEn;
    } else if (this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const nm = isKo ? d.nameKo : d.nameEn;
      const lvl = d.isTower ? (isKo ? `지상 ${d.depth}층` : `Floor ${d.depth}`) : (isKo ? `지하 ${d.depth}층` : `B${d.depth}F`);
      this.state.locationLabel = `${nm} — ${lvl}`;
    } else if (this.state.mode === 'space') {
      this.state.locationLabel = isKo ? '태양계 하이퍼스페이스 궤도' : 'Solar System Hyperspace';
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

  getPlayerPos() {
    if (!this.state) return { x: 0, y: 0 };
    if (this.state.mode === 'overworld') return { x: this.state.overworld.x, y: this.state.overworld.y };
    if (this.state.mode === 'interior' || this.state.mode === 'minax') {
      return { x: this.state.interior.playerX, y: this.state.interior.playerY };
    }
    if (this.state.mode === 'dungeon') return { x: this.state.dungeon.x, y: this.state.dungeon.y };
    return { x: 0, y: 0 };
  }

  _recomputeVisibility() {
    if (!this.state) return;
    const mode = this.state.mode;
    if (mode === 'overworld') {
      const map = this.getCurrentOverworldMap();
      const { x, y } = this.state.overworld;
      this.visibleSet = computeVisibility(x, y, 8, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
        const t = map.tiles[ty * map.width + tx];
        return t === U2_TILES.MOUNTAIN || t === U2_TILES.FOREST;
      });
      for (const k of this.visibleSet) {
        const [kx, ky] = k.split(',').map(Number);
        if (kx >= 0 && ky >= 0 && kx < map.width && ky < map.height) map.explored[ky * map.width + kx] = 1;
      }
    } else if (mode === 'interior' || mode === 'minax') {
      const map = this.state.interior;
      this.visibleSet = computeVisibility(map.playerX, map.playerY, 9, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
        const t = map.tiles[ty * map.width + tx];
        return t === U2_INT_TILES.WALL || t === U2_INT_TILES.DOOR_CLOSED || t === U2_INT_TILES.DOOR_LOCKED;
      });
    } else if (mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      const rad = this.state.hero.torchTurns > 0 ? 5 : 2;
      this.visibleSet = computeVisibility(d.x, d.y, rad, (tx, ty) => {
        if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return true;
        const t = floor.tiles[ty * floor.width + tx];
        return t === U2_DNG_TILES.WALL || t === U2_DNG_TILES.SECRET_WALL || t === U2_DNG_TILES.DOOR;
      });
      for (const k of this.visibleSet) {
        const [kx, ky] = k.split(',').map(Number);
        if (kx >= 0 && ky >= 0 && kx < floor.width && ky < floor.height) floor.explored[ky * floor.width + kx] = 1;
      }
    } else {
      this.visibleSet = new Set();
    }
  }

  // ==================== Action Dispatch ====================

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
      this._landOnSelectedPlanet();
      return;
    }

    if (this.state.mode === 'dungeon' && this.state.dungeon.viewMode === '3d') {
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
    else if (mode === 'interior' || mode === 'minax') this._moveInterior(dx, dy);
    else if (mode === 'dungeon') this._moveDungeon(dx, dy);
    else if (mode === 'space') {
      const sp = this.state.space;
      const step = dx !== 0 ? dx : dy;
      sp.selectedIdx = (sp.selectedIdx + step + PLANETS.length) % PLANETS.length;
      this.audio.sfx('step');
      this._emit();
    }
  }

  _handleCommand(cmd) {
    const mode = this.state.mode;
    const isKo = this.i18n.lang === 'ko';

    if (cmd === 'mute') { this.audio.toggleMute(); this._emit(); return; }
    if (cmd === 'help') { this.onOpenModal?.('help'); return; }
    if (cmd === 'ztats') { this.onOpenModal?.('ztats'); return; }
    if (cmd === 'ready') { this.onOpenModal?.('ready'); return; }
    if (cmd === 'magic') { this.onOpenModal?.('magic'); return; }
    if (cmd === 'quit_save') { this.onOpenModal?.('save'); return; }
    if (cmd === 'view') { if (mode !== 'space') this.onOpenModal?.('map'); return; }

    if (cmd === 'toggle_dungeon_view' && mode === 'dungeon') {
      this.state.dungeon.viewMode = this.state.dungeon.viewMode === '3d' ? 'topdown' : '3d';
      this._emit();
      return;
    }

    if (cmd === 'pass') {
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
      if (mode === 'space') return;
      const pos = this.getPlayerPos();
      this.state.pendingAction = {
        type: 'look',
        cx: pos.x,
        cy: pos.y,
        prompt: isKo ? '[조사 모드] 방향키/클릭으로 대상을 확인하시오 (Esc 종료)' : '[LOOK] Inspect tile (Esc exit)',
      };
      this._inspectTile(pos.x, pos.y);
      this._emit();
      return;
    }

    if (cmd === 'enter') { this._tryEnter(); return; }
    if (cmd === 'klimb') { this._tryKlimb('up'); return; }
    if (cmd === 'descend') { this._tryKlimb('down'); return; }
    if (cmd === 'board') { this._tryBoard(); return; }
    if (cmd === 'exit_vehicle') { this._tryExitVehicle(); return; }
    if (cmd === 'search') { this._trySearch(); return; }
    if (cmd === 'cast') { this._tryCast(); return; }
    if (cmd === 'use') {
      if (mode === 'space') this._landOnSelectedPlanet();
      else if (mode === 'overworld' && this.state.hero.vehicleId === 'rocket') this._launchRocket();
      else this.onOpenModal?.('ztats', 3);
      return;
    }
    if (cmd === 'hole_up') {
      if (mode === 'space') {
        this.state.space.selectedIdx = (this.state.space.selectedIdx + 1) % PLANETS.length;
        this.audio.sfx('spell');
        this._emit();
      } else {
        this._tryCamp();
      }
      return;
    }
    if (cmd === 'smart_action') { this._trySmartAction(); return; }
    if (cmd === 'talk') { this._tryTalk(); return; }
    if (cmd === 'get') { this._tryGet(); return; }
    if (cmd === 'attack') {
      if (mode === 'dungeon' && this.state.dungeon.viewMode === '3d') {
        const d = DIRS[this.state.dungeon.facing];
        this._executeDirectionalCommand('attack', d.dx, d.dy);
      } else {
        this._startDirCmd('attack', isKo ? '[공격] 방향을 선택하시오' : '[ATTACK] Choose direction');
      }
      return;
    }
    if (cmd === 'fire') {
      this._startDirCmd('fire', isKo ? '[포격] 방향을 선택하시오' : '[FIRE] Choose direction');
      return;
    }
    if (cmd === 'open') {
      this._startDirCmd('open', isKo ? '[열기] 방향을 선택하시오' : '[OPEN] Choose direction');
      return;
    }
    if (cmd === 'jimmy') {
      this._startDirCmd('jimmy', isKo ? '[자물쇠 따기] 방향을 선택하시오' : '[JIMMY] Choose direction');
    }
  }

  _startDirCmd(cmd, prompt) {
    this.state.pendingAction = { type: 'dir_cmd', cmd, prompt };
    this._emit();
  }

  // ==================== Overworld Movement (5 Eras + 9 Planets) ====================

  _canEnterTile(map, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
    const t = map.tiles[ty * map.width + tx];
    const veh = getU2Vehicle(this.state.hero.vehicleId);
    if (veh.fly) return true;
    const isWater = t === U2_TILES.DEEP_WATER || t === U2_TILES.SHALLOW_WATER;
    if (isWater) return veh.water;
    if (t === U2_TILES.MOUNTAIN) return false;
    return veh.land;
  }

  _moveOverworld(dx, dy) {
    const ow = this.state.overworld;
    const map = this.getCurrentOverworldMap();
    const nx = ow.x + dx;
    const ny = ow.y + dy;

    const enemy = ow.enemies.find((e) => e.x === nx && e.y === ny);
    if (enemy) {
      this._attackOverworldEnemy(enemy);
      return;
    }

    if (!this._canEnterTile(map, nx, ny)) {
      this.audio.sfx('bump');
      this._log(this.t('log.blocked'), 'warn');
      this._emit();
      return;
    }

    ow.x = nx;
    ow.y = ny;
    this.audio.sfx('step');

    const loc = map.locMap.get(`${nx},${ny}`);
    if (loc) {
      const nm = this.i18n.lang === 'ko' ? loc.nameKo : loc.nameEn;
      this._log(
        this.i18n.lang === 'ko'
          ? `${nm} 앞에 도착했다. [E] 또는 [Enter]로 진입하시오.`
          : `At ${nm}. Press [E] or [Enter].`,
        'info'
      );
    }

    this._advanceTurn();
  }

  // ==================== Interior & Minax Castle ====================

  _moveInterior(dx, dy) {
    const map = this.state.interior;
    const nx = map.playerX + dx;
    const ny = map.playerY + dy;

    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
      if (this.state.mode === 'minax') {
        this._log(this.i18n.lang === 'ko' ? '여마법사 미낙스를 쓰러뜨리기 전에는 후퇴할 수 없다!' : 'Cannot flee from Minax!', 'warn');
        this._emit();
        return;
      }
      const nm = this.i18n.lang === 'ko' ? map.nameKo : map.nameEn;
      this.state.mode = 'overworld';
      this.state.interior = null;
      this._log(this.t('log.leave_place', { place: nm }), 'system');
      this.audio.playBgm('overworld');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    const npc = map.npcs.find((n) => n.hp > 0 && n.x === nx && n.y === ny);
    if (npc) {
      if (npc.hostile) this._attackInteriorNpc(npc);
      else this._interactNpc(npc);
      return;
    }

    const tile = map.tiles[ny * map.width + nx];
    if (tile === U2_INT_TILES.DOOR_CLOSED) {
      map.tiles[ny * map.width + nx] = U2_INT_TILES.DOOR_OPEN;
      this.audio.sfx('door');
      this._log(this.t('log.door_open'), 'normal');
      this._recomputeVisibility();
      this._emit();
      return;
    }
    if (tile === U2_INT_TILES.DOOR_LOCKED) {
      this._log(this.t('log.door_locked'), 'warn');
      this._emit();
      return;
    }
    if (tile === U2_INT_TILES.CHEST) {
      this._lootInteriorChest(nx, ny);
      return;
    }
    if (
      tile === U2_INT_TILES.WALL ||
      tile === U2_INT_TILES.BARS ||
      tile === U2_INT_TILES.COUNTER ||
      tile === U2_INT_TILES.WATER ||
      tile === U2_INT_TILES.FORCEFIELD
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

  // ==================== Dungeon & Tower Movement ====================

  _moveDungeon(dx, dy) {
    const d = this.state.dungeon;
    const floor = d.floors[d.depth];
    let stepDx = dx;
    let stepDy = dy;

    if (d.viewMode === '3d') {
      if (dx === -1) { d.facing = (d.facing + 3) % 4; this._emit(); return; }
      if (dx === 1) { d.facing = (d.facing + 1) % 4; this._emit(); return; }
      const fwd = DIRS[d.facing];
      stepDx = dy === -1 ? fwd.dx : -fwd.dx;
      stepDy = dy === -1 ? fwd.dy : -fwd.dy;
    } else {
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

    if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) return;
    const tile = floor.tiles[ny * floor.width + nx];
    if (tile === U2_DNG_TILES.WALL || tile === U2_DNG_TILES.SECRET_WALL) {
      this.audio.sfx('bump');
      this._log(this.t('log.blocked'), 'warn');
      this._emit();
      return;
    }
    if (tile === U2_DNG_TILES.DOOR) {
      floor.tiles[ny * floor.width + nx] = U2_DNG_TILES.FLOOR;
      this.audio.sfx('door');
    }

    d.x = nx;
    d.y = ny;
    this.audio.sfx('step');

    if (tile === U2_DNG_TILES.CHEST || tile === U2_DNG_TILES.COFFIN) {
      this._lootDungeonChest(nx, ny);
    } else if (tile === U2_DNG_TILES.ENILNO_PEDESTAL) {
      this._claimEnilno(nx, ny);
    }

    this._advanceTurn();
  }

  _claimEnilno(x, y) {
    const floor = this.state.dungeon.floors[this.state.dungeon.depth];
    floor.tiles[y * floor.width + x] = U2_DNG_TILES.FLOOR;
    if (!this.state.hero.ownedWeapons.includes('enilno')) {
      this.state.hero.ownedWeapons.push('enilno');
    }
    this.state.hero.weaponId = 'enilno';
    this.audio.sfx('fanfare');
    this._log(this.t('log.enilno_found'), 'good');
  }

  // ==================== Time Doors, Space & Planetary Landing ====================

  _tryEnter() {
    if (this.state.mode !== 'overworld') return;
    const map = this.getCurrentOverworldMap();
    const loc = map.locMap.get(`${this.state.overworld.x},${this.state.overworld.y}`);
    if (!loc) {
      this._log(this.i18n.lang === 'ko' ? '마을, 성, 호텔, 탑, 던전, 시간문 위에서 [E]를 누르시오.' : 'Stand on a location first.', 'info');
      this._emit();
      return;
    }

    const name = this.i18n.lang === 'ko' ? loc.nameKo : loc.nameEn;

    // 1) 시간문 (Time Door)
    if (loc.type === 'time_door') {
      if (loc.requiresRing && !this.state.hero.hasRing) {
        this.audio.sfx('bump');
        this._log(this.t('log.time_door_locked'), 'warn');
        this._emit();
        return;
      }
      const targetEra = this.universe.eras[loc.targetEra];
      this.state.overworld.worldKind = 'era';
      this.state.overworld.eraId = targetEra.id;
      this.state.overworld.planetId = 'earth';
      this.state.overworld.x = targetEra.startPos.x;
      this.state.overworld.y = targetEra.startPos.y;
      this.state.overworld.enemies = this._spawnOverworldEnemies(targetEra);
      this.state.hero.visitedEras[targetEra.id] = true;
      this.audio.sfx('fanfare');
      this._log(this.t('log.time_door_jump', { era: this.t(`era.${targetEra.id}`) }), 'good');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    // 2) 로켓 발사대
    if (loc.type === 'launchpad') {
      if (this.state.hero.ownedVehicles.includes('rocket')) {
        this.state.hero.vehicleId = 'rocket';
        this._launchRocket();
      } else {
        this._log(this.i18n.lang === 'ko' ? '2112년 컴퓨터 캠프에서 [우주 로켓]을 구입한 뒤 발사하시오!' : 'Buy a Space Rocket at Computer Camp first!', 'info');
        this._emit();
      }
      return;
    }

    // 3) 내부 장소들
    if (loc.type === 'castle_british' || loc.type === 'hotel' || loc.type === 'town' || loc.type === 'antos_sanctuary' || loc.type === 'shadowguard') {
      const intMap =
        loc.type === 'castle_british' ? buildU2CastleBritish(loc) :
        loc.type === 'hotel' ? buildHotelCalifornia(loc) :
        loc.type === 'antos_sanctuary' ? buildAntosSanctuary(loc) :
        loc.type === 'shadowguard' ? buildShadowguardCastle(loc) :
        buildU2Town(loc);
      intMap.playerX = intMap.entryPos.x;
      intMap.playerY = intMap.entryPos.y;
      this.state.mode = loc.type === 'shadowguard' ? 'minax' : 'interior';
      this.state.interior = intMap;
      this._log(this.t('log.enter_place', { place: name }), 'system');
      if (loc.type === 'shadowguard') {
        this._log(
          this.i18n.lang === 'ko'
            ? '여마법사 미낙스가 기다리고 있다! 반드시 [신검 에닐노]를 장착([R])해 맞서라!'
            : 'Minax awaits! Equip Quicksword Enilno ([R])!',
          'warn'
        );
      }
      this._playModeBgm();
      this._recomputeVisibility();
      this._emit();
      return;
    }

    // 4) 던전 & 탑
    if (loc.type === 'dungeon' || loc.type === 'tower') {
      const isTower = Boolean(loc.isTower);
      const floor1 = generateU2DungeonFloor(loc.id, loc.seed, 1, { isTower, hasEnilno: Boolean(loc.hasEnilno) });
      this.state.mode = 'dungeon';
      this.state.dungeon = {
        locId: loc.id,
        nameKo: loc.nameKo,
        nameEn: loc.nameEn,
        seed: loc.seed,
        isTower,
        hasEnilno: Boolean(loc.hasEnilno),
        depth: 1,
        x: floor1.entryPos.x,
        y: floor1.entryPos.y,
        facing: 1,
        killsThisRun: 0,
        viewMode: '3d',
        floors: { 1: floor1 },
      };
      this._log(this.t('log.enter_place', { place: name }), 'system');
      if (loc.hasEnilno) {
        this._log(this.i18n.lang === 'ko' ? '전설의 [신검 에닐노]가 이 탑의 꼭대기(4층)에 잠들어 있다! [K]로 올라가라!' : 'Quicksword Enilno rests atop Floor 4! Climb up with [K]!', 'good');
      }
      this.audio.playBgm('dungeon');
      this._recomputeVisibility();
      this._emit();
    }
  }

  _launchRocket() {
    if (this.state.hero.vehicleId !== 'rocket' || this.state.hero.trilithium <= 0) {
      this._log(this.t('log.need_rocket'), 'warn');
      this._emit();
      return;
    }
    this.state.hero.trilithium--;
    const curPlanetIdx = Math.max(0, PLANETS.findIndex((p) => p.id === this.state.overworld.planetId));
    this.state.mode = 'space';
    this.state.space = { selectedIdx: curPlanetIdx };
    this.audio.sfx('fanfare');
    this.audio.playBgm('space');
    this._log(this.t('log.rocket_launch'), 'good');
    this._log(
      this.i18n.lang === 'ko'
        ? '[태양계 항법] ←→ 또는 [H]: 행성 선택 (9번 = 행성 X) · [U] 또는 [Enter]: 선택한 행성에 착륙'
        : '[SOLAR NAV] ←→/[H]: Select Planet (9 = Planet X) · [U]/[Enter]: Land',
      'info'
    );
    this._emit();
  }

  _landOnSelectedPlanet() {
    const sp = this.state.space;
    const planet = PLANETS[sp.selectedIdx] || PLANETS[0];
    this.state.mode = 'overworld';
    this.state.space = null;
    this.state.hero.visitedPlanets[planet.id] = true;

    if (planet.id === 'earth') {
      const era = this.universe.eras[this.state.overworld.eraId];
      this.state.overworld.worldKind = 'era';
      this.state.overworld.planetId = 'earth';
      this.state.overworld.x = era.startPos.x;
      this.state.overworld.y = era.startPos.y;
      this.state.overworld.enemies = this._spawnOverworldEnemies(era);
    } else {
      const pMap = this.universe.planets[planet.id];
      this.state.overworld.worldKind = 'planet';
      this.state.overworld.planetId = planet.id;
      this.state.overworld.x = pMap.startPos.x;
      this.state.overworld.y = pMap.startPos.y;
      this.state.overworld.enemies = this._spawnOverworldEnemies(pMap);

      if (this.state.hero.armorId !== 'power_armor') {
        this.state.hero.hp = Math.max(10, this.state.hero.hp - 35);
        this.audio.sfx('hurt');
        this._log(this.t('log.planet_hazard'), 'warn');
      }
    }

    this.audio.sfx('door');
    this.audio.playBgm('overworld');
    this._log(this.t('log.planet_land', { planet: this.i18n.lang === 'ko' ? planet.nameKo : planet.nameEn }), 'good');
    this._recomputeVisibility();
    this._emit();
  }

  _tryKlimb(dir) {
    if (this.state.mode === 'overworld') {
      if (this.state.hero.vehicleId === 'rocket') this._launchRocket();
      else {
        this._log(this.t('log.need_rocket'), 'info');
        this._emit();
      }
      return;
    }
    if (this.state.mode !== 'dungeon') return;

    const d = this.state.dungeon;
    const floor = d.floors[d.depth];
    const tile = floor.tiles[d.y * floor.width + d.x];

    const goBack =
      (d.isTower && tile === U2_DNG_TILES.LADDER_DOWN && (dir === 'down' || dir === 'smart')) ||
      (!d.isTower && tile === U2_DNG_TILES.LADDER_UP && (dir === 'up' || dir === 'smart'));

    const goDeeper =
      (d.isTower && tile === U2_DNG_TILES.LADDER_UP && (dir === 'up' || dir === 'smart')) ||
      (!d.isTower && tile === U2_DNG_TILES.LADDER_DOWN && (dir === 'down' || dir === 'smart' || dir === 'up'));

    if (goBack) {
      if (d.depth === 1) {
        const nm = this.i18n.lang === 'ko' ? d.nameKo : d.nameEn;
        this.state.mode = 'overworld';
        this.state.dungeon = null;
        this._log(this.t('log.leave_place', { place: nm }), 'system');
        this.audio.playBgm('overworld');
        this._recomputeVisibility();
        this._emit();
        return;
      }
      d.depth--;
      const prev = d.floors[d.depth];
      d.x = prev.nextPos.x;
      d.y = prev.nextPos.y;
      this.audio.sfx('door');
      this._recomputeVisibility();
      this._emit();
      return;
    }

    if (goDeeper && d.depth < floor.maxDepth) {
      d.depth++;
      if (!d.floors[d.depth]) {
        d.floors[d.depth] = generateU2DungeonFloor(d.locId, d.seed, d.depth, { isTower: d.isTower, hasEnilno: d.hasEnilno });
      }
      const next = d.floors[d.depth];
      d.x = next.entryPos.x;
      d.y = next.entryPos.y;
      this.audio.sfx('door');
      this._log(
        this.i18n.lang === 'ko'
          ? (d.isTower ? `탑 ${d.depth}층으로 올라갔다.` : `지하 ${d.depth}층으로 내려갔다.`)
          : `Moved to Level ${d.depth}.`,
        'info'
      );
      this._recomputeVisibility();
      this._emit();
      return;
    }

    this._log(this.i18n.lang === 'ko' ? '사다리 위에서 [K](오르기) 또는 [D](내려가기)를 누르시오.' : 'Stand on a ladder first.', 'info');
    this._emit();
  }

  _tryBoard() {
    if (this.state.mode !== 'overworld') return;
    const owned = this.state.hero.ownedVehicles.filter((v) => v !== 'foot');
    if (owned.length === 0) {
      this._log(this.i18n.lang === 'ko' ? '보유한 탈것이 없다. 마을 상점에서 구입하시오.' : 'No vehicles owned.', 'warn');
      this._emit();
      return;
    }
    const idx = owned.indexOf(this.state.hero.vehicleId);
    const next = owned[(idx + 1) % owned.length];
    this.state.hero.vehicleId = next;
    this.audio.sfx('door');
    this._log(this.t('log.board', { vehicle: this.t(`vehicle.${next}`) }), 'good');
    if (next === 'rocket') {
      this._log(this.i18n.lang === 'ko' ? '팁: 우주 로켓에 탑승한 상태에서 [K]를 누르면 태양계로 발사한다!' : 'Tip: Press [K] in Rocket to launch to Solar System!', 'info');
    }
    this._emit();
  }

  _tryExitVehicle() {
    if (this.state.mode === 'space') {
      this._landOnSelectedPlanet();
      return;
    }
    if (this.state.hero.vehicleId === 'foot') return;
    const map = this.getCurrentOverworldMap();
    const t = map.tiles[this.state.overworld.y * map.width + this.state.overworld.x];
    if (t === U2_TILES.DEEP_WATER || t === U2_TILES.SHALLOW_WATER || t === U2_TILES.MOUNTAIN) {
      this._log(this.i18n.lang === 'ko' ? '바다나 산 위에서는 내릴 수 없다!' : 'Cannot exit here!', 'warn');
      this._emit();
      return;
    }
    const old = this.t(`vehicle.${this.state.hero.vehicleId}`);
    this.state.hero.vehicleId = 'foot';
    this._log(this.t('log.exit_vehicle', { vehicle: old }), 'normal');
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
        if (tx >= 0 && ty >= 0 && tx < floor.width && ty < floor.height && floor.tiles[ty * floor.width + tx] === U2_DNG_TILES.SECRET_WALL) {
          floor.tiles[ty * floor.width + tx] = U2_DNG_TILES.DOOR;
          found = true;
        }
      }
      this._log(found ? this.t('log.search_secret') : this.t('log.search_nothing'), found ? 'good' : 'normal');
      if (found) this._recomputeVisibility();
      this._advanceTurn();
      return;
    }
    this._log(this.t('log.search_nothing'), 'normal');
    this._advanceTurn();
  }

  _tryCamp() {
    if (this.state.mode !== 'overworld' || this.state.hero.food < 5) {
      this._log(this.i18n.lang === 'ko' ? '야외에서 식량 5 이상이 있어야 야영할 수 있다.' : 'Need 5 food outdoors to camp.', 'warn');
      this._emit();
      return;
    }
    this.state.hero.food -= 5;
    const heal = 30 + this.state.hero.stats.sta;
    this.state.hero.hp = Math.min(this.state.hero.hpCap, this.state.hero.hp + heal);
    this.audio.sfx('spell');
    this._log(this.i18n.lang === 'ko' ? `야영하여 체력을 +${heal} 회복했다.` : `Camped and healed +${heal} HP.`, 'good');
    this._advanceTurn();
  }

  _tryTalk() {
    if (this.state.mode !== 'interior') {
      this._log(this.i18n.lang === 'ko' ? '주변에 대화할 인물이 없다.' : 'No one nearby.', 'info');
      this._emit();
      return;
    }
    const map = this.state.interior;
    const near = map.npcs.filter((n) => n.hp > 0 && !n.hostile && Math.abs(n.x - map.playerX) + Math.abs(n.y - map.playerY) <= 2);
    if (near.length > 0) {
      this._interactNpc(near[0]);
    } else {
      this._log(this.i18n.lang === 'ko' ? '상대방에게 더 가까이 다가가시오.' : 'Move closer to talk.', 'info');
      this._emit();
    }
  }

  _tryGet() {
    if (this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      for (const dir of [{ dx: 0, dy: 0 }, ...DIRS]) {
        const tx = d.x + dir.dx;
        const ty = d.y + dir.dy;
        if (tx >= 0 && ty >= 0 && tx < floor.width && ty < floor.height) {
          const t = floor.tiles[ty * floor.width + tx];
          if (t === U2_DNG_TILES.ENILNO_PEDESTAL) { this._claimEnilno(tx, ty); this._emit(); return; }
          if (t === U2_DNG_TILES.CHEST) { this._lootDungeonChest(tx, ty); this._emit(); return; }
        }
      }
    }
    this._log(this.i18n.lang === 'ko' ? '주변에 주울 것이 없다.' : 'Nothing to get.', 'info');
    this._emit();
  }

  _trySmartAction() {
    const mode = this.state.mode;
    if (mode === 'space') { this._landOnSelectedPlanet(); return; }
    if (mode === 'overworld') {
      const map = this.getCurrentOverworldMap();
      if (map.locMap.has(`${this.state.overworld.x},${this.state.overworld.y}`)) {
        this._tryEnter();
        return;
      }
      if (this.state.hero.vehicleId === 'rocket') {
        this._launchRocket();
        return;
      }
      const nearE = this.state.overworld.enemies.find((e) => Math.abs(e.x - this.state.overworld.x) + Math.abs(e.y - this.state.overworld.y) === 1);
      if (nearE) { this._attackOverworldEnemy(nearE); return; }
      this._emit();
      return;
    }
    if (mode === 'interior' || mode === 'minax') {
      const map = this.state.interior;
      const hostile = map.npcs.find((n) => n.hp > 0 && n.hostile && Math.abs(n.x - map.playerX) + Math.abs(n.y - map.playerY) <= getU2Weapon(this.state.hero.weaponId).range);
      if (hostile) { this._attackInteriorNpc(hostile); return; }
      this._tryTalk();
      return;
    }
    if (mode === 'dungeon') {
      const d = this.state.dungeon;
      const floor = d.floors[d.depth];
      const cur = floor.tiles[d.y * floor.width + d.x];
      if (cur === U2_DNG_TILES.LADDER_UP || cur === U2_DNG_TILES.LADDER_DOWN) {
        this._tryKlimb('smart');
        return;
      }
      const fwd = DIRS[d.facing];
      const enemy = floor.enemies.find((e) => e.hp > 0 && e.x === d.x + fwd.dx && e.y === d.y + fwd.dy);
      if (enemy) { this._attackDungeonEnemy(enemy); return; }
      this._trySearch();
    }
  }

  // ==================== Combat, Magic & Minax Boss ====================

  _executeDirectionalCommand(cmd, dx, dy) {
    const mode = this.state.mode;
    if (cmd === 'attack' || cmd === 'fire') {
      const w = getU2Weapon(this.state.hero.weaponId);
      const veh = getU2Vehicle(this.state.hero.vehicleId);
      const isFire = cmd === 'fire';
      const range = isFire ? (veh.cannons > 0 ? 5 : 0) : w.range;
      if (isFire && range === 0) {
        this._log(this.i18n.lang === 'ko' ? '범선·비행기·로켓 탑승 시 포격할 수 있다.' : 'Need armed vehicle.', 'warn');
        this._emit();
        return;
      }

      if (mode === 'overworld') {
        for (let s = 1; s <= range; s++) {
          const tx = this.state.overworld.x + dx * s;
          const ty = this.state.overworld.y + dy * s;
          const e = this.state.overworld.enemies.find((en) => en.x === tx && en.y === ty);
          if (e) { this._attackOverworldEnemy(e, isFire ? veh.cannons : null); return; }
        }
        this._advanceTurn();
        return;
      }
      if (mode === 'interior' || mode === 'minax') {
        const map = this.state.interior;
        for (let s = 1; s <= range; s++) {
          const tx = map.playerX + dx * s;
          const ty = map.playerY + dy * s;
          const npc = map.npcs.find((n) => n.hp > 0 && n.x === tx && n.y === ty);
          if (npc) { this._attackInteriorNpc(npc); return; }
          if (tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && map.tiles[ty * map.width + tx] === U2_INT_TILES.WALL) break;
        }
        this._advanceTurn();
        return;
      }
      if (mode === 'dungeon') {
        const d = this.state.dungeon;
        const fl = d.floors[d.depth];
        for (let s = 1; s <= range; s++) {
          const tx = d.x + dx * s;
          const ty = d.y + dy * s;
          const e = fl.enemies.find((en) => en.hp > 0 && en.x === tx && en.y === ty);
          if (e) { this._attackDungeonEnemy(e); return; }
        }
        this._advanceTurn();
        return;
      }
    }

    if (cmd === 'open' || cmd === 'jimmy') {
      if (mode === 'interior') {
        const map = this.state.interior;
        const tx = map.playerX + dx;
        const ty = map.playerY + dy;
        const t = map.tiles[ty * map.width + tx];
        if (t === U2_INT_TILES.DOOR_CLOSED || (cmd === 'jimmy' && t === U2_INT_TILES.DOOR_LOCKED)) {
          map.tiles[ty * map.width + tx] = U2_INT_TILES.DOOR_OPEN;
          this.audio.sfx('door');
          this._log(this.t('log.door_open'), 'good');
          this._recomputeVisibility();
        }
        this._emit();
      }
    }
  }

  _calcHeroDamage(overridePower = null) {
    const w = getU2Weapon(this.state.hero.weaponId);
    const power = overridePower ?? w.power;
    const dmg = Math.max(3, Math.floor((power + this.state.hero.stats.str * 0.7) * (0.9 + Math.random() * 0.22)));
    return { dmg, weaponName: overridePower ? this.t(`vehicle.${this.state.hero.vehicleId}`) : this.t(`weapon.${w.id}`) };
  }

  _attackOverworldEnemy(enemy, vehPower = null) {
    const { dmg, weaponName } = this._calcHeroDamage(vehPower);
    const finalDmg = Math.max(2, dmg - Math.floor(enemy.def * 0.45));
    const name = this.t(`monster.${enemy.monsterId}`);
    enemy.hp -= finalDmg;
    this.audio.sfx(vehPower ? 'laser' : 'hit');
    this._addVfx({ kind: 'slash', x: enemy.x, y: enemy.y, color: '#ffdf78' });
    this._addVfx({ kind: 'floatText', x: enemy.x, y: enemy.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
    this._log(this.t('log.attack_hit', { weapon: weaponName, target: name, dmg: finalDmg }), 'combat');

    if (enemy.hp <= 0) {
      this.state.overworld.enemies = this.state.overworld.enemies.filter((e) => e !== enemy);
      this._rewardKill(enemy.monsterId, enemy.xp, enemy.gold);
    }
    this._advanceTurn();
  }

  _attackDungeonEnemy(enemy) {
    const { dmg, weaponName } = this._calcHeroDamage();
    const finalDmg = Math.max(2, dmg - Math.floor(enemy.def * 0.45));
    const name = this.t(`monster.${enemy.monsterId}`);
    enemy.hp -= finalDmg;
    this.audio.sfx('hit');
    this._addVfx({ kind: 'slash', x: enemy.x, y: enemy.y, color: '#ffdf78' });
    this._addVfx({ kind: 'floatText', x: enemy.x, y: enemy.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
    this._log(this.t('log.attack_hit', { weapon: weaponName, target: name, dmg: finalDmg }), 'combat');

    if (enemy.hp <= 0) {
      const fl = this.state.dungeon.floors[this.state.dungeon.depth];
      fl.enemies = fl.enemies.filter((e) => e !== enemy);
      this.state.dungeon.killsThisRun++;
      this._rewardKill(enemy.monsterId, enemy.xp, enemy.gold);
    }
    this._advanceTurn();
  }

  _attackInteriorNpc(npc) {
    if (npc.role === 'u2_lord_british' || npc.role === 'u2_father_antos') {
      this._log(this.i18n.lang === 'ko' ? '그 분은 공격할 수 없다.' : 'Cannot attack.', 'warn');
      this._emit();
      return;
    }

    // 미낙스 신검 에닐노 체크!
    if (npc.role === 'minax' && this.state.hero.weaponId !== 'enilno') {
      this.audio.sfx('spell');
      this._log(this.t('log.minax_immune'), 'warn');
      this._advanceTurn();
      return;
    }

    const { dmg, weaponName } = this._calcHeroDamage();
    const finalDmg = Math.max(3, dmg - Math.floor((npc.def || 4) * 0.45));
    npc.hp -= finalDmg;
    npc.hostile = true;
    this.audio.sfx('hit');
    this._addVfx({ kind: 'slash', x: npc.x, y: npc.y, color: '#7ef3ff' });
    this._addVfx({ kind: 'floatText', x: npc.x, y: npc.y, text: `-${finalDmg}`, color: '#ff7b6b', duration: 650 });
    this._log(this.t('log.attack_hit', { weapon: weaponName, target: this.i18n.lang === 'ko' ? npc.nameKo : npc.nameEn, dmg: finalDmg }), 'combat');

    if (npc.role === 'minax') {
      if (npc.hp <= 0) {
        this.state.victory = true;
        this.audio.sfx('fanfare');
        this._emit();
        this.onVictory?.(this.state);
        return;
      }
      // 미낙스 피격 시 성 안 순간이동 기믹!
      if (Math.random() < 0.55) {
        const spots = [[4, 4], [16, 4], [10, 4], [5, 12], [15, 12], [10, 9]];
        const pick = spots[Math.floor(Math.random() * spots.length)];
        npc.x = pick[0];
        npc.y = pick[1];
        this._log(this.t('log.minax_teleport'), 'warn');
      }
    } else if (npc.hp <= 0) {
      this._rewardKill(npc.monsterId || 'guard', npc.xp || 60, npc.gold || 50);
    }

    this._advanceTurn();
  }

  _rewardKill(monsterId, xp, gold) {
    this.state.hero.xp += xp;
    this.state.hero.gold += gold;
    this.audio.sfx('kill');
    this._log(this.t('log.enemy_killed', { target: this.t(`monster.${monsterId}`), xp, gold }), 'good');
    const h = this.state.hero;
    if (h.xp >= h.level * 180 && h.level < 10) {
      h.level++;
      for (const k of ['str', 'agi', 'sta', 'cha', 'wis', 'int']) h.stats[k] = Math.min(99, h.stats[k] + 2);
      h.hp += 45;
      h.hpCap = Math.max(h.hpCap, h.hp);
      this.audio.sfx('fanfare');
      this._log(this.t('log.level_up', { level: h.level }), 'good');
    }
  }

  _tryCast() {
    const h = this.state.hero;
    const sp = h.spellId;
    if (!sp || (h.spells[sp] || 0) <= 0) {
      this.onOpenModal?.('magic');
      return;
    }

    h.spells[sp]--;
    this.audio.sfx('spell');

    if (sp === 'light') {
      h.torchTurns = 150;
      this._log(this.i18n.lang === 'ko' ? '빛의 주문으로 주변이 환해졌다!' : 'Light illuminates the area!', 'good');
      this._recomputeVisibility();
    } else if (sp === 'heal') {
      const heal = 45 + h.stats.wis * 2;
      h.hp = Math.min(h.hpCap, h.hp + heal);
      this._log(this.i18n.lang === 'ko' ? `치유 주문으로 체력을 +${heal} 회복했다!` : `Healed +${heal} HP!`, 'good');
    } else if (sp === 'time_stop') {
      h.timeStopTurns = 3;
      this._log(this.i18n.lang === 'ko' ? '시간 정지! 3턴 동안 적들이 멈췄다!' : 'Time Stop! Enemies frozen for 3 turns!', 'good');
    } else if (sp === 'magic_missile' || sp === 'kill') {
      const target = this._findVisibleEnemy();
      if (target) {
        if (target.role === 'minax' && h.weaponId !== 'enilno') {
          this._log(this.t('log.minax_immune'), 'warn');
        } else {
          const dmg = sp === 'kill' ? 105 + h.stats.int * 2 : 34 + h.stats.int;
          target.hp -= dmg;
          this._addVfx({ kind: 'floatText', x: target.x, y: target.y, text: `-${dmg}`, color: '#83d2ff', duration: 700 });
          this._log(this.t('log.attack_hit', { weapon: this.t(`spell.${sp}`), target: target.nameKo || this.t(`monster.${target.monsterId}`), dmg }), 'combat');
          if (target.hp <= 0) {
            if (target.role === 'minax') {
              this.state.victory = true;
              this.audio.sfx('fanfare');
              this._emit();
              this.onVictory?.(this.state);
              return;
            }
            if (this.state.mode === 'overworld') this.state.overworld.enemies = this.state.overworld.enemies.filter((e) => e !== target);
            else if (this.state.mode === 'dungeon') {
              const fl = this.state.dungeon.floors[this.state.dungeon.depth];
              fl.enemies = fl.enemies.filter((e) => e !== target);
            }
            this._rewardKill(target.monsterId || 'orc', target.xp || 50, target.gold || 40);
          }
        }
      }
    } else if ((sp === 'ladder_up' || sp === 'ladder_down') && this.state.mode === 'dungeon') {
      const d = this.state.dungeon;
      const fl = d.floors[d.depth];
      fl.tiles[d.y * fl.width + d.x] = sp === 'ladder_up' ? U2_DNG_TILES.LADDER_UP : U2_DNG_TILES.LADDER_DOWN;
      this._tryKlimb(sp === 'ladder_up' ? 'up' : 'down');
      return;
    }

    this._advanceTurn();
  }

  _findVisibleEnemy() {
    const pos = this.getPlayerPos();
    let list = [];
    if (this.state.mode === 'overworld') list = this.state.overworld.enemies;
    else if (this.state.mode === 'dungeon') list = this.state.dungeon.floors[this.state.dungeon.depth].enemies.filter((e) => e.hp > 0);
    else if (this.state.mode === 'interior' || this.state.mode === 'minax') list = this.state.interior.npcs.filter((n) => n.hp > 0 && n.hostile);
    let best = null;
    let bestD = 7;
    for (const e of list) {
      if (!this.visibleSet.has(`${e.x},${e.y}`)) continue;
      const dist = Math.hypot(e.x - pos.x, e.y - pos.y);
      if (dist < bestD) { bestD = dist; best = e; }
    }
    return best;
  }

  // ==================== Loot, NPCs & Economy ====================

  _lootInteriorChest(x, y) {
    this.state.interior.tiles[y * this.state.interior.width + x] = U2_INT_TILES.WOOD;
    const gold = 80;
    const food = 20;
    const tri = 2;
    this.state.hero.gold += gold;
    this.state.hero.food += food;
    this.state.hero.trilithium += tri;
    this.audio.sfx('coin');
    this._log(this.t('log.chest_loot', { gold, food, tri }), 'good');
    this._emit();
  }

  _lootDungeonChest(x, y) {
    const d = this.state.dungeon;
    const fl = d.floors[d.depth];
    fl.tiles[y * fl.width + x] = U2_DNG_TILES.FLOOR;
    const gold = 40 + d.depth * 22;
    const food = 12;
    const tri = 1 + (d.depth >= 3 ? 1 : 0);
    this.state.hero.gold += gold;
    this.state.hero.food += food;
    this.state.hero.trilithium += tri;
    this.audio.sfx('coin');
    this._log(this.t('log.chest_loot', { gold, food, tri }), 'good');
  }

  _interactNpc(npc) {
    if (npc.role === 'guard') {
      this._log(this.i18n.lang === 'ko' ? '경비병: "시간문이 곳곳에 열려 혼란스럽소. 조심하시오."' : 'Guard: "Watch out for the Time Doors."', 'info');
      this._emit();
      return;
    }
    this.onOpenModal?.('npc', npc);
  }

  _inspectTile(tx, ty) {
    const isKo = this.i18n.lang === 'ko';
    let desc = '';
    if (this.state.mode === 'overworld') {
      const map = this.getCurrentOverworldMap();
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return;
      const e = this.state.overworld.enemies.find((en) => en.x === tx && en.y === ty);
      const loc = map.locMap.get(`${tx},${ty}`);
      if (e) desc = `${this.t(`monster.${e.monsterId}`)} (HP ${e.hp}/${e.maxHp})`;
      else if (loc) desc = `${isKo ? loc.nameKo : loc.nameEn} (${tx}, ${ty})`;
      else desc = `${this.t(`tile.${U2_TILE_KEYS[map.tiles[ty * map.width + tx]] || 'grass'}`)} (${tx}, ${ty})`;
    } else if (this.state.mode === 'interior' || this.state.mode === 'minax') {
      const map = this.state.interior;
      const npc = map.npcs.find((n) => n.hp > 0 && n.x === tx && n.y === ty);
      if (npc) desc = isKo ? npc.nameKo : npc.nameEn;
    }
    if (desc) this._log(this.t('log.look_result', { desc }), 'info');
  }

  getPrice(basePrice) {
    const disc = Math.min(0.35, this.state.hero.stats.cha * 0.006);
    return Math.max(1, Math.round(basePrice * (1 - disc)));
  }

  buyItem(category, id) {
    const h = this.state.hero;
    if (category === 'weapon') {
      const w = getU2Weapon(id);
      const cost = this.getPrice(w.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedWeapons.includes(w.id)) h.ownedWeapons.push(w.id);
      h.weaponId = w.id;
    } else if (category === 'armor') {
      const a = getU2Armor(id);
      const cost = this.getPrice(a.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedArmors.includes(a.id)) h.ownedArmors.push(a.id);
      h.armorId = a.id;
    } else if (category === 'spell') {
      const s = U2_SPELLS.find((x) => x.id === id);
      if (!s) return false;
      const cost = this.getPrice(s.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      h.spells[s.id] = (h.spells[s.id] || 0) + 1;
      if (!h.spellId) h.spellId = s.id;
    } else if (category === 'vehicle') {
      const v = getU2Vehicle(id);
      const cost = this.getPrice(v.price);
      if (h.gold < cost) return false;
      h.gold -= cost;
      if (!h.ownedVehicles.includes(v.id)) h.ownedVehicles.push(v.id);
    } else if (category === 'food') {
      if (h.gold < 15) return false;
      h.gold -= 15;
      h.food += 50;
    } else if (category === 'torch') {
      if (h.gold < 12) return false;
      h.gold -= 12;
      h.torches += 3;
    } else if (category === 'trilithium') {
      if (h.gold < 40) return false;
      h.gold -= 40;
      h.trilithium += 2;
    }
    this.audio.sfx('coin');
    this._emit();
    return true;
  }

  offerGoldToKing(amount) {
    const h = this.state.hero;
    if (h.gold < amount) return false;
    h.gold -= amount;
    const gain = Math.round(amount * 1.7);
    h.hp += gain;
    h.hpCap = Math.max(h.hpCap, h.hp);
    this.audio.sfx('fanfare');
    this._log(this.i18n.lang === 'ko' ? `로드 브리티시께 ${amount}G 헌금 → 체력 +${gain} HP!` : `Offered ${amount}G → +${gain} HP!`, 'good');
    this._emit();
    return true;
  }

  trainStatAtHotel(statKey) {
    const h = this.state.hero;
    const cost = 80;
    if (h.gold < cost) return false;
    h.gold -= cost;
    h.stats[statKey] = Math.min(99, h.stats[statKey] + 3);
    this.audio.sfx('fanfare');
    this._log(this.i18n.lang === 'ko' ? `호텔 캘리포니아 훈련으로 ${this.t(`stat.${statKey}`)} +3 상승!` : `Trained ${statKey.toUpperCase()} +3 at Hotel California!`, 'good');
    this._emit();
    return true;
  }

  grantFatherAntosRing() {
    if (this.state.hero.hasRing) return false;
    this.state.hero.hasRing = true;
    this.audio.sfx('fanfare');
    this._log(this.t('log.ring_received'), 'good');
    this._emit();
    return true;
  }

  getRandomRumor() {
    const pool = this.i18n.lang === 'ko' ? U2_RUMORS_KO : U2_RUMORS_EN;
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

  // ==================== Turn & AI ====================

  _advanceTurn() {
    const h = this.state.hero;
    this.state.turn++;
    if (this.state.turn % 7 === 0) {
      if (h.food > 0) h.food--;
      else { h.hp = Math.max(0, h.hp - 5); this._log(this.t('log.starving'), 'combat'); }
    }
    if (h.torchTurns > 0) {
      h.torchTurns--;
      if (h.torchTurns === 0) this._log(this.t('log.torch_out'), 'warn');
    }

    if (h.timeStopTurns > 0) {
      h.timeStopTurns--;
    } else {
      this._stepEnemies();
    }

    if (h.hp <= 0) {
      this._handleDeath();
      return;
    }

    this._recomputeVisibility();
    this._emit();
  }

  _stepEnemies() {
    const pos = this.getPlayerPos();
    const mode = this.state.mode;

    if (mode === 'overworld') {
      const map = this.getCurrentOverworldMap();
      for (const e of this.state.overworld.enemies) {
        const dist = Math.abs(e.x - pos.x) + Math.abs(e.y - pos.y);
        if (dist > 8) continue;
        if (dist <= 1) {
          this._enemyHitHero(e, this.t(`monster.${e.monsterId}`));
        } else {
          const dx = Math.sign(pos.x - e.x);
          const dy = Math.sign(pos.y - e.y);
          for (const [nx, ny] of [[e.x + dx, e.y], [e.x, e.y + dy]]) {
            const t = map.tiles[ny * map.width + nx];
            if (t !== U2_TILES.DEEP_WATER && t !== U2_TILES.SHALLOW_WATER && t !== U2_TILES.MOUNTAIN && !map.locMap.has(`${nx},${ny}`) && !(nx === pos.x && ny === pos.y)) {
              e.x = nx; e.y = ny; break;
            }
          }
        }
      }
    } else if (mode === 'dungeon') {
      const fl = this.state.dungeon.floors[this.state.dungeon.depth];
      for (const e of fl.enemies) {
        if (e.hp <= 0) continue;
        const dist = Math.abs(e.x - pos.x) + Math.abs(e.y - pos.y);
        if (dist > 7) continue;
        if (dist <= 1) this._enemyHitHero(e, this.t(`monster.${e.monsterId}`));
        else {
          const dx = Math.sign(pos.x - e.x);
          const dy = Math.sign(pos.y - e.y);
          for (const [nx, ny] of [[e.x + dx, e.y], [e.x, e.y + dy]]) {
            const t = fl.tiles[ny * fl.width + nx];
            if (t !== U2_DNG_TILES.WALL && t !== U2_DNG_TILES.SECRET_WALL && !(nx === pos.x && ny === pos.y)) {
              e.x = nx; e.y = ny; break;
            }
          }
        }
      }
    } else if (mode === 'interior' || mode === 'minax') {
      const map = this.state.interior;
      for (const npc of map.npcs) {
        if (npc.hp <= 0 || !npc.hostile) continue;
        const dist = Math.abs(npc.x - pos.x) + Math.abs(npc.y - pos.y);
        if (dist <= (npc.range || 1)) {
          this._enemyHitHero(npc, this.i18n.lang === 'ko' ? npc.nameKo : npc.nameEn);
        } else if (dist <= 10) {
          const dx = Math.sign(pos.x - npc.x);
          const dy = Math.sign(pos.y - npc.y);
          for (const [nx, ny] of [[npc.x + dx, npc.y], [npc.x, npc.y + dy]]) {
            const t = map.tiles[ny * map.width + nx];
            if ((t === U2_INT_TILES.FLOOR || t === U2_INT_TILES.WOOD) && !(nx === pos.x && ny === pos.y)) {
              npc.x = nx; npc.y = ny; break;
            }
          }
        }
      }
    }
  }

  _enemyHitHero(enemy, name) {
    const armor = getU2Armor(this.state.hero.armorId);
    const dodge = Math.min(0.35, this.state.hero.stats.agi * 0.006);
    if (Math.random() < dodge) {
      this._log(this.t('log.enemy_miss', { attacker: name }), 'normal');
      return;
    }
    const dmg = Math.max(1, Math.floor((enemy.atk || 10) * (0.85 + Math.random() * 0.3) - armor.defense * 0.65));
    this.state.hero.hp = Math.max(0, this.state.hero.hp - dmg);
    this.audio.sfx('hurt');
    this._log(this.t('log.enemy_hit', { attacker: name, dmg }), 'combat');
  }

  _handleDeath() {
    this.audio.sfx('hurt');
    this._log(this.t('log.dead'), 'combat');
    const startEra = this.universe.eras['1990_ad'];
    this.state.mode = 'overworld';
    this.state.interior = null;
    this.state.dungeon = null;
    this.state.space = null;
    this.state.overworld.worldKind = 'era';
    this.state.overworld.eraId = '1990_ad';
    this.state.overworld.planetId = 'earth';
    this.state.overworld.x = startEra.startPos.x;
    this.state.overworld.y = startEra.startPos.y;
    this.state.overworld.enemies = this._spawnOverworldEnemies(startEra);
    this.state.hero.hp = Math.max(120, Math.floor(this.state.hero.hpCap * 0.65));
    this.state.hero.food = Math.max(this.state.hero.food, 80);
    this.audio.playBgm('overworld');
    this._recomputeVisibility();
    this._emit();
  }
}
