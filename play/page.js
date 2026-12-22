// The daily puzzle page: today's puzzle, saved progress, clock, Undo, Clear,
// Hint, the Solved panel and Share. Each game is a module in games/, and
// games/README.md describes what the page and a game expect from each other.
import {capital, listed, need, place, plural} from './kit.js';

const API = 1; // the module interface in games/README.md
const PUZZLE_URL = '/api/daily-puzzle?date=';
const PAGE_URL = 'https://puzzle.versava.net/play/';
const FIRST_DAY = '2026-12-22'; // puzzle #1
const DAYS_KEY = 'daily-pause-today'; // today and the days next to it
const STREAK_KEY = 'daily-pause-star-battle-streak'; // the name of the first game, kept so that nobody loses their days
const FIRST_GAME_KEY = 'daily-pause-star-battle'; // progress saved by the first version of this page
const GAMES = {
  starBattle: 'star-battle', miniSudoku: 'mini-sudoku', jigsawSudoku: 'jigsaw-sudoku', pictureLogic: 'picture-logic',
  colourLinks: 'colour-links', trainTracks: 'train-tracks', numberTrail: 'number-trail', lightUp: 'light-up',
};
const PROBLEMS = {
  offline: 'No connection. Please try again.',
  server: 'The puzzle didn’t load. Please try again.',
  date: 'No puzzle for this date. Is your device’s date right?',
  reload: 'This page was updated.',
};

const $ = id => document.getElementById(id);
const layout = document.querySelector('.play-layout');

// ------------------------------------------------------------------ Dates and times

const dayNumber = date => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
const dayKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
const dateOf = key => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day); };
const daysBetween = (from, to) => dayNumber(dateOf(to)) - dayNumber(dateOf(from));

/** Everybody has the same board on the same date, so its number can be compared. */
function puzzleNumber(day) {
  const number = daysBetween(FIRST_DAY, day) + 1;
  return number > 0 ? `#${number}` : '';
}

function timeParts(milliseconds) {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60];
}

function spokenTime(milliseconds) {
  const [hours, minutes, seconds] = timeParts(milliseconds);
  return listed([hours && plural(hours, 'hour'), minutes && plural(minutes, 'minute'),
    !hours && seconds && plural(seconds, 'second')].filter(Boolean));
}

function clockTime(milliseconds) {
  const parts = timeParts(milliseconds);
  if (!parts[0]) parts.shift();
  return parts.map((part, index) => index ? String(part).padStart(2, '0') : part).join(':');
}

// ------------------------------------------------------------------ Storage

function readStored(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } // blocked or damaged
}

function writeStored(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The page works without storage. */ }
}

function forget(key) {
  try { localStorage.removeItem(key); } catch { /* Nothing was stored. */ }
}

/** What this browser keeps for a day: {puzzle, state, elapsed, hints, solved}, or null. */
function readSaved(day) {
  const saved = readStored(DAYS_KEY)?.[day];
  return saved?.puzzle ? saved : null;
}

/** Keeps `saved` for a day, or forgets the day when it is null. */
function writeSaved(day, saved) {
  // After a flight west yesterday's date comes round again, so near days stay too.
  const near = Object.entries(readStored(DAYS_KEY) || {})
    .filter(([other]) => other !== day && Math.abs(daysBetween(other, dayKey(new Date()))) <= 2);
  writeStored(DAYS_KEY, Object.fromEntries(saved ? [...near, [day, saved]] : near));
}

/** Progress that the first version of this page saved for the same Star Battle board. */
function readFirstGame(day, data) {
  const old = readStored(FIRST_GAME_KEY);
  return old && data.kind === 'starBattle' && old.day === day && old.regions === data.regions ?
    {state: old.cells, elapsed: old.elapsed, hints: old.hints} : null;
}

function save() {
  if (!game) return;
  // Another tab's unfinished board must never replace a solved one.
  if (!game.solved && readSaved(game.day)?.solved) return;
  writeSaved(game.day, {puzzle: game.data, state: game.module.save(game.puzzle, game.state),
    elapsed: Math.round(elapsed()), hints: game.hints, solved: game.solved});
}

/** Days in a row with a solved puzzle, counted up to `day`. */
function readStreak(day) {
  const {last, days} = readStored(STREAK_KEY) || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last) || !Number.isInteger(days) || days < 1) return {gap: Infinity, days: 0};
  const gap = daysBetween(last, day);
  // -1: yesterday's board, finished in an old tab or after flying west.
  return {gap, days: gap >= -1 && gap <= 1 ? days : 0};
}

/** Counts a solved day once, also when its board is opened again. */
function countDay(day) {
  const {gap, days} = readStreak(day);
  if (gap === 0 || gap === -1) return Math.max(1, days);
  writeStored(STREAK_KEY, {last: day, days: days + 1});
  return days + 1;
}

