// 나: 걸음과 숙임, 머리만 움직이는 회피, 회피 뒤에 파래진 팔

/* ───────── 몸 ───────── */
function stride(o, was, dt) {                 // 움직인 만큼 다리를 젓습니다
  const go = Math.hypot(o.x - was.x, o.y - was.y), walking = go > 4 * dt;
  if (walking) o.way = aimAt(was, o);
  o.step = (o.step + go * 0.055) % TAU;
  o.gait = mix(o.gait, walking ? 1 : 0, easeTo(dt, 12));
}
function leanTo(o, far, dt, fast = 18, way = o.angle) {   // 보는 쪽(way)으로 far만큼 몸을 숙입니다
  const k = easeTo(dt, fast);
  o.lean.x = mix(o.lean.x, Math.cos(way) * far, k);
  o.lean.y = mix(o.lean.y, Math.sin(way) * far, k);
}
function shoved(o, dt) {
  const k = easeTo(dt, o.flung ? 17 : 9);     // 발에 맞으면 확 튕겨 나갑니다
  if (Math.hypot(o.push.x, o.push.y) < 1) o.flung = false;
  o.x += o.push.x * k;
  o.y += o.push.y * k;
  o.push.x *= 1 - k;
  o.push.y *= 1 - k;
}
/* 부딪힘: 아무도 밀려나지 않습니다. 움직인 쪽이 상대 앞에서 멈추거나 옆으로 비껴갑니다.
   이미 겹쳐 있으면 더 파고들지만 못하고, 걸어서 빠져나올 수 있습니다. */
const gapOf = foe => 64 * (1 + foe.size) / 2;
function stopAt(o, was, other, gap) {
  const before = dist(was, other), least = Math.min(gap, before);
  if (dist(o, other) < least) Object.assign(o, polar(other, aimAt(other, o), least));
}
const between = (a, b) => 58 * (a.size + b.size) / 2;   // 적끼리의 거리
const foeHead = foe => vec(foe.x + foe.lean.x * foe.size, foe.y + foe.lean.y * foe.size);
function tuck(o, headAt, other, room) {       // 적의 머리가 닿으면 자리는 그대로 두고, 닿지 않을 만큼만 숙입니다
  if (dist(headAt(o), other) >= room) return;
  const { lean } = o, at = k => { o.lean = vec(lean.x * k, lean.y * k); };
  let low = 0, high = 1;
  for (let i = 0; i < 7; i++) { const k = (low + high) / 2; at(k); dist(headAt(o), other) >= room ? low = k : high = k; }
  at(low);
}
const inHands = foe => { const { me } = fight; return foe.caught || [me.gut, me.cut, me.whip, me.duel, me.twist].some(w => w?.foe === foe); };   // 내가 붙들었거나 끝내는 중인 적. 날아가는 무기나 사람이 건드리지 않습니다
const roomOf = foe => HEAD_R * (1 + foe.size) + 4;
const nearest = () => fight.foes.filter(f => !f.caught).reduce((a, b) => !a || dist(fight.me, b) < dist(fight.me, a) ? b : a, null);

