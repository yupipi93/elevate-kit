/* Registers its type when the page's DOMContentLoaded handlers run, which is after the engine's
   own boot: the case of a deferred page script that arrives late (raiz, kit feedback 1.1). */
document.addEventListener('DOMContentLoaded', function () {
  Elevate.fields.registerType('bunting', function (host) {
    return {
      resize: function () {},
      step: function () {},
      draw: function () {
        var ctx = host.begin();
        ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0);
        ctx.fillStyle = 'rgb(200 40 40)';
        for (var i = 0; i < 12; i++) ctx.fillRect(40 + i * 80, 60, 40, 40);
        window.__buntingDrew = (window.__buntingDrew || 0) + 1;
      },
      settle: function () {}, arrive: function () {}, burst: function () {}
    };
  });
});
Elevate.on('ready', function () {
  var el = document.getElementById('jsmade');
  window.__jsField = Elevate.field(el, { type: 'drift' });
});
