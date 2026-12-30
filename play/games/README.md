# A game on the daily puzzle page

`/play/` shows one puzzle a day. The page itself (`page.js`, `page.css`) does
everything that is the same for all games. A game is one module and one
stylesheet in this folder. `star-battle.js` and `mini-sudoku.js` are the
examples to copy. `kit.js` has the shared parts.

## What the page does

- Asks `/api/daily-puzzle?date=YYYY-MM-DD` once a day, keeps the reply with the
  progress in this browser, and loads only today's module and stylesheet.
- Heading, date, puzzle number, days in a row, the new-day banner and errors.
- The state of the board: Undo, Clear, saving, restoring, a second tab.
- The clock, the Solved panel, Share, the message line, the Hint and "Do it"
  buttons, screen-reader messages.

A game never touches storage, the network, the address, the clock or elements
outside the two it is given.

## Files

`games/<file>.js` and `games/<file>.css`. The names are in `GAMES` in `page.js`:
`star-battle`, `mini-sudoku`, `jigsaw-sudoku`, `picture-logic`, `colour-links`,
`train-tracks`, `number-trail`, `light-up`. Both files must exist. A new file is
published only after it is added to the list in `scripts/build.py`.

The page allows no inline styles or scripts and no files from elsewhere. Setting
`element.style` or `style.setProperty` in JavaScript is fine; a `style="…"`
attribute or `innerHTML` with one is not. Plain JavaScript that works in Safari
on iOS 16.

Every rule in a game's CSS starts with its own class, for example `.star-battle`,
put on the grid with `grid.element.classList.add(…)`. For buttons, start with
`[data-game="lightUp"]` (the `kind` of the puzzle).

## The module

`export default` an object with all of these. `puzzle` is what `read` returned.
`state` is the player's board in any form the game likes. **Never change a state
in place**: make a new one, because Undo keeps the old ones.

| Name | What it is |
|---|---|
| `api` | `1`, the version of this interface |
| `name` | `'Mini Sudoku'`: heading and shared result |
| `rule` | One line under the heading, at most about 10 words |
| `tip` | What to do first, a few words. Shown until `progress` has something to say |
| `howTo` | Three or four short lines, or a function of `puzzle` that returns them |
| `keys` | One line about the keyboard, starts with `Keyboard:`. Phones do not show it |
| `keysSpoken` | The same in full words for screen readers |
| `read(data)` | Checks the received data and returns `puzzle`. Must have `size`. Throws when anything is wrong (`need(condition, 'what')`), also when `answer` does not solve the puzzle |
| `start(puzzle)` | The state before the first step. Clear goes back to it |
| `save(puzzle, state)` | The state as text. Equal states give equal text |
| `restore(puzzle, text)` | The state again, or `null` when the text does not fit this puzzle |
| `isSolved(puzzle, state)` | From the rules only, never by comparing with `answer` |
| `problems(puzzle, state)` | Broken rules: `{cells, short, text}`. `cells` is a `Set` of squares to mark, `short` a few visible words (`'Stars can’t touch.'`), `text` the same in full for screen readers. No broken rule: an empty `Set` and `''`. More fields are allowed, for example wrong clues, for the game's own `draw` |
| `progress(puzzle, state)` | A few words such as `'★ 2 of 6'`, or `''` to show `tip` |
| `undone(puzzle, before, now)` | Spoken after Undo, for example `'Row 1, column 2 is empty again.'` `before` is the state that came back |
| `hint(puzzle, state)` | See below |
| `shareRows(puzzle)` | A list of emoji rows showing the start of the puzzle. It gets no state, and it must never use `answer` |
| `build(page)` | Fills the board. See below |

### Hints

`hint` returns

```js
{
  short,    // a few visible words: 'Only 4 fits here.'
  text,     // the reason in full, for screen readers
  targets,  // squares to outline
  context,  // squares to shade: where to look
  next,     // the state after "Do it"
  spoken,   // said after "Do it": '4 placed, row 1, column 2.'
}
```

1. If something on the board is wrong, point at that first (`'This 3 can’t
   stay.'`) and let "Do it" take it away.
2. Otherwise give a step with a reason the player can see on the board.
3. Otherwise give one step from `answer` (`'Tricky one. …'`).

`answer` may be used to check a step and to find a wrong entry. In a game where
other solutions are also correct, a board that can still be finished is not
wrong, and a finished one never is. Every "Do it" must bring the board nearer to
solved, so that pressing Hint and "Do it" again and again always solves it.
`null` means there is no hint; avoid it.

Give words about a mistake or a step, never code that makes puzzles.

### build(page)

`page` has:

