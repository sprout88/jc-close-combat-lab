// 무술: 동작 조절의 '무술'에서만 보는 맨손 제압 시험판. 특공무술처럼 짧게 끝내는 기술들입니다
/* 한 기술은 열쇠 자세(keys)를 차례로 잇습니다. 나는 처음 자리에서 오른쪽(+x)을 보고, 적은 d만큼 앞에서 나를 봅니다(각도 π).
   열쇠마다 t(초), e(그 열쇠까지 가는 트윈), me와 foe의 자세를 적습니다. 적지 않은 값은 앞 열쇠의 것을 그대로 씁니다.
   p 발의 자리[x, y], a 보는 각도, h 머리를 내민 정도[앞, 옆(+는 자기 오른쪽)], r과 l 오른손과 왼손.
   손은 [앞, 옆](자기 가슴에서), 'g'(막는 자리), { w: [x, y] }(바닥의 한 자리), { on: 'head' | 'chest' | 'r' | 'l', o: [x, y] }(상대의 그곳에 붙음) 가운데 하나입니다.
   still이면 적은 처음 자세 그대로 서 있고 쓰러지지 않습니다(foe와 down을 쓰지 않고, 맞으면 깜빡이기만 합니다). 동작 조절에는 두 가지가 짝으로 나옵니다.
   slow는 시간을 몇 배로 늘려 느리게 하는 것입니다(빠르기가 멋의 얼마인지 견주어 보려고). ease를 주면 모든 구간의 트윈을 그것 하나로 바꿉니다.
   kind는 동작 실험실에서 들어갈 묶음('타격', '잡기')입니다. n은 그 구간의 이름(동작 실험실의 트윈 칸에 나옵니다), go는 그 구간이 시작될 때 나는 소리('swing' 휙)입니다. 주먹이 출발할 때 휙 하고, 닿을 때 fx로 퍽 합니다.
   fx는 그 열쇠에서 나는 것('hit' 맞음, 'swing' 휙, 'slip' 스침, 'slam' 바닥에 쿵), down은 거기서 적이 쓰러져 끝나는 것입니다 */
