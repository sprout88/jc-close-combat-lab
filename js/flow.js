// 이어지는 반격: 밀어내며 치기와 칼리 막대기 반격(클릭), 무기 뺏기(F)

/* 파란 팔에 Q를 누르면 맨손은 crack, 몽둥이는 kali가 나가고(maimArm), F를 누르면 snatch가 나갑니다(counter). brush는 쓰이지 않습니다. 무적이 아니라서, 그동안 다른 적에게 맞으면 체력이 줄지만 뺏기는 끝까지 갑니다. 클릭은 적의 무기를 뺏지 않고, F는 뺏기만 하고 깎지 않습니다. 칼리는 버티는 수와 상관없이 끝내고, 밀어내며 치기는 끝내지 않고 멀리 밀어 넘어뜨립니다.
   side는 먼저 때리는 내 손의 쪽입니다. 적의 뻗은 팔은 그 반대쪽에 있어서, 반대쪽 손(-side)이 그 팔을 다룹니다.
   자리는 모두 가슴에서 적 쪽으로 앞(ahead), 때리는 손 쪽으로 옆(aside)입니다. */
const inFlow = (w, ahead, aside) => beside(chestOf(fight.me), w.turn, ahead, w.side * aside);
function flowInto(foe, kind) {
  const { me } = fight, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], reach = reachOf(me), slant = foe.def.tool ? slantOf(foe) : 0;
  if (me.tool && (kind === 'snatch' || kind === 'wrest')) { putDown(); me.tool = null; }   // 쥐던 것은 옆에 버리고 두 손을 씁니다
  closeArms();     // 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, ...HALT, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, shot: null, raise: null, queued: false, hand: 1, vx: 0, vy: 0, angle: turn, sheath: 0, noto: 0, flow: { t: 0, kind, foe, turn, slant, side: foe.openHand, from: hand, reach, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), FLOW[kind].near)), look: foe.angle, tool: foe.def.tool, gun: shooter(foe), done: false } });
  if (kind === 'kali') sound.land();
}
function flowOn(dt) {
  const { me } = fight, w = me.flow, { foe, kind } = w, was = w.t, { near, hits, end, slap } = FLOW[kind];
  w.t += dt;
  me.angle = w.turn + w.side * (kind === 'brush' ? brushTwist(w.t) : kind === 'kali' ? 0 : -0.3 * Math.sin(Math.PI * span(w.t, 0, hits[2] ? hits[3] : end)));   // 뺏을 때는 꺾는 팔 쪽으로 어깨를 틉니다
  if (kind === 'crack') me.angle = w.turn + crackPose(w).turn;
  if (kind === 'wrest') me.angle = w.turn - w.side * 0.3 * Math.sin(Math.PI * span(w.t, 0, end));   // 비틀어 당길 때 어깨를 틉니다   // 당길 때와 칠 때 어깨를 틉니다
  if (!w.done) {
    Object.assign(foe, blend(w.start, w.to, Ease.cubicOut(Math.min(1, w.t / slap))), { open: 1, angle: turnTo(foe.angle, w.look + (w.spun ?? 0), easeTo(dt, kind === 'kali' ? 30 : 10)) });
    foe.held = flowPose(w).hold;
  }
  hits.forEach((at, i) => { if (was < at && w.t >= at) ({ brush: brushHit, kali: kaliHit, snatch: snatchHit, wrest: wrestHit, crack: crackHit })[kind](w, i); });
  if (w.t < end) return;
  me.flow = null;
  next();
}
const flowPose = w => ({ brush: brushPose, kali: kaliPose, snatch: snatchPose, wrest: wrestPose, crack: crackPose })[w.kind](w);
/* 팔 부러뜨리기(맨손으로 파란 팔에 Q): 뻗은 팔 쪽 손(-side)으로 손목을 낚아채(grab), 활시위를 당기듯 내 옆으로 쭉 잡아당겨 팔을 팽팽하게 펴고(pull),
   그동안 다른 주먹(side)을 뒤로 뺐다가, 팽팽해진 팔의 한가운데(팔꿈치)를 주먹으로 쳐서 두둑 꺾습니다(snap). 꺾인 팔꿈치는 친 쪽으로 꺾여 들어간 채 잠깐 붙들려 있다가 놓여납니다(free).
   적은 그 팔을 영영 못 쓰고, 쥐고 있던 무기는 내 뒤로 튕겨 나갑니다(hurtArm). */
