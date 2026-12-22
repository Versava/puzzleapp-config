// Picture Logic: fill squares so that every row and column matches its numbers.
import {areNumbers, capital, createGrid, listed, markIcon, need, place, plural} from '../kit.js';

const EMPTY = 0, FILL = 1, MARK = 2;

// ------------------------------------------------------------------ Puzzle

function read(data) {
  const {size, rowClues, columnClues, answer} = data;
  need(size >= 4 && size <= 9, 'size');
  for (const clues of [rowClues, columnClues]) {
    need(Array.isArray(clues) && clues.length === size, 'clues');
    need(clues.every(clue => Array.isArray(clue) && areNumbers(clue, clue.length, 1, size) && lengthOf(clue) <= size), 'clue');
  }
  // Lines 0..size-1 are rows, then columns.
  const lines = Array.from({length: size * 2}, (_, line) => Array.from({length: size}, (_, step) =>
    line < size ? line * size + step : step * size + line - size));
  const clues = [...rowClues, ...columnClues];
  const puzzle = {size, answer, lines, clues, total: rowClues.flat().reduce((sum, run) => sum + run, 0)};
  need(areNumbers(answer, size * size, 0, 1) && isSolved(puzzle, answer), 'answer');
  return puzzle;
}

/** The shortest line that holds a clue: its groups with one gap between them. */
const lengthOf = clue => clue.reduce((sum, run) => sum + run, Math.max(0, clue.length - 1));

const count = (cells, value) => cells.filter(other => other === value).length;

/** The groups of filled squares in a line: [3, 1]. */
const groupsIn = (cells, line) => line.map(cell => cells[cell] === FILL ? 'x' : ' ').join('').split(' ')
  .filter(Boolean).map(group => group.length);

const isDone = ({lines, clues}, cells, line) => groupsIn(cells, lines[line]).join() === clues[line].join();

const isSolved = (puzzle, cells) => puzzle.lines.every((_, line) => isDone(puzzle, cells, line));

/** Every way to put a clue in one line that agrees with the values already there. */
function waysToFit(clue, values, from = 0) {
  if (!clue.length) return values.includes(FILL, from) ? [] : [Array(values.length - from).fill(MARK)];
  const [run, ...rest] = clue, ways = [];
  for (let start = from; start + lengthOf(clue) <= values.length; start++) {
    const end = start + run;
    if (!values.slice(start, end).includes(MARK) && values[end] !== FILL) {
      const gap = end < values.length ? [MARK] : [];
      const before = [...Array(start - from).fill(MARK), ...Array(run).fill(FILL), ...gap];
      waysToFit(rest, values, end + gap.length).forEach(way => ways.push([...before, ...way]));
    }
    if (values[start] === FILL) break; // this square can't be left out
  }
  return ways;
}

/** Finds the lines whose filled squares can't match their numbers any more. ✕ is only a note. */
function findProblems({size, lines, clues}, cells) {
  const wrong = new Set(), wrongLines = new Set();
  let short = '', text = '';
  lines.forEach((line, index) => {
    const filled = line.map(cell => cells[cell] === FILL ? FILL : EMPTY);
    if (waysToFit(clues[index], filled).length) return;
    wrongLines.add(index);
    line.forEach(cell => { if (cells[cell] === FILL) wrong.add(cell); });
    if (short) return;
    const none = !clues[index].length;
    short = `This ${kindOf(size, index)} ${none ? 'stays empty' : `doesn’t match ${clues[index].join(' ')}`}.`;
    text = `${capital(lineName(size, index))} ${none ? 'stays empty' : `can’t match ${listed(clues[index])} like this`}.`;
  });
  return {cells: wrong, lines: wrongLines, short, text};
}

// ------------------------------------------------------------------ Words

const kindOf = (size, line) => line < size ? 'row' : 'column';
const lineName = (size, line) => `${kindOf(size, line)} ${line % size + 1}`;

// ------------------------------------------------------------------ Hints

