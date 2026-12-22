// Train Tracks: one track from station to station. The numbers count the squares with track.
import {areNumbers, capital, createGrid, markIcon, need, place, plural} from '../kit.js';

// A square holds one bit per side its track leaves through, or MARK for ✕.
// The sides are up, right, down and left, 0 to 3.
const SIDES = ['up', 'right', 'down', 'left'];
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // across, down
const TRACK = 15, MARK = 16;
const opposite = side => (side + 2) % 4;
const sidesIn = bits => [0, 1, 2, 3].filter(side => bits & 1 << side);

// ------------------------------------------------------------------ Puzzle

/** The square beside `cell`, or -1 outside the board. */
function next(size, cell, side) {
  const column = cell % size + STEPS[side][0], row = Math.floor(cell / size) + STEPS[side][1];
  return column >= 0 && column < size && row >= 0 && row < size ? row * size + column : -1;
}
const sideTowards = (size, from, to) => [0, 1, 2, 3].find(side => next(size, from, side) === to);

function read(data) {
  const {size, start, end, rowCounts, columnCounts, requiredCells, answer} = data, last = size * size - 1;
  need(size >= 4 && size <= 9, 'size');
  need(areNumbers([start, end], 2, 0, last) && start !== end, 'stations');
  const entry = SIDES.indexOf(data.entrySide), exit = SIDES.indexOf(data.exitSide);
  need(entry >= 0 && exit >= 0 && next(size, start, entry) < 0 && next(size, end, exit) < 0, 'station sides');
  need(areNumbers(rowCounts, size, 0, size) && areNumbers(columnCounts, size, 0, size), 'totals');
  need(Array.isArray(requiredCells) && areNumbers(requiredCells, requiredCells.length, 0, last), 'required squares');
  need(Array.isArray(answer) && areNumbers(answer, answer.length, 0, last) && new Set(answer).size === answer.length, 'answer');
  // Lines 0..size-1 are rows, then columns.
  const lines = Array.from({length: size * 2}, (_, line) => Array.from({length: size}, (_, index) =>
    line < size ? line * size + index : index * size + line - size));
  const puzzle = {size, start, end, entry, exit, lines, totals: [...rowCounts, ...columnCounts], required: new Set(requiredCells),
    outside: Array.from({length: size * size}, (_, cell) => cell === start ? 1 << entry : cell === end ? 1 << exit : 0)};
  const route = answer[0] === end ? answer.slice().reverse() : answer;
  need(route.every((cell, index) => !index || sideTowards(size, route[index - 1], cell) !== undefined), 'answer');
  puzzle.route = route;
  puzzle.answer = lay(puzzle, begin(puzzle), route);
  need(isSolved(puzzle, puzzle.answer), 'answer');
  return puzzle;
}

const begin = ({size}) => Array(size * size).fill(0);
const linesOf = ({size}, cell) => [Math.floor(cell / size), size + cell % size];

/** All sides the track leaves through, the station outside included. */
const ways = ({outside}, state, cell) => sidesIn(outside[cell] | state[cell] & TRACK);
const hasTrack = ({outside}, state, cell) => outside[cell] > 0 || (state[cell] & TRACK) > 0;
const laid = (puzzle, state, line) => puzzle.lines[line].filter(cell => hasTrack(puzzle, state, cell)).length;

/** The squares joined to a square by track, itself included. */
function piece({size}, state, cell) {
  const found = [cell];
  for (const from of found) {
    for (const side of sidesIn(state[from])) {
      const to = next(size, from, side);
      if (!found.includes(to)) found.push(to);
    }
  }
  return found;
}

function isSolved(puzzle, state) {
  const {start, end, lines, totals, required} = puzzle, track = piece(puzzle, state, start);
  return track.includes(end) && track.every(cell => ways(puzzle, state, cell).length === 2) &&
    state.every((_, cell) => !hasTrack(puzzle, state, cell) || track.includes(cell)) &&
    lines.every((_, line) => laid(puzzle, state, line) === totals[line]) && [...required].every(cell => track.includes(cell));
}

