"use strict";
/* Twin Tales — five original scenes, each painted twice from ONE code path.
   paint(ctx, D): D[i] === true applies difference i (the twin); all-false is
   the original. Seeded texture resets every paint, so nothing else can drift
   between the two panels. Panel space is always 640 x 480. */
const PW = 640, PH = 480;

/* ---------- deterministic texture ---------- */
let _seed = 1;
function reseed(n) { _seed = n >>> 0; }
function rnd() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
function rr2(a, b) { return a + rnd() * (b - a); }
function pick(list) { return list[Math.floor(rnd() * list.length) % list.length]; }

/* ---------- tiny paint kit ---------- */
function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
}
function fill(c, col) { c.fillStyle = col; }
function circ(c, x, y, r, col) { fill(c, col); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ell(c, x, y, rx, ry, col, rot) {
  fill(c, col); c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 7); c.fill();
}
function rect(c, x, y, w, h, col) { fill(c, col); c.fillRect(x, y, w, h); }
function rrect(c, x, y, w, h, r, col) {
  fill(c, col); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function poly(c, pts, col) {
  fill(c, col); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function stroke(c, pts, col, w, close) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (close) c.closePath();
  c.stroke();
}
function ring(c, x, y, r, col, w) {
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
}
function text(c, s, x, y, font, col, align) {
  fill(c, col); c.font = font; c.textAlign = align || "center"; c.textBaseline = "middle";
  c.fillText(s, x, y);
}
function shadow(c, x, y, rx, ry) { ell(c, x, y, rx, ry, "rgba(30,20,10,.18)"); }

function cloud(c, x, y, s, col, shade) {
  ell(c, x, y + 8 * s, 52 * s, 17 * s, shade);
  circ(c, x - 34 * s, y + 2 * s, 22 * s, col);
  circ(c, x - 6 * s, y - 12 * s, 30 * s, col);
  circ(c, x + 26 * s, y - 4 * s, 24 * s, col);
  circ(c, x + 48 * s, y + 5 * s, 16 * s, col);
  ell(c, x + 4 * s, y + 10 * s, 48 * s, 13 * s, col);
}
function bird(c, x, y, s, col) {
  stroke(c, [[x - 13 * s, y], [x - 4 * s, y - 7 * s], [x, y]], col, 2.6 * s);
  stroke(c, [[x, y], [x + 5 * s, y - 7 * s], [x + 14 * s, y - 1 * s]], col, 2.6 * s);
}
function star4(c, x, y, r, col) {
  poly(c, [[x, y - r], [x + r * .28, y - r * .28], [x + r, y], [x + r * .28, y + r * .28],
           [x, y + r], [x - r * .28, y + r * .28], [x - r, y], [x - r * .28, y - r * .28]], col);
}
function flower(c, x, y, s, petal, heart) {
  stroke(c, [[x, y], [x, y - 12 * s]], "#2e7d46", 2.4 * s);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
    circ(c, x + Math.cos(a) * 6 * s, y - 14 * s + Math.sin(a) * 6 * s, 5 * s, petal);
  }
  circ(c, x, y - 14 * s, 4 * s, heart || "#ffd23f");
}
function grassTuft(c, x, y, s, col) {
  for (let i = -2; i <= 2; i++)
    stroke(c, [[x + i * 3 * s, y], [x + i * 5 * s, y - (11 - Math.abs(i) * 2) * s]], col, 2 * s);
}
function pine(c, x, y, s, dark, light) {
  rect(c, x - 4 * s, y - 16 * s, 8 * s, 18 * s, "#6b4226");
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s, top = y - (78 - i * 24) * s;
    poly(c, [[x - w / 2, top + 34 * s], [x, top], [x + w / 2, top + 34 * s]], i % 2 ? light : dark);
  }
}
function roundTree(c, x, y, s, dark, light, fruit) {
  stroke(c, [[x, y], [x - 3 * s, y - 44 * s]], "#6b4226", 9 * s);
  stroke(c, [[x - 2 * s, y - 34 * s], [x - 26 * s, y - 56 * s]], "#6b4226", 6 * s);
  stroke(c, [[x - 2 * s, y - 38 * s], [x + 24 * s, y - 60 * s]], "#6b4226", 6 * s);
  circ(c, x - 30 * s, y - 62 * s, 27 * s, dark);
  circ(c, x + 28 * s, y - 66 * s, 29 * s, dark);
  circ(c, x, y - 88 * s, 34 * s, light);
  circ(c, x - 14 * s, y - 72 * s, 26 * s, light);
  if (fruit) for (let i = 0; i < 9; i++)
    circ(c, x + rr2(-42, 42) * s, y - rr2(52, 108) * s, 4.2 * s, fruit);
}
function windowPane(c, x, y, w, h, lit) {
  rrect(c, x - 3, y - 3, w + 6, h + 6, 4, "#5d4037");
  rect(c, x, y, w, h, lit ? "#ffd23f" : "#33566b");
  if (lit) { rect(c, x, y, w, h / 2, "#ffe89a"); }
  stroke(c, [[x + w / 2, y], [x + w / 2, y + h]], "#5d4037", 3);
  stroke(c, [[x, y + h / 2], [x + w, y + h / 2]], "#5d4037", 3);
}
function cat(c, x, y, s, body, patch) {
  shadow(c, x, y + 3 * s, 26 * s, 6 * s);
  ell(c, x, y - 12 * s, 22 * s, 14 * s, body);                       // loaf body
  circ(c, x + 18 * s, y - 22 * s, 12 * s, body);                     // head
  poly(c, [[x + 9 * s, y - 30 * s], [x + 12 * s, y - 42 * s], [x + 18 * s, y - 32 * s]], body);
  poly(c, [[x + 20 * s, y - 33 * s], [x + 27 * s, y - 42 * s], [x + 29 * s, y - 29 * s]], body);
  if (patch) ell(c, x - 6 * s, y - 18 * s, 11 * s, 8 * s, patch, -.4);
  stroke(c, [[x - 20 * s, y - 8 * s], [x - 34 * s, y - 16 * s], [x - 32 * s, y - 30 * s]], body, 6 * s);
  circ(c, x + 14 * s, y - 23 * s, 1.8 * s, "#263238");
  circ(c, x + 23 * s, y - 23 * s, 1.8 * s, "#263238");
  stroke(c, [[x + 16 * s, y - 17 * s], [x + 19 * s, y - 15 * s], [x + 22 * s, y - 17 * s]], "#263238", 1.6 * s);
}
function lantern(c, x, y, s, col, glow) {
  if (glow) circ(c, x, y, 26 * s, glow);
  ell(c, x, y, 15 * s, 18 * s, col);
  for (const k of [-.55, 0, .55])
    stroke(c, [[x + k * 15 * s, y - 16 * s], [x + k * 18 * s, y], [x + k * 15 * s, y + 16 * s]],
           "rgba(90,30,10,.35)", 1.6 * s);
  rect(c, x - 7 * s, y - 22 * s, 14 * s, 5 * s, "#8d5a2b");
  rect(c, x - 7 * s, y + 17 * s, 14 * s, 5 * s, "#8d5a2b");
  stroke(c, [[x, y + 22 * s], [x, y + 34 * s]], "#c62828", 3 * s);
  circ(c, x, y, 5 * s, "rgba(255,244,190,.85)");
}
function vignette(c, col) {
  const g = c.createRadialGradient(320, 230, 300, 320, 240, 520);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, col || "rgba(43,26,8,.20)");
  fill(c, g); c.fillRect(0, 0, PW, PH);
}

