# PROMPTS.md

Every prompt I give the AI assistant is logged here with the exact full text I sent and what happened. This file is graded, so failed prompts are included too. New prompts are appended at the bottom.

---

## Prompt 1 — 2026-12-06 — explain the project

**Explain the semester project in simple words.**

**Worked?** Yes.
**What I checked:** Compared the explanation with the PDF I was given.

---

## Prompt 2 — 2026-12-06 — stage 1 starter files

**Help me do the 1st stage of this project.**
(Follow-up in the same session asked for the starter files: index.html, app.js, solver.js, test_solver.js.)

**Worked?** Yes.
**What I checked:** Opened index.html, loaded the 12 V example, ran it. Hand check: 12 / 2000 = 6 mA.

---

## Prompt 3 — 2026-12-21 — solver test circuits
**Build 10 test circuits with hand calculations for the solver.**

**Worked?** Yes.
**What I checked:** Ran `node test_circuits.js` and all 10 circuits matched. Re-did circuits 4 and 6 by hand myself and they matched.

---

## Prompt 4 — 2026-12-22 — editor features

**Build the editor features: undo, select, rotate, edit value, save/load, switch.**

**Worked?** Yes.
**What I checked:** Opened the page, ran the switch example, got 4 mA closed and 0 A open.

---

## Prompt 5 — 2026-12-26 — project status and GitHub filename bug

**This is my semester project and these are the files that I wrote (app (1).js, index (1).html, solver (1).js, test_solver (1).js). I messed up my GitHub repo by accidentally uploading the files as-is without changing the file names to the original at stage 2. What should I do to fix it?**

**Worked?** Yes.
**What I checked / what went wrong:** I had uploaded the files with "(1)" suffixes from duplicate downloads, which breaks the `<script src="solver.js">` and `<script src="app.js">` tags in index.html. Fix:on the GitHub web UI I renamed the clean-named files by adding (1) and then renamed the new files by removing (1) — the names didn't match index.html's <script src="…"> tags, so the hosted page didn't load. Then I removed the duplicate (1) files. Verified the GitHub Pages link loads solver.js and app.js with HTTP 200 and the series example prints 6 mA.
---
---

## Session: Solver + Editor + Extras Integration (Dec 2026)

### Prompt 1 — Error handling check
**Prompt:** "Why is my simulator giving 'Cannot solve: the circuit has a floating node...' when I only have a 12 V source and a ground on the canvas?"
**Worked?** Yes (as diagnosis only).
**Outcome:** Confirmed the error was correct behavior — the circuit had no resistor/wire path from the source + terminal back to ground, so the top terminal was a floating node. No code change needed. This error is the required "floating node" diagnostic from the brief.
**Verified by:** Drawing only source + ground, pressing Run, reading the thrown message from `gaussSolve()` zero-pivot check.

### Prompt 2 — "Shorted source" diagnosis
**Prompt:** "I drew 12 V → 1k → 2k → ammeter → ground, but it says 'Shorted source: both terminals of the voltage source are connected to the same node.' Why?"
**Worked?** Yes (as diagnosis only).
**Outcome:** The solver was correct. An extra wire (leftover from editing) connected the source's `+` grid point to its `−` grid point, unioning them into one node. Deleted the offending wire; circuit then solved to 4 mA (12 V / 3 kΩ).
**How found:** Browser console dump of `parts` array and endpoint count check:
- Every endpoint must appear at least twice (once per part), except the ground point.
- Any endpoint appearing once = dangling wire = floating/short.
**Verified by:** Hand calculation: I = 12 V / (1 kΩ + 2 kΩ) = 4 mA; simulator output matches.

### Prompt 3 — Solver test suite validation
**Prompt:** "Run `node test_circuits.js` and `node test_solver.js`; confirm all 10 hand-checked circuits pass and the three error cases (missing ground, shorted source, floating node) throw."
**Worked?** Yes.
**Outcome:** All 10 circuits match hand calculations (series, parallel, divider, series-parallel, two mixed, balanced bridge, unbalanced bridge, two sources, split supply). Error cases throw the expected messages. Power balance check returns ~0 W for series and bridge. Ammeter reads 4 mA in series; voltmeter reads 8 V across 2 kΩ.
**Verified by:** `test_circuits.js` prints "ALL 10 CIRCUITS MATCH THE HAND CALCULATIONS"; `test_solver.js` prints PASS for every check.

