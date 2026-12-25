// 모션 랩: 게임의 모든 동작을 골라, 느리게 또는 한 장면씩 넘겨 봅니다
/* 따로 만든 그림이 아니라 게임을 그대로 돌립니다. 동작마다 상대를 세우고 정해진 때에 키를 대신 눌러 주는 각본(play)이 있을 뿐이라, 게임의 동작을 고치면 여기서도 함께 바뀝니다.
   난수를 늘 같은 순서로 내어 주므로 같은 동작은 언제나 똑같이 나옵니다. 그래서 뒤로 갈 때는 처음부터 그 장면까지 소리 없이 다시 돌립니다. */
const lab = { on: false, i: 0, n: 0, end: 1, rest: 0, play: true, speed: 1, zoom: 1.4, left: false, chain: false, marks: [], script: null, form: null, seed: 1, stand: [], look: null, missed: false, kept: null };
const LAB_TAIL = 50, LAB_MOST = 900;          // 각본이 끝난 뒤 더 보여 주는 장면 수, 가장 긴 장면 수
const KEYCAPS = { tap: '클릭', dodge: 'Space', kick: 'Q', hand: 'E', pick: 'F' };

/* ───────── 각본에 쓰는 말 ─────────
   각본은 한 장면마다 한 번씩 멈추는(yield) 함수입니다. */
function* rest(n) { for (let i = 0; i < n; i++) yield; }
function* till(ready, most = 240) {           // 그렇게 될 때까지 기다립니다. 끝내 안 되면 missed로 남깁니다
  for (let i = 0; i < most; i++) { if (ready()) return; yield; }
  lab.missed = true;
}
function* push(...keys) {                     // 키를 차례로 누릅니다. 사이에 숫자를 넣으면 그만큼 쉽니다
  for (const key of keys) {
    if (typeof key === 'number') { yield* rest(key); continue; }
    trigger[key] = true;
    lab.marks.push({ n: lab.n, key: KEYCAPS[key] });
    yield;
  }
}
function stage(tool, foes = [], more = {}) {  // 나는 가운데에서 오른쪽을 보고, 적은 [종류, 거리, 방향, 고칠 값]대로 섭니다
  const { me } = fight, { w, h } = ring();
  Object.assign(me, { x: w * 0.42, y: h / 2, angle: 0, up: 0, tool, rounds: tool === 'katana' ? FOES.katana.ammo : tool === 'pistol' ? FOES.gun.ammo : 0, hp: 99, ...more });
  for (const [type, far, way = 0, change] of foes) {
    placeFoe(type);
    const foe = fight.foes.at(-1);
    Object.assign(foe, polar(me, way, far), { angle: way + Math.PI, lean: polar(vec(0, 0), way + Math.PI, type === 'gun' ? 6 : 10), level: 0, rest: 99, hp: 4, full: 4, ...change });
    lab.stand.push({ foe, x: foe.x, y: foe.y });
  }
  return fight.foes;
}
const lookAt = way => { lab.look = () => polar(fight.me, way, 220); };   // 커서를 나의 그쪽에 둡니다. 정하지 않으면 첫 번째 적을 봅니다
const drops = (tool, far, way, rounds) => { const at = polar(fight.me, way, far); layKnife({ x: at.x, y: at.y, angle: way + 2, from: at, to: null, t: 0, tool, rounds, mine: true }); };
function* lunge(foe) {                        // 그 적이 공격합니다. 뻗기 직전에 돌아옵니다
  Object.assign(foe, { rest: 0, turn: true });
  yield* till(() => foe.act?.phase === 'wind' && foe.act.t >= foe.def.wind[0] - 0.06);
}
function* sidestep(foe) {                     // 뻗기 직전에 비켜서서 빗나가게 합니다. 옆으로 넓은 몽둥이는 안쪽으로 파고듭니다
  Object.assign(foe, { rest: 0, turn: true });
  yield* till(() => foe.act?.phase === 'wind' && foe.act.t >= foe.def.wind[0] - 0.26);
  const way = foe.type === 'bat' ? vec(1, 0) : vec(0, -1);
  Object.assign(stick, way);
  yield* till(() => foe.act?.phase !== 'wind', 60);
  yield* rest(3);
  Object.assign(stick, gapTo(foe) >= reachR() ? polar(vec(0, 0), aimAt(fight.me, foe), 1) : vec(0, 0));   // 반격할 수 있는 거리 밖이면 다가섭니다
  yield* till(() => foe.open > 0, 60);
  stick.x = stick.y = 0;
  yield* rest(5);
}
function* evade(foe) {                        // 공격을 흘려 팔이 파래질 때까지. Space로 피할 때 총은 비틀어 엽니다
  if (RULES.auto) { yield* sidestep(foe); return; }
  if (foe.type === 'gun') yield* rest(20);
  else yield* lunge(foe);
  yield* push('dodge');
  yield* till(() => foe.open > 0, 60);
  yield* rest(foe.type === 'gun' ? 14 : 5);
}
const idle = () => { const { me } = fight; return !me.blow && !me.kick && !me.swing && !me.hurl && !me.pitch && !me.gut && !me.cut && !me.whip && !me.flow && !me.duel && !me.grab && !me.loot && !me.stagger && me.shield?.snap === undefined; };
const SPAN = { fist: 108, knife: 112, bat: 138, katana: 165, gun: 116 };
/* 흘리고 이어지는 동작: 무기, 상대, 누를 키들 */
const answer = (tool, type, ...keys) => function* () {
  const [foe] = stage(tool, [[type, SPAN[type], 0, { hand: type === 'fist' && lab.left ? -1 : 1 }]]);
  yield* evade(foe);
  yield* push(...keys);
  yield* till(idle);
};
/* 가만히 선 적에게 하는 동작 */
const act = (tool, foes, ...keys) => function* () { stage(tool, foes); yield* rest(12); yield* push(...keys); yield* rest(3); yield* till(idle); };
/* 적의 공격을 그대로 맞거나 지켜보는 장면 */
const foeHits = (type, far = SPAN[type], more) => function* () { const [foe] = stage(null, [[type, far]], more); yield* rest(8); yield* lunge(foe); yield* till(() => !foe.act); };
const stabWith = form => function* () { lab.form = form; stage('dagger', [['fist', 112, 0, { hp: 1 }]]); yield* rest(12); yield* push('tap', 3); yield* till(idle); };

