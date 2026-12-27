// 밸런스 조절의 조절판: 왼쪽에서 내 무기와 몸을, 오른쪽에서 나올 적과 적마다의 값을 고칩니다. 고친 값은 브라우저에 남고, 언제든 되돌릴 수 있습니다

const TUNE_KEY = 'jc-close-combat-lab.tune', PANEL_KEY = 'jc-close-combat-lab.panel', BASE_KEY = 'jc-close-combat-lab.base';
// path는 FOES의 값이 있는 자리, only는 그 값이 있는 적만
const FOE_KNOBS = [
  { path: ['hp'], label: '버티는 수', min: 1, max: 30, step: 1, unit: '대' },
  { path: ['hurt'], label: '내가 맞으면 깎이는 수', min: 1, max: 30, step: 1, unit: '대' },
  { path: ['daze'], label: '경직되는 시간', min: 0, max: 5, step: 0.05, unit: '초' },
  { path: ['walk'], label: '걷는 속도', min: 0, max: 600, step: 10 },
  { path: ['wind', 0], label: '당기는 시간', min: 0.05, max: 4, step: 0.01, unit: '초' },
  { path: ['out', 0], label: '뻗는 시간', min: 0.02, max: 3, step: 0.01, unit: '초', except: ['gun', 'rifle'] },
  { path: ['back', 0], label: '거두는 시간', min: 0.05, max: 5, step: 0.01, unit: '초' },
  { path: ['near'], label: '공격을 시작하는 거리', min: 40, max: 1000, step: 5 },
  { path: ['step'], label: '내딛는 거리', min: 0, max: 1000, step: 5, except: ['gun', 'rifle'] },
  { path: ['reach'], label: '팔 길이', min: 30, max: 400, step: 5, only: ['fist', 'knife'] },
  { path: ['arc'], label: '휘두르는 각도', min: 0.06, max: 3.14, step: 0.02, only: ['bat', 'katana'], show: v => `${Math.round(v * 2 / TAU * 360)}도` },
  { path: ['track'], label: '겨눈 채 따라오는 빠르기', min: 0, max: 60, step: 1, only: ['gun', 'rifle'] },
  { path: ['lock'], label: '쏘기 전 조준이 멈추는 시간', min: 0, max: 2, step: 0.02, unit: '초', only: ['gun', 'rifle'] },
  { path: ['ammo'], label: '뺏은 총의 총탄 수', min: 1, max: 60, step: 1, unit: '발', only: ['gun', 'rifle'] },
  { path: ['ammo'], label: '뺏은 일본도의 내구도', min: 1, max: 60, step: 1, unit: '번', only: ['katana'] },
  { path: ['ammo'], label: '뺏은 몽둥이의 내구도', min: 1, max: 60, step: 1, unit: '번', only: ['bat'] },
  { path: ['clip'], label: '재장전 전에 쏘는 수', min: 1, max: 30, step: 1, unit: '발', only: ['gun', 'rifle'] },
  { path: ['burst'], label: '한 번에 이어 쏘는 수', min: 1, max: 10, step: 1, unit: '발', only: ['rifle'] },
  { path: ['rate'], label: '이어 쏘는 간격', min: 0.03, max: 0.5, step: 0.01, unit: '초', only: ['rifle'] },
  { path: ['spread'], label: '이어 쏠 때 좌우로 흔들리는 각도', min: 0, max: 0.5, step: 0.01, only: ['rifle'], show: v => `${Math.round(v / TAU * 360)}도` },
  { path: ['reload'], label: '재장전하는 시간', min: 0.2, max: 6, step: 0.1, unit: '초', only: ['gun', 'rifle'] },
];
const RULE_KNOBS = [
  { path: ['rush'], label: '동시에 덤비는 수', min: 0, max: 30, step: 1, unit: '명' },
  { path: ['beat'], label: '공격 사이의 간격', min: 0, max: 8, step: 0.05, unit: '초' },
  { path: ['lead'], label: '내 걸음을 내다보기', min: 0, max: 2, step: 0.05, unit: '배' },
  { path: ['slow'], label: '베인 적의 빠르기', min: 0.05, max: 1, step: 0.05, unit: '배' },
  { path: ['lie'], label: '넘어져 누워 있는 시간', min: 0, max: 8, step: 0.1, unit: '초' },
];
const BODY_KNOBS = [                          // 내 몸
  { path: ['hp'], label: '체력', min: 1, max: 30, step: 1, unit: '대' },
  { path: ['speed'], label: '걷는 속도', min: 50, max: 600, step: 10 },
];
const ARM_KNOB = { path: ['arm'], label: '팔 길이 (잽 = 반격)', min: 40, max: 300, step: 1 };
const GRIP_KNOBS = [                          // 내 반격과 붙잡기. 모든 적에게 같습니다
  { path: ['gape'], label: '반격 가능한 시간', min: 0, max: 3, step: 0.01, unit: '초' },
  { path: ['shield'], label: '인간 방패가 버티는 시간', min: 0.5, max: 60, step: 0.5, unit: '초' },
  { path: ['hold'], label: '팔을 꺾어 붙드는 시간', min: 0.5, max: 60, step: 0.5, unit: '초' },
  { path: ['shaken'], label: '뿌리쳐져 굳는 시간', min: 0, max: 3, step: 0.05, unit: '초' },
];
const COUNT_KNOB = type => ({ path: [type], label: `${FOES[type].name}`, min: 0, max: 20, step: 1, unit: '명' });

