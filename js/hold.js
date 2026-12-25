// 붙들기: 끌어안기와 팔 꺾기, 붙든 채 때리기와 끝내기, 던지고 치우기

/* 끌어안기(맨손 E): 두 팔을 활짝 벌렸다가(open) 앞을 쓸며 끌어안습니다(hit). 잡힌 것이 없으면 빈 품을 당겼다가(pull) 풀려납니다(end).
   그려진 두 손과 팔이 머리나 파란 팔에 닿은 적이 잡힙니다. 여럿이 닿으면 팔이 파란 적이 먼저이고, 그다음은 두 팔 사이에서 보는 쪽에 가까운 적입니다. 두 팔 밖에 비켜선 그냥 적은 스쳐도 세지 않습니다.
   팔이 파랗지 않은 적은 몸을 홱 틀어 뿌리치고, 나는 뒤로 떠밀려 잠깐 굳습니다(RULES.shaken). 그동안 걷지도 때리지도 못합니다.
   당기던 공격은 뿌리친 뒤에도 그대로 나옵니다. 그래서 잡으려 드는 것으로 공격을 끊지는 못합니다. */
const HUG = { open: 0.08, hit: 0.19, pull: 0.29, end: 0.55, wide: 1, shut: 0.1, near: 108 };   // near는 파란 팔의 적을 끌어당기는 거리, wide와 shut은 두 손이 앞에서 벌어진 각도
const SHRUG = { time: 0.34, push: 36 };       // 뿌리치는 시간, 내가 떠밀리는 거리
const reachOf = me => { const hands = handsOf(me, chestOf(me)); return { [-1]: inBody(me, hands[-1]), 1: inBody(me, hands[1]) }; };   // 잡는 순간 두 손이 있던 자리. 다음 동작이 거기서 이어집니다
const hugAt = (side, p) => polar(chestOf(fight.me), fight.me.angle + side * mix(HUG.wide, HUG.shut, p), mix(64, 74, p));
function hugHands({ t, p, reach }) {
  const { me } = fight, chest = chestOf(me), k = (from, till, curve) => Ease[curve](span(t, from, till)), hands = {};
  for (const side of [-1, 1]) {
    const rest = guardAt(me, side, chest), held = beside(chest, me.angle, 38, side * -8);   // held는 빈 품을 안아 두 손이 엇갈린 자리
    hands[side] = blend(blend(blend(offBody(me, reach[side]), hugAt(side, p), k(0, HUG.open, 'quadOut')), held, k(HUG.hit, HUG.pull, 'cubicOut')), rest, k(HUG.pull, HUG.end, 'cubicInOut'));
  }
  return hands;
}
function hugTouches(p, foe) {                 // 끌어안는 길의 p에서 손이나 팔이 그 적에 닿는지
  const { me } = fight, chest = chestOf(me), head = foeHead(foe), r = HEAD_R * foe.size;
  return [-1, 1].some(side => {
    const at = hugAt(side, p), shoulder = polar(chest, me.angle + TAU / 4, side * 24), joint = elbow(shoulder, at, side);
    return dist(at, head) < FIST_R + r || Math.min(offLine(head, shoulder, joint), offLine(head, joint, at)) < ARM_R + r || foe.open > 0 && touchesArm(at, foe);
  });
}
const along = (from, till) => Array.from({ length: 17 }, (_, i) => mix(from, till, i / 16));
function hugHit(b) {
  if (b.foe && !b.done && fight.foes.includes(b.foe) && b.foe.open && !b.foe.down) {   // 노린 파란 팔은 끌어당겨 반드시 붙잡습니다(swayHit처럼)
    const { me } = fight, { foe } = b, gap = dist(me, foe) - HUG.near;
    foe.open = Math.max(foe.open, 0.1);
    me.angle = aimAt(me, foe);
    if (gap > 0) haul(foe, gap);
    if (b.t >= HUG.open && (gap <= 15 || (b.steps = (b.steps ?? 0) + 1) >= 14)) { if (b.p >= 1 || along(b.was, b.p).some(p => hugTouches(p, foe))) seize(foe); return; }
    if (b.t >= HUG.open) return;
  }
  if (b.t < HUG.open) return;
  const { me } = fight, off = f => Math.abs(bend(me.angle, aimAt(chestOf(me), foeHead(f))));
  const foe = fight.foes.filter(f => !f.down && !f.fly && (f.open || off(f) < HUG.wide) && along(b.was, 1).some(p => hugTouches(p, f))).sort((x, y) => !!y.open - !!x.open || off(x) - off(y))[0];
  if (foe && along(b.was, b.p).some(p => hugTouches(p, foe))) { foe.open ? seize(foe) : shrugOff(foe); return; }
  if (b.p >= 1) b.done = true;
}
function shrugOff(foe) {
  const { me } = fight, away = aimAt(foe, me);
  foe.shrug = SHRUG.time;
  if (!foe.act || foe.act.phase === 'back') Object.assign(foe, { act: null, swept: null, stun: 0, vx: 0, vy: 0 });
  sparkAt(polar(foe, away, 40), away, 6, COLOR.ink);
  sound.shrug();
  Object.assign(me, { stagger: { t: 0, reach: reachOf(me) }, blow: null, queued: false, vx: 0, vy: 0, push: polar(vec(0, 0), away, SHRUG.push) });
}
const shrugOf = foe => { const t = SHRUG.time - foe.shrug; return t < 0.08 ? Ease.quadOut(t / 0.08) : 1 - Ease.cubicInOut(span(t, 0.15, SHRUG.time)); };   // 적이 팔을 뿌리친 정도
function staggerOn(dt) {
  const { me } = fight, s = me.stagger;
  if ((s.t += dt) < RULES.shaken) return;
  Object.assign(me, { stagger: null, queued: false });
}
/* 방패(E로 파란 팔을 잡았을 때): 적을 붙잡아 돌려세우고 앞에 둡니다. 쥐고 있던 무기는 떨어뜨립니다. 내가 맨손이면 칼과 총을, 총을 쥐었으면 총을 빼앗아 쥡니다.
   붙잡고 있는 동안 무기를 든 적은 새로 공격하지 않습니다. 내가 맨손이면 주먹 쥔 적은 그대로 덤비고, 주먹은 막아 주지 않습니다(direct). 이미 뻗은 공격은 그려진 머리와 어깨에 닿으면 그 적이 대신 맞고, 옆과 뒤는 막지 못합니다.
   걸음과 도는 것이 느려집니다. 한 대라도 맞으면 놓칩니다. RULES.shield가 지나면 몸부림치다 나를 뿌리치고 빠져나가, 나는 떠밀려 잠깐 굳습니다(breakFree). 그 전에 끝내거나 던져야 합니다. 시체는 뿌리치지 않습니다.
   Q는 처형입니다. 맨손이면 목을 꺾고, 칼이면 가슴을 여러 번 찌르고, 총이면 머리를 쏘고, 빈 총이면 머리를 세 번 내리칩니다. 클릭은 칼이면 휘저어 앞의 적들을 물러나게 하고, 총이면 어깨 너머로 쏘고, 맨손이면 옆머리를 때립니다. 죽은 뒤에도 쥐고 있다가 Q로 치웁니다. 처형하는 동안에도 앞은 막히지만 발이 묶이고 무적은 아닙니다.
   다시 E를 누르면 보는 쪽으로 던집니다. 날아가는 길에 닿은 적은 모두 함께 넘어집니다. */
