// 그리기: 사람, 탄, 쓰러진 몸, 그리고 상태 띠

const flat = document.createElement('canvas').getContext('2d');   // 한 덩이로 그린 뒤 옅게 얹을 때 쓰는 밑종이
/* 붙든 적은 붙든 동안 반투명하게(HELD_SEE) 그립니다. 다른 적과 부딪히지 않고 겹쳐 지나가므로, 겹쳐도 누가 누구인지 보이게 합니다.
   그리는 함수들이 저마다 globalAlpha를 정하므로, 그동안만 ctx의 globalAlpha에 HELD_SEE를 곱해 줍니다 */
const HELD_SEE = 0.45, ALPHA = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalAlpha');
let alphaK = 1;
Object.defineProperty(ctx, 'globalAlpha', { configurable: true, get() { return ALPHA.get.call(this) / alphaK; }, set(v) { ALPHA.set.call(this, v * alphaK); } });
function seeThrough(o, draw) {
  if (!o.caught) { draw(o); return; }
  const was = ctx.globalAlpha;
  alphaK = HELD_SEE; ctx.globalAlpha = was;
  draw(o);
  alphaK = 1; ctx.globalAlpha = was;
}

// 두 손의 자리. o.hand가 때리는 손입니다
const guardAt = (o, side, chest) => beside(chest, o.angle, o.stun ? 24 : 32, side * (o.stun ? 34 : 15));
function handsOf(o, chest) {
  const hands = placeHands(o, chest);
  if (o !== fight.me) return o.act?.phase === 'pick' ? scoopHands(o, hands, chest) : hands;
  if (o.lay && !(o.blow && o.hand === 1)) return layHands(o.lay, hands);
  return hands;
}
function scoopHands(o, hands, chest) {       // 무기를 집는 적: 한 손을 바닥으로 뻗었다가, 쥐고 평소의 자세로 가져옵니다
  const { t, spot, got } = o.act, k = scoopK(o.act), { hand } = o;
  if (!got) return { ...hands, [hand]: blend(hands[hand], spot, Ease.cubicInOut(Math.min(1, t / SCOOP.grab))) };
  return { [hand]: blend(spot, hands[hand], k), [-hand]: blend(guardAt(o, -hand, chest), hands[-hand], k) };
}
/* 권총 파지(위버 자세): 총 쥔 팔은 곧게 뻗고, 빈손은 팔꿈치를 굽혀 총을 감싸 쥡니다. 총 쥔 쪽 어깨를 뒤로 빼고 빈손 쪽 어깨를 앞으로 내밀어서, 뻗은 팔과 굽힌 팔이 또렷이 갈립니다.
   뻗은 팔이 반격할 수 있는 팔입니다. gunStance는 총 쥔 손의 쪽(1 오른손, -1 왼손)이고, 그 자세가 아니면 0입니다 */
const GRIP = { twist: 0.5, back: 8, aside: 6 };   // 어깨를 트는 각도, 빈손이 총 쥔 손에서 뒤로, 빈손 쪽으로 떨어진 거리
const gunStance = o => o === fight.me ? (o.tool === 'pistol' && !o.shield && !o.lay && !o.hurl && !o.pitch && !o.blow && !o.kick && !o.swing && !o.flow ? 1 : 0)
  : o.type === 'gun' && !o.stun && !o.held && !o.down && !o.caught ? o.hand : 0;
