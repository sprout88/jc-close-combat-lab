// 이어지는 반격: 밀어내며 치기와 칼리 막대기 반격(클릭), 손목 꺾어 뺏기와 총 뺏기(F)

/* 파란 팔에 Q를 누르면 맨손은 crack, 몽둥이는 kali가 나가고(maimArm), F를 누르면 wrench와 snatch가 나갑니다(counter). brush는 쓰이지 않습니다. 무적이 아니라서, 그동안 다른 적에게 맞으면 체력이 줄지만 뺏기는 끝까지 갑니다. 클릭은 적의 무기를 뺏지 않고, F는 뺏기만 하고 깎지 않습니다. 칼리는 버티는 수와 상관없이 끝내고, 밀어내며 치기는 끝내지 않고 멀리 밀어 넘어뜨립니다.
   side는 먼저 때리는 내 손의 쪽입니다. 적의 뻗은 팔은 그 반대쪽에 있어서, 반대쪽 손(-side)이 그 팔을 다룹니다.
   자리는 모두 가슴에서 적 쪽으로 앞(ahead), 때리는 손 쪽으로 옆(aside)입니다. */
const inFlow = (w, ahead, aside) => beside(chestOf(fight.me), w.turn, ahead, w.side * aside);
function flowInto(foe, kind) {
  const { me } = fight, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], reach = reachOf(me), slant = foe.def.tool ? slantOf(foe) : 0;
  if (me.tool && (kind === 'wrench' || kind === 'snatch')) { putDown(); me.tool = null; }   // 쥐던 것은 옆에 버리고 두 손을 씁니다
  closeArms();     // 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, shot: null, raise: null, queued: false, hand: 1, vx: 0, vy: 0, angle: turn, sheath: 0, noto: 0, flow: { t: 0, kind, foe, turn, slant, side: foe.openHand, from: hand, reach, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), FLOW[kind].near)), look: foe.angle, done: false } });
  if (kind === 'kali') sound.land();
}
function flowOn(dt) {
  const { me } = fight, w = me.flow, { foe, kind } = w, was = w.t, { near, hits, end, slap } = FLOW[kind];
  w.t += dt;
  me.angle = w.turn + w.side * (kind === 'brush' ? brushTwist(w.t) : kind === 'kali' ? 0 : -0.3 * Math.sin(Math.PI * span(w.t, 0, hits[2] ? hits[3] : end)));   // 뺏을 때는 꺾는 팔 쪽으로 어깨를 틉니다
  if (kind === 'crack' && w.style === 'garami') me.angle = w.turn + garamiPose(w).turn;   // 몸통을 홱 돌려 꺾습니다
  if (!w.done) {
    Object.assign(foe, blend(w.start, w.to, Ease.cubicOut(Math.min(1, w.t / slap))), { open: 1, angle: turnTo(foe.angle, w.look + (w.spun ?? 0), easeTo(dt, kind === 'kali' ? 30 : 10)) });
    foe.held = flowPose(w).hold;
    if (kind === 'crack' && w.style === 'nikyo') foe.lean = polar(vec(0, 0), foe.angle, 10 + 26 * nikyoPose(w).bow);   // 손목이 접혀 내 쪽으로 깊이 숙입니다
  }
  hits.forEach((at, i) => { if (was < at && w.t >= at) ({ brush: brushHit, kali: kaliHit, wrench: wrenchHit, snatch: snatchHit, crack: crackHit })[kind](w, i); });
  if (w.t < end) return;
  me.flow = null;
  next();
}
const flowPose = w => ({ brush: brushPose, kali: kaliPose, wrench: wrenchPose, snatch: snatchPose, crack: crackPose })[w.kind](w);
/* 팔 부러뜨리기(맨손으로 파란 팔에 Q): 군용 호신술의 팔꿈치 꺾기입니다. 뻗은 팔 쪽 손(-side)으로 손목을 낚아채(grab), 손바닥이 위로 가게 비틀며 내 허리께로 홱 잡아당겨 팔을 쭉 펴게 만들고(pull),
   그동안 다른 손(side)은 귀 옆까지 치켜들었다가, 펴진 팔꿈치를 바깥에서 아래로 내리찍어 우드득 꺾습니다(snap). 그리고 놓아줍니다.
   적은 그 팔을 영영 못 쓰고, 쥐고 있던 무기는 내 뒤로 튕겨 나갑니다(hurtArm). */