const handsFull = s => s.snap !== undefined || !!(s.spin || s.cast || s.trade);   // 붙든 채로 끝내거나 던지거나 치우거나 맞바꾸는 중인지. 그동안 누른 것은 쌓아 두지 않습니다
const SHIELD = { near: 58, pull: 0.16 };      // 나와 붙잡은 적의 거리, 끌어당기는 시간
const HURL = { far: 270, time: 0.36, end: 0.32, wide: 28 };   // 던져서 날아가는 거리와 시간, 내가 풀려나는 때, 날아가는 몸 굵기의 절반
const NECK = { wind: 0.17, crack: 0.23, end: 0.36 };   // 머리를 반대쪽으로 감는 때, 확 돌려 꺾는 때, 손을 놓는 때
function letDrop(foe, how, angle) {            // 끝낸 적을 놓고 손을 추스릅니다
  Object.assign(fight.me, { shield: null, hurl: { t: 0.1 } });
  foe.caught = false;
  drop(foe, how, angle);
}
const neckTurn = t => t < NECK.wind ? -0.55 * Ease.cubicInOut(t / NECK.wind) : mix(-0.55, 1.5, Ease.quadIn(Math.min(1, (t - NECK.wind) / (NECK.crack - NECK.wind))));   // 머리를 쥔 두 손이 돈 각도
/* 칼을 쥐었으면 목을 꺾는 대신, 팔을 앞으로 둘러 가슴을 거꾸로 세 번 찌르고 놓아줍니다. 마지막은 깊이 박아 잠깐 멈춥니다. */
const SHANK = { start: 0.08, each: 0.17, sides: [10, 0, 14], rest: 0.12 };   // 칼을 드는 시간, 한 번에 걸리는 시간, 찌르는 자리(옆으로), 마지막에 박고 있는 시간
const SHANK_HIT = 0.45, SHANK_END = SHANK.start + SHANK.each * SHANK.sides.length + SHANK.rest;   // 한 번 중에 칼이 닿는 때
function shankPose(t) {                       // 칼 쥔 손의 자리와 칼의 방향. deep은 박힌 정도(0~1)
  const { me } = fight, { foe } = me.shield, n = SHANK.sides.length, k = Math.max(0, t - SHANK.start) / SHANK.each, i = Math.min(n - 1, Math.floor(k)), q = k - i;
  const deep = t < SHANK.start ? 0 : q < SHANK_HIT ? Ease.quadIn(q / SHANK_HIT) : i === n - 1 ? 1 : 1 - Ease.cubicOut((q - SHANK_HIT) / (1 - SHANK_HIT));
  const aside = mix(SHANK.sides[i] + 20, SHANK.sides[i], deep), way = foe.angle + Math.PI + mix(0.7, 0.3, deep);
  return { at: beside(foe, foe.angle, mix(70, 38, deep), aside), angle: way, deep };
}
function shank(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt), n = SHANK.sides.length;
  foe.lean = polar(vec(0, 0), foe.angle, 1 + 7 * shankPose(now).deep);   // 찔릴 때마다 칼 쪽으로 움찔 굽힙니다
  for (let i = 0; i < n; i++) {
    const when = SHANK.start + (i + SHANK_HIT) * SHANK.each;
    if (before >= when || now < when) continue;
    foe.flash = 0.08;
    i === n - 1 ? sound.gut() : sound.stab();
    splashAt(beside(foe, foe.angle, 26, SHANK.sides[i]), foe.angle + (Math.random() - 0.5) * 0.8, i === n - 1 ? 12 : 6);
  }
  if (now < SHANK_END) return;
  sound.pull();
  letDrop(foe, 'stab', foe.angle + Math.PI);
}
const HEADSHOT = { raise: 0.2, fire: 0.3, end: 0.5 };   // 총구를 관자놀이에 대는 때, 쏘는 때, 손을 놓는 때
function headshot(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt), way = foe.angle - TAU / 4;   // way는 총알이 나가는 쪽
  if (before < HEADSHOT.fire && now >= HEADSHOT.fire) {
    const head = foeHead(foe);
    spendShot();
    me.queued = false;
    foe.flash = 0.12;
    sound.shot();
    splashAt(head, way, 18);
    splashAt(head, way + Math.PI, 3);
  }
  if (now >= HEADSHOT.fire) foe.lean = polar(vec(0, 0), way, 12 * Ease.cubicOut(Math.min(1, (now - HEADSHOT.fire) / 0.08)));
  if (now < HEADSHOT.end) return;
  letDrop(foe, 'shot', way);
}
/* 일본도로 꿰뚫기: 칼을 옆구리로 당겼다가, 붙잡은 적의 등에서 가슴까지 한 번에 찔러 넣고, 멈췄다가 뽑습니다 */
const RUN = { back: 0.17, thrust: 0.24, hold: 0.5, end: 0.64 };
function runPose(t) {                         // 칼 쥔 손의 자리와 칼의 방향
  const { foe } = fight.me.shield, a = Ease.cubicInOut(clamp(t / RUN.back, 0, 1)), b = Ease.quadIn(span(t, RUN.back, RUN.thrust)), c = Ease.cubicOut(span(t, RUN.hold, RUN.end)), deep = b * (1 - c);
  return { at: beside(foe, foe.angle, mix(mix(-10, -72, a), -20, deep), mix(34, 7, deep)), angle: foe.angle - mix(0.32, 0.03, deep) };
}
function runThrough(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt);
  if (before < RUN.thrust && now >= RUN.thrust) {
    foe.flash = 0.12;
    sound.gut();
    splashAt(polar(foe, foe.angle, 24), foe.angle, 18);   // 가슴을 뚫고 나온 앞쪽으로 튑니다
  }
  if (now >= RUN.thrust) foe.lean = polar(vec(0, 0), foe.angle, 9);
  if (before < RUN.hold && now >= RUN.hold) { wear(); sound.pull(); splashAt(polar(foe, foe.angle, -10), foe.angle + (Math.random() - 0.5), 7); }
  if (now < RUN.end) return;
  letDrop(foe, 'stab', foe.angle + Math.PI);
}
/* 빈 총이나 몽둥이로 내리치기: 총을 번쩍 들어 손잡이 모서리로(몽둥이는 옆 뒤에서 굵은 끝으로) 머리를 세 번 찍습니다. 마지막은 더 크게 휘두릅니다 */
const PUMMEL = { start: 0.08, each: 0.21, hit: 0.5, times: 3, rest: 0.08 };   // hit은 한 번 중에 닿는 때(비율)
function pummelPose(t) {                      // 총 쥔 손의 자리와 총의 방향
  const { me } = fight, { foe } = me.shield, n = PUMMEL.times, k = Math.max(0, t - PUMMEL.start) / PUMMEL.each, i = Math.min(n - 1, Math.floor(k)), q = Math.min(1, k - i), big = i === n - 1 ? 1.25 : 1;
  const near = t < PUMMEL.start ? 0 : q < PUMMEL.hit ? Ease.cubicIn(q / PUMMEL.hit) : i === n - 1 ? 1 : 1 - Ease.cubicOut((q - PUMMEL.hit) / (1 - PUMMEL.hit));
  if (me.tool === 'bat') { const side = foe.angle + mix(2.2, 1.95, near); return { at: polar(foeHead(foe), side, mix(58, 62, near)), angle: side + Math.PI + mix(1.25 * big, 0.25, near), near }; }
  const side = foe.angle + mix(2.1, 1.25, near), way = side + Math.PI;   // 뒤쪽 위에서 머리 옆으로 내려옵니다
  return { at: polar(foeHead(foe), side, mix(68 * big, 33, near)), angle: way - TAU / 4 + mix(1 * big, -0.35, near), near };   // 옆에서 본 총은 손잡이가 90도 아래로 뻗어 있어, 그만큼 돌려 손잡이 모서리가 머리를 향합니다
}
function pummel(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt), n = PUMMEL.times, way = foe.angle - TAU / 4;
  let jolt = 0;
  for (let i = 0; i < n; i++) {
    const when = PUMMEL.start + (i + PUMMEL.hit) * PUMMEL.each, since = now - when;
    if (since >= 0) jolt = (6 + i * 4) * (i === n - 1 ? 1 : Math.max(0.3, 1 - since / 0.14));   // 맞을 때마다 고개가 더 꺾입니다
    if (before >= when || since < 0) continue;
    foe.flash = 0.09;
    me.tool === 'bat' ? sound.bonk(1.1 - i * 0.12) : sound.whip();
    sparkAt(foeHead(foe), way, 6 + i * 3, COLOR.ink);
    splashAt(foeHead(foe), way, 4 + i * 4);
    if (i === n - 1) wear();
  }
  foe.lean = polar(vec(0, 0), way, jolt);
  if (now < PUMMEL.start + PUMMEL.each * n + PUMMEL.rest) return;
  letDrop(foe);
}
/* 휘젓기: 붙잡은 적 너머로 칼이나 몽둥이를 좌우로 크게 휘두릅니다. 다치게 하지는 않지만, 앞쪽 가까이 있는 적은 하던 공격을 멈추고 겁을 먹어 물러납니다. */
const WAVE = { end: 0.52, again: 0.4, far: 270, wide: 1.5, fear: 1.1, back: 170 };   // 다시 휘두를 수 있는 때, 겁먹는 거리와 양쪽 각도, 물러나는 시간과 빠르기
const wavePose = ({ t, dir }) => {             // 두 번 오가며 휘두르고 제자리로 옵니다
  const { foe } = fight.me.shield;
  const k = clamp(t / WAVE.end, 0, 1), turn = foe.angle + dir * 1.05 * Math.sin(k * TAU) * (k < 0.9 ? 1 : (1 - k) / 0.1), far = mix(34, 62, Math.sin(Math.PI * Math.min(1, k * 1.05)));
  return { at: polar(foe, turn, far), angle: turn - dir * 0.35 * Math.cos(k * TAU) };
};
function waveOn(dt) {
  const { me } = fight, { wave } = me.shield, before = wave.t;
  wave.t += dt;
  if (!before || before < WAVE.end * 0.45 && wave.t >= WAVE.end * 0.45) me.tool === 'katana' ? sound.slash() : sound.swing();
  if (!before) scare(me.angle, WAVE.far);
  if (wave.t >= WAVE.end) me.shield.wave = null;
}
const fear = () => WAVE.fear * (0.8 + Math.random() * 0.4);
function scare(way, far) {                    // 그쪽의 적들이 하던 공격을 거두고 겁먹어 물러납니다
  const { me } = fight;
  for (const o of fight.foes) {
    if (o.caught || o.stun || o.act?.phase === 'out' || dist(me, o) > far || Math.abs(bend(way, aimAt(me, o))) > WAVE.wide) continue;   // 이미 뻗은 공격은 멈추지 않습니다
    Object.assign(o, { scared: fear(), ...HALT, still: false, rest: 0.2 + Math.random() * 0.5 });
  }
}
function backOff(foe, dt, to) {               // 나를 보면서 뒷걸음칩니다
  const k = easeTo(dt, 9);
  foe.angle = turnTo(foe.angle, to, easeTo(dt, 8));
  foe.vx = mix(foe.vx, -Math.cos(to) * WAVE.back, k);
  foe.vy = mix(foe.vy, -Math.sin(to) * WAVE.back, k);
  foe.x += foe.vx * dt;
  foe.y += foe.vy * dt;
}
function snapNeck(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, turn = neckTurn(s.snap += dt);
  foe.lean = beside(vec(0, 0), foe.angle, 1, turn * 5);   // 머리가 꺾이는 쪽으로 딸려 갑니다
  if (before < NECK.crack && s.snap >= NECK.crack) {
    foe.flash = 0.12;
    sound.crack();
    for (const side of [-1, 1]) sparkAt(foeHead(foe), foe.angle + side * TAU / 4, 4, COLOR.ink);
  }
  if (s.snap < NECK.end) return;
  letDrop(foe);   // 손을 놓고 추스릅니다
}
/* 팔 꺾기(Q): 적의 파란 팔을 한 손만 뻗어 잡고, 손목을 바깥으로 비틀어 붙듭니다(lock). 적은 휘두른 기세 그대로 내 앞 비스듬한 쪽으로 쏠린 채 옴짝달싹 못하고, 비틀린 팔을 부들부들 떨며 끌려옵니다. 오른팔을 휘둘렀으면 그 팔이 지나가던 내 왼쪽 앞으로 쏠리고, 비틀린 팔은 내 옆구리께까지 뻗어 있습니다. 적은 꺾인 손에 무기를 그대로 쥐고 있고, F로 내 것과 맞바꿉니다(trade). 무기를 쥐었으면 빈손으로 붙들고, 칼 쥔 손으로 비튼 팔을 잡아야 하면 칼을 다른 손으로 옮겨 쥡니다(wield).
   다시 Q를 누르면 붙든 채로 세게 한 방 먹여 끝냅니다. 남은 주먹을 뒤로 뺐다가(wind), 붙든 팔을 확 잡아당기며 끌려오는 얼굴에 쾅 꽂습니다(hit). 내 머리는 뒤에 두고 주먹만 나갑니다. 닿는 순간 손을 놓아 적은 그 자리에서 뒤로 벌렁 뻗습니다. 붙든 동안 한 대라도 맞으면 놓칩니다. E는 휘돌려 던지기입니다(whirlOn). */
