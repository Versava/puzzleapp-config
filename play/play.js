(() => {
  'use strict';

  const DATA_URL = '/play/puzzles.json';
  const STORAGE_KEY = 'daily-pause-star-battle';
  const STREAK_KEY = 'daily-pause-star-battle-streak';
  const PAGE_URL = 'https://puzzle.versava.net/play/';
  const FIRST_DAY = '2026-12-22'; // puzzle #1
  const EMPTY = 0, MARK = 1, STAR = 2;
  const TONES = ['green', 'yellow', 'blue', 'peach', 'lilac', 'pink', 'white', 'sand', 'grey', 'teal'];
  // The same colours for a shared result. The boards have at most seven regions.
  const SQUARES = ['🟩', '🟨', '🟦', '🟧', '🟪', '🟥', '⬜', '🟫', '⬛', '🔳'];

  // ---------------------------------------------------------------- Puzzle

  /** Turns one entry of puzzles.json into the board geometry, or throws. */
  function readPuzzle(entry) {
    const size = entry && entry.size, stars = entry && entry.stars, text = entry && entry.regions;
    if (!Number.isInteger(size) || size < 4 || size > 16 || !Number.isInteger(stars) || stars < 1 ||
        typeof text !== 'string' || text.length !== size * size || !/^[A-Z]+$/.test(text)) throw new Error('Invalid puzzle');
    const letters = [...new Set(text)];
    if (letters.length !== size) throw new Error('Invalid regions');
    const regionOf = [...text].map(letter => letters.indexOf(letter));
    // Units 0..size-1 are rows, then columns, then regions.
    const units = Array.from({length: size * 3}, () => []);
    const unitsOf = [], neighbours = [];
    for (let cell = 0; cell < size * size; cell++) {
      const row = Math.floor(cell / size), column = cell % size;
      unitsOf.push([row, size + column, 2 * size + regionOf[cell]]);
      unitsOf[cell].forEach(unit => units[unit].push(cell));
      const around = [];
      for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
        for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) {
          if (r !== row || c !== column) around.push(r * size + c);
        }
      }
      neighbours.push(around);
    }
    const puzzle = {size, stars, text, letters, regionOf, units, unitsOf, neighbours};
    puzzle.tones = chooseTones(puzzle);
    return puzzle;
  }

  /** Gives each region a colour that no touching region has. */
  function chooseTones({size, regionOf, neighbours}) {
    const touching = Array.from({length: size}, () => new Set());
    regionOf.forEach((region, cell) => neighbours[cell].forEach(other => touching[region].add(regionOf[other])));
    const tones = [], used = TONES.map(() => 0);
    for (let region = 0; region < size; region++) {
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

  /** Finds every broken rule from the stars on the board alone. */
  function findClashes(puzzle, cells) {
    const clashing = new Set(), full = [];
    let touching = false;
    puzzle.units.forEach((unit, index) => {
      const placed = unit.filter(cell => cells[cell] === STAR);
      if (placed.length > puzzle.stars) {
        full.push({unit: index, count: placed.length});
        placed.forEach(cell => clashing.add(cell));
      }
    });
    cells.forEach((value, cell) => {
      if (value === STAR && puzzle.neighbours[cell].some(other => cells[other] === STAR)) {
        touching = true;
        clashing.add(cell);
      }
    });
    return {clashing, full, touching};
  }

  function isSolved(puzzle, cells) {
    return puzzle.units.every(unit => unit.filter(cell => cells[cell] === STAR).length === puzzle.stars) &&
      findClashes(puzzle, cells).clashing.size === 0;
  }

  // ---------------------------------------------------------------- Solver

  /**
   * Finds one way to finish the board, keeping every given star and leaving
   * every given mark empty. Returns a list of star flags, null when there is
   * no way, or undefined when the search was stopped to stay quick.
   */
  function finish(puzzle, cells) {
    const {units, unitsOf, neighbours, stars} = puzzle;
    const OPEN = 0, OUT = 1, IN = 2;
    let steps = 0, stopped = false;

    function apply(state, work) {
      while (work.length) {
        const [cell, value] = work.pop();
        if (state.at[cell] === value) continue;
        if (state.at[cell] !== OPEN) return false;
        state.at[cell] = value;
        if (value === IN) neighbours[cell].forEach(other => work.push([other, OUT]));
        for (const unit of unitsOf[cell]) {
          state.open[unit]--;
          if (value === IN) state.need[unit]--;
          const need = state.need[unit], open = state.open[unit];
          if (need < 0 || open < need) return false;
          if (open > 0 && (need === 0 || need === open)) {
            const forced = need === 0 ? OUT : IN;
            units[unit].forEach(other => { if (state.at[other] === OPEN) work.push([other, forced]); });
          }
        }
      }
      return true;
    }

    function search(state) {
      if (++steps > 100000) { stopped = true; return null; }
      let best = -1;
      state.need.forEach((need, unit) => {
        if (need > 0 && (best < 0 || state.open[unit] - need < state.open[best] - state.need[best])) best = unit;
      });
      if (best < 0) return state.at.map(value => value === IN);
      const cell = units[best].find(other => state.at[other] === OPEN);
      for (const value of [IN, OUT]) {
        const next = {at: state.at.slice(), need: state.need.slice(), open: state.open.slice()};
        const found = apply(next, [[cell, value]]) ? search(next) : null;
        if (found || stopped) return found;
      }
      return null;
    }

    const start = {at: cells.map(() => OPEN), need: units.map(() => stars), open: units.map(unit => unit.length)};
    const given = [];
    cells.forEach((value, cell) => { if (value !== EMPTY) given.push([cell, value === STAR ? IN : OUT]); });
    const found = apply(start, given) ? search(start) : null;
    return stopped ? undefined : found;
  }

  // ---------------------------------------------------------------- Hints

  const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  const listed = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  const place = (puzzle, cell) => `row ${Math.floor(cell / puzzle.size) + 1}, column ${cell % puzzle.size + 1}`;
  const capital = text => text[0].toUpperCase() + text.slice(1);

  function regionName(puzzle, region) {
    const tone = puzzle.tones[region];
    const same = puzzle.tones.map((_, index) => index).filter(index => puzzle.tones[index] === tone);
    return `${TONES[tone]} region${same.length > 1 ? ` ${same.indexOf(region) + 1}` : ''}`;
  }

  /** The square nearest the middle of a region, to say where the region is. */
  function middleOf(puzzle, region) {
    const cells = puzzle.units[2 * puzzle.size + region];
    const average = part => cells.reduce((sum, cell) => sum + part(cell), 0) / cells.length;
    const row = average(cell => Math.floor(cell / puzzle.size)), column = average(cell => cell % puzzle.size);
    const distance = cell => (Math.floor(cell / puzzle.size) - row) ** 2 + (cell % puzzle.size - column) ** 2;
    return cells.reduce((best, cell) => distance(cell) < distance(best) ? cell : best);
  }

  /** Colour alone is not enough to find a region, so its name also says where it is. */
  function unitName(puzzle, unit, short = false) {
    const kind = Math.floor(unit / puzzle.size), index = unit % puzzle.size;
    if (kind < 2) return `${kind ? 'column' : 'row'} ${index + 1}`;
    return `the ${regionName(puzzle, index)}${short ? '' : ` (around ${place(puzzle, middleOf(puzzle, index))})`}`;
  }

  /** A unit the board already shades, for the few words on screen. */
  const here = (puzzle, unit) => `this ${['row', 'column', 'colour'][Math.floor(unit / puzzle.size)]}`;

  /** All ways to choose `count` cells that do not touch each other. */
  function spread(puzzle, cells, count, limit) {
    const found = [];
    const add = (from, chosen) => {
      if (chosen.length === count) { found.push(chosen); return; }
      for (let index = from; index < cells.length && found.length < limit; index++) {
        if (!chosen.some(cell => puzzle.neighbours[cell].includes(cells[index]))) add(index + 1, [...chosen, cells[index]]);
      }
    };
    add(0, []);
    return found;
  }

  function* choose(items, count, from = 0) {
    if (count === 0) { yield []; return; }
    for (let index = from; index <= items.length - count; index++) {
      for (const rest of choose(items, count - 1, index + 1)) yield [items[index], ...rest];
    }
  }

  /**
   * Looks for one simple step that follows from the board. A step is
   * {short, text, value, targets, context}: put `value` in the `targets` cells.
   * `short` is shown beside the board, which outlines and shades the squares.
   * `text` says the same in full for screen readers.
   * The board must not break a rule.
   */
  function findStep(puzzle, cells) {
    const {size, stars, units, unitsOf, neighbours} = puzzle;
    const need = units.map(unit => stars - unit.filter(cell => cells[cell] === STAR).length);
    // A square is open when it is not marked and no placed star rules it out.
    const open = cells.map((value, cell) => value === EMPTY && unitsOf[cell].every(unit => need[unit] > 0) &&
      neighbours[cell].every(other => cells[other] !== STAR));
    const openIn = units.map(unit => unit.filter(cell => open[cell]));
    const active = units.map((_, unit) => unit).filter(unit => need[unit] > 0)
      .sort((a, b) => openIn[a].length - openIn[b].length || b - a);
    const name = unit => unitName(puzzle, unit);

    // 1. Only just enough room left for a unit's stars.
    for (const unit of active) {
      const left = openIn[unit];
      if (left.length === need[unit]) {
        const others = units[unit].filter(cell => cells[cell] === EMPTY && !open[cell]).length;
        const one = left.length === 1;
        return {value: STAR, targets: left, context: units[unit], short: `Only ${one ? 'place' : 'places'} left in ${here(puzzle, unit)}.`, text: others ?
          `The stars you have placed rule out the other blank ${others === 1 ? 'square' : 'squares'} in ${name(unit)}, so its ${one ? 'star goes in the outlined square' : 'stars go in the outlined squares'}.` :
          `${capital(name(unit))} has only ${one ? 'one blank square' : `${left.length} blank squares`} left, so its ${one ? 'star goes' : 'stars go'} there.`};
      }
      if (need[unit] > 1 && left.length <= 12) {
        const ways = spread(puzzle, left, need[unit], 400);
        const always = left.filter(cell => ways.length && ways.length < 400 && ways.every(way => way.includes(cell)));
        if (always.length) {
          return {value: STAR, targets: always, context: units[unit], short: `${need[unit]} stars only fit in ${here(puzzle, unit)} this way.`,
            text: `${capital(name(unit))} still needs ${need[unit]} stars. Every way to fit them without touching uses the outlined ${always.length === 1 ? 'square' : 'squares'}.`};
        }
      }
    }

    // 2. Squares a placed star already rules out, but only for players who
    // are marking those squares as they go, or who are just starting out.
    const placed = cells.map((_, cell) => cell).filter(cell => cells[cell] === STAR);
    if (cells.includes(MARK) || placed.length === 1) {
      for (const star of placed) {
        const targets = neighbours[star].filter(cell => cells[cell] === EMPTY);
        if (targets.length) {
          return {value: MARK, targets, context: [star], short: 'Stars can’t touch.', text: `Stars never touch, so the squares around the star in ${place(puzzle, star)} stay empty.`};
        }
      }
      for (let unit = 0; unit < units.length; unit++) {
        const targets = units[unit].filter(cell => cells[cell] === EMPTY);
        if (need[unit] === 0 && targets.length) {
          return {value: MARK, targets, context: units[unit], short: `${capital(here(puzzle, unit))} is full.`,
            text: `${capital(name(unit))} has ${stars === 1 ? 'its star' : `all ${stars} of its stars`}, so its other squares stay empty.`};
        }
      }
    }

    // 3. One to three units whose stars must fill the same number of lines.
    const kind = unit => Math.floor(unit / size);
    for (const count of [1, 2, 3]) {
      for (const [from, to] of [[2, 0], [2, 1], [0, 2], [1, 2]]) {
        for (const group of choose(active.filter(unit => kind(unit) === from), count)) {
          const inside = new Set(group.flatMap(unit => openIn[unit]));
          const across = [...new Set([...inside].map(cell => unitsOf[cell][to]))];
          const total = list => list.reduce((sum, unit) => sum + need[unit], 0);
          if (across.length > 3 || total(across) !== total(group)) continue;
          const targets = across.flatMap(unit => openIn[unit]).filter(cell => !inside.has(cell));
          if (!targets.length) continue;
          across.sort((a, b) => a - b);
          const target = listed(across.map(name)), again = listed(across.map(unit => unitName(puzzle, unit, true)));
          const rest = `so the outlined ${targets.length === 1 ? 'square stays' : 'squares stay'} empty.`;
          const fact = `Only the shaded squares in ${listed(group.sort((a, b) => a - b).map(name))} can still hold a star, and they are all in ${target}.`;
          const held = total(group);
          return {value: MARK, targets, context: [...inside],
            short: `${held === 1 ? 'The star is' : `${held} stars are`} in the shaded squares, not ${targets.length === 1 ? 'this one' : 'these'}.`, text: count === 1 && across.length === 1 ?
            `${fact} ${capital(again)} must have its ${need[group[0]] === 1 ? 'star' : 'stars'} there, ${rest}` :
            `${fact} Their stars use up ${again}, ${rest}`};
        }
      }
    }

    // 4. Squares where a star would leave some unit without enough room.
    for (const unit of active) {
      const targets = [];
      open.forEach((isOpen, cell) => {
        if (!isOpen) return;
        const own = unitsOf[cell].includes(unit);
        const wanted = need[unit] - (own ? 1 : 0);
        if (wanted === 0) return;
        const left = openIn[unit].filter(other => other !== cell && !neighbours[cell].includes(other) &&
          !unitsOf[cell].some(shared => need[shared] === 1 && unitsOf[other].includes(shared)));
        if (!spread(puzzle, left, wanted, 1).length) targets.push(cell);
      });
      if (targets.length) {
        return {value: MARK, targets, context: openIn[unit], short: `A star here leaves no room in ${here(puzzle, unit)}.`,
          text: `A star in ${targets.length === 1 ? 'the outlined square' : 'any outlined square'} would leave ${name(unit)} without enough room, so ${targets.length === 1 ? 'that square stays' : 'those squares stay'} empty.`};
      }
    }
    return null;
  }

  /** Finds the first star or mark that makes the puzzle impossible to finish. */
  function findMistake(puzzle, cells, clashing) {
    const kept = cells.map(() => EMPTY);
    let answer = finish(puzzle, kept);
    if (!answer) return null;
    const stars = [], marks = [];
    cells.forEach((value, cell) => { if (value === STAR) stars.push(cell); else if (value === MARK) marks.push(cell); });
    // Trust stars that break no rule first, so the odd one out is found.
    stars.sort((a, b) => clashing.has(a) - clashing.has(b));
    for (const cell of [...stars, ...marks]) {
      kept[cell] = cells[cell];
      if (answer[cell] === (cells[cell] === STAR)) continue;
      const next = finish(puzzle, kept);
      if (next === undefined) return null;
      if (next === null) return cell;
      answer = next;
    }
    return null;
  }

  function findHint(puzzle, cells) {
    const answer = finish(puzzle, cells);
    if (!answer) {
      const {clashing} = findClashes(puzzle, cells);
      const cell = answer === null ? findMistake(puzzle, cells, clashing) : null;
      if (cell === null) return null;
      const what = cells[cell] === STAR ? 'star' : 'mark';
      return {value: EMPTY, targets: [cell], context: [], short: `This ${what === 'star' ? '★' : '✕'} can’t stay.`,
        text: `The ${what} in ${place(puzzle, cell)} can’t stay. With it there, the ${what === 'star' ? 'other stars' : 'stars'} can’t all fit.`};
    }
    const step = findStep(puzzle, cells);
    if (step && step.targets.every(cell => answer[cell] === (step.value === STAR))) return step;
    const cell = answer.findIndex((star, index) => star && cells[index] !== STAR);
    return cell < 0 ? null : {value: STAR, targets: [cell], context: [], short: 'Tricky one. A star goes here.',
      text: `There is no simple step from here, so this one is a gift: a star goes in ${place(puzzle, cell)}.`};
  }

  // ---------------------------------------------------------------- Dates

  const dayNumber = date => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const dayKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');

  const dayOf = key => { const [year, month, day] = key.split('-').map(Number); return dayNumber(new Date(year, month - 1, day)); };

  /** Everybody has the same board on the same date, so its number can be compared. */
  function puzzleNumber(day) {
    const number = dayOf(day) - dayOf(FIRST_DAY) + 1;
    return number > 0 ? `#${number}` : '';
  }

  function puzzleFor(data, date) {
    const [year, month, day] = data.start.split('-').map(Number);
    const count = data.puzzles.length;
    const days = dayNumber(date) - dayNumber(new Date(year, month - 1, day));
    return readPuzzle(data.puzzles[((days % count) + count) % count]);
  }

  function spokenTime(milliseconds) {
    const seconds = Math.max(1, Math.round(milliseconds / 1000));
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60);
    if (hours) return listed([plural(hours, 'hour'), ...(minutes ? [plural(minutes, 'minute')] : [])]);
    return listed([...(minutes ? [plural(minutes, 'minute')] : []), ...(seconds % 60 ? [plural(seconds % 60, 'second')] : [])]);
  }

  function clockTime(milliseconds) {
    const seconds = Math.max(1, Math.round(milliseconds / 1000));
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60];
    if (!parts[0]) parts.shift();
    return parts.map((part, index) => index ? String(part).padStart(2, '0') : part).join(':');
  }

  // ---------------------------------------------------------------- Page

  const $ = id => document.getElementById(id);
  const board = $('board');
  let data = null;
  let game = null; // {puzzle, day, cells, elapsed, hints, solved, history, streak}
  let cellNodes = [];
  let focused = 0;
  let hint = null;
  let watchFrom = null; // when the current visible stretch began

  function announce(text) {
    const live = $('live');
    // A changed ending makes screen readers repeat identical messages.
    live.textContent = live.textContent === text ? `${text}\u00a0` : text;
  }

  function elapsed() {
    return game.elapsed + (watchFrom === null ? 0 : performance.now() - watchFrom);
  }

  function pauseClock() {
    if (!game) return;
    game.elapsed = elapsed();
    watchFrom = null;
  }

  function runClock() {
    if (game && !game.solved && watchFrom === null && !document.hidden) watchFrom = performance.now();
  }

  function save() {
    // An older board left open must never replace today's saved progress.
    if (!game || game.day !== dayKey(new Date())) return;
    // Nor may another tab's unfinished board replace a solved one.
    if (!game.solved && restore(game.puzzle, game.day).solved) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({day: game.day, regions: game.puzzle.text, stars: game.puzzle.stars,
        cells: game.cells.join(''), elapsed: Math.round(elapsed()), hints: game.hints}));
    } catch { /* The puzzle works without saved progress. */ }
  }

  function restore(puzzle, day) {
    const fresh = {puzzle, day, cells: Array(puzzle.size ** 2).fill(EMPTY), elapsed: 0, hints: 0, solved: false, history: []};
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved) return fresh;
      if (saved.day !== day || saved.regions !== puzzle.text || saved.stars !== puzzle.stars ||
          typeof saved.cells !== 'string' || saved.cells.length !== puzzle.size ** 2 || !/^[012]+$/.test(saved.cells)) {
        localStorage.removeItem(STORAGE_KEY);
        return fresh;
      }
      fresh.cells = [...saved.cells].map(Number);
      if (Number.isFinite(saved.elapsed) && saved.elapsed > 0) fresh.elapsed = saved.elapsed;
      if (Number.isInteger(saved.hints) && saved.hints > 0) fresh.hints = saved.hints;
      fresh.solved = isSolved(puzzle, fresh.cells);
    } catch { /* Blocked or damaged storage: start fresh. */ }
    return fresh;
  }

  /** Days in a row with a solved puzzle, counted up to `day`. */
  function readStreak(day) {
    try {
      const {last, days} = JSON.parse(localStorage.getItem(STREAK_KEY));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(last) || !Number.isInteger(days) || days < 1) return {gap: Infinity, days: 0};
      const gap = dayOf(day) - dayOf(last);
      // -1: yesterday's board, finished in an old tab or after flying west.
      return {gap, days: gap >= -1 && gap <= 1 ? days : 0};
    } catch {
      return {gap: Infinity, days: 0};
    }
  }

  /** Counts a solved day once, also when its board is opened again. */
  function countDay(day) {
    const {gap, days} = readStreak(day);
    if (gap === 0 || gap === -1) return Math.max(1, days);
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify({last: day, days: days + 1}));
    } catch { /* The streak is a bonus. */ }
    return days + 1;
  }

  function buildBoard() {
    const {size, regionOf, tones} = game.puzzle;
    board.replaceChildren();
    board.dataset.size = size;
    board.setAttribute('role', 'grid');
    board.setAttribute('aria-label', `Star Battle board, ${size} rows by ${size} columns`);
    cellNodes = [];
    const svg = (name, d) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      node.setAttribute('class', name);
      node.setAttribute('viewBox', '0 0 24 24');
      node.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      node.append(path);
      return node;
    };
    for (let row = 0; row < size; row++) {
      const line = document.createElement('div');
      line.setAttribute('role', 'row');
      for (let column = 0; column < size; column++) {
        const cell = row * size + column;
        const node = document.createElement('div');
        node.setAttribute('role', 'gridcell');
        node.dataset.cell = cell;
        node.classList.add('cell', `tone-${tones[regionOf[cell]]}`);
        node.classList.toggle('first-row', row === 0);
        node.classList.toggle('first-column', column === 0);
        node.classList.toggle('edge-top', row > 0 && regionOf[cell] !== regionOf[cell - size]);
        node.classList.toggle('edge-left', column > 0 && regionOf[cell] !== regionOf[cell - 1]);
        node.append(svg('star', 'M12 1.8l3.05 6.6 7.2.85-5.33 4.93 1.42 7.12L12 17.75 5.66 21.3l1.42-7.12L1.75 9.25l7.2-.85z'),
          svg('mark', 'M4 4l16 16M20 4L4 20'));
        line.append(node);
        cellNodes.push(node);
      }
      board.append(line);
    }
    focused = 0;
  }

  const starsPlaced = () => `${game.cells.filter(value => value === STAR).length} of ${plural(game.puzzle.size * game.puzzle.stars, 'star')} placed.`;

  /** The few words on screen; the board marks the squares. */
  function clashShort({clashing, full, touching}) {
    if (!clashing.size) return '';
    return touching ? 'Stars can’t touch.' : `Too many stars in ${here(game.puzzle, full[0].unit)}.`;
  }

  function clashText({clashing, full, touching}) {
    if (!clashing.size) return '';
    if (touching) return 'Two stars are touching. They need a little space, corners included.';
    const {unit, count} = full[0];
    return `${capital(unitName(game.puzzle, unit))} has ${count} stars, but it needs only ${game.puzzle.stars}.`;
  }

  function draw() {
    const {puzzle, cells, solved} = game;
    const clashes = findClashes(puzzle, cells);
    cellNodes.forEach((node, cell) => {
      const clash = clashes.clashing.has(cell);
      const state = cells[cell] === STAR ? `star${clash ? ', breaks a rule' : ''}` : cells[cell] === MARK ? 'marked empty' : 'empty';
      const label = `${capital(place(puzzle, cell))}, ${regionName(puzzle, puzzle.regionOf[cell])}, ${state}`;
      if (node.getAttribute('aria-label') !== label) node.setAttribute('aria-label', label);
      node.tabIndex = cell === focused ? 0 : -1;
      node.classList.toggle('is-star', cells[cell] === STAR);
      node.classList.toggle('is-mark', cells[cell] === MARK);
      node.classList.toggle('clash', clash);
      node.classList.toggle('hint-target', !!hint && hint.targets.includes(cell));
      node.classList.toggle('hint-context', !!hint && hint.context.includes(cell) && !hint.targets.includes(cell));
    });
    board.classList.toggle('solved', solved);
    board.setAttribute('aria-readonly', String(solved));
    $('controls').hidden = solved;
    $('controls').classList.remove('waiting');
    $('done').hidden = !solved;
    $('undo').setAttribute('aria-disabled', String(!game.history.length));
    $('clear').setAttribute('aria-disabled', String(cells.every(value => value === EMPTY)));
    $('apply-hint').hidden = !hint;
    $('message-text').textContent = hint ? hint.short : clashShort(clashes) ||
      (cells.includes(STAR) ? `★ ${cells.filter(value => value === STAR).length} of ${puzzle.size * puzzle.stars}` : 'Tap for ✕. Tap again for ★.');
    if (solved) {
      drawDate();
      const stats = $('done-stats'); // missing for a moment while a new version goes live
      if (stats) {
        stats.textContent = statsLine();
        stats.setAttribute('aria-label', spokenStats());
      }
    }
    return clashes;
  }

  // No-break spaces (\u00a0) keep each picture beside its words.
  const statsLine = () => [`⏱️\u00a0${clockTime(game.elapsed)}`,
    game.hints ? `💡\u00a0${plural(game.hints, 'hint').replace(' ', '\u00a0')}` : '✨\u00a0No\u00a0hints',
    ...(game.streak > 1 ? [`🔥\u00a0${game.streak}\u00a0days`] : [])].join('  ');
  const spokenStats = () => `${capital(spokenTime(game.elapsed))}, ${game.hints ? plural(game.hints, 'hint') : 'no hints'}, ${plural(game.streak, 'day')} in a row.`;

  /** The result as a message to send. It shows the board, never the stars. */
  function shareText() {
    const {size, regionOf, tones} = game.puzzle;
    const rows = Array.from({length: size}, (_, row) =>
      regionOf.slice(row * size, (row + 1) * size).map(region => SQUARES[tones[region]]).join(''));
    return [`Star Battle ${puzzleNumber(game.day)}`.trim(), statsLine().replaceAll('\u00a0', ' '), '', ...rows, '',
      `Beat ${clockTime(game.elapsed)}? 👉 ${PAGE_URL}`].join('\n');
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* Older browsers, or no permission: use the older way. */ }
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.className = 'visually-hidden';
    document.body.append(box);
    box.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* Nothing was copied. */ }
    box.remove();
    return copied;
  }

  let shareTimer = 0;

  async function share() {
    if (!game || !game.solved) return;
    const button = $('share'), text = shareText();
    // Phones and tablets open the share sheet. A computer copies the text.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({text});
        return;
      } catch (error) {
        // Closed without sending, or a second tap while the sheet opens.
        if (error.name === 'AbortError' || error.name === 'InvalidStateError') return;
      }
    }
    const copied = await copy(text);
    button.focus({preventScroll: true});
    button.textContent = copied ? 'Copied ✓' : 'Couldn’t copy';
    announce(copied ? 'Result copied. You can paste it into a message.' : 'The result could not be copied.');
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => { button.textContent = 'Share'; }, 2500);
  }

  function drawDate() {
    const [year, month, day] = game.day.split('-').map(Number);
    const date = new Date(year, month - 1, day).toLocaleDateString('en-GB', {day: 'numeric', month: 'long'});
    $('puzzle-date').textContent = [date, puzzleNumber(game.day)].filter(Boolean).join(' · ');
    if (game.solved || game.streak < 2) return;
    const streak = document.createElement('span');
    streak.setAttribute('role', 'img');
    streak.setAttribute('aria-label', `${game.streak} days in a row`);
    streak.textContent = `🔥 ${game.streak} days`;
    $('puzzle-date').prepend(streak, ' · ');
  }

  /** Changes cells as one step that Undo can take back. */
  function change(cells, spoken, remember = true) {
    if (game.solved) return;
    if (remember) game.history.push(game.cells);
    game.cells = cells;
    hint = null;
    if (isSolved(game.puzzle, cells)) {
      pauseClock();
      game.solved = true;
      game.streak = countDay(game.day);
    }
    const clashes = draw();
    save();
    if (game.solved) {
      checkDate();
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('done-title').focus({preventScroll: true});
      document.querySelector('.app-card').scrollIntoView({block: 'nearest', behavior: calm ? 'auto' : 'smooth'});
      announce(`Solved. ${spokenStats()}${$('new-day').hidden ? '' : ' A new puzzle is ready.'}`);
    } else {
      announce([spoken, clashText(clashes)].filter(Boolean).join(' '));
    }
  }

  function setCells(targets, value) {
    const cells = game.cells.slice();
    targets.forEach(cell => { cells[cell] = value; });
    change(cells, targets.length === 1 ?
      `${['Cleared', 'Marked empty', 'Star placed'][value]}, ${place(game.puzzle, targets[0])}.` :
      value === STAR ? `${plural(targets.length, 'star')} placed.` :
      `${plural(targets.length, 'square')} ${value === MARK ? 'marked empty' : 'cleared'}.`);
  }

  function setCell(cell, value) {
    if (game.cells[cell] !== value) setCells([cell], value);
  }

  const cycle = cell => setCell(cell, (game.cells[cell] + 1) % 3);

  function moveFocus(cell, preventScroll = false) {
    cellNodes[focused].tabIndex = -1;
    focused = cell;
    cellNodes[cell].tabIndex = 0;
    cellNodes[cell].focus({preventScroll});
  }

  // Pointer: a tap changes one square, a drag marks the empty squares it crosses.
  // The browser cancels a touch drag that turns out to be a scroll.
  let drag = null; // {id, start, last, before, hint}
  let tapHandledAt = -Infinity;

  // Script moves the focus after a tap. Only keyboard users need to see where it is.
  window.addEventListener('pointerdown', () => { board.dataset.input = 'pointer'; }, true);
  window.addEventListener('keydown', () => { board.dataset.input = 'keyboard'; }, true);

  function cellAt(event) {
    const node = document.elementFromPoint(event.clientX, event.clientY);
    const cell = node && node.closest('.cell');
    return cell && board.contains(cell) ? Number(cell.dataset.cell) : -1;
  }

  /** Squares on the straight line between two squares, for fast drags. */
  function between(from, to) {
    const {size} = game.puzzle;
    const row = Math.floor(from / size), column = from % size;
    const rows = Math.floor(to / size) - row, columns = to % size - column;
    const steps = Math.max(Math.abs(rows), Math.abs(columns));
    return Array.from({length: steps + 1}, (_, step) =>
      Math.round(row + rows * step / (steps || 1)) * size + Math.round(column + columns * step / (steps || 1)));
  }

  board.addEventListener('pointerdown', event => {
    if (!game || game.solved) return;
    if (!event.isPrimary) { cancelDrag(); return; } // a second finger means pinch, not play
    if (event.button !== 0) return;
    const cell = cellAt(event);
    if (cell >= 0) drag = {id: event.pointerId, start: cell, last: cell, before: null, hint};
  });

  function cancelDrag() {
    if (drag && drag.before) { game.cells = drag.before; hint = drag.hint; draw(); }
    drag = null;
  }

  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const cell = cellAt(event);
    if (cell < 0 || cell === drag.last) return;
    if (!drag.before) { drag.before = game.cells; game.cells = game.cells.slice(); hint = null; }
    for (const crossed of between(drag.last, cell)) if (game.cells[crossed] === EMPTY) game.cells[crossed] = MARK;
    drag.last = cell;
    draw();
  });

  window.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const {start, before} = drag;
    drag = null;
    tapHandledAt = event.timeStamp;
    if (before) {
      const cells = game.cells;
      const count = cells.filter((value, cell) => value !== before[cell]).length;
      game.cells = before;
      if (count) change(cells, `${plural(count, 'square')} marked empty.`);
      return;
    }
    if (cellAt(event) !== start) return;
    moveFocus(start, true);
    cycle(start);
  });

  window.addEventListener('pointercancel', event => { if (drag && event.pointerId === drag.id) cancelDrag(); });

  // Screen readers and other tools may send a click without pointer events.
  board.addEventListener('click', event => {
    const node = event.target.closest('.cell');
    if (!game || game.solved || !node || event.timeStamp - tapHandledAt < 600) return;
    moveFocus(Number(node.dataset.cell));
    cycle(Number(node.dataset.cell));
  });

  board.addEventListener('keydown', event => {
    if (!game || event.altKey || event.ctrlKey || event.metaKey) return;
    const {size} = game.puzzle;
    const row = Math.floor(focused / size), column = focused % size;
    const moves = {ArrowUp: row > 0 && focused - size, ArrowDown: row < size - 1 && focused + size,
      ArrowLeft: column > 0 && focused - 1, ArrowRight: column < size - 1 && focused + 1,
      Home: row * size, End: row * size + size - 1};
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (Object.hasOwn(moves, key)) {
      if (moves[key] !== false) moveFocus(moves[key]);
    } else if (game.solved) {
      return;
    } else if (key === ' ' || key === 'Enter') {
      if (!event.repeat) cycle(focused);
    } else if (key === 's') {
      setCell(focused, STAR);
    } else if (key === 'x' || key === 'm') {
      setCell(focused, MARK);
    } else if (key === 'Backspace' || key === 'Delete') {
      setCell(focused, EMPTY);
    } else {
      return;
    }
    event.preventDefault();
  });

  function undo() {
    if (!game || game.solved || !game.history.length) return;
    const now = game.cells, before = game.history.pop();
    const changed = before.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
    const what = changed.length === 1 ?
      `${capital(place(game.puzzle, changed[0]))} is ${['empty', 'marked empty', 'a star'][before[changed[0]]]} again.` :
      `${plural(changed.length, 'square')} changed back.`;
    game.cells = before;
    change(before, `Undone. ${what} ${starsPlaced()}`, false);
  }

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
    }
  });

  $('undo').addEventListener('click', undo);
  $('share')?.addEventListener('click', share);

  $('clear').addEventListener('click', () => {
    if (game.cells.every(value => value === EMPTY)) return;
    change(game.cells.map(() => EMPTY), 'Board cleared. Undo brings it back.');
    $('message-text').textContent = 'Cleared.';
  });

  $('hint').addEventListener('click', () => {
    if (!hint) {
      hint = findHint(game.puzzle, game.cells);
      if (hint) { game.hints++; save(); }
    }
    draw();
    if (!hint) $('message-text').textContent = 'No hint here. Try removing a star.';
    const squares = hint && hint.targets.length <= 8 ? ` Outlined: ${hint.targets.map(cell => place(game.puzzle, cell)).join('; ')}.` : '';
    announce((hint ? hint.text : $('message-text').textContent) + squares);
    $('message').scrollIntoView({block: 'nearest'});
  });

  $('apply-hint').addEventListener('click', () => {
    if (!hint) return;
    const {targets, value} = hint;
    // The button disappears, so keep keyboard users near where they were.
    $('hint').focus({preventScroll: true});
    setCells(targets, value);
  });

  function showNext() {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
    const wait = minutes < 60 ? plural(minutes, 'minute') : plural(Math.round(minutes / 60), 'hour');
    $('next-puzzle').hidden = !game || !game.solved || game.day !== dayKey(now);
    $('next-puzzle').textContent = `Next puzzle in ${wait}`;
  }

  let toldDay = ''; // the day whose new puzzle was last announced

  function checkDate() {
    if (!game) return;
    const today = dayKey(new Date());
    const waiting = game.day !== today;
    $('new-day').hidden = !waiting;
    if (waiting && toldDay !== today && !document.hidden) {
      toldDay = today;
      announce('A new puzzle is ready.');
    }
    showNext();
  }

  function startToday() {
    const now = new Date();
    const puzzle = puzzleFor(data, now);
    hint = null;
    drag = null;
    watchFrom = null;
    game = restore(puzzle, dayKey(now));
    game.streak = game.solved ? countDay(game.day) : readStreak(game.day).days;
    drawDate();
    $('rules').textContent = `${plural(puzzle.stars, 'star')} per row, column and colour. No touching.`;
    board.hidden = false;
    $('problem').hidden = true;
    buildBoard();
    draw();
    checkDate();
    runClock();
  }

  const problemText = $('problem-text').textContent;
  let loading = false;

  async function load(again = false) {
    if (loading) return;
    loading = true;
    // The button stays enabled so that it keeps the keyboard focus.
    $('retry').setAttribute('aria-disabled', 'true');
    if (again) $('problem-text').textContent = 'Trying again…';
    // A very quick second failure would otherwise look as if nothing happened.
    const seen = new Promise(done => { setTimeout(done, again ? 600 : 0); });
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
      const response = await fetch(DATA_URL, {signal: stop.signal});
      if (!response.ok) throw new Error('Puzzle list unavailable');
      const body = await response.json();
      if (body.version !== 1 || body.game !== 'star-battle' || !/^\d{4}-\d{2}-\d{2}$/.test(body.start) ||
          !Array.isArray(body.puzzles) || !body.puzzles.length) throw new Error('Invalid puzzle list');
      await seen;
      data = body;
      startToday();
      if (again) moveFocus(0);
    } catch {
      await seen;
      game = null;
      board.hidden = true;
      $('controls').hidden = true;
      $('problem-text').textContent = problemText;
      $('problem').hidden = false;
    } finally {
      clearTimeout(timer);
      $('retry').setAttribute('aria-disabled', 'false');
      loading = false;
    }
  }

  $('retry').addEventListener('click', () => load(true));
  $('new-day-button').addEventListener('click', () => {
    startToday();
    cellNodes[0].focus();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pauseClock(); save(); } else { checkDate(); runClock(); }
  });
  // Solved in another tab: show it here too.
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY && game && !game.solved && game.day === dayKey(new Date()) &&
        restore(game.puzzle, game.day).solved) startToday();
  });
  window.addEventListener('pagehide', () => { pauseClock(); save(); });
  window.addEventListener('pageshow', () => { checkDate(); runClock(); });
  setInterval(checkDate, 15000);
  load();
})();
