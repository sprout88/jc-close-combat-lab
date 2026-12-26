// 무술: 동작 조절의 '무술'에서만 보는 맨손 제압 시험판. 특공무술처럼 짧게 끝내는 기술들입니다
/* 한 기술은 열쇠 자세(keys)를 차례로 잇습니다. 나는 처음 자리에서 오른쪽(+x)을 보고, 적은 d만큼 앞에서 나를 봅니다(각도 π).
   열쇠마다 t(초), e(그 열쇠까지 가는 트윈), me와 foe의 자세를 적습니다. 적지 않은 값은 앞 열쇠의 것을 그대로 씁니다.
   p 발의 자리[x, y], a 보는 각도, h 머리를 내민 정도[앞, 옆(+는 자기 오른쪽)], r과 l 오른손과 왼손.
   손은 [앞, 옆](자기 가슴에서), 'g'(막는 자리), { w: [x, y] }(바닥의 한 자리), { on: 'head' | 'chest' | 'r' | 'l', o: [x, y] }(상대의 그곳에 붙음) 가운데 하나입니다.
   still이면 적은 처음 자세 그대로 서 있고 쓰러지지 않습니다(foe와 down을 쓰지 않고, 맞으면 깜빡이기만 합니다). 동작 조절에는 두 가지가 짝으로 나옵니다.
   slow는 시간을 몇 배로 늘려 느리게 하는 것입니다(빠르기가 멋의 얼마인지 견주어 보려고). ease를 주면 모든 구간의 트윈을 그것 하나로 바꿉니다.
   n은 그 구간의 이름(동작 실험실의 트윈 칸에 나옵니다), go는 그 구간이 시작될 때 나는 소리('swing' 휙)입니다. 주먹이 출발할 때 휙 하고, 닿을 때 fx로 퍽 합니다.
   fx는 그 열쇠에서 나는 것('hit' 맞음, 'swing' 휙, 'slip' 스침, 'slam' 바닥에 쿵), down은 거기서 적이 쓰러져 끝나는 것입니다 */
