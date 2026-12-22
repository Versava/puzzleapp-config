// Shared parts for the daily games: words, region colours, a playing grid and
// number buttons. games/README.md explains how a game uses them.

// ------------------------------------------------------------------ Words

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const listed = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
export const capital = text => text[0].toUpperCase() + text.slice(1);

/** "row 2, column 3" for a square, counted from 1. */
export const place = (size, cell) => `row ${Math.floor(cell / size) + 1}, column ${cell % size + 1}`;

// ------------------------------------------------------------------ Checks

/** Throws when received data is not as agreed. The page then shows a message. */
export function need(condition, what) {
  if (!condition) throw new Error(`Invalid puzzle: ${what}`);
}

/** A list of `length` whole numbers from `low` to `high`. */
export const areNumbers = (list, length, low, high) => Array.isArray(list) && list.length === length &&
  list.every(value => Number.isInteger(value) && value >= low && value <= high);

/** Reads "AABBC..." as region numbers per square, counted from 0 in order of appearance. */
export function readRegions(text, size) {
  need(typeof text === 'string' && text.length === size * size && /^[A-Z]+$/.test(text), 'regions');
  const letters = [...new Set(text)];
  need(letters.length === size, 'number of regions');
  return [...text].map(letter => letters.indexOf(letter));
}

// ------------------------------------------------------------------ Colours

/** Soft region colours (CSS classes tone-0 to tone-9), each with its square for a shared result. */
export const TONES = [
  {name: 'green', square: '🟩'}, {name: 'yellow', square: '🟨'}, {name: 'blue', square: '🟦'},
  {name: 'peach', square: '🟧'}, {name: 'lilac', square: '🟪'}, {name: 'pink', square: '🟥'},
  {name: 'white', square: '⬜'}, {name: 'sand', square: '🟫'}, {name: 'grey', square: '⬛'},
  {name: 'teal', square: '🔳'},
];

/** Gives each region a tone that no touching region has, corners included. */
export function chooseTones(size, regionOf) {
  const count = Math.max(...regionOf) + 1;
  const touching = Array.from({length: count}, () => new Set());
  regionOf.forEach((region, cell) => around(size, cell).forEach(other => touching[region].add(regionOf[other])));
  const tones = [], used = TONES.map(() => 0);
  for (let region = 0; region < count; region++) {
    const taken = new Set([...touching[region]].filter(other => other < region).map(other => tones[other]));
    let best = -1;
    TONES.forEach((_, tone) => {
      if (!taken.has(tone) && (best < 0 || used[tone] < used[best])) best = tone;
    });
    tones.push(best < 0 ? region % TONES.length : best);
    used[tones[region]]++;
  }
  return tones;
}

// ------------------------------------------------------------------ Squares

/** The up to eight squares around a square. */
export function around(size, cell) {
  const row = Math.floor(cell / size), column = cell % size, found = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
    for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) {
      if (r !== row || c !== column) found.push(r * size + c);
    }
  }
  return found;
}

/** The up to four squares that share a side with a square. */
export const beside = (size, cell) => around(size, cell).filter(other =>
  Math.floor(other / size) === Math.floor(cell / size) || other % size === cell % size);

/**
 * Squares on the way from one square to another, both included. A straight line
 * may step through corners. With `sides` every step shares a side.
 */
function between(size, from, to, sides) {
  const row = Math.floor(from / size), column = from % size;
  const rows = Math.floor(to / size) - row, columns = to % size - column;
  const down = Math.abs(rows), across = Math.abs(columns);
  if (!sides) {
    const steps = Math.max(down, across);
    return Array.from({length: steps + 1}, (_, step) =>
      Math.round(row + rows * step / (steps || 1)) * size + Math.round(column + columns * step / (steps || 1)));
  }
  const found = [from];
  for (let r = 0, c = 0; r < down || c < across;) {
    if (c >= across || (r < down && (r + 0.5) * across < (c + 0.5) * down)) r++; else c++;
    found.push((row + Math.sign(rows) * r) * size + column + Math.sign(columns) * c);
  }
  return found;
}

/** A small picture from one path on a 24 x 24 field. CSS gives it size and colour. */
export function icon(name, d) {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
  const node = make('svg'), path = make('path');
  node.setAttribute('class', name);
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', d);
  node.append(path);
  return node;
}

/** The ✕ for a square that stays empty. page.css shows it in a square with the class is-mark. */
export const markIcon = () => icon('mark', 'M4 4l16 16M20 4L4 20');

// ------------------------------------------------------------------ Grid

/**
 * A square board with taps, drags, arrow keys and screen-reader names.
 * README.md lists the options. Returns {element, nodes, focused, draw, focus, moveTo}.
 */
