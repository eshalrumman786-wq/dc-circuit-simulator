// Run with:  node test_solver.js
const { solveCircuit } = require('./solver.js');

function check(name, got, want) {
  const ok = Math.abs(got - want) < 1e-9;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + '  got=' + got + '  want=' + want);
  if (!ok) process.exitCode = 1;
}

// Circuit 1: 12 V, two 1 kΩ in series -> I = 12 / 2000 = 6 mA, middle node = 6 V
const parts = [
  { type: 'V',    a: '8,6',   b: '8,14', value: 12 },
  { type: 'WIRE', a: '8,6',   b: '12,6' },
  { type: 'R',    a: '12,6',  b: '20,6',  value: 1000 },
  { type: 'R',    a: '20,6',  b: '20,14', value: 1000 },
  { type: 'WIRE', a: '20,14', b: '8,14' },
  { type: 'GND',  a: '8,14' },
];
const r = solveCircuit(parts);
check('series current R1 (A)', r.currents[2], 0.006);
check('series current R2 (A)', r.currents[3], 0.006);
check('source supplies (A)', r.currents[0], 0.006);
check('top node (V)', r.voltages[r.nodeOf('8,6')], 12);
check('middle node (V)', r.voltages[r.nodeOf('20,6')], 6);

// Error: missing ground
try { solveCircuit(parts.filter(p => p.type !== 'GND')); console.log('FAIL  missing ground not caught'); process.exitCode = 1; }
catch (e) { console.log('PASS  ' + e.message); }

// Error: shorted source
try {
  solveCircuit([{ type: 'V', a: '1,1', b: '2,2', value: 5 }, { type: 'WIRE', a: '1,1', b: '2,2' }, { type: 'GND', a: '2,2' }]);
  console.log('FAIL  short not caught'); process.exitCode = 1;
} catch (e) { console.log('PASS  ' + e.message); }

// Error: floating circuit (source and resistor not tied to ground)
try {
  solveCircuit([
    { type: 'V', a: '1,1', b: '1,5', value: 5 },
    { type: 'R', a: '1,1', b: '1,5', value: 100 },
    { type: 'GND', a: '9,9' },
  ]);
  console.log('FAIL  floating not caught'); process.exitCode = 1;
} catch (e) { console.log('PASS  ' + e.message); }

// Switch: 12 V, closed switch, 1k + 2k -> 4 mA. Open switch -> 0 A.
function switchCircuit(closed) {
  return [
    { type: 'V',    a: '8,6',   b: '8,14', value: 12 },
    { type: 'WIRE', a: '8,6',   b: '12,6' },
    { type: 'SW',   a: '12,6',  b: '18,6', closed },
    { type: 'R',    a: '18,6',  b: '26,6', value: 1000 },
    { type: 'R',    a: '26,6',  b: '26,14', value: 2000 },
    { type: 'WIRE', a: '26,14', b: '8,14' },
    { type: 'GND',  a: '8,14' },
  ];
}
check('switch closed: current (A)', solveCircuit(switchCircuit(true)).currents[3], 0.004);
check('switch open: current (A)', Math.abs(solveCircuit(switchCircuit(false)).currents[3]), 0);

// Wire currents (for the animation). 12 V, 2k and 4k in parallel, joined with wires.
{
  const r = solveCircuit([
    { type: 'V',    a: '0,0',  b: '0,10', value: 12 },
    { type: 'WIRE', a: '0,0',  b: '5,0' },     // carries 6 + 3 = 9 mA to the right
    { type: 'WIRE', a: '5,0',  b: '10,0' },    // carries 3 mA to the right
    { type: 'R',    a: '5,0',  b: '5,10',  value: 2000 },
    { type: 'R',    a: '10,0', b: '10,10', value: 4000 },
    { type: 'WIRE', a: '10,10', b: '5,10' },   // 3 mA to the left
    { type: 'WIRE', a: '5,10', b: '0,10' },    // 9 mA to the left
    { type: 'GND',  a: '0,10' },
  ]);
  check('wire current 0,0 -> 5,0 (A)', r.currents[1], 0.009);
  check('wire current 5,0 -> 10,0 (A)', r.currents[2], 0.003);
  check('wire current 10,10 -> 5,10 (A)', r.currents[5], 0.003);
  check('wire current 5,10 -> 0,10 (A)', r.currents[6], 0.009);
}
// Closed switch carries the loop current too, an open switch carries nothing.
check('closed switch current (A)', solveCircuit(switchCircuit(true)).currents[2], 0.004);
check('open switch current (A)', solveCircuit(switchCircuit(false)).currents[2] || 0, 0);