const PI = Math.PI;
const MARTIAL = [
  { name: '원투에 팔꿈치', d: 100, keys: [   // 주먹마다 뒤로 확실히 빼는 준비를 두고, 팔꿈치는 등 뒤까지 쭉 뺐다가 꽂습니다
    { n: '잽 준비 (주먹 빼기)', t: 0.25, e: 'cubicOut', me: { l: [-2, -26], h: [4, -2], a: 0.15 } },
    { n: '잽', t: 0.3, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [80, -4], h: [14, 0], a: -0.05 }, foe: { h: [-6, 4] } },
    { n: '크로스 준비 (몸 틀기)', t: 0.55, e: 'cubicOut', me: { l: 'g', r: [-2, 28], a: -0.3, h: [6, 3] }, foe: { h: [-2, 2] } },
    { n: '크로스', t: 0.6, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [82, 4], a: 0.15, h: [16, -2], p: [6, 0] }, foe: { h: [-14, -6], p: [104, 0] } },
    { n: '팔꿈치 준비 (등 뒤로)', t: 0.85, e: 'cubicOut', me: { r: [-16, 36], a: 0.55, p: [18, 0], h: [6, 5] } },
    { n: '팔꿈치', t: 0.91, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [22, -20], a: -0.5, h: [24, -8], p: [32, 0] }, foe: { h: [-10, 18] } },
    { n: '적 쓰러짐', t: 1.29, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [120, 14], a: PI + 0.7, h: [-18, 22], r: [10, 40], l: [10, -40] } },
    { n: '자세 거두기', t: 1.57, me: { r: 'g', a: 0, h: [10, 0], p: [24, 0] } },
  ] },
  { name: '손목 잡아 팔 꺾어 엎기', d: 100, keys: [
    { n: '적 주먹 비켜 손목 잡기', t: 0.14, e: 'quadOut', fx: 'swing', me: { p: [4, -24], h: [8, -10], l: { on: 'r' } }, foe: { r: [62, 0], h: [16, 0] } },
    { n: '끌어당겨 팔꿈치 누르기', t: 0.32, fx: 'slip', me: { p: [6, -42], a: 0.4, r: { on: 'r', o: [30, 18] } }, foe: { p: [64, -18], a: PI - 0.5, h: [26, -6], r: { w: [0, -62] } } },
    { n: '엎어뜨리기', t: 0.58, e: 'cubicIn', fx: 'slam', down: true, me: { p: [0, -36], h: [22, -6] }, foe: { p: [40, -52], a: PI - 0.9, h: [30, 0], r: { w: [-22, -84] } } },
    { n: '자세 거두기', t: 0.9, me: { r: 'g', l: 'g', a: 0, h: [10, 0] } },
  ] },
  { name: '뒤로 돌아 목 조르기', d: 100, keys: [
    { n: '옆으로 돌아 들어가기', t: 0.18, fx: 'slip', me: { p: [52, 46], a: -0.7, h: [12, 0] }, foe: { a: PI - 0.3 } },
    { n: '등 뒤에서 목 감기', t: 0.36, me: { p: [128, 6], a: PI, r: { on: 'head', o: [-6, -12] }, l: { on: 'head', o: [6, 12] } } },
    { n: '뒤로 젖혀 조르기', t: 0.62, me: { p: [138, 0], h: [4, 0] }, foe: { p: [108, 0], a: PI, h: [-22, 0], r: [30, 30], l: [30, -30] } },
    { n: '주저앉히기', t: 1.15, e: 'cubicIn', fx: 'slam', down: true, foe: { h: [-28, 0], r: [10, 34], l: [10, -34] } },
    { n: '자세 거두기', t: 1.4, me: { r: 'g', l: 'g', h: [10, 0] } },
  ] },
  { name: '흘려 막으며 치기', d: 100, keys: [
    { n: '적 주먹 맞이하기', t: 0.12, e: 'quadOut', fx: 'swing', me: { l: [44, -16] }, foe: { r: [60, 0], h: [16, 0], p: [94, 0] } },
    { n: '흘리며 오른손 치기', t: 0.18, e: 'expoOut', fx: 'hit', me: { l: { on: 'r', o: [0, 6] }, r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { r: { w: [26, -42] }, h: [-12, 4] } },
    { n: '왼손 치기', t: 0.32, e: 'expoOut', fx: 'hit', me: { l: [80, -2], r: 'g', h: [16, -2] }, foe: { h: [-20, -6], p: [110, 0], r: 'g' } },
    { n: '적 쓰러짐', t: 0.62, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [128, 0], h: [-28, 0], r: [10, 40], l: [10, -40] } },
    { n: '자세 거두기', t: 0.9, me: { l: 'g', h: [10, 0], p: [6, 0] } },
  ] },
  { name: '손날로 목 치기', d: 100, keys: [
    { n: '손날 준비 (바깥으로)', t: 0.25, e: 'quadOut', me: { r: [10, 42], a: -0.3, h: [8, 4] } },
    { n: '손날로 목 치기', t: 0.33, e: 'expoOut', fx: 'hit', me: { r: { on: 'head', o: [-4, 10] }, a: 0.3, h: [16, -4], p: [12, 0] }, foe: { h: [0, 18] } },
    { n: '적 비틀거림', t: 0.63, me: { r: [40, 10] }, foe: { p: [106, -20], a: PI + 0.8, h: [-6, 24], r: [20, 30] } },
    { n: '적 쓰러짐', t: 0.93, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [110, -38], h: [-10, 28] } },
    { n: '자세 거두기', t: 1.18, me: { r: 'g', a: 0, h: [10, 0] } },
  ] },
  { name: '배 치고 뒷머리 내려치기', d: 100, keys: [   // 두 번 모두 길게 준비하고 0.05초에 꽂습니다
    { n: '배 치기 준비 (허리로)', t: 0.25, e: 'cubicOut', me: { r: [8, 24], p: [-4, 0], h: [6, 3], a: -0.25 } },
    { n: '배 치기', t: 0.3, e: 'expoOut', fx: 'hit', me: { r: [64, 6], p: [12, 0], h: [18, 0], a: 0.1 }, foe: { h: [22, 0], p: [104, 0], r: [14, 6], l: [14, -6] } },
    { n: '내려치기 준비 (바깥 뒤로)', t: 0.55, e: 'cubicOut', me: { r: 'g', l: [-6, -48], a: 0.35, h: [10, -4], p: [8, 0] }, foe: { h: [26, 0] } },
    { n: '뒷머리 내려치기', t: 0.6, e: 'expoOut', fx: 'hit', me: { l: { on: 'head', o: [4, 0] }, a: -0.15, h: [22, 0] }, foe: { h: [38, 0] } },
    { n: '적 엎어짐', t: 0.83, e: 'cubicIn', fx: 'slam', down: true, me: { p: [2, 0] }, foe: { p: [80, 0], h: [32, 0] } },
    { n: '자세 거두기', t: 1.08, me: { l: 'g', a: 0, h: [10, 0] } },
  ] },
];
for (const m of MARTIAL) for (const k of m.keys) k.e ??= 'cubicInOut';
/* 흘려 막고 치기의 박자 시험: 적의 주먹이 오면 왼손으로 맞이하고, A초 동안 바깥으로 흘린 뒤, B초 동안 오른손으로 얼굴을 칩니다.
   A와 B를 합친 시간(PARRY_AB)은 같게 두고 나누는 몫만 바꿉니다. 곡선은 모두 리니어라, 박자의 몫만으로 빨라 보이는지 봅니다. 적은 쓰러지지 않습니다 */