const read = (o, path) => path.reduce((v, key) => v[key], o);
const write = (o, path, v) => { read(o, path.slice(0, -1))[path.at(-1)] = v; };
const SHELVES = [                             // 저장하고 되돌리는 단위. more는 패널에 슬라이더가 없는 값입니다
  ...Object.keys(FOES).map(id => ({ id, o: FOES[id], knobs: FOE_KNOBS.filter(k => k.only ? k.only.includes(id) : !k.except?.includes(id)) })),
  { id: 'lab', o: RULES, knobs: [ARM_KNOB, ...GRIP_KNOBS, ...RULE_KNOBS], more: [{ path: ['guide'] }, { path: ['debug'] }, { path: ['spacing'] }, { path: ['immortal'] }, { path: ['endless'] }] },
  { id: 'me', o: ME, knobs: BODY_KNOBS },
  { id: 'count', o: LINEUP, knobs: Object.keys(FOES).map(COUNT_KNOB) },
  { id: 'view', o: view, knobs: [], more: [{ path: ['speed'], min: 0.1, max: 1.6 }, { path: ['zoom'], min: 0.6, max: 1.5 }] },   // 위쪽 도구의 게임 빠르기와 확대
];
for (const shelf of SHELVES) shelf.base = structuredClone(shelf.o);   // 처음 값

const specsOf = ({ knobs, more = [] }) => [...knobs, ...more];

/* 고치지 않은 것까지 모든 값을 통째로 남깁니다. 그래서 코드의 처음 값이 바뀌어도 쓰던 값이 그대로입니다.
   id와 path가 저장된 이름이니, 코드를 고칠 때 바꾸지 않습니다. 지금 코드에 없는 이름도 지우지 않고 둡니다. */