const cupAt = (hand, angle, side) => polar(polar(hand, angle, -GRIP.back), angle - side * TAU / 4, GRIP.aside);   // 총 쥔 손을 감싸는 빈손
function placeHands(o, chest) {
  const hands = { [-1]: guardAt(o, -1, chest), 1: guardAt(o, 1, chest) };
  return o === fight.me ? myHands(o, chest, hands) : theirHands(o, chest, hands);
}
function myHands(o, chest, hands) {           // 하는 동작마다 그 자세에서 손의 자리를 가져옵니다
  const high = side => beside(chest, o.angle, 20, side * 43), lift = (side, at) => { const to = high(side); return lerp(at, to, o.up); };   // 항복하느라 머리 옆으로 든 손
  for (const side of [-1, 1]) hands[side] = lift(side, hands[side]);
  if (o.grab) return gripHands(chest);
  if (o.stagger) {                          // 두 팔이 홱 젖혀졌다가, 풀릴 때쯤 제자리로 옵니다
    const { t, reach } = o.stagger, out = Ease.quadOut(Math.min(1, t / 0.09)), back = Ease.cubicInOut(clamp((t - RULES.shaken + 0.2) / 0.2, 0, 1));
    for (const side of [-1, 1]) hands[side] = blend(blend(offBody(o, reach[side]), beside(chest, o.angle, 4, side * 56), out), hands[side], back);
    return hands;
  }
  if (o.flow && o.flow.kind !== 'kali') return flowPose(o.flow).hands;
  if (o.flow) {                             // 한 손은 몽둥이를 돌리고, 다른 손은 적의 팔을 눌러 둡니다
    const { at, hold, back } = kaliPose(o.flow), { side, done } = o.flow;
    return { [-side]: lerp(hold, hands[-side], done ? Math.max(back, 0.35) : 0), [side]: at };
  }
  if (o.cut) {                              // 한 손은 칼을, 다른 손은 적의 손목을 쥡니다
    const { at, hold, back } = cutPose(o.cut), { side } = o.cut, free = o.cut.done ? back : 0;
    hands[-side] = lerp(hold, hands[-side], free);
    hands[side] = at;
    return hands;
  }
  if (o.duel) { const { at, angle, tip } = duelPose(o.duel); return { ...hands, 1: at, [-1]: polar(at, angle, -11 * tip) }; }   // 두 손으로 쥐고 벱니다
  if (o.whip) {                             // 한 손은 총을 휘두르고, 다른 손은 적의 손목을 잡아당깁니다
    const { at, hold, back } = whipPose(o.whip), { side, done } = o.whip, free = done ? Math.max(back, 0.35) : 0;
    hands[-side] = lerp(hold, hands[-side], free);
    hands[side] = at;
    return hands;
  }
  if (o.gut) {                              // 오른손은 칼을, 왼손은 적의 어깨를 붙잡았다가 뽑으며 놓습니다
    const { at, back, foe } = gutPose(o.gut), hold = polar(polar(foe, o.gut.turn + Math.PI, 20), o.gut.turn + TAU / 4, o.gut.form.grab), p = 1 - back;
    hands[1] = at;
    hands[-1] = lerp(hands[-1], hold, p);
    return hands;
  }
  if (o.tool === 'katana') { const { at, angle } = swordRest(), k = Math.max(o.sheath ?? 0, encased(o)), grip = polar(at, angle, -11), mouth = polar(hipOf(o).at, hipOf(o).angle, 16); hands[1] = lift(1, at); hands[-1] = lift(-1, lerp(grip, mouth, k)); }
  if (o.tool === 'bat') { const { at, left } = restOf('bat'); hands[1] = lift(1, at); hands[-1] = lift(-1, left); }
  if (o.tool === 'pistol') {                // 총 쥔 팔만 곧게 뻗어 겨누고, 빈팔은 굽혀 가슴께에 붙입니다. 쏘면 반동으로 밀립니다
    const { at, angle, up } = gripOf(o, chest), to = cupAt(at, angle, 1), p = Math.min(1, up);
    hands[1] = lift(1, at);
    hands[-1] = lift(-1, lerp(hands[-1], to, p));
  }
  if (o.shield) holdHands(o, chest, hands);
  if (o.hurl?.from) { const p = Ease.cubicInOut(span(o.hurl.t, 0.1, HURL.end)); for (const side of [-1, 1]) hands[side] = blend(offBody(o, o.hurl.from[side]), hands[side], side === o.hurl.loose ? Ease.cubicOut(Math.min(1, o.hurl.t / 0.09)) : p); }   // 쥐었던 자리에서 거둡니다
  else if (o.hurl) { const p = 1 - Ease.cubicInOut(o.hurl.t / HURL.end); for (const side of [-1, 1]) hands[side] = beside(chest, o.angle, mix(32, 68, p), side * mix(15, 19, p)); }   // 두 손으로 밀어 던집니다
  if (o.blow) hands[o.hand] = myFist(outOf(o.blow));
  if (o.blow?.form) {                       // 칼을 쓸 때 빈손도 꼴마다 다르게 막고, 젖히고, 당깁니다
    const p = outOf(o.blow), [far, aside] = o.blow.form.free, to = beside(chest, o.angle, far, aside);
    hands[-1] = lerp(hands[-1], to, p);
  }
  if (o.pitch) {                            // 던지는 손은 머리 뒤에서 앞으로 곧게 넘어오고, 빈손은 앞을 가리켰다가 가슴으로 당깁니다
    const { at, free } = pitchPose(o.pitch), { angle } = o.pitch;
    hands[1] = at;
    hands[-1] = polar(polar(chest, angle, mix(12, 56, free)), angle - TAU / 4, mix(42, 12, free));
  }
  if (o.swing) {                            // 무기는 크게 돌고, 빈손은 가슴 앞에 붙입니다
    hands[1] = swingPose(o.swing).at;
    hands[-1] = o.tool === 'katana' || o.tool === 'bat' ? polar(hands[1], swingPose(o.swing).angle, -11) : polar(polar(chest, o.angle, 20), o.angle - TAU / 4, 22);
  }
  if (o.kick) {                             // 차는 쪽 팔은 뒤로 뿌려 균형을 잡고, 반대쪽 손은 턱 앞에 남깁니다
    const p = kickBack(o.kick), { side } = o.kick;
    hands[side] = beside(chest, o.angle, mix(32, -20, p), side * mix(15, 44, p));
    hands[-side] = beside(chest, o.angle, mix(32, 22, p), -side * mix(15, 27, p));
  }
  return hands;
}
function holdHands(o, chest, hands) {         // 적을 붙든 두 손. 끌어안으면 왼손은 어깨를 움켜쥐고, 오른팔은 목을 감습니다
  const { shield } = o;
  const { t, foe } = shield, p = Ease.cubicOut(Math.min(1, t / SHIELD.pull)), at = { [-1]: polar(polar(chestOf(foe), o.angle, -3), o.angle - TAU / 4, 28), 1: o.tool === 'pistol' ? hands[1] : beside(foeHead(foe), o.angle, o.tool ? 25 : 21, o.tool ? 24 : 12) };
  if (shield.lock) { const { side } = shield.lock, { joint, hand } = armsOf(foe)[side]; at[-side] = blend(hand, joint, 0.5); at[side] = freeHand(o, chest); }   // 한 손만 뻗어 비튼 손목을 쥐고, 다른 손은 내려 두었다가 클릭하면 때립니다
  for (const side of [-1, 1]) hands[side] = shield.trade && side === shield.lock.side ? tradePose(shield).at : blend(offBody(o, shield.reach[side]), at[side], p);   // 무기를 맞바꿀 때 남은 손은 비틀린 손까지 갔다가 옵니다
  if (shield.how === pummel && o.tool === 'bat') hands[1] = blend(hands[1], pummelPose(shield.snap).at, Math.min(1, shield.snap / PUMMEL.start));
  if (shield.how === runThrough) { const { at } = runPose(shield.snap), p = Math.min(1, shield.snap / 0.08); hands[1] = lerp(hands[1], at, p); }
  else if (shield.how === shank) {   // 왼손으로 붙든 채 칼로 찌릅니다
    const { at } = shankPose(shield.snap), p = Math.min(1, shield.snap / SHANK.start);
    hands[1] = lerp(hands[1], at, p);
  } else if (shield.wave) hands[1] = wavePose(shield.wave).at;
  else if (shield.sock) hands[-1] = sockHand(shield);
  else if (shield.how === snapNeck) {       // 두 손으로 머리를 감싸 쥐고 돌립니다
    const { snap, foe } = shield, head = foeHead(foe), turn = o.angle + neckTurn(snap), p = Ease.cubicOut(Math.min(1, snap / 0.08));
    for (const side of [-1, 1]) { const to = polar(head, turn + side * TAU / 4, 23); hands[side] = lerp(hands[side], to, p); }
  }
}
function freeHand(o, chest) {                 // 팔을 꺾어 붙드는 동안 남은 손. 내려 두었다가 클릭하면 때립니다
  const { shield } = o, { how, jab, lock } = shield;
  if (o.tool === 'pistol') return gripOf(o, chest).at;
  if (how === slitOn) return slitPose(shield).at;
  if (how === slugOn) return slugFist(shield);
  return jab ? jabFist(jab, jabOut(jab)) : polar(chest, o.angle + TAU / 4, lock.side * 36);
}
function theirHands(o, chest, hands) {
  if (!o.stun && (o.act || o.def.tool)) hands[o.hand] = weaponOf(o).a;
  if (o.type === 'katana' && fight.me.duel?.foe === o) hands[-o.hand] = polar(o.held, fight.me.duel.slant, -11);
  else if (o.type === 'katana' && !o.stun) { const { a, angle } = weaponOf(o); hands[-o.hand] = polar(a, angle, -11); }   // 두 손으로 쥡니다
  if (o.held) hands[o.openHand] = o.held;     // 칼이 지나가는 순간까지 팔은 뻗은 그대로입니다
  if (o.type === 'gun' && !o.stun && !o.held) {   // 총 쥔 팔만 곧게 뻗어 겨누고, 빈팔은 굽혀 가슴께에 붙입니다. 뻗은 팔이 반격할 수 있는 팔입니다
    hands[-o.hand] = lerp(hands[-o.hand], cupAt(hands[o.hand], weaponOf(o).angle, o.hand), Math.max(o.level, o.act?.phase === 'out' ? 1 : 0));
    if (o.reload > 0) {                       // 빈손이 허리로 내려가 탄창을 꺼내고, 총에 끼우고, 슬라이드를 당깁니다
      const t = o.reload / o.def.reload, k = (from, till) => Ease.cubicInOut(span(t, from, till)), { a, angle } = weaponOf(o), on = far => polar(polar(a, angle, far), angle - o.hand * TAU / 4, 9), waist = beside(chest, o.angle, -8, -o.hand * 32);
      const path = [[hands[-o.hand], 0], [waist, LOAD.waist], [on(-4), LOAD.seat], [on(16), LOAD.rack - 0.06], [on(-10), LOAD.home - 0.01], [hands[-o.hand], 1]], i = Math.max(0, path.findLastIndex(([, when]) => t >= when)), [from, when] = path[i], [next, till] = path[Math.min(i + 1, path.length - 1)], q = i === path.length - 1 ? 1 : k(when, till);
      hands[-o.hand] = lerp(from, next, q);
    }
  }
  if (o.type === 'knife' && !o.stun) {        // 빈손은 앞에서 거리를 재다가, 찌를 때 뒤로 빠집니다
    const v = pullOf(o), p = o.act?.phase === 'out' ? (v + 1) / 2 : Math.max(0, v), far = v < 0 && o.act.phase === 'wind' ? mix(44, 54, -v) : o.act?.phase === 'out' ? 54 : 44;
    hands[-o.hand] = beside(chest, o.angle, mix(far, 2, p), -o.hand * mix(9, 30, p));
  }
  for (const side of [-1, 1]) if (lameOn(o, side)) { const d = o.drag?.[side]; hands[side] = d ? polar(o, aimAt(o, d), dist(o, d) / o.size) : beside(chest, o.angle, 4, side * 32); }   // 다친 팔은 바닥에 늘어져 질질 끌려옵니다(dragArms)
  if (o.lame && o.pain > 0) {                 // 아파하는 동안: 방금 다친 팔을 앞으로 뻗고, 성한 손이 있으면 그 팔뚝을 부여잡은 채 덜덜 떱니다
    const side = o.lame.last, shake = Math.sin(o.pain * 47) * 2.4, tremble = Math.sin(o.pain * 61) * 1.6;
    hands[side] = beside(chest, o.angle, 60 + tremble, side * (24 + shake));
    if (!lameOn(o, -side)) hands[-side] = beside(chest, o.angle, 42 + tremble, side * (18 + shake));
  }
  if (o.lodged && o.type !== 'katana') {      // 꽂힌 칼: 아파할 때와 뽑을 때의 손이 다릅니다
    const side = -o.hand, { t, angle } = o.lodged, spot = lodgeSpot(o), out = angle + Math.PI;
    if (!lameOn(o, side)) {
      if (t < LODGE.grip) {                     // 아파하기: 칼 둘레를 손바닥으로 감싸 누르고, 무기 쥔 손도 가슴께로 당겨 웅크린 채 크게 들썩입니다
        const heave = Math.sin(t * 9) * 3, shake = Math.sin(t * 43) * 1.2;
        hands[side] = polar(polar(spot, out, 4 + heave * 0.3), out + side * TAU / 4, 12 + shake);
        if (!lameOn(o, -side) && !o.def.tool) hands[-side] = lerp(hands[-side], beside(chest, o.angle, 20 + heave, -side * 16), 0.6);   // 무기를 쥔 손은 그대로 둡니다
      } else {                                  // 뽑기: 자루를 움켜쥐고 으윽 힘주며 부들부들 떨면서 조금씩 빼냅니다
        const strain = Math.sin(t * 70) * 1.6;
        hands[side] = polar(hiltAt(o), out, 5 + strain);
      }
    }
  } else if (o.wound && !o.act && !o.stun && o.type !== 'katana') {   // 피 흘리는 동안: 무기를 쥐지 않은 손으로 베인 곳을 부여잡고 떱니다
    const side = -o.hand, shake = Math.sin(o.wound.t * 40) * 1.4;
    if (!lameOn(o, side)) hands[side] = beside(chest, o.angle, 14 + shake, side * 3);
  }
  if (o.toss > 0 && !lameOn(o, -o.hand)) {    // 뽑은 칼을 어깨 너머 뒤로 휙 던진 손
    const k = Math.sin(Math.PI * (1 - o.toss / LODGE.toss));
    hands[-o.hand] = lerp(hands[-o.hand], beside(chest, o.angle, -26, -o.hand * 30), k);
  }
  if (o.shrug > 0) for (const side of [-1, 1]) if (o.type === 'fist' && !o.act || o.type !== 'katana' && side !== o.hand) hands[side] = blend(hands[side], beside(chest, o.angle, 42, side * 52), shrugOf(o));   // 때리거나 무기를 쥔 손은 빼고 뿌리칩니다
  return hands;
}
function gripOf(o, chest = chestOf(o)) {
  if (o.shield?.how === headshot) {            // 총구를 붙잡은 적의 관자놀이에 댑니다
    const { foe, snap } = o.shield, k = Ease.cubicOut(clamp(snap / HEADSHOT.raise, 0, 1)), from = shieldGun(), way = foe.angle - TAU / 4, jolt = o.shot ? kickOf(o.shot.t) : 0, to = polar(foe, way + Math.PI, 56 + 20 * jolt);
    return { up: 1, at: lerp(from.at, to, k), angle: turnTo(from.angle, way, k) + (o.shot?.tilt ?? 0) * jolt };
  }
  if (o.shield?.how === pummel) { const { at, angle } = pummelPose(o.shield.snap), from = shieldGun(), k = Math.min(1, o.shield.snap / PUMMEL.start); return { up: 1, at: lerp(from.at, at, k), angle: turnTo(from.angle, angle, k) }; }
  if (o.shield) { const { at, angle } = o.shield.lock ? lockGun() : shieldGun(), jolt = o.shot ? kickOf(o.shot.t) : 0; return { up: 1, at: polar(at, angle, (o.shield.lock ? -14 : -20) * jolt), angle: angle + (o.shot?.tilt ?? 0) * jolt }; }      // 내가 총을 쥔 손의 자리와 총의 방향. up은 허리(0)에서 겨눈 자리(1)까지 들어 올린 정도
  const up = o.raise ? Ease.backOut(o.raise.t / RAISE) : 1, jolt = o.shot ? kickOf(o.shot.t) : 0, sway = Math.sin(o.step) * o.gait * 2.5;
  return { up, at: beside(chest, o.angle, mix(8, GUN.hold, up) - 20 * jolt, mix(26, 0, up) + sway), angle: o.angle + 1.5 * (1 - up) + 0.9 * o.up + (o.shot?.tilt ?? 0) * jolt };
}
// 권총의 슬라이드: 쏘는 순간 확 밀리고, 눈에 보이도록 실제보다 늦게 돌아옵니다. 다음 발(GUN.gap) 전에는 다 닫힙니다. 마지막 총탄을 쏘면 밀린 채로 멈춥니다
const slideAt = t => t < 0.03 ? t / 0.03 : 1 - Ease.quadIn(clamp((t - 0.13) / 0.15, 0, 1));
function slideOf(o) {
  if (o === fight.me && o.flow?.kind === 'snatch') return snatchPose(o.flow).slide;
  if (o === fight.me) return !loaded() ? (o.shot ? Math.min(1, o.shot.t / 0.03) : 1) : o.shot ? slideAt(o.shot.t) : 0;
  const { act, def } = o, t = act?.phase === 'out' ? act.t : act?.phase === 'back' ? def.out[0] + act.t : null;
  if (o.clip <= 0) { const k = o.reload / def.reload; return k > LOAD.home ? 1 - clamp((k - LOAD.home) / 0.02, 0, 1) : t !== null ? Math.min(1, t / 0.03) : 1; }   // 다 쏘면 밀린 채로 멈췄다가, 재장전이 끝날 때 닫힙니다
  return t === null ? 0 : slideAt(t);
}
const heldAs = o => o === fight.me ? (o.tool === 'pistol' && !loaded() && !o.shot ? 'empty' : spent(o) ? BREAK[o.tool].stub : o.tool) : o.def.stub ? 'stump' : o.def.tool;   // 마지막 발의 반동이 끝나면 눕힙니다
const handR = o => o.def?.tool ? 9.5 : FIST_R;   // 무기를 쥔 손은 주먹보다 조금 작습니다
function armsOf(o, chest = chestOf(o), hands = handsOf(o, chest)) {   // 두 팔의 어깨, 팔꿈치, 손. 그림과 판정이 함께 씁니다
  const stance = gunStance(o), twist = lockOf(o) ? 0 : stance ? stance * GRIP.twist : clamp((dist(hands[-1], chest) - dist(hands[1], chest)) / 90, -0.6, 0.6), arms = { twist };   // 뻗는 쪽 어깨가 앞으로 나갑니다. 권총은 거꾸로 빈손 쪽 어깨가 나갑니다(위버 자세). 팔을 꺾여 붙들린 적은 떠는 팔에 어깨가 흔들리지 않게 틀지 않습니다
  for (const side of [-1, 1]) {
    const shoulder = polar(chest, o.angle + TAU / 4 + twist, side * 24);
    const lock = lockOf(o), bent = elbow(shoulder, hands[side], side), crack = fight.me.flow?.kind === 'crack' && fight.me.flow.foe === o && side === o.openHand && fight.me.flow.broke;   // 주먹에 맞아 꺾여 들어간 팔꿈치
    arms[side] = { shoulder, joint: crack ? crack : o.up ? raisedElbow(o, chest, side, bent) : lock?.lock.side === side ? blend(bent, elbow(shoulder, hands[side], -side), Math.min(1, lock.t / SHIELD.pull)) : bent, hand: hands[side] };   // 비틀린 팔은 팔꿈치가 안으로 돕니다
  }
  return arms;
}
function raisedElbow(o, chest, side, rest) {   // 든 팔: 팔꿈치는 어깨 바로 옆에 있고, 위로 세운 팔뚝은 위에서 보면 짧습니다
  const to = beside(chest, o.angle, 1, side * 40);
  return lerp(rest, to, o.up);
}
function elbow(a, b, side) {                  // 팔꿈치는 바깥으로 굽습니다
  const far = dist(a, b);
  return polar(vec((a.x + b.x) / 2, (a.y + b.y) / 2), aimAt(a, b) + TAU / 4 * side, Math.sqrt(Math.max(0, 27 ** 2 - (far / 2) ** 2)));
}

