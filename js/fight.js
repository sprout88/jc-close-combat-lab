// 싸움: 혼자서 여럿을 상대합니다. 적의 주먹과 칼이 곧 탄이고, 당겼다가 뻗는 트윈으로 움직입니다. 적 하나는 한 가지 공격만 합니다

/* 시간은 실제 초, 길이는 fight.zoom으로 나눈 단위입니다. 내가 맞는 자리는 머리뿐이고, 판정은 그려진 모습과 똑같습니다. */
const HEAD_R = 21, FIST_R = 13.5;             // 머리와 주먹의 반지름. 그림과 판정이 같은 값을 씁니다
const ME = { hp: 5, speed: 250 };

/* 적의 종류마다 공격은 하나입니다.
     hp 버티는 수    daze 맞으면 경직되는 시간    walk 걷는 속도(때리러 갈 때는 80 더 빠름)    stay 기다리며 서는 거리    near 이 안에 들어오면 공격    step 때리며 내딛는 거리
     wind, out, back 당기고, 뻗고, 거두는 시간과 곡선. 맞는 것은 out 동안뿐입니다
     r 인디케이터와 잔상의 굵기의 절반. 그려진 주먹이나 날의 굵기와 같습니다 */
const FOES = {
  fist: { name: '주먹', hp: 4, daze: 0.4, walk: 110, reach: 104, stay: 165, near: 118, step: 26, wind: [0.8, 'quadOut'], out: [0.17, 'expoOut'], back: [0.32, 'cubicInOut'], r: FIST_R },      // 곧게 뻗습니다
  knife: { name: '칼', hp: 4, daze: 0.4, walk: 110, stay: 175, near: 120, step: 34, tool: 'dagger', bite: 'blade', reach: 78, wind: [0.8, 'quadOut'], out: [0.24, 'expoOut'], back: [0.4, 'cubicInOut'], r: 2.6 },   // 허리께에서 곧고 가늘게 찌릅니다
  bat: { name: '몽둥이', hp: 5, daze: 0.4, walk: 110, stay: 190, near: 135, step: 30, tool: 'bat', bite: 'barrel', arc: 1.2, wind: [0.8, 'quadOut'], out: [0.36, 'cubicInOut'], back: [0.6, 'cubicInOut'], r: 6.5 },     // 크게 휘두릅니다. bite는 맞는 부분이고, 손잡이 쪽은 맞지 않아 파고들면 삽니다. step은 굵은 끝이 닿도록 앞뒤로 발을 맞출 수 있는 거리입니다
  katana: { name: '일본도', hp: 4, daze: 0.4, walk: 120, ammo: 10, stay: 230, near: 185, step: 40, hold: 64, tool: 'katana', bite: 'tip', arc: 0.22, wind: [0.8, 'quadOut'], out: [0.15, 'cubicInOut'], back: [0.7, 'cubicInOut'], r: 2.6 },   // hold는 다 내려친 손의 자리. 날의 바깥쪽(tip)만 맞아서, 바짝 붙으면 삽니다. 검도의 정면 치기. 가운데로 겨누다가 머리 위로 치켜들고, 멀리서 곧게 내려칩니다. 옆으로 넓은 몽둥이와 달리 좁고 길고 빨라서, 옆으로 비키면 삽니다. 거두는 것이 느립니다
  gun: { name: '권총', hp: 4, daze: 0.4, walk: 110, ammo: 3, clip: 2, reload: 1.5, track: 14, lock: 0.3, stay: 240, near: 380, step: 0, tool: 'pistol', wind: [0.8, 'quadOut'], out: [0.1, 'expoOut'], back: [0.75, 'cubicInOut'], r: 1.5 },              // 겨눈 곧은 줄로 한 발씩 쏩니다. 쏘는 순간 바로 맞습니다. 적은 총탄이 떨어지지 않지만 clip발마다 reload초 동안 재장전합니다. ammo는 내가 뺏거나 주운 총에 든 총탄(나는 재장전하지 못합니다), track은 겨누는 동안 총구가 나를 따라오는 빠르기(0이면 처음 겨눈 방향에 굳음), lock은 쏘기 직전 총구가 멈추는 시간. 그 사이에 줄에서 벗어나면 삽니다
};
// 패널에서 고치는 값
const LINEUP = { fist: 3, knife: 0, bat: 0, katana: 0, gun: 0 };   // 나올 적의 수
const STUB = Object.setPrototypeOf({ name: '부러진 일본도', near: 108, stay: 170, hold: 54, bite: 'nub', stub: true }, FOES.katana);   // 부러진 일본도를 주운 적. 나머지 값은 일본도를 따르고, 닿는 거리만 아주 짧습니다
const RULES = { rush: 2, beat: 0.4, lead: 1, dodge: 0.55, slow: 0.6, lie: 0.9, hold: 30, shaken: 0.5, immortal: false, endless: false };   // 동시에 덤비는 수, 다음 공격까지의 간격(초), 내가 걷는 앞을 내다보고 노리는 정도, 회피하는 동안 맞지 않는 시간(초), 베여서 피 흘리는 적의 빠르기(배), 넘어져 누워 있는 시간(초), 붙잡힌 적이 버티다 빠져나가는 시간(초), 잡으려다 뿌리쳐진 내가 굳는 시간(초), 나는 무적, 내구도 무한(내 총탄이 줄지 않고 일본도가 부러지지 않음)

const fight = {
  zoom: 0.9, speed: 1,                        // 도구에서 고치는 값: 확대, 게임의 빠르기(나와 적의 시간에 모두 곱함)
  me: null, foes: [], shots: [], bodies: [], knives: [], ghosts: [],   // knives는 바닥에 떨어진 칼과 총. 내 것(mine)과 적이 놓친 것입니다. tool은 무엇인지, rounds는 남은 총탄(일본도는 남은 내구도), ghosts는 탄이 지나온 자리의 잔상
  beat: 0, lost: false, wait: 0, on: false, rested: false, away: false, tuning: false, hurt: 0,   // on은 싸움이 시작됐는지, rested는 대치를 시작한 뒤 걷는 키를 다 뗀 적이 있는지
};
const vec = (x, y) => ({ x, y });
const polar = (o, angle, r) => vec(o.x + Math.cos(angle) * r, o.y + Math.sin(angle) * r);
// lean은 몸을 숙인 만큼, nod는 고개만 뺀 만큼입니다
const headOf = o => vec(o.x + o.lean.x + o.nod.x, o.y + o.lean.y + o.nod.y);
const chestOf = o => vec(o.x + o.lean.x * 0.58 + o.nod.x * 0.2, o.y + o.lean.y * 0.58 + o.nod.y * 0.2);
const aimAt = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));   // a에서 b까지 도는 각도
const turnTo = (a, b, k) => a + bend(a, b) * k;
const inBody = (o, p) => { const far = dist(o, p), way = aimAt(o, p) - o.angle; return [far * Math.cos(way), far * Math.sin(way)]; };   // 몸에서 본 자리(앞으로, 옆으로)와, 거기서 다시 판 위의 자리
const offBody = (o, [ahead, aside]) => polar(polar(o, o.angle, ahead), o.angle + TAU / 4, aside);
const ring = () => ({ w: world.w / fight.zoom, h: world.h / fight.zoom });
function fence(o, edge = WALL / fight.zoom + 30) {
  const { w, h } = ring();
  o.x = clamp(o.x, edge, w - edge);
  o.y = clamp(o.y, edge, h - edge);
}

/* ───────── 판 ───────── */
const stander = (x, y, angle) => ({ x, y, angle, vx: 0, vy: 0, moved: vec(0, 0), lean: vec(0, 0), nod: vec(0, 0), push: vec(0, 0), step: 0, gait: 0, way: angle, flash: 0 });

/* 대치: 시작할 때 나는 가운데에서 두 손을 들고 있고, 적들은 아무 데나 흩어져 서서 나를 겨눕니다. 내가 걷거나, 때리거나, 피하면 그때 싸움이 시작됩니다(fight.on).
   대치하는 동안에는 고개만 돌릴 수 있습니다. 적의 수를 고치면 언제나 이 장면으로 돌아옵니다. */
const LOWER = 0.16;                           // 든 손을 내리는 시간
function callFoes() {                         // 고른 적과 처음부터 다시 대치합니다. 쥐고 있던 무기는 그대로이고, 쓰러졌었으면 빈손입니다
  const { w, h } = ring(), kept = fight.me && !fight.lost ? fight.me : null;
  clearFx();
  fight.me = { ...stander(w / 2, h / 2, kept?.angle ?? 0), hp: ME.hp, blow: null, queued: false, hand: 1, size: 1, grab: null, kick: null, leg: 1, unwind: 0, slip: null, twist: null, gut: null, cut: null, whip: null, swing: null, loot: null, stagger: null, parry: null, lay: null, sweep: 1, tool: kept?.tool ?? null, rounds: kept?.rounds ?? 0, shot: null, raise: null, up: 0 };   // tool은 쥔 무기('dagger', 'pistol'), rounds는 쥔 총에 남은 총탄, shot은 쏜 뒤의 반동, up은 항복하느라 손을 든 정도
  Object.assign(fight, { foes: [], shots: [], bodies: [], knives: [], ghosts: [], on: false, rested: false, lost: false, wait: 0, hurt: 0, beat: 0.15 });
  for (const type of Object.entries(LINEUP).flatMap(([type, k]) => Array(k).fill(type)).sort(() => Math.random() - 0.5)) placeFoe(type);
  fight.me.up = fight.foes.length ? 1 : 0;
}
function changeLineup(type, by) {             // 대치 중이면 그만큼만 더 서거나 빠지고, 싸우던 중이면 새로 대치합니다
  if (fight.on) { callFoes(); return; }
  for (; by > 0; by--) placeFoe(type);
  for (; by < 0; by++) { const at = fight.foes.findLastIndex(foe => foe.type === type); if (at >= 0) fight.foes.splice(at, 1); }
  fight.me.up = fight.foes.length ? 1 : 0;
}
const NEAREST = 110;                          // 대치할 때 가장 가까이 설 수 있는 거리
function placeFoe(type) {                     // 싸움터 어디든 고르게 뽑습니다. 종류에 따라 자리를 가리지 않습니다
  const def = FOES[type], size = def.size ?? 1, { w, h } = ring(), edge = WALL / fight.zoom + 34;
  let at = null, best = -Infinity;
  for (let i = 0; i < 200 && best < 0; i++) {   // 자리가 모자라면 그중 가장 덜 붙는 자리에 섭니다
    const p = vec(mix(edge, w - edge, Math.random()), mix(edge, h - edge, Math.random()));
    const room = Math.min(dist(p, fight.me) - NEAREST, ...fight.foes.map(o => dist(o, p) - between(o, { size }) - 14));
    if (room > best) { at = p; best = room; }
  }
  const foe = { ...stander(at.x, at.y, aimAt(at, fight.me)), type, def, hp: def.hp, full: def.hp, size, level: 1, goal: null,
    turn: false, rest: 0.1 + Math.random() * 0.3, still: false, act: null, swept: null, round: 0, stuck: 0, stun: 0, hand: 1, open: 0, openHand: 1, rounds: def.ammo, clip: def.clip, reload: 0, bleed: 0, shrug: 0 };   // open은 업어칠 수 있는 남은 시간, openHand는 그때 내지른 팔, level은 대치하며 총을 겨눈 정도, full은 처음 버티던 수, goal은 주우러 가는 무기
  foe.lean = polar(vec(0, 0), foe.angle, type === 'gun' ? 6 : 10);
  fight.foes.push(foe);
}
function faceOff(dt) {                        // 대치하는 동안: 손을 든 채 마우스 쪽을 봅니다. 무기를 내려놓는 것(F)은 싸움을 시작하지 않습니다
  const { me } = fight;
  if (!pointer.touch && pointer.seen) me.angle = turnTo(me.angle, mouseAngle(), easeTo(dt, 14));
  layOn(dt);
  runItems(dt);
}

/* ───────── 적의 공격: 트윈 셋을 이어 붙인 것 ───────── */
// 지금의 값. -1은 다 당긴 것, 0은 쉬는 자리, 1은 다 뻗은 것
function pullOf(foe) {
  const { act, def } = foe;
  if (!act || act.phase === 'pick') return 0;
  const [time, curve] = def[act.phase], p = Ease[curve](clamp(act.t / time, 0, 1));
  return act.phase === 'wind' ? -p : act.phase === 'out' ? mix(-1, 1, p) : 1 - p;
}
// 탄의 자리: 손에서 끝까지의 선분입니다. 주먹은 점입니다.
const BAT_HAND = 54, HIP = 24;               // 몽둥이를 쥔 손이 도는 거리, 칼을 빼 두는 허리의 옆 거리
const LONG = { knife: 53, bat: 77, katana: 98 };   // 손에서 끝까지의 길이에서 굵기의 절반을 뺀 것
const longOf = def => def.stub ? 34 : LONG[def.tool];
const BITE = { bat: 39, katana: 48 };         // 휘두르는 무기에서 맞는 부분이 시작되는, 손에서의 거리
const biteOf = def => def.stub ? 13 : BITE[def.tool];
const CHOP = 140;                             // 일본도가 내딛어 맞추려는 거리. 이보다 가까우면 내딛지 않습니다
const BARREL = 8 + BAT_HAND + (BITE.bat + LONG.bat) / 2;   // 적의 가운데에서 몽둥이의 굵은 끝 한가운데까지의 거리
const KENDO = { rest: 0.1, high: 18, back: -0.8, fall: 0.35 };   // 겨눌 때 칼끝이 벌어진 각도, 치켜든 손의 자리(이마 앞), 뒤로 넘어간 칼이 보이는 길이, 휘두르는 동안 중 칼이 다 떨어지는 때
function weaponOf(foe, v = pullOf(foe)) {
  const { def } = foe, chest = chestOf(foe), phase = foe.act?.phase, hub = polar(foe, foe.angle, 8);   // hub는 숙인 정도에 흔들리지 않는 중심입니다. 그래야 길이 정확한 원호와 직선이 됩니다
  if (def.tool === 'katana') {                // 치켜들면 위에서 본 칼은 짧아지다가 머리 뒤로 넘어가고(short가 음수), 내려치면 앞으로 떨어져 다 펴진 뒤 작은 부채꼴(arc)만큼 베어 내립니다
    const k = (v + 1) / 2, fall = Ease.quadIn(Math.min(1, k / KENDO.fall)), up = Math.max(0, -v), rest = foe.act ? 0 : -Math.sin(foe.step) * foe.gait * 3;
    const out = phase === 'out', turn = out ? mix(def.arc, -def.arc, clamp((k - KENDO.fall) / (1 - KENDO.fall), 0, 1)) : v < 0 ? mix(KENDO.rest, def.arc, up) : mix(KENDO.rest, -def.arc, v), angle = foe.angle + turn * foe.hand;
    const short = out ? mix(KENDO.back, 1, fall) : mix(1, KENDO.back, up), a = polar(polar(hub, angle, out ? mix(KENDO.high, def.hold, fall) : v < 0 ? mix(34, KENDO.high, up) : mix(34, def.hold, v)), foe.angle + TAU / 4, rest);
    return { a, b: polar(a, angle, longOf(def) * short), angle, short, bite: polar(a, angle, biteOf(def) * short) };
  }
  if (def.arc) {                              // hub를 중심으로 같은 거리에서 돕니다
    const rest = 0.45, turn = v < 0 ? mix(rest, def.arc, -v) : mix(rest, -def.arc, v), angle = foe.angle + turn * foe.hand, a = polar(hub, angle, phase === 'out' ? BAT_HAND : mix(34, BAT_HAND, Math.abs(v)));
    const lay = angle + (phase === 'wind' ? foe.hand * 0.4 * Math.sin(Math.PI * -v) : 0);
    return { a, b: polar(a, lay, LONG[def.tool]), angle: lay, bite: polar(a, lay, BITE[def.tool]) };
  }
  if (foe.type === 'gun') {                   // 평소에는 총구를 내려 들고 있다가, 당기는 동안 곧게 겨누고, 쏘면 반동으로 밀립니다
    const { t = 0, tilt = 0 } = foe.act ?? {}, up = Math.max(foe.level, phase === 'out' ? 1 : phase === 'wind' ? Ease.backOut(Math.min(1, t / def.wind[0] / 0.5)) : v), jolt = phase === 'out' ? kickOf(t) : phase === 'back' ? kickOf(def.out[0] + t) : 0, sway = foe.act ? 0 : -Math.sin(foe.step) * foe.hand * foe.gait * 5;
    const a = polar(polar(hub, foe.angle, mix(26, 60, up) - 18 * jolt + sway), foe.angle + TAU / 4, foe.hand * mix(14, 0, up)), load = foe.reload > 0 ? clamp(Math.min(foe.reload / def.reload / 0.12, (1 - foe.reload / def.reload) / 0.1), 0, 1) : 0, angle = foe.angle - foe.hand * mix(0.9 * (1 - up), 0.55, load) + tilt * jolt, short = Math.min(1, mix(mix(0.7, 1, up), 1, load));
    return { a, b: polar(a, angle, MUZZLE * short), angle, short };
  }
  if (foe.type === 'knife') {                 // 평소에는 칼을 허리 옆에 붙여 숨기듯 들고, 빈손을 앞에 둡니다. 당길 때 칼을 더 빼고, 찌를 때는 허리에서 상대까지 한 직선으로 나갑니다
    const slant = foe.slant ?? 0.17, long = def.reach + 18, rest = [4, 28], hip = [-18, HIP], far = [hip[0] + long * Math.cos(slant), hip[1] - long * Math.sin(slant)];   // [앞으로, 옆으로]
    const [ahead, aside] = phase === 'out' ? blend(hip, far, (v + 1) / 2) : blend(rest, v < 0 ? hip : far, Math.abs(v)), sway = foe.act ? 0 : -Math.sin(foe.step) * foe.hand * foe.gait * 5;
    const aim = phase === 'out' ? 1 : Math.min(1, Math.abs(v) * 1.6), angle = foe.angle + foe.hand * mix(-0.32, -slant, aim), a = polar(polar(hub, foe.angle, ahead + sway), foe.angle + TAU / 4, foe.hand * aside), short = mix(0.72, 1, aim);
    return { a, b: polar(a, angle, LONG.knife * short), angle, short, bite: polar(a, angle, 9) };   // short는 늘어뜨린 칼이 위에서 짧아 보이는 정도, bite는 맞는 부분이 시작되는 자리
  }
  const side = foe.hand * mix(15, v > 0 ? 3 : 24, Math.abs(v)), a = polar(polar(chest, foe.angle, v < 0 ? mix(33, -6, -v) : mix(33, def.reach ?? 104, v)), foe.angle + TAU / 4, side);
  return { a, b: a, angle: foe.angle };
}
/* 맞았는지: 내 머리인 원이 그려진 주먹이나 무기의 윤곽과 겹치는지 봅니다.
   윤곽을 머리의 지름만큼 굵게 그은 선이나 그 안쪽에 머리의 가운데가 들어 있으면 겹친 것입니다. */
const probe = document.createElement('canvas').getContext('2d');
probe.lineJoin = probe.lineCap = 'round';
const HELD_SCALE = 2.6;                       // 무기를 그리는 크기
function touchesTool(head, id, at, angle, scale, r = HEAD_R, short = 1) {   // short는 세워져서 짧아 보이는 정도. 아직 높이 있는 칼은 닿지 않습니다
  if (short < 0.5) return false;
  const { k, x, y, body } = TOOLS[id], dx = head.x - at.x, dy = head.y - at.y, cos = Math.cos(angle), sin = Math.sin(angle);
  const px = ((dx * cos + dy * sin) / scale / short) / k + x, py = (dy * cos - dx * sin) / scale / k + y;   // 무기를 그린 칸 안의 자리로 바꿉니다
  probe.lineWidth = 2 * r / (scale * k);
  return probe.isPointInPath(body, px, py) || probe.isPointInStroke(body, px, py);
}
function checkHit(foe, was) {                 // 한 걸음 사이를 잘게 나누어 봅니다. 빠른 주먹이 머리를 건너뛰지 않습니다
  const { def, swept: [v0, v1] } = foe, head = headOf(fight.me), n = 8;
  foe.swept = null;
  for (let i = 1; i <= n; i++) {
    const k = i / n, w = weaponOf({ ...foe, x: mix(was.x, foe.x, k), y: mix(was.y, foe.y, k), act: { phase: 'out' } }, mix(v0, v1, k));
    if (i === n && !(w.short < 0.5)) fight.ghosts.push({ a: w.bite ?? w.a, b: w.b, r: def.r, age: 0 });
    const hits = (at, r = HEAD_R, part = def.bite) => part === 'tip' && w.short < 0.95 ? false : def.tool ? touchesTool(at, part ?? def.tool, w.a, w.angle, HELD_SCALE, r, w.short) : dist(at, w.a) < r + def.r;
    if (foe.act.done || guarded()) continue;               // 공격 하나는 한 번만 맞고, 한번 흘렸으면 다시 맞지 않습니다
    if (def.tool && coverOf().some(c => hits(c.at, c.r, def.tool))) { foe.act.done = true; coverHit(foe.angle); continue; }   // 앞에 세운 적이 무기를 대신 맞습니다. 주먹은 그 너머로 나를 때립니다. 몽둥이는 손잡이까지 걸립니다
    if (slipping()) { if (hits(head) || hits(uprightHead())) { foe.act.done = true; openUp(foe); } }
    else if (hits(head)) { foe.act.done = true; if (takeHit(foe.angle) && fight.lost && foe.type === 'katana') fight.me.down.slash = foe.hand; }
  }
}
// 내딛기. 칼은 찌르는 직선을 따라, 나머지는 보는 쪽으로 나갑니다. 나와 부딪힐 만큼은 나가지 않습니다. 몽둥이는 굵은 끝이 내 머리에 오도록 발을 앞뒤로 맞추므로, 당기기 시작한 뒤에 파고들어야 삽니다. 일본도는 물러서지 않으므로 처음부터 붙어 있어도 맞지 않습니다
const strideOf = foe => { const { def } = foe, far = dist(foe, fight.me); return def.tool === 'bat' ? clamp(far - BARREL, -def.step, def.step) : def.bite === 'tip' ? clamp(far - CHOP, 0, def.step) : Math.min(def.step, Math.max(0, far - gapOf(foe))); };
const wayOf = foe => foe.angle - (foe.type === 'knife' ? foe.hand * (foe.slant ?? 0.17) : 0);
const stepOf = (foe, p) => polar(foe.act.from ?? foe, wayOf(foe), (foe.act.step ?? strideOf(foe)) * p);
function runAct(foe, dt) {
  const { act, def } = foe;
  act.t += dt;
  if (act.phase === 'pick') { scoopOn(foe, dt); return; }
  const [time, curve] = def[act.phase];
  if (def.arc && act.phase === 'wind') { Object.assign(foe, stepOf(foe, Math.min(1, act.t / time))); fence(foe); }   // 몽둥이는 당기면서 내딛고, 휘두르는 동안은 발을 붙입니다
  if (act.phase === 'wind') {                 // 방향은 당기기 시작할 때 정해졌습니다. 총이 아니면 내가 움직여도 따라오지 않습니다
    if (def.track && act.t < time - def.lock) foe.angle = turnTo(foe.angle, foresee(foe), easeTo(dt, def.track));
    if (act.t < time) return;
    Object.assign(act, { phase: 'out', t: 0, from: vec(foe.x, foe.y), step: strideOf(foe) });
    foe.type === 'gun' ? fire(foe) : foe.type === 'katana' ? sound.slash() : sound.swing();
    return;
  }
  if (act.phase === 'out') {
    const p = Ease[curve](Math.min(1, act.t / time)), before = Ease[curve](clamp((act.t - dt) / time, 0, 1));
    if (def.step && !def.arc) { Object.assign(foe, stepOf(foe, p)); fence(foe); }
    if (foe.type !== 'gun') foe.swept = [mix(-1, 1, before), mix(-1, 1, p)];   // 자리와 자세가 다 정해진 뒤에 맞았는지 봅니다
    if (act.t >= time) Object.assign(act, { phase: 'back', t: 0 });
    return;
  }
  if (act.t < time) return;
  foe.act = null;
  foe.turn = false;
  foe.rest = 0.3 + Math.random() * 0.6;
  foe.hand *= def.tool ? 1 : -1;              // 주먹은 번갈아 씁니다
}
/* 총: 쏘는 순간 겨눈 줄에서 처음 닿는 것이 바로 맞습니다. 총알은 날아다니지 않고, 지나간 자국만 잠깐 남습니다. 총마다 남은 총탄이 있고, 빼앗거나 주우면 그대로 이어서 씁니다.
   총탄이 떨어진 적은 총을 버리고 주먹으로 싸웁니다. */
