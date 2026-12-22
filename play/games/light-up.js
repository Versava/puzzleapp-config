// Lanterns: light every square. Numbered walls count the lanterns beside them,
// and no lantern may shine on another.
import {areNumbers, beside, capital, createGrid, icon, listed, markIcon, need, place, plural} from '../kit.js';

const EMPTY = 0, LANTERN = 1, MARK = 2;
const FLOOR = -2, WALL = -1; // 0 to 4: a wall with a number

// ------------------------------------------------------------------ Puzzle

function read(data) {
  const {size, walls, answer} = data;
  need(size >= 3 && size <= 9, 'size');
  need(areNumbers(walls, size * size, FLOOR, 4) && walls.includes(FLOOR), 'walls');
  need(Array.isArray(answer) && areNumbers(answer, answer.length, 0, size * size - 1), 'answer');
  const floor = walls.map(value => value === FLOOR);
  // Light goes up, right, down and left until the first wall.
  const seen = walls.map((_, cell) => {
    const found = [], row = Math.floor(cell / size), column = cell % size;
    if (!floor[cell]) return found;
    for (const [down, across] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      for (let r = row + down, c = column + across; r >= 0 && r < size && c >= 0 && c < size && floor[r * size + c]; r += down, c += across) {
        found.push(r * size + c);
      }
    }
    return found;
  });
  const puzzle = {size, walls, floor, seen, beside: walls.map((_, cell) => beside(size, cell).filter(other => floor[other])),
    numbers: walls.map((_, cell) => cell).filter(cell => walls[cell] >= 0)};
  puzzle.answer = walls.map((_, cell) => answer.includes(cell));
  need(isSolved(puzzle, puzzle.answer.map(lantern => lantern ? LANTERN : EMPTY)), 'answer');
  return puzzle;
}

const lanternsIn = (cells, list) => list.filter(cell => cells[cell] === LANTERN);

/** Whether each square has light. */
const findLight = ({seen}, cells) => cells.map((value, cell) => value === LANTERN || seen[cell].some(other => cells[other] === LANTERN));

const darkSquares = (puzzle, cells) => findLight(puzzle, cells).filter((lit, cell) => !lit && puzzle.floor[cell]).length;

const isSolved = (puzzle, cells) => cells.every((value, cell) => value !== LANTERN || puzzle.floor[cell]) &&
  darkSquares(puzzle, cells) === 0 && findProblems(puzzle, cells).cells.size === 0 &&
  puzzle.numbers.every(wall => lanternsIn(cells, puzzle.beside[wall]).length === puzzle.walls[wall]);

/** Finds every broken rule. `across` and `down` hold the squares between two lanterns that see each other. */
function findProblems({size, walls, seen, beside: near, numbers}, cells) {
  const wrong = new Set(), across = new Set(), down = new Set();
  let short = '', text = '';
  for (const wall of numbers) {
    const number = walls[wall], lanterns = lanternsIn(cells, near[wall]);
    const tooMany = lanterns.length > number, noRoom = near[wall].filter(cell => cells[cell] !== MARK).length < number;
    if (!tooMany && !noRoom) continue;
    wrong.add(wall);
    if (tooMany) lanterns.forEach(cell => wrong.add(cell));
    short = tooMany ? `Too many lanterns beside this ${number}.` : `Too many ✕ beside this ${number}.`;
    text = tooMany ? `The ${number} in ${place(size, wall)} has ${plural(lanterns.length, 'lantern')} beside it.` :
      `The ${number} in ${place(size, wall)} has too few free squares beside it.`;
  }
  cells.forEach((value, cell) => {
    if (value !== LANTERN) return;
    for (const other of lanternsIn(cells, seen[cell])) {
      wrong.add(cell);
      if (other < cell) continue;
      const line = other - cell < size, step = line ? 1 : size;
      for (let between = cell + step; between < other; between += step) (line ? across : down).add(between);
      short = 'Lanterns can’t shine on each other.';
      text = `The lanterns in ${place(size, cell)} and ${place(size, other)} shine on each other.`;
    }
  });
  return {cells: wrong, short, text, across, down};
}

// ------------------------------------------------------------------ Hints

