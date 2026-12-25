// 맨손과 몽둥이로 이어 때리는 반격: 쳐내고 치기와 칼리 막대기 반격

/* 파란 팔에 클릭하면 나갑니다. 둘 다 적의 무기를 뺏지 않고, 버티는 수와 상관없이 끝나며, 그동안 무적입니다.
   side는 먼저 때리는 내 손의 쪽입니다. 적의 뻗은 팔은 그 반대쪽에 있어서, 반대쪽 손(-side)이 그 팔을 다룹니다.
   자리는 모두 가슴에서 적 쪽으로 앞(ahead), 때리는 손 쪽으로 옆(aside)입니다. */
const inFlow = (w, ahead, aside) => beside(chestOf(fight.me), w.turn, ahead, w.side * aside);
function flowInto(foe, kind) {
  const { me } = fight, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], reach = reachOf(me);
  closeArms();     // 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, queued: false, hand: 1, vx: 0, vy: 0, angle: turn, flow: { t: 0, kind, foe, turn, side: foe.openHand, from: hand, reach, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), FLOW[kind].near)), look: foe.angle, done: false } });
  if (kind === 'kali') sound.land();
}
function flowOn(dt) {
  const { me } = fight, w = me.flow, { foe, kind } = w, was = w.t, { near, hits, end, slap } = FLOW[kind];
  w.t += dt;
  me.angle = w.turn + (kind === 'swat' ? w.side * swatTwist(w.t) : 0);
  if (!w.done) {
    Object.assign(foe, blend(w.start, w.to, Ease.cubicOut(Math.min(1, w.t / slap))), { open: 1, angle: turnTo(foe.angle, w.look + (w.spun ?? 0), easeTo(dt, kind === 'swat' ? 14 : 30)) });
    foe.held = flowPose(w).hold;
  }
  hits.forEach((at, i) => { if (!w.done && was < at && w.t >= at) kind === 'swat' ? swatHit(w, i) : kaliHit(w, i); });
  if (w.t < end) return;
  me.flow = null;
  next();
}
const flowPose = w => w.kind === 'swat' ? swatPose(w) : kaliPose(w);
/* 쳐내고 치기(타탁): 한 손으로 뻗은 팔의 팔꿈치 안쪽을 바깥으로 쳐냅니다. 그 팔은 어깨를 축으로 호를 그리며 튕겨 나갔다가(flung) 살짝 돌아오고, 그때 다른 주먹으로 얼굴을 칩니다. 적은 살짝 밀려나며 쓰러집니다.
   칼리(아르니스): 뺏기 전에 손부터 칩니다(뱀의 이빨 뽑기). 무기 쥔 팔을 내리쳐 떨어뜨리게 하고, 되돌아오며 그 팔을 한 번 더 치고, 막대기를 머리 위로 한 바퀴 돌려(레돈도) 관자놀이를 후려칩니다. 빈손은 내내 적의 팔을 눌러 둡니다. */
