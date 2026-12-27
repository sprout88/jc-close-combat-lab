// 적: 당겼다가 뻗는 공격, 총알, 무기 줍기, 차례와 걸음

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
const CHOP = 124;                             // 일본도가 내딛어 맞추려는 거리. 이보다 가까우면 내딛지 않습니다
const BARREL = 8 + BAT_HAND + (BITE.bat + LONG.bat) / 2;   // 적의 가운데에서 몽둥이의 굵은 끝 한가운데까지의 거리
const KENDO = { rest: 0.1, high: 18, back: -0.8, fall: 0.35 };   // 겨눌 때 칼끝이 벌어진 각도, 치켜든 손의 자리(이마 앞), 뒤로 넘어간 칼이 보이는 길이, 휘두르는 동안 중 칼이 다 떨어지는 때
/* 적이 쥔 무기의 자리: 쥔 손(a), 끝(b), 방향(angle), 위에서 보아 짧아진 정도(short), 맞는 부분이 시작되는 자리(bite).
   hub는 숙인 정도에 흔들리지 않는 중심입니다. 그래야 길이 정확한 원호와 직선이 됩니다. */
function weaponOf(foe, v = pullOf(foe)) {
  const { def } = foe, hub = polar(foe, foe.angle, 8);
  if (SWINGS[foe.style]) return formOf(foe, v, hub);   // 동작 조절에서 시험하는 휘두르는 법
  if (def.tool === 'katana') return katanaOf(foe, v, hub);
  if (def.arc) return batOf(foe, v, hub);
  if (shooter(foe)) return pistolOf(foe, v, hub);
  if (foe.type === 'knife') return knifeOf(foe, v, hub);
  const side = foe.hand * mix(15, v > 0 ? 3 : 24, Math.abs(v)), a = beside(chestOf(foe), foe.angle, v < 0 ? mix(33, -6, -v) : mix(33, def.reach ?? 104, v), side);
  return { a, b: a, angle: foe.angle };
}
const swayOfFoe = foe => foe.act ? 0 : -Math.sin(foe.step) * foe.hand * foe.gait * 5;   // 걸음에 맞춰 흔들리는 손
function katanaOf(foe, v, hub) {              // 치켜들면 위에서 본 칼은 짧아지다가 머리 뒤로 넘어가고(short가 음수), 내려치면 앞으로 떨어져 다 펴진 뒤 작은 부채꼴(arc)만큼 베어 내립니다
  const { def } = foe, out = foe.act?.phase === 'out', k = (v + 1) / 2, fall = Ease.quadIn(Math.min(1, k / KENDO.fall)), up = Math.max(0, -v), rest = foe.act ? 0 : -Math.sin(foe.step) * foe.gait * 3;
  const turn = out ? mix(def.arc, -def.arc, span(k, KENDO.fall, 1)) : v < 0 ? mix(KENDO.rest, def.arc, up) : mix(KENDO.rest, -def.arc, v), angle = foe.angle + turn * foe.hand;
  const short = out ? mix(KENDO.back, 1, fall) : mix(1, KENDO.back, up), far = out ? mix(KENDO.high, def.hold, fall) : v < 0 ? mix(34, KENDO.high, up) : mix(34, def.hold, v);
  const a = polar(polar(hub, angle, far), foe.angle + TAU / 4, rest);
  return { a, b: polar(a, angle, longOf(def) * short), angle, short, bite: polar(a, angle, biteOf(def) * short) };
}
/* 휘두르는 법 시험판(동작 조절의 '테스트:'에서만 나옵니다. foe.style로 고릅니다).
   자세마다 쥔 손의 방향(aim)과 거리(far), 무기의 방향(turn), 위에서 보아 짧아진 정도(short)를 정합니다. 쉬는 자세(rest), 다 당긴 자세(wind), 뻗는 동안(out(k), k는 0에서 1)
   맞는지와 바닥의 예고는 이 자리를 그대로 따릅니다 */
