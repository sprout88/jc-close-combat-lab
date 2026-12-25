// 무기: 줍고 바꾸고 던지고 뺏기, 칼과 총으로 파란 팔을 받아치기

/* 팔이 파란 적에게는 누구든, 내가 무엇을 쥐었든 똑같습니다. Q는 팔을 꺾어 붙들고(seize), F는 무기를 뺏으며 밀쳐 냅니다(steal). 뺏긴 적은 맨주먹으로 싸웁니다.
   E는 두 팔을 벌렸다가 끌어안아(hugHit), 팔이 파란 적은 무엇을 들었든 붙잡아 앞에 세우고(seize), 팔이 파랗지 않은 적은 뿌리칩니다(shrugOff).
   칼을 쥐면 때리기가 긋기와 찌르기로 바뀌고 두 번에 쓰러뜨립니다. 다시 누르면 마우스 쪽으로 던지고, 맞은 적은 한 번에 쓰러집니다.
   쓰러진 적에게 꽂힌 칼과 빗나간 칼, 쓰러진 적이 놓친 칼은 가까이서 F로 집어 다시 씁니다(pickUp).
   총을 쥐면 때리기가 쏘기로 바뀌고, 맞은 적은 한 발에 쓰러집니다. 던진 총은 주먹 한 대만큼만 아픕니다.
   몽둥이를 쥐면 때리기가 넓게 휘두르기로 바뀌어, 닿은 적을 모두 밀쳐 냅니다. 주먹만큼만 아프고, 닳지 않습니다. 던진 몽둥이도 한 대만큼 깎고 밀쳐 냅니다.
   무엇을 쥐었든 파란 팔이 있으면 E는 던지지 않고 그 적을 붙잡습니다. 칼이나 몽둥이를 쥐고 붙잡으면 적의 무기는 바닥에 떨어집니다. 총을 쥐고 총 든 적을 붙잡으면 쥐던 총은 옆에 버리고 그 총으로 바꿉니다. 팔을 꺾어 붙든 채 F를 누르면 그 손의 무기와 맞바꿉니다(trade). */
