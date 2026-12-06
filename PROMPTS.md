# PROMPTS.md

Every prompt I give the AI assistant goes here, with what happened. This file is graded, so log every prompt, including the ones that failed.

| # | Date | Prompt (summary or full text) | Worked? | What I checked / what went wrong |
|---|------|-------------------------------|---------|----------------------------------|
| 1 | 2026-12-06 | "Build a single-page web app in plain HTML, CSS and JavaScript. Show a grid where I can place a DC voltage source, resistors, a ground and wires, connect them, and set their values. Add a Run button that solves the circuit with nodal analysis and prints every node voltage and branch current. Start with the simplest version that works for one source and two resistors in series, and explain the code structure before writing it." | Yes | Tested 12 V + two 1 kΩ in series. Got 6 mA in both resistors, middle node 6 V. Matches hand calculation: I = 12 / 2000 = 6 mA. Also tested errors: missing ground, shorted source, floating circuit. |

## Notes
- Hand calculation for test 1: R_total = 1 kΩ + 1 kΩ = 2 kΩ, I = V / R = 12 / 2000 = 0.006 A = 6 mA, voltage across R1 = 6 V.
