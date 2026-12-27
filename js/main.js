// 단추와 화면 크기와 루프, 그리고 시작

/* ───────── 단추 ───────── */
const NIGHT_KEY = 'jc-close-combat-lab.night';
function setNight(on) {
  mood.night = on;
  remember(NIGHT_KEY, on ? '1' : '0');
  for (const b of document.querySelectorAll('[data-act=night]')) b.ariaPressed = String(on);
}
const ACTS = {
  retry: again,
  next: goOn,
  panel: () => setPanel(!panelOpen),
  night: () => setNight(!mood.night),
  sound: () => setMuted(!muted),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (e.detail) b.blur();                     // 마우스로 누른 뒤의 스페이스는 단추가 아니라 주먹입니다
  sound.click();
  ACTS[b.dataset.act]?.();
});

/* ───────── 화면 ───────── */
// 짧은 변이 언제나 500이 되도록 배율을 맞춥니다. 방은 그대로이고 보이는 넓이만 달라집니다.
function resize() {
  const { width, height } = $('stage').getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(width, height) / SHORT_SIDE, dpr = Math.min(2, devicePixelRatio || 1);
  Object.assign(world, { w: width / scale, h: height / scale, scale, dpr });
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (fight.me) follow();
}
function draw(dt = 0) {
  const step = calm.matches ? 1 : dt / 0.3;   // 흑백은 0.3초에 걸쳐 뒤집힙니다
  mood.k = clamp(mood.k + (mood.night ? step : -step), 0, 1);
  dye(mood.k);
  withPen({ ink: COLOR.ink, paper: COLOR.white }, drawFight);
}

let before = 0;
function frame(now) {
  requestAnimationFrame(frame);               // 먼저 예약해 두면, 이번 장면에서 무슨 일이 생겨도 다음 장면이 이어집니다
  const real = clamp((now - before) / 1000, 0, 0.05);
  before = now;
  if (lab.on) { runLab(real); draw(real); return; }
  for (let rest = real * fight.speed; rest > 1e-6; rest -= 1 / 60) tickFight(Math.min(rest, 1 / 60));
  const s = fight.shake, k = s ? Math.max(0, 1 - s.t / s.end) ** 2 * s.power : 0, d = s ? polar(vec(0, 0), s.way, Math.sin(s.t * 90) * k) : vec(0, 0);   // 맞은 쪽으로 화면이 떨립니다
  if (s && (s.t += real) >= s.end) fight.shake = null;
  cam.x -= d.x; cam.y -= d.y;
  draw(real);
  cam.x += d.x; cam.y += d.y;
  hud();
}

setMuted(muted);
setLoud(loud);
$('loud').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => stepLoud(i ? 1 : -1)));
setNight(recall(NIGHT_KEY) === '1');
mood.k = mood.night ? 1 : 0;
resize();
showTools();
for (const b of $('arms').children) b.addEventListener('click', () => askTool(b.dataset.tool || null));
setDev((recall(DEV_KEY) ?? (used ? '1' : '0')) === '1');   // used는 저장된 값이 있던 사람인지(panel.js)
setMode(['lab', 'tutorial', 'practice', 'rooms', 'endless', 'motion', 'study'].find(mode => mode === recall(MODE_KEY)) ?? (used ? 'lab' : 'tutorial'));   // 처음 온 사람은 튜토리얼부터입니다
new ResizeObserver(() => { resize(); draw(); }).observe($('stage'));
requestAnimationFrame(frame);
