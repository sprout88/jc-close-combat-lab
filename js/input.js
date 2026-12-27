// 입력: 키보드와 마우스, 그리고 터치. 여기서 적어 둔 상태를 게임이 읽어 갑니다

const MOVE_KEYS = {                           // e.code 기준, [가로, 세로]
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0],
};
const held = new Set();                       // 누르고 있는 이동 키
const KEY_ROWS = ['Click', 'RightClick', 'KeyE', 'KeyF', 'Space'];   // 아래 띠의 조작 칸 차례(MOVES)
const pressed = { on: new Set(), until: {} };   // 누르고 있는 조작 키와, 톡 눌러도 잠깐은 켜 두는 때(ms). 아래 띠에서 파랗게 켜집니다
const press = code => { pressed.on.add(code); pressed.until[code] = performance.now() + 150; };
const pressing = code => code === 'Click' && pointer.down || pressed.on.has(code) || performance.now() < (pressed.until[code] ?? 0);
const trigger = { tap: false, kick: false, hand: false, pick: false, hug: false };   // 이번 장면에 누른 키: 클릭 때리기, 우클릭 파란 팔 꺾기, E 던지기, F 뺏기와 줍기와 맞바꾸기, 스페이스 붙잡기와 메치기
const pointer = { at: { x: 0, y: 0 }, seen: false, inside: false, touch: false, down: false };   // 마우스의 자리(확대하지 않은 게임 단위)와, 왼쪽 단추를 누르고 있는지(누르고 있으면 주먹이 이어서 나갑니다)
const aiming = () => !pointer.touch && pointer.seen;   // 마우스로 겨누는 중인지. 손가락으로 할 때는 가까운 적을 봅니다
const mouseSpot = () => vec(pointer.at.x / fight.zoom + cam.x, pointer.at.y / fight.zoom + cam.y);   // 마우스가 가리키는 싸움터의 자리
const stick = { x: 0, y: 0 };                 // 터치: 걷는 방향(길이 1까지)
const thumbs = { walk: null, hit: null };     // 터치: 왼쪽 절반은 걷기, 오른쪽 절반은 톡 치면 때리기

function walking() {                          // 지금 걷는 방향. 길이는 1을 넘지 않습니다
  let { x, y } = stick;
  for (const code of held) { x += MOVE_KEYS[code][0]; y += MOVE_KEYS[code][1]; }
  const far = Math.hypot(x, y);
  return far > 1 ? { x: x / far, y: y / far } : { x, y };
}
function release() {
  held.clear();
  pressed.on.clear();
  pointer.down = false;
  trigger.tap = trigger.kick = trigger.hand = trigger.pick = trigger.hug = false;
  stick.x = stick.y = 0;
  thumbs.walk = thumbs.hit = null;
}

/* ───────── 키보드 ───────── */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code.startsWith('Arrow') && e.target.type === 'range') return;   // 슬라이더에 있을 때의 화살표는 슬라이더의 것입니다
  if (e.code in MOVE_KEYS) { held.add(e.code); e.preventDefault(); return; }
  if (KEY_ROWS.includes(e.code)) press(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyE') trigger.hand = true;
  else if (e.code === 'KeyF') trigger.pick = true;
  else if (e.code === 'KeyR') again();
  else if (e.code === 'Space') { if (!goOn()) trigger.hug = true; e.preventDefault(); }   // 비운 방이나 쓰러진 뒤가 아니면 파란 팔을 붙잡습니다(붙잡은 채면 메칩니다)
  else if (e.code === 'KeyG') setRule('guide', !RULES.guide);
  else if (e.code === 'KeyV' && play.dev) setRule('debug', !RULES.debug);
  else if (e.code === 'KeyB' && play.dev) setRule('spacing', !RULES.spacing);
  else if (e.code === 'KeyM') ACTS.sound();
  else if (e.code === 'KeyI') ACTS.night();
});
addEventListener('keyup', e => {
  if (e.key === 'Meta') held.clear();         // 맥에서는 Cmd를 누른 동안 뗀 키의 소식이 오지 않습니다
  held.delete(e.code);
  pressed.on.delete(e.code);
});

/* ───────── 마우스 ───────── */
function spot(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / world.scale, y: (e.clientY - r.top) / world.scale };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  document.activeElement?.blur();             // 이제부터 키보드는 단추가 아니라 게임의 것입니다
  if (e.pointerType === 'touch') { touchDown(e); return; }
  if (e.button === 2) { Object.assign(pointer, { at: spot(e), seen: true, inside: true, touch: false }); press('RightClick'); trigger.kick = true; return; }   // 우클릭: 파란 팔 꺾기
  if (e.button) return;
  Object.assign(pointer, { at: spot(e), seen: true, inside: true, touch: false, down: true });
  press('Click');
  trigger.tap = true;
});
addEventListener('pointermove', e => {        // 싸움터 밖에서도 그쪽을 봅니다
  if (e.pointerType === 'touch') { touchMove(e); return; }
  Object.assign(pointer, { at: spot(e), seen: true, inside: e.target === canvas, touch: false });
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (e.pointerType === 'touch') touchUp(e); else if (e.button === 2) pressed.on.delete('RightClick'); else if (!e.button) pointer.down = false; });

/* ───────── 터치 ───────── */
function touchDown(e) {
  const at = spot(e), side = at.x < world.w / 2 ? 'walk' : 'hit';
  pointer.touch = true;
  if (!thumbs[side]) thumbs[side] = { id: e.pointerId, x0: at.x, y0: at.y, x: at.x, y: at.y };
}
function touchMove(e) {
  for (const [side, t] of Object.entries(thumbs)) {
    if (t?.id !== e.pointerId) continue;
    Object.assign(t, spot(e));
    const dx = t.x - t.x0, dy = t.y - t.y0, far = Math.hypot(dx, dy), k = far > 6 ? Math.min(1, far / 50) / far : 0;
    if (side === 'walk') Object.assign(stick, { x: dx * k, y: dy * k });
  }
}
function touchUp(e) {
  if (thumbs.walk?.id === e.pointerId) { thumbs.walk = null; stick.x = stick.y = 0; }
  if (thumbs.hit?.id === e.pointerId) {
    if (e.type === 'pointerup') trigger.tap = true;
    thumbs.hit = null;
  }
}

addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