const FLOW = {                                // near 끌어당긴 거리, slap 팔을 쳐내거나 눌러 잡는 때, hits 맞는 때, end 풀려나는 때
  swat: { near: 92, slap: 0.12, hits: [0.12, 0.43], cock: 0.06, go: 0.1, stay: 0.08, end: 0.76, flung: 0.29, far: 2.1, rest: 1.55 },   // cock 쳐낼 손을 안쪽으로 당긴 때, go 주먹이 나가는 시간, stay 얼굴에 머무는 시간, flung 팔이 다 튕겨 나간 때, far와 rest 그때와 돌아온 뒤에 팔이 벌어진 각도(나를 향하면 0)
  kali: { near: 94, slap: 0.08, hits: [0.12, 0.25, 0.47], out: 0.56, end: 0.76 },
};
function swatTwist(t) {                       // 어깨가 도는 각도. 쳐낼 때와 때릴 때 뻗는 쪽 어깨가 앞으로 나갑니다
  const { hits: [slap, hit], cock, go, stay, end } = FLOW.swat;
  return mix(mix(mix(mix(0, -0.12, Ease.cubicOut(span(t, 0, cock))), 0.24, Ease.cubicOut(span(t, cock, slap + 0.05))), -0.28, Ease.cubicInOut(span(t, hit - go * 1.6, hit))), 0, Ease.cubicInOut(span(t, hit + stay, end)));
}
function swatPose(w) {                        // 두 손의 자리와, 적의 손목(hold), 쳐내는 팔꿈치 안쪽(spot)
  const { t, side, from, start, reach, foe, turn, fling } = w, { me } = fight, { hits: [slap, hit], cock, go, stay, end, flung, far, rest } = FLOW.swat, chest = chestOf(me), out = turn - side * TAU / 4;
  const shoulder = polar(chestOf(foe), out, 24), head = foeHead(foe), face = w.goal ?? polar(head, aimAt(head, chest), HEAD_R * foe.size + FIST_R - 3), home = Ease.cubicInOut(span(t, hit + stay, end));
  const swung = fling && mix(mix(fling.way, far, Ease.cubicOut(span(t, slap, flung))), rest, Ease.backOut(span(t, flung, hit + 0.02)));   // 확 튕겨 나가 느려지고, 돌아올 때는 조금 지나쳤다가 멎습니다
  const hold = fling ? polar(shoulder, turn + Math.PI + side * swung, mix(fling.long, 52, Ease.cubicOut(span(t, slap, flung)))) : vec(from.x + foe.x - start.x, from.y + foe.y - start.y);
  const spot = fling?.spot ?? polar(elbow(shoulder, hold, side), out + Math.PI, 14);
  const swat = blend(blend(blend(offBody(me, reach[-side]), inFlow(w, 30, 6), Ease.cubicOut(span(t, 0, cock))), spot, Ease.quadIn(span(t, cock, slap))), polar(spot, out, 34), Ease.cubicOut(span(t, slap, flung)));   // 안쪽으로 살짝 당겼다가 칩니다. 치고 나서도 바깥으로 휘두릅니다
  const fist = blend(blend(offBody(me, reach[side]), inFlow(w, 12, 30), Ease.cubicInOut(span(t, cock, hit - go))), face, Ease.quadIn(span(t, hit - go, hit)));   // 뒤로 당겼다가 얼굴로
  return { hands: { [-side]: lerp(swat, guardAt(me, -side, chest), Ease.cubicInOut(span(t, flung, end))), [side]: lerp(fist, guardAt(me, side, chest), home) }, hold, spot, shoulder };
}
function swatHit(w, i) {
  const { foe, turn, side } = w;
  if (!i) {                                   // 타: 팔
    const out = turn - side * TAU / 4, { hold, spot, shoulder } = swatPose(w);
    w.fling = { spot, way: side * bend(turn + Math.PI, aimAt(shoulder, hold)), long: dist(shoulder, hold) };
    sparkAt(spot, out, 8, COLOR.orange);
    Object.assign(foe, { lean: polar(foe.lean, out, 9) });
    w.spun = side * 0.45;                     // 튕겨 나간 팔을 따라 몸이 열립니다
    sound.land();
    return;
  }
  const at = polar(foeHead(foe), turn + Math.PI, HEAD_R * foe.size);   // 탁: 얼굴
  Object.assign(w, { done: true, goal: polar(at, turn + Math.PI, FIST_R - 3) });   // 주먹은 머리가 있던 자리에서 거둡니다
  sparkAt(at, turn, 12, COLOR.orange);
  sound.counter();
  drop(foe, 'shot', turn);
  fight.bodies.at(-1).fling = 70;             // 살짝 밀려납니다
}
/* 막대기를 쥔 손과 방향. [때, 앞, 옆, 막대기의 방향, 떠오른 높이, 다가가는 곡선]. 방향은 적 쪽이 0이고, 때리는 손 쪽이 +입니다. 마지막에 한 바퀴(TAU)를 돌아옵니다 */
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
  const { foe, turn, side } = w, { at, angle } = kaliPose(w), tip = polar(at, angle, WHIP_BAT.deep), way = turn + (i ? side : -side) * TAU / 4;   // way는 막대기가 지나가는 쪽
  sound.bonk([1.35, 1.2, 0.85][i]);
  sparkAt(tip, way, i < 2 ? 7 : 12, COLOR.orange);
  if (i < 2) {
    if (armed(foe)) { disarm(foe); Object.assign(foe, { stun: 9, open: 1 }); }   // 맞은 손이 무기를 놓칩니다
    w.spun = i ? side * 0.45 : -side * 0.3;
    Object.assign(foe, { flash: 0.08, lean: polar(foe.lean, way, 9) });
    return;
  }
  w.done = true;
  splashAt(foeHead(foe), way, 14);
  sound.counter();
  drop(foe);
  fight.bodies.at(-1).angle = way - side * 0.5;   // 맞은 쪽으로 고꾸라집니다
}
