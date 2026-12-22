// Colour Links: join the two dots of every colour, and fill the whole board.
// Number Trail imports the shared parts for drawing paths with a finger.
import {areNumbers, beside, capital, createGrid, listed, need, place, plural} from '../kit.js';

// ------------------------------------------------------------------ Drawing paths, for any game

/** The squares after `from` on a straight line up to `to`, or null when they are not in line. */
export function straight(size, from, to) {
  const rows = Math.floor(to / size) - Math.floor(from / size), columns = to % size - from % size;
  if (from === to || (rows && columns)) return null;
  const step = Math.sign(rows) * size + Math.sign(columns);
  return Array.from({length: Math.abs(rows + columns)}, (_, index) => from + step * (index + 1));
}

/** The square one arrow key further, or -1. */
export function step(size, cell, key) {
  const [rows, columns] = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[key];
  const row = Math.floor(cell / size) + rows, column = cell % size + columns;
  return row >= 0 && row < size && column >= 0 && column < size ? row * size + column : -1;
}

/**
 * Lets a path follow a finger. The result takes the squares the finger entered
 * and returns the new path. `may(path, cell, corner)` says whether the path can
 * grow into a square; `corner` is true for a square the finger itself missed.
 */
export function follow(size, path, may) {
  let slip = null; // the path before the finger touched an early part of it
  function enter(cell) {
    if (slip && cell === slip[slip.length - 1]) { path = slip; slip = null; return; } // came straight back
    slip = null;
    const at = path.indexOf(cell);
    if (at >= 0) {
      if (at < path.length - 2) slip = path;
      path = path.slice(0, at + 1);
      return;
    }
    const sides = beside(size, path[path.length - 1]);
    if (sides.includes(cell)) {
      if (may(path, cell, false)) path = [...path, cell];
      return;
    }
    // A finger often cuts a corner.
    const corner = sides.find(side => beside(size, side).includes(cell) && !path.includes(side) && may(path, side, true));
    if (corner !== undefined && may([...path, corner], cell, false)) path = [...path, corner, cell];
  }
  return cells => { cells.forEach(enter); return path; };
}

/** A picture under the squares of a grid, one unit per square. draw() gets [tag, class, squares] or [tag, class, squares, radius]. */
export function pathLayer(grid, size) {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
  const middle = cell => [cell % size + 0.5, Math.floor(cell / size) + 0.5];
  const svg = make('svg'), lines = make('path'), pieces = make('g');
  svg.setAttribute('class', 'paths');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('aria-hidden', 'true');
  lines.setAttribute('class', 'lines');
  lines.setAttribute('d', Array.from({length: size - 1}, (_, index) => `M${index + 1} 0v${size}M0 ${index + 1}h${size}`).join(''));
  svg.append(pieces, lines);
  grid.element.prepend(svg);
  return parts => {
    const under = [], over = [];
    for (const [tag, name, cells, radius] of parts) {
      const node = make(tag), [x, y] = middle(cells[0]);
      const values = tag === 'rect' ? {x: x - 0.5, y: y - 0.5, width: 1, height: 1} :
        tag === 'circle' ? {cx: x, cy: y, r: radius} : {points: cells.map(cell => middle(cell).join()).join(' ')};
      Object.entries({class: name, ...values}).forEach(([key, value]) => node.setAttribute(key, value));
      (tag === 'rect' ? under : over).push(node);
    }
    pieces.replaceChildren(...under);
    svg.replaceChildren(pieces, lines, ...over);
  };
}

/** Says something to screen readers when nothing changed on the board. */
export function speaker(page) {
  const node = document.createElement('p');
  node.className = 'visually-hidden';
  node.setAttribute('role', 'status');
  page.extras.append(node);
  return text => { node.textContent = node.textContent === text ? `${text}\u00a0` : text; };
}

/**
 * Shows a state for two seconds, such as a square that a path cannot enter. The
 * next press or key ends it early. `on` says whether one is shown.
 */
export function flash(page) {
  let timer = 0;
  function end() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    if (!page.signal.aborted) page.preview(null);
  }
  window.addEventListener('pointerdown', end, {signal: page.signal, capture: true});
  window.addEventListener('keydown', end, {signal: page.signal, capture: true});
  page.signal.addEventListener('abort', () => clearTimeout(timer));
  return {
    get on() { return timer > 0; },
    show(state) { page.preview(state); clearTimeout(timer); timer = setTimeout(end, 2000); },
  };
}