let kept = {};
function saveTune() {
  for (const shelf of SHELVES) for (const { path } of specsOf(shelf)) (kept[shelf.id] ??= {})[path.join('.')] = read(shelf.o, path);
  remember(TUNE_KEY, JSON.stringify(kept));
}
/* 코드의 처음 값을 바꿨을 때, 저장된 값 중 손대지 않은 예전 처음 값만 새 값으로 옮깁니다. 한 번만 하므로, 나중에 슬라이더로 예전 값을 골라도 그대로 남습니다. */
const OLD_WIND = { fist: 0.42, knife: 0.45, bat: 0.7, katana: 0.62, gun: 0.75 };
function moveOld() {
  if (kept.lab?.hold === 3) kept.lab.hold = RULES.hold;   // 붙잡은 적이 거의 못 빠져나오게 하면서, 손대지 않은 예전 처음 값만 옮깁니다
  if (kept.gun?.ammo === 6) kept.gun.ammo = FOES.gun.ammo;   // 총탄을 3발로 줄이면서, 손대지 않은 예전 처음 값만 옮깁니다
  if (kept.bat?.arc === 2.3) kept.bat.arc = FOES.bat.arc;   // 몽둥이를 부채꼴로 바꾸면서, 손대지 않은 예전 처음 값만 새 값으로 옮깁니다
  if (kept.count?.dart && kept.count.gun === undefined) kept.count.gun = kept.count.dart;   // 던지는 칼이 나오던 수만큼 권총이 나옵니다
  let base = null;
  try { base = JSON.parse(recall(BASE_KEY)); } catch {}
  for (const [id, was] of Object.entries(OLD_WIND)) {   // 당기는 시간을 모두 0.8초로. 맞춰 둔 값을 기본값으로 삼았으면 그것도 옮깁니다
    const own = kept[id], v = own?.['wind.0'];
    if (v === was || v !== undefined && v === base?.[id]?.['wind.0']) own['wind.0'] = FOES[id].wind[0];
    if (base?.[id]) delete base[id]['wind.0'];
  }
  if (base) remember(BASE_KEY, JSON.stringify(base));
  kept.moved = 1;
}
function toughen() {                          // 주먹으로 한 대씩 더 버티게 하면서, 맞춰 둔 값도 하나씩 올립니다
  let base = null;
  try { base = JSON.parse(recall(BASE_KEY)); } catch {}
  for (const id of Object.keys(FOES)) for (const own of [kept[id], base?.[id]]) if (typeof own?.hp === 'number') own.hp++;
  if (base) remember(BASE_KEY, JSON.stringify(base));
  kept.moved = 2;
}
function loadTune() {
  try { kept = JSON.parse(recall(TUNE_KEY)) ?? {}; } catch {}
  if (!(kept.moved >= 1)) moveOld();
  if (!(kept.moved >= 2)) toughen();
  if (!(kept.moved >= 3)) { if (kept.katana) kept.katana.ammo = FOES.katana.ammo; kept.moved = 3; }   // 일본도의 내구도를 10으로 올리면서, 저장된 값도 한 번 옮깁니다
  if (!(kept.moved >= 4)) {                   // 일본도를 넓게 휘두르는 대신 좁게 내려치게 하면서, 저장된 각도도 한 번 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    if (kept.katana) kept.katana.arc = FOES.katana.arc;
    if (base?.katana) { delete base.katana.arc; remember(BASE_KEY, JSON.stringify(base)); }
    kept.moved = 4;
  }
  if (!(kept.moved >= 5)) {                   // 일본도가 조금 더 멀리서 공격하게 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    if (kept.katana?.near === 170) kept.katana.near = FOES.katana.near;
    if (base?.katana?.near === 170) { delete base.katana.near; remember(BASE_KEY, JSON.stringify(base)); }
    kept.moved = 5;
  }
  if (!(kept.moved >= 6)) {                   // 일본도와 권총이 한 번에 쓰러뜨리지 않게 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const id of ['katana', 'gun']) {
      if (kept[id]?.hurt === 4) kept[id].hurt = FOES[id].hurt;
      if (base?.[id]?.hurt === 4) delete base[id].hurt;
    }
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 6;
  }
  if (!(kept.moved >= 10)) { if (kept.lab) delete kept.lab.chase; kept.moved = 10; }   // 반격 거리(chase)는 팔 길이(arm)로 합쳐져 없어졌습니다
  if (!(kept.moved >= 11)) { if (kept.lab?.arm === 90) kept.lab.arm = kept.fist?.reach ?? RULES.arm; kept.moved = 11; }   // 내 팔 길이를 맨손인 적과 같게 하면서, 손대지 않은 예전 처음 값만 옮깁니다
  if (!(kept.moved >= 12)) {                  // 총구가 나를 따라오다가 더 오래 멈추게 하면서, 손대지 않은 예전 처음 값과 따라오지 않게 해 둔 값을 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const own of [kept.gun, base?.gun]) if (own) {
      if (own.lock === 0.3) own.lock = FOES.gun.lock;
      if (own.track === 0) own.track = FOES.gun.track;
    }
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 12;
  }
  if (!(kept.moved >= 13)) {                  // 내 팔 길이의 처음 값을 75로 줄이면서, 손대지 않은 예전 처음 값(맨손인 적의 팔 길이)만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const own of [kept, base]) if (own?.lab && [104, own.fist?.reach].includes(own.lab.arm)) own.lab.arm = RULES.arm;
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 13;
  }
  if (!(kept.moved >= 14)) { if (kept.view) kept.view.zoom = fight.zoom; kept.moved = 14; }   // 확대의 처음 값을 0.8배로 바꾸면서, 저장된 값도 한 번 옮깁니다
  if (!(kept.moved >= 15)) {                  // 일본도의 범위와 폭, 몽둥이의 폭을 줄이고 총이 겨누기 시작한 곳에 그대로 쏘게(따라오지 않게) 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    const was = { katana: { near: 185, arc: 0.22 }, bat: { arc: 1.2 }, gun: { track: 14 } };
    for (const own of [kept, base]) if (own) for (const [id, old] of Object.entries(was)) for (const [key, value] of Object.entries(old)) if (own[id]?.[key] === value) own[id][key] = FOES[id][key];
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 15;
  }
  if (!(kept.moved >= 16)) {                  // 체력을 두 배로 올리고 총을 넷 깎게 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    const was = { fist: { hp: 4 }, knife: { hp: 4 }, bat: { hp: 5 }, katana: { hp: 4 }, gun: { hp: 4, hurt: 2 } };
    for (const own of [kept, base]) if (own) {
      for (const [id, old] of Object.entries(was)) for (const [key, value] of Object.entries(old)) if (own[id]?.[key] === value) own[id][key] = FOES[id][key];
      if (own.me?.hp === 5) own.me.hp = ME.hp;
    }
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 16;
  }
  if (!(kept.moved >= 17)) {                  // 총탄(3 → 6)과 한 번에 쏘는 수(2 → 4)를 두 배로 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const own of [kept.gun, base?.gun]) if (own) { if (own.ammo === 3) own.ammo = FOES.gun.ammo; if (own.clip === 2) own.clip = FOES.gun.clip; }
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 17;
  }
  if (!(kept.moved >= 18)) {                  // 몽둥이가 깎는 수를 1 → 2로 올리면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const own of [kept.bat, base?.bat]) if (own?.hurt === 1) own.hurt = FOES.bat.hurt;
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 18;
  }
  if (!(kept.moved >= 19)) {                  // 몽둥이 적의 체력을 다른 적과 같게(10 → 8) 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const own of [kept.bat, base?.bat]) if (own?.hp === 10) own.hp = FOES.bat.hp;
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 19;
  }
  if (!(kept.moved >= 20)) {                  // 적의 체력을 반으로(8 → 4) 하면서, 손대지 않은 예전 처음 값만 옮깁니다
    let base = null;
    try { base = JSON.parse(recall(BASE_KEY)); } catch {}
    for (const id of ['fist', 'knife', 'bat', 'katana', 'gun']) for (const own of [kept[id], base?.[id]]) if (own?.hp === 8) own.hp = FOES[id].hp;
    if (base) remember(BASE_KEY, JSON.stringify(base));
    kept.moved = 20;
  }
  for (const shelf of SHELVES) for (const { path, min = -Infinity, max = Infinity } of specsOf(shelf)) {
    const v = kept[shelf.id]?.[path.join('.')];
    if (typeof v === typeof read(shelf.o, path)) write(shelf.o, path, typeof v === 'number' ? clamp(v, min, max) : v);
  }
  saveTune();
}
const TUNED = [...Object.keys(FOES), 'lab', 'me'];  // 기본값으로 삼는 것: 적마다의 값과 전체의 슬라이더. 나올 적의 수, 무적, 화면 설정은 아닙니다
const tuned = () => Object.fromEntries(TUNED.map(id => { const { o, knobs } = SHELVES.find(s => s.id === id); return [id, Object.fromEntries(knobs.map(({ path }) => [path.join('.'), read(o, path)]))]; }));
/* 맞춰 둔 값을 기본값으로 삼습니다. 이 기능이 생긴 뒤 처음 열 때 한 번만, 그때 저장돼 있던 값을 BASE_KEY에 남깁니다. 저장된 값이 없으면 코드의 처음 값이 기본값입니다. */
function setBase(used) {
  if (recall(BASE_KEY) === null) remember(BASE_KEY, JSON.stringify(used ? tuned() : {}));
  let base = {};
  try { base = JSON.parse(recall(BASE_KEY)) ?? {}; } catch {}
  if (base.lab?.hold === 3) delete base.lab.hold;
  if (base.gun?.ammo === 6) delete base.gun.ammo;
  if (base.katana) delete base.katana.ammo;   // 내구도의 기본값은 늘 코드의 값입니다
  for (const id of TUNED) { const shelf = SHELVES.find(s => s.id === id); for (const { path } of shelf.knobs) { const v = base[id]?.[path.join('.')]; if (typeof v === 'number') write(shelf.base, path, v); } }
}
const used = recall(TUNE_KEY) !== null;
loadTune();
setBase(used);

