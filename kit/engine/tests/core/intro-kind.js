// Test helper: ?kind=gather|curtain|draw|assemble picks the intro kind before the engine boots.
(function () {
  var m = /[?&]kind=([a-z]+)/.exec(window.location.search);
  var hero = document.getElementById('hero');
  if (m && hero) hero.setAttribute('data-el-intro', m[1]);
})();