const SLUG = { wind: 0.17, hit: 0.25, back: [-20, 46], yank: 0.1, pull: 24, through: 26, fling: 50 };   // back은 뒤로 뺀 주먹의 자리(앞, 옆), yank는 당기기 시작하는 때, pull은 적이 끌려오는 거리, through는 닿은 뒤에 더 뻗는 거리, fling은 넘어가며 밀리는 빠르기
const slugOut = (snap = 0) => Ease.quadIn(span(snap, SLUG.wind, SLUG.hit));   // 0은 뒤로 뺀 것, 1은 닿은 것
const yankOf = (snap = 0) => Ease.cubicInOut(span(snap, SLUG.yank, SLUG.hit));   // 팔을 당긴 정도
const slugSlant = ({ snap, edge, lock: { side } }) => { const { me } = fight; return turnTo(turnTo(me.angle + edge, me.angle + side * 1.5, Ease.cubicOut(Math.min(1, snap / (SLUG.wind * 0.8)))), me.angle - side * OWN.bat.aim, slugOut(snap)); };   // 마무리하는 몽둥이의 방향. 바깥으로 젖혔다가 머리 옆으로 돌려 칩니다
function slugFist({ snap, fist, foe, lock: { side } }) {   // 마무리하는 주먹의 자리
  const { me } = fight, chest = chestOf(me), head = foeHead(foe), back = beside(chest, me.angle, SLUG.back[0], side * SLUG.back[1]), goal = me.tool === 'bat' ? ownSpot(side, 'bat') : polar(head, aimAt(head, chest), HEAD_R + FIST_R * 0.5);
  return blend(blend(offBody(me, fist[side]), back, Ease.cubicOut(Math.min(1, snap / (SLUG.wind * 0.8)))), goal, slugOut(snap));
}
/* 칼을 쥐고 붙들었으면 주먹 대신 목을 찢습니다. 칼을 옆으로 뺐다가(cock), 붙든 팔을 확 당기며 끌려오는 목 옆에 푹 꽂고(stab), 자루가 닿을 때까지 꾸욱 밀어 넣은 다음, 바깥쪽으로 팍 찢어 냅니다(rip). 고개가 뒤로 젖혀진 채 피를 뿜다가(end) 무릎부터 무너집니다. */
const SLIT = { cock: 0.12, stab: 0.21, rip: 0.5, out: 0.57, end: 0.82, near: 46, deep: 21, from: 0.8, pull: 30, ooze: [0.3, 0.4], spurt: [0.56, 0.64, 0.73], open: 1.2 };   // 내 머리는 맞는 자리라, 처음부터 끝까지 움직이지 않고 두 팔만 씁니다
// out은 다 찢은 때, near와 deep은 막 꽂았을 때와 끝까지 밀어 넣었을 때 머리 가운데에서 손까지의 거리, from은 찔러 들어가는 각도, pull은 끌어당기는 거리, ooze와 spurt는 피가 새고 솟는 때
const SLIT_LONG = { ...SLIT, near: 92, deep: 42, pull: 6, open: 0.3 };   // 일본도: 날이 긴 만큼 떨어져서 찌르고, 목을 꿰뚫은 뒤 짧게 찢습니다. open은 찢고 난 칼이 벌어지는 각도
const slitBy = () => fight.me.shield?.long ? SLIT_LONG : SLIT;
const throatOf = foe => { const head = foeHead(foe); return polar(head, aimAt(head, chestOf(fight.me)), HEAD_R * 0.75); };
const sunkOf = snap => Ease.cubicInOut(span(snap, SLIT.stab, SLIT.rip - 0.06));   // 밀어 넣은 정도
function slitPose({ snap, fist, edge, foe, lock: { side } }) {   // 칼 쥔 손의 자리와 칼의 방향
  const { me } = fight, cock = Ease.cubicOut(Math.min(1, snap / SLIT.cock)), stab = Ease.quadIn(span(snap, SLIT.cock, SLIT.stab)), rip = Ease.expoOut(span(snap, SLIT.rip, SLIT.out));
  const way = me.angle - side * SLIT.from, back = polar(polar(chestOf(me), me.angle, -4), me.angle + side * TAU / 4, 50), stuck = polar(foeHead(foe), way, -mix(slitBy().near, slitBy().deep, sunkOf(snap))), torn = polar(chestOf(me), me.angle + side * 1.35, 60);
  return { at: blend(blend(blend(offBody(me, fist[side]), back, cock), stuck, stab), torn, rip), angle: turnTo(turnTo(me.angle + edge, way, cock), me.angle + side * slitBy().open, rip) };
}
const edgeNow = () => { const { me } = fight, { jab } = me.shield; return (jab && melee() ? jabPose(jab).angle : me.tool === 'bat' && me.shield.how === slugOn ? slugSlant(me.shield) : restSlant()) - me.angle; };   // 지금 칼이나 몽둥이의 방향(몸에서 보아). 다음 동작이 거기서 이어집니다
function slitOn(dt) {
  const { me } = fight, s = me.shield, { foe } = s, { side } = s.lock, before = s.snap, now = (s.snap += dt), across = me.angle + side * TAU / 4;
  const at = when => before < when && now >= when;
  if (!before) sound.drag();
  const torn = Ease.cubicOut(clamp((now - SLIT.rip) / 0.12, 0, 1)), low = lockLean(s), back = beside(vec(0, 0), foe.angle, 6 + Math.sin(now * 70) * 1.5 * torn, -side * 7);
  if (now >= SLIT.stab && now < SLIT.rip) { const push = polar(vec(0, 0), me.angle - side * SLIT.from, 3 * sunkOf(now)); low.x += push.x + Math.sin(now * 95) * 1.3; low.y += push.y; }   // 밀어 넣는 쪽으로 밀리며 떱니다
  foe.lean = blend(low, back, torn);          // 찢긴 뒤에는 고개가 뒤로 젖혀집니다
  if (at(SLIT.cock)) sound.heave();
  if (at(SLIT.stab)) {
    foe.flash = 0.1;
    sound.gut();
    splashAt(throatOf(foe), across, 7);
  }
  for (const when of SLIT.ooze) if (at(when)) { splashAt(throatOf(foe), across + (Math.random() - 0.5), 4); }
  if (at(SLIT.rip)) {
    foe.flash = 0.12;
    sound.cut();
    sound.rip();
    wear();
    splashAt(throatOf(foe), across, 38);
    splashAt(throatOf(foe), foe.angle, 10);
  }
  for (const when of SLIT.spurt) if (at(when)) splashAt(throatOf(foe), foe.angle + (Math.random() - 0.5) * 0.9, 9);
  if (now < SLIT.end) return;
  const { at: hand, angle } = slitPose(s);
  Object.assign(me, { shield: null, hurl: { t: 0, loose: -side, edge: angle - me.angle, from: { [side]: inBody(me, hand), [-side]: s.grip } } });
  foe.caught = false;
  drop(foe, 'stab', foe.angle + Math.PI);
}
/* 무기 맞바꾸기(F): 팔을 꺾어 붙든 적은 꺾인 손에 무기를 그대로 쥐고 있습니다. F를 누르면 남은 손이 그 손까지 가서, 내 무기를 쥐여 주고 적의 무기를 가져옵니다. 맨손이면 뺏기만 합니다.
   산 채로 놓아주면 쥐고 있는 무기로 다시 덤비고, 쓰러지면 옆에 떨어뜨립니다. 빈 총을 떠맡은 적은 풀려나자마자 버립니다(dud). */
