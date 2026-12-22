// The page now runs page.js. A browser that still holds the old page asks for
// this file: tell the player to load the new one.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  $('board').hidden = $('controls').hidden = true;
  $('problem-text').textContent = 'This page was updated.';
  $('retry').textContent = 'Reload';
  $('retry').addEventListener('click', () => location.reload());
  $('problem').hidden = false;
})();
