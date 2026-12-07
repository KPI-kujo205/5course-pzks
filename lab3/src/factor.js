import { binary, hasSum, number, signedTerms, sum } from './ast.js';
import { unparse } from '../../lab2/src/unparse.js';

// лаба3-крок4: node — дерево виразу, в якому шукаємо спільну частину. Наприклад, a*b+a*c.
export function factor(node) {
  if (!hasSum(node)) return [];
  const results = [];
  // лаба3-крок4: Розкладаємо суму на доданки зі знаками, а доданки — на множники та дільники.
  const terms = signedTerms(node);
  const products = terms.map((term) => productParts(term.node));
  // лаба3-крок5: Для a*b+a*c група "*a" містить доданки 0 і 1. Дільник a мав би ключ "/a".
  const groups = new Map();
  for (const [termIndex, parts] of products.entries()) {
    const seenInTerm = new Set();
    for (const [partIndex, part] of parts.entries()) {
      const key = (part.inverse ? '/' : '*') + unparse(part.node);
      if (seenInTerm.has(key)) continue;
      seenInTerm.add(key);
      if (!groups.has(key)) groups.set(key, { part, matches: [] });
      groups.get(key).matches.push({ termIndex, partIndex });
    }
  }

  for (const { part, matches } of groups.values()) {
    if (matches.length < 2) continue;
    // лаба3-крок6: Прибираємо одне a з кожного доданка групи. Залишки b і c дають дужку b+c.
    const innerTerms = [];
    const matchedTerms = new Set();
    for (const { termIndex, partIndex } of matches) {
      const remaining = products[termIndex].slice();
      remaining.splice(partIndex, 1);
      innerTerms.push({ node: product(remaining), sign: terms[termIndex].sign });
      matchedTerms.add(termIndex);
    }

    const inner = sum(innerTerms);
    const grouped = part.inverse ? binary('/', inner, part.node) : binary('*', part.node, inner);
    const firstMatch = matches[0].termIndex;
    const output = [];
    for (const [index, term] of terms.entries()) {
      if (index === firstMatch) output.push({ node: grouped, sign: 1 });
      if (!matchedTerms.has(index)) output.push(term);
    }
    results.push({
      node: sum(output),
      rule: part.inverse ? 'Спільний знаменник' : 'Спільний множник',
      detail: unparse(part.node),
    });
  }
  return results;
}

// лаба3-крок4: node — дерево одного доданка. Для a*b/c частини — множники a, b і дільник c.
function productParts(node) {
  if (node.kind === 'bin' && node.op === '*') return [...productParts(node.left), ...productParts(node.right)];
  if (node.kind === 'bin' && node.op === '/') return [...productParts(node.left), { node: node.right, inverse: true }];
  return [{ node, inverse: false }];
}

// лаба3-крок6: parts — частини, що лишилися після винесення. Зі списку [множник b, дільник c] збираємо b/c.
function product(parts) {
  const [first, ...rest] = parts;
  if (!first) return number(1);
  let result = first.inverse ? binary('/', number(1), first.node) : first.node;
  for (const part of rest) {
    const operator = part.inverse ? '/' : '*';
    result = binary(operator, result, part.node);
  }
  return result;
}