const STEEL = { reach: 48, far: 620, fly: 1.1, pull: 100 };   // 찌를 때 가슴에서 손까지, 던진 칼이 나는 거리와 시간, 꽂힌 칼을 뽑을 수 있는 거리
const TWIST = { bend: 0.08, end: 0.22, near: 108, push: 45 };   // 손목을 꺾어 무기를 빼내며 밀치는 때, 무기를 고쳐 쥐고 풀려나는 때, 멀리 있던 적을 끌어당긴 거리, 밀쳐 내는 거리
const holding = () => !!(fight.me.grab || fight.me.twist || fight.me.gut || fight.me.cut || fight.me.whip || fight.me.duel || fight.me.stagger);   // 업어치거나 칼을 뺏거나 칼로 끝내거나, 뿌리쳐져 굳은 동안. 걷거나 때리지 못합니다
const guarded = () => holding() && !fight.me.duel?.plain && !fight.me.grab && !fight.me.gut && !fight.me.stagger;   // 그중 맞지 않는 동안. 업어치는 동안과 거두는 팔을 베는 동안과 칼로 찌르고 뽑는 동안과 뿌리쳐져 굳은 동안은 다른 적에게 그대로 드러납니다
const edged = () => bladed(fight.me.tool);
const bladed = tool => tool === 'dagger' || tool === 'katana';
const melee = () => !!fight.me.tool && fight.me.tool !== 'pistol';   // 칼이나 몽둥이를 쥐었는지
const counted = tool => tool === 'pistol' || tool === 'katana';   // 쓸 수 있는 수가 정해진 무기
const armed = foe => !!foe.def.tool;          // 뺏을 무기를 든 적
const steelAngle = (p, tool = fight.me.tool) => fight.me.angle - (tool === 'katana' ? 0.16 : tool === 'bat' ? 0.4 : 0.5) * (1 - p);   // 쥔 칼이나 몽둥이의 방향. 겨눌 때는 안쪽을 보고, 찌르면 곧아집니다
const worth = (tool, rounds = 0) => tool !== fight.me.tool || !RULES.endless && rounds > fight.me.rounds;   // 쥔 것과 바꿀 만한 무기인지. 같은 무기는 더 오래 쓸 수 있을 때만입니다
// 지금 F로 집을 수 있는 무기. 쓰러진 적에게 꽂혔거나 바닥에 떨어진 것입니다. 파랗게 보입니다. 빈 총은 맨 나중이고, 무기를 쥐고 있으면 바꿀 것 없는 같은 무기는 빼고 봅니다
function stuckKnife() {
  const me = fight.me;
  if (me.shield || fight.lost || holding()) return null;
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
/* 뺏기와 줍기와 내려놓기(F): 파란 팔이 있으면 그 적의 무기를 뺏으며 밀쳐 냅니다(steal). 없으면 파랗게 보이는 무기로 손을 뻗어 집습니다. 무기를 쥐고 있으면 그 자리에 내려놓고 바꿔 듭니다. 집을 것이 없으면 쥔 무기를 옆에 내려놓고 맨손이 됩니다.
   때리는 도중에 누르면, 누를 때 하려던 것(plan)을 끝나고 나서 합니다. 바꿔 들려다 멀어졌다고 쥔 것을 내려놓지는 않습니다. */
function pickUp(plan) {
  const { me } = fight, item = plan === 'lay' ? null : stuckKnife();
  if (me.shield && !fight.lost) { trade(); return; }   // 팔을 꺾어 붙들었으면 그 손의 무기와 맞바꿉니다
  if (fight.lost || holding()) return;
  if (!plan && waitBlue('pick')) return;
  const blue = (!plan || plan === 'rob') && blueNear();
  if (blue) {
    letLoose();
    if (acting()) { me.queued = 'rob'; return; }
    keepOpen();
    blue.openHand = blue.def.tool ? blue.hand : blue.openHand;
    Object.assign(me, { angle: aimAt(me, blue), hand: me.tool ? -1 : 1 });
    me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'rob', foe: blue, at: myFist(0) };
    sound.slip();
    return;
  }
  if (plan === 'rob' || !item && (plan === 'pick' || !me.tool)) return;
  if (acting()) { me.queued = item ? 'pick' : 'lay'; return; }
  if (!item) { layDown(); return; }
  fight.on = true;                            // 대치 중에 내려놓은 무기로 다시 손을 뻗으면 싸움이 시작됩니다
  if (me.tool) putDown();
  Object.assign(me, { tool: null, shot: null, raise: null, lay: null, angle: aimAt(me, item), hand: 1 });
  endSlip(me.slip);
  sound.slip();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'pick', body: item, at: myFist(0) };
}
const restSlant = () => { const { me } = fight; return me.tool === 'pistol' ? gripOf(me).angle : (me.tool === 'katana' ? swordRest().angle : steelAngle(0)) + (me.splay ?? 0) + 1.2 * me.up; };   // 쥐고만 있는 무기의 그려진 방향
function putDown(angle = restSlant()) {       // 쥔 무기를 옆에 내려놓습니다. 남은 총탄과 내구도는 그대로이고, 다시 주울 수 있습니다
  const { me } = fight, { tool, rounds } = me, from = handsOf(me, chestOf(me))[1], to = beside(me, me.angle, 14, 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, tool, rounds: counted(tool) ? rounds : undefined, mine: true });
  return { from, to };
}
/* 내려놓는 손: 쥔 채로 바닥까지 갔다가(down), 놓고 제자리로 돌아옵니다(end). 보이기만 하는 것이라 그동안에도 걷고, 피하고, 때릴 수 있습니다. 회피도 끊지 않습니다. */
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
function useHand() {
  const me = fight.me;
  if (fight.lost || holding()) return;
  fight.on = true;
  if (me.shield) { if (me.shield.snap === undefined && !me.shield.spin && !me.shield.cast && !me.shield.trade) whirl(); return; }   // 붙잡은 적은 어떻게 붙잡았든 휘돌려 던집니다
  if (waitBlue('hand')) return;
  const blue = blueNear();
  if (blue) letLoose();
  if (acting()) { me.queued = 'hand'; return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  if (blue) me.angle = aimAt(me, blue);       // 파란 팔이 있으면 무엇을 쥐었든 던지지 않고 그 적을 붙잡습니다
  endSlip(me.slip);
  keepOpen();
  const mode = me.tool && !blue ? 'throw' : 'steal';
  me.hand = 1;
  if (mode === 'throw' && me.tool !== 'dagger') {   // 크게 당겼다가 던집니다. rest는 당기기 시작하는 손의 자리(앞으로, 옆으로)와 칼의 방향입니다
    const chest = chestOf(me), { at, angle } = me.tool === 'katana' ? swordRest() : restOf(me.tool), far = dist(chest, at), way = aimAt(chest, at) - me.angle;
    Object.assign(me, { shot: null, raise: null, pitch: { t: 0, angle: me.angle, tool: me.tool, rest: [far * Math.cos(way), far * Math.sin(way), bend(me.angle, angle)] } });
    return;
  }
  if (mode === 'throw') {
    const from = polar(chestOf(me), me.angle, 40);
    fight.shots.push({ mine: true, tool: me.tool, from, to: polar(from, me.angle, STEEL.far), angle: me.angle, t: 0, time: STEEL.fly, x: from.x, y: from.y });
    me.tool = null;
    sound.swing();
  } else sound.slip();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode, foe: mode === 'steal' ? blue : null, at: myFist(0), reach: reachOf(me) };   // reach는 두 손이 있던 자리. 총을 비틀던 손은 거기서부터 벌립니다
}
/* 크게 던지기: 당기는 동안에는(back까지) 마우스를 따라 겨누고, 팔이 앞으로 다 뻗는 순간 놓습니다(out). 옆으로 도는 휘두르기(Q)와 달리 보는 쪽의 한 줄 위에서만 움직입니다.
   총은 머리 뒤로 번쩍 치켜들었다가 위에서 아래로 곧게 내리꽂듯 뿌립니다.
   몽둥이는 어깨 뒤로 뺐다가 빙글빙글 돌게 뿌립니다. 맞은 적은 총에 맞은 것처럼 무기를 놓치고, 더 멀리 밀려납니다.
   일본도는 칼끝을 앞으로 둔 채 팔을 어깨 뒤로 훅 빼며 몸을 틀었다가, 창처럼 온몸으로 던집니다. 던질 때마다 내구도가 하나 답니다. */
