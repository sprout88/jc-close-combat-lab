// 설정과, 여러 파일이 함께 쓰는 작은 도우미

const $ = id => document.getElementById(id);
const canvas = $('arena'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const mix = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const calm = matchMedia('(prefers-reduced-motion: reduce)');   // 움직임을 줄여 달라고 한 사람인지
const easeTo = (dt, rate) => 1 - Math.exp(-rate * dt);   // 남은 거리를 이 비율만큼 좁힙니다. 프레임 수가 달라도 결과가 같습니다

// 화면의 글자와 값은 달라졌을 때만 고칩니다
const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };
const vary = (el, key, v) => { if (el.style.getPropertyValue(key) !== String(v)) el.style.setProperty(key, v); };

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// 이징 곡선. 빠르게 출발해 부드럽게 멈춥니다
const Ease = {
  quadOut: t => 1 - (1 - t) ** 2,
  cubicOut: t => 1 - (1 - t) ** 3,
};

/* ───────── 색 ─────────
   흑백이 기본이고, 색은 뜻이 있을 때만 씁니다.
   주황은 나와 때릴 수 있는 틈, 빨강은 위험(날아올 궤도와 주먹, 바닥난 체력)입니다. */
const DAY = {                                 // 흰 종이에 먹. dead는 쓰러진 사람, grey는 맞은 상대입니다
  ink: '#2e2e2e', white: '#ffffff', dead: '#b9b9b9', grey: '#8c8c8c',
};
const NIGHT = {                               // 검은 종이에 분필
  ink: '#efefef', white: '#0b0b0b', dead: '#555555', grey: '#8c8c8c',
};
const COLOR = { ...DAY, black: '#0b0b0b', orange: '#ff8c00', red: '#f01414' };   // 싸움터를 그릴 때 쓰는 지금의 색
const mood = { night: false, k: 0 };   // 뒤집기를 켰는지, 뒤집힌 정도(0~1)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function dye(k) {                             // 흑백만 DAY와 NIGHT 사이로 옮깁니다. 색은 그대로입니다
  for (const key in DAY) {
    const from = rgb(DAY[key]), to = rgb(NIGHT[key]);
    COLOR[key] = `rgb(${from.map((v, i) => Math.round(mix(v, to[i], k)))})`;
  }
}

/* ───────── 단위 ─────────
   화면 크기와 상관없이 싸움터의 짧은 변이 항상 500입니다. 시간은 초, 각도는 라디안입니다. */
const SHORT_SIDE = 500;
const WALL = 18;                              // 둘레를 두른 벽의 두께
const world = { w: SHORT_SIDE, h: SHORT_SIDE, scale: 1, dpr: 1 };
