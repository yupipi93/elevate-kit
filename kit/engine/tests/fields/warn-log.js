// Keeps every console.warn of the page in window.__warns, for tests that read engine warnings.
window.__warns = [];
(function () { var o = console.warn; console.warn = function () { window.__warns.push(Array.prototype.join.call(arguments, ' ')); return o.apply(console, arguments); }; })();
