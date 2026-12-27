// Q(파란 팔과 붙든 적), 무기의 클릭(칼 찌르기, 일본도 내려치기, 몽둥이 쓸기)과 내구도, 일본도 손목 베기

/* Q: 붙든 적은 끝내고(finishHeld), 붙든 시체는 옆으로 치우고(castAway), 파란 팔은 쥔 것에 따라 못 쓰게 만듭니다(maimArm). 그 밖에는 아무것도 하지 않습니다.
   파란 팔에 Q: 그 팔을 못 쓰게 만들고 놓아줍니다(hurtArm). 쥐고 있던 무기는 멀리 튕겨 나갑니다.
     맨손 팔을 우드득 꺾어 부러뜨림(crack)  몽둥이 손목을 내리침(kali)  총 손목을 내리침(whip)
     칼 손목을 쭉 그음(sever)  일본도 손목을 촵 벰(duel): 그 팔을 영영 못 쓰고, 피를 흘리며 영영 느립니다. 두 팔을 다 다치면 제자리에 서 있습니다 */
const finishHeld = s => Object.assign(s, { snap: 0, wave: null, sock: null, long: fight.me.tool === 'katana' && !broken(), fist: s.lock && reachOf(fight.me), edge: s.lock && edgeNow(), how: finisher(s.lock) });   // 붙든 적을 끝내기 시작합니다. 다 끌어당긴 뒤에 나갑니다
function maimArm(foe) {
  const { tool } = fight.me;
  if (tool === 'katana') duel(foe);
  else if (tool === 'dagger') sever(foe);
  else if (tool === 'bat') flowInto(foe, 'kali');
  else if (gunTool(tool)) whip(foe);
  else flowInto(foe, 'crack');
}
function kick() {
  const me = fight.me;
  if (fight.lost) return;
  fight.on = true;
  if (me.shield?.foe.dead) { if (!me.shield.spin && !me.shield.cast && !me.shield.trade) castAway(); return; }   // 시체는 옆으로 휙 치웁니다
  if (me.shield) { if (!handsFull(me.shield)) finishHeld(me.shield); return; }   // 붙잡은 적을 처형합니다
  if (holding()) return;                      // 업어치거나 뺏거나 끝내는 동안 누른 것은 쌓아 두지 않습니다
  const target = blueNear();
  if (target) letLoose();
  if (acting()) { me.queued = 'kick'; return; }
  if (target) maimArm(target);
}

/* 무기의 클릭(swingWith). 휘두르는 길에 닿은 적이 맞습니다. one이면 한 명만 맞습니다.
   칼(slice): 정면으로 짧고 빠르게 찔러 한 명만 긋습니다(gash). 즉발로 깎고 피를 흘리게 합니다.
   일본도(katana): 적과 같은 정면 치기(KENDO). 머리 위로 치켜들었다가 곧게 내려쳐 한 명만 벱니다.
   몽둥이(bat): 앞을 넓게 쓸어, 닿은 적을 모두 멀리 밀쳐 냅니다. 총 든 적은 넘어집니다.
   back 뒤로 다 빼는 때, hit 다 휘두르는 때, end 풀려나는 때, curve 휘두르는 트윈, arc 양쪽으로 도는 각도, near·far 옆과 정면에서 손이 나가는 거리, twist 몸이 틀어지는 각도,
   hurt 깎는 수(날붙이는 BLADE_HURT), stun 비틀거리는 시간, push 밀어내는 거리 */
const SWING = {
  slice: { back: 0.1, hit: 0.15, end: 0.45, curve: 'expoOut', arc: 0, near: 16, far: 68, twist: 0, push: 8, one: true },   // near 뺀 손, far 찌른 손(가슴에서 앞으로). 바로 이어서 찌를 수 있게 조금만 밉니다
  katana: { back: 0.13, hit: 0.23, end: 0.6, curve: 'line', arc: 0.22, near: 18, far: 64, twist: 0.12, hurt: 1, stun: 0.5, push: 60, one: true },
  bat: { back: 0.15, hit: 0.35, end: 0.72, curve: 'cubicInOut', arc: 1.3, near: 48, far: 60, twist: 0.35, hurt: 2, stun: 0.6, push: 210 },
};
/* 내구도: 일본도와 몽둥이는 한 명을 맞힐 때마다, 그리고 던질 때마다 하나씩 닳고(wear), 다하면 맞히는 순간 부러져 끝이 튀어 날아갑니다(snapOff). 몽둥이로 한 번에 셋을 맞히면 셋이 닳습니다.
   일본도는 짧게 남은 날로 계속 싸울 수 있습니다. 베는 힘은 같지만 닿는 거리가 아주 짧고(STUBBY), 더 닳지는 않습니다.
   몽둥이는 그 뒤로 지나가는 적이 맞지 않고, 하던 동작을 마치면 남은 손잡이를 버려 맨손이 됩니다(dropStub). */
