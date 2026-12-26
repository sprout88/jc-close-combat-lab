// 메뉴: 밸런스 조절, 튜토리얼, 연습장, 교전 테스트, 무한 전투, 동작 조절

/* 밸런스 조절은 무기와 내 몸과 적을 마음대로 고치는 방입니다. 무적과 내구도 무한, 확대는 여기서만 통합니다(빠르기는 어디서나)(cheating, applyView).
   교전 테스트는 적의 조합이 정해진 방(ROOMS)을 골라 모두 해치우는 것이고, 방마다 가장 빠른 기록이 남습니다.
   무한 전투는 한 웨이브를 다 해치우면 더 센 웨이브가 화면 밖에서 걸어 들어옵니다. 어디까지 갔는지가 기록입니다.
   밸런스 조절에서 고친 내 몸과 적의 값은 나머지 둘에도 그대로 쓰입니다. 튜토리얼은 tutorial.js에, 동작 조절는 motion.js에 있습니다. */
/* 개발자 모드: 화면 맨 아래에서 켜고 끕니다. 끄면 밸런스 조절과 동작 조절가 메뉴에서 사라지고, 거기 있었으면 교전 테스트로 갑니다. 반격 판정 보기(V)도 함께 꺼집니다. 고쳐 둔 값은 그대로 쓰입니다.
   처음 온 사람에게는 꺼져 있고, 전에 쓰던 사람에게는 켜져 있습니다. */
const DEV_KEY = 'jc-close-combat-lab.dev', DEV_MODES = ['lab', 'motion', 'study'];
const MODE_KEY = 'jc-close-combat-lab.mode', ROOMS_KEY = 'jc-close-combat-lab.rooms', BEST_KEY = 'jc-close-combat-lab.best';
// id는 기록이 저장된 이름이니 바꾸지 않습니다. tool은 들고 시작하는 무기이고, 없으면 맨손입니다
const ROOMS = [
  { id: 'two', name: '맨주먹 둘', foes: { fist: 2 } },
  { id: 'gang', name: '골목 패거리', foes: { fist: 4 } },
  { id: 'stabber', name: '단검잡이', foes: { knife: 1, fist: 2 } },
  { id: 'clubs', name: '몽둥이 형제', foes: { bat: 2, fist: 1 } },
  { id: 'gunman', name: '총 든 하나', foes: { gun: 1, fist: 2 } },
  { id: 'knives', name: '단검 넷', foes: { knife: 4 } },
  { id: 'lone', name: '혼자 든 일본도', tool: 'katana', foes: { fist: 4, bat: 2 } },
  { id: 'swordsman', name: '검객', foes: { katana: 1, knife: 2 } },
  { id: 'three', name: '세 발', tool: 'pistol', foes: { gun: 3 } },
  { id: 'dojo', name: '도장 깨기', foes: { katana: 3 } },
  { id: 'mixed', name: '한 명씩 다', foes: { fist: 1, knife: 1, bat: 1, katana: 1, gun: 1 } },
  { id: 'last', name: '마지막 방', foes: { fist: 2, knife: 2, bat: 2, katana: 2, gun: 2 } },
];
/* 웨이브: 쓸 수 있는 점수(start + 웨이브 × more)를 적의 값(cost)만큼 써서 무작위로 고릅니다. from은 처음 나오는 웨이브 */
const WAVE_FOES = { fist: { cost: 1, from: 1 }, knife: { cost: 2, from: 2 }, bat: { cost: 2, from: 3 }, gun: { cost: 3, from: 4 }, katana: { cost: 3, from: 5 } };
const WAVES = { start: 1, more: 1.4, most: 9, heal: 2, gap: 2.2, first: 0.5, harder: 5, extra: 2 };   // most는 한 번에 나오는 가장 많은 수, heal은 한 웨이브를 넘길 때 돌아오는 체력, gap은 웨이브 사이의 틈(초), harder 웨이브마다 동시에 덤비는 수가 하나씩 늘고 extra까지 늡니다
const recorded = key => { try { return JSON.parse(recall(key)) ?? {}; } catch { return {}; } };
const records = { rooms: recorded(ROOMS_KEY), best: recorded(BEST_KEY) };
const alive = () => fight.foes.filter(f => !f.dead).length;
const clock = t => t < 60 ? `${(Math.floor(t * 10) / 10).toFixed(1)}초` : `${Math.floor(t / 60)}분 ${(Math.floor(t % 60 * 10) / 10).toFixed(1).padStart(4, '0')}초`;
const crowd = foes => Object.entries(foes).filter(([, n]) => n).map(([type, n]) => `${FOES[type].name} ${n}`).join(' · ');
const lineupNow = () => play.mode === 'lab' ? LINEUP : play.mode === 'rooms' ? ROOMS[play.room].foes : play.mode === 'tutorial' ? lessonNow().foes ?? {} : {};
const startTool = () => play.mode === 'lab' ? play.picked : play.mode === 'rooms' ? ROOMS[play.room].tool ?? null : play.mode === 'tutorial' ? lessonNow().tool ?? null : null;
const rushNow = () => play.mode === 'tutorial' && !lessonNow().real ? (lessonNow().calm ? 0 : 1) : RULES.rush + (play.mode === 'endless' ? Math.min(WAVES.extra, Math.floor(play.wave / WAVES.harder)) : 0);

