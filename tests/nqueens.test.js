// Run with: node tests/nqueens.test.js   (no install needed)
const assert = require("node:assert/strict");
const path = require("node:path");
const NQ = require(path.join(__dirname, "..", "nqueens.js"));

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ok   " + name); }
  catch (e) { console.error("  FAIL " + name + "\n       " + e.message); process.exitCode = 1; }
}

const EXPECTED = [null, 1, 0, 0, 2, 10, 4, 40, 92, 352, 724];

test("finds 1, 0, 0, 2, 10, 4, 40, 92, 352, 724 solutions for N = 1 to 10", () => {
  for (let n = 1; n <= 10; n++) {
    assert.equal(NQ.run(n).solutions.length, EXPECTED[n], `N = ${n}`);
  }
});

test("every board found for N = 1 to 10 is valid and none repeats", () => {
  for (let n = 1; n <= 10; n++) {
    const seen = new Set();
    for (const q of NQ.run(n).solutions) {
      assert.equal(q.length, n);
      assert.ok(NQ.isValidSolution(q), `N = ${n}: ${q}`);
      const key = q.join(",");
      assert.ok(!seen.has(key), `N = ${n}: ${key} found twice`);
      seen.add(key);
    }
  }
});

test("solution counts match a brute-force check of every arrangement for N = 1 to 8", () => {
  const brute = (n) => {
    let count = 0;
    const q = [];
    const permute = (used) => {
      if (q.length === n) { if (NQ.isValidSolution(q)) count++; return; }
      for (let c = 0; c < n; c++) if (!used[c]) { used[c] = true; q.push(c); permute(used); q.pop(); used[c] = false; }
    };
    permute([]);
    return count;
  };
  for (let n = 1; n <= 8; n++) assert.equal(NQ.run(n).solutions.length, brute(n), `N = ${n}`);
});

test("N = 11 and 12 match the known totals 2,680 and 14,200", () => {
  assert.equal(NQ.run(11, { showChecks: false }).solutions.length, 2680);
  assert.equal(NQ.run(12, { showChecks: false }).solutions.length, 14200);
});

// Placements and backtracks made by the original Python program before its
// first solution (its logic run without the Pygame window).
const ORIGINAL_FIRST = {
  1: [1, 0, [0]], 2: [2, 2, null], 3: [5, 5, null], 4: [8, 4, [1, 3, 0, 2]],
  5: [5, 0, [0, 2, 4, 1, 3]], 6: [31, 25, [1, 3, 5, 0, 2, 4]], 7: [9, 2, [0, 2, 4, 6, 1, 3, 5]],
  8: [113, 105, [0, 4, 7, 5, 2, 6, 1, 3]], 9: [41, 32, [0, 2, 5, 7, 1, 3, 8, 6, 4]],
  10: [102, 92, [0, 2, 5, 7, 9, 4, 8, 1, 3, 6]], 11: [52, 41, [0, 2, 4, 6, 8, 10, 1, 3, 5, 7, 9]],
  12: [261, 249, [0, 2, 4, 7, 9, 11, 5, 10, 1, 6, 8, 3]],
};
test("first-solution mode makes exactly the same moves as the original program", () => {
  for (let n = 1; n <= 12; n++) {
    const [place, back, sol] = ORIGINAL_FIRST[n];
    const r = NQ.run(n, { all: false });
    assert.equal(r.placements, place, `N = ${n} placements`);
    assert.equal(r.backtracks, back, `N = ${n} backtracks`);
    assert.deepEqual(r.solutions[0] ?? null, sol, `N = ${n} solution`);
  }
});

test("the first solution in all-solutions mode is the same as in first-solution mode", () => {
  for (let n = 4; n <= 10; n++) assert.deepEqual(NQ.run(n).solutions[0], NQ.run(n, { all: false }).solutions[0]);
});

