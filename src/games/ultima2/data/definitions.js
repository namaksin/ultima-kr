/**
 * Ultima II: The Revenge of the Enchantress 핵심 데이터 정의
 * 5종족(퍼지 포함), 4직업, 무기 10(에닐노 포함), 방어구 6(파워아머 포함),
 * 마법 8, 탈것 5(비행기·로켓), 5개 지구 시대, 10개 태양계 행성
 */

export const U2_RACES = [
  { id: 'human', bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 0, int: 5 } },
  { id: 'elf', bonus: { str: 0, agi: 5, sta: 0, cha: 0, wis: 0, int: 0 } },
  { id: 'dwarf', bonus: { str: 5, agi: 0, sta: 5, cha: 0, wis: 0, int: 0 } },
  { id: 'bobbit', bonus: { str: -5, agi: 0, sta: 0, cha: 0, wis: 10, int: 0 } },
  { id: 'fuzzy', bonus: { str: -5, agi: 5, sta: 0, cha: 0, wis: 0, int: 10 } },
];

export const U2_CLASSES = [
  {
    id: 'fighter',
    bonus: { str: 10, agi: 5, sta: 5, cha: 0, wis: 0, int: 0 },
    startWeapon: 'sword',
    startArmor: 'leather',
    startSpells: { heal: 2 },
    preset: { str: 10, agi: 7, sta: 7, cha: 2, wis: 2, int: 2 },
  },
  {
    id: 'cleric',
    bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 10, int: 0 },
    startWeapon: 'mace',
    startArmor: 'leather',
    startSpells: { heal: 4, light: 3, magic_missile: 2 },
    preset: { str: 5, agi: 4, sta: 6, cha: 4, wis: 8, int: 3 },
  },
  {
    id: 'wizard',
    bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 0, int: 10 },
    startWeapon: 'dagger',
    startArmor: 'leather',
    startSpells: { magic_missile: 5, ladder_up: 2, ladder_down: 2, light: 2 },
    preset: { str: 2, agi: 5, sta: 5, cha: 3, wis: 5, int: 10 },
  },
  {
    id: 'thief',
    bonus: { str: 0, agi: 10, sta: 0, cha: 5, wis: 0, int: 0 },
    startWeapon: 'dagger',
    startArmor: 'leather',
    startSpells: { blink: 2, light: 2 },
    preset: { str: 5, agi: 10, sta: 5, cha: 6, wis: 2, int: 2 },
  },
];

export const U2_WEAPONS = [
  { id: 'hands', power: 5, range: 1, price: 0, minLevel: 1 },
  { id: 'dagger', power: 9, range: 1, price: 15, minLevel: 1 },
  { id: 'mace', power: 13, range: 1, price: 35, minLevel: 1 },
  { id: 'axe', power: 17, range: 1, price: 60, minLevel: 1 },
  { id: 'bow', power: 18, range: 4, price: 95, minLevel: 1 },
  { id: 'sword', power: 22, range: 1, price: 110, minLevel: 1 },
  { id: 'great_sword', power: 30, range: 1, price: 210, minLevel: 2 },
  { id: 'phazor', power: 42, range: 5, price: 420, minLevel: 3 },
  { id: 'light_sword', power: 52, range: 1, price: 620, minLevel: 3 },
  { id: 'enilno', power: 76, range: 2, price: 0, minLevel: 1, legendary: true },
];

export const U2_ARMORS = [
  { id: 'skin', defense: 1, price: 0, minLevel: 1, spaceSafe: false },
  { id: 'leather', defense: 6, price: 40, minLevel: 1, spaceSafe: false },
  { id: 'chain', defense: 12, price: 120, minLevel: 1, spaceSafe: false },
  { id: 'plate', defense: 18, price: 260, minLevel: 2, spaceSafe: false },
  { id: 'reflect', defense: 25, price: 480, minLevel: 2, spaceSafe: false },
  { id: 'power_armor', defense: 34, price: 720, minLevel: 2, spaceSafe: true },
];

