// Mini Sudoku: every row, column and box holds each number once.
// sudoku() makes the game from any kind of area, so that a sudoku with other
// areas can import it instead of repeating it.
import {areNumbers, capital, createGrid, need, numberButtons, place, plural} from '../kit.js';

// ------------------------------------------------------------------ Any sudoku

/**
 * words: name, rule, howTo as in README.md, and area ('box'), what an area is called.
 * readAreas(data): the area number of every square, 0 to size - 1, or throws.
 * shareRows(puzzle): as in README.md.
 */
export function sudoku({name, rule, howTo, area, readAreas, shareRows}) {
  const here = ({size}, unit) => `this ${['row', 'column', area][Math.floor(unit / size)]}`;

  function unitName({size, units}, unit) {
    const kind = Math.floor(unit / size);
    return kind < 2 ? `${kind ? 'column' : 'row'} ${unit % size + 1}` : `the ${area} around ${place(size, units[unit][size >> 1])}`;
  }

  // ---------------------------------------------------------------- Puzzle

  function read(data) {
    const {size, givens, answer} = data;
    need(size >= 4 && size <= 9, 'size');
    need(areNumbers(givens, size * size, 0, size), 'givens');
    need(areNumbers(answer, size * size, 1, size) && givens.every((given, cell) => !given || given === answer[cell]), 'answer');
    const areaOf = readAreas(data);
    // Units 0..size-1 are rows, then columns, then areas.
    const units = Array.from({length: size * 3}, () => []);
    const unitsOf = areaOf.map((own, cell) => [Math.floor(cell / size), size + cell % size, 2 * size + own]);
    unitsOf.forEach((own, cell) => own.forEach(unit => units[unit].push(cell)));
    need(units.every(unit => unit.length === size), 'areas');
    const puzzle = {size, givens, answer, areaOf, units, unitsOf,
      peers: unitsOf.map((own, cell) => [...new Set(own.flatMap(unit => units[unit]))].filter(other => other !== cell))};
    need(isSolved(puzzle, answer), 'answer');
    return puzzle;
  }

  const isSolved = (puzzle, cells) => cells.every(number => number > 0) && !findProblems(puzzle, cells).cells.size;

  /** Finds every number that is twice in a row, column or area. */
  function findProblems(puzzle, cells) {
    const wrong = new Set();
    let short = '', text = '';
    puzzle.units.forEach((unit, index) => {
      for (let number = 1; number <= puzzle.size; number++) {
        const same = unit.filter(cell => cells[cell] === number);
        if (same.length < 2) continue;
        same.forEach(cell => wrong.add(cell));
        if (short) continue;
        const what = `${same.length === 2 ? 'two' : 'too many'} ${number}s`;
        short = `${capital(what)} in ${here(puzzle, index)}.`;
        text = `${capital(unitName(puzzle, index))} has ${what}.`;
      }
    });
    return {cells: wrong, short, text};
  }

  // ---------------------------------------------------------------- Hints

  /** Looks for one number that follows from a correct board: {cell, number, context, short, text}. */
  function findStep(puzzle, cells) {
    const {size, units, unitsOf, peers} = puzzle;
    const fits = (cell, number) => !cells[cell] && peers[cell].every(other => cells[other] !== number);
    const numbers = Array.from({length: size}, (_, index) => index + 1);

    // 1. The last empty square of a unit.
    for (const [index, unit] of units.entries()) {
      const blank = unit.filter(cell => !cells[cell]);
      if (blank.length !== 1) continue;
      const number = numbers.find(value => fits(blank[0], value));
      return {cell: blank[0], number, context: unit, short: `Only ${number} is missing in ${here(puzzle, index)}.`,
        text: `${capital(unitName(puzzle, index))} has one empty square left. Only ${number} is missing.`};
    }

    // 2. The only place for a number in an area, then in a row or column.
    const onlyPlace = from => {
      for (let index = from; index < from + size; index++) {
        for (const number of numbers) {
          const places = units[index].filter(cell => fits(cell, number));
          if (places.length !== 1) continue;
          // Shade the unit and the same numbers that rule out its other squares.
          const seen = cells.map((_, cell) => cell).filter(cell => cells[cell] === number && !unitsOf[cell].includes(index) &&
            units[index].some(other => !cells[other] && peers[other].includes(cell)));
          return {cell: places[0], number, context: [...units[index], ...seen], short: `The only place for ${number} in ${here(puzzle, index)}.`,
            text: `There is only one place left for ${number} in ${unitName(puzzle, index)}.`};
        }
      }
      return null;
    };

    // 3. The only number that fits in a square.
    const onlyNumber = () => {
      for (let cell = 0; cell < size * size; cell++) {
        const left = numbers.filter(number => fits(cell, number));
        if (left.length !== 1) continue;
        return {cell, number: left[0], context: peers[cell].filter(other => cells[other]), short: `Only ${left[0]} fits here.`,
          text: `The shaded numbers rule out everything except ${left[0]} in ${place(size, cell)}.`};
      }
      return null;
    };
    return onlyPlace(2 * size) || onlyNumber() || onlyPlace(0) || onlyPlace(size);
  }

  function findHint(puzzle, cells) {
    const {size, answer} = puzzle, clashing = findProblems(puzzle, cells).cells;
    const wrong = cells.map((_, cell) => cell).filter(cell => cells[cell] && cells[cell] !== answer[cell]);
    if (wrong.length) {
      const cell = wrong.find(other => clashing.has(other)) ?? wrong[0], number = cells[cell];
      return {short: `This ${number} can’t stay.`, text: `The ${number} in ${place(size, cell)} is not right.`,
        targets: [cell], context: [], ...put(puzzle, cells, cell, 0)};
    }
    let step = findStep(puzzle, cells);
    if (!step || step.number !== answer[step.cell]) {
      const cell = cells.indexOf(0), number = answer[cell];
      step = {cell, number, context: [], short: `Tricky one. ${number} goes here.`,
        text: `There is no simple step from here, so this one is a gift: ${number} goes in ${place(size, cell)}.`};
    }
    const {cell, number, context, short, text} = step;
    return {short, text, targets: [cell], context, ...put(puzzle, cells, cell, number)};
  }

  /** The board with `number` in a square (0 empties it), and words that say so. */
  function put({size}, cells, cell, number) {
    const next = cells.slice();
    next[cell] = number;
    return {next, spoken: `${number ? `${number} placed` : 'Erased'}, ${place(size, cell)}.`};
  }

  // ---------------------------------------------------------------- Board

  /** The chosen square is the square with the keyboard focus, so one marker does for all. */
  function build(page) {
    const {puzzle} = page, {size, givens, areaOf} = puzzle;
    let shown = null; // the hint that last moved the chosen square

    function set(number) {
      const cell = grid.focused;
      if (givens[cell] || page.state[cell] === number) return;
      const {next, spoken} = put(puzzle, page.state, cell, number);
      page.change(next, spoken);
    }

    const grid = createGrid(page, {
      label: `${name} board`,
      first: Math.max(0, page.state.indexOf(0)),
      regions: areaOf,
      cell(node, cell) { node.classList.toggle('given', givens[cell] > 0); },
      paint(node, cell, {state, solved, hint}) {
        const number = state[cell], chosen = !solved && cell === grid.focused;
        node.textContent = number || '';
        node.classList.toggle('chosen', chosen);
        node.classList.toggle('same', !solved && !hint && !chosen && number > 0 && number === state[grid.focused]);
        node.setAttribute('aria-selected', String(chosen));
        return `${number || 'empty'}${givens[cell] ? ', fixed' : ''}`;
      },
      tap() {}, // a tap only chooses the square
      select: () => page.redraw(),
      key(key) {
        const number = {Backspace: 0, Delete: 0}[key] ?? (/^[0-9]$/.test(key) ? Number(key) : -1);
        if (number < 0 || number > size) return false;
        set(number);
        return true;
      },
    });
    const buttons = numberButtons(page, size, set);
    grid.element.classList.add('sudoku');
    page.board.append(grid.element);
    page.extras.append(buttons);

    return {
      draw(view) {
        if (view.hint && view.hint !== shown) grid.moveTo(view.hint.targets[0]);
        shown = view.hint;
        grid.draw(view);
        const fixed = givens[grid.focused] > 0;
        [...buttons.children].forEach(button => button.setAttribute('aria-disabled', String(fixed)));
      },
      focus: () => grid.focus(),
    };
  }

  return {
    api: 1,
    name,
    rule,
    tip: 'Tap a square, then a number.',
    howTo,
    keys: 'Keyboard: arrows to move, a number to fill, Backspace to erase.',
    keysSpoken: 'Use the arrow keys to move. Type a number to fill a square and press Backspace to erase it.',
    read,
    start: ({givens}) => givens.slice(),
    save: (puzzle, cells) => cells.join(''),
    restore({size, givens}, text) {
      const cells = /^\d+$/.test(text) ? [...text].map(Number) : [];
      return areNumbers(cells, size * size, 0, size) && givens.every((given, cell) => !given || given === cells[cell]) ? cells : null;
    },
    isSolved,
    problems: findProblems,
    progress: ({givens}, cells) => cells.some((number, cell) => number && !givens[cell]) ? `${cells.filter(number => !number).length} left` : '',
    undone({size}, before, now) {
      const changed = before.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
      return changed.length === 1 ? `${capital(place(size, changed[0]))} is ${before[changed[0]] || 'empty'} again.` :
        `${plural(changed.length, 'square')} changed back.`;
    },
    hint: findHint,
    shareRows,
    build,
  };
}

// ------------------------------------------------------------------ Mini Sudoku

export default sudoku({
  name: 'Mini Sudoku',
  rule: 'No repeats in a row, column or box.',
  howTo: [
    'Fill every empty square.',
    'No number twice in a row, column or box.',
    'The shaded numbers are fixed.',
  ],
  area: 'box',
  readAreas({size, boxRows, boxColumns}) {
    need(Number.isInteger(boxRows) && Number.isInteger(boxColumns) && boxRows > 0 && boxRows * boxColumns === size, 'boxes');
    return Array.from({length: size * size}, (_, cell) =>
      Math.floor(Math.floor(cell / size) / boxRows) * boxRows + Math.floor(cell % size / boxColumns));
  },
  shareRows: ({size, givens}) => Array.from({length: size}, (_, row) =>
    givens.slice(row * size, (row + 1) * size).map(given => given ? '🟩' : '⬜').join('')),
});