/* ================= Scene 1 — Harbor Dawn ================= */
function paintHarbor(c, D) {
  reseed(101);
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 300, [[0, "#7ec8e3"], [.55, "#bfe6f2"], [1, "#ffe3b3"]]));
  /* sun (diff 0: rays + gold  ->  pink, rayless) */
  if (!D[0]) {
    c.save(); c.translate(542, 76); c.rotate(.2);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      poly(c, [[44, -6], [66, 0], [44, 6]], "rgba(255,183,3,.75)");
    }
    c.restore();
  }
  circ(c, 542, 76, 47, D[0] ? "rgba(255,150,170,.35)" : "rgba(255,213,79,.4)");
  circ(c, 542, 76, 34, D[0] ? "#ff8fab" : "#ffd23f");
  circ(c, 542, 76, 27, D[0] ? "#ffb3c6" : "#ffe066");
  /* clouds (diff 1: big cloud shrinks & greys) */
  if (D[1]) cloud(c, 150, 74, .55, "#cfd8dc", "#b0bec5");
  else cloud(c, 150, 70, 1.05, "#ffffff", "#e3f2fd");
  cloud(c, 352, 52, .7, "#ffffff", "#e3f2fd");
  cloud(c, 452, 128, .5, "#fff8e1", "#ffe0b2");
  /* gulls (diff 8: third gull vanishes) */
  bird(c, 250, 118, 1, "#37474f"); bird(c, 292, 96, .8, "#546e7a");
  if (!D[8]) bird(c, 398, 112, 1.1, "#37474f");
  bird(c, 96, 150, .7, "#546e7a");
  /* distant headland + shore houses */
  poly(c, [[0, 300], [120, 238], [268, 262], [330, 300]], "#7fb069");
  poly(c, [[0, 300], [90, 256], [200, 272], [250, 300]], "#679c52");
  for (let i = 0; i < 26; i++) grassTuft(c, rr2(6, 300), rr2(268, 298), .8, "#55883f");
  const house = (x, y, w, wall, roof) => {
    rect(c, x, y, w, 42, wall);
    poly(c, [[x - 6, y], [x + w / 2, y - 26], [x + w + 6, y]], roof);
    rect(c, x + w - 14, y - 22, 9, 18, "#8d6e63");
  };
  house(150, 252, 62, "#fff3e0", D[9] ? "#6a4c93" : "#c1443c");   /* diff 9: roof */
  house(222, 262, 52, "#e3f2fd", "#38618c");
  windowPane(c, 166, 264, 16, 18, !D[7]);                          /* diff 7: lit window */
  windowPane(c, 190, 264, 16, 18, true);
  windowPane(c, 238, 272, 15, 16, false);
  rect(c, 176, 282, 13, 12, "#6d4c41");
  /* sea */
  rect(c, 0, 300, PW, 180, grad(c, 0, 300, 0, 480, [[0, "#2a9d8f"], [.4, "#1d7874"], [1, "#14555c"]]));
  for (let i = 0; i < 46; i++) {
    const x = rr2(8, 632), y = rr2(310, 468), w = rr2(14, 42);
    stroke(c, [[x, y], [x + w / 2, y - 3], [x + w, y]], "rgba(255,255,255,.35)", 2.4);
  }
  for (let i = 0; i < 16; i++)  /* sun glitter path */
    ell(c, 542 + rr2(-46, 46), 312 + i * 10 + rr2(-3, 3), rr2(10, 30), 3,
        "rgba(255,210,63,.55)");
  /* lighthouse on its rock (diff 2: stripe colour) */
  poly(c, [[18, 330], [52, 296], [128, 296], [152, 330], [140, 348], [30, 348]], "#78909c");
  poly(c, [[30, 330], [60, 306], [120, 306], [140, 330]], "#90a4ae");
  const stripe = D[2] ? "#177e89" : "#e4572e";
  for (let i = 0; i < 5; i++) {
    const y = 292 - i * 30, wTop = 34 - i * 2.4, wBot = 36.4 - i * 2.4;
    poly(c, [[86 - wBot, y], [86 + wBot, y], [86 + wTop, y - 30], [86 - wTop, y - 30]],
         i % 2 ? "#fffdf6" : stripe);
  }
  rect(c, 62, 128, 48, 16, "#37474f");
  rrect(c, 70, 104, 32, 26, 4, "#ffd23f");
  stroke(c, [[78, 104], [78, 130]], "#37474f", 3); stroke(c, [[94, 104], [94, 130]], "#37474f", 3);
  poly(c, [[60, 104], [86, 82], [112, 104]], "#37474f");
  circ(c, 86, 78, 5, "#e4572e");
  windowPane(c, 79, 196, 14, 16, true);
  rrect(c, 77, 262, 18, 30, 8, "#5d4037");
  /* flag (diff 3) */
  stroke(c, [[86, 78], [86, 44]], "#37474f", 3.4);
  poly(c, [[86, 44], [122, 53], [86, 64]], D[3] ? "#6a4c93" : "#e63946");
  if (D[3]) star4(c, 99, 54, 6, "#ffd23f");
  /* sailboat (diff 4: sail) */
  shadow(c, 308, 352, 62, 8);
  stroke(c, [[306, 348], [306, 238]], "#5d4037", 5);
  if (D[4]) {
    poly(c, [[312, 244], [312, 338], [368, 338]], "#ff8c42");
    poly(c, [[312, 272], [312, 296], [340, 296]], "#fff3e0");
    poly(c, [[312, 306], [312, 330], [356, 330]], "#fff3e0");
  } else poly(c, [[312, 244], [312, 338], [368, 338]], "#fffdf6");
  poly(c, [[300, 252], [300, 338], [262, 338]], "#f4a261");
  poly(c, [[252, 340], [376, 340], [356, 364], [272, 364]], "#8d5524");
  rect(c, 252, 340, 124, 7, "#c1443c");
  circ(c, 300, 352, 5, "#ffe0b2"); circ(c, 326, 352, 5, "#ffe0b2");
  /* small fishing boat (diff 5: hull) */
  shadow(c, 472, 392, 54, 7);
  poly(c, [[424, 366], [524, 366], [504, 392], [442, 392]], D[5] ? "#2e933c" : "#38618c");
  rect(c, 424, 360, 100, 8, "#8d5524");
  rect(c, 458, 338, 34, 24, "#fff3e0");
  poly(c, [[454, 338], [475, 324], [496, 338]], "#c1443c");
  windowPane(c, 466, 344, 16, 13, true);
  circ(c, 440, 378, 6, "#ffd23f"); circ(c, 508, 378, 6, "#ffd23f");
  stroke(c, [[492, 362], [528, 330]], "#5d4037", 3);
  stroke(c, [[528, 330], [528, 356]], "rgba(255,255,255,.8)", 1.6);
  circ(c, 528, 359, 3.4, "#e63946");
  /* buoy (diff 6: present / gone) */
  if (!D[6]) {
    ell(c, 572, 428, 26, 6, "rgba(255,255,255,.4)");
    poly(c, [[556, 428], [588, 428], [580, 402], [564, 402]], "#e63946");
    rect(c, 560, 412, 24, 8, "#fffdf6");
    circ(c, 572, 396, 6, "#ffd23f");
  } else ell(c, 572, 428, 22, 5, "rgba(255,255,255,.3)");
  /* pier + crates (diff 10: crate emblem) */
  for (let x = 6; x < 238; x += 26) rect(c, x, 428, 9, 52, "#6d4c41");
  rect(c, 0, 414, 246, 16, "#a9714b");
  for (let x = 0; x < 246; x += 30) stroke(c, [[x, 414], [x, 430]], "#8d5524", 3);
  rect(c, 0, 414, 246, 4, "#c68b59");
  const crate = (x, y, s, emblem) => {
    rect(c, x, y, s, s, "#c68b59");
    stroke(c, [[x, y], [x + s, y + s]], "#8d5524", 4);
    stroke(c, [[x + s, y], [x, y + s]], "#8d5524", 4);
    rrect(c, x, y, s, s, 3, "rgba(0,0,0,0)");
    c.strokeStyle = "#8d5524"; c.lineWidth = 4; c.strokeRect(x + 2, y + 2, s - 4, s - 4);
    if (emblem === "fish") {
      ell(c, x + s / 2, y + s / 2, 13, 7, "#177e89");
      poly(c, [[x + s / 2 + 11, y + s / 2], [x + s / 2 + 20, y + s / 2 - 8], [x + s / 2 + 20, y + s / 2 + 8]], "#177e89");
      circ(c, x + s / 2 - 6, y + s / 2 - 2, 2, "#fff");
    } else star4(c, x + s / 2, y + s / 2, 13, "#e4572e");
  };
  crate(128, 366, 48, D[10] ? "star" : "fish");
  crate(182, 380, 34, "fish");
  crate(96, 384, 30, "star");
  /* barrels + rope + lantern post */
  for (const bx of [34, 66]) {
    rrect(c, bx, 376, 28, 38, 9, "#8d5524");
    stroke(c, [[bx + 1, 386], [bx + 27, 386]], "#5d4037", 3.4);
    stroke(c, [[bx + 1, 404], [bx + 27, 404]], "#5d4037", 3.4);
  }
  ring(c, 224, 404, 13, "#d9b380", 5); ring(c, 224, 404, 7, "#c8a165", 4);
  stroke(c, [[16, 414], [16, 348]], "#37474f", 5);
  lantern(c, 16, 336, .72, "#ffb703", "rgba(255,183,3,.22)");
  cat(c, 206, 412, .8, "#f4a261", "#e76f51");
  vignette(c);
}

