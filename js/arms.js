// 무기: 줍고 바꾸고 던지고 뺏기, 칼과 총으로 파란 팔을 받아치기

/* 팔이 파란 적에게는 누구든, 내가 무엇을 쥐었든 똑같습니다. E는 팔을 꺾어 붙들고(seize), Q는 걷어차 멀리 밀쳐 내는 강한 반격이고, 클릭은 쥔 무기로 받아치고, F는 맨손인 적이면 업어치고 무기를 들었으면 뺏습니다(counter).
   팔을 꺾어 붙든 채 Q는 끝내기, E는 방패로 돌려세우기(toShield)이고, 방패를 붙든 채 다시 E를 누르면 휘돌려 던집니다(whirl). 파란 팔이 없으면 E는 쥔 무기를 던집니다.
   칼을 쥐면 때리기가 긋기와 찌르기로 바뀌고 두 번에 쓰러뜨립니다. 다시 누르면 마우스 쪽으로 던지고, 맞은 적은 한 번에 쓰러집니다.
   쓰러진 적에게 꽂힌 칼과 빗나간 칼, 쓰러진 적이 놓친 칼은 가까이서 F로 집어 다시 씁니다(pickUp).
   총을 쥐면 때리기가 쏘기로 바뀌고, 맞은 적은 한 발에 쓰러집니다. 던진 총은 주먹 한 대만큼만 아픕니다.
   몽둥이를 쥐면 때리기가 넓게 휘두르기로 바뀌어, 닿은 적을 모두 밀쳐 냅니다. 주먹만큼만 아프고, 맞힌 수만큼 닳아 부러집니다(BREAK). 던진 몽둥이도 한 대만큼 깎고 밀쳐 냅니다.
   꺾어 붙든 적을 방패로 돌려세울 때, 칼이나 몽둥이를 쥐고 있으면 적의 무기는 바닥에 떨어집니다. 총을 쥐고 총 든 적을 붙잡으면 쥐던 총은 옆에 버리고 그 총으로 바꿉니다. 팔을 꺾어 붙든 채 F를 누르면 그 손의 무기와 맞바꿉니다(trade). */
const STEEL = { reach: 48, far: 620, fly: 1.1, pull: 100 };   // 찌를 때 가슴에서 손까지, 던진 칼이 나는 거리와 시간, 꽂힌 칼을 뽑을 수 있는 거리
const holding = () => !!(fight.me.grab || fight.me.flow || fight.me.gut || fight.me.cut || fight.me.whip || fight.me.duel || fight.me.stagger);   // 업어치거나 반격으로 끝내거나, 뿌리쳐져 굳은 동안. 걷거나 때리지 못합니다
const guarded = () => false;                  // 맞지 않는 동작은 이제 없습니다. 업어치기도, 뺏기도, 파란 팔에 Q도 다른 적에게 그대로 드러납니다
const edged = () => bladed(fight.me.tool);
const bladed = tool => tool === 'dagger' || tool === 'katana';
const melee = () => !!fight.me.tool && !gunTool(fight.me.tool);   // 칼이나 몽둥이를 쥐었는지
const counted = tool => gunTool(tool) || tool in BREAK;   // 쓸 수 있는 수가 정해진 무기
const armed = foe => !!foe.def.tool;          // 뺏을 무기를 든 적
const steelAngle = (p, tool = fight.me.tool) => fight.me.angle - (tool === 'katana' ? 0.16 : tool === 'bat' ? 0.4 : 0.5) * (1 - p);   // 쥔 칼이나 몽둥이의 방향. 겨눌 때는 안쪽을 보고, 찌르면 곧아집니다
const worth = (tool, rounds = 0) => tool !== fight.me.tool || !cheating('endless') && rounds > fight.me.rounds;   // 쥔 것과 바꿀 만한 무기인지. 같은 무기는 더 오래 쓸 수 있을 때만입니다
// 지금 F로 집을 수 있는 무기. 쓰러진 적에게 꽂혔거나 바닥에 떨어진 것입니다. 파랗게 보입니다. 빈 총은 맨 나중이고, 무기를 쥐고 있으면 바꿀 것 없는 같은 무기는 빼고 봅니다
function stuckKnife() {
  const me = fight.me;
  if (me.shield || me.pin || fight.lost || holding()) return null;   // 붙잡고 있는 동안은 주울 수 없어서 파랗게 켜지지도 않습니다
  return looseArms().filter(o => dist(me, o) < STEEL.pull && (!me.tool || worth(kindOf(o), o.rounds))).sort((a, b) => (a.rounds === 0) - (b.rounds === 0) || dist(me, a) - dist(me, b))[0] ?? null;
}
function pull(body) {
  if (body.pulled) return;
  body.pulled = true;
  fight.knives = fight.knives.filter(o => o !== body);
  Object.assign(fight.me, { tool: body.stuck ?? body.tool, rounds: body.rounds ?? 0, raise: { t: 0 } });
  sparkAt(body, aimAt(body, fight.me), 6, COLOR.orange);
  sound.ready();
}
/* 뺏기와 줍기와 내려놓기(F): 파란 팔이 있으면 그 적의 무기를 뺏거나, 맨손이면 업어칩니다(counter). 없으면 파랗게 보이는 무기로 손을 뻗어 집습니다. 무기를 쥐고 있으면 그 자리에 내려놓고 바꿔 듭니다. 집을 것이 없으면 쥔 무기를 옆에 내려놓고 맨손이 됩니다.
   때리는 도중에 누르면, 누를 때 하려던 것(plan)을 끝나고 나서 합니다. 바꿔 들려다 멀어졌다고 쥔 것을 내려놓지는 않습니다. */
