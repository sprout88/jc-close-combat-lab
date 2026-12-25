// 맨손과 몽둥이로 이어 때리는 반격: 밀어내며 치기와 칼리 막대기 반격

/* 파란 팔에 클릭하면 나갑니다. 둘 다 적의 무기를 뺏지 않고, 그동안 무적입니다. 칼리는 버티는 수와 상관없이 끝내고, 밀어내며 치기는 끝내지 않고 멀리 밀어 넘어뜨립니다.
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
  me.angle = w.turn + (kind === 'brush' ? w.side * brushTwist(w.t) : 0);
  if (!w.done) {
    Object.assign(foe, blend(w.start, w.to, Ease.cubicOut(Math.min(1, w.t / slap))), { open: 1, angle: turnTo(foe.angle, w.look + (w.spun ?? 0), easeTo(dt, kind === 'brush' ? 10 : 30)) });
    foe.held = flowPose(w).hold;
  }
  hits.forEach((at, i) => { if (!w.done && was < at && w.t >= at) kind === 'brush' ? brushHit(w, i) : kaliHit(w, i); });
  if (w.t < end) return;
  me.flow = null;
  next();
}
const flowPose = w => w.kind === 'brush' ? brushPose(w) : kaliPose(w);
/* 밀어내며 치기: 한 손을 뻗은 팔의 팔꿈치 안쪽에 대고 옆으로 밀어내면서, 비는 얼굴로 다른 주먹을 뻗습니다. 다 밀어낸 순간이 곧 맞는 순간입니다. 손은 때릴 때까지 팔꿈치에서 떨어지지 않습니다.
   한 번에 끝나지 않습니다. 주먹 두 대만큼 깎고 발차기만큼 멀리 밀어내며, 적은 무기를 쥔 채 뒤로 넘어졌다가 일어납니다.
   칼리(아르니스): 뺏기 전에 손부터 칩니다(뱀의 이빨 뽑기). 무기 쥔 팔을 내리쳐 떨어뜨리게 하고, 되돌아오며 그 팔을 한 번 더 치고, 막대기를 머리 위로 한 바퀴 돌려(레돈도) 관자놀이를 후려칩니다. 빈손은 내내 적의 팔을 눌러 둡니다. */
const FLOW = {                                // near 끌어당긴 거리, slap 팔에 손을 대거나 눌러 잡는 때, hits 맞는 때, end 풀려나는 때
  brush: { near: 92, slap: 0.11, hits: [0.11, 0.36], go: 0.16, stay: 0.08, end: 0.7, wide: 1.3, hurt: 2, push: 190 },   // 앞의 hits는 팔꿈치에 손을 대는 때. go 주먹이 나가는 시간, stay 얼굴에 머무는 시간, wide 다 밀어냈을 때 팔이 벌어진 각도(나를 향하면 0), hurt 깎는 수, push 밀어내는 거리
  kali: { near: 94, slap: 0.08, hits: [0.12, 0.25, 0.47], out: 0.56, end: 0.76 },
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
  Object.assign(foe, { held: null, open: 0, flash: 0.12, stun: foe.def.daze, rest: 0.3 + Math.random() * 0.5, push: polar(vec(0, 0), turn, push), flung: true });
  if (foe.hp > 0) { topple(foe, turn); return; }
  drop(foe, 'shot', turn);
  fight.bodies.at(-1).fling = push;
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
