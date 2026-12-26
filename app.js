// app.js - the grid editor. Draws parts on a canvas and calls solveCircuit().
//
// A "part" is a plain object, for example { type: 'R', a: '12,6', b: '20,6', value: 1000 }.
// Parts connect wherever two of them share the same grid point.

const GRID = 20;                         // pixels per grid square
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const output = document.getElementById('output');
const statusEl = document.getElementById('status');
const runBtn = document.getElementById('run');
const COLS = Math.floor(canvas.width / GRID);
const ROWS = Math.floor(canvas.height / GRID);

let parts = [];                          // everything placed on the grid
let undoStack = [];                      // older versions of `parts` (as JSON text)
let redoStack = [];
let tool = 'SELECT';                     // current tool
let pending = null;                      // first click of a two-click part {x, y}
let hover = null;                        // mouse position on the grid
let selected = -1;                       // index into `parts`, or -1
let live = false;                        // true after Run: every change re-solves
let result = null;                       // last solver result (for labels)

// ---------- animation state ----------
const DOT_SPACING = 22;                  // pixels between current dots
const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let phases = [];                         // how far each part's dots have travelled (pixels, signed)
let lastFrame = null;                    // time of the previous animation frame

const key = p => p.x + ',' + p.y;
const parse = k => { const [x, y] = k.split(',').map(Number); return { x, y }; };
const px = p => ({ x: p.x * GRID, y: p.y * GRID });
const say = msg => { statusEl.textContent = msg || ''; };

// ---------- units ----------
function eng(value, unit) {
  const abs = Math.abs(value);
  const trim = n => n.toFixed(3).replace(/\.?0+$/, '');
  if (abs < 1e-12) return '0 ' + unit;
  if (abs >= 1e6) return trim(value / 1e6) + ' M' + unit;
  if (abs >= 1e3) return trim(value / 1e3) + ' k' + unit;
  if (abs >= 1) return trim(value) + ' ' + unit;
  if (abs >= 1e-3) return trim(value * 1e3) + ' m' + unit;
  return trim(value * 1e6) + ' µ' + unit;
}

// "4.7k" -> 4700, "2M" -> 2000000, "10" -> 10. Returns NaN if it is not a number.
function parseValue(text) {
  const m = text.trim().match(/^(-?\d*\.?\d+(?:e[+-]?\d+)?)\s*([kKMmuµ]?)/);
  if (!m) return NaN;
  const mult = { '': 1, k: 1e3, K: 1e3, M: 1e6, m: 1e-3, u: 1e-6, 'µ': 1e-6 }[m[2]];
  return parseFloat(m[1]) * mult;
}

function askValue(message, def, mustBePositive) {
  const text = prompt(message, def);
  if (text === null) return null;
  const v = parseValue(text);
  if (isNaN(v) || (mustBePositive && v <= 0)) { say('Not a valid value: "' + text + '"'); return null; }
  return v;
}

// ---------- history (undo / redo) ----------
// Call commit() BEFORE you change `parts`. It saves the old version.
function commit() {
  undoStack.push(JSON.stringify(parts));
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(parts));
  parts = JSON.parse(undoStack.pop());
  selected = -1; pending = null;
  refresh();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(parts));
  parts = JSON.parse(redoStack.pop());
  selected = -1; pending = null;
  refresh();
}

// ---------- solving ----------
// Power table rows for the last solver result.
// Resistor: P = (Va - Vb) * I  (absorbed, >= 0). Source: P = V * I_supplied
// (positive = supplies, negative = absorbs).
function powerRows(result, parts) {
  const rows = [];
  let supplied = 0, absorbed = 0;
  let r = 0, v = 0;
  parts.forEach((p, i) => {
    if (p.type === 'R') {
      const drop = result.voltages[result.nodeOf(p.a)] - result.voltages[result.nodeOf(p.b)];
      const I = result.currents[i];
      const P = drop * I;
      absorbed += P;
      rows.push({ name: 'R' + (++r), V: drop, I, P, kind: 'absorbed' });
    } else if (p.type === 'V') {
      const I = result.currents[i];          // current the source supplies
      const P = p.value * I;
      if (P >= 0) supplied += P; else absorbed += -P;
      rows.push({ name: 'V' + (++v), V: p.value, I, P, kind: P >= 0 ? 'supplied' : 'absorbed' });
    }
  });
  return { rows, supplied, absorbed };
}