function myPace() {                           // 걷는 빠르기(배). 때리는 동안에도 조금은 걷습니다
  const { me } = fight;
  if (holding()) return 0;
  if (acting()) return 0.35;
  if (!me.shield) return 1;
  return me.shield.snap === undefined && !me.shield.spin && !me.shield.cast ? 0.5 : 0;
}
/* 내가 보는 쪽으로 숙이는 거리. 8이 평소의 자세입니다. 머리가 곧 맞는 자리라, 때리는 동작은 되도록 8에 두어 머리를 움직이지 않습니다. */
function myLean() {
  const { me } = fight, { hurl, swing } = me;
  if (me.duel) return DUEL[me.duel.kind].lean;
  if (me.stagger) return me.stagger.t < RULES.shaken - 0.15 ? -24 : 8;
  if (me.shield) return holdLean(me.shield);
  if (me.blow?.foe || me.cut || me.whip) return 8;   // 반격
  if (hurl) return !hurl.from ? 24 : hurl.t < 0.12 ? hurl.lean : 8;
  if (me.pitch) return pitchLean(me.pitch);
  if (me.kick) return mix(8, -46, kickBack(me.kick));   // 찰 때는 몸을 뒤로 젖힙니다
  if (me.gut) return 28;
  if (me.blow) return me.blow.mode || me.blow.form ? 22 : 8;   // 잽은 머리를 두고 주먹만 나갑니다. 그래야 닿는 곳이 바닥의 원과 같습니다
  if (!swing) return 8;
  const { back, lean } = SWING[swing.tool];
  return swing.t < back && lean > 8 ? 4 : lean;
}
function holdLean({ lock, how, spin, jab }) { // 적을 붙든 동안
  if (!lock) return -6;
  if (how === slugOn) return SLUG.lean;
  if (spin) return -12;
  return jab && !jab.own && !melee() ? mix(8, 28, jabOut(jab)) : 8;   // 주먹은 몸을 실어 때립니다
}
function leanWay() {                          // 숙이는 쪽. 정하지 않으면(undefined) 보는 쪽입니다
  const { pitch, shield } = fight.me;
  if (pitch) return pitch.angle;
  return shield?.snap === undefined && !edged() && !shield?.jab?.own ? shield?.jab?.way : undefined;
}
function moveMe(dt) {
  const me = fight.me, was = vec(me.x, me.y);
  me.flash = Math.max(0, me.flash - dt);
  me.up = Math.max(0, me.up - dt / LOWER);
  if (fight.lost) return;
  if (me.blow) strikeOn(dt);
  if (me.raise && (me.raise.t += dt) >= RAISE) me.raise = null;
  if (me.shot && (me.shot.t += dt) >= GUN.gap) { me.shot = null; if (me.queued === true && !acting() && !holding()) next(); }
  if (me.kick) kickOn(dt);
  if (me.loot) runLoot(dt);
  const side = me.shield?.lock?.side ?? 1;
  me.wield = Math.abs(side - (me.wield ?? 1)) < 0.03 ? side : mix(me.wield ?? 1, side, easeTo(dt, 22));   // 칼이 있는 손(1 오른손, -1 왼손). 옮겨 쥐는 동안에는 두 손 사이에 있습니다
  me.splay = mix(me.splay ?? 0, (me.tool === 'katana' || me.tool === 'bat') && me.shield?.lock ? me.shield.lock.side * 0.85 : 0, easeTo(dt, 20));   // 일본도나 몽둥이를 한 손에 쥐고 적을 붙드는 동안에는, 긴 끝이 적에게 걸리지 않게 바깥으로 벌려 둡니다
  layOn(dt);
  if (me.swing) swingOn(dt);
  if (me.twist) twistOn(dt);
  if (me.gut) gutOn(dt);
  if (me.cut) cutOn(dt);
  if (me.whip) whipOn(dt);
  if (me.duel) duelOn(dt);
  if (me.stagger) staggerOn(dt);
  if (me.parry) parryOn(dt);
  if (me.pitch) pitchOn(dt);
  if (me.hurl && (me.hurl.t += dt) >= HURL.end) { me.hurl = null; next(); }
  if (!holding() && !me.shield?.lock && ![me.kick, me.swing, me.pitch, !me.blow?.done && me.blow].some(w => w && !w.off)) {   // 지르는 동안은 방향이 정해져 있고, 거둘 때나 회피로 끊겼을 때부터 다시 마우스를 봅니다
    if (pointer.touch) { const foe = nearest(); if (foe) me.angle = turnTo(me.angle, aimAt(me, foe), easeTo(dt, 16)); }
    else if (pointer.seen) me.angle = turnTo(me.angle, mouseAngle(), easeTo(dt, me.shield ? 10 : me.hurl?.from ? 6 : 30));   // 적을 붙잡고는, 또 마무리하고 손을 거둘 때는 천천히 돕니다
  }
  const { x, y } = walking(), k = easeTo(dt, 16), speed = ME.speed * myPace();
  me.vx = mix(me.vx, x * speed, k);
  me.vy = mix(me.vy, y * speed, k);
  me.x += me.vx * dt;
  me.y += me.vy * dt;
  if (me.push.x || me.push.y) shoved(me, dt);
  for (const foe of fight.foes) if (!foe.caught) stopAt(me, was, foe, gapOf(foe));
  fence(me);
  if (me.shield) carry(dt);
  me.moved = me.stagger ? vec(0, 0) : vec((me.x - was.x) / dt, (me.y - was.y) / dt);   // 실제로 나아간 빠르기. 벽이나 적에 막히면 걷는 키를 눌러도 0입니다. 떠밀리는 것은 걸음으로 치지 않습니다
  const bow = vec(me.lean.x, me.lean.y);
  if (!me.grab) leanTo(me, myLean(), dt, me.kick || me.swing || me.pitch ? 45 : 18, leanWay());   // 메치는 동안 몸은 돌아도 머리는 움직이지 않습니다
  if (me.hurl?.still) { me.x -= me.lean.x - bow.x; me.y -= me.lean.y - bow.y; fence(me); }   // 자세가 바뀌는 만큼 몸이 물러나, 머리는 제자리에 있습니다
  runSlip(dt);
  stride(me, was, dt);
}
/* 회피: Space를 누르면 고개를 뒤로 빼고, RULES.dodge 동안은 맞지 않습니다. 그동안 몸이 흐려집니다.
   계속 누르고 있어도 길어지지 않고, 고개가 돌아올 때까지는 맞을 수 있으며 다시 피하지도 못합니다.
   회피와 공격은 한 번에 하나만 됩니다. 나중에 누른 쪽이 앞의 것을 끊습니다. 때리면 회피가 거기서 끝나고, 피하면 아직 닿지 않은 공격을 도로 거둡니다(holdBack). 회피하는 동안에는 보통 공격이 나가지 않습니다(waitBlue). */