/** The way from the start of `more` to its next turn, at least one square longer than `length`. */
export function toTurn(more, length) {
  let end = length + 1;
  while (end < more.length && more[end] - more[end - 1] === more[length] - more[length - 1]) end++;
  return more.slice(0, end);
}

// ------------------------------------------------------------------ Puzzle

// The colours in colour-links.css, in the same order. Every pair has a letter too.
const COLOURS = [
  ['red', '🔴'], ['blue', '🔵'], ['green', '🟢'], ['yellow', '🟡'], ['purple', '🟣'], ['orange', '🟠'],
  ['brown', '🟤'], ['grey', '⚪'], ['teal', '💎'], ['pink', '🌸'], ['lime', '🍀'], ['navy', '🌀'],
];
const IN_THE_WAY = 'Go around other dots.';
const letter = pair => String.fromCharCode(65 + pair);

const last = path => path[path.length - 1];

function read({size, endpoints, answer}) {
  need(size >= 4 && size <= 10, 'size');
  need(Array.isArray(endpoints) && endpoints.length > 0 && endpoints.length <= COLOURS.length, 'pairs');
  need(endpoints.every(pair => areNumbers(pair, 2, 0, size * size - 1)) && new Set(endpoints.flat()).size === endpoints.length * 2, 'endpoints');
  const pairOf = Array(size * size).fill(-1); // the pair of a dot, -1 for other squares
  endpoints.forEach((dots, pair) => dots.forEach(cell => { pairOf[cell] = pair; }));
  const puzzle = {size, endpoints, pairOf, sides: pairOf.map((_, cell) => beside(size, cell)), answer};
  need(Array.isArray(answer) && answer.length === endpoints.length && answer.every(Array.isArray) && isSolved(puzzle, answer), 'answer');
  return puzzle;
}

// The state is one list of squares per pair, from one of its dots. An empty list means nothing is drawn.
// While drawing, the list can also have `blocked`: a dot that is in the way.

/** Whether every path follows the rules so far. */
function isLegal({size, pairOf, sides}, paths) {
  const used = new Set();
  return paths.every((path, pair) => path.length !== 1 && path.every((cell, at) => {
    const dot = pairOf[cell];
    if (!Number.isInteger(cell) || cell < 0 || cell >= size * size || used.has(cell)) return false;
    used.add(cell);
    if (at === 0) return dot === pair;
    return sides[cell].includes(path[at - 1]) && (dot < 0 || (dot === pair && at === path.length - 1));
  }));
}

const isJoined = ({pairOf}, path, pair) => path.length > 1 && pairOf[last(path)] === pair;
const covered = paths => paths.reduce((sum, path) => sum + path.length, 0);
const isSolved = (puzzle, paths) => isLegal(puzzle, paths) &&
  paths.every((path, pair) => isJoined(puzzle, path, pair)) && covered(paths) === puzzle.size ** 2;

/** The pair whose path covers each square, or -1. */
function ownersOf(puzzle, paths) {
  const owners = Array(puzzle.size ** 2).fill(-1);
  paths.forEach((path, pair) => path.forEach(cell => { owners[cell] = pair; }));
  return owners;
}

/** The board with a new path for one pair. It cuts the paths it crosses. */
function lay(puzzle, paths, pair, path) {
  return paths.map((other, index) => {
    if (index === pair) return path.length > 1 ? path : [];
    const from = other.findIndex(cell => path.includes(cell));
    if (from < 0) return other;
    // A joined path hangs on both dots, so its longer piece can stay.
    const start = other.slice(0, from), end = other.slice(other.length - [...other].reverse().findIndex(cell => path.includes(cell))).reverse();
    const kept = isJoined(puzzle, other, index) && end.length > start.length ? end : start;
    return kept.length > 1 ? kept : [];
  });
}

/** Whether the path of a pair can grow into a square. */
const mayGrow = (puzzle, pair, path, cell) => !isJoined(puzzle, path, pair) && (puzzle.pairOf[cell] < 0 || puzzle.pairOf[cell] === pair);

