// Star Battle: 1 star per row, column and coloured region, and no two touch.
import {TONES, areNumbers, around, capital, chooseTones, createGrid, icon, listed, markIcon, need, place, plural, readRegions} from '../kit.js';

const EMPTY = 0, MARK = 1, STAR = 2;

// ------------------------------------------------------------------ Puzzle

function read(data) {
  const {size, answer} = data;
  need(size >= 4 && size <= 9, 'size');
  const regionOf = readRegions(data.regions, size);
  // Units 0..size-1 are rows, then columns, then regions.
  const units = Array.from({length: size * 3}, () => []);
  const unitsOf = regionOf.map((region, cell) => [Math.floor(cell / size), size + cell % size, 2 * size + region]);
  unitsOf.forEach((own, cell) => own.forEach(unit => units[unit].push(cell)));
  const puzzle = {size, regionOf, units, unitsOf, tones: chooseTones(size, regionOf),
    neighbours: regionOf.map((_, cell) => around(size, cell))};
  need(areNumbers(answer, size, 0, size * size - 1), 'answer');
  puzzle.answer = regionOf.map((_, cell) => answer.includes(cell));
  need(isSolved(puzzle, puzzle.answer.map(star => star ? STAR : EMPTY)), 'answer');
  return puzzle;
}

const starsIn = (cells, unit) => unit.filter(cell => cells[cell] === STAR);
const count = (cells, value) => cells.filter(other => other === value).length;

const isSolved = (puzzle, cells) => puzzle.units.every(unit => starsIn(cells, unit).length === 1) &&
  findProblems(puzzle, cells).cells.size === 0;

/** Finds every broken rule from the stars on the board alone. */
function findProblems(puzzle, cells) {
  const wrong = new Set();
  let short = '', text = '';
  puzzle.units.forEach((unit, index) => {
    const stars = starsIn(cells, unit);
    if (stars.length < 2) return;
    stars.forEach(cell => wrong.add(cell));
    if (short) return;
    short = `Too many stars in ${here(puzzle, index)}.`;
    text = `${capital(unitName(puzzle, index))} has ${stars.length} stars, but it needs only 1.`;
  });
  const touching = cells.map((_, cell) => cell)
    .filter(cell => cells[cell] === STAR && puzzle.neighbours[cell].some(other => cells[other] === STAR));
  if (touching.length) {
    touching.forEach(cell => wrong.add(cell));
    short = 'Stars can’t touch.';
    text = 'Two stars are touching. They need a little space, corners included.';
  }
  return {cells: wrong, short, text};
}

// ------------------------------------------------------------------ Words

const regionName = (puzzle, region) => `${TONES[puzzle.tones[region]].name} region`;

/** The square nearest the middle of a region, to say where the region is. */
function middleOf({size, units}, region) {
  const cells = units[2 * size + region];
  const average = part => cells.reduce((sum, cell) => sum + part(cell), 0) / cells.length;
  const row = average(cell => Math.floor(cell / size)), column = average(cell => cell % size);
  const distance = cell => (Math.floor(cell / size) - row) ** 2 + (cell % size - column) ** 2;
  return cells.reduce((best, cell) => distance(cell) < distance(best) ? cell : best);
}

/** Colour alone is not enough to find a region, so its name also says where it is. */
function unitName(puzzle, unit, short = false) {
  const {size} = puzzle, kind = Math.floor(unit / size), index = unit % size;
  if (kind < 2) return `${kind ? 'column' : 'row'} ${index + 1}`;
  return `the ${regionName(puzzle, index)}${short ? '' : ` (around ${place(size, middleOf(puzzle, index))})`}`;
}

/** A unit the board already marks, for the few words on screen. */
const here = ({size}, unit) => `this ${['row', 'column', 'colour'][Math.floor(unit / size)]}`;

const starsPlaced = ({size}, cells) => `${count(cells, STAR)} of ${plural(size, 'star')} placed.`;

// ------------------------------------------------------------------ Hints

function* choose(items, amount, from = 0) {
  if (amount === 0) { yield []; return; }
  for (let index = from; index <= items.length - amount; index++) {
    for (const rest of choose(items, amount - 1, index + 1)) yield [items[index], ...rest];
  }
}

/**
 * Looks for one simple step that follows from a board without broken rules:
 * put `value` in the `targets` squares.
 */
