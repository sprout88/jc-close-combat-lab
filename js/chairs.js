// 의자: 발로 차서 보내는 물건

/* 화분처럼 걸음과 총알을 막지만 체력이 하나라, 총알 한 발이면 부서집니다.
   앞에 있을 때(chairAhead) Q를 누르면 무엇을 쥐었든 의자를 찹니다. 찬 쪽으로 미끄러지다가 처음 닿은 적을 넘어뜨리고 부서집니다. 아무도 맞지 않으면 멈춘 자리에 남아 다시 찰 수 있습니다. */
const CHAIR = { r: 22, far: 430, time: 0.6, hit: 50, push: 90 };   // 총알이 맞는 반지름, 미끄러지는 거리와 시간, 적이 걸리는 거리, 미는 거리
const CHAIR_SPOTS = [[1080, 490], [1330, 1010], [810, 770], [1590, 740], [700, 250], [1700, 260], [720, 1290], [1690, 1280]];
const chairAt = ([x, y]) => ({ chair: true, x, y, size: 0.9, thick: CHAIR.r / HEAD_R, hp: 1, full: 1, turn: Math.random() * TAU, slide: null });
const footOn = (chair, at) => offLine(chair, fight.me, at) < LEG_R + CHAIR.r;   // 뻗은 다리가 의자에 닿는지
function chairAhead() {                       // 지금 차면 발이 닿는 의자
  const { me } = fight, toe = polar(me, me.angle, KICK.reach - 2);
  if (fight.lost || me.shield || holding()) return null;
  return standing().filter(o => o.chair && !o.slide && footOn(o, toe)).sort((a, b) => dist(me, a) - dist(me, b))[0] ?? null;
}
function shoveChair(chair, way) {
  chair.slide = { t: 0, way, from: vec(chair.x, chair.y), turn: chair.turn, spin: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random()) };
  sparkAt(chair, way + Math.PI, 6, COLOR.grey);
  sound.drag();
}
function runChairs(dt) {
  for (const o of standing()) {
    const s = o.slide;
    if (!s) continue;
    const p = Ease.quadOut(Math.min(1, (s.t += dt) / CHAIR.time)), at = polar(s.from, s.way, CHAIR.far * p), free = vec(at.x, at.y);
    fence(at, WALL + CHAIR.r);
    if (standing().some(b => b !== o && dist(b, at) < 58 && dist(b, at) < dist(b, o))) { o.slide = null; continue; }   // 화분이나 다른 의자에 걸리면 멈춥니다
    Object.assign(o, at, { turn: s.turn + s.spin * p });
    const foe = fight.foes.find(f => !inHands(f) && !f.fly && !f.down && dist(f, o) < CHAIR.hit);
    if (foe) { tripOver(foe, o, s.way); continue; }
    if (p >= 1 || dist(at, free) > 1) o.slide = null;   // 벽에 닿아도 멈춥니다
  }
}
function tripOver(foe, chair, way) {
  Object.assign(chair, { hp: 0, slide: null });
  jolt(foe, { open: 0, stun: foe.def.daze, push: polar(vec(0, 0), way, CHAIR.push), flung: true });
  topple(foe, way);
  sparkAt(chair, way, 16, COLOR.grey);
  sound.cracked();
  sound.counter();
}
function drawChair(o, near) {                 // 네모난 앉는 자리와 등받이. 찰 수 있으면 파래집니다
  const { turn } = o, box = (ahead, half, deep) => {   // 의자가 보는 쪽으로 ahead에서 deep까지, 옆으로 half씩
    const p = new Path2D();
    for (const [x, y] of [[ahead, -half], [deep, -half], [deep, half], [ahead, half]]) { const at = beside(o, turn, x, y); p.lineTo(at.x, at.y); }
    p.closePath();
    return p;
  };
  paint(ctx, box(-15, 17, 18), near ? COLOR.blue : COLOR.dead, 4);
  paint(ctx, box(-21, 19, -14), near ? COLOR.blue : COLOR.grey, 4);
}
function drawSplinters(o) {                   // 부서진 의자의 막대들
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLOR.dead;
  for (let i = 0; i < 7; i++) {
    const at = polar(o, o.turn + i * 2.4, 7 + i * 4), long = 13 - i, a = polar(at, o.turn + i * 1.7, long), b = polar(at, o.turn + i * 1.7 + Math.PI, long);
    ctx.lineWidth = i % 2 ? 4 : 7;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}
