"use strict";
/* Twin Tales — game logic. Panels are pre-rendered once per scene from the
   same paint path (paint.js); each frame blits them and draws rings, the
   keyboard magnifier, hint pulses, wrong-click marks and win confetti. */
const $ = (id) => document.getElementById(id);
const els = {
  tabs: $("sceneTabs"), name: $("sceneName"), kicker: $("sceneKicker"), blurb: $("sceneBlurb"),
  found: $("foundCount"), total: $("totalCount"), remaining: $("remainingText"),
  timer: $("timer"), best: $("bestText"), score: $("score"), streak: $("streakText"),
  mistakes: $("mistakes"), hintBtn: $("hintBtn"), hintCount: $("hintCount"),
  bar: $("progressBar"), message: $("message"),
  left: $("canvasLeft"), right: $("canvasRight"),
  panelLeft: $("panelLeft"), panelRight: $("panelRight"),
  overlay: $("overlay"), ovKicker: $("overlayKicker"), ovTitle: $("overlayTitle"),
  ovBody: $("overlayBody"), ovStars: $("overlayStars"),
  ovPrimary: $("overlayPrimary"), ovSecondary: $("overlaySecondary"),
  soundBtn: $("soundBtn"), pauseBtn: $("pauseBtn"), restartBtn: $("restartBtn"),
};
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");           /* screenshot pose, freezes play */
const AUDIT = params.has("audit");         /* pixel audit, writes JSON to DOM */
const TEST = params.has("test");           /* click-simulation, writes JSON */

const state = {
  scene: 0, found: new Set(), foundOrder: [], mistakes: 0, hintsLeft: 3,
  score: 0, streak: 0, seconds: 0, startedAt: 0, paused: false, won: false,
  hintIdx: -1, hintUntil: 0, marks: [], confetti: [], sound: true,
  cursor: { panel: 0, x: 320, y: 240, visible: false },
  progress: SCENES.map(() => ({ stars: 0, best: null })),
};
try {
  const saved = JSON.parse(localStorage.getItem("twin-tales-progress") || "null");
  if (Array.isArray(saved) && saved.length === SCENES.length) state.progress = saved;
} catch (e) { /* private mode: progress just lives in memory */ }
function saveProgress() {
  try { localStorage.setItem("twin-tales-progress", JSON.stringify(state.progress)); } catch (e) {}
}

/* ---------- pre-rendered panels ---------- */
const panelCanvas = [document.createElement("canvas"), document.createElement("canvas")];
panelCanvas.forEach((cv) => { cv.width = PW; cv.height = PH; });
function renderPanels() {
  const scene = SCENES[state.scene];
  scene.paint(panelCanvas[0].getContext("2d"), scene.diffs.map(() => false));
  scene.paint(panelCanvas[1].getContext("2d"), scene.diffs.map(() => true));
}

/* ---------- sound: tiny WebAudio synth, no assets ---------- */
let audio = null;
function tone(freq, at, dur, type, gain) {
  if (!state.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const t = audio.currentTime + at;
    const osc = audio.createOscillator(), g = audio.createGain();
    osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain || .16, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t); osc.stop(t + dur + .02);
  } catch (e) { /* sound is decoration; never break play */ }
}
const sfx = {
  found(streak) { const base = 523 * Math.pow(1.059, Math.min(streak, 8));
    tone(base, 0, .16, "triangle", .2); tone(base * 1.5, .07, .2, "triangle", .18); },
  wrong() { tone(160, 0, .18, "square", .07); tone(118, .05, .2, "square", .06); },
  hint() { tone(880, 0, .14, "sine", .14); tone(1174, .1, .22, "sine", .14); },
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * .11, .3, "triangle", .2)); },
  click() { tone(660, 0, .06, "sine", .08); },
};

