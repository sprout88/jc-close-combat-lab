// 맨손: 때리기와 업어치기

/* ───────── 때리기 ─────────
   맨손의 클릭은 타격(artStrike, martial.js)입니다. 여기의 손(me.blow)은 무기를 집거나(pick), 칼을 던지거나(throw), 파란 팔을 노리거나(sway), 허공을 잡는(hug) 손입니다.
   맞은 적은 land로 움찔합니다. 마지막 한 대를 맞으면 그 자리에 털썩 쓰러집니다. */
const BLOW = { hit: 0.09, end: 0.52 };   // 다 뻗는 때, 다 거두는 때(0.43초 동안 거두고, 그동안은 다시 뻗지 못합니다). 뻗는 거리는 RULES.arm입니다
const blowTimes = b => b?.mode === 'hug' ? { hit: MIME_HIT, end: MIME_END } : BLOW;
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
const mouseAngle = () => aimAt(fight.me, mouseSpot());
function strike() {
  const me = fight.me;
  if (fight.lost) { if (fight.wait > 0.7 && play.mode !== 'endless') callFoes(); return; }
  fight.on = true;
  if (me.art) { if (me.art.free) me.art.queued = true; return; }   // 맨손 타격 중에 누르면 꽂은 뒤 다음 타격이 나갑니다
  if (me.flow?.kind === 'snatch') { me.queued = true; return; }   // 총을 뺏는 동안 누르면 겨누자마자 쏩니다
  if (holding()) return;                      // 업어치거나 칼을 뺏는 동안 누른 것은 쌓아 두지 않습니다
  if (acting()) { me.queued = true; return; }   // 파란 팔이 있어도 클릭은 그냥 때리기입니다. 파란 팔에는 Q(팔을 못 쓰게 만들기)와 F(뺏기)를 씁니다
  if (aiming()) me.angle = mouseAngle();
  if (me.shot) { me.queued = true; return; }
  if (gunTool(me.tool)) { shoot(); return; }
  if (me.tool === 'katana') { swingWith('katana'); return; }   // 일본도는 멀리 닿는 단검입니다. 한 명만 베고, 즉발로 깎고 피를 흘리게 합니다
  if (me.tool === 'bat') { swingWith('bat'); return; }
  if (me.tool === 'dagger') { swingWith('slice'); return; }
  artStrike();                                // 맨손 클릭은 한 번에 한 타격: 잽, 크로스, 팔꿈치(martial.js)
}
// 손의 자리. p는 0(겨눔)에서 1(다 뻗음)까지입니다. 그림과 판정이 함께 씁니다. 허공 잡기는 두 손을 다 내밀고(mimeHands), 나머지는 집으려는 무기나 노리는 파란 팔로 곧게 뻗습니다
function myFist(p) {
  const { me } = fight, { blow } = me;
  if (blow?.mode === 'hug') return mimeHands(blow)[me.hand];
  const chest = chestOf(me), guard = beside(chest, me.angle, 32, me.hand * 15);
  const goal = blow?.body ?? (blow?.mode === 'sway' ? armsOf(blow.foe)[blow.foe.openHand].hand : null);   // 집으려는 무기나 노리는 파란 팔
  const to = goal ? polar(chest, aimAt(chest, goal), Math.min(dist(chest, goal), blow.body ? STEEL.pull : RULES.arm)) : polar(chest, me.angle, me.tool === 'dagger' ? STEEL.reach : RULES.arm);
  return lerp(guard, to, p);
}
/* 칼의 클릭: 언제나 정면으로 찌릅니다(SWING.slice). 그인 적은 즉발로 깎이고 피를 흘리며, 그동안 느립니다(wound). */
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
const outOf = b => { const { hit, end } = blowTimes(b); return b.t < hit && !b.done ? b.p : b.far * (1 - Ease.cubicInOut(span(b.t, hit, end))); };
// 팔이 파란 적이 있을 때 누르면, 거두던 손발을 기다리지 않고 반대쪽 손이 바로 나갑니다
const grabNow = o => { const { queued } = fight.me; return o.done && ['kick', 'rob'].includes(queued) && fight.foes.some(f => f.open); };   // Q와 F만 거두기를 기다리지 않습니다. 이어 누른 잽은 다 거둔 뒤에 나갑니다
function strikeOn(dt) {
  const me = fight.me, b = me.blow, before = b.p, { hit, end } = blowTimes(b);
  b.t += dt;
  if (!b.done) {
    b.p = Ease.cubicOut(Math.min(1, b.t / hit));
    b.was = before;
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
function punchHit() {                         // 나와 적이 다 움직인 뒤에 봅니다. 파란 팔을 노린 손(sway)만 판정이 있고, 허공 잡기와 던지거나 집는 손은 다 뻗으면 끝입니다
  const b = fight.me.blow;
  if (!b || b.done || b.was === undefined) return;
  if (b.mode === 'sway') { swayHit(b); return; }
  if (b.p >= 1) { b.done = true; if (b.body) pull(b.body); }
}
/* 맞은 적은 걷거나 쉬거나 당기거나 거두던 중이거나 모두 비틀거리고, 그동안 또 맞으면 더 비틀거립니다. 이미 뻗은 공격만 끊기지 않습니다.
   한 명을 계속 때려 묶어 둘 수 있지만, 그동안 다른 적은 막지 못합니다. */
function land(foe, angle, cut = null) {       // cut은 던진 무기나 총에 맞은 것('thrown', 'shot')
  const at = headOf(foe);
  fumble(foe);                                // 줍던 무기는 놓칩니다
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
/* 무기 든 적의 파란 팔에 F(swayHit가 부릅니다): 무엇을 들었든 같은 동작으로 뺏고, 소총만 개머리판으로 쳐내며 뺏습니다(flow.js). 뺏기는 적을 깎지도 넘어뜨리지도 않습니다.
   맨손인 적의 파란 팔에는 F가 듣지 않습니다. 메치기(toss)는 스페이스로 붙잡은 뒤 스페이스입니다(pinToss). */
function counter(foe) {
  if (armed(foe)) flowInto(foe, foe.def.tool === 'rifle' ? 'wrest' : 'snatch');
}
/* 업어치기(붙잡은 맨손인 적에게 스페이스, pinToss): 확 끌어당기며 등을 돌리고(pull), 어깨 위로 거꾸로 뒤집어 넘겨(flip), 바닥에 메친 채 잠깐 누릅니다(hold).
   버티는 수와 상관없이 끝납니다. 쥐던 무기는 옆에 내려놓고 맨손으로 메칩니다. 메치는 동안 발과 머리는 제자리에 멈춥니다.
   무적이 아닙니다. 그동안 발이 묶이는데 다른 적은 평소처럼 덤빕니다. 맞아도 끝까지 메치고, 쓰러지면 놓칩니다(loseGrip). */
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
// 때리는 도중에 누른 것은 끝나자마자 나갑니다. queued는 클릭이면 true, Q면 'kick', E면 'hand', 스페이스면 'hug', F면 'rob'(뺏기)이나 'pick'(줍기)이나 'lay'(내려놓기)
function next() {
  const { me } = fight, { queued } = me;
  me.queued = false;
  dropStub();                                 // 이어서 누른 것은 맨손으로 합니다
  if (queued) queued === 'kick' ? kick() : queued === 'hand' ? useHand() : queued === 'hug' ? hugGrab() : typeof queued === 'string' ? pickUp(queued) : strike();
}