const FORM_REST = { bat: { aim: 0.45, far: 34, turn: 0.45, short: 1 }, katana: { aim: KENDO.rest, far: 34, turn: KENDO.rest, short: 1 } };
const SWINGS = {
  chop: { wind: { aim: 0.1, far: 18, turn: 0.1, short: -0.6 },     // 몽둥이 내려치기: 머리 위로 치켜들었다가 앞으로 곧게 내려칩니다
    out: k => { const f = Ease.quadIn(Math.min(1, k / 0.5)); return { aim: 0.05, far: mix(18, BAT_HAND, f), turn: 0.05, short: mix(-0.6, 1, f) }; } },
  slant: { wind: { aim: 0.9, far: 40, turn: 1.1, short: 0.6 },     // 몽둥이 비스듬히: 쥔 손 쪽 어깨 위에서 앞으로 비스듬히 짧게 휘두릅니다
    out: k => ({ aim: mix(0.9, -0.2, k), far: mix(40, BAT_HAND, Math.min(1, 2 * k)), turn: mix(1.1, -0.35, k), short: mix(0.6, 1, Math.min(1, 2 * k)) }) },
  poke: { rest: { aim: 0.3, far: 30, turn: 0.25, short: 1 }, wind: { aim: 0.15, far: 6, turn: 0.05, short: 0.9 },   // 몽둥이 찌르기: 끝으로 앞을 쿡 찌릅니다
    out: k => ({ aim: 0.05, far: mix(6, 56, k), turn: 0.02, short: 1 }) },
  kesa: { wind: { aim: 0.6, far: KENDO.high, turn: 0.7, short: -0.5 },   // 일본도 대각 베기: 쥔 손 쪽 어깨 위로 치켜들었다가 반대쪽 아래로 비스듬히 벱니다
    out: (k, def) => { const f = Ease.quadIn(Math.min(1, k / 0.45)); return { aim: mix(0.6, -0.1, k), far: mix(KENDO.high, def.hold, f), turn: mix(0.7, -0.45, k), short: mix(-0.5, 1, f) }; } },
  tsuki: { wind: { aim: 0.05, far: 10, turn: 0.03, short: 0.95 },   // 일본도 찌르기: 칼끝을 겨눈 채 당겼다가 곧게 찌릅니다
    out: (k, def) => ({ aim: 0, far: mix(10, def.hold + 6, k), turn: 0, short: 1 }) },
  yoko: { wind: { aim: 1, far: 30, turn: 1.3, short: 0.85 },       // 일본도 옆으로 베기: 쥔 손 쪽으로 눕혀 당겼다가 옆으로 크게 벱니다
    out: (k, def) => ({ aim: mix(1, -0.6, k), far: mix(30, def.hold, Math.min(1, 2 * k)), turn: mix(1.3, -0.9, k), short: mix(0.85, 1, Math.min(1, 3 * k)) }) },
};
function formOf(foe, v, hub) {
  const { def } = foe, form = SWINGS[foe.style], rest = form.rest ?? FORM_REST[def.tool], mixed = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, mix(a[key], b[key], k)]));
  const p = foe.act?.phase === 'out' ? form.out((v + 1) / 2, def) : v < 0 ? mixed(rest, form.wind, -v) : mixed(rest, form.out(1, def), v);
  const sway = foe.act ? 0 : -Math.sin(foe.step) * foe.gait * 3, angle = foe.angle + p.turn * foe.hand, a = polar(polar(hub, foe.angle + p.aim * foe.hand, p.far), foe.angle + TAU / 4, sway);
  return { a, b: polar(a, angle, longOf(def) * p.short), angle, short: p.short, bite: polar(a, angle, biteOf(def) * p.short) };
}
function batOf(foe, v, hub) {                 // hub를 중심으로 같은 거리에서 돕니다
  const { def } = foe, phase = foe.act?.phase, rest = 0.45, turn = v < 0 ? mix(rest, def.arc, -v) : mix(rest, -def.arc, v), angle = foe.angle + turn * foe.hand;
  const a = polar(hub, angle, phase === 'out' ? BAT_HAND : mix(34, BAT_HAND, Math.abs(v))), lay = angle + (phase === 'wind' ? foe.hand * 0.4 * Math.sin(Math.PI * -v) : 0);
  return { a, b: polar(a, lay, LONG[def.tool]), angle: lay, bite: polar(a, lay, BITE[def.tool]) };
}
function pistolOf(foe, v, hub) {              // 평소에는 총구를 내려 들고 있다가, 당기는 동안 곧게 겨누고, 쏘면 반동으로 밀립니다
  const { def } = foe, { t = 0, tilt = 0, phase, last = 0 } = foe.act ?? {}, up = Math.max(foe.level, phase === 'out' ? 1 : phase === 'wind' ? Ease.backOut(Math.min(1, t / def.wind[0] / 0.5)) : v), jolt = phase === 'out' ? kickOf(t - last) : phase === 'back' ? kickOf(def.out[0] - last + t) : 0;   // 반동은 마지막으로 쏜 때부터 잽니다(소총은 여러 발)
  const load = foe.reload > 0 ? clamp(Math.min(foe.reload / def.reload / 0.12, (1 - foe.reload / def.reload) / 0.1), 0, 1) : 0;   // 재장전하느라 총을 기울인 정도
  const short = Math.min(1, mix(mix(0.7, 1, up), 1, load));
  if (def.tool === 'rifle') {                 // 소총은 몸 가까이 붙여 두 손으로 쥐고, 내릴 때도 총구만 비스듬히 숙입니다
    const a = beside(hub, foe.angle, mix(4, RIFLE.hold - 6, up) - RIFLE.kick * jolt + swayOfFoe(foe), foe.hand * mix(18, RIFLE.aside, up)), angle = foe.angle - foe.hand * mix(0.7 * (1 - up), 0.45, load) + tilt * jolt;
    return { a, b: beside(a, angle, RIFLE.muzzle * short, foe.hand * RIFLE.muzzleSide), angle, short };
  }
  const a = beside(hub, foe.angle, mix(26, 60, up) - 18 * jolt + swayOfFoe(foe), foe.hand * mix(14, 0, up)), angle = foe.angle - foe.hand * mix(0.9 * (1 - up), 0.55, load) + tilt * jolt;
  return { a, b: polar(a, angle, MUZZLE * short), angle, short };
}
function knifeOf(foe, v, hub) {               // 평소에는 칼을 허리 옆에 붙여 숨기듯 들고, 빈손을 앞에 둡니다. 당길 때 칼을 더 빼고, 찌를 때는 허리에서 상대까지 한 직선으로 나갑니다
  const out = foe.act?.phase === 'out', slant = foe.slant ?? 0.17, long = foe.def.reach + 18, rest = [4, 28], hip = [-18, HIP], far = [hip[0] + long * Math.cos(slant), hip[1] - long * Math.sin(slant)];   // [앞으로, 옆으로]
  const [ahead, aside] = out ? blend(hip, far, (v + 1) / 2) : blend(rest, v < 0 ? hip : far, Math.abs(v)), aim = out ? 1 : Math.min(1, Math.abs(v) * 1.6);
  const angle = foe.angle + foe.hand * mix(-0.32, -slant, aim), a = beside(hub, foe.angle, ahead + swayOfFoe(foe), foe.hand * aside), short = mix(0.72, 1, aim);   // 늘어뜨린 칼은 위에서 짧아 보입니다
  return { a, b: polar(a, angle, LONG.knife * short), angle, short, bite: polar(a, angle, 9) };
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
    const hits = (at, r = HEAD_R, part = def.bite) => part === 'tip' && w.short < 0.95 ? false : def.tool ? touchesTool(at, part, w.a, w.angle, HELD_SCALE, r, w.short) : dist(at, w.a) < r + def.r;
    if (foe.act.done || guarded()) continue;               // 공격 하나는 한 번만 맞습니다
    if (!foe.act.pierced && coverOf().some(c => hits(c.at, c.r, heldAs(foe)))) {   // 붙든 적(방패든 팔 꺾기든)이 대신 맞습니다. 몽둥이는 손잡이까지 걸립니다
      coverHit(foe.angle, def.hurt);
      if (!def.tool) { foe.act.done = true; continue; }   // 주먹은 붙든 적에게서 멈춥니다
      foe.act.pierced = true;                             // 칼, 몽둥이, 일본도는 붙든 적을 꿰뚫고 나까지 닿습니다. 총은 fire에서 막힙니다
    }
    if (hits(head)) { foe.act.done = true; if ((foe.act.struck = takeHit(foe.angle, def.hurt, bladed(def.tool))) && fight.lost && foe.type === 'katana') fight.me.down.slash = foe.hand; }
  }
}
// 내딛기. 칼은 찌르는 직선을 따라, 나머지는 보는 쪽으로 나갑니다. 나와 부딪힐 만큼은 나가지 않습니다. 몽둥이는 굵은 끝이 내 머리에 오도록 발을 앞뒤로 맞추므로, 당기기 시작한 뒤에 파고들어야 삽니다. 일본도는 물러서지 않으므로 처음부터 붙어 있어도 맞지 않습니다
const strideOf = foe => { const { def } = foe, far = dist(foe, fight.me); return def.tool === 'bat' ? clamp(far - BARREL, -def.step, def.step) : def.bite === 'tip' ? clamp(far - CHOP, 0, def.step) : Math.min(def.step, Math.max(0, far - gapOf(foe))); };
const wayOf = foe => foe.angle - (foe.type === 'knife' ? foe.hand * (foe.slant ?? 0.17) : 0);
const stepOf = (foe, p) => polar(foe.act.from ?? foe, wayOf(foe), (foe.act.step ?? strideOf(foe)) * p);
/* 팔을 뻗고 있으면 반격할 수 있고, 굽히면 반격할 수 없습니다. 빗나간 팔은 반격할 수 있는 동안(RULES.gape, 파란 동안) 다 뻗은 채 멈춰 있다가, 그게 끝나야 거둡니다.
   그 공격에 내가 맞았거나, 내가 원 밖으로 나가 기회가 끝났으면 바로 거둡니다. */