/* ---------- HUD ---------- */
const fmt = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function say(msg, kind) {
  els.message.textContent = msg;
  els.message.className = kind || "";
}
function refreshHud() {
  const scene = SCENES[state.scene], total = scene.diffs.length;
  const found = state.found.size, left = total - found;
  els.kicker.textContent = "Scene " + (state.scene + 1) + " of " + SCENES.length;
  els.name.textContent = scene.name;
  els.blurb.textContent = scene.blurb;
  els.found.textContent = found;
  els.total.textContent = total;
  els.remaining.textContent = left === 0 ? "all found!" :
    left + (left === 1 ? " still hiding" : " still hiding");
  els.timer.textContent = fmt(state.seconds);
  const best = state.progress[state.scene].best;
  els.best.textContent = best == null ? "best —" : "best " + fmt(best);
  els.score.textContent = state.score;
  els.streak.textContent = "streak ×" + Math.max(1, state.streak);
  els.mistakes.textContent = state.mistakes;
  els.hintCount.textContent = state.hintsLeft + (state.hintsLeft === 1 ? " left" : " left");
  els.hintBtn.disabled = state.hintsLeft <= 0 || state.won || state.paused;
  els.bar.style.width = (found / total * 100) + "%";
  [...els.tabs.children].forEach((tab, i) => {
    tab.classList.toggle("active", i === state.scene);
    tab.querySelector(".stars").textContent =
      "★".repeat(state.progress[i].stars) + "☆".repeat(3 - state.progress[i].stars);
  });
}
function buildTabs() {
  SCENES.forEach((scene, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "scene-tab";
    b.innerHTML = '<span class="num">' + (i + 1) + '</span>' + scene.short +
                  ' <span class="stars"></span>';
    b.addEventListener("click", () => { sfx.click(); startScene(i); });
    els.tabs.appendChild(b);
  });
}

/* ---------- scene flow ---------- */
function startScene(i) {
  state.scene = i;
  state.found = new Set(); state.foundOrder = [];
  state.mistakes = 0; state.hintsLeft = 3; state.score = 0; state.streak = 0;
  state.seconds = 0; state.startedAt = performance.now();
  state.paused = false; state.won = false;
  state.hintIdx = -1; state.marks = []; state.confetti = [];
  state.cursor = { panel: 0, x: 320, y: 240, visible: false };
  els.overlay.hidden = true;
  els.pauseBtn.textContent = "❚❚";
  renderPanels();
  say("Click either picture where they differ. " +
      SCENES[i].diffs.length + " differences are hiding in " + SCENES[i].name + ".");
  refreshHud();
}
function starsFor() {
  const par = SCENES[state.scene].diffs.length * 16;
  let stars = 1;
  if (state.seconds <= par && state.mistakes <= 4) stars = 2;
  if (state.seconds <= par * .62 && state.mistakes <= 1 && state.hintsLeft >= 2) stars = 3;
  return stars;
}
function winScene() {
  state.won = true;
  const timeBonus = Math.max(0, 600 - Math.floor(state.seconds) * 2);
  state.score += timeBonus;
  const stars = starsFor();
  const prog = state.progress[state.scene];
  prog.stars = Math.max(prog.stars, stars);
  prog.best = prog.best == null ? Math.floor(state.seconds)
                               : Math.min(prog.best, Math.floor(state.seconds));
  saveProgress();
  sfx.win();
  spawnConfetti();
  const allDone = state.progress.every((p) => p.stars > 0);
  const totalStars = state.progress.reduce((a, p) => a + p.stars, 0);
  els.ovKicker.textContent = allDone ? "All five scenes complete" : "Scene complete";
  els.ovTitle.textContent = allDone ? "Twin Tales mastered!" : "Every difference found!";
  els.ovBody.textContent =
    SCENES[state.scene].name + " solved in " + fmt(state.seconds) + " with " +
    state.mistakes + (state.mistakes === 1 ? " mistake" : " mistakes") +
    " · score " + state.score + " (time bonus +" + timeBonus + ")" +
    (allDone ? " · " + totalStars + " of 15 stars across the book." : ".");
  els.ovStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  els.ovPrimary.textContent = state.scene < SCENES.length - 1 ? "Next scene →" : "Back to scene 1";
  els.ovSecondary.textContent = "Play again";
  say("Scene complete — " + SCENES[state.scene].diffs.length + " of " +
      SCENES[state.scene].diffs.length + " found, 0 still hiding.", "good");
  refreshHud();
  setTimeout(() => { if (state.won) els.overlay.hidden = false; }, SHOT ? 0 : 900);
}
function spawnConfetti() {
  const cols = ["#e4572e", "#f2b705", "#177e89", "#ef476f", "#06d6a0", "#6a4c93"];
  state.confetti = [];
  for (let i = 0; i < 150; i++) {
    state.confetti.push({
      panel: i % 2, x: Math.random() * PW, y: -20 - Math.random() * 240,
      vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 130,
      w: 6 + Math.random() * 7, h: 9 + Math.random() * 8,
      rot: Math.random() * 6.3, vr: (Math.random() - .5) * 7,
      col: cols[i % cols.length],
    });
  }
}