const NOD = { far: 42, out: 0.2, back: 0.3 };   // 빼는 거리, 빼고 돌아오는 시간
const acting = () => { const { me } = fight; return !!(me.blow || me.hurl || me.pitch || me.kick || me.swing); };   // 손발을 뻗거나 거두는 동안
const slipping = () => !!fight.me.slip && !fight.me.slip.over && !guarded() && !fight.lost;   // 맞지 않는 동안
function slip() {                             // 때리거나 칼로 찌르는 중에도 바로 고개를 뺍니다
  const me = fight.me, busy = me.blow || me.gut || me.swing || me.pitch;
  if (me.stagger) { me.stagger.again = true; return; }   // 굳은 동안 누르면 풀리자마자 피합니다
  if (fight.lost || holding() && !me.gut) return;
  if (me.shield?.snap >= NO_RETURN.get(me.shield?.how)) return;   // 이미 꺾거나 찔렀으면 놓을 때까지 기다립니다
  const freed = me.shield?.foe;
  if (me.shield) letGo();                     // 피하려면 붙잡은 적을 놓아야 합니다
  if (busy) me.queued = false;                // 눌러 둔 다음 공격이 회피를 끊지 않게 합니다
  if (me.slip) { me.slip.again = me.slip.over; return; }   // 돌아오는 동안 누르면, 고개가 다 돌아오자마자 다시 피합니다. 공격하는 중이어도 같습니다
  fight.on = true;
  holdBack();
  const gunner = !me.gut && gunAhead(!pointer.touch && pointer.seen ? mouseAngle() : me.angle);
  if (gunner && gunner !== freed) parry(gunner);   // 방금 놓아준 적의 총을 곧바로 다시 비틀지는 않습니다
  me.slip = { t: 0, k: 0, top: 0, over: false };   // k는 지금 뺀 정도, top은 돌아오기 시작할 때의 k
  sound.slip();
}
const endSlip = s => { if (s && !s.over) Object.assign(s, { over: true, t: 0, top: s.k }); };
/* 공격을 끊기: 끊긴 손발과 무기는 더는 맞지 않고, 왔던 길을 되돌아갑니다. 이미 맞힌 주먹과 한 명만 맞히는 휘두르기, 손을 떠난 무기는 끊을 것이 없습니다.
   여럿을 베는 칼은 맞힌 적이 있어도 나머지를 멈추지만, 그때는 풀려나는 때가 빨라지지 않습니다. */
const CALM = 0.15;                            // 되돌아가는 시간
function holdBack() {
  const { blow, kick: foot, swing, pitch } = fight.me, cut = w => { w.off ??= { t: 0, from: Math.max(w.t, 0.001) }; };
  if (blow && !blow.done && blow.mode !== 'pick' && blow.mode !== 'throw') cut(blow);
  if (foot && !foot.done) cut(foot);
  if (swing && swing.p < 1 && !(SWING[swing.tool].one && swing.hit.length)) cut(swing);
  if (pitch && pitch.t < PITCH[pitch.tool].out) cut(pitch);
}
function rewind(w, dt) {                      // 다 되돌아왔으면 true
  w.off.t += dt;
  w.t = w.off.from * (1 - Ease.cubicInOut(Math.min(1, w.off.t / CALM)));
  return w.off.t >= CALM;
}
/* 카운터: 회피하는 동안 공격이 나를 지나가면, 잠깐 동안 그 적의 팔이 파래집니다. 그때 때리면 스웨이 공격이 나가 한 번에 끝냅니다.
   파란 팔이 있으면 클릭과 Q와 E와 F는 늘 커서에서 가장 가까운 파란 팔을 노리고, 빗나가지 않습니다(blueNear, swayStrike). 팔이 닿지 않으면 그만큼 적이 끌려오고, 나는 제자리에 있습니다(haul).
   회피하는 동안 파란 팔이 없을 때 누른 것은 담아 두었다가, 팔이 파래지는 순간 나갑니다. 회피가 끝날 때까지 파래지지 않으면 버립니다(waitBlue). */
