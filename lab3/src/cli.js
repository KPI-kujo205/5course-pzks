import { rewrite } from './rewrite.js';
import { SAMPLES } from './samples.js';

const [mode, ...args] = process.argv.slice(2);
for (const source of args.length ? args : Object.values(SAMPLES[mode])) {
  console.log(source);
  const result = rewrite({ source, mode });
  if (result.status === 'syntax-errors') {
    for (const error of result.errors) console.log(`[${error.pos}] ${error.message}`);
  } else if (result.status === 'division-by-zero') {
    for (const division of result.divisions) console.log(`Ділення на нуль: ${division.term} (${division.divisor})`);
  } else {
    for (const [index, variant] of result.variants.entries()) {
      const { expression, parent, rule, detail, height, width, operations } = variant;
      const step = parent === null ? 'початковий' : `з №${parent} · ${rule} (${detail})`;
      console.log(`  №${index} ${expression} · ${step} · висота ${height}, ширина ${width}, операцій ${operations}`);
    }
    if (result.restrictions.length) console.log('Ненульові дільники: ' + result.restrictions.join('; '));
    if (result.truncated) console.log('Досягнуто межі пошуку.');
  }
  console.log();
}