function pickUp(plan) {
  const { me } = fight, item = plan === 'lay' ? null : stuckKnife();
  if (me.shield && !fight.lost) { trade(); return; }   // 팔을 꺾어 붙들었으면 그 손의 무기와 맞바꿉니다
  if (me.pin && !fight.lost) { pinTrade(); return; }   // 팔을 붙잡았어도 그 손의 무기와 맞바꿉니다
  if (fight.lost || holding()) return;
  const blue = (!plan || plan === 'rob') && blueNear(armed);   // 맨손인 적의 파란 팔에는 F가 듣지 않습니다. 메치기는 스페이스로 붙잡은 뒤 스페이스입니다
  if (blue) {
    letLoose();
    if (acting()) { me.queued = 'rob'; return; }
    if (armed(blue)) blue.openHand = blue.hand;
    swayStrike(blue, true);
    return;
  }
  if (plan === 'rob' || !item && (plan === 'pick' || !me.tool)) return;
  if (acting()) { me.queued = item ? 'pick' : 'lay'; return; }
  if (!item) { layDown(); return; }
  fight.on = true;                            // 대치 중에 내려놓은 무기로 다시 손을 뻗으면 싸움이 시작됩니다
  if (me.tool) putDown();
  Object.assign(me, { tool: null, shot: null, raise: null, lay: null, angle: aimAt(me, item), hand: 1 });
  sound.slip();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'pick', body: item, at: myFist(0) };
}
const restSlant = () => { const { me } = fight; return gunTool(me.tool) ? gripOf(me).angle : (me.tool === 'katana' ? swordRest().angle : steelAngle(0)) + (me.splay ?? 0) + 1.2 * me.up; };   // 쥐고만 있는 무기의 그려진 방향
function putDown(angle = restSlant()) {       // 쥔 무기를 옆에 내려놓습니다. 남은 총탄과 내구도는 그대로이고, 다시 주울 수 있습니다
  const { me } = fight, { tool, rounds } = me, from = handsOf(me, chestOf(me))[1], to = beside(me, me.angle, 14, 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, tool, rounds: counted(tool) ? rounds : undefined, mine: true });
  return { from, to };
}
/* 내려놓는 손: 쥔 채로 바닥까지 갔다가(down), 놓고 제자리로 돌아옵니다(end). 보이기만 하는 것이라 그동안에도 걷고 때릴 수 있습니다. */
const LAY = { down: 0.11, end: 0.3 };
function layDown() {
  const { me } = fight, reach = reachOf(me);
  Object.assign(me, { lay: { t: 0, reach, ...putDown() }, tool: null, shot: null, raise: null, hand: 1 });
  sound.lay();
}
function layOn(dt) {
  const { me } = fight;
  if (me.lay && (me.lay.t += dt) >= LAY.end) me.lay = null;
}
function layHands({ t, from, to, reach }, hands) {   // 오른손은 무기를 따라갔다가, 왼손은 받치던 자리에서 돌아옵니다
  const { me } = fight, at = blend(from, to, Math.min(t, LAY.down) / DROP.knee);
  return { [-1]: blend(offBody(me, reach[-1]), hands[-1], Ease.cubicOut(Math.min(1, t / 0.15))), 1: blend(at, hands[1], Ease.cubicInOut(span(t, LAY.down, LAY.end))) };
}
/* 스페이스: 바라보는 쪽(HUG.wide 안, HUG.far까지)에서 가장 가까운 적을 아무 조건 없이 껴안듯 잡아 팔을 꺾어 붙듭니다. 당기거나 뻗던 공격도 끊깁니다.
   쓰러졌거나 날아가는 적은 잡지 않습니다. 아무도 없으면 그쪽으로 손만 뻗고 맙니다. 팔을 꺾어 붙든 채 누르면 돌려세워 방패로 삼습니다. 잡기는 스페이스로만 합니다 */
const HUG = { far: 140, wide: 0.7 };
function hugGrab() {
  const { me } = fight;
  if (fight.lost || holding()) return;
  fight.on = true;
  if (me.pin) { pinToss(); return; }          // 붙잡은 채 스페이스를 다시 누르면 메칩니다(업어치기)
  if (me.shield) { const s = me.shield; if (s.lock && !s.foe.dead && !handsFull(s) && s.t >= SHIELD.pull) toShield(); return; }
  if (acting()) { me.queued = 'hug'; return; }
  const foe = blueNear();                     // 팔이 파란 적만 꺾을 수 있습니다
  letLoose();
  keepOpen();
  me.hand = me.tool ? -1 : 1;
  if (!foe) { me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'hug', foe: null, at: myFist(0) }; sound.slip(); return; }
  pinGrab(foe);
}
/* 파란 팔 붙잡기: 돌아서지 않고 보던 쪽을 그대로 보면서, 가까운 쪽 손으로 그 팔을 붙잡습니다.
   붙잡힌 적은 몸은 하던 자세 그대로 굳고, 붙잡힌 팔만 부들부들 떱니다(handsOf). 시간이 지나도 풀리지 않고, 내가 걸으면 적이 질질 끌려옵니다(나는 느려짐). 스페이스를 다시 누르면 메치고, 내가 맞으면 놓습니다 */
const PIN = { reach: 62, slow: 0.5, shiver: 2.4, grab: 0.07, tug: 0.16, jerk: 12, settle: 0.34, turn: 6, lock: false, arm: 58 };   // arm: 붙잡힌 팔이 펼 수 있는 길이(어깨에서 손까지)   // lock: 앞쪽 적을 팔꺾기 모양으로 잡을지(꺼 둠)   // turn: 붙잡은 채 마우스 쪽으로 도는 빠르기(평소 30)
/* 잡을 때 내가 적 쪽을 보고 있으면(정면) 팔꺾기 모양(lock): SHIELD.pull초에 적이 내 앞 옆자리(LOCKED)로 끌려와 나를 보고, 손목이 비틀려 제 가슴 앞 옆에 오고, 몸이 쏠렸다 숙인 채 멈춥니다(settle까지).
   적과 반대쪽을 보고 있으면 적은 팔을 뻗은 채 굳고, 그 손목째 reach까지 끌려옵니다.
   reach 붙잡은 손이 내 가슴에서 떨어질 수 있는 거리(더 멀어지면 끌려옴), slow 끄는 동안 내 걸음, shiver 붙잡힌 팔이 떠는 크기,
   grab 내 손이 그 손목까지 뻗는 시간(expoOut), tug 붙잡은 뒤 적을 reach까지 홱 끌어당기는 시간, jerk 끌려올 때 적의 고개가 앞으로 쏠리는 정도 */
