// team03 entry safe: v2 with the node budget cut to 20M per direction.
// Per cube, search both the cube and its inverse with the kit two-phase 1.0.0
// solver (MIT, LICENSE/NOTICE kept). Solving the inverse cube gives a move
// sequence Y with inverse(Y) solving the original cube, because Y is the cube
// itself as a group element; the inverse search explores a different order, so
// it sometimes finds a shorter solution than the forward search. Each search
// is (1) first:true, which guarantees a <=22-move solution, then (2) a
// node-budgeted run that keeps searching for shorter ones; if a budgeted run
// finds nothing, fall back to the first:true result. The final answer is the
// shortest verified solution among forward and inverted-reverse candidates.
// Search counts nodes, never the clock, so two executions stay byte-for-byte
// identical. Budget: 20M nodes per cube per direction (forward long + reverse
// long), target total about 19 seconds on this machine.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const NODES = 20_000_000;

/** The inverse cube state: permutation inverted, corner twist negated, edge flip kept. */
function inverseCube(c) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    const j = c.cp[i];
    cp[j] = i;
    co[j] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const j = c.ep[i];
    ep[j] = i;
    eo[j] = c.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** Invert a move list: reverse the order, invert each quarter turn (half turns stay). */
function invertMoves(moves) {
  return moves.slice().reverse().map((m) => {
    const face = (m / 3) | 0;
    const p = m % 3;
    return face * 3 + (p === 0 ? 2 : p === 2 ? 0 : 1);
  });
}

function solves(cube, moves) {
  const c = cube.clone();
  c.apply(moves);
  return c.isSolved();
}

function shorter(a, b) {
  if (a && (!b || a.length < b.length)) return a;
  return b;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  const fwdFirst = solve(cube, { maxLength: 22, first: true });
  const fwdLong = solve(cube, { maxLength: 22, nodes: NODES });
  let best = shorter(fwdLong.moves, fwdFirst.moves);

  const inv = inverseCube(cube);
  const revFirst = solve(inv, { maxLength: 22, first: true });
  const revLong = solve(inv, { maxLength: 22, nodes: NODES });
  const revBest = shorter(revLong.moves, revFirst.moves);
  if (revBest) {
    const cand = invertMoves(revBest);
    if (solves(cube, cand)) best = shorter(cand, best);
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
