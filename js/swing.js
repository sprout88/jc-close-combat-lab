// 발차기와 휘두르기: 일본도와 몽둥이, 내구도

/* 발차기(Q): 마우스 쪽으로 짧게 탁 차고 바로 거둡니다. 휘저어 쫓기처럼 적을 물리는 동작이라, 차는 순간 앞쪽(scare)의 적들이 하던 공격을 거두고 겁먹어 물러납니다.
   그려진 다리가 머리에 닿은 적은 하던 것이 무엇이든 끊기고, 살짝 밀려 움찔했다가 역시 물러납니다. 잽처럼 한 대만큼 깎고, 마지막 한 대면 그 자리에 쓰러집니다. 팔이 파란 적이 앞에 있으면 차는 대신 팔을 꺾어 붙듭니다(swayHit). */
const KICK = { hit: 0.06, end: 0.28, free: 0.6, hip: 30, reach: 99, push: 90, flinch: 0.25, scare: 240, stun: 0.6 };   // 다 뻗는 때, 다리를 다 거두는 때, 몸을 다시 세워 풀려나는 때, 골반을 내미는 거리, 발이 나가는 거리, 미는 거리, 닿은 적이 물러나기 전에 움찔하는 시간, 겁먹는 거리, 던진 무기나 메친 몸에 맞은 적이 경직되는 시간(적의 값이 더 길면 그 값)
function kick() {
  const me = fight.me, foe = nearest();
  if (fight.lost) return;
  fight.on = true;
  if (me.shield?.foe.dead) { if (!me.shield.spin && !me.shield.cast && !me.shield.trade) castAway(); return; }   // 시체는 옆으로 휙 치웁니다
  if (me.shield) {                            // 붙잡은 적을 처형합니다
    const s = me.shield;
    if (s.snap === undefined && !s.spin && !s.trade) Object.assign(s, { snap: 0, wave: null, sock: null, long: me.tool === 'katana' && !broken(), fist: s.lock && reachOf(me), edge: s.lock && edgeNow(), how: finisher(s.lock) });
    return;
  }
  if (holding()) return;                      // 업어치거나 뺏거나 끝내는 동안 누른 것은 쌓아 두지 않습니다
  const target = blueNear();
  if (target) letLoose();
  if (acting()) { me.queued = 'kick'; return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  else if (foe) me.angle = aimAt(me, foe);
  keepOpen();
  if (me.tool && !target) { swingWith({ katana: 'fend', bat: 'stir' }[me.tool] ?? me.tool); return; }
  if (target) {
    me.angle = aimAt(me, target);
    if (armed(target)) target.openHand = target.hand;
    me.hand = me.tool ? -1 : 1;               // 총을 쥐었으면 빈손을 뻗습니다
    me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'snatch', foe: target, at: myFist(0) };
    sound.slip();
    return;
  }
  me.leg *= -1;                               // 두 다리를 번갈아 씁니다
  me.kick = { t: 0, p: 0, far: 1, done: false, angle: me.angle, side: me.leg };
  me.kick.at = kickFoot(0);
  sound.swing();
  scare(me.angle, KICK.scare);
}
/* 무기를 쥐고 누른 Q. 갈 때와 올 때를 번갈아 휘두르고, 무적은 아닙니다. 단검과 몽둥이는 지나가는 길에 닿은 적이 모두 맞고, 일본도와 총은 한 명만 맞습니다(one). slice는 칼의 클릭으로, 짧고 빠르게 한 명만 긋습니다.
   칼: 앞에서 휘휘 세 번 저어 쫓아냅니다. 앞쪽(scare)에 있는 적은 하던 공격을 거두고 물러납니다. 물러나기 전에 날에 닿으면 한 대만큼 깎이고 밀려나며, 그때부터 피를 흘리며 느려집니다(RULES.slow).
   일본도: 클릭은 정면 치기이고, Q는 휘저어 쫓아내기입니다. 닿으면 한 번에 쓰러지지만, 무엇이든 한 번에 한 명만 벱니다.
   몽둥이: 클릭은 앞을 넓게 쓸어, 닿은 적을 모두 멀리 밀쳐 냅니다. 깎는 것은 주먹만큼이고, 총 든 적은 넘어집니다. Q는 칼처럼 휘저어 쫓습니다(stir).
   총: 몸을 틀어 뒤로 크게 뺐다가 한 번 후려쳐 쫓아냅니다. 발차기처럼 앞쪽(scare)의 적들이 겁먹고 물러나고, 맞은 한 명은 한 대만큼 깎이며 멀리 밀려났다가 역시 물러납니다(flee). 총탄은 쓰지 않습니다. */