const pinShake = p => beside(vec(0, 0), p.foe.angle, Math.sin(p.t * 61) * PIN.shiver, Math.sin(p.t * 49) * PIN.shiver);   // 붙잡힌 팔이 떠는 만큼(handsOf)
const pinAt = p => armsOf(p.foe)[p.hand].hand;   // 붙잡은 적의 손(떠는 것까지)
const pinMine = p => { const { me } = fight, s = me.art?.free && me.art; return s ? beside(vec(s.o.x + s.lean.x * 0.58, s.o.y + s.lean.y * 0.58), s.a, p.local[0], p.local[1]) : beside(chestOf(me), me.angle, p.local[0], p.local[1]); };   // 때리는 동안은 몸이 틀리고 쏠려도 때리기 전 자세를 기준으로 삼아, 붙잡힌 팔이 휘둘리지 않습니다   // 자리 잡은 뒤 내 손이 가려는 자리: 내 몸을 따라 돕니다. 실제 내 손은 붙잡힌 손에서 떨어지지 않습니다(pinHold)
const pinShoulder = (p, o) => polar(chestOf(o), o.angle + TAU / 4, p.hand * 24 * o.size);
const pinLong = p => { const o = p.foe, L = PIN.arm * o.size; return mix(Math.max(L, p.span), L, Ease.cubicInOut(span(p.t, p.capT, p.capT + 0.25))); };   // 붙잡힌 팔이 펼 수 있는 길이. 자리 잡을 때 더 길게 뻗어 있었으면 0.25초에 걸쳐 제 길이로 줄어듭니다
function pinReachOf(p, o = p.foe) {           // 자리 잡은 뒤: 붙잡힌 손(hand)과 내가 쥔 곳(grip). 둘 다 어깨에서 내 손 쪽 한 줄 위에 있습니다
  const mine = pinMine(p), sh = pinShoulder(p, o), d = dist(sh, mine), way = aimAt(sh, mine), L = pinLong(p);
  return { hand: polar(sh, way, clamp(d * p.ratio, Math.min(d, L), L)), grip: polar(sh, way, Math.min(d, L)) };   // 팔은 L보다 길어지지 않습니다. 내 손이 멀어지면 쥔 곳이 손 쪽으로 미끄러지고, 다 펴지면 끌려옵니다(pinOn)
}
const pinFollow = (p, o) => pinReachOf(p, o).hand;
const pinWrist = p => { const at = pinAt(p), s = pinShake(p); return vec(at.x - s.x, at.y - s.y); };   // 떨지 않는 셈 친 적의 손(무기 맞바꿀 때 뻗는 곳)
const armLine = a => [a.shoulder, a.joint, a.hand];
function nearOnArm(arm, to) {                 // 팔(어깨-팔꿈치-손)에서 to에 가장 가까운 곳: { seg 0 위팔 1 아래팔, u 그 마디의 어디쯤, at, d }
  const pts = armLine(arm);
  return [0, 1].map(seg => { const a = pts[seg], b = pts[seg + 1], l = dist(a, b) ** 2 || 1, u = clamp(((to.x - a.x) * (b.x - a.x) + (to.y - a.y) * (b.y - a.y)) / l, 0, 1), at = lerp(a, b, u); return { seg, u, at, d: dist(at, to) }; }).sort((x, y) => x.d - y.d)[0];
}
const pinHold = p => { if (p.local) return pinReachOf(p).grip; const pts = armLine(armsOf(p.foe)[p.hand]), { seg, u } = p.on, at = lerp(pts[seg], pts[seg + 1], u), s = pinShake(p), k = (seg + u) / 2; return vec(at.x - s.x * k, at.y - s.y * k); };   // 내 손이 쥐는 자리: 붙잡을 때 내 손에 가장 가까웠던 팔의 한 곳. 떠는 것은 손 쪽일수록 크고, 내 손은 떨지 않습니다
function pinGrab(foe) {
  const { me } = fight, hand = armSide(foe), arm = armsOf(foe)[hand], mine = handsOf(me, chestOf(me)), near = [1, -1].map(side => ({ side, ...nearOnArm(arm, mine[side]) })).sort((x, y) => x.d - y.d)[0], at = near.at;   // 내 두 손 가운데 그 팔에 더 가까운 손이, 그 팔에서 가장 가까운 곳을 잡습니다. 잡을 때마다 달라집니다
  const a = aimAt(me, foe), lock = PIN.lock && Math.abs(bend(me.angle, a)) < TAU / 4;   // PIN.lock이면 적이 내 앞쪽에 있을 때 팔꺾기 모양입니다. 지금은 언제나 팔을 편 모양입니다
  me.pin = { foe, hand, side: near.side, on: { seg: near.seg, u: near.u }, t: 0, far: dist(chestOf(me), at), leash: lock ? null : dist(chestOf(me), at), lock, a, from: vec(foe.x, foe.y), look: foe.angle, grip: at, local: null };   // local: 자리 잡은 뒤 내 손의 자리(내 가슴에서 앞, 옆)   // leash: 붙잡은 손이 내 가슴에서 이보다 멀어지면 끌려옵니다
  if (lock) me.pin.slant = slantOf(foe);
  Object.assign(foe, { freeze: 1e9, pinned: true }, lock && { act: null, after: null, stun: 0, jolt: null });   // 팔꺾기 모양이면 하던 공격이 끊깁니다. 굳어 있는 동안은 공격 예고도 가려집니다
  for (const f of fight.foes) if (f !== foe && f.open) f.open = 0;   // 붙잡고 있는 동안은 다른 팔이 파래지지 않습니다(ripeness)
  sound.slip();
}
function pinFree() {
  const { me } = fight, p = me.pin;
  if (!p) return;
  const { foe } = p, from = pinAt(p), alive = fight.foes.includes(foe) && !foe.dead && !foe.down && !foe.fly && !foe.caught;
  me.pin = null;
  if (!fight.foes.includes(foe)) return;
  Object.assign(foe, { freeze: 0, pinned: false, act: null, after: null, open: 0, rest: 0.3, turn: false });
  if (alive) { foe.wrist = { t: 0, hand: p.hand, from }; sound.slip(); }   // 놓여난 적은 팔을 뿌리치고, 아픈 손목을 부여잡고 잠시 못 싸웁니다
}
/* 놓여난 뒤: yank초에 붙잡혔던 팔을 옆구리로 홱 뿌리치고, hug초에 걸쳐 그 손목을 가슴 앞으로 끌어와 다른 손으로 감싸 쥡니다.
   end초까지 몸을 조금 숙인 채 손목을 쥐고 떨다가 다시 덤빕니다. moveFoe가 soreOn을, handsOf가 soreHands를 부릅니다 */