// ------------------------------------------------------------------ Getting today's puzzle

class Problem extends Error {
  constructor(kind) { super(kind); this.kind = kind; }
}

async function askServer(day, again) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  let response, body = null;
  try {
    response = await fetch(PUZZLE_URL + day, {signal: stop.signal, cache: again ? 'reload' : 'default'});
    body = await response.text();
  } catch {
    throw new Problem('offline');
  } finally {
    clearTimeout(timer);
  }
  try { body = JSON.parse(body); } catch { throw new Problem('server'); }
  if (response.status === 404 && body?.error === 'not_available') throw new Problem('date');
  if (!response.ok) throw new Problem('server');
  return body;
}

const fileProblem = () => navigator.onLine ? 'server' : 'offline';

let attempt = 0; // a browser may remember a failed file, so every retry has its own address

function loadStyles(file) {
  if (document.querySelector(`link[data-game="${file}"]`)) return Promise.resolve();
  return new Promise((done, failed) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `/play/games/${file}.css${attempt ? `?again=${attempt}` : ''}`;
    link.dataset.game = file;
    link.onload = done;
    link.onerror = () => { link.remove(); failed(new Problem(fileProblem())); };
    document.head.append(link);
  });
}

async function loadModule(file) {
  let module;
  try {
    module = (await import(`/play/games/${file}.js${attempt ? `?again=${attempt}` : ''}`)).default;
  } catch (error) {
    // Parts of two versions of the page do not fit together.
    throw new Problem(error instanceof SyntaxError ? 'reload' : fileProblem());
  }
  if (module?.api !== API) throw new Problem('reload');
  return module;
}

/** Loads the game for received or saved data and checks that data. */
async function openPuzzle(day, data) {
  if (!data || data.v !== 1 || data.date !== day || typeof data.kind !== 'string') throw new Problem('server');
  if (!Object.prototype.hasOwnProperty.call(GAMES, data.kind)) throw new Problem('reload'); // newer than this page
  const file = GAMES[data.kind];
  const [module] = await Promise.all([loadModule(file), loadStyles(file)]);
  try {
    need(Number.isInteger(data.size) && data.size >= 3 && data.size <= 16, 'size');
    return {day, data, module, puzzle: module.read(data)};
  } catch {
    throw new Problem('server');
  }
}

/** Today's puzzle, from this browser when it has it, or from the server. */
async function findPuzzle(day, again) {
  const saved = readSaved(day);
  if (saved) {
    try {
      return await openPuzzle(day, saved.puzzle);
    } catch (error) {
      if (error.kind !== 'server') throw error;
      writeSaved(day, null); // damaged: ask again
    }
  }
  return openPuzzle(day, await askServer(day, again));
}

// ------------------------------------------------------------------ Without a connection

/** Keeps the files of this page, so that a reload without a connection goes on with the game. */
async function keepFiles() {
  try {
    await navigator.serviceWorker.register('/play/offline.js');
    const kept = await caches.open('daily-pause-play');
    const files = performance.getEntriesByType('resource').map(({name}) => new URL(name))
      .filter(({origin, pathname}) => origin === location.origin && !pathname.startsWith('/api/'));
    for (const file of new Set(['/play/', ...files.map(({pathname}) => pathname)])) {
      if (!await kept.match(file, {ignoreSearch: true})) await kept.add(file);
    }
  } catch { /* The page works without it, as long as there is a connection. */ }
}

// ------------------------------------------------------------------ The game on the page

let game = null; // {day, data, module, puzzle, state, elapsed, hints, solved, history, streak}
let view = null; // what the module's build() returned
let closeView = null; // removes the listeners of the board on the page
let preview = null; // the state during a drag, not yet a step
let hint = null;
let watchFrom = null; // when the current visible stretch began

const elapsed = () => game.elapsed + (watchFrom === null ? 0 : performance.now() - watchFrom);

function pauseClock() {
  if (!game) return;
  game.elapsed = elapsed();
  watchFrom = null;
}

function runClock() {
  if (game && !game.solved && watchFrom === null && !document.hidden) watchFrom = performance.now();
}

function announce(text) {
  const live = $('live');
  // A changed ending makes screen readers repeat identical messages.
  live.textContent = live.textContent === text ? `${text}\u00a0` : text;
}

const atStart = () => {
  const {module, puzzle, state} = game;
  return module.save(puzzle, state) === module.save(puzzle, module.start(puzzle));
};

