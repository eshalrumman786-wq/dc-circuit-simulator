# PROMPTS.md

Every prompt I give the AI assistant goes here, with what happened. This file is graded, so every prompt is logged, including the ones that failed.

| # | Date | Prompt (summary or full text) | Worked? | What I checked / what went wrong |
|---|------|-------------------------------|---------|----------------------------------|
| 1 | 2026-12-06 | Explain the semester project in simple words (asked Claude) | Yes | Compared the explanation with the PDF I was given |
| 2 | 2026-12-06 | Help me do the 1st stage of this project (asked Claude, which built the starter files) | Yes | Opened index.html, loaded the 12 V example, ran it. Hand check: 12 / 2000 = 6 mA |
| 3 | 2026-12-21 | Asked Claude for the deadline of stage 2 and what to do next, then to build 10 test circuits with hand calculations for the solver | Yes | Ran node test_circuits.js and all 10 circuits matched. Re-did circuits 4 and 6 by hand myself and they matched |
| 4 | 2026-12-22 | Asked Claude to build the editor features (undo, select, rotate, edit value, save/load, switch) | Yes | Opened the page, ran the switch example, got 4 mA closed and 0 A open |

## Notes
- Hand calculation for test 1: R_total = 1 kΩ + 1 kΩ = 2 kΩ, I = V / R = 12 / 2000 = 0.006 A = 6 mA, voltage across R1 = 6 V.
