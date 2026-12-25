// 맨손: 때리기와 업어치기

/* ───────── 때리기 ─────────
   누른 순간 마우스가 있는 쪽으로 곧게 지릅니다. 적을 골라 주지 않고, 그려진 주먹이 머리에 실제로 닿아야 맞습니다.
   주먹은 처음 닿은 머리에서 멈추고 돌아옵니다. 마지막 한 대를 맞으면 그 자리에 털썩 쓰러집니다. */
const BLOW = { hit: 0.09, end: 0.41 };   // 다 뻗는 때, 다 거두는 때(적의 주먹처럼 0.32초 동안 거두고, 그동안은 다시 지르지 못합니다). 뻗는 거리는 RULES.arm입니다. 처음 값이면 머리끼리 105쯤에서 닿습니다
const mouseAngle = () => aimAt(fight.me, vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom));
function strike() {
  const me = fight.me;
  if (fight.lost) { if (fight.wait > 0.7) callFoes(); return; }
  fight.on = true;
  if (me.shield) {                            // 붙잡은 채로: 칼과 몽둥이는 휘저어 겁을 주고, 총은 어깨 너머로 쏩니다. 팔을 꺾어 붙든 채로는 남은 손의 주먹이나 칼로 마우스 쪽을 때립니다. 끌어안은 맨손은 붙잡은 적의 옆머리를 때립니다
    const { snap, t, wave, lock } = me.shield;
    if (snap !== undefined || me.shield.spin || me.shield.cast || me.shield.trade || t < SHIELD.pull) return;
    if (lock) { me.tool === 'pistol' && loaded() ? shootLocked() : jab(); return; }
    if (melee()) { if (!wave || wave.t > WAVE.again) me.shield.wave = { t: 0, dir: wave ? -wave.dir : 1 }; }
    else if (me.tool === 'pistol') { if (me.shot) me.queued = true; else shoot(); }
    else if (!me.shield.sock && !me.shield.foe.dead) me.shield.sock = { t: 0 };
    return;
  }
  if (holding()) return;                      // 업어치거나 칼을 뺏는 동안 누른 것은 쌓아 두지 않습니다
  if (waitBlue('tap')) return;
  const blue = blueNear();
  if (blue) letLoose();
  if (acting()) { me.queued = true; return; }
  if (blue) { swayStrike(blue); return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  if (me.shot) { me.queued = true; return; }
  if (me.tool === 'pistol') { shoot(); return; }
  endSlip(me.slip);
  if (me.tool === 'katana') { const late = reeling(); late ? duel(late, true) : swingWith('katana'); return; }
  if (me.tool === 'bat') { swingWith('bat'); return; }
  if (me.tool === 'dagger' && !stabNow()) { swingWith('slice'); return; }   // 이번에 죽을 적이 아니면 긋습니다
  me.hand = me.tool || me.parry ? 1 : -me.hand;   // 칼은 오른손에 있고, 총을 비트는 손은 왼손입니다
  me.blow = { t: 0, p: 0, far: 1, done: false, form: me.tool === 'dagger' ? nextForm() : null, at: myFist(0) };   // far는 주먹이 나아간 데까지. 머리에 닿으면 거기서 멈춥니다
  sound.punch();
}
// 때리는 주먹의 자리. p는 0(겨눔)에서 1(다 뻗음)까지입니다. 그림과 판정이 함께 씁니다
function myFist(p) {
  const { me } = fight, { blow } = me, chest = chestOf(me), rest = beside(chest, me.angle, 32, me.hand * 15);
  const goal = blow?.body ?? (['sway', 'snatch'].includes(blow?.mode) ? armsOf(blow.foe)[blow.foe.openHand].hand : null);   // 집으려는 무기나 노리는 파란 팔
  const to = goal ? polar(chest, aimAt(chest, goal), Math.min(dist(chest, goal), blow.body ? STEEL.pull : RULES.arm)) : polar(chest, me.angle, me.tool === 'dagger' ? STEEL.reach : RULES.arm);
  return polar(lerp(rest, to, p), me.angle + TAU / 4, curve('bow', 'carry', p));
}
/* 칼의 클릭: 처음 닿을 적이 그 한 번에 죽으면 찌르고(FORMS, gut), 아니면 쉭 긋습니다(SWING.slice). 한 번 그으면 처음 버티던 수의 절반이 깎여서, 버티는 수가 얼마든 두 번이면 죽습니다.
   흘려서 팔이 파란 적은 언제나 한 번에 죽습니다(sever). */
const cutOf = foe => Math.ceil(foe.full / 2);
const fatal = foe => foe.open > 0 || foe.hp <= cutOf(foe);
function stabNow() {                          // 지금 손을 뻗으면 처음 닿는 적이 그 한 번에 죽는지. 때리면서 숙이는 만큼은 더 닿습니다. 찌르는 꼴마다 길이 조금씩 달라서, 살짝 스칠 자리는 세지 않고 넓게 긋게 둡니다(sure)
  const { me } = fight, { hand } = me, near = fight.foes.filter(f => !f.caught && dist(me, f) < 190), sure = HEAD_R - 9;
  let foe = null;
  me.hand = 1;
  for (let i = 1; i <= 12 && near.length && !foe; i++) {
    const at = polar(myFist(i / 12), me.angle, i * 0.6), angle = steelAngle(i / 12);
    foe = near.find(f => f.open && (touchesArm(at, f) || bladeOnArm(at, angle, f))) ?? near.find(f => dist(at, foeHead(f)) < FIST_R + sure * f.size || touchesTool(foeHead(f), 'blade', at, angle, HELD_SCALE, sure));
  }
  me.hand = hand;
  return !!foe && fatal(foe);
}
function gash(foe, way, push) {               // 칼에 그인 적: 하던 것이 끊기고 비틀거리며 조금 밀려납니다. way는 칼이 지나간 쪽
  const from = aimAt(fight.me, foe);
  foe.hp -= cutOf(foe);
  Object.assign(foe, { flash: 0.12, stun: Math.max(foe.stun, foe.def.daze), ...HALT, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  splashAt(foeHead(foe), way, 12);
  sound.cut();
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
const outOf = b => b.off || b.t < BLOW.hit && !b.done ? b.p : b.far * (1 - Ease.cubicInOut(span(b.t, BLOW.hit, BLOW.end)));
// 팔이 파란 적이 있을 때 누르면, 거두던 손발을 기다리지 않고 반대쪽 손이 바로 나갑니다
const grabNow = o => { const { queued } = fight.me; return o.done && [true, 'hand', 'kick', 'rob'].includes(queued) && fight.foes.some(f => f.open); };
function strikeOn(dt) {
  const me = fight.me, b = me.blow, before = b.p, hug = b.mode === 'steal', { hit, end } = hug ? HUG : BLOW, home = b.off && rewind(b, dt);
  if (!b.off) b.t += dt;
  if (!b.done) {
    b.p = hug ? Ease.quadIn(span(b.t, HUG.open, hit)) : Ease.cubicOut(Math.min(1, b.t / hit));
    b.was = before;
  }
  if (b.off ? !home : !b.done || b.t < end && !(b.t >= hit && grabNow(b))) return;   // 화면이 끊겨도 다 뻗은 주먹은 한 번 보고 끝냅니다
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
  if (!b || b.done || b.off || b.was === undefined) return;
  if (b.mode === 'steal') { hugHit(b); return; }
  if (b.mode === 'sway' || b.mode === 'snatch') { swayHit(b); return; }
  const now = myFist(b.p);
  for (let i = 1; i <= n; i++) {
    const at = lerp(b.at, now, i / n), cuts = f => me.tool === 'dagger' && touchesTool(foeHead(f), 'blade', at, bladeAngle(mix(b.was, b.p, i / n)), HELD_SCALE);
    const foe = b.mode === 'throw' || b.body ? null : fight.foes.find(f => f.open && (touchesArm(at, f) || me.tool === 'dagger' && bladeOnArm(at, bladeAngle(mix(b.was, b.p, i / n)), f))) ?? fight.foes.find(f => cuts(f) || dist(at, foeHead(f)) < FIST_R + HEAD_R * f.size);
    if (!foe) continue;
    Object.assign(b, { done: true, far: mix(b.was, b.p, i / n) });
    land(foe, me.angle, me.tool === 'dagger' && 'stab');
    return;
  }
  b.at = now;
  if (b.p >= 1) { b.done = b.back = true; if (b.body) pull(b.body); }
}
/* 맞은 적은 걷거나 쉬거나 당기거나 거두던 중이거나 모두 비틀거리고, 그동안 또 맞으면 더 비틀거립니다. 이미 뻗은 공격만 끊기지 않습니다.
   한 명을 계속 때려 묶어 둘 수 있지만, 그동안 다른 적은 막지 못합니다. */
function land(foe, angle, cut = null) {       // cut은 칼이나 총에 맞은 것('stab', 'thrown', 'shot'). 던진 칼과 총은 버티는 수와 상관없이 끝내고, 찌르기는 이번에 죽을 적만 끝냅니다
  const me = fight.me, at = headOf(foe);
  if (foe.open) { counter(foe); return; }
  if (cut === 'stab' && !fatal(foe)) { gash(foe, angle, SWING.slice.push); return; }   // 찌르러 나간 손에 다른 적이 끼어들었을 때
  if (cut === 'stab' && foe.down) { cut = 'shot'; splashAt(at, angle, 14); sound.stab(); }   // 누운 적은 그 자리에서 찔러 끝냅니다
  if (cut === 'stab') { gut(foe, angle); return; }
  foe.hp = cut ? 0 : foe.hp - 1;
  foe.flash = 0.12;
  if (foe.act?.phase !== 'out') {
    foe.push = polar(vec(0, 0), angle, 20);
    Object.assign(foe, { stun: foe.def.daze, act: null, turn: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0 });
  }
  sparkAt(at, angle, 5, COLOR.ink);
  sound.land();
  if (foe.hp > 0) return;
  drop(foe, cut, angle);
}
/* 반격(파란 팔): 클릭은 쥔 무기를 바꾸지 않고, F(take)는 끝내면서 적의 무기로 바꿔 듭니다. 맨손의 클릭만 멀리 밀어 넘어뜨리고, 나머지는 한 번에 끝납니다. 일본도는 손을 뻗지 않고 바로 벱니다(swayStrike).
     맨손    클릭 밀어내며 치기(brush)   F 업어치기(toss)
     칼      클릭 손목 찢기(sever)       F 손목 찢기
     몽둥이  클릭 칼리 막대기(kali)      F 머리 때리기(whip)
     일본도  클릭 손목 베기(duel)        F 손목 자르기
     권총    클릭 깡깡 때리기(whip)      F 깡깡 때리기 */
function counter(foe, take = false) {
  const { tool } = fight.me;
  if (tool === 'pistol') whip(foe, take);
  else if (tool === 'bat') take ? whip(foe, true) : flowInto(foe, 'kali');
  else if (tool) sever(foe, take);
  else take ? toss(foe) : flowInto(foe, 'brush');
}
/* 업어치기(맨손의 F): 확 끌어당기며 등을 돌리고(pull), 어깨 위로 거꾸로 뒤집어 넘겨(flip), 바닥에 메친 채 잠깐 누릅니다(hold).
   버티는 수와 상관없이 끝납니다. 칼이나 총을 든 적이면 손목을 쥔 채 빼앗아, 메친 뒤 오른손에 고쳐 쥡니다. 메치는 동안 발과 머리는 제자리에 멈춥니다.
   무적이 아닙니다. 그동안 발이 묶이고 피하지도 못하는데 다른 적은 평소처럼 덤벼서, 여유가 있을 때 쓰는 기술입니다. 급할 때는 붙들어 끝내는 QQ가 낫습니다. 맞아도 끝까지 메치고, 쓰러지면 놓칩니다(loseGrip). */
const TOSS = { pull: 0.13, flip: 0.27, hold: 0.14, near: 30, far: 116 };   // 세 토막의 시간, 끌어당긴 거리, 떨어지는 거리
function toss(foe) {
  const me = fight.me, turn = aimAt(me, foe), prize = drop(foe);   // prize는 방금 놓친 무기. 바닥 대신 내 손으로 옵니다
  fight.knives = fight.knives.filter(o => o !== prize);
  closeArms();     // 한 번에 한 명만 메칩니다. 다음 사람은 다시 흘려야 합니다
  const body = fight.bodies.at(-1), grip = foe.openHand, side = -grip;   // 잡은 팔(grip)을 같은 쪽 어깨에 걸치고, 그 안쪽으로 돌아 들어갑니다
  Object.assign(body, { pose: LAID, side: 1, grip, flip: 0, angle: turn + Math.PI, toss: { t: 0, turn, side, from: dist(me, foe), go: 0, prize } });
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
  if (toss.prize) { Object.assign(me, { tool: toss.prize.tool, rounds: toss.prize.rounds ?? 0, hand: 1 }); sound.ready(); }
  o.toss = me.grab = null;
  next();
}
function loseGrip() {                         // 메치다 내가 쓰러지면, 넘기던 적은 그 자리에 떨어지고 뺏던 무기는 그 옆에 떨어집니다
  const { me } = fight, o = me.grab;
  if (!o) return;
  const { prize, down } = o.toss;
  Object.assign(o, { toss: null, flip: 0.75, size: 1, ...(!down && { t: DROP_TIME }) });
  if (!down) sound.slam();
  if (prize) { const to = polar(o, o.angle + TAU / 4, 40); fence(to); layKnife({ ...prize, x: o.x, y: o.y, from: vec(o.x, o.y), to, t: 0 }); }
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
  if (queued) queued === 'kick' ? kick() : queued === 'hand' ? useHand() : typeof queued === 'string' ? pickUp(queued) : strike();
}
