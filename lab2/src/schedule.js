/**
 * @typedef {Object} TreeNode
 * @property {number} id
 * @property {'const' | 'var' | 'op'} kind
 * @property {string} label
 * @property {number} [value] значення числової константи
 * @property {TreeNode[]} children
 * @property {number} level ярус: 0 для листків, інакше 1 + найвищий ярус дітей
 */

/**
 * Будує дерево паралельної форми. Доданки й множники зливаються попарно, найраніші першими (як у алгоритмі Гаффмена),
 * тому висота мінімальна, а ярус кожної операції — найраніший із можливих, тобто ширина максимальна.
 * @param {import('./form.js').Form} form Нормалізований вираз. Наприклад, сума двох добутків a*b і c*d.
 * @returns {TreeNode}
 */
export function schedule(form) {
  let nextId = 0;
  return build(form);

  function build(node) {
    switch (node.kind) {
      case 'const':
        return leaf({ kind: 'const', label: String(node.value), value: node.value });
      case 'var':
        return leaf({ kind: 'var', label: node.name });
      case 'op':
        return opNode({ label: node.name, children: node.args.map(build) });
      case 'sum':
        return mergeAll({ items: node.terms.map(({ sign, node: inner }) => ({ tree: build(inner), flipped: sign < 0 })), rules: sumRules() });
      default:
        return mergeAll({ items: node.factors.map(({ inverse, node: inner }) => ({ tree: build(inner), flipped: inverse })), rules: productRules() });
    }
  }

  function sumRules() {
    return {
      same: '+',
      differ: '-',
      finish: (tree) => opNode({ label: 'neg', children: [tree] }),
    };
  }

  function productRules() {
    return {
      same: '*',
      differ: '/',
      finish: (tree) => opNode({ label: '/', children: [leaf({ kind: 'const', label: '1', value: 1 }), tree] }),
    };
  }

  function leaf({ kind, label, value }) {
    return { id: nextId++, kind, label, value, children: [], level: 0 };
  }

  // label — знак операції, children — дерева операндів. Для + над двома добутками ярусу 1 отримаємо ярус 2.
  function opNode({ label, children }) {
    const level = 1 + Math.max(0, ...children.map((child) => child.level));
    return { id: nextId++, kind: 'op', label, children, level };
  }

  function mergeAll({ items, rules }) {
    // items — піддерева в черзі, rules — дозволені злиття. З ярусів [0, 0, 1] спершу беремо обидва 0.
    const queue = [...items].sort((a, b) => a.tree.level - b.tree.level);
    while (queue.length > 1) insertByLevel({ queue, item: mergePair({ first: queue.shift(), second: queue.shift(), rules }) });
    const [last] = queue;
    return last.flipped ? rules.finish(last.tree) : last.tree;
  }

  // first і second — два вибрані піддерева. Для +a і -b правила суми дають a-b.
  function mergePair({ first, second, rules }) {
    if (first.flipped === second.flipped) {
      return { tree: opNode({ label: rules.same, children: [first.tree, second.tree] }), flipped: first.flipped };
    }
    const [straight, flipped] = first.flipped ? [second, first] : [first, second];
    return { tree: opNode({ label: rules.differ, children: [straight.tree, flipped.tree] }), flipped: false };
  }
}

// queue вже впорядкована за ярусами. item ярусу 1 вставляємо між ярусами 0 і 2.
function insertByLevel({ queue, item }) {
  let position = queue.length;
  while (position > 0 && queue[position - 1].tree.level > item.tree.level) position--;
  queue.splice(position, 0, item);
}