const MUZZLE = 30;                            // 쥔 손에서 총구까지의 거리
const GUN = { gap: 0.3, hold: 46, r: 3 };   // 내가 쏠 때: 다음 발까지의 시간, 가슴에서 총을 쥔 손까지의 거리, 총알 굵기의 절반
// 반동: 확 튕겼다가, 겨눈 자리를 조금 지나쳐 돌아옵니다. t는 쏜 뒤의 시간. tiltNow는 총구가 튀는 각도로, 쏠 때마다 다릅니다
const kickOf = t => t < 0.035 ? Ease.quadOut(t / 0.035) : 1 - Ease.backOut(Math.min(1, (t - 0.035) / 0.235));
const tiltNow = () => (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.16);
const shove = (o, angle, far) => Object.assign(o, { lean: polar(o.lean, angle + Math.PI, far) });   // 반동에 상체가 뒤로 밀렸다가 돌아옵니다
const RAISE = 0.26;                           // 꺼내거나 주운 총을 허리에서 들어 겨누는 시간
const aimed = foe => weaponOf({ ...foe, act: { phase: 'out' } }, -1);   // 다 겨눈 총
function fire(foe) {
  const { b, angle } = aimed(foe), from = vec(foe.x, foe.y), tip = dist(from, b), far = wallAt(from, angle);   // 겨눈 줄은 몸의 가운데를 지납니다. 몸에서부터 살펴서, 총구보다 가까이 붙어도 맞습니다
  const ray = (at, till = far, size = 1) => rayHit(from, angle, till, foe.def.r, at, size), trail = end => { if (end > tip) trailAt(b, polar(from, angle, end), COLOR.red); };
  foe.clip--;
  foe.act.tilt = tiltNow();
  sparkAt(b, angle, 5, COLOR.red);
  sound.shot();
  shove(foe, angle, 16);
  const hit = guarded() ? null : ray(headOf(fight.me)), dodged = slipping() && (hit ?? ray(uprightHead())) !== null;
  const cover = coverOf().map(c => ray(c.at, hit ?? far, c.r / HEAD_R)).filter(d => d !== null);
  if (cover.length) {                         // 앞에 세운 적이 대신 맞습니다
    trail(Math.min(...cover));
    coverHit(angle);
    return;
  }
  trail(dodged ? far : hit ?? far);
  if (hit !== null && !dodged) takeHit(angle);   // 총알은 피해도 팔이 파래지지 않습니다. 총은 앞에서 피하며 비틀어야 팔이 파래집니다(parry)
  else sparkAt(polar(from, angle, far), angle + Math.PI, 5, COLOR.grey);
}
/* 재장전: 적은 clip발을 쏘면 그 자리에 서서, 빈 탄피를 털어 내고, 허리에서 새 탄창을 꺼내 끼우고, 슬라이드를 당깁니다. 그동안 쏘지 못합니다. 때는 모두 reload에 대한 비율입니다. 탄피는 보이기만 합니다 */
const LOAD = { shed: 0.16, waist: 0.4, seat: 0.6, rack: 0.8, home: 0.88 };
function reloadOn(foe, dt, to) {
  const { def } = foe, before = foe.reload / def.reload, now = (foe.reload += dt) / def.reload, at = mark => before < mark && now >= mark;
  foe.angle = turnTo(foe.angle, to, easeTo(dt, 8));
  foe.vx = foe.vy = 0;
  if (at(LOAD.shed)) { sound.shed(); const { a } = weaponOf(foe); for (let i = 0; i < def.clip; i++) shellAt(a, foe.angle + foe.hand * TAU / 4); }
  if (at(LOAD.waist - 0.12)) sound.reach();
  if (at(LOAD.seat)) sound.seat();
  if (at(LOAD.rack)) sound.draw();
  if (at(LOAD.home)) sound.shut();
  if (now >= 1) Object.assign(foe, { clip: def.clip, reload: 0 });
}
// 고개를 뺀 동안에는 총을 한 손으로 뻗어 옆으로 눕혀 쥡니다. 그 정도(0~1)
const cantOf = me => me.slip && !me.shield && !me.pitch && !me.swing && !me.whip && !me.twist ? Ease.cubicOut(Math.min(1, me.slip.k * 1.8)) : 0;
const CANT = 20;                              // 그때 팔을 더 뻗는 거리
const loaded = () => RULES.endless || fight.me.rounds > 0;
function shoot() {
  const me = fight.me;
  if (!loaded()) { sound.dry(); return; }
  const lock = me.shield?.lock, over = lock ? lockGun() : me.shield && shieldGun(), angle = over ? over.angle : me.angle, from = lock ? polar(over.at, angle, -GUN.hold) : over ? over.at : chestOf(me), tip = (over && !lock ? 0 : GUN.hold + CANT * cantOf(me)) + MUZZLE, b = polar(from, angle, tip);   // 붙잡은 적의 어깨 너머로 쏠 때는 총을 쥔 손에서부터 나갑니다
  if (!RULES.endless) me.rounds--;
  Object.assign(me, { shot: { t: 0, tilt: tiltNow() }, raise: null });
  sparkAt(b, angle, 5, COLOR.orange);
  sound.shot();
  let far = wallAt(from, angle), foe = null;   // 가슴에서부터 살펴서, 총구보다 가까이 붙은 적도 맞습니다
  for (const f of fight.foes) if (!f.caught) { const hit = rayHit(from, angle, far, GUN.r, foeHead(f), f.size); if (hit !== null) { far = hit; foe = f; } }   // 가장 가까운 한 명만 맞습니다
  const end = polar(from, angle, far);
  if (!lock) shove(me, angle, 13);            // 붙든 채 쏠 때는 적의 팔에 버텨서 머리가 밀리지 않습니다
  if (far > tip) trailAt(b, end, COLOR.orange);
  if (!foe) { sparkAt(end, angle + Math.PI, 5, COLOR.grey); return; }
  const wound = headOf(foe);
  foe.open = 0;
  land(foe, angle, 'shot');
  splashAt(wound, angle, 16);              // 뚫고 나간 쪽으로 튑니다
  splashAt(wound, angle + Math.PI, 4);
}
function wallAt(from, angle) {                // 그 방향으로 벽까지의 거리
  const { w, h } = ring(), edge = WALL / fight.zoom, x = Math.cos(angle), y = Math.sin(angle);
  return Math.max(0, Math.min(x > 0 ? (w - edge - from.x) / x : x < 0 ? (edge - from.x) / x : Infinity, y > 0 ? (h - edge - from.y) / y : y < 0 ? (edge - from.y) / y : Infinity));
}
function rayHit(from, angle, far, r, head, size = 1) {   // 굵기가 r인 줄이 머리에 처음 닿는 거리. 안 닿으면 null
  const x = head.x - from.x, y = head.y - from.y, along = x * Math.cos(angle) + y * Math.sin(angle), off = Math.abs(y * Math.cos(angle) - x * Math.sin(angle)), room = HEAD_R * size + r;
  if (off >= room || along < 0) return null;
  const at = Math.max(0, along - Math.sqrt(room ** 2 - off ** 2));
  return at < far ? at : null;
}
const bared = foe => ({ from: foe.from ?? foe.type, type: 'fist', def: FOES.fist, rounds: undefined, clip: undefined, reload: 0, still: false });   // 무기를 잃고 맨주먹이 된 적. 탄창도 함께 잊어야, 재장전하던 총을 잃은 적이 다시 덤빕니다
const BOUNCE = 165;                           // 튀어 온 총이 떨어지는, 나와의 거리. 손이 닿는 거리(STEEL.pull)보다 멀어서 걸어가 주워야 합니다
function disarm(foe, bounce = false) {        // 쥐고 있던 무기를 옆에 떨어뜨리고 맨주먹이 됩니다. 칼과 총은 주울 수 있습니다. bounce면 총은 내 쪽으로 튀어, 몇 걸음 앞에 떨어집니다. 가까운 적의 총은 비스듬히 옆으로 튑니다
  const { tool } = foe.def, { me } = fight, far = dist(me, foe), mine = bounce && tool === 'pistol';
  if (!tool) return;
  const from = polar(foe, foe.angle, 30), to = mine ? polar(me, aimAt(me, foe) + (Math.random() < 0.5 ? -1 : 1) * (far < BOUNCE + 60 ? 0.9 + Math.random() * 0.4 : Math.random() * 0.45), BOUNCE) : polar(foe, foe.angle + 1.2 * foe.hand, 62);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle: foe.angle + 0.8, from, to, t: 0, tool, rounds: foe.rounds, ...(mine && { hop: 0.3 + dist(from, to) / 1400, turn: foe.angle + 0.8 }) });   // hop은 튀어 오는 시간
  Object.assign(foe, { ...bared(foe), act: null, swept: null, turn: false });
}
function layKnife(knife) {                     // 바닥이 어지럽지 않게, 너무 많으면 적이 놓친 오래된 것부터 치웁니다
  fight.knives.push(knife);
  if (fight.knives.length > 24) fight.knives.splice(Math.max(0, fight.knives.findIndex(o => !o.mine)), 1);
}
function runShots(dt) {                       // 내가 던진 칼과 총은 빠르게 떠나서 점점 느려지고 다 가면 떨어집니다
  const { w, h } = ring(), edge = WALL / fight.zoom;
  for (const s of fight.shots) {
    const was = vec(s.x, s.y);
    const p = Ease.quadOut(Math.min(1, (s.t += dt) / s.time));
    Object.assign(s, vec(mix(s.from.x, s.to.x, p), mix(s.from.y, s.to.y, p)));
    if (s.tool === 'pistol' || s.tool === 'bat') s.spin = p * (s.tool === 'bat' ? 15 : 24);
    flyMine(s, was);
    if (s.t >= s.time || s.x < edge || s.y < edge || s.x > w - edge || s.y > h - edge) {
      if (!s.gone) { landItem(s); sound.click(); }   // 빗나가면 바닥에 떨어집니다
      s.gone = true;
    }
  }
  fight.shots = fight.shots.filter(s => !s.gone);
}
function landItem({ x, y, angle, spin = 0, tool, rounds }) {
  const item = { x, y, angle: angle + spin, mine: true, tool, rounds };
  fence(item);
  if (rounds < 0) item.rounds = 0;            // 이미 부러진 것을 던졌으면 그대로 떨어집니다
  else if (spent(item)) shatter(item, angle); // 마지막 한 번을 던진 일본도는 떨어지며 부러집니다
  layKnife(item);
}

/* ───────── 적의 움직임 ───────── */
// 가는 길을 막은 적이 있으면 그 둘레로 돌아가는 방향. 한번 정한 쪽으로 끝까지 돕니다
function around(foe, go, dt) {
  const ahead = fight.foes.filter(o => o !== foe && dist(foe, o) < between(foe, o) + 16 && Math.cos(aimAt(foe, o) - go) > 0.35).sort((a, b) => dist(foe, a) - dist(foe, b))[0];
  if (!ahead) { foe.round = 0; foe.stuck = Math.max(0, foe.stuck - dt); return go; }
  const to = aimAt(foe, ahead);
  foe.round ||= Math.sin(go - to) < 0 ? -1 : 1;
  foe.stuck += dt;
  if (foe.stuck > 1.5) {                      // 둘러싸여 들어갈 틈이 없으면 다음 적에게 차례를 넘깁니다
    Object.assign(foe, { stuck: 0, round: 0 });
    if (foe.turn) Object.assign(foe, { turn: false, rest: 0.6 });
  }
  return to + foe.round * TAU / 4;
}
// 그래도 겹친 적들을 떼어 놓습니다. 공격 중인 적은 표시한 자리가 어긋나지 않게 두고 다른 쪽이 비킵니다
function spread() {
  const { foes } = fight;
  foes.forEach((a, i) => foes.slice(i + 1).forEach(b => {
    const over = between(a, b) - dist(a, b);
    if (over <= 0 || a.caught || b.caught || a.fly || b.fly) return;
    const angle = aimAt(a, b), share = !!a.act === !!b.act ? 0.5 : a.act ? 0 : 1;
    Object.assign(a, polar(a, angle + TAU / 2, over * share));
    Object.assign(b, polar(b, angle, over * (1 - share)));
    fence(a);
    fence(b);
  }));
}
/* 적의 무기 줍기: 바닥에 떨어졌거나 쓰러진 사람에게 꽂힌 무기가 나보다 그 적에게 더 가까우면, 달려가 집습니다. 가는 동안 내가 더 가까워지면 그만둡니다.
   총 든 적은 줍지 않습니다. 장전된 총은 나머지가 모두 줍고(들고 있던 무기는 버립니다), 칼과 몽둥이는 빈손인 적만 줍습니다. 빈 총은 아무도 줍지 않습니다.
   무기 하나에는 가장 가까운 한 명만 갑니다. 집으려고 몸을 굽힌 동안(act의 'pick') 맞으면 줍지 못합니다. */
const SCOOP = { near: 64, grab: 0.2, end: 0.5 };   // 손을 뻗기 시작하는 거리, 무기를 쥐는 때, 자세를 다 잡는 때
const TYPE_OF = { dagger: 'knife', bat: 'bat', katana: 'katana', pistol: 'gun' };   // 그 무기를 쥔 적의 종류
const kindOf = o => o.stuck ?? o.tool;
const looseArms = () => [...fight.bodies.filter(o => o.how === 'thrown' && !o.pulled && o.stuck !== 'splinter' && o.t >= DROP_TIME), ...fight.knives.filter(o => !o.to && o.tool !== 'shard')];   // 집을 수 있게 놓여 있는 무기. 부러진 일본도(내구도 0)도 집을 수 있습니다
function scavenge() {                         // 누가 무엇을 주우러 갈지 정합니다. 총이 먼저이고, 그다음은 가까운 순서입니다
  const { me, foes } = fight, arms = looseArms(), taken = new Set(foes.map(f => f.act?.phase === 'pick' && f.act.item));
  for (const f of foes) f.goal = null;
  if (fight.lost) return;
  const free = foes.filter(f => f.type !== 'gun' && !f.stun && !f.act && !f.open && !f.shrug && !(f.scared > 0) && !f.caught), pairs = [];
  for (const item of arms) {
    const gun = kindOf(item) === 'pistol', mine = dist(me, item);
    if (gun && !(item.rounds > 0 || RULES.endless)) continue;
    for (const foe of free) { const far = dist(foe, item); if (far < mine && (gun || !foe.def.tool)) pairs.push({ foe, item, gun, far }); }
  }
  for (const { foe, item } of pairs.sort((a, b) => b.gun - a.gun || a.far - b.far)) {
    if (foe.goal || taken.has(item)) continue;
    taken.add(item);
    Object.assign(foe, { goal: item, turn: false, still: false });
  }
}
function fetchArm(foe, dt) {                  // 무기 쪽으로 달려가, 손이 닿으면 집기 시작합니다
  const { goal } = foe, pace = paceOf(foe), far = dist(foe, goal), to = aimAt(foe, goal), k = easeTo(dt, 8);
  foe.angle = turnTo(foe.angle, to, k);
  if (far < SCOOP.near && (far < 20 || Math.abs(bend(foe.angle, to)) < 0.5)) {
    if (foe.def.tool) disarm(foe);            // 쥐던 것은 옆에 버립니다
    Object.assign(foe, { goal: null, hand: 1, vx: 0, vy: 0, round: 0, stuck: 0, rest: 0.3 + Math.random() * 0.5, act: { phase: 'pick', t: 0, item: goal, spot: vec(goal.x, goal.y), got: false } });
    return;
  }
  const path = around(foe, to, dt), speed = far < SCOOP.near - 10 ? 0 : (foe.def.walk + 80) * pace;
  foe.vx = mix(foe.vx, Math.cos(path) * speed, k);
  foe.vy = mix(foe.vy, Math.sin(path) * speed, k);
  foe.x += foe.vx * dt;
  foe.y += foe.vy * dt;
}
function scoopOn(foe, dt) {
  const { act } = foe, { item, spot } = act, tool = kindOf(item);
  foe.angle = turnTo(foe.angle, aimAt(foe, act.got ? fight.me : spot), easeTo(dt, 12));
  if (!act.got && act.t >= SCOOP.grab) {
    if (item.pulled || !fight.knives.includes(item) && !fight.bodies.includes(item)) { foe.act = null; return; }   // 그새 내가 집어 갔습니다
    const type = TYPE_OF[tool], def = spent(item) ? STUB : FOES[type];
    item.pulled = act.got = true;
    fight.knives = fight.knives.filter(o => o !== item);
    Object.assign(foe, { type, def, rounds: item.rounds, clip: tool === 'pistol' ? Math.min(def.clip, item.rounds) : undefined, reload: 0, level: 0 });   // 한 발 남은 총이면 한 발 쏘고 재장전합니다
    tool === 'pistol' ? sound.draw() : sound.click();
  }
  if (act.t >= SCOOP.end) foe.act = null;
}
const scoopK = ({ t, got }) => got ? Ease.cubicInOut(clamp((t - SCOOP.grab) / (SCOOP.end - SCOOP.grab), 0, 1)) : 0;   // 쥔 뒤에 평소의 자세로 돌아온 정도
// 차례를 받은 적만 다가와 때리고, 나머지는 서서 기다립니다. 차례는 박자에 맞춰 하나씩 나누어 줍니다.
function direct(dt) {
  const { rush, beat } = RULES, { foes, me } = fight;
  const wary = me.shield && !me.shield.lock && !me.shield.foe.dead, dares = f => !wary || !me.tool && f.type === 'fist';   // 내가 맨손이면, 주먹 쥔 적은 붙잡힌 동료를 피해 나를 때릴 수 있어 그대로 덤빕니다
  if (wary) {                                 // 같은 편을 끌어안아 방패로 삼으면 무기를 든 적은 공격하지 못합니다. 당기던 공격도 거두고, 총 든 적은 겨누기만 합니다. 팔만 꺾어 붙든 동안은 몸이 가려지지 않아 평소처럼 덤비고, 시체 앞에서는 아무도 머뭇거리지 않습니다
    for (const f of foes) if (!dares(f) && f.turn && (!f.act || f.act.phase === 'wind')) Object.assign(f, { turn: false, act: null, still: false });
    if (!foes.some(f => !f.caught && dares(f))) { fight.beat = 0.3; return; }   // 풀려난 뒤에 다시 덤비기까지의 틈
  }
  fight.beat -= dt;
  if (guarded() || fight.beat > 0 || foes.filter(f => f.turn).length >= rush) return;
  const next = foes.filter(f => dares(f) && !f.turn && !f.stun && f.rest <= 0 && !(f.clip <= 0) && !(f.scared > 0) && !f.goal && !f.act).sort((a, b) => dist(a, me) - dist(b, me));
  if (!next.length) return;
  next[Math.floor(Math.random() * Math.min(2, next.length))].turn = true;
  fight.beat = beat;
}
/* 노리는 방향: 지금 자리가 아니라, 이대로 걸으면 공격이 닿을 때 내가 있을 자리입니다. 다만 앞지르는 각도에는 한도(LEAD)가 있어, 빠르게 옆으로 빠지면 주먹과 칼은 비껴갑니다.
   당기기 시작하면 방향은 그대로 굳습니다. 총만은 겨누는 동안에도 걸음을 내다보며 따라오다가(track) 쏘기 직전에 멈춥니다(lock). 멈춘 뒤에 서거나 되돌거나 걷기 시작하면 줄에서 벗어납니다. */
const LEAD = 0.45;                            // 맨손과 냉병기가 가장 크게 앞질러 노리는 각도. 더 크면 엉뚱한 허공을 때리는 것처럼 보입니다
function foresee(foe) {
  const { me } = fight, { def } = foe, { moved } = me;
  if (def.track) {                            // 쏘는 순간 내 머리가 있을 자리. 1 / track은 총구가 따라오느라 늦는 시간입니다. 회피로 뺀 고개는 따라가지 않습니다
    const head = uprightHead(), left = (def.wind[0] - (foe.act?.t ?? 0) + 1 / def.track) / paceOf(foe) * RULES.lead, n = 10;
    let spot = head;
    for (let i = 1; i <= n; i++) {            // 걸음을 따라가 보되, 벽 너머나 이 적의 등 뒤까지 내다보지는 않습니다
      const at = vec(head.x + moved.x * left * i / n, head.y + moved.y * left * i / n);
      fence(at);
      if (dist(foe, at) < 40) break;
      spot = at;
    }
    return aimAt(foe, spot);
  }
  const far = Math.max(60, dist(foe, me)), to = aimAt(foe, me), side = moved.y * Math.cos(to) - moved.x * Math.sin(to);   // side는 적을 중심으로 옆으로 도는 빠르기
  const time = (def.wind[0] + (foe.type === 'gun' ? 0 : def.out[0] * (def.arc ? 0.5 : 0.3))) / paceOf(foe);   // 총은 당기자마자 닿습니다
  return to + clamp(side / far * time, -LEAD, LEAD) * RULES.lead;
}
const paceOf = foe => foe.bleed ? RULES.slow : 1;   // 베인 적은 걷고 때리는 것이 모두 느립니다
function bleed(foe, dt) {                     // 피가 걸음을 따라 바닥에 떨어집니다
  const beats = Math.floor(foe.bleed / 0.2);
  foe.bleed += dt;
  if (Math.floor(foe.bleed / 0.2) > beats) { const at = polar(foe, Math.random() * TAU, Math.random() * 16); fx.stains.push({ x: at.x, y: at.y, r: 1 + Math.random() * 1.6, angle: foe.way }); }
}
/* 넘어짐: 발차기에 맞은 적, 총을 뺏기거나 총으로 맞은 총 든 적은 뒤로 벌렁 넘어져(fall), 누워 있다가(RULES.lie), 무릎을 짚고 일어섭니다(rise). 선 채로 비틀거리는 것보다 깁니다.
   누운 동안에도 머리는 그려진 자리에 있어서 거기를 때리면 맞고, 칼로 찌르면 그대로 끝납니다. */
const KNOCK = { fall: 0.3, rise: 0.5 };
function topple(foe, angle) {                  // angle은 넘어가는 쪽
  const t = foe.down ? Math.min(foe.down.t, KNOCK.fall) : 0;   // 누워 있을 때 또 맞으면 처음부터 다시 누워 있습니다
  Object.assign(foe, { down: { t, angle: foe.down?.angle ?? angle, landed: t >= KNOCK.fall }, open: 0, act: null, swept: null, turn: false, still: false });
}
function downPose({ t }) {
  const up = (t - KNOCK.fall - RULES.lie) / KNOCK.rise;
  if (up <= 0) return blend(STAND, BACKED, Ease.quadIn(Math.min(1, t / KNOCK.fall)));
  return up < 0.5 ? blend(BACKED, KNEEL, Ease.cubicInOut(up * 2)) : blend(KNEEL, STAND, Ease.cubicInOut(Math.min(1, up * 2 - 1)));
}
const BODY_K = 2.8;                           // 쓰러진 몸을 그리는 크기
function runDown(foe, dt) {
  const d = foe.down, left = KNOCK.fall + RULES.lie + KNOCK.rise - (d.t += dt);
  foe.stun = Math.max(foe.stun, left);
  const [x, y] = downPose(d).head;
  foe.lean = polar(polar(vec(0, 0), d.angle, x * BODY_K), d.angle + TAU / 4, y * BODY_K);   // 판정이 그려진 머리를 따라갑니다
  if (!d.landed && d.t >= KNOCK.fall) {
    d.landed = true;
    sound.slam();
    for (const side of [-1, 1]) sparkAt(polar(foe, d.angle, 22), d.angle + side * TAU / 4, 5, COLOR.dead);
  }
  if (left <= 0) Object.assign(foe, { down: null, stun: 0, angle: aimAt(foe, fight.me) });
}
function moveFoe(foe, dt) {
  if (foe.caught) { foe.flash = Math.max(0, foe.flash - dt); if (foe.bleed) bleed(foe, dt); return; }   // 붙잡힌 적은 내가 움직입니다(carry)
  if (foe.fly) { flyOn(foe, dt); return; }
  const pace = paceOf(foe);
  if (foe.bleed) bleed(foe, dt);
  const me = fight.me, { def } = foe, far = dist(foe, me), to = aimAt(foe, me), was = vec(foe.x, foe.y);
  shoved(foe, dt);
  foe.flash = Math.max(0, foe.flash - dt);
  foe.shrug = Math.max(0, foe.shrug - dt);
  if (me.shield && !me.shield.lock) foe.level = Math.min(1, foe.level + dt / 0.3);
  else if (foe.act?.phase !== 'wind') foe.level = Math.max(0, foe.level - dt / 0.3);   // 대치가 끝나면, 바로 쏘지 않는 적은 총구를 내립니다
  if (foe.open) foe.open = Math.max(foe.act?.missed ? 0.02 : 0, foe.open - dt);   // 흘린 팔은 다 거둘 때까지 파랗습니다
  if (foe.stun) { foe.stun = Math.max(0, foe.stun - dt); foe.reload = foe.shrug = 0; }   // 맞으면 재장전도 처음부터 다시 합니다
  else if (foe.act) runAct(foe, dt * pace);
  else if (foe.shrug) { foe.angle = turnTo(foe.angle, to + foe.hand * 0.6 * shrugOf(foe), easeTo(dt, 40)); }   // 몸을 홱 틀어 뿌리칩니다
  else if (foe.scared > 0) { foe.scared -= dt; backOff(foe, dt, to); }
  else if (foe.goal) fetchArm(foe, dt);
  else if (foe.type === 'gun' && foe.clip <= 0) reloadOn(foe, dt * pace, to);
  else {
    foe.rest -= dt * pace;
    foe.angle = turnTo(foe.angle, foe.turn ? foresee(foe) : to, easeTo(dt, 8));
    if (foe.turn && far < def.near && !guarded()) {   // 내가 맞지 않는 동안에는 움찔해서 새 공격을 시작하지 않습니다
      foe.act = { phase: 'wind', t: 0, from: vec(foe.x, foe.y), ...(def.arc && { step: strideOf(foe) }) };
      foe.angle = foresee(foe);
      foe.slant = Math.atan2(HIP, far + 10);   // 허리에서 내 자리를 지나는 직선
    }
    // 곧장 걸어와 서고, 한번 서면 내가 꽤 멀어질 때까지 그 자리를 지킵니다. 돌거나 물러나지 않습니다
    const want = foe.turn ? def.near - 12 : def.stay;
    if (far < want) foe.still = true; else if (foe.turn || far > want + 110) foe.still = false;
    const path = foe.turn ? around(foe, to, dt) : to, queued = !foe.turn && fight.foes.some(o => o !== foe && o.still && dist(foe, o) < 34 * (foe.size + o.size) && Math.cos(aimAt(foe, o) - to) > 0.6);
    const speed = foe.still || queued ? 0 : (def.walk + (foe.turn ? 80 : 0)) * pace;   // 앞에 선 사람이 있으면 그 뒤에 섭니다
    const x = Math.cos(path), y = Math.sin(path);
    const k = easeTo(dt, 8);
    foe.vx = mix(foe.vx, x * speed, k);
    foe.vy = mix(foe.vy, y * speed, k);
    foe.x += foe.vx * dt;
    foe.y += foe.vy * dt;
  }
  for (const o of fight.foes) if (o !== foe && !o.fly) stopAt(foe, was, o, between(foe, o));   // 적끼리도 움직이는 쪽이 멈추거나 비껴갑니다
  stopAt(foe, was, me, gapOf(foe));
  fence(foe);
  if (foe.down) { runDown(foe, dt); return; }
  const v = pullOf(foe);
  leanTo(foe, me.duel?.foe === foe || me.cut?.foe === foe || me.whip?.foe === foe ? 22 : me.gut?.foe === foe ? 38 : me.twist?.foe === foe && !me.twist.got ? 24 : me.parry?.foe === foe && !me.parry.free ? 22 : foe.stun ? (foe.open ? 6 : -20) : foe.shrug && !foe.act ? 20 : foe.scared > 0 ? -16 : foe.act?.phase === 'pick' ? mix(28, 8, scoopK(foe.act)) : foe.type === 'gun' ? 6 - Math.max(0, v) * 12 : foe.act ? (v < 0 ? v * 10 : v * 26) + 6 : 10, dt);
  if (!foe.act || foe.act.phase === 'pick') tuck(foe, foeHead, vec(me.x + me.lean.x, me.y + me.lean.y), roomOf(foe));   // 내 고개(nod)는 보지 않습니다. 서로 맞추려 들면 떨립니다
  if (foe.act?.phase !== 'out') for (const o of fight.foes) if (o !== foe) tuck(foe, foeHead, foeHead(o), HEAD_R * (foe.size + o.size) + 4);
  if (foe.swept) checkHit(foe, was);
  stride(foe, was, dt);
}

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

