// Number Trail: one path from 1 through the numbers in order, over every square.
import {areNumbers, beside, createGrid, need, place, plural} from '../kit.js';
import {flash, follow, pathLayer, speaker, step, straight, toTurn} from './colour-links.js';

const last = path => path[path.length - 1];

// ------------------------------------------------------------------ Puzzle

function read({size, givens, answer}) {
  const squares = size * size;
  need(size >= 3 && size <= 10, 'size');
  need(areNumbers(givens, squares, 0, squares), 'givens');
  const numbers = givens.filter(Boolean).sort((a, b) => a - b);
  need(numbers.length > 1 && numbers.every((number, index) => number === index + 1), 'numbers');
  const puzzle = {size, givens, answer, squares, goal: numbers.length, first: givens.indexOf(1),
    sides: givens.map((_, cell) => beside(size, cell))};
  need(areNumbers(answer, squares, 0, squares - 1) && isSolved(puzzle, {route: answer}), 'answer');
  return puzzle;
}

// The state is {route, blocked}: the squares from 1 on, and a square the finger
// cannot enter now. `blocked` is only used while drawing and is -1 otherwise.
const at = route => ({route, blocked: -1});

const nextNumber = ({givens}, route) => route.filter(cell => givens[cell]).length + 1;

/** Why the path cannot enter a square now, in a few words. '' when it can. */
function whyNot(puzzle, route, cell) {
  const number = puzzle.givens[cell], next = nextNumber(puzzle, route);
  if (!number) return '';
  if (number !== next) return `${next} comes next.`;
  return number === puzzle.goal && route.length < puzzle.squares - 1 ? 'Fill every square first.' : '';
}

const isLegal = (puzzle, route) => route[0] === puzzle.first && new Set(route).size === route.length &&
  route.every((cell, index) => !index || (cell >= 0 && cell < puzzle.squares && puzzle.sides[route[index - 1]].includes(cell) &&
    !whyNot(puzzle, route.slice(0, index), cell)));
const isSolved = (puzzle, {route}) => route.length === puzzle.squares && isLegal(puzzle, route);

function describe({size, givens, squares}, before, route) {
  const end = last(route), left = squares - route.length;
  return `${route.length < before.length ? 'Path cut back' : 'Path drawn'} to ${givens[end] ? `${givens[end]}, ` : ''}${place(size, end)}. ${plural(left, 'square')} left.`;
}

// ------------------------------------------------------------------ Hints

/** What is still open for a path: its next squares, and the ways into an empty square. */
function openParts(puzzle, route) {
  const used = new Set(route), end = last(route);
  return {used, ways: puzzle.sides[end].filter(cell => !used.has(cell) && !whyNot(puzzle, route, cell)),
    around: cell => puzzle.sides[cell].filter(other => other === end || !used.has(other))};
}

/** A visible reason why the path cannot be finished: {context, short, text}, or null. */
function findTrap(puzzle, route) {
  const {size, givens, goal} = puzzle, {used, ways, around} = openParts(puzzle, route);
  const cut = givens.findIndex((number, cell) => !used.has(cell) && around(cell).length < (number === goal ? 1 : 2));
  if (cut >= 0) {
    return {context: [cut], short: 'The shaded square is cut off.', text: `The path can’t go through ${place(size, cut)} any more.`};
  }
  const next = nextNumber(puzzle, route), to = givens.indexOf(next);
  const reached = allowed => {
    const queue = [...ways];
    for (const cell of queue) {
      queue.push(...puzzle.sides[cell].filter(other => !queue.includes(other) && !used.has(other) && allowed(other)));
    }
    return queue;
  };
  const all = reached(() => true), apart = givens.map((_, cell) => cell).filter(cell => !used.has(cell) && !all.includes(cell));
  if (all.length && apart.length) {
    return {context: apart, short: 'The shaded part is cut off.', text: `The path can’t reach ${plural(apart.length, 'square')} any more.`};
  }
  return reached(cell => !givens[cell] || cell === to).includes(to) ? null : {context: [to], short: `The path can’t reach ${next} now.`, text: `There is no way left to ${next}.`};
}