/** Looks for one step that follows from a correct board: put `value` in the `targets` squares. */
function findStep(puzzle, cells) {
  const {size, walls, floor, seen, beside: near, numbers} = puzzle;
  const all = cells.map((_, cell) => cell);

  /** What is known on a board: where a lantern may still go, and what each wall still needs. */
  function look(board) {
    const lit = findLight(puzzle, board), missing = walls.map((number, wall) => number < 0 ? Infinity : number - lanternsIn(board, near[wall]).length);
    const free = board.map((value, cell) => floor[cell] && value === EMPTY && !lit[cell] &&
      beside(size, cell).every(wall => missing[wall] > 0));
    return {lit, missing, free};
  }
  const {lit, missing, free} = look(cells);
  const the = wall => `the ${walls[wall]} in ${place(size, wall)}`;

  // 1. A number that needs all its free squares.
  for (const wall of numbers) {
    const targets = near[wall].filter(cell => free[cell]);
    if (!missing[wall] || targets.length !== missing[wall]) continue;
    return {value: LANTERN, targets, context: [wall, ...near[wall]], short: `This ${walls[wall]} needs all its free squares.`,
      text: `${capital(the(wall))} still needs ${plural(missing[wall], 'lantern')}, and only that many squares beside it are free.`};
  }

  // 2. A dark square with one place left for its light.
  for (const cell of all) {
    if (!floor[cell] || lit[cell]) continue;
    const places = [cell, ...seen[cell]].filter(other => free[other]);
    if (places.length !== 1) continue;
    const own = places[0] === cell;
    return {value: LANTERN, targets: places, context: own ? seen[cell] : [cell],
      short: own ? 'Nothing else can light this square.' : 'Only this can light the shaded square.',
      text: own ? `No other square can light ${place(size, cell)}, so a lantern goes there.` :
        `Only a lantern in ${place(size, places[0])} can light ${place(size, cell)}.`};
  }

  // 3. A number that has all its lanterns.
  for (const wall of numbers) {
    const targets = near[wall].filter(cell => cells[cell] === EMPTY && !lit[cell]);
    if (missing[wall] || !targets.length) continue;
    return {value: MARK, targets, context: [wall], short: walls[wall] ? `This ${walls[wall]} has all its lanterns.` : '0 means no lanterns beside it.',
      text: `${capital(the(wall))} ${walls[wall] ? 'has all its lanterns' : 'allows no lanterns'}, so the squares beside it get none.`};
  }

  // 4. A square where a lantern would leave a number or a dark square without room.
  for (const cell of all.filter(other => free[other])) {
    const board = cells.slice();
    board[cell] = LANTERN;
    const then = look(board);
    const wall = numbers.find(other => near[other].filter(square => then.free[square]).length < then.missing[other]);
    if (wall !== undefined) {
      return {value: MARK, targets: [cell], context: [wall, ...near[wall].filter(square => free[square])], short: `Not here, or this ${walls[wall]} gets too few.`,
        text: `With a lantern in ${place(size, cell)}, ${the(wall)} could not get enough lanterns.`};
    }
    const dark = all.find(other => floor[other] && !then.lit[other] && ![other, ...seen[other]].some(square => then.free[square]));
    if (dark !== undefined) {
      return {value: MARK, targets: [cell], context: [dark], short: 'Not here, or the shade stays dark.',
        text: `With a lantern in ${place(size, cell)}, nothing could light ${place(size, dark)}.`};
    }
  }
  return null;
}

function findHint(puzzle, cells) {
  const {size, answer} = puzzle, clashing = findProblems(puzzle, cells).cells;
  const wrong = cells.map((_, cell) => cell)
    .filter(cell => cells[cell] === LANTERN ? !answer[cell] : cells[cell] === MARK && answer[cell]);
  const mistake = wrong.find(cell => clashing.has(cell)) ?? wrong.find(cell => cells[cell] === LANTERN) ?? wrong[0];
  let step;
  if (mistake !== undefined) {
    const lantern = cells[mistake] === LANTERN;
    step = {value: EMPTY, targets: [mistake], context: [], short: `This ${lantern ? 'lantern' : '✕'} can’t stay.`,
      text: `The ${lantern ? 'lantern' : 'mark'} in ${place(size, mistake)} can’t stay.`};
  } else {
    step = findStep(puzzle, cells);
    if (!step || !step.targets.every(cell => answer[cell] === (step.value === LANTERN))) {
      const cell = answer.findIndex((lantern, index) => lantern && cells[index] !== LANTERN);
      step = {value: LANTERN, targets: [cell], context: [], short: 'Tricky one. A lantern goes here.',
        text: `There is no simple step from here, so this one is a gift: a lantern goes in ${place(size, cell)}.`};
    }
  }
  const {value, targets, context, short, text} = step;
  return {short, text, targets, context, ...put(puzzle, cells, targets, value)};
}

/** The board with `value` in the given squares, and words that say so. */
function put({size}, cells, targets, value) {
  const next = cells.slice();
  targets.forEach(cell => { next[cell] = value; });
  return {next, spoken: `${['Cleared', 'Lantern placed', 'Marked empty'][value]}, ${listed(targets.map(cell => place(size, cell)))}.`};
}

// ------------------------------------------------------------------ Board