const TRADE = { take: 0.12, end: 0.3, give: 0.1 };   // 손이 닿아 무기가 바뀌는 때, 다시 겨누는 때, 넘겨준 무기가 적의 손에 자리 잡는 시간
const heldSlant = s => turnTo(s.lock.slant, s.foe.angle + s.lock.side * 1.9, Ease.cubicOut(Math.min(1, s.t / SHIELD.pull)));   // 꺾인 손에 쥔 무기는 우리 둘의 바깥쪽을 봅니다
const tradable = ({ lock, foe }) => !!lock && armed(foe) && worth(foe.def.tool, foe.rounds);
function trade() {
  const { me } = fight, s = me.shield;
  if (!tradable(s) || handsFull(s) || s.t < SHIELD.pull) return;
  if (s.jab) { s.jab.trade = true; return; }   // 뻗은 손이 돌아오면 바꿉니다
  me.queued = false;
  s.trade = { t: 0, mine: null };
  sound.slip();
}
function tradeOn(dt) {
  const { me } = fight, s = me.shield, { foe, trade: w } = s;
  w.t += dt;
  if (!w.mine && w.t >= TRADE.take) {
    const { tool, rounds } = me, { def } = foe, left = foe.rounds ?? 0;
    w.mine = { tool, angle: restSlant() };
    if (tool) Object.assign(foe, { type: TYPE_OF[tool], def: spent(me) ? STUB : FOES[TYPE_OF[tool]], rounds: counted(tool) ? rounds : undefined, clip: tool === 'pistol' ? Math.min(FOES.gun.clip, rounds) : undefined, reload: 0, level: 0 });
    else Object.assign(foe, bared(foe));
    foe.dud = tool === 'pistol' && !loaded();
    Object.assign(me, { tool: def.tool, rounds: left, shot: null, raise: null });
    Object.assign(s, { aim: undefined, close: 0, low: undefined });
    sound.wrest();
    me.tool === 'pistol' ? sound.draw() : sound.click();
  }
  if (w.t >= TRADE.end) s.trade = null;
}
function tradePose(s) {                       // 맞바꾸는 내 손(at)과 무기의 방향, 넘겨준 무기의 자리(given)
  const { me } = fight, { lock, trade: { t, mine } } = s, chest = chestOf(me), wrist = lockHand(s), near = polar(chest, aimAt(chest, wrist), Math.min(56, dist(chest, wrist)));   // 팔은 너무 길게 뻗지 않습니다
  const rest = me.tool === 'pistol' ? lockGun().at : polar(chest, me.angle + lock.side * TAU / 4, 36), slant = me.tool ? restSlant() : 0;
  if (!mine) { const k = Ease.cubicOut(t / TRADE.take); return { at: blend(rest, near, k), knife: blend(rest, near, k), angle: slant }; }
  const q = Ease.cubicInOut(span(t, TRADE.take, TRADE.end)), p = Math.min(1, (t - TRADE.take) / TRADE.give);
  return { at: blend(near, rest, q), knife: blend(wrist, rest, q), angle: turnTo(heldSlant(s), slant, q), given: mine.tool && { at: blend(near, wrist, p), angle: turnTo(mine.angle, heldSlant(s), p) } };
}
const shed = foe => { if (foe.dud && foe.def.tool === 'pistol') disarm(foe); foe.dud = false; };
/* 팔을 꺾어 붙든 채 돌기: 방패보다 천천히(LOCK_TURN, 방패는 10) 마우스 쪽으로 돕니다. 다 끌어당겼고 때리거나 맞바꾸거나 끝내는 중이 아닐 때만입니다.
   붙든 적이 마우스 쪽을 가리면 클릭이 늘 그 적에게 가므로, 붙든 적이 마우스 쪽 바로 옆(OWN.wide 밖)에 올 때까지만 돕니다. 붙든 적을 가리키면 돌지 않습니다. */
const LOCK_TURN = 3, LOCK_EDGE = 0.15;        // LOCK_EDGE는 붙든 적을 때리는 쪽(OWN.wide) 밖으로 더 남겨 두는 각도
function lockTurn(dt) {
  const { me } = fight, s = me.shield;
  if (s.t < SHIELD.pull || s.snap !== undefined || s.jab || s.trade || s.sock || s.spin || s.cast) return;
  const off = bend(aimAt(me, foeHead(s.foe)), mouseAngle()), edge = s.foe.dead ? 0 : OWN.wide + LOCK_EDGE;
  if (Math.abs(off) > edge) me.angle = turnTo(me.angle, me.angle + off - Math.sign(off) * edge, easeTo(dt, LOCK_TURN));
}
const LOCKED = [111, 24];                     // 손목을 비틀어 붙든 적의 자리(내 팔이 쭉 펴질 만큼 앞으로, 팔이 지나가던 쪽 옆으로)
const lockOf = foe => { const s = fight.me.shield; return s?.lock && s.foe === foe ? s : null; };
function lockHand({ foe, lock, t, snap = 0 }) {   // 비틀린 손의 자리. 부들부들 떨다가, 끝낼 때 내 옆구리 쪽으로 확 당겨집니다
  const { side, from } = lock, chest = chestOf(foe), a = yankOf(snap), shake = foe.dead ? 0 : 1.6 * (1 - a);
  const at = beside(chest, foe.angle, mix(40, 54, a) + Math.sin(t * 61) * shake, side * mix(28, 36, a) + Math.sin(t * 49) * shake);
  return blend(from, at, Ease.cubicOut(Math.min(1, t / SHIELD.pull)));
}
function lockLean({ foe, lock, t, snap = 0 }, struggle = 0) {   // 휘두른 쪽으로 확 고꾸라질 듯 쏠렸다가(surge), 잡힌 팔에 걸려 숙인 채 멈춥니다
  const a = slugOut(snap), surge = 12 * Math.sin(Math.PI * clamp((t - 0.06) / 0.26, 0, 1)), shake = foe.dead ? 0 : Math.sin(t * 53) * (1.8 + 4 * struggle) * (1 - a);
  return beside(vec(0, 0), foe.angle, 26 + surge, lock.side * -4 + shake);
}
/* 붙든 채 때리기(클릭): 팔을 꺾어 붙든 동안 내 몸은 마우스 쪽으로 천천히 돌고(lockTurn), 남은 손으로 마우스 쪽을 때립니다.
   앞은 곧게 지르고(JAB.wide보다 좁은 쪽), 옆과 뒤는 남은 손 쪽으로 팔을 크게 돌려 붕 휘두릅니다. 붙든 손 쪽 옆은 팔이 돌아갈 수 없어 가슴 앞을 가로질러 곧게 지릅니다.
   그려진 주먹이 처음 닿은 머리에서 멈추고 한 대만큼 깎는 것은 잽과 같지만, 휘두른 주먹은 몸을 실어 더 멀리 닿고, 뻗던 공격까지 끊고 그 자리에 넘어뜨려서, 그 틈에 붙든 적을 끝낼 수 있습니다.
   칼을 쥐었으면 어느 쪽이든 곧게 찌릅니다. 처음 닿은 한 명만 맞고, 단검은 두 번, 일본도는 한 번에 쓰러뜨립니다. 겁을 주는 휘젓기는 방패(E)만의 것입니다.
   몽둥이를 쥐었으면 한 손으로 마우스 쪽을 후려쳐, 닿은 적을 모두 밀쳐 냅니다. 붙든 손 쪽으로는 가슴 앞을 가로질러 곧게 밀어 칩니다.
   마우스가 붙든 적 쪽이면(OWN.wide) 그 적을 때리거나 찌릅니다(own). 이때 내 머리는 움직이지 않습니다. 죽은 뒤에도 시체를 쥐고 있다가 Q로 옆에 치우거나 E로 던집니다(killHeld). */