/** Finds every broken rule. `over` holds the lines with too much track. */
function findProblems(puzzle, state) {
  const {size, start, end, lines, totals} = puzzle, wrong = new Set();
  const over = lines.map((_, line) => line).filter(line => laid(puzzle, state, line) > totals[line]);
  let short = '', text = '';
  over.forEach(line => lines[line].filter(cell => hasTrack(puzzle, state, cell)).forEach(cell => wrong.add(cell)));
  if (over.length) {
    const [line] = over;
    short = `Too much track in this ${line < size ? 'row' : 'column'}.`;
    text = `${capital(lineName(puzzle, line))} has track in ${plural(laid(puzzle, state, line), 'square')}, but its number is ${totals[line]}.`;
  }
  const loop = state.map((_, cell) => cell).filter(cell => state[cell] & TRACK &&
    piece(puzzle, state, cell).every(other => !puzzle.outside[other] && ways(puzzle, state, other).length === 2));
  if (loop.length) {
    loop.forEach(cell => wrong.add(cell));
    short ||= 'A loop goes nowhere.';
    text ||= 'This track is a closed loop. It must join the two stations.';
  }
  if (!short && piece(puzzle, state, start).includes(end) && !isSolved(puzzle, state)) {
    short = 'Joined! But some numbers don’t fit yet.';
    text = 'The stations are joined, but the track does not fit all the numbers yet.';
  }
  return {cells: wrong, short, text, over};
}

// ------------------------------------------------------------------ Laying track

/** Takes away the track between a square and its neighbour. Changes `state`, so give it a copy. */
function cut({size}, state, cell, side) {
  state[cell] &= ~(1 << side);
  state[next(size, cell, side)] &= ~(1 << opposite(side));
}

/** Empties a square or puts ✕ on it. */
function clear(puzzle, state, cell, mark = false) {
  const after = state.slice();
  sidesIn(state[cell]).forEach(side => cut(puzzle, after, cell, side));
  after[cell] = mark ? MARK : 0;
  return after;
}

/**
 * The board after drawing along `path`, squares that share sides. Track that is
 * in the way makes room, together with any loose rest behind it.
 */
function lay(puzzle, state, path) {
  const {size, outside, start, end} = puzzle, after = state.slice();
  path = path.slice();
  // Drawing back from the loose end of a station's track takes it up again.
  while (path.length > 1 && !outside[path[0]] && ways(puzzle, after, path[0]).length === 1 &&
      next(size, path[0], sidesIn(after[path[0]])[0]) === path[1] && piece(puzzle, after, path[0]).some(cell => outside[cell])) {
    cut(puzzle, after, path[0], sideTowards(size, path[0], path[1]));
    path.shift();
  }
  // A station is the end of the line.
  const stop = path.findIndex((cell, index) => index && outside[cell]);
  if (stop > 0) path.length = stop + 1;
  if (path.length < 2) return after;

  const wanted = path.map((cell, index) => [path[index - 1], path[index + 1]].filter(other => other !== undefined)
    .reduce((bits, other) => bits | 1 << sideTowards(size, cell, other), 0));
  path.forEach((cell, index) => {
    // Keep the side that leads to a station, then the longer one.
    const worth = side => {
      const rest = after.slice();
      cut(puzzle, rest, cell, side);
      const track = piece(puzzle, rest, next(size, cell, side));
      return (track.includes(start) ? 2000 : 0) + (track.includes(end) ? 1000 : 0) + track.length;
    };
    const others = sidesIn(after[cell] & TRACK & ~wanted[index]).sort((a, b) => worth(b) - worth(a));
    for (const side of others.slice(2 - sidesIn(wanted[index] | outside[cell]).length)) {
      cut(puzzle, after, cell, side);
      const rest = piece(puzzle, after, next(size, cell, side));
      if (!rest.some(other => outside[other] || path.includes(other))) rest.forEach(other => { after[other] = 0; });
    }
  });
  path.forEach((cell, index) => { after[cell] = after[cell] & TRACK | wanted[index]; });
  return after;
}

const same = (one, other) => one.every((value, cell) => value === other[cell]);

// ------------------------------------------------------------------ Words

const lineName = ({size}, line) => `${line < size ? 'row' : 'column'} ${line % size + 1}`;

