import { binary, hasSum, signedTerms, sum } from '../../lab3/src/ast.js';
import { unparse } from '../../lab2/src/unparse.js';

export function expand(node) {
  if (node.kind !== 'bin') return [];
  const results = [];
  const { op, left, right } = node;
  // При діленні розподіляємо чисельник, залишаючи дільник цілим.
  if ((op === '*' || op === '/') && hasSum(left)) {
    results.push({
      node: sum(signedTerms(left).map((term) => ({ ...term, node: binary(op, term.node, right) }))),
      rule: op === '/' ? 'Розкриття дужок у чисельнику' : 'Розкриття дужок ліворуч',
      detail: unparse(left),
    });
  }
  if (op === '*' && hasSum(right)) {
    results.push({
      node: sum(signedTerms(right).map((term) => ({ ...term, node: binary('*', left, term.node) }))),
      rule: 'Розкриття дужок праворуч',
      detail: unparse(right),
    });
  }
  return results;
}
