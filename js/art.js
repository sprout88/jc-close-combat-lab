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
  bat: {
    k: 0.25, x: 26, y: 32,
    body: 'M8 28h5v2h45Q100 24.667 142 25.333q12 0.667 12 6.667t-12 6.667Q100 39.333 58 34H13v2H8z',
    slit: 'M20 30h2.5v4H20zM28 30h2.5v4h-2.5zM36 30h2.5v4h-2.5z',
  },
  batStub: {                                  // 부러진 몽둥이의 손잡이 쪽과, 날아간 굵은 끝
    k: 0.25, x: 26, y: 32,
    body: 'M8 28h5v2h45Q70 28.467 80 27.6L92 29.333L82 31.333L95 33.333L80 36.4Q70 35.533 58 34H13v2H8z',
    slit: 'M20 30h2.5v4H20zM28 30h2.5v4h-2.5zM36 30h2.5v4h-2.5z',
  },
  batTip: {
    k: 0.25, x: 118, y: 32,
    body: 'M80 27.6Q112 24.867 142 25.333q12 0.667 12 6.667t-12 6.667Q112 39.067 80 36.4L95 33.333L82 31.333L92 29.333Z',
    slit: 'M0 0z',
  },
  barrel: {                                   // 몽둥이의 굵은 끝부분. 여기만 맞습니다
    k: 0.25, x: 26, y: 32,
    body: 'M86 27.133Q114 24.867 142 25.333q12 0.667 12 6.667t-12 6.667Q114 39.133 86 36.867z',
    slit: 'M0 0z',
  },
  blade: {                                    // 단검의 날. 여기만 맞습니다
    k: 0.25, x: 22, y: 32,
    body: 'M36.500 28L88 29.200L107 32L88 34.800L36.500 36z',
    slit: 'M0 0z',
  },
  dagger: {                                   // 찌르는 칼. 가늘고 끝이 뾰족합니다
    k: 0.25, x: 22, y: 32,
    body: 'M11 28Q8 28 8 32Q8 36 11 36H32V40.500H36.500V36L88 34.800L107 32L88 29.200L36.500 28V23.500H32V28Z',
    slit: 'M15 28h2.500v8H15zM21 28h2.500v8H21zM27 28h2.500v8H27z',
  },
  hilt: {                                     // 몸에 꽂힌 칼. 자루와 날의 밑동만 보입니다
    k: 0.25, x: 46, y: 32,
    body: 'M11 28Q8 28 8 32Q8 36 11 36H32V40.500H36.500V36L46 35.500V28.500L36.500 28V23.500H32V28Z',
    slit: 'M15 28h2.500v8H15zM21 28h2.500v8H21zM27 28h2.500v8H27z',
  },
  katana: {                                   // 일본도. 길고 가늘고 조금 휘었습니다. 두 손으로 쥡니다
    k: 0.25, x: 26, y: 34,
    body: 'M6 30.500Q24 33 41 32V25.500H45.500V31.500Q112 30.500 182 21L177 27.500Q112 37 45.500 37.500V43.500H41V38Q24 39 6 36.500Z',
    slit: 'M13 32.200l3 2.600-3 2.600-3-2.600zM21.500 32.800l3 2.600-3 2.600-3-2.600zM30 32.800l3 2.600-3 2.600-3-2.600z',
  },
  edge: {                                     // 일본도의 날. 여기만 맞습니다
    k: 0.25, x: 26, y: 34,
    body: 'M45.500 31.500Q112 30.500 182 21L177 27.500Q112 37 45.500 37.500z',
    slit: 'M0 0z',
  },
  tip: {                                      // 적이 휘두르는 일본도에서 맞는 부분. 날의 바깥쪽 절반 남짓입니다
    k: 0.25, x: 26, y: 34,
    body: 'M100 29.300Q141 27 182 21L177 27.500Q140 33.500 100 35.400z',
    slit: 'M0 0z',
  },
  nub: {                                      // 부러진 일본도에 남은 짧은 날. 여기만 맞습니다
    k: 0.25, x: 26, y: 34,
    body: 'M45.500 31.500L82 30.800L73 33.200L79 36.400L45.500 37.500Z',
    slit: 'M0 0z',
  },
  sheath: {                                   // 일본도의 칼집. 납도하면 허리에서 날을 덮습니다
    k: 0.25, x: 26, y: 34,
    body: 'M46 29.500Q112 28.500 187 17L190 25Q112 40 46 39.500Z',
    slit: 'M58 29.300h3v10.200h-3z',
  },
  stump: {                                    // 부러진 일본도의 자루 쪽과, 날아간 날
    k: 0.25, x: 26, y: 34,
    body: 'M6 30.500Q24 33 41 32V25.500H45.500V31.500L82 30.800L73 33.200L79 36.400L45.500 37.500V43.500H41V38Q24 39 6 36.500Z',
    slit: 'M13 32.200l3 2.600-3 2.600-3-2.600zM21.500 32.800l3 2.600-3 2.600-3-2.600zM30 32.800l3 2.600-3 2.600-3-2.600z',
  },
  shard: {
    k: 0.25, x: 128, y: 30,
    body: 'M82 30.800Q132 28.500 182 21L177 27.500Q130 35 79 36.400L73 33.200Z',
    slit: 'M0 0z',
  },
  longHilt: {                                 // 몸에 꽂힌 일본도. 자루와, 박히지 않고 드러난 날입니다. 쥐는 자리가 기준이라 katana와 그대로 겹칩니다
    k: 0.25, x: 26, y: 34,
    body: 'M6 30.500Q24 33 41 32V25.500H45.500V31.500Q78 31 105 29L98 35.700Q72 37.200 45.500 37.500V43.500H41V38Q24 39 6 36.500Z',
    slit: 'M13 32.200l3 2.600-3 2.600-3-2.600zM21.500 32.800l3 2.600-3 2.600-3-2.600zM30 32.800l3 2.600-3 2.600-3-2.600z',
  },
  splinter: {                                 // 부러진 뒤 몸에 박혀 남은 날 조각
    k: 0.25, x: 26, y: 34,
    body: 'M80 30.900L105 29L98 35.700L76 36.900L71 33.600Z',
    slit: 'M0 0z',
  },
  pistol: {                                   // 손에 쥔 권총(글록). 다른 무기와 달리 위에서 내려다본 모습이라, 손잡이는 손 위의 총에 가려 보이지 않습니다.
                                              // base는 제자리에 있는 총열과 틀이고, 그 위에 얹힌 각진 슬라이드(body)만 쏠 때 뒤로 밀립니다
    k: 0.15, x: 34, y: 32,
    base: 'M11 27.500H18V23H98V26H110V38H98V41H18V36.500H11z',
    body: 'M16 21H107L110 24V40L107 43H16z',
    slit: 'M20 25.500h2.500v4.500h-2.500zM20 34h2.500v4.500h-2.500zM99 30.700h6v2.600h-6zM28 21h2.500v5h-2.500zM34 21h2.500v5h-2.500zM40 21h2.500v5h-2.500zM28 38h2.500v5h-2.500zM34 38h2.500v5h-2.500zM40 38h2.500v5h-2.500z',   // 가늠자, 가늠쇠, 뒤쪽 양옆의 홈
    port: 'M58 30H80V43H58z',                 // 탄피가 나오는 구멍. 닫혀 있으면 가는 선이고, 슬라이드가 밀리면 열립니다
  },
  laid: {                                     // 바닥에 눕거나 던져져 도는 권총의 옆모습. 빈 총은 슬라이드가 밀린 채입니다
    k: 0.15, x: 50, y: 36,
    base: 'M10 32H104V41H76L74 55H47L41 74H11L20 43L10 38zM80 21H111V28H80z',
    hole: 'M50 43.500H70L69 50H49z',
    body: 'M12 16H106L110 20V33H12z',
    slit: 'M18 19h2.500v11h-2.500zM24 19h2.500v11h-2.500zM30 19h2.500v11h-2.500z',
    port: 'M54 16H88V28H54z',               // 빈 총은 슬라이드가 물린 채 탄피 구멍이 뻥 뚫려 보입니다(크게)
  },
};
TOOLS.rifle = {                               // 손에 쥔 소총. 부착물을 가득 단 AR을 권총만큼 단순하게 줄였습니다(위에서 본 모습, 권총보다 조금 크게). 몸 오른쪽에 들고, 개머리판은 오른팔 안쪽에 붙입니다. 뭉툭한 개머리판, 배율경과 홀로그래픽 조준경, 긴 레일에 레이저 조준기와 전술 조명, 굵은 소음기
                                              // 움직이는 곳: handle(장전 손잡이)은 당기면 뒤로 빠지고, 오른쪽 탄피 구멍(port) 안의 노리쇠(bolt)는 쏠 때마다 뒤로 튕겼다 닫힙니다
  k: 0.23, x: 48, y: 32,
  body: 'M3 22H9L28 27V37L9 42H3ZM28 28.500H38V35.500H28ZM38 25H88V39H38ZM45 26.500H55V37.500H45ZM43.500 25.500H46.500V38.500H43.500ZM53.500 25.500H56.500V38.500H53.500ZM55 17L77 20.500V43.500L55 47ZM64 43H68V45H64ZM88 24H130V40H88ZM112 22H126V42H112ZM114 40H127V44.500H114ZM127 39.500H130V45H127ZM130 29.500H136V34.500H130ZM136 26H160V38H136Z',
  slit: 'M12 30.500h12v3H12zM91 25.500h5v2h-5zM98 25.500h5v2h-5zM105 25.500h5v2h-5zM91 36.500h5v2h-5zM98 36.500h5v2h-5zM105 36.500h5v2h-5zM123 25h2v3h-2zM123 36h2v3h-2zM150 26h1.400v12H150z',
  handle: 'M37 21.500H42V42.500H37ZM40 30H50V34H40Z',
  port: 'M74 34.500H86V39H74Z',
  bolt: 'M56 34.500H86V39H56Z',
};
TOOLS.rifleEmpty = {                          // 다 쏜 소총: 탄창을 튕겨 버린 뒤 옆으로 눕혀 든 옆모습(탄창 없음). 탄창이 날아간 바깥쪽으로 총 밑면(손잡이)이 향합니다. 노리쇠는 뒤로 물려 탄피 구멍이 뚫려 보입니다. (x, y)는 권총 손잡이를 쥔 손
  k: 0.23, x: 51, y: 42,
  body: 'M3 20H9L30 25V33L14 40L9 44H3ZM30 26H40V31H30ZM40 24H88V36H40ZM48 36H57L53 52H44ZM60 35H80V44H60ZM45 16H56V24H45ZM44 15H47V24H44ZM54 15H57V24H54ZM56 24L80 24L75 8L61 8ZM88 23H130V37H88ZM110 16H126V23H110ZM98 37H105V52H98ZM130 28.500H136V32.500H130ZM136 26H160V35H136Z',
  slit: 'M58 37h3v5h-3zM91 29h6v3h-6zM99 29h6v3h-6zM107 29h6v3h-6zM150 26h1.400v9H150z',
  handle: 'M35 21.500H44V25H35Z',
  port: 'M64 26H80V32H64Z',
  bolt: 'M48 26H80V32H48Z',
};
TOOLS.rifleSide = {                           // 바닥에 눕거나 던져져 도는 소총의 옆모습. 배율경과 조준경, 레이저 조준기, 탄창, 권총 손잡이와 수직 손잡이, 소음기
  k: 0.2, x: 50, y: 32,
  body: 'M3 20H9L30 25V33L14 40L9 44H3ZM30 26H40V31H30ZM40 24H88V36H40ZM48 36H57L53 52H44ZM60 35H80V44H60ZM66 43H79L86 68H73ZM45 16H56V24H45ZM44 15H47V24H44ZM54 15H57V24H54ZM56 24L80 24L75 8L61 8ZM88 23H130V37H88ZM110 16H126V23H110ZM98 37H105V52H98ZM130 28.500H136V32.500H130ZM136 26H160V35H136Z',
  slit: 'M58 37h3v5h-3zM66 27h12v4H66zM91 29h6v3h-6zM99 29h6v3h-6zM107 29h6v3h-6zM150 26h1.400v9H150z',
};
TOOLS.rifleBare = { ...TOOLS.rifleSide, body: TOOLS.rifleSide.body.replace('M66 43H79L86 68H73Z', '') };   // 다 쏜 소총을 내려놓거나 던진 옆모습: 탄창이 빠진 채입니다
TOOLS.empty = { ...TOOLS.laid, x: 32, y: 48 };   // 손에 쥔 빈 총. 한눈에 알아보도록 옆으로 눕혀 쥡니다
for (const t of Object.values(TOOLS)) { t.body = shapeOf(t.body); t.slit = shapeOf(t.slit); for (const key of ['base', 'port', 'hole', 'handle', 'bolt']) if (t[key]) t[key] = shapeOf(t[key]); }

