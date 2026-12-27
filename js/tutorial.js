// 튜토리얼: 실제 싸움에서 동작을 하나씩 해 봅니다

/* 단계마다 정해진 적이 나오고, 목표(goals)를 모두 해내면 다음 단계로 넘어갑니다. 먼저 움직이거나 때려야 시작되므로, 그동안 설명을 읽습니다.
   목표의 is는 지금 그 일이 일어나고 있는지이고, 아니었다가 그렇게 될 때마다 한 번으로 셉니다. 손에 익도록 TRIES번씩 하고, need가 있으면 그만큼입니다.
   calm이면 적이 공격하지 않고, 아니면 덤빌 수 있는 적이 모두 덤빕니다. real(마지막 단계)이 아니면 맞아도 체력이 줄지 않습니다.
   쓰러지거나 무기를 뺏겨 모자란 적은 곧 다시 나와서, 이어서 해 볼 수 있습니다(refill). tool은 들고 시작하는 무기이고, 부러지거나 놓치면 새것을 쥐여 줍니다(rearm). */
const TRIES = 10;
const mine = () => fight.me, pinning = () => !!mine().pin;
const missed = () => fight.foes.some(f => f.after && !f.after.struck), allDown = () => !alive(), flowing = kind => mine().flow?.kind === kind;
const shooting = () => mine().shot?.t < 0.1, picking = tool => !!mine().blow?.body && (!tool || kindOf(mine().blow.body) === tool), hitWith = tool => play.struck && !!mine().swing && mine().tool === tool;
const goal = (key, label, is, need) => ({ key, label, is, need });
// id는 해낸 기록이 저장된 이름이니 바꾸지 않고, 내용이 바뀐 단계는 새 id를 씁니다. part는 목록에서 묶는 이름, floor는 바닥에 놓인 무기, fetch는 바닥에 쓸 무기가 있으면 새것을 주지 않고 줍게 하는 것, bare는 붙잡지 않은 동안 맨손으로 되돌리는 것
const LESSONS = [
  { id: 'walk', part: '기본', title: '움직이기', text: '몸은 언제나 마우스 쪽을 봅니다. 주황색이 나입니다.', goals: [goal('WASD', '걷기', () => play.walked > 450, 1)] },
  { id: 'punch', part: '기본', title: '때리기', text: '마우스 쪽 가까이에 적이 있으면 클릭할 때마다 잽과 크로스를 번갈아 내고, 바짝 붙으면 팔꿈치를 꽂습니다. 한 대마다 하나씩 깎습니다. 적이 멀면 허공에 세게 지릅니다. 머리의 검은 원이 남은 체력입니다.', foes: { fist: 1 }, calm: true, goals: [goal('클릭', '적 맞히기', () => play.struck)] },
  { id: 'dodge', part: '기본', title: '비켜서기', text: '바닥에 붉은 자리가 차오르면 곧 그리로 공격이 옵니다. 옆이나 뒤로 벗어나세요. 가까이서 빗나가게 하면 적의 팔이 잠깐 파래집니다. 맞아도 팔은 파래집니다.', foes: { fist: 1 }, goals: [goal('WASD', '공격이 빗나가게 하기', missed)] },

  { id: 'toss', part: '파란 팔', title: '붙잡고 업어치기', text: '파란 팔에 스페이스를 누르면 그 팔을 붙잡고, 한 번 더 누르면 업어 메칩니다. 한 번에 끝나지만, 메치는 동안 다른 적에게 맞을 수 있습니다.', foes: { fist: 2 }, goals: [goal('스페이스 두 번', '파란 팔을 붙잡아 업어치기', () => !!mine().grab)] },
  { id: 'smash', part: '파란 팔', title: '팔 못 쓰게 하기', text: '파란 팔에 Q를 누르면 그 팔을 못 쓰게 만듭니다. 맨손은 팔꿈치를 꺾어 하나 깎고, 몽둥이와 총은 손목을 내리치고, 단검과 일본도는 손목을 벱니다. 다친 팔은 영영 못 쓰고, 두 팔을 다 다친 적은 그 자리에 서서 아무것도 못 합니다. 쥐고 있던 무기는 내 뒤로 튕겨 나갑니다.', foes: { fist: 2 }, goals: [goal('Q', '팔꿈치 꺾기', () => flowing('crack'))] },
  { id: 'pin', part: '파란 팔', title: '붙잡은 채 싸우기', text: '팔을 붙잡은 채로 걸으면 적이 질질 끌려오고, 나는 느려집니다. 클릭하면 보던 쪽을 때리고, Q를 누르면 붙잡은 팔을 꺾고 놓아줍니다. 붙잡은 적은 다른 적의 주먹을 대신 맞아 주지만, 내가 맞으면 놓칩니다.', foes: { fist: 3 },
    goals: [goal('스페이스', '팔 붙잡기', pinning), goal('클릭', '붙잡은 채 때리기', () => play.struck && pinning()), goal('Q', '붙잡은 팔 꺾기', () => pinning() && flowing('crack'))] },

  { id: 'pick', part: '무기', title: '줍고 던지기', text: '바닥의 무기가 파래지면 F로 줍습니다. 무기를 쥐고 있으면 바꿔 들고, 주울 것이 없으면 내려놓습니다. E를 누르면 마우스 쪽으로 던집니다. 쓰러진 적에게 꽂힌 단검과 일본도도 F로 뽑습니다.', foes: { fist: 2 }, calm: true, floor: ['dagger', 'katana', 'bat', 'dagger'],
    goals: [goal('F', '무기 줍기', () => picking()), goal('E', '던져 맞히기', () => play.struck && play.flying)] },
  { id: 'steal', part: '무기', title: '무기 뺏기', text: '무기를 든 적의 파란 팔에 F를 누르면 그 무기를 뺏습니다. 뺏긴 적은 잠깐 허탈해하다가 맨주먹으로 다시 덤빕니다. 단검을 쥐면 클릭이 곧은 찌르기가 되어 한 번에 둘을 깎습니다.', foes: { knife: 2 },
    goals: [goal('F', '단검 뺏기', () => flowing('snatch')), goal('클릭', '단검으로 맞히기', () => play.struck && mine().tool === 'dagger')] },
  { id: 'bat', part: '무기', title: '몽둥이', text: '적의 몽둥이는 넓으니 뒤로 물러나거나 안쪽으로 파고들어 피하세요. 내가 쥐면 한 번에 여럿을 맞혀 둘씩 깎습니다. 맞힐 때마다 닳아서, 마우스 둘레의 고리가 다 비면 부러집니다.', tool: 'bat', foes: { bat: 2 },
    goals: [goal('WASD', '휘두르기 피하기', missed), goal('클릭', '휘둘러 맞히기', () => hitWith('bat'))] },
  { id: 'katana', part: '무기', title: '일본도', text: '적의 일본도는 멀리서 곧게 내려칩니다. 좁으니 옆으로 비키고, 바짝 붙어도 맞지 않습니다. 내가 쥐면 단검보다 멀리 닿고, 한 번에 한 명만 베어 둘을 깎습니다. 몽둥이처럼 닳고, 부러지면 짧은 날로 계속 싸웁니다.', tool: 'katana', foes: { katana: 2 },
    goals: [goal('WASD', '내려치기 피하기', missed), goal('클릭', '내려쳐 베기', () => hitWith('katana'))] },
  { id: 'swap', part: '무기', title: '바꿔치기', text: '무기를 쥔 채 무기 든 적의 파란 팔에 F를 누르면, 쥔 것을 버리고 적의 무기를 뺏어 듭니다. 닳은 무기를 새것으로 바꿀 때 좋습니다.', tool: 'bat', foes: { knife: 1, bat: 1, katana: 1 }, goals: [goal('F', '쥔 무기를 버리고 뺏기', () => flowing('snatch') && !!play.held)] },
  { id: 'pinswap', part: '무기', title: '붙잡은 채 맞바꾸기', text: '스페이스로 팔을 붙잡은 채 F를 누르면, 그 손의 무기와 내 손의 것을 맞바꿉니다. 맨손이면 그 무기를 뺏어 쥡니다. 붙잡은 채로 그 무기를 쓰세요.', foes: { knife: 2 }, bare: true,
    goals: [goal('F', '붙잡은 손의 무기 뺏기', () => !!mine().pin?.trade?.done), goal('클릭', '붙잡은 채 뺏은 무기로 맞히기', () => play.struck && pinning() && !!mine().tool)] },

  { id: 'gun', part: '총', title: '총 뺏기', text: '총구가 따라오다가 멈추면 곧 쏩니다. 멈춘 순간 옆으로 벗어나세요. 총 든 적은 늘 팔을 뻗어 겨누고 있어서, 가까이 붙으면 총 쥔 팔이 청록색이 됩니다. 쏘는 순간 말고는 재장전할 때도 언제든 그 팔에 F를 누르면 총을 뺏습니다.', foes: { gun: 1 },
    goals: [goal('WASD', '총알 피하기', missed), goal('F', '총 뺏기', () => flowing('snatch')), goal('클릭', '쏘기', shooting)] },
  { id: 'disarm', part: '총', title: '던져서 총 떨구기', text: '멀리 있는 총 든 적에게는 E로 무기를 던지세요. 맞으면 총을 놓치고, 그 총이 내 쪽으로 튀어 옵니다. 적이 줍기 전에 F로 주워 쏘세요.', tool: 'bat', foes: { gun: 1 }, fetch: true,
    goals: [goal('E', '던져서 총 떨구기', () => fight.knives.some(o => o.hop && o.tool === 'pistol')), goal('F', '떨어진 총 줍기', () => picking('pistol')), goal('클릭', '쏘기', shooting)] },
  { id: 'rifle', part: '총', title: '소총', text: '소총 든 적은 더 멀리서 겨누다가, 줄이 굳으면 세 발을 잇달아 쏩니다. 줄에서 비켜서 다가가 그 팔에 F를 누르면 비틀어 뺏습니다. 뺏은 소총은 클릭을 누르고 있는 동안 이어 쏘고, 다 쏘면 빈 탄창을 털어 버립니다.', foes: { rifle: 1 },
    goals: [goal('WASD', '총알 피하기', missed), goal('F', '소총 뺏기', () => flowing('wrest')), goal('클릭', '쏘기', shooting)] },
  { id: 'pincover', part: '총', title: '사람 방패', text: '붙잡은 적은 내 앞을 막아 줍니다. 총알과 주먹은 그 적이 대신 맞고 거기서 막히지만, 칼과 몽둥이와 일본도는 그 적을 지나 나에게도 닿습니다. 총을 쥔 채 팔을 붙잡아 총 든 적 쪽으로 세우고, 그 뒤에서 쏘세요.', tool: 'pistol', foes: { fist: 1, gun: 2 },
    goals: [goal('스페이스', '팔 붙잡기', pinning), goal('', '붙잡은 적이 총알 막기', () => play.covered, 3), goal('클릭', '붙잡은 채 쏘기', () => pinning() && shooting())] },

  { id: 'fight', part: '실전', title: '맨손 셋', text: '이제 맞으면 체력이 줄고, 모두 덤빕니다. 배운 것을 섞어 모두 쓰러뜨리세요.', foes: { fist: 3 }, real: true, goals: [goal('', '모두 쓰러뜨리기', allDown, 1)] },
  { id: 'brawl', part: '실전', title: '무기 든 넷', text: '무기를 뺏거나 주워서 싸우세요. 총 든 적부터 처리하는 것이 좋습니다.', foes: { fist: 1, knife: 1, bat: 1, gun: 1 }, real: true, goals: [goal('', '모두 쓰러뜨리기', allDown, 1)] },
];
const LESSONS_KEY = 'jc-close-combat-lab.lessons', learned = recorded(LESSONS_KEY);
play.lesson = Math.max(0, LESSONS.findIndex(({ id }) => !learned[id]));   // 아직 하지 않은 첫 단계부터입니다
const LESSON = { rest: 1.8, again: 1, idle: 1 };   // 다 해내고 다음 단계까지, 모자란 적이 다시 나오기까지의 시간, 무기를 뺏기고 남아 있을 수 있는 적의 수
const lessonNow = () => LESSONS[play.lesson];
const tried = i => play.marks[i]?.n ?? 0, met = ({ need = TRIES }, i) => tried(i) >= need;
function runLesson(dt) {
  const { id, goals, foes, tool, floor, bare, real } = lessonNow(), { me } = fight;
  if (play.done) {                            // 하던 동작이 끝나면 넘어갑니다
    play.done += dt;
    if (play.done > LESSON.rest && !holding()) play.lesson < LESSONS.length - 1 ? pickLesson(play.lesson + 1) : finish(true);
    return;
  }
  play.walked += Math.hypot(me.moved.x, me.moved.y) * dt;
  const cover = play.cover;                   // 조금 전에 붙잡고 있던 적이, 내가 때리지 않았는데 깎였으면 다른 적의 공격을 대신 맞은 것입니다
  play.covered = !!cover && cover.hp < (cover.noted ?? cover.full) && !me.art && !me.shot && !acting() && !holding();
  play.cover = me.pin?.foe ?? null;
  play.struck = fight.foes.some(f => f.hp < (f.noted ?? f.full)) || play.seen.some(f => !fight.foes.includes(f));   // 방금 누가 맞았거나 쓰러졌는지
  for (const f of fight.foes) f.noted = f.hp;
  play.seen = [...fight.foes];
  // held와 flying은 조금 전에 쥐고 있던 무기와, 던진 무기가 날고 있었는지
  goals.forEach((aim, i) => {
    const mark = play.marks[i] ??= { n: 0, was: false }, now = aim.is();
    if (now && !mark.was && !met(aim, i)) { mark.n++; if (met(aim, i)) sound.ready(); }
    mark.was = now;
  });
  Object.assign(play, { held: me.tool, flying: fight.shots.length > 0 });
  if (goals.every(met)) {
    play.done = dt;
    learned[id] = 1;
    remember(LESSONS_KEY, JSON.stringify(learned));
    return;
  }
  if (foes && !real) refill(foes, dt);
  if (tool || floor) rearm(tool, dt);
  if (bare && me.tool && !me.pin && !acting() && !holding()) { putDown(); Object.assign(me, { tool: null, shot: null, raise: null }); }   // 맨손으로 붙잡는 것부터 다시 합니다
}
const usable = o => o.rounds === undefined || o.rounds > 0;
function rearm(tool, dt) {                    // 쓸 무기가 없으면 새것을 줍니다
  const { me } = fight, { floor, fetch } = lessonNow(), empty = !me.tool || counted(me.tool) && me.rounds <= 0;
  play.bare = empty && !((floor || fetch) && (fight.shots.length || looseArms().some(usable))) ? play.bare + dt : 0;
  if (play.bare < LESSON.again || holding() || me.pin || acting()) return;
  play.bare = 0;
  if (floor) { layFloor(); return; }
  me.tool = null;
  play.want = { tool };
  takeTool();
}
function layFloor() {                         // 바닥에 놓인 무기로 시작하는 단계. 내 둘레에 고르게 놓습니다
  const { floor } = lessonNow();
  floor?.forEach((tool, i) => {
    const at = polar(fight.me, (i + 0.5) * TAU / floor.length, 125);
    fence(at);
    layKnife({ ...at, angle: Math.random() * TAU, tool, rounds: FOES[TYPE_OF[tool]].ammo });
  });
}
function refill(foes, dt) {                   // 단계에 필요한 적이 모자라면 채웁니다. 무기를 뺏겨 할 일이 없는 적은 하나만 남깁니다
  const count = type => fight.foes.filter(f => f.type === type && !f.dead).length, short = Object.entries(foes).filter(([type, n]) => count(type) < n);
  play.calm = short.length ? play.calm + dt : 0;
  if (play.calm < LESSON.again || holding()) return;
  play.calm = 0;
  const idle = fight.foes.filter(f => !(f.type in foes) && !f.caught && !f.fly && !f.down).slice(0, -LESSON.idle);
  fight.foes = fight.foes.filter(f => !idle.includes(f));
  for (const [type, n] of short) for (let i = count(type); i < n; i++) placeFoe(type);
  play.seen = [...fight.foes];
}
function pickLesson(i) {
  play.lesson = clamp(i, 0, LESSONS.length - 1);
  callFoes();
}

