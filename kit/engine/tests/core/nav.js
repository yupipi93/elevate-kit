// Runs deferred, before DOMContentLoaded: the engine has not built its scenes yet.
window.__early = { calls: 0, at: 0 };
Elevate.scenes.onProgress('#strip', function () { window.__early.calls++; });
Elevate.scenes.at(document.querySelector('#strip'), 0.5, function () { window.__early.at++; });