/* ───────── 슬라이더 ───────── */
let picked = 'fist';
function knob(shelf, spec, changed) {
  const row = document.createElement('label'), name = document.createElement('span'), value = document.createElement('output'), undo = document.createElement('button'), bar = document.createElement('input');
  row.className = 'knob';
  name.textContent = spec.label;
  Object.assign(bar, { type: 'range', min: spec.min, max: spec.max, step: spec.step });
  const base = read(shelf.base, spec.path), say = v => spec.show ? spec.show(v) : `${+v.toFixed(2)}${spec.unit ?? ''}`;
  Object.assign(undo, { type: 'button', className: 'undo', textContent: `↺ ${say(base)}`, title: '기본값으로 되돌리기', ariaLabel: `${spec.label} 기본값 ${say(base)}로 되돌리기` });
  const show = () => {
    const v = read(shelf.o, spec.path);
    bar.value = v;
    value.textContent = say(v);
    row.classList.toggle('changed', v !== base);
  };
  const set = v => { const before = read(shelf.o, spec.path); write(shelf.o, spec.path, v); show(); saveTune(); changed?.(spec, v - before); };
  bar.addEventListener('input', () => set(+bar.value));
  undo.addEventListener('click', e => { e.preventDefault(); set(base); if (e.detail) undo.blur(); });   // 고친 값에만 보입니다
  row.append(name, undo, value, bar);
  show();
  return row;
}
const shelfOf = id => SHELVES.find(s => s.id === id);
function heal(type) { for (const foe of fight.foes) if (foe.type === type) foe.hp = foe.full = foe.def.hp; }   // 서 있는 적에게도 곧바로 적용합니다
function mend() { const { me } = fight; if (me && !fight.lost && me.full !== ME.hp) Object.assign(me, { hp: ME.hp, full: ME.hp, shown: ME.hp, last: ME.hp, sore: 0 }); }   // 고친 체력을 곧바로 가득 채웁니다
function showFoe(type) {
  picked = type;
  for (const b of $('foeTabs').children) b.ariaPressed = String(b.dataset.foe === type);
  const shelf = shelfOf(type);
  $('foeKnobs').replaceChildren(...shelf.knobs.map(k => knob(shelf, k, ({ path }) => { if (path[0] === 'hp') heal(type); if (path[0] === 'ammo') for (const foe of fight.foes) if (foe.type === type) foe.rounds = foe.def.ammo;
    if (path[0] === 'clip') for (const foe of fight.foes) if (foe.type === type) Object.assign(foe, { clip: foe.def.clip, reload: 0 }); })));
}
function buildPanel() {
  $('foeTabs').replaceChildren(...Object.keys(FOES).map(type => {
    const b = document.createElement('button');
    b.dataset.foe = type;
    b.textContent = FOES[type].name;
    b.addEventListener('click', () => showFoe(type));
    return b;
  }));
  showFoe(picked);
  $('guide').checked = RULES.guide;
  $('debug').checked = RULES.debug;
  $('spacing').checked = RULES.spacing;
  $('bodyKnobs').replaceChildren(...BODY_KNOBS.map(k => knob(shelfOf('me'), k, mend)), knob(shelfOf('lab'), ARM_KNOB));
  $('gripKnobs').replaceChildren(...GRIP_KNOBS.map(k => knob(shelfOf('lab'), k)));
  $('immortal').checked = RULES.immortal;
  $('endless').checked = RULES.endless;
  $('ruleKnobs').replaceChildren(...RULE_KNOBS.map(k => knob(shelfOf('lab'), k)));
  $('countKnobs').replaceChildren(...shelfOf('count').knobs.map(k => knob(shelfOf('count'), k, ({ path }, by) => changeLineup(path[0], by))));
}
function reset(ids) {
  for (const id of ids) { const shelf = shelfOf(id); for (const { path } of specsOf(shelf)) write(shelf.o, path, read(shelf.base, path)); if (FOES[id]) heal(id); }
  mend();
  applyView();
  saveTune();
  buildPanel();
  showTools();
  if (ids.includes('count')) callFoes();
}
$('resetFoe').addEventListener('click', () => reset([picked]));
$('resetAll').addEventListener('click', () => reset(SHELVES.map(s => s.id)));
$('resetMine').addEventListener('click', () => {
  for (const [id, list] of [['me', BODY_KNOBS], ['lab', [ARM_KNOB, ...GRIP_KNOBS]]]) for (const { path } of list) write(shelfOf(id).o, path, read(shelfOf(id).base, path));
  reset([]);
});
$('callFoes').addEventListener('click', callFoes);
$('copyTune').addEventListener('click', async () => {   // 코드의 처음 값으로 옮길 수 있게 글로 복사합니다
  const text = JSON.stringify(tuned());
  try { await navigator.clipboard.writeText(text); put($('copyTune'), '복사했습니다'); setTimeout(() => put($('copyTune'), '지금 값 복사'), 1500); } catch { prompt('복사하세요', text); }
});
function setRule(id, on) { RULES[id] = $(id).checked = on; saveTune(); }   // 키로 켜고 끄는 것: G는 공격 예고, V는 반격 판정, B는 거리 원
for (const id of ['guide', 'debug', 'spacing', 'immortal', 'endless']) $(id).addEventListener('change', e => { RULES[id] = e.target.checked; saveTune(); });

