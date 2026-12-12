import { rewrite } from './src/rewrite.js';
import { SAMPLES } from './src/samples.js';
import { renderTree, highlightOnHover } from '../lab2/tree-view.js';

const mode = document.documentElement.dataset.mode;
const lab = mode === 'factor' ? 3 : 4;
const title = mode === 'factor' ? 'Винесення за дужки' : 'Розкриття дужок';
const samples = Object.entries(SAMPLES[mode]);
const main = document.querySelector('main');
main.innerHTML = `
  <nav aria-label="Лабораторні роботи">${[1, 2, 3, 4, 5].map((number) =>
    `<a href="../lab${number}/"${number === lab ? ' aria-current="page"' : ''}>Лаб ${number}</a>`).join('')}</nav>
  <h1>${title}</h1>
  <div class="row">
    <input id="source" type="text" aria-label="Арифметичний вираз" placeholder="Введіть вираз" spellcheck="false" autocomplete="off">
    <select id="samples" aria-label="Приклади"></select>
  </div>
  <p id="notice" role="status"></p>
  <p id="restrictions"></p>
  <section id="results" hidden>
    <select id="variants" aria-label="Еквівалентна форма"></select>
    <div id="comparison"></div>
    <details id="steps"><summary>Кроки перетворення</summary><ol id="trace"></ol></details>
  </section>`;

const get = (id) => document.getElementById(id);
let variants = [];
let timer;
get('samples').append(new Option('Приклади', ''), ...samples.map(([name], index) => new Option(name, index)));
get('samples').addEventListener('change', ({ target }) => {
  if (target.value === '') return;
  get('source').value = samples[Number(target.value)][1];
  update();
});
get('source').addEventListener('input', () => {
  get('samples').value = '';
  clearTimeout(timer);
  timer = setTimeout(update, 150);
});
get('variants').addEventListener('change', showVariant);
get('samples').value = '0';
get('source').value = samples[0][1];
update();

function update() {
  clearTimeout(timer);
  const source = get('source').value;
  get('results').hidden = true;
  get('notice').textContent = '';
  get('notice').classList.remove('error');
  get('restrictions').textContent = '';
  if (!source.trim()) return;
  const result = rewrite({ source, mode });
  if (result.status === 'syntax-errors') {
    get('notice').classList.add('error');
    get('notice').textContent = result.errors.map(({ pos, message }) => `[${pos}] ${message}`).join('\n');
    return;
  }
  if (result.status === 'division-by-zero') {
    get('notice').classList.add('error');
    get('notice').textContent = result.divisions.map(({ term, divisor }) => `Ділення на нуль у ${term}: ${divisor}`).join('\n');
    return;
  }
  variants = result.variants;
  const count = variants.length - 1;
  get('notice').textContent = count ? `Знайдено форм: ${count}.${result.truncated ? ' Досягнуто межі пошуку.' : ''}` :
    result.truncated ? 'Досягнуто межі пошуку.' : 'Перетворень за цим правилом не знайдено.';
  if (result.restrictions.length) get('restrictions').textContent = 'Ненульові дільники початкового виразу: ' + result.restrictions.join('; ');
  get('variants').hidden = !count;
  get('variants').replaceChildren(...variants.map(({ expression }, index) => new Option(`№${index} · ${expression}`, index)));
  get('variants').value = count ? '1' : '0';
  get('results').hidden = false;
  showVariant();
}

function showVariant() {
  const index = Number(get('variants').value);
  get('comparison').replaceChildren(panel('Початковий вираз', variants[0]));
  if (index) get('comparison').append(panel(`Форма №${index}`, variants[index]));
  const trace = [];
  for (let current = index; current; current = variants[current].parent) {
    const { expression, parent, rule, detail } = variants[current];
    const item = document.createElement('li');
    item.textContent = `№${parent} → №${current} · ${rule} (${detail}): ${expression}`;
    trace.unshift(item);
  }
  get('trace').replaceChildren(...trace);
  get('steps').hidden = !trace.length;
}

// лаба3-крок8: title — назва панелі, наприклад "Форма №1". Другий аргумент — дані цієї форми від variant.
function panel(title, { expression, height, width, operations, tree }) {
  const article = document.createElement('article');
  article.innerHTML = '<h2></h2><code></code><p class="metrics"></p><div class="tree"></div>';
  article.querySelector('h2').textContent = title;
  article.querySelector('code').textContent = expression;
  article.querySelector('.metrics').textContent = `Висота ${height} · ширина ${width} · операцій ${operations}`;
  article.querySelector('.tree').innerHTML = renderTree(tree);
  highlightOnHover({ svg: article.querySelector('svg'), tree });
  return article;
}
