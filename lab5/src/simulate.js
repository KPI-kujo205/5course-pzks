import { measure } from '../../lab2/src/tree.js';

// P1 — центр зірки. Індекси 0, 1, 2 відповідають P1, P2, P3.
const PROCESSORS = [0, 1, 2];

/**
 * tree — дерево з лаби 2, наприклад a*b+c*d.
 * durations — такти операцій, наприклад {'*': 3, '+': 1, other: 4}.
 * hop — такти передачі через один зв'язок, наприклад 1.
 */
export function simulate({ tree, durations, hop }) {
  const operations = measure(tree).levels.flat();
  const finished = new Map();
  const processorFreeAt = [0, 0, 0];
  let linkFreeAt = [0, 0, 0];
  const events = [];
  let sequentialTime = 0;

  // Ідемо знизу вгору. Для a*b+c*d спочатку плануємо обидва множення.
  for (const node of operations) {
    const duration = Object.hasOwn(durations, node.label) ? durations[node.label] : durations.other;
    const inputs = node.children.filter((child) => child.kind === 'op').map((child) => finished.get(child.id));
    let best;

    // Пробуємо кожен процесор. Записуємо передачі тільки для обраного варіанта.
    for (const processor of PROCESSORS) {
      const candidate = planOperation({ node, duration, inputs, processor });
      if (!best || candidate.operation.end < best.operation.end) best = candidate;
    }

    const { operation, transfers, links } = best;
    processorFreeAt[operation.processor] = operation.end;
    linkFreeAt = links;
    finished.set(node.id, operation);
    events.push(...transfers, operation);
    sequentialTime += duration;
  }

  const parallelTime = finished.get(tree.id)?.end ?? 0;
  const speedup = parallelTime ? sequentialTime / parallelTime : null;
  const efficiency = speedup === null ? null : speedup / PROCESSORS.length;
  events.sort((a, b) => a.start - b.start);
  return { events, sequentialTime, parallelTime, speedup, efficiency };

  function planOperation({ node, duration, inputs, processor }) {
    const links = [...linkFreeAt];
    const transfers = [];
    let start = processorFreeAt[processor];
    for (const input of inputs) {
      const arrival = sendResult({ input, destination: processor, hop, links, transfers });
      start = Math.max(start, arrival);
    }
    return { operation: { kind: 'operation', node, processor, start, end: start + duration }, transfers, links };
  }
}

// Наприклад, результат із P2 до P3 йде двома кроками: P2 → P1 → P3.
function sendResult({ input, destination, hop, links, transfers }) {
  let from = input.processor;
  let arrival = input.end;
  while (from !== destination) {
    const to = from === 0 ? destination : 0;
    // Номер периферійного процесора позначає зв'язок із центром в обох напрямках.
    const link = Math.max(from, to);
    const start = Math.max(arrival, links[link]);
    arrival = start + hop;
    links[link] = arrival;
    transfers.push({ kind: 'transfer', node: input.node, from, to, start, end: arrival });
    from = to;
  }
  return arrival;
}
