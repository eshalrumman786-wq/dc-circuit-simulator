// solver.js - nodal analysis for DC circuits (Modified Nodal Analysis).
//
// Input: an array of parts. Each part is one of:
//   { type: 'WIRE', a: 'x,y', b: 'x,y' }
//   { type: 'R',    a: 'x,y', b: 'x,y', value: ohms }
//   { type: 'V',    a: 'x,y', b: 'x,y', value: volts }   (a = + terminal, b = - terminal)
//   { type: 'GND',  a: 'x,y' }
//   { type: 'SW',   a: 'x,y', b: 'x,y', closed: true/false }
//
// Output: node voltages and the current through every resistor and source.
//
// Idea in 4 steps:
//   1. Points joined by wires are the SAME electrical node (union-find).
//   2. The ground node is 0 V. Every other node gets an unknown voltage.
//   3. Each resistor adds conductance g = 1/R to the matrix G (KCL at each node).
//      Each voltage source adds one extra unknown (its current) and one extra
//      equation:  V(+) - V(-) = Vs.
//   4. Solve  A x = z  with Gaussian elimination.

function solveCircuit(parts) {
  // ---- Switches: a closed switch is just a wire, an open switch is not there at all ----
  parts = parts.map(p =>
    p.type === 'SW'
      ? (p.closed !== false ? { type: 'WIRE', a: p.a, b: p.b } : { type: 'OPEN' })
      : p
  );

  // ---- Step 1: group points into nodes with union-find ----
  const parent = {};
  function find(k) {
    if (!(k in parent)) parent[k] = k;
    while (parent[k] !== k) {
      parent[k] = parent[parent[k]];
      k = parent[k];
    }
    return k;
  }
  function union(a, b) {
    parent[find(a)] = find(b);
  }

  const grounds = parts.filter(p => p.type === 'GND');
  if (grounds.length === 0) {
    throw new Error('Missing ground: place a ground symbol so the circuit has a 0 V reference.');
  }

  for (const p of parts) {
    if (p.type === 'OPEN') continue;
    find(p.a);
    if (p.b) find(p.b);
    if (p.type === 'WIRE') union(p.a, p.b);
  }
  for (let i = 1; i < grounds.length; i++) union(grounds[0].a, grounds[i].a); // all grounds are one node

  // ---- Step 2: number the nodes (ground = 0) ----
  const nodeId = {};
  nodeId[find(grounds[0].a)] = 0;
  let nodeCount = 1;
  const nodePoint = { 0: grounds[0].a }; // one point per node, used for drawing labels
  for (const key of Object.keys(parent)) {
    const root = find(key);
    if (!(root in nodeId)) {
      nodeId[root] = nodeCount;
      nodePoint[nodeCount] = key;
      nodeCount++;
    }
  }
  const nodeOf = key => nodeId[find(key)];

  const resistors = parts.filter(p => p.type === 'R');
  const sources = parts.filter(p => p.type === 'V');
  if (sources.length === 0) {
    throw new Error('No voltage source in the circuit.');
  }

  for (const r of resistors) {
    if (!(r.value > 0)) throw new Error('Resistor values must be greater than 0 ohms.');
  }
  for (const s of sources) {
    if (nodeOf(s.a) === nodeOf(s.b)) {
      throw new Error('Shorted source: both terminals of the voltage source are connected to the same node.');
    }
  }

  // ---- Step 3: build the matrix  A x = z ----
  // Unknowns: voltages of nodes 1..n-1, then one current per voltage source.
  const nv = nodeCount - 1;
  const size = nv + sources.length;
  const A = Array.from({ length: size }, () => new Array(size).fill(0));
  const z = new Array(size).fill(0);
  const row = node => node - 1; // node k (k>=1) -> row k-1; ground has no row

  for (const r of resistors) {
    const g = 1 / r.value;
    const a = nodeOf(r.a);
    const b = nodeOf(r.b);
    if (a !== 0) A[row(a)][row(a)] += g;
    if (b !== 0) A[row(b)][row(b)] += g;
    if (a !== 0 && b !== 0) {
      A[row(a)][row(b)] -= g;
      A[row(b)][row(a)] -= g;
    }
  }

  sources.forEach((s, j) => {
    const a = nodeOf(s.a); // + terminal
    const b = nodeOf(s.b); // - terminal
    const col = nv + j;    // unknown: current flowing from a, through the source, to b
    if (a !== 0) { A[row(a)][col] += 1; A[col][row(a)] += 1; }
    if (b !== 0) { A[row(b)][col] -= 1; A[col][row(b)] -= 1; }
    z[col] = s.value;      // V(a) - V(b) = Vs
  });

  // ---- Step 4: solve with Gaussian elimination (partial pivoting) ----
  const x = gaussSolve(A, z);

  const voltages = [0];
  for (let k = 1; k < nodeCount; k++) voltages.push(x[k - 1]);

  // ---- Branch currents ----
  const currents = []; // parallel to `parts`; current flows a -> b through the part
  for (const p of parts) {
    if (p.type === 'R') {
      currents.push((voltages[nodeOf(p.a)] - voltages[nodeOf(p.b)]) / p.value);
    } else if (p.type === 'V') {
      // x holds current entering + terminal; the source SUPPLIES the opposite sign.
      currents.push(-x[nv + sources.indexOf(p)]);
    } else {
      currents.push(null);
    }
  }

  return { voltages, currents, nodeOf, nodePoint, nodeCount };
}

function gaussSolve(A, z) {
  const n = z.length;
  const M = A.map((row, i) => [...row, z[i]]); // augmented matrix
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-12) {
      throw new Error(
        'Cannot solve: the circuit has a floating node (not connected to ground), ' +
        'a shorted source, or a loop made only of voltage sources.'
      );
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

if (typeof module !== 'undefined') module.exports = { solveCircuit };