function findStep(puzzle, cells) {
  const {size, units, unitsOf, neighbours} = puzzle;
  const waiting = units.map(unit => !starsIn(cells, unit).length);
  // A square is open when it is not marked and no placed star rules it out.
  const open = cells.map((value, cell) => value === EMPTY && unitsOf[cell].every(unit => waiting[unit]) &&
    neighbours[cell].every(other => cells[other] !== STAR));
  const openIn = units.map(unit => unit.filter(cell => open[cell]));
  const active = units.map((_, unit) => unit).filter(unit => waiting[unit])
    .sort((a, b) => openIn[a].length - openIn[b].length || b - a);
  const name = unit => unitName(puzzle, unit);

  // 1. Only one place left in a unit.
  for (const unit of active) {
    if (openIn[unit].length !== 1) continue;
    const others = units[unit].filter(cell => cells[cell] === EMPTY && !open[cell]).length;
    return {value: STAR, targets: openIn[unit], context: units[unit], short: `Only place left in ${here(puzzle, unit)}.`, text: others ?
      `The stars you have placed rule out the other blank ${others === 1 ? 'square' : 'squares'} in ${name(unit)}, so its star goes in the outlined square.` :
      `${capital(name(unit))} has only one blank square left, so its star goes there.`};
  }

  // 2. Squares a placed star already rules out, but only for players who
  // are marking those squares as they go, or who are just starting out.
  const placed = cells.map((_, cell) => cell).filter(cell => cells[cell] === STAR);
  if (cells.includes(MARK) || placed.length === 1) {
    for (const star of placed) {
      const targets = neighbours[star].filter(cell => cells[cell] === EMPTY);
      if (targets.length) {
        return {value: MARK, targets, context: [star], short: 'Stars can’t touch.', text: `Stars never touch, so the squares around the star in ${place(size, star)} stay empty.`};
      }
    }
    for (let unit = 0; unit < units.length; unit++) {
      const targets = units[unit].filter(cell => cells[cell] === EMPTY);
      if (!waiting[unit] && targets.length) {
        return {value: MARK, targets, context: units[unit], short: `${capital(here(puzzle, unit))} has its star.`,
          text: `${capital(name(unit))} has its star, so its other squares stay empty.`};
      }
    }
  }

  // 3. One to three units whose stars must fill the same number of lines.
  const kind = unit => Math.floor(unit / size);
  for (const amount of [1, 2, 3]) {
    for (const [from, to] of [[2, 0], [2, 1], [0, 2], [1, 2]]) {
      for (const group of choose(active.filter(unit => kind(unit) === from), amount)) {
        const inside = new Set(group.flatMap(unit => openIn[unit]));
        const across = [...new Set([...inside].map(cell => unitsOf[cell][to]))].sort((a, b) => a - b);
        if (across.length !== amount) continue;
        const targets = across.flatMap(unit => openIn[unit]).filter(cell => !inside.has(cell));
        if (!targets.length) continue;
        const target = listed(across.map(name)), again = listed(across.map(unit => unitName(puzzle, unit, true)));
        const rest = `so the outlined ${targets.length === 1 ? 'square stays' : 'squares stay'} empty.`;
        const fact = `Only the shaded squares in ${listed(group.sort((a, b) => a - b).map(name))} can still hold a star, and they are all in ${target}.`;
        return {value: MARK, targets, context: [...inside],
          short: `${amount === 1 ? 'The star is' : `${amount} stars are`} in the shade.`,
          text: amount === 1 ? `${fact} ${capital(again)} must have its star there, ${rest}` : `${fact} Their stars use up ${again}, ${rest}`};
      }
    }
  }

  // 4. Squares where a star would leave some unit without room.
  for (const unit of active) {
    const blocks = cell => !unitsOf[cell].includes(unit) && openIn[unit].every(other =>
      neighbours[cell].includes(other) || unitsOf[cell].some(shared => unitsOf[other].includes(shared)));
    const targets = cells.map((_, cell) => cell).filter(cell => open[cell] && blocks(cell));
    if (targets.length) {
      return {value: MARK, targets, context: openIn[unit], short: `A star here blocks ${here(puzzle, unit)}.`,
        text: `A star in ${targets.length === 1 ? 'the outlined square' : 'any outlined square'} would leave ${name(unit)} without room, so ${targets.length === 1 ? 'that square stays' : 'those squares stay'} empty.`};
    }
  }
  return null;
}

/** A star or mark that differs from the answer. One that visibly breaks a rule comes first. */
function findMistake(puzzle, cells) {
  const clashing = findProblems(puzzle, cells).cells;
  const wrong = cells.map((_, cell) => cell)
    .filter(cell => cells[cell] === STAR ? !puzzle.answer[cell] : cells[cell] === MARK && puzzle.answer[cell]);
  return wrong.find(cell => clashing.has(cell)) ?? wrong.find(cell => cells[cell] === STAR) ?? wrong[0];
}