const PARRY_AB = 0.45;
function parryRatio(a, b) {
  const A = PARRY_AB * a / (a + b), B = PARRY_AB * b / (a + b), meet = 0.15;
  return { name: `흘려 막고 치기 ${a}:${b}`, d: 100, keys: [
    { n: '적 주먹 맞이하기 (A 전)', t: meet, e: 'line', fx: 'swing', me: { l: { on: 'r', o: [0, 6] } }, foe: { r: [60, 0], h: [16, 0], p: [94, 0] } },
    { n: '흘리기 (A)', t: meet + A, e: 'line', fx: 'slip', foe: { r: { w: [26, -42] } } },
    { n: '오른손 치기 (B)', t: meet + A + B, e: 'line', fx: 'hit', me: { r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { h: [-14, 4] } },
    { n: '자세 거두기', t: meet + A + B + 0.35, e: 'line', me: { r: 'g', l: 'g', p: [0, 0], h: [10, 0] }, foe: { r: 'g', h: [10, 0], p: [100, 0] } },
  ] };
}   // 트윈을 적지 않은 구간은 cubicInOut입니다. 동작 조절에서 고칩니다
function artFill(tech, still, slow = 1, ease = null) {                      // 적지 않은 값을 앞 열쇠에서 가져와 열쇠마다 다 채웁니다
  let prev = { t: 0, me: { p: [0, 0], a: 0, h: [10, 0], r: 'g', l: 'g' }, foe: { p: [tech.d, 0], a: PI, h: [10, 0], r: 'g', l: 'g' } };
  return [prev, ...tech.keys.map(k => prev = { ...k, t: k.t * slow, e: ease ?? k.e, me: { ...prev.me, ...k.me }, foe: still ? prev.foe : { ...prev.foe, ...k.foe } })];
}
const artWorld = (s, [x, y]) => beside(s.o, s.a, x, y);
function startArt(tech, foe, still = false, slow = 1, ease = null) {
  const { me } = fight;
  me.art = { tech, still, keys: artFill(tech, still, slow, ease), t: 0, foe, o: vec(me.x, me.y), a: me.angle, fired: 1 };
  Object.assign(foe, { art: me.art, act: null, stun: 0, open: 0, after: null, left: null, vx: 0, vy: 0 });
  Object.assign(me, { blow: null, queued: false, vx: 0, vy: 0 });
  artGo(me.art.keys[1]);
  artPlace(me.art);
}
function artGo(k) { if (k?.go === 'swing') sound.swing(); }   // 구간이 시작될 때의 소리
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
  if (k.fx === 'slam' && !s.still) { sound.slam(); for (let i = 0; i < 10; i++) sparkAt(foe, i * TAU / 10, 2, COLOR.dead); }
  artGo(s.keys[s.keys.indexOf(k) + 1]);
  if (k.down && !s.still && fight.foes.includes(foe)) drop(foe);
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
