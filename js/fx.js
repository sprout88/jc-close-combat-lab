// 효과: 불꽃, 먹물, 총알 자국, 총구 가스, 빈 탄피와 탄창. 보이기만 하고 판정은 없습니다. 화면을 흔들거나 시간을 늦추지 않습니다

// sparks 불꽃, drops 튀는 먹물, stains 바닥에 떨어진 먹물 자국, trails 총알이 지나간 자국, shells 빈 탄피, smoke 총구 가스, mags 빈 탄창
const fx = {};
function clearFx() { Object.assign(fx, { sparks: [], drops: [], stains: [], trails: [], shells: [], smoke: [], mags: [] }); }
clearFx();
const TRAIL = 0.13;                           // 자국이 남는 시간
function trailAt(a, b, color) { fx.trails.push({ a, b, color, age: 0 }); breakAlong(a, b); }   // 총알이 지나간 길의 배경 소품은 부서집니다

function sparkAt(at, angle, n, color) {
  if (calm.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) {
    const to = polar(at, angle + (Math.random() - 0.5) * 2.2, 24 + Math.random() * 60);
    fx.sparks.push({ a: at, b: to, r: 2 + Math.random() * 3, color, age: 0, life: 0.2 + Math.random() * 0.25 });
  }
}

// 먹물이 angle 쪽으로 길게 튀었다가 바닥에 자국으로 남습니다
function splashAt(at, angle, n) {
  if (calm.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) {
    const wide = (Math.random() + Math.random() - 1) * 0.75, far = (22 + 118 * Math.random() ** 1.6) * (1 - Math.abs(wide) * 0.5);
    fx.drops.push({ a: at, b: polar(at, angle + wide, far), r: 0.8 + Math.random() ** 3 * 2.2, age: 0, life: 0.16 + far / 700 });
  }
}
function shellAt(at, angle) {                 // 빈 탄피 하나가 튕겨 나와 구르다 멈춥니다. 바닥에 남지만 아무 역할도 없습니다
  fx.shells.push({ a: at, b: polar(at, angle + (Math.random() - 0.5) * 1.6, 22 + Math.random() * 34), turn: Math.random() * TAU, spin: (Math.random() - 0.5) * 22, age: 0, life: 0.4 + Math.random() * 0.25, rang: false });
  if (fx.shells.length > 120) fx.shells.shift();
}
/* 총구 가스(가스건처럼 치익): 뿜어진 쪽으로 빠르게 밀려 나갔다가 느려지며 부풀고 옅어집니다. size는 세기(1이 소총의 총구) */
function smokeAt(at, angle, n, size = 1) {
  if (calm.matches) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const far = (14 + Math.random() * 40) * size, wide = (Math.random() - 0.5) * 0.7;
    fx.smoke.push({ a: at, b: polar(at, angle + wide, far), r0: (3 + Math.random() * 2) * size, r1: (10 + Math.random() * 9) * size, age: 0, life: 0.45 + Math.random() * 0.4 + 0.1 * i });
  }
  if (fx.smoke.length > 160) fx.smoke.splice(0, fx.smoke.length - 160);
}
function drawSmoke() {
  ctx.fillStyle = COLOR.grey;
  for (const { a, b, r0, r1, age, life } of fx.smoke) {
    const t = age / life, p = Ease.expoOut(t);
    ctx.globalAlpha = 0.32 * (1 - Ease.quadIn(t));
    ctx.beginPath();
    ctx.arc(mix(a.x, b.x, p), mix(a.y, b.y, p), mix(r0, r1, Ease.cubicOut(t)), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
/* 빈 탄창: 옆으로 튕겨 나가 빙글 돌며 한 번 튀고 바닥에 남습니다. 보이기만 합니다. 소총의 탄창은 더 크고 살짝 휘었습니다 */
const RIFLE_MAG = [32, 11];                    // 소총 탄창의 길이와 폭
/* 글록 탄창의 옆모습(길이 22, 머리가 -x). 앞뒤는 나란하고 위아래 끝은 비스듬한 평행사변형 몸통, 바닥에 넓게 튀어나온 바닥판, 뒤쪽의 작은 구멍. 머리 끝의 탄 받침 턱은 단순하게 하느라 뺐습니다 */
const GLOCK_MAG = new Path2D('M-11 -4.500L9 -4.500L11.500 4L-8.500 4ZM8.400 -5.800H11.200L13.600 5.400H10.800Z'), GLOCK_HOLE = new Path2D('M-2 -3.300h1.800v2.200H-2z');
function magAt(at, angle, tool, far = 56) {   // far만큼 날아가 떨어집니다. 멀리 튕겨 보낼수록 오래 날고 빨리 돕니다
  fx.mags.push({ a: at, b: polar(at, angle + (Math.random() - 0.5) * 0.4, far * (0.85 + Math.random() * 0.3)), turn: angle + TAU / 4, spin: (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 5) * far / 56, age: 0, life: 0.4 + far / 400, tool, rang: false });
  if (fx.mags.length > 30) fx.mags.shift();
}
function drawMags() {
  for (const { a, b, turn, spin, age, life, tool } of fx.mags) {
    const t = Math.min(1, age / life), p = Ease.quadOut(t), up = 1 + (t < 0.6 ? 0.6 * (1 - (t / 0.6) ** 2) : 0.18 * Math.sin(Math.PI * (t - 0.6) / 0.4));
    ctx.save();
    ctx.translate(mix(a.x, b.x, p), mix(a.y, b.y, p));
    ctx.rotate(turn + spin * p);
    ctx.scale(up, up);
    if (tool === 'rifle') {                   // 소총: 살짝 휜 긴 탄창
      const [long, wide] = RIFLE_MAG, mag = new Path2D();
      mag.moveTo(-long / 2, -wide / 2);
      mag.quadraticCurveTo(0, -wide / 2 - 2, long / 2, -wide / 2 - 0.5);
      mag.lineTo(long / 2, wide / 2 + 0.5);
      mag.quadraticCurveTo(0, wide / 2 - 2, -long / 2, wide / 2);
      mag.closePath();
      paint(ctx, mag, COLOR.grey, 2);         // 탄피와 같은 회색
      ctx.fillStyle = pen.paper;
      ctx.fillRect(long / 2 - 3, -wide / 2 + 1.2, 1.4, wide - 2.4);   // 탄창 바닥판의 홈
    } else {                                  // 권총: 글록 탄창의 옆모습
      paint(ctx, GLOCK_MAG, COLOR.grey, 2);
      paint(ctx, GLOCK_HOLE, pen.paper, 0);
    }
    ctx.restore();
  }
}
const SHELL = { long: 9, wide: 4.2 };
function drawShells() {                       // 떨어지며 한 번 튀어 오릅니다. 떠 있을 때는 조금 크게 보입니다
  for (const { a, b, turn, spin, age, life } of fx.shells) {
    const t = Math.min(1, age / life), p = Ease.quadOut(t), up = 1 + (t < 0.55 ? 0.7 * (1 - (t / 0.55) ** 2) : 0.25 * Math.sin(Math.PI * (t - 0.55) / 0.45));
    ctx.save();
    ctx.translate(mix(a.x, b.x, p), mix(a.y, b.y, p));
    ctx.rotate(turn + spin * p);
    ctx.scale(up, up);
    ctx.fillStyle = COLOR.grey;
    ctx.fillRect(-SHELL.long / 2, -SHELL.wide / 2, SHELL.long, SHELL.wide);
    ctx.fillRect(-SHELL.long / 2 - 1.8, -SHELL.wide / 2 - 0.7, 1.2, SHELL.wide + 1.4);   // 뒤쪽 테
    ctx.restore();
  }
}
function runFx(dt) {
  for (const o of fx.mags) { o.age += dt; if (!o.rang && o.age > o.life * 0.6) { o.rang = true; sound.click(); } }
  for (const o of fx.shells) { o.age += dt; if (!o.rang && o.age > o.life * 0.55) { o.rang = true; sound.shell(); } }
  for (const o of fx.trails) o.age += dt;
  fx.trails = fx.trails.filter(o => o.age < TRAIL);
  for (const o of fx.drops) if ((o.age += dt) >= o.life) fx.stains.push({ x: o.b.x, y: o.b.y, r: o.r, angle: aimAt(o.a, o.b) });   // 다 날아간 먹물은 바닥의 자국이 됩니다
  if (fx.stains.length > 300) fx.stains.splice(0, fx.stains.length - 300);
  for (const key of ['sparks', 'smoke']) for (const o of fx[key]) o.age += dt;
  for (const key of ['drops', 'sparks', 'smoke']) fx[key] = fx[key].filter(o => o.age < o.life);
}
function drawStains() {                       // 바닥의 자국은 튄 방향으로 조금 길쭉합니다
  ctx.fillStyle = COLOR.dead;
  for (const { x, y, r, angle } of fx.stains) { ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r, angle, 0, TAU); ctx.fill(); }
}
function drawFx() {
  ctx.lineCap = 'round';
  for (const { a, b, color, age } of fx.trails) {   // 총구에서 맞은 곳까지 한 번에 그어지고, 가늘어지며 사라집니다
    const k = 1 - age / TRAIL;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.9 * k;
    ctx.lineWidth = 1 + 5 * k;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COLOR.ink;
  for (const { a, b, r, age, life } of fx.drops) {   // 날아가는 동안은 꼬리가 깁니다
    const at = t => { const p = Ease.quadOut(clamp(t, 0, 1)); return lerp(a, b, p); }, head = at(age / life), tail = at(age / life - 0.16);
    ctx.lineWidth = r * 1.7;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x + 0.01, head.y);
    ctx.stroke();
  }
  for (const { a, b, r, color, age, life } of fx.sparks) {
    const t = age / life, p = Ease.cubicOut(t), s = r * (1 - t);
    ctx.fillStyle = color;
    ctx.fillRect(mix(a.x, b.x, p) - s, mix(a.y, b.y, p) - s, s * 2, s * 2);
  }
  drawSmoke();
}