function moveMe(dt) {
  const me = fight.me, was = vec(me.x, me.y);
  me.flash = Math.max(0, me.flash - dt);
  me.up = Math.max(0, me.up - dt / LOWER);
  if (fight.lost) return;
  if (me.blow) strikeOn(dt);
  if (me.raise && (me.raise.t += dt) >= RAISE) me.raise = null;
  if (me.shot && (me.shot.t += dt) >= GUN.gap) { me.shot = null; if (me.queued === true && !me.blow && !me.hurl && !me.pitch && !me.kick && !me.swing && !holding()) next(); }
  if (me.kick) kickOn(dt);
  if (me.loot) runLoot(dt);
  { const side = me.shield?.lock?.side ?? 1; me.wield = Math.abs(side - (me.wield ?? 1)) < 0.03 ? side : mix(me.wield ?? 1, side, easeTo(dt, 22)); }   // 칼이 있는 손(1 오른손, -1 왼손). 옮겨 쥐는 동안에는 두 손 사이에 있습니다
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
  // 때리는 동안에도 조금은 걷습니다
  const { x, y } = walking(), k = easeTo(dt, 16), speed = ME.speed * (holding() ? 0 : me.kick || me.swing ? 0.35 : me.blow || me.hurl || me.pitch ? 0.35 : me.shield ? (me.shield.snap === undefined && !me.shield.spin && !me.shield.cast ? 0.5 : 0) : 1);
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
  if (!me.grab) leanTo(me, me.duel ? DUEL[me.duel.kind].lean : me.stagger ? (me.stagger.t < RULES.shaken - 0.15 ? -24 : 8) : me.shield ? (me.shield.lock ? (me.shield.how === slugOn ? SLUG.lean : me.shield.spin ? -12 : me.shield.jab && !me.shield.jab.own && !melee() ? mix(8, 28, jabOut(me.shield.jab)) : 8) : -6) : me.blow?.mode === 'rob' ? 8 : me.hurl ? (me.hurl.from ? (me.hurl.t < 0.12 ? me.hurl.lean : 8) : 24) : me.pitch ? pitchLean(me.pitch) : me.kick ? mix(8, -46, kickBack(me.kick)) : me.gut ? 28 : me.blow || me.cut || me.whip ? 22 : me.swing ? (me.swing.t < SWING[me.swing.tool].back && SWING[me.swing.tool].lean > 8 ? 4 : SWING[me.swing.tool].lean) : 8, dt, me.kick || me.swing || me.pitch ? 45 : 18, me.pitch?.angle ?? (me.shield?.snap === undefined && !edged() && !me.shield?.jab?.own ? me.shield?.jab?.way : undefined));   // 찰 때는 몸을 뒤로 젖힙니다.   // 메치는 동안 몸은 돌아도 머리는 움직이지 않습니다
  if (me.hurl?.still) { me.x -= me.lean.x - bow.x; me.y -= me.lean.y - bow.y; fence(me); }   // 자세가 바뀌는 만큼 몸이 물러나, 머리는 제자리에 있습니다
  runSlip(dt);
  stride(me, was, dt);
}
/* 회피: Space를 누르면 고개를 뒤로 빼고, RULES.dodge 동안은 맞지 않습니다. 그동안 몸이 흐려집니다.
   계속 누르고 있어도 길어지지 않고, 고개가 돌아올 때까지는 맞을 수 있으며 다시 피하지도 못합니다.
   회피와 공격은 한 번에 하나만 됩니다. 나중에 누른 쪽이 앞의 것을 끊습니다. 때리면 회피가 거기서 끝나고, 피하면 아직 닿지 않은 공격을 도로 거둡니다(holdBack). 회피하는 동안에는 보통 공격이 나가지 않습니다(waitBlue). */
