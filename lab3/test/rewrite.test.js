import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from '../../lab1/src/fsm.js';
import { parse } from '../../lab2/src/parse.js';
import { evaluate } from '../../lab2/src/tree.js';
import { rewrite } from '../src/rewrite.js';
import { SAMPLES } from '../src/samples.js';

const operators = {
  '+': (left, right) => left + right,
  '-': (left, right) => left - right,
  '*': (left, right) => left * right,
  '/': (left, right) => left / right,
  '^': (left, right) => left ** right,
};

function value(node, values) {
  if (node.kind === 'num') return node.value;
  if (node.kind === 'var') return values[node.name];
  if (node.kind === 'neg') return -value(node.arg, values);
  if (node.kind === 'call') return Math[node.name](...node.args.map((arg) => value(arg, values)));
  return operators[node.op](value(node.left, values), value(node.right, values));
}

for (const [mode, samples] of Object.entries(SAMPLES)) {
  for (const [name, source] of Object.entries(samples)) {
    test(`${name}: distinct, equivalent, parseable forms with valid parent steps`, () => {
      const { status, variants } = rewrite({ source, mode });
      assert.equal(status, 'ok');
      assert.ok(variants.length > 1);
      assert.equal(new Set(variants.map(({ expression }) => expression)).size, variants.length);
      for (const [index, variant] of variants.entries()) {
        const { tokens, errors } = analyze(variant.expression);
        assert.deepEqual(errors, []);
        if (index) assert.ok(variant.parent >= 0 && variant.parent < index && variant.rule);
        for (const offset of [3, 5, -13]) {
          const values = Object.fromEntries(Array.from('abcdefghijklmnopqrstuvwxyz', (letter, position) => [letter, offset + position * 2]));
          const expected = value(variants[0].ast, values);
          assert.ok(Number.isFinite(expected), 'test inputs must be in the domain');
          for (const actual of [value(parse(tokens), values), evaluate({ tree: variant.tree, variables: values })]) {
            assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), variant.expression);
          }
        }
      }
    });
  }
}

test('factoring explores competing factors and preserves the original domain', () => {
  const competing = rewrite({ source: 'a*b+a*c+b*c', mode: 'factor' });
  assert.deepEqual(new Set(competing.variants.slice(1).map(({ detail }) => detail)), new Set(['a', 'b', 'c']));
  const fractions = rewrite({ source: 'a/(b-1)-c/(b-1)+2/(b-1)-t', mode: 'factor' });
  assert.ok(fractions.variants.some(({ expression }) => expression === '(a-c+2)/(b-1)-t'));
  assert.deepEqual(fractions.restrictions, ['b-1']);
});

test('expansion handles both sides, signed terms, and division chains', () => {
  const both = rewrite({ source: '(a-b)*(c+d)', mode: 'expand' });
  assert.ok(both.variants.some(({ expression }) => expression === 'a*c+a*d-(b*c+b*d)'));
  const chain = rewrite({ source: '(a-b)/(c+d)/e', mode: 'expand' });
  assert.deepEqual(chain.restrictions, ['e', 'c+d']);
  assert.ok(chain.variants.some(({ expression }) => expression === 'a/(c+d)/e-b/(c+d)/e'));
  assert.equal(rewrite({ source: 'a/(b+c)', mode: 'expand' }).variants.length, 1);
});

test('expansion keeps negative operands and small decimal constants parseable', () => {
  const { variants } = rewrite({ source: '(a+b)*(-c)+0.00000001', mode: 'expand' });
  assert.ok(variants[1].expression.includes('a*(-c)'));
  assert.ok(variants[1].expression.endsWith('+0.00000001'));
  assert.deepEqual(analyze(variants[1].expression).errors, []);
  const leadingNegative = rewrite({ source: 'a+((-b)*c)', mode: 'expand' });
  assert.deepEqual(analyze(leadingNegative.variants[0].expression).errors, []);
});

test('rejects invalid input and reports when a search limit omits variants', () => {
  assert.equal(rewrite({ source: 'a+*b', mode: 'factor' }).status, 'syntax-errors');
  assert.equal(rewrite({ source: '(a+b)/(2-2)', mode: 'expand' }).status, 'division-by-zero');
  assert.equal(rewrite({ source: 'a*(b+c)', mode: 'expand', limit: 1 }).truncated, true);
  assert.equal(rewrite({ source: 'a*(b+c)', mode: 'expand', limit: 2 }).truncated, false);
  assert.equal(rewrite({ source: 'a*(b+c)', mode: 'expand', maxNodes: 5 }).truncated, true);
});