| Name | What it is |
|---|---|
| `puzzle` | From `read` |
| `board` | An empty element, as wide as the board may be. Put the grid in it, and clues beside the grid if the game has them |
| `extras` | An empty element between the message line and Undo, for buttons |
| `state`, `solved` | The present values; always read them again |
| `change(next, spoken)` | One finished step of the player. The page adds it to Undo, saves, draws, says `spoken` and looks whether the puzzle is solved. Do not call it when nothing changed |
| `preview(next)` | Shows a drag that is still going on. It is not saved and not a step. `preview(null)` shows the real state again; `change` also ends it |
| `redraw()` | Draws again after a change that is not part of the state, such as another chosen square |
| `signal` | Give it to every `addEventListener` on `window` or `document`: `{signal: page.signal}`. The page removes the board on a new day |

`build` returns `{draw(view), focus()}`. The page calls `draw` after every
change with `view = {state, solved, problems, hint}`; `hint` is `null` when none
is shown. `focus` puts the keyboard focus on the board.

## kit.js

`createGrid(page, options)` makes the square board, with `role="grid"`, one tab
stop, arrow keys, Home and End, taps, drags and names for screen readers. It
marks the squares of `problems.cells`, `hint.targets` and `hint.context` itself.
Append `grid.element` to `page.board`. It also has `nodes` (the squares), `draw`,
`focus(cell)`, `focused` (the square with the focus) and `moveTo(cell)`, which
moves the tab stop but not the focus. Options:

| Name | What it is |
|---|---|
| `label` | `'Star Battle board'` |
| `regions` | Optional region number per square: draws thick lines between regions |
| `first` | The square that Tab reaches first, 0 if left out |
| `cell(node, cell)` | Fill one square once: classes, pictures |
| `paint(node, cell, view)` | Update one square and return its words: `'marked empty'`. The kit adds the row, the column and "breaks a rule" |
| `tap(cell)` | A tap, Space or Enter |
| `select(cell)` | The focus moved to this square, by tap or key |
| `key(key, cell, event)` | Any other key. Return `true` if the game used it. It is asked before the arrow keys, so a path game can draw with `event.shiftKey` and an arrow. Letters are lower case |
| `drag` | `'none'`; `'sideways'`: a finger that moves up or down scrolls the page; `'free'`: the finger draws in all directions and the board does not scroll. Use `'free'` only when the game must draw paths |
| `stroke` | `{begin(cell), move(cells), end(), cancel()}` for drags, all optional |

`begin` comes with every press. `move` gives the squares entered since the last
call, in order and without gaps; with `'free'` each shares a side with the one
before. Then either `end`, or `cancel` when the press was only a tap (`tap`
follows), became a scroll or got a second finger. In `move` call `page.preview`,
in `end` call `page.change`, in `cancel` call `page.preview(null)`.

Also in `kit.js`:

- `numberButtons(page, count, put)`: buttons 1 to `count` and an eraser (`put(0)`).
- `readRegions(text, size)`: `"AAB…"` to region numbers.
- `chooseTones(size, regions)` and `TONES`: a soft colour per region (class
  `tone-0` to `tone-9` on a square) with its `name` and share `square`.
- `icon(className, path)`: a small SVG on a 24 × 24 field.
- `markIcon()`: the ✕ of every game. Put it in a square; it shows while the square
  has the class `is-mark`, until the board is solved.
- `need`, `areNumbers`: checks for `read`.
- `around`, `beside`: the eight or four squares next to a square.
- `place(size, cell)`: `'row 2, column 3'`. `plural`, `listed`, `capital`.

`mini-sudoku.js` also exports `sudoku(options)`, which makes a whole sudoku from
any kind of area. `jigsaw-sudoku.js` imports it. `colour-links.js` exports the
parts for drawing paths with a finger, which `number-trail.js` imports.

## page.css

Useful in a game's stylesheet: `--square` (the width of one square, inside a
`.cell`), `--region-line`, `--clash`, `--hint`, `--ink`, `--quiet`, `--sage`,
`--link`, `--panel`, `--tile`, `--line`. The class `tool` makes a button.
Colour must never be the only sign. Turn animations off for
`prefers-reduced-motion`.

## Words

Few and simple, with British spelling: visible messages of about six words, which
fit on one line of a phone, one short rule line. The board should explain itself.

## A game's own page

`/play/star-battle/` and seven more: one practice board that stays the same,
the rules and the first steps. `scripts/build.py` makes each page from
`play/practice/page.html` and its words in `play/practice/pages.json`. The board
is `play/<game>/board.json`; it belongs to no date. `practice.js` runs it with the
same module as the daily puzzle. Never add more boards or a list of them here.