const NOD = { far: 42, out: 0.2, back: 0.3 };   // 빼는 거리, 빼고 돌아오는 시간
const slipping = () => !!fight.me.slip && !fight.me.slip.over && !guarded() && !fight.lost;   // 맞지 않는 동안
function slip() {                             // 때리거나 칼로 찌르는 중에도 바로 고개를 뺍니다
  const me = fight.me, busy = me.blow || me.gut || me.swing || me.pitch;
  if (me.stagger) { me.stagger.again = true; return; }   // 굳은 동안 누르면 풀리자마자 피합니다
  if (fight.lost || holding() && !me.gut) return;
  if (me.shield && me.shield.snap >= (me.shield.how === shank ? SHANK.start + SHANK_HIT * SHANK.each : me.shield.how === headshot ? HEADSHOT.fire : me.shield.how === runThrough ? RUN.thrust : me.shield.how === slugOn ? SLUG.hit : me.shield.how === slitOn ? SLIT.stab : me.shield.how === pressOn ? PRESS.fire : me.shield.how === pummel ? PUMMEL.start + PUMMEL.hit * PUMMEL.each : NECK.crack)) return;   // 이미 꺾거나 찔렀으면 놓을 때까지 기다립니다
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
   파란 팔이 있으면 클릭과 Q와 E와 F는 늘 커서에서 가장 가까운 파란 팔을 노리고, 빗나가지 않습니다(blueNear, swayStrike). 팔이 닿지 않으면 그만큼 다가섭니다.
   회피하는 동안 파란 팔이 없을 때 누른 것은 담아 두었다가, 팔이 파래지는 순간 나갑니다. 회피가 끝날 때까지 파래지지 않으면 버립니다(waitBlue). */
const SWAY_FAR = 230;                         // 파란 팔을 노릴 수 있는 거리
function blueNear(fits = () => true) {
  const { me } = fight, at = !pointer.touch && pointer.seen ? vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom) : me;
  const off = foe => { const { shoulder, joint, hand } = armsOf(foe)[foe.openHand]; return Math.min(offLine(at, shoulder, joint), offLine(at, joint, hand)); };
  return fight.foes.filter(f => f.open && !f.down && !f.fly && !f.caught && dist(me, f) < SWAY_FAR && fits(f)).map(f => [off(f), f]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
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
function swayHit(b) {                         // 노린 팔을 쫓아갑니다(sway, snatch, rob). 팔이 닿을 거리면 반드시 닿습니다
  const { me } = fight, { foe } = b, { hand } = armsOf(foe)[foe.openHand], n = 12;
  if (!fight.foes.includes(foe) || foe.down || !foe.open) { b.done = b.back = true; return; }   // 그사이 맞았거나 그 적이 쓰러졌으면 헛손질입니다
  foe.open = Math.max(foe.open, 0.1);
  me.angle = aimAt(me, foe);
  const chest = chestOf(me), gap = dist(chest, hand) - STEEL.pull * 0.8;
  if (gap > 0) {                              // 팔이 닿을 때까지 성큼 다가섭니다. 누군가에 막혀도 잠깐 뒤에는 닿은 것으로 칩니다
    Object.assign(me, polar(me, aimAt(chest, hand), Math.min(gap, 15)));
    fence(me);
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
function keepOpen() {                         // 때리려고 누를 때 파랬던 팔은, 손이 닿을 때까지 파랗습니다. 한 번 파래질 때마다 한 번뿐이라 마구 눌러 늘릴 수는 없습니다
  for (const foe of fight.foes) if (foe.open && foe.open < 0.2 && !foe.kept) Object.assign(foe, { open: 0.2, kept: true });
}
/* 총 비틀기: 총 든 적이 손 닿는 앞에 있을 때 피하면, 고개를 빼면서 왼손으로 그 총을 잡아 옆으로 비틀어 둡니다. 총알은 흘려도 팔이 파래지지 않으므로, 총 든 적의 팔은 이렇게 엽니다.
   회피하는 동안 그 적은 꼼짝 못하고, 놓은 뒤에도 잠깐(late)은 팔이 파랗습니다. 파란 팔에 하는 것은 모두 됩니다. 멀어지거나 등을 돌리면 놓칩니다. */
const PARRY = { reach: 0.07, turn: 0.2, back: 0.14, near: 98, late: 0.15 };   // 손이 총에 닿는 때, 다 비트는 때, 놓고 돌아오는 시간, 끌어당긴 거리, 놓은 뒤에도 팔이 파란 시간
const parried = () => fight.me.parry && !holding() && !fight.me.shield ? fight.me.parry : null;   // 업어치거나 뺏거나 붙잡으면 그 동작이 이어받습니다
const parryTurn = t => Ease.cubicOut(clamp((t - PARRY.reach) / (PARRY.turn - PARRY.reach), 0, 1));   // 비튼 정도
function parry(foe) {
  const { me } = fight, { a, angle, short } = weaponOf(foe), turn = aimAt(me, foe);
  Object.assign(foe, { act: null, swept: null, turn: false, still: false, open: COUNTER.time, openHand: foe.hand, kept: false, stun: COUNTER.time + 0.1, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: vec(0, 0) });
  me.parry = { t: 0, free: 0, foe, from: a, slant: angle, short, look: foe.angle, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), PARRY.near)) };   // free는 놓은 뒤의 시간
  sound.wrest();
  sound.ready();
}
function parryPose({ t, free, foe, from, slant, short }) {   // 비틀린 총을 쥔 적의 손(at)과 총의 방향, 총을 잡은 내 왼손(mine), 내 손이 총에 가 있는 정도(on), 붙든 정도(k)
  const { me } = fight, turn = aimAt(me, foe), side = -foe.hand, p = parryTurn(t), k = 1 - Ease.cubicInOut(Math.min(1, free / PARRY.back)), shake = p < 1 ? 0 : Math.sin(t * 55) * 1.2;
  const spot = polar(polar(me, turn, Math.max(14, dist(me, foe) - 46) + shake), turn + TAU / 4, side * 50), at = blend(from, spot, p), angle = turnTo(slant, turn + side * 1.4, p);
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

/* ───────── 때리기 ─────────
   누른 순간 마우스가 있는 쪽으로 곧게 지릅니다. 적을 골라 주지 않고, 그려진 주먹이 머리에 실제로 닿아야 맞습니다.
   주먹은 처음 닿은 머리에서 멈추고 돌아옵니다. 마지막 한 대를 맞으면 그 자리에 털썩 쓰러집니다. */
const BLOW = { hit: 0.09, end: 0.41, reach: 70 };   // 다 뻗는 때, 다 거두는 때(적의 주먹처럼 0.32초 동안 거두고, 그동안은 다시 지르지 못합니다), 가슴에서 주먹까지의 거리. 머리끼리 122쯤에서 닿아, 적이 공격을 시작하는 거리 밖에서는 때리지 못합니다
const mouseAngle = () => aimAt(fight.me, vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom));
function strike() {
  const me = fight.me;
  if (fight.lost) { if (fight.wait > 0.7) callFoes(); return; }
  fight.on = true;
  if (me.twist?.snatch) { me.queued = true; return; }   // 낚아채는 동안 누르면 겨누자마자 쏩니다
  if (me.shield) {                            // 붙잡은 채로: 칼과 몽둥이는 휘저어 겁을 주고, 총은 어깨 너머로 쏩니다. 팔을 꺾어 붙든 채로는 남은 손의 주먹이나 칼로 마우스 쪽을 때립니다. 끌어안은 맨손은 붙잡은 적의 옆머리를 때립니다
    const { snap, t, wave, lock } = me.shield;
    if (snap !== undefined || me.shield.spin || me.shield.cast || me.shield.trade || t < SHIELD.pull) return;
    if (lock) { me.tool === 'pistol' && loaded() ? shootLocked() : jab(); return; }
    if (melee()) { if (!wave || wave.t > WAVE.again) me.shield.wave = { t: 0, dir: wave ? -wave.dir : 1 }; }
    else if (me.tool === 'pistol') { if (me.shot) me.queued = true; else shoot(); }
    else if (!me.shield.sock && !me.shield.foe.dead) me.shield.sock = { t: 0 };
    return;
  }
  if (holding()) return;                      // 업어치거나 칼을 뺏는 동안 누른 것은 쌓아 두지 않습니다
  if (waitBlue('tap')) return;
  const blue = blueNear();
  if (blue) letLoose();
  if (me.blow || me.hurl || me.pitch || me.kick || me.swing) { me.queued = true; return; }
  if (blue) { swayStrike(blue); return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  if (me.shot) { me.queued = true; return; }
  if (me.tool === 'pistol') { shoot(); return; }
  endSlip(me.slip);
  if (me.tool === 'katana') { const late = reeling(); late ? duel(late, true) : swingWith('katana'); return; }
  if (me.tool === 'bat') { swingWith('bat'); return; }
  if (me.tool === 'dagger' && !stabNow()) { swingWith('slice'); return; }   // 이번에 죽을 적이 아니면 긋습니다
  me.hand = me.tool || me.parry ? 1 : -me.hand;   // 칼은 오른손에 있고, 총을 비트는 손은 왼손입니다
  me.blow = { t: 0, p: 0, far: 1, done: false, form: me.tool === 'dagger' ? nextForm() : null, at: myFist(0) };   // far는 주먹이 나아간 데까지. 머리에 닿으면 거기서 멈춥니다
  sound.punch();
}
// 때리는 주먹의 자리. p는 0(겨눔)에서 1(다 뻗음)까지입니다. 그림과 판정이 함께 씁니다
function myFist(p) {
  const me = fight.me, chest = chestOf(me), rest = polar(polar(chest, me.angle, 32), me.angle + TAU / 4, me.hand * 15), from = me.blow?.body ?? (['sway', 'snatch', 'rob'].includes(me.blow?.mode) ? armsOf(me.blow.foe)[me.blow.foe.openHand].hand : null), to = from ? polar(chest, aimAt(chest, from), Math.min(dist(chest, from), STEEL.pull)) : polar(chest, me.angle, me.tool === 'dagger' ? STEEL.reach : BLOW.reach);
  return polar(vec(mix(rest.x, to.x, p), mix(rest.y, to.y, p)), me.angle + TAU / 4, curve('bow', 'carry', p));
}
/* 칼의 클릭: 처음 닿을 적이 그 한 번에 죽으면 찌르고(FORMS, gut), 아니면 쉭 긋습니다(SWING.slice). 한 번 그으면 처음 버티던 수의 절반이 깎여서, 버티는 수가 얼마든 두 번이면 죽습니다.
   흘려서 팔이 파란 적은 언제나 한 번에 죽습니다(sever). */
const cutOf = foe => Math.ceil(foe.full / 2);
const fatal = foe => foe.open > 0 || foe.hp <= cutOf(foe);
function stabNow() {                          // 지금 손을 뻗으면 처음 닿는 적이 그 한 번에 죽는지. 때리면서 숙이는 만큼은 더 닿습니다. 찌르는 꼴마다 길이 조금씩 달라서, 살짝 스칠 자리는 세지 않고 넓게 긋게 둡니다(sure)
  const { me } = fight, { hand } = me, near = fight.foes.filter(f => !f.caught && dist(me, f) < 190), sure = HEAD_R - 9;
  let foe = null;
  me.hand = 1;
  for (let i = 1; i <= 12 && near.length && !foe; i++) {
    const at = polar(myFist(i / 12), me.angle, i * 0.6), angle = steelAngle(i / 12);
    foe = near.find(f => f.open && (touchesArm(at, f) || bladeOnArm(at, angle, f))) ?? near.find(f => dist(at, foeHead(f)) < FIST_R + sure * f.size || touchesTool(foeHead(f), 'blade', at, angle, HELD_SCALE, sure));
  }
  me.hand = hand;
  return !!foe && fatal(foe);
}
function gash(foe, way, push) {               // 칼에 그인 적: 하던 것이 끊기고 비틀거리며 조금 밀려납니다. way는 칼이 지나간 쪽
  const from = aimAt(fight.me, foe);
  foe.hp -= cutOf(foe);
  Object.assign(foe, { flash: 0.12, stun: Math.max(foe.stun, foe.def.daze), act: null, swept: null, turn: false, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  splashAt(foeHead(foe), way, 12);
  sound.cut();
  if (foe.down) topple(foe, foe.down.angle);
}
/* 찌르는 법. 찌를 때마다 바로 전과 다른 하나가 무작위로 나오고, 맞은 뒤에도 그 꼴 그대로 이어집니다.
   어느 것이나 끝은 마우스 쪽으로 똑같이 뻗으므로 닿는 거리와 빠르기는 같고, 거기까지 가는 길만 다릅니다.
   bow와 swing은 나갈 때 손이 옆으로 도는 폭과 칼끝이 벌어지는 각도, carry와 slew는 거둘 때의 것입니다(+가 내 오른쪽).
   dir은 몸에 박히는 방향, fold는 적이 꺾이는 쪽, grab은 왼손이 잡는 자리, free는 허공에서 왼손이 가는 자리(앞, 옆)입니다. */
const FORMS = [
  { name: '곧게 찌르기', bow: 0, swing: 0, carry: 0, slew: 0, dir: 0, fold: 0.55, grab: -30, free: [12, -26] },
  { name: '감아 찌르기', bow: 36, swing: 0.9, carry: -30, slew: -0.9, dir: -0.85, fold: 0.7, grab: -30, free: [46, -6] },
  { name: '바깥으로 찌르기', bow: -42, swing: -0.9, carry: 32, slew: 1, dir: 0.85, fold: -0.7, grab: 24, free: [2, -32] },
  { name: '두 번 찌르기', bow: 14, swing: 0.4, carry: 14, slew: -0.4, dir: -0.2, fold: 0.5, grab: -30, free: [34, -24], twice: true },
  { name: '비틀어 뽑기', bow: -14, swing: -0.4, carry: 12, slew: 1.7, dir: 0.15, fold: 0.6, grab: -30, free: [22, -14], wring: true },
];
function nextForm() {
  const { me } = fight, rest = FORMS.filter(f => f !== me.form);
  return me.form = rest[Math.floor(Math.random() * rest.length)];
}
function curve(out, back, p) {                // 가는 길과 오는 길의 휘어짐. 겨눈 자리와 다 뻗은 자리에서는 0입니다
  const b = fight.me.blow;
  return b?.form ? b.form[b.back ? back : out] * Math.sin(Math.PI * p) : 0;
}
const bladeAngle = p => steelAngle(p) + curve('swing', 'slew', p);
const outOf = b => b.off || b.t < BLOW.hit && !b.done ? b.p : b.far * (1 - Ease.cubicInOut(clamp((b.t - BLOW.hit) / (BLOW.end - BLOW.hit), 0, 1)));
// 팔이 파란 적이 있을 때 누르면, 거두던 손발을 기다리지 않고 반대쪽 손이 바로 나갑니다
const grabNow = o => { const { queued } = fight.me; return o.done && [true, 'hand', 'kick', 'rob'].includes(queued) && fight.foes.some(f => f.open); };
function strikeOn(dt) {
  const me = fight.me, b = me.blow, before = b.p, hug = b.mode === 'steal', { hit, end } = hug ? HUG : BLOW, home = b.off && rewind(b, dt);
  if (!b.off) b.t += dt;
  if (!b.done) {
    b.p = hug ? Ease.quadIn(clamp((b.t - HUG.open) / (hit - HUG.open), 0, 1)) : Ease.cubicOut(Math.min(1, b.t / hit));
    b.was = before;
  }
  if (b.off ? !home : !b.done || b.t < end && !(b.t >= hit && grabNow(b))) return;   // 화면이 끊겨도 다 뻗은 주먹은 한 번 보고 끝냅니다
  me.blow = null;
  next();
}
const ARM_R = 7.75;                           // 팔 굵기의 절반
const offLine = (p, a, b) => {                // 점과 선분의 거리
  const x = b.x - a.x, y = b.y - a.y, k = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
  return Math.hypot(p.x - a.x - x * k, p.y - a.y - y * k);
};
function touchesArm(at, foe) {                // 파래진 팔에만 판정이 있습니다
  const { shoulder, joint, hand } = armsOf(foe)[foe.openHand];
  return Math.min(offLine(at, shoulder, joint), offLine(at, joint, hand)) < FIST_R + ARM_R || dist(at, hand) < FIST_R + handR(foe);
}
function punchHit() {                         // 나와 적이 다 움직인 뒤에, 주먹이 지나온 길을 잘게 나누어 봅니다
  const { me } = fight, b = me.blow, n = 12;
  if (!b || b.done || b.off || b.was === undefined) return;
  if (b.mode === 'steal') { hugHit(b); return; }
  if (b.mode === 'sway' || b.mode === 'snatch' || b.mode === 'rob') { swayHit(b); return; }
  const now = myFist(b.p);
  for (let i = 1; i <= n; i++) {
    const at = vec(mix(b.at.x, now.x, i / n), mix(b.at.y, now.y, i / n)), cuts = f => me.tool === 'dagger' && touchesTool(foeHead(f), 'blade', at, bladeAngle(mix(b.was, b.p, i / n)), HELD_SCALE);
    const foe = b.mode === 'throw' || b.body ? null : fight.foes.find(f => f.open && (touchesArm(at, f) || me.tool === 'dagger' && bladeOnArm(at, bladeAngle(mix(b.was, b.p, i / n)), f))) ?? fight.foes.find(f => cuts(f) || dist(at, foeHead(f)) < FIST_R + HEAD_R * f.size);
    if (!foe) continue;
    Object.assign(b, { done: true, far: mix(b.was, b.p, i / n) });
    land(foe, me.angle, me.tool === 'dagger' && 'stab');
    return;
  }
  b.at = now;
  if (b.p >= 1) { b.done = b.back = true; if (b.body) pull(b.body); }
}
/* 맞은 적은 걷거나 쉬거나 당기거나 거두던 중이거나 모두 비틀거리고, 그동안 또 맞으면 더 비틀거립니다. 이미 뻗은 공격만 끊기지 않습니다.
   한 명을 계속 때려 묶어 둘 수 있지만, 그동안 다른 적은 막지 못합니다. */
function land(foe, angle, cut = null) {       // cut은 칼이나 총에 맞은 것('stab', 'thrown', 'shot'). 던진 칼과 총은 버티는 수와 상관없이 끝내고, 찌르기는 이번에 죽을 적만 끝냅니다
  const me = fight.me, at = headOf(foe);
  if (foe.open) { me.tool === 'pistol' || me.tool === 'bat' ? whip(foe) : me.tool ? sever(foe) : toss(foe); return; }
  if (cut === 'stab' && !fatal(foe)) { gash(foe, angle, SWING.slice.push); return; }   // 찌르러 나간 손에 다른 적이 끼어들었을 때
  if (cut === 'stab' && foe.down) { cut = 'shot'; splashAt(at, angle, 14); sound.stab(); }   // 누운 적은 그 자리에서 찔러 끝냅니다
  if (cut === 'stab') { gut(foe, angle); return; }
  foe.hp = cut ? 0 : foe.hp - 1;
  foe.flash = 0.12;
  if (foe.act?.phase !== 'out') {
    foe.push = polar(vec(0, 0), angle, 20);
    Object.assign(foe, { stun: foe.def.daze, act: null, turn: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0 });
  }
  sparkAt(at, angle, 5, COLOR.ink);
  sound.land();
  if (foe.hp > 0) return;
  drop(foe, cut, angle);
}
/* 업어치기: 확 끌어당기며 등을 돌리고(pull), 어깨 위로 거꾸로 뒤집어 넘겨(flip), 바닥에 메친 채 잠깐 누릅니다(hold).
   버티는 수와 상관없이 끝납니다. 칼이나 총을 든 적이면 손목을 쥔 채 빼앗아, 메친 뒤 오른손에 고쳐 쥡니다. 메치는 동안 발과 머리는 제자리에 멈춥니다.
   무적이 아닙니다. 그동안 발이 묶이고 피하지도 못하는데 다른 적은 평소처럼 덤벼서, 여유가 있을 때 쓰는 기술입니다. 급할 때는 붙들어 끝내는 QQ가 낫습니다. 맞아도 끝까지 메치고, 쓰러지면 놓칩니다(loseGrip). */
const TOSS = { pull: 0.13, flip: 0.27, hold: 0.14, near: 30, far: 116 };   // 세 토막의 시간, 끌어당긴 거리, 떨어지는 거리
function toss(foe) {
  const me = fight.me, turn = aimAt(me, foe), prize = drop(foe);   // prize는 방금 놓친 무기. 바닥 대신 내 손으로 옵니다
  fight.knives = fight.knives.filter(o => o !== prize);
  for (const o of fight.foes) o.open = 0;     // 한 번에 한 명만 메칩니다. 다음 사람은 다시 흘려야 합니다
  const body = fight.bodies.at(-1), grip = foe.openHand, side = -grip;   // 잡은 팔(grip)을 같은 쪽 어깨에 걸치고, 그 안쪽으로 돌아 들어갑니다
  Object.assign(body, { pose: LAID, side: 1, grip, flip: 0, angle: turn + Math.PI, toss: { t: 0, turn, side, from: dist(me, foe), go: 0, prize } });
  Object.assign(me, { grab: body, blow: null, queued: false, vx: 0, vy: 0 });
  sparkAt(headOf(foe), turn, 8, COLOR.orange);
  sound.land();
}
function runToss(dt) {
  const me = fight.me, o = me.grab;
  if (!o) return;
  const { toss } = o, before = toss.t, over = toss.t += dt, away = toss.turn + Math.PI;   // away는 넘기는 쪽, go는 그쪽으로 나간 거리
  const pull = Ease.quadIn(Math.min(1, over / TOSS.pull)), x = clamp((over - TOSS.pull) / TOSS.flip, 0, 1), flip = 0.45 * x + 0.55 * x * x;
  if (before < TOSS.pull && over >= TOSS.pull) sound.swing();
  me.angle = toss.turn + toss.side * Math.PI * Ease.cubicInOut(Math.min(1, over / (TOSS.pull + TOSS.flip * 0.5)));
  if (!toss.down) {
    toss.go = over < TOSS.pull ? -mix(toss.from, TOSS.near, pull) : mix(-TOSS.near, TOSS.far, flip);
    Object.assign(o, polar(polar(me, away, toss.go), away + TAU / 4, -toss.side * 13 * Math.sin(Math.PI * flip)), { flip: flip * 0.75, size: 1 + 0.32 * Math.sin(Math.PI * flip) });
    fence(o);
  }
  if (x === 1 && !toss.down) {
    toss.down = true;
    Object.assign(o, { size: 1, t: DROP_TIME });
    sound.slam();
    sound.counter();
    for (let i = 0; i < 12; i++) sparkAt(o, i * TAU / 12, 2, COLOR.dead);
  }
  if (over < TOSS.pull + TOSS.flip + TOSS.hold) return;
  if (toss.prize) { Object.assign(me, { tool: toss.prize.tool, rounds: toss.prize.rounds ?? 0, hand: 1 }); sound.ready(); }
  o.toss = me.grab = null;
  next();
}
function loseGrip() {                         // 메치다 내가 쓰러지면, 넘기던 적은 그 자리에 떨어지고 뺏던 무기는 그 옆에 떨어집니다
  const { me } = fight, o = me.grab;
  if (!o) return;
  const { prize, down } = o.toss;
  Object.assign(o, { toss: null, flip: 0.75, size: 1, ...(!down && { t: DROP_TIME }) });
  if (!down) sound.slam();
  if (prize) { const to = polar(o, o.angle + TAU / 4, 40); fence(to); layKnife({ ...prize, x: o.x, y: o.y, from: vec(o.x, o.y), to, t: 0 }); }
  me.grab = null;
}
/* 메칠 때 내 손: 바깥 손은 적의 손목을 쥐고 끝까지 당기고, 팔을 걸친 쪽 손은 그 팔 밑으로 파고들어 어깨에 멥니다.
   메친 뒤에는 손목만 쥐고, 멘 손은 풀어서 몸을 버팁니다. */
function gripHands(chest) {
  const me = fight.me, o = me.grab, { arms } = poseOf(o), [near, wrist] = arms[o.grip > 0 ? 1 : 0], size = 2.8 * o.size;
  const on = (x, y) => { const p = polar(polar(o, o.angle, x * size), o.angle + TAU / 4, y * size); return polar(chest, aimAt(chest, p), Math.min(112, dist(chest, p))); };
  const brace = polar(chest, me.angle + TAU / 4, o.grip * 46);
  return { [-o.grip]: on(...wrist), [o.grip]: o.toss.down ? brace : on(near[0] * 0.7, near[1]) };
}
/* 위에서 본 공중제비. flip은 돈 바퀴 수로, 0은 선 것, 0.25는 머리부터 엎어진 것, 0.5는 거꾸로 선 것, 0.75는 등으로 누운 것입니다.
   선 몸은 위에서 보면 짧고 누우면 길어서, 몸의 길이만 그만큼 줄였다 늘입니다. */
function flipped(turn, grip) {
  const long = Math.sin(turn * TAU), lie = Math.min(1, turn / 0.2), { torso, head, arms, legs } = blend(STAND, LAID, lie), held = [[10, grip * 11], [25, grip * 8]], k = mix(1, long, lie), shrink = ([x, y]) => [x * k, y];
  return { torso: torso.map(x => x * k), head: shrink(head), arms: arms.map((a, i) => (i === (grip > 0 ? 1 : 0) ? held : a).map(shrink)), legs: legs.map(a => a.map(shrink)) };
}
// 때리는 도중에 누른 것은 끝나자마자 나갑니다. queued는 주먹이면 true, 발이면 'kick', E면 'hand', F면 'rob'(뺏기)이나 'pick'(줍기)이나 'lay'(내려놓기)
function next() {
  const { me } = fight, { queued } = me;
  me.queued = false;
  if (queued) queued === 'kick' ? kick() : queued === 'hand' ? useHand() : typeof queued === 'string' ? pickUp(queued) : strike();
}
/* 팔이 파란 적에게는 누구든, 내가 무엇을 쥐었든 똑같습니다. Q는 팔을 꺾어 붙들고(seize), F는 무기를 뺏으며 밀쳐 냅니다(steal). 뺏긴 적은 맨주먹으로 싸웁니다.
   E는 두 팔을 벌렸다가 끌어안아(hugHit), 팔이 파란 적은 무엇을 들었든 붙잡아 앞에 세우고(seize), 팔이 파랗지 않은 적은 뿌리칩니다(shrugOff).
   칼을 쥐면 때리기가 긋기와 찌르기로 바뀌고 두 번에 쓰러뜨립니다. 다시 누르면 마우스 쪽으로 던지고, 맞은 적은 한 번에 쓰러집니다.
   쓰러진 적에게 꽂힌 칼과 빗나간 칼, 쓰러진 적이 놓친 칼은 가까이서 F로 집어 다시 씁니다(pickUp).
   총을 쥐면 때리기가 쏘기로 바뀌고, 맞은 적은 한 발에 쓰러집니다. 던진 총은 주먹 한 대만큼만 아픕니다.
   몽둥이를 쥐면 때리기가 넓게 휘두르기로 바뀌어, 닿은 적을 모두 밀쳐 냅니다. 주먹만큼만 아프고, 닳지 않습니다. 던진 몽둥이도 한 대만큼 깎고 밀쳐 냅니다.
   무엇을 쥐었든 파란 팔이 있으면 E는 던지지 않고 그 적을 붙잡습니다. 칼이나 몽둥이를 쥐고 붙잡으면 적의 무기는 바닥에 떨어집니다. 총을 쥐고 총 든 적을 붙잡으면 쥐던 총은 옆에 버리고 그 총으로 바꿉니다. 팔을 꺾어 붙든 채 F를 누르면 그 손의 무기와 맞바꿉니다(trade). */
const STEEL = { reach: 48, far: 620, fly: 1.1, pull: 100 };   // 찌를 때 가슴에서 손까지, 던진 칼이 나는 거리와 시간, 꽂힌 칼을 뽑을 수 있는 거리
const TWIST = { bend: 0.08, end: 0.22, near: 108 };   // 손목을 꺾어 무기를 빼내며 밀치는 때, 무기를 고쳐 쥐고 풀려나는 때, 멀리 있던 적을 끌어당긴 거리
const holding = () => !!(fight.me.grab || fight.me.twist || fight.me.gut || fight.me.cut || fight.me.whip || fight.me.duel || fight.me.stagger);   // 업어치거나 칼을 뺏거나 칼로 끝내거나, 뿌리쳐져 굳은 동안. 걷거나 때리지 못합니다
const guarded = () => holding() && !fight.me.duel?.plain && !fight.me.grab && !fight.me.gut && !fight.me.stagger;   // 그중 맞지 않는 동안. 업어치는 동안과 거두는 팔을 베는 동안과 칼로 찌르고 뽑는 동안과 뿌리쳐져 굳은 동안은 다른 적에게 그대로 드러납니다
const edged = () => bladed(fight.me.tool);
const bladed = tool => tool === 'dagger' || tool === 'katana';
const melee = () => !!fight.me.tool && fight.me.tool !== 'pistol';   // 칼이나 몽둥이를 쥐었는지
const counted = tool => tool === 'pistol' || tool === 'katana';   // 쓸 수 있는 수가 정해진 무기
const armed = foe => !!foe.def.tool;          // 뺏을 무기를 든 적
const steelAngle = (p, tool = fight.me.tool) => fight.me.angle - (tool === 'katana' ? 0.16 : tool === 'bat' ? 0.4 : 0.5) * (1 - p);   // 쥔 칼이나 몽둥이의 방향. 겨눌 때는 안쪽을 보고, 찌르면 곧아집니다
const worth = (tool, rounds = 0) => tool !== fight.me.tool || !RULES.endless && rounds > fight.me.rounds;   // 쥔 것과 바꿀 만한 무기인지. 같은 무기는 더 오래 쓸 수 있을 때만입니다
// 지금 F로 집을 수 있는 무기. 쓰러진 적에게 꽂혔거나 바닥에 떨어진 것입니다. 파랗게 보입니다. 빈 총은 맨 나중이고, 무기를 쥐고 있으면 바꿀 것 없는 같은 무기는 빼고 봅니다
function stuckKnife() {
  const me = fight.me;
  if (me.shield || fight.lost || holding()) return null;
  return looseArms().filter(o => dist(me, o) < STEEL.pull && (!me.tool || worth(kindOf(o), o.rounds))).sort((a, b) => (a.rounds === 0) - (b.rounds === 0) || dist(me, a) - dist(me, b))[0] ?? null;
}
function pull(body) {
  if (body.pulled) return;
  body.pulled = true;
  fight.knives = fight.knives.filter(o => o !== body);
  Object.assign(fight.me, { tool: body.stuck ?? body.tool, rounds: body.rounds ?? 0, raise: { t: 0 } });
  sparkAt(body, aimAt(body, fight.me), 6, COLOR.orange);
  sound.ready();
}
/* 뺏기와 줍기와 내려놓기(F): 파란 팔이 있으면 그 적의 무기를 뺏으며 밀쳐 냅니다(steal). 없으면 파랗게 보이는 무기로 손을 뻗어 집습니다. 무기를 쥐고 있으면 그 자리에 내려놓고 바꿔 듭니다. 집을 것이 없으면 쥔 무기를 옆에 내려놓고 맨손이 됩니다.
   때리는 도중에 누르면, 누를 때 하려던 것(plan)을 끝나고 나서 합니다. 바꿔 들려다 멀어졌다고 쥔 것을 내려놓지는 않습니다. */
function pickUp(plan) {
  const { me } = fight, item = plan === 'lay' ? null : stuckKnife();
  if (me.shield && !fight.lost) { trade(); return; }   // 팔을 꺾어 붙들었으면 그 손의 무기와 맞바꿉니다
  if (fight.lost || holding()) return;
  if (!plan && waitBlue('pick')) return;
  const blue = (!plan || plan === 'rob') && blueNear();
  if (blue) {
    letLoose();
    if (me.blow || me.hurl || me.pitch || me.kick || me.swing) { me.queued = 'rob'; return; }
    keepOpen();
    blue.openHand = blue.def.tool ? blue.hand : blue.openHand;
    Object.assign(me, { angle: aimAt(me, blue), hand: me.tool ? -1 : 1 });
    me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'rob', foe: blue, at: myFist(0) };
    sound.slip();
    return;
  }
  if (plan === 'rob' || !item && (plan === 'pick' || !me.tool)) return;
  if (me.blow || me.hurl || me.pitch || me.kick || me.swing) { me.queued = item ? 'pick' : 'lay'; return; }
  if (!item) { layDown(); return; }
  fight.on = true;                            // 대치 중에 내려놓은 무기로 다시 손을 뻗으면 싸움이 시작됩니다
  if (me.tool) putDown();
  Object.assign(me, { tool: null, shot: null, raise: null, lay: null, angle: aimAt(me, item), hand: 1 });
  endSlip(me.slip);
  sound.slip();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode: 'pick', body: item, at: myFist(0) };
}
const restSlant = () => { const { me } = fight; return me.tool === 'pistol' ? gripOf(me).angle : (me.tool === 'katana' ? swordRest().angle : steelAngle(0)) + (me.splay ?? 0) + 1.2 * me.up; };   // 쥐고만 있는 무기의 그려진 방향
function putDown(angle = restSlant()) {       // 쥔 무기를 옆에 내려놓습니다. 남은 총탄과 내구도는 그대로이고, 다시 주울 수 있습니다
  const { me } = fight, { tool, rounds } = me, from = handsOf(me, chestOf(me))[1], to = polar(polar(me, me.angle, 14), me.angle + TAU / 4, 50);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle, from, to, t: 0, tool, rounds: counted(tool) ? rounds : undefined, mine: true });
  return { from, to };
}
/* 내려놓는 손: 쥔 채로 바닥까지 갔다가(down), 놓고 제자리로 돌아옵니다(end). 보이기만 하는 것이라 그동안에도 걷고, 피하고, 때릴 수 있습니다. 회피도 끊지 않습니다. */
const LAY = { down: 0.11, end: 0.3 };
function layDown() {
  const { me } = fight, reach = reachOf(me);
  Object.assign(me, { lay: { t: 0, reach, ...putDown() }, tool: null, shot: null, raise: null, hand: 1 });
  sound.lay();
}
function layOn(dt) {
  const { me } = fight;
  if (me.lay && (me.lay.t += dt) >= LAY.end) me.lay = null;
}
function layHands({ t, from, to, reach }, hands) {   // 오른손은 무기를 따라갔다가, 왼손은 받치던 자리에서 돌아옵니다
  const { me } = fight, at = blend(from, to, Math.min(t, LAY.down) / DROP.knee);
  return { [-1]: blend(offBody(me, reach[-1]), hands[-1], Ease.cubicOut(Math.min(1, t / 0.15))), 1: blend(at, hands[1], Ease.cubicInOut(clamp((t - LAY.down) / (LAY.end - LAY.down), 0, 1))) };
}
function useHand() {
  const me = fight.me;
  if (fight.lost || holding()) return;
  fight.on = true;
  if (me.shield) { if (me.shield.snap === undefined && !me.shield.spin && !me.shield.cast && !me.shield.trade) whirl(); return; }   // 붙잡은 적은 어떻게 붙잡았든 휘돌려 던집니다
  if (waitBlue('hand')) return;
  const blue = blueNear();
  if (blue) letLoose();
  if (me.blow || me.hurl || me.pitch || me.kick || me.swing) { me.queued = 'hand'; return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  if (blue) me.angle = aimAt(me, blue);       // 파란 팔이 있으면 무엇을 쥐었든 던지지 않고 그 적을 붙잡습니다
  endSlip(me.slip);
  keepOpen();
  const mode = me.tool && !blue ? 'throw' : 'steal';
  me.hand = 1;
  if (mode === 'throw' && me.tool !== 'dagger') {   // 크게 당겼다가 던집니다. rest는 당기기 시작하는 손의 자리(앞으로, 옆으로)와 칼의 방향입니다
    const chest = chestOf(me), { at, angle } = me.tool === 'katana' ? swordRest() : restOf(me.tool), far = dist(chest, at), way = aimAt(chest, at) - me.angle;
    Object.assign(me, { shot: null, raise: null, pitch: { t: 0, angle: me.angle, tool: me.tool, rest: [far * Math.cos(way), far * Math.sin(way), bend(me.angle, angle)] } });
    return;
  }
  if (mode === 'throw') {
    const from = polar(chestOf(me), me.angle, 40);
    fight.shots.push({ mine: true, tool: me.tool, from, to: polar(from, me.angle, STEEL.far), angle: me.angle, t: 0, time: STEEL.fly, x: from.x, y: from.y });
    me.tool = null;
    sound.swing();
  } else sound.slip();
  me.blow = { t: 0, p: 0, far: 1, done: false, mode, foe: mode === 'steal' ? blue : null, at: myFist(0), reach: reachOf(me) };   // reach는 두 손이 있던 자리. 총을 비틀던 손은 거기서부터 벌립니다
}
/* 크게 던지기: 당기는 동안에는(back까지) 마우스를 따라 겨누고, 팔이 앞으로 다 뻗는 순간 놓습니다(out). 옆으로 도는 휘두르기(Q)와 달리 보는 쪽의 한 줄 위에서만 움직입니다.
   총은 머리 뒤로 번쩍 치켜들었다가 위에서 아래로 곧게 내리꽂듯 뿌립니다.
   몽둥이는 어깨 뒤로 뺐다가 빙글빙글 돌게 뿌립니다. 맞은 적은 총에 맞은 것처럼 무기를 놓치고, 더 멀리 밀려납니다.
   일본도는 칼끝을 앞으로 둔 채 팔을 어깨 뒤로 훅 빼며 몸을 틀었다가, 창처럼 온몸으로 던집니다. 던질 때마다 내구도가 하나 답니다. */
const PITCH = {                               // end 풀려나는 때, twist 어깨가 틀어지는 각도, fly 날아가는 시간, path 다 당긴 손, 놓는 손, 놓고 난 손의 자리(앞으로, 옆으로)
  pistol: { back: 0.2, out: 0.27, end: 0.6, twist: 0.3, fly: 0.7, path: [[-44, 25], [80, 4], [58, -6]] },
  bat: { back: 0.2, out: 0.28, end: 0.62, twist: 0.6, fly: 0.75, path: [[-50, 32], [80, 4], [56, -14]] },
  katana: { back: 0.25, out: 0.32, end: 0.68, twist: 0.85, fly: 0.6, path: [[-64, 33], [88, 5], [56, -20]] },
};
const pitchLean = ({ t, tool }) => { const { back, out, end } = PITCH[tool]; return t < back ? -30 : mix(48, 8, clamp((t - out) / (end - out), 0, 1)); };   // 뒤로 젖혔다가 앞으로 쏟아집니다
function pitchPose({ t, angle, tool, rest }) {   // 던지는 손의 자리, 치켜든 높이(lift 0~1, 높을수록 크게 그림), 총이 눕고 선 정도(tip 1은 앞을 향함, 0은 곧추섬, -1은 뒤를 향함), 어깨가 틀어진 정도
  const { back, out, end, path } = PITCH[tool], k = (from, till) => clamp((t - from) / (till - from), 0, 1), a = Ease.cubicOut(k(0, back)), b = Ease.quadIn(k(back, out)), c = Ease.quadOut(k(out, out + 0.1)), d = Ease.cubicInOut(k(out + 0.15, end));
  const [ahead, aside] = [32, 15].map((home, i) => mix(mix(mix(mix(rest[i], path[0][i], a), path[1][i], b), path[2][i], c), home, d)), up = b > 0 ? Math.sin(Math.PI * (0.5 + b / 2)) : a, gun = tool === 'pistol';
  return { at: polar(polar(chestOf(fight.me), angle, ahead), angle + TAU / 4, aside), angle: angle + rest[2] * (1 - a), lift: gun ? up : up * 0.4, tip: gun ? Math.cos(b > 0 ? 2.3 * (1 - b) : 2.3 * a) : 1, twist: (b > 0 ? mix(1, -1, b) : a) * (1 - d), free: a * (1 - b) };
}
function pitchOn(dt) {
  const { me } = fight, w = me.pitch, t = w.t, { back, out, end, twist, fly } = PITCH[w.tool];
  if (w.off) { if (rewind(w, dt)) { me.pitch = null; next(); } return; }
  w.t += dt;
  if (w.t < back && !pointer.touch && pointer.seen) w.angle = mouseAngle();
  if (t < back && w.t >= back) sound.heave();
  me.angle = w.angle + twist * pitchPose(w).twist;
  if (t < out && w.t >= out) {
    const chest = chestOf(me), from = polar(chest, w.angle, 70);   // 날아가는 길은 가슴에서부터 살펴서, 바짝 붙은 적도 맞습니다
    fight.shots.push({ mine: true, tool: w.tool, rounds: counted(w.tool) ? me.rounds - (w.tool === 'katana' && !RULES.endless ? 1 : 0) : undefined, from, to: polar(from, w.angle, STEEL.far), angle: w.angle, t: 0, time: fly, x: chest.x, y: chest.y });
    me.tool = null;
    w.tool === 'katana' ? sound.slash() : sound.swing();
  }
  if (w.t < end) return;
  Object.assign(me, { angle: w.angle, pitch: null });
  next();
}
function takeTool(tool) {                     // 위쪽 단추로 무기를 꺼내 쥐고, 같은 것을 쥐고 있으면 넣습니다. 꺼낸 권총은 가득 차 있습니다. 때리거나 메치는 도중에는 바꾸지 않습니다
  const me = fight.me;
  if (fight.lost || holding() || me.shield || me.blow || me.hurl || me.pitch || me.kick || me.swing) return;
  me.tool = me.tool === tool ? null : tool;
  Object.assign(me, { rounds: me.tool === 'pistol' ? FOES.gun.ammo : me.tool === 'katana' ? FOES.katana.ammo : 0, shot: null, raise: me.tool === 'pistol' && !stopped() ? { t: 0 } : null, queued: false });
  sound.ready();
}
/* 뺏고 밀치기(파란 팔에 F): 순식간에 손목을 꺾어 무기를 빼내며 밀쳐 넘어뜨립니다. 뺏은 무기는 내 손에 오고, 쥐던 무기는 바닥에 떨어집니다.
   맨손인 적은 밀치기만 합니다. 이때는 쥐던 무기를 그대로 쥐고 빈 왼손만 씁니다(kept). 총은 슬라이드를 당겼다 놓고(차카닥) 바로 그 적을 겨눕니다(snatch).
   손이 닿은 뒤부터 풀려날 때까지 무적입니다. */
const SNATCH = { shove: 0.13, pull: 0.15, back: 0.19, snap: 0.23, aim: 0.32, stun: 1.1, far: 150 };   // 밀치는 때, 가슴 앞으로 가져오는 때, 슬라이드를 다 당긴 때, 놓는 때, 겨누는 때, 적이 비틀거리는 시간, 손이 닿는 거리
const foesAhead = angle => fight.foes.filter(f => !f.down && Math.abs(bend(angle, aimAt(fight.me, f))) < 0.6).sort((a, b) => dist(fight.me, a) - dist(fight.me, b));   // 그쪽에 서 있는 적들을 가까운 순서로
function gunAhead(angle) {                    // 그쪽에서 가장 가까운 적이 손 닿는 곳의 총 든 적이면 그 적
  const [foe] = foesAhead(angle);
  return foe?.type === 'gun' && dist(fight.me, foe) < SNATCH.far ? foe : null;
}
function snatchPose({ t, hold, turn }) {      // 빼낸 총을 쥔 손(at), 총의 방향, 슬라이드가 밀린 정도, 왼손(left)
  const { me } = fight, chest = chestOf(me), k = (from, till) => clamp((t - from) / (till - from), 0, 1);
  const near = polar(polar(chest, turn, 42), turn + TAU / 4, 8), aim = polar(chest, turn, GUN.hold), a = Ease.cubicOut(k(TWIST.bend, SNATCH.pull)), b = Ease.backOut(k(SNATCH.snap + 0.02, SNATCH.aim));
  const slide = t < SNATCH.snap ? Ease.quadOut(k(SNATCH.pull, SNATCH.back)) : 1 - k(SNATCH.snap, SNATCH.snap + 0.025);
  const at = vec(mix(mix(hold.x, near.x, a), aim.x, b), mix(mix(hold.y, near.y, a), aim.y, b)), angle = turn + mix(mix(1.1, -0.45, a), 0, b);
  const push = polar(chest, turn, 24 + 52 * Math.sin(Math.PI * k(TWIST.bend, SNATCH.shove))), rack = polar(at, angle, 14 - 24 * slide), brace = polar(polar(at, angle, -7), angle - TAU / 4, 10), c = k(SNATCH.shove - 0.03, SNATCH.pull), d = k(SNATCH.snap, SNATCH.snap + 0.08);
  return { at, angle, slide, racking: t > SNATCH.shove && t < SNATCH.snap + 0.04, left: vec(mix(mix(push.x, rack.x, c), brace.x, d), mix(mix(push.y, rack.y, c), brace.y, d)) };
}
function steal(foe) {
  const me = fight.me, snatch = foe.type === 'gun', kept = !armed(foe), turn = aimAt(me, foe), reach = reachOf(me), { hand } = armsOf(foe)[foe.openHand], slant = slantOf(foe);
  if (me.tool && !kept) { putDown(); Object.assign(me, { tool: null }); }   // 쥐던 것은 버리고 뺏은 것을 씁니다
  Object.assign(me, { shot: null, raise: null, hand: 1 });
  for (const o of fight.foes) o.open = 0;     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { act: null, swept: null, turn: false, stun: TWIST.end + foe.def.daze, vx: 0, vy: 0 });
  Object.assign(me, { blow: null, queued: false, vx: 0, vy: 0, twist: { t: 0, foe, turn, look: foe.angle, side: -foe.openHand, slant, slew: bend(slant, turn + foe.openHand * (snatch ? 1.1 : 1.5)), from: hand, hold: hand, start: vec(foe.x, foe.y), to: polar(me, turn, Math.min(dist(me, foe), TWIST.near)), got: false, snatch, kept, reach } });   // hold는 잡힌 손목의 자리, slant와 slew는 뺏기 전 무기의 방향과 빼내며 도는 각도
  sound.land();
}
function twistOn(dt) {
  const me = fight.me, w = me.twist, { foe, side } = w;
  w.t += dt;
  const p = Ease.cubicOut(Math.min(1, w.t / TWIST.bend));
  me.angle = w.snatch && w.got ? turnTo(me.angle, w.turn, easeTo(dt, 25)) : w.turn + side * 0.5 * p;
  w.hold = blend(w.from, polar(chestOf(me), w.turn + side * 0.75 * p, 52), Ease.cubicOut(Math.min(1, w.t / 0.08)));
  if (!w.got) Object.assign(foe, blend(w.start, w.to, p), { angle: w.look - side * 0.6 * p });   // 손목이 당기고 꺾이는 쪽으로 몸이 딸려 갑니다
  if (w.t >= TWIST.bend && !w.got) {
    w.got = true;
    if (w.kept) disarm(foe); else Object.assign(me, { tool: foe.def.tool, rounds: foe.rounds ?? 0 });
    Object.assign(foe, { ...bared(foe), hand: 1,
      stun: Math.max(w.snatch ? SNATCH.stun : KICK.stun, foe.def.daze), rest: 0.3 + Math.random() * 0.5, push: polar(vec(0, 0), w.turn, KICK.push), flung: true });   // 빼내면서 발로 찬 것만큼 멀리 밀칩니다
    topple(foe, w.turn);
    sparkAt(w.hold, w.turn, 8, COLOR.orange);
    sound.counter();
  }
  if (w.snatch && !w.racked && w.t >= SNATCH.pull) { w.racked = true; sound.rack(); }
  if (w.snatch && !w.snapped && w.t >= SNATCH.snap) { w.snapped = true; sound.snap(); }
  if (w.t < (w.snatch ? SNATCH.aim : TWIST.end)) return;
  me.twist = null;
  next();
}
/* 찌르기: 적의 어깨를 잡아 확 끌어당기며 배에 끝까지 박고(sink), 적이 칼 위로 허리를 꺾은 채 멎었다가, 물린 칼을 떨며 당기다가(tug), 팍 뽑으면(hold~out) 배를 감싸고 무너집니다.
   모두 닿은 순간부터 잰 때이고, end에 풀려납니다. 그동안 발이 묶이고 무적도 아니라서, 다른 적에게 맞을 수 있습니다. Space로 고개를 빼면 피합니다. */