const PI = Math.PI;
const MARTIAL = [
  { name: '원투에 팔꿈치', kind: '타격', d: 100, keys: [   // 주먹마다 뒤로 확실히 빼는 준비를 두고, 팔꿈치는 등 뒤까지 쭉 뺐다가 꽂습니다
    { n: '잽 준비 (주먹 빼기)', t: 0.2, e: 'cubicOut', me: { l: [-2, -26], h: [4, -2], a: 0.15 } },
    { n: '잽', t: 0.25, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [80, -4], h: [14, 0], a: -0.05 }, foe: { h: [-6, 4] } },
    { n: '크로스 준비 (몸 틀기)', t: 0.45, e: 'cubicOut', me: { l: 'g', r: [-2, 28], a: -0.3, h: [6, 3] }, foe: { h: [-2, 2] } },
    { n: '크로스', t: 0.5, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [82, 4], a: 0.15, h: [16, -2], p: [6, 0] }, foe: { h: [-14, -6], p: [104, 0] } },
    { n: '팔꿈치 준비 (등 뒤로)', t: 0.7, e: 'cubicOut', me: { r: [-16, 36], a: 0.55, p: [18, 0], h: [6, 5] } },
    { n: '팔꿈치', t: 0.76, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [22, -20], a: -0.5, h: [24, -8], p: [32, 0] }, foe: { h: [-10, 18] } },
    { n: '적 쓰러짐', t: 1.14, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [120, 14], a: PI + 0.7, h: [-18, 22], r: [10, 40], l: [10, -40] } },
    { n: '자세 거두기', t: 1.42, me: { r: 'g', a: 0, h: [10, 0], p: [24, 0] } },
  ] },
  { name: '뒤로 돌아 목 조르기', kind: '잡기', d: 100, keys: [
    { n: '옆으로 돌아 들어가기', t: 0.18, fx: 'slip', me: { p: [52, 46], a: -0.7, h: [12, 0] }, foe: { a: PI - 0.3 } },
    { n: '등 뒤에서 목 감기', t: 0.36, me: { p: [128, 6], a: PI, r: { on: 'head', o: [-6, -12] }, l: { on: 'head', o: [6, 12] } } },
    { n: '뒤로 젖혀 조르기', t: 0.62, me: { p: [138, 0], h: [4, 0] }, foe: { p: [108, 0], a: PI, h: [-22, 0], r: [30, 30], l: [30, -30] } },
    { n: '주저앉히기', t: 1.15, e: 'cubicIn', fx: 'slam', down: true, foe: { h: [-28, 0], r: [10, 34], l: [10, -34] } },
    { n: '자세 거두기', t: 1.4, me: { r: 'g', l: 'g', h: [10, 0] } },
  ] },
  { name: '흘려 막으며 치기', kind: '타격', d: 100, keys: [
    { n: '적 주먹 맞이하기', t: 0.12, e: 'quadOut', fx: 'swing', me: { l: [44, -16] }, foe: { r: [60, 0], h: [16, 0], p: [94, 0] } },
    { n: '흘리며 오른손 치기', t: 0.18, e: 'expoOut', fx: 'hit', me: { l: { on: 'r', o: [0, 6] }, r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { r: { w: [26, -42] }, h: [-12, 4] } },
    { n: '왼손 치기', t: 0.32, e: 'expoOut', fx: 'hit', me: { l: [80, -2], r: 'g', h: [16, -2] }, foe: { h: [-20, -6], p: [110, 0], r: 'g' } },
    { n: '적 쓰러짐', t: 0.62, e: 'cubicIn', fx: 'slam', down: true, foe: { p: [128, 0], h: [-28, 0], r: [10, 40], l: [10, -40] } },
    { n: '자세 거두기', t: 0.9, me: { l: 'g', h: [10, 0], p: [6, 0] } },
  ] },
];
/* 세 번 때리는 기술들. 한 대마다 준비(ART_PREP초, cubicOut) 뒤에 0.05초(expoOut)로 꽂고, 셋째 대 뒤에 적이 쓰러집니다.
   beats는 [이름, 준비하는 내 자세, 때리는 내 자세, 맞은 적의 자세, 준비할 때 적의 자세(없으면 그대로)]. ref는 영감을 얻은 곳입니다 */
