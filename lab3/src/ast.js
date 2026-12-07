// лаба3-крок6: op — знак, left і right — дерева операндів. Наприклад, "/", дерево a, дерево b дають a/b.
export const binary = (op, left, right) => ({ kind: 'bin', op, left, right });
// лаба3-крок6: value — число. Наприклад, 1 стає вузлом { kind: 'num', value: 1 }.
export const number = (value) => ({ kind: 'num', value });

// лаба3-крок7: node — дерево, чиї безпосередні діти потрібні. У a*(b+c) це a і b+c.
export function children(node) {
  if (node.kind === 'bin') return [node.left, node.right];
  if (node.kind === 'neg') return [node.arg];
  if (node.kind === 'call') return node.args;
  return [];
}

// лаба3-крок7: node — дерево, в якому міняємо дитину. index — її позиція, replacement — нове піддерево.
// лаба3-крок7: Для дерева a*(b+c) заміна дитини 1 на дерево d дає a*d.
export function withChild(node, index, replacement) {
  if (node.kind === 'bin') {
    if (index === 0) return { ...node, left: replacement };
    return { ...node, right: replacement };
  }
  if (node.kind === 'neg') return { ...node, arg: replacement };
  const args = node.args.slice();
  args[index] = replacement;
  return { ...node, args };
}

// лаба3-крок4: node — вираз для розбору на доданки. sign — зовнішній знак: для b-c зі знаком -1 вийде -b, +c.
export function signedTerms(node, sign = 1) {
  if (node.kind === 'neg') return signedTerms(node.arg, -sign);
  if (node.kind === 'bin' && (node.op === '+' || node.op === '-')) {
    const leftTerms = signedTerms(node.left, sign);
    const rightSign = node.op === '-' ? -sign : sign;
    return leftTerms.concat(signedTerms(node.right, rightSign));
  }
  return [{ node, sign }];
}

// лаба3-крок6: terms — список дерев доданків зі знаками. З [+b, -2] збираємо дерево b-2.
export function sum(terms) {
  const [first, ...rest] = terms;
  let result = first.sign > 0 ? first.node : { kind: 'neg', arg: first.node };
  for (const term of rest) {
    const operator = term.sign > 0 ? '+' : '-';
    result = binary(operator, result, term.node);
  }
  return result;
}

// лаба3-крок4: node — вираз для перевірки. Для a-b повертаємо true, для a*b — false.
export function hasSum(node) {
  if (node.kind === 'neg') return hasSum(node.arg);
  return node.kind === 'bin' && (node.op === '+' || node.op === '-');
}
