// 설정과, 여러 파일이 함께 쓰는 작은 도우미

const $ = id => document.getElementById(id);
const canvas = $('arena'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const mix = (a, b, t) => a + (b - a) * t;
const span = (t, from, till) => clamp((t - from) / (till - from), 0, 1);   // from에서 till까지 중 어디쯤인지(0~1)
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const calm = matchMedia('(prefers-reduced-motion: reduce)');   // 움직임을 줄여 달라고 한 사람인지
const easeTo = (dt, rate) => 1 - Math.exp(-rate * dt);   // 남은 거리를 이 비율만큼 좁힙니다. 프레임 수가 달라도 결과가 같습니다

// 화면의 글자와 값은 달라졌을 때만 고칩니다
const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// 이징 곡선. t는 진행(0~1)입니다. 적의 공격도 모두 이 곡선을 따라 움직입니다
const Ease = {
  line: t => t,
  quadIn: t => t ** 2,
  cubicIn: t => t ** 3,
  quadOut: t => 1 - (1 - t) ** 2,
  cubicOut: t => 1 - (1 - t) ** 3,
  backOut: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,   // 조금 지나쳤다가 제자리로 옵니다
  expoOut: t => t >= 1 ? 1 : 1 - 2 ** (-10 * t),
  cubicInOut: t => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2,
};

/* ───────── 색 ─────────
   흑백이 기본이고, 색은 뜻이 있을 때만 씁니다.
   주황은 나, 빨강은 위험(때리려는 주먹과 무기, 방금 깎인 체력), 파랑은 기회(지금 반격할 수 있는 팔)입니다. */
const DAY = {                                 // 흰 종이에 먹. dead는 쓰러진 사람, grey는 맞은 상대, limb와 mine은 판정이 없는 적과 나의 몸통과 팔다리, wood와 plank는 배경 소품입니다. 회색인 사람들과 갈리게 벽(BRICK)과 같은 계열의 옅은 청록입니다
  ink: '#2e2e2e', white: '#ffffff', dead: '#b9b9b9', grey: '#8c8c8c', limb: '#8f8f8f', mine: '#ff9a1f', wood: '#d9ebe5', plank: '#b9d6cc',
};
const NIGHT = {                               // 검은 종이에 분필
  ink: '#efefef', white: '#0b0b0b', dead: '#555555', grey: '#8c8c8c', limb: '#8c8c8c', mine: '#d97800', wood: '#152b25', plank: '#214038',
};
const BRICK = { face: '#4f8a7b', edge: '#33594f' };   // 벽과 그 안쪽 모서리. 둘레의 검은 띠와도, 뜻이 있는 색들과도 헷갈리지 않는 청록입니다. 뒤집어도 그대로입니다
const COLOR = { ...DAY, orange: '#ff8c00', red: '#f01414', blue: '#1e78ff', ochre: '#c8963e', teal: '#12b3a6', held: '#a259ff' };   // held는 붙든 적의 테두리   // teal은 반격이 아니라 겨눈 총을 뺏을 수 있는 팔   // ochre는 연습장의 더미   // 싸움터를 그릴 때 쓰는 지금의 색
const mood = { night: false, k: 0 };   // 뒤집기를 켰는지, 뒤집힌 정도(0~1)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function dye(k) {                             // 흑백만 DAY와 NIGHT 사이로 옮깁니다. 색은 그대로입니다
  for (const key in DAY) {
    const from = rgb(DAY[key]), to = rgb(NIGHT[key]);
    COLOR[key] = `rgb(${from.map((v, i) => Math.round(mix(v, to[i], k)))})`;
  }
}

/* ───────── 단위 ─────────
   화면 크기와 상관없이 보이는 곳의 짧은 변이 항상 500입니다. 확대(fight.zoom)하면 그만큼 좁게 보입니다. 시간은 초, 각도는 라디안입니다. */
const SHORT_SIDE = 500;
const HALL = { w: 2400, h: 1500 };           // 방의 크기. 화면이나 확대와 상관없이 늘 같고, 화면은 그 일부를 보여 줍니다(cam)
const WALL = 26;                              // 둘레를 두른 벽의 두께
const world = { w: SHORT_SIDE, h: SHORT_SIDE, scale: 1, dpr: 1 };