// 빨강은 탄입니다. 당기기 시작할 때 물들고, 거둘 때 풀립니다
const hotOf = o => o.act && o.act.phase !== 'back' && o.act.phase !== 'pick';
/* 사람은 세 겹으로 나누어 그립니다: 몸(판정 없음, 반투명) → 주먹과 무기 → 머리.
   모든 사람의 같은 겹을 함께 그려서, 머리는 누구의 몸에도 가려지지 않습니다. */
const BODY_ALPHA = 0.55, FIST_ALPHA = 0.72;   // 몸과 맨주먹의 진하기. 겹치면 아래 것이 비쳐 보입니다
const bareFists = o => o === fight.me || o.type === 'fist';   // 주먹으로 때리는 사람. 나머지의 손은 판정이 없어 몸과 함께 그립니다
const plainFill = o => o === fight.me ? COLOR.orange : o.dead ? COLOR.dead : o.flash || o.stun ? COLOR.grey : o.dummy ? COLOR.ochre : COLOR.ink;   // 연습장의 더미는 황토색입니다   // 주먹은 피 흘려도 깜빡이지 않습니다. 빨간 주먹은 곧 때릴 손이라 헷갈리지 않게 합니다
const fillOf = o => o.wound && !o.dead ? bleedInk(o, plainFill(o)) : plainFill(o);
function bleedInk(o, base) {                  // 피 흘리는 동안 몸이 붉게 부드럽게 켜졌다 꺼집니다. 하나씩 깎이는 때에 맞춰 가장 붉습니다
  const glow = 0.5 + 0.5 * Math.cos(o.wound.t / BLEED.tick * TAU);   // 베인 순간부터 가장 붉게 시작합니다
  return `color-mix(in srgb, ${COLOR.red} ${Math.round(25 + 60 * glow)}%, ${base})`;
}
function sized(g, o, draw) {                  // 몸집(size)이 큰 사람은 발을 중심으로 크게 그립니다
  g.save();
  if (o.size > 1) { g.translate(o.x, o.y); g.scale(o.size, o.size); g.translate(-o.x, -o.y); }
  draw();
  g.restore();
}
function drawDown(o) {                        // 넘어진 몸. 머리는 drawHead가 살아 있는 색으로 그립니다
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.down.angle);
  ctx.scale(BODY_K, BODY_K);
  withPen({ ink: COLOR.dead }, () => sprawl(downPose(o.down)));
  ctx.restore();
}
function footOf(o, side) {                    // 발이 딛는 자리. 끌려가는 시체의 발은 바닥에 남아 있습니다(limpen)
  if (o.toes) return polar(o, aimAt(o, o.toes[side]), dist(o, o.toes[side]) / o.size);
  return polar(polar(polar(o, o.angle + TAU / 4, side * 17), o.angle, side * -13 * (1 - o.gait)), o.way, Math.sin(o.step) * side * o.gait * 26);
}
function drawTorso(o) {
  if (o.down) { drawDown(o); return; }
  const at = k => vec(o.x + o.lean.x * k, o.y + o.lean.y * k), hip = at(0.1), chest = chestOf(o), hands = handsOf(o, chest);
  const limbs = new Path2D(), body = new Path2D(), across = o.angle + TAU / 4, arms = armsOf(o, chest, hands), { twist } = arms;
  for (const side of [-1, 1]) {
    const foot = o.kick ? polar(polar(o, across, side * 31), o.angle, 2) : footOf(o, side), root = polar(hip, across, side * 9);
    const { shoulder, joint } = arms[side], end = polar(chest, across + twist, side * 22);
    if (o.kick?.side !== side || o.kick.t >= KICK.end) {              // 차는 다리는 drawKick이 따로 그립니다. 디딤발은 골반 옆 바닥에 붙어 있습니다
      limbs.moveTo(root.x, root.y);
      limbs.lineTo(foot.x, foot.y);
    }
    limbs.moveTo(shoulder.x, shoulder.y);
    limbs.lineTo(joint.x, joint.y);
    limbs.lineTo(hands[side].x, hands[side].y);
    side < 0 ? body.moveTo(end.x, end.y) : body.lineTo(end.x, end.y);
  }
  if (o.kick) { body.moveTo(chest.x, chest.y); const hips = polar(o, o.angle, KICK.hip * kickBack(o.kick)); body.lineTo(hips.x, hips.y); }   // 골반을 내밀면 가슴에서 골반까지가 드러납니다
  // 팔과 몸통이 겹친 곳이 얼룩지지 않게, 한 사람을 따로 그린 뒤 통째로 옅게 얹습니다
  flat.setTransform(ctx.getTransform());
  sized(flat, o, () => {
    flat.lineCap = flat.lineJoin = 'round';
    for (const [edge, color] of [[5, pen.paper], [0, o === fight.me ? COLOR.mine : o.dummy ? COLOR.ochre : COLOR.limb]]) {
      flat.strokeStyle = color;
      flat.lineWidth = 15.5 + edge;
      flat.stroke(limbs);
      flat.lineWidth = 27 + edge;
      flat.stroke(body);
    }
    if (!bareFists(o)) for (const side of [-1, 1]) paint(flat, disc(hands[side].x, hands[side].y, handR(o)), o.dummy ? COLOR.ochre : COLOR.limb, 4.5);
  });
  flat.setTransform(1, 0, 0, 1, 0, 0);
  const k = fight.zoom * world.scale * world.dpr, r = Math.ceil(170 * o.size * k), x = Math.round((o.x - cam.x) * k) - r, y = Math.round((o.y - cam.y) * k) - r;
  const left = Math.max(0, x), top = Math.max(0, y), w = Math.min(flat.canvas.width, x + r * 2) - left, h = Math.min(flat.canvas.height, y + r * 2) - top;
  if (w > 0 && h > 0) {                       // 이 사람이 있는 둘레만 옮깁니다
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = BODY_ALPHA;
    ctx.drawImage(flat.canvas, left, top, w, h, left, top, w, h);
    ctx.restore();
  }
  flat.clearRect(0, 0, flat.canvas.width, flat.canvas.height);
}
const TRAIL_N = 12;                           // 휘두른 자국을 이루는 마디의 수
/* 지금 누르면 반격할 적(aimed)의 팔은 진하게, 반격할 수 있는 나머지 적의 팔은 연하게 칠합니다. 그 팔이 쥔 무기도 함께입니다. 색을 가리기 어려운 사람도 알아보도록, 노리는 적의 파란 손에는 작은 점을 찍습니다. 반격할 수 있는 거리도 그 손까지 잽니다(gapTo). */
const PALE = 40;                              // 연한 팔에 섞는 색의 비율(%)
let aimedAt = null;                           // 한 장면에 한 번만 찾습니다
function aimNow() {
  const { me } = fight, { blow } = me;
  if (fight.lost || me.shield || holding()) return null;
  return blow?.foe && !blow.done ? blow.foe : blueNear();
}
const openBase = foe => foe.type === 'gun' ? COLOR.teal : COLOR.blue;   // 빗나간 팔(반격)은 파랑, 늘 겨누고 있는 총을 뺏을 수 있는 팔은 청록입니다
const openInk = foe => foe === aimedAt || inHands(foe) ? openBase(foe) : `color-mix(in srgb, ${openBase(foe)} ${PALE}%, ${COLOR.white})`;
function drawAim(foe) {
  const at = armsOf(foe)[foe.openHand].hand;
  paint(ctx, disc(at.x, at.y, 8), pen.paper, 0);
  paint(ctx, disc(at.x, at.y, 5.5), openBase(foe), 0);
}
function drawOpenArm(o) {                     // 빗나간 팔. 파란 동안 반격이 닿습니다
  const { shoulder, joint, hand } = armsOf(o)[o.openHand];
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[5, pen.paper], [0, openInk(o)]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = ARM_R * 2 + edge;
    ctx.beginPath();
    for (const p of [shoulder, joint, hand]) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  paint(ctx, disc(hand.x, hand.y, handR(o)), openInk(o), 0);
}
const PAIN_INK = { glow: '#ffe98a', beat: 2.4 };   // 아파하는 팔의 옅은 노란색과, 1초에 켜졌다 꺼지는 횟수
function lameInk(o, side) {                   // 못 쓰는 팔은 옅은 노란색입니다. 방금 다쳐 아파하는 동안은 그 색이 부드럽게 켜졌다 꺼집니다
  if (!(o.pain > 0) || o.lame.last !== side) return PAIN_INK.glow;
  const glow = 0.5 - 0.5 * Math.cos((LAME.pain - o.pain) * TAU * PAIN_INK.beat), fade = Math.min(1, o.pain / 0.25);   // 끝날 때는 늘 켜진 색으로 스며듭니다
  return `color-mix(in srgb, ${PAIN_INK.glow} ${Math.round(mix(1, 0.45 + 0.55 * glow, fade) * 100)}%, ${COLOR.dead})`;
}
function drawLodged(at, angle, tool, rounds) { // 몸에 꽂힌 내 단검이나 일본도. 단검은 자루만, 일본도는 칼 전체가 몸을 꿰뚫어 보이고, 부러진 일본도는 남은 토막이 보입니다
  const id = tool !== 'katana' ? 'hilt' : rounds === 0 ? BREAK.katana.stub : 'katana', deep = tool === 'katana' ? LODGE.sink : 0;   // 일본도가 박힌 깊이
  ctx.save();
  ctx.translate(at.x + Math.cos(angle) * deep, at.y + Math.sin(angle) * deep);
  ctx.rotate(angle + (tool === 'katana' ? 0 : 0.3));
  ctx.scale(HELD_SCALE, HELD_SCALE);
  withPen({ ink: COLOR.orange }, () => inHand(ctx, id));
  ctx.restore();
}
function drawLameArm(o, side) {
  const { shoulder, joint, hand } = armsOf(o)[side], ink = lameInk(o, side);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[5, pen.paper], [0, ink]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = ARM_R * 2 + edge;
    ctx.beginPath();
    for (const p of [shoulder, joint, hand]) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  paint(ctx, disc(hand.x, hand.y, handR(o)), ink, 0);
}
function drawPunchTrail(jab, chest) {         // 크게 휘두른 주먹이 지나간 자리. 꼬리로 갈수록 가늘어집니다
  const top = jab.done ? jab.far : jab.p, trail = Array.from({ length: TRAIL_N }, (_, i) => [jabFist(jab, Math.max(0, top - 0.5 * (1 - i / (TRAIL_N - 1)))), i / (TRAIL_N - 1)]), edge = way => trail.map(([at, k]) => polar(at, aimAt(chest, at), way * 11 * k));
  ctx.save();
  ctx.globalAlpha *= 0.4 * (jab.done ? clamp(1 - (jab.t - JAB.swing.hit) / 0.14, 0, 1) : 1);
  ctx.fillStyle = COLOR.orange;
  ctx.beginPath();
  for (const p of [...edge(1), ...edge(-1).reverse()]) ctx.lineTo(p.x, p.y);
  ctx.fill();
  ctx.restore();
}
function drawTheirs(o, hands, hot) {          // 적이 쥔 무기
  const { tool, bite } = o.def;
  ctx.save();
  const lock = lockOf(o), hold = lock ? (lock.trade?.mine?.tool ? tradePose(lock).given.at : hands[lock.lock.side]) : hands[o.hand];   // 팔이 꺾인 채로도 무기는 쥐고 있습니다
  ctx.translate(hold.x, hold.y);
  ctx.rotate(slantOf(o));
  ctx.scale(HELD_SCALE * (o.stun ? 1 : mix(1, weaponOf(o).short ?? 1, o.act?.got ? scoopK(o.act) : 1)), HELD_SCALE);
  const blue = o.open && (lock || o.openHand === o.hand);   // 파란 팔이 쥔 무기는 팔과 같은 색입니다. F로 뺏을 수 있는 무기입니다
  withPen(hot && !bite ? { ink: COLOR.red } : blue ? { ink: openInk(o) } : {}, () => inHand(ctx, heldAs(o), tool === 'pistol' ? slideOf(o) : 0));
  if (hot && bite) { const { k, x, y, body } = TOOLS[bite]; ctx.scale(k, k); ctx.translate(-x, -y); paint(ctx, body, COLOR.red, 0); }   // 맞는 부분만 빨갛습니다
  ctx.restore();
  if (o.type === 'gun' && o.act?.phase === 'out') { const { b, angle } = weaponOf(o); drawFlash(b, angle, COLOR.red, o.act.t / 0.08); }
}
/* 휘두른 무기가 지나간 자국. [자세를 구하는 함수, 동작, 자국이 시작되는 때, 끝나는 때, 다 사라지는 때] */
function trailOf(o) {
  const { shield, duel, pitch, cut, whip: club, flow, swing, blow } = o;
  if (duel) return duel.kind === 'rend' ? [duelPose, duel, DUEL.rend.draw, DUEL.rend.home, DUEL.rend.home + 0.08] : null;
  if (shield?.how === slitOn) return [w => slitPose({ ...w, snap: w.t }), { ...shield, t: shield.snap }, SLIT.rip, SLIT.out, SLIT.out + 0.14];
  if (shield?.jab && melee()) { const { hit } = jabTime(shield.jab); return [jabTrail, shield.jab, hit * 0.3, hit, hit + 0.12]; }
  if (shield?.wave) return [wavePose, shield.wave, 0, WAVE.end - 0.08, WAVE.end];
  if (pitch) { const { back, out } = PITCH[pitch.tool]; return [pitchPose, pitch, back, out + 0.03, out + 0.18]; }
  if (cut) return [cutPose, cut, CUT.bite, CUT.slash, CUT.end];
  if (club) return [whipPose, club, WHIP.pull, WHIP.swing, WHIP.end];
  if (flow?.kind === 'kali') return [kaliPose, flow, KALI[4][0] - 0.04, FLOW.kali.out, FLOW.kali.out + 0.12];
  if (swing) { const { back, hit } = SWING[swing.tool]; return [swingPose, swing, back, hit, hit + 0.16]; }
  return blow?.form ? [stabTrail, blow, 0, BLOW.hit, 0.22] : null;
}
function stabTrail({ t }) {                   // 찌르며 나간 길. 거두는 중에도 나갈 때의 휘어짐으로 구합니다
  const { blow } = fight.me, { back } = blow, p = Ease.cubicOut(clamp(t / BLOW.hit, 0, 1));
  blow.back = false;
  const pose = { at: myFist(p), angle: bladeAngle(p) };
  blow.back = back;
  return pose;
}
const EDGE = { dagger: [20, 54], katana: [40, 100], bat: [38, 83] };   // 자국을 남기는 부분이 시작되고 끝나는, 손에서의 거리
function edgeOf(o, { at, angle, lift, tip = 1 }, k) {   // 자국의 한 마디. k는 꼬리(0)에서 끝(1)까지의 어디쯤인지
  if (o.pitch) { const wide = mix(1, 9, k) * (1 + 0.4 * lift); return [polar(at, angle + TAU / 4, wide), polar(at, angle - TAU / 4, wide)]; }
  if (o.tool === 'pistol') return [polar(at, angle, o.swing ? -8 : 6), polar(at, angle, MUZZLE + (o.swing ? 4 : 0))];
  const [from, till] = EDGE[o.tool], short = o.tool === 'katana' ? tip : 1;
  return [polar(at, angle, from * short), polar(at, angle, till * short)];
}
function drawTrail(o, [pose, w, from, till, end]) {
  const last = TRAIL_N - 1, tips = Array.from({ length: TRAIL_N }, (_, i) => edgeOf(o, pose({ ...w, t: Math.max(from, Math.min(w.t, till) - 0.05 * (1 - i / last)) }), i / last));
  ctx.save();
  ctx.globalAlpha *= 0.45 * clamp((end - w.t) / (end - till), 0, 1);
  ctx.fillStyle = COLOR.orange;
  ctx.beginPath();
  for (const [, b] of tips) ctx.lineTo(b.x, b.y);
  for (const [i, [a, b]] of [...tips.entries()].reverse()) { const k = o.pitch ? 1 : i / last; ctx.lineTo(mix(b.x, a.x, k), mix(b.y, a.y, k)); }   // 꼬리로 갈수록 가늘어집니다
  ctx.fill();
  ctx.restore();
}
function drawChop(w) {                        // 손목치기: 세로로 내려친 칼은 위에서 보면 가는 한 줄입니다
  const { draw, hit } = DUEL[w.kind], { t } = w, { at, angle } = duelPose(w), p = span(t, draw, hit), wide = 5.5 * clamp(1 - (t - hit) / 0.13, 0, 1), far = mix(45, 108, p);
  if (p <= 0 || wide <= 0) return;
  ctx.save();
  ctx.globalAlpha *= 0.45;
  ctx.fillStyle = COLOR.orange;
  ctx.beginPath();
  for (const q of [polar(at, angle, 24), beside(at, angle, far * 0.7, wide), polar(at, angle, far), polar(polar(at, angle, far * 0.7), angle - TAU / 4, wide)]) ctx.lineTo(q.x, q.y);
  ctx.fill();
  ctx.restore();
}
function drawSheath(o) {                      // 허리의 칼집
  const { at, angle } = hipOf(o);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.scale(HELD_SCALE, HELD_SCALE);
  ctx.globalAlpha *= o.swing ? clamp((0.3 - o.swing.t) / 0.08, 0, 1) : encased(o);
  withPen({ ink: COLOR.orange }, () => inHand(ctx, 'sheath'));
  ctx.restore();
}
function mySlant(o) {                         // 내가 쥔 무기의 방향. 하는 동작마다 그 자세에서 옵니다
  const { shield, hurl } = o;
  if (o.duel) return duelPose(o.duel).angle;
  if (shield?.trade) return tradePose(shield).angle;
  if (shield?.how === slitOn) return slitPose(shield).angle;
  if (shield?.lock) return o.angle + edgeNow();
  if (hurl?.edge) return turnTo(o.angle + hurl.edge, restSlant(), Ease.cubicInOut(span(hurl.t, 0.1, HURL.end)));
  if (o.pitch) return pitchPose(o.pitch).angle;
  if (o.flow) return flowPose(o.flow).angle ?? restSlant();
  if (o.swing) return swingPose(o.swing).angle;
  if (o.whip) return whipPose(o.whip).angle;
  if (o.tool === 'pistol') return gripOf(o).angle;
  if (o.gut) return gutPose(o.gut).angle;
  if (o.cut) return cutPose(o.cut).angle;
  if (shield?.wave) return wavePose(shield.wave).angle;
  if (shield) {                               // 방패의 목 앞으로 누인 무기에서, 끝내는 동작의 방향으로 돕니다
    const laid = o.angle - 1.45, { how, snap } = shield, go = (pose, time) => turnTo(laid, pose(snap).angle, Math.min(1, snap / time));
    return how === pummel ? go(pummelPose, PUMMEL.start) : how === runThrough ? go(runPose, 0.1) : how === shank ? go(shankPose, SHANK.start) : laid;
  }
  return o.blow && o.tool === 'dagger' ? bladeAngle(outOf(o.blow)) : restSlant();
}
function myGrip(o, hands) {                   // 무기를 쥔 자리. 칼을 옮겨 쥐는 동안에는 두 손 사이에 있습니다(wield)
  if (o.shield?.trade) return tradePose(o.shield).knife;
  if (o.flow) { const { at } = flowPose(o.flow); return at ?? hands[1]; }
  const side = o.cut?.side ?? o.whip?.side;
  if (side) return hands[side];
  if (o.swing || o.duel || o.pitch || !bladed(o.tool) && !o.shield?.lock && !o.hurl) return hands[1];
  return blend(hands[-1], hands[1], (1 + (o.wield ?? 1)) / 2);
}
function drawMine(o, hands) {                 // 내가 쥔 무기와 그 자국
  const trail = trailOf(o);
  if (o.duel?.kind === 'kote' && !broken()) drawChop(o.duel);
  if (trail && !spent(o)) drawTrail(o, trail);
  if (o.swing?.sheath > 0.5) drawSheath(o);
  if (!o.tool) return;
  const gun = o.tool === 'pistol', grip = myGrip(o, hands), stuck = o.gut && gutPose(o.gut).stuck, pose = o.pitch ? pitchPose(o.pitch) : o.duel ? duelPose(o.duel) : o.flow ? flowPose(o.flow) : o.swing ? swingPose(o.swing) : {};
  const { lift = 0, tip = 1 } = pose, up = HELD_SCALE * (1 + 0.4 * lift);   // 높이 치켜들면 커 보이고, 세우면 짧아 보입니다
  ctx.save();
  ctx.translate(grip.x, grip.y);
  ctx.rotate(mySlant(o));
  ctx.scale(up * tip, up);
  if (stuck) ctx.translate(6, 0);             // 박힌 동안은 자루만 보입니다
  withPen({ ink: COLOR.orange }, () => inHand(ctx, stuck ? 'hilt' : heldAs(o), gun ? slideOf(o) : 0));
  ctx.restore();
  if (o.tool === 'katana' && !o.swing && !o.pitch && encased(o) > 0) drawSheath(o);
  if (o.shot?.t < 0.08 && !o.kick) { const { angle } = gripOf(o); drawFlash(polar(grip, angle, MUZZLE), angle, COLOR.orange, o.shot.t / 0.08); }
}
function drawArms(o) {                        // 판정이 있는 맨주먹과 무기
  if (o.down) {                               // 넘어져도 무기는 쥐고 있던 손에 있습니다. 뒤로 누우면 좌우가 뒤집힙니다
    if (o.lodged) drawLodged(beside(o, o.down.angle, 12 * BODY_K, 0), o.lodged.angle, o.lodged.tool, o.lodged.rounds);   // 누운 몸통에 꽂힌 칼
    if (!o.def.tool) return;
    const side = o.hand * (Math.cos(o.down.angle - o.angle) < 0 ? -1 : 1), [x, y] = downPose(o.down).arms[side > 0 ? 1 : 0][1], at = beside(o, o.down.angle, x * BODY_K, y * BODY_K);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(o.down.angle + side * 0.5);
    ctx.scale(HELD_SCALE, HELD_SCALE);
    inHand(ctx, o.def.tool === 'pistol' ? 'laid' : heldAs(o));
    ctx.restore();
    return;
  }
  const hands = handsOf(o, chestOf(o)), hot = hotOf(o), tool = o.def?.tool;
  sized(ctx, o, () => {
    for (const side of [-1, 1]) if (lameOn(o, side)) drawLameArm(o, side);
    if (o.lodged) drawLodged(hiltAt(o), o.lodged.angle, o.lodged.tool, o.lodged.rounds);
    if (o.open) drawOpenArm(o);
    const gun = o === fight.me && o.tool === 'pistol', fists = () => { if (bareFists(o)) for (const side of [-1, 1]) drawFist(hands[side], o.open && side === o.openHand ? openInk(o) : lameOn(o, side) ? lameInk(o, side) : hot && side === o.hand ? COLOR.red : plainFill(o)); };
    const jab = o === fight.me && o.shield?.jab;
    if (jab?.swing && jab.tool !== 'bat' && !(jab.done && jab.t > JAB.swing.hit + 0.14)) drawPunchTrail(jab, chestOf(o));
    if (gun) fists();   // 위에서 보면 총이 쥔 손을 덮습니다
    if (tool) drawTheirs(o, hands, hot);
    if (o === fight.me && (o.tool || o.pitch)) drawMine(o, hands);
    if (gun && o.flow?.kind === 'snatch' && snatchPose(o.flow).racking) drawFist(hands[-o.flow.side], plainFill(o));   // 슬라이드를 당기는 손은 총 위에 있습니다
    if (!gun) fists();
  });
}
function drawFlash(at, angle, color, p) {     // 총구에서 터지는 불꽃. 확 커졌다가(p 0.35까지) 오그라듭니다
  if (p >= 1) return;
  const size = p < 0.35 ? mix(0.7, 1.5, Ease.quadOut(p / 0.35)) : 1.5 * (1 - Ease.quadIn((p - 0.35) / 0.65)), star = new Path2D();
  for (let i = 0; i < 10; i++) { const p = polar(at, angle + i / 10 * TAU, (i % 2 ? 5 : i ? 13 : 28) * size); star.lineTo(p.x, p.y); }
  star.closePath();
  paint(ctx, star, color, 3);
}
function drawKick(o) {                        // 차는 다리. 판정이 있어서 몸과 달리 진하게 그립니다. 골반 밑에서 나오고, 굵기는 처음부터 끝까지 같습니다
  const { angle, side } = o.kick, foot = kickFoot(kickOut(o.kick)), root = polar(polar(o, angle + TAU / 4, side * 6), angle, KICK.hip * kickBack(o.kick));
  ctx.lineCap = 'round';
  for (const [edge, color] of [[5, pen.paper], [0, COLOR.orange]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = LEG_R * 2 + edge;
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(foot.x, foot.y);
    ctx.stroke();
  }
}
function drawFist({ x, y }, fill) {          // 테는 바깥쪽에만 또렷하게 둘러, 겹쳐도 원 두 개가 다 보입니다
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * FIST_ALPHA;
  paint(ctx, disc(x, y, FIST_R), fill, 0);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 2.2;
  ctx.stroke(disc(x, y, FIST_R + 1.1));
}
/* 체력: 머리 안의 원입니다. 적은 검은 원, 나는 주황 원입니다. 넷을 버티면 반지름이 4r이었다가, 깎일 때마다 3r, 2r, 1r로 작아지고 그만큼 하얗게 빕니다. 다 찼으면 머리가 온통 그 색입니다.
   방금 깎인 만큼은 옅은 빨강으로 켜졌다가(WOUND) 하얘집니다. 머리의 테두리는 늘 남습니다. */
const LIFE = { r: 17, sore: '#ff7a7a' };   // 다 찬 원의 반지름, 방금 깎인 자리의 색
function drawLife({ hp, full, shown = hp, sore = 0 }, { x, y }, color) {
  const circle = (n, color, alpha) => {
    if (n <= 0) return;
    ctx.globalAlpha = alpha;
    paint(ctx, disc(x, y, LIFE.r * Math.min(1, n / full)), color, 0);
  };
  if (hp >= full && shown <= hp) return;
  circle(full, pen.paper, 1);
  if (shown > hp) circle(shown, LIFE.sore, Math.min(1, sore / WOUND.fade));
  circle(hp, color, 1);
  ctx.globalAlpha = 1;
}
const PICK_INK = { glow: '#2ecc71', beat: 2 };   // 무기를 줍는 적의 머리가 켜졌다 꺼지는 초록색과, 1초에 깜빡이는 횟수
function pickInk(o, base) {                   // 줍는 동안 머리가 초록색으로 부드럽게 켜졌다 꺼져, 지금 때리면 무기를 놓친다는 것을 알립니다
  const glow = 0.5 - 0.5 * Math.cos(o.act.t * TAU * PICK_INK.beat);
  return `color-mix(in srgb, ${PICK_INK.glow} ${Math.round(45 + 55 * glow)}%, ${base})`;
}
function drawHead(o) {
  const head = headOf(o), mine = o === fight.me, color = mine ? COLOR.orange : o.dummy ? COLOR.ochre : COLOR.ink, hit = mine ? COLOR.red : COLOR.dead, picking = !mine && o.act?.phase === 'pick';
  sized(ctx, o, () => {
    const ink = picking ? pickInk(o, color) : color;
    paint(ctx, disc(head.x, head.y, HEAD_R), o.flash || o.dead ? hit : ink, 6.5);
    if (!o.dead) drawLife(o, head, ink);   // 체력이 깎인 적은 안쪽 원도 함께 깜빡입니다
  });
}

function drawSlash([back, front], way) {      // 등이나 가슴에 비스듬히 그어진 상처. 몸이 갈라져 보이지 않게 몸통 가장자리까지는 닿지 않고, 양 끝이 뾰족합니다
  const mid = (back + front) / 2, far = clamp((front - back) / 2, 3.5, 6), high = 4 * way, wide = 0.9;
  ctx.fillStyle = pen.paper;
  ctx.beginPath();
  ctx.moveTo(mid + far, -high);
  ctx.quadraticCurveTo(mid + wide, wide * way, mid - far, high);
  ctx.quadraticCurveTo(mid - wide, -wide * way, mid + far, -high);
  ctx.fill();
}
function drawNick([joint, hand]) {            // 손목에 가로로 그어진 상처
  const at = blend(vec(...joint), vec(...hand), 0.62), across = aimAt(vec(...joint), vec(...hand)) + 1.1;
  ctx.strokeStyle = pen.paper;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [-1, 1]) { const { x, y } = polar(at, across, side * 2.1); ctx.lineTo(x, y); }
  ctx.stroke();
}
function drawBody(o, ink) {
  if (o.maim) {                               // 떨어져 나간 팔
    const { t, from, to, angle, long, spin } = o.maim, p = Ease.cubicOut(Math.min(1, t / LOP.roll)), at = blend(from, to, p), tip = polar(at, angle + spin * p, mix(long, Math.min(long, FOREARM), p));   // 뻗었던 팔은 떨어지며 오므라듭니다
    ctx.lineCap = 'round';
    for (const [edge, color] of [[4, pen.paper], [0, ink]]) { ctx.strokeStyle = color; ctx.lineWidth = ARM_R * 2 + edge; ctx.beginPath(); ctx.moveTo(at.x, at.y); ctx.lineTo(tip.x, tip.y); ctx.stroke(); }
    paint(ctx, disc(tip.x, tip.y, FIST_R), ink, 4);
  }
  ctx.save();
  ctx.translate(o.x, o.y);
  const size = BODY_K * (o.size ?? 1);
  ctx.rotate(o.angle);
  ctx.scale(size, size * (o.side ?? 1));
  const stuck = o.how === 'thrown' && !o.pulled && o.stuck, stump = stuck === 'katana' && o.rounds === 0, sword = stuck && stuck !== 'dagger' && !stump, mine = { ink: stuck && pickable === o ? COLOR.blue : COLOR.orange };   // 가슴에 꽂힌 내 칼. 손이 닿는 거리면 파래집니다
  const blade = id => {                       // 꽂힌 일본도. 몸 밑에 칼 전체를 그려 등 뒤로 나온 칼끝을 보이고, 몸통 위에 자루 쪽을 덧그립니다
    const { back, aside, turn } = skewered(o);
    ctx.save();
    ctx.scale(1 / size, 1 / size);
    ctx.rotate(turn);
    ctx.translate(-back, aside);
    ctx.scale(HELD_SCALE, HELD_SCALE);
    withPen(mine, () => inHand(ctx, id));
    ctx.restore();
  };
  if (sword && o.impale && o.t < DROP_TIME) blade('katana');
  const pose = o.maim ? maimed(o, poseOf(o)) : poseOf(o);
  withPen({ ink }, () => sprawl(pose, () => { if (o.slash) drawSlash(pose.torso, o.slash); if (o.nick) drawNick(pose.arms[1]); if (sword) blade(stuck === 'katana' ? 'longHilt' : stuck); }));
  if (stuck === 'dagger' || stump) {         // 단검은 자루만, 부러진 일본도는 남은 토막이 보입니다
    ctx.rotate(stump ? 0 : 0.3);
    ctx.scale(HELD_SCALE / size, HELD_SCALE / size);
    withPen(mine, () => inHand(ctx, stump ? BREAK.katana.stub : 'hilt'));
  }
  ctx.restore();
}
/* ───────── 인디케이터 ─────────
   공격이 지나갈 자리를 적들의 몸 위에 미리 그립니다. 옅은 것이 전체이고, 진한 것이 때리는 순서대로 점점 빠르게 차올라, 다 차는 순간 뻗습니다.
   맞는지 볼 때와 같은 weaponOf로 자리를 구하므로, 공격의 값을 고치면 표시도 함께 바뀝니다. */