function describe(puzzle, before, paths) {
  return listed(paths.map((path, pair) => {
    const old = before[pair];
    if (path.join() === old.join()) return '';
    if (!path.length) return `${letter(pair)} removed`;
    if (isJoined(puzzle, path, pair)) return `${letter(pair)} joined`;
    return `${letter(pair)} ${path.length < old.length ? 'cut back' : 'drawn'} to ${place(puzzle.size, last(path))}`;
  }).filter(Boolean));
}

// ------------------------------------------------------------------ Hints

/** What is still open: empty squares, and the ends that paths can grow from or to. */
function openParts(puzzle, paths) {
  const owners = ownersOf(puzzle, paths), ends = [];
  puzzle.endpoints.forEach((dots, pair) => {
    const path = paths[pair];
    if (isJoined(puzzle, path, pair)) return;
    if (!path.length) dots.forEach((cell, at) => ends.push({pair, cell, goal: dots[1 - at], path: [cell]}));
    else {
      const goal = dots.find(cell => cell !== path[0]);
      ends.push({pair, cell: last(path), goal, path}, {pair, cell: goal, goal: last(path), path: null});
    }
  });
  const empty = cell => owners[cell] < 0 && puzzle.pairOf[cell] < 0;
  return {ends, empty,
    ways: end => puzzle.sides[end.cell].filter(cell => empty(cell) || cell === end.goal),
    around: cell => puzzle.sides[cell].filter(other => empty(other) || ends.some(end => end.cell === other))};
}

/** Visible reasons why the paths on the board cannot stay: [{key, context, short, text}]. */
function findTraps(puzzle, paths) {
  const {ends, empty, ways, around} = openParts(puzzle, paths), traps = [];
  puzzle.pairOf.forEach((_, cell) => {
    if (!empty(cell) || around(cell).length > 1) return;
    traps.push({key: `square ${cell}`, context: [cell], short: 'The shaded square is cut off.',
      text: `No path can go through ${place(puzzle.size, cell)} any more.`});
  });
  ends.filter(end => end.path).forEach(end => {
    const seen = new Set([end.cell]), queue = [end.cell];
    for (const cell of queue) {
      for (const next of ways({...end, cell})) if (!seen.has(next)) { seen.add(next); if (next !== end.goal) queue.push(next); }
    }
    if (seen.has(end.goal)) return;
    traps.push({key: `pair ${end.pair}`, context: [end.cell, end.goal], short: `${letter(end.pair)} can’t reach ${letter(end.pair)} now.`,
      text: `There is no way left between the two ${letter(end.pair)} dots.`});
  });
  return traps;
}

/** The answer's path for a pair, in the direction of the drawn path. */
const answerFor = ({answer}, pair, start) => answer[pair][0] === start ? answer[pair] : answer[pair].slice().reverse();

const isStartOf = (path, whole) => path.every((cell, at) => whole[at] === cell);

/** A path that leaves the answer, with a visible reason when there is one: a hint without `spoken`. */
function findDetour(puzzle, paths) {
  const traps = findTraps(puzzle, paths);
  let first = null;
  for (const [pair, path] of paths.entries()) {
    const whole = answerFor(puzzle, pair, path[0]), right = path.findIndex((cell, at) => whole[at] !== cell);
    if (right < 0) continue;
    const cutTo = length => {
      const targets = path.slice(length).filter(cell => puzzle.pairOf[cell] < 0);
      return {next: lay(puzzle, paths, pair, path.slice(0, length)), targets: targets.length ? targets : [last(path)]};
    };
    // Take away no more than needed to open what this path cuts off.
    for (let length = path.length - 1; length >= right; length--) {
      const cut = cutTo(length), left = new Set(findTraps(puzzle, cut.next).map(trap => trap.key));
      const reason = traps.find(trap => !left.has(trap.key));
      if (reason) return {...reason, ...cut, context: reason.context.filter(cell => !cut.targets.includes(cell))};
    }
    // Another full board can be right as well, so this does not call the path wrong.
    first = first || {...cutTo(right), context: [], short: `Try another way for ${letter(pair)}.`,
      text: `The answer I know takes ${letter(pair)} another way.`};
  }
  return first;
}

