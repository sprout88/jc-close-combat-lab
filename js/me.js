// 나: 걸음과 숙임, 파래진 팔과 반격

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
const PUSH_K = 0.5, FOE_PUSH_K = 0;           // 밀려나는 거리의 배율. 모든 밀림(push)에 곱합니다. 적은 맞아도 밀려나지 않습니다
function shoved(o, dt) {
  const k = easeTo(dt, o.flung ? 17 : 9), far = o === fight.me ? PUSH_K : FOE_PUSH_K;     // 발에 맞으면 확 튕겨 나갑니다
  if (Math.hypot(o.push.x, o.push.y) < 1) o.flung = false;
  o.x += o.push.x * k * far;
  o.y += o.push.y * k * far;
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
const apart = (a, b) => SPREAD.far * (a.size + b.size) / 2;   // 적끼리 떨어져 서는 거리. 서로의 파란 원(개발자 모드)이 닿지 않습니다
/* 나와 적: 몸은 서로 통과하지만 머리끼리는 겹치지 않습니다. 움직인 쪽의 머리가 상대 머리 앞에서 멈추거나 비껴갑니다. 머리가 곧 맞는 자리라 겹치면 누가 맞는지 알 수 없기 때문입니다 */
const headRoom = foe => HEAD_R * (1 + foe.size) + 2;
function keepHead(o, wasHead, head, other, room) {   // o를 옮겨, 움직인 뒤의 머리(head)가 상대 머리(other)에서 room 안으로 들어오지 않게 합니다. 이미 겹쳐 있으면 더 파고들지만 못합니다
  const least = Math.min(room, dist(wasHead, other));
  if (dist(head, other) >= least) return;
  const to = polar(other, aimAt(other, head), least);
  o.x += to.x - head.x;
  o.y += to.y - head.y;
}
const foeHead = foe => vec(foe.x + foe.lean.x * foe.size, foe.y + foe.lean.y * foe.size);
function tuck(o, headAt, other, room) {       // 적의 머리가 닿으면 자리는 그대로 두고, 닿지 않을 만큼만 숙입니다
  if (dist(headAt(o), other) >= room) return;
  const { lean } = o, at = k => { o.lean = vec(lean.x * k, lean.y * k); };
  let low = 0, high = 1;
  for (let i = 0; i < 7; i++) { const k = (low + high) / 2; at(k); dist(headAt(o), other) >= room ? low = k : high = k; }
  at(low);
}
const inHands = foe => { const { me } = fight; return foe.caught || [me.gut, me.cut, me.whip, me.duel, !me.flow?.done && me.flow].some(w => w?.foe === foe); };   // 내가 붙들었거나 끝내는 중인 적. 날아가는 무기나 사람이 건드리지 않습니다
const roomOf = foe => HEAD_R * (1 + foe.size) + 4;
const nearest = () => fight.foes.filter(f => !f.caught).reduce((a, b) => !a || dist(fight.me, b) < dist(fight.me, a) ? b : a, null);

const RECOIL = { slow: 0.55, back: 7 };       // 총을 쏜 직후 걸음이 느려지는 배율(다음 발까지 점점 돌아옵니다), 반동에 어깨와 몸이 뒤로 밀리는 거리
const recoilSlow = () => { const { shot } = fight.me; return shot ? mix(RECOIL.slow, 1, Ease.quadIn(Math.min(1, shot.t / shotGap()))) : 1; };
function myPace() {                           // 걷는 빠르기(배). 때리는 동안에도 조금은 걷습니다. 피를 흘리는 동안은 느립니다
  return paceNow() * recoilSlow() * (fight.me.wound ? RULES.slow : 1) * (fight.me.pin ? PIN.slow : 1);   // 적의 팔을 붙잡고 끄는 동안은 느립니다
}
function paceNow() {
  const { me } = fight;
  if (holding()) return 0;
  if (acting()) return 0.35;
  if (!me.shield) return 1;
  return me.shield.snap === undefined && !me.shield.spin && !me.shield.cast ? 1 : 0;   // 붙들어도 느려지지 않습니다
}
/* 내가 보는 쪽으로 숙이는 거리. 머리가 곧 맞는 자리라, 무엇을 하든 늘 같습니다. 때리고 차고 던지고 붙드는 동안에는 팔다리와 무기와 어깨만 움직입니다. 붙들던 적이 뿌리쳐 떠밀린 때만 뒤로 젖혀집니다. */
const BOW = 8;
const myLean = () => { const { stagger, shot, blow } = fight.me; return stagger && stagger.t < RULES.shaken - 0.15 ? -24 : BOW + (shot ? RECOIL.back * kickOf(shot.t) : 0) + (blow?.mode === 'hug' ? mimeLean(blow) : 0); };   // 쏘면 몸이 반동에 밀리는 만큼 더 숙여서, 머리는 그대로 두고 어깨와 몸만 뒤로 갑니다
const pivoting = () => { const { me } = fight; return !me.stagger && (acting() || holding() || !!me.shield?.spin || me.steady > 0 || !!me.shot); };   // 동작이 몸을 돌리는 동안. 몸이 머리를 축으로 돌아, 머리는 제자리에 있습니다
function moveMe(dt) {
  const me = fight.me, was = vec(me.x, me.y);
  me.flash = Math.max(0, me.flash - dt);
  me.steady = Math.max(0, me.steady - dt);
  me.up = Math.max(0, me.up - dt / LOWER);
  if (fight.lost) { artStop(); pinFree(); return; }
  if (me.pin) pinOn(dt);
  if (me.combo && !me.art && (me.combo.left -= dt) <= 0) me.combo = null;   // 맨손 타격을 이어 칠 수 있는 동안
  if (me.art) {                               // 무술 시험판을 하는 동안은 그 각본만 따릅니다
    const s = me.art;
    if (s.free) {                             // 맨손 타격은 걸으면서도 칩니다. 걷는 만큼 각본의 기준 자리(o)가 옮겨 가고, 팔과 몸통은 그 자리를 따라갑니다
      const { x, y } = walking(), k = easeTo(dt, 16), speed = ME.speed * myPace() * ART_GAME.walk;
      me.vx = mix(me.vx, x * speed, k);
      me.vy = mix(me.vy, y * speed, k);
      s.o = vec(s.o.x + me.vx * dt, s.o.y + me.vy * dt);
    }
    artOn(dt);
    if (s.free && me.art === s) { const at = vec(me.x, me.y); fence(me); s.o = vec(s.o.x + me.x - at.x, s.o.y + me.y - at.y); }   // 벽에 막히면 기준 자리도 같이 막힙니다
    if (s.free) { me.moved = vec((me.x - was.x) / dt, (me.y - was.y) / dt); stride(me, was, dt); }
    return;
  }
  if (me.wound) bleed(me, dt);
  if (woundOn(me, dt)) return;
  if (me.blow) strikeOn(dt);
  if (me.raise && (me.raise.t += dt) >= RAISE) me.raise = null;
  if (me.shot && (me.shot.t += dt) >= shotGap()) { me.shot = null; if (me.tool === 'rifle' && pointer.down && !me.queued) me.queued = true; if (me.queued === true && !acting() && !holding()) next(); }
  if (me.dump) dumpOn(dt);
  if (me.kick) kickOn(dt);
  const side = me.shield?.lock?.side ?? 1;
  me.wield = Math.abs(side - (me.wield ?? 1)) < 0.03 ? side : mix(me.wield ?? 1, side, easeTo(dt, 22));   // 칼이 있는 손(1 오른손, -1 왼손). 옮겨 쥐는 동안에는 두 손 사이에 있습니다
  me.splay = mix(me.splay ?? 0, (me.tool === 'katana' || me.tool === 'bat') && me.shield?.lock ? me.shield.lock.side * 0.85 : 0, easeTo(dt, 20));   // 일본도나 몽둥이를 한 손에 쥐고 적을 붙드는 동안에는, 긴 끝이 적에게 걸리지 않게 바깥으로 벌려 둡니다
  layOn(dt);
  if (me.swing) swingOn(dt);
  if (me.flow) flowOn(dt);
  if (me.gut) gutOn(dt);
  if (me.cut) cutOn(dt);
  if (me.whip) whipOn(dt);
  if (me.duel) duelOn(dt);
  if (me.stagger) staggerOn(dt);
  if (me.pitch) pitchOn(dt);
  if (me.hurl && (me.hurl.t += dt) >= HURL.end) { me.hurl = null; next(); }
  if (!holding() && !me.shield?.lock && ![me.kick, me.swing, me.pitch, !me.blow?.done && me.blow].some(Boolean)) {   // 지르는 동안은 방향이 정해져 있고, 거둘 때부터 다시 마우스를 봅니다
    if (pointer.touch) { const foe = nearest(); if (foe) me.angle = turnTo(me.angle, aimAt(me, foe), easeTo(dt, 16)); }
    else if (pointer.seen) me.angle = turnTo(me.angle, mouseAngle(), easeTo(dt, me.shield ? 10 : me.pin ? PIN.turn : me.hurl?.from ? 6 : 30));   // 팔을 붙잡고는 적을 끌고 도느라 더 천천히, 적을 붙잡고는, 또 마무리하고 손을 거둘 때는 천천히 돕니다
  }
  else if (me.shield?.lock && aiming() && !holding()) lockTurn(dt);   // 팔을 꺾어 붙든 채로는 방패보다 더 천천히 마우스 쪽으로 돕니다
  const { x, y } = walking(), k = easeTo(dt, 16), speed = ME.speed * myPace();
  me.vx = mix(me.vx, x * speed, k);
  me.vy = mix(me.vy, y * speed, k);
  me.x += me.vx * dt;
  me.y += me.vy * dt;
  if (me.push.x || me.push.y) shoved(me, dt);
  for (const foe of fight.foes) if (!foe.caught) keepHead(me, vec(was.x + me.lean.x, was.y + me.lean.y), headOf(me), foeHead(foe), headRoom(foe));   // 몸은 적을 통과하고 머리만 막힙니다
  fence(me);
  if (me.shield) carry(dt);
  me.moved = me.stagger ? vec(0, 0) : vec((me.x - was.x) / dt, (me.y - was.y) / dt);   // 실제로 나아간 빠르기. 벽이나 적에 막히면 걷는 키를 눌러도 0입니다. 떠밀리는 것은 걸음으로 치지 않습니다
  const bow = vec(me.lean.x, me.lean.y);
  if (!me.grab) leanTo(me, myLean(), dt, me.shot || me.blow?.mode === 'hug' ? 70 : 18);   // 메치는 동안 몸은 돌아도 머리는 움직이지 않습니다
  if (pivoting() && me.blow?.mode !== 'hug') { me.x -= me.lean.x - bow.x; me.y -= me.lean.y - bow.y; fence(me); }   // 자세가 바뀌는 만큼 몸이 물러나, 머리는 제자리에 있습니다. 허공 잡기만은 머리가 앞으로 나갑니다
  if (!acting() && !holding() && !me.shield) dropStub();
  if (!me.grab && !me.duel && !me.flow) runSheath(dt);
  stride(me, was, dt);
}
const acting = () => { const { me } = fight; return !!(me.blow || me.hurl || me.pitch || me.kick || me.swing); };   // 손발을 뻗거나 거두는 동안
/* 카운터: 빗나간 공격을 거두는 적의 팔이 잠깐 파래집니다(ripen). 그때 누르면 반격이 나갑니다.
   파란 팔이 있으면 Q와 E와 F는 늘 내 머리에서 가장 가까운 파란 손을 노리고, 빗나가지 않습니다(blueNear, swayStrike). 팔이 닿지 않으면 그만큼 적이 끌려오고, 나는 제자리에 있습니다(haul). */
/* 내 팔이 닿는 곳(reachR): 가슴을 중심으로, 다 뻗은 주먹의 바깥 끝이 그리는 원입니다. 잽과 반격이 같은 팔을 뻗으므로 거리도 하나입니다.
   그 원에 적의 머리가 닿으면 잽이 맞고, 나를 때린 주먹(무기를 쥔 손)이 닿으면 반격할 수 있습니다. gapTo는 내 가슴에서 그 주먹의 가까운 끝까지입니다.
   옆으로 비키면 주먹이 곁에 남아 있지만, 뒤로 물러나면 거두는 주먹이 곧 멀어집니다. */
const armSide = foe => foe.open ? foe.openHand : foe.after?.hand ?? foe.hand;   // 반격할 팔(빗나간 팔)의 쪽
const fistOf = foe => armsOf(foe)[armSide(foe)].hand;
/* 반격 원: 적의 머리를 가운데로 하는 원(반지름 RING, 총 든 적은 GUN_RING)입니다. 내 가슴이 그 원 안에 있으면 그 팔을 잡을 수 있습니다 */
const RING = 140, GUN_RING = 160;
const ringOf = foe => (shooter(foe) ? GUN_RING : RING) * foe.size;
const reachR = () => RULES.arm + FIST_R;
const gapTo = foe => dist(chestOf(fight.me), foeHead(foe)) - ringOf(foe);   // 내 가슴이 반격 원 밖으로 벗어난 거리. 0보다 작으면 원 안입니다
function blueNear(fits = () => true) {
  const head = headOf(fight.me), off = foe => dist(head, fistOf(foe)) - handR(foe);   // 마우스가 어디에 있든, 내 머리에서 가장 가까운 파란 손입니다
  return fight.foes.filter(f => f.open && !f.down && !f.fly && !f.caught && gapTo(f) < 0 && fits(f)).map(f => [off(f), f]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}
function letLoose() {                         // 반격은 다 뻗은 손발을 거두는 것을 기다리지 않습니다
  const { me } = fight;
  if (me.blow?.done) me.blow = null;
  if (me.kick?.done) me.kick = null;
  if (me.swing?.p >= 1) me.swing = null;
  me.hurl = null;
}
function swayStrike(foe, take = false) {      // 파란 팔에 손을 뻗습니다. 닿으면 counter가 이어질 동작을 고릅니다. take면 F입니다
  const { me } = fight;
  keepOpen();
  me.angle = aimAt(me, foe);
  if (me.tool === 'katana' && !take) { duel(foe); return; }
  me.hand = me.tool ? -1 : -me.hand;        // 무기를 쥐었으면 빈손을 뻗습니다
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'sway', take, foe, at: myFist(0) };
  sound.slip();
}
function haul(foe, gap) {                     // 반격할 때 나는 제자리에 서 있고, 닿지 않는 만큼 적이 끌려옵니다. 둘이 함께 움직이면 누가 무엇을 하는지 흐려집니다
  const { me } = fight, was = vec(foe.x, foe.y);
  Object.assign(foe, polar(foe, aimAt(foe, me), Math.min(gap, 15)), { vx: 0, vy: 0 });
  stopAt(foe, was, me, gapOf(foe));
  fence(foe);
}
function swayHit(b) {                         // 노린 팔을 쫓아갑니다(sway, snatch). 팔이 닿을 거리면 반드시 닿습니다
  const { me } = fight, { foe } = b, { hand } = armsOf(foe)[foe.openHand], n = 12;
  if (!fight.foes.includes(foe) || foe.down || !foe.open) { b.done = b.back = true; return; }   // 그사이 맞았거나 그 적이 쓰러졌으면 헛손질입니다
  foe.open = Math.max(foe.open, 0.1);
  me.angle = aimAt(me, foe);
  const chest = chestOf(me), gap = dist(chest, hand) - handR(foe) - reachR() + 2;
  if (gap > 0 && (b.mode === 'sway' || b.hug)) {   // 스페이스로 잡을 때도 끌어당깁니다        // 팔이 닿을 때까지 끌어당깁니다. 누군가에 막혀도 잠깐 뒤에는 닿은 것으로 칩니다. 팔 꺾기(snatch)는 끌어당기지 않아 적의 머리가 그 자리에 있습니다
    haul(foe, gap);
    if (gap > 15 && (b.steps = (b.steps ?? 0) + 1) < 14) return;
  }
  if (b.p < 1 && !Array.from({ length: n + 1 }, (_, i) => myFist(mix(b.was, b.p, i / n))).some(at => touchesArm(at, foe))) return;
  Object.assign(b, { done: true, far: b.p });
  if (b.mode === 'sway') { counter(foe); return; }
  seize(foe, true);
}
const COUNTER = { time: 0.6 };                // 재장전하는 적의 팔이 파란 가장 짧은 시간
function openUp(foe) {
  Object.assign(foe, { open: COUNTER.time, openHand: foe.hand, kept: false });
  sound.ready();
}
/* 저절로 열리는 팔: 적이 공격을 다 뻗은 때부터 시간을 재서(foe.after), RULES.gape가 지날 때까지 반격할 수 있습니다. 어느 적이든, 피 흘려 느려진 적도 같습니다. 팔을 거두는 시간(def.back)과는 따로입니다. 그동안 그 주먹에 손이 닿으면(reachR) 팔이 파래져서, 시간이 다 될 때까지 파랗습니다.
   공격 하나에 한 번이고, 그 공격에 내가 맞았어도 열립니다. 열린 뒤에 거리 밖으로 나가면 기회가 끝나서, 다시 들어와도 열리지 않습니다(foe.left). 이미 손을 뻗었으면 끝까지 갑니다. 붙들거나 메치느라 손이 바쁘면, 풀려난 뒤에 열립니다. 총 든 적은 재장전하는 동안에도 열립니다.
   ripeness가 돌려주는 말은 '반격 판정 보기'에 그대로 나옵니다. 판정과 표시가 어긋나지 않게 여기서만 정합니다. */
const reloading = foe => !foe.act && shooter(foe) && foe.clip <= 0;
const missedBy = foe => ({ t: 0, struck: !!foe.act.struck, hand: foe.hand });   // 방금 다 뻗은 공격. hand는 때린 손
function ripeness(foe) {                      // [지금 열리는지, 까닭]
  const { me } = fight, { act, after } = foe, far = gapTo(foe), loading = false;   // 재장전하는 팔은 굽어 있어 열리지 않습니다
  if (foe.caught || foe.fly || foe.down || foe.stun || foe.shrug || foe.wrist || foe.bereft) return [false, '비틀거리거나 붙들림'];
  if (shooter(foe)) {                   // 총 든 적은 재장전할 때도 늘 총을 쥔 팔을 뻗고 있어서, 손이 닿으면 언제든 파래집니다. 쏘는 순간만 빼고
    if (act?.phase === 'out') return [false, '쏘는 중'];
    if (fight.lost || me.shield || me.pin || holding()) return [false, '내 손이 바쁨'];
    if (far >= 0) return [false, `멀음 (${Math.floor(far) + 1} 더 가까이)`];
    return [true, '겨눈 팔'];
  }
  if (act?.phase === 'wind') return [false, '당기는 중'];
  if (act?.phase === 'out') return [false, '뻗는 중'];
  if (foe.left) return [false, '원 밖으로 나가서 끝남'];
  if (!loading) {
    if (!after) return [false, '공격 전'];
    if (after.opened !== undefined || after.t >= RULES.gape) return [false, '반격 시간 지남'];
  }
  if (fight.lost || me.shield || me.pin || holding()) return [false, '내 손이 바쁨'];
  if (far >= 0) return [false, `멀음 (${Math.floor(far) + 1} 더 가까이)`];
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
  if (foe.open && now && gapTo(foe) >= 0 && fight.me.blow?.foe !== foe && !inHands(foe)) Object.assign(foe, { open: 0, left: now });
  if (!ripeness(foe)[0]) return;
  if (load || shooter(foe)) { if (!foe.open) openUp(foe); Object.assign(foe, { open: Math.max(foe.open, 0.1), openHand: foe.hand }); return; }   // 총 든 적은 닿아 있는 동안 계속 파랗고, 벗어나면 곧 꺼집니다
  openUp(foe);
  Object.assign(foe, { open: Math.max(0.02, RULES.gape - after.t), openHand: after.hand });
  after.opened = after.shut = after.t;        // 열려 있던 때(opened부터 shut까지)는 '반격 판정 보기'에 씁니다
}
function keepOpen() {                         // 때리려고 누를 때 파랬던 팔은, 손이 닿을 때까지 파랗습니다. 한 번 파래질 때마다 한 번뿐이라 마구 눌러 늘릴 수는 없습니다
  for (const foe of fight.foes) if (foe.open && foe.open < 0.2 && !foe.kept) Object.assign(foe, { open: 0.2, kept: true });
}
function slantOf(foe) {                       // 적이 쥔 무기의 그려진 방향
  const s = lockOf(foe);
  if (s) return s.trade?.mine?.tool ? tradePose(s).given.angle : heldSlant(s);
  const p = fight.me.pin;
  if (p?.foe === foe && p.lock && p.slant !== undefined && foe.hand === p.hand) return turnTo(p.slant, foe.angle + p.hand * 1.9, Ease.cubicOut(Math.min(1, p.t / SHIELD.pull)));   // 팔꺾기 모양으로 붙잡힌 손의 무기는 바깥쪽을 봅니다
  if (fight.me.duel?.foe === foe) return fight.me.duel.slant;
  const w = fight.me.flow;
  if (w?.foe === foe && !w.done && (w.kind === 'snatch' || w.kind === 'wrest' || w.kind === 'crack')) return flowPose(w).angle;
  if (foe.act?.got) return turnTo(foe.act.item.angle, weaponOf(foe).angle, scoopK(foe.act));   // 막 집은 무기
  return foe.stun ? foe.angle + 0.8 : weaponOf(foe).angle;
}