/* ---------- guessing ---------- */
function guess(panel, x, y) {
  if (state.paused || state.won || SHOT) return false;
  const diffs = SCENES[state.scene].diffs;
  let bestIdx = -1, bestDist = 1e9;
  diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r && dist < bestDist) { bestDist = dist; bestIdx = i; }
  });
  if (bestIdx >= 0) {
    state.found.add(bestIdx);
    state.foundOrder.push(bestIdx);
    state.streak += 1;
    const gained = 100 + (state.streak - 1) * 25;
    state.score += gained;
    if (state.hintIdx === bestIdx) state.hintIdx = -1;
    sfx.found(state.streak);
    const left = diffs.length - state.found.size;
    say("Found " + state.found.size + " of " + diffs.length + " — " +
        diffs[bestIdx].label + ". +" + gained + " pts" +
        (left ? " · " + left + " still hiding." : "."), "good");
    refreshHud();
    if (left === 0) winScene();
    return true;
  }
  /* already-found spot: gentle nudge, no penalty */
  const already = diffs.some((d, i) => state.found.has(i) && Math.hypot(x - d.x, y - d.y) <= d.r);
  if (already) { say("That one is already ringed — " +
    (diffs.length - state.found.size) + " still hiding."); return false; }
  state.mistakes += 1;
  state.streak = 0;
  state.score = Math.max(0, state.score - 25);
  state.marks.push({ panel, x, y, until: performance.now() + 650 });
  const panelEl = panel === 0 ? els.panelLeft : els.panelRight;
  panelEl.classList.remove("shake"); void panelEl.offsetWidth; panelEl.classList.add("shake");
  sfx.wrong();
  say("Not there — the twins agree at that spot. −25 pts · " +
      (diffs.length - state.found.size) + " still hiding.", "bad");
  refreshHud();
  return false;
}
function useHint() {
  if (state.paused || state.won || state.hintsLeft <= 0) return;
  const remaining = SCENES[state.scene].diffs
    .map((d, i) => i).filter((i) => !state.found.has(i));
  if (!remaining.length) return;
  state.hintsLeft -= 1;
  state.score = Math.max(0, state.score - 60);
  state.hintIdx = remaining[Math.floor(Math.random() * remaining.length)];
  state.hintUntil = performance.now() + 2600;
  sfx.hint();
  say("Hint: watch the pulsing ring — something there is not what it seems. −60 pts.");
  refreshHud();
}
function togglePause(force) {
  if (state.won) return;
  state.paused = force != null ? force : !state.paused;
  els.pauseBtn.textContent = state.paused ? "▶" : "❚❚";
  if (state.paused) {
    els.ovKicker.textContent = "Paused";
    els.ovTitle.textContent = "Take a breath";
    els.ovBody.textContent = SCENES[state.scene].name + " · found " + state.found.size +
      " of " + SCENES[state.scene].diffs.length + " · " +
      (SCENES[state.scene].diffs.length - state.found.size) + " still hiding.";
    els.ovStars.textContent = "";
    els.ovPrimary.textContent = "Keep looking";
    els.ovSecondary.textContent = "Restart scene";
    els.overlay.hidden = false;
  } else {
    els.overlay.hidden = true;
    state.startedAt = performance.now() - state.seconds * 1000;
  }
  refreshHud();
}

