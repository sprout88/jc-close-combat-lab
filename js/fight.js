// 싸움: 혼자서 여럿을 상대합니다. 적의 주먹과 칼이 곧 탄이고, 당겼다가 뻗는 트윈으로 움직입니다. 적 하나는 한 가지 공격만 합니다

/* 시간은 실제 초, 길이는 fight.zoom으로 나눈 단위입니다. 내가 맞는 자리는 머리뿐이고, 판정은 그려진 모습과 똑같습니다. */
const HEAD_R = 21, FIST_R = 13.5;             // 머리와 주먹의 반지름. 그림과 판정이 같은 값을 씁니다
const ME = { hp: 5, speed: 250 };

/* 적의 종류마다 공격은 하나입니다.
     hp 버티는 수    hurt 내가 맞으면 깎이는 수    daze 맞으면 경직되는 시간    walk 걷는 속도(때리러 갈 때는 80 더 빠름)    stay 기다리며 서는 거리    near 이 안에 들어오면 공격    step 때리며 내딛는 거리
     wind, out, back 당기고, 뻗고, 거두는 시간과 곡선. 맞는 것은 out 동안뿐입니다
     r 인디케이터와 잔상의 굵기의 절반. 그려진 주먹이나 날의 굵기와 같습니다 */
const FOES = {
  // 곧게 뻗습니다
  fist: { name: '주먹', hp: 4, hurt: 1, daze: 0.4, walk: 110, reach: 104, stay: 165, near: 118, step: 26, wind: [0.8, 'quadOut'], out: [0.17, 'expoOut'], back: [0.32, 'cubicInOut'], r: FIST_R },
  // 허리께에서 곧고 가늘게 찌릅니다
  knife: { name: '칼', hp: 4, hurt: 2, daze: 0.4, walk: 110, stay: 175, near: 120, step: 34, tool: 'dagger', bite: 'blade', reach: 78, wind: [0.8, 'quadOut'], out: [0.24, 'expoOut'], back: [0.4, 'cubicInOut'], r: 2.6 },
  // 크게 휘두릅니다. bite는 맞는 부분이고, 손잡이 쪽은 맞지 않아 파고들면 삽니다. step은 굵은 끝이 닿도록 앞뒤로 발을 맞출 수 있는 거리입니다
  bat: { name: '몽둥이', hp: 5, hurt: 1, daze: 0.4, walk: 110, stay: 190, near: 135, step: 30, tool: 'bat', bite: 'barrel', arc: 1.2, wind: [0.8, 'quadOut'], out: [0.36, 'cubicInOut'], back: [0.6, 'cubicInOut'], r: 6.5 },
  /* 검도의 정면 치기. 가운데로 겨누다가 머리 위로 치켜들고, 멀리서 곧게 내려칩니다. 옆으로 넓은 몽둥이와 달리 좁고 길고 빨라서, 옆으로 비키면 삽니다. 거두는 것이 느립니다.
     hold는 다 내려친 손의 자리. 날의 바깥쪽(tip)만 맞아서, 바짝 붙으면 삽니다 */
  katana: { name: '일본도', hp: 4, hurt: 3, daze: 0.4, walk: 120, ammo: 10, stay: 230, near: 185, step: 40, hold: 64, tool: 'katana', bite: 'tip', arc: 0.22, wind: [0.8, 'quadOut'], out: [0.15, 'cubicInOut'], back: [0.7, 'cubicInOut'], r: 2.6 },
  /* 겨눈 곧은 줄로 한 발씩 쏩니다. 쏘는 순간 바로 맞습니다. 적은 총탄이 떨어지지 않지만 clip발마다 reload초 동안 재장전합니다.
     ammo는 내가 뺏거나 주운 총에 든 총탄(나는 재장전하지 못합니다), track은 겨누는 동안 총구가 나를 따라오는 빠르기(0이면 처음 겨눈 방향에 굳음), lock은 쏘기 직전 총구가 멈추는 시간. 그 사이에 줄에서 벗어나면 삽니다 */
  gun: { name: '권총', hp: 4, hurt: 2, daze: 0.4, walk: 110, ammo: 3, clip: 2, reload: 1.5, track: 14, lock: 0.3, stay: 240, near: 380, step: 0, tool: 'pistol', wind: [0.8, 'quadOut'], out: [0.1, 'expoOut'], back: [0.75, 'cubicInOut'], r: 1.5 },
};
// 패널에서 고치는 값
const LINEUP = { fist: 3, knife: 0, bat: 0, katana: 0, gun: 0 };   // 나올 적의 수
const STUB = Object.setPrototypeOf({ name: '부러진 일본도', near: 108, stay: 170, hold: 54, bite: 'nub', stub: true }, FOES.katana);   // 부러진 일본도를 주운 적. 나머지 값은 일본도를 따르고, 닿는 거리만 아주 짧습니다
const RULES = {
  rush: 2, beat: 0.4,                         // 동시에 덤비는 수, 다음 공격까지의 간격(초)
  lead: 1,                                    // 내가 걷는 앞을 내다보고 노리는 정도
  auto: true,                                 // 공격이 빗나간 적의 팔이 저절로 열립니다(ripen). 끄면 예전처럼 Space로 회피해서 엽니다
  arm: FOES.fist.reach,                       // 내 팔 길이. 가슴에서 다 뻗은 주먹까지이고, 처음 값은 맨손인 적의 팔 길이와 같습니다. 잽이 닿는 거리이자 반격할 수 있는 거리입니다(reachR)
  gape: 0.6,                                  // 빗나간 적에게 반격할 수 있는 시간(초). 다 뻗은 때부터 잽니다. 외울 수 있게 모든 적이 같고, 거두는 시간(back)과는 따로입니다
  dodge: 0.55,                                // 회피하는 동안 맞지 않는 시간(초)
  slow: 0.6,                                  // 베여서 피 흘리는 적의 빠르기(배)
  lie: 0.9,                                   // 넘어져 누워 있는 시간(초)
  shield: 3,                                  // 끌어안아 방패로 삼은 적이 나를 뿌리치고 빠져나가는 시간(초)
  hold: 30,                                   // 팔을 꺾어 붙든 적이 빠져나가는 시간(초)
  shaken: 0.5,                                // 잡으려다 뿌리쳐진 내가 굳는 시간(초)
  guide: true,                                // 안내 표시: 적의 공격이 지나갈 붉은 자리와, 내가 반격할 수 있는 파란 원
  debug: false,                               // 반격 판정 보기
  immortal: false, endless: false,            // 나는 무적, 내구도 무한(내 총탄이 줄지 않고 일본도가 부러지지 않음)
};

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
const lerp = (a, b, k) => vec(mix(a.x, b.x, k), mix(a.y, b.y, k));   // 두 자리의 사이
const beside = (o, angle, ahead, aside) => polar(polar(o, angle, ahead), angle + TAU / 4, aside);   // angle 쪽으로 ahead, 그 오른쪽으로 aside만큼 간 자리
const inBody = (o, p) => { const far = dist(o, p), way = aimAt(o, p) - o.angle; return [far * Math.cos(way), far * Math.sin(way)]; };   // 몸에서 본 자리(앞으로, 옆으로)와, 거기서 다시 판 위의 자리
const offBody = (o, [ahead, aside]) => beside(o, o.angle, ahead, aside);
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
  fight.me = {
    ...stander(w / 2, h / 2, kept?.angle ?? 0), hp: ME.hp, size: 1,
    tool: kept?.tool ?? null, rounds: kept?.rounds ?? 0,   // 쥔 무기('dagger', 'katana', 'bat', 'pistol')와 거기 남은 총탄이나 내구도
    hand: 1, leg: 1, sweep: 1, queued: false,   // 다음에 내지를 손과 발과 휘두를 쪽, 하던 것이 끝나면 나갈 것
    blow: null, kick: null, swing: null, pitch: null, hurl: null,   // 손발을 뻗거나 거두는 동작
    grab: null, twist: null, gut: null, cut: null, whip: null, duel: null, stagger: null,   // 발이 묶이는 동작(holding)
    shield: null, loot: null, parry: null, lay: null, slip: null, unwind: 0,
    shot: null, raise: null, up: 0,           // 쏜 뒤의 반동, 총을 들어 겨누는 동안, 항복하느라 손을 든 정도
  };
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

const HALT = { act: null, swept: null, turn: false };   // 하던 공격을 그만두는 적
const closeArms = () => { for (const foe of fight.foes) foe.open = 0; };   // 파란 팔이 모두 꺼집니다