function sweepOf(foe) {                       // 뻗는 동안 무기가 있을 자리들
  const { act } = foe, list = [], n = 20;
  for (let i = 0; i <= n; i++) {
    const p = i / n, v = mix(-1, 1, p), lean = 6 + Math.max(0, v) * 26, at = act.phase === 'out' ? stepOf(foe, p) : polar(foe, wayOf(foe), strideOf(foe) * p);
    fence(at);
    const w = weaponOf({ ...foe, x: at.x, y: at.y, lean: polar(vec(0, 0), foe.angle, lean), act: { phase: 'out' } }, v);
    list.push({ ...w, a: w.bite ?? w.a });
  }
  return list;
}
/* 예고가 내 머리에 닿으면(머리의 원이 예고와 겹치면) 그 예고는 청록색이 됩니다. 총은 빼고, 한 번에 하나만 청록색입니다(tealTell).
   예고마다 칠하는 모양(path)과 그 둘레를 굵게 긋는 폭(stroke)을 만들어, 그리기와 머리가 닿았는지 보기에 함께 씁니다. */
let tellInk = COLOR.red, tealTell = null;
const tellProbe = document.createElement('canvas').getContext('2d');
tellProbe.lineCap = tellProbe.lineJoin = 'round';
function zoneShape(list, r) {
  if (list.length < 2) return null;
  const path = new Path2D(), wide = dist(list[0].a, list[0].b) > 1;
  list.forEach(({ b }, i) => i ? path.lineTo(b.x, b.y) : path.moveTo(b.x, b.y));
  if (wide) { for (const { a } of [...list].reverse()) path.lineTo(a.x, a.y); path.closePath(); }
  return { path, stroke: r * 2, fill: wide };
}
function drawZone(list, r, alpha) {
  const shape = zoneShape(list, r);
  if (!shape) return;
  const { path: zone, fill: wide } = shape;
  flat.setTransform(ctx.getTransform());
  flat.lineCap = flat.lineJoin = 'round';     // 겹친 곳이 얼룩지지 않게, 따로 한 색으로 칠한 뒤 옅게 얹습니다
  flat.strokeStyle = flat.fillStyle = tellInk;
  flat.lineWidth = r * 2;
  flat.stroke(zone);
  if (wide) flat.fill(zone);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(flat.canvas, 0, 0);
  ctx.restore();
  flat.setTransform(1, 0, 0, 1, 0, 0);
  flat.clearRect(0, 0, flat.canvas.width, flat.canvas.height);
}
function drawFan(foe, full, alpha) {           // 몽둥이나 일본도가 쓸고 갈 부채꼴. 둘 다 안쪽이 비어 있어서 파고들면 삽니다. 몽둥이는 휘두르는 쪽으로, 내려치는 일본도는 앞으로 차오릅니다
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = tellInk;
  ctx.fill(fanShape(foe, full).path);
  ctx.restore();
}
function fanShape(foe, full) {
  const { act, def, hand, angle } = foe, foot = act.phase === 'wind' ? stepOf(foe, 1) : foe, hub = polar(foot, angle, 8), chop = def.tool === 'katana', grip = def.hold ?? BAT_HAND, inner = grip + biteOf(def), outer = mix(inner, grip + longOf(def) + def.r, chop ? full : 1), edge = def.arc + (chop ? def.r / 110 : 0.05);
  const from = angle + hand * edge, to = angle + hand * mix(edge, -edge, chop ? 1 : full), zone = new Path2D();
  zone.arc(hub.x, hub.y, outer, from, to, hand > 0);
  zone.arc(hub.x, hub.y, inner, to, from, hand < 0);
  zone.closePath();
  return { path: zone, stroke: 0, fill: true };
}
function drawLine(foe, full, alpha) {          // 칼날이 지나갈 곧은 길. 끝이 뾰족합니다
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = tellInk;
  ctx.fill(lineShape(foe, full).path);
  ctx.restore();
}
function lineShape(foe, full) {
  const { act, def } = foe, from = act.phase === 'out' ? act.from : foe, end = act.phase === 'out' ? stepOf(foe, 1) : polar(foe, wayOf(foe), strideOf(foe));
  const at = (o, v) => weaponOf({ ...foe, x: o.x, y: o.y, act: { phase: 'out' } }, v), a = at(from, -1).bite, tip = at(end, 1), far = (dist(a, tip.b) + def.r) * full, point = Math.min(far, 16);
  const path = new Path2D(), cos = Math.cos(tip.angle), sin = Math.sin(tip.angle);
  for (const [x, y] of [[0, -def.r], [far - point, -def.r], [far, 0], [far - point, def.r], [0, def.r]]) path.lineTo(a.x + x * cos - y * sin, a.y + x * sin + y * cos);
  path.closePath();
  return { path, stroke: 0, fill: true };
}
function drawTell(foe) {
  const { act, def } = foe;
  if (!hotOf(foe)) return;
  tellInk = foe === tealTell ? COLOR.teal : COLOR.red;   // 내 머리에 닿은 예고 하나만 청록색
  const winding = act.phase === 'wind', full = winding ? Ease.cubicIn(clamp(act.t / def.wind[0], 0, 1)) : 1;   // 천천히 차다가 끝에서 확 몰아쳐, 다 차는 순간이 곧 때리는 순간입니다
  if (foe.type === 'gun') {                   // 총알은 줄 전체에 한꺼번에 닿으므로, 줄 전체가 함께 진해집니다. 둘레의 옅은 띠가 조여들어 줄과 하나가 되는 순간 쏩니다
    if (!winding) return;
    const { b, angle } = aimed(foe), end = polar(b, angle, Math.hypot(HALL.w, HALL.h)), road = [b, end].map(p => ({ a: p, b: p }));
    drawZone(road, mix(3.2, def.r, full), mix(0.1, 0.3, full));
    const locked = act.t >= def.wind[0] - def.lock;   // 총구가 멈추면 줄이 확 진해집니다. 그때 벗어나면 삽니다
    drawZone(road, def.r, locked ? mix(0.8, 1, full) : mix(0.2, 0.5, full));
    return;
  }
  if (SWINGS[foe.style]) {                     // 시험하는 휘두르는 법은 무기가 지나갈 자리를 그대로 칠합니다. 높이 들려 닿지 않는 자리는 빼고
    const list = swingList(foe);
    drawZone(list, def.r, 0.16);
    if (winding) drawZone(list.slice(0, Math.ceil(full * list.length)), def.r, 0.26);
    return;
  }
  if (def.arc) { drawFan(foe, 1, 0.2); if (winding) drawFan(foe, full, 0.3); return; }
  if (foe.type === 'knife') { drawLine(foe, 1, 0.3); if (winding) drawLine(foe, full, 0.5); return; }
  const list = sweepOf(foe);
  drawZone(list, def.r, 0.16);
  if (winding) drawZone(list.slice(0, Math.ceil(full * list.length)), def.r, 0.26);
  tellInk = COLOR.red;
}
const swingList = foe => sweepOf(foe).filter(w => !(w.short < (foe.def.bite === 'tip' ? 0.95 : 0.5)));
function tellShape(foe) {                     // 그 적의 예고 전체(옅은 것)의 모양
  const { def } = foe;
  if (SWINGS[foe.style]) return zoneShape(swingList(foe), def.r);
  if (def.arc) return fanShape(foe, 1);
  if (foe.type === 'knife') return lineShape(foe, 1);
  return zoneShape(sweepOf(foe), def.r);
}
function onMyHead(foe) {                      // 그 예고가 내 머리의 원과 겹치는지
  const shape = tellShape(foe), head = headOf(fight.me);
  if (!shape) return false;
  if (shape.fill && tellProbe.isPointInPath(shape.path, head.x, head.y)) return true;
  tellProbe.lineWidth = shape.stroke + HEAD_R * 2;
  return tellProbe.isPointInStroke(shape.path, head.x, head.y);
}
function pickTeal(foes) {                     // 이미 청록색인 예고가 아직 머리에 닿아 있으면 그대로 두고, 아니면 닿은 것 하나를 고릅니다
  const can = foe => foe.type !== 'gun' && fight.foes.includes(foe) && hotOf(foe) && onMyHead(foe);
  if (!(tealTell && can(tealTell))) tealTell = foes.find(can) ?? null;
}