/* ================= Scene 2 — Forest Cottage ================= */
function paintForest(c, D) {
  reseed(202);
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 320, [[0, "#8fd0e8"], [.6, "#cdeffd"], [1, "#eaf7d8"]]));
  circ(c, 84, 70, 40, "rgba(255,213,79,.4)"); circ(c, 84, 70, 29, "#ffd23f");
  circ(c, 84, 70, 22, "#ffe066");
  cloud(c, 300, 58, .8, "#fff", "#e3f2fd");
  cloud(c, 520, 92, .62, "#fff", "#e3f2fd");
  if (!D[0]) bird(c, 452, 62, 1, "#37474f");          /* diff 0: bird */
  bird(c, 498, 84, .8, "#546e7a"); bird(c, 210, 104, .75, "#546e7a");
  /* rolling hills */
  ell(c, 90, 356, 300, 118, "#8fce6e"); ell(c, 560, 366, 320, 128, "#7cc45f");
  rect(c, 0, 360, PW, 120, grad(c, 0, 360, 0, 480, [[0, "#79bd57"], [1, "#4e8f3a"]]));
  /* back pines */
  pine(c, 36, 300, 1.25, "#2d6a4f", "#40916c");
  pine(c, 604, 296, 1.35, "#2d6a4f", "#40916c");
  pine(c, 556, 316, 1.0, "#1b4332", "#2d6a4f");
  pine(c, 96, 322, .9, "#1b4332", "#2d6a4f");
  /* apple tree (diff 1: apples -> lemons) */
  roundTree(c, 522, 330, 1.18, "#2d6a4f", "#52b788", D[1] ? "#ffd23f" : "#e63946");
  /* cottage */
  shadow(c, 300, 392, 150, 16);
  rect(c, 196, 268, 208, 118, "#fff3e0");
  for (let y = 282; y < 386; y += 18) stroke(c, [[196, y], [404, y]], "rgba(180,130,80,.35)", 2.4);
  for (let i = 0; i < 22; i++) circ(c, rr2(202, 398), rr2(274, 380), 2.2, "rgba(180,130,80,.4)");
  /* roof (diff 2: thatch colour) */
  poly(c, [[178, 272], [300, 182], [422, 272]], D[2] ? "#7f5539" : "#b5651d");
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    stroke(c, [[196 + t * 208, 264 - Math.abs(t - .5) * -0], [300, 190]], "rgba(0,0,0,0)", 1);
    stroke(c, [[196 + t * 100, 266], [286 + t * 26, 196]], "rgba(90,50,10,.35)", 3);
    stroke(c, [[404 - t * 100, 266], [314 - t * 26, 196]], "rgba(90,50,10,.35)", 3);
  }
  rect(c, 356, 196, 26, 48, "#9c6644");
  rect(c, 352, 190, 34, 10, "#7f5539");
  /* chimney smoke (diff 3: smoke puffs gone) */
  if (!D[3]) {
    circ(c, 374, 168, 11, "rgba(255,255,255,.9)");
    circ(c, 388, 146, 15, "rgba(255,255,255,.8)");
    circ(c, 408, 120, 19, "rgba(255,255,255,.65)");
    circ(c, 434, 96, 23, "rgba(255,255,255,.5)");
  }
  /* round attic window (diff 4: flower box / plain) */
  circ(c, 300, 240, 21, "#5d4037"); circ(c, 300, 240, 16, "#a8dadc");
  stroke(c, [[300, 224], [300, 256]], "#5d4037", 3); stroke(c, [[284, 240], [316, 240]], "#5d4037", 3);
  ell(c, 294, 233, 6, 4, "rgba(255,255,255,.8)", -.6);
  if (!D[4]) { flower(c, 284, 268, .9, "#ef476f"); flower(c, 300, 270, 1, "#ffd166"); flower(c, 316, 268, .9, "#ef476f"); }
  windowPane(c, 218, 300, 34, 40, true);
  windowPane(c, 350, 300, 34, 40, !D[5]);            /* diff 5: right window dark */
  /* door (diff 6: colour + wreath) */
  rrect(c, 280, 306, 42, 80, 18, D[6] ? "#6a4c93" : "#177e89");
  stroke(c, [[301, 310], [301, 384]], "rgba(0,0,0,.25)", 3);
  circ(c, 314, 348, 4.4, "#ffd23f");
  if (!D[6]) { ring(c, 301, 330, 11, "#2d6a4f", 6); circ(c, 301, 320, 3.4, "#e63946"); circ(c, 292, 336, 3.4, "#e63946"); circ(c, 310, 336, 3.4, "#ffd23f"); }
  rect(c, 272, 386, 58, 8, "#b08968");
  /* path + stepping stones */
  poly(c, [[284, 394], [320, 394], [356, 480], [238, 480]], "#e8d3a2");
  for (let i = 0; i < 5; i++) ell(c, 302 + (i % 2 ? 12 : -12), 406 + i * 16, 20 - i, 7, "#d9c08a");
  /* fence */
  for (let x = 18; x < 180; x += 27) {
    poly(c, [[x, 372], [x + 7, 360], [x + 14, 372], [x + 14, 402], [x, 402]], "#e9dcc3");
  }
  rect(c, 12, 378, 176, 6, "#d9c8a9"); rect(c, 12, 392, 176, 6, "#d9c8a9");
  for (let x = 452; x < 628; x += 27) {
    poly(c, [[x, 380], [x + 7, 368], [x + 14, 380], [x + 14, 410], [x, 410]], "#e9dcc3");
  }
  rect(c, 446, 386, 188, 6, "#d9c8a9"); rect(c, 446, 400, 188, 6, "#d9c8a9");
  /* garden: flowers, sunflowers (diff 7: sunflower count) */
  for (let i = 0; i < 34; i++)
    flower(c, rr2(14, 626), rr2(404, 472), rr2(.7, 1.15), pick(["#ef476f", "#ffd166", "#c77dff", "#ff8fa3", "#ffffff"]));
  for (let i = 0; i < 40; i++) grassTuft(c, rr2(8, 632), rr2(392, 476), rr2(.8, 1.3), pick(["#3e7d33", "#57a047"]));
  const sunflower = (x, y, s) => {
    stroke(c, [[x, y], [x, y - 52 * s]], "#2e7d46", 4.4 * s);
    ell(c, x - 12 * s, y - 26 * s, 12 * s, 6 * s, "#40916c", -.6);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      ell(c, x + Math.cos(a) * 15 * s, y - 58 * s + Math.sin(a) * 15 * s, 9 * s, 5 * s, "#ffb703", a);
    }
    circ(c, x, y - 58 * s, 11 * s, "#6b4226");
    for (let i = 0; i < 7; i++) circ(c, x + rr2(-7, 7) * s, y - 58 * s + rr2(-7, 7) * s, 1.7 * s, "#8d5a2b");
  };
  sunflower(140, 442, 1); sunflower(172, 452, .85);
  if (!D[7]) sunflower(108, 456, .92);
  /* mushrooms (diff 8: cap colour) */
  const mushroom = (x, y, s, cap) => {
    rrect(c, x - 6 * s, y - 18 * s, 12 * s, 18 * s, 5 * s, "#fff3e0");
    c.fillStyle = cap; c.beginPath(); c.arc(x, y - 16 * s, 19 * s, Math.PI, 0); c.fill();
    circ(c, x - 8 * s, y - 26 * s, 3.6 * s, "#fff"); circ(c, x + 6 * s, y - 31 * s, 4.4 * s, "#fff");
    circ(c, x + 12 * s, y - 20 * s, 2.8 * s, "#fff");
  };
  mushroom(428, 448, 1.1, D[8] ? "#6a4c93" : "#e63946");
  mushroom(458, 456, .75, "#e63946"); mushroom(404, 458, .6, "#f4845f");
  /* fox (diff 9: tail tip / scarf) */
  shadow(c, 84, 452, 44, 8);
  ell(c, 78, 430, 34, 19, "#f4845f");
  circ(c, 112, 416, 17, "#f4845f");
  poly(c, [[100, 404], [103, 386], [114, 400]], "#f4845f");
  poly(c, [[114, 400], [126, 386], [128, 406]], "#f4845f");
  poly(c, [[104, 401], [106, 391], [112, 399]], "#5d4037");
  ell(c, 122, 424, 11, 8, "#fff3e0");
  circ(c, 116, 414, 2.6, "#263238"); circ(c, 130, 420, 3, "#263238");
  stroke(c, [[52, 446], [52, 430]], "#e76f51", 8); stroke(c, [[96, 448], [96, 432]], "#e76f51", 8);
  stroke(c, [[48, 428], [18, 414], [12, 392]], "#f4845f", 15);
  if (!D[9]) stroke(c, [[16, 402], [12, 392]], "#fff3e0", 14);
  else { rrect(c, 96, 428, 26, 10, 5, "#177e89"); rect(c, 112, 436, 9, 20, "#177e89"); }
  /* beehive (diff 10) */
  stroke(c, [[206, 330], [206, 348]], "#6b4226", 4);
  if (!D[10]) {
    ell(c, 206, 372, 22, 26, "#ffb703");
    for (let i = -2; i <= 2; i++) stroke(c, [[186, 372 + i * 10], [226, 372 + i * 10]], "#e08900", 3.4);
    ell(c, 206, 382, 7, 9, "#6b4226");
    circ(c, 238, 352, 4, "#ffd23f"); ell(c, 238, 346, 6, 3.4, "rgba(255,255,255,.85)", -.5);
    circ(c, 176, 362, 4, "#ffd23f"); ell(c, 176, 356, 6, 3.4, "rgba(255,255,255,.85)", .5);
  }
  /* butterflies */
  const butterfly = (x, y, col) => {
    ell(c, x - 8, y - 5, 9, 6, col, -.6); ell(c, x + 8, y - 5, 9, 6, col, .6);
    ell(c, x - 7, y + 5, 7, 5, col, .6); ell(c, x + 7, y + 5, 7, 5, col, -.6);
    stroke(c, [[x, y - 8], [x, y + 8]], "#37474f", 3.4);
  };
  butterfly(478, 196, "#c77dff"); butterfly(150, 168, "#ff8fa3");
  vignette(c);
}

