// 입력: 마우스와 터치, 그리고 키보드. 여기서 적어 둔 상태를 게임이 읽어 갑니다

const trigger = { held: false, tap: false };  // tap은 한 걸음보다 짧게 눌렀다 떼도 한 대는 나가게 합니다
const pointer = { at: { x: 0, y: 0 }, seen: false, inside: false, touch: false };   // 마우스의 자리(확대하지 않은 게임 단위)
const stick = { x: 0, y: 0 };                 // 터치: 몸을 기울이는 방향(길이 1까지)
const thumbs = { lean: null, hit: null };     // 터치: 왼쪽 절반에 댄 손가락은 기울이기, 오른쪽 절반은 때리기

function release() {
  trigger.held = trigger.tap = false;
  stick.x = stick.y = 0;
  thumbs.lean = thumbs.hit = null;
}

/* ───────── 키보드 ───────── */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space' && !e.target.matches?.('button')) {   // 스페이스는 클릭과 같습니다
    if (!e.repeat) trigger.tap = true;
    e.preventDefault();
  } else if (e.repeat) return;
  else if (e.code === 'KeyM') ACTS.sound();
  else if (e.code === 'KeyI') ACTS.night();
});

/* ───────── 마우스 ───────── */
function spot(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / world.scale, y: (e.clientY - r.top) / world.scale };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  document.activeElement?.blur();             // 이제부터 스페이스는 단추가 아니라 게임의 것입니다
  if (e.pointerType === 'touch') { touchDown(e); return; }
  if (e.button) return;
  Object.assign(pointer, { at: spot(e), seen: true, inside: true, touch: false });
  trigger.held = trigger.tap = true;
  canvas.setPointerCapture(e.pointerId);      // 누른 채 밖으로 나가도 계속 따라갑니다
});
$('stage').addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') { touchMove(e); return; }
  Object.assign(pointer, { at: spot(e), seen: true, inside: e.target === canvas, touch: false });
});
$('stage').addEventListener('pointerleave', () => { pointer.inside = false; });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (e.pointerType === 'touch') touchUp(e); else if (!e.button) trigger.held = false;
});

/* ───────── 터치 ───────── */
function touchDown(e) {
  const at = spot(e), side = at.x < world.w / 2 ? 'lean' : 'hit';
  pointer.touch = true;
  if (thumbs[side]) return;
  thumbs[side] = { id: e.pointerId, x0: at.x, y0: at.y, x: at.x, y: at.y };
  if (side === 'hit') trigger.held = trigger.tap = true;
}
function touchMove(e) {
  for (const [side, t] of Object.entries(thumbs)) {
    if (t?.id !== e.pointerId) continue;
    Object.assign(t, spot(e));
    if (side === 'hit') continue;
    const dx = t.x - t.x0, dy = t.y - t.y0, far = Math.hypot(dx, dy), k = far > 6 ? Math.min(1, far / 50) / far : 0;
    Object.assign(stick, { x: dx * k, y: dy * k });
  }
}
function touchUp(e) {
  if (thumbs.lean?.id === e.pointerId) { thumbs.lean = null; stick.x = stick.y = 0; }
  if (thumbs.hit?.id === e.pointerId) { thumbs.hit = null; trigger.held = false; }
}

addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
