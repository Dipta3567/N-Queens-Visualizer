/*
 * N-Queens visualizer: controls, playback, board, gallery and log.
 * The search itself lives in nqueens.js.
 */
(function () {
  "use strict";

  const NQ = window.NQueens;
  const $ = (id) => document.getElementById(id);
  const el = {
    setup: $("setup"), nInput: $("nInput"), nDown: $("nDown"), nUp: $("nUp"), nError: $("nError"),
    knownText: $("knownText"), checksInput: $("checksInput"), attackInput: $("attackInput"),
    resetBtn: $("resetBtn"), backBtn: $("backBtn"), playBtn: $("playBtn"), stepBtn: $("stepBtn"),
    nextSolBtn: $("nextSolBtn"), speedInput: $("speedInput"), speedText: $("speedText"),
    progress: $("progressText"), frame: $("boardFrame"), board: $("board"), overlay: $("overlay"),
    colLabels: $("colLabels"), rowLabels: $("rowLabels"), badge: $("nowBadge"), reason: $("nowReason"),
    statChecks: $("statChecks"), statPlaced: $("statPlaced"), statBack: $("statBack"), statSolutions: $("statSolutions"),
    gallery: $("gallery"), solSub: $("solSub"), logCard: $("logCard"), log: $("log"), logNote: $("logNote"),
  };

  const SPEEDS = [
    null,
    { label: "Very slow", delay: 1100 },
    { label: "Slow", delay: 600 },
    { label: "Normal", delay: 300 },
    { label: "Fast", delay: 120 },
    { label: "Faster", delay: 40 },
    { label: "Very fast", delay: 10 },
    { label: "Max", delay: 0 },        // runs as many steps as fit in each frame
  ];
  const HISTORY_CAP = 2000;    // steps kept for stepping back
  const GALLERY_CAP = 200;     // solution thumbnails kept
  const LOG_BEFORE = 150, LOG_AFTER = 40;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const cfg = { n: 8, all: false, showChecks: true, shade: true };
  let run = null;              // the current search, see newRun()
  let playing = false, stopAtSolution = false, timer = 0, frameReq = 0;
  let cells = [];              // board squares, row by row
  let cellState = [];          // last class string per square, to skip unchanged ones
  let historyTrimmed = false;  // true once old steps were dropped or Max speed skipped recording

  /* ---------- search state ---------- */

  function newRun() {
    stopPlayback();
    run = {
      gen: NQ.solve(cfg.n, { all: cfg.all, showChecks: cfg.showChecks }),
      live: { queens: new Array(cfg.n).fill(-1), checks: 0, placements: 0, backtracks: 0, solutions: 0, steps: 0, event: null, done: false },
      hist: [],
      pos: 0,
      stored: [],
    };
    run.hist.push(snapshot());
    historyTrimmed = false;
    el.gallery.replaceChildren();
    render();
  }

  function snapshot() {
    const s = run.live;
    return { queens: s.queens.slice(), checks: s.checks, placements: s.placements, backtracks: s.backtracks,
      solutions: s.solutions, steps: s.steps, event: s.event, done: s.done };
  }

  /** Takes the next event from the search and applies it to the live state. */
  function pull() {
    const s = run.live;
    if (s.done) return null;
    const next = run.gen.next();
    if (next.done) { s.done = true; return null; }
    const e = next.value;
    s.steps++;
    s.event = e;
    switch (e.type) {
      case "try": s.checks++; break;
      case "place": s.queens[e.row] = e.col; s.placements++; break;
      case "remove": s.queens[e.row] = -1; s.backtracks++; break;
      case "solution": s.solutions++; if (run.stored.length < GALLERY_CAP) run.stored.push(e.queens); break;
      case "done": s.done = true; break;
    }
    return e;
  }

  const atEnd = () => run.pos === run.hist.length - 1;
  const finished = () => atEnd() && run.live.done;
  const view = () => run.hist[run.pos];

  /** One step forward: replays history if we stepped back, otherwise runs the search. */
  function forward() {
    if (!atEnd()) { run.pos++; return view(); }
    if (!pull()) return null;
    run.hist.push(snapshot());
    if (run.hist.length > HISTORY_CAP) { run.hist.shift(); historyTrimmed = true; }
    run.pos = run.hist.length - 1;
    return view();
  }

  function back() {
    pause();
    if (run.pos > 0) run.pos--;
    render();
  }

  /* ---------- playback ---------- */

  const speed = () => SPEEDS[Number(el.speedInput.value)] || SPEEDS[4];

  function play() {
    if (finished()) return;
    playing = true;
    schedule();
    updateButtons();
  }

  function pause() {
    if (!playing) return;
    stopPlayback();
    render();
  }

  function stopPlayback() {
    playing = false;
    stopAtSolution = false;
    clearTimeout(timer);
    cancelAnimationFrame(frameReq);
    timer = frameReq = 0;
  }

  function schedule() {
    clearTimeout(timer);
    cancelAnimationFrame(frameReq);
    if (!playing) return;
    if (stopAtSolution || speed().delay === 0) frameReq = requestAnimationFrame(fastFrame);
    else timer = setTimeout(tick, speed().delay);
  }

  function tick() {
    const s = forward();
    if (!s || finished()) { stopPlayback(); render(); return; }
    render();
    schedule();
  }

  /** Max speed and "Next solution": run many steps per frame, draw once. */
  function fastFrame() {
    const t0 = performance.now();
    let found = false;
    // Replay any steps we went back over first, so a solution in them is not skipped.
    while (!atEnd()) {
      run.pos++;
      if (stopAtSolution && view().event && view().event.type === "solution") { found = true; break; }
    }
    if (!found) {
      let k = 0;
      for (;;) {
        const e = pull();
        if (!e) break;
        if (stopAtSolution && e.type === "solution") { found = true; break; }
        if (run.live.done) break;
        if ((++k & 255) === 0 && performance.now() - t0 > 14) break;
      }
      // Fast steps are not recorded one by one: history restarts here.
      if (k > 0 || found || run.live.done) {
        run.hist = [snapshot()];
        run.pos = 0;
        historyTrimmed = true;
      }
    }
    if (found || finished()) { stopPlayback(); render(); return; }
    render(true);
    frameReq = requestAnimationFrame(fastFrame);
  }

  function nextSolution() {
    if (finished()) return;
    stopPlayback();
    playing = true;
    stopAtSolution = true;
    schedule();
    updateButtons();
  }

  /* ---------- drawing ---------- */

  function buildBoard() {
    const n = cfg.n;
    el.frame.style.setProperty("--n", n);
    el.colLabels.replaceChildren(...Array.from({ length: n }, (_, c) => span(c + 1)));
    el.rowLabels.replaceChildren(...Array.from({ length: n }, (_, r) => span(r + 1)));
    cells = [];
    cellState = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const d = document.createElement("div");
        d.className = "sq";
        frag.appendChild(d);
        cells.push(d);
        cellState.push("");
      }
    }
    el.board.replaceChildren(frag);
    el.overlay.setAttribute("viewBox", `0 0 ${n} ${n}`);
  }

  function span(text) { const s = document.createElement("span"); s.textContent = text; return s; }

  function queenSvg() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#queen");
    svg.appendChild(use);
    return svg;
  }

  function drawBoard(s) {
    const n = cfg.n, q = s.queens, e = s.event;
    const shade = cfg.shade ? attackedSquares(q, n) : null;
    const mark = new Array(n * n).fill("");
    const ghost = new Array(n * n).fill(false);
    if (e) {
      if (e.type === "try") {
        if (e.attackers.length === 0) mark[e.row * n + e.col] = "try";
        else {
          mark[e.row * n + e.col] = "conflict";
          for (const a of e.attackers) mark[a.row * n + a.col] = "attacker";
        }
      } else if (e.type === "place") mark[e.row * n + e.col] = "placed";
      else if (e.type === "remove") { mark[e.row * n + e.col] = "lifted"; ghost[e.row * n + e.col] = true; }
    }

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const hasQueen = q[r] === c || ghost[i];
        let cls = "sq" + ((r + c) % 2 === 0 ? " light" : "");
        if (shade && !hasQueen && shade[i]) cls += " shade";
        if (mark[i]) cls += " " + mark[i];
        if (hasQueen) cls += " q";
        if (cellState[i] !== cls) {
          const d = cells[i];
          const hadQueen = cellState[i].endsWith(" q");
          // Restart the small animations when a square changes state.
          if (hasQueen && !hadQueen) d.replaceChildren(queenSvg());
          else if (!hasQueen && hadQueen) d.replaceChildren();
          else if (hasQueen && mark[i]) d.replaceChildren(queenSvg());
          d.className = cls;
          cellState[i] = cls;
        }
      }
    }

    // Dashed lines from each attacking queen to the square it blocks.
    const lines = [];
    if (e && e.type === "try") {
      for (const a of e.attackers) {
        const l = document.createElementNS(SVG_NS, "line");
        l.setAttribute("x1", a.col + 0.5); l.setAttribute("y1", a.row + 0.5);
        l.setAttribute("x2", e.col + 0.5); l.setAttribute("y2", e.row + 0.5);
        lines.push(l);
      }
    }
    el.overlay.replaceChildren(...lines);

    const solvedNow = (e && e.type === "solution") || (s.done && !cfg.all && s.solutions > 0);
    el.board.classList.toggle("solved", Boolean(solvedNow));
    el.board.classList.toggle("none", s.done && s.solutions === 0);

    const activeRow = e && "row" in e ? e.row : -1;
    [...el.rowLabels.children].forEach((sp, r) => sp.classList.toggle("active", r === activeRow));

    const placed = q.map((c, r) => (c >= 0 ? `row ${r + 1} column ${c + 1}` : null)).filter(Boolean);
    el.board.setAttribute("aria-label", placed.length ? `Queens at ${placed.join(", ")}` : "Empty board");
  }

  function attackedSquares(q, n) {
    const hit = new Array(n * n).fill(false);
    for (let qr = 0; qr < n; qr++) {
      const qc = q[qr];
      if (qc < 0) continue;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (r === qr || c === qc || Math.abs(r - qr) === Math.abs(c - qc)) hit[r * n + c] = true;
        }
      }
    }
    return hit;
  }

  const fmt = (x) => x.toLocaleString("en-US");
  const rc = (r, c) => `row ${r + 1}, column ${c + 1}`;

  /** Badge text, badge style and the sentence for one step. */
  function describe(s) {
    const e = s.event, n = cfg.n;
    if (!e) {
      if (s.done) return ["Ready", "", "Nothing to show."];
      const intro = n <= 3 && n >= 2
        ? `N = ${n} has no solution. Press <b>Play</b> to watch the search try every option and prove it.`
        : "Press <b>Play</b> or <b>Step</b> to begin. The search fills rows from the top and tries columns from the left.";
      return ["Ready", "", intro];
    }
    switch (e.type) {
      case "try":
        if (e.attackers.length === 0) return ["Checking", "try", `Checking <b>${rc(e.row, e.col)}</b>. No queen above attacks it, so it's safe.`];
        return ["Attacked", "conflict", `Checking <b>${rc(e.row, e.col)}</b>. ` + e.attackers.map((a) =>
          `The queen in ${rc(a.row, a.col)} attacks it ${a.kind === "column" ? "down the same column" : "along a diagonal"}.`).join(" ") + " Skip it."];
      case "place":
        return ["Queen placed", "place", e.row === n - 1
          ? `Placed a queen in <b>${rc(e.row, e.col)}</b>. That's the last row.`
          : `Placed a queen in <b>${rc(e.row, e.col)}</b>. Moving down to row ${e.row + 2}.`];
      case "remove":
        if (e.reason === "after-solution") {
          return ["Backtrack", "remove", `Lifting the queen in <b>${rc(e.row, e.col)}</b> to look for the next solution.`];
        }
        return ["Backtrack", "remove", `Row ${e.row + 2} has no safe square left. Lifting the queen in <b>${rc(e.row, e.col)}</b> so row ${e.row + 1} can try its next column.`];
      case "solution":
        return ["Solution found", "solution", `<b>Solution ${fmt(e.index)}.</b> Queen columns from the top row down: ${e.queens.map((c) => c + 1).join(" ")}.`];
      case "done":
        if (e.solutions === 0) {
          return ["No solution", "none", `<b>There is no way to place ${n} queens on a ${n} × ${n} board.</b> Every arrangement leaves two queens attacking each other. ` +
            (n === 2 || n === 3 ? "N = 2 and 3 are the only sizes with no solution." : "")];
        }
        if (!e.complete) {
          return ["Done", "solution", `Stopped at the first solution after ${fmt(s.placements)} placements and ${fmt(s.backtracks)} backtracks. Choose <b>Keep going, find all</b> to see the rest.`];
        }
        return ["Done", "solution", `Found all <b>${fmt(e.solutions)}</b> solution${e.solutions === 1 ? "" : "s"} for N = ${n}, after ${fmt(s.placements)} placements and ${fmt(s.backtracks)} backtracks.`];
    }
    return ["", "", ""];
  }

  function drawStats(s) {
    if (cfg.showChecks) { el.statChecks.textContent = fmt(s.checks); el.statChecks.className = ""; }
    else { el.statChecks.textContent = "Not shown"; el.statChecks.className = "off"; }
    el.statPlaced.textContent = fmt(s.placements);
    el.statBack.textContent = fmt(s.backtracks);
    const known = NQ.KNOWN_TOTALS[cfg.n];
    el.statSolutions.innerHTML = fmt(s.solutions) + (cfg.all ? ` <small>of ${fmt(known)}</small>` : "");
  }

  function drawGallery(s) {
    const want = Math.min(s.solutions, run.stored.length);
    const have = el.gallery.querySelectorAll(".thumb").length;
    el.gallery.querySelector(".empty")?.remove();
    if (want < have) {
      const thumbs = el.gallery.querySelectorAll(".thumb");
      for (let i = want; i < have; i++) thumbs[i].remove();
    } else if (want > have) {
      const frag = document.createDocumentFragment();
      for (let i = have; i < want; i++) frag.appendChild(thumb(run.stored[i], i + 1));
      el.gallery.appendChild(frag);
    }
    el.gallery.querySelector(".thumb.new")?.classList.remove("new");
    if (want > 0 && s.event && s.event.type === "solution") el.gallery.querySelectorAll(".thumb")[want - 1]?.classList.add("new");

    if (want === 0) {
      const p = document.createElement("p");
      p.className = s.done ? "empty note bad" : "empty";
      p.textContent = s.done
        ? `No solutions exist for N = ${cfg.n}.`
        : "Each solution will appear here as a small board.";
      el.gallery.appendChild(p);
    }

    let sub;
    if (s.solutions === 0) sub = s.done ? "The search tried everything." : "None yet.";
    else if (!cfg.all) sub = s.done ? "Stopped at the first one." : "";
    else if (s.done) sub = `All ${fmt(s.solutions)} found.`;
    else sub = `${fmt(s.solutions)} of ${fmt(NQ.KNOWN_TOTALS[cfg.n])} so far.`;
    if (s.solutions > GALLERY_CAP) sub += ` Showing the first ${GALLERY_CAP}.`;
    el.solSub.textContent = sub;
  }

  function thumb(q, index) {
    const n = q.length;
    const fig = document.createElement("figure");
    fig.className = "thumb";
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${n} ${n}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Solution ${index}: queen columns ${q.map((c) => c + 1).join(" ")}`);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", c); rect.setAttribute("y", r);
        rect.setAttribute("width", 1); rect.setAttribute("height", 1);
        rect.setAttribute("class", (r + c) % 2 === 0 ? "l" : "d");
        svg.appendChild(rect);
      }
      const use = document.createElementNS(SVG_NS, "use");
      use.setAttribute("href", "#queen");
      use.setAttribute("x", q[r] + 0.1); use.setAttribute("y", r + 0.1);
      use.setAttribute("width", 0.8); use.setAttribute("height", 0.8);
      svg.appendChild(use);
    }
    const cap = document.createElement("figcaption");
    cap.textContent = `#${index} · ${q.map((c) => c + 1).join("")}`.slice(0, 22);
    if (n > 9) cap.textContent = `#${index}`;
    fig.append(svg, cap);
    return fig;
  }

  function drawLog() {
    if (!el.logCard.open) return;
    const from = Math.max(0, run.pos - LOG_BEFORE), to = Math.min(run.hist.length, run.pos + LOG_AFTER + 1);
    const items = [];
    for (let i = from; i < to; i++) {
      const s = run.hist[i];
      if (!s.event) continue;
      const [badge, cls, text] = describe(s);
      const li = document.createElement("li");
      li.value = s.steps;
      if (i === run.pos) li.className = "current";
      li.innerHTML = `<span class="tag t-${cls}">${badge}.</span> ${text}`;
      items.push(li);
    }
    el.log.replaceChildren(...items);
    // Scroll only the log box, never the page.
    const cur = el.log.querySelector(".current");
    if (cur) el.log.scrollTop = Math.max(0, cur.offsetTop - el.log.clientHeight / 2);
    el.logNote.textContent = items.length === 0
      ? "Nothing yet. Steps appear here as the search runs."
      : historyTrimmed
        ? `Shows recent steps around the current one. Steps run at Max speed or with Next solution are not listed one by one, and stepping back goes up to ${fmt(HISTORY_CAP)} steps.`
        : "Shows recent steps around the current one.";
  }

  function updateButtons() {
    const done = finished();
    el.playBtn.textContent = playing ? "Pause" : "Play";
    el.playBtn.disabled = done && !playing;
    el.stepBtn.disabled = done;
    el.nextSolBtn.disabled = done;
    el.backBtn.disabled = run.pos === 0;
    el.resetBtn.disabled = run.pos === 0 && run.live.steps === 0;
  }

  /** quick = true while running at Max speed: skip the log. */
  function render(quick) {
    const s = view();
    drawBoard(s);
    const [badge, cls, text] = describe(s);
    el.badge.textContent = badge;
    el.badge.className = "badge" + (cls ? " " + cls : "");
    el.reason.innerHTML = text;
    drawStats(s);
    drawGallery(s);
    let p = `Step ${fmt(s.steps)}`;
    if (!atEnd()) p += " (stepped back)";
    else if (s.done) p += ", finished";
    el.progress.textContent = p;
    if (!quick && (!playing || speed().delay >= 40)) drawLog();
    updateButtons();
  }

  /* ---------- settings ---------- */

  function setKnownText() {
    const k = NQ.KNOWN_TOTALS[cfg.n];
    el.knownText.textContent = k === 0
      ? `N = ${cfg.n} has no solution.`
      : `N = ${cfg.n} has ${fmt(k)} solution${k === 1 ? "" : "s"}.`;
  }

  function applyN(value, fromInput) {
    const v = NQ.validateN(value);
    if (!v.ok) {
      el.nInput.setAttribute("aria-invalid", "true");
      el.nError.textContent = v.error;
      el.nError.hidden = false;
      return;
    }
    el.nInput.removeAttribute("aria-invalid");
    el.nError.hidden = true;
    if (!fromInput || String(el.nInput.value) !== String(v.value)) el.nInput.value = v.value;
    if (v.value === cfg.n && run) return;
    cfg.n = v.value;
    restart();
  }

  function restart() {
    setKnownText();
    buildBoard();
    newRun();
    saveToUrl();
  }

  function saveToUrl() {
    const p = new URLSearchParams();
    p.set("n", cfg.n);
    p.set("mode", cfg.all ? "all" : "first");
    if (!cfg.showChecks) p.set("checks", "0");
    if (!cfg.shade) p.set("shade", "0");
    if (el.speedInput.value !== "4") p.set("speed", el.speedInput.value);
    try { history.replaceState(null, "", "?" + p.toString()); } catch (_) { /* file:// in some browsers */ }
  }

  function loadFromUrl() {
    const p = new URLSearchParams(location.search);
    const n = NQ.validateN(p.get("n") ?? 8);
    cfg.n = n.ok ? n.value : 8;
    cfg.all = p.get("mode") === "all";
    cfg.showChecks = p.get("checks") !== "0";
    cfg.shade = p.get("shade") !== "0";
    const sp = Number(p.get("speed"));
    if (Number.isInteger(sp) && sp >= 1 && sp <= 7) el.speedInput.value = sp;
    el.nInput.value = cfg.n;
    el.setup.querySelector(`input[name="mode"][value="${cfg.all ? "all" : "first"}"]`).checked = true;
    el.checksInput.checked = cfg.showChecks;
    el.attackInput.checked = cfg.shade;
  }

  function updateSpeedText() {
    const s = speed();
    el.speedText.textContent = s.label;
    el.speedInput.setAttribute("aria-valuetext", s.label);
  }

  /* ---------- events ---------- */

  el.setup.addEventListener("submit", (ev) => ev.preventDefault());
  el.nInput.addEventListener("change", () => applyN(el.nInput.value, true));
  el.nInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); applyN(el.nInput.value, true); } });
  el.nDown.addEventListener("click", () => applyN(Math.max(NQ.MIN_N, cfg.n - 1)));
  el.nUp.addEventListener("click", () => applyN(Math.min(NQ.MAX_N, cfg.n + 1)));
  el.setup.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", () => {
    if (!r.checked) return;
    cfg.all = r.value === "all";
    restart();
  }));
  el.checksInput.addEventListener("change", () => { cfg.showChecks = el.checksInput.checked; restart(); });
  el.attackInput.addEventListener("change", () => { cfg.shade = el.attackInput.checked; saveToUrl(); render(); });

  el.playBtn.addEventListener("click", () => (playing ? pause() : play()));
  el.stepBtn.addEventListener("click", () => { pause(); forward(); render(); });
  el.backBtn.addEventListener("click", back);
  el.resetBtn.addEventListener("click", () => newRun());
  el.nextSolBtn.addEventListener("click", nextSolution);
  el.speedInput.addEventListener("input", () => { updateSpeedText(); saveToUrl(); if (playing && !stopAtSolution) schedule(); });
  el.logCard.addEventListener("toggle", drawLog);

  document.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = ev.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if ((ev.key === " " || ev.key === "Enter") && (tag === "BUTTON" || tag === "SUMMARY")) return;
    switch (ev.key) {
      case " ": ev.preventDefault(); playing ? pause() : play(); break;
      case "ArrowRight": ev.preventDefault(); if (!finished()) { pause(); forward(); render(); } break;
      case "ArrowLeft": ev.preventDefault(); back(); break;
      case "Home": ev.preventDefault(); newRun(); break;
      case "s": case "S": ev.preventDefault(); nextSolution(); break;
    }
  });

  loadFromUrl();
  updateSpeedText();
  restart();
})();