const CRACK = { taut: [34, -54], cock: [-14, 34], pull: 0.36, punch: 0.05, arm: 54, fold: 36, flinch: 0.5, hurt: 1 };   // hurt: 꺾을 때 깎는 체력
/* taut 팽팽하게 당길 손목의 자리, cock 뒤로 쭉 뺀 주먹의 자리(앞, 옆), pull 다 당기는 때, punch 주먹이 꽂히는 시간(expoOut, 아주 짧게),
   arm 적의 팔이 펴지는 길이(이보다 길게 늘이지 않습니다), fold 꺾인 뒤 어깨에서 손목까지(팔 마디의 길이는 그대로, 팔꿈치만 거꾸로 접힘), flinch 꺾일 때 적의 몸이 홱 비틀리는 각도.
   원칙: 준비(손목을 당기며 주먹을 뒤로 빼기)는 길게, 꺾기는 아주 빠르게 딜레이 없이, 그 순간 적도 같이 움직입니다 */
function crackPose(w) {
  const { me } = fight, { t, side, from, start, foe, reach, slant } = w, { hits: [grab, snap, free], end } = FLOW.crack, chest = chestOf(me), k = (a, b) => span(t, a, b), at = ([a, b]) => offBody(me, [a, b * side]);
  const q = Ease.cubicOut(k(0, grab)), p = Ease.cubicInOut(k(grab, CRACK.pull)), hit = Ease.expoOut(k(snap - CRACK.punch, snap)), back = Ease.cubicInOut(k(free, end)), fold = Ease.expoOut(k(snap, snap + CRACK.punch));
  const shoulder = polar(chestOf(foe), foe.angle + TAU / 4, side * 24 * foe.size), reachOk = to => { const d = dist(shoulder, to); return d > CRACK.arm * foe.size ? polar(shoulder, aimAt(shoulder, to), CRACK.arm * foe.size) : to; };   // 적의 팔은 제 길이보다 늘어나지 않습니다
  const pulled = reachOk(lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), at(CRACK.taut), p));   // 손목을 활시위처럼 내 옆으로 당겨 팔을 쭉 폅니다
  const hold = lerp(pulled, polar(shoulder, aimAt(shoulder, pulled), CRACK.fold * foe.size), fold);   // 꺾이면 손목이 어깨 쪽으로 접혀 들어옵니다
  const mid = lerp(shoulder, pulled, 0.5), cock = at(CRACK.cock);
  const face = polar(mid, aimAt(mid, cock), FIST_R + ARM_R - 2);
  const fist = lerp(lerp(offBody(me, reach[side]), cock, Ease.cubicInOut(k(0, snap - CRACK.punch))), face, hit);   // 당기는 동안 주먹을 뒤로 쭉 뺐다가, 팔꿈치로 확 꽂습니다
  const grip = lerp(offBody(me, reach[-side]), hold, q);
  return { hands: { [-side]: lerp(grip, guardAt(me, -side, chest), back), [side]: lerp(fist, guardAt(me, side, chest), back) }, hold, angle: slant + side * (0.3 * q + 0.9 * p), turn: side * 0.35 * p * (1 - hit) - side * 0.3 * hit * (1 - back) };   // 당길 때 어깨를 뒤로 젖혔다가, 칠 때 앞으로 틉니다
}
function crackHit(w, i) {
  const { foe, turn, side } = w;
  if (i === 0) { w.spun = side * 0.6; sound.tak(); return; }
  if (i === 1) {                              // 팔꿈치를 쳐서 두둑 꺾습니다. 꺾인 팔꿈치는 친 쪽으로 들어간 채 남습니다
    const { hold } = crackPose(w), shoulder = polar(chestOf(foe), foe.angle + TAU / 4, side * 24), mid = lerp(shoulder, hold, 0.5), cock = offBody(fight.me, [CRACK.cock[0], CRACK.cock[1] * side]);
    w.broke = true;                           // 이제 팔꿈치가 거꾸로 접힙니다(armsOf). 마디 길이는 그대로입니다
    w.spun = side * (0.6 - CRACK.flinch * 2);  // 꺾이는 순간 적의 몸이 반대로 홱 비틀립니다
    sparkAt(mid, aimAt(cock, mid), 12, COLOR.orange);
    foe.hp -= CRACK.hurt;                     // 꺾는 순간 깎고, 다 깎였으면 놓아줄 때 쓰러집니다
    sound.crack();
    sound.counter();
    return;
  }
  w.done = true;
  if (foe.hp <= 0) { Object.assign(foe, { held: null, open: 0 }); drop(foe, 'shot', turn); return; }
  hurtArm(foe, side, turn, false, LAME.crack);
}
/* 밀어내며 치기: 한 손을 뻗은 팔의 팔꿈치 안쪽에 대고 옆으로 밀어내면서, 비는 얼굴로 다른 주먹을 뻗습니다. 다 밀어낸 순간이 곧 맞는 순간입니다. 손은 때릴 때까지 팔꿈치에서 떨어지지 않습니다.
   한 번에 끝나지 않습니다. 주먹 두 대만큼 깎고 멀리 밀어내며, 적은 무기를 쥔 채 뒤로 넘어졌다가 일어납니다.
   칼리(아르니스): 뺏기 전에 손부터 칩니다(뱀의 이빨 뽑기). 무기 쥔 팔을 내리쳐 떨어뜨리게 하고, 되돌아오며 그 팔을 한 번 더 치고, 막대기를 머리 위로 한 바퀴 돌려(레돈도) 관자놀이를 후려칩니다. 빈손은 내내 적의 팔을 눌러 둡니다. */
