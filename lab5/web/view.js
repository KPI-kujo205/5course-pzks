import { parallelize } from '../lab2/src/parallelize.js';
import { expressionOf } from '../lab2/src/tree.js';
import { renderTree } from '../lab2/tree-view.js';
import { simulate } from './src/simulate.js';

const get = (id) => document.getElementById(id);
const time = (id) => get(id).valueAsNumber;
const format = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 });
let starEvents = [];
let changes = [];

get('simulation').addEventListener('submit', (event) => {
  event.preventDefault();
  update();
});
get('simulation').addEventListener('input', () => {
  get('results').hidden = true;
  get('notice').textContent = '';
});
get('timing').addEventListener('invalid', () => {
  get('timing').open = true;
}, true);
get('relay-example').addEventListener('click', () => {
  get('simulation').reset();
  get('source').value = 'a/b+c*d+e*f+g*h';
  update();
});
get('tick').addEventListener('input', () => showTick(time('tick')));
get('previous-step').addEventListener('click', () => showTick(changes.findLast((tick) => tick < time('tick'))));
get('next-step').addEventListener('click', () => showTick(changes.find((tick) => tick > time('tick'))));
update();

function update() {
  const source = get('source').value;
  const result = parallelize({ source, simplify: false });
  get('results').hidden = true;
  get('notice').textContent = '';
  if (result.status === 'syntax-errors') {
    get('notice').textContent = result.errors.map(({ pos, message }) => `[${pos}] ${message}`).join('\n');
    return;
  }
  if (result.status === 'division-by-zero') {
    get('notice').textContent = result.divisions.map(({ term, divisor }) => `Ділення на нуль у ${term}: ${divisor}`).join('\n');
    return;
  }

  const durations = { '+': time('add'), '-': time('subtract'), '*': time('multiply'), '/': time('divide'), other: time('other') };
  const { tree } = result;
  const { events, sequentialTime, parallelTime, speedup, efficiency } = simulate({ tree, durations, hop: time('hop') });
  const acceleration = speedup === null ? '—' : `${format.format(speedup)}×`;
  const utilization = efficiency === null ? '—' : `${format.format(efficiency * 100)}%`;
  get('metrics').textContent = `Послідовно ${sequentialTime} тактів · паралельно ${parallelTime} тактів · прискорення ${acceleration} · ефективність ${utilization}`;
  get('events').replaceChildren(...events.map(eventRow));
  get('schedule').hidden = !events.length;
  starEvents = events;
  // Кнопки переходять між початками й кінцями дій, наприклад 0 → 3 → 4 → 5.
  changes = [...new Set([0, ...events.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);
  get('tick').max = parallelTime;
  get('star-controls').hidden = !events.length;
  showTick(0);
  get('tree').innerHTML = renderTree(tree);
  get('results').hidden = false;
}

function showTick(tick) {
  get('tick').value = tick;
  get('tick-label').textContent = `Такт ${tick}`;
  get('previous-step').disabled = tick === 0;
  get('next-step').disabled = tick === changes.at(-1);

  for (const processor of get('star').querySelectorAll('.processor')) processor.classList.remove('active');
  for (const link of get('star').querySelectorAll('.link')) {
    link.classList.remove('active');
    link.removeAttribute('marker-start');
    link.removeAttribute('marker-end');
  }

  // Дія 3–4 активна на такті 3. На такті 4 її результат уже доступний.
  const active = starEvents.filter(({ start, end }) => start <= tick && tick < end);
  const messages = active.map(showStarEvent);
  get('star-status').replaceChildren(...messages);
  if (!messages.length) {
    get('star-status').textContent = starEvents.length ? 'Вираз обчислено.' : 'У виразі немає операцій.';
  }
}

function showStarEvent(event) {
  const message = document.createElement('p');
  message.className = event.kind;
  const expression = expressionOf(event.node);

  if (event.kind === 'operation') {
    get(`processor-${event.processor}`).classList.add('active');
    message.textContent = `P${event.processor + 1} обчислює ${expression}`;
  } else {
    const link = get(`link-${Math.max(event.from, event.to)}`);
    link.classList.add('active');
    link.setAttribute(event.from === 0 ? 'marker-end' : 'marker-start', 'url(#star-arrow)');
    message.textContent = `P${event.from + 1} → P${event.to + 1} передає результат ${expression}`;
  }
  return message;
}

function eventRow(event) {
  const row = document.createElement('tr');
  const expression = expressionOf(event.node);
  const isTransfer = event.kind === 'transfer';
  const resource = isTransfer ? `P${event.from + 1} → P${event.to + 1}` : `P${event.processor + 1}`;
  row.insertCell().textContent = `${event.start}–${event.end}`;
  row.insertCell().textContent = resource;
  row.insertCell().textContent = isTransfer ? `Передача результату ${expression}` : expression;
  return row;
}