const reaching = foe => { const { after } = foe; return !!after && !foe.left && (after.t < RULES.gape || foe.open > 0); };
function runAct(foe, dt) {
  const { act, def } = foe;
  act.t += dt;
  if (act.phase === 'back' && reaching(foe)) act.t = 0;   // 거두지 않고 뻗은 채 있습니다
  if (act.phase === 'pick') { scoopOn(foe, dt); return; }
  const [time, curve] = def[act.phase];
  if (def.arc && act.phase === 'wind') { Object.assign(foe, stepOf(foe, Math.min(1, act.t / time))); fence(foe); }   // 몽둥이는 당기면서 내딛고, 휘두르는 동안은 발을 붙입니다
  if (act.phase === 'wind') {                 // 방향은 당기기 시작할 때 정해졌습니다. 총이 아니면 내가 움직여도 따라오지 않습니다
    if (def.track && act.t < time - def.lock) foe.angle = turnTo(foe.angle, foresee(foe), easeTo(dt, def.track));
    if (act.t < time) return;
    Object.assign(act, { phase: 'out', t: 0, from: vec(foe.x, foe.y), step: strideOf(foe) });
    shooter(foe) ? fire(foe) : foe.type === 'katana' ? sound.slash() : sound.swing();
    return;
  }
  if (act.phase === 'out') {
    const p = Ease[curve](Math.min(1, act.t / time)), before = Ease[curve](clamp((act.t - dt) / time, 0, 1));
    if (def.step && !def.arc) { Object.assign(foe, stepOf(foe, p)); fence(foe); }
    if (def.burst) while ((act.shots ?? 1) < def.burst && act.t >= (act.shots ?? 1) * def.rate && foe.clip > 0) { act.shots = (act.shots ?? 1) + 1; fire(foe); }   // 소총: 굳은 줄을 따라 rate초마다 burst발까지 이어 쏩니다
    if (!shooter(foe)) foe.swept = [mix(-1, 1, before), mix(-1, 1, p)];   // 자리와 자세가 다 정해진 뒤에 맞았는지 봅니다
    if (act.t >= time) { Object.assign(act, { phase: 'back', t: 0 }); foe.after = missedBy(foe); }
    return;
  }
  if (act.t < time) return;
  foe.act = null;
  foe.turn = false;
  foe.rest = 0.3 + Math.random() * 0.6 + (def.pause ?? 0);   // 더미는 한참 쉬었다가 다시 내지릅니다
  foe.hand *= def.tool ? 1 : -1;              // 주먹은 번갈아 씁니다
  if (lameOn(foe, foe.hand)) foe.hand = -foe.hand;   // 다친 팔로는 때리지 않습니다
}
/* 총: 쏘는 순간 겨눈 줄에서 처음 닿는 것이 바로 맞습니다. 총알은 날아다니지 않고, 지나간 자국만 잠깐 남습니다. 총마다 남은 총탄이 있고, 빼앗거나 주우면 그대로 이어서 씁니다.
   총탄이 떨어진 적은 총을 버리고 주먹으로 싸웁니다. */
const MUZZLE = 30;                            // 쥔 손에서 총구까지의 거리
/* 소총(특수부대의 짧은 M4 계열 카빈): 두 손으로 쥡니다. muzzle 쥔 손에서 총구까지, hold 가슴에서 손잡이를 쥔 손까지, aside 그 손이 옆으로 비켜난 거리, fore 손잡이에서 총열 덮개를 받치는 빈손까지,
   gap 다음 발까지의 시간(누르고 있으면 이어서 쏩니다), kick 반동에 뒤로 밀리는 거리 */
const RIFLE = { muzzle: 67, muzzleSide: 0, hold: 22, aside: 12, fore: 42, foreSide: 0, twist: 0.9, out: 30, outFore: 26, gap: 0.1, kick: 9, port: 19.1, portSide: 2.8, crank: -5.1, crankSide: -6, pull: 7.2 };
/* 소총은 개머리판을 오른팔 안쪽에 붙이고, 몸 오른쪽에 듭니다(위에서 본 그림). 쥔 손(권총 손잡이)에서 [앞으로, 바깥쪽으로] 잰 자리들: muzzle·muzzleSide 총구, fore·foreSide 빈손이 쥐는 레일의 앞끝(앞팔을 쭉 뻗어 총열 쪽을 쥡니다), twist 앞 어깨를 내미는 각도, out 다 쏘고 옆으로 눕혀 들 때 바깥으로 비켜 드는 거리, outFore 그때 앞손이 쥐는 자리,
   port·portSide 바깥쪽 탄피 구멍, crank·crankSide 빈손이 당기는 장전 손잡이 날개, pull 손잡이를 당기는 거리. 모두 그림을 쥔 크기로 잰 것 */