/* 내 팔이 닿는 곳(reachR): 가슴을 중심으로, 다 뻗은 주먹의 바깥 끝이 그리는 원입니다. 잽과 반격이 같은 팔을 뻗으므로 거리도 하나입니다.
   그 원에 적의 머리가 닿으면 잽이 맞고, 나를 때린 주먹(무기를 쥔 손)이 닿으면 반격할 수 있습니다. gapTo는 내 가슴에서 그 주먹의 가까운 끝까지입니다.
   옆으로 비키면 주먹이 곁에 남아 있지만, 뒤로 물러나면 거두는 주먹이 곧 멀어집니다. */
const fistOf = foe => armsOf(foe)[foe.open ? foe.openHand : foe.after?.hand ?? foe.hand].hand;
const reachR = () => RULES.arm + FIST_R;
const gapTo = foe => dist(chestOf(fight.me), fistOf(foe)) - handR(foe);
function blueNear(fits = () => true) {
  const { me } = fight, at = !pointer.touch && pointer.seen ? vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom) : me;
  const off = foe => { const { shoulder, joint, hand } = armsOf(foe)[foe.openHand]; return Math.min(offLine(at, shoulder, joint), offLine(at, joint, hand)); };
  return fight.foes.filter(f => f.open && !f.down && !f.fly && !f.caught && gapTo(f) < reachR() && fits(f)).map(f => [off(f), f]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}