const PITCH = {                               // end 풀려나는 때, twist 어깨가 틀어지는 각도, fly 날아가는 시간, path 다 당긴 손, 놓는 손, 놓고 난 손의 자리(앞으로, 옆으로)
  pistol: { back: 0.2, out: 0.27, end: 0.6, twist: 0.3, fly: 0.7, path: [[-44, 25], [80, 4], [58, -6]] },
  bat: { back: 0.2, out: 0.28, end: 0.62, twist: 0.6, fly: 0.75, path: [[-50, 32], [80, 4], [56, -14]] },
  katana: { back: 0.25, out: 0.32, end: 0.68, twist: 0.85, fly: 0.6, path: [[-64, 33], [88, 5], [56, -20]] },
};
const pitchLean = ({ t, tool }) => { const { back, out, end } = PITCH[tool]; return t < back ? -30 : mix(48, 8, span(t, out, end)); };   // 뒤로 젖혔다가 앞으로 쏟아집니다
function pitchPose({ t, angle, tool, rest }) {   // 던지는 손의 자리, 치켜든 높이(lift 0~1, 높을수록 크게 그림), 총이 눕고 선 정도(tip 1은 앞을 향함, 0은 곧추섬, -1은 뒤를 향함), 어깨가 틀어진 정도
  const { back, out, end, path } = PITCH[tool], k = (from, till) => span(t, from, till), a = Ease.cubicOut(k(0, back)), b = Ease.quadIn(k(back, out)), c = Ease.quadOut(k(out, out + 0.1)), d = Ease.cubicInOut(k(out + 0.15, end));
  const [ahead, aside] = [32, 15].map((home, i) => mix(mix(mix(mix(rest[i], path[0][i], a), path[1][i], b), path[2][i], c), home, d)), up = b > 0 ? Math.sin(Math.PI * (0.5 + b / 2)) : a, gun = tool === 'pistol';
  return { at: beside(chestOf(fight.me), angle, ahead, aside), angle: angle + rest[2] * (1 - a), lift: gun ? up : up * 0.4, tip: gun ? Math.cos(b > 0 ? 2.3 * (1 - b) : 2.3 * a) : 1, twist: (b > 0 ? mix(1, -1, b) : a) * (1 - d), free: a * (1 - b) };
}
function pitchOn(dt) {
  const { me } = fight, w = me.pitch, t = w.t, { back, out, end, twist, fly } = PITCH[w.tool];
  if (w.off) { if (rewind(w, dt)) { me.pitch = null; next(); } return; }
  w.t += dt;
  if (w.t < back && !pointer.touch && pointer.seen) w.angle = mouseAngle();
  if (t < back && w.t >= back) sound.heave();
  me.angle = w.angle + twist * pitchPose(w).twist;
  if (t < out && w.t >= out) {
    const chest = chestOf(me), from = polar(chest, w.angle, 70);   // 날아가는 길은 가슴에서부터 살펴서, 바짝 붙은 적도 맞습니다
    fight.shots.push({ mine: true, tool: w.tool, rounds: counted(w.tool) ? me.rounds - (w.tool === 'katana' && !RULES.endless ? 1 : 0) : undefined, from, to: polar(from, w.angle, STEEL.far), angle: w.angle, t: 0, time: fly, x: chest.x, y: chest.y });
    me.tool = null;
    w.tool === 'katana' ? sound.slash() : sound.swing();
  }
  if (w.t < end) return;
  Object.assign(me, { angle: w.angle, pitch: null });
  next();
}
function takeTool(tool) {                     // 위쪽 단추로 무기를 꺼내 쥐고, 같은 것을 쥐고 있으면 넣습니다. 꺼낸 권총은 가득 차 있습니다. 때리거나 메치는 도중에는 바꾸지 않습니다
  const me = fight.me;
  if (fight.lost || holding() || me.shield || acting()) return;
  me.tool = me.tool === tool ? null : tool;
  Object.assign(me, { rounds: me.tool === 'pistol' ? FOES.gun.ammo : me.tool === 'katana' ? FOES.katana.ammo : 0, shot: null, raise: me.tool === 'pistol' && !stopped() ? { t: 0 } : null, queued: false });
  sound.ready();
}
/* 뺏고 밀치기(파란 팔에 F): 순식간에 손목을 꺾어 무기를 빼내며 밀쳐 넘어뜨립니다. 뺏은 무기는 내 손에 오고, 쥐던 무기는 바닥에 떨어집니다.
   맨손인 적은 밀치기만 합니다. 이때는 쥐던 무기를 그대로 쥐고 빈 왼손만 씁니다(kept). 총은 슬라이드를 당겼다 놓고(차카닥) 바로 그 적을 겨눕니다(snatch).
   손이 닿은 뒤부터 풀려날 때까지 무적입니다. */