/* ================= Scene 3 — Night Market ================= */
function paintMarket(c, D) {
  reseed(303);
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 360, [[0, "#1d3557"], [.55, "#2a4a7f"], [1, "#4a5d8f"]]));
  for (let i = 0; i < 90; i++) {
    const x = rr2(4, 636), y = rr2(4, 250);
    if (rnd() < .18) star4(c, x, y, rr2(4, 8), "rgba(255,240,180,.95)");
    else circ(c, x, y, rr2(.8, 2.2), "rgba(255,255,255,.85)");
  }
  /* moon (diff 0: crescent -> full) */
  circ(c, 556, 66, 44, "rgba(255,240,180,.18)");
  circ(c, 556, 66, 32, "#ffeeb8");
  if (!D[0]) circ(c, 574, 56, 28, "#223c66");
  else { circ(c, 544, 56, 6, "#ecd28f"); circ(c, 566, 78, 4.6, "#ecd28f"); circ(c, 550, 80, 3.4, "#ecd28f"); }
  /* rooftops silhouette */
  poly(c, [[0, 210], [70, 168], [150, 210]], "#16283f");
  poly(c, [[120, 214], [220, 158], [320, 214]], "#1b3049");
  poly(c, [[300, 212], [410, 164], [520, 212]], "#16283f");
  poly(c, [[500, 214], [580, 176], [640, 214]], "#1b3049");
  for (let i = 0; i < 14; i++) rect(c, rr2(16, 610), rr2(186, 208), 9, 12,
    rnd() < .7 ? "rgba(255,209,102,.9)" : "rgba(120,150,190,.5)");
  /* lantern strings (diff 1: one lantern colour; diff 2: string sag lanterns) */
  const string = (x0, y0, x1, y1, sag, cols, specialAt, specialCol) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]);
    }
    stroke(c, pts, "rgba(10,16,28,.8)", 2.4);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
      stroke(c, [[x, y], [x, y + 12]], "rgba(10,16,28,.8)", 2);
      lantern(c, x, y + 30, .78, i === specialAt ? specialCol : cols[i % cols.length],
              "rgba(255,190,80,.16)");
    }
  };
  string(-10, 96, 330, 70, 42, ["#ef476f", "#ffd166", "#06d6a0", "#ff8c42"], 3, D[1] ? "#118ab2" : "#ffd166");
  string(310, 66, 650, 104, 46, ["#ffd166", "#ef476f", "#ff8c42", "#06d6a0"], -1, "#fff");
  /* ground */
  rect(c, 0, 398, PW, 82, grad(c, 0, 398, 0, 480, [[0, "#3d405b"], [1, "#26293d"]]));
  for (let i = 0; i < 30; i++) ell(c, rr2(10, 630), rr2(410, 470), rr2(16, 34), 5, "rgba(255,220,160,.10)");
  /* stalls */
  const stall = (x, awningA, awningB, sign, signCol) => {
    shadow(c, x + 88, 414, 100, 12);
    rect(c, x + 8, 292, 10, 118, "#6d4c41"); rect(c, x + 158, 292, 10, 118, "#6d4c41");
    rect(c, x, 356, 176, 52, "#8d5a2b");
    for (let i = 0; i < 6; i++) stroke(c, [[x + 8 + i * 30, 356], [x + 8 + i * 30, 408]], "rgba(0,0,0,.22)", 3);
    rect(c, x - 4, 348, 184, 12, "#a9714b");
    for (let i = 0; i < 7; i++) {                       /* striped awning */
      const ax = x - 10 + i * 28;
      poly(c, [[ax, 252], [ax + 28, 252], [ax + 34, 296], [ax - 6, 296]], i % 2 ? awningB : awningA);
      ell(c, ax + 14, 296, 15, 7, i % 2 ? awningB : awningA);
    }
    rrect(c, x + 48, 258, 80, 30, 8, "#fff3e0");
    c.strokeStyle = signCol; c.lineWidth = 3; c.strokeRect(x + 51, 261, 74, 24);
    text(c, sign, x + 88, 274, "800 17px Georgia,serif", signCol);
  };
  stall(28, "#e63946", "#fff3e0", D[2] ? "TEA ☕" : "FRUIT", "#c1443c");   /* diff 2: sign */
  stall(436, "#177e89", "#fff3e0", "SPICES", "#0f5e66");
  /* fruit stall goods: crates of oranges/apples (diff 3: pile colour) */
  const fruitPile = (x, y, col, leaf) => {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 4 - row; i++)
        circ(c, x + i * 21 + row * 10, y - row * 16, 10.5, col);
    ell(c, x + 30, y - 42, 8, 4.4, leaf, -.5);
  };
  fruitPile(52, 344, D[3] ? "#9b5de5" : "#ff8c42", "#2d6a4f");
  fruitPile(132, 344, "#e63946", "#2d6a4f");
  /* hanging bananas (diff 4: bunch gone) */
  if (!D[4]) {
    stroke(c, [[196, 296], [196, 312]], "#6d4c41", 3);
    for (let i = -2; i <= 2; i++)
      stroke(c, [[196, 312], [196 + i * 8, 330], [196 + i * 11, 344]], "#ffd23f", 6);
  }
  /* spice stall: pyramid bowls (diff 5: middle spice colour) */
  const spice = (x, col) => {
    poly(c, [[x - 24, 348], [x + 24, 348], [x, 316]], col);
    ell(c, x, 348, 30, 8, "#5d4037"); ell(c, x, 345, 30, 7, "#8d5a2b");
  };
  spice(482, "#e4572e"); spice(544, D[5] ? "#06d6a0" : "#ffb703"); spice(600, "#c1443c");
  /* jars on ground (diff 6: jar count) */
  const jar = (x, y, s, col) => {
    ell(c, x, y - 16 * s, 15 * s, 18 * s, col);
    rect(c, x - 8 * s, y - 38 * s, 16 * s, 8 * s, col);
    ell(c, x, y - 38 * s, 9 * s, 3.4 * s, "#5d4037");
    stroke(c, [[x - 13 * s, y - 20 * s], [x + 13 * s, y - 20 * s]], "rgba(255,243,224,.75)", 3.4 * s);
  };
  jar(452, 452, 1, "#b56576"); jar(490, 458, .8, "#6d597a");
  if (!D[6]) jar(524, 450, .92, "#e88ca0");
  /* centre: noodle cart */
  shadow(c, 320, 448, 104, 13);
  rect(c, 238, 356, 164, 62, "#7f5539");
  for (let i = 0; i < 6; i++) stroke(c, [[250 + i * 28, 356], [250 + i * 28, 418]], "rgba(0,0,0,.22)", 3);
  rect(c, 230, 346, 180, 13, "#a9714b");
  circ(c, 268, 432, 17, "#37474f"); circ(c, 268, 432, 7, "#b0bec5");
  circ(c, 374, 432, 17, "#37474f"); circ(c, 374, 432, 7, "#b0bec5");
  stroke(c, [[252, 356], [252, 268]], "#6d4c41", 7); stroke(c, [[390, 356], [390, 268]], "#6d4c41", 7);
  poly(c, [[232, 272], [321, 224], [410, 272]], D[7] ? "#06d6a0" : "#ffb703");   /* diff 7: canopy */
  for (let i = 0; i < 6; i++) ell(c, 248 + i * 30, 272, 16, 7, D[7] ? "#06d6a0" : "#ffb703");
  lantern(c, 252, 300, .8, "#ef476f", "rgba(239,71,111,.25)");
  lantern(c, 390, 300, .8, "#ffd166", "rgba(255,209,102,.25)");
  /* steaming pot (diff 8: steam) */
  rrect(c, 292, 316, 58, 32, 8, "#546e7a"); ell(c, 321, 316, 29, 7, "#90a4ae");
  ell(c, 321, 315, 24, 5.4, "#f4a261");
  if (!D[8]) for (const dx of [-14, 0, 14])
    stroke(c, [[321 + dx, 306], [315 + dx, 292], [327 + dx, 280], [320 + dx, 266]],
           "rgba(255,255,255,.75)", 4);
  /* bowls row */
  for (let i = 0; i < 3; i++) {
    const x = 262 + i * 0; /* keep cart tidy; bowls below */
    void x;
  }
  for (const bx of [252, 382]) {
    c.fillStyle = "#fff3e0"; c.beginPath(); c.arc(bx, 340, 14, 0, Math.PI); c.fill();
    ell(c, bx, 340, 14, 4, "#e4572e");
  }
  /* cat on a crate (diff 9: patch) + crate */
  rect(c, 84, 420, 62, 40, "#a9714b");
  stroke(c, [[84, 420], [146, 460]], "#7f5539", 4); stroke(c, [[146, 420], [84, 460]], "#7f5539", 4);
  cat(c, 114, 418, .95, "#eceff1", D[9] ? null : "#37474f");
  /* string lights reflection puddle + paper boat */
  ell(c, 320, 466, 90, 9, "rgba(140,180,255,.16)");
  poly(c, [[300, 464], [322, 448], [344, 464], [334, 470], [310, 470]], "#fff3e0");
  poly(c, [[322, 448], [322, 464], [336, 464]], "#ffd9a0");
  vignette(c, "rgba(6,10,26,.34)");
}

