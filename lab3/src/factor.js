import { binary, hasSum, number, signedTerms, sum } from './ast.js';
import { unparse } from '../../lab2/src/unparse.js';

export function* factor(node) {
  if (!hasSum(node)) return;
  const terms = signedTerms(node);
  const products = terms.map((term) => productParts(term.node));
  // Однакові множники в чисельнику й знаменнику належать до різних груп.
  const groups = new Map();
  products.forEach((parts, index) => {
    for (const part of parts) {
      const key = (part.inverse ? '/' : '*') + unparse(part.node);
      if (!groups.has(key)) groups.set(key, { part, positions: new Map() });
      const { positions } = groups.get(key);
      if (!positions.has(index)) positions.set(index, part);
    }
  });

  for (const { part, positions } of groups.values()) {
    if (positions.size < 2) continue;
    // Вилучаємо один спільний множник з кожного доданка, зберігаючи його знак.
    const inner = sum([...positions].map(([index, match]) => ({
      ...terms[index],
      node: product(products[index].filter((item) => item !== match)),
    })));
    const grouped = part.inverse ? binary('/', inner, part.node) : binary('*', part.node, inner);
    const first = positions.keys().next().value;
    const output = terms.flatMap((term, index) => {
      if (index === first) return [{ node: grouped, sign: 1 }];
      return positions.has(index) ? [] : [term];
    });
    yield { node: sum(output), rule: part.inverse ? 'Спільний знаменник' : 'Спільний множник', detail: unparse(part.node) };
  }
}

function productParts(node) {
  if (node.kind === 'bin' && node.op === '*') return [...productParts(node.left), ...productParts(node.right)];
  if (node.kind === 'bin' && node.op === '/') return [...productParts(node.left), { node: node.right, inverse: true }];
  return [{ node, inverse: false }];
}

function product(parts) {
  const [first, ...rest] = parts;
  if (!first) return number(1);
  const start = first.inverse ? binary('/', number(1), first.node) : first.node;
  return rest.reduce((left, part) => binary(part.inverse ? '/' : '*', left, part.node), start);
}