export const U2_SPELLS = [
  { id: 'light', price: 15, descKo: '150턴 동안 시야를 환하게 밝힌다', descEn: 'Illuminates dark areas for 150 turns' },
  { id: 'heal', price: 20, descKo: '체력을 크게 회복한다 (지혜 비례)', descEn: 'Restores HP based on Wisdom' },
  { id: 'magic_missile', price: 25, descKo: '시야 내 적에게 마법 화살 발사', descEn: 'Fires arcane missile at visible foe' },
  { id: 'ladder_up', price: 30, descKo: '던전/탑에서 한 층 위로 이동', descEn: 'Ascends one level in Dungeon/Tower' },
  { id: 'ladder_down', price: 30, descKo: '던전/탑에서 한 층 아래로 이동', descEn: 'Descends one level in Dungeon/Tower' },
  { id: 'blink', price: 40, descKo: '전방으로 짧게 순간이동한다', descEn: 'Short-range teleport' },
  { id: 'time_stop', price: 55, descKo: '3턴 동안 모든 적의 행동을 멈춘다', descEn: 'Freezes enemies for 3 turns' },
  { id: 'kill', price: 85, descKo: '강력한 파멸의 번개를 내린다', descEn: 'Massive lightning strike' },
];

export const U2_VEHICLES = [
  { id: 'foot', price: 0, land: true, water: false, fly: false, space: false, cannons: 0, minLevel: 1 },
  { id: 'horse', price: 85, land: true, water: false, fly: false, space: false, cannons: 0, minLevel: 1 },
  { id: 'frigate', price: 260, land: false, water: true, fly: false, space: false, cannons: 26, minLevel: 1 },
  { id: 'plane', price: 520, land: true, water: true, fly: true, space: false, cannons: 34, minLevel: 2 },
  { id: 'rocket', price: 950, land: true, water: true, fly: true, space: true, cannons: 44, minLevel: 2 },
];

export const U2_MONSTERS = {
  thief:       { id: 'thief',       hp: 28,  atk: 9,  def: 3,  xp: 24,  gold: 30,  water: false, sprite: 'orc' },
  goblin:      { id: 'goblin',      hp: 34,  atk: 11, def: 4,  xp: 28,  gold: 26,  water: false, sprite: 'goblin' },
  skeleton:    { id: 'skeleton',    hp: 44,  atk: 13, def: 5,  xp: 38,  gold: 34,  water: false, sprite: 'skeleton' },
  orc:         { id: 'orc',         hp: 58,  atk: 17, def: 7,  xp: 52,  gold: 48,  water: false, sprite: 'orc' },
  mutant:      { id: 'mutant',      hp: 76,  atk: 22, def: 9,  xp: 75,  gold: 70,  water: false, sprite: 'carrion_creeper' },
  gremlin:     { id: 'gremlin',     hp: 42,  atk: 12, def: 6,  xp: 44,  gold: 38,  water: false, sprite: 'gremlin' },
  daemon:      { id: 'daemon',      hp: 135, atk: 30, def: 13, xp: 160, gold: 150, water: false, range: 3, sprite: 'demon' },
  balron:      { id: 'balron',      hp: 185, atk: 38, def: 16, xp: 240, gold: 220, water: false, range: 3, sprite: 'balron' },
  sea_monster: { id: 'sea_monster', hp: 72,  atk: 20, def: 8,  xp: 76,  gold: 85,  water: true,  sprite: 'sea_serpent' },
  alien_drone: { id: 'alien_drone', hp: 92,  atk: 24, def: 12, xp: 105, gold: 100, water: false, range: 3, sprite: 'lich' },
  guard:       { id: 'guard',       hp: 95,  atk: 24, def: 14, xp: 80,  gold: 50,  water: false, sprite: 'guard' },
  minax:       { id: 'minax',       hp: 420, atk: 50, def: 20, xp: 2000, gold: 0,  water: false, range: 4, boss: true, sprite: 'minax' },
};

export const ERAS = [
  { id: '1990_ad', nameKo: '1990년 현대 지구', nameEn: '1990 A.D. Earth', seed: 1990 },
  { id: '2112_ad', nameKo: '2112년 핵전쟁 이후', nameEn: '2112 A.D. Aftermath', seed: 2112 },
  { id: '1423_bc', nameKo: '기원전 1423년 고대', nameEn: '1423 B.C. Ancient', seed: 1423 },
  { id: 'pangea',  nameKo: '태고의 판게아',     nameEn: 'Pangea', seed: 9001 },
  { id: 'legends', nameKo: '전설의 시대',       nameEn: 'Time of Legends', seed: 7777 },
];