/* ───────── 진행 ───────── */
function pickWave(n) {
  const kinds = Object.keys(WAVE_FOES).filter(type => WAVE_FOES[type].from <= n), foes = {};
  let points = Math.round(WAVES.start + n * WAVES.more);
  for (let left = Math.min(WAVES.most, 2 + Math.floor(n * 0.7)); left > 0 && points > 0; left--) {
    const can = kinds.filter(type => WAVE_FOES[type].cost <= points), draw = () => can[Math.floor(Math.random() * can.length)];
    let type = draw();
    if (points / left >= 2) { const other = draw(); if (WAVE_FOES[other].cost > WAVE_FOES[type].cost) type = other; }   // 점수가 넉넉하면 센 쪽을 고릅니다
    foes[type] = (foes[type] ?? 0) + 1;
    points -= WAVE_FOES[type].cost;
  }
  return foes;
}
function sendFoe(type) {                      // 화면 바로 밖, 내게서 가까운 자리에서 걸어 들어옵니다
  placeFoe(type);
  const foe = fight.foes.at(-1), others = fight.foes.slice(0, -1), { me } = fight, edge = WALL + 34;
  let at = null, best = Infinity;
  for (let i = 0; i < 120; i++) {
    const p = vec(mix(edge, HALL.w - edge, Math.random()), mix(edge, HALL.h - edge, Math.random()));
    const score = dist(p, me) + (onScreen(p, -40) ? 3000 - 2 * dist(p, me) : 0) + (others.some(o => dist(o, p) < 90) ? 1500 : 0) + Math.random() * 500;   // 방이 다 보이면 가장 먼 자리입니다
    if (score < best) { best = score; at = p; }
  }
  Object.assign(foe, at, { angle: aimAt(at, me), level: 0 });
}
/* 웨이브를 넘기면 바닥의 무기와 시체가 옅어지다가(from부터) 사라집니다(till). 다음 적이 주워 쓰지 못합니다. 쥔 무기는 그대로이고, 옅어지는 동안에는 아직 주울 수 있습니다 */
const TIDY = { from: 0.7, till: 1.9 };
const tidying = () => play.mode === 'endless' && !lab.on && !fight.lost && play.wave > 0 && play.calm > 0 && play.calm < TIDY.till;
const litterAlpha = () => tidying() ? 1 - span(play.calm, TIDY.from, TIDY.till) : 1;   // 바닥의 무기와 시체를 그리는 진하기
function tidy() {
  fight.bodies = fight.bodies.filter(o => o === fight.me.grab);
  fight.knives = [];
}
function nextWave() {
  play.wave++;
  play.foes = pickWave(play.wave);
  play.calm = 0;
  play.banner = 2;
  for (const [type, n] of Object.entries(play.foes)) for (let i = 0; i < n; i++) { sendFoe(type); play.sent++; }
}
/* 연습장: 황토색 더미들이 내 둘레에 서 있고, 바닥에는 무기마다 하나씩 놓여 있습니다. 더미는 제자리에서 가끔 천천히 헛주먹을 내질러, 비켜서면 팔이 파래집니다.
   맞아도 내 체력은 줄지 않습니다. 쓰러진 더미는 PRACTICE.back 뒤에 제자리에서 다시 일어납니다. 끝이 없고 기록도 없습니다. */