/* ================= Scene 4 — Coral Reef ================= */
function paintReef(c, D) {
  reseed(404);
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 480, [[0, "#48cae4"], [.45, "#0096c7"], [1, "#023e8a"]]));
  /* god rays */
  for (let i = 0; i < 6; i++)
    poly(c, [[40 + i * 108, 0], [86 + i * 108, 0], [40 + i * 108, 480], [-30 + i * 108, 480]],
         "rgba(255,255,220,.07)");
  ell(c, 320, -30, 380, 60, "rgba(255,255,255,.35)");
  /* bubbles */
  for (let i = 0; i < 42; i++) {
    const x = rr2(10, 630), y = rr2(16, 420), r = rr2(2.4, 7);
    ring(c, x, y, r, "rgba(255,255,255,.55)", 1.6);
    circ(c, x - r * .35, y - r * .35, r * .28, "rgba(255,255,255,.8)");
  }
  /* sandy floor */
  poly(c, [[0, 420], [140, 398], [330, 414], [500, 396], [640, 418], [640, 480], [0, 480]], "#f2d492");
  for (let i = 0; i < 40; i++) ell(c, rr2(6, 634), rr2(420, 472), rr2(8, 26), 3.4, "rgba(190,150,80,.35)");
  /* rocks */
  const rock = (x, y, s, col) => {
    poly(c, [[x - 52 * s, y], [x - 34 * s, y - 34 * s], [x - 6 * s, y - 48 * s],
             [x + 30 * s, y - 40 * s], [x + 52 * s, y]], col);
    poly(c, [[x - 34 * s, y - 34 * s], [x - 6 * s, y - 48 * s], [x + 4 * s, y]], "rgba(255,255,255,.14)");
  };
  rock(96, 440, 1.15, "#5e6b8c"); rock(548, 444, 1.3, "#54627f"); rock(330, 452, .8, "#67779c");
  /* corals */
  const branchCoral = (x, y, s, col) => {
    const branch = (bx, by, ang, len, w, depth) => {
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      stroke(c, [[bx, by], [ex, ey]], col, w);
      circ(c, ex, ey, w * .62, col);
      if (depth > 0) {
        branch(ex, ey, ang - .48, len * .74, w * .72, depth - 1);
        branch(ex, ey, ang + .42, len * .78, w * .72, depth - 1);
      }
    };
    branch(x, y, -Math.PI / 2, 34 * s, 11 * s, 3);
  };
  branchCoral(70, 428, 1, D[0] ? "#06d6a0" : "#ff6b9d");       /* diff 0: coral colour */
  branchCoral(586, 432, .92, "#ff8c42");
  branchCoral(168, 446, .62, "#c77dff");
  const fanCoral = (x, y, s, col) => {
    for (let i = -4; i <= 4; i++)
      stroke(c, [[x, y], [x + i * 11 * s, y - (46 - Math.abs(i) * 4) * s]], col, 3.4 * s);
    for (let r = 14; r < 46; r += 11)
      stroke(c, [[x - r * .95 * s, y - r * .8 * s], [x, y - r * 1.06 * s], [x + r * .95 * s, y - r * .8 * s]], col, 2 * s);
  };
  fanCoral(478, 444, 1, "#ff9e6d");
  /* anemone */
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI + i * (Math.PI / 15);
    stroke(c, [[252, 448], [252 + Math.cos(a) * 26, 448 + Math.sin(a) * 26]], "#80ffdb", 5);
    circ(c, 252 + Math.cos(a) * 27, 448 + Math.sin(a) * 27, 4, "#caf0f8");
  }
  ell(c, 252, 450, 22, 9, "#06d6a0");
  /* seaweed */
  const weed = (x, h, col) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push([x + Math.sin(i * 1.2 + x) * 9, 452 - (h / 8) * i]);
    stroke(c, pts, col, 7);
  };
  weed(24, 150, "#2d9d63"); weed(44, 110, "#3cb371"); weed(618, 168, "#2d9d63");
  weed(596, 118, "#3cb371"); weed(404, 96, "#2d9d63");
  /* turtle (diff 1: shell pattern) */
  shadow(c, 452, 196, 66, 12);
  ell(c, 410, 168, 20, 10, "#57a773", .7); ell(c, 500, 172, 20, 10, "#57a773", -.7);
  ell(c, 428, 128, 18, 9, "#57a773", -.8);
  ell(c, 458, 148, 56, 40, "#2d6a4f");
  ell(c, 458, 142, 48, 33, D[1] ? "#40916c" : "#52b788");
  if (!D[1]) {
    for (const [dx, dy, r] of [[-26, -8, 13], [0, -16, 15], [26, -8, 13], [-13, 12, 12], [14, 12, 12]])
      poly(c, [[458 + dx, 142 + dy - r], [458 + dx + r, 142 + dy - r / 3], [458 + dx + r, 142 + dy + r / 2],
               [458 + dx, 142 + dy + r], [458 + dx - r, 142 + dy + r / 2], [458 + dx - r, 142 + dy - r / 3]],
           "#2d6a4f");
  } else star4(c, 458, 140, 20, "#ffd23f");
  circ(c, 522, 140, 17, "#74c69d");
  circ(c, 528, 134, 3, "#123524"); ell(c, 534, 146, 6, 4, "#95d5b2");
  circ(c, 516, 148, 4, "rgba(255,150,170,.7)");
  /* clownfish pair (diff 2: stripes) */
  const clown = (x, y, s, flip, stripes) => {
    c.save(); c.translate(x, y); c.scale(flip * s, s);
    poly(c, [[-26, 0], [-44, -16], [-44, 16]], "#ff8c42");
    ell(c, 0, 0, 32, 19, "#ff8c42");
    if (stripes) { ell(c, 12, 0, 7, 18, "#fff"); ell(c, -12, 0, 6, 16, "#fff"); }
    ell(c, -2, 10, 12, 6, "#f4845f", .5);
    circ(c, 20, -5, 3.6, "#123524"); circ(c, 21.4, -6.4, 1.3, "#fff");
    stroke(c, [[26, 4], [30, 6]], "#b3541e", 2.4);
    c.restore();
  };
  clown(150, 150, 1, 1, !D[2]);
  clown(216, 196, .72, -1, true);
  /* blue tang (diff 3: tail colour) */
  c.save(); c.translate(330, 262); c.rotate(-.08);
  poly(c, [[-34, 0], [-56, -18], [-52, 0], [-56, 18]], D[3] ? "#ef476f" : "#ffd23f");
  ell(c, 0, 0, 42, 24, "#118ab2");
  ell(c, 4, -6, 34, 15, "#073b6e");
  ell(c, 10, 2, 22, 11, "#118ab2");
  circ(c, 28, -6, 4, "#0b2239"); circ(c, 29.4, -7.4, 1.4, "#fff");
  c.restore();
  /* seahorse (diff 4: present / gone) */
  if (!D[4]) {
    stroke(c, [[180, 294], [166, 316], [174, 342], [194, 350], [202, 334], [190, 326]], "#ffb703", 13);
    ell(c, 184, 286, 15, 19, "#ffb703", .3);
    poly(c, [[194, 276], [218, 282], [194, 290]], "#ffb703");
    circ(c, 188, 278, 3.4, "#5d4037");
    poly(c, [[172, 270], [166, 252], [182, 262]], "#fb8500");
    ell(c, 162, 300, 13, 7, "rgba(255,183,3,.75)", -.7);
    for (let i = 0; i < 4; i++) stroke(c, [[170, 300 + i * 13], [190, 304 + i * 13]], "#fb8500", 3);
  }
  /* jellyfish (diff 5: colour) */
  const jelly = (x, y, s, col, deep) => {
    circ(c, x, y, 30 * s, "rgba(255,255,255,.18)");
    c.fillStyle = col; c.beginPath(); c.arc(x, y, 24 * s, Math.PI, 0); c.fill();
    ell(c, x, y, 24 * s, 7 * s, deep);
    circ(c, x - 8 * s, y - 12 * s, 4 * s, "rgba(255,255,255,.65)");
    for (let i = -2; i <= 2; i++) {
      const pts = [];
      for (let k = 0; k <= 5; k++) pts.push([x + i * 9 * s + Math.sin(k * 1.6 + i) * 5 * s, y + 4 * s + k * 13 * s]);
      stroke(c, pts, col, 4 * s);
    }
  };
  jelly(552, 268, 1, D[5] ? "rgba(199,125,255,.85)" : "rgba(255,143,171,.88)", D[5] ? "#9d4edd" : "#ef476f");
  jelly(66, 92, .66, "rgba(144,224,239,.85)", "#48cae4");
  /* treasure chest (diff 6: open / shut) */
  shadow(c, 330, 448, 58, 10);
  rect(c, 288, 406, 84, 40, "#7f5539");
  for (let i = 0; i < 4; i++) stroke(c, [[288, 414 + i * 9], [372, 414 + i * 9]], "rgba(0,0,0,.25)", 3);
  rect(c, 322, 406, 16, 40, "#5d4037");
  if (!D[6]) {
    ell(c, 330, 404, 40, 13, "#ffd23f");
    for (let i = 0; i < 12; i++) circ(c, 330 + rr2(-34, 34), 402 + rr2(-8, 4), 5, pick(["#ffd23f", "#ffb703", "#ffe066"]));
    star4(c, 312, 396, 7, "#ef476f"); star4(c, 350, 398, 6, "#06d6a0");
    c.save(); c.translate(288, 406); c.rotate(-.62);
    rrect(c, 0, -26, 84, 26, 12, "#8d5a2b"); rect(c, 34, -26, 16, 26, "#5d4037");
    c.restore();
  } else {
    for (let i = 0; i < 12; i++) { rr2(-34, 34); rr2(-8, 4); pick(["#ffd23f", "#ffb703", "#ffe066"]); }
    rrect(c, 288, 382, 84, 26, 12, "#8d5a2b"); rect(c, 322, 382, 16, 26, "#5d4037");
  }
  rrect(c, 321, 402, 18, 20, 4, "#ffd23f"); circ(c, 330, 410, 3.6, "#7f5539");
  /* starfish (diff 7: colour) + shells */
  const starfish = (x, y, s, col) => {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      ell(c, x + Math.cos(a) * 15 * s, y + Math.sin(a) * 15 * s, 15 * s, 7.4 * s, col, a);
    }
    circ(c, x, y, 10 * s, col);
    for (let i = 0; i < 8; i++) circ(c, x + rr2(-13, 13) * s, y + rr2(-13, 13) * s, 1.9 * s, "rgba(255,255,255,.8)");
  };
  starfish(150, 452, 1, D[7] ? "#118ab2" : "#ff8c42");
  starfish(520, 462, .7, "#ef476f");
  const shell = (x, y, s, col) => {
    c.fillStyle = col; c.beginPath(); c.arc(x, y, 14 * s, Math.PI, 0); c.fill();
    for (let i = -2; i <= 2; i++) stroke(c, [[x, y], [x + i * 6 * s, y - 13 * s]], "rgba(120,60,90,.4)", 2 * s);
  };
  shell(226, 464, 1, "#ffc8dd"); shell(438, 466, .8, "#ffafcc"); shell(60, 468, .75, "#ffe5ec");
  /* small fish school (diff 8: count) */
  const tinyFish = (x, y, s, col) => {
    ell(c, x, y, 13 * s, 6.4 * s, col);
    poly(c, [[x - 11 * s, y], [x - 20 * s, y - 7 * s], [x - 20 * s, y + 7 * s]], col);
    circ(c, x + 7 * s, y - 1.6 * s, 1.7 * s, "#0b2239");
  };
  const school = [[262, 96], [300, 78], [338, 98], [282, 122], [322, 128], [364, 76], [238, 76]];
  school.forEach(([x, y], i) => { if (!(D[8] && i === 2)) tinyFish(x, y, 1, i % 2 ? "#ffd166" : "#ffe89a"); });
  /* octopus peeking (diff 9: bow) */
  ell(c, 96, 356, 30, 26, "#c77dff");
  circ(c, 85, 350, 4, "#2b1055"); circ(c, 107, 350, 4, "#2b1055");
  circ(c, 86.4, 348.6, 1.5, "#fff"); circ(c, 108.4, 348.6, 1.5, "#fff");
  stroke(c, [[90, 362], [96, 366], [102, 362]], "#2b1055", 2.6);
  circ(c, 76, 360, 5, "rgba(255,150,190,.8)"); circ(c, 116, 360, 5, "rgba(255,150,190,.8)");
  for (let i = -2; i <= 2; i++)
    stroke(c, [[96 + i * 13, 378], [96 + i * 17, 392], [96 + i * 13, 400]], "#c77dff", 9);
  if (!D[9]) {
    poly(c, [[112, 330], [130, 320], [130, 340]], "#ef476f");
    poly(c, [[112, 330], [96, 320], [96, 340]], "#ef476f");
    circ(c, 112, 330, 5, "#c9184a");
  }
  vignette(c, "rgba(2,32,71,.30)");
}