function build(page) {
  const {puzzle} = page, {walls, floor, beside: near} = puzzle;
  let lit = [], start = 0, marked = null; // a drag marks the empty squares it crosses

  function set(cell, value) {
    if (!floor[cell] || page.state[cell] === value) return;
    const {next, spoken} = put(puzzle, page.state, [cell], value), dark = darkSquares(puzzle, next);
    page.change(next, value === MARK ? spoken : `${spoken} ${plural(dark, 'dark square')} left.`);
  }

  const marks = cells => cells.filter(value => value === MARK).length;
  const grid = createGrid(page, {
    label: 'Lanterns board',
    first: floor.indexOf(true),
    drag: 'sideways',
    cell(node, cell) {
      node.classList.add(floor[cell] ? 'floor' : 'wall');
      if (!floor[cell]) {
        node.textContent = walls[cell] === WALL ? '' : walls[cell];
        return;
      }
      node.append(icon('glass', 'M7 8.5h10v10H7z'), icon('handle', 'M8.5 5.5a3.5 3.5 0 0 1 7 0'),
        icon('frame', 'M8 5h8l2.5 3.5h-13zM7 8.5h1.4v10H7zM15.6 8.5H17v10h-1.4zM5.5 18.5h13V21h-13z'),
        icon('flame', 'M12 10.2c1.7 2 2.3 3 2.3 4.2a2.3 2.3 0 0 1-4.6 0c0-1.2.6-2.2 2.3-4.2z'),
        markIcon());
    },
    paint(node, cell, {state, problems}) {
      if (!floor[cell]) {
        if (walls[cell] === WALL) return 'wall';
        const lanterns = lanternsIn(state, near[cell]).length;
        node.classList.toggle('right', lanterns === walls[cell]);
        return `wall with number ${walls[cell]}, ${plural(lanterns, 'lantern')} beside it`;
      }
      node.classList.toggle('lit', lit[cell]);
      node.classList.toggle('is-lantern', state[cell] === LANTERN);
      node.classList.toggle('is-mark', state[cell] === MARK);
      node.classList.toggle('glare-across', problems.across.has(cell));
      node.classList.toggle('glare-down', problems.down.has(cell));
      return state[cell] === LANTERN ? 'lantern' : `${lit[cell] ? 'lit' : 'dark'}${state[cell] === MARK ? ', marked empty' : ''}`;
    },
    tap: cell => set(cell, (page.state[cell] + 1) % 3),
    stroke: {
      begin(cell) { start = cell; marked = null; },
      move(crossed) {
        marked = (marked || page.state).slice();
        for (const cell of [start, ...crossed]) if (floor[cell] && marked[cell] === EMPTY) marked[cell] = MARK;
        page.preview(marked);
      },
      end() {
        const amount = marks(marked) - marks(page.state);
        if (amount) page.change(marked, `${plural(amount, 'square')} marked empty.`); else page.preview(null);
      },
      cancel() { if (marked) page.preview(null); },
    },
    key(key, cell) {
      const value = {l: LANTERN, x: MARK, m: MARK, Backspace: EMPTY, Delete: EMPTY}[key];
      if (value === undefined) return false;
      set(cell, value);
      return true;
    },
  });
  grid.element.classList.add('lanterns');
  page.board.append(grid.element);
  return {
    draw(view) {
      lit = findLight(puzzle, view.state);
      grid.draw(view);
    },
    focus: () => grid.focus(),
  };
}

export default {
  api: 1,
  name: 'Lanterns',
  rule: 'Light it all. Numbers count lanterns beside them.',
  tip: 'Tap to place a lantern.',
  howTo: [
    'A lantern lights its row and column, up to the next wall.',
    'A number says how many lanterns touch that wall. Corners don’t count.',
    'Two lanterns can’t shine on each other.',
    'Tap for a lantern, again for ✕, “none here”. Drag sideways for more ✕.',
  ],
  keys: 'Keyboard: arrows to move, L for a lantern, X for ✕.',
  keysSpoken: 'Use the arrow keys to move and Space or Enter to change a square. L places a lantern, X places a mark and Backspace clears the square.',
  read,
  start: ({size}) => Array(size * size).fill(EMPTY),
  save: (puzzle, cells) => cells.join(''),
  restore: ({size, floor}, text) => text.length === size * size && /^[012]+$/.test(text) &&
    floor.every((open, cell) => open || text[cell] === '0') ? [...text].map(Number) : null,
  isSolved,
  problems: findProblems,
  progress(puzzle, cells) {
    if (!cells.includes(LANTERN)) return '';
    const dark = darkSquares(puzzle, cells);
    return dark ? `${plural(dark, 'dark square')} left` : 'All lit. Now check the numbers.';
  },
  undone(puzzle, before, now) {
    const changed = before.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
    return changed.length === 1 ? `${capital(place(puzzle.size, changed[0]))} is ${['empty', 'a lantern', 'marked empty'][before[changed[0]]]} again.` :
      `${plural(changed.length, 'square')} changed back.`;
  },
  hint: findHint,
  shareRows: ({size, walls}) => Array.from({length: size}, (_, row) => walls.slice(row * size, (row + 1) * size)
    .map(value => value === FLOOR ? '🟨' : value === WALL ? '⬛' : `${value}\ufe0f\u20e3`).join('')),
  build,
};