test("every check is either a placement or a conflict with the right attackers", () => {
  for (let n = 1; n <= 7; n++) {
    const queens = new Array(n).fill(-1);
    let pendingSafe = null;
    for (const e of NQ.solve(n)) {
      if (e.type === "try") {
        const real = NQ.attackersOf(queens, e.row, e.col);
        assert.deepEqual(e.attackers, real, `N = ${n} row ${e.row} col ${e.col}`);
        for (const a of e.attackers) {
          assert.ok(a.kind === "column" ? a.col === e.col : Math.abs(a.col - e.col) === e.row - a.row);
        }
        pendingSafe = e.attackers.length === 0 ? e : null;
      } else if (e.type === "place") {
        assert.ok(pendingSafe && pendingSafe.row === e.row && pendingSafe.col === e.col, "placed without a safe check");
        assert.equal(queens[e.row], -1);
        queens[e.row] = e.col;
        pendingSafe = null;
      } else if (e.type === "remove") {
        assert.equal(queens[e.row], e.col, "removed a queen that was not there");
        for (let r = e.row + 1; r < n; r++) assert.equal(queens[r], -1, "removed out of order");
        queens[e.row] = -1;
      }
    }
    assert.ok(queens.every((c) => c === -1), `N = ${n}: board not empty at the end`);
  }
});

test("hiding checks changes nothing but the number of check events", () => {
  for (let n = 1; n <= 9; n++) {
    const a = NQ.run(n, { showChecks: true });
    const b = NQ.run(n, { showChecks: false });
    assert.equal(b.checks, 0);
    assert.equal(a.placements, b.placements);
    assert.equal(a.backtracks, b.backtracks);
    assert.deepEqual(a.solutions, b.solutions);
  }
});

test("all-solutions mode ends with every queen taken back off (placements = backtracks)", () => {
  for (let n = 1; n <= 9; n++) {
    const r = NQ.run(n);
    assert.equal(r.placements, r.backtracks, `N = ${n}`);
  }
});

test("the last event is always 'done' with the right flags", () => {
  const evs = [...NQ.solve(8, { all: false })];
  assert.deepEqual(evs.at(-1), { type: "done", solutions: 1, complete: false });
  const evs2 = [...NQ.solve(3)];
  assert.deepEqual(evs2.at(-1), { type: "done", solutions: 0, complete: true });
});

test("rejects board sizes outside 1 to 12", () => {
  for (const bad of [0, 13, -1, 2.5, "x", null]) {
    assert.equal(NQ.validateN(bad).ok, false, String(bad));
    assert.throws(() => NQ.solve(bad).next(), RangeError);
  }
  assert.deepEqual(NQ.validateN("8"), { ok: true, value: 8 });
});

test("rejects values that only look like numbers to Number() (true, [8], hex, exponent)", () => {
  for (const bad of [true, [8], "0x8", "1e1", "8.0", " ", "", "8 queens"]) {
    assert.equal(NQ.validateN(bad).ok, false, JSON.stringify(bad));
  }
  assert.deepEqual(NQ.validateN(" 12 "), { ok: true, value: 12 });
  assert.deepEqual(NQ.validateN("+4"), { ok: true, value: 4 });
  assert.deepEqual(NQ.validateN(1), { ok: true, value: 1 });
});

test("solve and run accept null options and use the defaults", () => {
  assert.equal(NQ.run(6, null).solutions.length, 4);
  assert.equal([...NQ.solve(4, null)].at(-1).solutions, 2);
});

test("isValidSolution spots clashes", () => {
  assert.ok(NQ.isValidSolution([1, 3, 0, 2]));
  assert.ok(!NQ.isValidSolution([0, 1, 2, 3]));   // diagonal
  assert.ok(!NQ.isValidSolution([1, 1, 3, 0]));   // column
  assert.ok(!NQ.isValidSolution([1, 3, 0, -1])); // empty row
});

console.log(`\n${passed} passed` + (process.exitCode ? ", some FAILED" : ""));
