export const binary = (op, left, right) => ({ kind: 'bin', op, left, right });
export const number = (value) => ({ kind: 'num', value });

export function children(node) {
  if (node.kind === 'bin') return [node.left, node.right];
  if (node.kind === 'neg') return [node.arg];
  if (node.kind === 'call') return node.args;
  return [];
}

export function withChild(node, index, replacement) {
  if (node.kind === 'bin') return { ...node, [index === 0 ? 'left' : 'right']: replacement };
  if (node.kind === 'neg') return { ...node, arg: replacement };
  return { ...node, args: node.args.map((arg, position) => position === index ? replacement : arg) };
}

export function signedTerms(node, sign = 1) {
  if (node.kind === 'neg') return signedTerms(node.arg, -sign);
  if (node.kind === 'bin' && (node.op === '+' || node.op === '-')) {
    return [...signedTerms(node.left, sign), ...signedTerms(node.right, node.op === '-' ? -sign : sign)];
  }
  return [{ node, sign }];
}

export function sum(terms) {
  const [first, ...rest] = terms;
  const start = first.sign > 0 ? first.node : { kind: 'neg', arg: first.node };
  return rest.reduce((left, term) => binary(term.sign > 0 ? '+' : '-', left, term.node), start);
}

export function hasSum(node) {
  if (node.kind === 'neg') return hasSum(node.arg);
  return node.kind === 'bin' && (node.op === '+' || node.op === '-');
}