const GUT = { sink: 0.06, tug: 0.3, hold: 0.45, out: 0.51, end: 0.75, again: 0.27, near: 88 };   // near는 끌어당긴 뒤의 거리
function gut(foe, turn) {
  const me = fight.me, far = dist(me, foe), way = aimAt(me, foe), form = me.blow?.form ?? nextForm(), start = me.swing ? swingPose(me.swing) : { at: myFist(me.blow?.far ?? 1), angle: bladeAngle(me.blow?.far ?? 1) };   // 긋던 칼이 이번에 죽을 적에 닿았으면 그 자리에서 이어서 찌릅니다
  Object.assign(foe, { act: null, swept: null, turn: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { hand: 1, vx: 0, vy: 0, queued: false, gut: { t: 0, foe, form, late: form.twice ? 0.12 : 0, turn: way, from: vec(foe.x, foe.y), to: polar(me, way, Math.min(far, GUT.near)), start: start.at, slant: start.angle, deep: false, again: false, freed: false } });
  me.blow = me.swing = null;
}
function gutPose({ t, from, to, turn: way, start, slant, form, late }) {   // 칼을 쥔 손의 자리, 칼의 방향, 박혀 있는지. 그림이 씁니다
  const { me } = fight, turn = way + form.dir, sunk = Ease.quadIn(Math.min(1, t / GUT.sink)), out = Ease.cubicOut(clamp((t - GUT.hold - late) / (GUT.out - GUT.hold), 0, 1)), back = Ease.cubicInOut(clamp((t - GUT.out - late) / (GUT.end - GUT.out), 0, 1));
  const half = form.twice ? Math.sin(Math.PI * clamp((t - GUT.again + 0.12) / 0.12, 0, 1)) : 0;   // 두 번 찌를 때 반쯤 뺐다가 다시 박습니다
  const hit = form.twice && t >= GUT.again ? GUT.again : GUT.sink, jolt = t > hit && !out ? Math.sin((t - hit) * 110) * 5 * Math.max(0, 1 - (t - hit) / 0.15) ** 2 - half * 34 : 0;
  const pull = Ease.quadIn(clamp((t - GUT.tug - late) / (GUT.hold - GUT.tug), 0, 1)), body = polar(to, turn + Math.PI, pull * 9 + (pull && !out ? Math.sin(t * 95) * 1.6 * pull : 0));   // 물린 칼에 적의 몸까지 딸려 옵니다   // 박힌 순간의 충격이 손에 남아 잦아듭니다
  const grip = polar(body, turn + Math.PI, 24 - jolt), at = vec(mix(mix(start.x, grip.x, sunk), polar(grip, turn + Math.PI, 52).x, out), mix(mix(start.y, grip.y, sunk), polar(grip, turn + Math.PI, 52).y, out));
  const rest = polar(polar(chestOf(me), me.angle, 32), me.angle + TAU / 4, 15);
  return { at: vec(mix(at.x, rest.x, back), mix(at.y, rest.y, back)), angle: turnTo(turnTo(slant, turn, sunk), steelAngle(0), back), stuck: sunk === 1 && !out && half < 0.15, back, foe: vec(mix(from.x, body.x, sunk), mix(from.y, body.y, sunk)) };
}
function gutOn(dt) {
  const me = fight.me, w = me.gut, { foe, turn, to, form, late } = w, into = turn + form.dir;
  w.t += dt;
  me.angle = turn;
  if (!w.freed) {
    Object.assign(foe, gutPose(w).foe);
    foe.angle = turnTo(foe.angle, turn + Math.PI + (form.wring && w.t > 0.2 ? -0.75 : form.fold), easeTo(dt, 30));   // 칼 위로 허리가 꺾이며 머리가 내 어깨 너머로 넘어옵니다. 비틀 때는 반대쪽으로 돌아갑니다
  }
  if (!w.deep && w.t >= GUT.sink) {
    w.deep = true;
    foe.flash = 0.1;
    sparkAt(to, into, 12, COLOR.ink);
    splashAt(to, into, 9);
    sound.gut();
  }
  if (!w.tugged && w.t >= (form.wring ? 0.2 : GUT.tug + late)) { w.tugged = true; form.wring ? sound.wring() : sound.drag(); }
  if (form.twice && !w.again && w.t >= GUT.again) {
    w.again = true;
    foe.flash = 0.1;
    sparkAt(to, into, 10, COLOR.ink);
    splashAt(to, into, 6);
    sound.gut();
  }
  if (!w.freed && w.t >= GUT.hold + late) {
    w.freed = true;
    drop(foe, 'stab', foe.angle - Math.PI);
    splashAt(polar(to, into + Math.PI, 12), turn + Math.PI * (form.dir > 0.5 ? -0.75 : 0.75), 18);   // 뽑는 쪽으로, 내 몸을 비껴 튑니다
    sound.pull();
  }
  if (w.t < GUT.end + late) return;
  me.gut = null;
  next();
}
/* 동맥 끊기: 칼을 쥐고 파란 팔을 때리면, 업어치는 대신 빈손으로 손목을 잡아 옆으로 쭉 당겨 칼을 대고(pull),
   버티는 것을 부들부들 끌다가(bite), 확 찢어 끊습니다(slash). 적은 팔을 움켜쥐고 잠깐 버티다가 쓰러집니다.
   업어치기와 달리 다른 적의 파란 팔은 꺼지지 않아 이어서 그을 수 있습니다. */
const CUT = { pull: 0.13, bite: 0.31, slash: 0.38, end: 0.52, stand: 0.32 };   // 팔을 당겨 칼을 대는 때, 버티던 것이 터지는 때, 다 찢는 때, 풀려나는 때, 적이 팔을 움켜쥐고 버티는 시간
function bladeOnArm(at, angle, foe) {
  const { shoulder, joint, hand } = armsOf(foe)[foe.openHand];
  return [18, 36, 54].some(far => { const p = polar(at, angle, far); return Math.min(offLine(p, shoulder, joint), offLine(p, joint, hand)) < ARM_R + 4; });
}
function sever(foe) {
  const me = fight.me, { hand } = armsOf(foe)[foe.openHand], turn = aimAt(me, foe), side = foe.openHand;   // side는 칼을 쥐는 손. 당긴 팔의 반대쪽이라, 왼쪽이면 잠깐 바꿔 쥡니다
  for (const o of fight.foes) o.open = 0;     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, act: null, swept: null, turn: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, swing: null, queued: false, hand: 1, vx: 0, vy: 0, cut: { t: 0, foe, from: hand, turn, look: foe.angle, side, laid: false, split: false, done: false } });
  sound.land();
}
// 잡아당긴 손목(hold), 끊을 자리(spot), 칼을 쥔 손(at)과 칼의 방향. 팔은 두 사람의 머리 바깥쪽으로 당겨져 다 드러납니다
function cutPose({ t, foe, from, turn, side }) {
  const { me } = fight, chest = chestOf(me), out = turn - side * TAU / 4, q = Ease.cubicOut(Math.min(1, t / CUT.pull)), drag = clamp((t - CUT.pull) / (CUT.bite - CUT.pull), 0, 1), torn = Ease.expoOut(clamp((t - CUT.bite) / (CUT.slash - CUT.bite), 0, 1)), shake = torn ? 0 : Math.sin(t * 170) * drag, p = mix(0.4 * q + 0.14 * drag, 1, torn), back = Ease.cubicInOut(clamp((t - CUT.slash) / (CUT.end - CUT.slash), 0, 1));
  const wrist = polar(polar(chest, turn, 22 - 5 * drag + shake * 1.5), out, 80 + 5 * drag),   // 칼에 버티는 만큼 더 당깁니다
    hold = vec(mix(from.x, wrist.x, q), mix(from.y, wrist.y, q)), shoulder = polar(chestOf(foe), out, 24), spot = polar(wrist, aimAt(wrist, shoulder), 27);   // 잡은 손 바로 옆의 손목
  const rest = polar(polar(chest, me.angle, 32), me.angle + TAU / 4, 15), ready = 1 - Math.min(q, 1 - back);   // ready가 1이면 평소의 자리
  const angle = turn - side * mix(-0.9, 1.6, p) + shake * 0.05, at = polar(polar(spot, out, mix(-34, 40, p) + shake * 2.4), angle, -40);
  return { at: vec(mix(at.x, rest.x, ready), mix(at.y, rest.y, ready)), angle: turnTo(angle, steelAngle(0), ready), hold, spot, out, back };
}
function cutOn(dt) {
  const me = fight.me, w = me.cut, { foe, turn, side } = w;
  w.t += dt;
  me.angle = turn;
  const { hold, spot, out } = cutPose(w);
  if (!w.done) {
    foe.held = hold;
    foe.open = 1;                             // 끊기 전까지 팔은 파랗습니다
    foe.angle = turnTo(w.look, turn + Math.PI + side * 0.35, Math.min(1, w.t / CUT.pull));   // 당겨진 어깨가 딸려 나옵니다
  }
  if (!w.laid && w.t >= CUT.pull) { w.laid = true; splashAt(spot, out, 4); sound.stab(); sound.drag(); }   // 날이 파고듭니다
  if (w.laid && !w.split) foe.lean.x += Math.sin(w.t * 170) * 1.6;
  if (!w.split && w.t >= CUT.bite) {
    w.split = true;
    splashAt(spot, out, 32);                  // 찢은 쪽으로 뿌려집니다
    sound.rip();
    sound.cut();
  }
  if (!w.done && w.t >= CUT.slash) {
    w.done = true;
    takeLoot(drop(foe, 'sever', foe.angle), CUT.end - w.t, hold, foe.angle + 0.8);
  }
  if (w.t < CUT.end || looting()) return;
  me.cut = null;
  keepLoot();
  next();
}
/* 총이나 몽둥이로 때리기: 총이나 몽둥이를 쥐고 손이 닿는 파란 팔을 때리면, 빈손으로 그 팔을 잡아당기며(pull) 쥔 것으로 머리를 좌우로 깡(one), 깡(two) 때립니다. 온몸으로 한 번 크게 돌리는 Q와 달리, 팔만으로 짧게 오갑니다.
   버티는 수와 상관없이 끝나고, 총탄은 줄지 않습니다. 그동안 무적입니다. */
const WHIP = { pull: 0.12, one: 0.17, over: 0.28, two: 0.34, swing: 0.43, end: 0.57, near: 98, wide: 1.05, touch: 0.3, twist: 0.28 };   // 팔을 당기며 총을 빼 드는 때, 처음 맞는 때, 반대쪽으로 다 넘어간 때, 되돌아와 맞는 때, 다 휘두르는 때, 풀려나는 때, 끌어당긴 거리, 양쪽으로 벌어지는 각도, 머리에 닿는 각도, 어깨가 틀어지는 각도
const WHIP_BAT = { touch: 0.16, deep: 62 };   // 몽둥이로 할 때: 머리에 닿는 각도, 손에서 굵은 끝 한가운데까지의 거리. 몽둥이가 긴 만큼 손은 가까이에서 돕니다
function whip(foe) {
  const me = fight.me, turn = aimAt(me, foe), { hand } = armsOf(foe)[foe.openHand], side = foe.openHand;   // side는 총을 휘두르는 손. 잡은 팔의 반대쪽입니다
  for (const o of fight.foes) o.open = 0;     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: hand, open: 1, act: null, swept: null, turn: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  const near = Math.min(dist(me, foe), WHIP.near);
  Object.assign(me, { blow: null, shot: null, queued: false, hand: 1, vx: 0, vy: 0, whip: { t: 0, foe, from: hand, start: vec(foe.x, foe.y), to: polar(me, turn, near), far: Math.max(30, near - (me.tool === 'bat' ? WHIP_BAT.deep : 40)), bat: me.tool === 'bat', turn, side, look: foe.angle, spun: 0, done: false } });   // far는 총 쥔 손이 도는 거리. 총이 머리에 닿을 만큼입니다
  sound.land();
}
function whipPose({ t, from, far, turn, side, bat }) {   // 총이나 몽둥이를 쥔 손(at)과 그 방향, 잡은 손목(hold), 총이 가 있는 쪽(s가 +면 쥔 손의 바깥쪽)
  const { pull, one, over, two, swing, end, wide, touch } = bat ? { ...WHIP, ...WHIP_BAT } : WHIP, k = (a, b) => clamp((t - a) / (b - a), 0, 1), chest = chestOf(fight.me), q = Ease.cubicOut(k(0, pull)), back = Ease.cubicInOut(k(swing, end)), out = Math.min(q, 1 - back);
  const s = t < one ? mix(wide, touch, Ease.quadIn(k(pull, one))) : t < over ? mix(touch, -wide, Ease.cubicOut(k(one, over))) : t < two ? mix(-wide, -touch, Ease.quadIn(k(over, two))) : mix(-touch, wide, Ease.cubicOut(k(two, swing)));
  const swung = polar(chest, turn + side * s, far), { at: rest, angle } = bat ? restOf('bat') : { at: polar(chest, turn, GUN.hold), angle: turn }, wrist = polar(polar(chest, turn, 16), turn - side * TAU / 4, 40);
  return { at: vec(mix(rest.x, swung.x, out), mix(rest.y, swung.y, out)), angle: turn + side * s * 1.5 * out + bend(turn, angle) * (1 - out), hold: vec(mix(from.x, wrist.x, q), mix(from.y, wrist.y, q)), back, q, s: s * out };
}
function whipOn(dt) {
  const me = fight.me, w = me.whip, { foe, turn, side, start, to } = w, was = w.t;
  w.t += dt;
  const { hold, q, s } = whipPose(w), last = w.t >= WHIP.two;
  me.angle = turn + side * WHIP.twist * s;
  if (!w.done) Object.assign(foe, { held: hold, open: 1, angle: turnTo(foe.angle, w.look + side * w.spun, easeTo(dt, 30)), x: mix(start.x, to.x, q), y: mix(start.y, to.y, q) });
  if (!w.done && (last || was < WHIP.one && w.t >= WHIP.one)) {
    const head = foeHead(foe), way = turn + (last ? side : -side) * TAU / 4, at = polar(head, way + Math.PI, HEAD_R * foe.size);   // way는 총이 지나가는 쪽, at은 맞은 자리
    sparkAt(at, way, 10, COLOR.orange);
    splashAt(head, way, last ? 14 : 7);
    w.bat ? sound.bonk(last ? 0.85 : 1.1) : sound.clang(last ? 0.9 : 1.1);
    if (last) {
      w.done = true;
      takeLoot(drop(foe), WHIP.end - w.t, hold, foe.angle + 0.8);
      Object.assign(fight.bodies.at(-1), { angle: way - side * 0.5 });   // 마지막에 맞은 쪽으로 고꾸라집니다
    } else {                                  // 고개가 홱 돌아가고, 몸도 따라 틀어집니다
      w.spun = 0.55;
      Object.assign(foe, { flash: 0.1, lean: polar(foe.lean, way, 20) });
    }
  }
  if (w.t < WHIP.end || looting()) return;
  me.whip = me.raise = null;
  keepLoot();
  next();
}
/* 무기 바꿔 들기: 무기를 쥔 채 흘려서 받아친 적(손목 끊기, 총으로 때리기, 파란 팔에 일본도)이 무기를 들고 있었으면, 그것을 받아 쥐고 쥐던 것은 옆에 버립니다. 버린 것은 F로 다시 집을 수 있습니다.
   손목을 잡고 있었으면 그 손으로 건네받고, 베고 지나갔으면 튀어 올라 도는 것을 잡습니다. 하던 동작이 끝날 때 다 쥐므로 바로 이어서 쓸 수 있습니다.
   여럿을 베면 처음 벤 적의 것을 쥡니다. 같은 무기는 더 오래 쓸 수 있을 때만 바꿉니다. */
const LOOT = { time: 0.24, free: 0.55 };      // 받아 쥐는 데 걸리는 가장 짧은 시간, 그중 쥐던 것을 놓는 때(비율)
const looting = () => fight.me.loot && fight.me.loot.t < fight.me.loot.time - 0.001;
function restOf(tool) {                       // 그 무기를 쥐고 가만히 있을 때의 오른손(at)과 왼손(left), 무기의 방향
  const { me } = fight, on = (ahead, aside) => polar(polar(chestOf(me), me.angle, ahead), me.angle + TAU / 4, aside);
  if (tool === 'pistol') return { at: on(GUN.hold, 0), left: on(GUN.hold - 7, -10), angle: me.angle };
  const at = tool === 'katana' ? katanaRest() : tool === 'bat' ? on(36, 14) : on(32, 15), angle = steelAngle(0, tool);
  return { at, left: tool === 'katana' || tool === 'bat' ? polar(at, angle, -11) : on(32, -15), angle };
}
function takeLoot(item, left, hold = null, angle = item?.angle) {   // item은 방금 쓰러진 적이 놓친 무기, left는 하던 동작이 끝날 때까지의 시간, hold는 잡고 있던 손목의 자리
  const { me } = fight;
  if (!item || me.loot || !worth(item.tool, item.rounds)) return;
  const { tool, rounds = 0 } = item;
  fight.knives = fight.knives.filter(o => o !== item);
  me.loot = { tool, rounds, t: 0, time: Math.max(left, LOOT.time), from: hold ?? vec(item.x, item.y), turn: bend(angle, restOf(tool).angle) + (hold ? 0 : tool === 'katana' ? TAU : TAU * 2), held: !!hold, free: false };   // turn은 다 쥘 때까지 도는 각도, free는 쥐던 것을 놓았는지
}
function lootPose({ tool, t, time, from, turn, held }) {   // 받아 쥐는 무기의 자리와 방향, 떠오른 높이(lift), 두 손이 새로 쥐는 자리로 간 정도(k)
  const { at, left, angle } = restOf(tool), p = Math.min(1, t / time), e = held ? Ease.cubicInOut(p) : p;
  return { at: vec(mix(from.x, at.x, e), mix(from.y, at.y, e)), angle: angle - turn * (1 - e), lift: held ? 0 : Math.sin(Math.PI * p), right: at, left, k: Ease.cubicInOut(clamp((p - LOOT.free) / (1 - LOOT.free), 0, 1)) };
}
function runLoot(dt) {
  const { me } = fight, w = me.loot;
  w.t += dt;
  if (w.free || w.t < w.time * LOOT.free) return;
  putDown((me.duel ? duelPose(me.duel) : me.cut ? cutPose(me.cut) : me.whip ? whipPose(me.whip) : swingPose(me.swing)).angle);
  w.free = true;
}
function keepLoot() {
  const { me } = fight, w = me.loot;
  if (!w) return;
  if (!w.free) putDown();
  Object.assign(me, { tool: w.tool, rounds: w.rounds, loot: null, shot: null, raise: null, hand: 1 });
  sound.ready();
}
function flyMine(s, was) {                    // 지나온 길을 잘게 나누어, 처음 닿은 적 하나를 쓰러뜨립니다
  for (let i = 1; i <= 6 && !s.gone; i++) {
    const at = vec(mix(was.x, s.x, i / 6), mix(was.y, s.y, i / 6)), foe = fight.foes.find(f => !inHands(f) && (s.tool === 'pistol' ? dist(foeHead(f), at) < HEAD_R * f.size + 12 : s.tool === 'bat' ? dist(foeHead(f), at) < HEAD_R * f.size + 12 || touchesTool(foeHead(f), 'bat', at, s.angle + s.spin, HELD_SCALE) : touchesTool(foeHead(f), s.rounds < 0 ? 'stump' : s.tool, at, s.angle, HELD_SCALE)));
    if (!foe) continue;
    s.gone = true;
    foe.open = 0;
    if (s.tool === 'pistol' || s.tool === 'bat') {   // 한 대만큼 깎이고, 무기를 놓치며 밀려납니다
      disarm(foe, true);
      land(foe, s.angle);
      if (foe.hp > 0) Object.assign(foe, { stun: Math.max(KICK.stun, foe.def.daze), push: polar(vec(0, 0), s.angle, s.tool === 'bat' ? SWING.bat.push : 130), flung: true });
      s.tool === 'bat' ? sound.bonk() : sound.whip();
      landItem({ ...s, ...polar(at, s.angle + Math.PI, 30) });
      return;
    }
    const wound = headOf(foe);
    if (foe.type === 'gun') disarm(foe, true);
    land(foe, s.angle, 'thrown');
    if (s.rounds < 0) { fight.bodies.at(-1).pulled = true; sound.stab(); splashAt(wound, s.angle, 12); landItem({ ...s, ...polar(at, s.angle + Math.PI, 30) }); return; }   // 부러진 날은 꽂히지 않고 튕겨 떨어집니다
    const body = fight.bodies.at(-1), sword = s.tool === 'katana';
    Object.assign(body, { stuck: s.tool, rounds: s.rounds });
    if (sword && !foe.down) impale(body, s, at);
    splashAt(wound, s.angle, sword ? 26 : 18);   // 꿰뚫은 쪽으로 튀고, 박힌 쪽으로도 조금 튑니다
    splashAt(wound, s.angle + Math.PI, 6);
    sword ? sound.gut() : sound.stab();
  }
}
/* 꿰뚫기: 던진 일본도에 맞은 적은 가슴이 꿰인 채 날이 향하던 쪽으로 밀려나다가, 뒤로 털썩 넘어갑니다. 칼은 가슴에 꽂혀 남습니다.
   마지막 한 번을 던진 칼은 넘어지는 충격에 부러져, 자루는 튕겨 나가고 가슴에는 날 조각만 남습니다. */