const describe = (puzzle, state, cell) => state[cell] & MARK ? 'marked empty' : !hasTrack(puzzle, state, cell) ? 'empty' :
  [`track ${ways(puzzle, state, cell).map(side => SIDES[side]).join(' and ')}`,
    puzzle.outside[cell] && `station outside, ${SIDES[sidesIn(puzzle.outside[cell])[0]]}`].filter(Boolean).join(', ');

// ------------------------------------------------------------------ Hints

/** Whether track may still go from a square to its neighbour, as far as the board shows. */
function canJoin(puzzle, state, cell, side) {
  const {size, start, end, totals} = puzzle, other = next(size, cell, side);
  if (other < 0 || (state[cell] | state[other]) & MARK) return false;
  if ([cell, other].some(square => ways(puzzle, state, square).length > 1)) return false;
  const joined = lay(puzzle, state, [cell, other]);
  if (linesOf(puzzle, cell).concat(linesOf(puzzle, other)).some(line => laid(puzzle, joined, line) > totals[line])) return false;
  const track = piece(puzzle, state, cell);
  if (track.includes(other)) return false; // a loop
  const both = [...track, ...piece(puzzle, state, other)];
  return !(both.includes(start) && both.includes(end)) || isSolved(puzzle, joined);
}

/** Looks for one step that follows from a correct board: {next, targets, context, short, text, spoken}. */
function findStep(puzzle, state) {
  const {size, start, end, lines, totals, required} = puzzle;
  const all = state.map((_, cell) => cell), track = cell => hasTrack(puzzle, state, cell);
  const open = cell => ways(puzzle, state, cell).length > 1 ? [] :
    [0, 1, 2, 3].filter(side => !(state[cell] & 1 << side) && canJoin(puzzle, state, cell, side));
  const here = line => `this ${line < size ? 'row' : 'column'}`;

  // 1. A loose end with one way to go.
  const ends = [...piece(puzzle, state, start), ...piece(puzzle, state, end), ...all]
    .filter(cell => track(cell) && ways(puzzle, state, cell).length === 1);
  for (const cell of ends) {
    const sides = open(cell);
    if (sides.length !== 1) continue;
    const to = next(size, cell, sides[0]);
    return {...draw(puzzle, state, [cell, to]), targets: [to], context: [cell], short: 'Only one way on from here.',
      text: `The track in ${place(size, cell)} can only go on ${SIDES[sides[0]]}.`};
  }

  // 2. A square that must have track, with one way through it.
  const through = (cell, step) => {
    const sides = open(cell);
    return sides.length === 2 && {...draw(puzzle, state, [next(size, cell, sides[0]), cell, next(size, cell, sides[1])]), targets: [cell], ...step};
  };
  for (const cell of required) {
    const step = !track(cell) && through(cell, {context: [], short: 'Only one way through here.',
      text: `The track must pass ${place(size, cell)}, and there is only one way through it.`});
    if (step) return step;
  }
  const blank = lines.map(line => line.filter(cell => !track(cell) && !(state[cell] & MARK)));
  for (const [line, cells] of blank.entries()) {
    if (laid(puzzle, state, line) + cells.length !== totals[line]) continue;
    for (const cell of cells) {
      const step = through(cell, {context: lines[line], short: `${capital(here(line))} needs all its free squares.`,
        text: `${capital(lineName(puzzle, line))} needs track in all its free squares, and there is only one way through ${place(size, cell)}.`});
      if (step) return step;
    }
  }

  // 3. A line that has all its track.
  for (const [line, cells] of blank.entries()) {
    if (!cells.length || laid(puzzle, state, line) !== totals[line]) continue;
    return {...mark(state, cells), targets: cells, context: lines[line],
      short: totals[line] ? `${capital(here(line))} has all its track.` : `0 means no track in ${here(line)}.`,
      text: `${capital(lineName(puzzle, line))} ${totals[line] ? `has all its ${totals[line]}` : 'has no'} track squares, so the outlined squares stay empty.`};
  }

  // 4. A dead end.
  const dead = all.filter(cell => !track(cell) && !(state[cell] & MARK) && !required.has(cell) && open(cell).length < 2);
  return dead.length ? {...mark(state, dead), targets: dead, context: [], short: `${dead.length > 1 ? 'Dead ends' : 'A dead end'}. No track here.`,
    text: 'Track must go in and out of a square. Here it can’t.'} : null;
}

