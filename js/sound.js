// 효과음

/* ───────── 소리 ─────────
   음원 파일 없이 Web Audio로 그때그때 만들어 냅니다.
   브라우저는 첫 클릭이나 키 입력 뒤에야 소리를 허용하므로, 그때 wakeAudio로 준비합니다. */
const SOUND_KEY = 'jc-close-combat-lab.muted';
const VOLUME = 0.5;                           // 기본 음량 (0~1). 위쪽 도구의 '소리'가 여기에 곱해집니다
const LOUD_KEY = 'jc-close-combat-lab.loud';
const LOUDS = [0, 0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1, 1.25, 1.5];   // 고를 수 있는 음량 배율. 작을수록 잘게 나눕니다
const ROOM = 0.22;                            // 방의 울림이 섞이는 양 (0~1)
let audio = null, master = null, hiss = null, muted = false, loud = 1;
let drift = 1;                                 // 같은 소리도 칠 때마다 높이가 조금씩 다릅니다
try { muted = localStorage.getItem(SOUND_KEY) === '1'; } catch {}
const nearLoud = v => LOUDS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
try { const v = parseFloat(localStorage.getItem(LOUD_KEY)); if (Number.isFinite(v)) loud = nearLoud(v); } catch {}
const masterLevel = () => muted ? 0 : VOLUME * loud;

function wakeAudio() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    buildMixer(new Ctx());
  }
  if (audio.state === 'suspended') audio.resume();
}

function buildMixer(ctx) {
  audio = ctx;
  hiss = makeNoise(1, () => 1);
  master = audio.createGain();
  master.gain.value = masterLevel();
  const press = audio.createDynamicsCompressor();   // 여럿이 한꺼번에 울려도 찢어지지 않게 누릅니다
  press.connect(audio.destination);
  master.connect(press);
  // 작은 방의 짧고 어두운 울림입니다. 소리들이 한 공간에서 나는 것처럼 묶어 줍니다.
  const room = audio.createConvolver(), dark = audio.createBiquadFilter(), wet = audio.createGain();
  room.buffer = makeNoise(0.6, k => (1 - k) ** 5);
  dark.frequency.value = 2200;
  wet.gain.value = ROOM;
  master.connect(room).connect(dark).connect(wet).connect(press);
}

function makeNoise(seconds, shape) {
  const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * seconds), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
  return buffer;
}

// rise초 동안 차올랐다가 duration이 끝날 때까지 잦아드는 음량 조절기입니다.
function swell(volume, duration, delay, rise) {
  const gain = audio.createGain(), t = audio.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  gain.connect(master);
  return gain;
}

/* ── 재료 ──
   전자음처럼 들리지 않도록 square나 sawtooth 파형은 쓰지 않고, 음이 크게 미끄러지지도 않습니다. */

// 공기: 걸러 낸 잡음입니다. 바람과 옷자락을 맡습니다.
function air(duration, pitch, volume, { to = pitch, kind = 'lowpass', q = 0.7, rise = 0.002, delay = 0 } = {}) {
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), t = audio.currentTime + delay;
  source.buffer = hiss;
  source.loop = true;
  filter.type = kind;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(pitch * drift, t);
  filter.frequency.exponentialRampToValueAtTime(to * drift, t + duration);
  source.connect(filter).connect(swell(volume, duration, delay, rise));
  source.start(t, Math.random() * 0.9);
  source.stop(t + duration);
}

function hum(pitch, to, duration, volume, delay, rise) {
  const osc = audio.createOscillator(), t = audio.currentTime + delay;
  osc.frequency.setValueAtTime(pitch * drift, t);
  osc.frequency.exponentialRampToValueAtTime(to * drift, t + duration);
  osc.connect(swell(volume, duration, delay, rise));
  osc.start(t);
  osc.stop(t + duration);
}

// 몸통: 가슴께에서 울리는 낮은 쿵 소리입니다.
const thump = (pitch, duration, volume, delay = 0) => hum(pitch, pitch * 0.6, duration, volume, delay, 0.004);

// 물체: 부딪친 것이 제 몸으로 우는 소리입니다. 배음이 어긋나 있어 음정이 아니라 재질로 들립니다.
const METAL = [1, 1.51, 2.32, 3.17], WOOD = [1, 1.83, 2.71];
const knock = (body, pitch, duration, volume, delay = 0) => body.forEach((ratio, i) =>
  hum(pitch * ratio, pitch * ratio, duration / (1 + i * 0.6), volume / (1 + i), delay, 0.001));

// 걸쇠: 쇠붙이가 짧게 맞물리는 소리입니다.
function latch(pitch, volume, delay = 0) {
  air(0.025, pitch * 2.5, volume, { kind: 'bandpass', delay });
  knock(METAL, pitch, 0.035, volume * 0.3, delay);
}