/* ───────── 열고 닫기, 멈추기 ───────── */
let panelOpen = (recall(PANEL_KEY) ?? (innerWidth > 820 ? '1' : '0')) === '1';   // 보이는 것은 밸런스 조절에서만입니다(showSides)
function setPanel(on) {
  panelOpen = on;
  fight.tuning = false;
  showSides();
  remember(PANEL_KEY, on ? '1' : '0');
  document.querySelector('[data-act=panel]').ariaPressed = String(on);
}
// 패널을 만지는 동안에는 싸움이 멈춥니다. 마우스는 올려 두기만 해도, 터치는 패널을 누른 뒤 싸움터를 누를 때까지입니다
const PANELS = [$('mine'), $('panel')], onPanel = el => PANELS.some(p => p.contains(el));
for (const p of PANELS) {
  p.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') fight.tuning = true; });
  p.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !e.buttons) fight.tuning = false; });
  for (const type of ['pointerup', 'click']) p.addEventListener(type, e => { if (e.target.matches('input') && (type === 'pointerup' || e.detail)) e.target.blur(); });   // 마우스로 만진 뒤의 키는 게임의 것입니다
}
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') fight.tuning = onPanel(e.target); }, true);
addEventListener('pointerup', e => { if (e.pointerType !== 'touch') fight.tuning = onPanel(document.elementFromPoint(e.clientX, e.clientY)); });

buildPanel();
document.querySelector('[data-act=panel]').ariaPressed = String(panelOpen);