/* ================= Scene 5 — Snowy Mountain Train ================= */
function paintSnow(c, D) {
  reseed(505);
  rect(c, 0, 0, PW, PH, grad(c, 0, 0, 0, 330, [[0, "#a8c6e8"], [.55, "#d7e9f7"], [1, "#fdf3e3"]]));
  /* low winter sun (diff 0: scarf-coloured halo -> plain) */
  circ(c, 96, 78, 46, D[0] ? "rgba(255,209,102,.25)" : "rgba(255,170,90,.4)");
  circ(c, 96, 78, 30, "#ffd9a0"); circ(c, 96, 78, 23, "#ffe9c4");
  cloud(c, 330, 62, .85, "#ffffff", "#dbe9f5");
  cloud(c, 540, 108, .6, "#ffffff", "#dbe9f5");
  /* mountains */
  const mountain = (x, base, w, h, rockCol) => {
    poly(c, [[x - w / 2, base], [x, base - h], [x + w / 2, base]], rockCol);
    poly(c, [[x - w * .17, base - h * .72], [x, base - h], [x + w * .17, base - h * .72],
             [x + w * .07, base - h * .8], [x, base - h * .7], [x - w * .08, base - h * .82]], "#ffffff");
    poly(c, [[x, base - h], [x + w / 2, base], [x + w * .12, base]], "rgba(40,60,100,.18)");
  };
  mountain(150, 330, 340, 218, "#7d94b8");
  mountain(420, 336, 400, 256, "#6d87ad");
  mountain(600, 330, 260, 178, "#7d94b8");
  /* snowfield */
  poly(c, [[0, 322], [200, 306], [430, 318], [640, 304], [640, 480], [0, 480]], "#f4f9ff");
  ell(c, 130, 392, 190, 42, "#e6f0fb"); ell(c, 520, 404, 210, 46, "#e9f2fc");
  for (let i = 0; i < 50; i++) star4(c, rr2(8, 632), rr2(330, 470), rr2(2.4, 4.6), "rgba(255,255,255,.95)");
  /* pine forest */
  const snowyPine = (x, y, s) => {
    pine(c, x, y, s, "#1f5c46", "#2d7a5c");
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s, top = y - (78 - i * 24) * s;
      poly(c, [[x - w / 2, top + 34 * s], [x, top], [x + w / 2, top + 34 * s],
               [x + w / 4, top + 26 * s], [x, top + 32 * s], [x - w / 4, top + 26 * s]],
           "rgba(255,255,255,.85)");
    }
  };
  snowyPine(42, 356, 1.3); snowyPine(96, 368, 1.0); snowyPine(596, 352, 1.4);
  snowyPine(548, 372, 1.05); snowyPine(500, 348, .8); snowyPine(140, 344, .78);
  /* decorated tree (diff 1: baubles / plain) */
  snowyPine(452, 392, 1.25);
  if (!D[1]) {
    const cols = ["#e63946", "#ffd23f", "#118ab2", "#ef476f", "#06d6a0"];
    [[452, 322], [436, 340], [468, 342], [428, 362], [452, 358], [476, 364], [440, 380], [466, 382]]
      .forEach(([x, y], i) => circ(c, x, y, 5.4, cols[i % cols.length]));
    star4(c, 452, 300, 11, "#ffd23f");
  }
  /* cabin */
  shadow(c, 196, 404, 104, 13);
  rect(c, 122, 318, 148, 80, "#8d5a2b");
  for (let y = 330; y < 398; y += 13) stroke(c, [[122, y], [270, y]], "rgba(60,35,10,.45)", 3.4);
  poly(c, [[106, 322], [196, 258], [286, 322]], "#6d4c41");
  poly(c, [[106, 322], [196, 258], [286, 322], [262, 322], [196, 276], [130, 322]], "#ffffff");
  rect(c, 238, 272, 22, 40, "#7a6a5f"); rect(c, 234, 266, 30, 9, "#ffffff");
  if (!D[2]) {  /* diff 2: chimney smoke */
    circ(c, 252, 248, 10, "rgba(255,255,255,.92)");
    circ(c, 264, 228, 14, "rgba(255,255,255,.8)");
    circ(c, 282, 206, 18, "rgba(255,255,255,.62)");
  }
  windowPane(c, 138, 336, 30, 34, true);
  windowPane(c, 226, 336, 30, 34, !D[3]);            /* diff 3: window dark */
  rrect(c, 182, 334, 30, 64, 12, D[4] ? "#177e89" : "#c1443c");  /* diff 4: door */
  circ(c, 205, 368, 3.6, "#ffd23f");
  ring(c, 197, 350, 9, "#2d6a4f", 5.4); circ(c, 197, 342, 3, "#e63946");
  /* icicles */
  for (let x = 118; x < 282; x += 17)
    poly(c, [[x, 322], [x + 7, 322], [x + 3.5, 338 + (x % 3) * 5]], "rgba(190,225,250,.9)");
  /* snowman (diff 5: scarf colour; diff 6: carrot / smile swap) */
  shadow(c, 84, 452, 46, 9);
  circ(c, 84, 424, 30, "#ffffff"); circ(c, 84, 380, 22, "#ffffff"); circ(c, 84, 346, 16, "#ffffff");
  ell(c, 74, 414, 16, 10, "rgba(180,210,240,.5)", -.5);
  circ(c, 78, 342, 2.6, "#263238"); circ(c, 90, 342, 2.6, "#263238");
  if (!D[6]) poly(c, [[84, 346], [108, 350], [84, 352]], "#ff8c42");
  else stroke(c, [[76, 352], [84, 357], [92, 352]], "#263238", 2.6);
  circ(c, 72, 352, 4, "rgba(255,150,170,.75)"); circ(c, 96, 352, 4, "rgba(255,150,170,.75)");
  rrect(c, 62, 358, 44, 12, 6, D[5] ? "#6a4c93" : "#e63946");
  rect(c, 92, 368, 11, 26, D[5] ? "#6a4c93" : "#e63946");
  stroke(c, [[92, 376], [103, 376]], "#ffd23f", 3); stroke(c, [[92, 386], [103, 386]], "#ffd23f", 3);
  circ(c, 84, 392, 3.4, "#263238"); circ(c, 84, 406, 3.4, "#263238"); circ(c, 84, 420, 3.4, "#263238");
  stroke(c, [[62, 384], [34, 362]], "#6b4226", 4.4);
  stroke(c, [[34, 362], [26, 350]], "#6b4226", 3.4); stroke(c, [[34, 362], [22, 364]], "#6b4226", 3.4);
  stroke(c, [[106, 384], [132, 366]], "#6b4226", 4.4);
  /* tracks */
  stroke(c, [[0, 446], [640, 430]], "#8a97a8", 5);
  stroke(c, [[0, 462], [640, 446]], "#8a97a8", 5);
  for (let x = 6; x < 640; x += 34)
    stroke(c, [[x, 452 - x * .025], [x + 8, 468 - x * .025]], "#7a5c3e", 7);
  /* train: locomotive (diff 7: body colour) + cars (diff 8: gift car load) */
  const wheel = (x, y, r) => {
    circ(c, x, y, r, "#37474f"); circ(c, x, y, r * .45, "#b0bec5");
    stroke(c, [[x - r, y], [x + r, y]], "#78909c", 3); stroke(c, [[x, y - r], [x, y + r]], "#78909c", 3);
  };
  shadow(c, 400, 452, 210, 12);
  /* gift car */
  rect(c, 196, 392, 104, 40, "#2a9d8f"); rect(c, 196, 392, 104, 9, "#1d7874");
  if (!D[8]) {
    rrect(c, 210, 362, 34, 32, 4, "#e63946");
    stroke(c, [[227, 362], [227, 394]], "#ffd23f", 5); stroke(c, [[210, 378], [244, 378]], "#ffd23f", 5);
    rrect(c, 250, 370, 28, 24, 4, "#6a4c93");
    stroke(c, [[264, 370], [264, 394]], "#ffd23f", 4.4);
  } else {
    ell(c, 248, 384, 42, 14, "#ffffff");
  }
  wheel(222, 438, 13); wheel(276, 436, 13);
  /* passenger car (diff 9: window count lit) */
  rect(c, 308, 376, 118, 56, "#38618c"); rect(c, 308, 368, 118, 12, "#ffffff");
  for (let i = 0; i < 4; i++)
    windowPane(c, 320 + i * 27, 388, 19, 22, !(D[9] && i === 2));
  wheel(334, 438, 13); wheel(402, 436, 13);
  /* locomotive */
  rect(c, 434, 392, 128, 40, D[7] ? "#6a4c93" : "#c1443c");
  rrect(c, 452, 366, 84, 34, 15, D[7] ? "#7b5ea7" : "#d95d4e");
  rect(c, 434, 392, 128, 8, "#ffd23f");
  rect(c, 536, 352, 30, 80, "#37474f");
  windowPane(c, 542, 360, 18, 20, true);
  poly(c, [[530, 352], [551, 336], [572, 352]], "#ffffff");
  rect(c, 462, 338, 18, 32, "#37474f");
  poly(c, [[456, 338], [486, 338], [480, 324], [462, 324]], "#37474f");
  circ(c, 471, 308, 13, "rgba(255,255,255,.9)");
  circ(c, 458, 288, 17, "rgba(255,255,255,.75)");
  circ(c, 440, 264, 21, "rgba(255,255,255,.55)");
  circ(c, 444, 384, 10, "#ffd23f"); circ(c, 444, 384, 6, "#fff3b0");
  poly(c, [[434, 432], [404, 448], [434, 448]], "#8a97a8");
  wheel(466, 436, 16); wheel(512, 434, 16); wheel(552, 436, 13);
  stroke(c, [[466, 436], [552, 436]], "#ffd23f", 4);
  /* falling snow (same seeded flakes both panels) */
  for (let i = 0; i < 110; i++) circ(c, rr2(2, 638), rr2(2, 470), rr2(1.4, 3.6), "rgba(255,255,255,.9)");
  /* rabbit (diff 10) */
  if (!D[10]) {
    shadow(c, 356, 350, 30, 7);
    ell(c, 356, 336, 24, 15, "#eceff1");
    circ(c, 378, 326, 12, "#eceff1");
    ell(c, 372, 302, 5.4, 16, "#eceff1", -.18); ell(c, 384, 302, 5.4, 16, "#eceff1", .18);
    ell(c, 372, 304, 2.6, 11, "#ffc8dd", -.18); ell(c, 384, 304, 2.6, 11, "#ffc8dd", .18);
    circ(c, 382, 324, 2.4, "#263238"); circ(c, 389, 329, 2.2, "#ef476f");
    circ(c, 334, 330, 8, "#ffffff");
    ell(c, 366, 350, 13, 5, "#dfe7ee");
  }
  vignette(c, "rgba(40,70,120,.18)");
}