const ART_PREP = 0.2;
function threeHit(name, ref, beats, fall) {
  const keys = [], at = x => Math.round(x * 100) / 100;
  let t = 0;
  for (const [n, ready, me, foe, foeReady] of beats) {
    keys.push({ n: `${n} 준비`, t: at(t += ART_PREP), e: 'cubicOut', me: ready, ...(foeReady && { foe: foeReady }) });
    keys.push({ n, t: at(t += 0.05), e: 'expoOut', go: 'swing', fx: 'hit', me, foe });
  }
  keys.push({ n: '적 쓰러짐', t: at(t += 0.38), e: 'cubicIn', fx: 'slam', down: true, foe: { r: [10, 40], l: [10, -40], ...fall } });
  keys.push({ n: '자세 거두기', t: at(t += 0.28), me: { r: 'g', l: 'g', a: 0, h: [10, 0] } });
  return { name, kind: '타격', ref, d: 100, keys };
}
const ART_JAB = ['잽', { l: [-2, -26], h: [4, -2], a: 0.15 }, { l: [80, -4], h: [14, 0], a: -0.05 }, { h: [-6, 4] }];
MARTIAL.push(
  threeHit('잽, 바디, 훅', '특공무술', [ART_JAB,
    ['오른 주먹 배', { l: 'g', r: [-2, 28], a: -0.3, h: [4, 4], p: [6, 0] }, { r: [60, 8], a: 0.2, h: [20, 2], p: [12, 0] }, { h: [18, 0], p: [104, 0] }],
    ['왼 훅 관자놀이', { r: 'g', l: [10, -48], a: 0.35, h: [8, -4] }, { l: { on: 'head', o: [0, -8] }, a: -0.4, h: [18, -6] }, { h: [0, -22] }],
  ], { p: [108, 26], a: PI - 0.9, h: [-6, -26] }),
  threeHit('손바닥 셋', '시스테마', [
    ['오른 손바닥 가슴', { r: [-4, 26], a: -0.25, h: [4, 3] }, { r: [70, 6], a: 0.15, p: [8, 0], h: [14, 0] }, { p: [108, 0], h: [6, 0] }],
    ['왼 손바닥 얼굴', { r: 'g', l: [-4, -26], a: 0.25, h: [6, -3] }, { l: [82, -2], a: -0.15, h: [16, 0], p: [14, 0] }, { h: [-16, 0] }],
    ['오른 손바닥 턱 올려치기', { l: 'g', r: [16, 30], a: -0.2, p: [18, 0], h: [6, 2] }, { r: { on: 'head', o: [2, 4] }, a: 0.1, h: [20, 0] }, { h: [-28, 0] }],
  ], { p: [134, 0], h: [-30, 0] }),
  threeHit('팔꿈치 셋', 'DK_YOO 6~7초', [
    ['오른 팔꿈치 가로', { r: [-14, 34], a: 0.5, p: [18, 0], h: [6, 5] }, { r: [22, -20], a: -0.5, h: [22, -8], p: [30, 0] }, { h: [0, 18] }],
    ['왼 팔꿈치 되돌려', { r: 'g', l: [-14, -34], a: -0.6, h: [8, -5] }, { l: [22, 20], a: 0.5, h: [22, 8] }, { h: [0, -18] }],
    ['오른 팔꿈치 내려찍기', { l: 'g', r: [-8, 30], a: 0.3, h: [6, 2] }, { r: { on: 'head', o: [-4, 0] }, a: 0, h: [24, 0] }, { h: [26, 0] }],
  ], { p: [86, 0], h: [30, 0] }),
  threeHit('흘리고 셋', '아이키도', [
    ['흘리며 오른손 얼굴', { l: { on: 'r', o: [0, 6] }, h: [8, 0] }, { r: [80, 4], p: [6, 4], h: [16, 4] }, { r: { w: [26, -42] }, h: [-12, 4] }, { r: [60, 0], h: [16, 0], p: [94, 0] }],
    ['왼손 옆구리', { r: 'g', l: [-2, -28], a: 0.3, h: [6, -3] }, { l: [58, -10], a: -0.2, h: [18, -2] }, { h: [14, 0], r: 'g' }],
    ['오른 팔꿈치 턱', { l: 'g', r: [-10, 32], a: 0.45, h: [6, 4] }, { r: [26, -16], a: -0.45, h: [22, -6], p: [18, 4] }, { h: [-8, 18] }],
  ], { p: [118, -24], a: PI + 0.8, h: [-12, 22] }),
  threeHit('옆으로 돌며 셋', '아이키도', [
    ['옆으로 돌며 왼손 귀', { p: [22, -34], a: 0.45, l: [-4, -24], h: [6, 0] }, { l: { on: 'head', o: [0, -8] }, h: [16, 0] }, { h: [0, -16] }],
    ['오른손 옆구리', { l: 'g', r: [-2, 28], a: 0.2, h: [6, 3] }, { r: { on: 'chest', o: [-4, -10] }, a: 0.5, h: [16, 0] }, { h: [12, -8] }],
    ['왼 팔꿈치 뒷머리', { r: 'g', l: [-12, -34], a: 0.9, h: [6, -4] }, { l: { on: 'head', o: [4, -6] }, a: 0.2, h: [18, 0] }, { h: [22, -12] }],
  ], { p: [112, 24], a: PI - 0.7, h: [24, -10] }),
  threeHit('낮게, 높게, 곧게', 'DK_YOO 29~30초', [
    ['오른 주먹 배', { r: [6, 24], p: [-2, 0], h: [4, 3], a: -0.2 }, { r: [60, 4], p: [12, 0], a: 0.1, h: [18, 0] }, { h: [20, 0], p: [104, 0] }],
    ['왼 주먹 턱 올려치기', { r: 'g', l: [8, -24], a: 0.25, h: [6, -3] }, { l: { on: 'head', o: [0, -2] }, a: -0.1, h: [20, 0] }, { h: [-14, 0] }],
    ['오른 스트레이트', { l: 'g', r: [-2, 28], a: -0.3, h: [6, 3] }, { r: [84, 4], a: 0.15, p: [18, 0], h: [18, -2] }, { h: [-22, -4], p: [112, 0] }],
  ], { p: [134, 4], h: [-30, 0] }),
  threeHit('손날 셋', '특공무술', [
    ['오른 손날 목 옆', { r: [10, 42], a: -0.3, h: [8, 4] }, { r: { on: 'head', o: [-4, 10] }, a: 0.3, h: [16, -4], p: [10, 0] }, { h: [0, 18] }],
    ['왼 손날 반대쪽', { r: 'g', l: [10, -42], a: 0.4, h: [8, -4] }, { l: { on: 'head', o: [-4, -10] }, a: -0.3, h: [16, 4] }, { h: [0, -18] }],
    ['오른 손날 목젖 찌르기', { l: 'g', r: [-2, 26], a: -0.25, h: [6, 3] }, { r: [82, 2], a: 0.1, p: [16, 0], h: [18, 0] }, { h: [-20, 0] }],
  ], { p: [126, 0], h: [-28, 0] }),
  threeHit('잽, 잽, 크로스', 'DK_YOO 29~30초', [ART_JAB,
    ['파고들며 잽', { l: [10, -22], p: [8, 0], h: [6, -2], a: 0.1 }, { l: [82, -4], p: [14, 0], h: [14, 0], a: -0.05 }, { h: [-12, 6], p: [106, 0] }],
    ['크로스', { l: 'g', r: [-4, 28], a: -0.32, h: [6, 3] }, { r: [86, 4], a: 0.18, p: [22, 0], h: [18, -2] }, { h: [-24, -4], p: [116, 0] }],
  ], { p: [138, 4], h: [-30, 0] }),
  threeHit('어깨, 어깨, 명치', '시스테마', [
    ['오른 주먹 왼어깨', { r: [-4, 28], a: -0.3, h: [4, 3] }, { r: { on: 'chest', o: [0, 14] }, a: 0.25, h: [16, 2] }, { a: PI + 0.5, h: [-4, -8] }],
    ['왼 주먹 오른어깨', { r: 'g', l: [-4, -28], a: 0.3, h: [4, -3] }, { l: { on: 'chest', o: [0, -14] }, a: -0.25, h: [16, -2] }, { a: PI - 0.4, h: [-4, 10] }],
    ['오른 주먹 명치', { l: 'g', r: [-6, 26], a: -0.35, h: [4, 3] }, { r: [62, 6], a: 0.2, p: [12, 0], h: [20, 0] }, { a: PI, h: [22, 0], p: [106, 0] }],
  ], { p: [92, 0], h: [30, 0] }),
  threeHit('훅, 훅, 어퍼', '특공무술', [
    ['왼 훅', { l: [10, -48], a: 0.35, h: [8, -4] }, { l: { on: 'head', o: [0, -8] }, a: -0.4, h: [18, -6] }, { h: [0, -20] }],
    ['오른 훅', { l: 'g', r: [10, 48], a: -0.45, h: [8, 4] }, { r: { on: 'head', o: [0, 8] }, a: 0.4, h: [18, 6] }, { h: [0, 20] }],
    ['왼 어퍼', { r: 'g', l: [6, -22], a: 0.2, h: [4, 0] }, { l: { on: 'head', o: [2, 0] }, a: -0.1, h: [22, 0] }, { h: [-26, 0] }],
  ], { p: [130, 0], h: [-30, 0] }),
);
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
const ART_GAME = { name: '원투에 팔꿈치', reach: 150, cone: 0.7 };   // 쓰는 기술, 닿는 거리(몸끼리), 마우스 쪽에서 벌어진 각도
function artPrey() {
  const { me } = fight, way = aiming() ? mouseAngle() : me.angle;
  return fight.foes.filter(f => !f.dead && !f.down && !f.caught && !f.fly && !f.art && dist(me, f) <= ART_GAME.reach && Math.abs(bend(way, aimAt(me, f))) < ART_GAME.cone)
    .sort((a, b) => dist(me, a) - dist(me, b))[0];
}
function artStrike() {                        // strike가 부릅니다. 기술을 시작했으면 true
  const foe = artPrey(), tech = MARTIAL.find(m => m.name === ART_GAME.name);
  if (!foe || !tech) return false;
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
