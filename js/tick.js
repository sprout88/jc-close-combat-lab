// 한 걸음: 쓰러짐, 내가 맞는 것, 그리고 싸움 전체를 차례로 진행

/* 털썩: 무릎이 풀려 주저앉고(knee), 잠깐 버티다가(hang), 앞으로 무너집니다(fall). 떨어질수록 빨라지다가 바닥에서 딱 멈춥니다. */
const DROP = { knee: 0.17, hang: 0.07, fall: 0.2 };
const DROP_TIME = DROP.knee + DROP.hang + DROP.fall;
const slumpOf = angle => ({ t: 0, angle: angle + (Math.random() - 0.5) * 1.4, side: Math.random() < 0.5 ? -1 : 1, pose: Math.floor(Math.random() * SLUMPS.length) });
function poseOf({ t, pose, flip, grip, how, impale }) {
  if (impale) return t < 0 ? blend(STAND, SPEARED, Ease.cubicOut(Math.min(1, (t + IMPALE.time) / 0.09))) : blend(SPEARED, BACKED, Ease.cubicIn(Math.min(1, t / DROP_TIME)));   // 칼에 떠밀려 접힌 채 밀려나다가, 잠깐 버티고 뒤로 넘어갑니다
  if (how === 'thrown' || how === 'shot') return blend(STAND, BACKED, Ease.quadIn(Math.min(1, t / DROP_TIME)));
  if (pose === LAID) return flipped(flip, grip);
  if (t < 0) return blend(STAND, CLUTCH, Ease.cubicOut(Math.min(1, (t + CUT.stand) / 0.1)));
  if (t < DROP.knee) return blend(how === 'sever' ? CLUTCH : STAND, KNEEL, Ease.quadIn(t / DROP.knee));
  return blend(KNEEL, how === 'stab' ? CURLED : how === 'sever' ? BLED : SLUMPS[pose], Ease.cubicIn(clamp((t - DROP.knee - DROP.hang) / DROP.fall, 0, 1)));
}
const LOP = { roll: 0.6, gush: 0.9 };         // 잘린 팔이 구르는 시간과 피가 솟는 시간
function sink(o, at, dt) {
  if (o.maim) {                               // 잘린 팔에서 몇 번 솟습니다
    const beat = Math.floor(o.maim.t / 0.14);
    o.maim.t += dt;
    if (o.maim.t < LOP.gush && Math.floor(o.maim.t / 0.14) > beat) { const way = o.angle + o.side * TAU / 4, [x, y] = maimed(o, poseOf(o)).arms[1].at(-1); splashAt(polar(polar(at, o.angle, x * BODY_K), way, y * BODY_K), way + (Math.random() - 0.5) * 0.9, 5); }
  }
  if (o.t >= DROP_TIME) return;
  const beats = Math.floor(o.t / 0.13);
  o.t += dt;
  if (o.how === 'sever' && Math.floor(o.t / 0.13) > beats) splashAt(beside(o, o.angle, 42, o.side * 18), o.angle + o.side * (0.4 + Math.random() * 0.5), 5);   // 맥박에 맞춰 뿜습니다
  if (o.impale) { if (o.t < 0) pushed(o, dt); }
  else if (o.how === 'thrown' || o.how === 'shot') { Object.assign(o, polar(o, o.angle, (o.fling ?? 130) * dt)); fence(o); }   // 칼의 힘에 뒤로 조금 밀리며 넘어갑니다
  if (o.t < DROP_TIME) return;
  sound.slam();
  const chest = polar(at, o.angle, 22);       // 닿는 순간 둘레로 먼지가 입니다
  for (const side of [-1, 1]) sparkAt(chest, o.angle + side * TAU / 4, 5, COLOR.dead);
  if (o.how === 'thrown' && !o.pulled && spent({ tool: o.stuck, rounds: o.rounds })) snapInside(o);
}
function drop(foe, how, angle) {              // how는 칼이나 총에 죽은 까닭('stab', 'thrown', 'sever', 'shot'), angle은 칼이 들어온 방향.
  fight.foes = fight.foes.filter(o => o !== foe);
  fight.bodies.push({ ...slumpOf(foe.angle), x: foe.x, y: foe.y, size: foe.size,
    ...(how === 'stab' && { how, angle: angle + Math.PI }), ...((how === 'thrown' || how === 'shot') && { how, angle, side: 1 }), ...(how === 'sever' && { how, angle, side: foe.openHand, t: -CUT.stand }) });   // 찔리면 내 쪽으로 접히고, 던진 칼이나 총에 맞으면 날아온 쪽으로 넘어갑니다
  if (foe.down) Object.assign(fight.bodies.at(-1), { how: how === 'thrown' ? how : 'shot', angle: foe.down.angle, side: 1, t: DROP_TIME * Math.min(1, foe.down.t / KNOCK.fall) });   // 누운 채로 끝납니다. 던져서 맞힌 칼은 꽂힌 채 남습니다
  if (foe.lodged) Object.assign(fight.bodies.at(-1), { how: 'thrown', angle: foe.lodged.angle, side: 1, stuck: foe.lodged.tool, rounds: foe.lodged.rounds });   // 꽂혀 있던 칼은 시체에 남습니다
  if (fight.bodies.length > 24) fight.bodies.splice(Math.max(0, fight.bodies.findIndex((o, i, all) => i < all.length - 1 && (o.how !== 'thrown' || o.pulled || o.stuck === 'splinter'))), 1);   // 오래된 몸부터 치우되, 뽑을 수 있는 무기가 꽂힌 몸은 남깁니다
  if (!foe.def.tool) return;
  const lay = foe.angle + 1.1, from = polar(foe, lay, 34), to = polar(from, lay + TAU / 4, foe.hand * 46), item = { x: from.x, y: from.y, angle: lay, from, to, t: 0, tool: foe.def.tool, rounds: foe.rounds };   // 들고 있던 무기는 손에서 놓쳐 옆에 떨어집니다
  fence(to);
  layKnife(item);
}
function runItems(dt) {                       // 바닥으로 떨어지고 있는 무기
  for (const o of fight.knives) if (o.to) {
    o.t += dt;
    const p = Math.min(1, o.t / (o.hop ?? DROP.knee));
    if (o.hop) o.angle = o.turn + Ease.quadOut(p) * TAU * 2;
    Object.assign(o, { x: mix(o.from.x, o.to.x, p), y: mix(o.from.y, o.to.y, p) });
    if (p === 1) { o.to = null; if (o.hop) { o.hop = null; sound.click(); sparkAt(o, o.angle, 4, COLOR.grey); } }
  }
}
function runBodies(dt) {
  runItems(dt);
  runToss(dt);
  for (const o of fight.bodies) if (!o.toss) sink(o, o, dt);
  if (fight.me.down) sink(fight.me.down, fight.me, dt);
}
function takeHit(angle, hurt, cut = false) {  // hurt는 깎이는 수. 적의 무기마다 다릅니다. cut이면 칼에 베인 것이라, 하나는 피를 흘려 나중에 깎입니다(wound). 이미 피 흘리는 중이면 그 하나는 없습니다
  const me = fight.me;
  if (guarded() || fight.lost) return false;
  if (cut) wound(me);                         // 칼은 즉발로 다 깎고, 피를 흘려 나중에 하나 더 깎입니다. 출혈은 겹치지 않습니다
  if (!cheating('immortal')) me.hp = Math.max(0, me.hp - hurt);
  fight.hurt++;
  closeArms();   // 맞으면 기회도 사라집니다
  me.flash = 0.15;                            // 맞은 뒤에 봐주는 시간은 없습니다. 여럿이 한꺼번에 때리면 맞은 만큼 모두 답니다
  sparkAt(headOf(me), angle, 6 + Math.min(hurt, 4) * 3, COLOR.red);
  if (me.shield) letGo();                     // 한 대라도 맞으면 붙잡은 적을 놓칩니다
  if (me.hp > 0) { sound.hurt(); return true; }
  fallDown();
  return true;
}
function fallDown() {                         // 내가 쓰러집니다
  const me = fight.me;
  sound.fall();
  if (me.gut && !me.gut.freed) drop(me.gut.foe, 'stab', me.gut.foe.angle - Math.PI);   // 칼에 박혀 있던 적은 함께 쓰러집니다
  if (me.duel && !me.duel.done) Object.assign(me.duel.foe, { open: 0, held: null, stun: 0.4 });   // 베기 전에 내가 쓰러졌습니다
  for (const w of [me.flow, me.cut, me.whip]) if (w && !w.done) Object.assign(w.foe, { open: 0, held: null, stun: 0.4 });   // 붙든 도중에 내가 쓰러졌습니다
  loseGrip();
  Object.assign(me, { blow: null, kick: null, swing: null, flow: null, gut: null, cut: null, whip: null, duel: null, stagger: null, queued: false });
  me.hurl = me.pitch = null;
  Object.assign(fight, { lost: true, wait: 0 });
  me.down = slumpOf(me.angle);
}

