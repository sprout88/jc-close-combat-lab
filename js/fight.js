// 싸움: 혼자서 여럿을 상대합니다. 적의 주먹과 칼이 곧 탄이고, 당겼다가 뻗는 트윈으로 움직입니다. 적 하나는 한 가지 공격만 합니다

/* 시간은 실제 초, 길이는 방(HALL)의 단위입니다. 내가 맞는 자리는 머리뿐이고, 판정은 그려진 모습과 똑같습니다. */
const HEAD_R = 21, FIST_R = 11.5;             // 머리와 주먹의 반지름. 그림과 판정이 같은 값을 씁니다
const ME = { hp: 10, speed: 250 };
/* 내가 적을 깎는 수: 주먹과 몽둥이는 1, 날붙이(단검, 일본도)는 BLADE_HURT(피가 솟지만 나중에 더 깎이지는 않습니다), 총은 GUN_HURT.
   적이 나를 깎는 수는 FOES의 hurt입니다 */
const BLADE_HURT = 2, GUN_HURT = 2;

/* 적의 종류마다 공격은 하나입니다.
     hp 버티는 수    hurt 내가 맞으면 깎이는 수    daze 맞으면 경직되는 시간    walk 걷는 속도(때리러 갈 때는 80 더 빠름)
     reach 주먹이 다 뻗은 거리    stay 기다리며 서는 거리    near 이 안에 들어오면 공격    step 때리며 내딛는 거리
     ammo 내가 뺏거나 주운 무기에 남은 것(총은 총탄, 몽둥이와 일본도는 내구도)
     wind, out, back 당기고, 뻗고, 거두는 시간과 곡선. 맞는 것은 out 동안뿐입니다
     r 인디케이터와 잔상의 굵기의 절반. 그려진 주먹이나 날의 굵기와 같습니다 */