const FLOW = {                                // near 끌어당긴 거리, slap 팔에 손을 대거나 눌러 잡는 때, hits 맞는 때, end 풀려나는 때
  brush: { near: 92, slap: 0.11, hits: [0.11, 0.36], go: 0.16, stay: 0.08, end: 0.7, wide: 1.3, hurt: 2, push: 190 },   // 앞의 hits는 팔꿈치에 손을 대는 때. go 주먹이 나가는 시간, stay 얼굴에 머무는 시간, wide 다 밀어냈을 때 팔이 벌어진 각도(나를 향하면 0), hurt 깎는 수, push 밀어내는 거리
  kali: { near: 94, slap: 0.08, hits: [0.12, 0.25], out: 0.3, end: 0.5 },   // 손목을 두 번 치고 놓아줍니다
  crack: { near: 94, slap: 0.1, hits: [0.1, 0.42, 0.62], end: 0.85, push: 50 },   // 손목을 낚아채는 때, 팔꿈치를 쳐서 꺾는 때, 놓아주는 때
  wrest: { near: 96, slap: 0.1, hits: [0.1, 0.4, 0.45], end: 0.8 },   // 총구와 손을 움켜쥐는 때, 비튼 뒤 개머리판을 내지르는 때(이때 총이 내 것이 됩니다), 얼굴에 꽂히는 때
  snatch: { near: 100, slap: 0.08, hits: [0.08, 0.19, 0.31, 0.39, 0.5], pull: 0.38, back: 0.46, end: 0.62 },   // 손목을 쳐내고(탁), 총열을 잡고(탁), 비틀어 빼내고, 슬라이드를 당기고(차), 놓는(카닥) 때. pull 가슴 앞으로 가져온 때, back 슬라이드를 다 당긴 때. 칼, 몽둥이, 일본도는 슬라이드 없이 비틀어 빼낸 뒤 쥐는 자세로 가져옵니다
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
/* 무기 뺏기(무기 든 적에게 F): 한 손으로 무기 쥔 손목을 바깥으로 쳐내고(탁), 다른 손으로 무기를 잡아(탁), 적 쪽으로 비틀어 빼냅니다. 깎지도 넘어뜨리지도 않습니다.
   뺏긴 적은 빈손을 내려다보며 잠깐 허탈해하다가(bereave), 맨주먹으로 다시 덤빕니다.
   뺏은 총은 가슴 앞에서 슬라이드를 당겼다 놓고(차카닥) 바로 겨눕니다. 그동안 클릭하면 겨누자마자 쏩니다. 칼, 몽둥이, 일본도는 그대로 쥐는 자세로 가져옵니다. */
function snatchPose(w) {                      // 두 손의 자리와, 적의 손목(hold), 총의 자리(at)와 방향, 슬라이드가 밀린 정도, 슬라이드를 당기는 중인지
  const { t, side, from, start, foe, turn, reach, slant, done } = w, { me } = fight, { hits: [slap, grip, rip, , snap], pull, back, end } = FLOW.snatch, k = (a, b) => span(t, a, b), chest = chestOf(me);
  const q = Ease.cubicOut(k(0, slap)), g = Ease.cubicIn(k(slap, grip)), p = Ease.cubicInOut(k(grip, rip)), a = Ease.cubicInOut(k(rip, pull)), b = Ease.backOut(k(snap + 0.02, end));
  const hold = lerp(vec(from.x + foe.x - start.x, from.y + foe.y - start.y), inFlow(w, mix(64, 56, p), mix(-34, -26, p)), q);   // 쳐낸 총구는 내 몸 옆으로 빠집니다
  const at = lerp(lerp(hold, inFlow(w, 40, 6), a), polar(chest, turn, GUN.hold), b), angle = turnTo(slant + side * (0.45 * q + 1.5 * p), turn - side * 0.45 * (1 - b), a);
  const palm = lerp(offBody(me, reach[-side]), polar(hold, turn - side * TAU / 4, -8), q), wind = lerp(offBody(me, reach[side]), inFlow(w, 26, 34), q), barrel = polar(at, angle, 20 * (1 - a));   // 총열을 잡았던 손은 가슴 앞에서 손잡이로 고쳐 쥡니다
  const slide = t < snap ? Ease.quadOut(k(pull, back)) : 1 - k(snap, snap + 0.025), rack = polar(at, angle, 14 - 24 * slide), brace = polar(polar(at, angle, -7), angle - TAU / 4, 10);
  const shove = beside(chest, turn, 34 + 44 * Math.sin(Math.PI * k(rip, pull)), -side * 14);
  if (!w.gun || w.tool === 'rifle') {         // 칼, 몽둥이, 일본도, 소총: 쥔 데(grab)를 잡아 비틀어 빼낸 뒤, 두 손이 그 무기를 쥐는 자리로 갑니다
    const r = restOf(w.tool), s = done ? Ease.cubicInOut(k(rip, end - 0.04)) : 0, twist = slant + side * (0.45 * q + 1.5 * p), home = { 1: r.at, [-1]: r.left };
    const grab = polar(hold, twist, w.tool === 'dagger' ? 3 : w.tool === 'rifle' ? RIFLE.fore : 20), off = done ? lerp(lerp(palm, shove, k(rip, rip + 0.03)), home[-side], k(rip + 0.04, end - 0.04)) : palm;
    const at = lerp(hold, r.at, s), angle = turnTo(twist, r.angle, s), crank = w.tool === 'rifle' && done ? Math.sin(Math.PI * span(t, pull - 0.05, snap + 0.07)) : 0;   // 소총은 빈손으로 장전 손잡이를 당겼다 놓습니다
    const pulled = lerp(off, beside(at, angle, RIFLE.crank - RIFLE.pull * snatchRack(w), RIFLE.crankSide), crank);
    return { hands: { [-side]: pulled, [side]: lerp(lerp(wind, grab, g), home[side], s) }, hold, at, angle, slide: 0, racking: false };
  }
  const free = done ? lerp(lerp(lerp(palm, shove, k(rip, rip + 0.03)), rack, k(rip + 0.04, pull)), brace, k(snap, snap + 0.08)) : palm;   // 손목을 놓으며 밀치고, 슬라이드를 당긴 뒤 총을 받쳐 쥡니다
  return { hands: { [-side]: free, [side]: lerp(wind, barrel, g) }, hold, at, angle, slide: done ? slide : 0, racking: done && t < snap + 0.04 };
}
function snatchRack(w) {                      // 뺏은 소총의 장전 손잡이: pull부터 back까지 당기고, snap에 놓으면 탁 닫힙니다
  const { pull, back, hits: [, , , , snap] } = FLOW.snatch, { t } = w;
  return t < snap ? Ease.quadOut(span(t, pull, back)) : 1 - span(t, snap, snap + 0.025);
}
function snatchHit(w, i) {
  const { foe, turn, side } = w, { hold, at, angle } = snatchPose(w);
  if (i === 0) { sound.tak(); sparkAt(hold, turn - side * TAU / 4, 5, COLOR.orange); }
  else if (i === 1) { w.spun = side * 0.5; sound.tak(1.35); sparkAt(polar(at, angle, 20), turn - side * TAU / 4, 7, COLOR.orange); }
  else if (i === 2) {
    strip(w);
    bereave(foe, hold, side);
    sparkAt(hold, turn, 8, COLOR.orange);
    sound.wrest();
    sound.counter();
  }
  else if (w.gun) i === 3 ? sound.rack() : sound.snap();
}
/* 소총 뺏기(소총 든 적에게 F): 한 손으로 총구 쪽을, 다른 손으로 손잡이를 쥔 적의 손을 움켜쥐고(grab), 총구를 옆으로 밀어내며 총을 확 비틀어 당긴 뒤(twist, 길게),
   돌아온 개머리판으로 적의 얼굴을 팍 쳐내며(아주 빠르게, expoOut) 빼앗습니다. 적은 머리가 젖혀지고 빈손으로 허탈해합니다. 뺏은 총은 반 바퀴 돌려 겨누는 자세로 가져옵니다.
   cock 비틀어 당긴 손잡이의 자리, thrust 내지른 손잡이의 자리(가슴에서 앞, 옆), twist 총구를 밀어내는 각도, swing 내지를 때 개머리판이 비스듬히 들어가는 각도, butt 손잡이에서 개머리판 끝까지 */
const WREST = { cock: [26, -12], thrust: [40, 2], twist: 1.3, swing: 0.45, butt: 27 };
function wrestPose(w) {
  const { t, side, from, start, foe, turn, reach, slant } = w, { me } = fight, { hits: [grab, go, hit], end } = FLOW.wrest;
  const q = Ease.cubicOut(span(t, 0, grab)), p = Ease.cubicInOut(span(t, grab, go)), s = Ease.expoOut(span(t, go, hit)), b = Ease.cubicInOut(span(t, hit + 0.06, end));
  const held = vec(from.x + foe.x - start.x, from.y + foe.y - start.y), r = restOf('rifle');   // 적이 쥔 손잡이
  const twisted = slant + side * WREST.twist * p, strike = turn + Math.PI + side * WREST.swing, swung = twisted + bend(twisted, strike) * s;   // 개머리판이 적의 얼굴로 돌아 들어갑니다
  const grip = lerp(lerp(held, inFlow(w, ...WREST.cock), p), inFlow(w, ...WREST.thrust), s), at = lerp(grip, r.at, b), angle = swung + bend(swung, r.angle) * b;   // 뺏은 뒤 반 바퀴 돌려 겨눕니다
  const barrel = polar(at, angle, 32);
  return { hands: { 1: lerp(offBody(me, reach[1]), at, q), [-1]: lerp(lerp(offBody(me, reach[-1]), barrel, q), r.left, b) }, hold: at, at, angle, butt: polar(at, angle, -WREST.butt) };
}
function wrestHit(w, i) {
  const { foe, turn, side } = w, { at, butt } = wrestPose(w);
  if (i === 0) { w.spun = -side * 0.35; sound.tak(); sparkAt(polar(at, w.slant, 30), turn - side * TAU / 4, 5, COLOR.orange); return; }   // 움켜쥐며 총구를 옆으로 밉니다
  if (i === 1) { strip(w); bereave(foe, at, side); sound.heave(); return; }   // 비튼 총이 적의 손에서 빠지고, 그대로 개머리판을 내지릅니다
  sparkAt(butt, turn, 12, COLOR.orange);      // 개머리판이 얼굴에 꽂혀 머리가 홱 젖혀집니다(보이기만 합니다)
  Object.assign(foe, { lean: polar(foe.lean, turn, 16), flash: 0.1 });
  sound.bonk(0.8);
  sound.counter();
}
function strip(w) {                           // 적의 무기가 내 손으로 옵니다. 적은 깎이지 않고 맨주먹이 됩니다
  const { foe } = w;
  w.done = true;
  Object.assign(fight.me, { tool: foe.def.tool, rounds: foe.rounds ?? 0 });
  Object.assign(foe, { ...bared(foe), hand: 1, held: null, open: 0, stun: foe.def.daze, rest: 0.3 + Math.random() * 0.5, flung: true });
}
/* 뺏긴 뒤(bereave): 무기가 빠져나간 손이 jerk초에 제 가슴 쪽으로 움찔 딸려 오고, look초까지 두 손을 앞으로 모아 빈손을 내려다봅니다(고개를 숙입니다).
   end초 전 back초 동안 손을 거두어 평소 자세로 돌아오고, 맨주먹으로 다시 덤빕니다. 그동안은 움직이지도 싸우지도 않습니다. moveFoe가 bereftOn을, handsOf가 bereftHands를 부릅니다 */
const BEREFT = { jerk: 0.12, look: 0.4, end: 1.3, back: 0.3, bow: 14, recoil: -8 };
function bereave(foe, from, hand) {
  Object.assign(foe, { bereft: { t: 0, from: vec(from.x, from.y), hand }, stun: 0, open: 0, held: null, act: null, after: null, push: vec(0, 0), vx: 0, vy: 0 });
}
function bereftOn(foe, dt) {
  const s = foe.bereft;
  s.t += dt;
  foe.flash = Math.max(0, (foe.flash ?? 0) - dt);
  leanTo(foe, s.t < BEREFT.jerk ? BEREFT.recoil : s.t < BEREFT.end - BEREFT.back ? BEREFT.bow : 0, dt, 10);   // 움찔 뒤로 젖혔다가, 빈손을 내려다보며 고개를 숙입니다
  if (s.t >= BEREFT.end) Object.assign(foe, { bereft: null, act: null, after: null, rest: 0.2, turn: false });
}
function bereftHands(o, chest = chestOf(o)) {
  const { t, from, hand } = o.bereft, a = o.angle, { jerk, look, end, back } = BEREFT, k = Ease.expoOut(Math.min(1, t / jerk)), m = Ease.cubicInOut(span(t, jerk, look)), r = Ease.cubicInOut(span(t, end - back, end));
  const robbed = lerp(lerp(from, beside(chest, a, 30, hand * 30), k), beside(chest, a, 26, hand * 9), m), other = lerp(guardAt(o, -hand, chest), beside(chest, a, 22, -hand * 13), m);   // 빈손을 앞으로 모아 내려다봅니다
  return { [hand]: lerp(robbed, guardAt(o, hand, chest), r), [-hand]: lerp(other, guardAt(o, -hand, chest), r) };
}
