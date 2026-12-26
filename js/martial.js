// 무술: 동작 조절의 '무술'에서만 보는 맨손 제압 시험판. 특공무술처럼 짧게 끝내는 기술들입니다
/* 한 기술은 열쇠 자세(keys)를 차례로 잇습니다. 나는 처음 자리에서 오른쪽(+x)을 보고, 적은 d만큼 앞에서 나를 봅니다(각도 π).
   열쇠마다 t(초), e(그 열쇠까지 가는 트윈), me와 foe의 자세를 적습니다. 적지 않은 값은 앞 열쇠의 것을 그대로 씁니다.
   p 발의 자리[x, y], a 보는 각도, h 머리를 내민 정도[앞, 옆(+는 자기 오른쪽)], r과 l 오른손과 왼손.
   손은 [앞, 옆](자기 가슴에서), 'g'(막는 자리), { w: [x, y] }(바닥의 한 자리), { on: 'head' | 'chest' | 'r' | 'l', o: [x, y] }(상대의 그곳에 붙음) 가운데 하나입니다.
   still이면 적은 처음 자세 그대로 서 있고 쓰러지지 않습니다(foe와 down을 쓰지 않고, 맞으면 깜빡이기만 합니다). 동작 조절에는 두 가지가 짝으로 나옵니다.
   slow는 시간을 몇 배로 늘려 느리게 하는 것입니다(빠르기가 멋의 얼마인지 견주어 보려고). ease를 주면 모든 구간의 트윈을 그것 하나로 바꿉니다.
   kind는 동작 실험실에서 들어갈 묶음('잡기')입니다. 타격과 연타는 아래의 STRIKES와 artCombo로 만듭니다. n은 그 구간의 이름(동작 실험실의 트윈 칸에 나옵니다), go는 그 구간이 시작될 때 나는 소리('swing' 휙)입니다. 주먹이 출발할 때 휙 하고, 닿을 때 fx로 퍽 합니다.
   fx는 그 열쇠에서 나는 것('hit' 맞음, 'swing' 휙, 'slip' 스침, 'slam' 바닥에 쿵), down은 거기서 적이 쓰러져 끝나는 것입니다 */
const PI = Math.PI;
const MARTIAL = [
  { name: '뒤로 돌아 목 조르기', kind: '잡기', d: 100, keys: [
    { n: '옆으로 돌아 들어가기', t: 0.18, fx: 'slip', me: { p: [52, 46], a: -0.7, h: [12, 0] }, foe: { a: PI - 0.3 } },
    { n: '등 뒤에서 목 감기', t: 0.36, me: { p: [128, 6], a: PI, r: { on: 'head', o: [-6, -12] }, l: { on: 'head', o: [6, 12] } } },
    { n: '뒤로 젖혀 조르기', t: 0.62, me: { p: [138, 0], h: [4, 0] }, foe: { p: [108, 0], a: PI, h: [-22, 0], r: [30, 30], l: [30, -30] } },
    { n: '주저앉히기', t: 1.15, e: 'cubicIn', fx: 'slam', down: true, foe: { h: [-28, 0], r: [10, 34], l: [10, -34] } },
    { n: '자세 거두기', t: 1.4, me: { r: 'g', l: 'g', h: [10, 0] } },
  ] },
];
/* 타격 하나씩. 연타는 이것을 셋 골라 잇습니다(artCombo). 한 타격은 [준비, 꽂기] 두 구간이고, dt는 그 구간의 시간입니다.
   p는 그 타격을 시작할 때의 자리에서 얼마나 나가는지입니다(나는 앞으로, 적은 뒤로 +). step과 push는 그 타격 뒤에 나와 적의 자리가 옮겨 가는 만큼,
   fall은 이 타격으로 끝날 때 적이 쓰러지는 자세(p는 마지막 자리에서 더 밀리는 만큼)입니다. 준비할 때는 늘 두 사람의 손을 정해, 앞 타격의 손이 남지 않게 합니다 */
