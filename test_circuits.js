// Run with:  node test_circuits.js
// Ten circuits. The "want" numbers were worked out BY HAND (see HAND_CALCULATIONS.md),
// not copied from the solver. Node names are just labels like 'top' or 'mid'.

const { solveCircuit } = require('./solver.js');

const R = (name, a, b, value) => ({ type: 'R', name, a, b, value });
const V = (name, a, b, value) => ({ type: 'V', name, a, b, value }); // a = + terminal
const W = (a, b) => ({ type: 'WIRE', a, b });
const G = a => ({ type: 'GND', a });

let failures = 0;
function close(got, want) {
  return Math.abs(got - want) <= 1e-9 + 1e-6 * Math.abs(want);
}

function run(title, parts, wantVolts, wantAmps) {
  console.log('\n' + title);
  const res = solveCircuit(parts);
  for (const [node, want] of Object.entries(wantVolts)) {
    const got = res.voltages[res.nodeOf(node)];
    const ok = close(got, want);
    if (!ok) failures++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  V(${node}) = ${got.toFixed(6)} V   (hand: ${want.toFixed(6)})`);
  }
  for (const [name, want] of Object.entries(wantAmps)) {
    const i = parts.findIndex(p => p.name === name);
    const got = res.currents[i];
    const ok = close(got, want);
    if (!ok) failures++;
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  I(${name}) = ${(got * 1000).toFixed(6)} mA  (hand: ${(want * 1000).toFixed(6)})`);
  }
}

// 1. Two resistors in series
run('1. Series: 12 V, 1k + 1k', [
  V('Vs', 'top', 'gnd', 12), R('R1', 'top', 'mid', 1000), R('R2', 'mid', 'gnd', 1000), G('gnd'),
], { top: 12, mid: 6 }, { R1: 0.006, R2: 0.006, Vs: 0.006 });

// 2. Three resistors in series
run('2. Series: 9 V, 1k + 2k + 3k', [
  V('Vs', 'top', 'gnd', 9), R('R1', 'top', 'a', 1000), R('R2', 'a', 'b', 2000), R('R3', 'b', 'gnd', 3000), G('gnd'),
], { a: 7.5, b: 4.5 }, { R1: 0.0015, R2: 0.0015, R3: 0.0015 });

// 3. Two resistors in parallel
run('3. Parallel: 12 V across 2k and 4k', [
  V('Vs', 'top', 'gnd', 12), R('R1', 'top', 'gnd', 2000), R('R2', 'top', 'gnd', 4000), G('gnd'),
], { top: 12 }, { R1: 0.006, R2: 0.003, Vs: 0.009 });

// 4. Voltage divider
run('4. Divider: 10 V, 3k over 7k', [
  V('Vs', 'top', 'gnd', 10), R('R1', 'top', 'mid', 3000), R('R2', 'mid', 'gnd', 7000), G('gnd'),
], { mid: 7 }, { R1: 0.001, R2: 0.001 });

// 5. Series + parallel (2k || 2k = 1k, in series with 1k)
run('5. Series-parallel: 12 V, 1k then (2k || 2k)', [
  V('Vs', 'top', 'gnd', 12), R('R1', 'top', 'mid', 1000),
  R('R2', 'mid', 'gnd', 2000), R('R3', 'mid', 'gnd', 2000), G('gnd'),
], { mid: 6 }, { R1: 0.006, R2: 0.003, R3: 0.003 });

// 6. Mixed: 2k then (3k || 6k = 2k)
run('6. Mixed: 20 V, 2k then (3k || 6k)', [
  V('Vs', 'top', 'gnd', 20), R('R1', 'top', 'mid', 2000),
  R('R2', 'mid', 'gnd', 3000), R('R3', 'mid', 'gnd', 6000), G('gnd'),
], { mid: 10 }, { R1: 0.005, R2: 10 / 3000, R3: 10 / 6000 });

// 7. Balanced Wheatstone bridge: no current through the bridge resistor
run('7. Balanced bridge: 10 V, 1k/2k and 2k/4k, bridge 1k', [
  V('Vs', 'top', 'gnd', 10),
  R('R1', 'top', 'A', 1000), R('R2', 'A', 'gnd', 2000),
  R('R3', 'top', 'B', 2000), R('R4', 'B', 'gnd', 4000),
  R('R5', 'A', 'B', 1000), G('gnd'),
], { A: 20 / 3, B: 20 / 3 }, { R5: 0, R1: 10 / 3000, R3: 10 / 6000 });

// 8. Unbalanced bridge
run('8. Unbalanced bridge: 12 V, 1k/1k and 1k/3k, bridge 1k', [
  V('Vs', 'top', 'gnd', 12),
  R('R1', 'top', 'A', 1000), R('R2', 'A', 'gnd', 1000),
  R('R3', 'top', 'B', 1000), R('R4', 'B', 'gnd', 3000),
  R('R5', 'A', 'B', 1000), G('gnd'),
], { A: 20 / 3, B: 8 }, { R1: 16 / 3000, R2: 20 / 3000, R3: 0.004, R4: 8 / 3000, R5: -4 / 3000, Vs: 28 / 3000 });

// 9. Two voltage sources
run('9. Two sources: 10 V and 4 V with 2k and 3k between them', [
  V('V1', 'top', 'gnd', 10), R('R1', 'top', 'mid', 2000), R('R2', 'mid', 'right', 3000),
  V('V2', 'right', 'gnd', 4), G('gnd'),
], { mid: 7.6 }, { R1: 0.0012, V1: 0.0012, V2: -0.0012 });

// 10. Ground in the middle (+12 V and -12 V rails), uses a wire
run('10. Split supply: +12 V and -12 V around ground', [
  V('V1', 'p', 'g1', 12), W('g1', 'g2'), V('V2', 'g2', 'n', 12),
  R('R1', 'p', 'mid', 1000), R('R2', 'mid', 'n', 3000), G('g1'),
], { p: 12, mid: 6, n: -12 }, { R1: 0.006, R2: 0.006, V1: 0.006, V2: 0.006 });

console.log(failures === 0 ? '\nALL 10 CIRCUITS MATCH THE HAND CALCULATIONS' : `\n${failures} CHECK(S) FAILED`);
process.exitCode = failures ? 1 : 0;