const SORE = { yank: 0.12, hug: 0.3, end: 1.4, bow: 16, shake: 1.4 };
function soreOn(foe, dt) {
  const s = foe.wrist;
  s.t += dt;
  foe.flash = Math.max(0, (foe.flash ?? 0) - dt);
  leanTo(foe, SORE.bow, dt, 10);
  if (s.t >= SORE.end) Object.assign(foe, { wrist: null, act: null, after: null, rest: 0.2, turn: false });
}
function soreHands(o, chest = chestOf(o)) {
  const { t, hand, from } = o.wrist, a = o.angle, k = Math.min(1, t / SORE.yank), m = Ease.cubicInOut(span(t, SORE.yank, SORE.yank + SORE.hug));
  const flung = beside(chest, a, 6, hand * 44), held = beside(chest, a, 22, hand * 4);   // 뿌리친 자리, 가슴 앞에서 쥐고 있는 자리
  const shake = m * SORE.shake, wob = vec(Math.sin(t * 53) * shake, Math.sin(t * 41) * shake);
  const sore = lerp(lerp(from, flung, Ease.expoOut(k)), held, m), grip = lerp(guardAt(o, -hand, chest), beside(chest, a, 28, hand * 2), Ease.cubicInOut(span(t, 0.05, SORE.yank + SORE.hug)));
  return { [hand]: vec(sore.x + wob.x, sore.y + wob.y), [-hand]: vec(grip.x + wob.x, grip.y + wob.y) };
}
function pinToss() {
  const { me } = fight, { foe, hand } = me.pin;
  me.pin = null;
  Object.assign(foe, { freeze: 0, pinned: false, openHand: hand });   // 붙잡았던 팔을 어깨에 걸쳐 메칩니다
  if (!fight.foes.includes(foe) || foe.dead || foe.down) return;
  toss(foe);
}
function pinTrade() {                         // 붙잡은 채 F: 빈손을 뻗어 붙잡힌 손의 무기와 내 무기를 맞바꿉니다(팔꺾기의 trade와 같은 때)
  const { me } = fight, p = me.pin, { foe } = p;
  if (p.trade || foe.dead || !(armed(foe) || me.tool)) return;   // 같은 무기끼리도 맞바꿉니다
  p.trade = { t: 0, done: false, from: p.side };   // from: 맞바꾸기 전에 붙잡고 있던 손
  sound.slip();
}
function pinTradeOn(p, dt) {
  const { me } = fight, { foe } = p, w = p.trade;
  w.t += dt;
  if (!w.done && w.t >= TRADE.take) {
    w.done = true;
    p.side = -1;                              // 무기는 늘 오른손에 쥐므로, 붙잡는 것은 왼손이 넘겨받습니다
    const { tool, rounds } = me, { def } = foe, left = foe.rounds ?? 0;
    if (tool) Object.assign(foe, { type: TYPE_OF[tool], def: spent(me) ? STUB : FOES[TYPE_OF[tool]], rounds: counted(tool) ? rounds : undefined, clip: gunTool(tool) ? Math.min(FOES[TYPE_OF[tool]].clip, rounds) : undefined, reload: 0, level: 0 });
    else Object.assign(foe, bared(foe));
    foe.dud = gunTool(tool) && !loaded();
    Object.assign(me, { tool: def.tool ?? null, rounds: left, shot: null, raise: null });
    sound.wrest();
    gunTool(me.tool) ? sound.draw() : sound.click();
  }
  if (w.t >= TRADE.end) p.trade = null;
}
function pinReach(p, hands) {                 // 맞바꾸는 동안의 내 손. 무기를 쥐는 오른손이 붙잡힌 손까지 갔다가 새 무기를 쥐고 돌아옵니다
  const { t, from } = p.trade, me = fight.me, chest = chestOf(me), wrist = pinWrist(p), near = polar(chest, aimAt(chest, wrist), Math.min(56, dist(chest, wrist)) - 8);   // 팔은 너무 길게 뻗지 않고, 손목 바로 앞까지만 갑니다
  if (t < TRADE.take) {
    const k = Ease.cubicOut(t / TRADE.take);
    if (from === -1) hands[1] = lerp(hands[1], near, k);   // 왼손으로 붙잡고 있었으면 오른손이 뻗습니다
    else hands[-1] = lerp(hands[-1], wrist, k);            // 오른손으로 붙잡고 있었으면 왼손이 와서 붙잡기를 넘겨받습니다
    return;
  }
  hands[1] = lerp(hands[1], from === -1 ? near : wrist, 1 - Ease.cubicInOut(span(t, TRADE.take, TRADE.end)));   // 새 무기를 쥔 오른손이 제자리로 돌아옵니다
}
function pinOn(dt) {                          // moveMe가 부릅니다
  const { me } = fight, p = me.pin, { foe } = p;
  p.t += dt;
  if (p.trade) pinTradeOn(p, dt);
  if ([me.flow, me.duel, me.cut, me.whip, me.gut].some(w => w?.foe === foe)) { p.broke = true; return; }   // 붙잡은 채 Q로 그 팔을 꺾는(무기를 들었으면 베거나 치는) 중입니다
  if (p.broke && fight.foes.includes(foe) && !foe.dead) { me.pin = null; Object.assign(foe, { freeze: 0, pinned: false }); return; }   // 다 꺾고 나면 그 팔을 놓습니다. 뿌리칠 힘은 없습니다
  if (!fight.foes.includes(foe) || foe.dead || foe.down || foe.fly || foe.caught || me.stagger) { pinFree(); return; }
  const before = p.t - dt;
  if (p.lock) {
    if (before < PIN.grab && p.t >= PIN.grab) sound.wrest();
    if (p.t < PIN.settle) {                   // 팔꺾기처럼 끌려와 나를 보고, 몸이 쏠렸다가 숙인 채 멈춥니다
      const k = Ease.cubicOut(Math.min(1, p.t / SHIELD.pull)), spot = beside(me, p.a, LOCKED[0], LOCKED[1] * -p.hand), surge = 12 * Math.sin(Math.PI * clamp((p.t - 0.06) / 0.26, 0, 1));
      Object.assign(foe, { x: mix(p.from.x, spot.x, k), y: mix(p.from.y, spot.y, k), angle: turnTo(p.look, p.a + Math.PI + 0.15 * p.hand, k) });
      foe.lean = beside(vec(0, 0), foe.angle, 26 + surge, p.hand * -4);
      fence(foe);
      return;
    }
    p.leash ??= dist(chestOf(me), pinHold(p));
  } else if (before < PIN.grab && p.t >= PIN.grab) { foe.jolt = { ...polar(vec(0, 0), aimAt(foe, me), PIN.jerk), t: 0, off: 0 }; sound.wrest(); }   // 손목이 잡히는 순간 고개가 내 쪽으로 쏠렸다 돌아옵니다(artSnap)
  if (!p.lock && p.t >= PIN.grab) p.leash = mix(p.far, Math.min(p.far, PIN.reach), Ease.cubicOut(span(p.t, PIN.grab, PIN.grab + PIN.tug)));
  if (!p.local && p.t >= (p.lock ? PIN.settle : PIN.grab + PIN.tug)) {   // 자리 잡은 뒤로는 내 손이 내 몸을 따라 돌고, 붙잡힌 손이 내 손을 따라가 팔 모양이 바뀝니다. 적의 몸은 돌지 않습니다
    const c = chestOf(me), h = pinHold(p), dx = h.x - c.x, dy = h.y - c.y, ca = Math.cos(me.angle), sa = Math.sin(me.angle);
    const sh = pinShoulder(p, foe), hand = pinWrist(p);
    p.span = dist(sh, hand);
    p.capT = p.t;
    p.ratio = clamp(dist(sh, hand) / Math.max(1, dist(sh, h)), 1, 4);   // 어깨에서 손까지가 어깨에서 쥔 곳까지의 몇 배인지   // 붙잡힌 팔이 닿는 거리. 자리 잡을 때 뻗어 있던 만큼은 늘 닿아서, 그때 손이 튀지 않습니다
    p.local = [dx * ca + dy * sa, -dx * sa + dy * ca];
  }
  const s = me.art?.free && me.art, chest = s ? vec(s.o.x + s.lean.x * 0.58, s.o.y + s.lean.y * 0.58) : chestOf(me), at = pinHold(p), far = dist(chest, at) - p.leash;   // 때리는 동안은 몸이 빠졌다 쏠려도 때리기 전 자리로 재서, 붙잡힌 적이 끌려 움직이지 않습니다
  if (far <= 0) return;
  const was = vec(foe.x, foe.y), pull = polar(vec(0, 0), aimAt(at, chest), far);   // 내가 멀어진 만큼 붙잡힌 팔째로 적이 질질 끌려옵니다. 자세는 굳은 그대로입니다
  foe.x += pull.x; foe.y += pull.y;
  fence(foe);
  stride(foe, was, dt);
}
function useHand() {
  const me = fight.me;
  if (fight.lost || holding()) return;
  fight.on = true;
  if (me.shield) { const s = me.shield; if (!handsFull(s) && s.t >= SHIELD.pull) whirl(); return; }   // E는 언제나 던지기입니다. 붙든 적(꺾었든 방패든 시체든)은 휘돌려 던집니다. 잡기는 스페이스로만 합니다
  if (!me.tool) return;                       // 쥔 무기를 던집니다. 맨손이면 아무것도 하지 않습니다
  if (acting()) { me.queued = 'hand'; return; }
  if (aiming()) me.angle = mouseAngle();
  keepOpen();
  me.hand = 1;
  if (me.tool !== 'dagger') {   // 크게 당겼다가 던집니다. rest는 당기기 시작하는 손의 자리(앞으로, 옆으로)와 칼의 방향입니다
    const chest = chestOf(me), { at, angle } = me.tool === 'katana' ? swordRest() : restOf(me.tool), far = dist(chest, at), way = aimAt(chest, at) - me.angle;
    Object.assign(me, { shot: null, raise: null, pitch: { t: 0, angle: me.angle, tool: me.tool, rest: [far * Math.cos(way), far * Math.sin(way), bend(me.angle, angle)] } });
    return;
  }
  const from = polar(chestOf(me), me.angle, 40);   // 칼은 손목으로 휙 던집니다
  fight.shots.push({ mine: true, tool: me.tool, from, to: polar(from, me.angle, STEEL.far), angle: me.angle, t: 0, time: STEEL.fly, x: from.x, y: from.y });
  me.tool = null;
  sound.swing();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'throw', foe: null, at: myFist(0), reach: reachOf(me) };   // reach는 두 손이 있던 자리
}
/* 크게 던지기: 당기는 동안에는(back까지) 마우스를 따라 겨누고, 팔이 앞으로 다 뻗는 순간 놓습니다(out). 옆으로 도는 휘두르기(Q)와 달리 보는 쪽의 한 줄 위에서만 움직입니다.
   총은 머리 뒤로 번쩍 치켜들었다가 위에서 아래로 곧게 내리꽂듯 뿌립니다.
   몽둥이는 어깨 뒤로 뺐다가 빙글빙글 돌게 뿌립니다. 맞은 적은 총에 맞은 것처럼 무기를 놓치고, 더 멀리 밀려납니다.
   일본도는 칼끝을 앞으로 둔 채 팔을 어깨 뒤로 훅 빼며 몸을 틀었다가, 창처럼 온몸으로 던집니다. 몽둥이와 일본도는 던질 때마다 내구도가 하나 답니다. */