function waitBlue(what) {                     // 회피하는 동안 아직 파란 팔이 없으면, 누른 것을 담아 두고 true
  if (!slipping() || blueNear()) return false;
  fight.me.slip.want = what;
  return true;
}
function letLoose() {                         // 스웨이 공격은 끊긴 공격이 되돌아가거나 다 뻗은 손발을 거두는 것을 기다리지 않습니다
  const { me } = fight;
  if (me.blow?.off || me.blow?.done) me.blow = null;
  if (me.kick?.off || me.kick?.done) me.kick = null;
  if (me.swing?.off || me.swing?.p >= 1) me.swing = null;
  if (me.pitch?.off) me.pitch = null;
  me.hurl = null;
}
function swayStrike(foe) {                          // 파란 팔에 손을 뻗습니다. 닿으면 land가 무기에 맞는 끝내기를 고릅니다. 뻗는 동안에는 회피가 이어져 맞지 않습니다
  const { me } = fight;
  keepOpen();
  me.angle = aimAt(me, foe);
  if (me.tool === 'katana') { endSlip(me.slip); duel(foe); return; }
  me.hand = me.tool ? -1 : me.parry ? 1 : -me.hand;   // 무기를 쥐었으면 빈손을 뻗습니다. 총을 비트는 손은 왼손입니다
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'sway', foe, at: myFist(0) };
  sound.slip();
}
function haul(foe, gap) {                     // 반격할 때 나는 제자리에 서 있고, 닿지 않는 만큼 적이 끌려옵니다. 둘이 함께 움직이면 누가 무엇을 하는지 흐려집니다
  const { me } = fight, was = vec(foe.x, foe.y);
  Object.assign(foe, polar(foe, aimAt(foe, me), Math.min(gap, 15)), { vx: 0, vy: 0 });
  stopAt(foe, was, me, gapOf(foe));
  fence(foe);
}
function swayHit(b) {                         // 노린 팔을 쫓아갑니다(sway, snatch, rob). 팔이 닿을 거리면 반드시 닿습니다
  const { me } = fight, { foe } = b, { hand } = armsOf(foe)[foe.openHand], n = 12;
  if (!fight.foes.includes(foe) || foe.down || !foe.open) { b.done = b.back = true; return; }   // 그사이 맞았거나 그 적이 쓰러졌으면 헛손질입니다
  foe.open = Math.max(foe.open, 0.1);
  me.angle = aimAt(me, foe);
  const chest = chestOf(me), gap = dist(chest, hand) - handR(foe) - reachR() + 2;
  if (gap > 0) {                              // 팔이 닿을 때까지 끌어당깁니다. 누군가에 막혀도 잠깐 뒤에는 닿은 것으로 칩니다
    haul(foe, gap);
    if (gap > 15 && (b.steps = (b.steps ?? 0) + 1) < 14) return;
  }
  if (b.p < 1 && !Array.from({ length: n + 1 }, (_, i) => myFist(mix(b.was, b.p, i / n))).some(at => touchesArm(at, foe))) return;
  Object.assign(b, { done: true, far: b.p });
  endSlip(me.slip);
  if (b.mode === 'sway') land(foe, me.angle);
  else b.mode === 'rob' ? steal(foe) : seize(foe, true);
}
const COUNTER = { time: 0.6 };              // 팔이 파란 가장 짧은 시간. 거두는 데 더 걸리면 다 거둘 때까지입니다
const uprightHead = () => vec(fight.me.x + fight.me.lean.x, fight.me.y + fight.me.lean.y);   // 고개를 빼지 않았으면 머리가 있을 자리
function openUp(foe) {
  Object.assign(foe, { open: COUNTER.time, openHand: foe.hand, kept: false });
  if (foe.act && foe.act.phase !== 'wind') foe.act.missed = true;
  sound.ready();
}
/* 저절로 열리는 팔(RULES.auto): 적이 공격을 다 뻗은 때부터 시간을 재서(foe.after), RULES.gape가 지날 때까지 반격할 수 있습니다. 어느 적이든, 피 흘려 느려진 적도 같습니다. 팔을 거두는 시간(def.back)과는 따로입니다. 그동안 그 주먹에 손이 닿으면(reachR) 팔이 파래져서, 시간이 다 될 때까지 파랗습니다.
   공격 하나에 한 번이고, 그 공격에 내가 맞았으면 열리지 않습니다. 열린 뒤에 거리 밖으로 나가면 기회가 끝나서, 다시 들어와도 열리지 않습니다(foe.left). 이미 손을 뻗었으면 끝까지 갑니다. 붙들거나 메치느라 손이 바쁘면, 풀려난 뒤에 열립니다. 총 든 적은 재장전하는 동안에도 열립니다.
   ripeness가 돌려주는 말은 '반격 판정 보기'에 그대로 나옵니다. 판정과 표시가 어긋나지 않게 여기서만 정합니다. */
const reloading = foe => !foe.act && foe.type === 'gun' && foe.clip <= 0;
const missedBy = foe => ({ t: 0, struck: !!foe.act.struck, hand: foe.hand });   // 방금 다 뻗은 공격. hand는 때린 손
function ripeness(foe) {                      // [지금 열리는지, 까닭]
  const { me } = fight, { act, after } = foe, far = gapTo(foe), loading = reloading(foe);
  if (!RULES.auto) return [false, 'Space로 회피해야 반격 가능'];
  if (foe.caught || foe.fly || foe.down || foe.stun || foe.shrug) return [false, '비틀거리거나 붙들림'];
  if (act?.phase === 'wind') return [false, '당기는 중'];
  if (act?.phase === 'out') return [false, '뻗는 중'];
  if (foe.left) return [false, '원 밖으로 나가서 끝남'];
  if (!loading) {
    if (!after) return [false, '공격 전'];
    if (after.struck) return [false, '내가 맞아서 반격 불가'];
    if (after.opened !== undefined || after.t >= RULES.gape) return [false, '반격 시간 지남'];
  }
  if (fight.lost || me.shield || holding()) return [false, '내 손이 바쁨'];
  if (far >= reachR()) return [false, `멀음 (${Math.floor(far - reachR()) + 1} 더 가까이)`];
  return [true, '반격 가능'];
}
function ripen(foe, dt) {
  if (foe.after && (foe.stun || foe.act && foe.act.phase !== 'back')) foe.after = null;
  const { after } = foe, load = reloading(foe), now = load ? 'load' : after;
  if (after) {
    after.t += dt;
    if (after.opened !== undefined && foe.open) after.shut = after.t;
  }
  if (foe.left && foe.left !== now) foe.left = null;   // 다음 공격이나 재장전에서는 다시 열립니다
  if (RULES.auto && foe.open && now && gapTo(foe) >= reachR() && fight.me.blow?.foe !== foe && !inHands(foe)) Object.assign(foe, { open: 0, left: now });
  if (!ripeness(foe)[0]) return;
  if (load) { if (!foe.open) openUp(foe); foe.open = Math.max(foe.open, 0.1); return; }
  openUp(foe);
  Object.assign(foe, { open: Math.max(0.02, RULES.gape - after.t), openHand: after.hand });
  after.opened = after.shut = after.t;        // 열려 있던 때(opened부터 shut까지)는 '반격 판정 보기'에 씁니다
}
function keepOpen() {                         // 때리려고 누를 때 파랬던 팔은, 손이 닿을 때까지 파랗습니다. 한 번 파래질 때마다 한 번뿐이라 마구 눌러 늘릴 수는 없습니다
  for (const foe of fight.foes) if (foe.open && foe.open < 0.2 && !foe.kept) Object.assign(foe, { open: 0.2, kept: true });
}
/* 총 비틀기: 총 든 적이 손 닿는 앞에 있을 때 피하면, 고개를 빼면서 왼손으로 그 총을 잡아 옆으로 비틀어 둡니다. 총알은 흘려도 팔이 파래지지 않으므로, 총 든 적의 팔은 이렇게 엽니다.
   회피하는 동안 그 적은 꼼짝 못하고, 놓은 뒤에도 잠깐(late)은 팔이 파랗습니다. 파란 팔에 하는 것은 모두 됩니다. 멀어지거나 등을 돌리면 놓칩니다. */