const PRACTICE = { n: 3, far: 190, back: 2, floor: ['dagger', 'katana', 'bat', 'pistol'] };   // 더미 수, 나에게서 떨어진 거리, 다시 일어나기까지의 시간, 바닥에 놓을 무기
function setPractice() {
  const { me } = fight;
  play.homes = Array.from({ length: PRACTICE.n }, (_, i) => { const at = polar(me, -TAU / 4 + i * TAU / PRACTICE.n, PRACTICE.far); fence(at); return at; });
  play.wait = play.homes.map(() => 0);
  play.homes.forEach((_, i) => placeDummy(i));
  PRACTICE.floor.forEach((tool, i) => {
    const at = polar(me, TAU / 4 + (i - (PRACTICE.floor.length - 1) / 2) * 0.55, 95);
    fence(at);
    layKnife({ ...at, angle: Math.random() * TAU, tool, rounds: FOES[TYPE_OF[tool]].ammo });
  });
}
function placeDummy(i) {
  const at = play.homes[i], { me } = fight;
  placeFoe('fist');
  const foe = fight.foes.at(-1), angle = aimAt(at, me);
  Object.assign(foe, { x: at.x, y: at.y, angle, def: DUMMY, dummy: true, home: i, hp: DUMMY.hp, full: DUMMY.hp, level: 0, lean: polar(vec(0, 0), angle, 10) });
}
function runPractice(dt) {                    // 쓰러진 더미를 제자리에 다시 세웁니다
  play.homes.forEach((_, i) => {
    if (fight.foes.some(f => f.home === i)) { play.wait[i] = 0; return; }
    if ((play.wait[i] += dt) >= PRACTICE.back) { play.wait[i] = 0; placeDummy(i); sound.ready(); }
  });
}
function runMode(dt) {
  if (lab.on) return;
  if (play.mode === 'lab') { takeTool(); return; }
  if (play.mode === 'practice') { if (!fight.lost) runPractice(dt); return; }
  play.banner = Math.max(0, play.banner - dt);
  if (fight.lost) { if (!play.over) finish(false); return; }
  if (play.over) return;
  if (play.mode === 'tutorial') { runLesson(dt); return; }
  play.time += dt;
  if (alive()) { play.calm = 0; return; }
  const { me } = fight;
  if (!play.calm && play.wave) { me.hp = Math.min(me.full, me.hp + WAVES.heal); sound.ready(); }   // 웨이브를 넘긴 순간
  const littered = tidying();
  play.calm += dt;
  if (littered && !tidying()) tidy();
  if (play.mode === 'rooms') { if (play.calm > 0.6) finish(true); }
  else if (play.calm > (play.wave ? WAVES.gap : WAVES.first)) nextWave();
}
function finish(won) {                        // 방을 비웠거나 쓰러졌습니다
  Object.assign(play, { over: true, won, record: false });
  if (play.mode === 'endless') {
    const kills = play.sent - alive(), { wave = 0, kills: most = 0 } = records.best;
    if (play.wave > wave || play.wave === wave && kills > most) { records.best = { wave: play.wave, kills }; play.record = true; remember(BEST_KEY, JSON.stringify(records.best)); }
    return;
  }
  if (!won || play.mode === 'tutorial') return;
  const { id } = ROOMS[play.room], time = play.time - play.calm, was = records.rooms[id];   // 마지막 적이 쓰러진 때까지
  play.time = time;
  if (!was || time < was.time) { records.rooms[id] = { time, hurt: fight.hurt }; play.record = true; remember(ROOMS_KEY, JSON.stringify(records.rooms)); }
  sound.ready();
  showRooms();
}
function pickRoom(i) {
  play.room = i;
  callFoes();
  showRooms();
}
const lastRoom = () => play.room >= ROOMS.length - 1;
function goOn() {                             // 스페이스: 비운 방에서는 다음 방으로, 쓰러졌으면 다시
  if (play.mode === 'lab' || !play.over) return false;
  if (play.won && play.mode === 'tutorial') { setMode('rooms'); return true; }
  play.won && !lastRoom() ? pickRoom(play.room + 1) : callFoes();
  return true;
}

function again() {                            // R과 '다시 하기': 지금 판을 처음부터. 튜토리얼을 마쳤으면 첫 단계부터입니다
  if (play.mode === 'tutorial' && play.won) play.lesson = 0;
  callFoes();
}