const PITCH = {                               // end 풀려나는 때, twist 어깨가 틀어지는 각도, fly 날아가는 시간, path 다 당긴 손, 놓는 손, 놓고 난 손의 자리(앞으로, 옆으로)
  pistol: { back: 0.2, out: 0.27, end: 0.6, twist: 0.3, fly: 0.7, path: [[-44, 25], [80, 4], [58, -6]] },
  bat: { back: 0.2, out: 0.28, end: 0.62, twist: 0.6, fly: 0.75, path: [[-50, 32], [80, 4], [56, -14]] },
  katana: { back: 0.25, out: 0.32, end: 0.68, twist: 0.85, fly: 0.6, path: [[-64, 33], [88, 5], [56, -20]] },
};
PITCH.rifle = PITCH.pistol;                   // 소총도 권총처럼 던집니다
function pitchPose({ t, angle, tool, rest }) {   // 던지는 손의 자리, 치켜든 높이(lift 0~1, 높을수록 크게 그림), 총이 눕고 선 정도(tip 1은 앞을 향함, 0은 곧추섬, -1은 뒤를 향함), 어깨가 틀어진 정도
  const { back, out, end, path } = PITCH[tool], k = (from, till) => span(t, from, till), a = Ease.cubicOut(k(0, back)), b = Ease.quadIn(k(back, out)), c = Ease.quadOut(k(out, out + 0.1)), d = Ease.cubicInOut(k(out + 0.15, end));
  const [ahead, aside] = [32, 15].map((home, i) => mix(mix(mix(mix(rest[i], path[0][i], a), path[1][i], b), path[2][i], c), home, d)), up = b > 0 ? Math.sin(Math.PI * (0.5 + b / 2)) : a, gun = gunTool(tool);
  return { at: beside(chestOf(fight.me), angle, ahead, aside), angle: angle + rest[2] * (1 - a), lift: gun ? up : up * 0.4, tip: gun ? Math.cos(b > 0 ? 2.3 * (1 - b) : 2.3 * a) : 1, twist: (b > 0 ? mix(1, -1, b) : a) * (1 - d), free: a * (1 - b) };
}
function pitchOn(dt) {
  const { me } = fight, w = me.pitch, t = w.t, { back, out, end, twist, fly } = PITCH[w.tool];
  w.t += dt;
  if (w.t < back && aiming()) w.angle = mouseAngle();
  if (t < back && w.t >= back) sound.heave();
  me.angle = w.angle + twist * pitchPose(w).twist;
  if (t < out && w.t >= out) {
    const chest = chestOf(me), from = polar(chest, w.angle, 70);   // 날아가는 길은 가슴에서부터 살펴서, 바짝 붙은 적도 맞습니다
    fight.shots.push({ mine: true, tool: w.tool, rounds: counted(w.tool) ? me.rounds - (!gunTool(w.tool) && !cheating('endless') ? 1 : 0) : undefined, from, to: polar(from, w.angle, STEEL.far), angle: w.angle, t: 0, time: fly, x: chest.x, y: chest.y });
    me.tool = null;
    w.tool === 'katana' ? sound.slash() : sound.swing();
  }
  if (w.t < end) return;
  Object.assign(me, { angle: w.angle, pitch: null });
  next();
}
/* 밸런스 조절에서 고른 무기를 쥡니다. 꺼낸 무기는 가득 차 있습니다. 때리거나 메치는 도중에 골랐으면 손이 비는 대로 바꾸고(play.want), 쓰러져 있으면 그 무기로 다시 시작합니다. */
function askTool(tool) {
  play.picked = tool;
  if (fight.lost) { callFoes(); return; }
  play.want = { tool };
  takeTool();
}
function takeTool() {
  const { me } = fight, { want } = play;
  if (!want || fight.lost || holding() || me.shield || acting()) return;
  play.want = null;
  if (me.tool === want.tool) return;
  me.tool = want.tool;
  Object.assign(me, { rounds: FOES[TYPE_OF[me.tool]]?.ammo ?? 0, shot: null, raise: gunTool(me.tool) && !stopped() ? { t: 0 } : null, queued: false });
  sound.ready();
}
/* 찌르기: 적의 어깨를 잡아 확 끌어당기며 배에 끝까지 박고(sink), 적이 칼 위로 허리를 꺾은 채 멎었다가, 물린 칼을 떨며 당기다가(tug), 팍 뽑으면(hold~out) 배를 감싸고 무너집니다.
   모두 닿은 순간부터 잰 때이고, end에 풀려납니다. 그동안 발이 묶이고 무적도 아니라서, 다른 적에게 맞을 수 있습니다. */
