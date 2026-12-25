// 배경 소품: 상자와 병. 싸움에는 아무 영향이 없고, 맞으면 부서집니다

/* 걸음도 총알도 막지 않고, 적도 피해 가지 않습니다. 나와 적의 총알, 휘두르거나 찌른 무기, 던진 무기가 지나가면 부서지고, 조각이 바닥에 남습니다. 맨주먹과 발에는 부서지지 않습니다.
   무기나 시체처럼 속이 찬 종이 오림 그림이지만, 그보다 옅은 색(wood, plank)이고 모든 것의 아래에 그립니다. 그려진 널빤지와 유리가 그대로 조각이 되어 흩어집니다. 판을 새로 시작하면 자리를 새로 뽑습니다. */
const DECOR = { piles: 12, apart: 300, clear: 170, fly: 0.4 };   // 상자 더미의 수, 서로 떨어진 거리, 내가 서는 자리에서 떨어진 거리, 조각이 흩어지는 시간
let decor = [];
const anyOf = (a, b) => mix(a, b, Math.random());
function placeDecor() {                       // 상자 한두 개나 세 개가 붙어 있고, 그 옆에 병이 굴러다닙니다
  decor = [];
  if (lab.on) return;                         // 모션 랩은 빈 방입니다
  const { w, h } = HALL, spots = [], edge = WALL + 90;
  for (let i = 0; i < 2000 && spots.length < DECOR.piles; i++) {
    const p = vec(anyOf(edge, w - edge), anyOf(edge, h - edge));
    if (dist(p, fight.me) > DECOR.clear && spots.every(o => dist(o, p) > DECOR.apart)) spots.push(p);
  }
  spots.forEach((p, i) => pile(p, 1 + i % 3, Math.floor(Math.random() * 3)));
}
function pile(p, crates, bottles) {
  const turn = anyOf(0, TAU), big = anyOf(25, 30), small = anyOf(18, 22);
  const spots = [[0, 0, big], [big + small + 5, anyOf(-6, 6), small], [anyOf(-6, 6), big + small + 5, small]];
  for (const [ahead, aside, half] of spots.slice(0, crates)) decor.push({ ...beside(p, turn, ahead, aside), turn: turn + anyOf(-0.09, 0.09), r: half, crate: true, parts: planks(half), age: null });
  for (let i = 0; i < bottles; i++) decor.push({ ...polar(p, turn + Math.PI + anyOf(0.1, 0.7) + i * 0.8, big + anyOf(26, 36)), turn: anyOf(0, TAU), r: 12, crate: false, parts: GLASS.map(d => ({ x: 0, y: 0, shape: shapeOf(d) })), age: null });
}
const slab = (long, wide) => { const p = new Path2D(); p.rect(-long / 2, -wide / 2, long, wide); return p; };
function planks(half) {                       // 나란한 널빤지 네 장과, 그 위를 가로지르는 두 장. 자리는 상자의 가운데에서 잽니다
  const wide = half / 2;
  return [...[-1.5, -0.5, 0.5, 1.5].map(k => ({ x: 0, y: k * wide, shape: slab(half * 2, wide) })), ...[-1, 1].map(k => ({ x: k * half * 0.62, y: 0, over: true, shape: slab(half * 0.3, half * 2) }))];
}
// 누운 병. 끝이 오른쪽을 봅니다. GLASS는 깨진 조각이고, 모으면 병이 됩니다
const BOTTLE = shapeOf('M-19 -7Q-21 -7 -21 -5V5Q-21 7 -19 7H2Q8 7 11 3H20V-3H11Q8 -7 2 -7Z');
const GLASS = ['M-19 -7Q-21 -7 -21 -5V5L-15 1L-10 -7Z', 'M-21 5Q-21 7 -19 7H-6L-9 1L-15 1Z', 'M-10 -7H1L-3 0L-9 1L-15 1Z', 'M-6 7H2L5 0L-3 0L-9 1Z', 'M2 7Q8 7 11 3H20V-3H11Q8 -7 2 -7L5 0Z'];
function breakAlong(a, b, r = 3) {            // a에서 b까지 지나간 총알이나 날에 닿은 소품을 부숩니다
  for (const o of decor) if (o.age === null && offLine(o, a, b) < o.r + r) shatter(o, aimAt(a, b));
}
function shatter(o, way) {
  o.age = 0;
  for (const part of o.parts) {               // 사방으로 흩어지며 맞은 쪽으로 조금 밀립니다. 돌아간 상자 안에서 재므로 쪽도 돌려놓습니다
    const push = polar(polar(vec(0, 0), anyOf(0, TAU), anyOf(4, o.r * 0.9)), way - o.turn, anyOf(4, 34));
    Object.assign(part, { dx: push.x, dy: push.y, spin: anyOf(-1.6, 1.6) });
  }
  sparkAt(o, way, o.crate ? 7 : 5, COLOR.dead);
  o.crate ? sound.crate() : sound.glass();
}
/* 내 무기가 지나간 자리는 그려지는 자국(trailOf)과 같습니다. 한 걸음 사이를 잘게 나누어, 빠른 날이 건너뛰지 않습니다 */
function runDecor(dt) {
  if (!decor.length) return;
  for (const o of decor) if (o.age !== null && o.age < DECOR.fly) o.age += dt;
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
  for (const o of decor) if (onScreen(o, -80)) {
    const p = o.age === null ? 0 : calm.matches ? 1 : Ease.cubicOut(Math.min(1, o.age / DECOR.fly));
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.turn);
    if (!o.crate && !p) paint(ctx, BOTTLE, COLOR.plank, 0);
    else for (const { x, y, dx = 0, dy = 0, spin = 0, over, shape } of o.parts) {
      ctx.save();
      ctx.translate(x + dx * p, y + dy * p);
      ctx.rotate(spin * p);
      paint(ctx, shape, over || !o.crate ? COLOR.plank : COLOR.wood, 2.5);
      ctx.restore();
    }
    ctx.restore();
  }
}