const OWN = { wide: 0.45, dagger: { hit: 0.14, end: 0.5, deep: 27, from: 0.5 }, katana: { hit: 0.26, end: 0.64, deep: 58, from: 0.8 }, bat: { hit: 0.2, end: 0.56, deep: 62, from: 0.9, aim: 0.62 }, jolt: 0.22 };   // 붙든 적을 찌를 때: 다 꽂는 때, 거두는 때, 머리 가운데에서 손까지의 거리, 바깥에서 비스듬히 들어가는 각도. aim은 몽둥이가 머리 옆에 닿는 방향, jolt는 맞고 움찔하는 시간
const JAB = { hit: 0.09, end: 0.38, reach: 70, wide: 1.2, most: 4.1, swing: { hit: 0.17, end: 0.5, reach: 88 }, blade: 58, bat: 48 };   // most는 팔을 돌릴 수 있는 가장 큰 각도, blade는 칼을 쥐었을 때 손이 나가는 거리
function towards(side) {                      // 때릴 쪽(마우스, 없으면 가까운 적)과, 남은 손 쪽으로 돌아간 각도(round)
  const { me } = fight, foe = nearest();
  const { foe: mine } = me.shield, hold = aimAt(me, foeHead(mine)), seen = aiming();
  const way = seen ? mouseAngle() : foe && (mine.dead || dist(me, foe) < 170) ? aimAt(me, foe) : hold;   // 손가락으로 할 때는 가까이 온 적이 없으면 붙든 적을 때립니다
  return { own: !mine.dead && Math.abs(bend(hold, way)) < OWN.wide, way, round: ((side * (way - me.angle)) % TAU + TAU) % TAU };
}
function jab() {
  const { me } = fight, s = me.shield, { side } = s.lock;
  if (s.jab) { s.jab.again = true; return; }
  const { way, round, own } = towards(side);
  s.jab = { t: 0, p: 0, far: 1, way, round, side, own, swing: !own && !edged() && (me.tool === 'bat' || round > JAB.wide) && round < JAB.most, hit: [], done: false, again: false, tool: broken() ? 'dagger' : me.tool };   // tool은 찌르는 법. 부러진 일본도는 단검처럼 찌릅니다
  s.jab.at = jabFist(s.jab, 0);
  me.tool === 'katana' ? sound.slash() : edged() ? sound.swing() : s.jab.swing || me.tool === 'bat' ? sound.heave() : sound.punch();
}
const jabTime = j => j.own && OWN[j.tool] || (j.swing ? JAB.swing : JAB);
const jabOut = j => { const { hit, end } = jabTime(j); return j.done ? j.far * (1 - Ease.cubicInOut(span(j.t, hit, end))) : j.p; };
function jabFist({ side, way, round, swing, own, goal, tool }, p) {   // 주먹의 자리. 그림과 판정이 함께 씁니다
  const { me } = fight, chest = chestOf(me), start = me.angle + side * TAU / 4;
  if (own) return blend(polar(chest, start, 36), goal ?? ownSpot(side, tool), p);
  return swing ? polar(chest, start + side * (round - TAU / 4) * p, mix(36, tool === 'bat' ? JAB.bat : JAB.swing.reach, Ease.quadOut(p))) : blend(polar(chest, start, 36), polar(chest, way, melee() ? JAB.blade : JAB.reach), p);
}
function ownSpot(side, tool) {                      // 붙든 적을 때리는 손이 닿는 자리. 주먹은 얼굴 앞에서 멈추고, 칼은 바깥쪽에서 비스듬히 꽂힙니다
  const { me } = fight, head = foeHead(me.shield.foe), blade = OWN[tool];
  return blade ? polar(head, me.angle - side * blade.from, -blade.deep) : polar(head, aimAt(head, chestOf(me)), HEAD_R + FIST_R * 0.5);
}
function jabPose(j, p = jabOut(j)) {          // 붙든 채 칼로 찌르거나 몽둥이로 치는 손과 무기의 방향
  const { me } = fight, { side, way, own, round, swing } = j;
  if (j.tool === 'bat') {                     // 몽둥이는 때릴 쪽의 반대로 젖혔다가(SWAT.cock) 휘둘러 지나갑니다
    if (own) return { at: jabFist(j, p), angle: turnTo(restSlant(), me.angle - side * OWN.bat.aim, p) };
    if (!swing) return { at: jabFist(j, p), angle: turnTo(restSlant(), way, Math.min(1, p * 1.7)) };
    const to = round < TAU / 4 ? -1 : 1, rest = side * bend(me.angle, restSlant()), cock = to < 0 ? Math.max(rest, round + SWAT.wide) : Math.min(rest, round - SWAT.wide);
    return { at: jabFist(j, p), angle: me.angle + side * (p < SWAT.cock ? mix(rest, cock, p / SWAT.cock) : mix(cock, round + to * SWAT.past, (p - SWAT.cock) / (1 - SWAT.cock))) };
  }
  return { at: jabFist(j, p), angle: turnTo(restSlant(), own ? me.angle - side * OWN[j.tool].from : way, Math.min(1, p * 1.7)) };
}
const jabTrail = j => { const { hit } = jabTime(j); return jabPose(j, Math.min(j.far, (j.swing ? Ease.cubicInOut : Ease.cubicOut)(clamp(j.t / hit, 0, 1)))); };   // 지나온 길을 그릴 때 씁니다
function jabOn(dt) {
  const s = fight.me.shield, j = s.jab, { hit, end } = jabTime(j);
  if ((s.snap !== undefined || s.spin || s.cast) && !j.done) Object.assign(j, { done: true, far: j.p, t: hit, again: false });   // 마무리를 시작하면 거둡니다
  j.t += dt;
  if (!j.done) j.p = (j.swing ? Ease.cubicInOut : Ease.cubicOut)(Math.min(1, j.t / hit));
  if (j.t < end || !j.done) return;
  s.jab = null;
  dropStub();
  if (j.trade) { trade(); return; }
  if (j.again && s.snap === undefined && !s.spin && !s.cast) jab();
}
const SWAT = { cock: 0.25, wide: 1.2, past: 0.4 };   // 한 손 몽둥이: 다 젖히는 때, 때릴 쪽에서 젖히는 각도, 지나쳐 가는 각도
function jabHit() {                           // 모두 움직인 뒤에, 주먹이 지나온 길을 잘게 나누어 봅니다
  const j = fight.me.shield?.jab, n = 12, tool = edged() && fight.me.tool, touches = (p, f) => { const { at, angle } = jabPose(j, p); return touchesTool(foeHead(f), tool === 'katana' ? edgeId() : 'blade', at, angle, HELD_SCALE); };
  if (!j || j.done) return;
  if (j.own) { if (j.p >= 1) { j.goal = ownSpot(j.side, j.tool); j.done = true; hitHeld(); } return; }
  const before = j.was ?? 0;
  if (j.tool === 'bat') {                     // 몽둥이는 닿은 적을 모두 밀쳐 냅니다
    for (let i = 1; i <= n; i++) {
      const p = mix(before, j.p, i / n), { at, angle } = jabPose(j, p);
      if (p < SWAT.cock) continue;
      for (const foe of [...fight.foes]) if (!splintered() && !inHands(foe) && !j.hit.includes(foe) && touchesTool(foeHead(foe), 'bat', at, angle, HELD_SCALE)) { j.hit.push(foe); clout(foe, j.swing ? angle + j.side * (j.round < TAU / 4 ? -1 : 1) * TAU / 4 : j.way, SWING.bat); wear(); }
    }
    j.was = j.p;
    if (j.p >= 1) j.done = true;
    return;
  }
  for (let i = 1; i <= n; i++) {
    const p = mix(before, j.p, i / n), at = jabFist(j, p), foe = fight.foes.find(f => !f.caught && (tool ? touches(p, f) : dist(at, foeHead(f)) < FIST_R + HEAD_R * f.size));
    if (!foe || tool && (j.struck || p < 0.55)) continue;   // 칼은 닿아도 멈추지 않고 끝까지 나갑니다. 찌르기는 어느 만큼 뻗은 뒤부터 맞습니다
    const angle = j.swing ? j.way + j.side * 0.6 : j.way;   // 휘두른 주먹에 맞으면 도는 쪽으로 밀립니다
    if (tool) j.struck = true;
    else Object.assign(j, { done: true, far: p, t: Math.max(j.t, jabTime(j).hit) });
    foe.open = 0;
    if (tool === 'katana') { slay(foe, angle); continue; }   // 칼로는 한 번에 한 명만 벱니다
    if (tool) { if (foe.hp > cutOf(foe)) gash(foe, angle, SWING.slice.push); else { sound.gut(); splashAt(foeHead(foe), angle, 14); drop(foe, 'shot', aimAt(fight.me, foe)); } continue; }
    land(foe, angle);
    const left = fight.foes.includes(foe);
    if (j.swing) {
      sound.counter();
      sparkAt(foeHead(foe), angle, 9, COLOR.ink);
      if (left) { Object.assign(foe, { stun: Math.max(KICK.stun, foe.def.daze), ...HALT, still: false, vx: 0, vy: 0 }); topple(foe, angle); }
    }
    return;
  }
  j.was = j.p;
  if (j.p >= 1) j.done = true;
}
/* 총을 쥐고 붙들기: 한 손으로 팔을 꺾어 붙든 채, 다른 손의 총으로 마우스 쪽 어디든 쏩니다. 붙든 적 쪽이면 머리에 대고 쏩니다(close). 빈 총은 내려 쥐었다가 주먹처럼 내리칩니다(low).
   다시 Q를 누르면 바깥쪽에서 관자놀이에 총구를 대고 쏴서 끝냅니다(pressOn). 빈 총이면 세게 내리칩니다. */