// 딸깍: 음정 없이 잡음만으로 내는 마찰과 맞물림입니다. 닿는 순간, 몸통, 조금 늦은 두 번째 닿음이 매번 다르게 어긋나서 기계음처럼 들리지 않습니다.
function clack(pitch, volume, delay = 0) {
  const vary = k => 1 + (Math.random() - 0.5) * k, late = delay + 0.009 + Math.random() * 0.014;
  air(0.014, pitch * 2.6 * vary(0.3), volume * 0.55, { kind: 'highpass', rise: 0.001, delay });
  air(0.045 * vary(0.4), pitch * vary(0.25), volume, { to: pitch * 0.6, kind: 'bandpass', q: 1.1, delay });
  air(0.07, 330 * vary(0.3), volume * 0.8, { to: 140, delay });
  air(0.03, pitch * 1.5 * vary(0.4), volume * 0.45, { kind: 'bandpass', q: 0.9, delay: late });
}

const sound = {
  swing() { air(0.2, 700, 0.6, { to: 1100, kind: 'bandpass', rise: 0.06 }); },            // 상대의 주먹이나 무기가 날아옴
  punch() { air(0.1, 900, 0.45, { to: 1300, kind: 'bandpass', rise: 0.03 }); },
  land() { thump(105, 0.09, 0.6); air(0.04, 900, 0.35, { to: 400 }); },
  stab() { thump(120, 0.08, 0.8); air(0.07, 420, 0.7, { to: 180 }); },                   // 칼이 푹 박힘
  crate() { knock(WOOD, 480, 0.06, 0.4); knock(WOOD, 720, 0.04, 0.25, 0.03); air(0.08, 1800, 0.35, { to: 600, kind: 'bandpass', q: 0.8 }); },   // 배경의 나무 상자가 부서짐
  bottle() { for (const [pitch, delay] of [[3100, 0], [4300, 0.025], [3700, 0.06]]) knock(METAL, pitch, 0.09, 0.14, delay); air(0.09, 6200, 0.35, { kind: 'highpass' }); },   // 배경의 병이 깨짐
  barrel() { knock(WOOD, 260, 0.09, 0.5); knock(WOOD, 390, 0.06, 0.35, 0.03); knock(METAL, 900, 0.12, 0.12, 0.05); thump(95, 0.1, 0.4); },   // 나무통이 벌어지고 쇠테가 떨어짐
  sack() { thump(110, 0.07, 0.45); air(0.35, 3200, 0.3, { to: 1600, kind: 'bandpass', q: 0.6, rise: 0.03, delay: 0.02 }); },   // 자루가 터지고 알갱이가 쏟아짐
  paper() { for (let i = 0; i < 4; i++) air(0.06, anyOf(2200, 3800), 0.25 / (i + 1) + 0.06, { kind: 'bandpass', q: 0.9, rise: 0.015, delay: i * 0.055 }); },   // 종이가 푸드덕 날림
  gut() { thump(58, 0.24, 1); thump(135, 0.07, 0.8); air(0.1, 520, 0.9, { to: 130 }); knock(WOOD, 150, 0.06, 0.3); },   // 배에 푹, 자루까지 박힘
  pull() { knock(WOOD, 240, 0.04, 0.35); air(0.07, 700, 1, { to: 2200, kind: 'bandpass', q: 1.2 }); thump(110, 0.08, 0.6); air(0.24, 800, 0.35, { to: 200, delay: 0.06, rise: 0.02 }); },   // 팍 뽑힘
  drag() { air(0.17, 260, 0.7, { to: 620, kind: 'bandpass', q: 1.6, rise: 0.12 }); },      // 버티는 것을 억지로 끌어냄
  wring() {                                    // 박은 칼을 비틂: 우두둑 하고 뼈에 걸리고, 살이 질척하게 감기다가, 뽑히기 직전까지 조여 옵니다
    thump(72, 0.16, 1);
    for (const [at, pitch, loud] of [[0, 310, 0.9], [0.035, 420, 0.6], [0.06, 260, 1], [0.105, 370, 0.7], [0.135, 300, 0.85], [0.185, 450, 0.5]]) {
      const delay = at + Math.random() * 0.012, tone = pitch * (0.85 + Math.random() * 0.3);
      knock(WOOD, tone, 0.035, loud * 0.45, delay);
      air(0.022, tone * 6, loud * 0.9, { kind: 'bandpass', q: 1.4, delay });
    }
    air(0.12, 900, 0.9, { to: 280, kind: 'bandpass', q: 3, rise: 0.03 });
    air(0.14, 320, 0.9, { to: 1000, kind: 'bandpass', q: 3, rise: 0.08, delay: 0.11 });
    thump(95, 0.09, 0.7, 0.13);
  },
  rip() { air(0.2, 2600, 1, { to: 420, kind: 'bandpass', q: 0.5 }); air(0.1, 5200, 0.35, { kind: 'highpass' }); thump(85, 0.16, 0.9); air(0.22, 700, 0.35, { to: 200, delay: 0.09, rise: 0.03 }); },   // 팍 찢어지고 바닥에 후두둑
  sheathe() { air(0.5, 1500, 0.16, { to: 2600, kind: 'bandpass', q: 1.4, rise: 0.2 }); },    // 납도: 칼등이 칼집을 스르륵 타고 들어감
  seated() { clack(1250, 0.55); thump(150, 0.05, 0.3, 0.004); },                            // 코등이가 칼집에 딸깍 닿음
  cracked() { knock(WOOD, 520, 0.16, 1); knock(WOOD, 900, 0.09, 0.7, 0.025); air(0.07, 2600, 0.9, { to: 700, kind: 'bandpass', q: 0.9 }); thump(120, 0.08, 0.6); },   // 몽둥이가 우지끈 부러짐
  snapped() { knock(METAL, 1900, 0.4, 0.55); knock(METAL, 2650, 0.22, 0.35, 0.03); air(0.05, 4800, 0.8, { to: 2000, kind: 'bandpass', q: 1.1 }); thump(150, 0.06, 0.5); },   // 일본도가 쨍 하고 부러짐
  swish() { air(0.12, 2400, 0.6, { to: 5200, kind: 'bandpass', q: 1.1, rise: 0.03 }); air(0.09, 900, 0.3, { to: 1700, kind: 'bandpass', rise: 0.025 }); },   // 짧은 칼로 쉭 그음
  slash() { air(0.16, 2600, 0.7, { to: 5200, kind: 'bandpass', q: 0.9, rise: 0.05 }); air(0.14, 700, 0.5, { to: 1500, kind: 'bandpass', rise: 0.05 }); },   // 긴 날이 공기를 가름
  cut() { air(0.09, 5200, 0.7, { to: 2200, kind: 'bandpass', q: 0.8 }); knock(METAL, 2100, 0.05, 0.12); air(0.28, 1300, 0.35, { to: 300, delay: 0.05, rise: 0.02 }); },   // 날이 스치고 솟구침
  shot() { air(0.05, 5200, 1, { to: 1800, kind: 'highpass' }); air(0.16, 2400, 1, { to: 240 }); thump(120, 0.1, 1); thump(62, 0.2, 0.9); air(0.4, 700, 0.3, { to: 140, delay: 0.05, rise: 0.02 }); },   // 탕
  heave() { air(0.22, 420, 1, { to: 1500, kind: 'bandpass', q: 0.9, rise: 0.07 }); air(0.16, 180, 0.8, { to: 420, rise: 0.06 }); },   // 온몸으로 크게 휘두름
  whip() { knock(METAL, 820, 0.09, 0.45); thump(78, 0.2, 1); knock(WOOD, 260, 0.07, 0.7); air(0.06, 1500, 1, { to: 350 }); },   // 쇳덩이로 머리를 후려침
  bonk(k = 1) { knock(WOOD, 330 * k, 0.09, 1); knock(WOOD, 175 * k, 0.12, 0.7); thump(84, 0.16, 0.9); air(0.05, 1100, 0.6, { to: 300 }); },   // 몽둥이로 퍽 때림. k는 높이
  clang(k = 1) { knock(METAL, 1180 * k, 0.22, 0.6); knock(METAL, 1870 * k, 0.07, 0.35); thump(92, 0.12, 1); air(0.035, 3400, 0.9, { to: 900, kind: 'bandpass', q: 0.8 }); },   // 쥔 총으로 머리를 깡 때림. k는 높이
  crack() { knock(WOOD, 620, 0.05, 0.9); knock(WOOD, 410, 0.07, 1, 0.022); knock(WOOD, 880, 0.03, 0.6, 0.05); air(0.05, 2600, 0.9, { to: 700, kind: 'bandpass', q: 0.8 }); thump(95, 0.12, 0.8, 0.02); },   // 우두둑, 목이 꺾임
  shed() { clack(1500, 0.35); air(0.16, 900, 0.22, { to: 420, kind: 'bandpass', q: 0.6, rise: 0.05, delay: 0.03 }); },   // 적의 재장전: 걸쇠를 풀고 총을 기울임
  reach() { air(0.26, 620, 0.2, { to: 1100, kind: 'bandpass', q: 0.5, rise: 0.12 }); },    // 허리춤을 뒤지는 옷자락
  seat() { air(0.07, 1300, 0.3, { to: 800, kind: 'bandpass', q: 0.7, rise: 0.045 }); clack(850, 0.6, 0.06); thump(120, 0.06, 0.3, 0.062); },   // 탄창이 미끄러져 들어가 손바닥에 턱 걸림
  draw() { air(0.11, 1500, 0.4, { to: 2300, kind: 'bandpass', q: 0.8, rise: 0.05 }); clack(1200, 0.35, 0.09); },   // 슬라이드를 스윽 당김
  shut() { clack(1050, 0.75); thump(135, 0.05, 0.35, 0.004); },                             // 놓은 슬라이드가 철컥 닫힘
  shell() { for (let i = 0, t = 0; i < 3; i++, t += 0.05 + Math.random() * 0.06) air(0.05 - i * 0.01, 4200 + Math.random() * 2600, 0.3 / (i + 1), { kind: 'bandpass', q: 7, rise: 0.001, delay: t }); },   // 탄피가 바닥에서 몇 번 튐
  dry() { latch(1100, 0.6); latch(700, 0.35, 0.05); },                                   // 빈 총의 방아쇠
  ready() { latch(1500, 0.5); },                                                          // 스쳐 보내 카운터가 준비됨
  counter() { thump(80, 0.2, 0.95); knock(WOOD, 240, 0.09, 0.5); air(0.08, 1400, 0.6, { to: 400 }); },
  tak(k = 1) { knock(WOOD, 430 * k, 0.05, 0.8); thump(120 * k, 0.06, 0.8); air(0.035, 2600 * k, 0.9, { to: 800 }); },   // 탁: 손바닥으로 손목이나 총을 쳐서 잡음. k는 높이
  rack() { air(0.07, 1800, 0.8, { to: 3400, kind: 'bandpass', q: 2, rise: 0.03 }); latch(900, 0.6, 0.05); },   // 차: 슬라이드를 당김
  snap() { latch(620, 1); knock(METAL, 1250, 0.06, 0.35); latch(1500, 0.8, 0.045); thump(170, 0.05, 0.5, 0.045); },   // 카닥: 놓은 슬라이드가 닫힘
  slam() { thump(65, 0.22, 0.95); knock(WOOD, 130, 0.09, 0.35); air(0.14, 500, 0.45, { to: 160 }); },
  wrest() { clack(820, 0.7, 0.05); air(0.13, 480, 0.8, { to: 1300, kind: 'bandpass', q: 1.1, rise: 0.05, delay: 0.06 }); knock(WOOD, 340, 0.04, 0.35, 0.13); },   // 겨눈 총을 탁 잡아 손목째 옆으로 비틂
  shrug() { air(0.15, 520, 1, { to: 1500, kind: 'bandpass', q: 0.8, rise: 0.03 }); thump(120, 0.09, 0.8, 0.02); air(0.05, 900, 0.5, { to: 400, delay: 0.02 }); },   // 잡은 팔을 옷자락째 홱 뿌리침
  slip() { air(0.12, 500, 0.3, { to: 900, rise: 0.04 }); },                              // 옷자락만 스침
  hurt() { air(0.14, 500, 0.8, { to: 200 }); thump(90, 0.22, 0.7); },
  fall() { thump(75, 0.4, 0.45); air(0.9, 500, 0.4, { to: 90 }); thump(60, 0.35, 0.3, 0.28); },
  click() { latch(500, 0.5); },
  lay() { air(0.1, 420, 0.3, { to: 260, rise: 0.04 }); clack(640, 0.45, 0.11); thump(115, 0.05, 0.35, 0.112); },   // 쥔 무기를 바닥에 달칵 내려놓음
};
const lately = {};                            // 같은 소리가 한꺼번에 겹치면 하나만 냅니다
for (const [name, play] of Object.entries(sound)) sound[name] = (...args) => {
  if (!audio || muted || audio.currentTime - (lately[name] ?? -1) < 0.028) return;
  lately[name] = audio.currentTime;
  drift = 0.94 + Math.random() * 0.12;
  play(...args);
};

function setMuted(on) {
  muted = on;
  if (master) master.gain.value = masterLevel();
  try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch {}
  for (const b of document.querySelectorAll('[data-act=sound]')) b.textContent = on ? '소리 꺼짐' : '소리 켜짐';
}
function setLoud(v) {                         // 음량 배율. 바꾸면 소리를 켜고, 어느 만큼인지 짧게 들려줍니다
  loud = nearLoud(v);
  try { localStorage.setItem(LOUD_KEY, String(loud)); } catch {}
  if (muted && loud > 0) setMuted(false);
  if (master) master.gain.value = masterLevel();
  const b = document.querySelector('#loud b');
  if (b) b.textContent = `${Math.round(loud * 100)}%`;
}
const stepLoud = dir => setLoud(LOUDS[Math.min(LOUDS.length - 1, Math.max(0, LOUDS.indexOf(loud) + dir))]);
addEventListener('pointerdown', wakeAudio, true);
addEventListener('keydown', wakeAudio, true);