### Prompt 4 — Extras A and B
**Prompt:** "Add two extras: (A) power table showing supplied/absorbed power and balance, and (B) ammeter and voltmeter components."
**Worked?** Yes.
**Outcome:**
- Extra A: `powerRows()` in `app.js` builds a table with V, I, P, role (supplied/absorbed) per part, plus totals and balance. Verified: series and bridge balances are 0 W.
- Extra B: Ammeter treated as ideal 0 Ω wire; voltmeter as ideal open (infinite Ω) in `solver.js`. Verified: series ammeter = 4 mA, voltmeter across 2 kΩ = 8 V.
**Verified by:** Hand calculations in `test_solver.js` (ammeter series current 4 mA, voltmeter 8 V).

### Prompt 5 — Grid editor features
**Prompt:** "Implement grid editor: place/wire/rotate/delete/undo/redo, save/load JSON, examples dropdown, live re-solve after Run."
**Worked?** Yes.
**Outcome:** `app.js` implements all of these. Undo/redo uses JSON snapshot stack; save/load validates schema; three examples (series 12 V / 1k+1k → 6 mA, switch 12 V / 1k+2k → 4 mA closed / 0 open, unbalanced bridge → 1.333 mA through bridge).
**Verified by:** Clicked each tool, placed a 12 V + two 1 kΩ series circuit → 6 mA; toggled switch while live → 4 mA ↔ 0 mA.

### Prompt 6 — Animation
**Prompt:** "Add moving orange dots on wires with speed proportional to current magnitude and direction along conventional current; live voltage/current labels; flipping a switch re-solves while live."
**Worked?** Yes.
**Outcome:** `drawFlow()` draws dots at `DOT_SPACING = 22 px`, radius and speed scaled by `|I| / maxFlow`, direction from `flowAB()` (source sign flipped). `drawReadings()` prints live V and I per part. Switch flip calls `commit()` then `refresh()` which re-solves when `live === true`.
**Verified by:** Series circuit at Run → dots move from + to − through resistors; flip switch → dots stop (open) / resume (closed).

### Prompt 7 — Error messages for viva/report
**Prompt:** "Improve the shorted-source error to report which wire caused the short (optional)."
**Worked?** Recommended, not yet applied.
**Outcome:** Suggested `wirePathBetween()` helper to list the part indices of the shorting path. Not required by brief; original three error messages already satisfy "clear errors" requirement.

---

## Known bugs found and fixed

1. **Floating node false alarm (screenshot 1)** — user error: incomplete circuit (source + ground only, no resistor path). Solver was correct. Fix: complete the loop through resistors/wires.
2. **Shorted source false alarm (screenshot 2)** — user error: an extra wire connected source + to source −. Fix: delete the overlapping wire.
3. **Ammeter placement** — initially placed across the source instead of in series. Fix: place ammeter in the loop segment between resistor and ground; solver treats AM as 0 Ω wire, so it must be in series to read current.

---

## Hand-checked circuits summary (for report cross-reference)

| # | Circuit | Expected | Simulator | Match |
|---|---|---|---|---|
| 1 | 12 V, 1k + 1k series | 6 mA, mid 6 V | 6 mA, 6 V | ✅ |
| 2 | 9 V, 1k+2k+3k series | 1.5 mA, 7.5 V, 4.5 V | 1.5 mA, 7.5 V, 4.5 V | ✅ |
| 3 | 12 V, 2k ∥ 4k | 6 mA + 3 mA = 9 mA | 9 mA | ✅ |
| 4 | 10 V divider 3k/7k | 7 V | 7 V | ✅ |
| 5 | 12 V, 1k + (2k ∥ 2k) | 6 mA, mid 6 V | 6 mA, 6 V | ✅ |
| 6 | 20 V, 2k + (3k ∥ 6k) | 5 mA, mid 10 V | 5 mA, 10 V | ✅ |
| 7 | Balanced bridge 10 V | R5 = 0 A, A = B = 6.667 V | match | ✅ |
| 8 | Unbalanced bridge 12 V | A = 6.667 V, B = 8 V, R5 = −1.333 mA (B→A) | match | ✅ |
| 9 | Two sources 10 V / 4 V | mid 7.6 V, 1.2 mA | match | ✅ |
| 10 | Split supply ±12 V | mid 6 V, 6 mA | match | ✅ |



## Notes
- Hand calculation for test 1: R_total = 1 kΩ + 1 kΩ = 2 kΩ, I = V / R = 12 / 2000 = 0.006 A = 6 mA, voltage across R1 = 6 V.
- Hand calculation for switch example: 12 V, 1 kΩ + 2 kΩ = 3 kΩ, I = 12 / 3000 = 4 mA closed; open switch = 0 A.