/** A step that the board itself forces: {pair, path, context, short, text}, or null. */
function findStep(puzzle, paths) {
  const {ends, empty, ways, around} = openParts(puzzle, paths);
  const growing = ends.filter(end => end.path).sort((a, b) => b.path.length - a.path.length);
  for (const end of growing) {
    const only = ways(end);
    if (only.length === 1) {
      return {pair: end.pair, path: [...end.path, only[0]], context: [end.cell], short: `Only one way for ${letter(end.pair)}.`,
        text: `${letter(end.pair)} in ${place(puzzle.size, end.cell)} has only one way to go.`};
    }
  }
  for (const end of growing) {
    for (const cell of ways(end)) {
      if (!empty(cell)) continue;
      const both = around(cell);
      if (both.length !== 2) continue;
      const other = both.find(side => side !== end.cell);
      if (!empty(other) && other !== end.goal) continue;
      return {pair: end.pair, path: [...end.path, cell, other], context: [end.cell], short: `Only ${letter(end.pair)} can fill this square.`,
        text: `The square in ${place(puzzle.size, cell)} has two ways in, and one of them is ${letter(end.pair)}.`};
    }
  }
  // Looking one square ahead: every other way breaks something at once.
  for (const end of growing) {
    const grow = cell => [...end.path, cell];
    const good = ways(end).filter(cell => !findTraps(puzzle, lay(puzzle, paths, end.pair, grow(cell))).length);
    if (good.length === 1) {
      return {pair: end.pair, path: grow(good[0]), context: [end.cell], short: `${letter(end.pair)} gets stuck any other way.`,
        text: `From ${place(puzzle.size, end.cell)}, any other way for ${letter(end.pair)} cuts something off.`};
    }
  }
  return null;
}

function findHint(puzzle, paths) {
  const {size} = puzzle, detour = findDetour(puzzle, paths);
  const isRight = found => isStartOf(found.path, answerFor(puzzle, found.pair, found.path[0]));
  if (detour) return {...detour, spoken: `${capital(describe(puzzle, paths, detour.next))}.`};

  let found = findStep(puzzle, paths);
  if (found && isRight(found)) {
    // Go on as long as this path has no choice.
    for (;;) {
      const next = lay(puzzle, paths, found.pair, found.path);
      const end = openParts(puzzle, next).ends.find(({pair, path}) => pair === found.pair && path);
      const only = end ? openParts(puzzle, next).ways(end) : [];
      if (only.length !== 1 || !isRight({...found, path: [...found.path, only[0]]})) break;
      found.path = [...found.path, only[0]];
    }
  } else {
    // Finish what the player began, otherwise begin with the shortest path.
    const open = paths.map((path, pair) => ({pair, path})).filter(({path, pair}) => !isJoined(puzzle, path, pair));
    const {pair, path} = open.find(item => item.path.length) ||
      open.reduce((best, item) => puzzle.answer[item.pair].length < puzzle.answer[best.pair].length ? item : best);
    const whole = path.length ? answerFor(puzzle, pair, path[0]) : puzzle.answer[pair], drawn = Math.max(1, path.length);
    found = {pair, path: toTurn(whole, drawn), context: [whole[drawn - 1]], short: `Tricky one. ${letter(pair)} goes this way.`,
      text: `There is no simple step from here, so this one is a gift for ${letter(pair)}.`};
  }
  const {pair, path, context, short, text} = found;
  const next = lay(puzzle, paths, pair, path);
  return {short, text, context, next, targets: path.slice(Math.max(1, paths[pair].length)), way: path, pair,
    spoken: `${describe(puzzle, paths, next)}.`};
}

// ------------------------------------------------------------------ Board