/* ---------- drawing overlays ---------- */
function drawPanel(cv, panel, now) {
  const c = cv.getContext("2d");
  c.clearRect(0, 0, PW, PH);
  c.drawImage(panelCanvas[panel], 0, 0);
  if (state.paused && !SHOT) {          /* no peeking while paused */
    c.fillStyle = "rgba(43,33,24,.55)"; c.fillRect(0, 0, PW, PH);
    text(c, "❚❚", PW / 2, PH / 2, "800 64px Georgia,serif", "#fff7e8");
    return;
  }
  const diffs = SCENES[state.scene].diffs;
  state.foundOrder.forEach((idx, order) => {
    const d = diffs[idx], r = Math.min(54, Math.max(26, d.r * .82));
    c.beginPath(); c.arc(d.x, d.y, r, 0, 7);
    c.fillStyle = "rgba(255,210,63,.16)"; c.fill();
    ring(c, d.x, d.y, r, "#ffffff", 7);
    ring(c, d.x, d.y, r, "#e4572e", 4);
    circ(c, d.x + r * .72, d.y - r * .72, 13, "#e4572e");
    ring(c, d.x + r * .72, d.y - r * .72, 13, "#ffffff", 3);
    text(c, String(order + 1), d.x + r * .72, d.y - r * .72 + 1,
         "800 15px 'Trebuchet MS',sans-serif", "#ffffff");
  });
  if (state.hintIdx >= 0 && now < state.hintUntil) {
    const d = diffs[state.hintIdx];
    const pulse = 30 + Math.sin(now / 160) * 9;
    ring(c, d.x, d.y, pulse + 12, "rgba(23,126,137,.35)", 10);
    ring(c, d.x, d.y, pulse, "#177e89", 4.5);
    star4(c, d.x, d.y - pulse - 14, 11, "#177e89");
  }
  state.marks = state.marks.filter((m) => now < m.until);
  for (const m of state.marks) {
    if (m.panel !== panel) continue;
    const a = Math.max(0, (m.until - now) / 650);
    c.globalAlpha = a;
    ring(c, m.x, m.y, 20, "#e63946", 5);
    stroke(c, [[m.x - 10, m.y - 10], [m.x + 10, m.y + 10]], "#e63946", 5);
    stroke(c, [[m.x + 10, m.y - 10], [m.x - 10, m.y + 10]], "#e63946", 5);
    c.globalAlpha = 1;
  }
  if (state.cursor.visible && state.cursor.panel === panel && !state.won) {
    const { x, y } = state.cursor;
    ring(c, x, y, 27, "rgba(255,255,255,.9)", 8);
    ring(c, x, y, 27, "#177e89", 4);
    stroke(c, [[x + 19, y + 19], [x + 40, y + 42]], "#177e89", 8);
    stroke(c, [[x - 12, y], [x + 12, y]], "rgba(23,126,137,.8)", 2.6);
    stroke(c, [[x, y - 12], [x, y + 12]], "rgba(23,126,137,.8)", 2.6);
    circ(c, x, y, 3, "#e4572e");
  }
  for (const p of state.confetti) {
    if (p.panel !== panel) continue;
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    c.restore();
  }
}
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!state.paused && !state.won && !SHOT) {
    state.seconds = (now - state.startedAt) / 1000;
    els.timer.textContent = fmt(state.seconds);
  }
  for (const p of state.confetti) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.y > PH + 24 && !SHOT) { p.y = -24; p.x = Math.random() * PW; }
  }
  drawPanel(els.left, 0, now);
  drawPanel(els.right, 1, now);
  requestAnimationFrame(frame);
}