const SWING = {                               // back 뒤로 다 빼는 때, hit 다 휘두르는 때, end 풀려나는 때, arc 양쪽으로 도는 각도, near·far 옆과 정면에서 손이 나가는 거리, twist 몸이 틀어지는 각도, lean 숙이는 거리
  dagger: { back: 0.07, hit: 0.5, end: 0.64, curve: 'line', arc: 1, near: 52, far: 62, twist: 0.2, lean: 8, hurt: 1, stun: 0.5, push: 110, scare: 240 },
  slice: { back: 0.04, hit: 0.13, end: 0.41, curve: 'quadOut', arc: 1.05, near: 42, far: 48, twist: 0.3, lean: 22, push: 8, one: true },   // 깎는 수는 cutOf가 정합니다. 바로 이어서 찌를 수 있게 조금만 밉니다
  pistol: { back: 0.12, hit: 0.23, end: 0.62, curve: 'cubicInOut', arc: 1.7, near: 48, far: 80, twist: 0.6, lean: 8, hurt: 1, stun: 0.4, push: 170, scare: 240, one: true, flee: true },
  katana: { back: 0.13, hit: 0.23, end: 0.6, curve: 'line', arc: 0.22, near: 18, far: 64, twist: 0.12, lean: 8, hurt: 99, stun: 0.5, push: 60, one: true },   // 일본도의 클릭: 적과 같은 정면 치기(KENDO). 머리 위로 치켜들었다가 곧게 내려쳐, 한 명만 벱니다
  fend: { back: 0.1, hit: 0.6, end: 0.78, curve: 'line', arc: 0.9, near: 46, far: 56, twist: 0.2, lean: 8, hurt: 99, stun: 0.5, push: 60, scare: 260, one: true },    // 일본도의 Q: 단검처럼 휘휘 저어 쫓아냅니다. 물러나기 전에 날에 닿으면 한 명만 베입니다
  bat: { back: 0.15, hit: 0.35, end: 0.72, curve: 'cubicInOut', arc: 1.3, near: 48, far: 60, twist: 0.35, lean: 8, hurt: 1, stun: 0.6, push: 210 },
  stir: { back: 0.1, hit: 0.6, end: 0.78, curve: 'line', arc: 0.9, near: 46, far: 56, twist: 0.2, lean: 8, hurt: 1, stun: 0.5, push: 150, scare: 260 },
};
/* 일본도는 내구도(FOES.katana.ammo)가 다하면 부러집니다. 한 명을 벨 때마다, 그리고 던질 때마다 하나씩 답니다. 부러지는 순간 날이 튀어 날아가고, 그 뒤로도 짧게 남은 날로 계속 싸울 수 있습니다. 베는 힘은 같지만 닿는 거리가 아주 짧습니다(STUBBY). 더 닳지는 않습니다. */
const STUBBY = 0.62;                          // 부러진 칼을 휘두를 때 손이 나가는 거리의 비율. 날이 짧은 만큼 몸 가까이에서 휘두릅니다
const edgeId = () => broken() ? 'nub' : 'edge';
const spent = ({ tool, rounds }) => tool === 'katana' && rounds <= 0 && !RULES.endless;   // 다 써서 부러질 일본도
const broken = () => !RULES.endless && fight.me.tool === 'katana' && fight.me.rounds <= 0;
function wear() {
  const { me } = fight;
  if (me.tool !== 'katana' || RULES.endless || me.rounds <= 0 || --me.rounds > 0) return;
  const { at, angle } = me.duel ? duelPose(me.duel) : me.swing ? swingPose(me.swing) : me.shield.how === slitOn ? slitPose(me.shield) : me.shield.jab ? jabPose(me.shield.jab) : runPose(me.shield.snap);
  shatter(at, angle);
}
/* 몽둥이도 내구도(FOES.bat.ammo)가 있습니다. 한 명을 맞힐 때마다, 그리고 던질 때마다 하나씩 답니다. 한 번에 셋을 맞히면 셋이 닳습니다.
   다하면 맞히는 순간 부러져 굵은 끝이 날아가고(그 뒤로 지나가는 적은 맞지 않습니다), 하던 동작을 마치면 남은 손잡이를 버려 맨손이 됩니다(dropStub). */