const CRACK = { pulled: [46, -42], cock: [18, 36], strike: 0.1 };   // 잡아당긴 손목의 자리(앞, 옆), 치켜든 손의 자리, 내리찍는 데 걸리는 시간
/* 팔 부러뜨리기 시험판(동작 보기의 '(테스트)'에서만 나옵니다. style로 고릅니다)
   wring  예전 동작: 두 손으로 손목을 움켜쥐고 바깥으로 비틀어 꺾습니다
   garami 겨드랑이 끼워 꺾기(우데가라미 계열): 손목을 낚아채 내 옆구리에 끼우고, 다른 팔로 팔꿈치를 덮은 채 몸통을 홱 돌려 꺾습니다
   nikyo  손목 비틀어 숙이기(니쿄 계열): 두 손으로 손목을 안쪽으로 접어 누르면, 적이 아파서 내 쪽으로 깊이 고꾸라지듯 숙였다가 꺾입니다 */
const CRACK_TURN = 1.1;                       // garami에서 몸통을 돌리는 각도
function wringPose(w) {
  const { me } = fight, { t } = w, { hits: [, snap], end } = FLOW.crack, pose = wrenchPose({ ...w, t: t * FLOW.wrench.hits[1] / snap, done: false }), k = Ease.cubicInOut(span(t, snap, end)), chest = chestOf(me);
  return { ...pose, hands: { [-1]: lerp(pose.hands[-1], guardAt(me, -1, chest), k), 1: lerp(pose.hands[1], guardAt(me, 1, chest), k) } };
}
function garamiPose(w) {
  const { me } = fight, { t, side, from, start, foe, reach, slant } = w, { hits: [grab, snap], end } = FLOW.crack, chest = chestOf(me), k = (a, b) => span(t, a, b);
  const q = Ease.cubicOut(k(0, grab)), p = Ease.cubicInOut(k(grab, snap)), back = Ease.cubicInOut(k(snap + 0.04, end));
  const tucked = offBody(me, [18, -side * 30]), hold = lerp(lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), tucked, Ease.cubicOut(k(0, grab + 0.08))), tucked, p);   // 손목은 내 옆구리에 끼워져 몸통을 따라 돕니다
  const shoulder = polar(chestOf(foe), foe.angle + TAU / 4, side * 24), joint = lerp(shoulder, hold, 0.55), over = polar(joint, aimAt(chest, joint) + side * 0.6, 6);   // 다른 팔은 적의 팔꿈치 위를 덮어 누릅니다
  const grip = lerp(offBody(me, reach[-side]), hold, q), wrap = lerp(offBody(me, reach[side]), over, Ease.cubicOut(k(0.04, grab + 0.1)));
  return { hands: { [-side]: lerp(grip, guardAt(me, -side, chest), back), [side]: lerp(wrap, guardAt(me, side, chest), back) }, hold, angle: slant + side * (0.3 * q + 1.6 * p), turn: -side * CRACK_TURN * p * (1 - back) };
}
function nikyoPose(w) {
  const { me } = fight, { t, side, from, start, foe, reach, slant } = w, { hits: [grab, snap], end } = FLOW.crack, chest = chestOf(me), k = (a, b) => span(t, a, b);
  const q = Ease.cubicOut(k(0, grab)), p = Ease.cubicIn(k(grab, snap)), back = Ease.cubicInOut(k(snap + 0.04, end));
  const hold = lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), inFlow(w, mix(52, 30, p), -side * mix(14, 4, p)), q);   // 접힌 손목을 내 가슴 앞으로 당겨 누릅니다
  const cup = s => polar(hold, w.turn + TAU / 4 * s * side, 7);   // 두 손이 손등과 손목을 감싸 쥡니다
  const hand = s => lerp(lerp(offBody(me, reach[s]), cup(s), q), guardAt(me, s, chest), back);
  return { hands: { [-1]: hand(-1), 1: hand(1) }, hold, angle: slant - side * (0.4 * q + 1.9 * p), bow: p * (1 - back) };   // bow만큼 적이 고꾸라지듯 숙입니다
}
function crackPose(w) {
  if (w.style === 'wring') return wringPose(w);
  if (w.style === 'garami') return garamiPose(w);
  if (w.style === 'nikyo') return nikyoPose(w);
  const { me } = fight, { t, side, from, start, foe, reach, slant } = w, { hits: [grab, snap], end } = FLOW.crack, chest = chestOf(me), k = (a, b) => span(t, a, b);
  const q = Ease.cubicOut(k(0, grab)), p = Ease.cubicIn(k(grab, snap - CRACK.strike)), hit = Ease.quadIn(k(snap - CRACK.strike, snap)), back = Ease.cubicInOut(k(snap + 0.04, end));
  const hold = lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), inFlow(w, ...CRACK.pulled), p);   // 손목은 홱 끌려와 팔이 쭉 펴집니다
  const shoulder = polar(chestOf(foe), foe.angle + TAU / 4, side * 24), joint = lerp(shoulder, hold, 0.5), cock = inFlow(w, ...CRACK.cock);
  const onElbow = polar(joint, aimAt(joint, cock), FIST_R + ARM_R - 2);   // 팔꿈치를 바깥 위에서 내리찍은 자리
  const grip = lerp(offBody(me, reach[-side]), hold, q), strike = lerp(lerp(offBody(me, reach[side]), cock, Ease.cubicOut(k(0, snap - CRACK.strike))), onElbow, hit);
  return {
    hands: { [-side]: lerp(grip, guardAt(me, -side, chest), back), [side]: lerp(strike, guardAt(me, side, chest), back) },
    hold, angle: slant + side * (0.4 * q + 1.4 * p),   // 손목을 비튼 만큼 쥔 무기도 돌아갑니다
  };
}
function crackHit(w, i) {
  const { foe, turn, side } = w;
  if (!i) { w.spun = side * 1.1; sound.tak(); return; }
  const { hold } = crackPose(w);
  w.done = true;
  sparkAt(hold, turn - side * TAU / 4, 10, COLOR.orange);
  sound.crack();
  sound.counter();
  hurtArm(foe, side, turn);
}
/* 밀어내며 치기: 한 손을 뻗은 팔의 팔꿈치 안쪽에 대고 옆으로 밀어내면서, 비는 얼굴로 다른 주먹을 뻗습니다. 다 밀어낸 순간이 곧 맞는 순간입니다. 손은 때릴 때까지 팔꿈치에서 떨어지지 않습니다.
   한 번에 끝나지 않습니다. 주먹 두 대만큼 깎고 멀리 밀어내며, 적은 무기를 쥔 채 뒤로 넘어졌다가 일어납니다.
   칼리(아르니스): 뺏기 전에 손부터 칩니다(뱀의 이빨 뽑기). 무기 쥔 팔을 내리쳐 떨어뜨리게 하고, 되돌아오며 그 팔을 한 번 더 치고, 막대기를 머리 위로 한 바퀴 돌려(레돈도) 관자놀이를 후려칩니다. 빈손은 내내 적의 팔을 눌러 둡니다. */
