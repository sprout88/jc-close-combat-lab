// 그림: 손에 든 무기와 바닥에 쓰러진 몸. 모두 무늬 없는 실루엣입니다

const shapeOf = d => new Path2D(d);
const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
const pen = { ink: DAY.ink, paper: DAY.white };   // 지금 쓰는 색. 뒤집힌 싸움터에서는 바꿔 끼웁니다
function withPen(colors, draw) {
  const kept = { ...pen };
  Object.assign(pen, colors);
  draw();
  Object.assign(pen, kept);
}

// 종이를 오려 붙인 것처럼 둘레에 흰 테를 먼저 두르고 안을 칠합니다. 겹쳐 있어도 윤곽이 갈립니다.
function paint(g, shape, fill = pen.ink, edge = 2.6) {
  if (edge) {
    g.lineWidth = edge;
    g.lineJoin = 'round';
    g.strokeStyle = pen.paper;
    g.stroke(shape);
  }
  g.fillStyle = fill;
  g.fill(shape);
}

/* ───────── 무기 ─────────
   160×64 칸에 끝이 오른쪽을 보게 그린 옆모습입니다. body는 실루엣, slit은 바탕색으로 파낸 곳입니다.
   k 크기, x·y 옆모습에서 손이 쥐는 자리 */
const TOOLS = {
  knife: {
    k: 0.2, x: 40, y: 31,
    body: 'M20 25h38v13H20q-6-6.500 0-13zM60 20h62q24 3 32 22H60z',
    slit: 'M27 30h4v3h-4zM38 30h4v3h-4zM49 30h4v3h-4z',
  },
  bat: {
    k: 0.25, x: 26, y: 32,
    body: 'M8 26h5v3h45Q100 21 142 22q12 1 12 10t-12 10Q100 43 58 35H13v3H8z',
    slit: 'M20 29h2.500v6H20zM28 29h2.500v6h-2.500zM36 29h2.500v6h-2.500z',
  },
};
for (const t of Object.values(TOOLS)) { t.body = shapeOf(t.body); t.slit = shapeOf(t.slit); }

function inHand(g, id) {                      // (0, 0)이 손입니다
  const t = TOOLS[id];
  g.save();
  g.scale(t.k, t.k);
  g.translate(-t.x, -t.y);
  paint(g, t.body, pen.ink, 2.4 / t.k);
  paint(g, t.slit, pen.paper, 0);
  g.restore();
}

/* ───────── 쓰러진 몸 ─────────
   위에서 본 그림입니다. 몸통은 (-10, 0)에서 (8, 0)까지, 머리는 +x 쪽입니다.
     arms, legs   왼쪽과 오른쪽 팔다리의 [팔꿈치, 손], [무릎, 발]        head   머리의 자리 */
const FALLS = [
  {                                           // 고개가 꺾이고 몸이 돌아감
    arms: [[[1, -17], [-9, -22]], [[15, 11], [12, 22]]], legs: [[[-16, -13], [-7, -21]], [[-21, 3], [-27, 14]]],
    head: [14, -9],
  },
  {                                           // 비스듬히 베여 무릎부터 무너짐
    arms: [[[10, -16], [3, -24]], [[14, 13], [24, 9]]], legs: [[[-15, -14], [-25, -8]], [[-16, 13], [-27, 11]]],
    head: [17, 5],
  },
  {                                           // 그 자리에서 뒤로 넘어감
    arms: [[[11, -17], [19, -23]], [[3, 17], [-5, 23]]], legs: [[[-21, -8], [-31, -11]], [[-18, 9], [-28, 4]]],
    head: [18, 0],
  },
];

// 누운 몸 하나. open은 서 있던 몸이 넘어가며 길어진 정도(0~1)입니다.
function sprawl(fall, open) {
  const limbs = new Path2D(), body = new Path2D('M-10 0H8'), grow = mix(0.55, 1, open);
  for (const [from, pair] of [[[7, 6], fall.arms], [[-10, 4], fall.legs]]) pair.forEach((points, i) => {
    limbs.moveTo(from[0], from[1] * (i ? 1 : -1));
    for (const [x, y] of points) limbs.lineTo(x, y);
  });
  ctx.save();
  ctx.scale(grow, grow);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[2.4, pen.paper], [0, pen.ink]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6 + edge;
    ctx.stroke(limbs);
    ctx.lineWidth = 15 + edge;
    ctx.stroke(body);
  }
  paint(ctx, disc(...fall.head, 7.5), pen.ink, 3.4);
  ctx.restore();
}