/** Looks for one line that shows the next squares: {line, short, text, targets, values}. */
function findStep(puzzle, cells) {
  const {size, lines, clues} = puzzle;
  const sure = lines.map((line, index) => {
    const ways = waysToFit(clues[index], line.map(cell => cells[cell]));
    const always = value => line.filter((cell, step) => cells[cell] === EMPTY && ways.every(way => way[step] === value));
    return {line: index, fills: always(FILL), marks: always(MARK), clue: clues[index].join(' '), spoken: listed(clues[index]),
      kind: kindOf(size, index), name: capital(lineName(size, index))};
  });
  const most = what => sure.reduce((best, line) => line[what].length > best[what].length ? line : best);
  const step = ({line}, targets, value, short, text) =>
    ({line, short, text, targets, values: targets.map(cell => Array.isArray(value) ? value[cell] : value)});
  const these = targets => targets.length === 1 ? 'this square' : 'these';

  // 1. A clue that needs the whole line.
  const whole = sure.find(({line, fills}) => fills.length && lengthOf(clues[line]) === size);
  if (whole) {
    const {line, kind, name, clue, spoken} = whole;
    return step(whole, lines[line].filter(cell => cells[cell] === EMPTY), puzzle.answer.map(filled => filled ? FILL : MARK),
      `${clue} ${clues[line].length > 1 ? 'fill' : 'fills'} this whole ${kind}.`,
      `${name} needs ${spoken}${clues[line].length > 1 ? ', with one gap between groups' : ''}. That takes the whole ${kind}.`);
  }

  // 2. Squares that are filled wherever the groups go.
  const fill = most('fills');
  if (fill.fills.length) {
    return step(fill, fill.fills, FILL, `${fill.clue} always covers ${these(fill.fills)}.`,
      `${fill.name} needs ${fill.spoken}. Every way to fit that fills ${fill.fills.length === 1 ? 'the outlined square' : 'the outlined squares'}.`);
  }

  // 3. Lines that have all their squares.
  const full = sure.find(({line, marks}) => marks.length && isDone(puzzle, cells, line));
  if (full) {
    return step(full, full.marks, MARK, full.clue ? `This ${full.kind} is done.` : `0 means an empty ${full.kind}.`,
      full.clue ? `${full.name} has all its filled squares, so the rest stay empty.` : `${full.name} has a 0, so all its squares stay empty.`);
  }

  // 4. Squares that no group can fill.
  const mark = most('marks');
  if (mark.marks.length) {
    return step(mark, mark.marks, MARK, `${mark.clue} can’t reach ${these(mark.marks)}.`,
      `${mark.name} needs ${mark.spoken}. No way to fit that fills ${mark.marks.length === 1 ? 'the outlined square' : 'the outlined squares'}.`);
  }
  return null;
}

function findHint(puzzle, cells) {
  const {size, answer, lines} = puzzle, right = cell => answer[cell] ? FILL : MARK;
  const wrong = cells.map((_, cell) => cell).filter(cell => cells[cell] !== EMPTY && cells[cell] !== right(cell));
  let step;
  if (wrong.length) {
    const clashing = findProblems(puzzle, cells).cells;
    const cell = wrong.find(other => clashing.has(other)) ?? wrong.find(other => cells[other] === FILL) ?? wrong[0];
    const what = cells[cell] === FILL ? 'filled square' : '✕';
    step = {short: `This ${what} can’t stay.`, targets: [cell], values: [EMPTY],
      text: `The ${cells[cell] === FILL ? what : 'cross'} in ${place(size, cell)} is not right.`};
  } else {
    step = findStep(puzzle, cells);
    if (!step || !step.targets.every((cell, index) => step.values[index] === right(cell))) {
      const cell = answer.findIndex((filled, index) => filled && cells[index] === EMPTY);
      step = {short: 'Tricky one. Fill this square.', targets: [cell], values: [FILL],
        text: `There is no simple step from here, so this one is a gift: fill ${place(size, cell)}.`};
    }
  }
  const {short, text, targets, values, line = -1} = step;
  const next = cells.slice();
  targets.forEach((cell, index) => { next[cell] = values[index]; });
  return {short, text, targets, line, context: line < 0 ? [] : lines[line], next, spoken: describe(puzzle, cells, next)};
}

/** Says what changed from one board to the next. */
function describe({size}, before, now) {
  const changed = now.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
  const values = new Set(changed.map(cell => now[cell]));
  const what = values.size > 1 ? 'changed' : ['cleared', 'filled', 'crossed out'][now[changed[0]]];
  return changed.length === 1 ? `${capital(what)}, ${place(size, changed[0])}.` : `${plural(changed.length, 'square')} ${what}.`;
}

// ------------------------------------------------------------------ Board