const FOES = {
  // 곧게 뻗습니다
  fist: { name: '주먹', hp: 4, hurt: 1, daze: 0.4, walk: 110, reach: 104, stay: 165, near: 118, step: 26, wind: [0.8, 'quadOut'], out: [0.17, 'expoOut'], back: [0.32, 'cubicInOut'], r: FIST_R },
  // 허리께에서 곧고 가늘게 찌릅니다
  knife: { name: '단검', hp: 4, hurt: 2, daze: 0.4, walk: 110, stay: 175, near: 120, step: 34, tool: 'dagger', bite: 'blade', reach: 78, wind: [0.8, 'quadOut'], out: [0.24, 'expoOut'], back: [0.4, 'cubicInOut'], r: 2.6 },
  // 크게 휘두릅니다. bite는 맞는 부분이고, 손잡이 쪽은 맞지 않아 파고들면 삽니다. step은 굵은 끝이 닿도록 앞뒤로 발을 맞출 수 있는 거리입니다
  bat: { name: '몽둥이', hp: 4, hurt: 2, daze: 0.4, walk: 110, ammo: 3, stay: 190, near: 135, step: 30, tool: 'bat', bite: 'barrel', arc: 0.85, wind: [0.8, 'quadOut'], out: [0.36, 'cubicInOut'], back: [0.6, 'cubicInOut'], r: 6.5 },
  /* 검도의 정면 치기. 가운데로 겨누다가 머리 위로 치켜들고, 멀리서 곧게 내려칩니다. 옆으로 넓은 몽둥이와 달리 좁고 길고 빨라서, 옆으로 비키면 삽니다. 거두는 것이 느립니다.
     hold는 다 내려친 손의 자리. 날의 바깥쪽(tip)만 맞아서, 바짝 붙으면 삽니다 */
  katana: { name: '일본도', hp: 4, hurt: 2, daze: 0.4, walk: 120, ammo: 5, stay: 210, near: 165, step: 40, hold: 48, tool: 'katana', bite: 'tip', arc: 0.14, wind: [0.8, 'quadOut'], out: [0.15, 'cubicInOut'], back: [0.7, 'cubicInOut'], r: 2.6 },
  /* 겨눈 곧은 줄로 한 발씩 쏩니다. 쏘는 순간 바로 맞습니다. 적은 총탄이 떨어지지 않지만 clip발마다 reload초 동안 재장전합니다.
     나는 재장전하지 못합니다. track은 겨누는 동안 총구가 나를 따라오는 빠르기(0이면 처음 겨눈 방향에 굳음), lock은 쏘기 직전 총구가 멈추는 시간. 그 사이에 줄에서 벗어나면 삽니다 */
  gun: { name: '권총', hp: 4, hurt: 4, daze: 0.4, walk: 110, ammo: 6, clip: 4, reload: 1.5, track: 0, lock: 0.4, stay: 240, near: 380, step: 0, tool: 'pistol', wind: [0.8, 'quadOut'], out: [0.1, 'expoOut'], back: [0.75, 'cubicInOut'], r: 1.5 },
  /* 소총: 권총처럼 겨눈 줄로 쏘지만, 줄이 굳으면 그 줄을 따라 rate초마다 burst발을 이어 쏩니다. 더 멀리서, 조금 빨리 겨누고, 탄창이 크고 재장전이 깁니다. 뺏으면 누르고 있는 동안 이어서 쏩니다 */
  rifle: { name: '소총', hp: 4, hurt: 4, daze: 0.4, walk: 100, ammo: 15, clip: 9, burst: 3, rate: 0.1, spread: 0.05, reload: 2.2, track: 0, lock: 0.4, stay: 320, near: 520, step: 0, tool: 'rifle', wind: [0.7, 'quadOut'], out: [0.32, 'expoOut'], back: [0.5, 'cubicInOut'], r: 1.5 },
};
// 패널에서 고치는 값
const LINEUP = { fist: 3, knife: 0, bat: 0, katana: 0, gun: 0, rifle: 0 };   // 나올 적의 수
const STUB = Object.setPrototypeOf({ name: '부러진 일본도', near: 108, stay: 170, hold: 42, bite: 'nub', stub: true }, FOES.katana);   // 부러진 일본도를 주운 적. 나머지 값은 일본도를 따르고, 닿는 거리만 아주 짧습니다
const RULES = {
  beat: 0.4,                                  // 다음 적이 덤비기까지의 간격(초). 덤빌 수 있는 적은 모두 덤빕니다
  lead: 1,                                    // 내가 걷는 앞을 내다보고 노리는 정도
  arm: 75,                                    // 내 팔 길이. 가슴에서 다 뻗은 주먹까지입니다. 잽이 닿는 거리이자 반격할 수 있는 거리입니다(reachR)
  gape: 0.6,                                  // 빗나간 적에게 반격할 수 있는 시간(초). 다 뻗은 때부터 잽니다. 외울 수 있게 모든 적이 같고, 거두는 시간(back)과는 따로입니다
  slow: 0.6,                                  // 베여서 피 흘리는 적의 빠르기(배)
  lie: 0.9,                                   // 넘어져 누워 있는 시간(초)
  shield: 3,                                  // 끌어안아 방패로 삼은 적이 나를 뿌리치고 빠져나가는 시간(초)
  hold: 30,                                   // 팔을 꺾어 붙든 적이 빠져나가는 시간(초)
  shaken: 0.5,                                // 잡으려다 뿌리쳐진 내가 굳는 시간(초)
  guide: true,                                // 공격 예고: 적의 공격이 지나갈 붉은 자리
  debug: false,                               // 반격 판정 보기
  spacing: true,                              // 적끼리 퍼지는 거리와 무기 끝 사거리 보기(개발자 모드)
  immortal: false, endless: false,            // 나는 무적, 내구도 무한(내 총탄이 줄지 않고 일본도와 몽둥이가 부러지지 않음)
};

