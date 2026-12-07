import { binary, hasSum, signedTerms, sum } from '../../lab3/src/ast.js';
import { unparse } from '../../lab2/src/unparse.js';

export function* expand(node) {
  if (node.kind !== 'bin') return;
  const { op, left, right } = node;
  // При діленні розподіляємо чисельник, залишаючи дільник цілим.
  if ((op === '*' || op === '/') && hasSum(left)) {
    yield {
      node: sum(signedTerms(left).map((term) => ({ ...term, node: binary(op, term.node, right) }))),
      rule: op === '/' ? 'Розкриття дужок у чисельнику' : 'Розкриття дужок ліворуч',
      detail: unparse(left),
    };
  }
  if (op === '*' && hasSum(right)) {
    yield {
      node: sum(signedTerms(right).map((term) => ({ ...term, node: binary('*', left, term.node) }))),
      rule: 'Розкриття дужок праворуч',
      detail: unparse(right),
    };
  }
}