const LOCK_GUN = { arm: 70, near: 56, gap: 4 };   // 곧게 뻗은 팔의 어깨에서 손까지의 길이, 붙든 적의 머리에 댈 때의 길이, 그 머리와 총구 사이
const gunShoulder = side => polar(chestOf(fight.me), fight.me.angle + TAU / 4, side * 24);
function armOut(side, aim) {                  // 팔을 곧게 뻗은 손의 자리. 겨눈 줄은 가슴을 지나므로, 그 줄 위에서 어깨까지가 팔 길이인 곳입니다
  const chest = chestOf(fight.me), way = side * 24 * Math.sin(aim - fight.me.angle);
  return polar(chest, aim, way + Math.sqrt(LOCK_GUN.arm ** 2 - 24 ** 2 + way ** 2));
}
function armTo(side, head, room) {            // 총구를 머리에 대되 팔은 곧게 뻗은 손의 자리. 가까워서 그대로는 팔이 굽으므로, 바깥쪽으로 뻗어 비스듬히 댑니다
  const shoulder = gunShoulder(side), far = dist(shoulder, head), { near } = LOCK_GUN;
  const bow = Math.acos(clamp((near ** 2 + far ** 2 - room ** 2) / (2 * near * far), -1, 1));
  return polar(shoulder, aimAt(shoulder, head) + side * bow, near);
}
const PRESS = { raise: 0.17, fire: 0.24, end: 0.4 };   // 총구를 대는 때, 쏘는 때, 손을 놓는 때
function aimLock(dt) {                        // 총 쥔 손이 마우스를 따라갑니다. dt가 없으면 바로 겨눕니다
  const { me } = fight, s = me.shield, { way, own } = towards(s.lock.side), k = dt ? easeTo(dt, 20) : 1;
  s.aim = turnTo(s.aim ?? me.angle, way, k);
  s.close = mix(s.close ?? 0, own ? 1 : 0, k);
  s.low = mix(s.low ?? 0, loaded() || me.shot ? 0 : 1, dt ? easeTo(dt, 14) : 0);
}
function lockGun() {                          // 붙든 채 총을 쥔 손의 자리와 총의 방향
  const { me } = fight, s = me.shield, { side } = s.lock, { aim = me.angle, close = 0, low = 0, snap = 0 } = s, chest = chestOf(me), head = foeHead(s.foe), room = MUZZLE + HEAD_R * s.foe.size + LOCK_GUN.gap;
  const out = armOut(side, aim), goal = mouseSpot(), fine = aiming() && dist(goal, me) > 130 ? clamp(bend(aim, aimAt(out, goal)), -0.3, 0.3) : 0;
  const side0 = polar(chest, me.angle + side * TAU / 4, 36), touch = armTo(side, head, room), near = aimAt(touch, head);
  const ready = { at: blend(blend(out, touch, close), side0, low), angle: turnTo(turnTo(aim + fine, near, close), me.angle - side * 0.3, low) };
  if (s.how === slugOn) return { at: slugFist(s), angle: turnTo(ready.angle, aimAt(slugFist(s), head), Math.min(1, snap / SLUG.wind)) };
  if (s.jab) { const p = jabOut(s.jab); return { at: jabFist(s.jab, p), angle: turnTo(ready.angle, s.jab.way, Math.min(1, p * 1.5)) }; }
  if (s.how !== pressOn) return ready;
  const press = armTo(side, head, room - LOCK_GUN.gap), way = aimAt(press, head), k = Ease.cubicOut(Math.min(1, snap / PRESS.raise));
  return { at: blend(ready.at, press, k), angle: turnTo(ready.angle, way, k) };
}
function bang(angle, at) {                    // 붙든 적의 머리에 대고 쏩니다
  const { me } = fight, { foe } = me.shield, head = foeHead(foe);
  spendShot();
  me.queued = false;
  foe.flash = 0.12;
  me.shield.jolt = { t: 0, way: angle };
  sparkAt(polar(at, angle, MUZZLE), angle, 5, COLOR.orange);
  sound.shot();
  splashAt(head, angle, 16);
  splashAt(head, angle + Math.PI, 3);
}
function shootLocked() {
  const { me } = fight, s = me.shield;
  if (me.shot) { me.queued = true; return; }
  aimLock();
  if (s.close < 1) { shoot(); return; }
  const { at, angle } = lockGun();
  bang(angle, at);
  killHeld();
}
function pressOn(dt) {
  const { me } = fight, s = me.shield, { foe } = s, { side } = s.lock, before = s.snap, now = (s.snap += dt);
  if (!before) sound.drag();
  if (before < PRESS.fire && now >= PRESS.fire) { const { at, angle } = lockGun(); s.shotWay = angle; bang(angle, at); }
  if (now >= PRESS.fire) foe.lean = polar(foe.lean, s.shotWay, 12 * Ease.cubicOut(Math.min(1, (now - PRESS.fire) / 0.08)));
  if (now < PRESS.end) return;
  const { at, angle } = lockGun();
  Object.assign(me, { shield: null, hurl: { t: 0, loose: -side, edge: angle - me.angle, from: { [side]: inBody(me, at), [-side]: s.grip } } });
  foe.caught = false;
  drop(foe, 'shot', s.shotWay);
  fight.bodies.at(-1).fling = SLUG.fling;
}
/* 붙든 적이 내 주먹이나 칼에 맞은 것. 맨손과 몽둥이는 한 대만큼, 단검은 반, 일본도는 한 번에 끝입니다. */
function hitHeld(way = fight.me.angle) {
  const { me } = fight, s = me.shield, { foe } = s, tool = edged() && me.tool;
  s.jolt = { t: 0, way };
  foe.flash = 0.12;
  foe.hp -= tool === 'katana' ? foe.hp : tool ? cutOf(foe) : 1;
  if (tool) { foe.hp > 0 ? sound.stab() : sound.gut(); splashAt(foeHead(foe), way + (Math.random() - 0.5) * 0.5, foe.hp > 0 ? 10 : 18); }
  else { sparkAt(foeHead(foe), way, 6, COLOR.ink); me.tool === 'bat' ? sound.bonk() : foe.hp > 0 ? sound.land() : sound.counter(); }
  wear();
  if (foe.hp <= 0) killHeld();
}
function killHeld() {                         // 붙든 채로 죽으면 바로 쓰러지지 않고 내 손에 늘어집니다. 방패 노릇은 그대로 하지만 끝낼 것이 없어 Q는 옆으로 치우기가 되고, 놓으면 그 자리에 쓰러집니다
  const { foe } = fight.me.shield;
  if (foe.dead) return;                       // 뻗던 손이 시체에 닿아도, 늘어진 몸이 처음부터 다시 늘어지지 않습니다
  Object.assign(foe, { hp: 0, dead: true, open: 0, limp: 0, toes: { [-1]: footOf(foe, -1), 1: footOf(foe, 1) } });
}
function limpen(foe, s, dt) {                 // 맞은 머리가 튀었다 돌아오고, 죽은 머리는 앞으로 축 늘어집니다
  if (s.jolt) {
    const k = 1 - (s.jolt.t += dt) / OWN.jolt;
    if (k > 0) foe.lean = polar(foe.lean, s.jolt.way, 9 * k * k); else s.jolt = null;
  }
  if (!foe.dead) return;
  foe.limp = Math.min(1, foe.limp + dt / 0.3);
  foe.lean = beside(foe.lean, foe.angle, 9 * Ease.cubicInOut(foe.limp), 7 * Ease.cubicInOut(foe.limp));
  for (const side of [-1, 1]) {               // 발은 바닥에 남아 있다가, 다리가 다 펴지면 그제야 질질 끌려옵니다
    const root = polar(foe, foe.angle + TAU / 4, side * 9 * foe.size), far = (side < 0 ? 56 : 47) * foe.size, toe = foe.toes[side];
    if (dist(root, toe) > far) foe.toes[side] = polar(root, aimAt(root, toe), far);
  }
}
/* 끌어안은 채 맨손 클릭: 목을 감은 오른팔은 두고, 어깨를 쥐었던 왼손을 뒤로 뺐다가 옆머리를 때립니다 */
const SOCK = { wind: 0.12, hit: 0.18, end: 0.42 };
function sockHand({ foe, sock: { t } }) {
  const { me } = fight, left = me.angle - TAU / 4, head = foeHead(foe), grip = polar(polar(chestOf(foe), me.angle, -3), left, 28), back = polar(polar(chestOf(me), me.angle, 6), left, 62), hit = polar(head, left, HEAD_R + FIST_R * 0.5);
  if (t < SOCK.hit) return blend(blend(grip, back, Ease.cubicOut(Math.min(1, t / SOCK.wind))), hit, Ease.quadIn(span(t, SOCK.wind, SOCK.hit)));
  return blend(hit, grip, Ease.cubicInOut(span(t, SOCK.hit, SOCK.end)));
}
function sockOn(dt) {
  const s = fight.me.shield, before = s.sock.t, now = (s.sock.t += dt);
  if (!before) sound.punch();
  if (before < SOCK.hit && now >= SOCK.hit) hitHeld(fight.me.angle + TAU / 4);
  if (now >= SOCK.end) s.sock = null;
}
/* 휘돌려 던지기(붙든 채 E): 아이키도처럼 내 몸을 축으로 삼아, 비튼 손목을 쥔 한 손으로(끌어안았으면 두 팔로) 적을 휘돌려 누른 순간의 마우스 쪽으로 뿌립니다.
   가까운 쪽으로 돌고, 앞으로 던질 때도 살짝 반대로 감았다가(coil), 점점 빨라져 가장 빠를 때 놓습니다. 많이 돌수록 조금 더 걸립니다. 날아간 적은 길에 있는 적까지 넘어뜨립니다. */