const fight = {
  zoom: 0.8, speed: 1,                        // 지금의 확대와 게임의 빠르기(나와 적의 시간에 모두 곱함). 빠르기는 언제나 view를, 확대는 밸런스 조절에서만 view를 따릅니다
  me: null, foes: [], shots: [], bodies: [], knives: [], ghosts: [],   // shots는 내가 던져 날아가는 무기, knives는 바닥에 떨어진 무기(내 것(mine)과 적이 놓친 것. tool은 무엇인지, rounds는 남은 총탄이나 내구도), ghosts는 적의 공격이 지나온 자리의 잔상
  beat: 0, lost: false, wait: 0, on: false, rested: false, away: false, tuning: false, hurt: 0,   // on은 싸움이 시작됐는지, rested는 대치를 시작한 뒤 걷는 키를 다 뗀 적이 있는지
};
const VIEW = { zoom: fight.zoom, speed: fight.speed }, view = { ...VIEW };   // 처음 값과, 밸런스 조절의 도구에서 고친 값
const applyView = () => Object.assign(fight, { speed: view.speed, zoom: play.mode === 'lab' ? view.zoom : VIEW.zoom });   // 빠르기는 어느 놀이에서나, 확대는 밸런스 조절에서만 통합니다
const play = {                                // 지금 하는 놀이(modes.js)
  dev: false, mode: 'lab', room: 0, picked: null, want: null, fresh: false,   // dev는 개발자 모드인지. 'lab' 밸런스 조절, 'tutorial' 튜토리얼, 'rooms' 교전 테스트, 'endless' 무한 전투, 'motion' 동작 조절, 'study' 동작 실험실. room은 고른 방, picked는 밸런스 조절에서 고른 무기, want는 손이 비면 바꿔 쥘 무기, fresh는 놀이를 막 바꿨는지
  wave: 0, foes: {}, sent: 0, time: 0, calm: 0, banner: 0, over: false, won: false, record: false,   // foes는 이번 웨이브의 적, sent는 지금까지 나온 적의 수, calm은 적이 하나도 없던 시간
  lesson: 0, walked: 0, struck: false, seen: [], held: null, flying: false, bare: 0, marks: [], done: 0,   // 튜토리얼: 지금 단계, 걸은 거리, 방금 적을 맞혔는지, 조금 전에 있던 적과 쥐었던 무기와 던진 무기가 날고 있었는지, 쓸 무기가 없던 시간, 목표마다 해낸 수, 다 해낸 뒤의 시간
};
const cheating = id => play.mode === 'lab' ? RULES[id] : play.mode === 'tutorial' && id === 'immortal' && !lessonNow().real;   // 무적과 내구도 무한은 밸런스 조절에서만 통합니다. 튜토리얼에서는 마지막 단계 말고는 무적입니다
const vec = (x, y) => ({ x, y });
const polar = (o, angle, r) => vec(o.x + Math.cos(angle) * r, o.y + Math.sin(angle) * r);
// lean은 몸을 숙인 만큼입니다. 머리는 숙인 만큼, 가슴은 그 반쯤 나갑니다
const headOf = o => vec(o.x + o.lean.x, o.y + o.lean.y);
const chestOf = o => vec(o.x + o.lean.x * 0.58, o.y + o.lean.y * 0.58);
const aimAt = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));   // a에서 b까지 도는 각도
const turnTo = (a, b, k) => a + bend(a, b) * k;
const lerp = (a, b, k) => vec(mix(a.x, b.x, k), mix(a.y, b.y, k));   // 두 자리의 사이
const beside = (o, angle, ahead, aside) => polar(polar(o, angle, ahead), angle + TAU / 4, aside);   // angle 쪽으로 ahead, 그 오른쪽으로 aside만큼 간 자리
const inBody = (o, p) => { const far = dist(o, p), way = aimAt(o, p) - o.angle; return [far * Math.cos(way), far * Math.sin(way)]; };   // 판 위의 자리를 몸에서 본 자리(앞으로, 옆으로)로
const offBody = (o, [ahead, aside]) => beside(o, o.angle, ahead, aside);                                                               // 몸에서 본 자리를 다시 판 위의 자리로
function fence(o, edge = WALL + 30) {
  const { w, h } = HALL;
  o.x = clamp(o.x, edge, w - edge);
  o.y = clamp(o.y, edge, h - edge);
}