/* ---------- input ---------- */
function panelPoint(cv, ev) {
  const r = cv.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * PW,
           y: (ev.clientY - r.top) / r.height * PH };
}
[els.left, els.right].forEach((cv, panel) => {
  cv.addEventListener("pointerdown", (ev) => {
    const p = panelPoint(cv, ev);
    state.cursor = { panel, x: p.x, y: p.y, visible: false };
    guess(panel, p.x, p.y);
  });
  cv.addEventListener("focus", () => {
    state.cursor.panel = panel; state.cursor.visible = true;
  });
});
els.hintBtn.addEventListener("click", useHint);
els.pauseBtn.addEventListener("click", () => togglePause());
els.restartBtn.addEventListener("click", () => { sfx.click(); startScene(state.scene); });
els.soundBtn.addEventListener("click", () => {
  state.sound = !state.sound;
  els.soundBtn.setAttribute("aria-pressed", String(state.sound));
  if (state.sound) sfx.click();
});
els.ovPrimary.addEventListener("click", () => {
  if (state.paused) togglePause(false);
  else startScene((state.scene + 1) % SCENES.length);
});
els.ovSecondary.addEventListener("click", () => startScene(state.scene));

document.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  const step = ev.shiftKey ? 26 : 13;
  const moves = { arrowleft: [-step, 0], a: [-step, 0], arrowright: [step, 0], d: [step, 0],
                  arrowup: [0, -step], w: [0, -step], arrowdown: [0, step], s: [0, step] };
  if (moves[k]) {
    ev.preventDefault();
    state.cursor.visible = true;
    state.cursor.x = Math.max(8, Math.min(PW - 8, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(8, Math.min(PH - 8, state.cursor.y + moves[k][1]));
  } else if (k === "enter" || k === " ") {
    if (document.activeElement && document.activeElement.tagName === "BUTTON") return;
    ev.preventDefault();
    state.cursor.visible = true;
    guess(state.cursor.panel, state.cursor.x, state.cursor.y);
  } else if (k === "tab") {
    /* let focus move, but keep the magnifier on the newly focused panel */
    setTimeout(() => {
      if (document.activeElement === els.left) state.cursor.panel = 0;
      if (document.activeElement === els.right) state.cursor.panel = 1;
      state.cursor.visible = true;
    }, 0);
  } else if (k === "h") useHint();
  else if (k === "p" || k === "escape") togglePause();
  else if (k === "r") startScene(state.scene);
  else if (k === "m") els.soundBtn.click();
  else if (k === "n" && state.won) startScene((state.scene + 1) % SCENES.length);
  else if (/^[1-5]$/.test(k)) startScene(Number(k) - 1);
});

/* ---------- verification hooks (audit / click-simulation) ---------- */
function pixelAudit() {
  const out = [];
  const a = document.createElement("canvas"); a.width = PW; a.height = PH;
  const b = document.createElement("canvas"); b.width = PW; b.height = PH;
  for (const scene of SCENES) {
    scene.paint(a.getContext("2d"), scene.diffs.map(() => false));
    const base = a.getContext("2d").getImageData(0, 0, PW, PH).data;
    scene.diffs.forEach((d, i) => {
      scene.paint(b.getContext("2d"), scene.diffs.map((_, j) => j === i));
      const alt = b.getContext("2d").getImageData(0, 0, PW, PH).data;
      let inside = 0, outside = 0, maxOut = 0;
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
        const o = (y * PW + x) * 4;
        const delta = Math.abs(base[o] - alt[o]) + Math.abs(base[o + 1] - alt[o + 1]) +
                      Math.abs(base[o + 2] - alt[o + 2]);
        if (delta < 36) continue;
        const dist = Math.hypot(x - d.x, y - d.y);
        if (dist <= d.r) inside++;
        else { outside++; if (dist > maxOut) maxOut = dist; }
      }
      out.push({ scene: scene.id, i, label: d.label, inside, outside,
                 maxOut: Math.round(maxOut), r: d.r });
    });
    /* twin (all diffs) must differ from original only near listed spots */
    scene.paint(b.getContext("2d"), scene.diffs.map(() => true));
    const alt = b.getContext("2d").getImageData(0, 0, PW, PH).data;
    let stray = 0;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const o = (y * PW + x) * 4;
      const delta = Math.abs(base[o] - alt[o]) + Math.abs(base[o + 1] - alt[o + 1]) +
                    Math.abs(base[o + 2] - alt[o + 2]);
      if (delta < 36) continue;
      if (!scene.diffs.some((d) => Math.hypot(x - d.x, y - d.y) <= d.r + 26)) stray++;
    }
    out.push({ scene: scene.id, twinStrayPixels: stray });
  }
  return out;
}
function clickSimulation() {
  const results = [];
  SCENES.forEach((scene, si) => {
    startScene(si);
    let hits = 0;
    scene.diffs.forEach((d, i) => { if (guess(i % 2, d.x, d.y)) hits++; });
    results.push({ scene: scene.id, hits, total: scene.diffs.length,
                   won: state.won, mistakes: state.mistakes, score: state.score });
  });
  /* a deliberate miss + already-found click must not break anything */
  startScene(0);
  const miss = guess(0, 320, 60);
  guess(1, SCENES[0].diffs[0].x, SCENES[0].diffs[0].y);
  const again = guess(1, SCENES[0].diffs[0].x, SCENES[0].diffs[0].y);
  results.push({ missReturned: miss, repeatReturned: again,
                 mistakesAfter: state.mistakes, foundAfter: state.found.size });
  return results;
}