/* ───────── 한 걸음 ───────── */
const stopped = () => fight.away || fight.tuning || !fight.on;
const WOUND = { time: 0.7, fade: 0.3 };       // 깎인 자리가 켜져 있는 시간과, 그 끝에 꺼지는 시간
function runWounds(dt) {                      // 이어서 맞으면 그동안 깎인 만큼이 모두 켜져 있습니다
  for (const o of [fight.me, ...fight.foes]) {
    if (o.hp < (o.last ?? o.full)) o.sore = WOUND.time;
    else o.sore = Math.max(0, (o.sore ?? 0) - dt);
    o.last = o.hp;
    if (!o.sore || o.hp > o.shown) o.shown = o.hp;
    else o.shown ??= o.full;
  }
}
function tickFight(dt) {
  const { tap, kick: foot, hand, pick, hug, heavy } = trigger, paused = (fight.away || fight.tuning) && !fight.lost;   // 패널을 만지느라 멈춘 동안 누른 키는 버립니다
  trigger.tap = false;
  trigger.kick = trigger.hand = trigger.pick = trigger.hug = trigger.heavy = false;
  if (!paused) {
    if (tap) strike();
    if (heavy) heavyPunch();
    if (foot) kick();
    if (hand) useHand();
    if (pick) pickUp();
    if (hug) hugGrab();
  }
  const { x, y } = walking();
  if (!x && !y) fight.rested = true;          // 누르고 있던 키로는 새 대치가 깨지지 않습니다
  else if (fight.rested && !fight.lost && !paused) fight.on = true;
  if (!fight.on && !fight.away && !fight.tuning) faceOff(dt);
  if (stopped()) return;
  runFx(dt);
  for (const g of fight.ghosts) g.age += dt;
  fight.ghosts = fight.ghosts.filter(g => g.age < 0.12);
  if (fight.lost) fight.wait += dt;
  moveMe(dt);
  scavenge();
  if (!fight.lost) direct(dt);
  for (const foe of [...fight.foes]) { moveFoe(foe, dt); dragArms(foe); }
  punchHit();
  jabHit();
  kickHit();
  swingHit();
  runShots(dt);
  runDecor(dt);
  runBodies(dt);
  runWounds(dt);
  runMode(dt);
  follow(easeTo(dt, CAM_EASE));
}
addEventListener('blur', () => { fight.away = true; });
addEventListener('focus', () => { fight.away = false; });
addEventListener('pointerdown', () => { fight.away = false; }, true);