const IMPALE = { far: 175, time: 0.36, sink: 0.07, deep: 40, lie: 46, tilt: 0.38 };   // 밀려나는 거리와 시간, 날이 다 박히는 시간, 박힌 뒤와 누운 뒤에 가슴에서 쥐는 자리까지의 거리, 누웠을 때 칼이 기운 각도
function impale(o, { angle }, at) {           // at은 닿은 순간 쥐는 자리가 있던 곳
  const x = o.x - at.x, y = o.y - at.y, cos = Math.cos(angle), sin = Math.sin(angle);
  Object.assign(o, { t: -IMPALE.time, impale: { from: vec(o.x, o.y), gap: x * cos + y * sin, off: x * sin - y * cos } });   // gap은 쥐는 자리에서 몸까지의 거리, off는 날이 지나던 줄이 몸의 가운데에서 비낀 거리
}
function skewered(o) {                        // 몸에서 본 칼의 자리: 쥐는 자리까지 뒤로 물러난 거리, 옆으로 비낀 거리, 기운 각도
  const { gap = IMPALE.lie, off = 0 } = o.impale ?? {}, since = o.t + IMPALE.time, q = Ease.cubicIn(clamp(o.t / DROP_TIME, 0, 1));
  return { back: mix(mix(gap, IMPALE.deep, Ease.cubicOut(Math.min(1, since / IMPALE.sink))), IMPALE.lie, q), aside: off * Math.max(0, 1 - since / 0.08), turn: IMPALE.tilt * q };
}
function pushed(o, dt) {                      // 꿰인 채 밀려나는 동안. 날이 지나던 줄 위로 끌려갑니다
  const since = o.t + IMPALE.time, { from, off } = o.impale, beat = Math.floor(since / 0.07);
  Object.assign(o, polar(polar(from, o.angle, IMPALE.far * Ease.quadOut(clamp(since / IMPALE.time, 0, 1))), o.angle + TAU / 4, off * Math.min(1, since / 0.08)));
  fence(o);
  if (Math.floor((since - dt) / 0.07) < beat) splashAt(polar(o, o.angle, 24), o.angle, 3);   // 등 뒤로 뚫고 나온 칼끝에서 튑니다
}
function snapInside(o) {                      // 가슴에 꽂힌 채 부러집니다
  const { back, turn } = skewered(o), angle = o.angle + turn, at = polar(o, angle + Math.PI, back), to = polar(at, angle + Math.PI + (Math.random() - 0.5) * 1.2, 60 + Math.random() * 40);
  fence(to);
  layKnife({ x: at.x, y: at.y, angle, from: at, to, t: 0, hop: 0.45, turn: angle, tool: 'katana', rounds: 0 });
  sparkAt(o, angle + Math.PI, 12, COLOR.orange);
  sound.snapped();
  o.stuck = 'splinter';
}
/* 끌어안기(맨손 E): 두 팔을 활짝 벌렸다가(open) 앞을 쓸며 끌어안습니다(hit). 잡힌 것이 없으면 빈 품을 당겼다가(pull) 풀려납니다(end).
   그려진 두 손과 팔이 머리나 파란 팔에 닿은 적이 잡힙니다. 여럿이 닿으면 팔이 파란 적이 먼저이고, 그다음은 두 팔 사이에서 보는 쪽에 가까운 적입니다. 두 팔 밖에 비켜선 그냥 적은 스쳐도 세지 않습니다.
   팔이 파랗지 않은 적은 몸을 홱 틀어 뿌리치고, 나는 뒤로 떠밀려 잠깐 굳습니다(RULES.shaken). 그동안 걷지도 때리지도 피하지도 못하고, 눌러 둔 회피만 풀리자마자 나갑니다.
   당기던 공격은 뿌리친 뒤에도 그대로 나옵니다. 그래서 잡으려 드는 것으로 공격을 끊지는 못합니다. */
const HUG = { open: 0.08, hit: 0.19, pull: 0.29, end: 0.55, wide: 1, shut: 0.1, near: 108 };   // near는 파란 팔의 적에게 다가서는 거리, wide와 shut은 두 손이 앞에서 벌어진 각도
const SHRUG = { time: 0.34, push: 36 };       // 뿌리치는 시간, 내가 떠밀리는 거리
const reachOf = me => { const hands = handsOf(me, chestOf(me)); return { [-1]: inBody(me, hands[-1]), 1: inBody(me, hands[1]) }; };   // 잡는 순간 두 손이 있던 자리. 다음 동작이 거기서 이어집니다
const hugAt = (side, p) => polar(chestOf(fight.me), fight.me.angle + side * mix(HUG.wide, HUG.shut, p), mix(64, 74, p));
function hugHands({ t, p, off, reach }) {
  const { me } = fight, chest = chestOf(me), k = (from, till, curve) => Ease[curve](clamp((t - from) / (till - from), 0, 1)), hands = {};
  for (const side of [-1, 1]) {
    const rest = guardAt(me, side, chest), held = polar(polar(chest, me.angle, 38), me.angle + TAU / 4, side * -8);   // held는 빈 품을 안아 두 손이 엇갈린 자리
    hands[side] = blend(blend(blend(off ? rest : offBody(me, reach[side]), hugAt(side, p), k(0, HUG.open, 'quadOut')), held, k(HUG.hit, HUG.pull, 'cubicOut')), rest, k(HUG.pull, HUG.end, 'cubicInOut'));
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
  if (b.foe && !b.done && fight.foes.includes(b.foe) && b.foe.open && !b.foe.down) {   // 노린 파란 팔은 쫓아가서 반드시 붙잡습니다(swayHit처럼)
    const { me } = fight, { foe } = b, gap = dist(me, foe) - HUG.near;
    foe.open = Math.max(foe.open, 0.1);
    me.angle = aimAt(me, foe);
    if (gap > 0) { Object.assign(me, polar(me, me.angle, Math.min(gap, 15))); fence(me); }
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
  endSlip(me.slip);
  sparkAt(polar(foe, away, 40), away, 6, COLOR.ink);
  sound.shrug();
  Object.assign(me, { stagger: { t: 0, reach: reachOf(me), again: false }, blow: null, queued: false, vx: 0, vy: 0, push: polar(vec(0, 0), away, SHRUG.push) });
}
const shrugOf = foe => { const t = SHRUG.time - foe.shrug; return t < 0.08 ? Ease.quadOut(t / 0.08) : 1 - Ease.cubicInOut(clamp((t - 0.15) / (SHRUG.time - 0.15), 0, 1)); };   // 적이 팔을 뿌리친 정도
function staggerOn(dt) {
  const { me } = fight, s = me.stagger;
  if ((s.t += dt) < RULES.shaken) return;
  Object.assign(me, { stagger: null, queued: false });
  if (s.again) slip();
}
/* 방패(E로 파란 팔을 잡았을 때): 적을 붙잡아 돌려세우고 앞에 둡니다. 쥐고 있던 무기는 떨어뜨립니다. 내가 맨손이면 칼과 총을, 총을 쥐었으면 총을 빼앗아 쥡니다.
   붙잡고 있는 동안 무기를 든 적은 새로 공격하지 않습니다. 내가 맨손이면 주먹 쥔 적은 그대로 덤비고, 주먹은 막아 주지 않습니다(direct). 이미 뻗은 공격은 그려진 머리와 어깨에 닿으면 그 적이 대신 맞고, 옆과 뒤는 막지 못합니다.
   걸음과 도는 것이 느려집니다. 한 대라도 맞으면 놓칩니다. RULES.hold가 지나면 몸부림치다 빠져나갑니다. Space를 누르면 놓고 피합니다.
   Q는 처형입니다. 맨손이면 목을 꺾고, 칼이면 가슴을 여러 번 찌르고, 총이면 머리를 쏘고, 빈 총이면 머리를 세 번 내리칩니다. 클릭은 칼이면 휘저어 앞의 적들을 물러나게 하고, 총이면 어깨 너머로 쏘고, 맨손이면 옆머리를 때립니다. 죽은 뒤에도 쥐고 있다가 Q로 치웁니다. 처형하는 동안에도 앞은 막히지만 발이 묶이고 무적은 아닙니다.
   다시 E를 누르면 보는 쪽으로 던집니다. 날아가는 길에 닿은 적은 모두 함께 넘어집니다. */
const SHIELD = { near: 44, pull: 0.16 };      // 나와 붙잡은 적의 거리, 끌어당기는 시간
const HURL = { far: 270, time: 0.36, end: 0.32, wide: 28 };   // 던져서 날아가는 거리와 시간, 내가 풀려나는 때, 날아가는 몸 굵기의 절반
const NECK = { wind: 0.17, crack: 0.23, end: 0.36 };   // 머리를 반대쪽으로 감는 때, 확 돌려 꺾는 때, 손을 놓는 때
const neckTurn = t => t < NECK.wind ? -0.55 * Ease.cubicInOut(t / NECK.wind) : mix(-0.55, 1.5, Ease.quadIn(Math.min(1, (t - NECK.wind) / (NECK.crack - NECK.wind))));   // 머리를 쥔 두 손이 돈 각도
/* 칼을 쥐었으면 목을 꺾는 대신, 팔을 앞으로 둘러 가슴을 거꾸로 세 번 찌르고 놓아줍니다. 마지막은 깊이 박아 잠깐 멈춥니다. */
const SHANK = { start: 0.08, each: 0.17, sides: [10, 0, 14], rest: 0.12 };   // 칼을 드는 시간, 한 번에 걸리는 시간, 찌르는 자리(옆으로), 마지막에 박고 있는 시간
const SHANK_HIT = 0.45, SHANK_END = SHANK.start + SHANK.each * SHANK.sides.length + SHANK.rest;   // 한 번 중에 칼이 닿는 때
function shankPose(t) {                       // 칼 쥔 손의 자리와 칼의 방향. deep은 박힌 정도(0~1)
  const { me } = fight, { foe } = me.shield, n = SHANK.sides.length, k = Math.max(0, t - SHANK.start) / SHANK.each, i = Math.min(n - 1, Math.floor(k)), q = k - i;
  const deep = t < SHANK.start ? 0 : q < SHANK_HIT ? Ease.quadIn(q / SHANK_HIT) : i === n - 1 ? 1 : 1 - Ease.cubicOut((q - SHANK_HIT) / (1 - SHANK_HIT));
  const aside = mix(SHANK.sides[i] + 20, SHANK.sides[i], deep), way = foe.angle + Math.PI + mix(0.7, 0.3, deep);
  return { at: polar(polar(foe, foe.angle, mix(70, 38, deep)), foe.angle + TAU / 4, aside), angle: way, deep };
}
function shank(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt), n = SHANK.sides.length;
  foe.lean = polar(vec(0, 0), foe.angle, 1 + 7 * shankPose(now).deep);   // 찔릴 때마다 칼 쪽으로 움찔 굽힙니다
  for (let i = 0; i < n; i++) {
    const when = SHANK.start + (i + SHANK_HIT) * SHANK.each;
    if (before >= when || now < when) continue;
    foe.flash = 0.08;
    i === n - 1 ? sound.gut() : sound.stab();
    splashAt(polar(polar(foe, foe.angle, 26), foe.angle + TAU / 4, SHANK.sides[i]), foe.angle + (Math.random() - 0.5) * 0.8, i === n - 1 ? 12 : 6);
  }
  if (now < SHANK_END) return;
  Object.assign(me, { shield: null, hurl: { t: 0.1 } });
  foe.caught = false;
  sound.pull();
  drop(foe, 'stab', foe.angle + Math.PI);
}
const HEADSHOT = { raise: 0.2, fire: 0.3, end: 0.5 };   // 총구를 관자놀이에 대는 때, 쏘는 때, 손을 놓는 때
function headshot(dt) {
  const { me } = fight, s = me.shield, { foe } = s, before = s.snap, now = (s.snap += dt), way = foe.angle - TAU / 4;   // way는 총알이 나가는 쪽
  if (before < HEADSHOT.fire && now >= HEADSHOT.fire) {
    const head = foeHead(foe);
    if (!RULES.endless) me.rounds--;
    Object.assign(me, { shot: { t: 0, tilt: tiltNow() }, queued: false });
    foe.flash = 0.12;
    sound.shot();
    splashAt(head, way, 18);
    splashAt(head, way + Math.PI, 3);
  }
  if (now >= HEADSHOT.fire) foe.lean = polar(vec(0, 0), way, 12 * Ease.cubicOut(Math.min(1, (now - HEADSHOT.fire) / 0.08)));
  if (now < HEADSHOT.end) return;
  Object.assign(me, { shield: null, hurl: { t: 0.1 } });
  foe.caught = false;
  drop(foe, 'shot', way);
}
/* 일본도로 꿰뚫기: 칼을 옆구리로 당겼다가, 붙잡은 적의 등에서 가슴까지 한 번에 찔러 넣고, 멈췄다가 뽑습니다 */
const RUN = { back: 0.17, thrust: 0.24, hold: 0.5, end: 0.64 };
function runPose(t) {                         // 칼 쥔 손의 자리와 칼의 방향
  const { foe } = fight.me.shield, a = Ease.cubicInOut(clamp(t / RUN.back, 0, 1)), b = Ease.quadIn(clamp((t - RUN.back) / (RUN.thrust - RUN.back), 0, 1)), c = Ease.cubicOut(clamp((t - RUN.hold) / (RUN.end - RUN.hold), 0, 1)), deep = b * (1 - c);
  return { at: polar(polar(foe, foe.angle, mix(mix(-10, -72, a), -20, deep)), foe.angle + TAU / 4, mix(34, 7, deep)), angle: foe.angle - mix(0.32, 0.03, deep) };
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
  Object.assign(me, { shield: null, hurl: { t: 0.1 } });
  foe.caught = false;
  drop(foe, 'stab', foe.angle + Math.PI);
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
  }
  foe.lean = polar(vec(0, 0), way, jolt);
  if (now < PUMMEL.start + PUMMEL.each * n + PUMMEL.rest) return;
  Object.assign(me, { shield: null, hurl: { t: 0.1 } });
  foe.caught = false;
  drop(foe);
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
function scare(way, far) {                    // 그쪽의 적들이 하던 공격을 거두고 겁먹어 물러납니다
  const { me } = fight;
  for (const o of fight.foes) {
    if (o.caught || o.stun || o.act?.phase === 'out' || dist(me, o) > far || Math.abs(bend(way, aimAt(me, o))) > WAVE.wide) continue;   // 이미 뻗은 공격은 멈추지 않습니다
    Object.assign(o, { scared: WAVE.fear * (0.8 + Math.random() * 0.4), act: null, swept: null, turn: false, still: false, rest: 0.2 + Math.random() * 0.5 });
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
  foe.lean = polar(polar(vec(0, 0), foe.angle, 1), foe.angle + TAU / 4, turn * 5);   // 머리가 꺾이는 쪽으로 딸려 갑니다
  if (before < NECK.crack && s.snap >= NECK.crack) {
    foe.flash = 0.12;
    sound.crack();
    for (const side of [-1, 1]) sparkAt(foeHead(foe), foe.angle + side * TAU / 4, 4, COLOR.ink);
  }
  if (s.snap < NECK.end) return;
  Object.assign(me, { shield: null, hurl: { t: 0.1 } });   // 손을 놓고 추스릅니다
  foe.caught = false;
  drop(foe);
}
/* 팔 꺾기(Q): 적의 파란 팔을 한 손만 뻗어 잡고, 손목을 바깥으로 비틀어 붙듭니다(lock). 적은 휘두른 기세 그대로 내 앞 비스듬한 쪽으로 쏠린 채 옴짝달싹 못하고, 비틀린 팔을 부들부들 떨며 끌려옵니다. 오른팔을 휘둘렀으면 그 팔이 지나가던 내 왼쪽 앞으로 쏠리고, 비틀린 팔은 내 옆구리께까지 뻗어 있습니다. 적은 꺾인 손에 무기를 그대로 쥐고 있고, F로 내 것과 맞바꿉니다(trade). 무기를 쥐었으면 빈손으로 붙들고, 칼 쥔 손으로 비튼 팔을 잡아야 하면 칼을 다른 손으로 옮겨 쥡니다(wield).
   다시 Q를 누르면 붙든 채로 세게 한 방 먹여 끝냅니다. 남은 주먹을 뒤로 뺐다가(wind), 붙든 팔을 확 잡아당기며 끌려오는 얼굴에 쾅 꽂습니다(hit). 내 머리는 뒤에 두고 주먹만 나갑니다. 닿는 순간 손을 놓아 적은 그 자리에서 뒤로 벌렁 뻗습니다. 닿기 전에는 Space로 놓을 수 있습니다. 붙든 동안 한 대라도 맞으면 놓칩니다. E는 휘돌려 던지기입니다(whirlOn). */
const SLUG = { wind: 0.17, hit: 0.25, back: [-20, 46], yank: 0.1, pull: 12, step: -20, lean: -8, through: 26, fling: 50 };   // back은 뒤로 뺀 주먹의 자리(앞, 옆), yank는 당기기 시작하는 때, pull은 적과 가까워지는 거리, step은 당기며 뒤로 물러서는 거리(적은 둘을 더한 만큼 끌려옵니다), lean은 상체를 젖히는 만큼, through는 닿은 뒤에 더 뻗는 거리, fling은 넘어가며 밀리는 빠르기
const slugOut = (snap = 0) => Ease.quadIn(clamp((snap - SLUG.wind) / (SLUG.hit - SLUG.wind), 0, 1));   // 0은 뒤로 뺀 것, 1은 닿은 것
const yankOf = (snap = 0) => Ease.cubicInOut(clamp((snap - SLUG.yank) / (SLUG.hit - SLUG.yank), 0, 1));   // 팔을 당긴 정도
const slugSlant = ({ snap, edge, lock: { side } }) => { const { me } = fight; return turnTo(turnTo(me.angle + edge, me.angle + side * 1.5, Ease.cubicOut(Math.min(1, snap / (SLUG.wind * 0.8)))), me.angle - side * OWN.bat.aim, slugOut(snap)); };   // 마무리하는 몽둥이의 방향. 바깥으로 젖혔다가 머리 옆으로 돌려 칩니다
function slugFist({ snap, fist, foe, lock: { side } }) {   // 마무리하는 주먹의 자리
  const { me } = fight, chest = chestOf(me), head = foeHead(foe), back = polar(polar(chest, me.angle, SLUG.back[0]), me.angle + TAU / 4, side * SLUG.back[1]), goal = me.tool === 'bat' ? ownSpot(side, 'bat') : polar(head, aimAt(head, chest), HEAD_R + FIST_R * 0.5);
  return blend(blend(offBody(me, fist[side]), back, Ease.cubicOut(Math.min(1, snap / (SLUG.wind * 0.8)))), goal, slugOut(snap));
}
/* 칼을 쥐고 붙들었으면 주먹 대신 목을 찢습니다. 칼을 옆으로 뺐다가(cock), 붙든 팔을 확 당기며 끌려오는 목 옆에 푹 꽂고(stab), 자루가 닿을 때까지 꾸욱 밀어 넣은 다음, 바깥쪽으로 팍 찢어 냅니다(rip). 고개가 뒤로 젖혀진 채 피를 뿜다가(end) 무릎부터 무너집니다. 꽂은 뒤에는 Space로 놓을 수 없습니다. */
const SLIT = { cock: 0.12, stab: 0.21, rip: 0.5, out: 0.57, end: 0.82, near: 46, deep: 21, from: 0.8, pull: 30, ooze: [0.3, 0.4], spurt: [0.56, 0.64, 0.73], open: 1.2 };   // 내 머리는 맞는 자리라, 처음부터 끝까지 움직이지 않고 두 팔만 씁니다
// out은 다 찢은 때, near와 deep은 막 꽂았을 때와 끝까지 밀어 넣었을 때 머리 가운데에서 손까지의 거리, from은 찔러 들어가는 각도, pull은 끌어당기는 거리, ooze와 spurt는 피가 새고 솟는 때
const SLIT_LONG = { ...SLIT, near: 92, deep: 42, pull: 6, open: 0.3 };   // 일본도: 날이 긴 만큼 떨어져서 찌르고, 목을 꿰뚫은 뒤 짧게 찢습니다. open은 찢고 난 칼이 벌어지는 각도
const slitBy = () => fight.me.shield?.long ? SLIT_LONG : SLIT;
const throatOf = foe => { const head = foeHead(foe); return polar(head, aimAt(head, chestOf(fight.me)), HEAD_R * 0.75); };
const sunkOf = snap => Ease.cubicInOut(clamp((snap - SLIT.stab) / (SLIT.rip - 0.06 - SLIT.stab), 0, 1));   // 밀어 넣은 정도
function slitPose({ snap, fist, edge, foe, lock: { side } }) {   // 칼 쥔 손의 자리와 칼의 방향
  const { me } = fight, cock = Ease.cubicOut(Math.min(1, snap / SLIT.cock)), stab = Ease.quadIn(clamp((snap - SLIT.cock) / (SLIT.stab - SLIT.cock), 0, 1)), rip = Ease.expoOut(clamp((snap - SLIT.rip) / (SLIT.out - SLIT.rip), 0, 1));
  const way = me.angle - side * SLIT.from, back = polar(polar(chestOf(me), me.angle, -4), me.angle + side * TAU / 4, 50), stuck = polar(foeHead(foe), way, -mix(slitBy().near, slitBy().deep, sunkOf(snap))), torn = polar(chestOf(me), me.angle + side * 1.35, 60);
  return { at: blend(blend(blend(offBody(me, fist[side]), back, cock), stuck, stab), torn, rip), angle: turnTo(turnTo(me.angle + edge, way, cock), me.angle + side * slitBy().open, rip) };
}
const edgeNow = () => { const { me } = fight, { jab } = me.shield; return (jab && melee() ? jabPose(jab).angle : me.tool === 'bat' && me.shield.how === slugOn ? slugSlant(me.shield) : restSlant()) - me.angle; };   // 지금 칼이나 몽둥이의 방향(몸에서 보아). 다음 동작이 거기서 이어집니다
function slitOn(dt) {
  const { me } = fight, s = me.shield, { foe } = s, { side } = s.lock, before = s.snap, now = (s.snap += dt), across = me.angle + side * TAU / 4;
  const at = when => before < when && now >= when;
  if (!before) sound.drag();
  const torn = Ease.cubicOut(clamp((now - SLIT.rip) / 0.12, 0, 1)), low = lockLean(s), back = polar(polar(vec(0, 0), foe.angle, 6 + Math.sin(now * 70) * 1.5 * torn), foe.angle + TAU / 4, -side * 7);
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
  Object.assign(me, { shield: null, hurl: { t: 0, lean: 8, loose: -side, edge: angle - me.angle, from: { [side]: inBody(me, hand), [-side]: s.grip } } });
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
  if (!tradable(s) || s.snap !== undefined || s.spin || s.cast || s.trade || s.t < SHIELD.pull) return;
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
  const q = Ease.cubicInOut(clamp((t - TRADE.take) / (TRADE.end - TRADE.take), 0, 1)), p = Math.min(1, (t - TRADE.take) / TRADE.give);
  return { at: blend(near, rest, q), knife: blend(wrist, rest, q), angle: turnTo(heldSlant(s), slant, q), given: mine.tool && { at: blend(near, wrist, p), angle: turnTo(mine.angle, heldSlant(s), p) } };
}
const shed = foe => { if (foe.dud && foe.def.tool === 'pistol') disarm(foe); foe.dud = false; };
const LOCKED = [111, 24];                     // 손목을 비틀어 붙든 적의 자리(내 팔이 쭉 펴질 만큼 앞으로, 팔이 지나가던 쪽 옆으로)
const lockOf = foe => { const s = fight.me.shield; return s?.lock && s.foe === foe ? s : null; };
function lockHand({ foe, lock, t, snap = 0 }) {   // 비틀린 손의 자리. 부들부들 떨다가, 끝낼 때 내 옆구리 쪽으로 확 당겨집니다
  const { side, from } = lock, chest = chestOf(foe), a = yankOf(snap), shake = foe.dead ? 0 : 1.6 * (1 - a);
  const at = polar(polar(chest, foe.angle, mix(40, 54, a) + Math.sin(t * 61) * shake), foe.angle + TAU / 4, side * mix(28, 36, a) + Math.sin(t * 49) * shake);
  return blend(from, at, Ease.cubicOut(Math.min(1, t / SHIELD.pull)));
}
function lockLean({ foe, lock, t, snap = 0 }, struggle = 0) {   // 휘두른 쪽으로 확 고꾸라질 듯 쏠렸다가(surge), 잡힌 팔에 걸려 숙인 채 멈춥니다
  const a = slugOut(snap), surge = 12 * Math.sin(Math.PI * clamp((t - 0.06) / 0.26, 0, 1)), shake = foe.dead ? 0 : Math.sin(t * 53) * (1.8 + 4 * struggle) * (1 - a);
  return polar(polar(vec(0, 0), foe.angle, 26 + surge), foe.angle + TAU / 4, lock.side * -4 + shake);
}
/* 붙든 채 때리기(클릭): 팔을 꺾어 붙든 동안 내 몸은 마우스를 따라 돌지 않고, 남은 손으로 마우스 쪽을 때립니다.
   앞은 곧게 지르고(JAB.wide보다 좁은 쪽), 옆과 뒤는 남은 손 쪽으로 팔을 크게 돌려 붕 휘두릅니다. 붙든 손 쪽 옆은 팔이 돌아갈 수 없어 가슴 앞을 가로질러 곧게 지릅니다.
   그려진 주먹이 처음 닿은 머리에서 멈추고 한 대만큼 깎는 것은 잽과 같지만, 휘두른 주먹은 몸을 실어 더 멀리 닿고, 뻗던 공격까지 끊고 그 자리에 넘어뜨려서, 그 틈에 붙든 적을 끝낼 수 있습니다.
   칼을 쥐었으면 어느 쪽이든 곧게 찌릅니다. 처음 닿은 한 명만 맞고, 단검은 두 번, 일본도는 한 번에 쓰러뜨립니다. 겁을 주는 휘젓기는 방패(E)만의 것입니다.
   몽둥이를 쥐었으면 한 손으로 마우스 쪽을 후려쳐, 닿은 적을 모두 밀쳐 냅니다. 붙든 손 쪽으로는 가슴 앞을 가로질러 곧게 밀어 칩니다.
   마우스가 붙든 적 쪽이면(OWN.wide) 그 적을 때리거나 찌릅니다(own). 이때 내 머리는 움직이지 않습니다. 죽은 뒤에도 시체를 쥐고 있다가 Q로 옆에 치우거나 E로 던집니다(killHeld). */
const OWN = { wide: 0.45, dagger: { hit: 0.14, end: 0.5, deep: 27, from: 0.5 }, katana: { hit: 0.26, end: 0.64, deep: 58, from: 0.8 }, bat: { hit: 0.2, end: 0.56, deep: 62, from: 0.9, aim: 0.62 }, jolt: 0.22 };   // 붙든 적을 찌를 때: 다 꽂는 때, 거두는 때, 머리 가운데에서 손까지의 거리, 바깥에서 비스듬히 들어가는 각도. aim은 몽둥이가 머리 옆에 닿는 방향, jolt는 맞고 움찔하는 시간
const JAB = { hit: 0.09, end: 0.38, reach: 70, wide: 1.2, most: 4.1, swing: { hit: 0.17, end: 0.5, reach: 88 }, blade: 58, bat: 48 };   // most는 팔을 돌릴 수 있는 가장 큰 각도, blade는 칼을 쥐었을 때 손이 나가는 거리
function towards(side) {                      // 때릴 쪽(마우스, 없으면 가까운 적)과, 남은 손 쪽으로 돌아간 각도(round)
  const { me } = fight, foe = nearest();
  const { foe: mine } = me.shield, hold = aimAt(me, foeHead(mine)), seen = !pointer.touch && pointer.seen;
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
const jabOut = j => { const { hit, end } = jabTime(j); return j.done ? j.far * (1 - Ease.cubicInOut(clamp((j.t - hit) / (end - hit), 0, 1))) : j.p; };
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
      for (const foe of [...fight.foes]) if (!inHands(foe) && !j.hit.includes(foe) && touchesTool(foeHead(foe), 'bat', at, angle, HELD_SCALE)) { j.hit.push(foe); clout(foe, j.swing ? angle + j.side * (j.round < TAU / 4 ? -1 : 1) * TAU / 4 : j.way, SWING.bat); }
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
      if (left) { Object.assign(foe, { stun: Math.max(KICK.stun, foe.def.daze), act: null, swept: null, turn: false, still: false, vx: 0, vy: 0 }); topple(foe, angle); }
    }
    return;
  }
  j.was = j.p;
  if (j.p >= 1) j.done = true;
}
/* 총을 쥐고 붙들기: 한 손으로 팔을 꺾어 붙든 채, 다른 손의 총으로 마우스 쪽 어디든 쏩니다. 붙든 적 쪽이면 머리에 대고 쏩니다(close). 빈 총은 내려 쥐었다가 주먹처럼 내리칩니다(low).
   다시 Q를 누르면 바깥쪽에서 관자놀이에 총구를 대고 쏴서 끝냅니다(pressOn). 빈 총이면 세게 내리칩니다. */
