// 배경 소품: 상자, 병, 나무통, 쌀자루, 종이 더미. 싸움에는 아무 영향이 없고, 맞으면 부서집니다

/* 걸음도 총알도 막지 않고, 적도 피해 가지 않습니다. 나와 적의 총알, 휘두르거나 찌른 무기, 던진 무기가 지나가면 부서지고, 조각이 바닥에 남습니다. 맨주먹과 발에는 부서지지 않습니다.
   무기나 시체처럼 속이 찬 종이 오림 그림이지만, 사람들의 회색과 갈리게 벽과 같은 계열의 옅은 청록(wood, plank)이고 모든 것의 아래에 그립니다. 판을 새로 시작하면 자리를 새로 뽑습니다. */
const DECOR = { on: false, piles: 14, apart: 270, clear: 170 };   // 소품을 놓을지(지금은 꺼 두었습니다. true로 바꾸면 다시 나옵니다), 더미의 수, 서로 떨어진 거리, 내가 서는 자리에서 떨어진 거리
let decor = [];
const anyOf = (a, b) => mix(a, b, Math.random());
const some = (a, b) => Math.floor(anyOf(a, b + 1));   // a개에서 b개까지
function placeDecor() {
  decor = [];
  if (!DECOR.on || lab.on) return;                         // 동작 보기는 빈 방입니다
  const { w, h } = HALL, spots = [], edge = WALL + 90;
  for (let i = 0; i < 2000 && spots.length < DECOR.piles; i++) {
    const p = vec(anyOf(edge, w - edge), anyOf(edge, h - edge));
    if (dist(p, fight.me) > DECOR.clear && spots.every(o => dist(o, p) > DECOR.apart)) spots.push(p);
  }
  spots.forEach((p, i) => PILES[i % PILES.length](p));
}
const setDown = (kind, at, r, turn) => decor.push({ x: at.x, y: at.y, turn, r, kind, parts: KINDS[kind].make(r), age: null });
function cluster(kind, p, n, big, small, loose) {   // 큰 것 하나에 작은 것이 하나둘 붙어 있습니다. loose는 서로 돌아간 정도
  const turn = anyOf(0, TAU), far = big + small + 5;
  for (const [ahead, aside, r] of [[0, 0, big], [far, anyOf(-6, 6), small], [anyOf(-6, 6), far, small]].slice(0, n)) setDown(kind, beside(p, turn, ahead, aside), r, turn + anyOf(-loose, loose));
  return (kind, n, r) => { for (let i = 0; i < n; i++) setDown(kind, polar(p, turn + Math.PI + anyOf(0.1, 0.5) + i * 0.95, big + r + anyOf(12, 22)), r, anyOf(0, TAU)); };   // 그 반대쪽에 굴러다니는 것
}
const PILES = [
  p => cluster('crate', p, some(1, 3), anyOf(25, 30), anyOf(18, 22), 0.09)('bottle', some(1, 2), 12),
  p => cluster('barrel', p, some(1, 3), anyOf(29, 32), anyOf(25, 28), 3)('bottle', some(0, 1), 12),
  p => cluster('sack', p, some(2, 3), 25, 22, 0.5),
  p => cluster('crate', p, some(1, 2), anyOf(25, 30), anyOf(18, 22), 0.09)('paper', some(1, 2), 18),
];
/* 그림은 조각(part)을 쌓은 것이고, 부서지면 그 조각이 흩어집니다. x·y와 turn은 소품 안에서의 자리와 방향, plank는 짙은 쪽 색, late는 부서져야 나타나는 조각입니다.
   KINDS: make는 조각을 만들고, burst는 부서질 때 조각마다 옮겨 갈 거리(dx, dy)와 도는 각도(spin)를 정합니다. way는 소품 안에서 본 맞은 쪽, fly는 흩어지는 시간입니다 */