function build(page) {
  const {puzzle} = page, {size, pairOf, sides} = puzzle;
  let active = null; // {pair, cell}: the dot or loose end that the next tap draws from
  let origin = -1, drawing; // a drag: undefined before its first square, null when it draws nothing

  const text = paths => paths.map(path => path.join('.')).join('|');
  const say = speaker(page), notice = flash(page);
  const isEnd = (paths, {pair, cell}) => pairOf[cell] === pair || last(paths[pair]) === cell;
  const chosen = () => active && isEnd(page.state, active) ? active : null;
  const pathTo = ({pair, cell}) => pairOf[cell] === pair ? [cell] : page.state[pair];

  function change(next, pair) {
    const path = next[pair], done = isJoined(puzzle, path, pair);
    active = path.length && !done ? {pair, cell: last(path)} : null;
    if (text(next) === text(page.state)) { page.preview(null); return false; }
    page.change(next, `${describe(puzzle, page.state, next)}.`);
    return true;
  }

  /** The path that a drag from `cell` to `first` takes hold of. */
  function grab(cell, first) {
    const owners = ownersOf(puzzle, page.state), dot = pairOf[cell];
    let pair = dot >= 0 ? dot : owners[cell], path;
    if (dot >= 0) {
      const old = page.state[pair], way = last(old) === cell ? old : old.slice().reverse();
      // Back along a joined path shortens it. Any other way starts again.
      path = isJoined(puzzle, old, pair) && way[way.length - 2] === first ? way : [cell];
    } else if (pair >= 0) {
      path = page.state[pair].slice(0, page.state[pair].indexOf(cell) + 1);
    } else {
      const from = chosen();
      if (!from || !sides[from.cell].includes(cell)) return null;
      pair = from.pair;
      path = [...pathTo(from), cell];
    }
    const go = follow(size, path, (now, next, corner) => mayGrow(puzzle, pair, now, next) &&
      !(corner && owners[next] >= 0 && owners[next] !== pair));
    return {pair, path, go, blocked: -1};
  }

  const stroke = {
    begin(cell) { origin = cell; drawing = undefined; },
    move(cells) {
      if (drawing === undefined) drawing = grab(origin, cells[0]);
      if (!drawing) return;
      for (const cell of cells) {
        const {pair, path} = drawing;
        drawing.path = drawing.go([cell]);
        if (drawing.path !== path) drawing.blocked = -1;
        else if (sides[last(path)].includes(cell) && !isJoined(puzzle, path, pair) && !mayGrow(puzzle, pair, path, cell)) drawing.blocked = cell;
      }
      page.preview(Object.assign(lay(puzzle, page.state, drawing.pair, drawing.path), {blocked: drawing.blocked}));
    },
    end() {
      if (!drawing) return false;
      const {pair, path, blocked} = drawing;
      drawing = null;
      grid.moveTo(last(path));
      // A drag that got nowhere leaves the board as it was.
      const changed = change(blocked >= 0 && path.length < 2 ? page.state : lay(puzzle, page.state, pair, path), pair);
      if (blocked >= 0) {
        notice.show(Object.assign([...page.state], {blocked}));
        say(IN_THE_WAY);
      }
      return changed;
    },
    cancel() { if (drawing) page.preview(null); drawing = null; },
  };

  /** Draws in a straight line over empty squares. Returns whether that was possible. */
  function reach(from, cell) {
    const owners = ownersOf(puzzle, page.state), line = straight(size, from.cell, cell);
    let path = pathTo(from);
    if (!line) return false;
    for (const next of line) {
      const free = pairOf[next] < 0 ? owners[next] < 0 : pairOf[next] === from.pair && next !== path[0];
      if (!free || !mayGrow(puzzle, from.pair, path, next)) return false;
      path = [...path, next];
    }
    return change(lay(puzzle, page.state, from.pair, path), from.pair);
  }

  function tap(cell) {
    const from = chosen(), pair = ownersOf(puzzle, page.state)[cell];
    if (from && reach(from, cell)) return;
    if (pairOf[cell] >= 0) {
      active = from && from.cell === cell ? null : {pair: pairOf[cell], cell};
      say(active ? `Drawing ${letter(active.pair)} from here.` : 'Stopped drawing.');
      page.redraw();
    } else if (pair >= 0) {
      const path = page.state[pair];
      if (last(path) !== cell) change(lay(puzzle, page.state, pair, path.slice(0, path.indexOf(cell) + 1)), pair);
      else { active = {pair, cell}; say(`Drawing ${letter(pair)} from here.`); page.redraw(); }
    } else {
      // No path was chosen, but only one can come here.
      const ends = openParts(puzzle, page.state).ends.filter(end => end.path && sides[end.cell].includes(cell));
      if (ends.length !== 1 || !reach(ends[0], cell)) say('Choose a dot first.');
    }
  }

  const grid = createGrid(page, {
    label: 'Colour Links board',
    first: puzzle.endpoints[0][0],
    drag: 'free',
    cell(node, cell) {
      if (pairOf[cell] < 0) return;
      const dot = document.createElement('span');
      dot.className = `dot link-${pairOf[cell]}`;
      dot.textContent = letter(pairOf[cell]);
      node.append(dot);
    },
    paint(node, cell, {state, owners}) {
      const dot = pairOf[cell], pair = dot >= 0 ? dot : owners[cell];
      if (pair < 0) return 'empty';
      const name = `${letter(pair)} ${COLOURS[pair][0]}`;
      if (dot >= 0) return `dot ${name}${isJoined(puzzle, state[pair], pair) ? ', joined' : ''}`;
      return `path ${name}${last(state[pair]) === cell ? ', loose end' : ''}`;
    },
    tap,
    stroke,
    key(key, cell, event) {
      if (event.shiftKey && key.startsWith('Arrow')) {
        const next = step(size, cell, key);
        if (next < 0) return true;
        stroke.begin(cell);
        stroke.move([next]);
        const to = drawing ? last(drawing.path) : -1;
        if (!stroke.end()) { if (!notice.on) say(ownersOf(puzzle, page.state)[cell] < 0 && pairOf[cell] < 0 ? 'Start on a dot or a path.' : 'No way there.'); }
        else if (!page.solved) grid.focus(to);
        return true;
      }
      if (key !== 'Backspace' && key !== 'Delete') return false;
      const pair = ownersOf(puzzle, page.state)[cell];
      if (pair >= 0) change(lay(puzzle, page.state, pair, []), pair);
      return true;
    },
  });
  grid.element.classList.add('colour-links');
  page.board.append(grid.element);
  const drawPaths = pathLayer(grid, size);

  function draw(view) {
    const {state, solved, hint} = view, parts = [], from = drawing ? null : chosen();
    state.forEach((path, pair) => {
      if (!path.length) return;
      path.forEach(cell => parts.push(['rect', `tint link-${pair}`, [cell]]));
      parts.push(['polyline', `way link-${pair}`, path]);
      if (!isJoined(puzzle, path, pair)) parts.push(['circle', `end link-${pair}`, [last(path)], 0.21]);
    });
    if (hint && hint.way) parts.push(['polyline', `way idea link-${hint.pair}`, hint.way]);
    if (from && !solved && !hint) parts.push(['circle', `ring link-${from.pair}`, [from.cell], pairOf[from.cell] < 0 ? 0.32 : 0.42]);
    drawPaths(parts);
    grid.draw({...view, owners: ownersOf(puzzle, state)});
  }
  return {draw, focus: () => grid.focus()};
}

