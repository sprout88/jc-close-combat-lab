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
   near는 게임에서 그 타격이 닿는 몸끼리의 거리(더 멀면 준비하며 파고듭니다), fall은 이 타격으로 끝날 때 적이 쓰러지는 자세(p는 마지막 자리에서 더 밀리는 만큼)입니다. 준비할 때는 늘 두 사람의 손을 정해, 앞 타격의 손이 남지 않게 합니다 */
const STRIKES = {
  '잽': { kind: 'far', near: 100, step: 0, push: 0, fall: { p: [24, 0], h: [-28, 0] }, keys: [
    { n: '잽 준비 (주먹 빼기)', dt: 0.25, e: 'cubicOut', me: { l: [-2, -26], r: 'g', h: [4, -2], a: 0.15, p: [0, 0] }, foe: { h: [6, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '잽', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [78, 16], h: [14, 0], a: -0.3 }, foe: { h: [-6, 4] } },
  ] },
  '크로스': { kind: 'far', near: 100, step: 6, push: 4, fall: { p: [24, 4], h: [-30, 0] }, keys: [
    { n: '크로스 준비 (몸 틀기)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [-2, 28], a: -0.3, h: [6, 3], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '크로스', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [80, -20], a: 0.45, h: [16, -2], p: [6, 0] }, foe: { h: [-14, -6], p: [4, 0] } },
  ] },
  '팔꿈치': { kind: 'close', near: 64, step: 12, push: 0, fall: { p: [16, 14], a: PI + 0.7, h: [-18, 22] }, keys: [
    { n: '팔꿈치 준비 (등 뒤로)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [-16, 36], a: 0.55, p: [18, 0], h: [6, 5] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '팔꿈치', dt: 0.04, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [52, 7], a: -0.45, h: [24, -8], p: [36, 0] }, foe: { h: [-10, 18] } },
  ] },
  /* 아래는 게임에서 섞여 나오는 다른 모양들입니다. kind가 같으면 판정(ART_GAME.judge)도 같고 모양만 다릅니다. far는 멀리서, close는 붙어서 */
  '왼 훅': { kind: 'far', near: 100, step: 0, push: 0, fall: { p: [20, -10], h: [-20, -20] }, keys: [
    { n: '왼 훅 준비 (팔 벌리기)', dt: 0.25, e: 'cubicOut', me: { l: [16, -50], r: 'g', a: 0.35, h: [6, -3], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '왼 훅', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [72, 12], a: -0.5 }, foe: { h: [2, -18] } },
  ] },
  '오른 훅': { kind: 'far', near: 100, step: 0, push: 0, fall: { p: [20, 10], h: [-20, 20] }, keys: [
    { n: '오른 훅 준비 (팔 벌리기)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [16, 50], a: -0.35, h: [6, 3], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '오른 훅', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [72, -12], a: 0.5 }, foe: { h: [2, 18] } },
  ] },
  '어퍼': { kind: 'far', near: 100, step: 0, push: 0, fall: { p: [28, 0], h: [-32, 0] }, keys: [
    { n: '어퍼 준비 (주먹 내려 모으기)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [6, 14], a: -0.2, h: [4, 0], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '어퍼', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [82, 2], a: 0.25 }, foe: { h: [-16, 0] } },
  ] },
  '손바닥 치기': { kind: 'far', near: 100, step: 0, push: 0, fall: { p: [30, 0], h: [-30, 0] }, keys: [
    { n: '손바닥 준비 (왼손 내밀고 오른손 빼기)', dt: 0.25, e: 'cubicOut', me: { l: [44, -18], r: [-6, 30], a: -0.3, h: [6, 2], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '손바닥 치기', dt: 0.03, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [22, -24], r: [84, 2], a: 0.3 }, foe: { h: [-18, 2] } },
  ] },
  '왼 팔꿈치': { kind: 'close', near: 64, step: 0, push: 0, fall: { p: [16, -14], a: PI - 0.7, h: [-18, -22] }, keys: [
    { n: '왼 팔꿈치 준비 (등 뒤로)', dt: 0.25, e: 'cubicOut', me: { r: 'g', l: [-16, -36], a: -0.55, h: [6, -5], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '왼 팔꿈치', dt: 0.04, e: 'expoOut', go: 'swing', fx: 'hit', me: { l: [52, -7], a: 0.45 }, foe: { h: [-10, -18] } },
  ] },
  '올려 팔꿈치': { kind: 'close', near: 64, step: 0, push: 0, fall: { p: [20, 0], h: [-28, 0] }, keys: [
    { n: '올려 팔꿈치 준비 (팔꿈치 내리기)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [8, 22], a: -0.25, h: [4, 0], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '올려 팔꿈치', dt: 0.04, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [46, 0], a: 0.15 }, foe: { h: [-20, 2] } },
  ] },
  '짧은 훅': { kind: 'close', near: 64, step: 0, push: 0, fall: { p: [16, 12], h: [-16, 22] }, keys: [
    { n: '짧은 훅 준비 (몸 틀기)', dt: 0.25, e: 'cubicOut', me: { l: 'g', r: [4, 40], a: -0.45, h: [4, 3], p: [0, 0] }, foe: { h: [4, 0], r: 'g', l: 'g', p: [0, 0] } },
    { n: '짧은 훅', dt: 0.04, e: 'expoOut', go: 'swing', fx: 'hit', me: { r: [50, -6], a: 0.5 }, foe: { h: [0, 20] } },
  ] },
  '흘리며 치기': { near: 100, step: 6, push: 0, fall: { p: [28, 0], h: [-28, 0] }, keys: [   // 적의 주먹을 왼손으로 맞이했다가, 흘리는 그 순간 오른손으로 얼굴을 칩니다
    { n: '적 주먹 맞이하기', dt: 0.25, e: 'quadOut', fx: 'swing', me: { l: [44, -16], r: 'g', a: 0, h: [8, 0], p: [0, 0] }, foe: { r: [60, 0], l: 'g', h: [16, 0], p: [-6, 0] } },
    { n: '흘리며 오른손 치기', dt: 0.04, e: 'expoOut', fx: 'hit', me: { l: { on: 'r', o: [0, 6] }, r: [80, 4], p: [6, 4], h: [16, 4] }, foe: { r: [40, 34], h: [-12, 4], p: [0, 0] } },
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
  return { name: names.join(', '), d: D, near: STRIKES[names[0]]?.near, kind: names.length === 1 ? STRIKES[names[0]]?.kind : null, keys };
}
for (const m of MARTIAL) for (const k of m.keys) k.e ??= 'cubicInOut';   // 트윈을 적지 않은 구간은 cubicInOut입니다. 동작 실험실에서 고칩니다
function artFill(tech, still, slow = 1, ease = null, from = 0, start = null) {   // start는 처음의 내 손과 방향({ r, l, a }). 없으면 막는 자세입니다   // from은 처음에 내가 서 있던 앞뒤 자리. 0이 아니면 첫 구간 동안 제자리(0)로 파고듭니다                      // 적지 않은 값을 앞 열쇠에서 가져와 열쇠마다 다 채웁니다
  let prev = { t: 0, me: { p: [from, 0], a: 0, h: [10, 0], r: 'g', l: 'g', ...start }, foe: { p: [tech.d, 0], a: PI, h: [10, 0], r: 'g', l: 'g' } };
  return [prev, ...tech.keys.map((k, i) => prev = { ...k, t: k.t * slow, e: ease ?? k.e, me: { ...prev.me, ...(from && !i && { p: [0, 0] }), ...k.me }, foe: still ? prev.foe : { ...prev.foe, ...k.foe } })];
}
const artWorld = (s, [x, y]) => beside(s.o, s.a, x, y);
function startArt(tech, foe, still = false, slow = 1, ease = null, game = false, hands = null) {
  /* game이 true면 각본대로 적까지 움직이는 게임(맞을 때마다 하나씩 깎이고 죽어야 쓰러집니다), 'free'면 나만 각본대로 움직입니다.
     free에서 적은 제 할 일을 하다가, 주먹이 머리에 실제로 닿을 때만 맞아 그 자리에서 굳습니다(artLand). foe는 겨눈 적이고 없어도 됩니다.
     hands는 시작할 때의 내 두 손 자리. 주면 앞 동작에서 끊기지 않고 이어집니다 */
  const { me } = fight, free = game === 'free';
  let a = me.angle, o = vec(me.x, me.y), from = 0;
  if (free) {
    a = foe ? aimAt(me, foe) : aiming() ? mouseAngle() : me.angle;
  } else if (game) { a = aimAt(me, foe); o = polar(foe, a, -tech.d); from = tech.d - dist(me, foe); }
  const local = p => { const dx = p.x - o.x, dy = p.y - o.y, c = Math.cos(a), s = Math.sin(a); return [dx * c + dy * s, -dx * s + dy * c]; };
  const start = hands && { r: { w: local(hands[1]) }, l: { w: local(hands[-1]) }, a: bend(a, me.angle) };
  if (game === true) fumble(foe);             // 무기를 줍던 적은 놓칩니다
  me.art = { tech, still, game, free, lean: vec(me.lean.x, me.lean.y), keys: artFill(tech, still, slow, ease, from, start), t: 0, foe, o, a, fired: 1 };
  if (free) me.art.keys.forEach(k => { k.me.p = [0, 0]; });   // 때리는 동안 내 발과 머리는 제자리입니다. 팔과 몸통만 움직입니다
  if (!free) Object.assign(foe, { art: me.art, act: null, stun: 0, open: 0, after: null, left: null, vx: 0, vy: 0 });
  Object.assign(me, { blow: null, queued: false }, !free && { vx: 0, vy: 0 });   // 맨손 타격은 걷던 빠르기를 그대로 이어 갑니다
  artGo(me.art.keys[1]);
  artPlace(me.art);
}
function artGo(k) { if (k?.go === 'swing') sound.swing(); }   // 구간이 시작될 때의 소리
function artOn(dt) {                          // moveMe가 부릅니다. 기술을 하는 동안 나와 그 적은 이것만 따릅니다
  const s = fight.me.art, { keys, foe } = s, { me } = fight;
  s.t += dt;
  if (!s.free) foe.flash = Math.max(0, (foe.flash ?? 0) - dt);
  artPlace(s);
  while (s.fired < keys.length && keys[s.fired].t <= s.t) artFx(s, keys[s.fired++]);
  if (s.free) {                               // 맞혔든 빗나갔든 꽂은 뒤 link초가 지나면 눌러 둔 다음 타격이 나갑니다. 안 누르면 자세를 거두고, keep초 안에 누르면 이어집니다
    const hitAt = keys.find(k => k.fx === 'hit')?.t ?? 0;
    const end = s.t >= keys.at(-1).t;
    if ((s.queued || s.tech.auto) && (end || !s.tech.tired && s.t >= hitAt + ART_GAME.link)) { const hands = artHands(me); me.art = null; artStrike(hands); return; }   // 묶음의 마지막 대 뒤에는 쉬는 시간이 다 지나야 다음이 나갑니다
    if (end) { me.art = null; if (me.combo) me.combo.left = ART_GAME.keep; }
    return;
  }
  if (s.t < keys.at(-1).t) return;
  fight.me.art = foe.art = null;
  if (s.game && fight.foes.includes(foe)) Object.assign(foe, { act: null, stun: foe.def.daze, rest: 0.4, turn: false, vx: 0, vy: 0 });   // 버틴 적은 비틀거리다 다시 덤빕니다
}
function artStop() {                          // 기술을 하다 내가 쓰러지면 그 자리에서 놓습니다
  const s = fight.me.art;
  if (!s) return;
  if (s.foe) s.foe.art = null;
  fight.me.art = null;
}
/* 실제 게임의 맨손 클릭: 마우스 쪽 앞에 적이 있으면 원투에 팔꿈치를 넣습니다. 멀면 그만큼 파고들며 잽을 준비합니다.
   한 대마다 하나씩 깎고, 그동안 그 적은 내 각본대로만 움직입니다. 다른 적은 평소처럼 덤빕니다. 마지막 팔꿈치까지 버티면 비틀거리다 다시 덤빕니다 */
const ART_GAME = {
  trio: ['잽', '크로스', '팔꿈치'],           // 클릭마다 차례로 나가는 타격(원투에 팔꿈치)
  reach: 150, cone: 0.7,                      // 겨눌 적을 찾는 거리(몸끼리)와 마우스 쪽에서 벌어진 각도
  burst: { n: 1, prep: 0.25, snap: 0.1, rest: 0.35 },   // 한 번 클릭에 n대가 타닥 나갑니다(1이면 클릭마다 한 대, 잽과 크로스를 번갈아). 첫 대는 준비 prep초, 이어지는 대는 snap초. 마지막 대 뒤에 rest초를 몰아서 쉽니다(그동안 자세를 천천히 거둠)
  damage: 3,                                  // 맨손 한 대에 깎는 체력(잠시 3으로 시험 중. 원래 1)
  snap: { out: 0.03, back: 0.15, scale: 1.2 },   // 맞은 적의 고개가 젖혀지는 시간, 돌아오는 시간, 각본의 반응(h)에 곱하는 정도. 판정은 젖혀지기 전 자리로 합니다
  judge: { far: [[86, 4], [41, 0]], close: [[56, -8], [30, -10]] },   // 타격이 닿는 자리(내 발에서 겨눈 쪽으로 앞, 옆). 멀리서 치는 것과 붙어서 치는 것이 각각 하나씩입니다
  walk: 1,                                    // 때리는 동안 걷는 빠르기(평소에 곱함). 1이면 평소처럼 걷습니다
  close: 75,                                  // 내 몸에서 적의 머리까지 이보다 가까우면 팔꿈치, 멀면 잽과 크로스를 번갈아 냅니다. 팔꿈치가 닿는 거리(약 90)보다 짧게 둡니다
  slack: 6,                                   // 주먹이 머리에 닿았다고 보는 여유
  freeze: 0.4,                                // 맞은 적이 하던 자세로 굳는 시간. 몸도 머리도 밀리지 않아, 이어 치면 계속 닿습니다
  link: 0.08, keep: 0.6,                      // 꽂은 뒤 다음 타격이 나갈 수 있는 때, 자세를 거둔 뒤에도 이어지는 시간
};
const artGap = foe => foe ? dist(fight.me, foeHead(foe)) : Infinity;   // 내 몸에서 적의 머리까지. 타격이 닿는지는 머리로 정하니 고를 때도 머리로 잽니다
const artRange = foe => { const d = artGap(foe); return d < ART_GAME.close ? '팔꿈치' : d < 100 ? '크로스' : '잽'; };   // 거리 시험: 붙으면 팔꿈치, 중간은 크로스, 멀면 잽
function artPrey() {
  const { me } = fight, way = aiming() ? mouseAngle() : me.angle;
  return fight.foes.filter(f => !f.dead && !f.down && !f.caught && !f.fly && !f.art && dist(me, f) <= ART_GAME.reach && Math.abs(bend(way, aimAt(me, f))) < ART_GAME.cone)
    .sort((a, b) => dist(me, a) - dist(me, b))[0];
}
function artPick(kind) {                      // 그 거리의 타격 가운데 하나를 고릅니다. 바로 앞과 같은 것은 피합니다
  const pool = Object.keys(STRIKES).filter(n => STRIKES[n].kind === kind && n !== artPick.last);
  return artPick.last = pool[Math.floor(Math.random() * pool.length)];
}
function artStrike(hands = null) {            // 맨손 클릭 한 번에 한 타격. strike가 부르고, 이어 누른 것은 artOn이 부릅니다
  const { me } = fight, foe = artPrey(), n = me.combo?.n ?? 0, list = lab.on && lab.force?.length ? lab.force : ART_GAME.trio;
  const { burst } = ART_GAME, i = n % burst.n, near = artGap(foe) < ART_GAME.close;   // 게임: 붙으면 붙어서 치는 것, 아니면 멀리서 치는 것 가운데 하나를 섞어서
  const name = lab.on && lab.range ? artRange(foe) : lab.on && lab.force?.length ? list[n % list.length] : artPick(near ? 'close' : 'far');
  const tech = artCombo([name], false), cut = tech.keys[0].t - (i ? burst.snap : burst.prep), tired = burst.n > 1 && i === burst.n - 1;   // 묶음 안에서는 준비를 줄여 빠르게 내고(이어지는 대는 더 짧게), 마지막 대 뒤에 쉬는 시간을 몰아 둡니다
  tech.keys = tech.keys.map((k, j, all) => ({ ...k, t: k.t - cut + (tired && j === all.length - 1 ? burst.rest : 0) }));
  tech.tired = tired;
  tech.auto = !lab.on && burst.n > 1 && !tired;               // 게임에서는 한 번 클릭에 묶음이 타닥 다 나갑니다
  startArt(tech, foe, false, 1, null, 'free', hands);
  me.combo = { n: n + 1, left: Infinity };
  return true;
}
function artLand(s, k) {                      // free에서 꽂는 순간: 내 주먹이 적의 머리에 닿았으면 맞습니다. 적은 몸도 머리도 그 자리에서 하던 자세 그대로 굳습니다
  const { me } = fight, hands = artHands(me), chest = chestOf(me), points = [1, -1].flatMap(side => [hands[side], elbow(polar(chest, me.angle + TAU / 4, side * 24), hands[side], side)]);   // 주먹과 팔꿈치가 닿는 곳
  const judge = ART_GAME.judge[s.tech.kind], spots = judge ? judge.map(([x, y]) => beside(me, s.a, x, y)) : points;   // kind가 있으면 모양과 상관없이 정해 둔 자리로 판정합니다
  const reach = f => Math.min(...spots.map(p => dist(p, artBase(f))));
  const foe = fight.foes.filter(f => !f.dead && !f.caught && !f.fly && reach(f) < FIST_R + HEAD_R * f.size + ART_GAME.slack).sort((a, b) => reach(a) - reach(b))[0];
  if (!foe) return;
  const way = aimAt(me, foe);
  fumble(foe);
  foe.hp -= ART_GAME.damage;
  foe.flash = 0.12;
  sparkAt(foeHead(foe), way, 7, COLOR.ink);
  sound.land();
  if (foe.hp <= 0) { drop(foe, null, way); return; }
  foe.freeze = ART_GAME.freeze;
  artSnap(foe, 0);                            // 앞 반응이 남아 있으면 거두고 새로 젖힙니다
  const [ahead, aside] = k.foe?.h ?? [-6, 0], { scale } = ART_GAME.snap;
  foe.jolt = { ...beside(vec(0, 0), way + PI, (ahead - 10) * scale, aside * scale), t: 0, off: 0 };   // 나를 보는 쪽 기준으로 뒤(-)와 옆으로
}
const artBase = f => { const h = foeHead(f), j = f.jolt; return j ? vec(h.x - j.x * j.off * f.size, h.y - j.y * j.off * f.size) : h; };   // 젖혀지기 전의 머리
function artSnap(foe, dt) {                   // 맞은 적의 고개: out초에 확 젖혀졌다가 back초에 걸쳐 돌아옵니다. foes.js가 굳어 있는 동안 부릅니다
  const j = foe.jolt;
  if (!j) return;
  const { out, back } = ART_GAME.snap;
  j.t += dt;
  const off = !dt ? 0 : j.t < out ? Ease.expoOut(j.t / out) : 1 - Ease.cubicInOut(span(j.t, out, out + back));
  foe.lean = vec(foe.lean.x + j.x * (off - j.off), foe.lean.y + j.y * (off - j.off));
  j.off = off;
  if (!dt || j.t >= out + back) foe.jolt = null;
}
function artFx(s, k) {
  const { foe } = s;
  if (s.free) { if (k.fx === 'hit') artLand(s, k); if (k.fx === 'swing') sound.swing(); artGo(s.keys[s.keys.indexOf(k) + 1]); return; }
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
  for (const [o, who] of s.free ? [[fight.me, 'me']] : [[fight.me, 'me'], [s.foe, 'foe']]) {   // free에서는 나만 움직이고 머리는 내밀지 않습니다
    const A = k0[who], B = k1[who];
    Object.assign(o, artWorld(s, [mix(A.p[0], B.p[0], u), mix(A.p[1], B.p[1], u)]), { angle: s.a + mix(A.a, B.a, u) }, !s.free && { gait: 0 });   // free에서는 걷는 다리를 stride가 젓습니다
    o.lean = s.free ? vec(s.lean.x, s.lean.y) :   // free에서 머리는 때리기 시작할 때 있던 자리 그대로입니다
      beside(vec(0, 0), o.angle, mix(A.h[0], B.h[0], u), mix(A.h[1], B.h[1], u));
  }
}
function artHands(o, deep = false) {          // handsOf가 부릅니다. 두 열쇠의 손을 지금 몸에서 구해 섞습니다
  const s = fight.me.art, { k0, k1, u } = s.pose, who = o === fight.me ? 'me' : 'foe', other = o === fight.me ? s.foe : fight.me, chest = chestOf(o);
  const place = (spec, side) => {
    if (!spec || spec === 'g') return beside(chest, o.angle, 32, side * 15);
    if (Array.isArray(spec)) return beside(chest, o.angle, spec[0], spec[1]);
    if (spec.w) return artWorld(s, spec.w);
    if (!other) return beside(chest, o.angle, 32, side * 15);   // 겨눈 적이 없는데 붙으려는 손은 막는 자리에 둡니다
    const off = spec.o ? beside(vec(0, 0), s.a, spec.o[0], spec.o[1]) : vec(0, 0);
    const at = spec.on === 'head' ? headOf(other) : spec.on === 'chest' || deep ? chestOf(other) : artHands(other, true)[spec.on === 'r' ? 1 : -1];
    return vec(at.x + off.x, at.y + off.y);
  };
  return { 1: lerp(place(k0[who].r, 1), place(k1[who].r, 1), u), [-1]: lerp(place(k0[who].l, -1), place(k1[who].l, -1), u) };
}