const GUT = { sink: 0.06, tug: 0.3, hold: 0.45, out: 0.51, end: 0.75, again: 0.27, near: 88 };   // near는 끌어당긴 뒤의 거리
function gut(foe, turn) {
  const me = fight.me, far = dist(me, foe), way = aimAt(me, foe), form = me.blow?.form ?? nextForm(), start = me.swing ? swingPose(me.swing) : { at: myFist(me.blow?.far ?? 1), angle: bladeAngle(me.blow?.far ?? 1) };   // 긋던 칼이 이번에 죽을 적에 닿았으면 그 자리에서 이어서 찌릅니다
  Object.assign(foe, { ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { hand: 1, vx: 0, vy: 0, queued: false, gut: { t: 0, foe, form, late: form.twice ? 0.12 : 0, turn: way, from: vec(foe.x, foe.y), to: polar(me, way, Math.min(far, GUT.near)), start: start.at, slant: start.angle, deep: false, again: false, freed: false } });
  me.blow = me.swing = null;
}
function gutPose({ t, from, to, turn: way, start, slant, form, late }) {   // 칼을 쥔 손의 자리, 칼의 방향, 박혀 있는지. 그림이 씁니다
  const { me } = fight, turn = way + form.dir, sunk = Ease.quadIn(Math.min(1, t / GUT.sink)), out = Ease.cubicOut(clamp((t - GUT.hold - late) / (GUT.out - GUT.hold), 0, 1)), back = Ease.cubicInOut(clamp((t - GUT.out - late) / (GUT.end - GUT.out), 0, 1));
  const half = form.twice ? Math.sin(Math.PI * clamp((t - GUT.again + 0.12) / 0.12, 0, 1)) : 0;   // 두 번 찌를 때 반쯤 뺐다가 다시 박습니다
  const hit = form.twice && t >= GUT.again ? GUT.again : GUT.sink, jolt = t > hit && !out ? Math.sin((t - hit) * 110) * 5 * Math.max(0, 1 - (t - hit) / 0.15) ** 2 - half * 34 : 0;
  const pull = Ease.quadIn(clamp((t - GUT.tug - late) / (GUT.hold - GUT.tug), 0, 1)), body = polar(to, turn + Math.PI, pull * 9 + (pull && !out ? Math.sin(t * 95) * 1.6 * pull : 0));   // 물린 칼에 적의 몸까지 딸려 옵니다   // 박힌 순간의 충격이 손에 남아 잦아듭니다
  const grip = polar(body, turn + Math.PI, 24 - jolt), at = vec(mix(mix(start.x, grip.x, sunk), polar(grip, turn + Math.PI, 52).x, out), mix(mix(start.y, grip.y, sunk), polar(grip, turn + Math.PI, 52).y, out));
  const rest = beside(chestOf(me), me.angle, 32, 15);
  return { at: lerp(at, rest, back), angle: turnTo(turnTo(slant, turn, sunk), steelAngle(0), back), stuck: sunk === 1 && !out && half < 0.15, back, foe: lerp(from, body, sunk) };
}
function gutOn(dt) {
  const me = fight.me, w = me.gut, { foe, turn, to, form, late } = w, into = turn + form.dir;
  w.t += dt;
  me.angle = turn;
  if (!w.freed) {
    Object.assign(foe, gutPose(w).foe);
    foe.angle = turnTo(foe.angle, turn + Math.PI + (form.wring && w.t > 0.2 ? -0.75 : form.fold), easeTo(dt, 30));   // 칼 위로 허리가 꺾이며 머리가 내 어깨 너머로 넘어옵니다. 비틀 때는 반대쪽으로 돌아갑니다
  }
  if (!w.deep && w.t >= GUT.sink) {
    w.deep = true;
    foe.flash = 0.1;
    sparkAt(to, into, 12, COLOR.ink);
    splashAt(to, into, 9);
    sound.gut();
  }
  if (!w.tugged && w.t >= (form.wring ? 0.2 : GUT.tug + late)) { w.tugged = true; form.wring ? sound.wring() : sound.drag(); }
  if (form.twice && !w.again && w.t >= GUT.again) {
    w.again = true;
    foe.flash = 0.1;
    sparkAt(to, into, 10, COLOR.ink);
    splashAt(to, into, 6);
    sound.gut();
  }
  if (!w.freed && w.t >= GUT.hold + late) {
    w.freed = true;
    drop(foe, 'stab', foe.angle - Math.PI);
    splashAt(polar(to, into + Math.PI, 12), turn + Math.PI * (form.dir > 0.5 ? -0.75 : 0.75), 18);   // 뽑는 쪽으로, 내 몸을 비껴 튑니다
    sound.pull();
  }
  if (w.t < GUT.end + late) return;
  me.gut = null;
  next();
}
/* 손목 찢기: 칼을 쥐고 파란 팔에 Q를 누르면, 빈손으로 손목을 잡아 옆으로 쭉 당겨 칼을 대고(pull),
   버티는 것을 부들부들 끌다가(bite), 확 찢어 끊고 놓아줍니다(slash). 칼에 베인 것과 같이 깎이고 피를 흘리며(wound), 그 팔은 영영 못 씁니다(hurtArm).
   업어치기와 달리 다른 적의 파란 팔은 꺼지지 않아 이어서 그을 수 있습니다. */
const CUT = { pull: 0.13, bite: 0.31, slash: 0.38, end: 0.52, stand: 0.32, near: 100 };   // 팔을 당겨 칼을 대는 때, 버티던 것이 터지는 때, 다 찢는 때, 풀려나는 때, 적이 팔을 움켜쥐고 버티는 시간, 끌어당긴 거리
function bladeOnArm(at, angle, foe) {
  const { shoulder, joint, hand } = armsOf(foe)[foe.openHand];
  return [18, 36, 54].some(far => { const p = polar(at, angle, far); return Math.min(offLine(p, shoulder, joint), offLine(p, joint, hand)) < ARM_R + 4; });
}
function sever(foe) {
  const me = fight.me, { hand } = armsOf(foe)[foe.openHand], turn = aimAt(me, foe), side = foe.openHand;   // side는 칼을 쥐는 손. 당긴 팔의 반대쪽이라, 왼쪽이면 잠깐 바꿔 쥡니다
  closeArms();     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, swing: null, queued: false, hand: 1, vx: 0, vy: 0, cut: { t: 0, foe, from: hand, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), CUT.near)), turn, look: foe.angle, side, laid: false, split: false, done: false } });
  sound.land();
}
// 잡아당긴 손목(hold), 끊을 자리(spot), 칼을 쥔 손(at)과 칼의 방향. 팔은 두 사람의 머리 바깥쪽으로 당겨져 다 드러납니다
function cutPose({ t, foe, from, turn, side }) {
  const { me } = fight, chest = chestOf(me), out = turn - side * TAU / 4, q = Ease.cubicOut(Math.min(1, t / CUT.pull)), drag = span(t, CUT.pull, CUT.bite), torn = Ease.expoOut(span(t, CUT.bite, CUT.slash)), shake = torn ? 0 : Math.sin(t * 170) * drag, p = mix(0.4 * q + 0.14 * drag, 1, torn), back = Ease.cubicInOut(span(t, CUT.slash, CUT.end));
  const wrist = polar(polar(chest, turn, 22 - 5 * drag + shake * 1.5), out, 80 + 5 * drag),   // 칼에 버티는 만큼 더 당깁니다
    hold = lerp(from, wrist, q), shoulder = polar(chestOf(foe), out, 24), spot = polar(wrist, aimAt(wrist, shoulder), 27);   // 잡은 손 바로 옆의 손목
  const rest = beside(chest, me.angle, 32, 15), ready = 1 - Math.min(q, 1 - back);   // ready가 1이면 평소의 자리
  const angle = turn - side * mix(-0.9, 1.6, p) + shake * 0.05, at = polar(polar(spot, out, mix(-34, 40, p) + shake * 2.4), angle, -40);
  return { at: lerp(at, rest, ready), angle: turnTo(angle, steelAngle(0), ready), hold, spot, out, back };
}
function cutOn(dt) {
  const me = fight.me, w = me.cut, { foe, turn, side } = w;
  w.t += dt;
  me.angle = turn;
  const { hold, spot, out } = cutPose(w);
  if (!w.done) {
    Object.assign(foe, blend(w.start, w.to, Ease.cubicOut(Math.min(1, w.t / CUT.pull))), { held: hold });   // 당긴 팔에 몸도 딸려 옵니다
    foe.open = 1;                             // 끊기 전까지 팔은 파랗습니다
    foe.angle = turnTo(w.look, turn + Math.PI + side * 0.35, Math.min(1, w.t / CUT.pull));   // 당겨진 어깨가 딸려 나옵니다
  }
  if (!w.laid && w.t >= CUT.pull) { w.laid = true; splashAt(spot, out, 4); sound.stab(); sound.drag(); }   // 날이 파고듭니다
  if (w.laid && !w.split) foe.lean.x += Math.sin(w.t * 170) * 1.6;
  if (!w.split && w.t >= CUT.bite) {
    w.split = true;
    splashAt(spot, out, 32);                  // 찢은 쪽으로 뿌려집니다
    sound.rip();
    sound.cut();
  }
  if (!w.done && w.t >= CUT.slash) {
    w.done = true;
    wound(foe);                               // 칼에 베인 것과 같이 즉발로 하나 깎고 피를 흘리게 합니다
    if ((foe.hp -= BLADE_HURT) <= 0) { foe.wound = null; drop(foe, 'sever', foe.angle); }
    else hurtArm(foe, side, turn, true);      // 손목을 찢고 놓아줍니다. 그 팔은 영영 못 씁니다
  }
  if (w.t < CUT.end) return;
  me.cut = null;
  next();
}
/* 총으로 손목 치기: 총을 쥐고 파란 팔에 Q를 누르면, 빈손으로 그 팔을 잡아당기며(pull) 쥔 것으로 손목을 깡(one) 때리고 놓아줍니다. 총탄은 줄지 않습니다.
   그 팔은 영영 못 쓰고, 쥐고 있던 무기는 내 뒤로 튕겨 나갑니다(hurtArm). 휘두른 총은 반대쪽으로 넘어갔다가 돌아옵니다. */
