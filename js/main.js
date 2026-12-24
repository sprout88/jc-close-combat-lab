// 단추와 화면 크기와 루프, 그리고 시작

/* ───────── 단추 ───────── */
const NIGHT_KEY = 'jc-close-combat-lab.night';
function setNight(on) {
  mood.night = on;
  remember(NIGHT_KEY, on ? '1' : '0');
  for (const b of document.querySelectorAll('[data-act=night]')) b.ariaPressed = String(on);
}
const ACTS = {
  retry: callFoes,
  knife: () => takeTool('dagger'),
  katana: () => takeTool('katana'),
  bat: () => takeTool('bat'),
  pistol: () => takeTool('pistol'),
  lab: () => setLab(!lab.on),
  panel: () => setPanel($('panel').hidden),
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
// 짧은 변이 언제나 500이 되도록 배율을 맞춥니다. 크기가 바뀌면 서 있던 사람들도 같은 비율의 자리로 옮깁니다.
function resize() {
  const { width, height } = $('stage').getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(width, height) / SHORT_SIDE, dpr = Math.min(2, devicePixelRatio || 1);
  const kx = width / scale / world.w, ky = height / scale / world.h;
  Object.assign(world, { w: width / scale, h: height / scale, scale, dpr });
  if (fight.me) for (const o of [fight.me, ...fight.foes, ...fight.bodies, ...fight.knives]) { o.x *= kx; o.y *= ky; }
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (lab.on && lab.script) labSeek(lab.n);     // 랩에서는 새 크기에 맞춰 같은 장면을 다시 만듭니다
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
  draw(real);
  hud();
}

setMuted(muted);
setNight(recall(NIGHT_KEY) === '1');
mood.k = mood.night ? 1 : 0;
resize();
showTools();
callFoes();
new ResizeObserver(() => { resize(); draw(); }).observe($('stage'));
requestAnimationFrame(frame);