const THIN = 2.4;                             // 총 안쪽의 얇은 선(그림 칸 안에서)
const SLIDE = 22;                             // 권총의 슬라이드가 밀리는 거리(그림 칸 안에서)
const BOLT = 10, HANDLE = 12;                 // 소총의 노리쇠와 장전 손잡이가 뒤로 빠지는 거리(그림 칸 안에서)
function inHand(g, id, back = 0, rack = 0) {  // (0, 0)이 손입니다. back은 슬라이드나 노리쇠가 뒤로 밀린 정도(0~1), rack은 소총의 장전 손잡이를 당긴 정도(0~1)
  const t = TOOLS[id], edge = 2.4 / t.k;      // 흰 테의 굵기. 무기의 크기(k)와 상관없이 같습니다
  g.save();
  g.scale(t.k, t.k);
  g.translate(-t.x, -t.y);
  if (t.bolt) {                               // 소총: 장전 손잡이는 몸통 아래에 깔려 양 날개만 보이고, 당기면 뒤로 빠져나옵니다
    g.save();
    g.translate(-HANDLE * rack, 0);
    paint(g, t.handle, pen.ink, edge);
    g.restore();
    paint(g, t.body, pen.ink, edge);
    paint(g, t.slit, pen.paper, 0);
    const open = Math.max(back, rack);        // 장전 손잡이를 당겨도 노리쇠가 함께 뒤로 옵니다
    if (open > 0.01) {                        // 탄피 구멍이 열리고, 뒤로 물러난 노리쇠 앞으로 빈 약실이 보입니다
      g.save();
      g.clip(t.port);
      paint(g, t.port, pen.paper, 0);
      g.translate(-BOLT * open, 0);
      paint(g, t.bolt, pen.ink, 0);
      g.restore();
    }
    g.lineWidth = THIN;
    g.strokeStyle = pen.paper;
    g.stroke(t.port);
    g.restore();
    return;
  }
  if (t.base) {                               // 흰 테는 총 전체의 바깥에만 두르고, 총열과 슬라이드 사이는 얇은 선으로 가릅니다
    g.save();
    g.translate(-SLIDE * back, 0);
    paint(g, t.body, pen.ink, edge);
    g.restore();
    paint(g, t.base, pen.ink, edge);
    if (t.hole) paint(g, t.hole, pen.paper, 0);
    g.translate(-SLIDE * back, 0);
    paint(g, t.body, pen.ink, THIN * 2);
    g.lineWidth = THIN;
    g.stroke(t.port);
    g.save();
    g.globalAlpha *= back;
    paint(g, t.port, pen.paper, 0);
    g.restore();
  } else paint(g, t.body, pen.ink, edge);
  paint(g, t.slit, pen.paper, 0);
  g.restore();
}