/** Puts a loaded puzzle on the page, with the progress this browser has for it. */
function start({day, data, module, puzzle}) {
  const stored = readSaved(day);
  const saved = stored ? JSON.stringify(stored.puzzle) === JSON.stringify(data) && stored : readFirstGame(day, data);
  const state = typeof saved?.state === 'string' ? module.restore(puzzle, saved.state) : null;
  hint = preview = watchFrom = null;
  game = {day, data, module, puzzle, state: state || module.start(puzzle), history: [],
    elapsed: state && Number.isFinite(saved.elapsed) && saved.elapsed > 0 ? saved.elapsed : 0,
    hints: state && Number.isInteger(saved.hints) && saved.hints > 0 ? saved.hints : 0};
  game.solved = module.isSolved(puzzle, game.state);
  game.streak = game.solved ? countDay(day) : readStreak(day).days;

  $('game-name').textContent = module.name;
  $('rules').textContent = module.rule;
  layout.classList.remove('waiting');
  const help = typeof module.howTo === 'function' ? module.howTo(puzzle) : module.howTo;
  $('how-to-list').replaceChildren(...[...help, module.keys].map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    item.classList.toggle('keys', text === module.keys);
    return item;
  }));
  $('how-to').hidden = false;
  $('keys-help').textContent = module.keysSpoken;
  $('board').hidden = false;
  $('problem').hidden = true;
  drawDate();

  closeView?.abort();
  closeView = new AbortController();
  view = null;
  layout.dataset.game = data.kind;
  $('board').classList.remove('just-solved');
  $('board').replaceChildren();
  $('extras').replaceChildren();
  view = module.build({
    puzzle,
    board: $('board'),
    extras: $('extras'),
    signal: closeView.signal,
    get state() { return game.state; },
    get solved() { return game.solved; },
    change,
    preview(next) { preview = next; draw(); },
    redraw: draw,
  });
  draw();
  save();
  forget(FIRST_GAME_KEY);
  checkDate();
  runClock();
}

function draw() {
  if (!view) return; // the board is still being built
  const {module, puzzle, solved} = game, state = preview ?? game.state;
  const problems = module.problems(puzzle, state), shown = preview === null ? hint : null;
  view.draw({state, solved, problems, hint: shown});
  $('controls').hidden = solved;
  $('controls').classList.remove('waiting');
  $('done').hidden = !solved;
  $('undo').setAttribute('aria-disabled', String(!game.history.length));
  $('clear').setAttribute('aria-disabled', String(atStart()));
  $('apply-hint').hidden = !shown;
  $('message-text').textContent = shown?.short || problems.short || module.progress(puzzle, state) || module.tip;
  if (solved) {
    drawDate();
    $('done-stats').textContent = statsLine();
    $('done-stats').setAttribute('aria-label', spokenStats());
  }
}

function drawDate() {
  const date = dateOf(game.day).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});
  $('puzzle-date').textContent = [date, puzzleNumber(game.day)].filter(Boolean).join(' · ');
  if (game.solved || game.streak < 2) return;
  const streak = document.createElement('span');
  streak.setAttribute('role', 'img');
  streak.setAttribute('aria-label', `${game.streak} days in a row`);
  streak.textContent = `🔥 ${game.streak}`;
  $('puzzle-date').prepend(streak, ' · ');
}

/** Makes `next` the state of the board, as one step that Undo can take back. */
function change(next, spoken, remember = true) {
  if (game.solved) return;
  if (remember) game.history.push(game.state);
  game.state = next;
  hint = preview = null;
  if (game.module.isSolved(game.puzzle, next)) {
    pauseClock();
    game.solved = true;
    game.streak = countDay(game.day);
    $('board').classList.add('just-solved');
  }
  draw();
  save();
  if (game.solved) {
    checkDate();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('done-title').focus({preventScroll: true});
    document.querySelector('.app-card').scrollIntoView({block: 'nearest', behavior: calm ? 'auto' : 'smooth'});
    announce(`Solved. ${spokenStats()}${$('new-day').hidden ? '' : ' A new puzzle is ready.'}`);
  } else {
    announce([spoken, game.module.problems(game.puzzle, next).text].filter(Boolean).join(' '));
  }
}

function undo() {
  if (!game || game.solved || !game.history.length) return;
  const now = game.state, before = game.history.pop();
  change(before, `Undone. ${game.module.undone(game.puzzle, before, now)}`, false);
}

// ------------------------------------------------------------------ Solved and shared

// No-break spaces (\u00a0) keep each picture beside its words.
const statsLine = () => [`⏱️\u00a0${clockTime(game.elapsed)}`,
  game.hints ? `💡\u00a0${plural(game.hints, 'hint').replace(' ', '\u00a0')}` : '✨\u00a0No\u00a0hints',
  ...(game.streak > 1 ? [`🔥\u00a0${game.streak}\u00a0days`] : [])].join('  ');
const spokenStats = () => `${capital(spokenTime(game.elapsed))}, ${game.hints ? plural(game.hints, 'hint') : 'no hints'}, ${plural(game.streak, 'day')} in a row.`;

