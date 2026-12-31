// Runs before the first paint: a link with a disk opens in a dark room.
document.documentElement.classList.toggle("night", location.hash.length > 1);
