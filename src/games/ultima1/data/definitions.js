/**
 * Ultima I: The First Age of Darkness 핵심 데이터 정의
 * 종족 4, 직업 4, 무기 16, 방어구 6, 마법 10, 탈것 7, 몬스터 19, 8왕국, 8기념비
 */

export const RACES = [
  { id: 'human', bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 0, int: 5 } },
  { id: 'elf', bonus: { str: 0, agi: 5, sta: 0, cha: 0, wis: 0, int: 0 } },
  { id: 'dwarf', bonus: { str: 5, agi: 0, sta: 0, cha: 0, wis: 0, int: 0 } },
  { id: 'bobbit', bonus: { str: -5, agi: 0, sta: 0, cha: 0, wis: 10, int: 0 } },
];

export const CLASSES = [
  {
    id: 'fighter',
    bonus: { str: 10, agi: 10, sta: 0, cha: 0, wis: 0, int: 0 },
    startWeapon: 'sword',
    startArmor: 'leather',
    startSpells: { prayer: 2 },
    preset: { str: 10, agi: 8, sta: 8, cha: 2, wis: 1, int: 1 },
  },
  {
    id: 'cleric',
    bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 10, int: 0 },
    startWeapon: 'mace',
    startArmor: 'leather',
    startSpells: { prayer: 5, open: 2, magic_missile: 2 },
    preset: { str: 5, agi: 4, sta: 6, cha: 4, wis: 8, int: 3 },
  },
  {
    id: 'wizard',
    bonus: { str: 0, agi: 0, sta: 0, cha: 0, wis: 0, int: 10 },
    startWeapon: 'dagger',
    startArmor: 'leather',
    startSpells: { magic_missile: 5, open: 3, ladder_up: 2 },
    preset: { str: 2, agi: 5, sta: 5, cha: 3, wis: 5, int: 10 },
  },
  {
    id: 'thief',
    bonus: { str: 0, agi: 10, sta: 0, cha: 0, wis: 0, int: 0 },
    startWeapon: 'dagger',
    startArmor: 'leather',
    startSpells: { open: 3, blink: 1 },
    preset: { str: 5, agi: 10, sta: 5, cha: 6, wis: 2, int: 2 },
  },
];

export const WEAPONS = [
  { id: 'hands', power: 4, range: 1, price: 0, minLevel: 1 },
  { id: 'dagger', power: 8, range: 1, price: 10, minLevel: 1 },
  { id: 'mace', power: 11, range: 1, price: 25, minLevel: 1 },
  { id: 'axe', power: 14, range: 1, price: 45, minLevel: 1 },
  { id: 'rope_spikes', power: 9, range: 1, price: 30, minLevel: 1 },
  { id: 'sword', power: 18, range: 1, price: 75, minLevel: 1 },
  { id: 'great_sword', power: 24, range: 1, price: 140, minLevel: 1 },
  { id: 'bow', power: 16, range: 4, price: 95, minLevel: 1 },
  { id: 'amulet', power: 17, range: 3, price: 130, minLevel: 1 },
  { id: 'wand', power: 21, range: 3, price: 190, minLevel: 2 },
  { id: 'staff', power: 26, range: 3, price: 270, minLevel: 2 },
  { id: 'triangle', power: 32, range: 4, price: 360, minLevel: 3 },
  { id: 'pistol', power: 38, range: 5, price: 480, minLevel: 3 },
  { id: 'light_sword', power: 48, range: 1, price: 650, minLevel: 4 },
  { id: 'phazor', power: 55, range: 5, price: 820, minLevel: 5 },
  { id: 'blaster', power: 68, range: 6, price: 1100, minLevel: 5 },
];

