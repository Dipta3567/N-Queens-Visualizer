# N-Queens Visualizer

An interactive, dependency-free web app that animates how backtracking solves the N-Queens puzzle, one check, placement and backtrack at a time.

**♛ Live demo: [dipta3567.github.io/N-Queens-Visualizer](https://dipta3567.github.io/N-Queens-Visualizer/)** (hosted on GitHub Pages)

## Features

- **Step-by-step animation** of the backtracking search: each square checked, each conflict (with a dashed line to the queen causing it), each placement and each backtrack.
- **Board sizes from 1 to 12**, with the known number of solutions shown for each size.
- **Two modes:** stop at the first solution, or keep going and find every solution.
- **Playback controls:** play/pause, step forward, step back, start over, "Next solution" (runs ahead to the next answer and stops), and seven speed settings from Very slow to Max.
- **Solution gallery** that draws each solution found as a small board (the first 200 are shown; the counter keeps counting all of them).
- **Step log** that describes recent moves in plain language.
- **Optional overlays:** highlight every square being checked, and shade squares already under attack.
- **Keyboard shortcuts** and **shareable links**: the board size, mode, speed and overlay settings are kept in the URL.
- **Clear messages for unsolvable sizes:** N = 2 and N = 3 have no solution, and the page says so when the search finishes.
- Responsive layout and support for `prefers-reduced-motion`.

## Tech stack

- HTML, CSS and vanilla JavaScript. No framework, no build step and no runtime dependencies.
- [Node.js](https://nodejs.org/) is only needed to run the tests, which use the built-in `node:assert` module.

The solver (`nqueens.js`) has no DOM access. It runs in the browser as `window.NQueens` and in Node via `require("./nqueens.js")`. It is written as a generator that yields one event per move, which is what lets the page pause, step and replay the search.

## Getting started

### Prerequisites

- A modern web browser.
- Optional: Python 3 (or any other static file server) to serve the page locally.
- Optional: Node.js 18 or newer to run the tests.

### Install

There is nothing to install. Clone the repository:

```bash
git clone https://github.com/Dipta3567/N-Queens-Visualizer.git
cd N-Queens-Visualizer
```

## Running the app

Serving the folder over HTTP is the recommended way to run it.

**Windows (PowerShell):**

```powershell
python -m http.server 8000
```

If `python` is not found, try the Python launcher instead: `py -m http.server 8000`.

**macOS / Linux:**

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a browser.

The page loads its scripts with plain `<script>` tags and makes no network requests, so it can also be opened by double-clicking `index.html`. To host it, upload the folder to any static host, such as GitHub Pages or Netlify.

## Usage

1. Choose a board size **N** (1 to 12). The hint below the field shows how many solutions that size has.
2. Under "When a solution is found", choose **Stop at the first** or **Keep going, find all**.
3. Press **Play** to run the search, or **Step** (▶) to advance one move at a time. **Next solution** runs ahead and stops at the next answer.
4. Use the **Speed** slider to go from Very slow to Max. At Max, the page runs as many steps as fit in each animation frame and draws once per frame.

### Board legend

| Colour | Meaning |
| --- | --- |
| Violet | Square being checked |
| Red | Square under attack, skipped (a dashed line points to the attacking queen) |
| Green | Queen just placed |
| Amber | Queen being removed during a backtrack |
| Striped | Square attacked by the queens already on the board |

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Play / pause |
| → | Step forward |
| ← | Step back |
| S | Run to the next solution |
| Home | Start over |

Shortcuts are ignored while a form field has focus.

## Configuration

The app has no environment variables or config files. Settings are read from, and written back to, the page's URL query string, so a copied link opens the same setup:

| Parameter | Values | Default | Meaning |
| --- | --- | --- | --- |
| `n` | `1` to `12` | `8` | Board size |
| `mode` | `first`, `all` | `first` | Stop at the first solution, or find all |
| `speed` | `1` to `7` | `4` (Fast) | Playback speed, from Very slow (`1`) to Max (`7`) |
| `checks` | `0` | shown | `0` hides the individual square checks |
| `shade` | `0` | shown | `0` hides the under-attack shading |

Invalid values fall back to the defaults. For example: `http://localhost:8000/?n=6&mode=all&speed=7`.

## Running the tests

```bash
node tests/nqueens.test.js
```

The command is the same on Windows, macOS and Linux. The suite prints one line per test and exits with a non-zero code if any test fails. The tests have been run with Node.js 22 on Windows.

The tests cover the solver in `nqueens.js`:

- Solution counts for N = 1 to 12 (1, 0, 0, 2, 10, 4, 40, 92, 352, 724, 2,680, 14,200), plus a brute-force cross-check for N = 1 to 8.
- Every solution is valid and none is reported twice.
- In first-solution mode, the exact number of placements and backtracks and the first solution for every N from 1 to 12. These match the original Pygame version of this visualizer, which the web app replaces.
- Every conflict names the correct attacking queens, nothing is placed without a safe check, and queens are removed in the right order.
- Input validation: sizes outside 1 to 12, non-integers, and values such as `"0x8"` or `true` are rejected.

The browser UI (`app.js`) has no automated tests.

## Project structure

```
n-queen/
├── index.html            # Page layout and controls
├── styles.css            # Styling (dark theme, responsive, reduced motion)
├── nqueens.js            # Backtracking solver as a step-by-step generator (browser + Node)
├── app.js                # Playback, step history, board drawing, gallery and log
├── tests/
│   └── nqueens.test.js   # Solver tests (plain Node, no test framework)
├── LICENSE
└── README.md
```

## Behaviour notes

- The search fills rows from top to bottom, tries columns from left to right, places a queen on the first safe square, and backs up a row when nothing fits.
- Rows and columns are numbered from 1 on the page; the solver counts from 0 internally.
- A backtrack is counted each time a queen is removed, including after each solution in "find all" mode. In that mode, placements and backtracks are equal at the end.
- Step back keeps the last 2,000 steps. Steps run at Max speed or with **Next solution** are not recorded one by one, so stepping back cannot go past them.
- The solver itself works for boards larger than 12, but the page limits N to 12 because the number of steps grows very quickly and the squares become too small to read.

## Troubleshooting

- **Changes to the code don't show up:** the browser may be using a cached copy of the scripts. Do a hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on macOS).
- **Port 8000 is already in use:** pick another port, for example `python -m http.server 8080`, and open that port instead.
- **Max speed is slow:** browsers throttle animation frames in background tabs and hidden windows. Keep the tab visible while it runs. Large boards in "find all" mode take millions of steps (N = 12 takes about 11.8 million with checks shown), so turning off **Every square it checks** reduces the work.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