function make(tag, className, ...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function build(page) {
  const {puzzle} = page, {size, lines, clues} = puzzle;
  let brush = FILL; // what the first tap on an empty square does
  let active = false; // a square was chosen, so its two clues are marked

  const change = next => page.change(next, describe(puzzle, page.state, next));

  function set(cell, value) {
    if (page.state[cell] === value) return;
    const next = page.state.slice();
    next[cell] = value;
    change(next);
  }

  /** Fill: empty, filled, ✕, empty. ✕: empty, ✕, empty. */
  const after = value => value === MARK ? EMPTY : brush === MARK || value === FILL ? MARK : FILL;

  // A drag gives every square like the first one the same change, in a straight line.
  let start = 0, across = true, painted = null;

  function paintTo(cell) {
    const rows = Math.floor(cell / size) - Math.floor(start / size), columns = cell % size - start % size;
    if (Math.abs(rows) !== Math.abs(columns)) across = Math.abs(columns) > Math.abs(rows);
    const steps = across ? columns : rows, from = page.state[start], next = page.state.slice();
    for (let step = 0; step <= Math.abs(steps); step++) {
      const other = start + Math.sign(steps) * step * (across ? 1 : size);
      if (next[other] === from) next[other] = after(from);
    }
    return next;
  }

  const grid = createGrid(page, {
    label: 'Picture Logic board',
    drag: 'free',
    cell(node) { node.append(make('span', 'fill'), markIcon()); },
    paint(node, cell, {state}) {
      node.classList.toggle('is-fill', state[cell] === FILL);
      node.classList.toggle('is-mark', state[cell] === MARK);
      const clue = line => clues[line].join(' ') || '0';
      return `${['empty', 'filled', 'crossed out'][state[cell]]}, row clue ${clue(Math.floor(cell / size))}, column clue ${clue(size + cell % size)}`;
    },
    tap: cell => set(cell, after(page.state[cell])),
    select() { active = true; page.redraw(); },
    stroke: {
      begin(cell) { start = cell; across = true; painted = null; },
      move(crossed) {
        painted = paintTo(crossed[crossed.length - 1]);
        page.preview(painted);
      },
      end() { change(painted); },
      cancel() { if (painted) page.preview(null); },
    },
    key(key, cell) {
      const value = {f: FILL, x: MARK, m: MARK, Backspace: EMPTY, Delete: EMPTY}[key];
      if (value === undefined) return false;
      set(cell, value);
      return true;
    },
  });

  // The clues. Screen readers get them with every square instead.
  const clueNodes = clues.map(clue => make('div', 'clue', ...(clue.length ? clue : [0]).map(run => make('span', '', run))));
  const top = make('div', 'clues clues-top', ...clueNodes.slice(size)), left = make('div', 'clues clues-left', ...clueNodes.slice(0, size));
  top.setAttribute('aria-hidden', 'true');
  left.setAttribute('aria-hidden', 'true');
  const field = make('div', 'field', top, left, grid.element);
  const longest = from => Math.max(1, ...clues.slice(from, from + size).map(clue => clue.length));
  field.style.setProperty('--n', size);
  field.style.setProperty('--row-runs', longest(0));
  field.style.setProperty('--column-runs', longest(size));
  page.board.append(make('div', 'picture-logic', field));

  // What a tap or drag does first: fill or ✕.
  const brushes = [[FILL, 'Fill', make('span', 'fill')], [MARK, 'Cross out', markIcon()]].map(([value, name, picture]) => {
    const button = make('button', 'tool', picture);
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => { brush = value; page.redraw(); }, {signal: page.signal});
    return [value, button];
  });
  const tray = make('div', 'brushes', ...brushes.map(([, button]) => button));
  tray.setAttribute('role', 'group');
  tray.setAttribute('aria-label', 'Tap or drag to');
  page.extras.append(tray);

  return {
    draw(view) {
      const {state, solved, problems, hint} = view;
      grid.draw(view);
      clueNodes.forEach((node, line) => {
        node.classList.toggle('finished', isDone(puzzle, state, line));
        node.classList.toggle('wrong', problems.lines.has(line));
        node.classList.toggle('now', hint ? hint.line === line : active && !solved && lines[line].includes(grid.focused));
      });
      brushes.forEach(([value, button]) => button.setAttribute('aria-pressed', String(brush === value)));
    },
    focus: () => grid.focus(),
  };
}

export default {
  api: 1,
  name: 'Picture Logic',
  rule: 'Match the numbers. 3\u00a01\u00a0=\u00a0■■■□■',
  tip: 'Tap to fill. Tap again for ✕.',
  howTo: [
    '3 1 means 3 filled squares together, a gap, then 1 more.',
    '0 means an empty row or column.',
    '✕ means “not filled”. It is only a note for you.',
    'Drag along a row or column to do more at once.',
  ],
  keys: 'Keyboard: arrows to move, F to fill, X for ✕.',
  keysSpoken: 'Use the arrow keys to move and Space or Enter to change a square. F fills a square, X crosses it out and Backspace clears it.',
  read,
  start: ({size}) => Array(size * size).fill(EMPTY),
  save: (puzzle, cells) => cells.join(''),
  restore: ({size}, text) => text.length === size * size && /^[012]+$/.test(text) ? [...text].map(Number) : null,
  isSolved,
  problems: findProblems,
  progress: ({total}, cells) => cells.some(value => value !== EMPTY) ? `■ ${count(cells, FILL)} of ${total}` : '',
  undone: (puzzle, before, now) => describe(puzzle, now, before),
  hint: findHint,
  // The picture is the answer, so this row is the same for every puzzle.
  shareRows: () => ['🟩⬜🟩❓'],
  build,
};
