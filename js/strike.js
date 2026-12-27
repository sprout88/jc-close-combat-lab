// 맨손: 때리기와 업어치기

/* ───────── 때리기 ─────────
   누른 순간 마우스가 있는 쪽으로 곧게 지릅니다. 적을 골라 주지 않고, 그려진 주먹이 머리에 실제로 닿아야 맞습니다.
   주먹은 처음 닿은 머리에서 멈추고 돌아옵니다. 마지막 한 대를 맞으면 그 자리에 털썩 쓰러집니다. */
const BLOW = { hit: 0.09, end: 0.52 };   // 다 뻗는 때, 다 거두는 때(0.43초 동안 거두고, 그동안은 다시 지르지 못합니다). 뻗는 거리는 RULES.arm입니다. 처음 값이면 머리끼리 105쯤에서 닿습니다
/* 세게 치기(맨손의 클릭): 적처럼 주먹을 뒤로 뺐다가 빡 지릅니다. 맞은 적은 잽처럼 움찔하고 머리가 뒤로 젖혀집니다. 팔은 파래지지 않습니다.
   깎는 수는 잽과 같은 하나입니다 */
const HEAVY = { snap: 26, reel: 0.5 };        // 맞은 머리가 뒤로 젖혀지는 거리, 젖혀진 채 있다가 돌아오는 시간
/* 세게 치는 법 시험판(동작 조절의 '테스트:'에서 고릅니다. ref는 참고한 영상과 구간. 게임에서는 HEAVY_PICK번을 씁니다).
   wind 준비하는 시간, cock 그 가운데 주먹을 뒤로 빼는 몫(나머지는 멈칫), hit 지르는 시간, end 다 거두는 때, back 뒤로 뺀 주먹의 자리(앞, 옆),
   reach 뻗는 거리, bow 지르는 길이 옆으로 휘는 폭(+는 쥔 손 쪽 바깥에서 들어옴, -는 안쪽에서), step 지르며 내딛는 거리 */
const HEAVY_FORMS = [
  { name: '곧은 스트레이트', wind: 0.15, cock: 1, hit: 0.07, end: 0.53, back: [-6, 26], reach: 80, bow: 0, step: 0 },
  { name: '짧게 빼서 빠른 크로스', wind: 0.08, cock: 1, hit: 0.06, end: 0.43, back: [6, 22], reach: 82, bow: 0, step: 0 },
  { name: '깊이 빼고 멈칫했다 지르기', wind: 0.21, cock: 0.6, hit: 0.06, end: 0.55, back: [-20, 30], reach: 84, bow: 0, step: 0 },
  { name: '내딛으며 지르기', wind: 0.14, cock: 1, hit: 0.08, end: 0.53, back: [-4, 24], reach: 80, bow: 0, step: 24 },
  { name: '체중 실어 깊게 내딛기', wind: 0.18, cock: 0.8, hit: 0.09, end: 0.59, back: [-16, 28], reach: 86, bow: 0, step: 34 },
  { name: '바깥에서 휘어 들어오는 오버핸드', wind: 0.15, cock: 1, hit: 0.09, end: 0.54, back: [-8, 34], reach: 80, bow: 18, step: 6 },
  { name: '짧은 훅', wind: 0.11, cock: 1, hit: 0.08, end: 0.48, back: [12, 40], reach: 70, bow: 30, step: 0 },
  { name: '크게 휘두르는 헤이메이커', wind: 0.18, cock: 0.85, hit: 0.12, end: 0.62, back: [-14, 44], reach: 78, bow: 42, step: 12 },
  { name: '아래에서 올려 치기', wind: 0.13, cock: 1, hit: 0.08, end: 0.51, back: [-10, 8], reach: 74, bow: -12, step: 8 },
  { name: '등 뒤까지 젖혀 크게', wind: 0.23, cock: 0.75, hit: 0.08, end: 0.59, back: [-32, 20], reach: 86, bow: 6, step: 14 },
  { name: '확확 연타', ref: 'DK_YOO 29~30초', wind: 0.03, cock: 1, hit: 0.2, end: 0.38, back: [18, 16], reach: 82, bow: 0, step: 4, hitEase: 'expoOut', backEase: 'cubicOut' },   // 가슴께에서 거의 빼지 않고 초고속으로 튀어 나가, 얼굴 근처에서 느려지며 닿습니다. 콤보로 0.23초마다 번갈아 나갑니다
];
for (const f of HEAVY_FORMS) Object.assign(f, { windEase: 'quadOut', hitEase: 'cubicOut', backEase: 'cubicInOut', ...f });   // 준비, 지르기, 거두기의 트윈. 동작 조절에서 고칩니다
const HEAVY_PICK = 10;                        // 확확 연타
/* 콤보: 클릭한 채 누르고 있으면 반대쪽 손이 번갈아 계속 나갑니다. 떼면 거기서 끝나고 평소처럼 다 거둡니다.
   처음 fast대는 빠릅니다. 주먹이 다 뻗자마자(맞았든 빗나갔든) gap만 쉬고 다음 주먹이 나가고, 이어 나가는 주먹은 준비가 wind배로 짧습니다.
   그 뒤로는 지칩니다. 주먹을 다 거둔 뒤에야 다음이 나가고, 준비는 tired배로 길고, 거두는 데 rest초가 더 걸립니다 */