function solveAndShow() {
  try {
    result = solveCircuit(parts);
    let text = 'NODE VOLTAGES\n';
    for (let n = 0; n < result.nodeCount; n++) {
      text += `  Node ${n}${n === 0 ? ' (ground)' : ''}: ${eng(result.voltages[n], 'V')}\n`;
    }
    text += '\nBRANCH CURRENTS\n';
    let r = 0, v = 0, s = 0;
    parts.forEach((p, i) => {
      if (p.type === 'R') text += `  R${++r} (${eng(p.value, 'Ω')}): ${eng(result.currents[i], 'A')}\n`;
      if (p.type === 'V') text += `  V${++v} (${eng(p.value, 'V')}) supplies: ${eng(result.currents[i], 'A')}\n`;
      if (p.type === 'SW') text += `  Switch ${++s}: ${p.closed !== false ? 'closed' : 'open'}\n`;
      if (p.type === 'AM') text += `  Ammeter: ${eng(Math.abs(result.currents[i] || 0), 'A')}\n`;
      if (p.type === 'VM') {
        const vv = result.voltages[result.nodeOf(p.a)] - result.voltages[result.nodeOf(p.b)];
        text += `  Voltmeter: ${eng(vv, 'V')}\n`;
      }
    });
    const { rows, supplied, absorbed } = powerRows(result, parts);
    text += '\nPOWER TABLE\n';
    text += '  part   V           I           P          role\n';
    rows.forEach(row => {
      text += `  ${row.name.padEnd(5)}  ${eng(row.V, 'V').padEnd(10)}  ${eng(row.I, 'A').padEnd(10)}  ` +
              `${eng(row.P, 'W').padEnd(9)}  ${row.kind}\n`;
    });
    text += `\n  total supplied: ${eng(supplied, 'W')}\n`;
    text += `  total absorbed: ${eng(absorbed, 'W')}\n`;
    text += `  balance:        ${eng(supplied - absorbed, 'W')} (should be ~0)\n`;
    output.textContent = text;
    output.classList.remove('error');
  } catch (err) {
    result = null;
    output.textContent = 'Error: ' + err.message;
    output.classList.add('error');
  }
}

// Called after every change to `parts`.
function refresh() {
  if (live) {
    solveAndShow();
  } else {
    result = null;
    output.textContent = '';
    output.classList.remove('error');
  }
  draw();
}

// ---------- drawing ----------
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#c8c8c8';
  for (let x = 0; x <= canvas.width; x += GRID) {
    for (let y = 0; y <= canvas.height; y += GRID) ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  ctx.lineWidth = 2;
  ctx.font = '12px sans-serif';
  parts.forEach((p, i) => drawPart(p, i === selected ? '#0a58ca' : '#222'));
  drawFlow();

  // preview of the part being placed
  if (pending && hover && tool !== 'SELECT' && tool !== 'DEL') {
    ctx.globalAlpha = 0.4;
    drawPart({ type: tool, a: key(pending), b: key(hover), value: tool === 'V' ? 12 : 1000, closed: true }, '#222');
    ctx.globalAlpha = 1;
  }

  // node voltage labels after Run
  if (result) {
    ctx.fillStyle = '#0a58ca';
    ctx.font = 'bold 12px sans-serif';
    for (let n = 0; n < result.nodeCount; n++) {
      const p = px(parse(result.nodePoint[n]));
      ctx.fillText(eng(result.voltages[n], 'V'), p.x + 6, p.y - 6);
    }
  }
  drawReadings();
}