/* ───────── 동작 ─────────
   [이름, 누르는 키, 각본]. 새 동작을 만들면 여기에 한 줄을 보탭니다. mirror는 상대가 왼손으로도 때릴 수 있는 것입니다. */
const MIRROR = true;
const MOTIONS = {
  '움직임과 회피': [
    ['걷기', 'WASD', function* () { stage(null); lookAt(0); for (const way of [0, 1.57, 3.14, 4.71]) { Object.assign(stick, vec(Math.cos(way), Math.sin(way))); yield* rest(32); } stick.x = stick.y = 0; }],
    ['회피', 'Space', act(null, [['fist', 170]], 'dodge', 50)],
    ['공격 흘리기', 'Space', answer(null, 'fist'), MIRROR],
    ['총 비틀기', 'Space', answer(null, 'gun', 20)],
    ['붙잡으려다 뿌리쳐짐', 'E', act(null, [['fist', 100]], 'hand')],
    ['무기 줍기', 'F', function* () { stage(null); drops('katana', 80, 0.5, 5); lookAt(0.5); yield* rest(14); yield* push('pick', 30); }],
    ['무기 바꿔 들기', 'F', function* () { stage('dagger'); drops('pistol', 80, 0.5, 3); lookAt(0.5); yield* rest(14); yield* push('pick', 30); }],
    ['무기 내려놓기', 'F', act('dagger', [], 'pick', 25)],
    ['맞기', '', foeHits('fist')],
    ['쓰러지기', '', foeHits('bat', SPAN.bat, { hp: 1 })],
    ['일본도에 쓰러지기', '', foeHits('katana', SPAN.katana, { hp: 1 })],
  ],
  '맨손': [
    ['주먹', '클릭', act(null, [['fist', 108]], 'tap', 26, 'tap', 26, 'tap')],
    ['주먹으로 쓰러뜨리기', '클릭', act(null, [['fist', 108, 0, { hp: 1 }]], 'tap')],
    ['차서 쫓기', 'Q', act(null, [['fist', 125], ['fist', 170, -0.8], ['fist', 180, 0.8]], 'kick', 75)],
    ['밀어내며 치기', 'Space → 클릭', answer(null, 'fist', 'tap'), MIRROR],
    ['밀어내며 치기 (칼 든 적)', 'Space → 클릭', answer(null, 'knife', 'tap')],
    ['업어치기', 'Space → F', answer(null, 'fist', 'pick'), MIRROR],
    ['업어치며 칼 뺏기', 'Space → F', answer(null, 'knife', 'pick')],
    ['업어치며 총 뺏기', 'Space → F', answer(null, 'gun', 'pick')],
    ['붙잡아 방패로', 'Space → E', answer(null, 'fist', 'hand', 50), MIRROR],
    ['방패가 뿌리치기', 'Space → E', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hand'); yield* till(() => fight.me.stagger, 600); yield* rest(3); yield* till(idle); }],
    ['목 꺾기', 'Space → E → Q', answer(null, 'fist', 'hand', 32, 'kick', 2), MIRROR],
    ['방패 휘돌려 던지기', 'Space → E → E', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 260]]); yield* evade(foe); yield* push('hand', 32, 'hand', 45); }],
    ['팔 꺾어 붙들기', 'Space → Q', answer(null, 'fist', 'kick', 60), MIRROR],
    ['붙든 채 세게 때리기', 'Space → Q → Q', answer(null, 'fist', 'kick', 30, 'kick', 2), MIRROR],
    ['붙든 채 앞 때리기', 'Space → Q → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 105, 1.1]]); yield* evade(foe); yield* push('kick', 28); lookAt(1.1); yield* push('tap', 35); }],
    ['붙든 채 뒤로 휘두르기', 'Space → Q → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 120, 2.9]]); yield* evade(foe); yield* push('kick', 28); lookAt(2.9); yield* push('tap', 45); }],
    ['붙든 적 때리기', 'Space → Q → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 24, 'tap', 30); }],
    ['시체 옆으로 치우기', 'Space → Q → 클릭 → Q', function* () { const [foe] = stage(null, [['fist', SPAN.fist, 0, { hp: 1 }], ['fist', 230, -2.4]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 40); lookAt(-2.4); yield* push('kick', 60); }],
    ['방패의 옆머리 때리기', 'Space → E → 클릭', answer(null, 'fist', 'hand', 32, 'tap', 28, 'tap', 30)],
    ['휘돌려 던지기', 'Space → Q → E', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 230, -2.4]]); yield* evade(foe); yield* push('kick', 28); lookAt(-2.4); yield* push('hand', 45); }],
    ['칼 든 팔 꺾어 붙들기', 'Space → Q', answer(null, 'knife', 'kick', 55)],
    ['꺾인 손의 칼 뺏기', 'Space → Q → F', answer(null, 'knife', 'kick', 30, 'pick', 40)],
    ['총 든 팔 꺾어 붙들기', 'Space → Q', answer(null, 'gun', 'kick', 55)],
  ],
  '단검': [
    ['긋기', '클릭', act('dagger', [['fist', 112]], 'tap')],
    ...FORMS.map(form => [form.name, '클릭', stabWith(form)]),
    ['휘저어 쫓기', 'Q', act('dagger', [['fist', 170, -0.7], ['fist', 150, 0], ['fist', 190, 0.8]], 'kick', 45)],
    ['칼 던지기', 'E', act('dagger', [['fist', 260]], 'hand', 40)],
    ['손목 찢기', 'Space → 클릭', answer('dagger', 'fist', 'tap'), MIRROR],
    ['손목 찢고 총으로 바꾸기', 'Space → F', answer('dagger', 'gun', 'pick')],
    ['빈손으로 붙들기', 'Space → Q', answer('dagger', 'fist', 'kick', 55), MIRROR],
    ['붙든 채 뒤 찌르기', 'Space → Q → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist], ['fist', 118, 2.6]]); yield* evade(foe); yield* push('kick', 28); lookAt(2.6); yield* push('tap', 50); }],
    ['붙든 채 찌르기', 'Space → Q → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist], ['fist', 120, 1.1]]); yield* evade(foe); yield* push('kick', 28); lookAt(1.1); yield* push('tap', 24, 'tap', 40); }],
    ['붙든 적 찌르기', 'Space → Q → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 36, 'tap', 45); }],
    ['목 찢기', 'Space → Q → Q', answer('dagger', 'fist', 'kick', 30, 'kick', 2), MIRROR],
    ['꺾인 손의 총과 맞바꾸기', 'Space → Q → F', answer('dagger', 'gun', 'kick', 30, 'pick', 40)],
    ['꺾인 손의 일본도와 맞바꾸기', 'Space → Q → F', answer('dagger', 'katana', 'kick', 30, 'pick', 40)],
    ['칼 쥔 채 방패로', 'Space → E', answer('dagger', 'fist', 'hand', 50), MIRROR],
    ['방패 뒤에서 칼 휘젓기', 'Space → E → 클릭', answer(null, 'knife', 'hand', 34, 'tap', 40)],
    ['방패의 가슴 찌르기', 'Space → E → Q', answer(null, 'knife', 'hand', 34, 'kick', 2)],
  ],
  '일본도': [
    ['내려치기', '클릭', act('katana', [['fist', 120]], 'tap')],
    ['휘저어 쫓기', 'Q', act('katana', [['fist', 190, -0.7], ['fist', 180, 0], ['fist', 210, 0.8]], 'kick', 45)],
    ['손목치기 (맨손)', 'Space → 클릭', answer('katana', 'fist', 'tap'), MIRROR],
    ['거두는 팔 올려 베기', '클릭', function* () { const [foe] = stage('katana', [['fist', SPAN.fist]], { hp: 99 }); yield* lunge(foe); yield* till(() => foe.act?.phase === 'back'); yield* push('tap', 3); yield* till(idle); }],
    ['손목치기 (칼)', 'Space → 클릭', answer('katana', 'knife', 'tap')],
    ['손목치기 (몽둥이)', 'Space → 클릭', answer('katana', 'bat', 'tap')],
    ['손목치기 (일본도)', 'Space → 클릭', answer('katana', 'katana', 'tap')],
    ['손목치기 (총)', 'Space → 클릭', answer('katana', 'gun', 'tap')],
    ['빈손으로 붙들기', 'Space → Q', answer('katana', 'fist', 'kick', 55), MIRROR],
    ['붙든 채 일본도로 찌르기', 'Space → Q → 클릭', function* () { const [foe] = stage('katana', [['fist', SPAN.fist], ['fist', 165, 2.2]]); yield* evade(foe); yield* push('kick', 28); lookAt(2.2); yield* push('tap', 50); }],
    ['붙든 적 꿰찌르기', 'Space → Q → 클릭', function* () { const [foe] = stage('katana', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 60); }],
    ['목 꿰뚫어 찢기', 'Space → Q → Q', answer('katana', 'fist', 'kick', 30, 'kick', 2), MIRROR],
    ['일본도 쥔 채 방패로', 'Space → E', answer('katana', 'fist', 'hand', 50), MIRROR],
    ['방패 꿰뚫기', 'Space → E → Q', answer(null, 'katana', 'hand', 34, 'kick', 2)],
    ['일본도 던지기', 'E', act('katana', [['fist', 260]], 'hand', 60)],
    ['손목 자르고 칼로 바꾸기', 'Space → F', answer('katana', 'knife', 'pick')],
    ['손목 자르고 총으로 바꾸기', 'Space → F', answer('katana', 'gun', 'pick')],
    ['손목 자르기 (맨손)', 'Space → F', answer('katana', 'fist', 'pick'), MIRROR],
    ['납도', '', act('katana', [['fist', 120]], 'tap', 130)],
    ['부러진 일본도로 내려치기', '클릭', function* () { stage('katana', [['fist', 84]], { rounds: 0 }); yield* rest(12); yield* push('tap', 3); yield* till(idle); }],
    ['부러진 일본도로 손목 자르고 뺏기', 'Space → F', function* () { const [foe] = stage('katana', [['knife', SPAN.knife]], { rounds: 0 }); yield* evade(foe); yield* push('pick'); yield* till(idle); }],
    ['날이 부러짐', '클릭', function* () { stage('katana', [['fist', 120]], { rounds: 1 }); yield* rest(12); yield* push('tap', 3); yield* till(idle); }],
  ],
  '몽둥이': [
    ['크게 휘두르기', '클릭', act('bat', [['fist', 130, -0.7], ['fist', 135, 0], ['fist', 130, 0.7]], 'tap', 45)],
    ['휘저어 쫓기', 'Q', act('bat', [['fist', 190, -0.7], ['fist', 180, 0], ['fist', 210, 0.8]], 'kick', 45)],
    ['몽둥이 던지기', 'E', act('bat', [['fist', 260]], 'hand', 60)],
    ['칼리 막대기 반격', 'Space → 클릭', answer('bat', 'fist', 'tap'), MIRROR],
    ['칼리 막대기 반격 (일본도 든 적)', 'Space → 클릭', answer('bat', 'katana', 'tap')],
    ['머리 때리기', 'Space → F', answer('bat', 'fist', 'pick'), MIRROR],
    ['때리고 일본도로 바꿔 들기', 'Space → F', answer('bat', 'katana', 'pick')],
    ['빈손으로 붙들기', 'Space → Q', answer('bat', 'fist', 'kick', 55), MIRROR],
    ['붙든 채 후려치기', 'Space → Q → 클릭', function* () { const [foe] = stage('bat', [['fist', SPAN.fist], ['fist', 125, 1.1], ['fist', 130, 2.2]]); yield* evade(foe); yield* push('kick', 28); lookAt(1.7); yield* push('tap', 50); }],
    ['붙든 적 후려치기', 'Space → Q → 클릭', function* () { const [foe] = stage('bat', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 60); }],
    ['붙든 채 세게 후려치기', 'Space → Q → Q', answer('bat', 'fist', 'kick', 30, 'kick', 2), MIRROR],
    ['꺾인 손의 칼과 맞바꾸기', 'Space → Q → F', answer('bat', 'knife', 'kick', 30, 'pick', 40)],
    ['몽둥이 쥔 채 방패로', 'Space → E', answer('bat', 'fist', 'hand', 50), MIRROR],
    ['방패 뒤에서 휘젓기', 'Space → E → 클릭', answer(null, 'bat', 'hand', 34, 'tap', 40)],
    ['방패의 머리 내리치기', 'Space → E → Q', answer(null, 'bat', 'hand', 34, 'kick', 2)],
    ['때리고 총으로 바꿔 들기', 'Space → F', answer('bat', 'gun', 'pick')],
  ],
  '권총': [
    ['쏘기', '클릭', act('pistol', [['fist', 230]], 'tap', 25)],
    ['후려치기', 'Q', act('pistol', [['fist', 110]], 'kick', 50)],
    ['깡깡 때리기', 'Space → 클릭', answer('pistol', 'fist', 'tap'), MIRROR],
    ['깡깡 때리고 일본도로 바꿔 들기', 'Space → F', answer('pistol', 'katana', 'pick')],
    ['한 손으로 붙들고 쏘기', 'Space → Q → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist], ['fist', 260, 2.4]]); yield* evade(foe); yield* push('kick', 28); lookAt(2.4); yield* rest(14); yield* push('tap', 40); }],
    ['붙든 적 쏘기', 'Space → Q → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('kick', 28); lookAt(aimAt(fight.me, foe)); yield* rest(14); yield* push('tap', 50); }],
    ['꺾인 손의 칼과 맞바꾸기', 'Space → Q → F', answer('pistol', 'knife', 'kick', 30, 'pick', 40)],
    ['관자놀이에 대고 쏘기', 'Space → Q → Q', answer('pistol', 'fist', 'kick', 30, 'kick', 2), MIRROR],
    ['방패 뒤에서 쏘기', 'Space → E → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist], ['fist', 300]]); yield* evade(foe); yield* push('hand', 34); lookAt(0); yield* push('tap', 30); }],
    ['방패의 머리 쏘기', 'Space → E → Q', answer('pistol', 'fist', 'hand', 34, 'kick', 2)],
    ['빈 총으로 내리치기', 'Space → E → Q', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist]], { rounds: 0 }); yield* evade(foe); yield* push('hand', 34, 'kick', 2); yield* till(idle); }],
    ['총 던지기', 'E', act('pistol', [['fist', 260]], 'hand', 45)],
  ],
  '적': [
    ['주먹 지르기', '', foeHits('fist')],
    ['칼 찌르기', '', foeHits('knife')],
    ['몽둥이 휘두르기', '', foeHits('bat')],
    ['일본도 내려치기', '', foeHits('katana')],
    ['일본도 안쪽으로 파고들기', '', function* () { const [foe] = stage(null, [['katana', SPAN.katana]]); lookAt(0); yield* rest(8); Object.assign(foe, { rest: 0, turn: true }); yield* till(() => foe.act?.phase === 'wind'); stick.x = 1; yield* rest(30); stick.x = 0; yield* till(() => !foe.act); }],
    ['총 쏘기', '', foeHits('gun', 260)],
    ['총 재장전', '', function* () { const [foe] = stage(null, [['gun', 220]]); yield* rest(10); foe.clip = 0; yield* till(() => foe.clip > 0); }],
    ['바닥의 무기 줍기', '', function* () { const [foe] = stage(null, [['fist', 220]]); drops('dagger', 120, 0.5); lab.stand = []; yield* till(() => foe.type === 'knife'); }],
    ['넘어졌다 일어나기', '', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('tap', 30); yield* till(() => foe.down); yield* till(() => !foe.down); }],
  ],
};
const LAB_LIST = Object.entries(MOTIONS).flatMap(([group, list]) => list.map(([name, keys, play, mirror = false]) => ({ group, name, keys, play, mirror })));

