import { analyze } from '../../lab1/src/fsm.js';
import { parse } from '../../lab2/src/parse.js';
import { unparse } from '../../lab2/src/unparse.js';
import { findZeroDivisions } from '../../lab2/src/zero.js';
import { normalize } from '../../lab2/src/normalize.js';
import { plainBuilders as buildersWithoutSimplification } from '../../lab2/src/plain.js';
import { schedule } from '../../lab2/src/schedule.js';
import { measure } from '../../lab2/src/tree.js';
import { children, withChild } from './ast.js';
import { factor } from './factor.js';
import { expand } from '../../lab4/src/expand.js';

// лаба3-крок1: source — текст, наприклад "a*b+a*c". mode: "factor" — винести за дужки, "expand" — розкрити.
// лаба3-крок7: limit — максимум форм разом із №0. maxNodes — максимум вузлів у дереві нової форми.
export function rewrite({ source, mode, limit = 128, maxNodes = 512 }) {
  if (mode !== 'factor' && mode !== 'expand') throw new Error('Невідомий вид перетворення');

  // лаба3-крок1: Для a/b Лаба 1 повертає токени [a, /, b] і список помилок.
  const { tokens, errors } = analyze(source);
  if (errors.length) return { status: 'syntax-errors', errors };

  // лаба3-крок2: Парсер будує дерево, наприклад для a/b корінь — '/', діти — a і b.
  const ast = parse(tokens);
  const divisions = findZeroDivisions(ast);
  if (divisions.length) return { status: 'division-by-zero', divisions };

  // лаба3-крок3: Для a/b+c/b запам'ятовуємо умову b ≠ 0.
  const restrictions = findRestrictions(ast);

  const variants = [variant(ast, null, null, null)];
  const seen = new Set([variants[0].expression]);
  let truncated = false;

  // лаба3-крок7: Для кожної форми шукаємо варіанти за один крок і додаємо їх у кінець списку.
  for (let parent = 0; parent < variants.length; parent++) {
    const nextSteps = steps(variants[parent].ast, mode);
    for (const next of nextSteps) {
      const expression = unparse(next.node);
      if (seen.has(expression)) continue;
      seen.add(expression);
      if (variants.length >= limit) {
        return { status: 'ok', variants, restrictions, truncated: true };
      }
      if (countNodes(next.node) > maxNodes) {
        truncated = true;
        continue;
      }
      variants.push(variant(next.node, parent, next.rule, next.detail));
    }
  }
  return { status: 'ok', variants, restrictions, truncated };
}

// лаба3-крок8: ast — дерево нової форми, наприклад a*(b+c).
// лаба3-крок8: parent — номер форми, з якої її отримали. 0 означає №0, null — попередньої форми немає.
// лаба3-крок8: rule — текст у журналі, наприклад "Спільний множник". detail — що саме винесли, наприклад "a".
function variant(ast, parent, rule, detail) {
  // лаба3-крок8: Збираємо списки для планувальника. Для a*(b+c) множники — a і сума [b, c].
  const normalized = normalize(ast, buildersWithoutSimplification);

  // лаба3-крок8: Будуємо дерево з ярусами. Спочатку рахуємо b+c, потім множимо на a.
  const tree = schedule(normalized);

  // лаба3-крок8: Повертаємо текст виразу, дерево, походження форми та метрики дерева.
  return { ast, expression: unparse(ast), parent, rule, detail, tree, ...measure(tree) };
}

// лаба3-крок7: node — вираз або його частина. Для node = a*b+a*c і mode = "factor" знайдемо a*(b+c).
function steps(node, mode) {
  let results;
  if (mode === 'factor') {
    results = factor(node);
  } else {
    results = Array.from(expand(node));
  }
  const branches = children(node);

  for (let index = 0; index < branches.length; index++) {
    const childSteps = steps(branches[index], mode);
    for (const childStep of childSteps) {
      // лаба3-крок7: Якщо змінили лише a/b-c/b, підставляємо нову частину назад у повний вираз.
      const wholeExpression = withChild(node, index, childStep.node);
      results.push({ node: wholeExpression, rule: childStep.rule, detail: childStep.detail });
    }
  }

  return results;
}

// лаба3-крок7: node — корінь дерева, яке рахуємо. У a+b три вузли: +, a і b.
function countNodes(node) {
  let total = 1;
  for (const child of children(node)) total += countNodes(child);
  return total;
}

// лаба3-крок3: node — дерево початкового виразу. Для a/b+c/b повертаємо ["b"].
function findRestrictions(node) {
  const restrictions = new Set();
  const stack = [node];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current.kind === 'bin' && current.op === '/') {
      restrictions.add(unparse(current.right));
    }

    const branches = children(current);
    for (let index = branches.length - 1; index >= 0; index--) {
      stack.push(branches[index]);
    }
  }

  return Array.from(restrictions);
}