const FLOW = {                                // near 끌어당긴 거리, slap 팔에 손을 대거나 눌러 잡는 때, hits 맞는 때, end 풀려나는 때
  brush: { near: 92, slap: 0.11, hits: [0.11, 0.36], go: 0.16, stay: 0.08, end: 0.7, wide: 1.3, hurt: 2, push: 190 },   // 앞의 hits는 팔꿈치에 손을 대는 때. go 주먹이 나가는 시간, stay 얼굴에 머무는 시간, wide 다 밀어냈을 때 팔이 벌어진 각도(나를 향하면 0), hurt 깎는 수, push 밀어내는 거리
  kali: { near: 94, slap: 0.08, hits: [0.12, 0.25], out: 0.3, end: 0.5 },   // 손목을 두 번 치고 놓아줍니다
  crack: { near: 94, slap: 0.1, hits: [0.1, 0.38], end: 0.66, push: 50 },   // 손목을 낚아채는 때와 팔꿈치를 내리찍어 꺾는 때
  wrench: { near: 94, slap: 0.1, hits: [0.1, 0.42], end: 0.72, push: 60, fall: 1.25 },   // 손목을 움켜쥐는 때와 무기가 빠지는 때. fall은 넘어지는 쪽이 옆으로 벌어진 각도
  snatch: { near: 100, slap: 0.08, hits: [0.08, 0.19, 0.31, 0.39, 0.5], pull: 0.38, back: 0.46, end: 0.62, push: 45 },   // 손목을 쳐내고(탁), 총열을 잡고(탁), 비틀어 빼내고, 슬라이드를 당기고(차), 놓는(카닥) 때. pull 가슴 앞으로 가져온 때, back 슬라이드를 다 당긴 때
};
function brushTwist(t) {                       // 어깨가 도는 각도. 미는 손은 끌고, 때리는 쪽 어깨가 앞으로 나갑니다
  const { hits: [touch, hit], stay, end } = FLOW.brush;
  return mix(mix(0.14 * Ease.cubicOut(span(t, 0, touch)), -0.28, Ease.cubicInOut(span(t, touch, hit))), 0, Ease.cubicInOut(span(t, hit + stay, end)));
}
function brushPose(w) {                        // 두 손의 자리와, 적의 손목(hold), 손을 댄 팔꿈치 안쪽(spot)
  const { t, side, from, start, reach, foe, turn, push } = w, { me } = fight, { hits: [touch, hit], go, stay, end, wide } = FLOW.brush, chest = chestOf(me), out = turn - side * TAU / 4;
  const shoulder = polar(chestOf(foe), out, 24), head = foeHead(foe), face = w.goal ?? polar(head, aimAt(head, chest), HEAD_R * foe.size + FIST_R - 3), p = Ease.cubicInOut(span(t, touch, hit)), home = Ease.cubicInOut(span(t, hit + stay, end));
  const hold = push ? polar(shoulder, turn + Math.PI + side * mix(push.way, wide, p), mix(push.long, 43, p)) : vec(from.x + foe.x - start.x, from.y + foe.y - start.y);   // 팔꿈치가 굽은 채 밀려납니다
  const spot = w.spot ?? polar(elbow(shoulder, hold, side), out + Math.PI, 14), palm = blend(offBody(me, reach[-side]), spot, Ease.cubicInOut(Math.min(1, t / touch)));
  const fist = blend(blend(offBody(me, reach[side]), inFlow(w, 16, 27), Ease.cubicInOut(span(t, 0, hit - go))), face, Ease.cubicIn(span(t, hit - go, hit)));   // 뒤로 당겼다가 얼굴로
  return { hands: { [-side]: lerp(palm, guardAt(me, -side, chest), home), [side]: lerp(fist, guardAt(me, side, chest), home) }, hold, spot, shoulder };
}
function brushHit(w, i) {
  const { foe, turn, side } = w;
  if (!i) {                                   // 팔꿈치에 손을 댑니다
    const { hold, shoulder } = brushPose(w);
    w.push = { way: side * bend(turn + Math.PI, aimAt(shoulder, hold)), long: dist(shoulder, hold) };
    w.spun = side * 0.4;                      // 밀리는 팔을 따라 몸이 열립니다
    sound.slip();
    return;
  }
  const at = polar(foeHead(foe), turn + Math.PI, HEAD_R * foe.size), { hurt, push } = FLOW.brush;
  Object.assign(w, { done: true, spot: brushPose(w).spot, goal: polar(at, turn + Math.PI, FIST_R - 3) });   // 두 손은 닿았던 자리에서 거둡니다
  sparkAt(at, turn, 12, COLOR.orange);
  sound.counter();
  foe.hp -= hurt;
  jolt(foe, { held: null, open: 0, stun: foe.def.daze, push: polar(vec(0, 0), turn, push), flung: true });
  if (foe.hp > 0) { topple(foe, turn); return; }
  drop(foe, 'shot', turn);
  fight.bodies.at(-1).fling = push;
}
/* 막대기를 쥔 손과 방향. [때, 앞, 옆, 막대기의 방향, 떠오른 높이, 다가가는 곡선]. 방향은 적 쪽이 0이고, 때리는 손 쪽이 +입니다. 마지막에 한 바퀴(TAU)를 돌아옵니다 */
const KALI_TIP = 62;                         // 손에서 굵은 끝 한가운데까지의 거리
const KALI = [
  [0.06, 18, 34, 1.3, 0.3, 'cubicOut'],
  [0.12, 22, 12, -0.72, 0, 'quadIn'],         // 안에서 바깥으로, 무기 쥔 팔을 칩니다
  [0.17, 26, -4, -1.45, 0, 'cubicOut'],
  [0.25, 26, 4, -0.9, 0, 'quadIn'],           // 바깥에서 되돌아오며 그 팔을 또 칩니다
  [0.36, 10, 14, 2.9, 1, 'cubicInOut'],       // 머리 위로 돌립니다
  [0.47, 34, 2, TAU - 0.42, 0.2, 'quadIn'],   // 관자놀이
  [0.56, 34, 16, TAU + 1, 0, 'cubicOut'],
];
function kaliPose(w) {                        // 막대기를 쥔 손(at)과 방향, 떠오른 높이, 눌러 둔 적의 손목(hold), 평소 자세로 돌아온 정도(back)
  const { t, turn, side, from } = w, { slap, hits, out, end } = FLOW.kali, rest = restOf('bat'), i = KALI.findIndex(([when]) => t < when);
  const hold = lerp(lerp(from, inFlow(w, 58, -32), Ease.cubicOut(Math.min(1, t / slap))), inFlow(w, 60, -16), Ease.cubicOut(span(t, hits[1], hits[1] + 0.06)));
  const key = ([, ahead, aside, way, lift]) => ({ at: inFlow(w, ahead, aside), way, lift }), start = { at: rest.at, way: side * bend(turn, rest.angle), lift: 0 }, b = key(KALI.at(i)), a = i > 0 ? key(KALI[i - 1]) : i ? b : start;
  const p = i < 0 ? 1 : Ease[KALI[i][5]](span(t, i ? KALI[i - 1][0] : 0, KALI[i][0])), back = Ease.cubicInOut(span(t, out, end));
  return { at: lerp(lerp(a.at, b.at, p), rest.at, back), angle: turnTo(turn + side * mix(a.way, b.way, p), rest.angle, back), lift: mix(a.lift, b.lift, p) * (1 - back), hold, back };
}
function kaliHit(w, i) {
  const { foe, turn, side } = w, { at, angle } = kaliPose(w), tip = polar(at, angle, KALI_TIP), way = turn + (i ? side : -side) * TAU / 4;   // way는 막대기가 지나가는 쪽
  sound.bonk([1.35, 1.2, 0.85][i]);
  sparkAt(tip, way, i < 2 ? 7 : 12, COLOR.orange);
  w.spun = i ? side * 0.45 : -side * 0.3;
  Object.assign(foe, { flash: 0.08, lean: polar(foe.lean, way, 9) });
  if (!i) { knockAway(foe); Object.assign(foe, { stun: 9, open: 1 }); return; }   // 맞은 손이 무기를 놓쳐 멀리 튕겨 나갑니다
  w.done = true;                              // 되돌아오며 한 번 더 치고 놓아줍니다. 그 팔은 잠깐 못 씁니다
  sound.counter();
  wear();
  hurtArm(foe, side, turn);
}
/* 손목 꺾어 뺏기(칼, 몽둥이, 일본도를 든 적에게 F): 아이키도의 손목 뒤집기(고테가에시)입니다. 두 손으로 손목을 움켜쥐고 바깥으로 꺾어 무기만 빼냅니다. 적은 깎이지 않고, 꺾인 팔을 따라 빙글 돌며 옆으로 넘어집니다. */
function wrenchPose(w) {                      // 두 손의 자리와, 적의 손목(hold), 무기의 방향. 뺏은 무기는 오른손에 있습니다
  const { t, side, from, start, foe, turn, reach, slant, done } = w, { me } = fight, { hits: [grab, got], end } = FLOW.wrench;
  const q = Ease.cubicOut(span(t, 0, grab)), p = Ease.cubicInOut(span(t, grab, got)), k = Ease.cubicInOut(span(t, got, end));
  const hold = lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), inFlow(w, mix(60, 44, p) + 14 * Math.sin(Math.PI * p), mix(-16, -48, p)), q), angle = slant + side * (0.3 * q + 2.1 * p);
  const grip = s => lerp(offBody(me, reach[s]), polar(hold, turn + TAU / 4, s * 9), q);
  if (!done) return { hands: { [-1]: grip(-1), 1: grip(1) }, hold, angle };
  const rest = restOf(me.tool), at = lerp(grip(1), rest.at, k);
  return { hands: { [-1]: lerp(grip(-1), rest.left, k), 1: at }, hold, at, angle: turnTo(angle, rest.angle, k) };
}
function wrenchHit(w, i) {
  const { foe, turn, side } = w, { push, fall } = FLOW.wrench;
  if (!i) { w.spun = side * 1.1; sound.tak(); return; }   // 꺾이는 팔을 따라 몸이 돕니다
  const { hold } = wrenchPose(w), way = turn - side * fall;
  strip(w);
  Object.assign(foe, { push: polar(vec(0, 0), way, push) });
  topple(foe, way, side);
  sparkAt(hold, way, 8, COLOR.orange);
  sound.wrest();
  sound.counter();
}
/* 총 뺏기(총 든 적에게 F): 한 손으로 총 쥔 손목을 바깥으로 쳐내고(탁), 다른 손으로 총열을 잡아(탁), 총구를 적 쪽으로 비틀어 빼냅니다. 깎지 않고 살짝 밀어 뒤로 넘어뜨립니다.
   뺏은 총은 가슴 앞에서 슬라이드를 당겼다 놓고(차카닥) 바로 겨눕니다. 그동안 클릭하면 겨누자마자 쏩니다. */