/** A step that the board itself forces: {path, context, short, text}, or null. */
function findStep(puzzle, route) {
  const {size, givens, goal} = puzzle, {ways, around} = openParts(puzzle, route);
  if (ways.length === 1) {
    return {path: [...route, ways[0]], context: [last(route)], short: 'Only one way from here.', text: `The path has only one way to go from ${place(size, last(route))}.`};
  }
  const now = ways.find(cell => givens[cell] !== goal && around(cell).length === 2);
  if (now !== undefined) {
    return {path: [...route, now], context: [last(route)], short: 'Go here now, or it gets cut off.',
      text: `The square in ${place(size, now)} has only two ways left, and one is the end of your path.`};
  }
  // Looking one square ahead: every other way breaks something at once.
  const good = ways.filter(cell => !findTrap(puzzle, [...route, cell]));
  return good.length !== 1 ? null : {path: [...route, good[0]], context: [last(route)], short: 'Any other way gets stuck.',
    text: `From ${place(size, last(route))}, any other way cuts something off.`};
}

function findHint(puzzle, {route}) {
  const {answer, givens} = puzzle, isRight = path => path.every((cell, index) => answer[index] === cell);
  if (!isRight(route)) {
    const right = route.findIndex((cell, index) => answer[index] !== cell), trap = findTrap(puzzle, route);
    // Take away no more than needed to open what the path cuts off.
    let length = trap ? route.length - 1 : right;
    while (length > right && findTrap(puzzle, route.slice(0, length))) length--;
    const keep = route.slice(0, length);
    const {context, short, text} = trap || {context: [last(keep)], short: 'Try another way from here.', text: 'This part of the path does not lead to the end.'};
    return {short, text, targets: route.slice(length), context, next: at(keep), spoken: describe(puzzle, route, keep)};
  }
  let found = findStep(puzzle, route);
  if (found && isRight(found.path)) {
    // Go on as long as there is no choice.
    for (;;) {
      const {ways} = openParts(puzzle, found.path);
      if (ways.length !== 1 || !isRight([...found.path, ways[0]])) break;
      found.path = [...found.path, ways[0]];
    }
  } else {
    const line = toTurn(answer, route.length), stop = line.findIndex((cell, index) => index >= route.length && givens[cell]);
    found = {path: stop < 0 ? line : line.slice(0, stop + 1), context: [last(route)], short: 'Tricky one. Go this way.',
      text: 'There is no simple step from here, so this one is a gift.'};
  }
  const {path, context, short, text} = found;
  return {short, text, context, targets: path.slice(route.length), way: path.slice(route.length - 1), next: at(path), spoken: describe(puzzle, route, path)};
}

// ------------------------------------------------------------------ Board

