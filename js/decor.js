// 배경 소품: 상자와 병. 싸움에는 아무 영향이 없고, 맞으면 부서집니다

/* 걸음도 총알도 막지 않고, 적도 피해 가지 않습니다. 나와 적의 총알, 휘두르거나 찌른 무기, 던진 무기가 지나가면 부서지고, 조각이 바닥에 남습니다. 맨주먹과 발에는 부서지지 않습니다.
   사람과 헷갈리지 않게 바닥처럼 옅은 회색이고, 모든 것의 아래에 그립니다. 판을 새로 시작하면 자리를 새로 뽑습니다. */
const DECOR = { crates: 16, bottles: 12, apart: 130, clear: 120, fly: 0.35 };   // 상자의 수, 병 무리의 수, 서로 떨어진 거리, 내가 서는 자리에서 떨어진 거리, 조각이 흩어지는 시간
let decor = [];
const anyOf = (a, b) => mix(a, b, Math.random());
function placeDecor() {
  decor = [];
  if (lab.on) return;                         // 모션 랩은 빈 방입니다
  const { w, h } = HALL, spots = [], edge = WALL + 40;
  for (let i = 0; i < 2000 && spots.length < DECOR.crates + DECOR.bottles; i++) {
    const p = vec(anyOf(edge, w - edge), anyOf(edge, h - edge));
    if (dist(p, fight.me) > DECOR.clear && spots.every(o => dist(o, p) > DECOR.apart)) spots.push(p);
  }
  spots.forEach((p, i) => {
    if (i < DECOR.crates) { decor.push({ ...p, crate: true, r: anyOf(15, 23), turn: anyOf(0, TAU), bits: null, age: 0 }); return; }
    const n = 2 + Math.floor(Math.random() * 3), turn = anyOf(0, TAU);   // 병은 두세 개씩 모여 있습니다
    for (let k = 0; k < n; k++) decor.push({ ...polar(p, turn + k * TAU / n, anyOf(12, 20)), crate: false, r: anyOf(7, 9), turn: 0, bits: null, age: 0 });
  });
}
function breakAlong(a, b, r = 3) {            // a에서 b까지 지나간 총알이나 날에 닿은 소품을 부숩니다
  for (const o of decor) if (!o.bits && offLine(o, a, b) < o.r + r) shatter(o, aimAt(a, b));
}
function shatter(o, way) {
  const n = o.crate ? 8 : 6;
  o.bits = Array.from({ length: n }, (_, i) => {
    const out = i * TAU / n + anyOf(-0.4, 0.4), to = polar(polar(o, out, anyOf(0.5, 1.5) * o.r), way, anyOf(0, 34));   // 사방으로 흩어지며 맞은 쪽으로 조금 밀립니다
    fence(to, WALL + 8);
    return { from: polar(o, out, o.r * 0.4), to, turn: anyOf(0, TAU), spin: anyOf(-5, 5), long: o.r * (o.crate ? anyOf(0.7, 1.4) : anyOf(0.5, 1)), wide: o.crate ? anyOf(4, 7) : 0 };
  });
  sparkAt(o, way, o.crate ? 7 : 5, COLOR.dead);
  o.crate ? sound.crate() : sound.glass();
}
/* 내 무기가 지나간 자리는 그려지는 자국(trailOf)과 같습니다. 한 걸음 사이를 잘게 나누어, 빠른 날이 건너뛰지 않습니다 */
function runDecor(dt) {
  if (!decor.length) return;
  for (const o of decor) if (o.bits && o.age < DECOR.fly) o.age += dt;
  const { me } = fight, n = 5;
  if (me.tool && !me.down) {
    const [pose, w, from, till] = me.duel?.kind === 'kote' ? [duelPose, me.duel, DUEL.kote.draw, DUEL.kote.hit] : trailOf(me) ?? [];
    if (pose && !me.pitch && w.t > from && w.t - dt < till) for (let i = 0; i <= n; i++) {
      const t = clamp(w.t - dt * (1 - i / n), from, till);
      breakAlong(...edgeOf(me, pose({ ...w, t }), 1));
    }
  }
  for (const foe of fight.foes) {
    const now = foe.act?.phase === 'out' && foe.def.tool && foe.type !== 'gun' ? weaponOf(foe) : null, was = foe.wake ?? now;
    foe.wake = now;
    if (now && !(now.short < 0.5)) for (let i = 1; i <= n; i++) breakAlong(lerp(was.a, now.a, i / n), lerp(was.b, now.b, i / n));
  }
}
function drawDecor() {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = COLOR.dead;
  ctx.lineWidth = 2;
  for (const o of decor) if (onScreen(o, -80)) o.bits ? drawBits(o) : o.crate ? drawCrate(o) : drawBottle(o);
  ctx.restore();
}
function drawCrate({ x, y, r, turn }) {       // 위에서 본 나무 상자: 테두리와 널빤지 줄
  const s = r * 0.9;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.beginPath();
  for (const k of [-1 / 3, 1 / 3]) { ctx.moveTo(-s, s * k); ctx.lineTo(s, s * k); }
  ctx.stroke();
  ctx.restore();
}
function drawBottle({ x, y, r }) {            // 위에서 본 병: 몸통과 마개
  ctx.stroke(disc(x, y, r));
  ctx.fill(disc(x, y, r * 0.4));
}
function drawBits({ crate, bits, age }) {     // 상자는 널빤지 조각, 병은 뾰족한 유리 조각
  const p = calm.matches ? 1 : Ease.cubicOut(Math.min(1, age / DECOR.fly));
  for (const { from, to, turn, spin, long, wide } of bits) {
    const at = lerp(from, to, p);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(turn + spin * p);
    if (crate) ctx.strokeRect(-long / 2, -wide / 2, long, wide);
    else { ctx.beginPath(); ctx.moveTo(-long / 2, long * 0.3); ctx.lineTo(long / 2, long * 0.1); ctx.lineTo(-long * 0.1, -long * 0.4); ctx.fill(); }
    ctx.restore();
  }
}