/** The result as a message to send. It shows the start of the puzzle, never the answer. */
function shareText() {
  const {module, puzzle, day} = game;
  return [`${['Daily Pause', puzzleNumber(day)].filter(Boolean).join(' ')} · ${module.name}`, statsLine().replaceAll('\u00a0', ' '), '',
    ...module.shareRows(puzzle), '', `Beat ${clockTime(game.elapsed)}? 👉 ${PAGE_URL}`].join('\n');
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

// ------------------------------------------------------------------ A new day

function showNext() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
  $('next-puzzle').hidden = !game || !game.solved || game.day !== dayKey(now);
  $('next-puzzle').textContent = `Next puzzle in ${minutes < 60 ? plural(minutes, 'minute') : plural(Math.round(minutes / 60), 'hour')}`;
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

// ------------------------------------------------------------------ Loading

let loading = false;
let mustReload = false; // the page is older than its puzzle or its games

/**
 * Opens today's puzzle. `from` is the button that asked for it, if any. While a
 * board is on the page it stays there until the new one is ready.
 */
async function load(from = null) {
  if (loading) return;
  loading = true;
  const current = game, words = $(current ? 'new-day-text' : 'problem-text');
  // The button stays enabled so that it keeps the keyboard focus.
  from?.setAttribute('aria-disabled', 'true');
  if (from && !current) words.textContent = 'Trying again…';
  // A very quick second failure would otherwise look as if nothing happened.
  const seen = new Promise(done => { setTimeout(done, from && !current ? 600 : 0); });
  try {
    let found;
    try {
      found = await findPuzzle(dayKey(new Date()), !!from);
    } finally {
      await seen;
    }
    pauseClock();
    start(found);
    keepFiles();
    $('new-day-text').textContent = 'New puzzle ready.';
    $('new-day-button').textContent = 'Play it';
    if (from) view.focus();
  } catch (error) {
    attempt++;
    const kind = Object.prototype.hasOwnProperty.call(PROBLEMS, error.kind) ? error.kind : 'server';
    if (current && game === current) {
      words.textContent = PROBLEMS[kind];
      $('new-day-button').textContent = kind === 'reload' ? 'Reload' : 'Try again';
    } else {
      closeView?.abort();
      game = view = null;
      $('board').hidden = $('controls').hidden = $('how-to').hidden = true;
      layout.classList.remove('waiting');
      $('problem-text').textContent = PROBLEMS[kind];
      $('retry').textContent = kind === 'reload' ? 'Reload' : 'Try again';
      $('problem').hidden = false;
    }
    mustReload = kind === 'reload';
  } finally {
    from?.setAttribute('aria-disabled', 'false');
    loading = false;
  }
}

const loadFrom = event => { if (mustReload) location.reload(); else load(event.currentTarget); };

// ------------------------------------------------------------------ Buttons and events

$('undo').addEventListener('click', undo);
$('share').addEventListener('click', share);
$('retry').addEventListener('click', loadFrom);
$('new-day-button').addEventListener('click', loadFrom);

$('clear').addEventListener('click', () => {
  if (atStart()) return;
  change(game.module.start(game.puzzle), 'Board cleared. Undo brings it back.');
  $('message-text').textContent = 'Cleared.';
});

$('hint').addEventListener('click', () => {
  if (!hint) {
    hint = game.module.hint(game.puzzle, game.state);
    if (hint) { game.hints++; save(); }
  }
  draw();
  if (!hint) $('message-text').textContent = 'No hint here. Try Undo.';
  const squares = hint?.targets.length && hint.targets.length <= 8 ?
    ` Outlined: ${hint.targets.map(cell => place(game.puzzle.size, cell)).join('; ')}.` : '';
  announce((hint ? hint.text : $('message-text').textContent) + squares);
  $('message').scrollIntoView({block: 'nearest'});
});

$('apply-hint').addEventListener('click', () => {
  if (!hint) return;
  // The button disappears, so keep keyboard users near where they were.
  $('hint').focus({preventScroll: true});
  change(hint.next, hint.spoken);
});

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undo();
  }
});

// Script moves the focus after a tap. Only keyboard users need to see where it is.
window.addEventListener('pointerdown', () => { layout.dataset.input = 'pointer'; }, true);
window.addEventListener('keydown', () => { layout.dataset.input = 'keyboard'; }, true);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseClock(); save(); } else { checkDate(); runClock(); }
});
// Solved in another tab: show it here too.
window.addEventListener('storage', event => {
  if (event.key === DAYS_KEY && game && !game.solved && readSaved(game.day)?.solved) start(game);
});
window.addEventListener('pagehide', () => { pauseClock(); save(); });
window.addEventListener('pageshow', () => { checkDate(); runClock(); });
setInterval(checkDate, 15000);
load();
