// 동작 조절: 게임의 모든 동작을 골라, 느리게 또는 한 장면씩 넘겨 보고, 동작에 쓰인 트윈(시간과 빠르기 곡선)을 고칩니다
/* 따로 만든 그림이 아니라 게임을 그대로 돌립니다. 동작마다 상대를 세우고 정해진 때에 키를 대신 눌러 주는 각본(play)이 있을 뿐이라, 게임의 동작을 고치면 여기서도 함께 바뀝니다.
   난수를 늘 같은 순서로 내어 주므로 같은 동작은 언제나 똑같이 나옵니다. 그래서 뒤로 갈 때는 처음부터 그 장면까지 소리 없이 다시 돌립니다. */
const lab = { trio: ['잽', '크로스', '팔꿈치'], still: false, on: false, set: 'game', at: {}, i: 0, n: 0, end: 1, rest: 0, play: true, speed: 1, zoom: 1.4, left: false, chain: false, marks: [], script: null, form: null, heavy: null, cast: [], seed: 1, stand: [], look: null, missed: false, kept: null };
const LAB_TAIL = 50, LAB_MOST = 900;          // 각본이 끝난 뒤 더 보여 주는 장면 수, 가장 긴 장면 수
const KEYCAPS = { tap: '클릭', kick: 'Q', hand: 'E', pick: 'F', hug: '스페이스' };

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
  const { me } = fight, { w, h } = HALL;
  Object.assign(me, { x: w * 0.42, y: h / 2, angle: 0, up: 0, tool, rounds: FOES[TYPE_OF[tool]]?.ammo ?? 0, hp: 99, ...more });
  for (const [type, far, way = 0, change] of foes) {
    placeFoe(type);
    const foe = fight.foes.at(-1);
    lab.cast.push(type);
    Object.assign(foe, polar(me, way, far), { angle: way + Math.PI, lean: polar(vec(0, 0), way + Math.PI, type === 'gun' ? 6 : 10), level: 0, rest: 99, hp: 8, full: 8, ...change });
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
function* evade(foe) {                     // 뻗기 직전에 비켜서서 빗나가게 합니다. 옆으로 넓은 몽둥이는 안쪽으로 파고듭니다
  Object.assign(foe, { rest: 0, turn: true });
  yield* till(() => foe.act?.phase === 'wind' && foe.act.t >= foe.def.wind[0] - 0.26);
  const way = foe.type === 'bat' ? vec(1, 0) : vec(0, -1);
  Object.assign(stick, way);
  yield* till(() => foe.act?.phase !== 'wind', 60);
  yield* rest(3);
  Object.assign(stick, gapTo(foe) >= 0 ? polar(vec(0, 0), aimAt(fight.me, foe), 1) : vec(0, 0));   // 반격할 수 있는 거리 밖이면 다가섭니다
  yield* till(() => foe.open > 0, 60);
  stick.x = stick.y = 0;
  yield* rest(5);
}
const idle = () => { const { me } = fight; return !me.art && !me.blow && !me.kick && !me.swing && !me.hurl && !me.pitch && !me.gut && !me.cut && !me.whip && !me.flow && !me.duel && !me.grab && !me.stagger && me.shield?.snap === undefined; };
const SPAN = { fist: 108, knife: 112, bat: 138, katana: 165, gun: 116 };
/* 비켜서고 이어지는 동작: 무기, 상대, 누를 키들 */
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
  '움직임': [
    ['걷기', 'WASD', function* () { stage(null); lookAt(0); for (const way of [0, 1.57, 3.14, 4.71]) { Object.assign(stick, vec(Math.cos(way), Math.sin(way))); yield* rest(32); } stick.x = stick.y = 0; }],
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
    ['업어치기', '비켜선 뒤 F', answer(null, 'fist', 'pick'), MIRROR],
    ['손목 꺾어 단검 뺏기', '비켜선 뒤 F', answer(null, 'knife', 'pick', 75)],
    ['손목 꺾어 몽둥이 뺏기', '비켜선 뒤 F', answer(null, 'bat', 'pick', 75)],
    ['손목 꺾어 일본도 뺏기', '비켜선 뒤 F', answer(null, 'katana', 'pick', 75)],
    ['총 뺏기', '비켜선 뒤 F', answer(null, 'gun', 'pick', 60)],
    ['붙잡아 방패로', '비켜선 뒤 스페이스 → 스페이스', answer(null, 'fist', 'hug', 30, 'hug', 50), MIRROR],
    ['방패가 뿌리치기', '비켜선 뒤 스페이스 → 스페이스', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 30, 'hug'); yield* till(() => fight.me.stagger, 600); yield* rest(3); yield* till(idle); }],
    ['목 꺾기', '비켜선 뒤 스페이스 → 스페이스 → Q', answer(null, 'fist', 'hug', 30, 'hug', 32, 'kick', 2), MIRROR],
    ['방패 휘돌려 던지기', '비켜선 뒤 스페이스 → 스페이스 → E', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 260]]); yield* evade(foe); yield* push('hug', 30, 'hug', 32, 'hand', 45); }],
    ['팔 부러뜨리기', '비켜선 뒤 Q', answer(null, 'fist', 'kick', 2), MIRROR],
    ['팔 부러뜨리기 (단검 든 적)', '비켜선 뒤 Q', answer(null, 'knife', 'kick', 2)],
    ['팔 꺾어 붙들기', '비켜선 뒤 스페이스', answer(null, 'fist', 'hug', 60), MIRROR],
    ['붙든 채 세게 때리기', '비켜선 뒤 스페이스 → Q', answer(null, 'fist', 'hug', 30, 'kick', 2), MIRROR],
    ['붙든 채 앞 때리기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 105, 1.1]]); yield* evade(foe); yield* push('hug', 28); lookAt(1.1); yield* push('tap', 35); }],
    ['붙든 채 뒤로 지르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist], ['fist', 120, 2.9]]); yield* evade(foe); yield* push('hug', 28); lookAt(2.9); yield* push('tap', 45); }],
    ['붙든 적 때리기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 24, 'tap', 30); }],
    ['시체 옆으로 치우기', '비켜선 뒤 스페이스 → 클릭 → Q', function* () { const [foe] = stage(null, [['fist', SPAN.fist, 0, { hp: 1 }], ['fist', 230, -2.4]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 40); lookAt(-2.4); yield* push('kick', 60); }],
    ['방패의 옆머리 때리기', '비켜선 뒤 스페이스 → 스페이스 → 클릭', answer(null, 'fist', 'hug', 30, 'hug', 32, 'tap', 28, 'tap', 30)],
    ['단검 든 팔 꺾어 붙들기', '비켜선 뒤 스페이스', answer(null, 'knife', 'hug', 55)],
    ['꺾인 손의 단검 뺏기', '비켜선 뒤 스페이스 → F', answer(null, 'knife', 'hug', 30, 'pick', 40)],
    ['총 든 팔 꺾어 붙들기', '비켜선 뒤 스페이스', answer(null, 'gun', 'hug', 55)],
  ],
  '단검': [
    ['긋기', '클릭', act('dagger', [['fist', 112]], 'tap')],
    ['휘저어 쫓기', 'Q', act('dagger', [['fist', 170, -0.7], ['fist', 150, 0], ['fist', 190, 0.8]], 'kick', 45)],
    ['단검 던지기', 'E', act('dagger', [['fist', 260]], 'hand', 40)],
    ['단검 버리고 총 뺏기', '비켜선 뒤 F', answer('dagger', 'gun', 'pick', 60)],
    ['단검 버리고 업어치기', '비켜선 뒤 F', answer('dagger', 'fist', 'pick'), MIRROR],
    ['빈손으로 붙들기', '비켜선 뒤 스페이스', answer('dagger', 'fist', 'hug', 55), MIRROR],
    ['붙든 채 뒤 찌르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist], ['fist', 118, 2.6]]); yield* evade(foe); yield* push('hug', 28); lookAt(2.6); yield* push('tap', 50); }],
    ['붙든 채 찌르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist], ['fist', 120, 1.1]]); yield* evade(foe); yield* push('hug', 28); lookAt(1.1); yield* push('tap', 24, 'tap', 40); }],
    ['붙든 적 찌르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('dagger', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 36, 'tap', 45); }],
    ['목 찢기', '비켜선 뒤 스페이스 → Q', answer('dagger', 'fist', 'hug', 30, 'kick', 2), MIRROR],
    ['꺾인 손의 총과 맞바꾸기', '비켜선 뒤 스페이스 → F', answer('dagger', 'gun', 'hug', 30, 'pick', 40)],
    ['꺾인 손의 일본도와 맞바꾸기', '비켜선 뒤 스페이스 → F', answer('dagger', 'katana', 'hug', 30, 'pick', 40)],
    ['단검 쥔 채 방패로', '비켜선 뒤 스페이스 → 스페이스', answer('dagger', 'fist', 'hug', 30, 'hug', 50), MIRROR],
    ['방패 뒤에서 단검 휘젓기', '비켜선 뒤 스페이스 → 스페이스 → 클릭', answer(null, 'knife', 'hug', 30, 'hug', 34, 'tap', 40)],
    ['방패의 가슴 찌르기', '비켜선 뒤 스페이스 → 스페이스 → Q', answer(null, 'knife', 'hug', 30, 'hug', 34, 'kick', 2)],
  ],
  '일본도': [
    ['내려치기', '클릭', act('katana', [['fist', 120]], 'tap')],
    ['휘저어 쫓기', 'Q', act('katana', [['fist', 190, -0.7], ['fist', 180, 0], ['fist', 210, 0.8]], 'kick', 45)],
    ['빈손으로 붙들기', '비켜선 뒤 스페이스', answer('katana', 'fist', 'hug', 55), MIRROR],
    ['붙든 채 일본도로 찌르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('katana', [['fist', SPAN.fist], ['fist', 165, 2.2]]); yield* evade(foe); yield* push('hug', 28); lookAt(2.2); yield* push('tap', 50); }],
    ['붙든 적 꿰찌르기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('katana', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 60); }],
    ['목 꿰뚫어 찢기', '비켜선 뒤 스페이스 → Q', answer('katana', 'fist', 'hug', 30, 'kick', 2), MIRROR],
    ['일본도 쥔 채 방패로', '비켜선 뒤 스페이스 → 스페이스', answer('katana', 'fist', 'hug', 30, 'hug', 50), MIRROR],
    ['방패 꿰뚫기', '비켜선 뒤 스페이스 → 스페이스 → Q', answer(null, 'katana', 'hug', 30, 'hug', 34, 'kick', 2)],
    ['일본도 던지기', 'E', act('katana', [['fist', 260]], 'hand', 60)],
    ['일본도 버리고 단검 뺏기', '비켜선 뒤 F', answer('katana', 'knife', 'pick', 75)],
    ['일본도 버리고 업어치기', '비켜선 뒤 F', answer('katana', 'fist', 'pick'), MIRROR],
    ['납도', '', act('katana', [['fist', 120]], 'tap', 130)],
    ['부러진 일본도로 내려치기', '클릭', function* () { stage('katana', [['fist', 84]], { rounds: 0 }); yield* rest(12); yield* push('tap', 3); yield* till(idle); }],
    ['날이 부러짐', '클릭', function* () { stage('katana', [['fist', 120]], { rounds: 1 }); yield* rest(12); yield* push('tap', 3); yield* till(idle); }],
  ],
  '몽둥이': [
    ['크게 휘두르기', '클릭', act('bat', [['fist', 130, -0.7], ['fist', 135, 0], ['fist', 130, 0.7]], 'tap', 45)],
    ['휘저어 쫓기', 'Q', act('bat', [['fist', 190, -0.7], ['fist', 180, 0], ['fist', 210, 0.8]], 'kick', 45)],
    ['몽둥이 던지기', 'E', act('bat', [['fist', 260]], 'hand', 60)],
    ['몽둥이가 부러짐', '클릭', function* () { stage('bat', [['fist', 135, -0.3], ['fist', 135, 0.5]], { rounds: 1 }); yield* rest(12); yield* push('tap', 3); yield* till(idle); yield* rest(15); }],
    ['몽둥이 버리고 일본도 뺏기', '비켜선 뒤 F', answer('bat', 'katana', 'pick', 75)],
    ['몽둥이 버리고 업어치기', '비켜선 뒤 F', answer('bat', 'fist', 'pick'), MIRROR],
    ['빈손으로 붙들기', '비켜선 뒤 스페이스', answer('bat', 'fist', 'hug', 55), MIRROR],
    ['붙든 채 후려치기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('bat', [['fist', SPAN.fist], ['fist', 125, 1.1], ['fist', 130, 2.2]]); yield* evade(foe); yield* push('hug', 28); lookAt(1.7); yield* push('tap', 50); }],
    ['붙든 적 후려치기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('bat', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* push('tap', 60); }],
    ['붙든 채 세게 후려치기', '비켜선 뒤 스페이스 → Q', answer('bat', 'fist', 'hug', 30, 'kick', 2), MIRROR],
    ['꺾인 손의 단검과 맞바꾸기', '비켜선 뒤 스페이스 → F', answer('bat', 'knife', 'hug', 30, 'pick', 40)],
    ['몽둥이 쥔 채 방패로', '비켜선 뒤 스페이스 → 스페이스', answer('bat', 'fist', 'hug', 30, 'hug', 50), MIRROR],
    ['방패 뒤에서 휘젓기', '비켜선 뒤 스페이스 → 스페이스 → 클릭', answer(null, 'bat', 'hug', 30, 'hug', 34, 'tap', 40)],
    ['방패의 머리 내리치기', '비켜선 뒤 스페이스 → 스페이스 → Q', answer(null, 'bat', 'hug', 30, 'hug', 34, 'kick', 2)],
  ],
  '권총': [
    ['쏘기', '클릭', act('pistol', [['fist', 230]], 'tap', 25)],
    ['후려쳐 쫓기', 'Q', act('pistol', [['fist', 110], ['fist', 170, -0.8], ['fist', 180, 0.8]], 'kick', 75)],
    ['총 버리고 일본도 뺏기', '비켜선 뒤 F', answer('pistol', 'katana', 'pick', 75)],
    ['총 버리고 업어치기', '비켜선 뒤 F', answer('pistol', 'fist', 'pick'), MIRROR],
    ['한 손으로 붙들고 쏘기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist], ['fist', 260, 2.4]]); yield* evade(foe); yield* push('hug', 28); lookAt(2.4); yield* rest(14); yield* push('tap', 40); }],
    ['붙든 적 쏘기', '비켜선 뒤 스페이스 → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist]]); yield* evade(foe); yield* push('hug', 28); lookAt(aimAt(fight.me, foe)); yield* rest(14); yield* push('tap', 50); }],
    ['꺾인 손의 단검과 맞바꾸기', '비켜선 뒤 스페이스 → F', answer('pistol', 'knife', 'hug', 30, 'pick', 40)],
    ['관자놀이에 대고 쏘기', '비켜선 뒤 스페이스 → Q', answer('pistol', 'fist', 'hug', 30, 'kick', 2), MIRROR],
    ['방패 뒤에서 쏘기', '비켜선 뒤 스페이스 → 스페이스 → 클릭', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist], ['fist', 300]]); yield* evade(foe); yield* push('hug', 30, 'hug', 34); lookAt(0); yield* push('tap', 30); }],
    ['방패의 머리 쏘기', '비켜선 뒤 스페이스 → 스페이스 → Q', answer('pistol', 'fist', 'hug', 30, 'hug', 34, 'kick', 2)],
    ['빈 총으로 내리치기', '비켜선 뒤 스페이스 → 스페이스 → Q', function* () { const [foe] = stage('pistol', [['fist', SPAN.fist]], { rounds: 0 }); yield* evade(foe); yield* push('hug', 30, 'hug', 34, 'kick', 2); yield* till(idle); }],
    ['총 던지기', 'E', act('pistol', [['fist', 260]], 'hand', 45)],
  ],
  '적': [
    ['주먹 지르기', '', foeHits('fist')],
    ['단검 찌르기', '', foeHits('knife')],
    ['몽둥이 휘두르기', '', foeHits('bat')],
    ['일본도 내려치기', '', foeHits('katana')],
    ['일본도 안쪽으로 파고들기', '', function* () { const [foe] = stage(null, [['katana', SPAN.katana]]); lookAt(0); yield* rest(8); Object.assign(foe, { rest: 0, turn: true }); yield* till(() => foe.act?.phase === 'wind'); stick.x = 1; yield* rest(30); stick.x = 0; yield* till(() => !foe.act); }],
    ['총 쏘기', '', foeHits('gun', 260)],
    ['총 재장전', '', function* () { const [foe] = stage(null, [['gun', 220]]); yield* rest(10); foe.clip = 0; yield* till(() => foe.clip > 0); }],
    ['바닥의 무기 줍기', '', function* () { const [foe] = stage(null, [['fist', 220]]); drops('dagger', 120, 0.5); lab.stand = []; yield* till(() => foe.type === 'knife'); }],
    ['넘어졌다 일어나기', '', function* () { const [foe] = stage(null, [['fist', SPAN.fist]]); yield* evade(foe); yield* push('tap', 30); yield* till(() => foe.down); yield* till(() => !foe.down); }],
  ],
};
/* ───────── 동작 실험실 ─────────
   게임에 아직 없는, 견주어 보려는 동작들. 동작 조절과 같은 재생기를 쓰고 목록만 따로입니다. */
const ART_LAB = {};                           // 실험실의 무술 각본마다 [묶음|이름] → 어느 기술을 몇 배 느리게, 어떤 곡선으로 하는지(트윈 칸이 씁니다)
const labKey = m => `${m.group}|${m.name}`;
const strikeRun = (group, name, keys, names, clicks) => {   // 맨손 타격을 게임과 똑같이 클릭으로 칩니다. names가 없으면 연타에서 고른 셋입니다
  ART_LAB[`${group}|${name}`] = { make: () => artCombo(names ?? lab.trio, false), free: true, trio: !names };
  return [name, keys, function* () { lab.force = names ?? lab.trio; stage(null, [['fist', 100]]); yield* rest(12); for (let i = 0; i < clicks; i++) yield* push('tap', 16); yield* till(() => !fight.me.art, 200); yield* rest(24); }];
};
const artRun = (group, name, how) => { ART_LAB[`${group}|${name}`] = how; const { slow = 1, ease = null } = how; return [name, '', function* () { const tech = how.tech ?? how.make(); const [foe] = stage(null, [['fist', tech.d]]); yield* rest(12); startArt(tech, foe, lab.still, slow, ease); yield* till(() => !fight.me.art, 600); yield* rest(24); }]; };
const EXPERIMENTS = {
  '타격': Object.keys(STRIKES).map(name => strikeRun('타격', name, '클릭', [name], 1)),   // 게임처럼 클릭으로 하나씩. 적은 맞으면 그 자리에서 굳습니다
  '연타': [strikeRun('연타', '세 대 고르기', '클릭 ×3', null, 3)],   // 재생 막대 아래에서 세 타격을 고릅니다
  '거리': [[60, '붙어서'], [100, '중간'], [140, '멀리']].map(([far, how]) => [`${how} (${far})`, '클릭', function* () { lab.range = true; stage(null, [['fist', far]]); yield* rest(12); yield* push('tap', 4); yield* till(() => !fight.me.art, 200); yield* rest(24); }])
    .concat([['다가오는 적에게 세 번', '클릭 ×3', function* () { lab.range = true; const [foe] = stage(null, [['fist', 150]]); foe.rest = 0; yield* rest(30); for (let i = 0; i < 3; i++) yield* push('tap', 28); yield* till(() => !fight.me.art, 200); yield* rest(24); }]]),   // 거리에 따라 다른 타격: 붙으면 팔꿈치, 중간은 크로스, 멀면 잽(artRange). 시험이라 게임에는 아직 없습니다
  '잡기': MARTIAL.flatMap((tech, ti) => tech.kind === '잡기' ? [artRun('잡기', tech.ref ? `${tech.name} (${tech.ref})` : tech.name, { tech, ti })] : []),   // 적이 같이 움직이는지는 재생 막대의 '적 가만히'로, 느리게는 재생 빠르기로, 곡선은 트윈 칸에서 바꿉니다
};
const LAB_LIST = [[MOTIONS, 'game'], [EXPERIMENTS, 'test']].flatMap(([book, set]) => Object.entries(book).flatMap(([group, list]) => list.map(([name, keys, play, mirror = false]) => ({ set, group, name, keys, play, mirror }))));
const inSet = () => LAB_LIST.flatMap((m, i) => m.set === lab.set ? [i] : []);
const labMove = by => { const list = inSet(), at = list.indexOf(lab.i); labPick(list[((at + by) % list.length + list.length) % list.length]); };

/* ───────── 재생 ───────── */
function labReset() {
  const { w, h } = HALL;
  callFoes();
  Object.assign(fight, { foes: [], on: true, rested: true, away: false, tuning: false, beat: 0 });
  Object.assign(fight.me, { x: w * 0.42, y: h / 2, angle: 0, up: 0, tool: null, rounds: 0, art: null, combo: null });
  follow();
  release();
  Object.assign(lab, { force: null, range: false, n: 0, rest: 0, seed: 20261224, marks: [], stand: [], look: null, form: null, heavy: null, cast: [], missed: false, over: false });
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
    trigger.tap = trigger.kick = trigger.hand = trigger.pick = trigger.hug = false;
    fight.away = false;
    if (!lab.over) lab.over = lab.script.next().done;
    const at = lab.look?.() ?? fight.foes[0] ?? polar(fight.me, fight.me.angle, 200);
    Object.assign(pointer, { at: toScreen(at), seen: true, inside: false, touch: false });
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
  lab.i = i;
  lab.at[lab.set] = i;
  let tail = 0, marks = [], cast = [];
  labQuiet(() => {                            // 먼저 끝까지 돌려 길이와 키를 누르는 때를 알아냅니다
    labReset();
    while (tail < LAB_TAIL && lab.n < LAB_MOST) { labTick(); if (lab.over) tail++; }
    marks = lab.marks;
    cast = lab.cast;
  });
  Object.assign(lab, { end: lab.n, all: marks, who: cast, play });
  labSeek(0);
  showLab();
}
function runLab(real) {                       // 매 화면마다
  if (lab.play) {
    lab.rest += real * lab.speed * 60;
    for (; lab.rest >= 1 && lab.play; lab.rest--) {
      if (lab.n < lab.end) { labTick(); continue; }
      if (lab.chain) { labMove(1); return; }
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
  put($('labKeys'), m.keys || '누르는 키 없음');
  $('labAt').max = lab.end;
  $('labMarks').replaceChildren(...lab.all.map(({ n, key }) => Object.assign(document.createElement('span'), { textContent: key, style: `left:${n / lab.end * 100}%` })));
  [...$('labMarks').children].forEach((el, i) => { el.dataset.n = lab.all[i].n; });
  $('labLeft').parentElement.hidden = !m.mirror;
  $('labStill').parentElement.hidden = !ART_LAB[labKey(m)] || !!ART_LAB[labKey(m)].free;
  $('labTrio').hidden = !ART_LAB[labKey(m)]?.trio;
  showTune();
  for (const b of $('labList').querySelectorAll('button')) { const on = +b.dataset.i === lab.i; b.ariaPressed = String(on); if (on) b.scrollIntoView({ block: 'nearest' }); }
  for (const b of $('labSpeed').children) b.ariaPressed = String(+b.dataset.v === lab.speed);
  put($('labZoom').querySelector('b'), `${lab.zoom.toFixed(1)}배`);
}
function setLab(on, set = 'game') {           // 동작 조절(game)이나 동작 실험실(test)을 켜고 끕니다. 메뉴(setMode)가 부르고, 끈 뒤의 판도 거기서 새로 시작합니다
  if (on === lab.on && set === lab.set) return;
  if (on) {
    lab.kept = { ...RULES };
    $('hold').hidden = true;
    Object.assign(RULES, { rush: 0, immortal: false, endless: false });
    fight.zoom = lab.zoom;
  } else Object.assign(RULES, lab.kept);
  lab.on = on;
  document.body.classList.toggle('lab', on);
  $('lab').hidden = $('labBar').hidden = !on;
  if (!on) return;
  lab.set = set;
  for (const g of $('labList').children) g.hidden = g.dataset.set !== set;
  $('labBar').ariaLabel = set === 'test' ? '동작 실험실' : '동작 재생과 조절';
  showSides();
  resize();
  labPick(lab.at[set] ?? inSet()[0]);
}
for (const [book, set] of [[MOTIONS, 'game'], [EXPERIMENTS, 'test']]) Object.entries(book).forEach(([group, list]) => {   // 두 목록을 다 만들어 두고, 켤 때 그쪽 것만 보입니다
  const box = Object.assign(document.createElement('section'), { className: 'group' });
  box.dataset.set = set;
  const h = Object.assign(document.createElement('h2'), { textContent: group });
  box.append(h, ...list.map(([name]) => {
    const b = Object.assign(document.createElement('button'), { textContent: name });
    b.dataset.i = LAB_LIST.findIndex(m => m.set === set && m.group === group && m.name === name);
    b.addEventListener('click', () => labPick(+b.dataset.i));
    return b;
  }));
  $('labList').append(box);
});
for (const [v, name] of [[2, '2배'], [1.5, '1.5배'], [1, '1배'], [0.5, '½'], [0.25, '¼'], [0.1, '⅒']]) {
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
const TRIO_KEY = 'jc-close-combat-lab.trio';   // 연타에서 고른 세 타격
try { const kept = JSON.parse(recall(TRIO_KEY)); if (Array.isArray(kept) && kept.length === 3 && kept.every(n => STRIKES[n])) lab.trio = kept; } catch {}
lab.trio.forEach((name, i) => {
  const pick = Object.assign(document.createElement('select'), { ariaLabel: `${i + 1}번째 타격` });
  pick.append(...Object.keys(STRIKES).map(n => Object.assign(document.createElement('option'), { value: n, textContent: n, selected: n === name })));
  pick.addEventListener('change', () => { lab.trio[i] = pick.value; remember(TRIO_KEY, JSON.stringify(lab.trio)); labPick(lab.i, lab.play); });
  $('labTrio').append(Object.assign(document.createElement('b'), { textContent: `${i + 1}` }), pick);
});
$('labStill').addEventListener('change', () => { lab.still = $('labStill').checked; labPick(lab.i, lab.play); });
$('labChain').addEventListener('change', () => { lab.chain = $('labChain').checked; });
$('labZoom').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { lab.zoom = clamp(+(lab.zoom + (i ? 0.2 : -0.2)).toFixed(1), 0.6, 2.4); fight.zoom = lab.zoom; labPick(lab.i, lab.play); }));
// 랩에서는 게임의 키와 클릭이 듣지 않고, 재생을 다룹니다
addEventListener('keydown', e => {
  if (!lab.on || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('#labTune, #labTrio')) return;   // 트윈을 고치는 칸에서는 키가 그 칸의 것입니다
  if (['KeyM', 'KeyI', 'Tab', 'Enter'].includes(e.code)) return;
  e.stopImmediatePropagation();
  const does = { Space: labToggle, ArrowLeft: () => labStep(e.shiftKey ? -10 : -1), ArrowRight: () => labStep(e.shiftKey ? 10 : 1), ArrowUp: () => labMove(-1), ArrowDown: () => labMove(1), KeyR: () => labPick(lab.i), Escape: () => setMode('lab') }[e.code];
  if (!does || e.repeat && e.code === 'Space') return;
  e.preventDefault();
  does();
}, true);
for (const type of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(type, e => {
  if (!lab.on) return;
  e.stopImmediatePropagation();
  if (type === 'pointerdown') wakeAudio();
  if (e.target.closest?.('#labTune, #labTrio')) return;
  if (type === 'pointerdown' && e.target === canvas && !e.button) labToggle();
}, true);

/* ───────── 트윈 고치기 ─────────
   지금 동작에 쓰인 트윈을 구간(시간과 빠르기 곡선)으로 보여 주고 고칩니다. 고치면 곧바로 처음부터 다시 돌립니다.
   맨손의 클릭은 세게 치기(HEAVY_FORMS), 적의 공격은 그 적의 당기기, 뻗기, 거두기(FOES)입니다.
   적의 시간은 밸런스 조절과 같은 값이라 거기에 함께 남고, 곡선과 세게 치기의 값은 따로 남깁니다(TWEAK_KEY). */
const TWEAK_KEY = 'jc-close-combat-lab.motion';
const TWEAK_ROOTS = { heavy: HEAVY_FORMS, foe: FOES, art: MARTIAL, strike: STRIKES };
const tweakPath = id => id.split('.').map(k => /^\d+$/.test(k) ? +k : k);
const tweakBase = Object.fromEntries(Object.entries(TWEAK_ROOTS).map(([k, o]) => [k, structuredClone(o)]));
let tweaks = {};
try { tweaks = JSON.parse(recall(TWEAK_KEY)) ?? {}; } catch {}
for (const [id, v] of Object.entries(tweaks)) { const [root, ...path] = tweakPath(id); try { if (path.length && read(TWEAK_ROOTS[root], path.slice(0, -1)) && read(TWEAK_ROOTS[root], path) !== undefined) write(TWEAK_ROOTS[root], path, v); } catch {} }
const getTweak = id => { const [root, ...path] = tweakPath(id); return read(TWEAK_ROOTS[root], path); };
const baseTweak = id => { const [root, ...path] = tweakPath(id); return read(tweakBase[root], path); };
function setTweak(id, v, panel) {             // panel이면 밸런스 조절의 값이라 거기에 남깁니다
  const [root, ...path] = tweakPath(id);
  write(TWEAK_ROOTS[root], path, v);
  if (panel) saveTune();
  else { if (v === baseTweak(id)) delete tweaks[id]; else tweaks[id] = v; remember(TWEAK_KEY, JSON.stringify(tweaks)); }
}
const FOE_PHASES = [['당기기', 'wind'], ['뻗기', 'out'], ['거두기', 'back']];
const ART_FX = { hit: '타격', swing: '휙', slip: '스침', slam: '쿵' };
function strikeTune(tech, title) {           // 타격과 연타: 구간마다 그 타격(STRIKES)의 시간과 곡선을 고칩니다. 쓰러짐과 거두기는 보여 주기만 합니다
  const { keys } = tech;
  return { title, fixed: !keys.some(k => k.src), segs: keys.map((k, i) => ({
    name: `${i + 1} ${k.n}`, ...(k.src ? { time: `${k.src}.dt`, ease: `${k.src}.e` } : { shown: { time: k.t - (keys[i - 1]?.t ?? 0), ease: k.e } }),
  })) };
}
function artTune(m) {                         // 무술: 열쇠 사이가 한 구간입니다. 열쇠의 t는 시작부터의 때라, 한 구간을 늘이면 뒤의 열쇠가 모두 그만큼 밀립니다
  const how = ART_LAB[labKey(m)], { ti, slow = 1, ease = null } = how, { keys, name } = how.tech ?? how.make(), at = (i, k) => `art.${ti}.keys.${i}.${k}`, fixed = ti === undefined || slow !== 1 || !!ease;   // 느리게 하거나 곡선을 바꾼 것, 만들어 낸 각본은 보여 주기만 합니다
  if (ti === undefined) return strikeTune(how.tech ?? how.make(), name);
  return { title: `${name} · ${m.name}`, fixed, segs: keys.map((k, i) => ({
    name: `${i + 1} ${k.n ?? ART_FX[k.fx] ?? (k.down ? '쓰러짐' : '이동')}`, time: at(i, 't'), ease: at(i, 'e'),
    rest: i ? [at(i - 1, 't')] : null, after: keys.slice(i + 1).map((_, j) => at(i + 1 + j, 't')),
    ...(fixed && { shown: { time: (k.t - (keys[i - 1]?.t ?? 0)) * slow, ease: ease ?? k.e } }),
  })) };
}
function tuneOf(m) {                          // 지금 동작의 트윈: 구간(segs)과 나머지 값(nums)
  const n = /세게 치기 (\d+)/.exec(m.name)?.[1], bare = m.group === '맨손' && /클릭/.test(m.keys) && !/스페이스|F|Q|E/.test(m.keys.split('→')[0]);
  if (bare) return strikeTune(artCombo(ART_GAME.trio, false), `맨손 클릭 (한 번에 하나씩: ${ART_GAME.trio.join(', ')})`);
  if (n) {
    const i = n - 1, f = HEAVY_FORMS[i], at = k => `heavy.${i}.${k}`;
    return { title: `세게 치기 ${i + 1}: ${f.name}`, segs: [
      { name: '준비', time: at('wind'), ease: at('windEase') },
      { name: '지르기', time: at('hit'), ease: at('hitEase') },
      { name: '거두기', time: at('end'), ease: at('backEase'), rest: [at('wind'), at('hit')] },   // end는 거두기를 마치는 때라, 거두는 시간은 end에서 앞의 둘을 뺀 것입니다
    ], nums: [['준비 중 뒤로 빼는 몫', at('cock'), 0.05], ['뺀 주먹 앞뒤', at('back.0'), 1], ['뺀 주먹 옆', at('back.1'), 1], ['뻗는 거리', at('reach'), 1], ['옆으로 휘는 폭', at('bow'), 1], ['내딛는 거리', at('step'), 1]] };
  }
  if (ART_LAB[labKey(m)]) return artTune(m);
  const type = lab.who?.[0];
  if (!type || !FOES[type] || !/적|움직임/.test(m.group)) return null;
  return { title: `${FOES[type].name}의 공격`, panel: true, segs: FOE_PHASES.filter(([, k]) => FOES[type][k]).map(([name, k]) => ({ name, time: `foe.${type}.${k}.0`, ease: `foe.${type}.${k}.1` })) };
}
function easeCurve(name) {                    // 곡선의 작은 그림
  const pts = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return `${(t * 40).toFixed(1)},${(28 - clamp(Ease[name](t), -0.2, 1.2) * 24).toFixed(1)}`; }).join(' ');
  return `<svg viewBox="-2 -4 44 36" width="44" height="36" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}
function showTune() {
  const box = $('labTune'), t = tuneOf(LAB_LIST[lab.i]);
  box.hidden = !t;
  if (!t) { box.replaceChildren(); return; }
  const span = s => s.shown ? s.shown.time : s.rest ? getTweak(s.time) - s.rest.reduce((sum, id) => sum + getTweak(id), 0) : getTweak(s.time), total = t.segs.reduce((sum, s) => sum + Math.max(0.01, span(s)), 0);
  const field = (label, id, step, panel) => {
    const input = Object.assign(document.createElement('input'), { type: 'number', step, value: +getTweak(id).toFixed(3), autocomplete: 'off' });
    input.addEventListener('change', () => { const v = +input.value; if (Number.isFinite(v)) { setTweak(id, v, panel); labPick(lab.i, lab.play); } });
    const l = Object.assign(document.createElement('label'), { textContent: label });
    l.append(input);
    return l;
  };
  const segs = t.segs.map(s => {
    const el = Object.assign(document.createElement('div'), { className: 'seg' });
    el.style.flexGrow = Math.max(0.01, span(s)) / total;
    const time = Object.assign(document.createElement('input'), { type: 'number', step: 0.01, min: 0.01, value: +span(s).toFixed(3), autocomplete: 'off', title: '초', disabled: !!s.shown });
    time.addEventListener('change', () => { const v = Math.max(0.01, +time.value); if (!Number.isFinite(v)) return; const moved = v - span(s); for (const id of s.after ?? []) setTweak(id, getTweak(id) + moved); setTweak(s.time, s.rest ? v + s.rest.reduce((sum, id) => sum + getTweak(id), 0) : v, t.panel); labPick(lab.i, lab.play); });
    const ease = Object.assign(document.createElement('select'), { disabled: !!s.shown }), shape = s.shown?.ease ?? getTweak(s.ease);
    ease.append(...Object.keys(Ease).map(k => Object.assign(document.createElement('option'), { value: k, textContent: k, selected: k === shape })));
    ease.addEventListener('change', () => { setTweak(s.ease, ease.value); labPick(lab.i, lab.play); });
    const head = Object.assign(document.createElement('b'), { textContent: s.name }), curve = document.createElement('span');
    curve.innerHTML = easeCurve(shape);
    const sec = Object.assign(document.createElement('label'), { textContent: '초 ' });
    sec.prepend(time);
    el.append(head, curve, sec, ease);
    return el;
  });
  const bar = Object.assign(document.createElement('div'), { className: 'segs' });
  bar.append(...segs);
  const title = Object.assign(document.createElement('strong'), { textContent: `트윈 · ${t.title} · 모두 ${total.toFixed(2)}초` });
  const undo = Object.assign(document.createElement('button'), { textContent: '처음 값으로' });
  undo.addEventListener('click', () => {
    for (const s of t.segs) { if (s.shown) continue; if (!t.panel) setTweak(s.time, baseTweak(s.time)); setTweak(s.ease, baseTweak(s.ease)); for (const id of s.rest ?? []) setTweak(id, baseTweak(id)); }
    if (t.panel) { const type = lab.who[0]; for (const [, k] of FOE_PHASES) if (FOES[type][k]) setTweak(`foe.${type}.${k}.0`, shelfOf(type).base[k][0], true); }
    for (const [, id] of t.nums ?? []) setTweak(id, baseTweak(id));
    labPick(lab.i, lab.play);
  });
  const top = Object.assign(document.createElement('div'), { className: 'row' });
  const every = Object.assign(document.createElement('select'), { title: '모든 구간의 곡선을 한꺼번에 바꿉니다' });
  every.append(Object.assign(document.createElement('option'), { value: '', textContent: '모든 구간 곡선…' }), ...Object.keys(Ease).map(k => Object.assign(document.createElement('option'), { value: k, textContent: `모두 ${k}` })));
  every.addEventListener('change', () => { if (!every.value) return; for (const s of t.segs) if (!s.shown) setTweak(s.ease, every.value); labPick(lab.i, lab.play); });
  top.append(title, ...(t.fixed ? [] : [every]), ...(t.fixed ? [Object.assign(document.createElement('span'), { textContent: '보기만 합니다. 고치려면 원래 속도의 것을 고르세요' })] : [undo]));
  const nums = Object.assign(document.createElement('div'), { className: 'row nums' });
  nums.append(...(t.nums ?? []).map(([label, id, step]) => field(label, id, step)));
  box.replaceChildren(top, bar, ...(t.nums ? [nums] : []));
}