const WHIP = { pull: 0.12, one: 0.17, over: 0.28, two: 0.34, swing: 0.43, end: 0.57, near: 98, wide: 1.05, touch: 0.3, twist: 0.28 };   // 팔을 당기며 총을 빼 드는 때, 처음 맞는 때, 반대쪽으로 다 넘어간 때, 되돌아와 맞는 때, 다 휘두르는 때, 풀려나는 때, 끌어당긴 거리, 양쪽으로 벌어지는 각도, 머리에 닿는 각도, 어깨가 틀어지는 각도
function whip(foe) {
  const me = fight.me, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], side = foe.openHand;   // side는 총을 휘두르는 손. 잡은 팔의 반대쪽입니다
  closeArms();     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  const near = Math.min(dist(me, foe), WHIP.near);
  Object.assign(me, { blow: null, shot: null, queued: false, hand: 1, vx: 0, vy: 0, whip: { t: 0, foe, from: hand, start: vec(foe.x, foe.y), to: polar(me, turn, near), far: Math.max(30, near + 8 - 40), turn, side, look: foe.angle, spun: 0, done: false } });   // far는 총 쥔 손이 도는 거리. 총이 머리에 닿을 만큼입니다
  sound.land();
}
function whipPose({ t, from, far, turn, side }) {   // 총을 쥔 손(at)과 그 방향, 잡은 손목(hold), 총이 가 있는 쪽(s가 +면 쥔 손의 바깥쪽)
  const { pull, one, over, two, swing, end, wide, touch } = WHIP, k = (a, b) => span(t, a, b), chest = chestOf(fight.me), q = Ease.cubicOut(k(0, pull)), back = Ease.cubicInOut(k(swing, end)), out = Math.min(q, 1 - back);
  const s = t < one ? mix(wide, touch, Ease.quadIn(k(pull, one))) : t < over ? mix(touch, -wide, Ease.cubicOut(k(one, over))) : t < two ? mix(-wide, -touch, Ease.quadIn(k(over, two))) : mix(-touch, wide, Ease.cubicOut(k(two, swing)));
  const swung = polar(chest, turn + side * s, far), rest = polar(chest, turn, GUN.hold), wrist = polar(polar(chest, turn, 16), turn - side * TAU / 4, 40);
  return { at: lerp(rest, swung, out), angle: turn + side * s * 1.5 * out, hold: lerp(from, wrist, q), back, q, s: s * out };
}
function whipOn(dt) {
  const me = fight.me, w = me.whip, { foe, turn, side, start, to } = w, was = w.t;
  w.t += dt;
  const { hold, q, s } = whipPose(w);
  me.angle = turn + side * WHIP.twist * s;
  if (!w.done) Object.assign(foe, { held: hold, open: 1, angle: turnTo(foe.angle, w.look + side * w.spun, easeTo(dt, 30)), x: mix(start.x, to.x, q), y: mix(start.y, to.y, q) });
  if (!w.done && was < WHIP.one && w.t >= WHIP.one) {
    const way = turn - side * TAU / 4;          // 총이 지나가는 쪽
    sparkAt(hold, way, 10, COLOR.orange);
    sound.clang(1.1);
    sound.crack();
    w.done = true;
    hurtArm(foe, side, turn);
  }
  if (w.t < WHIP.end) return;
  me.whip = me.raise = null;
  next();
}
function restOf(tool) {                       // 그 무기를 쥐고 가만히 있을 때의 오른손(at)과 왼손(left), 무기의 방향
  const { me } = fight, on = (ahead, aside) => beside(chestOf(me), me.angle, ahead, aside);
  if (tool === 'rifle') { const at = on(RIFLE.hold, RIFLE.aside); return { at, left: beside(at, me.angle, RIFLE.fore, -RIFLE.foreSide), angle: me.angle }; }   // 빈손은 수직 손잡이를 쥡니다
  if (gunTool(tool)) return { at: on(GUN.hold, 0), left: on(GUN.hold - 7, -10), angle: me.angle };
  const at = tool === 'katana' ? katanaRest() : tool === 'bat' ? on(36, 14) : on(32, 15), angle = steelAngle(0, tool);
  return { at, left: tool === 'katana' || tool === 'bat' ? polar(at, angle, -11) : on(32, -15), angle };
}
function flyMine(s, was) {                    // 지나온 길을 잘게 나누어, 처음 닿은 적 하나를 쓰러뜨립니다
  for (let i = 1; i <= 6 && !s.gone; i++) {
    const at = lerp(was, s, i / 6), foe = fight.foes.find(f => !inHands(f) && (gunTool(s.tool) ? dist(foeHead(f), at) < HEAD_R * f.size + 12 : s.tool === 'bat' ? dist(foeHead(f), at) < HEAD_R * f.size + 12 || touchesTool(foeHead(f), 'bat', at, s.angle + s.spin, HELD_SCALE) : touchesTool(foeHead(f), s.rounds < 0 ? 'stump' : s.tool, at, s.angle, HELD_SCALE)));
    if (!foe) continue;
    s.gone = true;
    foe.open = 0;
    if (gunTool(s.tool) || s.tool === 'bat') {   // 한 대만큼 깎이고, 무기를 놓치며 밀려납니다
      disarm(foe, true);
      if (s.tool === 'bat') foe.hp -= 1;        // 던진 몽둥이는 둘을 깎습니다
      land(foe, s.angle);
      if (foe.hp > 0) Object.assign(foe, { stun: Math.max(KICK.stun, foe.def.daze), push: polar(vec(0, 0), s.angle, s.tool === 'bat' ? SWING.bat.push : 130), flung: true });
      s.tool === 'bat' ? sound.bonk() : sound.whip();
      landItem({ ...s, ...polar(at, s.angle + Math.PI, 30) });
      return;
    }
    const wound = headOf(foe);
    if (shooter(foe)) disarm(foe, true);
    if (bladed(s.tool) && foe.hp > BLADE_HURT) { lodge(foe, s); return; }   // 누워 있어도 같습니다. 일어난 뒤에 뽑습니다   // 던진 칼은 벤 것과 같이 깎고, 죽지 않으면 몸에 꽂힌 채 남습니다
    land(foe, s.angle, 'thrown');
    if (s.rounds < 0) { Object.assign(fight.bodies.at(-1), { stuck: 'katana', rounds: 0 }); sound.stab(); splashAt(wound, s.angle, 12); return; }   // 부러진 일본도도 가슴에 꽂힌 채 남습니다
    const body = fight.bodies.at(-1), sword = s.tool === 'katana';
    Object.assign(body, { stuck: s.tool, rounds: s.rounds });
    if (sword && !foe.down) impale(body, s, at);
    else if (spent(s) && body.t >= DROP_TIME) snapInside(body);   // 이미 누워 있던 적은 넘어지는 충격이 없어 꽂히는 순간 부러집니다
    splashAt(wound, s.angle, sword ? 26 : 18);   // 꿰뚫은 쪽으로 튀고, 박힌 쪽으로도 조금 튑니다
    splashAt(wound, s.angle + Math.PI, 6);
    sword ? sound.gut() : sound.stab();
  }
}
/* 꽂힌 칼: 던진 칼에 맞고 죽지 않은 적은 칼에 베인 것과 같이 하나 깎이고 피를 흘리며(wound), 칼이 가슴에 꽂힌 채 빈손으로 그 자리를 부여잡습니다.
   처음에는(LODGE.grip까지) 칼 둘레를 손으로 감싼 채 몸을 웅크리고 아파합니다. 그다음 자루를 움켜쥐고 으윽 힘주며 조금씩 뽑아내다가(LODGE.pull), 다 뽑으면 자기 뒤로 휙 던져 버립니다(LODGE.toss).
   그동안 제자리에 서서 공격하지 않습니다. 그 전에 죽으면 칼은 시체에 꽂힌 채 남아 다시 뽑을 수 있습니다. */