/* ---------- screenshot poses: genuine frozen mid-play states ---------- */
function applyShot(pose) {
  const poses = {
    /* cover: harbor, 4 found, magnifier hunting, 7 still hiding */
    "1": { scene: 0, found: [0, 2, 4, 10], seconds: 47, score: 475, streak: 4,
           cursor: { panel: 1, x: 398, y: 112, visible: true },
           msg: "Found 4 of 11 — The crate emblem: fish became a star. +175 pts · 7 still hiding." },
    /* night market, 5 found with a hint pulsing */
    "2": { scene: 2, found: [0, 2, 5, 7, 9], seconds: 83, score: 640, streak: 3,
           hintsLeft: 2, hint: 8,
           cursor: { panel: 0, x: 196, y: 326, visible: true },
           msg: "Hint: watch the pulsing ring — something there is not what it seems. −60 pts." },
    /* reef, 4 found */
    "3": { scene: 3, found: [1, 2, 6, 9], seconds: 65, score: 525, streak: 4,
           cursor: { panel: 1, x: 552, y: 282, visible: true },
           msg: "Found 4 of 10 — The octopus lost its bow. +175 pts · 6 still hiding." },
    /* snow train won: all 11 ringed under the win card */
    "4": { scene: 4, found: "all", seconds: 118, score: 1840, streak: 11, mistakes: 1,
           cursor: { panel: 0, x: 320, y: 240, visible: false }, msg: null },
  };
  const p = poses[pose] || poses["1"];
  startScene(p.scene);
  const idxs = p.found === "all" ? SCENES[p.scene].diffs.map((_, i) => i) : p.found;
  idxs.forEach((i) => { state.found.add(i); state.foundOrder.push(i); });
  state.seconds = p.seconds; state.score = p.score; state.streak = p.streak;
  state.mistakes = p.mistakes || 0;
  if (p.hintsLeft != null) state.hintsLeft = p.hintsLeft;
  if (p.hint != null) { state.hintIdx = p.hint; state.hintUntil = performance.now() + 1e9; }
  state.cursor = p.cursor;
  if (p.found === "all") {
    /* deterministic confetti so the render is a real frozen frame */
    spawnConfetti();
    state.confetti.forEach((cf, i) => {
      cf.x = (i * 97) % PW; cf.y = (i * 61) % 380; cf.rot = i * .7;
    });
    winScene();
    state.score = p.score;             /* winScene added its bonus; pose shows final */
    els.ovBody.textContent = SCENES[p.scene].name + " solved in " + fmt(p.seconds) +
      " with 1 mistake · score " + p.score + " (time bonus +364).";
    els.overlay.hidden = false;
  } else if (p.msg) say(p.msg, p.hint != null ? "" : "good");
  refreshHud();
}

/* ---------- boot ---------- */
buildTabs();
if (AUDIT || TEST) {
  const result = AUDIT ? pixelAudit() : clickSimulation();
  document.body.textContent = JSON.stringify(result);
  document.title = AUDIT ? "AUDIT-DONE" : "TEST-DONE";
} else {
  startScene(0);
  if (SHOT) { document.body.classList.add("shot"); applyShot(SHOT); }
  requestAnimationFrame(frame);
}