const byDodge = m => m.keys === 'Space';      // Space 회피 그 자체를 보여 주는 동작은 언제나 예전 조작으로 돌립니다

/* ───────── 재생 ───────── */
function labReset() {
  const { w, h } = ring();
  RULES.auto = lab.kept.rules.auto && !byDodge(LAB_LIST[lab.i]);
  callFoes();
  Object.assign(fight, { foes: [], on: true, rested: true, away: false, tuning: false, beat: 0 });
  Object.assign(fight.me, { x: w * 0.42, y: h / 2, angle: 0, up: 0, tool: null, rounds: 0 });
  release();
  Object.assign(lab, { n: 0, rest: 0, seed: 20261224, marks: [], stand: [], look: null, form: null, missed: false, over: false });
  Object.assign(pointer, { seen: true, inside: false, touch: false });
  lab.script = LAB_LIST[lab.i].play();
}
function labTick() {                          // 한 장면(1/60초)
  const random = Math.random, pick = nextForm;
  Math.random = () => {                       // 늘 같은 순서의 난수
    let t = lab.seed = lab.seed + 0x6D2B79F5 | 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  if (lab.form) nextForm = () => fight.me.form = lab.form;
  try {
    trigger.tap = trigger.dodge = trigger.kick = trigger.hand = trigger.pick = false;
    fight.away = false;
    if (!lab.over) lab.over = lab.script.next().done;
    const at = lab.look?.() ?? fight.foes[0] ?? polar(fight.me, fight.me.angle, 200);
    Object.assign(pointer, { at: vec(at.x * fight.zoom, at.y * fight.zoom), seen: true, inside: false, touch: false });
    tickFight(1 / 60);
    for (const s of lab.stand) {              // 차례가 아닌 적은 어슬렁거리지 않고 서 있습니다
      const { foe } = s;
      if (foe.turn || foe.act || foe.stun || foe.caught || foe.fly || foe.down || foe.open || foe.scared > 0 || foe.shrug || !fight.foes.includes(foe)) Object.assign(s, { x: foe.x, y: foe.y });
      else Object.assign(foe, { x: s.x, y: s.y, vx: 0, vy: 0 });
    }
  } finally { Math.random = random; nextForm = pick; }
  lab.n++;
}
function labQuiet(run) {                      // 소리 없이 빨리 돌립니다
  const was = muted;
  muted = true;
  try { run(); } finally { muted = was; }
}
function labSeek(n) {
  labQuiet(() => { labReset(); while (lab.n < n) labTick(); });
}
function labPick(i, play = true) {
  lab.i = (i + LAB_LIST.length) % LAB_LIST.length;
  let tail = 0, marks = [];
  labQuiet(() => {                            // 먼저 끝까지 돌려 길이와 키를 누르는 때를 알아냅니다
    labReset();
    while (tail < LAB_TAIL && lab.n < LAB_MOST) { labTick(); if (lab.over) tail++; }
    marks = lab.marks;
  });
  Object.assign(lab, { end: lab.n, all: marks, play });
  labSeek(0);
  showLab();
}
function runLab(real) {                       // 매 화면마다
  if (lab.play) {
    lab.rest += real * lab.speed * 60;
    for (; lab.rest >= 1 && lab.play; lab.rest--) {
      if (lab.n < lab.end) { labTick(); continue; }
      if (lab.chain) { labPick(lab.i + 1); return; }
      labSeek(0);
    }
  }
  $('labAt').value = lab.n;
  put($('labTime'), `${lab.n} / ${lab.end}장면 · ${(lab.n / 60).toFixed(2)}초`);
  put($('labPlay'), lab.play ? '멈춤' : '재생');
  for (const el of $('labMarks').children) el.classList.toggle('lit', lab.n > +el.dataset.n && lab.n <= +el.dataset.n + 12);
}
function labStep(by) {
  lab.play = false;
  const n = clamp(lab.n + by, 0, lab.end);
  if (n === lab.n + 1) labTick(); else labSeek(n);
}

/* ───────── 화면 ───────── */
function showLab() {
  const m = LAB_LIST[lab.i];
  put($('labName'), m.name);
  put($('labKeys'), byDodge(m) && lab.kept.rules.auto ? 'Space (Space 회피를 켰을 때만)' : (lab.kept.rules.auto ? m.keys.replace(/^Space → /, '비켜선 뒤 ') : m.keys) || '누르는 키 없음');
  $('labAt').max = lab.end;
  $('labMarks').replaceChildren(...lab.all.map(({ n, key }) => Object.assign(document.createElement('span'), { textContent: key, style: `left:${n / lab.end * 100}%` })));
  [...$('labMarks').children].forEach((el, i) => { el.dataset.n = lab.all[i].n; });
  $('labLeft').parentElement.hidden = !m.mirror;
  for (const b of $('labList').querySelectorAll('button')) { const on = +b.dataset.i === lab.i; b.ariaPressed = String(on); if (on) b.scrollIntoView({ block: 'nearest' }); }
  for (const b of $('labSpeed').children) b.ariaPressed = String(+b.dataset.v === lab.speed);
  put($('labZoom').querySelector('b'), `${lab.zoom.toFixed(1)}배`);
}
function setLab(on) {
  if (on === lab.on) return;
  if (on) {
    lab.kept = { rules: { ...RULES }, zoom: fight.zoom, tool: fight.me.tool, rounds: fight.me.rounds, panel: !$('panel').hidden };
    $('panel').hidden = true;                 // 연 것을 기억하는 setPanel은 쓰지 않습니다
    $('hold').hidden = true;
    Object.assign(RULES, { rush: 0, immortal: false, endless: false });
    fight.zoom = lab.zoom;
  }
  lab.on = on;
  document.body.classList.toggle('lab', on);
  $('lab').hidden = $('labBar').hidden = !on;
  for (const b of document.querySelectorAll('[data-act=lab]')) { b.ariaPressed = String(on); b.textContent = on ? '게임으로' : '모션 랩'; }
  if (on) { resize(); labPick(lab.i); return; }
  Object.assign(RULES, lab.kept.rules);       // 게임은 쥐고 있던 무기 그대로 처음부터 다시 대치합니다
  fight.zoom = lab.kept.zoom;
  $('panel').hidden = !lab.kept.panel;
  release();
  resize();
  fight.lost = false;
  Object.assign(fight.me, { tool: lab.kept.tool, rounds: lab.kept.rounds });
  callFoes();
}
Object.entries(MOTIONS).forEach(([group, list]) => {
  const h = Object.assign(document.createElement('h2'), { textContent: group });
  $('labList').append(h, ...list.map(([name]) => {
    const b = Object.assign(document.createElement('button'), { textContent: name });
    b.dataset.i = LAB_LIST.findIndex(m => m.group === group && m.name === name);
    b.addEventListener('click', () => labPick(+b.dataset.i));
    return b;
  }));
});
for (const [v, name] of [[1, '1배'], [0.5, '½'], [0.25, '¼'], [0.1, '⅒']]) {
  const b = Object.assign(document.createElement('button'), { textContent: name });
  b.dataset.v = v;
  b.addEventListener('click', () => { lab.speed = v; showLab(); });
  $('labSpeed').append(b);
}
const labToggle = () => { if (!lab.play && lab.n >= lab.end) labSeek(0); lab.play = !lab.play; };
$('labPlay').addEventListener('click', labToggle);
$('labBack').addEventListener('click', () => labStep(-1));
$('labNext').addEventListener('click', () => labStep(1));
$('labAt').addEventListener('input', () => { const n = +$('labAt').value; lab.play = false; labSeek(n); });
$('labLeft').addEventListener('change', () => { lab.left = $('labLeft').checked; labPick(lab.i); });
$('labChain').addEventListener('change', () => { lab.chain = $('labChain').checked; });
$('labZoom').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { lab.zoom = clamp(+(lab.zoom + (i ? 0.2 : -0.2)).toFixed(1), 0.6, 2.4); fight.zoom = lab.zoom; labPick(lab.i, lab.play); }));
// 랩에서는 게임의 키와 클릭이 듣지 않고, 재생을 다룹니다
addEventListener('keydown', e => {
  if (!lab.on || e.ctrlKey || e.metaKey || e.altKey) return;
  if (['KeyM', 'KeyI', 'Tab', 'Enter'].includes(e.code)) return;
  e.stopImmediatePropagation();
  const does = { Space: labToggle, ArrowLeft: () => labStep(e.shiftKey ? -10 : -1), ArrowRight: () => labStep(e.shiftKey ? 10 : 1), ArrowUp: () => labPick(lab.i - 1), ArrowDown: () => labPick(lab.i + 1), KeyR: () => labPick(lab.i), Escape: () => setLab(false) }[e.code];
  if (!does || e.repeat && e.code === 'Space') return;
  e.preventDefault();
  does();
}, true);
for (const type of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(type, e => {
  if (!lab.on) return;
  e.stopImmediatePropagation();
  if (type === 'pointerdown') wakeAudio();
  if (type === 'pointerdown' && e.target === canvas && !e.button) labToggle();
}, true);
