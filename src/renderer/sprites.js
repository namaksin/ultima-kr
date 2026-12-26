import { PAL } from './palette.js';

/**
 * 16x16 정사각형 클린 픽셀 아트 스프라이트 & 타일 아틀라스 생성기
 * 오프스크린 캔버스에 한 번 베이킹하여 2배(32x32) 정수 배율로 선명하게 렌더링
 */

function makeCanvas(w = 16, h = 16) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeGrid(rows) {
  const c = makeCanvas(16, 16);
  const ctx = c.getContext('2d');
  for (let y = 0; y < 16 && y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < 16 && x < row.length; x++) {
      const col = PAL[row[x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

function bakeSolidPattern(fn) {
  const c = makeCanvas(16, 16);
  const ctx = c.getContext('2d');
  fn(ctx);
  return c;
}

export function buildSpriteAtlas() {
  const sprites = {};

  // ---- Overworld Terrain Tiles ----
  sprites.deep_water_0 = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#15325e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#224c85';
    ctx.fillRect(1, 3, 5, 1);
    ctx.fillRect(9, 7, 5, 1);
    ctx.fillRect(3, 12, 6, 1);
    ctx.fillStyle = '#3b74b5';
    ctx.fillRect(2, 3, 2, 1);
    ctx.fillRect(11, 7, 2, 1);
  });

  sprites.deep_water_1 = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#15325e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#224c85';
    ctx.fillRect(4, 3, 5, 1);
    ctx.fillRect(1, 8, 5, 1);
    ctx.fillRect(8, 12, 6, 1);
    ctx.fillStyle = '#3b74b5';
    ctx.fillRect(5, 3, 2, 1);
    ctx.fillRect(10, 12, 2, 1);
  });

  sprites.shallow_water_0 = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#245896';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#3e81c4';
    ctx.fillRect(2, 4, 5, 1);
    ctx.fillRect(8, 10, 6, 1);
    ctx.fillStyle = '#79c2f0';
    ctx.fillRect(3, 4, 2, 1);
    ctx.fillRect(10, 10, 2, 1);
  });

  sprites.shallow_water_1 = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#245896';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#3e81c4';
    ctx.fillRect(5, 5, 5, 1);
    ctx.fillRect(2, 11, 6, 1);
    ctx.fillStyle = '#79c2f0';
    ctx.fillRect(6, 5, 2, 1);
    ctx.fillRect(4, 11, 2, 1);
  });

  sprites.grass = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#3e7540';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#4e8c4c';
    ctx.fillRect(2, 3, 1, 2);
    ctx.fillRect(11, 6, 1, 2);
    ctx.fillRect(5, 12, 1, 2);
    ctx.fillStyle = '#2f5c33';
    ctx.fillRect(8, 2, 1, 1);
    ctx.fillRect(13, 11, 1, 1);
    ctx.fillRect(3, 9, 1, 1);
  });

  sprites.road = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#7d6347';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#997b58';
    ctx.fillRect(2, 2, 4, 3);
    ctx.fillRect(9, 4, 4, 3);
    ctx.fillRect(4, 9, 5, 3);
    ctx.fillRect(11, 11, 3, 3);
    ctx.fillStyle = '#5e4731';
    ctx.fillRect(6, 5, 2, 1);
    ctx.fillRect(1, 12, 2, 1);
  });

  sprites.swamp = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#394a30';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#4f693e';
    ctx.fillRect(2, 3, 5, 2);
    ctx.fillRect(8, 10, 6, 2);
    ctx.fillStyle = '#253322';
    ctx.fillRect(3, 9, 4, 2);
    ctx.fillRect(10, 4, 3, 2);
    ctx.fillStyle = '#7da852';
    ctx.fillRect(4, 3, 1, 1);
    ctx.fillRect(11, 10, 1, 1);
  });

  sprites.forest = bakeGrid([
    'GGGGGGkkkkGGGGGG',
    'GGGGkklLLkkGGGGG',
    'GGkkllLLLLlkkGGG',
    'GkllLLLLLLGllkGG',
    'GkllLLGGGGGllkGG',
    'GkkGGgggggGGkkGG',
    'GGkGgggggggGkGGG',
    'kklLLkkGkkllLkGG',
    'klLLLLkdkLLLGkGG',
    'klLLGGkdDGGGGkkG',
    'kkGGGGkdDggggGkG',
    'GkggggkdDggggkGG',
    'GGkkkkkdDkkkkGGG',
    'GGGGGGkdDGGGGGGG',
    'GGGGGGkdDGGGGGGG',
    'GGGGGGkkkGGGGGGG',
  ]);

  sprites.hills = bakeGrid([
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGkkkkGGGGGG',
    'GGGGkkTTTTkkGGGG',
    'GGGkTTttttTTkGGG',
    'GGkTTttGGttDDkGG',
    'GkTTtGGGGGGtDDkG',
    'kttGGGGkkGGGGdkG',
    'kGGGGGkTTkGGGGkG',
    'GGGGkkTTTTkkGGGG',
    'GGGkTTttttDDkGGG',
    'GGkTTtGGGGtDDkGG',
    'GktttGGGGGGdddkG',
    'kGGGGGGGGGGGGGGk',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.mountain = bakeGrid([
    'GGGGGGGkkGGGGGGG',
    'GGGGGGkWWkGGGGGG',
    'GGGGGkWWWWkGGGGG',
    'GGGGkWWwwSWkGGGG',
    'GGGkWWwSSSSSkGGG',
    'GGkSSwSSSssSSkGG',
    'GGkSSSSsssssSkGG',
    'GkSSSssSkksssSkG',
    'GkSSsssSWWksssKG',
    'kSSssssSWWWksssk',
    'kSsssssSwwSSsssk',
    'kssssssSSSSssssk',
    'ksssssSSssSSsssk',
    'ksssssSssssSsssk',
    'kkkkkkkkkkkkkkkk',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.castle = bakeGrid([
    'GkkGkkGGGGkkGkkG',
    'GkSkkSkkkSkkSkkG',
    'GkSSSkSSSkSSSkGG',
    'GkSSkSSSSSkSSkGG',
    'GkSSkSYYSYkSSkGG',
    'GkSSSSSSSSSSSkGG',
    'GkSSkSSkSSkSSkGG',
    'GkSSkSSkSSkSSkGG',
    'GkSSSSSSSSSSSkGG',
    'GkSSSkkkkkSSSkGG',
    'GkSSkdddddKSSkGG',
    'GkSSkdDdDdkSSkGG',
    'GkSSkdDdDdkSSkGG',
    'GkSSkdDdDdkSSkGG',
    'GkkkkkkkkkkkkkGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.town = bakeGrid([
    'GGGGGGGGGGGGGGGG',
    'GGGkkkGGGGkkkGGG',
    'GGkRRRkGGkRRRkGG',
    'GkRRRRRkKRRRRRkG',
    'kRRpRRRRRRRRpRRk',
    'kkkkkkkkkkkkkkkk',
    'GkTTTTkGGkTTTTkG',
    'GkTYkTkGGkTkYTkG',
    'GkTTTTkGGkTTTTkG',
    'GkTkdkkGGkkdkTkG',
    'GkkkkkkGGkkkkkkG',
    'GGGGGGkTTkGGGGGG',
    'GGGGGGkTTkGGGGGG',
    'GGGGGkTTTTkGGGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.dungeon = bakeGrid([
    'GGGGGGGGGGGGGGGG',
    'GGGGkkkkkkkkGGGG',
    'GGkkSSSSSSSSkkGG',
    'GkSSssssssssSSkG',
    'GkSskkkkkkkkSSkG',
    'kSSkKKKKKKKKkSSk',
    'kSSkKkkkkkkKkSSk',
    'kSSkKkkkkkkKkSSk',
    'kSSkKkkkkkkKkSSk',
    'kSSkKkkYYkkKkSSk',
    'kSSkKkkkkkkKkSSk',
    'kSSkKkkkkkkKkSSk',
    'kSSkKKKKKKKKkSSk',
    'kkkkkkkkkkkkkkkk',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.landmark = bakeGrid([
    'GGGGGGGGGGGGGGGG',
    'GGGGGGkkkkGGGGGG',
    'GGGGSkYYYYkSGGGG',
    'GGGGSkYffYkSGGGG',
    'GGGGSkYYYYkSGGGG',
    'GGGGGGkSSkGGGGGG',
    'GGGGGGkSwkGGGGGG',
    'GGGGGGkSSkGGGGGG',
    'GGGGGGkSwkGGGGGG',
    'GGGGGGkSSkGGGGGG',
    'GGGGGkSSSSkGGGGG',
    'GGGGkSSSSSSkGGGG',
    'GGGkSSSSSSSSkGGG',
    'GGGkkkkkkkkkkGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  sprites.time_machine = bakeGrid([
    'GGGGGGkkkkGGGGGG',
    'GGGGkkCCCCkkGGGG',
    'GGGkCCmmmmCCkGGG',
    'GGkCCmYYYYmCCkGG',
    'GkCCmYWWWWYmCCkG',
    'GkCmYWCCCCWYmCkG',
    'GkCmYWCmmCWYmCkG',
    'GkCmYWCCCCWYmCkG',
    'GkCCmYWWWWYmCCkG',
    'GGkCCmYYYYmCCkGG',
    'GGGkCCmmmmCCkGGG',
    'GGGGkkCCCCkkGGGG',
    'GGGkSSSSSSSSkGGG',
    'GGkSSSSSSSSSSkGG',
    'GGkkkkkkkkkkkkGG',
    'GGGGGGGGGGGGGGGG',
  ]);

  // ---- Interior / Dungeon Tiles ----
  sprites.wall = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#384154';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#53607a';
    ctx.fillRect(1, 1, 6, 3);
    ctx.fillRect(8, 1, 7, 3);
    ctx.fillRect(1, 5, 3, 3);
    ctx.fillRect(5, 5, 6, 3);
    ctx.fillRect(12, 5, 3, 3);
    ctx.fillRect(1, 9, 6, 3);
    ctx.fillRect(8, 9, 7, 3);
    ctx.fillRect(1, 13, 4, 2);
    ctx.fillRect(6, 13, 6, 2);
    ctx.fillRect(13, 13, 2, 2);
    ctx.fillStyle = '#202634';
    ctx.fillRect(0, 4, 16, 1);
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(0, 12, 16, 1);
  });

  sprites.floor = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#252b38';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2d3545';
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = '#1d222e';
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(8, 0, 1, 16);
  });

  sprites.wood = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#5c3d26';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#6e4a2f';
    ctx.fillRect(0, 1, 16, 2);
    ctx.fillRect(0, 5, 16, 2);
    ctx.fillRect(0, 9, 16, 2);
    ctx.fillRect(0, 13, 16, 2);
    ctx.fillStyle = '#3f2818';
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 11, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
  });

  sprites.door_closed = bakeGrid([
    'kkkkkkkkkkkkkkkk',
    'kDDDDDDDDDDDDDDk',
    'kDttttttttttttDk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtYYtk',
    'kDtDDtDDtDDtYYtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDtDDtDDtDDtDDtk',
    'kDttttttttttttDk',
    'kDDDDDDDDDDDDDDk',
    'kkkkkkkkkkkkkkkk',
  ]);

  sprites.door_locked = bakeGrid([
    'kkkkkkkkkkkkkkkk',
    'kSSSSSSSSSSSSSSk',
    'kSkSSkSSkSSkSSSk',
    'kSkSSkSSkSSkSSSk',
    'kSSSSSSSSSSSSSSk',
    'kSkSSkYYYYkSSSkk',
    'kSkSSkYkkYkSSSkk',
    'kSkSSkYYYYkSSSkk',
    'kSkSSkYkYkSSSSkk',
    'kSkSSkYYYYkSSSkk',
    'kSSSSSSSSSSSSSSk',
    'kSkSSkSSkSSkSSSk',
    'kSkSSkSSkSSkSSSk',
    'kSSSSSSSSSSSSSSk',
    'kssssssssssssssk',
    'kkkkkkkkkkkkkkkk',
  ]);

  sprites.door_open = bakeSolidPattern((ctx) => {
    ctx.drawImage(sprites.floor, 0, 0);
    ctx.fillStyle = '#7a5233';
    ctx.fillRect(0, 0, 3, 16);
    ctx.fillRect(13, 0, 3, 16);
  });

  sprites.bars = bakeSolidPattern((ctx) => {
    ctx.drawImage(sprites.floor, 0, 0);
    ctx.fillStyle = '#8b99b5';
    for (let x = 2; x < 16; x += 4) ctx.fillRect(x, 0, 2, 16);
    ctx.fillStyle = '#53607a';
    ctx.fillRect(0, 3, 16, 2);
    ctx.fillRect(0, 11, 16, 2);
  });

  sprites.counter = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#4a311e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#a8764c';
    ctx.fillRect(0, 2, 16, 10);
    ctx.fillStyle = '#cfa172';
    ctx.fillRect(0, 3, 16, 2);
  });

  sprites.throne = bakeGrid([
    '....kkkkkkkk....',
    '...kYYYYYYYYk...',
    '...kYRRRRRRYk...',
    '...kYRYYYYRYk...',
    '...kYRRRRRRYk...',
    '...kYYYYYYYYk...',
    '..kYRRRRRRRRYk..',
    '..kYRRRRRRRRYk..',
    '..kYYYYYYYYYYk..',
    '..kYYRRRRRRYYk..',
    '..kYYRRRRRRYYk..',
    '..kYYYYYYYYYYk..',
    '..kYYk....kYYk..',
    '..kYYk....kYYk..',
    '..kkkk....kkkk..',
    '................',
  ]);

  sprites.chest = bakeGrid([
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '.kYYYYYYYYYYYYk.',
    '.kYttttttttttYk.',
    '.kYttttttttttYk.',
    '.kYYYYYYYYYYYYk.',
    '.kYDDDDYYDDDDYk.',
    '.kYDDDDYYDDDDYk.',
    '.kYDDDDDDDDDDYk.',
    '.kYDDDDDDDDDDYk.',
    '.kYddddddddddYk.',
    '.kYYYYYYYYYYYYk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ]);

  sprites.coffin = bakeGrid([
    '.....kkkkkk.....',
    '....kSSSSSSk....',
    '...kSSssssSSk...',
    '..kSSssYYssSSk..',
    '..kSSssYYssSSk..',
    '..kSSsYYYYsSSk..',
    '..kSSssYYssSSk..',
    '..kSSssYYssSSk..',
    '...kSSsYYsSSk...',
    '...kSSssssSSk...',
    '...kSSssssSSk...',
    '....kSSssSSk....',
    '....kSSssSSk....',
    '....kSSSSSSk....',
    '.....kkkkkk.....',
    '................',
  ]);

  sprites.ladder_up = bakeGrid([
    '...kTTk..kTTk...',
    '...kTTkkkkTTk...',
    '...kTTtTTtTTk...',
    '...kTTk..kTTk...',
    '...kTTkkkkTTk...',
    '...kTTtTTtTTk...',
    '...kTTk..kTTk...',
    '...kTTkkkkTTk...',
    '...kTTtTTtTTk...',
    '...kTTk..kTTk...',
    '...kTTkkkkTTk...',
    '...kTTtTTtTTk...',
    '...kTTk..kTTk...',
    '...kTTkYYkTTk...',
    '...kTTkffkTTk...',
    '...kkkk..kkkk...',
  ]);

  sprites.ladder_down = bakeGrid([
    '...kkkkkkkkkk...',
    '..kKKKKKKKKKKk..',
    '..kKTTkKKkTTKk..',
    '..kKTTkkkkTTKk..',
    '..kKTTtTTtTTKk..',
    '..kKTTkKKkTTKk..',
    '..kKTTkkkkTTKk..',
    '..kKTTtTTtTTKk..',
    '..kKTTkKKkTTKk..',
    '..kKTTkkkkTTKk..',
    '..kKTTtTTtTTKk..',
    '..kKTTkKKkTTKk..',
    '..kKTTkkkkTTKk..',
    '..kKKKKKKKKKKk..',
    '...kkkkkkkkkk...',
    '................',
  ]);

  sprites.forcefield = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#1b1136';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#9955ff';
    for (let y = 1; y < 16; y += 3) ctx.fillRect(0, y, 16, 1);
    ctx.fillStyle = '#6feaff';
    ctx.fillRect(2, 4, 12, 2);
    ctx.fillRect(4, 10, 8, 2);
  });

  sprites.gem_immortality = bakeGrid([
    '......kkkk......',
    '.....kCCCCk.....',
    '....kCCWWCCk....',
    '...kCCWWWWCCk...',
    '..kCCWWmmWWCCk..',
    '.kCCWWmmmmWWCCk.',
    '.kCCWmmWWmmWCCk.',
    '.kCCWmmWWmmWCCk.',
    '.kCCWWmmmmWWCCk.',
    '..kCCWWmmWWCCk..',
    '...kCCWWWWCCk...',
    '....kCCmmCCk....',
    '.....kYYYYk.....',
    '....kYYYYYYk....',
    '....kkkkkkkk....',
    '................',
  ]);

  // ---- Hero & Vehicles ----
  sprites.hero = bakeGrid([
    '.....kkkkkk.....',
    '....kYYYYYYk....',
    '....kYnnnnYk....',
    '....knknknnk....',
    '....knnnnnnk....',
    '.....kNNNNk.....',
    '...kkBBBBBBkk...',
    '..kBBRBBBBBBBk..',
    '..kBBRBYYBBBBk..',
    '..kBBkBBBBkSSk..',
    '..knkBBBBBBkSk..',
    '...kkBBBBBBkSk..',
    '....kddkkddkSk..',
    '....kddkkddk....',
    '...kdddkkdddk...',
    '...kkkk..kkkk...',
  ]);

  sprites.horse = bakeGrid([
    '................',
    '.........kkk....',
    '........kTTTk...',
    '.......kTTTTTk..',
    '...kkkkkTTkTTk..',
    '..kTTTTTTTttTk..',
    '.kTTTTTTTTTkk...',
    '.kTTtTTTTTTk....',
    'kTkTTTTTTTTk....',
    'k.kTTttttTTk....',
    '..kTTk..kTTk....',
    '..kTTk..kTTk....',
    '..kddk..kddk....',
    '..kddk..kddk....',
    '..kkkk..kkkk....',
    '................',
  ]);

  sprites.cart = bakeGrid([
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '.kTTTTTTTTTTTTk.',
    '.kTttttttttttTk.',
    '.kTttYYYYYYttTk.',
    '.kTttttttttttTk.',
    '.kDDDDDDDDDDDDk.',
    '..kkkkkkkkkkkk..',
    '...kSSk..kSSk...',
    '..kSYYSkkSYYSk..',
    '..kSYYSkkSYYSk..',
    '...kSSk..kSSk...',
    '....kk....kk....',
    '................',
    '................',
  ]);

  sprites.raft = bakeGrid([
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '.kTTTTkTTkTTTTk.',
    '.kttttkttkttttk.',
    '.kDDDDkDDkDDDDk.',
    '.kTTTTkTTkTTTTk.',
    '.kttttkttkttttk.',
    '.kDDDDkDDkDDDDk.',
    '.kTTTTkTTkTTTTk.',
    '.kttttkttkttttk.',
    '.kDDDDkDDkDDDDk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ]);

  sprites.frigate = bakeGrid([
    '.......kk.......',
    '......kWWk......',
    '.....kWWWWk.....',
    '....kWWwwWWk....',
    '...kWWWWWWWWk...',
    '...kWWwwwwWWk...',
    '....kWWWWWWk....',
    '.......kk.......',
    '.kkkkkkkkkkkkkk.',
    '.kTTTTTTTTTTTTk.',
    '..kDDDDDDDDDDk..',
    '..kDDkYDDYkDDk..',
    '...kddddddddk...',
    '....kkkkkkkk....',
    '................',
    '................',
  ]);

  sprites.aircar = bakeGrid([
    '................',
    '.....kkkkkk.....',
    '...kkCCCCCCkk...',
    '..kCCWWWWWWCCk..',
    '.kSSCCCCCCCCSSk.',
    'kSSSSSCCCCSSSSSk',
    'kSSYSSSSSSSSYSSk',
    'kSSSSSSSSSSSSSSk',
    '.kssssRRRRssssk.',
    '..kkkkkkkkkkkk..',
    '...kCCk..kCCk...',
    '....kk....kk....',
    '................',
    '................',
    '................',
    '................',
  ]);

  sprites.shuttle = bakeGrid([
    '.......kk.......',
    '......kWWk......',
    '.....kWWWWk.....',
    '.....kWCCWk.....',
    '....kWWCCWWk....',
    '....kWWWWWWk....',
    '...kWWSSSSWWk...',
    '..kWWSSSSSSWWk..',
    '.kWWSSWWWWSSWWk.',
    'kWWSSWWWWWWSSWWk',
    'kWSSkWWWWWWkSSWk',
    'kkkk.kSSSSk.kkkk',
    '.....kRYYRk.....',
    '.....kYffYk.....',
    '......kYYk......',
    '................',
  ]);

  // ---- NPCs & Monsters ----
  sprites.king = bakeGrid([
    '....kYkYYkYk....',
    '....kYYYYYYk....',
    '....knnnnnnk....',
    '....knknknnk....',
    '....knnnnnnk....',
    '....kWWWWWWk....',
    '..kkRRRRRRRRkk..',
    '.kRRRRYYYYRRRRk.',
    '.kRRRRYYYYRRRRk.',
    '.kRRkRRRRRRkRRk.',
    '.kWWkRRRRRRkWWk.',
    '..kkRRRRRRRRkk..',
    '...kRRRRRRRRk...',
    '...kYYYYYYYYk...',
    '...kkkkkkkkkk...',
    '................',
  ]);

  sprites.princess = bakeGrid([
    '.....kYkkYk.....',
    '....kYYYYYYk....',
    '...kYYnnnnYYk...',
    '...kYnknknnYk...',
    '...kYYnnnnYYk...',
    '....kYYYYYYk....',
    '...kkmmmmmmkk...',
    '..kmmmmWWmmmmk..',
    '..kmmkmmmmkmmk..',
    '...kkmmmmmmkk...',
    '...kmmmmmmmmk...',
    '..kmmmmmmmmmmk..',
    '..kmmVVmmVVmmk..',
    '..kmmmmmmmmmmk..',
    '..kkkkkkkkkkkk..',
    '................',
  ]);

  sprites.jester = bakeGrid([
    '..kk..kkkk..kk..',
    '.kRRkkYYYYkkBBk.',
    '..kkRRnnnnBBkk..',
    '....knknknnk....',
    '....knnnnnnk....',
    '...kkRRYYBBkk...',
    '..kRRRRYYBBBBk..',
    '..kRRkRYYBkBBk..',
    '..knkRRYYBBknk..',
    '...kkBBYYRRkk...',
    '....kBBkkRRk....',
    '....kBBkkRRk....',
    '...kYYk..kYYk...',
    '...kkk....kkk...',
    '................',
    '................',
  ]);

  sprites.guard = bakeGrid([
    '.....kkkkkk.....',
    '....kSSSSSSk....',
    '...kSSWWWWSSk...',
    '...kSkkkkkkSk...',
    '....kSSSSSSk....',
    '...kkSSSSSSkk...',
    '..kSSRRRRRRSSk..',
    '..kSSRRYYRRSSk..',
    '..kSSkSSSSkSSk..',
    '..kSSkSSSSkSk...',
    '...kkSSSSSSkSk..',
    '....kSSkkSSkSk..',
    '....kSSkkSSk....',
    '...kssskksssk...',
    '...kkkk..kkkk...',
    '................',
  ]);

  sprites.merchant = bakeGrid([
    '....kkkkkkkk....',
    '...kGGGGGGGGk...',
    '....knnnnnnk....',
    '....knknknnk....',
    '....knnnnnnk....',
    '...kkttttttkk...',
    '..kttttYYttttk..',
    '..kttttYYttttk..',
    '..kttkttttkttk..',
    '..knkttttttknk..',
    '...kkDDDDDDkk...',
    '....kDDkkDDk....',
    '....kDDkkDDk....',
    '...kdddkkdddk...',
    '...kkkk..kkkk...',
    '................',
  ]);

  sprites.barkeep = bakeGrid([
    '....kkkkkkkk....',
    '...kDDDDDDDDk...',
    '....knnnnnnk....',
    '....knknknnk....',
    '....knnnnnnk....',
    '...kkWWWWWWkk...',
    '..kWWWWWWWWWWk..',
    '..kWWkRRRRkWWk..',
    '..kWWkRRRRkWWk..',
    '..knkRRRRRRknk..',
    '...kkRRRRRRkk...',
    '....kddkkddk....',
    '....kddkkddk....',
    '...kdddkkdddk...',
    '...kkkk..kkkk...',
    '................',
  ]);

  sprites.goblin = bakeGrid([
    '................',
    '...kk......kk...',
    '..kLLkkkkkkLLk..',
    '...kLLLLLLLLk...',
    '...kLRkLLkRLk...',
    '...kLLLLLLLLk...',
    '....kLkkkkLk....',
    '...kkDDDDDDkk...',
    '..kDDttttttDDk..',
    '..kLLkDDDDkLLk..',
    '...kkDDDDDDkk...',
    '....kLLkkLLk....',
    '....kddkkddk....',
    '...kkkk..kkkk...',
    '................',
    '................',
  ]);

  sprites.skeleton = bakeGrid([
    '....kkkkkkkk....',
    '...kWWWWWWWWk...',
    '...kWWkWWkWWk...',
    '...kWWWWWWWWk...',
    '....kWkWkWkW....',
    '.....kkkkkk.....',
    '...kkWWWWWWkk...',
    '..kWWkWkWkWWWk..',
    '..kWkWWWWWWkSk..',
    '...kkWkWkWkkSk..',
    '....kWWWWWWkSk..',
    '....kWWkkWWk....',
    '....kWWkkWWk....',
    '...kWWWkkWWWk...',
    '...kkkk..kkkk...',
    '................',
  ]);

  sprites.orc = bakeGrid([
    '....kkkkkkkk....',
    '...kGGGGGGGGk...',
    '..kGGRkGGkRGGk..',
    '..kGGGGGGGGGGk..',
    '..kGGWkkkkWGGk..',
    '...kkDDDDDDkk...',
    '..kDDSSSSSSDDk..',
    '.kGGkSSSSSSkGGk.',
    '.kGGkSSSSSSkSk..',
    '..kkDDDDDDDDkSk.',
    '...kDDkkkkDDk...',
    '...kGGk..kGGk...',
    '...kddk..kddk...',
    '..kkkk....kkkk..',
    '................',
    '................',
  ]);

  sprites.spider = bakeGrid([
    '................',
    '..k..........k..',
    '.kKkk......kkKk.',
    '..kKKk.kk.kKKk..',
    'k..kKKkKKkKKk..k',
    '.kk.kKKKKKKk.kk.',
    '..kkkKRRRRKkkk..',
    '...kKKKKKKKKk...',
    '..kkKRRRRRRKkk..',
    '.kKkKKKKKKKKkKk.',
    'k..kKKkKKkKKk..k',
    '..kKKk.kk.kKKk..',
    '.kKkk......kkKk.',
    '..k..........k..',
    '................',
    '................',
  ]);

  sprites.gremlin = bakeGrid([
    '................',
    '..kk........kk..',
    '.kVVkk....kkVVk.',
    '..kVVVkkkkVVVk..',
    '...kVVYYYYVVk...',
    '...kVYkVVkYVk...',
    '...kVVVVVVVVk...',
    '....kVVkkVVk....',
    '...kkVVVVVVkk...',
    '..kVVkVVVVkVVk..',
    '...kkVVVVVVkk...',
    '....kVVkkVVk....',
    '...kVVk..kVVk...',
    '...kkk....kkk...',
    '................',
    '................',
  ]);

  sprites.gelatinous_cube = bakeGrid([
    '................',
    '..kkkkkkkkkkkk..',
    '.kLLLLLLLLLLLLk.',
    '.kLllGGGGGGllLk.',
    '.kLlGWWGWWGGllk.',
    '.kLlGWWGWWGGllk.',
    '.kLlGGGGGGGGllk.',
    '.kLlGssGGGGGGk..',
    '.kLlGssGGYYGllk.',
    '.kLlGGGGGGGGllk.',
    '.kLlGGggggGGllk.',
    '.kLllggggggllLk.',
    '.kGGGGGGGGGGGGk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ]);

  sprites.carrion_creeper = bakeGrid([
    '................',
    '..k..k..k..k....',
    '.kLk.kLk.kLk.k..',
    '..kGkkGkkGkkLk..',
    '...kGGGGGGGGk...',
    '..kGGRkGGRkGGk..',
    '.kGGGGGGGGGGGGk.',
    '.kGGllllllllGGk.',
    '..kGGGGGGGGGGk..',
    '...kGGllllGGk...',
    '..kGGGGGGGGGGk..',
    '..kGggGGGGggGk..',
    '...kggggggggk...',
    '....kkkkkkkk....',
    '................',
    '................',
  ]);

  sprites.lich = bakeGrid([
    '....kYkkkkYk....',
    '...kYYVVVVYYk...',
    '...kVVWWWWVVk...',
    '...kVWRWWWRVk...',
    '...kVVWWWWVVk...',
    '....kVkkkkVk....',
    '..kkVVVVVVVVkk..',
    '.kVVVVmmmmVVVVk.',
    '.kVVkVVmmVVkVVk.',
    '.kWWkVVVVVVkCk..',
    '..kkVVVVVVVVkCk.',
    '...kVVVVVVVVkCk.',
    '...kVVVmmVVVk...',
    '...kVVVVVVVVk...',
    '...kkkkkkkkkk...',
    '................',
  ]);

  sprites.balron = bakeGrid([
    'k..kk......kk..k',
    'kRkRRk....kRRkRk',
    'kRRkRRkkkkRRkRRk',
    '.kRRRRRRRRRRRRk.',
    '.kRRRYkRRkYRRRk.',
    '..kRRRRRRRRRRk..',
    'kkRRRRYYYYRRRRkk',
    'kRRkRRRRRRRRkRRk',
    'kRkRRRRRRRRRRkRk',
    '.kkRRRRRRRRRRkk.',
    '..kRRRRRRRRRRk..',
    '..kRRRk..kRRRk..',
    '..kRRRk..kRRRk..',
    '.krrrrk..krrrrk.',
    '.kkkkk....kkkkk.',
    '................',
  ]);

  sprites.sea_serpent = bakeGrid([
    '................',
    '.........kkkk...',
    '........kGGGGk..',
    '.......kGGRGGgk.',
    '.......kGGGGGGk.',
    '........kkkGGk..',
    '..kkkk....kGGk..',
    '.kGGGGk..kGGk...',
    'kGGllGGkkGGk....',
    'kGGk.kGGGGk..kk.',
    'cCCc..kkkk..kGGk',
    'BBBBcCCccCCcGGGG',
    'bbbbBBBBBBBBBBBB',
    '................',
    '................',
    '................',
  ]);

  sprites.mondain = bakeGrid([
    '.....kVkkVk.....',
    '....kVVmmVVk....',
    '...kVVnnnnVVk...',
    '...kVnRnnRnVk...',
    '...kVVnnnnVVk...',
    '...kVVWWWWVVk...',
    '.kkkRRRRRRRRkkk.',
    'kVVRRRRYYRRRRVVk',
    'kVVkRRRYYRRRkVVk',
    'kCCkRRRRRRRRkCCk',
    '.kkRRRRRRRRRRkk.',
    '..kRRRRRRRRRRk..',
    '..kRRVVRRVVRRk..',
    '..kRRRRRRRRRRk..',
    '..kkkkkkkkkkkk..',
    '................',
  ]);

  sprites.mondain_bat = bakeGrid([
    '................',
    '................',
    'k..............k',
    'kVk....kk....kVk',
    'kVVk..kVVk..kVVk',
    'kVVVkkVRVkVkkVVk',
    '.kVVVVVVVVVVVVk.',
    '..kVVVVVVVVVVk..',
    '...kkVVVVVVkk...',
    '....kVVkkVVk....',
    '.....kk..kk.....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);

  // ---- Ultima II Exclusive Tiles & Sprites ----
  sprites.wasteland = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#4f4033';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#695443';
    ctx.fillRect(2, 2, 4, 2);
    ctx.fillRect(9, 8, 5, 2);
    ctx.fillStyle = '#362a21';
    ctx.fillRect(4, 11, 4, 2);
    ctx.fillRect(11, 3, 2, 2);
    ctx.fillStyle = '#8c7258';
    ctx.fillRect(3, 2, 1, 1);
  });

  sprites.crater = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#5c4b47';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#7a655f';
    ctx.fillRect(3, 3, 7, 5);
    ctx.fillStyle = '#3b2e2c';
    ctx.fillRect(4, 4, 5, 3);
    ctx.fillStyle = '#8c756e';
    ctx.fillRect(10, 11, 4, 3);
    ctx.fillStyle = '#3b2e2c';
    ctx.fillRect(11, 12, 2, 1);
  });

  sprites.time_door = bakeGrid([
    '....kkkkkkkk....',
    '..kkCCCCCCCCkk..',
    '.kCCmmmmmmmmCCk.',
    '.kCmVVCCCCVVmCk.',
    'kCmVCCCWWCCCVmCk',
    'kCmVCCWWWWCCVmCk',
    'kCmVCWWmmWWCVmCk',
    'kCmVCWWmmWWCVmCk',
    'kCmVCCWWWWCCVmCk',
    'kCmVCCCWWCCCVmCk',
    '.kCmVVCCCCVVmCk.',
    '.kCCmmmmmmmmCCk.',
    '..kkCCCCCCCCkk..',
    '....kkkkkkkk....',
    '................',
    '................',
  ]);

  sprites.tower = bakeGrid([
    '.....kkkkkk.....',
    '....kVVVVVVk....',
    '...kVVmmmmVVk...',
    '....kkkkkkkk....',
    '....kSSSSSSk....',
    '....kSSYYSSk....',
    '....kSSSSSSk....',
    '....kSSssSSk....',
    '...kSSSSSSSSk...',
    '...kSSkYYkSSk...',
    '...kSSssssSSk...',
    '...kSSkkkkSSk...',
    '..kSSkddddkSSk..',
    '..kSSkdDDdkSSk..',
    '..kkkkkkkkkkkk..',
    '................',
  ]);

  sprites.hotel = bakeGrid([
    '................',
    '..kkkkkkkkkkkk..',
    '.kYYYYYYYYYYYYk.',
    '.kYRRRRRRRRRRYk.',
    'kYRRYYRRYYRRYYRk',
    'kkkkkkkkkkkkkkkk',
    'kTTTTTTTTTTTTTTk',
    'kTffTTffTTffTTTk',
    'kTffTTffTTffTTTk',
    'kTTTTTTTTTTTTTTk',
    'kTffTTkkkkTTffTk',
    'kTTTTkDDDDkTTTTk',
    'kTTTTkDYYDkTTTTk',
    'kTTTTkDDDDkTTTTk',
    'kkkkkkkkkkkkkkkk',
    '................',
  ]);

  sprites.launchpad = bakeSolidPattern((ctx) => {
    ctx.fillStyle = '#343c4d';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#53607a';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#e5b84b';
    ctx.fillRect(2, 2, 3, 1);
    ctx.fillRect(11, 2, 3, 1);
    ctx.fillRect(2, 13, 3, 1);
    ctx.fillRect(11, 13, 3, 1);
    ctx.fillStyle = '#202634';
    ctx.fillRect(5, 5, 6, 6);
  });

  sprites.plane = bakeGrid([
    '.......kk.......',
    '......kYYk......',
    '......kRRk......',
    '......kRRk......',
    '.kkkkkkRRkkkkkk.',
    'kRRRRRRWWWRRRRRk',
    'kRRRRRWWWWWRRRRk',
    '.kkkkkkRRkkkkkk.',
    '......kRRk......',
    '......kRRk......',
    '......kRRk......',
    '....kkkRRkkk....',
    '...kRRRRRRRRk...',
    '....kkkkkkkk....',
    '......kYYk......',
    '.......kk.......',
  ]);

  sprites.rocket = bakeGrid([
    '.......kk.......',
    '......kRRk......',
    '.....kRRRRk.....',
    '.....kWWWWk.....',
    '....kWWCCWWk....',
    '....kWWCCWWk....',
    '....kWWWWWWk....',
    '....kWSSSSWk....',
    '...kWWSSSSWWk...',
    '..kRRWWWWWWWRk..',
    '.kRRRWWWWWWWRRk.',
    '.kkk.kSSSSk.kkk.',
    '.....kRYYRk.....',
    '.....kYffYk.....',
    '......kYYk......',
    '................',
  ]);

  sprites.minax = bakeGrid([
    '....kkVVVVkk....',
    '...kVVmmmmVVk...',
    '...kVnnnnnnVk...',
    '...kVnRnnRnVk...',
    '...kVnnnnnnVk...',
    '....kVRRRRVk....',
    '..kkRRRRRRRRkk..',
    '.kRRVVRRRRVVRRk.',
    'kRRkVVRRRRVVkRRk',
    'kmmkRRRRRRRRkmmk',
    '.kkRRRRVVRRRRkk.',
    '..kRRRRVVRRRRk..',
    '..kRRVVRRVVRRk..',
    '.kRRRRRRRRRRRRk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ]);

  sprites.antos = bakeGrid([
    '.....kkkkkk.....',
    '....kCCCCCCk....',
    '...kCCWWWWCCk...',
    '...kCWnnnnWCk...',
    '...kCWnknkWCk...',
    '...kCWWWWWWCk...',
    '..kkCCCCCCCCkk..',
    '.kCCCCYYYYCCCCk.',
    '.kCCkCCYYCCkCCk.',
    '.kWWkCCCCCCkYk..',
    '..kkCCCCCCCCkYk.',
    '...kCCCCCCCCkYk.',
    '...kCCWWWWCCk...',
    '...kCCCCCCCCk...',
    '...kkkkkkkkkk...',
    '................',
  ]);

  sprites.clerk = bakeGrid([
    '....kkkkkkkk....',
    '...kYYYYYYYYk...',
    '....knnnnnnk....',
    '....knknknnk....',
    '....knnnnnnk....',
    '...kkBBBBBBkk...',
    '..kBBWWWWWWBBk..',
    '..kBBWWRRWWBBk..',
    '..kBBkWWWWkBBk..',
    '..knkBBBBBBknk..',
    '...kkBBBBBBkk...',
    '....kBBkkBBk....',
    '....kBBkkBBk....',
    '...kdddkkdddk...',
    '...kkkk..kkkk...',
    '................',
  ]);

  sprites.demon = bakeGrid([
    'k..kk......kk..k',
    'kVkVVk....kVVkVk',
    'kVVkVVkkkkVVkVVk',
    '.kVVVVVVVVVVVVk.',
    '.kVVVRkVVkRVVVk.',
    '..kVVVVVVVVVVk..',
    'kkVVVVRRRRVVVVkk',
    'kVVkVVVVVVVVkVVk',
    'kVkVVVVVVVVVVkVk',
    '.kkVVVVVVVVVVkk.',
    '..kVVVVVVVVVVk..',
    '..kVVVk..kVVVk..',
    '..kVVVk..kVVVk..',
    '.krrrrk..krrrrk.',
    '.kkkkk....kkkkk.',
    '................',
  ]);

  sprites.enilno_pedestal = bakeGrid([
    '.......kk.......',
    '......kCCk......',
    '.....kCWWCk.....',
    '.....kCWWCk.....',
    '.....kCWWCk.....',
    '.....kCWWCk.....',
    '.....kCWWCk.....',
    '...kkYYYYYYkk...',
    '...kYYYYYYYYk...',
    '.....kkYYkk.....',
    '......kYYk......',
    '....kkSSSSkk....',
    '...kSSSSSSSSk...',
    '..kSSssssssSSk..',
    '..kkkkkkkkkkkk..',
    '................',
  ]);

  return sprites;
}