const LOCK_GUN = { hold: 54, gap: 4, from: 0.6 };   // 가슴에서 총 쥔 손까지의 거리, 붙든 적의 머리와 총구 사이, 끝낼 때 비스듬히 대는 각도
const PRESS = { raise: 0.17, fire: 0.24, end: 0.4 };   // 총구를 대는 때, 쏘는 때, 손을 놓는 때
function aimLock(dt) {                        // 총 쥔 손이 마우스를 따라갑니다. dt가 없으면 바로 겨눕니다
  const { me } = fight, s = me.shield, { way, own } = towards(s.lock.side), k = dt ? easeTo(dt, 20) : 1;
  s.aim = turnTo(s.aim ?? me.angle, way, k);
  s.close = mix(s.close ?? 0, own ? 1 : 0, k);
  s.low = mix(s.low ?? 0, loaded() || me.shot ? 0 : 1, dt ? easeTo(dt, 14) : 0);
}
function lockGun() {                          // 붙든 채 총을 쥔 손의 자리와 총의 방향
  const { me } = fight, s = me.shield, { side } = s.lock, { aim = me.angle, close = 0, low = 0, snap = 0 } = s, chest = chestOf(me), head = foeHead(s.foe), room = MUZZLE + HEAD_R * s.foe.size + LOCK_GUN.gap;
  const out = polar(chest, aim, LOCK_GUN.hold), goal = pointer.at && vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom), fine = !pointer.touch && pointer.seen && dist(goal, me) > 130 ? clamp(bend(aim, aimAt(out, goal)), -0.3, 0.3) : 0;
  const side0 = polar(chest, me.angle + side * TAU / 4, 36), near = aimAt(side0, head);
  const ready = { at: blend(blend(out, polar(head, near, -room), close), side0, low), angle: turnTo(turnTo(aim + fine, near, close), me.angle - side * 0.3, low) };
  if (s.how === slugOn) return { at: slugFist(s), angle: turnTo(ready.angle, aimAt(slugFist(s), head), Math.min(1, snap / SLUG.wind)) };
  if (s.jab) { const p = jabOut(s.jab); return { at: jabFist(s.jab, p), angle: turnTo(ready.angle, s.jab.way, Math.min(1, p * 1.5)) }; }
  if (s.how !== pressOn) return ready;
  const way = me.angle - side * LOCK_GUN.from, k = Ease.cubicOut(Math.min(1, snap / PRESS.raise));
  return { at: blend(ready.at, polar(head, way, -room + LOCK_GUN.gap), k), angle: turnTo(ready.angle, way, k) };
}
function bang(angle, at) {                    // 붙든 적의 머리에 대고 쏩니다
  const { me } = fight, { foe } = me.shield, head = foeHead(foe);
  if (!RULES.endless) me.rounds--;
  Object.assign(me, { shot: { t: 0, tilt: tiltNow() }, raise: null, queued: false });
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
  const { me } = fight, s = me.shield, { foe } = s, { side } = s.lock, before = s.snap, now = (s.snap += dt), way = me.angle - side * LOCK_GUN.from;
  if (!before) sound.drag();
  if (before < PRESS.fire && now >= PRESS.fire) bang(way, lockGun().at);
  if (now >= PRESS.fire) foe.lean = polar(foe.lean, way, 12 * Ease.cubicOut(Math.min(1, (now - PRESS.fire) / 0.08)));
  if (now < PRESS.end) return;
  const { at, angle } = lockGun();
  Object.assign(me, { shield: null, hurl: { t: 0, lean: 8, loose: -side, edge: angle - me.angle, from: { [side]: inBody(me, at), [-side]: s.grip } } });
  foe.caught = false;
  drop(foe, 'shot', way);
  fight.bodies.at(-1).fling = SLUG.fling;
}
/* 붙든 적이 내 주먹이나 칼에 맞은 것. 맨손과 몽둥이는 한 대만큼, 단검은 반, 일본도는 한 번에 끝입니다. */
function hitHeld(way = fight.me.angle) {
  const { me } = fight, s = me.shield, { foe } = s, tool = edged() && me.tool;
  s.jolt = { t: 0, way };
  foe.flash = 0.12;
  foe.hp -= tool === 'katana' ? foe.hp : tool ? cutOf(foe) : 1;
  if (tool) { foe.hp > 0 ? sound.stab() : sound.gut(); splashAt(foeHead(foe), way + (Math.random() - 0.5) * 0.5, foe.hp > 0 ? 10 : 18); wear(); }
  else { sparkAt(foeHead(foe), way, 6, COLOR.ink); me.tool === 'bat' ? sound.bonk() : foe.hp > 0 ? sound.land() : sound.counter(); }
  if (foe.hp <= 0) killHeld();
}
function killHeld() {                         // 붙든 채로 죽으면 바로 쓰러지지 않고 내 손에 늘어집니다. 방패 노릇은 그대로 하지만 끝낼 것이 없어 Q는 옆으로 치우기가 되고, 놓으면 그 자리에 쓰러집니다
  const { foe } = fight.me.shield;
  Object.assign(foe, { hp: 0, dead: true, open: 0, limp: 0, toes: { [-1]: footOf(foe, -1), 1: footOf(foe, 1) } });
}
function limpen(foe, s, dt) {                 // 맞은 머리가 튀었다 돌아오고, 죽은 머리는 앞으로 축 늘어집니다
  if (s.jolt) {
    const k = 1 - (s.jolt.t += dt) / OWN.jolt;
    if (k > 0) foe.lean = polar(foe.lean, s.jolt.way, 9 * k * k); else s.jolt = null;
  }
  if (!foe.dead) return;
  foe.limp = Math.min(1, foe.limp + dt / 0.3);
  foe.lean = polar(polar(foe.lean, foe.angle, 9 * Ease.cubicInOut(foe.limp)), foe.angle + TAU / 4, 7 * Ease.cubicInOut(foe.limp));
  for (const side of [-1, 1]) {               // 발은 바닥에 남아 있다가, 다리가 다 펴지면 그제야 질질 끌려옵니다
    const root = polar(foe, foe.angle + TAU / 4, side * 9 * foe.size), far = (side < 0 ? 56 : 47) * foe.size, toe = foe.toes[side];
    if (dist(root, toe) > far) foe.toes[side] = polar(root, aimAt(root, toe), far);
  }
}
/* 끌어안은 채 맨손 클릭: 목을 감은 오른팔은 두고, 어깨를 쥐었던 왼손을 뒤로 뺐다가 옆머리를 때립니다 */
const SOCK = { wind: 0.12, hit: 0.18, end: 0.42 };
function sockHand({ foe, sock: { t } }) {
  const { me } = fight, left = me.angle - TAU / 4, head = foeHead(foe), grip = polar(polar(chestOf(foe), me.angle, -3), left, 28), back = polar(polar(chestOf(me), me.angle, 6), left, 62), hit = polar(head, left, HEAD_R + FIST_R * 0.5);
  if (t < SOCK.hit) return blend(blend(grip, back, Ease.cubicOut(Math.min(1, t / SOCK.wind))), hit, Ease.quadIn(clamp((t - SOCK.wind) / (SOCK.hit - SOCK.wind), 0, 1)));
  return blend(hit, grip, Ease.cubicInOut(clamp((t - SOCK.hit) / (SOCK.end - SOCK.hit), 0, 1)));
}
function sockOn(dt) {
  const s = fight.me.shield, before = s.sock.t, now = (s.sock.t += dt);
  if (!before) sound.punch();
  if (before < SOCK.hit && now >= SOCK.hit) hitHeld(fight.me.angle + TAU / 4);
  if (now >= SOCK.end) s.sock = null;
}
/* 휘돌려 던지기(붙든 채 E): 아이키도처럼 내 몸을 축으로 삼아, 비튼 손목을 쥔 한 손으로(끌어안았으면 두 팔로) 적을 휘돌려 누른 순간의 마우스 쪽으로 뿌립니다.
   가까운 쪽으로 돌고, 앞으로 던질 때도 살짝 반대로 감았다가(coil), 점점 빨라져 가장 빠를 때 놓습니다. 많이 돌수록 조금 더 걸립니다. 날아간 적은 길에 있는 적까지 넘어뜨립니다. */
const WHIRL = { time: 0.2, more: 0.14, coil: 0.55, lean: 16 };   // more는 반 바퀴를 돌 때 더 걸리는 시간
function whirl() {
  const { me } = fight, s = me.shield, foe = nearest();
  const way = !pointer.touch && pointer.seen ? mouseAngle() : foe ? aimAt(me, foe) : me.angle, turn = bend(me.angle, way);
  s.wave = s.sock = null;
  s.spin = { t: 0, from: me.angle, turn, way, time: WHIRL.time + WHIRL.more * Math.abs(turn) / Math.PI, coil: WHIRL.coil * (Math.abs(turn) < 0.3 ? s.lock?.side ?? 1 : Math.sign(turn)) * (1 - Math.abs(turn) / Math.PI) };
  sound.drag();
}
function whirlOn(dt) {
  const { me } = fight, s = me.shield, { foe, spin } = s, side = s.lock?.side ?? 1, k = Math.min(1, (spin.t += dt) / spin.time);
  me.angle = spin.from + spin.turn * Ease.quadIn(k) - spin.coil * Math.sin(Math.PI * k) * (1 - k);
  if (k < 1) return false;
  const reach = reachOf(me);
  Object.assign(me, { angle: spin.way, shield: null, hurl: { t: 0, lean: s.lock ? WHIRL.lean : 8, still: !s.lock, edge: s.lock && me.tool ? edgeNow() : 0, from: { [side]: reach[side], [-side]: [74, -side * 20] } } });   // 뿌린 한 손은 던진 쪽으로 뻗었다가 거둡니다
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
  Object.assign(me, polar(me, me.angle, SLUG.step * (yankOf(now) - yankOf(before))));   // 뒤로 버티며 잡아당깁니다
  foe.lean = lockLean(s);
  if (now < SLUG.hit) return;
  const at = slugFist(s), way = aimAt(chestOf(me), foeHead(foe));
  me.tool === 'bat' ? sound.bonk(0.8) : sound.whip();
  sound.counter();
  sound.crack();
  sparkAt(at, way, 26, COLOR.ink);
  splashAt(foeHead(foe), way, 8);
  Object.assign(me, { shield: null, hurl: { t: 0, lean: SLUG.lean, loose: -side, edge: me.tool === 'bat' ? edgeNow() : undefined, from: { [side]: inBody(me, me.tool === 'bat' ? at : polar(at, way, SLUG.through)), [-side]: s.grip } } });   // 뻗은 주먹은 잠깐 그대로 두었다가 거두고, 붙들던 손(loose)은 곧바로 가슴 앞으로 당깁니다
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
  Object.assign(foe, { act: null, swept: null, turn: false, open: 0, stun: 9, vx: 0, vy: 0, push: vec(0, 0), caught: true });
  Object.assign(me, { blow: null, queued: false, shield: { t: 0, foe, from: vec(foe.x, foe.y), look: foe.angle, reach, lock: lock ? { side: foe.openHand, from, slant } : null } });
  if (lock) { for (const o of fight.foes) o.open = 0; foe.held = from; }   // 업어치기처럼 한 번에 한 명만 상대합니다
  sound.land();
}
function shieldGun() {                        // 붙잡은 적의 오른쪽 어깨 옆으로 내민 총. 손에서 마우스를 똑바로 겨누되, 몸이 보는 쪽에서 크게 벗어나지는 않습니다
  const { me } = fight, at = polar(polar(chestOf(me), me.angle, 62), me.angle + TAU / 4, 38), goal = !pointer.touch && pointer.seen ? vec(pointer.at.x / fight.zoom, pointer.at.y / fight.zoom) : polar(me, me.angle, 320);
  const angle = dist(goal, me) < 130 ? me.angle : me.angle + clamp(bend(me.angle, aimAt(at, goal)), -0.6, 0.6);
  return { at, angle };
}
function carry(dt) {                          // 내가 움직인 뒤에 붙잡은 적을 앞에 둡니다. 그 적이 벽이나 다른 적에 막히면 나도 막힙니다
  if (fight.me.shield.spin && fight.me.shield.t >= SHIELD.pull && whirlOn(dt)) return;
  const { me } = fight, s = me.shield, { foe } = s, was = vec(foe.x, foe.y), p = Ease.cubicOut(Math.min(1, (s.t += dt) / SHIELD.pull)), hold = s.lock ? offBody(me, [LOCKED[0] - (s.how === slitOn ? slitBy() : SLUG).pull * yankOf(s.snap), LOCKED[1] * -s.lock.side]) : polar(me, me.angle, SHIELD.near), spot = s.cast ? castSpot(hold, s.cast) : hold, at = vec(spot.x, spot.y);
  if (p === 1) {
    if (!s.spin && !s.cast) for (const o of fight.foes) if (o !== foe && !o.fly) stopAt(at, was, o, between(foe, o));   // 휘돌리는 몸은 막히지 않습니다
    fence(at);
    me.x += at.x - spot.x;
    me.y += at.y - spot.y;
    fence(me);
  }
  Object.assign(foe, { x: mix(s.from.x, at.x, p), y: mix(s.from.y, at.y, p), angle: turnTo(s.look, me.angle + (s.lock ? Math.PI + 0.15 * s.lock.side : 0), p) });
  const struggle = foe.dead ? 0 : clamp(1 - (RULES.hold - s.t) / 1, 0, 1);   // 빠져나가기 1초 전부터 점점 세게 몸부림칩니다
  foe.lean = polar(polar(vec(0, 0), foe.angle, 1), foe.angle + TAU / 4, Math.sin(s.t * 38) * 6 * struggle);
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
  else if (s.t >= RULES.hold) letGo();
  if (s.lock && me.shield === s) { Object.assign(foe, { open: foe.dead ? 0 : 1, held: lockHand(s) }); s.grip = reachOf(me)[-s.lock.side]; }   // 꺾을 팔은 파랗습니다
}
function letGo() {                            // 놓친 적은 조금 떨어져 잠깐 비틀거리고, 시체는 그 자리에 쓰러집니다
  const { me } = fight, { foe } = me.shield;
  me.shield = null;
  Object.assign(foe, { caught: false, open: 0, held: null, stun: 0.5, rest: 0.4, push: polar(vec(0, 0), me.angle, 45) });
  if (foe.dead || foe.hp <= 0) drop(foe); else shed(foe);
  sound.slip();
}
/* 시체 치우기(시체를 쥔 채 Q): 귀찮다는 듯이, 몸도 고개도 돌리지 않고 쥔 손만 옆으로 휙 뿌려 시체를 치웁니다.
   쥔 손 쪽으로 치우고(끌어안았으면 오른쪽, 무기를 쥐었으면 빈 왼손 쪽), 그쪽이 벽이면 반대쪽입니다. 놓기 전에는 Space로 그냥 놓을 수 있습니다. */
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
  Object.assign(me, { shield: null, hurl: { t: 0, lean: 8, still: true, edge: lock && me.tool ? edgeNow() : 0, from: { [hand]: inBody(me, polar(chestOf(me), me.angle + side * 1.3, 70)), [-hand]: reach[-hand] } } });   // 뿌린 손은 옆으로 뻗은 채 잠깐 남습니다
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
    Object.assign(o, { flash: 0.12, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: polar(vec(0, 0), way, 110), flung: true });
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
/* 발차기(Q): 마우스 쪽으로 짧게 탁 차고 바로 거둡니다. 그려진 다리가 머리에 닿은 적은 하던 것이 무엇이든 끊기고 멀리 튕겨 나갑니다.
   잽처럼 한 대만큼 깎고, 마지막 한 대면 그 자리에 쓰러집니다. 팔이 파란 적이 앞에 있으면 차는 대신 팔을 꺾어 붙듭니다(swayHit). */
const KICK = { hit: 0.06, end: 0.28, free: 0.6, hip: 30, reach: 99, push: 190, stun: 0.6 };   // 다 뻗는 때, 다리를 다 거두는 때, 몸을 다시 세워 풀려나는 때, 골반을 내미는 거리, 발이 나가는 거리, 미는 거리, 경직되는 시간(적의 값이 더 길면 그 값)
function kick() {
  const me = fight.me, foe = nearest();
  if (fight.lost) return;
  fight.on = true;
  if (me.shield?.foe.dead) { if (!me.shield.spin && !me.shield.cast && !me.shield.trade) castAway(); return; }   // 시체는 옆으로 휙 치웁니다
  if (me.shield) {                            // 붙잡은 적을 처형합니다. 맨손이면 목을 꺾고(팔을 꺾어 붙들었으면 주먹으로 끝냅니다), 칼이면 가슴을 찌르고, 총이면 머리를 쏘고, 빈 총이나 몽둥이면 머리를 내리칩니다
    if (me.shield.snap === undefined && !me.shield.spin && !me.shield.trade) Object.assign(me.shield, { snap: 0, wave: null, sock: null, long: me.tool === 'katana' && !broken(), fist: me.shield.lock && reachOf(me), edge: me.shield.lock && edgeNow(), how: me.shield.lock ? (edged() ? slitOn : me.tool === 'pistol' && loaded() ? pressOn : slugOn) : me.tool === 'dagger' || broken() ? shank : me.tool === 'katana' ? runThrough : me.tool === 'pistol' ? (loaded() ? headshot : pummel) : me.tool === 'bat' ? pummel : snapNeck });
    return;
  }
  if (holding()) return;                      // 업어치거나 뺏거나 끝내는 동안 누른 것은 쌓아 두지 않습니다
  if (waitBlue('kick')) return;
  const target = blueNear();
  if (target) letLoose();
  if (me.blow || me.hurl || me.pitch || me.kick || me.swing) { me.queued = 'kick'; return; }
  if (!pointer.touch && pointer.seen) me.angle = mouseAngle();
  else if (foe) me.angle = aimAt(me, foe);
  keepOpen();
  if (!target) endSlip(me.slip);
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
}
/* 무기를 쥐고 누른 Q. 갈 때와 올 때를 번갈아 휘두르고, 무적은 아닙니다. 단검과 몽둥이는 지나가는 길에 닿은 적이 모두 맞고, 일본도와 총은 한 명만 맞습니다(one). slice는 칼의 클릭으로, 짧고 빠르게 한 명만 긋습니다.
   칼: 앞에서 휘휘 세 번 저어 쫓아냅니다. 앞쪽(scare)에 있는 적은 하던 공격을 거두고 물러납니다. 물러나기 전에 날에 닿으면 한 대만큼 깎이고 밀려나며, 그때부터 피를 흘리며 느려집니다(RULES.slow).
   일본도: 클릭은 정면 치기이고, Q는 휘저어 쫓아내기입니다. 닿으면 한 번에 쓰러지지만, 무엇이든 한 번에 한 명만 벱니다.
   몽둥이: 클릭은 앞을 넓게 쓸어, 닿은 적을 모두 멀리 밀쳐 냅니다. 깎는 것은 주먹만큼이고, 총 든 적은 넘어집니다. Q는 칼처럼 휘저어 쫓습니다(stir).
   총: 몸을 틀어 뒤로 크게 뺐다가 온몸으로 후려칩니다. 두 대만큼 깎고 멀리 날려 버리지만, 다시 서기까지 더 걸립니다. 총탄은 쓰지 않습니다. */