export const PLANETS = [
  { id: 'earth',    idx: 0, nameKo: '지구 (Earth)',        nameEn: 'Earth',    color: '#4ea3f0', descKo: '모험의 출발지. 현재 시대의 지구로 귀환한다.', descEn: 'Return to Earth in your current era.' },
  { id: 'mercury',  idx: 1, nameKo: '수성 (Mercury)',      nameEn: 'Mercury',  color: '#b8a898', descKo: '태양과 가장 가까운 작열의 암석 행성.', descEn: 'Scorched innermost rocky planet.' },
  { id: 'venus',    idx: 2, nameKo: '금성 (Venus)',        nameEn: 'Venus',    color: '#e6c068', descKo: '두꺼운 황산 구름이 감싼 행성. 트리리튬 광맥 존재.', descEn: 'Cloud-shrouded world with Tri-Lithium veins.' },
  { id: 'mars',     idx: 3, nameKo: '화성 (Mars)',         nameEn: 'Mars',     color: '#d96448', descKo: '붉은 사막 행성. 풍부한 트리리튬과 고대 전초기지.', descEn: 'Red desert world rich in Tri-Lithium.' },
  { id: 'jupiter',  idx: 4, nameKo: '목성 (Jupiter)',      nameEn: 'Jupiter',  color: '#d9a46c', descKo: '거대 가스 행성의 위성 기지. 강력한 외계 경비병.', descEn: 'Moon outpost orbiting the gas giant.' },
  { id: 'saturn',   idx: 5, nameKo: '토성 (Saturn)',       nameEn: 'Saturn',   color: '#e5d198', descKo: '아름다운 고리를 지닌 행성계 전초지.', descEn: 'Ringed planet frontier outpost.' },
  { id: 'uranus',   idx: 6, nameKo: '천왕성 (Uranus)',     nameEn: 'Uranus',   color: '#7cd4e0', descKo: '얼어붙은 청록빛 행성. 숨겨진 보물 존재.', descEn: 'Frozen cyan world with hidden caches.' },
  { id: 'neptune',  idx: 7, nameKo: '해왕성 (Neptune)',    nameEn: 'Neptune',  color: '#4f7be6', descKo: '심우주 폭풍의 푸른 행성.', descEn: 'Deep azure storm world.' },
  { id: 'pluto',    idx: 8, nameKo: '명왕성 (Pluto)',      nameEn: 'Pluto',    color: '#9ca7bd', descKo: '태양계 외곽의 얼음 행성. 행성 X의 단서.', descEn: 'Icy rim world with clues to Planet X.' },
  { id: 'planet_x', idx: 9, nameKo: '행성 X (Planet X)',   nameEn: 'Planet X', color: '#c87eff', descKo: '★ 전설의 10번째 행성! 안토스 사제의 성소가 존재한다.', descEn: '★ Legendary 10th Planet! Home of Father Antos.' },
];

export const U2_RUMORS_KO = [
  '2112년 핵전쟁 이후 시대의 컴퓨터 캠프에서 [우주 로켓]과 [파워 아머]를 구할 수 있다네!',
  '태고의 [판게아] 대륙에 있는 [호텔 캘리포니아]에 가면 금화로 능력치를 영구적으로 키울 수 있대.',
  '전설의 시대로 가는 시간문은 [행성 X]의 [안토스 사제]에게서 반지를 받아야만 열린다네!',
  '여마법사 미낙스는 일반 무기가 전혀 통하지 않아! 판게아의 [태고의 탑] 꼭대기에서 [신검 에닐노]를 찾아내게!',
  '우주 로켓을 발사하려면 상점이나 화성·던전에서 [트리리튬] 연료를 확보해야 하네.',
  '1990년 브리티시 성의 로드 브리티시께 헌금하면 체력을 크게 키울 수 있다네.',
];

export const U2_RUMORS_EN = [
  'Visit Computer Camp in 2112 A.D. Aftermath for Space Rockets and Power Armor!',
  'Hotel California in Pangea lets you permanently train all six attributes!',
  'Fly to Planet X (Coord 9) and receive Father Antos\'s Ring to unlock Time of Legends!',
  'Only the Quicksword Enilno atop the Tower of Pangea can wound Minax!',
  'Stock up on Tri-Lithium fuel before launching your Rocket ([K]).',
  'Offer gold to Lord British in 1990 A.D. Castle British to raise your HP.',
];

export function getU2Weapon(id) {
  return U2_WEAPONS.find((w) => w.id === id) || U2_WEAPONS[0];
}

export function getU2Armor(id) {
  return U2_ARMORS.find((a) => a.id === id) || U2_ARMORS[0];
}

export function getU2Vehicle(id) {
  return U2_VEHICLES.find((v) => v.id === id) || U2_VEHICLES[0];
}