// 소총의 노리쇠: 쏘는 순간 확 물러났다가 다음 발(RIFLE.gap) 전에 닫힙니다
const boltAt = t => t < 0.015 ? t / 0.015 : 1 - Ease.quadIn(clamp((t - 0.025) / 0.045, 0, 1));
function rifleBlast(grip, angle, hand = 1) {  // 소총 한 발: 바깥쪽 탄피 구멍에서 탄피가 튀고, 소음기에서 가스가 치익 뿜어 나오고, 탄피 구멍에서도 연기가 조금 샙니다. hand는 쥔 손의 쪽
  shellAt(beside(grip, angle, RIFLE.port, hand * RIFLE.portSide), angle + hand * (TAU / 4 + 0.35));
  smokeAt(beside(grip, angle, RIFLE.muzzle, hand * RIFLE.muzzleSide), angle, 5, 1);
  smokeAt(beside(grip, angle, RIFLE.port, hand * RIFLE.portSide), angle + hand * TAU / 4, 2, 0.45);
}
const gunTool = tool => tool === 'pistol' || tool === 'rifle';   // 쏘는 무기
const shooter = o => o.type === 'gun' || o.type === 'rifle';     // 쏘는 적
const muzzleOf = tool => tool === 'rifle' ? RIFLE.muzzle : MUZZLE;
const shotGap = () => fight.me.tool === 'rifle' ? RIFLE.gap : GUN.gap;
const laidOf = (tool, rounds = 1) => tool === 'rifle' ? (rounds > 0 || cheating('endless') ? 'rifleSide' : 'rifleBare') : 'laid';   // 바닥에 눕거나 날아가는 총의 옆모습. 다 쏜 소총은 탄창이 없습니다
const GUN = { gap: 0.3, hold: 46, r: 3 };   // 내가 쏠 때: 다음 발까지의 시간, 가슴에서 총을 쥔 손까지의 거리, 총알 굵기의 절반
// 반동: 확 튕겼다가, 겨눈 자리를 조금 지나쳐 돌아옵니다. t는 쏜 뒤의 시간. tiltNow는 총구가 튀는 각도로, 쏠 때마다 다릅니다
const kickOf = t => t < 0.035 ? Ease.quadOut(t / 0.035) : 1 - Ease.backOut(Math.min(1, (t - 0.035) / 0.235));
const tiltNow = () => (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.16);
const shove = (o, angle, far) => Object.assign(o, { lean: polar(o.lean, angle + Math.PI, far) });   // 반동에 상체가 뒤로 밀렸다가 돌아옵니다
const RAISE = 0.26;                           // 꺼내거나 주운 총을 허리에서 들어 겨누는 시간
const aimed = foe => weaponOf({ ...foe, act: { phase: 'out' } }, -1);   // 다 겨눈 총
function fire(foe) {
  const aim = aimed(foe), drift = foe.def.spread && (foe.act.shots ?? 1) > 1 ? (Math.random() * 2 - 1) * foe.def.spread : 0, angle = aim.angle + drift, b = drift ? polar(aim.a, angle, dist(aim.a, aim.b)) : aim.b, along = (b.x - foe.x) * Math.cos(angle) + (b.y - foe.y) * Math.sin(angle), from = polar(b, angle, -along),   // 줄은 총구를 지나는 겨눈 줄 그대로입니다(예고 줄과 같음). 몸 옆에 든 소총도   // 소총의 둘째 발부터는 반동에 좌우로 조금씩 흔들립니다(spread)
  tip = dist(from, b), far = wallAt(from, angle);   // 겨눈 줄은 몸의 가운데를 지납니다. 몸에서부터 살펴서, 총구보다 가까이 붙어도 맞습니다
  const ray = (at, till = far, size = 1) => rayHit(from, angle, till, foe.def.r, at, size), trail = end => { if (end > tip) trailAt(b, polar(from, angle, end), COLOR.red); };
  foe.clip--;
  Object.assign(foe.act, { tilt: tiltNow(), last: foe.act.t });
  sparkAt(b, angle, 5, COLOR.red);
  if (foe.def.tool === 'rifle') rifleBlast(aim.a, angle, foe.hand);
  sound.shot();
  shove(foe, angle, 16);
  const hit = guarded() ? null : ray(headOf(fight.me));
  const cover = coverOf().map(c => ray(c.at, hit ?? far, c.r / HEAD_R)).filter(d => d !== null);
  if (cover.length) {                         // 앞에 세운 적이 대신 맞습니다
    trail(Math.min(...cover));
    coverHit(angle);
    return;
  }
  trail(hit ?? far);
  if (hit !== null) foe.act.struck = takeHit(angle, foe.def.hurt);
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
const loaded = () => cheating('endless') || fight.me.rounds > 0;
/* 빈 탄창 버리기(내 권총과 소총): 마지막 발의 반동이 가라앉으면(wait) 총을 살짝 반대로 비틀었다가(coil), 총열을 축으로 드릴처럼 휙 돌려(snap) 그 힘으로 빈 탄창을 바깥쪽 멀리 튕겨 보냅니다.
   돌아가는 총은 위에서 본 그림이 납작해지다가, 반쯤 돌았을 때 옆모습으로 바뀌어 펴지고(settle), 그 뒤로는 옆으로 눕혀 든 채 남습니다. 옆모습은 슬라이드(노리쇠)가 물려 탄피 구멍이 뚫려 있고, 소총은 탄창도 없습니다.
   새 탄창을 끼우지는 않습니다. 총알이 다 떨어졌다는 것을 한눈에 알 수 있습니다 */
const DUMP = { wait: 0.12, coil: 0.09, snap: 0.06, settle: 0.18, back: 0.35, far: 150 };
const DUMP_SWAP = DUMP.coil + DUMP.snap / 2, DUMP_END = DUMP.coil + DUMP.snap + DUMP.settle;   // 옆모습으로 바뀌며 탄창이 날아가는 때, 다 펴지는 때
const magWell = tool => tool === 'rifle' ? 12 : 0;   // 쥔 손에서 탄창이 꽂힌 곳까지
const emptySide = o => o === fight.me && gunTool(o.tool) && !loaded() && (o.dump ? o.dump.t >= DUMP_SWAP : !o.shot);   // 다 쏜 총을 옆으로 눕혀 든 모습인지
function rollSquash(o) {                      // 총열을 축으로 돌리는 총의 위아래 크기. 위에서 본 그림은 납작해지고, 옆모습은 펴집니다
  const t = o.dump?.t ?? 0, { coil, snap, settle, back } = DUMP;
  if (t <= 0) return 1;
  if (t < coil) return Math.cos(back * Ease.cubicOut(t / coil));
  if (t < DUMP_SWAP) return Math.max(0.2, Math.cos(mix(-back, Math.PI / 2, Ease.expoOut(span(t, coil, DUMP_SWAP)))));
  return mix(0.2, 1, Ease.backOut(span(t, DUMP_SWAP, DUMP_SWAP + snap / 2 + settle)));
}
function dumpOn(dt) {
  const { me } = fight, d = me.dump;
  if (!gunTool(me.tool) || loaded()) { me.dump = null; return; }
  d.t += dt;
  if (!d.out && d.t >= DUMP_SWAP) {           // 스냅이 가장 빠를 때 탄창이 빠져 날아갑니다
    d.out = true;
    const { at, angle } = gripOf(me);
    magAt(beside(at, angle, magWell(me.tool), 0), angle + TAU / 4 - 0.2, me.tool, DUMP.far);
    sound.shed();
    sound.swing();
  }
  if (d.t >= DUMP_END) me.dump = null;
}
function spendShot() {                         // 한 발을 쓰고, 총이 튀기 시작합니다
  if (!cheating('endless')) fight.me.rounds--;
  Object.assign(fight.me, { shot: { t: 0, tilt: tiltNow() }, raise: null });
  if (fight.me.tool === 'rifle') { const { at, angle } = gripOf(fight.me); rifleBlast(at, angle); }
  if (!loaded()) fight.me.dump = { t: -DUMP.wait, out: false };   // 마지막 발을 쏘면 빈 탄창을 옆으로 튕겨 버립니다
}
function shoot() {
  const me = fight.me;
  if (!loaded()) { sound.dry(); return; }
  const lock = me.shield?.lock, over = lock ? lockGun() : me.shield && shieldGun(), angle = over ? over.angle : me.angle, back = lock && dist(chestOf(me), over.at), from = lock ? polar(over.at, angle, -back) : over ? over.at : chestOf(me), tip = (lock ? back : over ? 0 : me.tool === 'rifle' ? RIFLE.hold : GUN.hold) + muzzleOf(me.tool), b = polar(from, angle, tip);   // 붙잡은 적의 어깨 너머로 쏠 때는 총을 쥔 손에서부터 나갑니다
  const mouth = me.tool === 'rifle' && !over ? beside(gripOf(me).at, angle, RIFLE.muzzle, RIFLE.muzzleSide) : b;   // 몸 옆에 든 소총은 그 총구에서 자국이 나갑니다
  spendShot();
  sparkAt(mouth, angle, 5, COLOR.orange);
  sound.shot();
  let far = wallAt(from, angle), foe = null;   // 가슴에서부터 살펴서, 총구보다 가까이 붙은 적도 맞습니다
  for (const f of fight.foes) if (!f.caught) { const hit = rayHit(from, angle, far, GUN.r, foeHead(f), f.size); if (hit !== null) { far = hit; foe = f; } }   // 가장 가까운 한 명만 맞습니다
  const end = polar(from, angle, far);
  if (far > tip) trailAt(mouth, end, COLOR.orange);
  if (!foe) { sparkAt(end, angle + Math.PI, 5, COLOR.grey); return; }
  const wound = headOf(foe);
  foe.open = 0;
  land(foe, angle, 'shot');
  splashAt(wound, angle, 16);              // 뚫고 나간 쪽으로 튑니다
  splashAt(wound, angle + Math.PI, 4);
}
function wallAt(from, angle) {                // 그 방향으로 벽까지의 거리
  const { w, h } = HALL, edge = WALL, x = Math.cos(angle), y = Math.sin(angle);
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
  const { tool } = foe.def, { me } = fight, far = dist(me, foe), mine = bounce && gunTool(tool);
  if (!tool) return;
  const from = polar(foe, foe.angle, 30), to = mine ? polar(me, aimAt(me, foe) + (Math.random() < 0.5 ? -1 : 1) * (far < BOUNCE + 60 ? 0.9 + Math.random() * 0.4 : Math.random() * 0.45), BOUNCE) : polar(foe, foe.angle + 1.2 * foe.hand, 62);
  fence(to);
  layKnife({ x: from.x, y: from.y, angle: foe.angle + 0.8, from, to, t: 0, tool, rounds: foe.rounds, ...(mine && { hop: 0.3 + dist(from, to) / 1400, turn: foe.angle + 0.8 }) });   // hop은 튀어 오는 시간
  Object.assign(foe, { ...bared(foe), ...HALT });
}
function layKnife(knife) {                     // 바닥이 어지럽지 않게, 너무 많으면 적이 놓친 오래된 것부터 치웁니다
  fight.knives.push(knife);
  if (fight.knives.length > 24) fight.knives.splice(Math.max(0, fight.knives.findIndex(o => !o.mine)), 1);
}
function runShots(dt) {                       // 내가 던진 칼과 총은 빠르게 떠나서 점점 느려지고 다 가면 떨어집니다
  const { w, h } = HALL, edge = WALL;
  for (const s of fight.shots) {
    const was = vec(s.x, s.y);
    const p = Ease.quadOut(Math.min(1, (s.t += dt) / s.time));
    Object.assign(s, lerp(s.from, s.to, p));
    if (gunTool(s.tool) || s.tool === 'bat') s.spin = p * (s.tool === 'bat' ? 15 : 24);
    breakAlong(was, s, 10);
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
  else if (spent(item)) {                     // 마지막 한 번을 던진 것은 떨어지며 부러집니다. 부러진 몽둥이는 다시 집을 수 없습니다
    snapOff(tool, item, item.angle);
    if (tool === 'bat') Object.assign(item, { tool: BREAK.bat.stub, mine: false });
  }
  layKnife(item);
}

/* ───────── 적의 움직임 ───────── */
/* 다른 적의 원(apart)을 피해 가는 걸음. 멈추거나 순간이동하지 않고, 원 가까이 오면 그쪽으로 가려던 만큼을 덜어 원 둘레를 따라 미끄러지듯 돌아가고(STEER.edge),
   이미 원 안이면 제 걸음으로 걸어 나옵니다. 걸음의 빠르기는 늘 부드럽게 바뀌므로(vx, vy) 머뭇거리지 않습니다 */
const STEER = { edge: 1.3 };                   // 원의 반지름의 몇 배부터 비켜 가기 시작하는지
function steer(foe, x, y, walk) {             // 가려던 걸음(x, y)을 고친 것
  for (const o of fight.foes) {
    if (o === foe || gripped(o) || o.fly) continue;
    const r = apart(foe, o), d = dist(foe, o);
    if (d >= r * STEER.edge || d === 0) continue;
    const ux = (o.x - foe.x) / d, uy = (o.y - foe.y) / d, w = clamp((r * STEER.edge - d) / (r * (STEER.edge - 1)), 0, 1), inward = x * ux + y * uy;
    if (inward > 0) {                         // 그 적 쪽으로 가려던 만큼을 덜고, 덜어 낸 만큼 옆으로 돕니다
      const side = Math.sign(x * uy - y * ux) || foe.hand;
      x += (-ux * inward + side * -uy * inward * 0.6) * w;
      y += (-uy * inward + side * ux * inward * 0.6) * w;
    }
    if (d < r) { const out = walk * Math.min(1, (r - d) / 24); x -= ux * out; y -= uy * out; }   // 원 안이면 걸어 나옵니다
  }
  return [x, y];
}
const gripped = f => inHands(f) || fight.me.blow?.foe === f && !fight.me.blow.done;   // 내 손에 붙들렸거나 붙들리는 중인 적. 적끼리 떨어지기에서 빠집니다
const crowded = foe => fight.foes.some(o => o !== foe && !gripped(o) && !o.fly && dist(foe, o) < apart(foe, o));   // 다른 적의 원을 침범했는지. 그러면 새 공격을 시작하지 않고 걸어 나갑니다
/* 적의 무기 줍기: 바닥에 떨어졌거나 쓰러진 사람에게 꽂힌 무기가 나보다 그 적에게 더 가까우면, 달려가 집습니다. 가는 동안 내가 더 가까워지면 그만둡니다.
   총 든 적은 줍지 않습니다. 장전된 총은 나머지가 모두 줍고(들고 있던 무기는 버립니다), 칼과 몽둥이는 빈손인 적만 줍습니다. 빈 총은 아무도 줍지 않습니다.
   무기 하나에는 가장 가까운 한 명만 갑니다. 집는 데 시간이 걸리고, 그동안(act의 'pick') 맞으면 쥐던 무기를 그 자리에 떨어뜨리고 뒤로 넘어집니다(fumble). */
const SCOOP = { near: 64, grab: 1.2, end: 1.8, shove: 200 };   // 손을 뻗기 시작하는 거리, 무기를 쥐는 때, 자세를 다 잡는 때, 줍다가 맞아 넘어지며 밀려나는 거리
function fumble(foe) {                        // 줍다가 맞은 적: 쥐던 무기를 그 자리에 떨어뜨리고 뒤로 넘어집니다. 내가 대신 주울 수 있습니다
  const { act } = foe;
  if (act?.phase !== 'pick') return;
  foe.act = null;
  const away = polar(vec(0, 0), aimAt(fight.me, foe), SCOOP.shove);
  if (act.got && foe.def.tool) {
    const from = scoopHands(foe, handsOf(foe, chestOf(foe)), chestOf(foe))[foe.hand] ?? act.spot, to = polar(from, Math.random() * TAU, 14);
    fence(to);
    layKnife({ x: from.x, y: from.y, angle: foe.angle + 0.8, from, to, t: 0, tool: foe.def.tool, rounds: foe.rounds });
    Object.assign(foe, bared(foe));
    sound.click();
  }
  foe.tumble = away;                          // 맞은 공격의 밀림보다 우선해서, 다음 걸음에 멀리 튕겨 나갑니다
  topple(foe, aimAt(fight.me, foe));           // 굽힌 채 맞아 뒤로 벌렁 넘어집니다
}
const TYPE_OF = { dagger: 'knife', bat: 'bat', katana: 'katana', pistol: 'gun', rifle: 'rifle' };   // 그 무기를 쥔 적의 종류
const kindOf = o => o.stuck ?? o.tool;
const looseArms = () => [...fight.bodies.filter(o => o.how === 'thrown' && !o.pulled && o.stuck !== 'splinter' && o.t >= DROP_TIME), ...fight.knives.filter(o => !o.to && !SCRAP.includes(o.tool))];   // 집을 수 있게 놓여 있는 무기. 부러진 일본도(내구도 0)도 집을 수 있습니다
function scavenge() {                         // 누가 무엇을 주우러 갈지 정합니다. 총이 먼저이고, 그다음은 가까운 순서입니다
  const { me, foes } = fight, arms = looseArms(), taken = new Set(foes.map(f => f.act?.phase === 'pick' && f.act.item));
  for (const f of foes) f.goal = null;
  if (fight.lost || play.mode === 'tutorial' && lessonNow().calm) return;
  const free = foes.filter(f => !shooter(f) && !crippled(f) && !f.lodged && !f.stun && !f.act && !f.open && !f.shrug && !(f.scared > 0) && !f.caught), pairs = [];
  for (const item of arms) {
    const gun = gunTool(kindOf(item)), mine = dist(me, item);
    if (gun && !(item.rounds > 0 || cheating('endless'))) continue;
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
    Object.assign(foe, { goal: null, hand: lameOn(foe, 1) ? -1 : 1, vx: 0, vy: 0, round: 0, stuck: 0, rest: 0.3 + Math.random() * 0.5, act: { phase: 'pick', t: 0, item: goal, spot: vec(goal.x, goal.y), got: false } });
    return;
  }
  const speed = far < SCOOP.near - 10 ? 0 : (foe.def.walk + 80) * pace, [x, y] = far < 120 ? [Math.cos(to) * speed, Math.sin(to) * speed] : steer(foe, Math.cos(to) * speed, Math.sin(to) * speed, 0);   // 가는 동안 다른 적의 원을 비켜 가고, 무기 가까이에서는 곧장 갑니다
  foe.vx = mix(foe.vx, x, k);
  foe.vy = mix(foe.vy, y, k);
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
    Object.assign(foe, { type, def, rounds: item.rounds, clip: gunTool(tool) ? Math.min(def.clip, item.rounds) : undefined, reload: 0, level: 0 });   // 한 발 남은 총이면 한 발 쏘고 재장전합니다
    gunTool(tool) ? sound.draw() : sound.click();
  }
  if (act.t >= SCOOP.end) foe.act = null;
}
const scoopK = ({ t, got }) => got ? Ease.cubicInOut(span(t, SCOOP.grab, SCOOP.end)) : 0;   // 쥔 뒤에 평소의 자세로 돌아온 정도
// 차례를 받은 적만 다가와 때리고, 나머지는 서서 기다립니다. 차례는 박자에 맞춰 하나씩 나누어 줍니다.
function direct(dt) {
  const { beat } = RULES, rush = rushNow(), { foes, me } = fight;
  const wary = me.shield && !me.shield.lock && !me.shield.foe.dead, dares = f => !wary || !shooter(f);   // 방패 앞에서 머뭇거리는 것은 총 든 적뿐입니다. 주먹은 방패에 막히고 칼, 몽둥이, 일본도는 방패를 꿰뚫으니 그대로 덤빕니다
  if (wary) {                                 // 같은 편을 끌어안아 방패로 삼으면 총 든 적은 쏘지 못하고 겨누기만 합니다. 팔만 꺾어 붙든 동안은 몸이 가려지지 않아 평소처럼 덤비고, 시체 앞에서는 아무도 머뭇거리지 않습니다
    for (const f of foes) if (!dares(f) && f.turn && (!f.act || f.act.phase === 'wind')) Object.assign(f, { turn: false, act: null, still: false });
    if (!foes.some(f => !f.caught && dares(f))) { fight.beat = 0.3; return; }   // 풀려난 뒤에 다시 덤비기까지의 틈
  }
  fight.beat -= dt;
  if (guarded() || fight.beat > 0 || foes.filter(f => f.turn).length >= rush) return;
  const next = foes.filter(f => dares(f) && !crippled(f) && !f.lodged && !f.turn && !f.stun && f.rest <= 0 && !(f.clip <= 0) && !(f.scared > 0) && !f.goal && !f.act).sort((a, b) => dist(a, me) - dist(b, me));
  if (!next.length) return;
  next[Math.floor(Math.random() * Math.min(2, next.length))].turn = true;
  fight.beat = beat;
}
/* 노리는 방향: 지금 자리가 아니라, 이대로 걸으면 공격이 닿을 때 내가 있을 자리입니다. 다만 앞지르는 각도에는 한도(LEAD)가 있어, 빠르게 옆으로 빠지면 주먹과 칼은 비껴갑니다.
   당기기 시작하면 방향은 그대로 굳습니다. 총만은 내다보지 않고 지금 내 머리를 따라오다가(track) 쏘기 직전에 멈춥니다(lock). 그래서 멈춘 뒤에 어느 옆으로든 계속 걸으면 줄에서 벗어납니다. */
const LEAD = 0.45;                            // 맨손과 냉병기가 가장 크게 앞질러 노리는 각도. 더 크면 엉뚱한 허공을 때리는 것처럼 보입니다
function foresee(foe) {
  const { me } = fight, { def } = foe, { moved } = me;
  if (shooter(foe)) return aimAt(foe, headOf(me));
  const far = Math.max(60, dist(foe, me)), to = aimAt(foe, me), side = moved.y * Math.cos(to) - moved.x * Math.sin(to);   // side는 적을 중심으로 옆으로 도는 빠르기
  const time = (def.wind[0] + def.out[0] * (def.arc ? 0.5 : 0.3)) / paceOf(foe);
  return to + clamp(side / far * time, -LEAD, LEAD) * RULES.lead;
}
const paceOf = foe => foe.bleed || foe.wound ? RULES.slow : 1;   // 베인 적은 걷고 때리는 것이 모두 느립니다
/* 출혈: 칼에 베이면 그 자리에서 하나 깎이고(즉발, 부른 쪽이 깎습니다), 피를 흘리며 붉게 깜빡이다가 BLEED.tick 뒤에 한 번 더 하나 깎입니다. 그동안 느립니다. 나와 적이 똑같습니다.
   출혈은 겹치지 않습니다. 피 흘리는 동안 몇 번을 더 베여도 즉발로만 깎이고, 출혈은 한 번뿐이며 그 시간만 처음부터 다시 잽니다. 손목을 베인 적(bleed)은 그와 따로 영영 느립니다. */
const BLEED = { tick: 1 };                    // 출혈로 하나 깎이기까지의 시간(초)
function wound(o) {                           // 베인 순간 피가 확 솟습니다. 출혈로 나중에 깎이는 것(o.wound, woundOn)은 뺐습니다
  const head = o === fight.me ? headOf(o) : foeHead(o);
  for (let i = 0; i < 3; i++) splashAt(head, Math.random() * TAU, 9);
}
function woundOn(o, dt) {                     // 하나씩 깎습니다. 다 깎여 쓰러지면 true
  const w = o.wound;
  if (!w || (w.t += dt) < BLEED.tick) return false;
  w.t -= BLEED.tick;
  if (--w.left <= 0) o.wound = null;
  o.flash = 0.12;
  splashAt(o === fight.me ? headOf(o) : foeHead(o), Math.random() * TAU, 5);
  if (o === fight.me) {
    if (!cheating('immortal')) o.hp = Math.max(0, o.hp - 1);
    if (o.hp > 0) { sound.hurt(); return false; }
    o.wound = null;
    fallDown();
    return true;
  }
  o.hp -= 1;
  if (o.hp > 0) return false;
  o.wound = null;
  if (o.caught && fight.me.shield?.foe === o) killHeld(); else drop(o, 'shot', o.angle + Math.PI);
  return true;
}
/* 상태이상(파란 팔에 Q): 다친 팔(lame[side])은 영영 못 씁니다. 그 팔은 옅은 노란색으로 축 늘어져 끌리고, 다른 손으로만 때립니다. 칼과 일본도에 베였으면 피를 흘려 영영 느립니다(bleed).
   다친 직후에는 그 자리에서 팔을 움켜쥐고 아파하며 굳어 있습니다(LAME.pain). 두 팔을 다 다친 적(crippled)은 무기를 줍지도 때리지도 못하고 그 자리에 서 있습니다. */
const LAME = { pain: 1.6, crack: 6.4, fling: 170 };   // 아파하며 굳어 있는 시간(초, crack은 팔꿈치가 꺾였을 때), 놓친 무기가 내 뒤로 떨어지는 거리(나에게서)
const lameOn = (foe, side) => !!foe.lame?.[side];
const crippled = foe => lameOn(foe, -1) && lameOn(foe, 1);
function lame(foe, side, cut = false) {       // last는 방금 다친 팔
  foe.lame = { ...foe.lame, [side]: true, last: side };
  if (cut) foe.bleed ||= 0.001;
  if (foe.hand === side) foe.hand = -side;
}
const DRAG = { root: 24, far: 46 };           // 다친 팔: 어깨가 몸 가운데에서 떨어진 거리, 어깨에서 손까지 다 펴진 길이
function dragArms(foe) {                      // 다친 손은 시체의 발처럼 바닥에 남아 있다가, 팔이 다 펴지면 그제야 질질 끌려옵니다
  if (!foe.lame || foe.down) return;
  foe.drag ??= {};
  for (const side of [-1, 1]) {
    if (!lameOn(foe, side)) continue;
    const root = polar(foe, foe.angle + side * TAU / 4, DRAG.root * foe.size), far = DRAG.far * foe.size, hand = foe.drag[side] ?? polar(root, foe.angle, 8 * foe.size);
    foe.drag[side] = dist(root, hand) > far ? polar(root, aimAt(root, hand), far) : hand;
  }
}
function hurtArm(foe, side, way, forever = false, pain = LAME.pain) {   // 팔을 다쳐 놓아준 적. 쥐고 있던 무기는 멀리 튕겨 나가고, 비틀거리며 조금 밀려납니다
  knockAway(foe);
  lame(foe, side, forever);
  Object.assign(foe, { held: null, open: 0, ...HALT, still: false, stun: pain, pain, rest: 0.4, vx: 0, vy: 0, flung: true, push: polar(vec(0, 0), way, 30) });
}
function knockAway(foe) {                     // 쥐고 있던 무기가 손을 떠나 내 뒤쪽으로 멀리 튕겨 나갑니다
  const { tool } = foe.def;
  if (!tool) return;
  const way = aimAt(foe, fight.me) + (Math.random() - 0.5) * 1.2, from = polar(foe, foe.angle, 30), to = polar(fight.me, way, LAME.fling);   // 나를 넘어 내 뒤쪽으로 떨어져서, 적은 빈손으로 덤비거나 나를 돌아가야 줍습니다
  fence(to);
  layKnife({ x: from.x, y: from.y, angle: foe.angle + 0.8, from, to, t: 0, tool, rounds: foe.rounds, hop: 0.3 + dist(from, to) / 1400, turn: foe.angle + 0.8 });
  Object.assign(foe, { ...bared(foe), ...HALT });
}
function bleed(foe, dt) {                     // 피가 걸음을 따라 바닥에 떨어집니다
  foe.drip = (foe.drip ?? 0) + dt;
  if (foe.drip >= 0.2 && !(foe.drip = 0)) { const at = polar(foe, Math.random() * TAU, Math.random() * 16); fx.stains.push({ x: at.x, y: at.y, r: 1 + Math.random() * 1.6, angle: foe.way }); }
}
/* 넘어짐: 맨손 반격(밀어내며 치기)에 맞은 적, 무기를 뺏긴 적, 총으로 맞은 총 든 적은 뒤로 벌렁 넘어져(fall), 누워 있다가(RULES.lie), 무릎을 짚고 일어섭니다(rise). 선 채로 비틀거리는 것보다 깁니다.
   누운 동안에도 머리는 그려진 자리에 있어서 거기를 때리면 맞고, 칼로 찌르면 그대로 끝납니다. */
const KNOCK = { fall: 0.3, rise: 0.5, roll: 0.6 };   // roll은 돌며 넘어갈 때의 빠르기(배)
function topple(foe, angle, spin = 0) {        // angle은 넘어가는 쪽. spin(±1)이면 그쪽으로 빙글 돌며 조금 천천히 넘어갑니다
  const t = foe.down ? Math.min(foe.down.t, KNOCK.fall) : 0;   // 누워 있을 때 또 맞으면 처음부터 다시 누워 있습니다
  Object.assign(foe, { down: { t, angle: foe.down?.angle ?? angle, landed: t >= KNOCK.fall }, open: 0, ...HALT, still: false });
  if (spin && !t) Object.assign(foe.down, { to: angle, roll: spin * ((spin * (angle - foe.angle - Math.PI) % TAU + TAU) % TAU) });   // 서 있던 방향에서부터 돕니다
}
function downPose({ t }) {
  const up = (t - KNOCK.fall - RULES.lie) / KNOCK.rise;
  if (up <= 0) return blend(STAND, BACKED, Ease.quadIn(Math.min(1, t / KNOCK.fall)));
  return up < 0.5 ? blend(BACKED, KNEEL, Ease.cubicInOut(up * 2)) : blend(KNEEL, STAND, Ease.cubicInOut(Math.min(1, up * 2 - 1)));
}
const BODY_K = 2.8;                           // 쓰러진 몸을 그리는 크기
function runDown(foe, dt) {
  const d = foe.down, left = KNOCK.fall + RULES.lie + KNOCK.rise - (d.t += d.roll && !d.landed ? dt * KNOCK.roll : dt);
  if (d.roll) d.angle = d.to - d.roll * (1 - Ease.quadOut(Math.min(1, d.t / KNOCK.fall)));
  foe.stun = Math.max(foe.stun, left);
  const [x, y] = downPose(d).head;
  foe.lean = beside(vec(0, 0), d.angle, x * BODY_K, y * BODY_K);   // 판정이 그려진 머리를 따라갑니다
  if (!d.landed && d.t >= KNOCK.fall) {
    d.landed = true;
    sound.slam();
    for (const side of [-1, 1]) sparkAt(polar(foe, d.angle, 22), d.angle + side * TAU / 4, 5, COLOR.dead);
  }
  if (left <= 0) Object.assign(foe, { down: null, stun: 0, angle: aimAt(foe, fight.me) });
}
function foeLean(foe) {                        // 적이 보는 쪽으로 숙이는 거리. 내게 잡혀 있으면 끌려오는 만큼 숙입니다
  const { me } = fight, by = w => w?.foe === foe, { act } = foe;
  if (by(me.duel) || by(me.cut) || by(me.whip)) return 22;
  if (by(me.gut)) return 38;
  if (by(me.flow) && !me.flow.done) return 8;
  if (foe.reel > 0) return -HEAVY.snap * Ease.cubicOut(Math.min(1, foe.reel / HEAVY.reel * 2));   // 세게 맞은 머리는 뒤로 젖혀졌다가 천천히 돌아옵니다
  if (foe.stun) return foe.open ? 6 : -20;
  if (foe.shrug && !act) return 20;
  if (foe.scared > 0) return -16;
  if (act?.phase === 'pick') return mix(28, 8, scoopK(act));
  const v = pullOf(foe);
  if (shooter(foe)) return 6 - Math.max(0, v) * 12;
  return act ? (v < 0 ? v * 10 : v * 26) + 6 : 10;
}
const SPREAD = { far: 60, speed: 90, flank: 0.8, wide: 0.7 };   // far 적끼리 몸이 겹치지 않을 만큼만 떨어져 섭니다(예전 160은 길을 막아 한 명씩만 덤볐습니다). flank 덤비러 오는 길에 다른 적이 같은 쪽(wide 안)에 있으면 이만큼 비스듬히 돌아 옆에서 들어옵니다
const BACKOFF = { near: 10, speed: 160 };     // 무기 끝 사거리(def.near)보다 near만큼 안쪽까지만 다가와 있고, 더 가까우면 물러납니다. 깊이 들어올수록 빠르게
function flankPath(foe, to) {                  // 덤비는 적: 나를 사이에 두고 다른 적과 같은 쪽이면, 비어 있는 쪽으로 돌아 들어가 둘러쌉니다
  const { me } = fight, bear = aimAt(me, foe), mine = dist(me, foe);
  const block = fight.foes.find(o => o !== foe && !o.down && !o.fly && !gripped(o) && dist(me, o) < mine && Math.abs(bend(bear, aimAt(me, o))) < SPREAD.wide);
  return block ? to + Math.sign(bend(bear, aimAt(me, block)) || foe.hand) * SPREAD.flank : to;
}
function moveFoe(foe, dt) {
  if (foe.art) return;                        // 무술 시험판에 걸린 적은 내 각본(artOn)이 움직입니다
  if (foe.freeze > 0) {                       // 맨손 타격에 맞은 적: 하던 자세 그대로 잠깐 굳습니다(artLand). 풀리면 뻗던 공격만 잇고, 나머지는 그만둡니다
    foe.freeze -= dt;
    artSnap(foe, dt);
    foe.flash = Math.max(0, foe.flash - dt);
    if (foe.freeze <= 0 && foe.act && foe.act.phase !== 'out') Object.assign(foe, { act: null, rest: 0.3, turn: false });
    return;
  }
  if (foe.wrist && (foe.caught || foe.fly || foe.down || foe.dead)) foe.wrist = null;
  if (foe.bereft && (foe.caught || foe.fly || foe.down || foe.dead)) foe.bereft = null;
  if (foe.bereft) { bereftOn(foe, dt); return; }   // 무기를 뺏기고 허탈해하는 동안은 움직이지도 싸우지도 않습니다(flow.js)
  if (foe.wrist) { soreOn(foe, dt); return; }  // 손목을 부여잡고 아파하는 동안은 움직이지도 싸우지도 않습니다(arms.js)
  if (foe.caught) { foe.flash = Math.max(0, foe.flash - dt); if (foe.bleed || foe.wound) bleed(foe, dt); woundOn(foe, dt); return; }   // 붙잡힌 적은 내가 움직입니다(carry)
  if (foe.fly) { flyOn(foe, dt); return; }
  const pace = paceOf(foe);
  if (foe.bleed || foe.wound) bleed(foe, dt);
  if (woundOn(foe, dt)) return;
  if (foe.toss) foe.toss = Math.max(0, foe.toss - dt);
  if (foe.lodged) {
    const l = foe.lodged, dying = foe.wound && foe.hp <= foe.wound.left;   // 출혈로 곧 죽을 적은 뽑지 못하고 아파하기만 합니다
    if (!dying && !foe.down) l.t += dt; else l.t = Math.min(l.t + dt, LODGE.grip - 0.01);
    if (!l.strain && l.t >= LODGE.grip) { l.strain = true; sound.drag(); }   // 자루를 움켜쥐고 힘을 줍니다
    if (l.t >= LODGE.pull) pullOut(foe);
  }   // 출혈로 곧 죽을 적은 뽑지 못하고, 칼은 시체에 꽂힌 채 남습니다
  if (foe.pain) foe.pain = foe.stun ? Math.max(0, foe.pain - dt) : 0;   // 다시 맞아 비틀거림이 끝나도 아파하기는 끝납니다
  const me = fight.me, { def } = foe, far = dist(foe, me), to = aimAt(foe, me), was = vec(foe.x, foe.y);
  if (foe.tumble) { Object.assign(foe, { push: foe.tumble, flung: true }); foe.tumble = null; }   // 줍다가 맞아 넘어지며 멀리 밀려납니다(fumble)
  shoved(foe, dt);
  foe.flash = Math.max(0, foe.flash - dt);
  foe.shrug = Math.max(0, foe.shrug - dt);
  if (me.shield && !me.shield.lock) foe.level = Math.min(1, foe.level + dt / 0.3);
  else if (shooter(foe)) foe.level = Math.min(1, foe.level + dt / 0.3);   // 총 든 적은 재장전할 때도 늘 팔을 뻗어 총을 들고 있습니다
  else if (foe.act?.phase !== 'wind') foe.level = Math.max(0, foe.level - dt / 0.3);
  if (foe.reel) foe.reel = Math.max(0, foe.reel - dt);
  if (foe.open) foe.open = Math.max(0, foe.open - dt);   // RULES.gape가 지날 때까지 파랗습니다(ripen)
  if (foe.stun) { foe.stun = Math.max(0, foe.stun - dt); foe.reload = foe.shrug = 0; }   // 맞으면 재장전도 처음부터 다시 합니다
  else if (foe.lodged || foe.toss) Object.assign(foe, { act: null, turn: false, goal: null, still: true, vx: 0, vy: 0 });   // 꽂힌 칼에 아파하고 뽑는 동안은 제자리에 서 있습니다
  else if (crippled(foe)) Object.assign(foe, { turn: false, goal: null, still: true, vx: 0, vy: 0, angle: turnTo(foe.angle, to, easeTo(dt, 3)) });   // 두 팔을 다 다친 적은 제자리에서 나를 바라보기만 합니다
  else if (foe.act) runAct(foe, dt * pace);
  else if (foe.shrug) { foe.angle = turnTo(foe.angle, to + foe.hand * 0.6 * shrugOf(foe), easeTo(dt, 40)); }   // 몸을 홱 틀어 뿌리칩니다
  else if (foe.scared > 0) { foe.scared -= dt; backOff(foe, dt, to); }
  else if (foe.goal) fetchArm(foe, dt);
  else if (shooter(foe) && foe.clip <= 0) reloadOn(foe, dt * pace, to);
  else {
    foe.rest -= dt * pace;
    foe.angle = turnTo(foe.angle, foe.turn ? foresee(foe) : to, easeTo(dt, 8));
    const seen = lab.on || onScreen(foe, 20);   // 보이지 않는 곳에서는 공격하지 않고 더 다가옵니다
    if (foe.turn && seen && far < def.near && !guarded() && !(foe.open && !shooter(foe)) && !crowded(foe)) {   // 다른 적의 원 안에서는 먼저 걸어 나옵니다   // 팔이 파란 적은 새 공격을 시작하지 않습니다. 늘 파란 총 든 적만 빼고
      foe.act = { phase: 'wind', t: 0, from: vec(foe.x, foe.y), ...(def.arc && { step: strideOf(foe) }) };
      foe.angle = foresee(foe);
      foe.slant = Math.atan2(HIP, far + 10);   // 허리에서 내 자리를 지나는 직선
    }
    // 곧장 걸어와 서고, 한번 서면 내가 꽤 멀어질 때까지 그 자리를 지킵니다. 돌거나 물러나지 않습니다
    const want = foe.turn ? def.near - 12 : def.stay;
    if (far < want && (seen || !foe.turn)) foe.still = true; else if (foe.turn || far > want + 110) foe.still = false;
    const path = foe.turn ? flankPath(foe, to) : to, queued = !foe.turn && fight.foes.some(o => o !== foe && o.still && dist(foe, o) < 44 * (foe.size + o.size) && Math.cos(aimAt(foe, o) - to) > 0.6);
    const speed = foe.still || queued || !def.walk ? 0 : (def.walk + (foe.turn ? 80 : 0)) * pace;   // 앞에 선 사람이 있으면 그 뒤에 섭니다
    const [x, y] = steer(foe, Math.cos(path) * speed, Math.sin(path) * speed, (def.walk || SPREAD.speed) * pace), k = easeTo(dt, 8);
    foe.vx = mix(foe.vx, x, k);
    foe.vy = mix(foe.vy, y, k);
    foe.x += foe.vx * dt;
    foe.y += foe.vy * dt;
    if (foe.turn && speed && Math.hypot(foe.vx, foe.vy) < 30) foe.stuck += dt; else foe.stuck = Math.max(0, foe.stuck - dt);
    if (foe.stuck > 1.5) Object.assign(foe, { stuck: 0, turn: false, rest: 0.6 });   // 둘러싸여 들어갈 틈이 없으면 다음 적에게 차례를 넘깁니다
  }
  keepHead(foe, vec(was.x + foe.lean.x * foe.size, was.y + foe.lean.y * foe.size), foeHead(foe), headOf(me), headRoom(foe));   // 몸은 나를 통과하고 머리만 막힙니다
  { const gap = def.near - BACKOFF.near - dist(foe, me);   // 자기 무기 끝이 닿는 거리보다 가까우면 뒷걸음질로 그 거리까지 물러납니다. 공격 중이거나 내 손에 붙들렸거나 두 팔을 다친 적은 빼고
    if (gap > 0 && !foe.act && !foe.stun && !inHands(foe) && !crippled(foe) && !foe.down) {   // 맞아 비틀거리는 동안은 물러나지 않습니다
      Object.assign(foe, polar(foe, aimAt(me, foe), BACKOFF.speed * Math.min(1, gap / 30) * dt)); fence(foe); } }
  fence(foe);
  if (foe.down) { runDown(foe, dt); return; }
  leanTo(foe, foeLean(foe), dt);
  if (!foe.act || foe.act.phase === 'pick') tuck(foe, foeHead, headOf(me), roomOf(foe));
  if (foe.act?.phase !== 'out') for (const o of fight.foes) if (o !== foe && !o.caught) tuck(foe, foeHead, foeHead(o), HEAD_R * (foe.size + o.size) + 4);   // 붙든 적의 머리와는 겹쳐도 됩니다
  if (foe.swept) checkHit(foe, was);
  ripen(foe, dt);
  stride(foe, was, dt);
}