function findHint(puzzle, cells) {
  const {size, answer} = puzzle, wrong = findMistake(puzzle, cells);
  let step;
  if (wrong !== undefined) {
    const star = cells[wrong] === STAR;
    step = {value: EMPTY, targets: [wrong], context: [], short: `This ${star ? '★' : '✕'} can’t stay.`,
      text: `The ${star ? 'star' : 'mark'} in ${place(size, wrong)} can’t stay. With it there, the ${star ? 'other stars' : 'stars'} can’t all fit.`};
  } else {
    step = findStep(puzzle, cells);
    if (!step || !step.targets.every(cell => answer[cell] === (step.value === STAR))) {
      const cell = answer.findIndex((star, index) => star && cells[index] !== STAR);
      step = {value: STAR, targets: [cell], context: [], short: 'Tricky one. A star goes here.',
        text: `There is no simple step from here, so this one is a gift: a star goes in ${place(size, cell)}.`};
    }
  }
  const {short, text, targets, context, value} = step;
  return {short, text, targets, context, ...put(puzzle, cells, targets, value)};
}

/** The board with `value` in the given squares, and words that say so. */
function put({size}, cells, targets, value) {
  const next = cells.slice();
  targets.forEach(cell => { next[cell] = value; });
  return {next, spoken: targets.length === 1 ?
    `${['Cleared', 'Marked empty', 'Star placed'][value]}, ${place(size, targets[0])}.` :
    `${plural(targets.length, 'square')} ${value === MARK ? 'marked empty' : 'cleared'}.`};
}

// ------------------------------------------------------------------ Board

function build(page) {
  const {puzzle} = page, {size, regionOf, tones} = puzzle;

  function set(cell, value) {
    if (page.state[cell] === value) return;
    const {next, spoken} = put(puzzle, page.state, [cell], value);
    page.change(next, spoken);
  }

  let start = 0, marked = null; // a drag marks the empty squares it crosses
  const grid = createGrid(page, {
    label: 'Star Battle board',
    regions: regionOf,
    drag: 'sideways',
    cell(node, cell) {
      node.classList.add(`tone-${tones[regionOf[cell]]}`);
      node.append(icon('star', 'M12 1.8l3.05 6.6 7.2.85-5.33 4.93 1.42 7.12L12 17.75 5.66 21.3l1.42-7.12L1.75 9.25l7.2-.85z'),
        markIcon());
    },
    paint(node, cell, {state}) {
      node.classList.toggle('is-star', state[cell] === STAR);
      node.classList.toggle('is-mark', state[cell] === MARK);
      return `${regionName(puzzle, regionOf[cell])}, ${['empty', 'marked empty', 'star'][state[cell]]}`;
    },
    tap: cell => set(cell, (page.state[cell] + 1) % 3),
    stroke: {
      begin(cell) { start = cell; marked = null; },
      move(crossed) {
        marked = (marked || page.state).slice();
        for (const cell of [start, ...crossed]) if (marked[cell] === EMPTY) marked[cell] = MARK;
        page.preview(marked);
      },
      end() {
        const amount = count(marked, MARK) - count(page.state, MARK);
        if (amount) page.change(marked, `${plural(amount, 'square')} marked empty.`); else page.preview(null);
      },
      cancel() { if (marked) page.preview(null); },
    },
    key(key, cell) {
      const value = {s: STAR, x: MARK, m: MARK, Backspace: EMPTY, Delete: EMPTY}[key];
      if (value === undefined) return false;
      set(cell, value);
      return true;
    },
  });
  grid.element.classList.add('star-battle');
  page.board.append(grid.element);
  return {draw: grid.draw, focus: () => grid.focus()};
}

export default {
  api: 1,
  name: 'Star Battle',
  rule: '1 star per row, column and colour. No touching.',
  tip: 'Tap for ✕. Tap again for ★.',
  howTo: [
    'Put 1 star in every row, column and colour.',
    'Stars can’t touch, not even at the corners.',
    '✕ means “no star here”. Drag sideways to mark a few at once.',
  ],
  keys: 'Keyboard: arrows to move, S for ★, X for ✕.',
  keysSpoken: 'Use the arrow keys to move and Space or Enter to change a square. S places a star, X places a mark and Backspace clears the square.',
  read,
  start: ({size}) => Array(size * size).fill(EMPTY),
  save: (puzzle, cells) => cells.join(''),
  restore: ({size}, text) => text.length === size * size && /^[012]+$/.test(text) ? [...text].map(Number) : null,
  isSolved,
  problems: findProblems,
  progress: ({size}, cells) => cells.includes(STAR) ? `★ ${count(cells, STAR)} of ${size}` : '',
  undone(puzzle, before, now) {
    const changed = before.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
    const what = changed.length === 1 ?
      `${capital(place(puzzle.size, changed[0]))} is ${['empty', 'marked empty', 'a star'][before[changed[0]]]} again.` :
      `${plural(changed.length, 'square')} changed back.`;
    return `${what} ${starsPlaced(puzzle, before)}`;
  },
  hint: findHint,
  shareRows: ({size, regionOf, tones}) => Array.from({length: size}, (_, row) =>
    regionOf.slice(row * size, (row + 1) * size).map(region => TONES[tones[region]].square).join('')),
  build,
};