/* ================= registry =================
   diffs: click centre + radius in panel space, and the reveal label. */
const SCENES = [
  { id: "harbor", name: "Harbor Dawn", short: "Harbor", blurb: "Gulls, sails and a lighthouse waking up.",
    paint: paintHarbor, diffs: [
      { x: 542, y: 76, r: 68, label: "The sun lost its rays and blushed pink" },
      { x: 150, y: 70, r: 70, label: "The big cloud shrank and turned grey" },
      { x: 86, y: 216, r: 80, label: "The lighthouse stripes changed colour" },
      { x: 102, y: 54, r: 34, label: "The flag turned purple with a star" },
      { x: 330, y: 292, r: 52, label: "The sail gained orange stripes" },
      { x: 472, y: 380, r: 48, label: "The fishing boat's hull turned green" },
      { x: 572, y: 414, r: 38, label: "The buoy vanished" },
      { x: 174, y: 272, r: 30, label: "A cottage window went dark" },
      { x: 398, y: 112, r: 34, label: "One gull flew away" },
      { x: 181, y: 240, r: 42, label: "The cottage roof turned purple" },
      { x: 152, y: 390, r: 38, label: "The crate emblem: fish became a star" },
    ] },
  { id: "forest", name: "Forest Cottage", short: "Forest", blurb: "A storybook cottage with a very busy garden.",
    paint: paintForest, diffs: [
      { x: 452, y: 62, r: 34, label: "A bird flew away" },
      { x: 522, y: 252, r: 62, label: "Apples became lemons" },
      { x: 300, y: 222, r: 132, label: "The thatch roof darkened" },
      { x: 398, y: 128, r: 68, label: "The chimney smoke cleared" },
      { x: 300, y: 262, r: 34, label: "The window flowers disappeared" },
      { x: 367, y: 320, r: 34, label: "The right window went dark" },
      { x: 301, y: 346, r: 44, label: "The door turned purple, wreath gone" },
      { x: 108, y: 398, r: 60, label: "One sunflower is missing" },
      { x: 428, y: 428, r: 38, label: "The mushroom cap turned purple" },
      { x: 70, y: 416, r: 72, label: "The fox swapped its tail tip for a scarf" },
      { x: 206, y: 372, r: 48, label: "The beehive vanished" },
    ] },
  { id: "market", name: "Night Market", short: "Market", blurb: "Lanterns, spices and a steaming noodle cart.",
    paint: paintMarket, diffs: [
      { x: 556, y: 66, r: 48, label: "The crescent moon became full" },
      { x: 160, y: 155, r: 40, label: "One lantern turned blue" },
      { x: 116, y: 274, r: 44, label: "The stall sign now says TEA" },
      { x: 88, y: 326, r: 50, label: "Oranges became purple plums" },
      { x: 196, y: 326, r: 36, label: "The bananas disappeared" },
      { x: 544, y: 332, r: 42, label: "The middle spice changed colour" },
      { x: 524, y: 428, r: 38, label: "One jar is missing" },
      { x: 321, y: 248, r: 98, label: "The cart canopy turned green" },
      { x: 321, y: 290, r: 40, label: "The steam stopped rising" },
      { x: 114, y: 400, r: 46, label: "The cat lost its dark patch" },
    ] },
  { id: "reef", name: "Coral Reef", short: "Reef", blurb: "A turtle, a treasure chest and very nosy fish.",
    paint: paintReef, diffs: [
      { x: 70, y: 384, r: 54, label: "The pink coral turned green" },
      { x: 458, y: 142, r: 58, label: "The turtle's shell pattern changed" },
      { x: 150, y: 150, r: 46, label: "The clownfish lost its stripes" },
      { x: 284, y: 262, r: 40, label: "The blue tang's tail turned pink" },
      { x: 184, y: 312, r: 58, label: "The seahorse swam away" },
      { x: 552, y: 282, r: 62, label: "The jellyfish turned purple" },
      { x: 330, y: 404, r: 66, label: "The treasure chest slammed shut" },
      { x: 150, y: 452, r: 38, label: "The starfish turned blue" },
      { x: 338, y: 98, r: 36, label: "One fish left the school" },
      { x: 112, y: 330, r: 34, label: "The octopus lost its bow" },
    ] },
  { id: "snow", name: "Snowy Mountain Train", short: "Snow Train", blurb: "A gift train, a snowman and falling snow.",
    paint: paintSnow, diffs: [
      { x: 96, y: 78, r: 52, label: "The winter sun's halo faded" },
      { x: 452, y: 348, r: 58, label: "The tree lost its baubles and star" },
      { x: 268, y: 224, r: 50, label: "The cabin smoke cleared" },
      { x: 241, y: 353, r: 34, label: "A cabin window went dark" },
      { x: 197, y: 366, r: 40, label: "The cabin door turned teal" },
      { x: 84, y: 376, r: 42, label: "The snowman's scarf turned purple" },
      { x: 96, y: 349, r: 32, label: "The carrot nose vanished" },
      { x: 498, y: 398, r: 72, label: "The locomotive turned purple" },
      { x: 248, y: 378, r: 50, label: "The gift car load became snow" },
      { x: 383, y: 399, r: 32, label: "A carriage window went dark" },
      { x: 362, y: 326, r: 48, label: "The rabbit hopped away" },
    ] },
];
