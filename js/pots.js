// 화분: 총알을 대신 맞아 주는 엄폐물

/* 걸어서 지나갈 수 없고 총알을 막습니다. 나와 적의 총알에 똑같습니다. 주먹과 냉병기와 던진 무기는 그 위로 지나갑니다.
   적은 화분을 피해 자리를 잡지 않습니다. 사거리에 들면 화분 너머로도 겨누고 쏩니다.
   한 발에 하나씩 깎여 POT.hp번을 버티고, 맞을 때마다 잎이 두 장씩 떨어집니다. 다 깎이면 깨져서 조각만 남고, 총알도 걸음도 막지 못합니다. */
const POT = { hp: 3, r: 32, leaf: '#74ad63', clay: '#b0694a', soil: '#4a352b' };   // 버티는 수, 총알이 맞는 반지름, 잎과 화분과 흙의 색
const POT_SPOTS = [[960, 610], [1440, 620], [940, 920], [1470, 900], [480, 380], [1920, 400], [500, 1130], [1900, 1110], [1200, 260], [1200, 1250]];
// size는 걸을 때 떨어져 있는 거리를, thick은 총알이 맞는 굵기를 정합니다. 둘 다 사람의 몇 배인지입니다
const potAt = ([x, y]) => ({ x, y, size: 1.2, thick: POT.r / HEAD_R, hp: POT.hp, full: POT.hp, turn: Math.random() * TAU });
const standing = () => fight.pots.filter(o => o.hp > 0);
function potIn(from, angle, far, r) {         // 총알이 far 안에서 처음 닿는 화분과 거기까지의 거리. 없으면 null
  let first = null;
  for (const pot of standing()) { const at = rayHit(from, angle, first?.far ?? far, r, pot, pot.thick); if (at !== null) first = { pot, far: at }; }
  return first;
}
function chipPot(pot, angle) {
  const broke = --pot.hp <= 0;
  sparkAt(pot, angle, broke ? 22 : 8, POT.clay);
  sparkAt(pot, angle + Math.PI, broke ? 18 : 6, POT.leaf);
  sound.pot(broke);
}
function drawPots() {
  for (const o of fight.pots) o.hp > 0 ? drawPot(o) : drawShards(o);
}
/* 위에서 본 화분: 흙이 담긴 둥근 테 위로 잎이 뻗어 있습니다. 체력 하나가 마주 보는 잎 한 쌍이라, 맞을 때마다 두 장씩 떨어집니다. */
const LEAF = { long: 42, wide: 13 };          // 잎의 길이와 휘어진 정도
function leafAt(o, way) {                     // 끝이 뾰족한 잎
  const p = new Path2D(), tip = polar(o, way, LEAF.long), a = beside(o, way, LEAF.long * 0.5, LEAF.wide), b = beside(o, way, LEAF.long * 0.5, -LEAF.wide);
  p.moveTo(o.x, o.y);
  p.quadraticCurveTo(a.x, a.y, tip.x, tip.y);
  p.quadraticCurveTo(b.x, b.y, o.x, o.y);
  return p;
}
function drawPot(o) {
  const { hp, full, shown = hp, sore = 0 } = o;
  paint(ctx, disc(o.x, o.y, POT.r), POT.clay, 4);
  paint(ctx, disc(o.x, o.y, POT.r - 7), POT.soil, 0);
  for (let i = 0; i < Math.max(hp, shown); i++) {
    const lost = i >= hp;
    ctx.save();
    if (lost) ctx.globalAlpha = Math.min(1, sore / WOUND.fade);   // 방금 떨어진 잎은 적의 체력처럼 옅은 빨강으로 켜졌다가 사라집니다
    for (const side of [0, TAU / 2]) paint(ctx, leafAt(o, o.turn + side + i * TAU / 2 / full), lost ? LIFE.sore : POT.leaf, 2);
    ctx.restore();
  }
}
function drawShards(o) {                      // 쏟아진 흙과 깨진 조각과 잎. 바닥에 납작하게 남습니다
  ctx.save();
  ctx.globalAlpha = 0.6;
  paint(ctx, disc(o.x, o.y, 20), POT.soil, 0);
  for (let i = 0; i < 11; i++) {
    const way = o.turn + i * 2.4, at = polar(o, way, 12 + i * 2.6), size = 9 - i * 0.35, shard = new Path2D();
    if (i % 3 === 2) shard.ellipse(at.x, at.y, 11, 5, way, 0, TAU);
    else { for (const k of [0, 2.2, 4]) { const p = polar(at, way + k, size); shard.lineTo(p.x, p.y); } shard.closePath(); }
    paint(ctx, shard, i % 3 === 2 ? POT.leaf : POT.clay, 0);
  }
  ctx.restore();
}