function drawGhost({ a, b, r, age }) {        // 지나온 자리에만 남는 잔상
  ctx.globalAlpha = 0.22 * (1 - age / 0.12);
  ctx.strokeStyle = COLOR.red;
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x + 0.01, b.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
const lying = o => o.tool === 'pistol' ? 'laid' : spent(o) ? BREAK[o.tool].stub : o.tool;   // 손을 떠난 총은 옆으로 눕습니다
function drawShot(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle + (s.spin ?? 0));
  ctx.scale(HELD_SCALE, HELD_SCALE);
  withPen({ ink: COLOR.orange }, () => inHand(ctx, s.tool === 'pistol' ? 'laid' : s.rounds < 0 ? BREAK[s.tool].stub : s.tool, s.rounds === 0 ? 1 : 0));
  ctx.restore();
}

function drawItem(o) {                        // 바닥에 떨어진 칼과 총. 내 것은 주황, 적의 것은 회색이고, 손이 닿는 거리면 파래집니다. 적이 버린 빈 총은 옅습니다
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.angle);
  const up = HELD_SCALE * (1 + (o.hop ? 0.4 * Math.sin(Math.PI * Math.min(1, o.t / o.hop)) : 0));   // 튀어 오르면 커 보입니다
  ctx.scale(up, up);
  withPen({ ink: pickable === o ? COLOR.blue : o.mine ? COLOR.orange : o.rounds === 0 ? COLOR.dead : COLOR.grey }, () => inHand(ctx, lying(o), o.rounds === 0 ? 1 : 0));
  ctx.restore();
}
const TILE = 100;                             // 바닥 줄의 간격. 화면이 따라 움직이는 것이 보이게 합니다
function drawFloor() {
  const { w, h } = HALL, view = viewSize();
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = COLOR.dead;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = Math.max(TILE, Math.ceil(cam.x / TILE) * TILE); x < Math.min(w, cam.x + view.w); x += TILE) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = Math.max(TILE, Math.ceil(cam.y / TILE) * TILE); y < Math.min(h, cam.y + view.h); y += TILE) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  ctx.globalAlpha = 1;
}
function drawWalls() {                        // 방의 끝. 화면이 닿아야 보이고, 둘레의 검은 띠와 색이 다릅니다
  const { w, h } = HALL;
  ctx.lineJoin = 'miter';
  for (const [color, width, at] of [[BRICK.face, WALL, WALL / 2], [BRICK.edge, 4, WALL - 2]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(at, at, w - at * 2, h - at * 2);
  }
}
function drawAway(foe) {                      // 화면 밖의 적이 있는 쪽을 가장자리의 화살표로 알립니다. 공격하는 중이면 빨갛습니다
  const head = foeHead(foe);
  if (onScreen(head, -HEAD_R)) return;
  const p = toScreen(head), edge = 20, x = clamp(p.x, edge, world.w - edge), y = clamp(p.y, edge, world.h - edge);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(aimAt(vec(x, y), p));
  const arrow = new Path2D('M12 0L-8 -10L-3 0L-8 10Z');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLOR.white;
  ctx.lineWidth = 5;
  ctx.stroke(arrow);
  ctx.fillStyle = hotOf(foe) ? COLOR.red : COLOR.ink;
  ctx.fill(arrow);
  ctx.restore();
}
function drawThumbs() {
  for (const t of Object.values(thumbs)) {
    if (!t) continue;
    const far = Math.hypot(t.x - t.x0, t.y - t.y0), k = far > 50 ? 50 / far : 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLOR.grey;
    ctx.stroke(disc(t.x0, t.y0, 50));
    paint(ctx, disc(t.x0 + (t.x - t.x0) * k, t.y0 + (t.y - t.y0) * k, 22), t === thumbs.hit ? COLOR.orange : COLOR.grey, 0);
  }
}

/* 반격 판정 보기: 나를 두른 원은 내 주먹이 닿는 끝(reachR)입니다. 적마다 나를 때리는 주먹까지 선을 긋고, 머리 위에 거리와 지금 열리지 않는 까닭을 적습니다.
   머리 위 막대는 시간이고, 세로줄이 지금입니다. 당기기(회색), 뻗기(빨강), 거두기(노랑), 그 위에 반격할 수 있는 때(파랑)를 덮어 칠합니다.
   파란 금은 반격할 수 있는 시간(RULES.gape)이 끝나는 때입니다. 거두는 시간보다 길 수도 짧을 수도 있습니다. */
const JUDGE = { sec: 90, tall: 9, back: '#ffc800' };   // 1초의 길이, 막대의 높이, 거두는 때의 색
function drawJudge() {
  const { foes } = fight, mine = chestOf(fight.me), line = (a, b, color, width, dash = []) => { ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); };
  const say = (text, x, y, color) => { ctx.strokeStyle = COLOR.white; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y); };
  ctx.save();
  Object.assign(ctx, { font: "15px 'Do Hyeon', sans-serif", textAlign: 'center', textBaseline: 'middle', lineCap: 'butt' });
  ctx.strokeStyle = COLOR.blue;
  ctx.lineWidth = 2;
  for (const foe of foes) {
    const fist = fistOf(foe), near = gapTo(foe) < 0;
    ctx.stroke(band(...armLine(foe), BAND));   // 그 적의 반격 띠. 내 가슴이 안에 들어야 합니다
    line(mine, fist, near ? COLOR.blue : COLOR.grey, 2);
    paint(ctx, disc(fist.x, fist.y, 4), near ? COLOR.blue : COLOR.grey, 2);
  }
  for (const foe of foes) {
    const { act, after, def, open } = foe, { x, y: top } = foeHead(foe), y = Math.max(top - 50, cam.y + 34), wind = def.wind[0], hit = wind + def.out[0], back = hit + def.back[0], till = hit + RULES.gape, end = Math.max(back, till), left = x - end * JUDGE.sec / 2;
    const box = (a, b, color, dy = 0) => { if (b > a) { ctx.fillStyle = color; ctx.fillRect(left + a * JUDGE.sec, y - dy, (b - a) * JUDGE.sec, JUDGE.tall + dy * 2); } };
    box(-0.03, end + 0.03, COLOR.white, 3);
    box(0, wind, COLOR.grey);
    box(wind, hit, COLOR.red);
    box(hit, back, JUDGE.back);
    if (after?.opened !== undefined) box(hit + after.opened, open ? till : hit + after.shut, COLOR.blue);
    box(till - 0.012, till + 0.012, COLOR.blue, 4);
    const now = act?.phase === 'wind' ? act.t : act?.phase === 'out' ? wind + act.t : after && hit + after.t <= end ? hit + after.t : null;
    if (now !== null) box(now - 0.015, now + 0.015, COLOR.ink, 5);
    say(`${Math.round(gapTo(foe))} · ${!open ? ripeness(foe)[1] : reloading(foe) ? '재장전 중 반격 가능' : `반격 가능 ${open.toFixed(2)}초`}`, x, y - 15, open ? COLOR.blue : COLOR.ink);
  }
  ctx.restore();
}
/* 반격 띠: 공격을 다 뻗은 적의 팔을 따라(어깨에서 주먹까지) 띠가 생깁니다(armLine, BAND). 반격할 수 있는 동안(RULES.gape)만 있고, 내 가슴(작은 점)이 그 안에 들어가면 팔이 파래져 반격할 수 있습니다.
   원 밖으로 멀어지거나 시간이 지나면 꺼집니다. 그 공격에 내가 맞았으면 생기지 않습니다. 총 든 적은 늘 겨누고 있어서, 가까이 가면 총 쥔 손 둘레에 늘 있습니다 */