const WHIRL = { time: 0.2, more: 0.14, coil: 0.55 };   // more는 반 바퀴를 돌 때 더 걸리는 시간
function whirl() {
  const { me } = fight, s = me.shield, foe = nearest();
  const way = aiming() ? mouseAngle() : foe ? aimAt(me, foe) : me.angle, turn = bend(me.angle, way);
  s.wave = s.sock = null;
  s.spin = { t: 0, from: me.angle, turn, way, time: WHIRL.time + WHIRL.more * Math.abs(turn) / Math.PI, coil: WHIRL.coil * (Math.abs(turn) < 0.3 ? s.lock?.side ?? 1 : Math.sign(turn)) * (1 - Math.abs(turn) / Math.PI) };
  sound.drag();
}
function whirlOn(dt) {
  const { me } = fight, s = me.shield, { foe, spin } = s, side = s.lock?.side ?? 1, k = Math.min(1, (spin.t += dt) / spin.time);
  me.angle = spin.from + spin.turn * Ease.quadIn(k) - spin.coil * Math.sin(Math.PI * k) * (1 - k);
  if (k < 1) return false;
  const reach = reachOf(me);
  Object.assign(me, { angle: spin.way, shield: null, hurl: { t: 0, edge: s.lock && me.tool ? edgeNow() : 0, from: { [side]: reach[side], [-side]: [74, -side * 20] } } });   // 뿌린 한 손은 던진 쪽으로 뻗었다가 거둡니다
  Object.assign(foe, { caught: false, open: 0, held: null });
  if (!foe.dead) shed(foe);
  launch(foe, spin.way);
  sound.heave();
  return true;
}
function slugOn(dt) {
  const { me } = fight, s = me.shield, { foe } = s, { side } = s.lock, before = s.snap, now = (s.snap += dt);
  if (!before) sound.drag();
  if (before < SLUG.wind && now >= SLUG.wind) sound.heave();
  foe.lean = lockLean(s);
  if (now < SLUG.hit) return;
  const at = slugFist(s), way = aimAt(chestOf(me), foeHead(foe));
  me.tool === 'bat' ? sound.bonk(0.8) : sound.whip();
  sound.counter();
  sound.crack();
  sparkAt(at, way, 26, COLOR.ink);
  splashAt(foeHead(foe), way, 8);
  wear();
  Object.assign(me, { shield: null, hurl: { t: 0, loose: -side, edge: me.tool === 'bat' ? edgeNow() : undefined, from: { [side]: inBody(me, me.tool === 'bat' ? at : polar(at, way, SLUG.through)), [-side]: s.grip } } });   // 뻗은 주먹은 잠깐 그대로 두었다가 거두고, 붙들던 손(loose)은 곧바로 가슴 앞으로 당깁니다
  foe.caught = false;
  drop(foe, 'shot', way);
  fight.bodies.at(-1).fling = SLUG.fling;
}
function seize(foe, lock = false) {           // lock이면 돌려세우는 대신 마주 보고 손목을 비틀어 붙듭니다
  const { me } = fight, { tool } = foe.def, { rounds } = foe, reach = reachOf(me), from = armsOf(foe)[foe.openHand].hand, slant = tool ? slantOf(foe) : 0;   // slant는 붙들기 전 무기의 방향
  if (!lock) disarm(foe);                     // 팔을 꺾어 붙들면 적은 꺾인 손에 무기를 그대로 쥐고 있습니다. F로 내 것과 맞바꿉니다(trade)
  if (!lock && tool && (!me.tool || tool === 'pistol' && me.tool === 'pistol')) {   // 맨손이면 무기는 바닥 대신 내 손으로 옵니다. 던지거나 놓은 뒤에도 쥐고 있습니다. 총을 쥐고 있었으면 총만 바꿉니다
    fight.knives.pop();
    if (me.tool) putDown();
    Object.assign(me, { tool, rounds: rounds ?? 0, shot: null, raise: null });
  }
  Object.assign(foe, { ...HALT, open: 0, stun: 9, vx: 0, vy: 0, push: vec(0, 0), caught: true });
  Object.assign(me, { blow: null, queued: false, shield: { t: 0, foe, from: vec(foe.x, foe.y), look: foe.angle, reach, lock: lock ? { side: foe.openHand, from, slant } : null } });
  if (lock) { closeArms(); foe.held = from; }   // 업어치기처럼 한 번에 한 명만 상대합니다
  sound.land();
}
function shieldGun() {                        // 붙잡은 적의 오른쪽 어깨 옆으로 내민 총. 손에서 마우스를 똑바로 겨누되, 몸이 보는 쪽에서 크게 벗어나지는 않습니다
  const { me } = fight, at = beside(chestOf(me), me.angle, 62, 38), goal = aiming() ? mouseSpot() : polar(me, me.angle, 320);
  const angle = dist(goal, me) < 130 ? me.angle : me.angle + clamp(bend(me.angle, aimAt(at, goal)), -0.6, 0.6);
  return { at, angle };
}
function carry(dt) {                          // 내가 움직인 뒤에 붙잡은 적을 앞에 둡니다. 그 적이 벽이나 다른 적에 막히면 나도 막힙니다
  if (fight.me.shield.spin && fight.me.shield.t >= SHIELD.pull && whirlOn(dt)) return;
  const { me } = fight, s = me.shield, { foe } = s, was = vec(foe.x, foe.y), p = Ease.cubicOut(Math.min(1, (s.t += dt) / SHIELD.pull)), hold = s.lock ? offBody(me, [LOCKED[0] - (s.how === slitOn ? slitBy() : SLUG).pull * yankOf(s.snap), LOCKED[1] * -s.lock.side]) : polar(me, me.angle, SHIELD.near), spot = s.cast ? castSpot(hold, s.cast) : hold, at = vec(spot.x, spot.y);
  if (p === 1) {
    if (!s.spin && !s.cast) for (const o of fight.foes) if (o !== foe && !o.fly) stopAt(at, was, o, between(foe, o));   // 휘돌리는 몸은 막히지 않습니다
    fence(at);
    if (!s.spin && !s.cast) {                 // 휘돌리거나 치우는 동안에는 적만 막히고, 나는 밀리지 않습니다
      me.x += at.x - spot.x;
      me.y += at.y - spot.y;
      fence(me);
    }
  }
  Object.assign(foe, { x: mix(s.from.x, at.x, p), y: mix(s.from.y, at.y, p), angle: turnTo(s.look, me.angle + (s.lock ? Math.PI + 0.15 * s.lock.side : 0), p) });
  const struggle = foe.dead ? 0 : clamp(1 - (holdTime(s) - s.t) / 1, 0, 1);   // 빠져나가기 1초 전부터 점점 세게 몸부림칩니다
  foe.lean = beside(vec(0, 0), foe.angle, 1, Math.sin(s.t * 38) * 6 * struggle);
  if (s.lock) foe.lean = lockLean(s, struggle);
  limpen(foe, s, dt);
  if (s.lock && me.tool === 'pistol') aimLock(dt);
  stride(foe, was, dt);
  if (s.wave) waveOn(dt);
  if (s.jab) jabOn(dt);
  if (s.trade) tradeOn(dt);
  if (s.sock) sockOn(dt);
  if (s.snap !== undefined) { if (p === 1) s.how(dt); }
  else if (s.cast && p === 1) castOn(dt);
  else if (s.t >= holdTime(s) && !s.spin) s.lock || foe.dead ? letGo() : breakFree();
  if (s.lock && me.shield === s) { Object.assign(foe, { open: foe.dead ? 0 : 1, held: lockHand(s) }); s.grip = reachOf(me)[-s.lock.side]; }   // 꺾을 팔은 파랗습니다
}
const holdTime = ({ lock, foe }) => lock || foe.dead ? RULES.hold : RULES.shield;   // 붙들고 있을 수 있는 시간
function breakFree() {                        // 방패로 삼은 적이 몸을 홱 틀어 뿌리칩니다. 나는 떠밀려 굳습니다
  const { me } = fight, { foe } = me.shield, reach = reachOf(me);
  letGo();
  foe.stun = 0;                               // 비틀거리지 않고 바로 돌아섭니다
  shrugOff(foe);
  me.stagger.reach = reach;                   // 붙들고 있던 두 손이 그 자리에서 튕겨 나갑니다
}
function letGo() {                            // 놓친 적은 조금 떨어져 잠깐 비틀거리고, 시체는 그 자리에 쓰러집니다
  const { me } = fight, { foe } = me.shield;
  me.shield = null;
  Object.assign(foe, { caught: false, open: 0, held: null, stun: 0.5, rest: 0.4, push: polar(vec(0, 0), me.angle, 45) });
  if (foe.dead || foe.hp <= 0) drop(foe); else shed(foe);
  sound.slip();
}
/* 시체 치우기(시체를 쥔 채 Q): 귀찮다는 듯이, 몸도 고개도 돌리지 않고 쥔 손만 옆으로 휙 뿌려 시체를 치웁니다.
   쥔 손 쪽으로 치우고(끌어안았으면 오른쪽, 무기를 쥐었으면 빈 왼손 쪽), 그쪽이 벽이면 반대쪽입니다. */