const COMBO = { fast: 3, wind: 0.35, gap: 0.03, tired: 1.4, rest: 0.25 };
const heavyOf = b => b.quick ?? HEAVY_FORMS[b.style ?? HEAVY_PICK];
const blowTimes = b => b?.big ? { hit: heavyOf(b).wind + heavyOf(b).hit, end: heavyOf(b).end } : b?.mode === 'hug' ? { hit: MIME_HIT, end: MIME_END } : BLOW;
/* 허공 잡기(스페이스를 눌렀는데 파란 팔이 없을 때): 노를 젓듯, 철권의 잡기처럼 두 손을 앞으로 내밀며 몸을 앞으로 기울여 잡으려 했다가 제자리로 돌아옵니다.
   wind 두 손을 가슴 앞으로 살짝 모으는 때, reach 확 내미는 때(expoOut), hold 허공을 움켜쥔 채 멈춘 때, back 몸을 세우며 돌아오는 때(cubicInOut).
   far 먼 손(이번 손)과 near 가까운 손(반대 손)의 자리(앞, 제 쪽으로 옆), coil 모은 자리, lean 앞으로 기우는 정도 */
const MIME = { wind: 0.08, reach: 0.09, hold: 0.1, back: 0.32, far: [70, 2], near: [46, 12], coil: [26, 8], lean: 16 };
const MIME_HIT = MIME.wind + MIME.reach, MIME_END = MIME_HIT + MIME.hold + MIME.back;
const mimeK = t => t < MIME.wind ? -0.3 * Ease.cubicInOut(t / MIME.wind) : t < MIME_HIT ? mix(-0.3, 1, Ease.expoOut((t - MIME.wind) / MIME.reach)) : 1 - Ease.cubicInOut(span(t, MIME_HIT + MIME.hold, MIME_END));   // 0 막는 자리, 1 다 내민 자리, 음수는 모은 자리
function mimeHands({ t }) {                   // 먼 손(me.hand)과 가까운 손의 자리
  const { me } = fight, chest = chestOf(me), at = (side, [a, s]) => beside(chest, me.angle, a, side * s), k = mimeK(t), hand = me.hand;
  const place = (side, to) => { const guard = at(side, [32, 15]); return k < 0 ? lerp(guard, at(side, MIME.coil), -k / 0.3) : lerp(guard, at(side, to), k); };
  return { [hand]: place(hand, MIME.far), [-hand]: place(-hand, MIME.near) };
}
const mimeLean = b => Math.max(0, mimeK(b.t)) * MIME.lean;   // 내밀 때 몸이 앞으로 기웁니다(myLean)
function knockBack(foe, angle) {              // 세게 맞은 적: 잽에 맞은 것처럼 움찔하고(land), 머리가 뒤로 젖혀졌다가 천천히 돌아옵니다
  land(foe, angle);
  if (foe.hp <= 0) return;
  shove(foe, foe.angle, HEAVY.snap);
  foe.reel = HEAVY.reel;
}
const mouseAngle = () => aimAt(fight.me, mouseSpot());
function strike() {
  const me = fight.me;
  if (fight.lost) { if (fight.wait > 0.7 && play.mode !== 'endless') callFoes(); return; }
  fight.on = true;
  if (me.art) { if (me.art.free) me.art.queued = true; return; }   // 맨손 타격 중에 누르면 꽂은 뒤 다음 타격이 나갑니다
  if (me.shield) {                            // 붙잡은 채로: 칼과 몽둥이는 휘저어 겁을 주고, 총은 어깨 너머로 쏩니다. 팔을 꺾어 붙든 채로는 남은 손의 주먹이나 칼로 마우스 쪽을 때립니다. 끌어안은 맨손은 붙잡은 적의 옆머리를 때립니다
    const { t, wave, lock } = me.shield;
    if (handsFull(me.shield) || t < SHIELD.pull) return;
    if (lock) { gunTool(me.tool) && loaded() ? shootLocked() : jab(); return; }
    if (melee()) { if (!wave || wave.t > WAVE.again) me.shield.wave = { t: 0, dir: wave ? -wave.dir : 1 }; }
    else if (gunTool(me.tool)) { if (me.shot) me.queued = true; else shoot(); }
    else if (!me.shield.sock && !me.shield.foe.dead) me.shield.sock = { t: 0 };
    return;
  }
  if (me.flow?.kind === 'snatch') { me.queued = true; return; }   // 총을 뺏는 동안 누르면 겨누자마자 쏩니다
  if (holding()) return;                      // 업어치거나 칼을 뺏는 동안 누른 것은 쌓아 두지 않습니다
  if (acting()) { me.queued = true; return; }   // 파란 팔이 있어도 클릭은 그냥 때리기입니다. 파란 팔에는 Q(강한 반격), E(팔 꺾기), F(업어치기와 뺏기)를 씁니다
  if (aiming()) me.angle = mouseAngle();
  if (me.shot) { me.queued = true; return; }
  if (gunTool(me.tool)) { shoot(); return; }
  if (me.tool === 'katana') { swingWith('katana'); return; }   // 일본도는 멀리 닿는 단검입니다. 한 명만 베고, 즉발로 하나 깎고 피를 흘리게 합니다
  if (me.tool === 'bat') { swingWith('bat'); return; }
  if (me.tool === 'dagger') { swingWith('slice'); return; }
  if (artStrike()) return;                    // 맨손 클릭은 한 번에 한 타격: 잽, 크로스, 팔꿈치 차례(martial.js)
  throwHeavy(0);                              // 맨손의 클릭은 세게 치기입니다. 주먹을 뺐다가 빡 지르고, 맞은 적은 머리가 젖혀집니다(knockBack)
}
function throwHeavy(chain) {                  // chain은 콤보에서 몇 번째 주먹인지(0이 첫 주먹). 이어 나가는 주먹은 두 손이 있던 자리에서 출발합니다
  const { me } = fight, last = chain ? me.blow : null, from = last && heavyFree(last), freeFrom = last && myFist(last.p);
  const style = lab.on ? lab.heavy ?? undefined : undefined, form = HEAVY_FORMS[style ?? HEAVY_PICK], cut = form.wind * (1 - COMBO.wind);
  me.hand = -me.hand;
  me.blow = { t: 0, p: 0, far: 1, done: false, form: null, big: true, style, chain, from, freeFrom, quick: !chain ? null : chain < COMBO.fast ? { ...form, wind: form.wind - cut, end: form.end - cut } : { ...form, wind: form.wind * COMBO.tired, end: form.end + form.wind * (COMBO.tired - 1) + COMBO.rest } };   // far는 주먹이 나아간 데까지. 머리에 닿으면 거기서 멈춥니다
  me.blow.at = myFist(0);
  sound.slip();
}
// 때리는 주먹의 자리. p는 0(겨눔)에서 1(다 뻗음)까지입니다. 그림과 판정이 함께 씁니다
const CHAMBER = [4, 19];                      // 잽을 날리기 전에 주먹을 뒤로 빼는 자리(앞, 옆). 바짝 붙어서 때려도 팔이 크게 움직여 보입니다
function heavyFist(p) {                       // 세게 치기: 막던 자리에서 어깨 뒤로 뺐다가 곧게 지르고, 거둘 때는 막던 자리로 돌아옵니다
  const { me } = fight, { blow } = me, { wind, cock, hit, end, back, reach, bow } = heavyOf(blow), chest = chestOf(me), guard = beside(chest, me.angle, 32, me.hand * 15), cocked = beside(chest, me.angle, back[0], me.hand * back[1]);
  const at = beside(lerp(cocked, polar(chest, me.angle, reach), p), me.angle, 0, me.hand * bow * Math.sin(Math.PI * p));
  if (blow.done) return lerp(at, guard, Ease[heavyOf(blow).backEase](span(blow.t, wind + hit, end)));
  return blow.t < wind ? lerp(blow.from ?? guard, cocked, Ease[heavyOf(blow).windEase](Math.min(1, blow.t / (wind * cock)))) : at;
}
function heavyFree(blow) {                    // 세게 칠 때의 빈손: 준비하는 동안 앞으로 내밀어 겨누고, 지르는 순간 가슴께로 확 당겨 몸을 비틉니다. 거두면 막던 자리로 돌아옵니다
  const { me } = fight, { wind, cock, hit, end } = heavyOf(blow), chest = chestOf(me), side = -me.hand, guard = beside(chest, me.angle, 32, side * 15);
  const out = beside(chest, me.angle, 56, side * 8), tucked = beside(chest, me.angle, 2, side * 24);
  if (blow.done) return lerp(lerp(out, tucked, blow.far), guard, Ease[heavyOf(blow).backEase](span(blow.t, wind + hit, end)));
  return blow.t < wind ? lerp(blow.freeFrom ?? guard, out, Ease[heavyOf(blow).windEase](Math.min(1, blow.t / (wind * cock)))) : lerp(out, tucked, blow.p);
}
function myFist(p) {
  if (fight.me.blow?.mode === 'hug') return mimeHands(fight.me.blow)[fight.me.hand];
  const { me } = fight, { blow } = me, chest = chestOf(me), guard = beside(chest, me.angle, 32, me.hand * 15), jab = blow && !blow.mode && !blow.body;
  if (jab && blow.big) return heavyFist(p);
  const chamber = beside(chest, me.angle, CHAMBER[0], me.hand * CHAMBER[1]);
  const rest = !jab ? guard : blow.done ? lerp(chamber, guard, Ease.cubicInOut(span(blow.t, BLOW.hit * 0.5, BLOW.end))) : chamber;   // 주먹은 뒤로 뺀 자리에서 나가고, 거둘 때는 막던 자리로 돌아옵니다
  const goal = blow?.body ?? (['sway', 'snatch'].includes(blow?.mode) ? armsOf(blow.foe)[blow.foe.openHand].hand : null);   // 집으려는 무기나 노리는 파란 팔
  const to = goal ? polar(chest, aimAt(chest, goal), Math.min(dist(chest, goal), blow.body ? STEEL.pull : RULES.arm)) : polar(chest, me.angle, me.tool === 'dagger' ? STEEL.reach : RULES.arm);
  return polar(lerp(rest, to, p), me.angle + TAU / 4, curve('bow', 'carry', p));
}
/* 칼의 클릭: 언제나 정면으로 찌릅니다(SWING.slice). 그인 적은 한 번에 깎이지 않고 피를 흘리며 하나씩 깎이고, 그동안 느립니다(wound). */
function gash(foe, way, push) {               // 칼에 그인 적: 하던 것이 끊기고 비틀거리며 조금 밀려납니다. way는 칼이 지나간 쪽
  const from = aimAt(fight.me, foe);
  wound(foe);
  foe.hp -= BLADE_HURT;                       // 즉발로 둘 깎습니다
  jolt(foe, { stun: Math.max(foe.stun, foe.def.daze), push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  splashAt(foeHead(foe), way, 12);
  sound.cut();
  if (foe.hp <= 0) { foe.wound = null; drop(foe, 'shot', way); return; }
  if (foe.down) topple(foe, foe.down.angle);
}
/* 찌르는 법. 찌를 때마다 바로 전과 다른 하나가 무작위로 나오고, 맞은 뒤에도 그 꼴 그대로 이어집니다.
   어느 것이나 끝은 마우스 쪽으로 똑같이 뻗으므로 닿는 거리와 빠르기는 같고, 거기까지 가는 길만 다릅니다.
   bow와 swing은 나갈 때 손이 옆으로 도는 폭과 칼끝이 벌어지는 각도, carry와 slew는 거둘 때의 것입니다(+가 내 오른쪽).
   dir은 몸에 박히는 방향, fold는 적이 꺾이는 쪽, grab은 왼손이 잡는 자리, free는 허공에서 왼손이 가는 자리(앞, 옆)입니다. */
const FORMS = [
  { name: '곧게 찌르기', bow: 0, swing: 0, carry: 0, slew: 0, dir: 0, fold: 0.55, grab: -30, free: [12, -26] },
  { name: '감아 찌르기', bow: 36, swing: 0.9, carry: -30, slew: -0.9, dir: -0.85, fold: 0.7, grab: -30, free: [46, -6] },
  { name: '바깥으로 찌르기', bow: -42, swing: -0.9, carry: 32, slew: 1, dir: 0.85, fold: -0.7, grab: 24, free: [2, -32] },
  { name: '두 번 찌르기', bow: 14, swing: 0.4, carry: 14, slew: -0.4, dir: -0.2, fold: 0.5, grab: -30, free: [34, -24], twice: true },
  { name: '비틀어 뽑기', bow: -14, swing: -0.4, carry: 12, slew: 1.7, dir: 0.15, fold: 0.6, grab: -30, free: [22, -14], wring: true },
];
function nextForm() {
  const { me } = fight, rest = FORMS.filter(f => f !== me.form);
  return me.form = rest[Math.floor(Math.random() * rest.length)];
}
function curve(out, back, p) {                // 가는 길과 오는 길의 휘어짐. 겨눈 자리와 다 뻗은 자리에서는 0입니다
  const b = fight.me.blow;
  return b?.form ? b.form[b.back ? back : out] * Math.sin(Math.PI * p) : 0;
}
const bladeAngle = p => steelAngle(p) + curve('swing', 'slew', p);
const outOf = b => { const { hit, end } = blowTimes(b); return b.t < hit && !b.done ? b.p : b.far * (1 - Ease[b.big ? heavyOf(b).backEase : 'cubicInOut'](span(b.t, hit, end))); };
// 팔이 파란 적이 있을 때 누르면, 거두던 손발을 기다리지 않고 반대쪽 손이 바로 나갑니다
const grabNow = o => { const { queued } = fight.me; return o.done && ['kick', 'rob'].includes(queued) && fight.foes.some(f => f.open); };   // Q와 F만 거두기를 기다리지 않습니다. 이어 누른 잽은 다 거둔 뒤에 나갑니다
function strikeOn(dt) {
  const me = fight.me, b = me.blow, before = b.p, { hit, end } = blowTimes(b);
  b.t += dt;
  if (!b.done) {
    b.p = b.big ? Ease[heavyOf(b).hitEase](clamp((b.t - heavyOf(b).wind) / heavyOf(b).hit, 0, 1)) : Ease.cubicOut(Math.min(1, b.t / hit));
    b.was = before;
    if (b.big && heavyOf(b).step && b.p > before) { Object.assign(me, polar(me, me.angle, heavyOf(b).step * (b.p - before))); fence(me); }   // 지르며 내딛습니다
  }
  if (b.big && b.done && pointer.down && !me.queued && b.t >= (b.chain < COMBO.fast - 1 ? hit + COMBO.gap : end)) {   // 누르고 있으면 반대쪽 손이 이어서 나갑니다. 빠른 몇 대가 지나면 다 거둔 뒤에야 나갑니다
    if (aiming()) me.angle = mouseAngle();
    throwHeavy(b.chain + 1);
    return;
  }
  if (!b.done || b.t < end && !(b.t >= hit && grabNow(b))) return;   // 화면이 끊겨도 다 뻗은 주먹은 한 번 보고 끝냅니다
  me.blow = null;
  next();
}
const ARM_R = 7.75;                           // 팔 굵기의 절반
const offLine = (p, a, b) => {                // 점과 선분의 거리
  const x = b.x - a.x, y = b.y - a.y, k = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
  return Math.hypot(p.x - a.x - x * k, p.y - a.y - y * k);
};
function touchesArm(at, foe) {                // 파래진 팔에만 판정이 있습니다
  const { shoulder, joint, hand } = armsOf(foe)[foe.openHand];
  return Math.min(offLine(at, shoulder, joint), offLine(at, joint, hand)) < FIST_R + ARM_R || dist(at, hand) < FIST_R + handR(foe);
}
function punchHit() {                         // 나와 적이 다 움직인 뒤에, 주먹이 지나온 길을 잘게 나누어 봅니다
  const { me } = fight, b = me.blow, n = 12;
  if (!b || b.done || b.was === undefined) return;
  if (b.mode === 'sway' || b.mode === 'snatch') { swayHit(b); return; }
  if (b.mode === 'hug') { b.at = myFist(b.p); if (b.p >= 1) b.done = b.back = true; return; }   // 허공 잡기(mimeHands). 닿을 데가 없으니 판정은 없습니다
  const now = myFist(b.p);
  for (let i = 1; i <= n; i++) {
    const at = lerp(b.at, now, i / n), cuts = f => me.tool === 'dagger' && touchesTool(foeHead(f), 'blade', at, bladeAngle(mix(b.was, b.p, i / n)), HELD_SCALE);
    const foe = b.mode === 'throw' || b.body ? null : fight.foes.find(f => f.open && (touchesArm(at, f) || me.tool === 'dagger' && bladeOnArm(at, bladeAngle(mix(b.was, b.p, i / n)), f))) ?? fight.foes.find(f => cuts(f) || dist(at, foeHead(f)) < FIST_R + HEAD_R * f.size);
    if (!foe) continue;
    Object.assign(b, { done: true, far: mix(b.was, b.p, i / n) });
    b.big ? knockBack(foe, me.angle) : land(foe, me.angle, me.tool === 'dagger' && 'stab');
    return;
  }
  b.at = now;
  if (b.p >= 1) { b.done = b.back = true; if (b.body) pull(b.body); }
}
/* 맞은 적은 걷거나 쉬거나 당기거나 거두던 중이거나 모두 비틀거리고, 그동안 또 맞으면 더 비틀거립니다. 이미 뻗은 공격만 끊기지 않습니다.
   한 명을 계속 때려 묶어 둘 수 있지만, 그동안 다른 적은 막지 못합니다. */
function land(foe, angle, cut = null) {       // cut은 칼이나 총에 맞은 것('stab', 'thrown', 'shot'). 던진 칼과 총은 버티는 수와 상관없이 끝내고, 찌르기는 이번에 죽을 적만 끝냅니다
  const me = fight.me, at = headOf(foe);
  fumble(foe);                                // 줍던 무기는 놓칩니다
  if (cut === 'stab') { gash(foe, angle, SWING.slice.push); return; }   // 칼은 찌르지 않고 긋습니다
  if (cut === 'stab' && foe.down) { cut = 'shot'; splashAt(at, angle, 14); sound.stab(); }   // 누운 적은 그 자리에서 찔러 끝냅니다
  if (cut === 'stab') { gut(foe, angle); return; }
  foe.hp = cut === 'shot' ? foe.hp - GUN_HURT : cut ? 0 : foe.hp - 1;   // 총은 둘 깎고(두 발에 쓰러짐), 던진 무기는 끝냅니다
  foe.flash = 0.12;
  if (foe.act?.phase !== 'out' && !foe.pinned) {   // 주먹(잽)은 밀어내지 않고 그 자리에서 움찔하게 합니다. 붙잡힌 적은 뻗은 팔 그대로입니다
    if (cut) foe.push = polar(vec(0, 0), angle, 40);
    Object.assign(foe, { stun: foe.def.daze, act: null, turn: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0 });
  }
  sparkAt(at, angle, 5, COLOR.ink);
  sound.land();
  if (foe.hp > 0) { foe.open = 0; return; }   // 맞으면 팔을 거두어, 파란 팔이 꺼집니다
  drop(foe, cut, angle);
}
/* 파란 팔에 F: 상대가 든 것으로 정해집니다. 맨손인 적은 업어치고(toss, 즉사), 무기 든 적은 무엇을 들었든 같은 동작으로 뺏습니다(snatch). 뺏기는 적을 깎지도 넘어뜨리지도 않습니다.
   클릭 반격(밀어내며 치기, 손목 찢기, 칼리 막대기, 손목 베기, 깡깡 때리기)은 뺐습니다. 그 동작들(brush, sever, kali, duel의 kote, whip)은 아직 코드에 남아 있지만 부르는 곳이 없습니다. */
function counter(foe) {
  if (armed(foe)) flowInto(foe, foe.def.tool === 'rifle' ? 'wrest' : 'snatch');   // 칼이든 총이든 같은 뺏기입니다. 넘어뜨리지 않고, 뺏긴 적은 잠깐 허탈해합니다   // 맨손인 적의 메치기(toss)는 이제 스페이스로 붙잡은 뒤 스페이스입니다(pinToss)
}
/* 업어치기(맨손인 적에게 F): 확 끌어당기며 등을 돌리고(pull), 어깨 위로 거꾸로 뒤집어 넘겨(flip), 바닥에 메친 채 잠깐 누릅니다(hold).
   버티는 수와 상관없이 끝납니다. 쥐던 무기는 옆에 내려놓고 맨손으로 메칩니다. F는 언제나 적이 든 것으로 바꾸는 것이라, 맨손인 적에게 쓰면 나도 맨손이 됩니다. 메치는 동안 발과 머리는 제자리에 멈춥니다.
   무적이 아닙니다. 그동안 발이 묶이는데 다른 적은 평소처럼 덤벼서, 여유가 있을 때 쓰는 기술입니다. 급할 때는 붙들어 끝내는 QQ가 낫습니다. 맞아도 끝까지 메치고, 쓰러지면 놓칩니다(loseGrip). */
const TOSS = { pull: 0.13, flip: 0.27, hold: 0.14, near: 30, far: 116 };   // 세 토막의 시간, 끌어당긴 거리, 떨어지는 거리
function toss(foe) {
  const me = fight.me, turn = aimAt(me, foe);
  if (me.tool) { putDown(); Object.assign(me, { tool: null, shot: null, raise: null, sheath: 0, noto: 0 }); }
  drop(foe);
  closeArms();     // 한 번에 한 명만 메칩니다. 다음 사람은 다시 빗나가게 해야 합니다
  const body = fight.bodies.at(-1), grip = foe.openHand, side = -grip;   // 잡은 팔(grip)을 같은 쪽 어깨에 걸치고, 그 안쪽으로 돌아 들어갑니다
  Object.assign(body, { pose: LAID, side: 1, grip, flip: 0, angle: turn + Math.PI, toss: { t: 0, turn, side, from: dist(me, foe), go: 0 } });
  Object.assign(me, { grab: body, blow: null, queued: false, vx: 0, vy: 0 });
  sparkAt(headOf(foe), turn, 8, COLOR.orange);
  sound.land();
}
function runToss(dt) {
  const me = fight.me, o = me.grab;
  if (!o) return;
  const { toss } = o, before = toss.t, over = toss.t += dt, away = toss.turn + Math.PI;   // away는 넘기는 쪽, go는 그쪽으로 나간 거리
  const pull = Ease.quadIn(Math.min(1, over / TOSS.pull)), x = clamp((over - TOSS.pull) / TOSS.flip, 0, 1), flip = 0.45 * x + 0.55 * x * x;
  if (before < TOSS.pull && over >= TOSS.pull) sound.swing();
  me.angle = toss.turn + toss.side * Math.PI * Ease.cubicInOut(Math.min(1, over / (TOSS.pull + TOSS.flip * 0.5)));
  if (!toss.down) {
    toss.go = over < TOSS.pull ? -mix(toss.from, TOSS.near, pull) : mix(-TOSS.near, TOSS.far, flip);
    Object.assign(o, beside(me, away, toss.go, -toss.side * 13 * Math.sin(Math.PI * flip)), { flip: flip * 0.75, size: 1 + 0.32 * Math.sin(Math.PI * flip) });
    fence(o);
  }
  if (x === 1 && !toss.down) {
    toss.down = true;
    Object.assign(o, { size: 1, t: DROP_TIME });
    sound.slam();
    sound.counter();
    for (let i = 0; i < 12; i++) sparkAt(o, i * TAU / 12, 2, COLOR.dead);
  }
  if (over < TOSS.pull + TOSS.flip + TOSS.hold) return;
  o.toss = me.grab = null;
  me.steady = 0.25;                           // 돌아선 몸이 자세를 잡는 동안에도 머리는 제자리에 있습니다
  next();
}
function loseGrip() {                         // 메치다 내가 쓰러지면, 넘기던 적은 그 자리에 떨어집니다
  const { me } = fight, o = me.grab;
  if (!o) return;
  const { down } = o.toss;
  Object.assign(o, { toss: null, flip: 0.75, size: 1, ...(!down && { t: DROP_TIME }) });
  if (!down) sound.slam();
  me.grab = null;
}
/* 메칠 때 내 손: 바깥 손은 적의 손목을 쥐고 끝까지 당기고, 팔을 걸친 쪽 손은 그 팔 밑으로 파고들어 어깨에 멥니다.
   메친 뒤에는 손목만 쥐고, 멘 손은 풀어서 몸을 버팁니다. */
function gripHands(chest) {
  const me = fight.me, o = me.grab, { arms } = poseOf(o), [near, wrist] = arms[o.grip > 0 ? 1 : 0], size = 2.8 * o.size;
  const on = (x, y) => { const p = beside(o, o.angle, x * size, y * size); return polar(chest, aimAt(chest, p), Math.min(112, dist(chest, p))); };
  const brace = polar(chest, me.angle + TAU / 4, o.grip * 46);
  return { [-o.grip]: on(...wrist), [o.grip]: o.toss.down ? brace : on(near[0] * 0.7, near[1]) };
}
/* 위에서 본 공중제비. flip은 돈 바퀴 수로, 0은 선 것, 0.25는 머리부터 엎어진 것, 0.5는 거꾸로 선 것, 0.75는 등으로 누운 것입니다.
   선 몸은 위에서 보면 짧고 누우면 길어서, 몸의 길이만 그만큼 줄였다 늘입니다. */
function flipped(turn, grip) {
  const long = Math.sin(turn * TAU), lie = Math.min(1, turn / 0.2), { torso, head, arms, legs } = blend(STAND, LAID, lie), held = [[10, grip * 11], [25, grip * 8]], k = mix(1, long, lie), shrink = ([x, y]) => [x * k, y];
  return { torso: torso.map(x => x * k), head: shrink(head), arms: arms.map((a, i) => (i === (grip > 0 ? 1 : 0) ? held : a).map(shrink)), legs: legs.map(a => a.map(shrink)) };
}
// 때리는 도중에 누른 것은 끝나자마자 나갑니다. queued는 주먹이면 true, 발이면 'kick', E면 'hand', F면 'rob'(뺏기)이나 'pick'(줍기)이나 'lay'(내려놓기)
function next() {
  const { me } = fight, { queued } = me;
  me.queued = false;
  dropStub();                                 // 이어서 누른 것은 맨손으로 합니다
  if (queued) queued === 'kick' ? kick() : queued === 'hand' ? useHand() : queued === 'hug' ? hugGrab() : typeof queued === 'string' ? pickUp(queued) : strike();
}