/* ───────── 카메라 ─────────
   화면에 보이는 곳의 왼쪽 위 모서리입니다. 내 머리를 가운데에 두고 부드럽게 따라가다가, 벽에 닿으면 멈춥니다. 방이 화면보다 좁으면 방을 가운데에 둡니다. */
const cam = vec(0, 0);
const CAM_EASE = 10;                          // 따라가는 빠르기
const viewSize = () => ({ w: world.w / fight.zoom, h: world.h / fight.zoom });
function follow(k = 1) {                      // k가 1이면 곧바로 옮깁니다
  const s = fight.me.art?.free && fight.me.art, { w, h } = viewSize();
  const head = s ? vec(s.o.x + s.lean.x, s.o.y + s.lean.y) : headOf(fight.me);   // 맨손으로 때리는 동안은 몸이 실려 나가도 화면은 처음 선 자리(걸은 만큼은 따라감)를 봅니다
  const fit = (at, view, room) => view >= room ? (room - view) / 2 : clamp(at - view / 2, 0, room - view);
  Object.assign(cam, lerp(cam, vec(fit(head.x, w, HALL.w), fit(head.y, h, HALL.h)), k));
}
const onScreen = (p, r = 0) => { const { w, h } = viewSize(); return p.x > cam.x + r && p.y > cam.y + r && p.x < cam.x + w - r && p.y < cam.y + h - r; };
const toScreen = p => vec((p.x - cam.x) * fight.zoom, (p.y - cam.y) * fight.zoom);

/* ───────── 판 ───────── */
const stander = (x, y, angle) => ({ x, y, angle, vx: 0, vy: 0, moved: vec(0, 0), lean: vec(0, 0), push: vec(0, 0), step: 0, gait: 0, way: angle, flash: 0 });

/* 대치: 시작할 때 나는 가운데에서 두 손을 들고 있고, 적들은 화면에 보이는 곳 아무 데나 흩어져 서서 나를 겨눕니다. 내가 걷거나 때리면 그때 싸움이 시작됩니다(fight.on).
   대치하는 동안에는 고개만 돌릴 수 있습니다. 적의 수를 고치면 언제나 이 장면으로 돌아옵니다. */