const SWING = {                               // back 뒤로 다 빼는 때, hit 다 휘두르는 때, end 풀려나는 때, arc 양쪽으로 도는 각도, near·far 옆과 정면에서 손이 나가는 거리, twist 몸이 틀어지는 각도, lean 숙이는 거리
  dagger: { back: 0.07, hit: 0.5, end: 0.64, curve: 'line', arc: 1, near: 52, far: 62, twist: 0.2, lean: 8, hurt: 1, stun: 0.5, push: 110, scare: 240 },
  slice: { back: 0.04, hit: 0.13, end: 0.41, curve: 'quadOut', arc: 1.05, near: 42, far: 48, twist: 0.3, lean: 22, push: 8, one: true },   // 깎는 수는 cutOf가 정합니다. 바로 이어서 찌를 수 있게 조금만 밉니다
  pistol: { back: 0.12, hit: 0.23, end: 0.62, curve: 'cubicInOut', arc: 1.7, near: 44, far: 68, twist: 0.85, lean: 34, hurt: 2, stun: 0.9, push: 170, one: true },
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
const swept = ({ t, tool }) => { const { back, hit, curve } = SWING[tool]; return Ease[curve](clamp((t - back) / (hit - back), 0, 1)); };
const shooing = tool => !!SWING[tool].scare;    // 휘저어 쫓는 동작(단검과 일본도의 Q)
const swayOf = (tool, p) => shooing(tool) ? Math.cos(3 * Math.PI * p) : 1 - 2 * p;   // 휘두르는 쪽의 어디쯤인지(1에서 -1로). 휘저을 때는 세 번 오갑니다
const swingAt = ({ angle, dir, tool, reach = 1 }, p) => { if (tool === 'katana') { const { arc, near, far } = SWING.katana, fall = Ease.quadIn(Math.min(1, p / KENDO.fall)), turn = angle + dir * mix(arc, -arc, clamp((p - KENDO.fall) / (1 - KENDO.fall), 0, 1)); return { at: polar(chestOf(fight.me), turn, mix(near, far * reach, fall)), angle: turn, tip: mix(KENDO.back, 1, fall) }; } if (shooing(tool)) { const { arc, near, far } = SWING[tool], s = Math.sin(3 * Math.PI * p), turn = angle + dir * arc * swayOf(tool, p); return { at: polar(chestOf(fight.me), turn, mix(near, far, s * s) * reach), angle: turn + dir * 0.4 * s }; } const { arc, near, far } = SWING[tool], turn = angle + dir * mix(arc, -arc, p); return { at: polar(chestOf(fight.me), turn, mix(near, far, Math.sin(Math.PI * p))), angle: turn + dir * mix(0.35, -0.35, p) }; };
const katanaRest = () => polar(polar(chestOf(fight.me), fight.me.angle, 38), fight.me.angle + TAU / 4, 7);   // 두 손으로 쥐고 앞을 겨눈 자리
const hipOf = me => ({ at: polar(polar(chestOf(me), me.angle, 20), me.angle - TAU / 4, 25), angle: me.angle - 2.75 });   // 칼집에 넣은 칼: 자루가 왼쪽 앞에, 칼끝이 뒤에 있습니다
/* 납도: 일본도를 들고 있는데 적이 아무도 없으면, 잠깐 있다가 피를 털고(flick) 칼끝을 칼집에 맞춘 뒤(meet) 천천히 밀어 넣습니다(end). 걸어도 이어지고, 공격하거나 피하면 끊깁니다. */
const NOTO = { wait: 0.35, flick: 0.43, hold: 0.75, meet: 1.1, slide: 1.2, end: 1.75, out: 66 };   // out은 칼끝을 맞췄을 때 자루가 나와 있는 거리
function runSheath(dt) {
  const { me } = fight, free = me.tool === 'katana' && !me.swing && !me.pitch, was = me.noto ?? 0;
  const calmed = free && fight.on && !fight.foes.length && !fight.lost && !me.slip && !me.shield && !me.blow && !me.kick && !me.hurl && !holding();
  if (!calmed || me.sheath > 0.99) {
    me.noto = 0;
    me.sheath = calmed ? 1 : mix(me.sheath ?? 0, free && (slipping() || me.sheath > 0.5 && fight.on && !fight.foes.length) ? 1 : 0, easeTo(dt, 24));   // 회피하는 동안에도 칼집에 들어가고, 적이 없으면 넣은 채로 있습니다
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
  const { me } = fight, k = (from, till) => clamp((t - from) / (till - from), 0, 1), rest = katanaRest(), hip = hipOf(me), out = polar(hip.at, hip.angle + Math.PI, NOTO.out * (1 - Ease.cubicInOut(k(NOTO.slide, NOTO.end))));
  const flick = Ease.cubicOut(k(NOTO.wait, NOTO.flick)), meet = Ease.cubicInOut(k(NOTO.hold, NOTO.meet)), low = polar(polar(chestOf(me), me.angle, 34), me.angle + TAU / 4, 34);
  return { at: vec(mix(mix(rest.x, low.x, flick), out.x, meet), mix(mix(rest.y, low.y, flick), out.y, meet)), angle: mix(mix(steelAngle(0), me.angle + 0.95, flick), hip.angle, meet) };
}
function swordRest(k = fight.me.sheath ?? 0) {   // k는 칼집에 넣은 정도
  if (fight.me.noto > 0) return notoPose(fight.me.noto);
  const { me } = fight, rest = katanaRest(), hip = hipOf(me);
  return { at: vec(mix(rest.x, hip.at.x, k), mix(rest.y, hip.at.y, k)), angle: mix(steelAngle(0), hip.angle, k) };
}
function swingPose(w) {                       // 겨눈 자리에서 뒤로 뺐다가, 휘두르고, 다시 겨눈 자리로 옵니다. 끊겼으면(off) 있던 자리에서 곧장 돌아옵니다
  const { me } = fight, { off } = w, { back, hit, end } = SWING[w.tool], t = off ? off.from : w.t, now = swingAt(w, swept({ ...w, t })), out = Ease.cubicOut(Math.min(1, t / back)), home = Ease.cubicInOut(clamp((t - hit - (end - hit) * 0.25) / ((end - hit) * 0.75), 0, 1)), ready = 1 - (off ? out * w.t / t : Math.min(out, 1 - home));
  const sword = me.tool === 'katana' && swordRest(t < hit ? w.sheath : 0), gun = w.tool === 'pistol', rest = sword ? sword.at : restOf(me.tool).at, to = gun ? me.angle : sword ? sword.angle : steelAngle(0);
  return { at: vec(mix(now.at.x, rest.x, ready), mix(now.at.y, rest.y, ready)), angle: now.angle + (off ? bend(now.angle, to) : to - now.angle) * ready, ready, tip: mix(now.tip ?? 1, 1, ready) };   // tip은 위에서 본 칼의 길이. 치켜들면 짧아지다가 뒤로 넘어갑니다   // 휘두른 쪽으로 되돌아옵니다
}
function swingOn(dt) {
  const me = fight.me, w = me.swing, { back, end, twist } = SWING[w.tool], t = w.t;
  w.was = w.p;
  if (w.off) {
    if (!rewind(w, dt) || w.hit.length && w.off.from + w.off.t < end || looting()) return;
    me.sheath = w.sheath;                     // 뽑다 만 칼은 칼집에 그대로 있습니다
  } else {
    w.t += dt;
    w.p = swept(w);
    if (shooing(w.tool)) {
      for (let i = 0; i < 3; i++) { const when = mix(back, SWING[w.tool].hit, i / 3); if (t < when && w.t >= when) sound.swing(); }
      if (t < back && w.t >= back) scare(w.angle, SWING[w.tool].scare);
    } else if (t < back && w.t >= back) w.tool === 'pistol' || w.tool === 'bat' ? sound.heave() : w.tool === 'slice' ? sound.swish() : sound.slash();
    const { ready } = swingPose(w);
    me.angle = w.angle + w.dir * twist * swayOf(w.tool, w.p) * (1 - ready);   // 어깨가 휘두르는 쪽으로 돕니다
    if (w.t < end && !(w.tool === 'slice' && grabNow({ done: w.p >= 1 })) || looting()) return;
    me.angle = w.angle;
  }
  me.swing = null;
  keepLoot();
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
/* 흘리고 베기(일본도의 클릭, 팔이 파란 적): 옆으로 크게 휘두르지 않고 칼을 세로로 씁니다. 위에서 보면 손은 거의 제자리이고, 서 있는 칼은 짧아 보이다가 누울 때 길어집니다. 베는 동안 다른 적의 공격은 맞지 않습니다.
   뻗었던 팔을 거두는 적(reeling)에게 그냥 클릭해도 rend로 벱니다. 이때는 무적이 아니고(plain), 무기도 바꿔 쥐지 않습니다.
   rend  맨손: 발은 제자리에 두고, 두 손을 뻗은 팔 안쪽에 둔 채 칼끝을 아래로 떨어뜨렸다가(WHEEL.down), 팔 바깥쪽으로 비스듬히 올려 베어 끊습니다. 칼끝은 그대로 머리 위까지 솟았다가(WHEEL.up) 내려옵니다. 팔은 칼이 지나간 바깥쪽으로 튀어 나가고, 상대는 그대로 쓰러집니다.
   kote  무기를 든 적: 검도의 손목치기처럼, 발은 제자리에 둔 채 손목만 튕겨 상대의 손목을 벱니다. 칼끝을 위로 들어 올린 채 잠깐 멈춰 있고(잔심), 상대는 무기를 놓치고 손목을 움켜쥐었다가 무너집니다. 그 무기는 내가 쥐고, 쥐던 칼은 떨어뜨립니다. 부러진 일본도로는 누구에게나 이렇게 벱니다. */
const DUEL = {                                // far 닿는 거리, draw 칼을 다 세운 때, hit 내려친 때, home 칼을 거두기 시작하는 때, end 풀려나는 때. 내 머리는 움직이지 않습니다. far보다 멀 때만 닿을 만큼 다가섭니다
  rend: { draw: 0.08, hit: 0.15, home: 0.25, end: 0.42, far: 170, lean: 8 },
  kote: { draw: 0.12, hit: 0.17, home: 0.38, end: 0.58, far: 190, lean: 8 },
};
const WHEEL = { down: 1.8, up: 1.7, tilt: 0.38 };   // 앞으로 누운 칼에서 아래로 떨어뜨리는 각도(1.57이면 똑바로 섭니다)와, 끊고 나서 위로 솟는 각도, 칼이 도는 면이 바깥쪽으로 기운 정도
const duelKind = foe => foe.def.tool || broken() ? 'kote' : 'rend';
const REEL = { far: 122, wide: 0.7, near: 200 };   // 거두는 손이 이 안에 있어야 닿습니다. wide는 마우스에서 벗어나도 되는 각도, near는 겨눈 적으로 치는 거리
function reeling() {                          // 겨눈 적이 뻗었던 주먹이나 냉병기를 거두는 중이면 그 적. 부러진 일본도는 닿지 않습니다
  const { me } = fight, off = foe => Math.abs(bend(me.angle, aimAt(me, foe)));
  if (me.tool !== 'katana' || broken()) return null;
  const foe = fight.foes.filter(f => !f.down && !f.fly && !f.caught && dist(me, f) < REEL.near && off(f) < REEL.wide).sort((a, b) => off(a) - off(b))[0];
  return foe && foe.type !== 'gun' && !foe.stun && foe.act?.phase === 'back' && dist(chestOf(me), armsOf(foe)[foe.hand].hand) < REEL.far ? foe : null;
}
function duel(foe, plain = false) {
  if (plain) foe.openHand = foe.hand;
  const { me } = fight, kind = plain ? 'rend' : duelKind(foe), stub = broken(), { far } = DUEL[kind], side = foe.openHand, { hand } = armsOf(foe)[side], { at, angle } = swordRest(), slant = foe.def.tool ? slantOf(foe) : 0;
  const to = dist(me, foe) > far ? polar(foe, aimAt(foe, me), far) : vec(me.x, me.y);   // 칼이 닿지 않을 만큼 멀 때만 다가섭니다
  fence(to);
  for (const o of fight.foes) o.open = 0;     // 업어치기처럼 한 번에 한 명만 상대합니다
  Object.assign(foe, { held: vec(hand.x, hand.y), open: plain ? 0 : 1, act: null, swept: null, turn: false, still: false, stun: 9, vx: 0, vy: 0, push: vec(0, 0) });
  Object.assign(me, { blow: null, queued: false, hand: 1, shot: null, raise: null, vx: 0, vy: 0, duel: { t: 0, kind, plain, stub, foe, side, slant, wrist: vec(hand.x, hand.y), from: vec(me.x, me.y), to, look: me.angle, start: inBody(me, at), edge: angle - me.angle, done: false }, sheath: 0, noto: 0 });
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
  const { me } = fight, { t, kind, start, edge } = w, { draw, hit, home, end } = DUEL[kind], chest = chestOf(me), k = (from, till) => clamp((t - from) / (till - from), 0, 1);
  const ready = Ease.cubicOut(k(0, draw)), back = Ease.cubicInOut(k(home, end)), rest = swordRest();
  if (kind === 'rend') {                      // 거의 선 원을 따라 돕니다. 살짝 기울어 있어, 섰을 때도 조금은 보입니다
    const turn = WHEEL.down * Ease.cubicOut(k(0, draw)) * (1 - Ease.quadIn(k(draw, hit))) - WHEEL.up * Ease.quadOut(k(hit, home)), base = wheelHub(w), aim = aimAt(base, markOf(w)), ahead = Math.cos(turn), aside = w.side * WHEEL.tilt * Math.sin(turn);
    const at = polar(polar(base, aim, 7 * ahead), aim + TAU / 4, 7 * aside);
    return { at: blend(blend(offBody(me, start), at, ready), rest.at, back), angle: turnTo(turnTo(me.angle + edge, aim + Math.atan2(aside, ahead), Math.min(1, ready * 2)), rest.angle, back), tip: mix(Math.hypot(ahead, aside), 1, back) };
  }
  const p = Ease.quadIn(k(draw, hit)), lift = Ease.cubicOut(k(hit + 0.02, hit + 0.13)), mark = markOf(w), aim = aimAt(chest, mark);   // 치고 나면 칼끝을 위로 들어 올려(lift), 위에서 보면 짧아집니다
  const at = polar(chest, aim, mix(24, (w.stub ? clamp(dist(chest, mark) - 26, KOTE.near, KOTE.stretch) : clamp(dist(chest, mark) - 66, KOTE.near, KOTE.far)), p) - 8 * lift), angle = aim, tip = mix(1, mix(mix(0.3, 1, p), KOTE.up, lift), ready);
  return { at: blend(blend(offBody(me, start), at, ready), rest.at, back), angle: turnTo(turnTo(me.angle + edge, angle, ready), rest.angle, back), tip: mix(tip, 1, back) };
}
function duelOn(dt) {
  const { me } = fight, w = me.duel, { kind, foe, from, to, look } = w, d = DUEL[kind], was = w.t;
  w.t += dt;
  const p = Ease.cubicOut(Math.min(1, w.t / (d.hit * 0.8)));   // 멀지 않으면 from과 to가 같아 제자리입니다
  Object.assign(me, blend(from, to, p), { angle: turnTo(look, aimAt(me, foe), Math.min(1, p * 1.5)) });
  if (was < d.draw && w.t >= d.draw) kind === 'rend' ? sound.slash() : sound.swish();

  if (!w.done) {
    foe.open = w.plain ? 0 : 1;               // 흘려낸 팔은 베일 때까지 파랗습니다. 거두던 팔은 파래지지 않습니다
    if (w.t >= d.hit) w.done = true;
    if (w.done) dismember(w);
  }
  if (w.t < d.end || looting()) return;
  me.duel = null;
  keepLoot();
  next();
}
function dismember(w) {                       // rend는 팔 하나를 잘라 내고, kote는 손목을 베어 상처를 냅니다
  const { me } = fight, { kind, foe, side, wrist, t } = w, whole = kind === 'rend', turn = aimAt(me, foe), slit = markOf(w), way = whole ? duelPose({ ...w, t: DUEL.rend.hit }).angle : turn + side * 0.8;
  w.mark = vec(slit.x, slit.y);
  splashAt(slit, way, whole ? 24 : 12);
  sound.cut();
  if (whole) sound.rip();
  const item = whole ? drop(foe, 'shot', turn) : drop(foe, 'sever', foe.angle), body = fight.bodies.at(-1);
  if (whole) {
    const spot = polar(slit, turn - side * 1.5, 105);
    fence(spot);
    Object.assign(body, { side: -side, fling: 40, maim: { t: 0, from: vec(slit.x, slit.y), to: spot, angle: aimAt(slit, wrist), long: Math.max(8, dist(slit, wrist)), spin: side * 2.4 } });
  } else body.nick = true;                    // 손목에 남는 상처
  wear();
  if (!w.plain) takeLoot(item, DUEL[kind].end - t);
}
const FOREARM = 36;                           // 떨어진 팔의 길이. 시체에 위팔이 남아 있어서 팔뚝만큼입니다
const maimed = (o, pose) => ({ ...pose, arms: pose.arms.map(([joint, hand], i) => i ? [joint] : [joint, hand]) });   // 잘린 팔은 짧게 남습니다
function slay(foe, way) {                   // 일본도에 베인 적: 그 자리에 무너지고, 몸통에 대각선으로 베인 자국이 남습니다
  const { swing: w } = fight.me, head = foeHead(foe), sway = w?.tool === 'katana' && foe.open > 0;
  splashAt(head, way, 14);
  sound.cut();
  const item = drop(foe);
  fight.bodies.at(-1).slash = Math.random() < 0.5 ? -1 : 1;   // 그어진 쪽
  wear();
  if (sway) takeLoot(item, SWING[w.tool].end - w.t);
}
function swingHit() {                         // 지나온 길을 잘게 나누어 봅니다
  const w = fight.me.swing, n = 14;
  if (!w || w.off || w.p === w.was) return;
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
    }
  }
}
function clout(foe, way, { hurt, stun, push }) {   // 휘두른 무기에 맞아 way 쪽으로 비스듬히 밀려납니다. 단검에 맞으면 피를 흘리고, 총이나 몽둥이에 맞으면 튕겨 나갑니다
  const from = aimAt(fight.me, foe), head = foeHead(foe), knife = edged(), bat = fight.me.tool === 'bat';
  foe.hp -= hurt;
  Object.assign(foe, { flash: 0.12, open: 0, stun: Math.max(stun, foe.def.daze), act: null, swept: null, turn: false, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, flung: !knife, push: polar(vec(0, 0), from + bend(from, way) * 0.35, push) });
  if (knife) foe.bleed ||= 0.001;
  else sparkAt(head, way, bat ? 10 : 16, COLOR.ink);
  if (!bat) splashAt(head, way, knife ? 10 : 8);
  knife ? sound.cut() : bat ? sound.bonk() : sound.whip();
  if (foe.hp <= 0) drop(foe);
  else if (foe.type === 'gun' && !knife || foe.down) topple(foe, aimAt(vec(0, 0), foe.push));
}
const kickFoot = p => polar(fight.me, fight.me.kick.angle, mix(12, KICK.reach, p));
const LEG_R = 9;                              // 차는 다리 굵기의 절반. 그려진 다리에 머리가 닿으면 맞습니다
const kickOut = k => k.off || k.t < KICK.hit && !k.done ? k.p : k.far * (1 - Ease.quadOut(clamp((k.t - KICK.hit) / (KICK.end - KICK.hit), 0, 1)));   // 닿자마자 튕기듯 거둡니다
// 몸을 젖힌 정도. 가까운 적에게 막혀 다리를 덜 뻗어도 끝까지 젖히고, 다리를 거둔 뒤에도 천천히 일어섭니다. 다 서야 다음 동작을 할 수 있습니다
const kickBack = k => k.off || k.t < KICK.hit && !k.done ? k.p : 1 - Ease.cubicInOut(clamp((k.t - KICK.hit) / (KICK.free - KICK.hit), 0, 1));
function kickOn(dt) {
  const me = fight.me, k = me.kick;
  k.was = k.p;
  const home = k.off && rewind(k, dt);
  if (!k.off) k.t += dt;
  if (!k.done) k.p = Ease.cubicOut(Math.min(1, k.t / KICK.hit));
  if (k.off ? !home : !k.done || k.t < KICK.free) return;
  me.kick = null;
  next();
}
function kickHit() {
  const k = fight.me.kick, n = 12;
  if (!k || k.done || k.off || !k.t) return;
  const now = kickFoot(k.p);
  for (let i = 1; i <= n; i++) {
    const at = vec(mix(k.at.x, now.x, i / n), mix(k.at.y, now.y, i / n)), foe = fight.foes.find(f => offLine(foeHead(f), fight.me, at) < LEG_R + HEAD_R * f.size);
    if (!foe) continue;
    Object.assign(k, { done: true, far: mix(k.was, k.p, i / n) });
    foe.hp--;
    Object.assign(foe, { flash: 0.12, open: 0, stun: Math.max(KICK.stun, foe.def.daze), act: null, swept: null, turn: false, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, push: polar(vec(0, 0), k.angle, KICK.push), flung: true });
    sparkAt(at, k.angle, 10, COLOR.ink);
    sound.counter();
    if (foe.hp <= 0) drop(foe);
    else topple(foe, k.angle);
    return;
  }
  k.at = now;
  if (k.p >= 1) k.done = true;
}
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
  if (o.how === 'sever' && Math.floor(o.t / 0.13) > beats) splashAt(polar(polar(o, o.angle, 42), o.angle + TAU / 4, o.side * 18), o.angle + o.side * (0.4 + Math.random() * 0.5), 5);   // 맥박에 맞춰 뿜습니다
  if (o.impale) { if (o.t < 0) pushed(o, dt); }
  else if (o.how === 'thrown' || o.how === 'shot') { Object.assign(o, polar(o, o.angle, (o.fling ?? 130) * dt)); fence(o); }   // 칼의 힘에 뒤로 조금 밀리며 넘어갑니다
  if (o.t < DROP_TIME) return;
  sound.slam();
  const chest = polar(at, o.angle, 22);       // 닿는 순간 둘레로 먼지가 입니다
  for (const side of [-1, 1]) sparkAt(chest, o.angle + side * TAU / 4, 5, COLOR.dead);
  if (o.how === 'thrown' && !o.pulled && spent({ tool: o.stuck, rounds: o.rounds })) snapInside(o);
}
function drop(foe, how, angle) {              // how는 칼이나 총에 죽은 까닭('stab', 'thrown', 'sever', 'shot'), angle은 칼이 들어온 방향. 바닥에 떨어진 무기를 돌려줍니다
  fight.foes = fight.foes.filter(o => o !== foe);
  fight.bodies.push({ ...slumpOf(foe.angle), x: foe.x, y: foe.y, size: foe.size,
    ...(how === 'stab' && { how, angle: angle + Math.PI }), ...((how === 'thrown' || how === 'shot') && { how, angle, side: 1 }), ...(how === 'sever' && { how, angle, side: foe.openHand, t: -CUT.stand }) });   // 찔리면 내 쪽으로 접히고, 던진 칼이나 총에 맞으면 날아온 쪽으로 넘어갑니다
  if (foe.down) Object.assign(fight.bodies.at(-1), { how: how === 'thrown' ? how : 'shot', angle: foe.down.angle, side: 1, t: DROP_TIME * Math.min(1, foe.down.t / KNOCK.fall) });   // 누운 채로 끝납니다. 던져서 맞힌 칼은 꽂힌 채 남습니다
  if (fight.bodies.length > 24) fight.bodies.shift();
  if (!foe.def.tool) return null;
  const lay = foe.angle + 1.1, from = polar(foe, lay, 34), to = polar(from, lay + TAU / 4, foe.hand * 46), item = { x: from.x, y: from.y, angle: lay, from, to, t: 0, tool: foe.def.tool, rounds: foe.rounds };   // 들고 있던 무기는 손에서 놓쳐 옆에 떨어집니다
  fence(to);
  layKnife(item);
  return item;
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
function takeHit(angle) {
  const me = fight.me;
  if (slipping() || guarded() || fight.lost) return false;
  if (!RULES.immortal) me.hp--;
  fight.hurt++;
  for (const foe of fight.foes) foe.open = 0;   // 맞으면 기회도 사라집니다
  me.flash = 0.15;                            // 맞은 뒤에 봐주는 시간은 없습니다. 여럿이 한꺼번에 때리면 때린 수만큼 답니다
  sparkAt(headOf(me), angle, 9, COLOR.red);
  if (me.shield) letGo();                     // 한 대라도 맞으면 붙잡은 적을 놓칩니다
  if (me.hp > 0) { sound.hurt(); return true; }
  sound.fall();
  if (me.gut && !me.gut.freed) drop(me.gut.foe, 'stab', me.gut.foe.angle - Math.PI);   // 칼에 박혀 있던 적은 함께 쓰러집니다
  if (me.duel && !me.duel.done) Object.assign(me.duel.foe, { open: 0, held: null, stun: 0.4 });   // 베기 전에 내가 쓰러졌습니다
  keepLoot();
  loseGrip();
  Object.assign(me, { blow: null, kick: null, swing: null, twist: null, gut: null, cut: null, whip: null, duel: null, stagger: null, parry: null, queued: false });
  me.hurl = me.pitch = null;
  Object.assign(fight, { lost: true, wait: 0 });
  me.down = slumpOf(me.angle);
  return true;
}

/* ───────── 한 걸음 ───────── */
const stopped = () => fight.away || fight.tuning || !fight.on;
function tickFight(dt) {
  const { tap, dodge, kick: foot, hand, pick } = trigger;
  trigger.tap = false;
  trigger.dodge = trigger.kick = trigger.hand = trigger.pick = false;
  if (dodge) slip();
  if (tap) strike();
  if (foot) kick();
  if (hand) useHand();
  if (pick) pickUp();
  const { x, y } = walking();
  if (!x && !y) fight.rested = true;          // 누르고 있던 키로는 새 대치가 깨지지 않습니다
  else if (fight.rested && !fight.lost) fight.on = true;
  if (!fight.on && !fight.away && !fight.tuning) faceOff(dt);
  if (stopped()) return;
  runFx(dt);
  for (const g of fight.ghosts) g.age += dt;
  fight.ghosts = fight.ghosts.filter(g => g.age < 0.12);
  if (fight.lost) fight.wait += dt;
  moveMe(dt);
  scavenge();
  if (!fight.lost) direct(dt);
  for (const foe of [...fight.foes]) moveFoe(foe, dt);
  spread();
  punchHit();
  jabHit();
  kickHit();
  swingHit();
  runShots(dt);
  runBodies(dt);
}
addEventListener('blur', () => { fight.away = true; });
addEventListener('focus', () => { fight.away = false; });
addEventListener('pointerdown', () => { fight.away = false; }, true);