const BREAK = {                               // tip과 stub은 날아가는 끝과 남는 자루의 그림, at은 쥔 자리에서 부러진 끝까지, fly는 날아가는 거리, sparks는 튀는 조각의 수
  katana: { tip: 'shard', stub: 'stump', at: 66, fly: 110, sparks: 12, sound: 'snapped' },
  bat: { tip: 'batTip', stub: 'batStub', at: 60, fly: 90, sparks: 14, sound: 'cracked' },
};
const SCRAP = [BREAK.katana.tip, BREAK.bat.tip, BREAK.bat.stub];            // 부러져 나온 조각. 집을 수 없습니다
const STUBBY = 0.62;                          // 부러진 칼을 휘두를 때 손이 나가는 거리의 비율. 날이 짧은 만큼 몸 가까이에서 휘두릅니다
const edgeId = () => broken() ? 'nub' : 'edge';
const spent = ({ tool, rounds }) => tool in BREAK && rounds <= 0 && !cheating('endless');   // 다 써서 부러질(부러진) 무기
const broken = () => fight.me.tool === 'katana' && spent(fight.me);
const splintered = () => fight.me.tool === 'bat' && spent(fight.me);
function wear() {
  const { me } = fight;
  if (!(me.tool in BREAK) || cheating('endless') || me.rounds <= 0 || --me.rounds > 0) return;
  snapOff(me.tool, myGrip(me, handsOf(me, chestOf(me))), mySlant(me));
}
function snapOff(tool, grip, angle) {
  const { tip, at, fly, sparks, sound: crack } = BREAK[tool], from = polar(grip, angle, at), to = polar(from, angle + (Math.random() - 0.5) * 1.6, fly + Math.random() * 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, hop: 0.5, turn: angle, tool: tip, rounds: 0 });
  sparkAt(polar(grip, angle, 36), angle, sparks, COLOR.orange);
  sound[crack]();
}
function dropStub() {
  const { me } = fight;
  if (!splintered()) return;
  const angle = restSlant(), from = myGrip(me, handsOf(me, chestOf(me))), to = beside(me, me.angle, 10, 55);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, tool: BREAK.bat.stub, rounds: 0 });
  me.tool = null;
}
function swingWith(tool) {                    // tool은 SWING의 이름
  const { me } = fight;
  me.sweep *= -1;
  Object.assign(me, { shot: null, raise: null, hand: 1, swing: { t: 0, p: 0, was: 0, reach: broken() ? STUBBY : 1, angle: me.angle, dir: me.sweep, tool, sheath: encased(me) > 0.5 ? 1 : me.sheath ?? 0, hit: [] }, sheath: 0, noto: 0 });
}
const swept = ({ t, tool }) => { const { back, hit, curve } = SWING[tool]; return Ease[curve](span(t, back, hit)); };
function swingAt({ angle, dir, tool, reach = 1 }, p) {   // 휘두르는 길의 p에서 손의 자리와 무기의 방향
  const { arc, near, far } = SWING[tool], chest = chestOf(fight.me);
  if (tool === 'katana') {                    // 머리 위에서 앞으로 떨어진 뒤, 작은 부채꼴만큼 베어 내립니다
    const fall = Ease.quadIn(Math.min(1, p / KENDO.fall)), turn = angle + dir * mix(arc, -arc, span(p, KENDO.fall, 1));
    return { at: polar(chest, turn, mix(near, far * reach, fall)), angle: turn, tip: mix(KENDO.back, 1, fall) };
  }
  if (tool === 'slice') return { at: beside(chest, angle, mix(near, far, p), 6), angle };   // 칼끝을 앞으로 세운 채 옆구리로 뺐다가 정면으로 곧게 찌릅니다
  const turn = angle + dir * mix(arc, -arc, p);
  return { at: polar(chest, turn, mix(near, far, Math.sin(Math.PI * p))), angle: turn + dir * mix(0.35, -0.35, p) };
}
const katanaRest = () => beside(chestOf(fight.me), fight.me.angle, 38, 7);   // 두 손으로 쥐고 앞을 겨눈 자리
const hipOf = me => ({ at: polar(polar(chestOf(me), me.angle, 20), me.angle - TAU / 4, 25), angle: me.angle - 2.75 });   // 칼집에 넣은 칼: 자루가 왼쪽 앞에, 칼끝이 뒤에 있습니다
/* 납도: 일본도를 들고 있는데 적이 아무도 없으면, 잠깐 있다가 피를 털고(flick) 칼끝을 칼집에 맞춘 뒤(meet) 천천히 밀어 넣습니다(end). 걸어도 이어지고, 공격하면 끊깁니다. */
const NOTO = { wait: 0.35, flick: 0.43, hold: 0.75, meet: 1.1, slide: 1.2, end: 1.75, out: 66 };   // out은 칼끝을 맞췄을 때 자루가 나와 있는 거리
function runSheath(dt) {
  const { me } = fight, free = me.tool === 'katana' && !me.swing && !me.pitch, was = me.noto ?? 0;
  const calmed = free && fight.on && !fight.foes.length && !fight.lost && !me.shield && !me.blow && !me.kick && !me.hurl && !holding();
  if (!calmed || me.sheath > 0.99) {
    me.noto = 0;
    me.sheath = calmed ? 1 : mix(me.sheath ?? 0, free && me.sheath > 0.5 && fight.on && !fight.foes.length ? 1 : 0, easeTo(dt, 24));   // 적이 없으면 넣은 채로 있습니다
    return;
  }
  const past = t => was < t && me.noto >= t;
  me.noto = was + dt;
  if (was === 0) me.sheath = 0;
  if (past(NOTO.wait)) sound.swing();
  if (past(NOTO.slide)) sound.sheathe();
  if (past(NOTO.end)) { me.sheath = 1; me.noto = 0; sound.seated(); }
}
const encased = me => Math.max(clamp((me.sheath ?? 0) * 2 - 1, 0, 1), clamp(((me.noto ?? 0) - NOTO.hold) / 0.2, 0, 1));   // 칼집이 보이는 정도
function notoPose(t) {
  const { me } = fight, k = (from, till) => span(t, from, till), rest = katanaRest(), hip = hipOf(me), out = polar(hip.at, hip.angle + Math.PI, NOTO.out * (1 - Ease.cubicInOut(k(NOTO.slide, NOTO.end))));
  const flick = Ease.cubicOut(k(NOTO.wait, NOTO.flick)), meet = Ease.cubicInOut(k(NOTO.hold, NOTO.meet)), low = beside(chestOf(me), me.angle, 34, 34);
  return { at: vec(mix(mix(rest.x, low.x, flick), out.x, meet), mix(mix(rest.y, low.y, flick), out.y, meet)), angle: mix(mix(steelAngle(0), me.angle + 0.95, flick), hip.angle, meet) };
}
function swordRest(k = fight.me.sheath ?? 0) {   // k는 칼집에 넣은 정도
  if (fight.me.noto > 0) return notoPose(fight.me.noto);
  const { me } = fight, rest = katanaRest(), hip = hipOf(me);
  return { at: lerp(rest, hip.at, k), angle: mix(steelAngle(0), hip.angle, k) };
}
function swingPose(w) {                       // 겨눈 자리에서 뒤로 뺐다가, 휘두르고, 다시 겨눈 자리로 옵니다. tip은 위에서 본 칼의 길이(치켜들면 짧아집니다)
  const { me } = fight, { t } = w, { back, hit, end } = SWING[w.tool], now = swingAt(w, swept(w));
  const out = Ease.cubicOut(Math.min(1, t / back)), home = Ease.cubicInOut(clamp((t - hit - (end - hit) * 0.25) / ((end - hit) * 0.75), 0, 1)), ready = 1 - Math.min(out, 1 - home);
  const sword = me.tool === 'katana' && swordRest(t < hit ? w.sheath : 0), rest = sword ? sword.at : restOf(me.tool).at, to = sword ? sword.angle : steelAngle(0);
  return { at: lerp(now.at, rest, ready), angle: mix(now.angle, to, ready), ready, tip: mix(now.tip ?? 1, 1, ready) };
}
function swingOn(dt) {
  const me = fight.me, w = me.swing, { back, end, twist } = SWING[w.tool], t = w.t;
  w.was = w.p;
  w.t += dt;
  w.p = swept(w);
  if (t < back && w.t >= back) sound[{ bat: 'heave', slice: 'swish', katana: 'slash' }[w.tool]]();
  const { ready } = swingPose(w);
  me.angle = w.angle + w.dir * twist * (1 - 2 * w.p) * (1 - ready);   // 어깨가 휘두르는 쪽으로 돕니다
  if (w.t < end && !(w.tool === 'slice' && grabNow({ done: w.p >= 1 }))) return;
  me.angle = w.angle;
  me.swing = null;
  next();
}
function swingTouches(w, p, foe) {             // 휘두르는 길의 p에서 무기가 그 적의 머리에 닿는지
  const { at, angle, tip } = swingAt(w, p), head = foeHead(foe);
  if (w.tool === 'slice' && foe.open && bladeOnArm(at, angle, foe)) return true;   // 파란 팔은 팔만 그어도 됩니다
  return dist(at, head) < FIST_R + HEAD_R * foe.size || touchesTool(head, { dagger: 'blade', bat: 'bat' }[fight.me.tool] ?? edgeId(), at, angle, HELD_SCALE, HEAD_R, tip);
}
function clubbed(w) {                         // 한 명만 맞히는 휘두르기에 맞을 적: 앞으로 지나갈 길에 닿는 적 중에서, 휘두를 때 보던 쪽에 가장 가까운 적. 칼로는 파란 팔의 적이 먼저입니다
  if (w.hit.length) return null;
  const off = foe => Math.abs(bend(w.angle, aimAt(fight.me, foe))), path = Array.from({ length: 41 }, (_, i) => mix(w.was, 1, i / 40));
  return fight.foes.filter(foe => path.some(p => swingTouches(w, p, foe))).sort((a, b) => (w.tool === 'slice' ? !!b.open - !!a.open : 0) || off(a) - off(b))[0] ?? null;
}
function swingHit() {                         // 지나온 길을 잘게 나누어 봅니다
  const w = fight.me.swing, n = 14;
  if (!w || w.p === w.was || splintered()) return;
  const { push, one } = SWING[w.tool], only = one ? clubbed(w) : null;
  if (one && !only) return;
  for (let i = 1; i <= n; i++) {
    const p = mix(w.was, w.p, i / n), way = w.tool === 'slice' ? w.angle : swingAt(w, p).angle - w.dir * TAU / 4;   // way는 휘두르는 쪽(찌르기는 앞)
    for (const foe of one ? [only] : [...fight.foes]) {
      if (w.hit.includes(foe) || !swingTouches(w, p, foe)) continue;
      w.hit.push(foe);
      if (w.tool === 'slice') { gash(foe, way, push); return; }
      clout(foe, way, SWING[w.tool]);
      wear();
      if (splintered()) return;
    }
  }
}
function clout(foe, way, { hurt, stun, push }) {   // 휘두른 무기에 맞은 적: way 쪽으로 비스듬히 밀려납니다. 날붙이에 맞으면 피를 흘리고, 몽둥이에 맞으면 튕겨 나갑니다
  const from = aimAt(fight.me, foe), head = foeHead(foe), knife = edged(), bat = fight.me.tool === 'bat';
  if (knife) wound(foe);                      // 날붙이는 즉발로 깎고 피도 흘리게 합니다
  foe.hp -= knife ? BLADE_HURT : hurt;
  jolt(foe, { stun: Math.max(stun, foe.def.daze), flung: !knife, push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  if (foe.hp > 0) foe.open = 0;               // 맞으면 팔을 거두어, 파란 팔이 꺼집니다
  if (!knife) sparkAt(head, way, bat ? 10 : 16, COLOR.ink);
  if (!bat) splashAt(head, way, knife ? 10 : 8);
  knife ? sound.cut() : bat ? sound.bonk() : sound.whip();
  if (foe.hp <= 0) drop(foe);
  else if (shooter(foe) && !knife || foe.down) topple(foe, aimAt(vec(0, 0), foe.push));
}

/* 손목 베기(일본도로 파란 팔에 Q, kote): 검도의 손목치기처럼, 발은 제자리에 둔 채 손목만 튕겨 상대의 손목을 벱니다. 칼끝을 위로 들어 올린 채 잠깐 멈춰 있습니다(잔심).
   상대는 단검에 그인 것처럼 즉발로 깎이고 피를 흘리며, 무기를 놓치고 그 팔을 영영 못 씁니다. 내 머리는 움직이지 않고, far보다 멀 때만 적이 그만큼 끌려옵니다.
   draw 칼을 다 세운 때, hit 내려친 때, home 칼을 거두기 시작하는 때, end 풀려나는 때. draw.js와 decor.js가 me.duel.kind('kote')로 찾습니다 */
const DUEL = { kote: { draw: 0.12, hit: 0.17, home: 0.38, end: 0.58, far: 190 } };
const KOTE = { near: 28, far: 56, blade: 40, up: 0.55, nub: 20, stretch: 84 };   // 칠 때 가슴에서 손까지의 가장 짧은 거리와 긴 거리, 손에서 벨 자리까지의 가장 짧은 거리, 치고 나서 들어 올린 칼이 보이는 길이. nub과 stretch는 부러진 칼의 blade와 far
function duel(foe) {
  const { me } = fight, kind = 'kote', stub = broken(), { far } = DUEL[kind], side = foe.openHand, { hand } = armsOf(foe)[side], { at, angle } = swordRest(), slant = foe.def.tool ? slantOf(foe) : 0;
  const to = dist(me, foe) > far ? polar(me, aimAt(me, foe), far) : vec(foe.x, foe.y);   // 칼이 닿지 않을 만큼 멀 때만 적이 끌려옵니다
  fence(to);
  closeArms();     // 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: vec(hand.x, hand.y), open: 1, ...HALT, still: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  const { shoulder, joint } = armsOf(foe)[side], chest = chestOf(me), line = Array.from({ length: 41 }, (_, i) => i <= 20 ? blend(hand, joint, i / 20) : blend(joint, shoulder, i / 20 - 1));   // 손목에서 어깨까지
  const mark = line.find(p => dist(p, hand) >= 14 && dist(p, chest) >= KOTE.near + (stub ? KOTE.nub : KOTE.blade)) ?? line.reduce((a, b) => dist(b, chest) > dist(a, chest) ? b : a);   // 벨 자리: 손목 바로 위. 너무 가까우면 날이 닿는 데까지 팔뚝을 따라 올라갑니다
  Object.assign(me, { blow: null, queued: false, hand: 1, shot: null, raise: null, vx: 0, vy: 0, duel: { t: 0, kind, stub, foe, side, slant, mark, from: vec(foe.x, foe.y), to, look: me.angle, start: inBody(me, at), edge: angle - me.angle, done: false }, sheath: 0, noto: 0 });
  sound.heave();
}
function duelPose(w) {                        // 칼 쥔 손의 자리(at)와 칼의 방향, 세워서 짧아 보이는 정도(tip)
  const { me } = fight, { t, start, edge, mark, stub } = w, { draw, hit, home, end } = DUEL.kote, chest = chestOf(me), k = (from, till) => span(t, from, till);
  const ready = Ease.cubicOut(k(0, draw)), back = Ease.cubicInOut(k(home, end)), rest = swordRest();
  const p = Ease.quadIn(k(draw, hit)), lift = Ease.cubicOut(k(hit + 0.02, hit + 0.13)), aim = aimAt(chest, mark);   // 치고 나면 칼끝을 위로 들어 올려(lift), 위에서 보면 짧아집니다
  const far = stub ? clamp(dist(chest, mark) - 26, KOTE.near, KOTE.stretch) : clamp(dist(chest, mark) - 66, KOTE.near, KOTE.far);
  const at = polar(chest, aim, mix(24, far, p) - 8 * lift), tip = mix(1, mix(mix(0.3, 1, p), KOTE.up, lift), ready);
  return { at: blend(blend(offBody(me, start), at, ready), rest.at, back), angle: turnTo(turnTo(me.angle + edge, aim, ready), rest.angle, back), tip: mix(tip, 1, back) };
}
function duelOn(dt) {
  const { me } = fight, w = me.duel, { foe, from, to, look } = w, { draw, hit, end } = DUEL.kote, was = w.t;
  w.t += dt;
  const p = Ease.cubicOut(Math.min(1, w.t / (hit * 0.8)));   // 적의 자리. 멀지 않으면 from과 to가 같습니다
  if (!w.done) {                              // 벨 자리와 손목도 함께 옮깁니다
    const at = blend(from, to, p), x = at.x - foe.x, y = at.y - foe.y;
    for (const o of new Set([foe, foe.held, w.mark])) if (o) Object.assign(o, { x: o.x + x, y: o.y + y });
  }
  me.angle = turnTo(look, aimAt(me, foe), Math.min(1, p * 1.5));
  if (was < draw && w.t >= draw) sound.swish();
  if (!w.done) {
    foe.open = 1;                             // 파란 팔은 베일 때까지 파랗습니다
    if (w.t >= hit) { w.done = true; cutWrist(w); }
  }
  if (w.t < end) return;
  me.duel = null;
  next();
}
function cutWrist({ foe, side, mark }) {      // 손목을 벤 적은 단검처럼 즉발로 깎이고 피를 흘리며, 놓아줍니다. 그 팔은 영영 못 씁니다
  const turn = aimAt(fight.me, foe);
  splashAt(mark, turn + side * 0.8, 12);
  sound.cut();
  wound(foe);
  if ((foe.hp -= BLADE_HURT) <= 0) { foe.wound = null; drop(foe, 'sever', foe.angle); } else hurtArm(foe, side, turn, true);
  wear();
}
// 팔을 잘라 내던 올려 베기(rend)는 없어졌습니다. 시체의 잘린 팔(body.maim)을 그리는 draw.js와 tick.js만 아래 둘을 씁니다
const FOREARM = 36;                           // 떨어진 팔의 길이. 시체에 위팔이 남아 있어서 팔뚝만큼입니다
const maimed = (o, pose) => ({ ...pose, arms: pose.arms.map(([joint, hand], i) => !i ? [joint, hand] : [joint]) });   // 잘린 팔은 짧게 남습니다

/* 발차기: 지금은 차는 동작을 시작하는 곳이 없습니다(me.kick). KICK.stun만 던진 무기와 메친 몸에 맞은 적이 쓰고, 나머지는 그림(draw.js)과 판정(kickHit)에 남아 있습니다.
   다 뻗는 때, 다리를 다 거두는 때, 몸을 다시 세워 풀려나는 때, 골반을 내미는 거리, 발이 나가는 거리, 미는 거리, 닿은 적이 물러나기 전에 움찔하는 시간, 겁먹는 거리, 던진 무기나 메친 몸에 맞은 적이 경직되는 시간(적의 값이 더 길면 그 값) */
const KICK = { hit: 0.06, end: 0.28, free: 0.6, hip: 30, reach: 99, push: 90, flinch: 0.25, scare: 240, stun: 0.6 };
const kickFoot = p => polar(fight.me, fight.me.kick.angle, mix(12, KICK.reach, p));
const LEG_R = 9;                              // 차는 다리 굵기의 절반. 그려진 다리에 머리가 닿으면 맞습니다
const kickOut = k => k.t < KICK.hit && !k.done ? k.p : k.far * (1 - Ease.quadOut(span(k.t, KICK.hit, KICK.end)));   // 닿자마자 튕기듯 거둡니다
// 골반을 내민 정도. 가까운 적에게 막혀 다리를 덜 뻗어도 끝까지 내밀고, 다리를 거둔 뒤에도 천천히 돌아옵니다. 다 서야 다음 동작을 할 수 있습니다
const kickBack = k => k.t < KICK.hit && !k.done ? k.p : 1 - Ease.cubicInOut(span(k.t, KICK.hit, KICK.free));
function kickOn(dt) {
  const me = fight.me, k = me.kick;
  k.was = k.p;
  k.t += dt;
  if (!k.done) k.p = Ease.cubicOut(Math.min(1, k.t / KICK.hit));
  if (!k.done || k.t < KICK.free) return;
  me.kick = null;
  next();
}
function kickHit() {
  const k = fight.me.kick, n = 12;
  if (!k || k.done || !k.t) return;
  const now = kickFoot(k.p);
  for (let i = 1; i <= n; i++) {
    const at = lerp(k.at, now, i / n), foe = fight.foes.find(f => offLine(foeHead(f), fight.me, at) < LEG_R + HEAD_R * f.size);
    if (!foe) continue;
    Object.assign(k, { far: mix(k.was, k.p, i / n) });
    kicked(foe, at);
    return;
  }
  k.at = now;
  if (k.p >= 1) k.done = true;
}
function kicked(foe, at) {                    // 발에 맞은 적
  const k = fight.me.kick;
  k.done = true;
  foe.hp--;
  jolt(foe, { open: 0, stun: KICK.flinch, scared: fear(), push: polar(vec(0, 0), k.angle, KICK.push) });
  sparkAt(at, k.angle, 10, COLOR.ink);
  sound.counter();
  if (foe.hp <= 0) drop(foe);
  else if (foe.down) topple(foe, k.angle);   // 누워 있던 적은 다시 눕습니다
}