export const ARMORS = [
  { id: 'skin', defense: 1, price: 0, minLevel: 1, spaceSafe: false },
  { id: 'leather', defense: 5, price: 35, minLevel: 1, spaceSafe: false },
  { id: 'chain', defense: 10, price: 110, minLevel: 1, spaceSafe: false },
  { id: 'plate', defense: 16, price: 240, minLevel: 2, spaceSafe: false },
  { id: 'vacuum', defense: 22, price: 460, minLevel: 3, spaceSafe: true },
  { id: 'reflect', defense: 30, price: 780, minLevel: 4, spaceSafe: true },
];

export const SPELLS = [
  { id: 'prayer', price: 15, dungeonOnly: false, descKo: '체력을 회복한다 (지혜 비례)', descEn: 'Restores HP based on Wisdom' },
  { id: 'open', price: 20, dungeonOnly: false, descKo: '앞의 잠긴 문이나 상자를 연다', descEn: 'Opens locked doors/chests' },
  { id: 'unlock', price: 25, dungeonOnly: false, descKo: '자물쇠와 함정을 안전하게 해제한다', descEn: 'Unlocks and disarms traps' },
  { id: 'magic_missile', price: 25, dungeonOnly: false, descKo: '원거리 마법 화살을 발사한다', descEn: 'Fires a ranged magic bolt' },
  { id: 'steal', price: 35, dungeonOnly: false, descKo: '가까운 적에게서 금화를 훔친다', descEn: 'Steals gold from nearby foe' },
  { id: 'ladder_down', price: 30, dungeonOnly: true, descKo: '던전 아래층으로 내려간다', descEn: 'Descend one dungeon level' },
  { id: 'ladder_up', price: 30, dungeonOnly: true, descKo: '던전 위층(또는 지상)으로 올라간다', descEn: 'Ascend one dungeon level' },
  { id: 'blink', price: 45, dungeonOnly: false, descKo: '전방 장애물을 넘어 순간이동한다', descEn: 'Teleports ahead' },
  { id: 'create', price: 50, dungeonOnly: false, descKo: '일시적 보호막으로 방어력을 높인다', descEn: 'Boosts temporary defense' },
  { id: 'kill', price: 85, dungeonOnly: false, descKo: '강력한 즉사 마법 피해를 가한다', descEn: 'Massive lethal arcane blast' },
];

export const VEHICLES = [
  { id: 'foot', price: 0, land: true, water: false, fly: false, space: false, cannons: 0, speed: 1, minLevel: 1 },
  { id: 'horse', price: 80, land: true, water: false, fly: false, space: false, cannons: 0, speed: 1, minLevel: 1 },
  { id: 'cart', price: 140, land: true, water: false, fly: false, space: false, cannons: 0, speed: 1, minLevel: 1 },
  { id: 'raft', price: 160, land: false, water: true, fly: false, space: false, cannons: 0, speed: 1, minLevel: 1 },
  { id: 'frigate', price: 340, land: false, water: true, fly: false, space: false, cannons: 24, speed: 1, minLevel: 1 },
  { id: 'aircar', price: 650, land: true, water: true, fly: true, space: false, cannons: 36, speed: 1, minLevel: 3 },
  { id: 'shuttle', price: 1200, land: true, water: true, fly: true, space: true, cannons: 44, speed: 1, minLevel: 3 },
];