/* ───────── 화면 ───────── */
function setDev(on) {
  play.dev = on;
  remember(DEV_KEY, on ? '1' : '0');
  for (const box of document.querySelectorAll('.dev input')) box.checked = on;
  for (const b of $('modes').children) b.hidden = !on && DEV_MODES.includes(b.dataset.mode);
}
for (const box of document.querySelectorAll('.dev input')) box.addEventListener('change', () => {
  box.blur();                                 // 스페이스는 게임의 것입니다
  setDev(box.checked);
  if (!play.dev && DEV_MODES.includes(play.mode)) setMode('rooms');
});
function setMode(mode) {
  if (!play.dev && DEV_MODES.includes(mode)) mode = 'rooms';
  if (lab.on) setLab(false);
  Object.assign(play, { mode, fresh: true });
  fight.tuning = false;
  remember(MODE_KEY, mode);
  applyView();
  release();
  if (mode === 'motion' || mode === 'study') { setLab(true, mode === 'study' ? 'test' : 'game'); return; }   // 동작 조절은 게임에 있는 동작을, 동작 실험실은 견주어 보는 시험 동작을 봅니다
  showSides();
  showRooms();
  resize();
  callFoes();
}
function showSides() {                        // 놀이에 맞는 양옆의 칸과 단추만 보입니다
  const tuning = play.mode === 'lab';
  $('mine').hidden = $('panel').hidden = !(tuning && panelOpen);
  $('rooms').hidden = play.mode !== 'rooms';
  $('lessons').hidden = play.mode !== 'tutorial';
  document.querySelector('[data-act=panel]').hidden = $('zoom').hidden = !tuning;
  $('tools').hidden = play.mode === 'motion' || play.mode === 'study';   // 빠르기는 어느 놀이에서나 고칩니다. 동작 조절에는 따로 빠르기가 있습니다
  for (const b of $('modes').children) b.ariaPressed = String(b.dataset.mode === play.mode);
}
function showRooms() {
  [...$('roomList').children].forEach((b, i) => {
    const best = records.rooms[ROOMS[i].id];
    b.ariaPressed = String(i === play.room);
    b.classList.toggle('done', !!best);
    put(b.querySelector('.best'), best ? clock(best.time) : '');
  });
  put($('roomDone'), `${ROOMS.filter(r => records.rooms[r.id]).length} / ${ROOMS.length}`);
}
const TOOL_NAME = { dagger: '단검', katana: '일본도', bat: '몽둥이', pistol: '권총' };
$('roomList').replaceChildren(...ROOMS.map(({ name, foes, tool }, i) => {
  const b = document.createElement('button');
  for (const [cls, text] of [['no', i + 1], ['name', name], ['best', ''], ['who', crowd(foes) + (tool ? ` / ${TOOL_NAME[tool]} 들고 시작` : '')]]) b.append(Object.assign(document.createElement('span'), { className: cls, textContent: text }));
  b.addEventListener('click', () => pickRoom(i));
  return b;
}));
for (const b of $('modes').children) b.addEventListener('click', () => { if (b.dataset.mode !== play.mode) setMode(b.dataset.mode); });
function cardNow() {                          // 끝났을 때 보여 줄 것: [제목, 설명, 앞 단추, 뒤 단추]
  if (play.mode === 'lab' || !play.over || !play.won && fight.wait < 0.7) return null;
  const hits = `맞은 횟수 ${fight.hurt}`;
  if (play.mode === 'endless') return [`웨이브 ${play.wave}에서 쓰러졌습니다`, `해치운 적 ${play.sent - alive()}명 · ${clock(play.time)} · ${play.record ? '새 기록!' : `최고 웨이브 ${records.best.wave}`}`, '', '다시 하기'];
  if (play.won && play.mode === 'tutorial') return ['다 배웠습니다', '이제 교전 테스트에서 방을 하나씩 비워 보세요', '교전 테스트로', '처음부터'];
  if (!play.won) return ['쓰러졌습니다', `남은 적 ${alive()}명`, '', '다시 하기'];
  return [lastRoom() ? '마지막 방을 비웠습니다' : '방을 비웠습니다', `${clock(play.time)} · ${hits}${play.record ? ' · 새 기록!' : ` · 최고 ${clock(records.rooms[ROOMS[play.room].id].time)}`}`, lastRoom() ? '' : '다음 방', '다시 하기'];
}
function showMode() {                         // 매 화면마다: 결과 창, 방을 비우는 시간, 웨이브 알림, 상태 띠의 방과 웨이브
  const card = cardNow(), { mode } = play;
  $('card').hidden = !card;
  if (card) {
    const [title, text, next, again] = card;
    put($('cardTitle'), title);
    put($('cardText'), text);
    $('cardNext').hidden = !next;
    put($('cardNext'), `${next} (Space)`);
    put($('cardAgain'), `${again} (${next ? 'R' : 'Space'})`);
  }
  showLesson();
  $('goal').parentElement.hidden = mode === 'lab' || mode === 'tutorial';
  put($('goal').previousElementSibling, mode === 'rooms' ? '방' : '웨이브');
  put($('goal'), mode === 'rooms' ? `${play.room + 1}/${ROOMS.length}` : play.wave);
  $('timer').hidden = mode !== 'rooms';
  if (mode === 'rooms') {                     // 마지막 적이 쓰러지면 그때의 시간에서 멈춥니다
    const best = records.rooms[ROOMS[play.room].id];
    put($('timer').firstChild, clock(play.over ? play.time : play.time - play.calm));
    put($('timer').lastChild, best ? `최고 ${clock(best.time)}` : '');
  }
  const calling = mode === 'endless' && play.banner > 0 && !fight.lost;
  $('banner').classList.toggle('on', calling);
  if (calling) { put($('bannerTitle'), `웨이브 ${play.wave}`); put($('bannerText'), crowd(play.foes)); }
}
