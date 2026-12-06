// app.js - the grid editor. Draws parts on a canvas and calls solveCircuit().

const GRID = 20;                 // pixels per grid square
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const output = document.getElementById('output');

let parts = [];                  // everything placed on the grid
let tool = 'WIRE';               // current tool
let pending = null;              // first click of a two-click part {x, y}
let hover = null;                // mouse position on the grid
let result = null;               // last solver result (for labels)

const key = p => p.x + ',' + p.y;
const parse = k => { const [x, y] = k.split(',').map(Number); return { x, y }; };
const px = p => ({ x: p.x * GRID, y: p.y * GRID });

// ---------- units ----------
function eng(value, unit) {
  const abs = Math.abs(value);
  if (abs === 0) return '0 ' + unit;
  if (abs >= 1e6) return (value / 1e6).toFixed(3).replace(/\.?0+$/, '') + ' M' + unit;
  if (abs >= 1e3) return (value / 1e3).toFixed(3).replace(/\.?0+$/, '') + ' k' + unit;
  if (abs >= 1) return value.toFixed(3).replace(/\.?0+$/, '') + ' ' + unit;
  if (abs >= 1e-3) return (value * 1e3).toFixed(3).replace(/\.?0+$/, '') + ' m' + unit;
  return (value * 1e6).toFixed(3).replace(/\.?0+$/, '') + ' µ' + unit;
}

// ---------- drawing ----------
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // grid dots
  ctx.fillStyle = '#c8c8c8';
  for (let x = 0; x <= canvas.width; x += GRID) {
    for (let y = 0; y <= canvas.height; y += GRID) ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  ctx.strokeStyle = '#222';
  ctx.fillStyle = '#222';
  ctx.lineWidth = 2;
  ctx.font = '12px sans-serif';

  parts.forEach(p => drawPart(p));

  // preview of the part being placed
  if (pending && hover) {
    ctx.globalAlpha = 0.4;
    drawPart({ type: tool, a: key(pending), b: key(hover), value: tool === 'V' ? 12 : 1000 });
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
}

function drawPart(p) {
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
    ctx.fillText('+', c - 28, -6);   // a = + terminal side
    ctx.fillText('–', c + 22, -6);
  }
  ctx.restore();

  // value label
  if (p.type === 'R' || p.type === 'V') {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    ctx.fillStyle = '#222';
    ctx.fillText(eng(p.value, p.type === 'R' ? 'Ω' : 'V'), mx + 10, my - 14);
  }
}

// ---------- mouse ----------
function gridPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: Math.round((e.clientX - r.left) / GRID),
    y: Math.round((e.clientY - r.top) / GRID),
  };
}

canvas.addEventListener('mousemove', e => { hover = gridPos(e); draw(); });

canvas.addEventListener('click', e => {
  const p = gridPos(e);

  if (tool === 'DEL') { deleteNear(e); return; }

  if (tool === 'GND') {
    parts.push({ type: 'GND', a: key(p) });
    result = null;
    draw();
    return;
  }

  // two-click parts: WIRE, R, V
  if (!pending) {
    pending = p;
  } else {
    if (key(pending) !== key(p)) {
      const part = { type: tool, a: key(pending), b: key(p) };
      if (tool === 'R') part.value = askValue('Resistance in ohms (e.g. 1000):', 1000);
      if (tool === 'V') part.value = askValue('Voltage in volts (e.g. 12):', 12);
      if (part.value !== null) { parts.push(part); result = null; }
    }
    pending = null;
  }
  draw();
});

function askValue(msg, def) {
  const s = prompt(msg, def);
  if (s === null) return null;
  const v = parseFloat(s);
  return isNaN(v) ? def : v;
}

function deleteNear(e) {
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;
  let best = -1, bestD = 12;
  parts.forEach((p, i) => {
    const a = px(parse(p.a));
    let d;
    if (p.type === 'GND') {
      d = Math.hypot(mx - a.x, my - (a.y + 10));
    } else {
      const b = px(parse(p.b));
      d = distToSegment(mx, my, a, b);
    }
    if (d < bestD) { bestD = d; best = i; }
  });
  if (best >= 0) { parts.splice(best, 1); result = null; output.textContent = ''; }
  draw();
}

function distToSegment(mx, my, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((mx - a.x) * dx + (my - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(mx - (a.x + t * dx), my - (a.y + t * dy));
}

// ---------- toolbar ----------
document.querySelectorAll('[data-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
    tool = btn.dataset.tool;
    pending = null;
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b === btn));
    draw();
  });
});

document.getElementById('clear').addEventListener('click', () => {
  parts = []; pending = null; result = null; output.textContent = ''; draw();
});

document.getElementById('example').addEventListener('click', () => {
  // 12 V source with two 1 kΩ resistors in series. Expected current: 6 mA.
  parts = [
    { type: 'V',    a: '8,6',   b: '8,14', value: 12 },
    { type: 'WIRE', a: '8,6',   b: '12,6' },
    { type: 'R',    a: '12,6',  b: '20,6',  value: 1000 },
    { type: 'R',    a: '20,6',  b: '20,14', value: 1000 },
    { type: 'WIRE', a: '20,14', b: '8,14' },
    { type: 'GND',  a: '8,14' },
  ];
  result = null; output.textContent = ''; draw();
});

document.getElementById('run').addEventListener('click', () => {
  try {
    result = solveCircuit(parts);
    let text = 'NODE VOLTAGES\n';
    for (let n = 0; n < result.nodeCount; n++) {
      text += `  Node ${n}${n === 0 ? ' (ground)' : ''}: ${eng(result.voltages[n], 'V')}\n`;
    }
    text += '\nBRANCH CURRENTS\n';
    let r = 0, v = 0;
    parts.forEach((p, i) => {
      if (p.type === 'R') text += `  R${++r} (${eng(p.value, 'Ω')}): ${eng(result.currents[i], 'A')}\n`;
      if (p.type === 'V') text += `  V${++v} (${eng(p.value, 'V')}) supplies: ${eng(result.currents[i], 'A')}\n`;
    });
    output.textContent = text;
    output.classList.remove('error');
  } catch (err) {
    result = null;
    output.textContent = 'Error: ' + err.message;
    output.classList.add('error');
  }
  draw();
});

draw();
