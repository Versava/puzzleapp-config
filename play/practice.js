// A game's own page, such as /play/star-battle/: one practice board that stays
// the same. It uses the games of the daily puzzle and games/README.md, without
// clock, days in a row, saved progress or Share.
import {place} from '/play/kit.js';

const $ = id => document.getElementById(id);
const layout = document.querySelector('.play-layout');

let module, puzzle, view, state;
let history = [], hint = null, preview = null, solved = false;

function announce(text) {
  const live = $('live');
  // A changed ending makes screen readers repeat identical messages.
  live.textContent = live.textContent === text ? `${text}\u00a0` : text;
}

const atStart = () => module.save(puzzle, state) === module.save(puzzle, module.start(puzzle));

function draw() {
  if (!view) return; // the board is still being built
  const now = preview ?? state, shown = preview === null ? hint : null;
  const problems = module.problems(puzzle, now);
  view.draw({state: now, solved, problems, hint: shown});
  $('controls').hidden = solved;
  $('done').hidden = !solved;
  $('undo').setAttribute('aria-disabled', String(!history.length));
  $('clear').setAttribute('aria-disabled', String(atStart()));
  $('apply-hint').hidden = !shown;
  $('message-text').textContent = shown?.short || problems.short || module.progress(puzzle, now) || module.tip;
}

/** Makes `next` the state of the board, as one step that Undo can take back. */
function change(next, spoken, remember = true) {
  if (solved) return;
  if (remember) history.push(state);
  state = next;
  hint = preview = null;
  solved = module.isSolved(puzzle, state);
  $('board').classList.toggle('just-solved', solved);
  draw();
  if (solved) {
    $('done-title').focus({preventScroll: true});
    $('done').scrollIntoView({block: 'nearest'});
    announce('Solved.');
  } else {
    announce([spoken, module.problems(puzzle, state).text].filter(Boolean).join(' '));
  }
}

function undo() {
  if (solved || !history.length) return;
  const now = state, before = history.pop();
  change(before, `Undone. ${module.undone(puzzle, before, now)}`, false);
}

$('undo').addEventListener('click', undo);

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undo();
  }
});

$('clear').addEventListener('click', () => {
  if (atStart()) return;
  change(module.start(puzzle), 'Board cleared. Undo brings it back.');
  $('message-text').textContent = 'Cleared.';
});

$('hint').addEventListener('click', () => {
  hint ||= module.hint(puzzle, state);
  draw();
  if (!hint) $('message-text').textContent = 'No hint here. Try Undo.';
  const squares = hint?.targets.length && hint.targets.length <= 8 ?
    ` Outlined: ${hint.targets.map(cell => place(puzzle.size, cell)).join('; ')}.` : '';
  announce((hint ? hint.text : $('message-text').textContent) + squares);
  $('message').scrollIntoView({block: 'nearest'});
});

$('apply-hint').addEventListener('click', () => {
  if (!hint) return;
  // The button disappears, so keep keyboard users near where they were.
  $('hint').focus({preventScroll: true});
  change(hint.next, hint.spoken);
});

$('again').addEventListener('click', () => {
  state = module.start(puzzle);
  history = [];
  solved = false;
  $('board').classList.remove('just-solved');
  draw();
  view.focus();
  announce('The board is empty again.');
});

$('retry').addEventListener('click', () => location.reload());

// Script moves the focus after a tap. Only keyboard users need to see where it is.
window.addEventListener('pointerdown', () => { layout.dataset.input = 'pointer'; }, true);
window.addEventListener('keydown', () => { layout.dataset.input = 'keyboard'; }, true);

try {
  const [game, response] = await Promise.all([import(`/play/games/${layout.dataset.file}.js`), fetch('board.json')]);
  if (!response.ok) throw new Error('No board');
  module = game.default;
  puzzle = module.read(await response.json());
  state = module.start(puzzle);
  $('board').replaceChildren();
  view = module.build({
    puzzle,
    board: $('board'),
    extras: $('extras'),
    signal: new AbortController().signal,
    get state() { return state; },
    get solved() { return solved; },
    change,
    preview(next) { preview = next; draw(); },
    redraw: draw,
  });
  const keys = document.createElement('li');
  keys.className = 'keys';
  keys.textContent = module.keys;
  $('rules-list').append(keys);
  $('keys-help').textContent = module.keysSpoken;
  $('controls').classList.remove('waiting');
  draw();
} catch {
  view = null;
  $('board').hidden = $('controls').hidden = true;
  $('problem').hidden = false;
}