const slab = (long, wide) => { const p = new Path2D(); p.rect(-long / 2, -wide / 2, long, wide); return p; };
const flung = (way, r) => { const { x, y } = polar(polar(vec(0, 0), anyOf(0, TAU), anyOf(4, r * 0.9)), way, anyOf(4, 34)); return { dx: x, dy: y, spin: anyOf(-1.6, 1.6) }; };   // 사방으로 흩어지며 맞은 쪽으로 조금 밀림
const lidBoard = (r, from, till) => {            // 반지름 r인 원을 from에서 till까지 가로로 자른 띠
  const a = Math.asin(from / r), b = Math.asin(till / r), p = new Path2D();
  p.arc(0, 0, r, a, b);
  p.arc(0, 0, r, Math.PI - b, Math.PI - a);
  p.closePath();
  return p;
};
const hoop = (r, thick) => { const p = new Path2D(); p.arc(0, 0, r, 0, TAU); p.closePath(); p.moveTo(r - thick, 0); p.arc(0, 0, r - thick, TAU, 0, true); p.closePath(); return p; };
// 누운 병. 끝이 오른쪽을 봅니다. GLASS는 깨진 조각이고, 모으면 병이 됩니다
const BOTTLE = shapeOf('M-19 -7Q-21 -7 -21 -5V5Q-21 7 -19 7H2Q8 7 11 3H20V-3H11Q8 -7 2 -7Z');
const GLASS = ['M-19 -7Q-21 -7 -21 -5V5L-15 1L-10 -7Z', 'M-21 5Q-21 7 -19 7H-6L-9 1L-15 1Z', 'M-10 -7H1L-3 0L-9 1L-15 1Z', 'M-6 7H2L5 0L-3 0L-9 1Z', 'M2 7Q8 7 11 3H20V-3H11Q8 -7 2 -7L5 0Z'];
// 주둥이를 묶은 자루. 주둥이가 오른쪽에 있습니다
const SACK = shapeOf('M-27 -15Q-31 -20 -24 -20Q-4 -25 14 -18Q22 -14 25 -5L36 -11Q33 0 36 11L25 5Q22 14 14 18Q-4 25 -24 20Q-31 20 -27 15Q-31 0 -27 -15Z');
const SACK_TIE = shapeOf('M23 -7H28V7H23Z'), SACK_TEAR = shapeOf('M-15 -3L-6 -6L-1 -2L9 -4L3 3L-4 1L-9 5Z');
const KINDS = {
  crate: {                                    // 나란한 널빤지 네 장과, 그 위를 가로지르는 두 장
    fly: 0.4, burst: (o, way) => flung(way, o.r),
    make: r => [...[-1.5, -0.5, 0.5, 1.5].map(k => ({ y: k * r / 2, shape: slab(r * 2, r / 2) })), ...[-1, 1].map(k => ({ x: k * r * 0.62, plank: true, shape: slab(r * 0.3, r * 2) }))],
  },
  bottle: {
    fly: 0.4, burst: (o, way) => flung(way, o.r),
    make: () => [{ whole: true, plank: true, shape: BOTTLE }, ...GLASS.map(d => ({ late: true, plank: true, shape: shapeOf(d) }))],
  },
  barrel: {                                   // 세워 둔 통. 부서지면 옆의 널이 꽃잎처럼 벌어지고, 테 하나가 굴러 나갑니다
    fly: 0.5,
    burst: (o, way, part) => part.turn !== undefined ? { dx: Math.cos(part.turn) * o.r * anyOf(0.95, 1.25), dy: Math.sin(part.turn) * o.r * anyOf(0.95, 1.25), spin: anyOf(-0.25, 0.25) }
      : part.plank ? { dx: Math.cos(way) * o.r * 2.1, dy: Math.sin(way) * o.r * 2.1, spin: 2 } : flung(way, o.r * 0.6),
    make: r => [...Array.from({ length: 9 }, (_, i) => ({ late: true, turn: i * TAU / 9, shape: slab(r * 1.15, r * 0.42) })), { plank: true, shape: hoop(r, 5) }, ...[-1, -0.5, 0, 0.5].map(k => ({ shape: lidBoard(r - 6, k * (r - 6), (k + 0.5) * (r - 6)) }))],
  },
  sack: {                                     // 자루는 그 자리에 있고, 터진 쪽으로 알갱이가 부채꼴로 쏟아집니다
    fly: 0.55,
    burst: (o, way, part) => { if (!part.grain) return {}; const { x, y } = polar(vec(0, 0), way + (Math.random() + Math.random() - 1) * 0.75, 8 + 74 * Math.random() ** 0.7); return { dx: x, dy: y, spin: anyOf(-3, 3) }; },
    make: r => [{ shape: SACK }, { plank: true, shape: SACK_TIE }, { late: true, plank: true, shape: SACK_TEAR }, ...Array.from({ length: 34 }, () => ({ late: true, grain: true, plank: Math.random() < 0.6, shape: grain(anyOf(2.2, 3.4)) }))],
  },
  paper: {                                    // 여러 장이 멀리 날려 천천히 내려앉습니다. sway는 흔들리며 내려오는 폭
    fly: 1.1,
    burst: (o, way) => { const { x, y } = polar(polar(vec(0, 0), anyOf(0, TAU), anyOf(10, 55)), way, anyOf(5, 60)); return { dx: x, dy: y, spin: anyOf(-2.6, 2.6), sway: anyOf(-14, 14) }; },
    make: () => Array.from({ length: 7 }, (_, i) => ({ x: anyOf(-2, 2), y: anyOf(-2, 2), turn: anyOf(-0.22, 0.22), plank: i % 2 === 0 && i < 6, shape: slab(26, 34), lines: true })),
  },
};
const grain = r => { const p = new Path2D(); p.ellipse(0, 0, r, r * 0.6, 0, 0, TAU); return p; };
const LINES = shapeOf('M-8 -10H8V-8H-8ZM-8 -4H8V-2H-8ZM-8 2H8V4H-8ZM-8 8H2V10H-8Z');   // 종이에 적힌 글
function breakAlong(a, b, r = 3) {            // a에서 b까지 지나간 총알이나 날에 닿은 소품을 부숩니다
  for (const o of decor) if (o.age === null && offLine(o, a, b) < o.r + r) shatter(o, aimAt(a, b));
}
function shatter(o, way) {
  o.age = 0;
  for (const part of o.parts) Object.assign(part, KINDS[o.kind].burst(o, way - o.turn, part));   // 돌아간 소품 안에서 재므로 맞은 쪽도 돌려놓습니다
  sparkAt(o, way, 6, COLOR.plank);
  sound[o.kind]();
}
/* 내 무기가 지나간 자리는 그려지는 자국(trailOf)과 같습니다. 한 걸음 사이를 잘게 나누어, 빠른 날이 건너뛰지 않습니다 */
function runDecor(dt) {
  if (!decor.length) return;
  for (const o of decor) if (o.age !== null && o.age < KINDS[o.kind].fly) o.age += dt;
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
  for (const { x, y, turn, kind, parts, age } of decor) if (onScreen({ x, y }, -170)) {
    const t = age === null ? 0 : calm.matches ? 1 : Math.min(1, age / KINDS[kind].fly), p = Ease.cubicOut(t);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    for (const o of parts) {
      if (age === null ? o.late : o.whole) continue;
      const sway = (o.sway ?? 0) * Math.sin(t * TAU * 1.5) * (1 - t);
      ctx.save();
      ctx.translate((o.x ?? 0) + (o.dx ?? 0) * p + sway, (o.y ?? 0) + (o.dy ?? 0) * p);
      ctx.rotate((o.turn ?? 0) + (o.spin ?? 0) * p);
      paint(ctx, o.shape, o.plank ? COLOR.plank : COLOR.wood, o.grain ? 0 : 2.5);
      if (o.lines) paint(ctx, LINES, COLOR.white, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