const SNATCH = { shove: 0.13, pull: 0.15, back: 0.19, snap: 0.23, aim: 0.32, stun: 1.1, far: 150 };   // 밀치는 때, 가슴 앞으로 가져오는 때, 슬라이드를 다 당긴 때, 놓는 때, 겨누는 때, 적이 비틀거리는 시간, 손이 닿는 거리
const foesAhead = angle => fight.foes.filter(f => !f.down && Math.abs(bend(angle, aimAt(fight.me, f))) < 0.6).sort((a, b) => dist(fight.me, a) - dist(fight.me, b));   // 그쪽에 서 있는 적들을 가까운 순서로
function gunAhead(angle) {                    // 그쪽에서 가장 가까운 적이 손 닿는 곳의 총 든 적이면 그 적
  const [foe] = foesAhead(angle);
  return foe?.type === 'gun' && dist(fight.me, foe) < SNATCH.far ? foe : null;
}
function snatchPose({ t, hold, turn }) {      // 빼낸 총을 쥔 손(at), 총의 방향, 슬라이드가 밀린 정도, 왼손(left)
  const { me } = fight, chest = chestOf(me), k = (from, till) => span(t, from, till);
  const near = beside(chest, turn, 42, 8), aim = polar(chest, turn, GUN.hold), a = Ease.cubicOut(k(TWIST.bend, SNATCH.pull)), b = Ease.backOut(k(SNATCH.snap + 0.02, SNATCH.aim));
  const slide = t < SNATCH.snap ? Ease.quadOut(k(SNATCH.pull, SNATCH.back)) : 1 - k(SNATCH.snap, SNATCH.snap + 0.025);
  const at = vec(mix(mix(hold.x, near.x, a), aim.x, b), mix(mix(hold.y, near.y, a), aim.y, b)), angle = turn + mix(mix(1.1, -0.45, a), 0, b);
  const push = polar(chest, turn, 24 + 52 * Math.sin(Math.PI * k(TWIST.bend, SNATCH.shove))), rack = polar(at, angle, 14 - 24 * slide), brace = polar(polar(at, angle, -7), angle - TAU / 4, 10), c = k(SNATCH.shove - 0.03, SNATCH.pull), d = k(SNATCH.snap, SNATCH.snap + 0.08);
  return { at, angle, slide, racking: t > SNATCH.shove && t < SNATCH.snap + 0.04, left: vec(mix(mix(push.x, rack.x, c), brace.x, d), mix(mix(push.y, rack.y, c), brace.y, d)) };
}
function steal(foe) {
  const me = fight.me, snatch = foe.type === 'gun', kept = !armed(foe), turn = aimAt(me, foe), reach = reachOf(me), { hand } = armsOf(foe)[foe.openHand], slant = slantOf(foe);
  if (me.tool && !kept) { putDown(); Object.assign(me, { tool: null }); }   // 쥐던 것은 버리고 뺏은 것을 씁니다
  Object.assign(me, { shot: null, raise: null, hand: 1 });
  closeArms();     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { ...HALT, stun: TWIST.end + foe.def.daze, vx: 0, vy: 0 });
  Object.assign(me, { blow: null, queued: false, vx: 0, vy: 0, twist: { t: 0, foe, turn, look: foe.angle, side: -foe.openHand, slant, slew: bend(slant, turn + foe.openHand * (snatch ? 1.1 : 1.5)), from: hand, hold: hand, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), TWIST.near)), got: false, snatch, kept, reach } });   // hold는 잡힌 손목의 자리, slant와 slew는 뺏기 전 무기의 방향과 빼내며 도는 각도
  sound.land();
}
function twistOn(dt) {
  const me = fight.me, w = me.twist, { foe, side } = w;
  w.t += dt;
  const p = Ease.cubicOut(Math.min(1, w.t / TWIST.bend));
  me.angle = w.snatch && w.got ? turnTo(me.angle, w.turn, easeTo(dt, 25)) : w.turn + side * 0.5 * p;
  w.hold = blend(w.from, polar(chestOf(me), w.turn + side * 0.75 * p, 52), Ease.cubicOut(Math.min(1, w.t / 0.08)));
  if (!w.got) Object.assign(foe, blend(w.start, w.to, p), { angle: w.look - side * 0.6 * p });   // 손목이 당기고 꺾이는 쪽으로 몸이 딸려 갑니다
  if (w.t >= TWIST.bend && !w.got) {
    w.got = true;
    if (w.kept) disarm(foe); else Object.assign(me, { tool: foe.def.tool, rounds: foe.rounds ?? 0 });
    Object.assign(foe, { ...bared(foe), hand: 1,
      stun: Math.max(w.snatch ? SNATCH.stun : KICK.stun, foe.def.daze), rest: 0.3 + Math.random() * 0.5, push: polar(vec(0, 0), w.turn, TWIST.push), flung: true });   // 빼내면서 살짝 밀칩니다. 발차기보다 훨씬 가깝습니다
    topple(foe, w.turn);
    sparkAt(w.hold, w.turn, 8, COLOR.orange);
    sound.counter();
  }
  if (w.snatch && !w.racked && w.t >= SNATCH.pull) { w.racked = true; sound.rack(); }
  if (w.snatch && !w.snapped && w.t >= SNATCH.snap) { w.snapped = true; sound.snap(); }
  if (w.t < (w.snatch ? SNATCH.aim : TWIST.end)) return;
  me.twist = null;
  next();
}
/* 찌르기: 적의 어깨를 잡아 확 끌어당기며 배에 끝까지 박고(sink), 적이 칼 위로 허리를 꺾은 채 멎었다가, 물린 칼을 떨며 당기다가(tug), 팍 뽑으면(hold~out) 배를 감싸고 무너집니다.
   모두 닿은 순간부터 잰 때이고, end에 풀려납니다. 그동안 발이 묶이고 무적도 아니라서, 다른 적에게 맞을 수 있습니다. Space로 고개를 빼면 피합니다. */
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
/* 동맥 끊기: 칼을 쥐고 파란 팔을 때리면, 업어치는 대신 빈손으로 손목을 잡아 옆으로 쭉 당겨 칼을 대고(pull),
   버티는 것을 부들부들 끌다가(bite), 확 찢어 끊습니다(slash). 적은 팔을 움켜쥐고 잠깐 버티다가 쓰러집니다.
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
    takeLoot(drop(foe, 'sever', foe.angle), CUT.end - w.t, hold, foe.angle + 0.8);
  }
  if (w.t < CUT.end || looting()) return;
  me.cut = null;
  keepLoot();
  next();
}
/* 총이나 몽둥이로 때리기: 총이나 몽둥이를 쥐고 손이 닿는 파란 팔을 때리면, 빈손으로 그 팔을 잡아당기며(pull) 쥔 것으로 머리를 좌우로 깡(one), 깡(two) 때립니다. 온몸으로 한 번 크게 돌리는 Q와 달리, 팔만으로 짧게 오갑니다.
   버티는 수와 상관없이 끝나고, 총탄은 줄지 않습니다. 그동안 무적입니다. */