const CAST = { time: 0.17, coil: 0.16, turn: 1.05, far: 76, fall: 1.5, fling: 240 };   // 놓는 때, 반대로 살짝 감는 각도, 휘젓는 각도, 놓을 때의 거리, 날아가는 쪽의 각도와 빠르기
function castSpot(spot, { t, side }) {        // 뿌리는 동안 시체의 자리
  const { me } = fight, k = Math.min(1, t / CAST.time), swing = CAST.turn * Ease.quadIn(k) - CAST.coil * Math.sin(Math.PI * k) * (1 - k);
  return polar(me, aimAt(me, spot) + side * swing, mix(dist(me, spot), CAST.far, Ease.quadIn(k)));
}
function castOn(dt) {
  const { me } = fight, s = me.shield, { foe, cast, lock } = s, { side } = cast;
  if (!cast.t) sound.swing();
  if ((cast.t += dt) < CAST.time) return;
  const turn = me.angle + side * CAST.fall, reach = reachOf(me), hand = lock ? -lock.side : side;
  Object.assign(me, { shield: null, hurl: { t: 0, edge: lock && me.tool ? edgeNow() : 0, from: { [hand]: inBody(me, polar(chestOf(me), me.angle + side * 1.3, 70)), [-hand]: reach[-hand] } } });   // 뿌린 손은 옆으로 뻗은 채 잠깐 남습니다
  topple(foe, turn);
  drop(foe);
  fight.bodies.at(-1).fling = CAST.fling;
  sound.slip();
}
function castAway() {                         // 어느 쪽으로 치울지 정합니다
  const { me } = fight, s = me.shield, side = s.lock ? -s.lock.side : me.tool ? -1 : 1;
  Object.assign(s, { wave: null, sock: null, cast: { t: 0, side: wallAt(s.foe, me.angle + side * CAST.fall) > 130 ? side : -side } });
}
function launch(foe, turn) {                  // 적을 turn 쪽으로 날립니다. 등부터 떨어지고, 길에 닿은 적도 넘어집니다(flyOn)
  topple(foe, turn);
  Object.assign(foe, { rest: 0.4, push: vec(0, 0), flung: false, fly: { t: 0, turn, from: vec(foe.x, foe.y), to: polar(foe, turn, Math.min(HURL.far, Math.max(0, wallAt(foe, turn) - 60))), hit: [] } });
}
function flyOn(foe, dt) {
  const { fly } = foe, was = vec(foe.x, foe.y), p = Ease.quadOut(Math.min(1, (fly.t += dt) / HURL.time));
  Object.assign(foe, { x: mix(fly.from.x, fly.to.x, p), y: mix(fly.from.y, fly.to.y, p), flash: Math.max(0, foe.flash - dt) });
  fence(foe);
  runDown(foe, dt);
  for (const o of fight.foes) {               // 머리가 앞장서 날아갑니다. 지나온 자리부터 지금 머리까지에 닿으면 넘어집니다
    if (o === foe || o.fly || inHands(o) || fly.hit.includes(o) || offLine(foeHead(o), was, foeHead(foe)) >= HURL.wide + HEAD_R * o.size) continue;
    fly.hit.push(o);
    if (o.type === 'gun') disarm(o, true);   // 부딪혀 놓친 총이 내 쪽으로 튀어 옵니다
    const way = fly.turn + clamp(bend(fly.turn, aimAt(was, o)), -0.6, 0.6);   // 비켜 맞은 쪽으로 비스듬히 넘어집니다
    jolt(o, { push: polar(vec(0, 0), way, 110), flung: true });
    topple(o, way);
    sparkAt(foeHead(o), way, 9, COLOR.ink);
    sound.counter();
  }
  if (fly.t < HURL.time) return;
  foe.fly = null;
  if (foe.dead) drop(foe);                    // 던진 시체는 다시 일어나지 않습니다
}
function coverOf() {                          // 앞에 세운 적의 막아 주는 자리: 머리와 두 어깨
  const foe = fight.me.shield?.foe;
  if (!foe) return [];
  const chest = chestOf(foe);
  return [{ at: foeHead(foe), r: HEAD_R * foe.size }, ...[-1, 1].map(side => ({ at: polar(chest, foe.angle + TAU / 4, side * 24), r: 13.5 }))];
}
function coverHit(angle) {
  const { me } = fight, { foe } = me.shield;
  foe.flash = 0.12;
  sparkAt(foeHead(foe), angle, 6, COLOR.ink);
  sound.land();
  if (!foe.dead && --foe.hp <= 0 && me.shield.snap === undefined) killHeld();
}
function finisher(lock) {                      // 붙든 적을 끝내는 동작. lock은 팔을 꺾어 붙들었는지
  const { tool } = fight.me;
  if (lock) return edged() ? slitOn : tool === 'pistol' && loaded() ? pressOn : slugOn;   // 목 찢기, 관자놀이 쏘기, 세게 때리기
  if (tool === 'dagger' || broken()) return shank;   // 가슴 찌르기
  if (tool === 'katana') return runThrough;   // 꿰뚫기
  if (tool === 'pistol' && loaded()) return headshot;   // 머리 쏘기
  return tool ? pummel : snapNeck;            // 빈 총이나 몽둥이로 머리 내리치기, 목 꺾기
}
