# DC Circuit Simulator

A browser-based DC circuit simulator (semester project). Plain HTML, CSS and JavaScript, no build step.

## Run it
Open `index.html` in a browser. Click **Load 12 V example**, then **Run**. Expected: 6 mA through both resistors.

## Files
- `index.html` - page layout and toolbar
- `app.js` - grid editor: drawing, placing parts, calling the solver
- `solver.js` - nodal analysis (the part you must be able to explain)
- `test_solver.js` - run `node test_solver.js` to check the solver
- `PROMPTS.md` - log of every AI prompt used

## Status
- [x] Stage 1: setup, series circuit gives 6 mA
- [ ] Stage 2: solver (10 circuits match hand calculations)
- [ ] Stage 3: editor
- [ ] Stage 4: animation
- [ ] Stage 5: report, hosting, recording