export function createGrid(page, options) {
  const {size} = page.puzzle;
  const {label, first = 0, regions, drag = 'none', cell: fill, paint, tap, key: press, stroke = {}, select} = options;
  const element = document.createElement('div');
  const nodes = [];
  let focused = first;

  element.className = 'grid';
  element.dataset.drag = drag;
  element.style.setProperty('--n', size);
  element.setAttribute('role', 'grid');
  element.setAttribute('aria-label', `${label}, ${size} rows by ${size} columns`);
  element.setAttribute('aria-describedby', 'keys-help');
  for (let row = 0; row < size; row++) {
    const line = document.createElement('div');
    line.setAttribute('role', 'row');
    for (let column = 0; column < size; column++) {
      const cell = row * size + column, node = document.createElement('div');
      node.setAttribute('role', 'gridcell');
      node.dataset.cell = cell;
      node.tabIndex = cell === first ? 0 : -1;
      node.classList.add('cell');
      node.classList.toggle('first-row', row === 0);
      node.classList.toggle('first-column', column === 0);
      if (regions) {
        node.classList.toggle('edge-top', row > 0 && regions[cell] !== regions[cell - size]);
        node.classList.toggle('edge-left', column > 0 && regions[cell] !== regions[cell - 1]);
      }
      if (fill) fill(node, cell);
      line.append(node);
      nodes.push(node);
    }
    element.append(line);
  }

  function moveTo(cell) {
    nodes[focused].tabIndex = -1;
    focused = cell;
    nodes[cell].tabIndex = 0;
  }

  function focus(cell = focused, preventScroll = false) {
    moveTo(cell);
    nodes[cell].focus({preventScroll});
    if (select) select(cell);
  }

  function draw(view) {
    const {hint, problems, solved} = view;
    element.classList.toggle('solved', solved);
    element.setAttribute('aria-readonly', String(solved));
    nodes.forEach((node, cell) => {
      const clash = problems.cells.has(cell), target = !!hint && hint.targets.includes(cell);
      const words = [capital(place(size, cell)), paint(node, cell, view), clash && 'breaks a rule'].filter(Boolean).join(', ');
      if (node.getAttribute('aria-label') !== words) node.setAttribute('aria-label', words);
      node.classList.toggle('clash', clash);
      node.classList.toggle('hint-target', target);
      node.classList.toggle('hint-context', !!hint && !target && hint.context.includes(cell));
    });
  }

  // A press that stays on one square is a tap. A press that leaves it is a drag.
  // The browser cancels a touch drag that turns out to be a scroll.
  let down = null; // {id, start, last, moved}
  let tapHandledAt = -Infinity;
  const signal = page.signal;

  function cellAt(event) {
    const node = document.elementFromPoint(event.clientX, event.clientY);
    const cell = node && node.closest('.cell');
    return cell && element.contains(cell) ? Number(cell.dataset.cell) : -1;
  }

  function cancel() {
    if (!down) return;
    down = null;
    if (stroke.cancel) stroke.cancel();
  }

  element.addEventListener('pointerdown', event => {
    if (page.solved) return;
    if (!event.isPrimary) { cancel(); return; } // a second finger means pinch, not play
    if (event.button !== 0) return;
    const cell = cellAt(event);
    if (cell < 0) return;
    down = {id: event.pointerId, start: cell, last: cell, moved: false};
    if (stroke.begin) stroke.begin(cell);
  }, {signal});

  window.addEventListener('pointermove', event => {
    if (!down || event.pointerId !== down.id) return;
    const cell = cellAt(event);
    if (cell < 0 || cell === down.last) return;
    const crossed = between(size, down.last, cell, drag === 'free').slice(1);
    down.last = cell;
    down.moved = true;
    if (stroke.move) stroke.move(crossed);
  }, {signal});

  window.addEventListener('pointerup', event => {
    if (!down || event.pointerId !== down.id) return;
    const {start, moved} = down;
    tapHandledAt = event.timeStamp;
    if (moved && drag !== 'none') {
      down = null;
      if (stroke.end) stroke.end();
      return;
    }
    cancel();
    if (cellAt(event) !== start) return;
    focus(start, true);
    if (tap) tap(start);
  }, {signal});

  window.addEventListener('pointercancel', event => { if (down && event.pointerId === down.id) cancel(); }, {signal});

  // Screen readers and other tools may send a click without pointer events.
  element.addEventListener('click', event => {
    const node = event.target.closest('.cell');
    if (page.solved || !node || event.timeStamp - tapHandledAt < 600) return;
    focus(Number(node.dataset.cell));
    if (tap) tap(focused);
  }, {signal});

  element.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const row = Math.floor(focused / size), column = focused % size;
    const moves = {ArrowUp: row > 0 && focused - size, ArrowDown: row < size - 1 && focused + size,
      ArrowLeft: column > 0 && focused - 1, ArrowRight: column < size - 1 && focused + 1,
      Home: row * size, End: row * size + size - 1};
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!page.solved && press && press(key, focused, event)) {
      event.preventDefault();
    } else if (Object.prototype.hasOwnProperty.call(moves, key)) {
      if (moves[key] !== false) focus(moves[key]);
      event.preventDefault();
    } else if (!page.solved && tap && (key === ' ' || key === 'Enter')) {
      if (!event.repeat) tap(focused);
      event.preventDefault();
    }
  }, {signal});

  return {element, nodes, draw, focus, moveTo, get focused() { return focused; }};
}

// ------------------------------------------------------------------ Number buttons

/** Buttons 1 to `count` and an eraser. `put` gets the number, 0 for the eraser. */
export function numberButtons(page, count, put) {
  const element = document.createElement('div');
  element.className = 'numbers';
  element.style.setProperty('--buttons', count < 7 ? count + 1 : Math.ceil((count + 1) / 2));
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Numbers');
  for (let number = 1; number <= count + 1; number++) {
    const button = document.createElement('button'), value = number > count ? 0 : number;
    button.type = 'button';
    button.className = 'tool number';
    if (value) {
      button.textContent = value;
    } else {
      button.setAttribute('aria-label', 'Erase');
      button.append(icon('erase', 'M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM11.5 9.5l5 5M16.5 9.5l-5 5'));
    }
    button.addEventListener('click', () => { if (!page.solved) put(value); }, {signal: page.signal});
    element.append(button);
  }
  return element;
}