// ---------- animated current ----------
// Is the latest solver result still in step with `parts`?
const resultFits = () => result && result.currents.length === parts.length;

// Current flowing from a to b through part i. (A source reports what it SUPPLIES,
// which inside the source runs from b to a, so its sign is flipped.)
function flowAB(i) {
  const c = result.currents[i];
  if (c === null || c === undefined) return 0;
  return parts[i].type === 'V' ? -c : c;
}

const flowing = f => Math.abs(f) > 1e-12;   // below 1 pA we call it "no current"

function maxFlow() {
  let m = 0;
  parts.forEach((p, i) => { if (p.type !== 'GND') m = Math.max(m, Math.abs(flowAB(i))); });
  return m;
}

// Speed grows with the current: the biggest current moves fastest.
const dotSpeed = (f, max) => Math.sign(f) * (15 + 75 * Math.abs(f) / max);   // pixels per second

// Orange dots travel along every part that carries current, in the direction
// of conventional current. Bigger current = faster and bigger dots.
function drawFlow() {
  if (!resultFits()) return;
  const max = maxFlow();
  if (!flowing(max)) return;
  ctx.fillStyle = '#e8590c';
  parts.forEach((p, i) => {
    if (p.type === 'GND') return;
    const f = flowAB(i);
    if (!flowing(f)) return;
    const a = px(parse(p.a)), b = px(parse(p.b));
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (!len) return;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    const radius = 2 + 2.5 * Math.abs(f) / max;
    const start = ((phases[i] || 0) % DOT_SPACING + DOT_SPACING) % DOT_SPACING;
    for (let s = start; s <= len; s += DOT_SPACING) {
      ctx.beginPath();
      ctx.arc(a.x + ux * s, a.y + uy * s, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// Live numbers next to each part: voltage across and current through a resistor,
// current supplied by a source, current through a closed switch,
// ammeter current and voltmeter voltage.
function drawReadings() {
  if (!resultFits()) return;
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#e8590c';
  parts.forEach((p, i) => {
    if (p.type !== 'R' && p.type !== 'V' && p.type !== 'SW' &&
        p.type !== 'AM' && p.type !== 'VM') return;
    if (p.type === 'SW' && p.closed === false) return;
    const a = px(parse(p.a)), b = px(parse(p.b));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    if (p.type === 'R') {
      const drop = result.voltages[result.nodeOf(p.a)] - result.voltages[result.nodeOf(p.b)];
      const text = eng(Math.abs(drop), 'V') + ', ' + eng(Math.abs(result.currents[i]), 'A');
      if (horizontal) { ctx.textAlign = 'center'; ctx.fillText(text, mx, my + 30); }
      else ctx.fillText(text, mx + 14, my + 12);
    } else if (p.type === 'V') {
      ctx.fillText('supplies ' + eng(result.currents[i], 'A'), mx + 18, my + 44);
    } else if (p.type === 'AM') {
      ctx.fillText(eng(Math.abs(result.currents[i] || 0), 'A'), mx - 14, my + 36);
    } else if (p.type === 'VM') {
      const v = result.voltages[result.nodeOf(p.a)] - result.voltages[result.nodeOf(p.b)];
      ctx.fillText(eng(v, 'V'), mx - 14, my + 36);
    } else {
      ctx.fillText(eng(Math.abs(result.currents[i]), 'A'), mx - 14, my + 36);
    }
    ctx.textAlign = 'start';
  });
}

// Runs about 60 times a second. Moves the dots, then redraws.
function animate(now) {
  requestAnimationFrame(animate);
  if (!live || !resultFits()) { lastFrame = null; return; }
  const dt = lastFrame === null ? 0 : Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!reduceMotion) {
    const max = maxFlow();
    parts.forEach((p, i) => {
      const f = p.type === 'GND' ? 0 : flowAB(i);
      if (flowing(f)) phases[i] = (phases[i] || 0) + dotSpeed(f, max) * dt;
    });
  }
  draw();
}

function drawPart(p, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  const a = px(parse(p.a));

  if (p.type === 'GND') {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y + 10);
    ctx.moveTo(a.x - 12, a.y + 10); ctx.lineTo(a.x + 12, a.y + 10);
    ctx.moveTo(a.x - 8, a.y + 15); ctx.lineTo(a.x + 8, a.y + 15);
    ctx.moveTo(a.x - 4, a.y + 20); ctx.lineTo(a.x + 4, a.y + 20);
    ctx.stroke();
    return;
  }

  const b = px(parse(p.b));
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len === 0) return;

  // Draw the part flat along the x axis, then rotate the whole drawing.
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  ctx.beginPath();
  if (p.type === 'WIRE') {
    ctx.moveTo(0, 0); ctx.lineTo(len, 0);
    ctx.stroke();
  } else if (p.type === 'R') {
    const w = Math.min(60, len - 10);
    const s = (len - w) / 2;
    ctx.moveTo(0, 0); ctx.lineTo(s, 0);
    ctx.moveTo(s + w, 0); ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.strokeRect(s, -8, w, 16);
  } else if (p.type === 'V') {
    const c = len / 2;
    ctx.moveTo(0, 0); ctx.lineTo(c - 14, 0);
    ctx.moveTo(c + 14, 0); ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.type === 'SW') {
    const c = len / 2;
    const closed = p.closed !== false;
    ctx.moveTo(0, 0); ctx.lineTo(c - 16, 0);
    ctx.moveTo(c + 16, 0); ctx.lineTo(len, 0);
    ctx.moveTo(c - 16, 0);                       // the blade
    ctx.lineTo(c + 16, closed ? 0 : -14);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(c - 16, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c + 16, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (p.type === 'AM' || p.type === 'VM') {
    const c = len / 2;
    ctx.moveTo(0, 0); ctx.lineTo(c - 12, 0);
    ctx.moveTo(c + 12, 0); ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(c, 0, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(p.type === 'AM' ? 'A' : 'V', c - 4, 4);
  }
  ctx.restore();

  // label
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  ctx.fillStyle = color;
  ctx.font = '12px sans-serif';
  if (p.type === 'R') ctx.fillText(eng(p.value, 'Ω'), mx + 10, my - 14);
  if (p.type === 'V') {
    ctx.fillText(eng(p.value, 'V'), mx + 18, my + 30);
    // + sits on the first-click side (a), – on the other side (b), whatever the direction
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sx = -uy * 12, sy = ux * 12;          // small sideways shift so the signs are not on the wire
    ctx.fillText('+', mx - ux * 26 + sx, my - uy * 26 + sy);
    ctx.fillText('–', mx + ux * 26 + sx, my + uy * 26 + sy);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
  if (p.type === 'SW') ctx.fillText(p.closed !== false ? 'closed' : 'open', mx - 14, my + 22);
  if (p.type === 'AM') ctx.fillText('ammeter', mx - 20, my + 22);
  if (p.type === 'VM') ctx.fillText('voltmeter', mx - 24, my + 22);
}

// ---------- mouse helpers ----------
function mousePx(e) {
  const r = canvas.getBoundingClientRect();     // works even if the canvas is shrunk on a small screen
  return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
}

function gridPos(e) {
  const m = mousePx(e);
  return { x: Math.round(m.x / GRID), y: Math.round(m.y / GRID) };
}

function distToSegment(mx, my, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((mx - a.x) * dx + (my - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(mx - (a.x + t * dx), my - (a.y + t * dy));
}

// Which part is under the mouse? Returns an index, or -1.
function hitTest(e) {
  const m = mousePx(e);
  let best = -1, bestD = 12;
  parts.forEach((p, i) => {
    const a = px(parse(p.a));
    const d = p.type === 'GND'
      ? Math.hypot(m.x - a.x, m.y - (a.y + 10))
      : distToSegment(m.x, m.y, a, px(parse(p.b)));
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

// ---------- mouse events ----------
canvas.addEventListener('mousemove', e => { hover = gridPos(e); if (pending) draw(); });

canvas.addEventListener('click', e => {
  say('');
  const p = gridPos(e);

  if (tool === 'SELECT') {
    selected = hitTest(e);
    if (selected >= 0 && parts[selected].type === 'SW') {   // clicking a switch flips it
      commit();
      parts[selected].closed = parts[selected].closed === false;
      refresh();
      return;
    }
    draw();
    return;
  }

  if (tool === 'DEL') {
    const i = hitTest(e);
    if (i >= 0) { commit(); parts.splice(i, 1); selected = -1; refresh(); }
    return;
  }

  if (tool === 'GND') {
    commit();
    parts.push({ type: 'GND', a: key(p) });
    refresh();
    return;
  }

  // two-click parts: WIRE, R, V, SW, AM, VM
  if (!pending) {
    pending = p;
    draw();
    return;
  }
  const first = pending;
  pending = null;
  if (key(first) !== key(p)) {
    const part = { type: tool, a: key(first), b: key(p) };
    if (tool === 'R') part.value = askValue('Resistance in ohms (e.g. 1000 or 4.7k):', 1000, true);
    if (tool === 'V') part.value = askValue('Voltage in volts (e.g. 12):', 12, false);
    if (tool === 'SW') part.closed = true;
    if (tool === 'AM' || tool === 'VM') part.value = 0;
    if (part.value !== null) { commit(); parts.push(part); }
  }
  refresh();
});

canvas.addEventListener('dblclick', e => {
  if (tool !== 'SELECT') return;
  selected = hitTest(e);
  editValue();
});

// ---------- editing the selected part ----------
function editValue() {
  const p = parts[selected];
  if (!p || (p.type !== 'R' && p.type !== 'V')) { say('Select a resistor or a voltage source first.'); return; }
  const v = p.type === 'R'
    ? askValue('Resistance in ohms (e.g. 1000 or 4.7k):', p.value, true)
    : askValue('Voltage in volts (e.g. 12):', p.value, false);
  if (v === null) return;
  commit();
  p.value = v;
  refresh();
}

// Turn the part 90 degrees clockwise around its first point.
// (Its other end moves, so it comes loose from anything that was wired to it.)
function rotateSelected() {
  const p = parts[selected];
  if (!p || p.type === 'GND') { say('Select a part to rotate (not a ground).'); return; }
  const a = parse(p.a), b = parse(p.b);
  const dx = b.x - a.x, dy = b.y - a.y;
  const nb = { x: a.x - dy, y: a.y + dx };
  if (nb.x < 0 || nb.y < 0 || nb.x > COLS || nb.y > ROWS) { say('No room to rotate here. Move the part away from the edge.'); return; }
  commit();
  p.b = key(nb);
  refresh();
}

function deleteSelected() {
  if (selected < 0) return;
  commit();
  parts.splice(selected, 1);
  selected = -1;
  refresh();
}

// ---------- save / load ----------
function validParts(list) {
  const point = /^\d+,\d+$/;
  const ok = p =>
    p && ['WIRE', 'R', 'V', 'SW', 'AM', 'VM', 'GND'].includes(p.type) &&
    point.test(p.a) &&
    (p.type === 'GND' || point.test(p.b)) &&
    ((p.type !== 'R' && p.type !== 'V') || (typeof p.value === 'number' && isFinite(p.value)));
  return Array.isArray(list) && list.every(ok);
}

function saveFile() {
  if (!parts.length) { say('Nothing to save yet.'); return; }
  const blob = new Blob([JSON.stringify({ version: 1, parts }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'circuit.json';
  link.click();
  URL.revokeObjectURL(url);
}

function loadFromText(text) {
  try {
    const data = JSON.parse(text);
    if (!validParts(data.parts)) throw new Error('bad parts');
    commit();
    parts = data.parts;
    selected = -1; pending = null;
    refresh();
  } catch (err) {
    say('That file is not a circuit saved by this app.');
  }
}

document.getElementById('save').addEventListener('click', saveFile);
document.getElementById('load').addEventListener('click', () => document.getElementById('file').click());
document.getElementById('file').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then(loadFromText);
  e.target.value = '';                    // so loading the same file twice still works
});

// ---------- examples ----------
const EXAMPLES = {
  // 12 V source with two 1 kΩ resistors in series. Expected current: 6 mA.
  series: [
    { type: 'V',    a: '8,6',   b: '8,14', value: 12 },
    { type: 'WIRE', a: '8,6',   b: '12,6' },
    { type: 'R',    a: '12,6',  b: '20,6',  value: 1000 },
    { type: 'R',    a: '20,6',  b: '20,14', value: 1000 },
    { type: 'WIRE', a: '20,14', b: '8,14' },
    { type: 'GND',  a: '8,14' },
  ],
  // Same idea with a switch: 12 V, 1k + 2k. Closed = 4 mA, open = 0 mA.
  switch: [
    { type: 'V',    a: '8,6',   b: '8,14', value: 12 },
    { type: 'WIRE', a: '8,6',   b: '12,6' },
    { type: 'SW',   a: '12,6',  b: '18,6',  closed: true },
    { type: 'R',    a: '18,6',  b: '26,6',  value: 1000 },
    { type: 'R',    a: '26,6',  b: '26,14', value: 2000 },
    { type: 'WIRE', a: '26,14', b: '8,14' },
    { type: 'GND',  a: '8,14' },
  ],
  // Unbalanced bridge (circuit 8 in HAND_CALCULATIONS.md). Middle resistor carries 1.333 mA from B to A.
  bridge: [
    { type: 'V',    a: '4,4',   b: '4,16', value: 12 },
    { type: 'WIRE', a: '4,4',   b: '10,4' },
    { type: 'WIRE', a: '10,4',  b: '22,4' },
    { type: 'R',    a: '10,4',  b: '10,10', value: 1000 },
    { type: 'R',    a: '10,10', b: '10,16', value: 1000 },
    { type: 'R',    a: '22,4',  b: '22,10', value: 1000 },
    { type: 'R',    a: '22,10', b: '22,16', value: 3000 },
    { type: 'R',    a: '10,10', b: '22,10', value: 1000 },
    { type: 'WIRE', a: '22,16', b: '10,16' },
    { type: 'WIRE', a: '10,16', b: '4,16' },
    { type: 'GND',  a: '4,16' },
  ],
};

document.getElementById('examples').addEventListener('change', e => {
  const example = EXAMPLES[e.target.value];
  e.target.value = '';
  if (!example) return;
  commit();
  parts = JSON.parse(JSON.stringify(example));
  selected = -1; pending = null;
  refresh();
});

// ---------- buttons and keys ----------
document.querySelectorAll('[data-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
    tool = btn.dataset.tool;
    pending = null;
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b === btn));
    say('');
    draw();
  });
});

document.getElementById('rotate').addEventListener('click', rotateSelected);
document.getElementById('edit').addEventListener('click', editValue);
document.getElementById('undo').addEventListener('click', undo);
document.getElementById('redo').addEventListener('click', redo);

document.getElementById('clear').addEventListener('click', () => {
  if (parts.length) commit();
  parts = []; pending = null; selected = -1;
  refresh();
});

runBtn.addEventListener('click', () => {
  live = !live;
  runBtn.textContent = live ? 'Stop' : 'Run';
  runBtn.classList.toggle('on', live);
  refresh();
});

document.addEventListener('keydown', e => {
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
  else if (e.key === 'Escape') { pending = null; draw(); }
  else if (!ctrl && e.key.toLowerCase() === 'r') { rotateSelected(); }
});

draw();
requestAnimationFrame(animate);