const LOWER = 0.16;                           // 든 손을 내리는 시간
function callFoes() {                         // 고른 적과 처음부터 다시 대치합니다. 밸런스 조절에서는 쥐고 있던 무기 그대로이고, 쓰러졌었으면 골라 둔 무기를 새로 쥡니다
  const { w, h } = HALL, kept = play.mode === 'lab' && !play.fresh && fight.me && !fight.lost ? fight.me : null, tool = kept ? kept.tool : startTool();
  clearFx();
  fight.me = {
    ...stander(w / 2, h / 2, kept?.angle ?? 0), hp: ME.hp, full: ME.hp, size: 1,
    tool, rounds: kept ? kept.rounds : FOES[TYPE_OF[tool]]?.ammo ?? 0,   // 쥔 무기('dagger', 'katana', 'bat', 'pistol', 'rifle')와 거기 남은 총탄이나 내구도
    hand: 1, leg: 1, sweep: 1, queued: false,   // 다음에 내지를 손과 발과 휘두를 쪽, 하던 것이 끝나면 나갈 것
    blow: null, kick: null, swing: null, pitch: null, hurl: null,   // 손발을 뻗거나 거두는 동작
    grab: null, flow: null, gut: null, cut: null, whip: null, duel: null, stagger: null,   // 발이 묶이는 동작(holding)
    shield: null, lay: null, wound: null,
    shot: null, raise: null, steady: 0, up: 0,           // 쏜 뒤의 반동, 총을 들어 겨누는 동안, 항복하느라 손을 든 정도
  };
  Object.assign(fight, { foes: [], shots: [], bodies: [], knives: [], ghosts: [], on: false, rested: false, lost: false, wait: 0, hurt: 0, beat: 0.15 });
  Object.assign(play, { fresh: false, want: null, wave: 0, foes: {}, sent: 0, time: 0, calm: 0, banner: 0, over: false, won: false, walked: 0, struck: false, seen: [], held: null, flying: false, bare: 0, marks: [], done: 0 });
  placeDecor();
  follow();
  for (const type of Object.entries(lineupNow()).flatMap(([type, k]) => Array(k).fill(type)).sort(() => Math.random() - 0.5)) placeFoe(type);
  fight.me.up = fight.foes.length ? 1 : 0;
  if (play.mode === 'tutorial') layFloor();
}
function changeLineup(type, by) {             // 대치 중이면 그만큼만 더 서거나 빠지고, 싸우던 중이면 새로 대치합니다
  if (fight.on) { callFoes(); return; }
  for (; by > 0; by--) placeFoe(type);
  for (; by < 0; by++) { const at = fight.foes.findLastIndex(foe => foe.type === type); if (at >= 0) fight.foes.splice(at, 1); }
  fight.me.up = fight.foes.length ? 1 : 0;
}
const NEAREST = 110;                          // 대치할 때 가장 가까이 설 수 있는 거리
function placeFoe(type) {                     // 처음부터 다 보이도록, 화면 안에서 고르게 뽑습니다. 종류에 따라 자리를 가리지 않습니다
  const def = FOES[type], size = 1, { w, h } = viewSize(), edge = WALL + 34, inside = (at, view, room) => mix(Math.max(edge, at + 40), Math.min(room - edge, at + view - 40), Math.random());
  let at = null, best = -Infinity;
  for (let i = 0; i < 200 && best < 0; i++) {   // 자리가 모자라면 그중 가장 덜 붙는 자리에 섭니다
    const p = vec(inside(cam.x, w, HALL.w), inside(cam.y, h, HALL.h));
    const room = Math.min(dist(p, fight.me) - NEAREST, ...fight.foes.map(o => dist(o, p) - apart(o, { size }) - 14));
    if (room > best) { at = p; best = room; }
  }
  const foe = { ...stander(at.x, at.y, aimAt(at, fight.me)), type, def, hp: def.hp, full: def.hp, size, level: 1, goal: null,
    turn: false, rest: 0.1 + Math.random() * 0.3, still: false, act: null, swept: null, round: 0, stuck: 0, stun: 0, hand: 1, open: 0, openHand: 1, rounds: def.ammo, clip: def.clip, reload: 0, bleed: 0, shrug: 0 };   // open은 업어칠 수 있는 남은 시간, openHand는 그때 내지른 팔, level은 대치하며 총을 겨눈 정도, full은 처음 버티던 수, goal은 주우러 가는 무기
  foe.lean = polar(vec(0, 0), foe.angle, shooter(foe) ? 6 : 10);
  fight.foes.push(foe);
}
function faceOff(dt) {                        // 대치하는 동안: 손을 든 채 마우스 쪽을 봅니다. 무기를 내려놓는 것(F)은 싸움을 시작하지 않습니다
  const { me } = fight;
  if (aiming()) me.angle = turnTo(me.angle, mouseAngle(), easeTo(dt, 14));
  layOn(dt);
  runItems(dt);
}

const HALT = { act: null, swept: null, turn: false };   // 하던 공격을 그만두는 적
const jolt = (foe, more) => (fumble(foe), Object.assign(foe, { flash: 0.12, ...HALT, still: false, rest: 0.3 + Math.random() * 0.5, vx: 0, vy: 0, ...more }));   // 맞은 적: 하던 것이 끊기고 그 자리에 멈춥니다. more는 비틀거리는 시간(stun)과 밀리는 쪽(push) 같은 것
const closeArms = () => { for (const foe of fight.foes) foe.open = 0; };   // 파란 팔이 모두 꺼집니다