/* ───────── 쓰러지는 몸 ─────────
   위에서 본 그림이고, +x 쪽으로 고꾸라집니다. 서 있다가(STAND) 무릎이 풀려 주저앉고(KNEEL), 접힌 채 앞으로 무너집니다(SLUMPS).
     torso  몸통의 두 끝(x)    head  머리의 자리    arms, legs  왼쪽과 오른쪽 팔다리의 [팔꿈치, 손], [무릎, 발] */
const STAND = { torso: [-1, 1], head: [3, 0], arms: [[[3, -13], [11, -6]], [[3, 13], [11, 6]]], legs: [[[-1, -6], [-3, -8]], [[-1, 6], [-3, 8]]] };
const KNEEL = { torso: [-5, 1], head: [4, 0], arms: [[[0, -14], [-3, -17]], [[0, 14], [-3, 18]]], legs: [[[6, -8], [-9, -9]], [[7, 8], [-8, 9]]] };
const SLUMPS = [
  { torso: [-8, 6], head: [16, 5], arms: [[[12, -13], [18, -20]], [[3, 15], [-7, 17]]], legs: [[[2, -12], [-15, -12]], [[-13, 11], [-21, 3]]] },   // 어깨부터 떨어져 웅크림
  { torso: [-7, 7], head: [15, -6], arms: [[[8, -17], [18, -18]], [[13, 10], [6, 18]]], legs: [[[-15, -8], [-22, -1]], [[1, 12], [-16, 13]]] },    // 무릎 위로 접힘
  { torso: [-8, 6], head: [17, 0], arms: [[[1, -15], [-9, -16]], [[2, 15], [-8, 18]]], legs: [[[1, -11], [-16, -10]], [[2, 11], [-15, 12]]] },     // 두 팔을 늘어뜨린 채 이마부터 닿음
];
const LAID = { torso: [-8, 6], head: [16, 0], arms: [[[6, -16], [15, -21]], [[4, 16], [-5, 21]]], legs: [[[-17, -5], [-27, -9]], [[-17, 5], [-26, 6]]] };   // 메쳐져 큰대자로 뻗음
// 칼에 죽은 몸. 찔리면 배를 감싸고 모로 웅크리고, 던진 칼이나 총에 맞으면 뒤로 벌렁 넘어갑니다
const CURLED = { torso: [-6, 5], head: [12, -6], arms: [[[8, -15], [-1, -13]], [[14, 4], [5, -9]]], legs: [[[1, -15], [-12, -15]], [[-3, -13], [-15, -7]]] };
const BACKED = { torso: [-8, 6], head: [17, 0], arms: [[[7, -17], [17, -23]], [[7, 17], [17, 23]]], legs: [[[-17, -7], [-26, -13]], [[-17, 7], [-28, 9]]] };
// 던진 일본도에 가슴이 꿰인 몸. 내 쪽을 본 채 칼 위로 접혀, 팔다리를 앞에 끌며 밀려납니다
const SPEARED = { torso: [1, 5], head: [-3, 0], arms: [[[-4, -15], [-14, -10]], [[-5, 15], [-13, 12]]], legs: [[[-5, -7], [-14, -9]], [[-6, 7], [-17, 8]]] };
// 팔의 동맥이 끊긴 몸. 끊긴 팔(오른쪽)을 다른 손으로 움켜쥐고 버티다가(CLUTCH), 그 팔을 뻗은 채 엎어집니다(BLED)
const CLUTCH = { torso: [-1, 2], head: [5, -2], arms: [[[7, -13], [15, 2]], [[7, 14], [17, 7]]], legs: [[[-1, -7], [-5, -10]], [[2, 7], [3, 10]]] };
const BLED = { torso: [-8, 6], head: [15, -5], arms: [[[12, -14], [20, -4]], [[14, 13], [28, 15]]], legs: [[[-15, -8], [-24, -3]], [[-1, 12], [-16, 14]]] };
const blend = (a, b, k) => typeof a === 'number' ? mix(a, b, k) : Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : Object.fromEntries(Object.keys(a).map(key => [key, blend(a[key], b[key], k)]));

function sprawl({ torso: [back, front], head, arms, legs }, over) {   // over는 몸통 위, 머리 아래에 그릴 것(가슴에 꽂힌 칼)
  const limbs = new Path2D(), body = new Path2D(`M${back} 0H${front}`);
  for (const [x, y, pair] of [[front - 1, 6, arms], [back, 4, legs]]) pair.forEach((points, i) => {
    limbs.moveTo(x, y * (i ? 1 : -1));
    for (const point of points) limbs.lineTo(...point);
  });
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [edge, color] of [[2.4, pen.paper], [0, pen.ink]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6 + edge;
    ctx.stroke(limbs);
    ctx.lineWidth = 14 + edge;
    ctx.stroke(body);
  }
  if (over) over();
  paint(ctx, disc(...head, 7.5), pen.ink, 3.4);
}