export default {
  api: 1,
  name: 'Colour Links',
  rule: 'Join the matching dots. Fill every square.',
  tip: 'Drag from dot to dot.',
  howTo: [
    'Draw a path between the two dots of each colour.',
    'Paths can’t cross or share a square.',
    'Fill the whole board to finish.',
    'Drag back to shorten a path. Tapping works too.',
  ],
  keys: 'Keyboard: arrows to move, Shift + arrows to draw, Backspace to erase.',
  keysSpoken: 'Use the arrow keys to move. On a dot or a path, hold Shift and press an arrow key to draw. Backspace removes the path. Space or Enter works like a tap: choose a dot, then a square in line with it.',
  read,
  start: ({endpoints}) => endpoints.map(() => []),
  save: (puzzle, paths) => paths.map(path => path.join('.')).join('|'),
  restore(puzzle, text) {
    if (!/^[\d.|]*$/.test(text)) return null;
    const paths = text.split('|').map(path => path ? path.split('.').map(Number) : []);
    return paths.length === puzzle.endpoints.length && isLegal(puzzle, paths) ? paths : null;
  },
  isSolved,
  // The board never takes a path that breaks a rule, but a dot can stop one.
  problems: (_, {blocked = -1}) => blocked < 0 ? {cells: new Set(), short: '', text: ''} :
    {cells: new Set([blocked]), short: IN_THE_WAY, text: IN_THE_WAY},
  progress(puzzle, paths) {
    const joined = paths.filter((path, pair) => isJoined(puzzle, path, pair)).length;
    if (joined < paths.length) return covered(paths) ? `${joined} of ${paths.length} joined` : '';
    return `All joined. ${plural(puzzle.size ** 2 - covered(paths), 'square')} still empty.`;
  },
  undone: (puzzle, before, now) => `${describe(puzzle, now, before)}.`,
  hint: findHint,
  shareRows: ({size, pairOf}) => Array.from({length: size}, (_, row) =>
    pairOf.slice(row * size, (row + 1) * size).map(pair => pair < 0 ? '⬛' : COLOURS[pair][1]).join('')),
  build,
};