export const MONSTERS = {
  thief:             { id: 'thief',             hp: 26,  atk: 8,  def: 3,  xp: 22,  gold: 25,  water: false, minDepth: 0, sprite: 'orc' },
  goblin:            { id: 'goblin',            hp: 30,  atk: 9,  def: 3,  xp: 25,  gold: 22,  water: false, minDepth: 1, sprite: 'goblin' },
  giant_rat:         { id: 'giant_rat',         hp: 22,  atk: 7,  def: 2,  xp: 18,  gold: 12,  water: false, minDepth: 1, sprite: 'goblin' },
  skeleton:          { id: 'skeleton',          hp: 40,  atk: 12, def: 5,  xp: 35,  gold: 30,  water: false, minDepth: 1, sprite: 'skeleton' },
  orc:               { id: 'orc',               hp: 52,  atk: 15, def: 6,  xp: 48,  gold: 42,  water: false, minDepth: 2, sprite: 'orc' },
  spider:            { id: 'spider',            hp: 46,  atk: 14, def: 5,  xp: 42,  gold: 28,  water: false, minDepth: 2, sprite: 'spider' },
  gremlin:           { id: 'gremlin',           hp: 36,  atk: 10, def: 6,  xp: 40,  gold: 35,  water: false, minDepth: 2, stealsFood: true, sprite: 'gremlin' },
  mimic:             { id: 'mimic',             hp: 70,  atk: 20, def: 9,  xp: 75,  gold: 90,  water: false, minDepth: 3, sprite: 'chest' },
  wandering_warlock: { id: 'wandering_warlock', hp: 85,  atk: 24, def: 10, xp: 95,  gold: 110, water: false, minDepth: 4, range: 3, sprite: 'lich' },
  ness_creature:     { id: 'ness_creature',     hp: 65,  atk: 18, def: 8,  xp: 70,  gold: 80,  water: true,  minDepth: 0, sprite: 'sea_serpent' },
  giant_squid:       { id: 'giant_squid',       hp: 85,  atk: 22, def: 10, xp: 90,  gold: 110, water: true,  minDepth: 0, sprite: 'sea_serpent' },
  // 4 Gem Quest Targets
  gelatinous_cube:   { id: 'gelatinous_cube',   hp: 90,  atk: 20, def: 8,  xp: 120, gold: 130, water: false, minDepth: 2, questGem: 'red',   sprite: 'gelatinous_cube' },
  carrion_creeper:   { id: 'carrion_creeper',   hp: 125, atk: 26, def: 11, xp: 170, gold: 180, water: false, minDepth: 4, questGem: 'green', sprite: 'carrion_creeper' },
  lich:              { id: 'lich',              hp: 165, atk: 34, def: 14, xp: 240, gold: 260, water: false, minDepth: 6, questGem: 'blue',  range: 3, sprite: 'lich' },
  balron:            { id: 'balron',            hp: 220, atk: 44, def: 18, xp: 350, gold: 400, water: false, minDepth: 8, questGem: 'white', range: 3, sprite: 'balron' },
  // Castle / Endgame
  guard:             { id: 'guard',             hp: 95,  atk: 24, def: 14, xp: 80,  gold: 60,  water: false, minDepth: 0, sprite: 'guard' },
  jester:            { id: 'jester',            hp: 45,  atk: 10, def: 6,  xp: 45,  gold: 50,  water: false, minDepth: 0, dropsKey: true, sprite: 'jester' },
  mondain:           { id: 'mondain',           hp: 360, atk: 48, def: 20, xp: 1000, gold: 0,  water: false, minDepth: 0, range: 4, boss: true, sprite: 'mondain' },
  mondain_bat:       { id: 'mondain_bat',       hp: 140, atk: 38, def: 16, xp: 1000, gold: 0,  water: false, minDepth: 0, range: 2, boss: true, sprite: 'mondain_bat' },
};

