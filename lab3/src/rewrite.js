import { analyze } from '../../lab1/src/fsm.js';
import { parse } from '../../lab2/src/parse.js';
import { unparse } from '../../lab2/src/unparse.js';
import { findZeroDivisions } from '../../lab2/src/zero.js';
import { normalize } from '../../lab2/src/normalize.js';
import { plainBuilders } from '../../lab2/src/plain.js';
import { schedule } from '../../lab2/src/schedule.js';
import { measure } from '../../lab2/src/tree.js';
import { children, withChild } from './ast.js';
import { factor } from './factor.js';
import { expand } from '../../lab4/src/expand.js';

export function rewrite({ source, mode, limit = 128, maxNodes = 512 }) {
  const rule = { factor, expand }[mode];
  if (rule !== factor && rule !== expand) throw new Error('Невідомий вид перетворення');
  const { tokens, errors } = analyze(source);
  if (errors.length) return { status: 'syntax-errors', errors };
  const ast = parse(tokens);
  const divisions = findZeroDivisions(ast);
  if (divisions.length) return { status: 'division-by-zero', divisions };

  const restrictions = [...new Set(divisors(ast).map(unparse))];
  const variants = [variant(ast, null, null, null)];
  const seen = new Set([variants[0].expression]);
  let truncated = false;
  // Нові форми додаються в кінець черги. Кожне ребро — одне застосування правила.
  for (let parent = 0; parent < variants.length; parent++) {
    for (const next of steps(variants[parent].ast, rule)) {
      const expression = unparse(next.node);
      if (seen.has(expression)) continue;
      seen.add(expression);
      if (size(next.node) > maxNodes || variants.length >= limit) {
        truncated = true;
        if (variants.length >= limit) return { status: 'ok', variants, restrictions, truncated };
        continue;
      }
      variants.push(variant(next.node, parent, next.rule, next.detail));
    }
  }
  return { status: 'ok', variants, restrictions, truncated };
}

function variant(ast, parent, rule, detail) {
  const tree = schedule(normalize(ast, plainBuilders));
  return { ast, expression: unparse(ast), parent, rule, detail, tree, ...measure(tree) };
}

function* steps(node, rule) {
  yield* rule(node);
  const branches = children(node);
  for (let index = 0; index < branches.length; index++) {
    for (const next of steps(branches[index], rule)) {
      yield { ...next, node: withChild(node, index, next.node) };
    }
  }
}

function size(node) {
  return 1 + children(node).reduce((total, child) => total + size(child), 0);
}

function divisors(node) {
  const nested = children(node).flatMap(divisors);
  return node.kind === 'bin' && node.op === '/' ? [node.right, ...nested] : nested;
}
