import { T } from '../../lab1/src/lexer.js';

/**
 * @typedef {{kind: 'num', value: number}
 *   | {kind: 'var', name: string}
 *   | {kind: 'neg', arg: Ast}
 *   | {kind: 'bin', op: string, left: Ast, right: Ast}
 *   | {kind: 'call', name: string, args: Ast[]}} Ast
 */

/**
 * Будує дерево розбору з токенів, які пройшли аналіз Лаб 1. Індексація `A[i]` стає викликом `[]`.
 * @param {import('../../lab1/src/lexer.js').Token[]} tokens Наприклад, токени a, +, b, *, c стають деревом a+(b*c).
 * @returns {Ast}
 */
export function parse(tokens) {
  // Усі функції читають той самий масив. index указує на наступний непрочитаний токен.
  let index = 0;
  return parseSum();

  function current() {
    return tokens[index];
  }

  // Повертаємо поточний токен і переходимо до наступного. У a+b після a бачимо +.
  function advance() {
    return tokens[index++];
  }

  // value — очікуваний текст токена. Наприклад, matches(')') перевіряє дужку, не забираючи її.
  function matches(value) {
    return current()?.value === value;
  }

  // У a+b*c читаємо a і цілий добуток b*c. Знак + між ними обробляємо тут.
  function parseSum() {
    return parseChain({ operators: ['+', '-'], parseOperand: parseProduct });
  }

  // У a*b/c+d читаємо (a*b)/c і залишаємо + для parseSum.
  function parseProduct() {
    return parseChain({ operators: ['*', '/'], parseOperand: parseUnary });
  }

  // operators — знаки цього рівня. parseOperand — функція, що читає одну частину.
  // Наприклад, для ['+', '-'] передаємо parseProduct. У a-b-c змінна left стає a → a-b → (a-b)-c.
  function parseChain({ operators, parseOperand }) {
    let left = parseOperand();
    while (operators.includes(current()?.value)) {
      const op = advance().value;
      left = { kind: 'bin', op, left, right: parseOperand() };
    }
    return left;
  }

  // Мінус перед операндом створює вузол neg. Наприклад, -a має один аргумент a.
  function parseUnary() {
    if (matches('-')) {
      advance();
      return { kind: 'neg', arg: parseUnary() };
    }
    if (matches('+')) {
      advance();
      return parseUnary();
    }
    return parsePower();
  }

  // Правий операнд може містити ще один степінь: a^b^c читаємо як a^(b^c).
  function parsePower() {
    const base = parsePostfix();
    if (!matches('^')) return base;
    advance();
    return { kind: 'bin', op: '^', left: base, right: parseUnary() };
  }

  // Для a[i] спочатку читаємо a, потім індекс i. Обидва стають аргументами вузла [].
  function parsePostfix() {
    let node = parsePrimary();
    while (matches('[')) {
      advance();
      node = { kind: 'call', name: '[]', args: [node, ...parseArguments(']')] };
    }
    return node;
  }

  function parsePrimary() {
    const token = advance();
    switch (token.type) {
      case T.NUMBER:
        return { kind: 'num', value: numberValue(token.value) };
      case T.IDENT:
        return { kind: 'var', name: token.value };
      case T.FUNCTION:
        advance();
        return { kind: 'call', name: token.value, args: parseArguments(')') };
      default:
        return parseGroup(token);
    }
  }

  // opening — токен "(" або "[". Для (a+b)*c спочатку збираємо дерево a+b усередині дужок.
  function parseGroup(opening) {
    const closing = opening.value === '(' ? ')' : ']';
    const inner = parseSum();
    if (!matches(closing)) throw new Error(`Очікувалась '${closing}'`);
    advance();
    return inner;
  }

  // closing — символ кінця списку. Для f(a+b,c) це ")", а аргументи — дерева a+b і c.
  function parseArguments(closing) {
    if (matches(closing)) {
      advance();
      return [];
    }
    const args = [parseSum()];
    while (matches(',')) {
      advance();
      args.push(parseSum());
    }
    advance();
    return args;
  }
}

/** @param {string} text Текст числового токена. Наприклад, "0b101" або "101b" перетворюються на 5. */
function numberValue(text) {
  if (/^0[xX]/.test(text)) return parseInt(text.slice(2), 16);
  if (/^0[bB]/.test(text)) return parseInt(text.slice(2), 2);
  if (/[hH]$/.test(text)) return parseInt(text.slice(0, -1), 16);
  if (/^[01]+[bB]$/.test(text)) return parseInt(text.slice(0, -1), 2);
  return Number(text);
}