/* ───────── 화면 ───────── */
let lessonShown = null, listShown = null;
function showLesson() {                       // 위쪽의 설명과 목표
  const on = play.mode === 'tutorial' && !play.over;
  $('lesson').hidden = !on;
  if (!on) return;
  const { title, text, goals } = lessonNow();
  const state = `${play.lesson} ${Object.keys(learned).length}`;
  if (listShown !== state) { listShown = state; showLessons(); }
  if (lessonShown !== play.lesson) {
    lessonShown = play.lesson;
    put($('lessonNo'), `${play.lesson + 1} / ${LESSONS.length}`);
    put($('lessonTitle'), title);
    put($('lessonText'), text);
    $('lessonGoals').replaceChildren(...goals.map(({ key, label }) => {
      const row = document.createElement('li'), cap = document.createElement('kbd');
      Object.assign(cap, { textContent: key, hidden: !key });
      row.append(cap, Object.assign(document.createElement('span'), { textContent: label }), document.createElement('b'));
      return row;
    }));
    $('lessonBack').disabled = !play.lesson;
  }
  goals.forEach((aim, i) => {
    const row = $('lessonGoals').children[i], done = met(aim, i);
    row.classList.toggle('done', done);
    put(row.lastChild, done ? '✓' : aim.need === 1 ? '' : `${tried(i)}/${aim.need ?? TRIES}`);
  });
}
function showLessons() {                      // 오른쪽의 단계 목록
  for (const b of $('lessonList').querySelectorAll('button')) {
    const i = +b.dataset.i, on = String(i === play.lesson);
    if (b.ariaPressed !== on) { b.ariaPressed = on; if (i === play.lesson) b.scrollIntoView({ block: 'nearest' }); }
    put(b.lastChild, learned[LESSONS[i].id] ? '✓' : '');
  }
}
$('lessonList').replaceChildren(...LESSONS.flatMap(({ part, title }, i) => {
  const b = document.createElement('button');
  b.dataset.i = i;
  for (const [cls, text] of [['no', i + 1], ['name', title], ['best', '']]) b.append(Object.assign(document.createElement('span'), { className: cls, textContent: text }));
  b.addEventListener('click', () => pickLesson(i));
  return part === LESSONS[i - 1]?.part ? [b] : [Object.assign(document.createElement('h2'), { textContent: part }), b];
}));
$('lessonBack').addEventListener('click', () => pickLesson(play.lesson - 1));
$('lessonSkip').addEventListener('click', () => play.lesson < LESSONS.length - 1 ? pickLesson(play.lesson + 1) : finish(true));
