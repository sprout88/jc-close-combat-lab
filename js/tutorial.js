// 튜토리얼: 실제 싸움에서 동작을 하나씩 해 봅니다

/* 단계마다 정해진 적이 나오고, 목표(goals)를 모두 해내면 다음 단계로 넘어갑니다. 먼저 움직이거나 때려야 시작되므로, 그동안 설명을 읽습니다.
   목표의 is는 지금 그 일이 일어나고 있는지이고, 아니었다가 그렇게 될 때마다 한 번으로 셉니다. 손에 익도록 TRIES번씩 하고, need가 있으면 그만큼입니다.
   calm이면 적이 공격하지 않고, 아니면 한 명씩만 덤빕니다. real(마지막 단계)이 아니면 맞아도 체력이 줄지 않습니다.
   쓰러지거나 무기를 뺏겨 모자란 적은 곧 다시 나와서, 이어서 해 볼 수 있습니다(refill). tool은 들고 시작하는 무기이고, 부러지거나 놓치면 새것을 쥐여 줍니다(rearm). */
const TRIES = 10;
const locked = () => !!fight.me.shield?.lock, hugging = () => !!fight.me.shield && !fight.me.shield.lock && fight.me.shield.t > SHIELD.pull;
const missed = () => fight.foes.some(f => f.after && !f.after.struck), allDown = () => !alive(), flowing = kind => fight.me.flow?.kind === kind;
const LESSONS = [
  { title: '움직이기', text: '몸은 언제나 마우스 쪽을 봅니다. 주황색이 나입니다.', goals: [{ key: 'WASD', label: '걷기', need: 1, is: () => play.walked > 450 }] },
  { title: '때리기', text: '마우스 쪽으로 주먹을 뻗습니다. 적의 머리에 닿아야 맞습니다. 머리의 검은 원이 남은 체력입니다.', foes: { fist: 1 }, calm: true,
    goals: [{ key: '클릭', label: '적 맞히기', is: () => play.struck }] },
  { title: '비켜서기', text: '바닥에 붉은 자리가 차오르면 곧 그리로 공격이 옵니다. 옆이나 뒤로 벗어나세요. 가까이서 빗나가게 하면 적의 팔이 잠깐 파래집니다.', foes: { fist: 1 },
    goals: [{ key: 'WASD', label: '공격이 빗나가게 하기', is: missed }] },
  { title: '반격', text: '팔이 파랄 때가 기회입니다. 파란 팔이 닿는 거리에 있을 때 클릭하면, 밀어내며 쳐서 넘어뜨립니다.', foes: { fist: 2 },
    goals: [{ key: '클릭', label: '파란 팔에 반격하기', is: () => flowing('brush') }] },
  { title: '업어치기', text: '파란 팔에 F를 누르면 맨손인 적을 업어 메칩니다. 한 번에 끝나지만, 메치는 동안 다른 적에게 맞을 수 있습니다.', foes: { fist: 2 },
    goals: [{ key: 'F', label: '파란 팔을 잡아 업어치기', is: () => !!fight.me.grab }] },
  { title: '팔 꺾기', text: '파란 팔에 Q를 누르면 팔을 꺾어 붙듭니다. 붙든 채로 Q를 한 번 더 누르면 끝냅니다.', foes: { fist: 2 },
    goals: [{ key: 'Q', label: '파란 팔 꺾기', is: locked }, { key: 'Q', label: '한 번 더 눌러 끝내기', is: () => locked() && fight.me.shield.snap >= 0 }] },
  { title: '인간 방패', text: '파란 팔에 E를 누르면 적을 끌어안아 앞에 세웁니다. 무기를 든 적은 그 앞에서 머뭇거립니다. 오래 붙들면 뿌리치니, E를 한 번 더 눌러 던지세요.', foes: { fist: 2 },
    goals: [{ key: 'E', label: '파란 팔의 적 붙잡기', is: hugging }, { key: 'E', label: '한 번 더 눌러 던지기', is: () => !!fight.me.shield?.spin }] },
  { title: '쫓아내기', text: '둘러싸이면 Q로 앞을 차세요. 팔이 파랗지 않아도 됩니다. 앞쪽의 적들이 하던 공격을 거두고 물러납니다.', foes: { fist: 3 },
    goals: [{ key: 'Q', label: '적들을 물러나게 하기', is: () => !!fight.me.kick && fight.foes.some(f => f.scared > 0) }] },
  { title: '무기 뺏기', text: '무기를 든 적의 파란 팔에 F를 누르면 그 무기를 뺏습니다. 바닥에 떨어진 무기도 F로 줍습니다. 칼을 쥐면 클릭이 긋기와 찌르기가 됩니다.', foes: { knife: 2 },
    goals: [{ key: 'F', label: '칼 뺏기', is: () => flowing('wrench') }, { key: '클릭', label: '칼로 맞히기', is: () => play.struck && fight.me.tool === 'dagger' }] },
  { title: '몽둥이', text: '넓게 휘두르니 뒤로 물러나거나 안쪽으로 파고들어 피하세요. 내가 쥐면 한 번에 여럿을 맞힙니다. 맞힐 때마다 닳아서, 마우스 둘레의 고리가 다 비면 부러집니다.', tool: 'bat', foes: { bat: 2 },
    goals: [{ key: 'WASD', label: '휘두르기 피하기', is: missed }, { key: '클릭', label: '휘둘러 맞히기', is: () => play.struck && !!fight.me.swing }, { key: '클릭', label: '파란 팔에 반격하기', is: () => flowing('kali') }] },
  { title: '일본도', text: '멀리서 곧게 내려칩니다. 좁으니 옆으로 비키고, 바짝 붙어도 맞지 않습니다. 내가 쥐면 한 번에 한 명을 베어 쓰러뜨립니다. 몽둥이처럼 닳습니다.', tool: 'katana', foes: { katana: 2 },
    goals: [{ key: 'WASD', label: '내려치기 피하기', is: missed }, { key: '클릭', label: '내려쳐 베기', is: () => play.struck && !!fight.me.swing }, { key: '클릭', label: '파란 팔의 손목 베기', is: () => fight.me.duel?.kind === 'kote' }] },
  { title: '권총', text: '총구가 따라오다가 멈추면 곧 쏩니다. 멈춘 순간 옆으로 벗어나세요. 쏜 뒤의 파란 팔에 F를 누르면 총을 뺏습니다.', foes: { gun: 1 },
    goals: [{ key: 'WASD', label: '총알 피하기', is: missed }, { key: 'F', label: '총 뺏기', is: () => flowing('snatch') }, { key: '클릭', label: '쏘기', is: () => fight.me.shot?.t < 0.1 }] },
  { title: '실전', text: '이제 맞으면 체력이 줄고, 둘씩 덤빕니다. 배운 것을 섞어 세 명을 모두 쓰러뜨리세요.', foes: { fist: 3 }, real: true,
    goals: [{ key: '', label: '모두 쓰러뜨리기', need: 1, is: allDown }] },
];
const LESSON = { rest: 1.8, again: 1, idle: 1 };   // 다 해내고 다음 단계까지, 모자란 적이 다시 나오기까지의 시간, 무기를 뺏기고 남아 있을 수 있는 적의 수
const lessonNow = () => LESSONS[play.lesson];
const tried = i => play.marks[i]?.n ?? 0, met = ({ need = TRIES }, i) => tried(i) >= need;
function runLesson(dt) {
  const { goals, foes, tool, real } = lessonNow(), { me } = fight;
  if (play.done) {                            // 하던 동작이 끝나면 넘어갑니다
    play.done += dt;
    if (play.done > LESSON.rest && !holding()) play.lesson < LESSONS.length - 1 ? pickLesson(play.lesson + 1) : finish(true);
    return;
  }
  play.walked += Math.hypot(me.moved.x, me.moved.y) * dt;
  play.struck = fight.foes.some(f => f.hp < (f.noted ?? f.full)) || play.seen.some(f => !fight.foes.includes(f));   // 방금 누가 맞았거나 쓰러졌는지
  for (const f of fight.foes) f.noted = f.hp;
  play.seen = [...fight.foes];
  goals.forEach((goal, i) => {
    const mark = play.marks[i] ??= { n: 0, was: false }, now = goal.is();
    if (now && !mark.was && !met(goal, i)) { mark.n++; if (met(goal, i)) sound.ready(); }
    mark.was = now;
  });
  if (goals.every(met)) { play.done = dt; return; }
  if (foes && !real) refill(foes, dt);
  if (tool) rearm(tool, dt);
}
function rearm(tool, dt) {
  const { me } = fight;
  play.bare = me.tool !== tool || me.rounds <= 0 ? play.bare + dt : 0;
  if (play.bare < LESSON.again || holding() || me.shield || acting()) return;
  play.bare = 0;
  me.tool = null;
  play.want = { tool };
  takeTool();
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
let lessonShown = null;
function showLesson() {                       // 위쪽의 설명과 목표
  const on = play.mode === 'tutorial' && !play.over;
  $('lesson').hidden = !on;
  if (!on) return;
  const { title, text, goals } = lessonNow();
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
  goals.forEach((goal, i) => {
    const row = $('lessonGoals').children[i], done = met(goal, i);
    row.classList.toggle('done', done);
    put(row.lastChild, done ? '✓' : goal.need === 1 ? '' : `${tried(i)}/${goal.need ?? TRIES}`);
  });
}
$('lessonBack').addEventListener('click', () => pickLesson(play.lesson - 1));
$('lessonSkip').addEventListener('click', () => play.lesson < LESSONS.length - 1 ? pickLesson(play.lesson + 1) : finish(true));
