// Browsers slow down timers in tabs you aren't looking at, but not inside a worker.
setInterval(() => postMessage(null), 25);