const PARRY = { reach: 0.07, turn: 0.2, back: 0.14, near: 98, late: 0.15 };   // 손이 총에 닿는 때, 다 비트는 때, 놓고 돌아오는 시간, 끌어당긴 거리, 놓은 뒤에도 팔이 파란 시간
const parried = () => fight.me.parry && !holding() && !fight.me.shield ? fight.me.parry : null;   // 업어치거나 뺏거나 붙잡으면 그 동작이 이어받습니다
const parryTurn = t => Ease.cubicOut(span(t, PARRY.reach, PARRY.turn));   // 비튼 정도
function parry(foe) {
  const { me } = fight, { a, angle, short } = weaponOf(foe), turn = aimAt(me, foe);
  Object.assign(foe, { ...HALT, still: false, open: COUNTER.time, openHand: foe.hand, kept: false, stun: COUNTER.time + 0.1, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: vec(0, 0) });
  me.parry = { t: 0, free: 0, foe, from: a, slant: angle, short, look: foe.angle, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), PARRY.near)) };   // free는 놓은 뒤의 시간
  sound.wrest();
  sound.ready();
}
function parryPose({ t, free, foe, from, slant, short }) {   // 비틀린 총을 쥔 적의 손(at)과 총의 방향, 총을 잡은 내 왼손(mine), 내 손이 총에 가 있는 정도(on), 붙든 정도(k)
  const { me } = fight, turn = aimAt(me, foe), side = -foe.hand, p = parryTurn(t), k = 1 - Ease.cubicInOut(Math.min(1, free / PARRY.back)), shake = p < 1 ? 0 : Math.sin(t * 55) * 1.2;
  const spot = beside(me, turn, Math.max(14, dist(me, foe) - 46) + shake, side * 50), at = blend(from, spot, p), angle = turnTo(slant, turn + side * 1.4, p);
  return { at, angle, short: mix(short, 1, p), mine: polar(at, angle, 12), on: k * Ease.cubicOut(Math.min(1, t / PARRY.reach)), k };
}
function slantOf(foe) {                       // 적이 쥔 무기의 그려진 방향
  const s = lockOf(foe);
  if (s) return s.trade?.mine?.tool ? tradePose(s).given.angle : heldSlant(s);
  const grip = parried(), pose = grip?.foe === foe && parryPose(grip);
  if (fight.me.duel?.foe === foe) return fight.me.duel.slant;
  if (foe.act?.got) return turnTo(foe.act.item.angle, weaponOf(foe).angle, scoopK(foe.act));   // 막 집은 무기
  return pose ? turnTo(foe.angle + 0.8, pose.angle, pose.k) : foe.stun ? foe.angle + 0.8 : weaponOf(foe).angle;
}
function parryOn(dt) {
  const { me } = fight, w = me.parry, { foe } = w, way = aimAt(me, foe), hitting = me.blow && !me.blow.done;   // 때리거나 붙잡으러 손이 나가는 동안에는 놓아주지 않습니다
  if (!parried() || !fight.foes.includes(foe) || foe.type !== 'gun' || foe.down) { me.parry = null; return; }
  w.t += dt;
  if (w.free || !slipping() && !hitting || dist(me, foe) > SNATCH.far + 20 || Math.abs(bend(me.angle, way)) > 1.3) {
    if ((w.free += dt) >= PARRY.back) me.parry = null;
    return;
  }
  const p = parryTurn(w.t);
  if (w.t < PARRY.turn) Object.assign(foe, blend(w.start, w.to, p));
  foe.angle = turnTo(w.look, way + Math.PI + 0.4 * foe.hand, p);   // 비틀린 팔을 따라 몸이 열립니다
  foe.open = Math.max(foe.open, PARRY.late);
  foe.stun = Math.max(foe.stun, foe.open + 0.1);
}
const SETTLE = 0.4;                           // 몸이 머리 밑으로 따라오는 가장 긴 시간. 뒤가 막혀 다 못 오면, 남은 만큼은 고개가 돌아옵니다
function settle(dt) {                         // 머리는 가만히 두고 몸만 옮깁니다. 걷는 만큼은 머리도 함께 움직입니다
  const { me } = fight, was = vec(me.x, me.y), k = easeTo(dt, 14);
  me.x += me.nod.x * k;
  me.y += me.nod.y * k;
  for (const foe of fight.foes) if (!foe.caught) stopAt(me, was, foe, gapOf(foe));
  fence(me);
  me.nod = vec(me.nod.x - (me.x - was.x), me.nod.y - (me.y - was.y));
  me.settle = Math.hypot(me.nod.x, me.nod.y) < 0.5 ? 0 : me.settle - dt;
}
function runSlip(dt) {
  const me = fight.me, s = me.slip;
  if (me.grab) { me.slip = null; me.unwind = 0.25; return; }   // 메치는 동안 고개는 붙잡던 자리에 그대로 있고, 끝나면 부드럽게 돌아옵니다
  if (me.duel || me.twist) { me.slip = null; me.settle = SETTLE; return; }   // 일본도로 흘리고 베거나 무기를 뺏는 동안에도 고개는 피한 자리에 그대로 있습니다. 끝나면 몸이 머리 밑으로 따라옵니다(settle)
  if (s) {
    s.t += dt;
    if (!s.over && s.t >= RULES.dodge) endSlip(s);
    s.k = s.over ? s.top * (1 - Ease.cubicOut(Math.min(1, s.t / NOD.back))) : Ease.cubicOut(Math.min(1, s.t / NOD.out));
    if (s.over && s.t >= NOD.back) { me.slip = null; if (s.again) slip(); }
    if (s.want && slipping() && !me.shield && blueNear()) { const { want } = s; s.want = null; want === 'kick' ? kick() : want === 'hand' ? useHand() : want === 'pick' ? pickUp() : strike(); }
  }
  runSheath(dt);
  me.unwind = Math.max(0, me.unwind - dt);
  if (me.settle > 0 && !me.slip) { settle(dt); return; }
  me.settle = 0;
  const from = uprightHead(), k = s?.k ?? 0, goal = polar(from, me.angle, -NOD.far * k), head = vec(from.x, from.y), n = 12;
  // 고개는 제자리에서부터 조금씩 뻗습니다. 적의 머리에 막히면 이쪽에서 비껴 갈 뿐, 건너편으로 넘어가지 않습니다
  if (k) for (let i = 0; i < n; i++) {
    head.x += (goal.x - from.x) / n;
    head.y += (goal.y - from.y) / n;
    for (let j = 0; j < 3; j++) for (const foe of fight.foes) { const at = foeHead(foe), room = mix(Math.min(roomOf(foe), dist(from, at)), roomOf(foe), k); if (dist(head, at) < room) Object.assign(head, polar(at, aimAt(at, head), room)); }
  }
  const e = me.unwind || dist(head, goal) > 1 ? easeTo(dt, 26) : 1;   // 막혔거나 메친 뒤에는 튀지 않게 부드럽게 갑니다
  me.nod = vec(mix(me.nod.x, head.x - from.x, e), mix(me.nod.y, head.y - from.y, e));
}