function mark(state, cells) {
  const after = state.slice();
  cells.forEach(cell => { after[cell] = MARK; });
  return {next: after, spoken: `${plural(cells.length, 'square')} marked empty.`};
}

function draw(puzzle, state, path) {
  return {next: lay(puzzle, state, path), spoken: `Track laid, ${path.map(cell => place(puzzle.size, cell)).join('; ')}.`};
}

/** Track or a mark that differs from the answer. What visibly breaks a rule comes first. */
function findMistake(puzzle, state) {
  const {size, answer, outside} = puzzle, clashing = findProblems(puzzle, state).cells;
  const wrong = state.map((bits, cell) => bits & TRACK & ~answer[cell]), after = state.slice();
  const bad = state.map((_, cell) => cell).filter(cell => wrong[cell]);
  if (bad.length) {
    const targets = piece(puzzle, wrong, bad.find(cell => clashing.has(cell)) ?? bad[0]);
    targets.forEach(cell => sidesIn(wrong[cell]).forEach(side => cut(puzzle, after, cell, side)));
    return {next: after, targets, context: [], short: 'This track can’t stay.', spoken: 'Track taken away.',
      text: `The track between ${place(size, targets[0])} and ${place(size, targets[targets.length - 1])} is not right.`};
  }
  const cell = state.findIndex((bits, index) => bits & MARK && (answer[index] || outside[index]));
  if (cell < 0) return null;
  after[cell] = 0;
  return {next: after, targets: [cell], context: [], short: 'This ✕ can’t stay.', spoken: `Cleared, ${place(size, cell)}.`,
    text: `The mark in ${place(size, cell)} can’t stay. The track must pass here.`};
}

function findHint(puzzle, state) {
  const {size, answer, route, outside} = puzzle, mistake = findMistake(puzzle, state);
  if (mistake) return mistake;
  const step = findStep(puzzle, state);
  if (step && step.next.every((bits, cell) => bits & MARK ? !answer[cell] && !outside[cell] : !(bits & ~answer[cell]))) return step;
  const at = route.findIndex((cell, index) => !(state[cell] & 1 << sideTowards(size, cell, route[index + 1])));
  const [from, to] = route.slice(at, at + 2);
  return {...draw(puzzle, state, [from, to]), targets: [to], context: [from], short: 'Tricky one. The track goes here.',
    text: `There is no simple step from here, so this one is a gift: the track goes from ${place(size, from)} to ${place(size, to)}.`};
}

// ------------------------------------------------------------------ Pictures

const SVG = 'http://www.w3.org/2000/svg';
function shape(parent, tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  parent.append(node);
  return node;
}

/** A line through one square of 100 x 100, `aside` from the middle of the track. */
function line(sides, aside = 0) {
  const [a, b] = sides, [ax, ay] = STEPS[a];
  if (sides.length === 1 || b === opposite(a)) { // half a square, or straight on
    const x = 50 - ay * aside, y = 50 + ax * aside, far = sides.length === 1 ? 0 : 50;
    return `M${x + ax * 50} ${y + ay * 50}L${x - ax * far} ${y - ay * far}`;
  }
  const [bx, by] = STEPS[b], x = 50 + 50 * (ax + bx), y = 50 + 50 * (ay + by), radius = 50 + aside;
  return `M${x - bx * radius} ${y - by * radius}A${radius} ${radius} 0 0 ${bx * ay - by * ax > 0 ? 1 : 0} ${x - ax * radius} ${y - ay * radius}`;
}

/** Bed, sleepers and two rails. The sleepers are the dashes of one wide line. */
function drawTrack(group, sides) {
  const [bed, sleepers, rails, end] = group.children, middle = sides.length ? line(sides) : '';
  bed.setAttribute('d', middle);
  sleepers.setAttribute('d', middle);
  sleepers.setAttribute('pathLength', sides.length === 1 ? 30 : sides[1] === opposite(sides[0]) ? 60 : 50);
  rails.setAttribute('d', sides.length ? line(sides, -14) + line(sides, 14) : '');
  end.setAttribute('r', sides.length === 1 ? 11 : 0);
}

