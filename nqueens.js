/*
 * N-Queens backtracking solver that reports every move it makes.
 *
 * Pure code with no DOM access, so the same file runs in the browser
 * (as window.NQueens) and in Node (require("./nqueens.js")).
 *
 * solve(n, options) is a generator. Each value it yields is one event the
 * visualizer can draw:
 *   { type: "try",      row, col, attackers }   a square being checked
 *   { type: "place",    row, col }             a safe square gets a queen
 *   { type: "remove",   row, col, reason }     backtrack: a queen is taken off
 *   { type: "solution", queens, index }        all n queens are placed
 *   { type: "done",     solutions, complete }  the search has ended
 *
 * Rows and columns count from 0 here. The page shows them from 1.
 * queens[r] is the column of the queen in row r, or -1 when the row is empty.
 *
 * The search is the same one as the original Python program: fill rows top to
 * bottom, try columns left to right, take the first safe one, and back up a row
 * when nothing fits. It is written as a loop instead of recursion so a browser
 * can pause it at any step and so it stays fast for large boards.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NQueens = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MIN_N = 1;
  const MAX_N = 12;

  /** Known answers, used for the hint on the page and by the tests. */
  const KNOWN_TOTALS = [null, 1, 0, 0, 2, 10, 4, 40, 92, 352, 724, 2680, 14200];

  function validateN(value) {
    // Only plain numbers and decimal digit strings. Number() alone would also
    // accept true, [8], "0x8" or "1e1" (from the address bar, for example).
    let n = NaN;
    if (typeof value === "number") n = value;
    else if (typeof value === "string" && /^\s*\+?\d+\s*$/.test(value)) n = Number(value);
    if (!Number.isInteger(n) || n < MIN_N || n > MAX_N) {
      return { ok: false, error: `Board size must be a whole number from ${MIN_N} to ${MAX_N}.` };
    }
    return { ok: true, value: n };
  }

  /** Every queen in an earlier row that attacks (row, col), and how. */
  function attackersOf(queens, row, col) {
    const list = [];
    for (let r = 0; r < row; r++) {
      const c = queens[r];
      if (c < 0) continue;
      if (c === col) list.push({ row: r, col: c, kind: "column" });
      else if (Math.abs(c - col) === row - r) list.push({ row: r, col: c, kind: "diagonal" });
    }
    return list;
  }

  /** True when no two queens share a row, column or diagonal and every row has one. */
  function isValidSolution(queens) {
    const n = queens.length;
    for (let r = 0; r < n; r++) {
      if (!Number.isInteger(queens[r]) || queens[r] < 0 || queens[r] >= n) return false;
      for (let s = 0; s < r; s++) {
        if (queens[s] === queens[r]) return false;
        if (Math.abs(queens[s] - queens[r]) === r - s) return false;
      }
    }
    return true;
  }

  /**
   * options.all        true: keep going after a solution and find them all.
   *                    false: stop at the first one, like the original program.
   * options.showChecks true: yield a "try" event for every square tested.
   *                    false: only placements and backtracks.
   */
  function* solve(n, options) {
    options = options || {};   // a default parameter would not cover null
    const check = validateN(n);
    if (!check.ok) throw new RangeError(check.error);
    n = check.value;
    const all = options.all !== false;
    const showChecks = options.showChecks !== false;

    const queens = new Array(n).fill(-1);
    const nextCol = new Array(n + 1).fill(0);   // where each row resumes its search
    const colUsed = new Array(n).fill(false);
    const diagDown = new Array(2 * n).fill(false);  // row - col + n
    const diagUp = new Array(2 * n).fill(false);    // row + col
    let solutions = 0;

    const mark = (r, c, on) => {
      colUsed[c] = on; diagDown[r - c + n] = on; diagUp[r + c] = on;
    };

    let row = 0;
    nextCol[0] = 0;
    while (row >= 0) {
      if (row === n) {
        solutions++;
        yield { type: "solution", queens: queens.slice(), index: solutions };
        if (!all) {
          yield { type: "done", solutions, complete: false };
          return;
        }
        row--;
        const c = queens[row];
        mark(row, c, false);
        queens[row] = -1;
        yield { type: "remove", row, col: c, reason: "after-solution" };
        continue;
      }

      let placed = false;
      for (let c = nextCol[row]; c < n; c++) {
        const safe = !colUsed[c] && !diagDown[row - c + n] && !diagUp[row + c];
        if (showChecks) {
          yield { type: "try", row, col: c, attackers: safe ? [] : attackersOf(queens, row, c) };
        }
        if (safe) {
          queens[row] = c;
          mark(row, c, true);
          nextCol[row] = c + 1;
          yield { type: "place", row, col: c };
          row++;
          nextCol[row] = 0;
          placed = true;
          break;
        }
      }
      if (placed) continue;

      // Nothing fits in this row: take the queen off the row above.
      row--;
      if (row >= 0) {
        const c = queens[row];
        mark(row, c, false);
        queens[row] = -1;
        yield { type: "remove", row, col: c, reason: "dead-end" };
      }
    }
    yield { type: "done", solutions, complete: true };
  }

  /** Runs a search to the end with no drawing and returns the totals. */
  function run(n, options) {
    const totals = { checks: 0, placements: 0, backtracks: 0, solutions: [] };
    for (const e of solve(n, options)) {
      if (e.type === "try") totals.checks++;
      else if (e.type === "place") totals.placements++;
      else if (e.type === "remove") totals.backtracks++;
      else if (e.type === "solution") totals.solutions.push(e.queens);
    }
    return totals;
  }

  return { MIN_N, MAX_N, KNOWN_TOTALS, validateN, attackersOf, isValidSolution, solve, run };
});