const WHIP = { pull: 0.12, one: 0.17, over: 0.28, two: 0.34, swing: 0.43, end: 0.57, near: 98, wide: 1.05, touch: 0.3, twist: 0.28 };   // 팔을 당기며 총을 빼 드는 때, 처음 맞는 때, 반대쪽으로 다 넘어간 때, 되돌아와 맞는 때, 다 휘두르는 때, 풀려나는 때, 끌어당긴 거리, 양쪽으로 벌어지는 각도, 머리에 닿는 각도, 어깨가 틀어지는 각도
const WHIP_BAT = { touch: 0.16, deep: 62 };   // 몽둥이로 할 때: 머리에 닿는 각도, 손에서 굵은 끝 한가운데까지의 거리. 몽둥이가 긴 만큼 손은 가까이에서 돕니다
function whip(foe) {
  const me = fight.me, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], side = foe.openHand;   // side는 총을 휘두르는 손. 잡은 팔의 반대쪽입니다
  closeArms();     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  const near = Math.min(dist(me, foe), WHIP.near);
  Object.assign(me, { blow: null, shot: null, queued: false, hand: 1, vx: 0, vy: 0, whip: { t: 0, foe, from: hand, start: vec(foe.x, foe.y), to: polar(me, turn, near), far: Math.max(30, near + 8 - (me.tool === 'bat' ? WHIP_BAT.deep : 40)), bat: me.tool === 'bat', turn, side, look: foe.angle, spun: 0, done: false } });   // far는 총 쥔 손이 도는 거리. 총이 머리에 닿을 만큼입니다
  sound.land();
}
function whipPose({ t, from, far, turn, side, bat }) {   // 총이나 몽둥이를 쥔 손(at)과 그 방향, 잡은 손목(hold), 총이 가 있는 쪽(s가 +면 쥔 손의 바깥쪽)
  const { pull, one, over, two, swing, end, wide, touch } = bat ? { ...WHIP, ...WHIP_BAT } : WHIP, k = (a, b) => span(t, a, b), chest = chestOf(fight.me), q = Ease.cubicOut(k(0, pull)), back = Ease.cubicInOut(k(swing, end)), out = Math.min(q, 1 - back);
  const s = t < one ? mix(wide, touch, Ease.quadIn(k(pull, one))) : t < over ? mix(touch, -wide, Ease.cubicOut(k(one, over))) : t < two ? mix(-wide, -touch, Ease.quadIn(k(over, two))) : mix(-touch, wide, Ease.cubicOut(k(two, swing)));
  const swung = polar(chest, turn + side * s, far), { at: rest, angle } = bat ? restOf('bat') : { at: polar(chest, turn, GUN.hold), angle: turn }, wrist = polar(polar(chest, turn, 16), turn - side * TAU / 4, 40);
  return { at: lerp(rest, swung, out), angle: turn + side * s * 1.5 * out + bend(turn, angle) * (1 - out), hold: lerp(from, wrist, q), back, q, s: s * out };
}
function whipOn(dt) {
  const me = fight.me, w = me.whip, { foe, turn, side, start, to } = w, was = w.t;
  w.t += dt;
  const { hold, q, s } = whipPose(w), last = w.t >= WHIP.two;
  me.angle = turn + side * WHIP.twist * s;
  if (!w.done) Object.assign(foe, { held: hold, open: 1, angle: turnTo(foe.angle, w.look + side * w.spun, easeTo(dt, 30)), x: mix(start.x, to.x, q), y: mix(start.y, to.y, q) });
  if (!w.done && (last || was < WHIP.one && w.t >= WHIP.one)) {
    const head = foeHead(foe), way = turn + (last ? side : -side) * TAU / 4, at = polar(head, way + Math.PI, HEAD_R * foe.size);   // way는 총이 지나가는 쪽, at은 맞은 자리
    sparkAt(at, way, 10, COLOR.orange);
    splashAt(head, way, last ? 14 : 7);
    w.bat ? sound.bonk(last ? 0.85 : 1.1) : sound.clang(last ? 0.9 : 1.1);
    if (last) {
      w.done = true;
      takeLoot(drop(foe), WHIP.end - w.t, hold, foe.angle + 0.8);
      Object.assign(fight.bodies.at(-1), { angle: way - side * 0.5 });   // 마지막에 맞은 쪽으로 고꾸라집니다
    } else {                                  // 고개가 홱 돌아가고, 몸도 따라 틀어집니다
      w.spun = 0.55;
      Object.assign(foe, { flash: 0.1, lean: polar(foe.lean, way, 20) });
    }
  }
  if (w.t < WHIP.end || looting()) return;
  me.whip = me.raise = null;
  keepLoot();
  next();
}
/* 무기 바꿔 들기: 무기를 쥔 채 흘려서 받아친 적(손목 끊기, 총으로 때리기, 파란 팔에 일본도)이 무기를 들고 있었으면, 그것을 받아 쥐고 쥐던 것은 옆에 버립니다. 버린 것은 F로 다시 집을 수 있습니다.
   손목을 잡고 있었으면 그 손으로 건네받고, 베고 지나갔으면 튀어 올라 도는 것을 잡습니다. 하던 동작이 끝날 때 다 쥐므로 바로 이어서 쓸 수 있습니다.
   여럿을 베면 처음 벤 적의 것을 쥡니다. 같은 무기는 더 오래 쓸 수 있을 때만 바꿉니다. */