function counterZone(foe) {                   // [어깨, 주먹, 지금 반격할 수 있는지]. 띠가 없으면 null
  if (foe.caught || foe.fly || foe.down || foe.stun) return null;
  const [a, b] = armLine(foe), open = foe.open > 0;
  return open ? [a, b, open, foe] : null;   // 반격할 수 있을 때만 그립니다
}
function band(a, b, r) {                      // 두 점을 잇는, 양끝이 둥근 띠
  const way = aimAt(a, b), path = new Path2D();
  path.arc(b.x, b.y, r, way - TAU / 4, way + TAU / 4);
  path.arc(a.x, a.y, r, way + TAU / 4, way + TAU * 3 / 4);
  path.closePath();
  return path;
}
function drawReach() {
  const zones = fight.foes.map(counterZone).filter(Boolean);
  if (!zones.length) return;
  ctx.save();
  ctx.lineWidth = 2;
  for (const [a, b, open, foe] of zones) {
    const path = band(a, b, BAND);
    ctx.globalAlpha = open ? 0.12 : 0.05;
    ctx.fillStyle = openBase(foe);
    ctx.fill(path);                           // 테두리 없이 옅게 칠하기만 합니다
  }
  ctx.globalAlpha = 0.8;
  const me = chestOf(fight.me);
  paint(ctx, disc(me.x, me.y, 3.5), COLOR.blue, 0);   // 띠 안에 들어가야 하는 내 가슴
  ctx.restore();
}
let pickable = null;                          // 지금 F로 집을 수 있는 무기. 한 장면에 한 번만 찾습니다
/* 개발자 모드: 적끼리 떨어지려는 거리(SPREAD)와 무기 끝 사거리(BACKOFF)를 바닥에 그립니다.
   점선 원은 서로 밀어내는 범위의 절반이라, 두 원이 겹치면 그 둘이 서로 멀어지는 중입니다(겹치면 진해집니다). 실선 원은 그 적이 나를 들이지 않으려는 거리로, 내가 그 안에 있으면 물러납니다 */
