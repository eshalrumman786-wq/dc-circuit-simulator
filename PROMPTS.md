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



## Notes
- Hand calculation for test 1: R_total = 1 kΩ + 1 kΩ = 2 kΩ, I = V / R = 12 / 2000 = 0.006 A = 6 mA, voltage across R1 = 6 V.
- Hand calculation for switch example: 12 V, 1 kΩ + 2 kΩ = 3 kΩ, I = 12 / 3000 = 4 mA closed; open switch = 0 A.

