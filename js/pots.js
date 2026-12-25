// 화분: 총알을 대신 맞아 주는 엄폐물

/* 걸어서 지나갈 수 없고 총알을 막습니다. 나와 적의 총알에 똑같습니다. 주먹과 냉병기와 던진 무기는 그 위로 지나갑니다.
   적은 화분을 피해 자리를 잡지 않습니다. 사거리에 들면 화분 너머로도 겨누고 쏩니다.
   한 발에 하나씩 깎여 POT.hp번을 버티고, 남은 만큼이 적의 체력처럼 가운데의 원으로 보입니다. 다 깎이면 깨져서 조각만 남고, 총알도 걸음도 막지 못합니다. */
const POT = { hp: 3, r: 25, leaf: '#8dbb7c', core: '#3f7a45', clay: '#8a5a44' };   // 버티는 수, 총알이 맞는 반지름, 잎과 남은 체력과 화분의 색
const POT_SPOTS = [[960, 610], [1440, 620], [940, 920], [1470, 900], [480, 380], [1920, 400], [500, 1130], [1900, 1110], [1200, 260], [1200, 1250]];
const potAt = ([x, y]) => ({ x, y, size: POT.r / HEAD_R, hp: POT.hp, full: POT.hp, turn: Math.random() * TAU });
const standing = () => fight.pots.filter(o => o.hp > 0);
function potIn(from, angle, far, r) {         // 총알이 far 안에서 처음 닿는 화분과 거기까지의 거리. 없으면 null
  let first = null;
  for (const pot of standing()) { const at = rayHit(from, angle, first?.far ?? far, r, pot, pot.size); if (at !== null) first = { pot, far: at }; }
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
function drawPot(o) {
  const leaves = new Path2D();
  for (let i = 0; i < 9; i++) { const way = o.turn + i * TAU / 9, at = polar(o, way, 25); leaves.moveTo(at.x + Math.cos(way) * 13, at.y + Math.sin(way) * 13); leaves.ellipse(at.x, at.y, 13, 7, way, 0, TAU); }
  paint(ctx, leaves, POT.leaf, 3);
  paint(ctx, disc(o.x, o.y, POT.r), POT.clay, 4);
  paint(ctx, disc(o.x, o.y, LIFE.r), POT.core, 0);
  drawLife(o, o, POT.core);
}
function drawShards(o) {                      // 쏟아진 흙과 깨진 조각과 잎. 바닥에 납작하게 남습니다
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 11; i++) {
    const way = o.turn + i * 2.4, at = polar(o, way, 6 + i * 3.1), size = 9 - i * 0.35, shard = new Path2D();
    if (i % 3 === 2) shard.ellipse(at.x, at.y, 11, 5, way, 0, TAU);
    else { for (const k of [0, 2.2, 4]) { const p = polar(at, way + k, size); shard.lineTo(p.x, p.y); } shard.closePath(); }
    paint(ctx, shard, i % 3 === 2 ? POT.leaf : POT.clay, 0);
  }
  ctx.restore();
}