const SPACING_EDGE = 6;                       // 경계에 딱 맞춰 선 적이 진했다 옅었다 깜빡이지 않게, 이만큼 더 들어와야 진해집니다
function drawSpacing() {
  const { foes, me } = fight;
  ctx.save();
  ctx.lineWidth = 1.5;
  for (const foe of foes) {
    if (foe.caught || foe.fly) continue;
    const r = SPREAD.far * foe.size / 2, pushed = foes.some(o => o !== foe && !o.caught && !o.fly && dist(foe, o) < SPREAD.far * (foe.size + o.size) / 2 - SPACING_EDGE);
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = pushed ? 2 : 1;
    ctx.strokeStyle = `color-mix(in srgb, ${COLOR.blue} ${pushed ? 45 : 12}%, transparent)`;
    ctx.beginPath(); ctx.arc(foe.x, foe.y, r, 0, TAU); ctx.stroke();
    if (pushed) { ctx.fillStyle = `color-mix(in srgb, ${COLOR.blue} 4%, transparent)`; ctx.fill(); }   // 밀어내는 중이면 굵고 진하게, 안을 옅게 칠합니다
    ctx.lineWidth = 1.5;
    const keep = foe.def.near - BACKOFF.near, inside = dist(foe, me) < keep - SPACING_EDGE;
    ctx.setLineDash([]);
    ctx.strokeStyle = `color-mix(in srgb, ${COLOR.red} ${inside ? 45 : 12}%, transparent)`;
    ctx.beginPath(); ctx.arc(foe.x, foe.y, keep, 0, TAU); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `color-mix(in srgb, ${COLOR.blue} 35%, transparent)`;
  foes.forEach((a, i) => foes.slice(i + 1).forEach(b => {   // 서로 밀어내는 두 적을 잇습니다
    if (a.caught || b.caught || a.fly || b.fly || dist(a, b) >= SPREAD.far * (a.size + b.size) / 2 - SPACING_EDGE) return;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }));
  ctx.restore();
}
function drawFight() {
  pickable = stuckKnife();
  aimedAt = aimNow();
  const k = world.scale * world.dpr, { me, foes } = fight;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = BRICK.face;                 // 방이 화면보다 좁으면 그 바깥은 모두 벽입니다
  ctx.fillRect(0, 0, world.w, world.h);
  ctx.save();
  ctx.scale(fight.zoom, fight.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawFloor();
  drawDecor();
  if (RULES.zone && !me.down) drawReach();
  if (play.dev && RULES.spacing && !lab.on) drawSpacing();
  drawStains();
  drawShells();
  const litter = litterAlpha();                // 웨이브 사이에 옅어지며 사라집니다
  ctx.globalAlpha = litter;
  for (const o of fight.bodies) if (!o.toss || o.toss.down) drawBody(o, o.t < DROP_TIME ? COLOR.grey : COLOR.dead);
  if (flat.canvas.width !== canvas.width || flat.canvas.height !== canvas.height) Object.assign(flat.canvas, { width: canvas.width, height: canvas.height });
  for (const o of fight.knives) if (!o.hop) drawItem(o);
  ctx.globalAlpha = 1;
  fight.ghosts.forEach(drawGhost);
  if (me.down) drawBody({ ...me, ...me.down }, COLOR.orange);
  // 아래에서부터: 몸, 적의 주먹과 무기, 인디케이터, 날아다니는 것, 내 주먹, 적의 머리, 내 머리
  const up = !me.down;
  for (const foe of foes) seeThrough(foe, drawTorso);
  if (up && me.kick?.t < KICK.end) drawKick(me);          // 적의 몸 위, 내 몸 아래. 내 골반에서 이어져 나옵니다
  if (up) drawTorso(me);
  for (const foe of [...foes].sort((a, b) => !!hotOf(a) - !!hotOf(b))) seeThrough(foe, drawArms);   // 때리는 주먹이 위로 옵니다
  if (up && RULES.guide) { pickTeal(foes); foes.forEach(drawTell); }
  fight.shots.forEach(drawShot);
  for (const o of fight.knives) if (o.hop) drawItem(o);   // 튀어 오는 총은 사람들 위로 보입니다
  drawFx();
  const club = me.whip || me.flow?.kind === 'kali' || me.shield?.how === pummel, over = club || me.pitch;           // 휘두르는 총은 맞는 머리 위로, 치켜든 총은 내 머리 위로 보입니다
  if (up && !over) drawArms(me);
  foes.forEach(foe => seeThrough(foe, drawHead));
  if (aimedAt?.open && foes.includes(aimedAt)) drawAim(aimedAt);
  if (up && club) drawArms(me);
  if (me.grab && !me.grab.toss.down) {        // 넘어가는 몸은 적들의 위를 지나가고, 메친 뒤에는 바닥에 있습니다
    const { x, y, size } = me.grab;
    ctx.globalAlpha = 0.18;
    paint(ctx, disc(x + (size - 1) * 70, y + (size - 1) * 90, 30), COLOR.ink, 0);   // 떠 있는 만큼 떨어진 그림자
    ctx.globalAlpha = 1;
    drawBody(me.grab, COLOR.grey);
    for (const hand of Object.values(gripHands(chestOf(me)))) drawFist(hand, COLOR.orange);   // 움켜쥔 손은 적의 몸 위로 보입니다
  }
  if (up) drawHead(me);
  if (up && me.pitch) drawArms(me);
  drawWalls();
  if (RULES.debug && play.dev) drawJudge();
  ctx.restore();
  foes.forEach(drawAway);
  if (pointer.inside && !pointer.touch) drawSight(pointer.at);
  drawThumbs();
}
/* 마우스 자리. 권총이나 일본도, 몽둥이를 쥐면 남은 총탄이나 내구도만큼 칸이 이어진 고리가 되고, 쓸 때마다 위에서부터 시계 방향으로 한 칸씩 비워집니다. */
const SIGHT = { r: 13, wide: 4.5, gap: 2.6, dot: 2.6, empty: 0.25 };   // 고리의 반지름과 두께, 칸 사이의 틈, 가운데 점, 빈 칸의 짙기
function drawSight({ x, y }) {
  const { me } = fight;
  if (!counted(me.tool) || cheating('endless') || broken()) {
    ctx.strokeStyle = COLOR.orange;
    ctx.lineWidth = 3;
    ctx.stroke(disc(x, y, 7));
    return;
  }
  const { r, wide, gap, dot, empty } = SIGHT, full = Math.max(me.rounds, FOES[TYPE_OF[me.tool]].ammo), step = TAU / full, trim = full > 1 ? Math.min(gap / r, step * 0.4) / 2 : 0;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = COLOR.white;              // 적 위에서도 보이도록 바탕에 흰 고리를 깝니다
  ctx.lineWidth = wide + 3;
  ctx.stroke(disc(x, y, r));
  ctx.strokeStyle = loaded() ? COLOR.orange : COLOR.grey;
  ctx.lineWidth = wide;
  for (let i = 0; i < full; i++) {
    const a = i * step - TAU / 4;
    ctx.globalAlpha = i < full - me.rounds ? empty : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, a + trim, a + step - trim);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  paint(ctx, disc(x, y, dot), loaded() ? COLOR.orange : COLOR.grey, 2);
}
/* ───────── 상태 띠와 도구 ───────── */
/* 지금 쓸 수 있는 조작. 쥔 무기와 붙잡은 적, 가까운 기회에 따라 바뀝니다. [이름, 상태]에서 상태는 'hot'이면 지금만 되는 기회(파랑), 'off'면 지금은 안 되는 것(흐림) */
const MOVES = ['클릭', 'Q', 'E', 'F'];
const lootName = item => ({ dagger: '단검', pistol: '총', katana: spent(item) ? '부러진 일본도' : '일본도', bat: '몽둥이' }[kindOf(item)]);
const withName = name => { const c = name.charCodeAt(name.length - 1) - 0xAC00, end = c >= 0 && c < 11172 ? c % 28 : 0; return name + (end && end !== 8 ? '으로' : '로'); };   // 받침이 있으면(ㄹ 빼고) '으로': '총으로', '단검으로', '일본도로'
const NONE = ['—', 'off'];
const FINISH = new Map([[slitOn, '목 찢기'], [pressOn, '머리 쏘기'], [slugOn, '세게 때리기'], [shank, '가슴 찌르기'], [runThrough, '꿰뚫기'], [headshot, '머리 쏘기'], [pummel, '머리 내리치기'], [snapNeck, '목 꺾기']]);
function holdMoves(shield) {   // 적을 붙든 동안
  const { lock, foe } = shield, { tool } = fight.me, busy = handsFull(shield) ? 'off' : undefined, how = finisher(lock);
  const hit = {
    dagger: [lock ? '한 손으로 찌르기' : `${tool === 'katana' ? '일본도' : '단검'} 휘젓기`, busy],
    bat: [lock ? '한 손으로 후려치기' : '몽둥이 휘젓기', busy],
    pistol: loaded() ? [lock ? '한 손으로 쏘기' : '방패 뒤 쏘기', busy] : lock ? ['총으로 때리기', busy] : ['빈 총', 'off'],
  }[tool === 'katana' ? 'dagger' : tool] ?? (lock ? ['남은 손으로 때리기', busy] : foe.dead ? NONE : ['옆머리 때리기', busy]);
  const end = foe.dead ? ['시체 치우기', busy ?? 'hot'] : [lock && tool === 'katana' ? '목 꿰뚫기' : FINISH.get(how), busy ?? (lock ? 'hot' : undefined)];
  const swap = tradable({ lock, foe }) && (armed(foe) ? lootName({ tool: foe.def.tool, rounds: foe.rounds }) : '');
  const give = swap === '' && `${lootName({ tool, rounds: fight.me.rounds })} 쥐여 주기`;   // 맨손인 적에게는 내 무기를 줍니다
  return [hit, end, [lock && !foe.dead ? '방패로 세우기' : '휘돌려 던지기', busy], give ? [give, busy] : swap ? [tool ? `${withName(swap)} 맞바꾸기` : `${swap} 뺏기`, busy ?? 'hot'] : NONE];
}
const MAIMS = { dagger: '손목 긋기', katana: '손목 베기', bat: '손목 치기', pistol: '손목 치기' };   // 파란 팔에 Q의 이름
function blueMoves(foe) {                     // 파란 팔이 가까이 있을 때. F는 상대가 든 것에 따라 다릅니다
  const loot = armed(foe) && lootName({ tool: foe.def.tool, rounds: foe.rounds });
  return [plainMoves()[0], [MAIMS[fight.me.tool] ?? '팔 부러뜨리기', 'hot'],   // 클릭은 파란 팔이 있어도 그냥 때리기입니다
    ['팔 꺾기', 'hot'], [!loot ? '업어치기' : foe.type === 'gun' ? '총 뺏기' : `손목 꺾어 ${loot} 뺏기`, 'hot']];
}
function plainMoves() {
  const { me } = fight, { tool } = me, item = stuckKnife(), loot = item && lootName(item);
  const hit = {
    dagger: () => ['긋기'],
    katana: () => ['내려치기'],
    bat: () => ['크게 휘두르기'],
    pistol: () => loaded() ? ['쏘기'] : ['빈 총', 'off'],
  }[tool]?.() ?? ['때리기'];
  const foot = !tool ? '차서 쫓기' : tool === 'pistol' ? '후려쳐 쫓기' : '휘저어 쫓기';
  const hand = tool ? [{ pistol: '총 던지기', bat: '몽둥이 던지기', katana: '일본도 던지기' }[tool] ?? '단검 던지기'] : NONE;   // 맨손의 E는 아무것도 하지 않습니다. 붙잡기는 Q로 팔을 꺾은 뒤 E입니다
  const grab = item ? [tool ? `${withName(loot)} 바꾸기` : `${loot} 줍기`, 'hot'] : tool ? ['내려놓기'] : ['줍기', 'off'];
  return [hit, [foot], hand, grab];
}
function movesNow() {
  const { me } = fight;
  if (fight.lost) return [['다시 하기'], NONE, NONE, NONE];
  if (me.shield) return holdMoves(me.shield);
  const near = blueNear(), moves = near ? blueMoves(near) : plainMoves();
  return me.stagger ? moves.map(([name]) => [name, 'off']) : moves;
}
$('moves').replaceChildren(...MOVES.map(key => { const row = document.createElement('div'), chip = document.createElement('kbd'), name = document.createElement('span'); chip.textContent = key; row.append(chip, name); return row; }));
function showMoves() {
  movesNow().forEach(([name, state = ''], i) => {
    const row = $('moves').children[i];
    put(row.lastChild, name);
    if (row.className !== state) row.className = state;
  });
}
function hud() {
  const { me } = fight;
  showMoves();
  showMode();
  for (const b of $('arms').children) { const on = String(((play.want ?? me).tool ?? '') === b.dataset.tool); if (b.ariaPressed !== on) b.ariaPressed = on; }
  $('ammo').parentElement.hidden = !counted(me.tool);
  put($('ammo').previousElementSibling, broken() ? '부러짐' : me.tool === 'pistol' ? '총탄' : '내구도');
  put($('ammo'), cheating('endless') ? '∞' : me.rounds);
  $('hurt').parentElement.hidden = play.mode !== 'lab';   // 방에서는 결과 창에 나옵니다
  put($('hurt'), fight.hurt);
  put($('left'), alive());
  const why = fight.lost ? play.mode !== 'lab' ? '' : '쓰러졌습니다. 클릭하거나 R을 누르면 다시 합니다'
    : fight.tuning ? '고치는 동안 멈춰 있습니다'
    : fight.away ? '클릭하면 이어서 합니다' : !fight.on ? play.mode === 'endless' ? '움직이거나 때리면 첫 웨이브가 옵니다' : (pointer.touch ? '움직이거나 때리면 싸움이 시작됩니다' : '먼저 움직이거나 때리면 싸움이 시작됩니다') : '';
  $('hold').hidden = !why;
  put($('hold'), why);
}
function showTools() {
  put($('gameSpeed').querySelector('b'), `${Math.round(view.speed * 100)}%`);
  put($('zoom').querySelector('b'), `${view.zoom.toFixed(1)}배`);
}
for (const [id, key, min, max] of [['gameSpeed', 'speed', 0.1, 1.6], ['zoom', 'zoom', 0.6, 1.5]]) $(id).querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
  view[key] = clamp(+(view[key] + (i ? 0.1 : -0.1)).toFixed(1), min, max);
  applyView();
  follow();
  showTools();
  saveTune();
}));
