import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { parallelize } from '../../lab2/src/parallelize.js';
import { expressionOf } from '../../lab2/src/tree.js';
import { simulate } from '../src/simulate.js';

function run(source) {
  const { tree } = parallelize({ source, simplify: false });
  return simulate({ tree, durations: { '+': 1, '*': 3, '/': 4, other: 4 }, hop: 1 });
}

test('counts transfer time before adding two products on different processors', () => {
  const { events, sequentialTime, parallelTime, speedup, efficiency } = run('a*b+c*d');
  deepEqual(events.map(({ kind, start, end }) => [kind, start, end]), [
    ['operation', 0, 3],
    ['operation', 0, 3],
    ['transfer', 3, 4],
    ['operation', 4, 5],
  ]);
  equal(sequentialTime, 7);
  equal(parallelTime, 5);
  equal(speedup, 7 / 5);
  equal(efficiency, (7 / 5) / 3);
});

test('routes a result through the center and keeps the same link busy for one transfer at a time', () => {
  const { events } = run('a/b+c*d+e*f+g*h');
  const transfers = events.filter(({ kind }) => kind === 'transfer');
  const relayed = transfers.filter(({ node }) => expressionOf(node) === 'e * f');
  deepEqual(relayed.map(({ from, to, start, end }) => [from, to, start, end]), [
    [2, 0, 3, 4],
    [0, 1, 4, 5],
  ]);
  const centerToSecond = transfers.filter(({ from, to }) => from === 0 && to === 1);
  deepEqual(centerToSecond.map(({ start, end }) => [start, end]), [[4, 5], [5, 6]]);
});

test('a leaf takes no time and has no speedup or efficiency', () => {
  deepEqual(run('a'), { events: [], sequentialTime: 0, parallelTime: 0, speedup: null, efficiency: null });
});