const STRIKES = {
  '잽': { step: 0, push: 0, fall: { p: [24, 0], h: [-28, 0] }, keys: [
    { n: '잽 준비 (주먹 빼기)', dt: 0.2, e: 'cubicOut', me: { l: [-2, -26], r: 'g', h: [4, -2], a: 0.15, p: [0, 0] }, foe: { h: [6, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '잽', dt: 0.05, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [80, -4], h: [14, 0], a: -0.05 }, foe: { h: [-6, 4] } },
  ] },
  '크로스': { step: 6, push: 4, fall: { p: [24, 4], h: [-30, 0] }, keys: [
    { n: '크로스 준비 (몸 틀기)', dt: 0.2, e: 'cubicOut', me: { l: 'g', r: [-2, 28], a: -0.3, h: [6, 3], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '크로스', dt: 0.05, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [82, 4], a: 0.15, h: [16, -2], p: [6, 0] }, foe: { h: [-14, -6], p: [4, 0] } },
  ] },
  '팔꿈치': { step: 12, push: 0, fall: { p: [16, 14], a: PI + 0.7, h: [-18, 22] }, keys: [
    { n: '팔꿈치 준비 (등 뒤로)', dt: 0.2, e: 'cubicOut', me: { l: 'g', r: [-16, 36], a: 0.55, p: [18, 0], h: [6, 5] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '팔꿈치', dt: 0.06, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [22, -20], a: -0.5, h: [24, -8], p: [32, 0] }, foe: { h: [-10, 18] } },
  ] },
  '흘리며 치기': { step: 6, push: 0, fall: { p: [28, 0], h: [-28, 0] }, keys: [   // 적의 주먹을 왼손으로 맞이했다가, 흘리는 그 순간 오른손으로 얼굴을 칩니다
    { n: '적 주먹 맞이하기', dt: 0.2, e: 'quadOut', fx: 'swing', me: { l: [44, -16], r: 'g', a: 0, h: [8, 0], p: [0, 0] }, foe: { r: [60, 0], l: 'g', h: [16, 0], p: [-6, 0] } },
    { n: '흘리며 오른손 치기', dt: 0.06, e: 'expoOut', fx: 'hit', me: { l: { on: 'r', o: [0, 6] }, r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { r: [40, 34], h: [-12, 4], p: [0, 0] } },
  ] },
};
function artCombo(names, finish) {            // 고른 타격들을 이은 각본. finish면 끝에 적이 쓰러집니다(게임에서는 죽었을 때만). 아니면 자세만 거둡니다
  const keys = [], at = x => Math.round(x * 1000) / 1000, D = 100;
  let t = 0, bx = 0, fx = D;
  for (const name of names) {
    const s = STRIKES[name];
    if (!s) continue;
    s.keys.forEach((k, j) => {
      t += k.dt;
      const me = k.me && { ...k.me, ...(k.me.p && { p: [bx + k.me.p[0], k.me.p[1]] }) }, foe = k.foe && { ...k.foe, ...(k.foe.p && { p: [fx + k.foe.p[0], k.foe.p[1]] }) };
      keys.push({ ...k, t: at(t), me, foe, src: `strike.${name}.keys.${j}` });
    });
    bx += s.step;
    fx += s.push;
  }
  const last = STRIKES[names.at(-1)];
  if (finish && last) { const { p = [0, 0], ...rest } = last.fall; keys.push({ n: '적 쓰러짐', t: at(t += 0.38), e: 'cubicIn', fx: 'slam', down: true, foe: { r: [10, 40], l: [10, -40], ...rest, p: [fx + p[0], p[1]] } }); }
  keys.push({ n: '자세 거두기', t: at(t += 0.28), e: 'cubicInOut', me: { r: 'g', l: 'g', a: 0, h: [10, 0] }, ...(!finish && { foe: { r: 'g', l: 'g', h: [10, 0] } }) });
  return { name: names.join(', '), d: D, keys };
}
for (const m of MARTIAL) for (const k of m.keys) k.e ??= 'cubicInOut';   // 트윈을 적지 않은 구간은 cubicInOut입니다. 동작 실험실에서 고칩니다
function artFill(tech, still, slow = 1, ease = null, from = 0) {   // from은 처음에 내가 서 있던 앞뒤 자리. 0이 아니면 첫 구간 동안 제자리(0)로 파고듭니다                      // 적지 않은 값을 앞 열쇠에서 가져와 열쇠마다 다 채웁니다
  let prev = { t: 0, me: { p: [from, 0], a: 0, h: [10, 0], r: 'g', l: 'g' }, foe: { p: [tech.d, 0], a: PI, h: [10, 0], r: 'g', l: 'g' } };
  return [prev, ...tech.keys.map((k, i) => prev = { ...k, t: k.t * slow, e: ease ?? k.e, me: { ...prev.me, ...(from && !i && { p: [0, 0] }), ...k.me }, foe: still ? prev.foe : { ...prev.foe, ...k.foe } })];
}
const artWorld = (s, [x, y]) => beside(s.o, s.a, x, y);
function startArt(tech, foe, still = false, slow = 1, ease = null, game = false) {   // game이면 실제 게임: 적이 선 자리를 그대로 쓰고, 맞을 때마다 하나씩 깎이며, 죽어야 쓰러집니다
  const { me } = fight, a = game ? aimAt(me, foe) : me.angle, o = game ? polar(foe, a, -tech.d) : vec(me.x, me.y), from = game ? tech.d - dist(me, foe) : 0;
  if (game) fumble(foe);                      // 무기를 줍던 적은 놓칩니다
  me.art = { tech, still, game, keys: artFill(tech, still, slow, ease, from), t: 0, foe, o, a, fired: 1 };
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
  if (s.game && fight.foes.includes(foe)) Object.assign(foe, { act: null, stun: foe.def.daze, rest: 0.4, turn: false, vx: 0, vy: 0 });   // 버틴 적은 비틀거리다 다시 덤빕니다
}
function artStop() {                          // 기술을 하다 내가 쓰러지면 그 자리에서 놓습니다
  const s = fight.me.art;
  if (!s) return;
  s.foe.art = fight.me.art = null;
}
/* 실제 게임의 맨손 클릭: 마우스 쪽 앞에 적이 있으면 원투에 팔꿈치를 넣습니다. 멀면 그만큼 파고들며 잽을 준비합니다.
   한 대마다 하나씩 깎고, 그동안 그 적은 내 각본대로만 움직입니다. 다른 적은 평소처럼 덤빕니다. 마지막 팔꿈치까지 버티면 비틀거리다 다시 덤빕니다 */
const ART_GAME = { trio: ['잽', '크로스', '팔꿈치'], reach: 150, cone: 0.7 };   // 잇는 세 타격(원투에 팔꿈치), 닿는 거리(몸끼리), 마우스 쪽에서 벌어진 각도
function artPrey() {
  const { me } = fight, way = aiming() ? mouseAngle() : me.angle;
  return fight.foes.filter(f => !f.dead && !f.down && !f.caught && !f.fly && !f.art && dist(me, f) <= ART_GAME.reach && Math.abs(bend(way, aimAt(me, f))) < ART_GAME.cone)
    .sort((a, b) => dist(me, a) - dist(me, b))[0];
}
function artStrike() {                        // strike가 부릅니다. 기술을 시작했으면 true
  const foe = artPrey();
  if (!foe) return false;
  const tech = artCombo(ART_GAME.trio, true);
  startArt(tech, foe, false, 1, null, true);
  return true;
}
function artFx(s, k) {
  const { foe } = s;
  if (k.fx === 'hit' && s.game) foe.hp -= 1;
  if (k.fx === 'hit') { foe.flash = 0.12; sparkAt(headOf(foe), aimAt(fight.me, foe), 7, COLOR.ink); sound.land(); }
  if (k.fx === 'swing') sound.swing();
  if (k.fx === 'slip') sound.slip();
  const falls = !s.still && (!s.game || foe.hp <= 0);   // 게임에서는 죽어야 쓰러집니다
  if (k.fx === 'slam' && falls) { sound.slam(); for (let i = 0; i < 10; i++) sparkAt(foe, i * TAU / 10, 2, COLOR.dead); }
  artGo(s.keys[s.keys.indexOf(k) + 1]);
  if (k.down && falls && fight.foes.includes(foe)) drop(foe);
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