export const KINGS = [
  {
    id: 'castle_british',
    castleNameKo: '브리티시 성',
    castleNameEn: 'Castle British',
    kingNameKo: '로드 브리티시',
    kingNameEn: 'Lord British',
    continent: 'lord_british',
    questType: 'kill',
    targetMonster: 'gelatinous_cube',
    rewardGem: 'red',
    quoteKo: '소사리아의 어둠이 깊어지고 있소. 던전 2층 이상에 도사린 젤라틴 큐브를 토벌하고 돌아오면 붉은 보석을 하사하겠소.',
    quoteEn: 'Slay the Gelatinous Cube lurking in the dungeons (Depth 2+) to earn the Red Gem.',
  },
  {
    id: 'castle_shamino',
    castleNameKo: '샤미노의 성',
    castleNameEn: 'Castle of the Lost King',
    kingNameKo: '샤미노 왕',
    kingNameEn: 'King Shamino',
    continent: 'lord_british',
    questType: 'landmark',
    targetLandmark: 'pillars_argonauts',
    rewardBonus: { str: 5 },
    quoteKo: '서쪽 끝 아르고나우트의 기둥을 순례하고 돌아오시오. 그대의 무력을 축복하리라.',
    quoteEn: 'Visit the Pillars of the Argonauts and return for a blessing of Strength.',
  },
  {
    id: 'castle_rondorin',
    castleNameKo: '론도린 성',
    castleNameEn: 'Castle Rondorin',
    kingNameKo: '론도린 왕',
    kingNameEn: 'King Rondorin',
    continent: 'feudal_lords',
    questType: 'kill',
    targetMonster: 'carrion_creeper',
    rewardGem: 'green',
    quoteKo: '던전 4층 이하에 서식하는 캐리온 크리퍼를 처치하고 오시오. 초록 보석이 그대의 것이 될 것이오.',
    quoteEn: 'Defeat a Carrion Creeper in the dungeons (Depth 4+) to earn the Green Gem.',
  },
  {
    id: 'castle_stuart',
    castleNameKo: '스튜어트 성',
    castleNameEn: 'Castle Barataria',
    kingNameKo: '스튜어트 공',
    kingNameEn: 'Lord Stuart',
    continent: 'feudal_lords',
    questType: 'landmark',
    targetLandmark: 'pillar_ozymandias',
    rewardBonus: { agi: 5 },
    quoteKo: '오지만디아스의 기둥에 새겨진 고대의 기록을 확인하고 오시오.',
    quoteEn: 'Seek the Pillar of Ozymandias and return for Agility.',
  },
  {
    id: 'castle_olympus',
    castleNameKo: '올림푸스 성',
    castleNameEn: 'Castle Olympus',
    kingNameKo: '올림푸스 왕',
    kingNameEn: 'King Olympus',
    continent: 'dark_unknown',
    questType: 'kill',
    targetMonster: 'lich',
    rewardGem: 'blue',
    quoteKo: '던전 6층 이상의 어둠 속에 잠든 리치를 물리치시오. 푸른 보석을 내어주겠소.',
    quoteEn: 'Vanquish a Lich in the deep dungeons (Depth 6+) to claim the Blue Gem.',
  },
  {
    id: 'castle_johne',
    castleNameKo: '존의 성',
    castleNameEn: 'Castle Black Dragon',
    kingNameKo: '존 왕',
    kingNameEn: 'King Johne',
    continent: 'dark_unknown',
    questType: 'landmark',
    targetLandmark: 'grave_lost_soul',
    rewardBonus: { wis: 5 },
    quoteKo: '길 잃은 영혼의 무덤을 찾아 경의를 표하고 돌아오시오.',
    quoteEn: 'Pay respects at the Grave of the Lost Soul for Wisdom.',
  },
  {
    id: 'castle_white_dragon',
    castleNameKo: '백룡의 성',
    castleNameEn: 'Castle White Dragon',
    kingNameKo: '백룡왕',
    kingNameEn: 'White Dragon King',
    continent: 'danger_despair',
    questType: 'kill',
    targetMonster: 'balron',
    rewardGem: 'white',
    quoteKo: '던전 최심부 8층 이상의 발론을 쓰러뜨리고 오시오. 마지막 하얀 보석을 그대에게 맡기겠소.',
    quoteEn: 'Destroy a Balron in the abyssal dungeons (Depth 8+) for the White Gem.',
  },
  {
    id: 'castle_dupre',
    castleNameKo: '듀프레 성',
    castleNameEn: 'Castle Dupre',
    kingNameKo: '듀프레 경',
    kingNameEn: 'Lord Dupre',
    continent: 'danger_despair',
    questType: 'landmark',
    targetLandmark: 'pillars_protection',
    rewardBonus: { int: 5 },
    quoteKo: '수호의 기둥을 찾아 그 지혜를 몸에 새기고 돌아오시오.',
    quoteEn: 'Visit the Pillars of Protection to receive Intelligence.',
  },
];