function trackPicture(parent, x, y) {
  const group = shape(parent, 'g', {transform: `translate(${x} ${y})`});
  for (const name of ['bed', 'sleepers', 'rails']) shape(group, 'path', {class: name});
  shape(group, 'circle', {class: 'end', cx: 50, cy: 50, r: 0});
  return group;
}

// ------------------------------------------------------------------ Board

const STATION = 0.74, NUMBER = 0.5; // widths beside the board, in squares

function build(page) {
  const {puzzle} = page, {size, start, end, entry, exit, outside, required, totals, route} = puzzle;
  const {signal} = page;

  // Numbers stand above and on the left, or on the other side when a station is there.
  const taken = side => side === entry || side === exit;
  const numberSide = [taken(3) && !taken(1) ? 1 : 3, taken(0) && !taken(2) ? 2 : 0]; // of the rows, of the columns
  const margin = SIDES.map((_, side) => (taken(side) ? STATION : 0) + (numberSide.includes(side) ? NUMBER : 0));
  const width = margin[3] + size + margin[1], height = margin[0] + size + margin[2];
  const field = document.createElement('div');
  field.className = 'track-field';
  field.style.aspectRatio = `${width} / ${height}`;
  field.style.setProperty('--fit', `${100 * Math.min(1, width / height)}%`);
  field.style.setProperty('--unit', `${100 / width}cqw`);

  /** Puts something of w x h squares on the field, counted from the first square. */
  function put(node, x, y, w, h) {
    node.style.left = `${100 * (margin[3] + x) / width}%`;
    node.style.top = `${100 * (margin[0] + y) / height}%`;
    node.style.width = `${100 * w / width}%`;
    node.style.height = `${100 * h / height}%`;
    field.append(node);
  }
  /** The left or top of something `deep` wide that stands `gap` away from a side of the board. */
  const beyond = (side, gap, deep) => side === 0 || side === 3 ? -gap - deep : size + gap;

  const numbers = totals.map((total, index) => {
    const node = document.createElement('div'), row = index < size, side = numberSide[row ? 0 : 1];
    const gap = beyond(side, taken(side) ? STATION : 0, NUMBER);
    node.className = 'total';
    node.setAttribute('role', 'img');
    node.append(document.createElement('span'));
    node.firstChild.textContent = total;
    if (row) put(node, gap, index, NUMBER, 1); else put(node, index - size, gap, 1, NUMBER);
    return node;
  });

  const grid = createGrid(page, {
    label: 'Train Tracks board',
    first: start,
    drag: 'free',
    cell(node, cell) {
      node.classList.toggle('required', required.has(cell));
      node.append(markIcon());
    },
    paint(node, cell, {state}) {
      node.classList.toggle('is-mark', (state[cell] & MARK) > 0);
      return [describe(puzzle, state, cell), required.has(cell) && 'must have track',
        ...linesOf(puzzle, cell).map(index => `${index < size ? 'row' : 'column'} number ${totals[index]}`)].filter(Boolean).join(', ');
    },
    tap(cell) {
      const {state} = page;
      if (state[cell] & TRACK) step(clear(puzzle, state, cell), `Track taken away, ${place(size, cell)}.`);
      else if (!outside[cell] && !required.has(cell)) toggleMark(cell);
    },
    stroke: {
      begin(cell) { path = [cell]; },
      move(cells) {
        for (const cell of cells) {
          const back = path.indexOf(cell);
          if (back >= 0) path.length = back + 1; else path.push(cell);
        }
        page.preview(lay(puzzle, page.state, path));
      },
      end() { drawn(path); },
      cancel() { page.preview(null); },
    },
    key(key, cell, event) {
      const side = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(key);
      if (event.shiftKey && side >= 0) {
        const to = next(size, cell, side);
        if (to >= 0) { grid.focus(to); drawn([cell, to]); }
        return true;
      }
      if (key === 'x' || key === 'm') {
        if (!outside[cell] && !required.has(cell)) toggleMark(cell);
        return true;
      }
      if (key !== 'Backspace' && key !== 'Delete') return false;
      step(clear(puzzle, page.state, cell), `Cleared, ${place(size, cell)}.`);
      return true;
    },
  });
  let path = [];

  function step(state, spoken) {
    if (same(state, page.state)) page.preview(null); else page.change(state, spoken);
  }
  function toggleMark(cell) {
    const marked = page.state[cell] & MARK;
    step(clear(puzzle, page.state, cell, !marked), `${marked ? 'Cleared' : 'Marked empty'}, ${place(size, cell)}.`);
  }
  function drawn(squares) {
    const state = lay(puzzle, page.state, squares), at = squares[squares.length - 1];
    step(state, `${capital(place(size, at))}, ${describe(puzzle, state, at)}. ${linesOf(puzzle, at).map(index =>
      `${capital(lineName(puzzle, index))} has ${laid(puzzle, state, index)} of ${totals[index]}.`).join(' ')}`);
  }

  grid.element.classList.add('train-tracks');
  put(grid.element, 0, 0, size, size);
  const picture = shape(grid.element, 'svg', {class: 'tracks', viewBox: `0 0 ${size * 100} ${size * 100}`, 'aria-hidden': 'true'});
  const pieces = outside.map((_, cell) => trackPicture(picture, cell % size * 100, Math.floor(cell / size) * 100));
  const shown = pieces.map(() => '');

  // The stations stand outside. A drag may start on them too.
  for (const [cell, side] of [[start, entry], [end, exit]]) {
    const [x, y] = STEPS[side], across = x !== 0, gap = beyond(side, 0, STATION);
    const station = document.createElementNS(SVG, 'svg');
    const deep = STATION * 100;
    station.setAttribute('class', 'station');
    station.setAttribute('viewBox', across ? `0 0 ${deep} 100` : `0 0 100 ${deep}`);
    station.setAttribute('aria-hidden', 'true');
    // Its own bit of track, drawn as part of the square outside the board.
    const track = trackPicture(station, x < 0 ? deep - 100 : 0, y < 0 ? deep - 100 : 0);
    drawTrack(track, [opposite(side)]);
    const middle = [across ? deep / 2 + x * 4 : 50, across ? 50 : deep / 2 + y * 4];
    const house = shape(station, 'g', {transform: `translate(${middle[0] - 30} ${middle[1] - 30})`});
    shape(house, 'rect', {class: 'sign', width: 60, height: 60, rx: 14});
    shape(house, 'path', {class: 'train-front', d: 'M22 11h16a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7H22a7 7 0 0 1-7-7V18a7 7 0 0 1 7-7zM21 19v8h18v-8zM20.5 35a3 3 0 1 0 6 0a3 3 0 1 0-6 0M33.5 35a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'fill-rule': 'evenodd'});
    shape(house, 'path', {class: 'train-legs', d: 'M22 45l-5 7M38 45l5 7'});
    if (across) put(station, gap, Math.floor(cell / size), STATION, 1); else put(station, cell % size, gap, 1, STATION);
    station.addEventListener('pointerdown', event => {
      const box = grid.nodes[cell].getBoundingClientRect();
      grid.nodes[cell].dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: event.pointerId, isPrimary: event.isPrimary,
        button: event.button, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2}));
    }, {signal});
  }

  /** A little train rides from station to station when the puzzle is solved. */
  function ride() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const at = cell => [cell % size * 100, Math.floor(cell / size) * 100];
    const inner = route.map((cell, index) => {
      const from = index ? sideTowards(size, cell, route[index - 1]) : entry;
      const to = index < route.length - 1 ? sideTowards(size, cell, route[index + 1]) : exit;
      const [x, y] = at(cell);
      const guide = shape(picture, 'path', {class: 'guide', d: line([from, to])});
      return {guide, x, y, length: guide.getTotalLength()};
    });
    const whole = inner.reduce((sum, part) => sum + part.length, 0);
    const cars = [0, 1, 2].map(index => shape(picture, 'rect', {class: index ? 'car' : 'car engine', x: -21, y: -15, width: 42, height: 30, rx: index ? 7 : 11}));
    const position = far => {
      const [[ax, ay], [bx, by]] = [STEPS[entry], STEPS[exit]];
      const [first, last] = [inner[0], inner[inner.length - 1]];
      if (far < 0) return [first.x + 50 + ax * (50 - far), first.y + 50 + ay * (50 - far)];
      if (far > whole) return [last.x + 50 + bx * (50 + far - whole), last.y + 50 + by * (50 + far - whole)];
      let part = 0;
      while (part < inner.length - 1 && far > inner[part].length) far -= inner[part++].length;
      const point = inner[part].guide.getPointAtLength(far);
      return [inner[part].x + point.x, inner[part].y + point.y];
    };
    let began = null;
    const move = now => {
      began ??= now;
      const front = (now - began) * 0.75 - 30; // 7.5 squares a second
      cars.forEach((car, index) => {
        const far = front - index * 48, [x, y] = position(far), [ahead, below] = position(far + 6);
        car.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.atan2(below - y, ahead - x) * 180 / Math.PI})`);
      });
      if (front < whole + 150 && !signal.aborted) requestAnimationFrame(move);
      else [...cars, ...inner.map(part => part.guide)].forEach(node => node.remove());
    };
    requestAnimationFrame(move);
  }

  let wasSolved = true; // a board that opens solved shows no train
  page.board.append(field);
  return {
    draw(view) {
      const {state, solved, problems} = view;
      grid.draw(view);
      pieces.forEach((group, cell) => {
        const sides = ways(puzzle, state, cell), key = sides.join('');
        if (shown[cell] !== key) drawTrack(group, sides);
        shown[cell] = key;
      });
      numbers.forEach((node, index) => {
        const amount = laid(puzzle, state, index);
        node.classList.toggle('right', amount === totals[index]);
        node.classList.toggle('over', problems.over.includes(index));
        node.setAttribute('aria-label', `${capital(lineName(puzzle, index))}: ${amount} of ${totals[index]}`);
      });
      if (solved && !wasSolved) ride();
      wasSolved = solved;
    },
    focus: () => grid.focus(),
  };
}

export default {
  api: 1,
  name: 'Train Tracks',
  rule: 'Join the stations. Numbers count track squares.',
  tip: 'Drag from a station to lay track.',
  howTo: ({required}) => [
    'Lay one track from station to station. No branches, no crossings.',
    'A number says how many squares in that row or column have track.',
    ...(required.size ? ['Yellow squares must have track.'] : []),
    'Tap a square for ✕, “no track here”. Tap track to take it away.',
  ],
  keys: 'Keyboard: arrows to move, Shift + arrows to lay track, X for ✕.',
  keysSpoken: 'Use the arrow keys to move. Hold Shift and press an arrow key to lay track. X marks a square empty and Backspace clears it.',
  read,
  start: begin,
  save: (puzzle, state) => state.map(bits => bits.toString(32)).join(''),
  restore(puzzle, text) {
    const {size, outside, required} = puzzle, state = [...text].map(letter => parseInt(letter, 32));
    const fits = areNumbers(state, size * size, 0, MARK) && state.every((bits, cell) =>
      !(bits & MARK && (outside[cell] || required.has(cell))) && !(bits & outside[cell]) && ways(puzzle, state, cell).length <= 2 &&
      sidesIn(bits).every(side => next(size, cell, side) >= 0 && state[next(size, cell, side)] & 1 << opposite(side)));
    return fits ? state : null;
  },
  isSolved,
  problems: findProblems,
  progress: (puzzle, state) => state.some(bits => bits & TRACK) ?
    `${state.filter((_, cell) => hasTrack(puzzle, state, cell)).length} of ${puzzle.route.length} squares` :
    puzzle.required.size ? 'Drag from a station. Yellow squares need track.' : '',
  undone(puzzle, before, now) {
    const changed = before.map((_, cell) => cell).filter(cell => before[cell] !== now[cell]);
    return changed.length === 1 ? `${capital(place(puzzle.size, changed[0]))} is ${describe(puzzle, before, changed[0])} again.` :
      `${plural(changed.length, 'square')} changed back.`;
  },
  hint: findHint,
  shareRows: ({size, outside, required}) => Array.from({length: size}, (_, row) => outside.slice(row * size, (row + 1) * size)
    .map((station, column) => station ? '🚂' : required.has(row * size + column) ? '🟨' : '🟩').join('')),
  build,
};