function snatchPose(w) {                      // 두 손의 자리와, 적의 손목(hold), 총의 자리(at)와 방향, 슬라이드가 밀린 정도, 슬라이드를 당기는 중인지
  const { t, side, from, start, foe, turn, reach, slant, done } = w, { me } = fight, { hits: [slap, grip, rip, , snap], pull, back, end } = FLOW.snatch, k = (a, b) => span(t, a, b), chest = chestOf(me);
  const q = Ease.cubicOut(k(0, slap)), g = Ease.cubicIn(k(slap, grip)), p = Ease.cubicInOut(k(grip, rip)), a = Ease.cubicInOut(k(rip, pull)), b = Ease.backOut(k(snap + 0.02, end));
  const hold = lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), inFlow(w, mix(64, 56, p), mix(-34, -26, p)), q);   // 쳐낸 총구는 내 몸 옆으로 빠집니다
  const at = lerp(lerp(hold, inFlow(w, 40, 6), a), polar(chest, turn, GUN.hold), b), angle = turnTo(slant + side * (0.45 * q + 1.5 * p), turn - side * 0.45 * (1 - b), a);
  const palm = lerp(offBody(me, reach[-side]), polar(hold, turn - side * TAU / 4, -8), q), wind = lerp(offBody(me, reach[side]), inFlow(w, 26, 34), q), barrel = polar(at, angle, 20 * (1 - a));   // 총열을 잡았던 손은 가슴 앞에서 손잡이로 고쳐 쥡니다
  const slide = t < snap ? Ease.quadOut(k(pull, back)) : 1 - k(snap, snap + 0.025), rack = polar(at, angle, 14 - 24 * slide), brace = polar(polar(at, angle, -7), angle - TAU / 4, 10);
  const shove = beside(chest, turn, 34 + 44 * Math.sin(Math.PI * k(rip, pull)), -side * 14), free = done ? lerp(lerp(lerp(palm, shove, k(rip, rip + 0.03)), rack, k(rip + 0.04, pull)), brace, k(snap, snap + 0.08)) : palm;   // 손목을 놓으며 밀치고, 슬라이드를 당긴 뒤 총을 받쳐 쥡니다
  return { hands: { [-side]: free, [side]: lerp(wind, barrel, g) }, hold, at, angle, slide: done ? slide : 0, racking: done && t < snap + 0.04 };
}
function snatchHit(w, i) {
  const { foe, turn, side } = w, { hold, at, angle } = snatchPose(w);
  if (i === 0) { sound.tak(); sparkAt(hold, turn - side * TAU / 4, 5, COLOR.orange); }
  else if (i === 1) { w.spun = side * 0.5; sound.tak(1.35); sparkAt(polar(at, angle, 20), turn - side * TAU / 4, 7, COLOR.orange); }
  else if (i === 2) {
    strip(w);
    foe.push = polar(vec(0, 0), turn, FLOW.snatch.push);
    topple(foe, turn);
    sparkAt(hold, turn, 8, COLOR.orange);
    sound.wrest();
    sound.counter();
  }
  else i === 3 ? sound.rack() : sound.snap();
}
function strip(w) {                           // 적의 무기가 내 손으로 옵니다. 적은 깎이지 않고 맨주먹이 됩니다
  const { foe } = w;
  w.done = true;
  Object.assign(fight.me, { tool: foe.def.tool, rounds: foe.rounds ?? 0 });
  Object.assign(foe, { ...bared(foe), hand: 1, held: null, open: 0, stun: foe.def.daze, rest: 0.3 + Math.random() * 0.5, flung: true });
}