export const LANDMARKS = [
  { id: 'pillars_argonauts',  nameKo: '아르고나우트의 기둥', nameEn: 'Pillars of the Argonauts', bonusTextKo: '힘 +3, 장검 하사', bonus: { str: 3, weapon: 'sword' } },
  { id: 'tower_knowledge',    nameKo: '지식의 탑',           nameEn: 'Tower of Knowledge',       bonusTextKo: '지능 +4, 지혜 +2',  bonus: { int: 4, wis: 2 } },
  { id: 'pillar_ozymandias',  nameKo: '오지만디아스의 기둥', nameEn: 'Pillar of Ozymandias',     bonusTextKo: '민첩 +4, 금화 +120G', bonus: { agi: 4, gold: 120 } },
  { id: 'eastern_signpost',   nameKo: '동방의 이정표',       nameEn: 'Eastern Sign Post',        bonusTextKo: '체력 +4, 식량 +80', bonus: { sta: 4, food: 80 } },
  { id: 'grave_lost_soul',    nameKo: '길 잃은 영혼의 무덤', nameEn: 'Grave of the Lost Soul',   bonusTextKo: '지혜 +5, 마법 화살 +3', bonus: { wis: 5, spell: 'magic_missile' } },
  { id: 'southern_signpost',  nameKo: '남방의 이정표',       nameEn: 'Southern Sign Post',       bonusTextKo: '매력 +5, 금화 +150G', bonus: { cha: 5, gold: 150 } },
  { id: 'pillars_protection', nameKo: '수호의 기둥',         nameEn: 'Pillars of Protection',    bonusTextKo: '힘 +3, 체력 +3',    bonus: { str: 3, sta: 3 } },
  { id: 'lost_signpost',      nameKo: '잊혀진 이정표',       nameEn: 'Sign Post of Despair',     bonusTextKo: '지능 +4, 레이저 권총 하사', bonus: { int: 4, weapon: 'pistol' } },
];

export const PUB_RUMORS_KO = [
  '브리티시 성을 비롯한 네 왕이 던전 괴물을 처치하면 4색 보석을 하사한다더군.',
  '던전에서 괴물을 많이 잡고 지상으로 올라오면 체력이 크게 회복된다네!',
  '왕에게 금화를 헌금하면 체력을 높여준다니, 모험 전엔 꼭 성에 들르게.',
  '성 감옥에 갇힌 공주를 구하려면 광대에게서 열쇠를 빼앗아야 한다더군.',
  '우주왕복선을 타려면 레벨 3 이상이 되어 항구 마을 상점을 찾아가 보게.',
  '우주에서 적 전투기 20기를 격추하면 [스페이스 에이스] 칭호를 얻는다네!',
  '몬데인은 불멸의 보석이 부서지기 전엔 절대 죽지 않아. 보석부터 깨뜨리게!',
  '각 대륙의 고대 기념비를 찾아가면 영구적인 능력치 축복을 받을 수 있네.',
];

export const PUB_RUMORS_EN = [
  'Four Kings offer colored Gems for slaying dungeon beasts.',
  'Slaying monsters in dungeons grants bonus Hit Points when you return to the surface!',
  'Offer pence to a King at his throne to increase your Hit Points.',
  'Defeat a Castle Jester for the key to rescue an imprisoned Princess.',
  'Reach Level 3 to purchase a Space Shuttle at Transport Shops.',
  'Destroy 20 enemy fighters in space to earn the rank of Space Ace!',
  'Shatter the Gem of Immortality before attempting to strike down Mondain!',
  'Seek the eight ancient signposts across Sosaria for permanent blessings.',
];

export function getWeaponById(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export function getArmorById(id) {
  return ARMORS.find((a) => a.id === id) || ARMORS[0];
}

export function getVehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}
