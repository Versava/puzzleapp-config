// Jigsaw Sudoku: every row, column and coloured region holds each number once.
// The game itself is the sudoku of mini-sudoku.js. Here are only its regions.
import {TONES, beside, chooseTones, need, readRegions} from '../kit.js';
import {sudoku} from './mini-sudoku.js';

function readAreas({size, regions}) {
  const regionOf = readRegions(regions, size);
  // Every region is one piece.
  for (let region = 0; region < size; region++) {
    const reached = new Set([regionOf.indexOf(region)]);
    for (const cell of reached) {
      beside(size, cell).forEach(other => { if (regionOf[other] === region) reached.add(other); });
    }
    need(reached.size === size, 'regions');
  }
  return regionOf;
}

const game = sudoku({
  name: 'Jigsaw Sudoku',
  rule: 'No repeats in a row, column or colour.',
  howTo: [
    'Fill every empty square.',
    'No number twice in a row, column or colour.',
    'The dark numbers are fixed.',
  ],
  area: 'colour',
  readAreas,
  shareRows: ({size, areaOf}) => {
    const tones = chooseTones(size, areaOf);
    return Array.from({length: size}, (_, row) =>
      areaOf.slice(row * size, (row + 1) * size).map(region => TONES[tones[region]].square).join(''));
  },
});

export default {
  ...game,
  build(page) {
    const {size, areaOf} = page.puzzle, tones = chooseTones(size, areaOf);
    const view = game.build(page), grid = page.board.firstElementChild;
    const nodes = [...grid.querySelectorAll('.cell')];
    // The colours of Mini Sudoku, which may still be loaded, would hide the regions.
    grid.classList.replace('sudoku', 'jigsaw-sudoku');
    nodes.forEach((node, cell) => node.classList.add(`tone-${tones[areaOf[cell]]}`));
    return {
      ...view,
      draw(now) {
        view.draw(now);
        nodes.forEach((node, cell) =>
          node.setAttribute('aria-label', `${node.getAttribute('aria-label')}, ${TONES[tones[areaOf[cell]]].name} region`));
      },
    };
  },
};