const LODGE = { grip: 1.3, pull: 2.6, toss: 0.3, far: 120, near: 14, draw: 16, sink: -40 };   // sink는 일본도가 박히는 깊이를 고치는 거리(음수면 덜 박혀 손잡이가 더 나옵니다)   // 자루를 쥐는 때, 다 뽑는 때, 뒤로 던지는 손짓의 시간, 던지는 거리, 가슴에서 꽂힌 자리까지의 거리, 뽑혀 나오는 길이
const lodgeSpot = o => polar(chestOf(o), o.lodged.angle + Math.PI, LODGE.near);   // 날아온 쪽 가슴에 꽂힙니다
const drawnOut = ({ t }) => Ease.quadIn(span(t, LODGE.grip, LODGE.pull)) * LODGE.draw;   // 칼이 뽑혀 나온 길이. 힘주는 동안 천천히, 끝에 확
const hiltAt = o => polar(lodgeSpot(o), o.lodged.angle + Math.PI, drawnOut(o.lodged));
function lodge(foe, s) {
  wound(foe);
  foe.hp -= BLADE_HURT;
  jolt(foe, { stun: Math.max(foe.stun, foe.def.daze), push: polar(vec(0, 0), s.angle, 20) });
  foe.lodged = { tool: s.tool, rounds: s.rounds < 0 ? 0 : s.rounds, angle: s.angle, t: 0, strain: false };   // 부러진 일본도는 내구도 0으로 꽂힙니다
  if (foe.down) topple(foe, foe.down.angle);   // 누워 있던 적은 다시 처음부터 누워 있습니다
  splashAt(headOf(foe), s.angle, 12);
  sound.stab();
}
function pullOut(foe) {                       // 꽂힌 칼을 뽑아 자기 뒤로 던집니다
  const { lodged: stuck } = foe, from = hiltAt(foe), to = polar(foe, aimAt(fight.me, foe) + (Math.random() - 0.5) * 0.8, LODGE.far);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle: stuck.angle, from, to, t: 0, tool: stuck.tool, rounds: stuck.rounds, mine: true, hop: 0.3 + dist(from, to) / 1400, turn: stuck.angle + 3 });
  splashAt(from, stuck.angle + Math.PI, 8);
  sound.pull();
  foe.lodged = null;
  foe.toss = LODGE.toss;                      // 뽑은 손을 뒤로 휙 뿌립니다
}
/* 꿰뚫기: 던진 일본도에 맞은 적은 가슴이 꿰인 채 날이 향하던 쪽으로 밀려나다가, 뒤로 털썩 넘어갑니다. 칼은 가슴에 꽂혀 남습니다.
   마지막 한 번을 던진 칼은 넘어지는 충격에 부러져, 자루는 튕겨 나가고 가슴에는 날 조각만 남습니다. */
const IMPALE = { far: 175, time: 0.36, sink: 0.07, deep: 40, lie: 46, tilt: 0.38 };   // 밀려나는 거리와 시간, 날이 다 박히는 시간, 박힌 뒤와 누운 뒤에 가슴에서 쥐는 자리까지의 거리, 누웠을 때 칼이 기운 각도
function impale(o, { angle }, at) {           // at은 닿은 순간 쥐는 자리가 있던 곳
  const x = o.x - at.x, y = o.y - at.y, cos = Math.cos(angle), sin = Math.sin(angle);
  Object.assign(o, { t: -IMPALE.time, impale: { from: vec(o.x, o.y), gap: x * cos + y * sin, off: x * sin - y * cos } });   // gap은 쥐는 자리에서 몸까지의 거리, off는 날이 지나던 줄이 몸의 가운데에서 비낀 거리
}
function skewered(o) {                        // 몸에서 본 칼의 자리: 쥐는 자리까지 뒤로 물러난 거리, 옆으로 비낀 거리, 기운 각도
  const { gap = IMPALE.lie, off = 0 } = o.impale ?? {}, since = o.t + IMPALE.time, q = Ease.cubicIn(clamp(o.t / DROP_TIME, 0, 1));
  return { back: mix(mix(gap, IMPALE.deep, Ease.cubicOut(Math.min(1, since / IMPALE.sink))), IMPALE.lie, q), aside: off * Math.max(0, 1 - since / 0.08), turn: IMPALE.tilt * q };
}
function pushed(o, dt) {                      // 꿰인 채 밀려나는 동안. 날이 지나던 줄 위로 끌려갑니다
  const since = o.t + IMPALE.time, { from, off } = o.impale, beat = Math.floor(since / 0.07);
  Object.assign(o, beside(from, o.angle, IMPALE.far * Ease.quadOut(clamp(since / IMPALE.time, 0, 1)), off * Math.min(1, since / 0.08)));
  fence(o);
  if (Math.floor((since - dt) / 0.07) < beat) splashAt(polar(o, o.angle, 24), o.angle, 3);   // 등 뒤로 뚫고 나온 칼끝에서 튑니다
}
function snapInside(o) {                      // 가슴에 꽂힌 채 부러집니다
  const { back, turn } = skewered(o), angle = o.angle + turn, at = polar(o, angle + Math.PI, back), to = polar(at, angle + Math.PI + (Math.random() - 0.5) * 1.2, 60 + Math.random() * 40);
  fence(to);
  layKnife({ x: at.x, y: at.y, angle, from: at, to, t: 0, hop: 0.45, turn: angle, tool: 'katana', rounds: 0 });
  sparkAt(o, angle + Math.PI, 12, COLOR.orange);
  sound.snapped();
  o.stuck = 'splinter';
}
