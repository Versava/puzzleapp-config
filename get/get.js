// An iPhone or iPad goes straight on to the App Store. Everybody else sees the page.
// An iPad can call itself a Mac, but no Mac has a touch screen.
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
if (isApple) location.replace(document.querySelector('.store-link').href);