function build(page) {
  const {puzzle} = page, {size, givens, goal, sides} = puzzle;
  const say = speaker(page), notice = flash(page);
  let origin = -1, drawing; // a drag: undefined before its first square, null when it draws nothing

  /** Shows for a moment why a square cannot be entered. */
  function refuse(cell) {
    const words = whyNot(puzzle, page.state.route, cell);
    say(words || 'No way there.');
    if (words) notice.show({route: page.state.route, blocked: cell});
  }

  function change(route) {
    if (route.length === page.state.route.length && last(route) === last(page.state.route)) { page.preview(null); return false; }
    page.change(at(route), describe(puzzle, page.state.route, route));
    return true;
  }

  const stroke = {
    begin(cell) { origin = cell; drawing = undefined; },
    move(cells) {
      if (drawing === undefined) {
        const {route} = page.state, from = route.indexOf(origin);
        const near = from < 0 && sides[last(route)].includes(origin); // began beside the end of the path
        drawing = from < 0 && !near ? null : {blocked: -1, go: follow(size, from < 0 ? route : route.slice(0, from + 1),
          (path, cell) => !whyNot(puzzle, path, cell))};
        if (near) drawing.go([origin]);
      }
      if (!drawing) return;
      const path = drawing.go(cells), cell = last(cells);
      drawing.path = path;
      drawing.blocked = sides[last(path)].includes(cell) && !path.includes(cell) && whyNot(puzzle, path, cell) ? cell : -1;
      page.preview({route: path, blocked: drawing.blocked});
    },
    end() {
      if (!drawing) return false;
      const {path, blocked} = drawing;
      drawing = null;
      grid.moveTo(last(path));
      const changed = change(path);
      if (blocked >= 0 && !page.solved) refuse(blocked);
      return changed;
    },
    cancel() { if (drawing) page.preview(null); drawing = null; },
  };

  function tap(cell) {
    const {route} = page.state, index = route.indexOf(cell);
    if (index >= 0) { change(route.slice(0, index + 1)); return; }
    // In a straight line the path can go more than one square.
    let path = route;
    for (const next of straight(size, last(route), cell) || []) {
      if (path.includes(next)) { say('No way there.'); return; }
      if (whyNot(puzzle, path, next)) { refuse(next); return; }
      path = [...path, next];
    }
    if (path === route) {
      if (givens[cell] && whyNot(puzzle, route, cell)) refuse(cell); else say('Choose a square in line with the end of the path.');
    } else change(path);
  }

  const grid = createGrid(page, {
    label: 'Number Trail board',
    first: last(page.state.route),
    drag: 'free',
    cell(node, cell) {
      if (!givens[cell]) return;
      const number = document.createElement('span');
      number.className = 'stop';
      number.classList.toggle('goal', givens[cell] === goal);
      number.textContent = givens[cell];
      node.append(number);
    },
    paint(node, cell, {state: {route}, solved}) {
      const index = route.indexOf(cell), number = givens[cell];
      node.classList.toggle('passed', index >= 0);
      node.classList.toggle('next', !solved && number > 0 && number === nextNumber(puzzle, route));
      return [number && `number ${number}${number === goal ? ', the last' : ''}`,
        index >= 0 ? (index === route.length - 1 ? 'end of the path' : 'on the path') : 'empty'].filter(Boolean).join(', ');
    },
    tap,
    stroke,
    key(key, cell, event) {
      const {route} = page.state;
      if (event.shiftKey && key.startsWith('Arrow')) {
        const from = route.includes(cell) ? cell : last(route), next = step(size, from, key);
        if (next < 0) return true;
        stroke.begin(from);
        stroke.move([next]);
        const to = last(drawing.path);
        if (!stroke.end()) { if (!notice.on) say('No way there.'); }
        if (!page.solved) grid.focus(to);
        return true;
      }
      if (key !== 'Backspace' && key !== 'Delete') return false;
      if (route.length > 1) {
        change(route.slice(0, -1));
        grid.focus(last(page.state.route));
      }
      return true;
    },
  });
  grid.element.classList.add('number-trail');
  page.board.append(grid.element);
  const drawPaths = pathLayer(grid, size);

  function draw(view) {
    const {state: {route}, solved, hint} = view, parts = route.map(cell => ['rect', 'tint', [cell]]);
    if (route.length > 1) parts.push(['polyline', 'way', route]);
    if (!solved) parts.push(['circle', givens[last(route)] ? 'ring' : 'end', [last(route)], givens[last(route)] ? 0.4 : 0.22]);
    if (hint && hint.way) parts.push(['polyline', 'way idea', hint.way]);
    drawPaths(parts);
    grid.draw(view);
  }
  return {draw, focus: () => grid.focus()};
}

export default {
  api: 1,
  name: 'Number Trail',
  rule: 'Follow 1, 2, 3… Fill every square.',
  tip: 'Drag from 1.',
  howTo: [
    'Start at 1 and visit the numbers in order.',
    'Go through every square once, up, down or sideways.',
    'Finish at the last number, the one with two rings.',
    'Drag back to shorten the path. Tapping works too.',
  ],
  keys: 'Keyboard: Shift + arrows to draw, Backspace to go back.',
  keysSpoken: 'Hold Shift and press an arrow key to draw the path. Backspace takes back one square. The arrow keys alone move over the board, and Space or Enter draws in a straight line to a square or shortens the path to it.',
  read,
  start: ({first}) => at([first]),
  save: (puzzle, {route}) => route.join('.'),
  restore(puzzle, text) {
    const route = /^\d+(\.\d+)*$/.test(text) ? text.split('.').map(Number) : [];
    return isLegal(puzzle, route) ? at(route) : null;
  },
  isSolved,
  problems(puzzle, {route, blocked}) {
    const words = blocked < 0 ? '' : whyNot(puzzle, route, blocked);
    return {cells: new Set(words ? [blocked] : []), short: words, text: words};
  },
  progress: (puzzle, {route}) => route.length > 1 ? `${puzzle.squares - route.length} left` : '',
  undone: (puzzle, before, now) => describe(puzzle, now.route, before.route),
  hint: findHint,
  // Keycaps end at 10, so higher numbers are plain blue dots.
  shareRows: ({size, givens}) => Array.from({length: size}, (_, row) =>
    givens.slice(row * size, (row + 1) * size).map(number => !number ? '⬜' : number < 10 ? `${number}\uFE0F\u20E3` : number === 10 ? '🔟' : '🔵').join('')),
  build,
};