const LOOT = { time: 0.24, free: 0.55 };      // 받아 쥐는 데 걸리는 가장 짧은 시간, 그중 쥐던 것을 놓는 때(비율)
const looting = () => fight.me.loot && fight.me.loot.t < fight.me.loot.time - 0.001;
function restOf(tool) {                       // 그 무기를 쥐고 가만히 있을 때의 오른손(at)과 왼손(left), 무기의 방향
  const { me } = fight, on = (ahead, aside) => beside(chestOf(me), me.angle, ahead, aside);
  if (tool === 'pistol') return { at: on(GUN.hold, 0), left: on(GUN.hold - 7, -10), angle: me.angle };
  const at = tool === 'katana' ? katanaRest() : tool === 'bat' ? on(36, 14) : on(32, 15), angle = steelAngle(0, tool);
  return { at, left: tool === 'katana' || tool === 'bat' ? polar(at, angle, -11) : on(32, -15), angle };
}
function takeLoot(item, left, hold = null, angle = item?.angle) {   // item은 방금 쓰러진 적이 놓친 무기, left는 하던 동작이 끝날 때까지의 시간, hold는 잡고 있던 손목의 자리
  const { me } = fight;
  if (!item || me.loot || !worth(item.tool, item.rounds)) return;
  const { tool, rounds = 0 } = item;
  fight.knives = fight.knives.filter(o => o !== item);
  me.loot = { tool, rounds, t: 0, time: Math.max(left, LOOT.time), from: hold ?? vec(item.x, item.y), turn: bend(angle, restOf(tool).angle) + (hold ? 0 : tool === 'katana' ? TAU : TAU * 2), held: !!hold, free: false };   // turn은 다 쥘 때까지 도는 각도, free는 쥐던 것을 놓았는지
}
function lootPose({ tool, t, time, from, turn, held }) {   // 받아 쥐는 무기의 자리와 방향, 떠오른 높이(lift), 두 손이 새로 쥐는 자리로 간 정도(k)
  const { at, left, angle } = restOf(tool), p = Math.min(1, t / time), e = held ? Ease.cubicInOut(p) : p;
  return { at: lerp(from, at, e), angle: angle - turn * (1 - e), lift: held ? 0 : Math.sin(Math.PI * p), right: at, left, k: Ease.cubicInOut(span(p, LOOT.free, 1)) };
}
function runLoot(dt) {
  const { me } = fight, w = me.loot;
  w.t += dt;
  if (w.free || w.t < w.time * LOOT.free) return;
  putDown((me.duel ? duelPose(me.duel) : me.cut ? cutPose(me.cut) : me.whip ? whipPose(me.whip) : swingPose(me.swing)).angle);
  w.free = true;
}
function keepLoot() {
  const { me } = fight, w = me.loot;
  if (!w) return;
  if (!w.free) putDown();
  Object.assign(me, { tool: w.tool, rounds: w.rounds, loot: null, shot: null, raise: null, hand: 1 });
  sound.ready();
}
function flyMine(s, was) {                    // 지나온 길을 잘게 나누어, 처음 닿은 적 하나를 쓰러뜨립니다
  for (let i = 1; i <= 6 && !s.gone; i++) {
    const at = lerp(was, s, i / 6), foe = fight.foes.find(f => !inHands(f) && (s.tool === 'pistol' ? dist(foeHead(f), at) < HEAD_R * f.size + 12 : s.tool === 'bat' ? dist(foeHead(f), at) < HEAD_R * f.size + 12 || touchesTool(foeHead(f), 'bat', at, s.angle + s.spin, HELD_SCALE) : touchesTool(foeHead(f), s.rounds < 0 ? 'stump' : s.tool, at, s.angle, HELD_SCALE)));
    if (!foe) continue;
    s.gone = true;
    foe.open = 0;
    if (s.tool === 'pistol' || s.tool === 'bat') {   // 한 대만큼 깎이고, 무기를 놓치며 밀려납니다
      disarm(foe, true);
      land(foe, s.angle);
      if (foe.hp > 0) Object.assign(foe, { stun: Math.max(KICK.stun, foe.def.daze), push: polar(vec(0, 0), s.angle, s.tool === 'bat' ? SWING.bat.push : 130), flung: true });
      s.tool === 'bat' ? sound.bonk() : sound.whip();
      landItem({ ...s, ...polar(at, s.angle + Math.PI, 30) });
      return;
    }
    const wound = headOf(foe);
    if (foe.type === 'gun') disarm(foe, true);
    land(foe, s.angle, 'thrown');
    if (s.rounds < 0) { fight.bodies.at(-1).pulled = true; sound.stab(); splashAt(wound, s.angle, 12); landItem({ ...s, ...polar(at, s.angle + Math.PI, 30) }); return; }   // 부러진 날은 꽂히지 않고 튕겨 떨어집니다
    const body = fight.bodies.at(-1), sword = s.tool === 'katana';
    Object.assign(body, { stuck: s.tool, rounds: s.rounds });
    if (sword && !foe.down) impale(body, s, at);
    else if (spent(s) && body.t >= DROP_TIME) snapInside(body);   // 이미 누워 있던 적은 넘어지는 충격이 없어 꽂히는 순간 부러집니다
    splashAt(wound, s.angle, sword ? 26 : 18);   // 꿰뚫은 쪽으로 튀고, 박힌 쪽으로도 조금 튑니다
    splashAt(wound, s.angle + Math.PI, 6);
    sword ? sound.gut() : sound.stab();
  }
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
