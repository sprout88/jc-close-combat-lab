// 무술: 동작 조절의 '무술'에서만 보는 맨손 제압 시험판. 특공무술처럼 짧게 끝내는 기술들입니다
/* 한 기술은 열쇠 자세(keys)를 차례로 잇습니다. 나는 처음 자리에서 오른쪽(+x)을 보고, 적은 d만큼 앞에서 나를 봅니다(각도 π).
   열쇠마다 t(초), e(그 열쇠까지 가는 트윈), me와 foe의 자세를 적습니다. 적지 않은 값은 앞 열쇠의 것을 그대로 씁니다.
   p 발의 자리[x, y], a 보는 각도, h 머리를 내민 정도[앞, 옆(+는 자기 오른쪽)], r과 l 오른손과 왼손.
   손은 [앞, 옆](자기 가슴에서), 'g'(막는 자리), { w: [x, y] }(바닥의 한 자리), { on: 'head' | 'chest' | 'r' | 'l', o: [x, y] }(상대의 그곳에 붙음) 가운데 하나입니다.
   fx는 그 열쇠에서 나는 것('hit' 맞음, 'swing' 휙, 'slip' 스침, 'slam' 바닥에 쿵), down은 거기서 적이 쓰러져 끝나는 것입니다 */
const PI = Math.PI;
const MARTIAL = [
  { name: '원투에 팔꿈치', d: 100, keys: [
    { t: 0.06, e: 'expoOut', fx: 'hit', me: { l: [80, -4], h: [14, 0] }, foe: { h: [-6, 4] } },
    { t: 0.16, e: 'expoOut', fx: 'hit', me: { l: 'g', r: [82, 4], h: [16, -2], p: [6, 0] }, foe: { h: [-14, -6], p: [104, 0] } },
    { t: 0.26, me: { r: [40, 6], p: [22, 0], h: [14, 0] } },
    { t: 0.34, e: 'expoOut', fx: 'hit', me: { r: [22, -20], a: -0.5, h: [24, -8], p: [32, 0] }, foe: { h: [-10, 18] } },
    { t: 0.72, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [120, 14], a: PI + 0.7, h: [-18, 22], r: [10, 40], l: [10, -40] } },
    { t: 1, me: { r: 'g', a: 0, h: [10, 0], p: [24, 0] } },
  ] },
  { name: '손바닥 턱치기에 밭다리', d: 100, keys: [
    { t: 0.08, e: 'expoOut', fx: 'hit', me: { r: [78, 2], p: [8, 0], h: [16, 0] }, foe: { h: [-18, 0], r: [20, 30], l: [20, -30] } },
    { t: 0.32, fx: 'slip', me: { p: [42, 24], a: -0.3, r: { on: 'head', o: [-4, 0] }, l: { on: 'r' } }, foe: { h: [-20, 0] } },
    { t: 0.58, e: 'cubicIn', fx: 'slam', down: true, me: { p: [62, 12], h: [22, 0] }, foe: { p: [134, 0], h: [-30, 0], r: [10, 44], l: [10, -44] } },
    { t: 0.9, me: { r: 'g', l: 'g', a: 0, h: [10, 0], p: [52, 8] } },
  ] },
  { name: '목 잡고 무릎', d: 100, keys: [
    { t: 0.15, fx: 'slip', me: { p: [30, 0], h: [18, 0], r: { on: 'head', o: [8, 10] }, l: { on: 'head', o: [8, -10] } } },
    { t: 0.3, me: { p: [24, 0], h: [6, 0] }, foe: { p: [88, 0], h: [24, 0], r: [26, 24], l: [26, -24] } },
    { t: 0.38, e: 'expoOut', fx: 'hit', me: { p: [30, 0] }, foe: { h: [12, 0] } },
    { t: 0.5, me: { p: [24, 0] }, foe: { h: [26, 0] } },
    { t: 0.58, e: 'expoOut', fx: 'hit', me: { p: [30, 0] }, foe: { h: [12, 0] } },
    { t: 0.92, e: 'cubicIn', fx: 'slam', down: true, me: { a: 0.5 }, foe: { p: [74, 44], a: PI - 1.2, h: [26, 0] } },
    { t: 1.2, me: { r: 'g', l: 'g', a: 0, h: [10, 0] } },
  ] },
  { name: '손목 잡아 팔 꺾어 엎기', d: 100, keys: [
    { t: 0.14, e: 'quadOut', fx: 'swing', me: { p: [4, -24], h: [8, -10], l: { on: 'r' } }, foe: { r: [62, 0], h: [16, 0] } },
    { t: 0.32, fx: 'slip', me: { p: [6, -42], a: 0.4, r: { on: 'r', o: [30, 18] } }, foe: { p: [64, -18], a: PI - 0.5, h: [26, -6], r: { w: [0, -62] } } },
    { t: 0.58, e: 'cubicIn', fx: 'slam', down: true, me: { p: [0, -36], h: [22, -6] }, foe: { p: [40, -52], a: PI - 0.9, h: [30, 0], r: { w: [-22, -84] } } },
    { t: 0.9, me: { r: 'g', l: 'g', a: 0, h: [10, 0] } },
  ] },
  { name: '뒤로 돌아 목 조르기', d: 100, keys: [
    { t: 0.18, fx: 'slip', me: { p: [52, 46], a: -0.7, h: [12, 0] }, foe: { a: PI - 0.3 } },
    { t: 0.36, me: { p: [128, 6], a: PI, r: { on: 'head', o: [-6, -12] }, l: { on: 'head', o: [6, 12] } } },
    { t: 0.62, me: { p: [138, 0], h: [4, 0] }, foe: { p: [108, 0], a: PI, h: [-22, 0], r: [30, 30], l: [30, -30] } },
    { t: 1.15, e: 'cubicIn', fx: 'slam', down: true, foe: { h: [-28, 0], r: [10, 34], l: [10, -34] } },
    { t: 1.4, me: { r: 'g', l: 'g', h: [10, 0] } },
  ] },
  { name: '흘려 막으며 치기', d: 100, keys: [
    { t: 0.12, e: 'quadOut', fx: 'swing', me: { l: [44, -16] }, foe: { r: [60, 0], h: [16, 0], p: [94, 0] } },
    { t: 0.18, e: 'expoOut', fx: 'hit', me: { l: { on: 'r', o: [0, 6] }, r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { r: { w: [26, -42] }, h: [-12, 4] } },
    { t: 0.32, e: 'expoOut', fx: 'hit', me: { l: [80, -2], r: 'g', h: [16, -2] }, foe: { h: [-20, -6], p: [110, 0], r: 'g' } },
    { t: 0.62, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [128, 0], h: [-28, 0], r: [10, 40], l: [10, -40] } },
    { t: 0.9, me: { l: 'g', h: [10, 0], p: [6, 0] } },
  ] },
  { name: '손날로 목 치기', d: 100, keys: [
    { t: 0.12, e: 'quadOut', me: { r: [10, 42], a: -0.3, h: [8, 4] } },
    { t: 0.2, e: 'expoOut', fx: 'hit', me: { r: { on: 'head', o: [-4, 10] }, a: 0.3, h: [16, -4], p: [12, 0] }, foe: { h: [0, 18] } },
    { t: 0.5, me: { r: [40, 10] }, foe: { p: [106, -20], a: PI + 0.8, h: [-6, 24], r: [20, 30] } },
    { t: 0.8, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [110, -38], h: [-10, 28] } },
    { t: 1.05, me: { r: 'g', a: 0, h: [10, 0] } },
  ] },
  { name: '멱살 잡고 박치기', d: 100, keys: [
    { t: 0.14, fx: 'slip', me: { p: [22, 0], h: [4, 0], r: { on: 'chest', o: [-6, 8] }, l: { on: 'chest', o: [-6, -8] } } },
    { t: 0.26, me: { h: [-4, 0] }, foe: { p: [80, 0], h: [18, 0] } },
    { t: 0.32, e: 'expoOut', fx: 'hit', me: { h: [28, 0] }, foe: { h: [-16, 0] } },
    { t: 0.6, me: { r: 'g', l: 'g', h: [10, 0] }, foe: { p: [108, 6], a: PI + 0.3, h: [-22, 0], r: [10, 36], l: [10, -36] } },
    { t: 0.86, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [120, 12], h: [-26, 0] } },
  ] },
  { name: '배 치고 뒷머리 내려치기', d: 100, keys: [
    { t: 0.1, e: 'expoOut', fx: 'hit', me: { r: [62, 6], p: [10, 0], h: [16, 0] }, foe: { h: [20, 0], r: [12, 6], l: [12, -6] } },
    { t: 0.3, me: { r: 'g', l: [22, -34] }, foe: { h: [26, 0], p: [96, 0] } },
    { t: 0.38, e: 'expoOut', fx: 'hit', me: { l: { on: 'head', o: [4, 0] }, h: [20, 0] }, foe: { h: [34, 0] } },
    { t: 0.62, e: 'cubicIn', fx: 'slam', down: true, me: { p: [-4, 0] }, foe: { p: [78, 0], h: [30, 0] } },
    { t: 0.9, me: { l: 'g', h: [10, 0] } },
  ] },
  { name: '두 손 귀치기에 무릎', d: 100, keys: [
    { t: 0.1, me: { r: [30, 44], l: [30, -44], h: [8, 0], p: [14, 0] } },
    { t: 0.18, e: 'expoOut', fx: 'hit', me: { r: { on: 'head', o: [0, 14] }, l: { on: 'head', o: [0, -14] } }, foe: { h: [-6, 0], r: [30, 22], l: [30, -22] } },
    { t: 0.3, me: { h: [6, 0] }, foe: { p: [90, 0], h: [24, 0] } },
    { t: 0.38, e: 'expoOut', fx: 'hit', me: { p: [22, 0] }, foe: { h: [10, 0] } },
    { t: 0.72, e: 'cubicIn', fx: 'slam', down: true, me: { r: 'g', l: 'g', h: [10, 0] }, foe: { p: [96, 28], a: PI - 1, h: [24, 0] } },
  ] },
];
function artFill(tech) {                      // 적지 않은 값을 앞 열쇠에서 가져와 열쇠마다 다 채웁니다
  let prev = { t: 0, me: { p: [0, 0], a: 0, h: [10, 0], r: 'g', l: 'g' }, foe: { p: [tech.d, 0], a: PI, h: [10, 0], r: 'g', l: 'g' } };
  return [prev, ...tech.keys.map(k => prev = { ...k, e: k.e ?? 'cubicInOut', me: { ...prev.me, ...k.me }, foe: { ...prev.foe, ...k.foe } })];
}
const artWorld = (s, [x, y]) => beside(s.o, s.a, x, y);
function startArt(tech, foe) {
  const { me } = fight;
  me.art = { tech, keys: artFill(tech), t: 0, foe, o: vec(me.x, me.y), a: me.angle, fired: 1 };
  Object.assign(foe, { art: me.art, act: null, stun: 0, open: 0, after: null, left: null, vx: 0, vy: 0 });
  Object.assign(me, { blow: null, queued: false, vx: 0, vy: 0 });
  artPlace(me.art);
}
function artOn(dt) {                          // moveMe가 부릅니다. 기술을 하는 동안 나와 그 적은 이것만 따릅니다
  const s = fight.me.art, { keys, foe } = s;
  s.t += dt;
  foe.flash = Math.max(0, (foe.flash ?? 0) - dt);
  while (s.fired < keys.length && keys[s.fired].t <= s.t) artFx(s, keys[s.fired++]);
  artPlace(s);
  if (s.t < keys.at(-1).t) return;
  fight.me.art = foe.art = null;
}
function artFx(s, k) {
  const { foe } = s;
  if (k.fx === 'hit') { foe.flash = 0.12; sparkAt(headOf(foe), aimAt(fight.me, foe), 7, COLOR.ink); sound.land(); }
  if (k.fx === 'swing') sound.swing();
  if (k.fx === 'slip') sound.slip();
  if (k.fx === 'slam') { sound.slam(); for (let i = 0; i < 10; i++) sparkAt(foe, i * TAU / 10, 2, COLOR.dead); }
  if (k.down && fight.foes.includes(foe)) drop(foe);
}
function artPlace(s) {                        // 지금 때의 두 사람의 발, 방향, 머리
  const { keys, t } = s, i = Math.max(0, keys.findLastIndex(k => k.t <= t)), k0 = keys[i], k1 = keys[Math.min(i + 1, keys.length - 1)];
  const u = k1 === k0 ? 1 : Ease[k1.e](span(t, k0.t, k1.t));
  s.pose = { k0, k1, u };
  for (const [o, who] of [[fight.me, 'me'], [s.foe, 'foe']]) {
    const A = k0[who], B = k1[who];
    Object.assign(o, artWorld(s, [mix(A.p[0], B.p[0], u), mix(A.p[1], B.p[1], u)]), { angle: s.a + mix(A.a, B.a, u), gait: 0 });
    o.lean = beside(vec(0, 0), o.angle, mix(A.h[0], B.h[0], u), mix(A.h[1], B.h[1], u));
  }
}
function artHands(o, deep = false) {          // handsOf가 부릅니다. 두 열쇠의 손을 지금 몸에서 구해 섞습니다
  const s = fight.me.art, { k0, k1, u } = s.pose, who = o === fight.me ? 'me' : 'foe', other = o === fight.me ? s.foe : fight.me, chest = chestOf(o);
  const place = (spec, side) => {
    if (!spec || spec === 'g') return beside(chest, o.angle, 32, side * 15);
    if (Array.isArray(spec)) return beside(chest, o.angle, spec[0], spec[1]);
    if (spec.w) return artWorld(s, spec.w);
    const off = spec.o ? beside(vec(0, 0), s.a, spec.o[0], spec.o[1]) : vec(0, 0);
    const at = spec.on === 'head' ? headOf(other) : spec.on === 'chest' || deep ? chestOf(other) : artHands(other, true)[spec.on === 'r' ? 1 : -1];
    return vec(at.x + off.x, at.y + off.y);
  };
  return { 1: lerp(place(k0[who].r, 1), place(k1[who].r, 1), u), [-1]: lerp(place(k0[who].l, -1), place(k1[who].l, -1), u) };
}