const splintered = () => !RULES.endless && fight.me.tool === 'bat' && fight.me.rounds <= 0;
function chip() {
  const { me } = fight;
  if (me.tool !== 'bat' || RULES.endless || me.rounds <= 0) return;
  if (--me.rounds <= 0) splinter(myGrip(me, handsOf(me, chestOf(me))), mySlant(me));
}
function splinter(at, angle) {                // at은 쥔 자리
  const from = polar(at, angle, 60), to = polar(from, angle + (Math.random() - 0.5) * 1.6, 90 + Math.random() * 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, hop: 0.5, turn: angle, tool: 'batTip', rounds: 0 });
  sparkAt(polar(at, angle, 36), angle, 14, COLOR.orange);
  sound.cracked();
}
function dropStub() {
  const { me } = fight;
  if (!splintered()) return;
  const angle = restSlant(), from = myGrip(me, handsOf(me, chestOf(me))), to = beside(me, me.angle, 10, 55);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, tool: 'batStub', rounds: 0 });
  me.tool = null;
}
function shatter(at, angle) {                 // 날이 부러져 튀어 날아갑니다. at은 쥔 자리
  const from = polar(at, angle, 66), to = polar(from, angle + (Math.random() - 0.5) * 1.6, 110 + Math.random() * 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, hop: 0.5, turn: angle, tool: 'shard', rounds: 0 });
  sparkAt(polar(at, angle, 36), angle, 12, COLOR.orange);
  sound.snapped();
}
function swingWith(tool) {                    // tool은 SWING의 이름
  const { me } = fight;
  me.sweep *= -1;
  Object.assign(me, { shot: null, raise: null, hand: 1, swing: { t: 0, p: 0, was: 0, reach: broken() ? STUBBY : 1, angle: me.angle, dir: me.sweep, tool, sheath: encased(me) > 0.5 ? 1 : me.sheath ?? 0, hit: [] }, sheath: 0, noto: 0 });
}
const swept = ({ t, tool }) => { const { back, hit, curve } = SWING[tool]; return Ease[curve](span(t, back, hit)); };
const shooing = tool => !!SWING[tool].scare && tool !== 'pistol';   // 휘저어 쫓는 동작(단검, 일본도, 몽둥이의 Q). 총은 한 번만 후려칩니다
const swayOf = (tool, p) => shooing(tool) ? Math.cos(3 * Math.PI * p) : 1 - 2 * p;   // 휘두르는 쪽의 어디쯤인지(1에서 -1로). 휘저을 때는 세 번 오갑니다
function swingAt({ angle, dir, tool, reach = 1 }, p) {   // 휘두르는 길의 p에서 손의 자리와 무기의 방향
  const { arc, near, far } = SWING[tool], chest = chestOf(fight.me);
  if (tool === 'katana') {                    // 머리 위에서 앞으로 떨어진 뒤, 작은 부채꼴만큼 베어 내립니다
    const fall = Ease.quadIn(Math.min(1, p / KENDO.fall)), turn = angle + dir * mix(arc, -arc, span(p, KENDO.fall, 1));
    return { at: polar(chest, turn, mix(near, far * reach, fall)), angle: turn, tip: mix(KENDO.back, 1, fall) };
  }
  if (shooing(tool)) {
    const s = Math.sin(3 * Math.PI * p), turn = angle + dir * arc * swayOf(tool, p);
    return { at: polar(chest, turn, mix(near, far, s * s) * reach), angle: turn + dir * 0.4 * s };
  }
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
  if (past(NOTO.flick) && fight.bodies.some(o => o.slash)) { const { at, angle } = swordRest(); splashAt(polar(at, angle, 80), angle + 0.5, 9); }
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
function swingPose(w) {                       // 겨눈 자리에서 뒤로 뺐다가, 휘두르고, 다시 겨눈 자리로 옵니다.
  const { me } = fight, { t } = w, { back, hit, end } = SWING[w.tool], now = swingAt(w, swept(w)), out = Ease.cubicOut(Math.min(1, t / back)), home = Ease.cubicInOut(clamp((t - hit - (end - hit) * 0.25) / ((end - hit) * 0.75), 0, 1)), ready = 1 - Math.min(out, 1 - home);
  const sword = me.tool === 'katana' && swordRest(t < hit ? w.sheath : 0), gun = w.tool === 'pistol', rest = sword ? sword.at : restOf(me.tool).at, to = gun ? me.angle : sword ? sword.angle : steelAngle(0);
  return { at: lerp(now.at, rest, ready), angle: mix(now.angle, to, ready), ready, tip: mix(now.tip ?? 1, 1, ready) };   // tip은 위에서 본 칼의 길이. 치켜들면 짧아지다가 뒤로 넘어갑니다   // 휘두른 쪽으로 되돌아옵니다
}
function swingOn(dt) {
  const me = fight.me, w = me.swing, { back, end, twist } = SWING[w.tool], t = w.t;
  w.was = w.p;
  w.t += dt;
  w.p = swept(w);
  if (shooing(w.tool)) {
    for (let i = 0; i < 3; i++) { const when = mix(back, SWING[w.tool].hit, i / 3); if (t < when && w.t >= when) sound.swing(); }
  } else if (t < back && w.t >= back) w.tool === 'pistol' || w.tool === 'bat' ? sound.heave() : w.tool === 'slice' ? sound.swish() : sound.slash();
  if (SWING[w.tool].scare && t < back && w.t >= back) scare(w.angle, SWING[w.tool].scare);
  const { ready } = swingPose(w);
  me.angle = w.angle + w.dir * twist * swayOf(w.tool, w.p) * (1 - ready);   // 어깨가 휘두르는 쪽으로 돕니다
  if (w.t < end && !(w.tool === 'slice' && grabNow({ done: w.p >= 1 }))) return;
  me.angle = w.angle;
  me.swing = null;
  next();
}
function swingTouches(w, p, foe) {             // 휘두르는 길의 p에서 무기가 그 적의 머리에 닿는지
  const { at, angle, tip } = swingAt(w, p), head = foeHead(foe);
  if (w.tool === 'slice' && foe.open && bladeOnArm(at, angle, foe)) return true;   // 파란 팔은 팔만 그어도 됩니다
  return dist(at, head) < FIST_R + HEAD_R * foe.size || (w.tool !== 'pistol' ? touchesTool(head, { dagger: 'blade', bat: 'bat' }[fight.me.tool] ?? edgeId(), at, angle, HELD_SCALE, HEAD_R, tip) : offLine(head, at, polar(at, angle, MUZZLE)) < HEAD_R * foe.size + 4);
}
function clubbed(w) {                         // 한 명만 맞히는 휘두르기에 맞을 적: 앞으로 지나갈 길에 닿는 적 중에서, 휘두를 때 보던 쪽에 가장 가까운 적. 칼로는 파란 팔의 적이 먼저입니다
  if (w.hit.length) return null;
  const off = foe => Math.abs(bend(w.angle, aimAt(fight.me, foe))), path = Array.from({ length: 41 }, (_, i) => mix(w.was, 1, i / 40));
  return fight.foes.filter(foe => path.some(p => swingTouches(w, p, foe))).sort((a, b) => (w.tool === 'slice' ? !!b.open - !!a.open : 0) || off(a) - off(b))[0] ?? null;
}
/* 받아 베기(일본도의 클릭, 팔이 파란 적): 옆으로 크게 휘두르지 않고 칼을 세로로 씁니다. 위에서 보면 손은 거의 제자리이고, 서 있는 칼은 짧아 보이다가 누울 때 길어집니다. 베는 동안 다른 적의 공격은 맞지 않습니다.
   rend  뻗었던 팔을 거두는, 파래지지 않은 적(reeling)에게 클릭: 무적이 아닙니다(plain). 발은 제자리에 두고, 두 손을 뻗은 팔 안쪽에 둔 채 칼끝을 아래로 떨어뜨렸다가(WHEEL.down), 팔 바깥쪽으로 비스듬히 올려 베어 끊습니다. 칼끝은 그대로 머리 위까지 솟았다가(WHEEL.up) 내려옵니다. 팔은 칼이 지나간 바깥쪽으로 튀어 나가고, 상대는 그대로 쓰러집니다.
   kote  팔이 파란 적: 검도의 손목치기처럼, 발은 제자리에 둔 채 손목만 튕겨 상대의 손목을 벱니다. 칼끝을 위로 들어 올린 채 잠깐 멈춰 있고(잔심), 상대는 무기를 놓치고 손목을 움켜쥐었다가 무너집니다. */
const DUEL = {                                // far 닿는 거리, draw 칼을 다 세운 때, hit 내려친 때, home 칼을 거두기 시작하는 때, end 풀려나는 때. 내 머리는 움직이지 않습니다. far보다 멀 때만 적이 그만큼 끌려옵니다
  rend: { draw: 0.08, hit: 0.15, home: 0.25, end: 0.42, far: 170, lean: 8 },
  kote: { draw: 0.12, hit: 0.17, home: 0.38, end: 0.58, far: 190, lean: 8 },
};
const WHEEL = { down: 1.8, up: 1.7, tilt: 0.38 };   // 앞으로 누운 칼에서 아래로 떨어뜨리는 각도(1.57이면 똑바로 섭니다)와, 끊고 나서 위로 솟는 각도, 칼이 도는 면이 바깥쪽으로 기운 정도
const REEL = { far: 122, wide: 0.7, near: 200 };   // 거두는 손이 이 안에 있어야 닿습니다. wide는 마우스에서 벗어나도 되는 각도, near는 겨눈 적으로 치는 거리
function reeling() {                          // 겨눈 적이 뻗었던 주먹이나 냉병기를 거두는 중이면 그 적. 부러진 일본도는 닿지 않습니다
  const { me } = fight, off = foe => Math.abs(bend(me.angle, aimAt(me, foe)));
  if (me.tool !== 'katana' || broken()) return null;
  const foe = fight.foes.filter(f => !f.down && !f.fly && !f.caught && dist(me, f) < REEL.near && off(f) < REEL.wide).sort((a, b) => off(a) - off(b))[0];
  return foe && foe.type !== 'gun' && !foe.stun && foe.act?.phase === 'back' && dist(chestOf(me), armsOf(foe)[foe.hand].hand) < REEL.far ? foe : null;
}
function duel(foe, plain = false) {   // plain은 파래지지 않은, 거두는 팔을 올려 베는 것.
  if (plain) foe.openHand = foe.hand;
  const { me } = fight, kind = plain ? 'rend' : 'kote', stub = broken(), { far } = DUEL[kind], side = foe.openHand, { hand } = armsOf(foe)[side], { at, angle } = swordRest(), slant = foe.def.tool ? slantOf(foe) : 0;
  const to = dist(me, foe) > far ? polar(me, aimAt(me, foe), far) : vec(foe.x, foe.y);   // 칼이 닿지 않을 만큼 멀 때만 적이 끌려옵니다
  fence(to);
  closeArms();     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: vec(hand.x, hand.y), open: plain ? 0 : 1, ...HALT, still: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, queued: false, hand: 1, shot: null, raise: null, vx: 0, vy: 0, duel: { t: 0, kind, plain, stub, foe, side, slant, wrist: vec(hand.x, hand.y), from: vec(foe.x, foe.y), to, look: me.angle, start: inBody(me, at), edge: angle - me.angle, done: false }, sheath: 0, noto: 0 });
  if (kind === 'rend') {                      // 안쪽에서 바깥쪽 앞으로 비스듬히 솟는 칼이 뻗은 팔과 만나는 자리
    const { shoulder, joint } = armsOf(foe)[side], base = wheelHub(me.duel), way = aimAt(me, foe) - side * 0.75, line = Array.from({ length: 41 }, (_, i) => i <= 20 ? blend(shoulder, joint, i / 20) : blend(joint, hand, i / 20 - 1));
    me.duel.mark = line.reduce((a, b) => Math.abs(bend(way, aimAt(base, b))) < Math.abs(bend(way, aimAt(base, a))) ? b : a);
  }
  else {                                      // 손목 바로 위. 너무 가까우면 날이 닿는 데까지 팔뚝을 따라 올라갑니다
    const { shoulder, joint } = armsOf(foe)[side], line = Array.from({ length: 41 }, (_, i) => i <= 20 ? blend(hand, joint, i / 20) : blend(joint, shoulder, i / 20 - 1)), chest = chestOf(me);
    me.duel.mark = line.find(p => dist(p, hand) >= 14 && dist(p, chest) >= KOTE.near + (stub ? KOTE.nub : KOTE.blade)) ?? line.reduce((a, b) => dist(b, chest) > dist(a, chest) ? b : a);
  }
  sound.heave();
}
const KOTE = { near: 28, far: 56, blade: 40, up: 0.55, nub: 20, stretch: 84 };   // 칠 때 가슴에서 손까지의 가장 짧은 거리와 긴 거리, 손에서 벨 자리까지의 가장 짧은 거리, 치고 나서 들어 올린 칼이 보이는 길이. nub과 stretch는 부러진 칼의 blade와 far
const wheelHub = ({ foe, side }) => { const { me } = fight, toward = aimAt(me, foe); return polar(polar(chestOf(me), toward, 14), toward + side * TAU / 4, 26); };   // 올려 베는 칼의 가운데(두 손). 뻗은 팔의 안쪽입니다
const markOf = ({ foe, side, mark }) => mark ?? armsOf(foe)[side].joint;   // 칼이 떨어질 자리
function duelPose(w) {                        // 칼 쥔 손의 자리(at)와 칼의 방향, 세워서 짧아 보이는 정도(tip)
  const { me } = fight, { t, kind, start, edge } = w, { draw, hit, home, end } = DUEL[kind], chest = chestOf(me), k = (from, till) => span(t, from, till);
  const ready = Ease.cubicOut(k(0, draw)), back = Ease.cubicInOut(k(home, end)), rest = swordRest();
  if (kind === 'rend') {                      // 거의 선 원을 따라 돕니다. 살짝 기울어 있어, 섰을 때도 조금은 보입니다
    const turn = WHEEL.down * Ease.cubicOut(k(0, draw)) * (1 - Ease.quadIn(k(draw, hit))) - WHEEL.up * Ease.quadOut(k(hit, home)), base = wheelHub(w), aim = aimAt(base, markOf(w)), ahead = Math.cos(turn), aside = w.side * WHEEL.tilt * Math.sin(turn);
    const at = beside(base, aim, 7 * ahead, 7 * aside);
    return { at: blend(blend(offBody(me, start), at, ready), rest.at, back), angle: turnTo(turnTo(me.angle + edge, aim + Math.atan2(aside, ahead), Math.min(1, ready * 2)), rest.angle, back), tip: mix(Math.hypot(ahead, aside), 1, back) };
  }
  const p = Ease.quadIn(k(draw, hit)), lift = Ease.cubicOut(k(hit + 0.02, hit + 0.13)), mark = markOf(w), aim = aimAt(chest, mark);   // 치고 나면 칼끝을 위로 들어 올려(lift), 위에서 보면 짧아집니다
  const at = polar(chest, aim, mix(24, (w.stub ? clamp(dist(chest, mark) - 26, KOTE.near, KOTE.stretch) : clamp(dist(chest, mark) - 66, KOTE.near, KOTE.far)), p) - 8 * lift), angle = aim, tip = mix(1, mix(mix(0.3, 1, p), KOTE.up, lift), ready);
  return { at: blend(blend(offBody(me, start), at, ready), rest.at, back), angle: turnTo(turnTo(me.angle + edge, angle, ready), rest.angle, back), tip: mix(tip, 1, back) };
}
function duelOn(dt) {
  const { me } = fight, w = me.duel, { kind, foe, from, to, look } = w, d = DUEL[kind], was = w.t;
  w.t += dt;
  const p = Ease.cubicOut(Math.min(1, w.t / (d.hit * 0.8)));   // 적의 자리. 멀지 않으면 from과 to가 같습니다
  if (!w.done) {                              // 벨 자리와 손목도 함께 옮깁니다
    const at = blend(from, to, p), x = at.x - foe.x, y = at.y - foe.y;
    for (const o of new Set([foe, foe.held, w.mark, w.wrist])) if (o) Object.assign(o, { x: o.x + x, y: o.y + y });
  }
  me.angle = turnTo(look, aimAt(me, foe), Math.min(1, p * 1.5));
  if (was < d.draw && w.t >= d.draw) kind === 'rend' ? sound.slash() : sound.swish();

  if (!w.done) {
    foe.open = w.plain ? 0 : 1;               // 파란 팔은 베일 때까지 파랗습니다. 거두던 팔은 파래지지 않습니다
    if (w.t >= d.hit) w.done = true;
    if (w.done) dismember(w);
  }
  if (w.t < d.end) return;
  me.duel = null;
  next();
}
function dismember(w) {                       // rend는 팔 하나를 잘라 내고, kote는 손목을 베어 상처를 냅니다
  const { me } = fight, { kind, foe, side, wrist } = w, whole = kind === 'rend', turn = aimAt(me, foe), slit = markOf(w), way = whole ? duelPose({ ...w, t: DUEL.rend.hit }).angle : turn + side * 0.8;
  w.mark = vec(slit.x, slit.y);
  splashAt(slit, way, whole ? 24 : 12);
  sound.cut();
  if (whole) sound.rip();
  whole ? drop(foe, 'shot', turn) : drop(foe, 'sever', foe.angle);
  const body = fight.bodies.at(-1);
  if (whole) {
    const spot = polar(slit, turn - side * 1.5, 105);
    fence(spot);
    Object.assign(body, { side: -side, fling: 40, maim: { t: 0, from: vec(slit.x, slit.y), to: spot, angle: aimAt(slit, wrist), long: Math.max(8, dist(slit, wrist)), spin: side * 2.4 } });
  } else body.nick = true;                    // 손목에 남는 상처
  wear();
}
const FOREARM = 36;                           // 떨어진 팔의 길이. 시체에 위팔이 남아 있어서 팔뚝만큼입니다
const maimed = (o, pose) => ({ ...pose, arms: pose.arms.map(([joint, hand], i) => !i ? [joint, hand] : [joint]) });   // 잘린 팔은 짧게 남습니다
function slay(foe, way) {                   // 일본도에 베인 적: 그 자리에 무너지고, 몸통에 대각선으로 베인 자국이 남습니다
  const head = foeHead(foe);
  splashAt(head, way, 14);
  sound.cut();
  drop(foe);
  fight.bodies.at(-1).slash = Math.random() < 0.5 ? -1 : 1;   // 그어진 쪽
  wear();
}
function swingHit() {                         // 지나온 길을 잘게 나누어 봅니다
  const w = fight.me.swing, n = 14;
  if (!w || w.p === w.was || splintered()) return;
  const { hurt, push, one } = SWING[w.tool], only = one ? clubbed(w) : null;
  if (one && !only) return;
  for (let i = 1; i <= n; i++) {
    const p = mix(w.was, w.p, i / n), { angle } = swingAt(w, p), way = angle - w.dir * (shooing(w.tool) ? Math.sign(Math.sin(3 * Math.PI * p)) : 1) * TAU / 4;   // way는 휘두르는 쪽
    for (const foe of one ? [only] : [...fight.foes]) {
      if (w.hit.includes(foe) || !swingTouches(w, p, foe)) continue;
      w.hit.push(foe);
      if (hurt > 9) { slay(foe, way); continue; }
      if (w.tool === 'slice') { foe.open ? sever(foe) : fatal(foe) ? foe.down ? land(foe, w.angle, 'stab') : gut(foe, w.angle) : gash(foe, way, push); return; }
      clout(foe, way, SWING[w.tool]);
      chip();
      if (splintered()) return;
    }
  }
}
function clout(foe, way, { hurt, stun, push, flee }) {   // flee면 넘어지는 대신 겁먹고 물러납니다. 휘두른 무기에 맞아 way 쪽으로 비스듬히 밀려납니다. 단검에 맞으면 피를 흘리고, 총이나 몽둥이에 맞으면 튕겨 나갑니다
  const from = aimAt(fight.me, foe), head = foeHead(foe), knife = edged(), bat = fight.me.tool === 'bat';
  foe.hp -= hurt;
  Object.assign(foe, { flash: 0.12, open: 0, stun: Math.max(stun, foe.def.daze), ...HALT, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, flung: !knife, push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  if (flee) foe.scared = fear();
  if (knife) foe.bleed ||= 0.001;
  else sparkAt(head, way, bat ? 10 : 16, COLOR.ink);
  if (!bat) splashAt(head, way, knife ? 10 : 8);
  knife ? sound.cut() : bat ? sound.bonk() : sound.whip();
  if (foe.hp <= 0) drop(foe);
  else if (foe.type === 'gun' && !knife && !flee || foe.down) topple(foe, aimAt(vec(0, 0), foe.push));
}
const kickFoot = p => polar(fight.me, fight.me.kick.angle, mix(12, KICK.reach, p));
const LEG_R = 9;                              // 차는 다리 굵기의 절반. 그려진 다리에 머리가 닿으면 맞습니다
const kickOut = k => k.t < KICK.hit && !k.done ? k.p : k.far * (1 - Ease.quadOut(span(k.t, KICK.hit, KICK.end)));   // 닿자마자 튕기듯 거둡니다
// 몸을 젖힌 정도. 가까운 적에게 막혀 다리를 덜 뻗어도 끝까지 젖히고, 다리를 거둔 뒤에도 천천히 일어섭니다. 다 서야 다음 동작을 할 수 있습니다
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
    Object.assign(k, { done: true, far: mix(k.was, k.p, i / n) });
    foe.hp--;
    Object.assign(foe, { flash: 0.12, open: 0, stun: KICK.flinch, scared: fear(), ...HALT, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: polar(vec(0, 0), k.angle, KICK.push) });
    sparkAt(at, k.angle, 10, COLOR.ink);
    sound.counter();
    if (foe.hp <= 0) drop(foe);
    else if (foe.down) topple(foe, k.angle);   // 누워 있던 적은 다시 눕습니다
    return;
  }
  k.at = now;
  if (k.p >= 1) k.done = true;
}
