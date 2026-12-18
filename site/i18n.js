/* Elevate home page: the Spanish strings and the language switch.
   English is the page itself (the HTML). Spanish lives here, one entry per data-i18n key, written
   as HTML for the few strings with an <em>. This file loads in <head> BEFORE the engine, so its
   DOMContentLoaded listener runs first: the engine then splits and animates the Spanish text as if
   it had been written in the page. The choice is remembered (localStorage "elevate-lang") and also
   read from ?lang=es or ?lang=en; switching reloads the page in place. */
(function () {
  'use strict';
  var KEY = 'elevate-lang';
  var ES = {
    'skip': 'Saltar a la línea que hay que copiar',
    'nav.how': 'Cómo funciona',
    'nav.examples': 'Ejemplos',
    'nav.get': 'Descargar',
    'nav.src': 'Código en GitHub',
    'hero.title': 'Tu página, <em>elevada</em>.',
    'hero.lede': 'Un kit gratuito para agentes de IA. Dale una línea al tuyo: un equipo de papeles diseña, construye y juzga tu web hasta que impresiona.',
    'prompt.label': 'Pega esta línea en cualquier agente de IA',
    'copy': 'Copiar la línea',
    'copied': 'Copiada',
    'copied.status': 'Línea copiada. Pégala en tu agente.',
    'copy.manual': 'Línea seleccionada: pulsa Ctrl+C o Cmd+C para copiarla.',
    'prompt.note': 'Escribe tu web después de “Website:”, o déjalo y el agente trabaja sobre el proyecto en el que está.',
    'prompt.field': 'Tu web, después de Website:',
    'prompt.tool': '¿Ya tienes una herramienta, un panel de administración o un cuadro de mando? Se eleva donde está, sin romperlo: el agente guarda una copia, compara el antes y el después, y solo cambia la capa de presentación.',
    'hero.see': 'Ver cinco mundos que ha construido',
    'hero.how': 'Qué pasa cuando la pegas',
    'hero.src': 'Leer el código en GitHub',
    'same.kicker': 'La página que hace cualquier agente',
    'same.title': 'Pide una web a un agente y te da <em>esta página</em>.',
    'same.p': 'Una portada, tres tarjetas, un pie. Ordenada, y olvidada en un segundo, porque a todo el mundo le toca la misma.',
    'same.turn': 'Elevate la saca del montón.',
    'crew.kicker': 'Qué pasa cuando la pegas',
    'crew.title': 'Una línea. <em>Un equipo</em> hace el resto.',
    'crew.n1': 'Paso 1', 'crew.n2': 'Paso 2', 'crew.n3': 'Paso 3', 'crew.n4': 'Paso 4',
    'crew.1.t': 'Encargo',
    'crew.1.p': 'Tu línea se convierte en un encargo. Lo que supone, lo marca; nunca pregunta.',
    'crew.2.t': 'Tres conceptos',
    'crew.2.p': 'Tres directores creativos trabajan sin verse entre sí. Gana uno.',
    'crew.3.t': 'Construcción',
    'crew.3.p': 'Un desarrollador construye el ganador con el motor, escena a escena.',
    'crew.4.t': 'Juzgada, y rehecha',
    'crew.4.p': 'Ojos nuevos puntúan la página filmada. Por debajo de 8, vuelve al taller. Selva, de verdad: 6,2 y luego 7,8.',
    'role.1': 'Encargo', 'role.2': 'Dirección', 'role.3': 'Desarrollo', 'role.4': 'Revisión', 'role.5': 'Auditoría', 'role.6': 'Rehecho',
    'sheet.type': 'Website: una tienda de plantas en Mánchester',
    'tag.1': 'tema: plantas para pisos',
    'tag.2': 'sector: tienda',
    'tag.3': 'tono: sereno [supuesto]',
    'cc.a': 'A: una noche',
    'cc.b': 'B: la copa',
    'cc.c': 'C: la marea',
    'note.1': 'la luna es pequeña',
    'note.2': 'texto cortado en el móvil',
    'sheet.title': 'Bienvenido a nuestras soluciones',
    'badge.r1': 'Ronda 1',
    'badge.r2': 'Ronda 2',
    'road.kicker': 'Hechas con el kit, una línea cada una',
    'road.title': 'Cinco encargos, <em>cinco mundos</em>.',
    'road.p': 'Cuatro webs y un panel de trabajo, cada uno hecho por el mismo equipo para un cliente inventado para ponerlo a prueba. Recórrelos; abre el que quieras.',
    'selva.kind': 'Una tienda de plantas en Mánchester',
    'selva.p': 'Bajas desde la copa hasta el suelo del bosque.',
    'selva.open': 'Abrir Selva',
    'lumen.kind': 'Una lámpara de mesilla',
    'lumen.p': 'Una noche pasa junto a la cama, hasta que la lámpara hace su propio amanecer.',
    'lumen.open': 'Abrir Lumen',
    'raiz.kind': 'Una asociación de vecinos',
    'raiz.p': 'Las seis de la tarde, y sube la persiana del número 14.',
    'raiz.open': 'Abrir Raíz',
    'marea.kind': 'Un estudio de marca',
    'marea.p': 'Sube la marea, y cada cliente es un mar de su propio color.',
    'marea.open': 'Abrir Marea',
    'inv.tag': 'Una herramienta, no una web',
    'inv.kind': 'El monitor de un invernadero',
    'inv.p': 'Doce mesas de cultivo de un vistazo: cuál necesita agua primero y cuál pasará frío esta noche.',
    'inv.open': 'Abrir Invernadero',
    'exit.kicker': 'Lo siguiente en el camino',
    'exit.title': 'Y después, <em>la tuya</em>.',
    'plain.url0': 'tu página',
    'plain.url': 'Website: tu página',
    'plain.brand': 'Tu página', 'plain.n1': 'Tienda', 'plain.n2': 'Historia', 'plain.n3': 'Visítanos',
    'book.1': 'Tienda', 'book.2': 'Asociación', 'book.3': 'Estudio',
    'ha.badge': 'juzgada',
    'yours.title': 'Una línea. <em>El resto va solo.</em>',
    'yours.lede': 'Lo que la línea entrega a tu agente, pieza a pieza, en una sola página:',
    'part.1.t': 'El motor',
    'part.1.p': 'Escenas, un paseo lateral, una inundación de color, fondos que responden a la mano.',
    'part.2.t': 'El manual',
    'part.2.p': 'Gusto por sector: cómo debe sentirse una tienda de plantas, un estudio o una asociación.',
    'part.3.t': 'El equipo',
    'part.3.p': 'Seis papeles con sus instrucciones, del encargo a la auditoría creativa.',
    'part.4.t': 'La herramienta de control',
    'part.4.p': 'Una película de la página y vida medida. Pasa, o dice qué arreglar.',
    'part.5.t': 'Cinco ejemplos',
    'part.5.p': 'Cuatro webs y un panel, con sus guiones, para ver el abanico, nunca para copiar.',
    'top.kicker': 'Última planta',
    'top.title': 'Copia la línea. <em>Tu agente sigue desde aquí.</em>',
    'get.zip': 'Descargar el kit',
    'get.src': 'Código en GitHub',
    'get.agents': 'Para agentes: suma de control y archivos',
    'get.note': 'Para agentes que no pueden descomprimir, cada archivo también se sirve suelto en /kit/.',
    'get.sum': 'sha256',
    'get.sumstatus': 'tal como aparece en /health.json',
    'get.sumok': 'coincide con /health.json',
    'get.l1': 'a lo que apunta la línea',
    'get.l2': 'la puerta de entrada del kit',
    'get.l3': 'el índice para agentes',
    'get.l4': 'versión y suma de control',
    'foot.model': 'Elevate funciona con cualquier agente de programación capaz, y el resultado depende del modelo. Esta página y los cinco ejemplos se construyeron con Claude Opus 5.5 como modelo desarrollador, con rondas de auditoría independientes. Los modelos más capaces dan mejores resultados.',
    'foot.p': null
  };
  var EN = {
    'copied': 'Copied',
    'copied.status': 'Line copied. Paste it into your agent.',
    'copy.manual': 'Line selected: press Ctrl+C or Cmd+C to copy it.',
    'prompt.field': 'Your site, after Website:',
    'badge.r2': 'Round 2',
    'get.sumok': 'matches /health.json'
  };

  function stored() {
    var q = /[?&]lang=(en|es)\b/.exec(location.search);
    if (q) { try { localStorage.setItem(KEY, q[1]); } catch (e) { /* private mode */ } return q[1]; }
    try { return localStorage.getItem(KEY) === 'es' ? 'es' : 'en'; } catch (e) { return 'en'; }
  }
  var lang = stored();
  var root = document.documentElement;
  root.lang = lang;

  window.ElevateI18n = {
    lang: lang,
    t: function (key) { var d = lang === 'es' ? ES : EN; return d[key] || EN[key] || key; }
  };

  function apply() {
    if (lang === 'es') {
      document.title = 'Elevate: una línea para que cualquier agente de IA construya una web que impresiona';
      var meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', 'Elevate es un kit gratuito para agentes de IA. Pega una línea en el tuyo: lee tu web, diseña tres ideas, construye la mejor, la hace juzgar por ojos nuevos y la rehace hasta que impresiona.');
      Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
        var v = ES[el.getAttribute('data-i18n')];
        if (typeof v === 'string') el.innerHTML = v;
      });
      var foot = document.querySelector('[data-i18n="foot.p"]');
      if (foot) foot.textContent = foot.textContent
        .replace(/^Version (\S+), release (\S+), (\S+) files\./, 'Versión $1, publicación $2, $3 archivos.')
        .replace('This page was built with the kit it gives away, on the same engine.', 'Esta página se hizo con el kit que regala, sobre el mismo motor.')
        .replace('The five examples are made-up clients, invented to test the kit.', 'Los cinco ejemplos son clientes inventados para poner a prueba el kit.');
    }
    var btn = document.querySelector('[data-lang-toggle]');
    if (btn) {
      var other = lang === 'es' ? 'en' : 'es';
      btn.textContent = other.toUpperCase();
      btn.setAttribute('lang', other);
      btn.setAttribute('aria-label', other === 'es' ? 'Ver en español' : 'View in English');
      btn.addEventListener('click', function () {
        try { localStorage.setItem(KEY, other); } catch (e) { /* private mode */ }
        if (/[?&]lang=/.test(location.search)) {
          var search = location.search.replace(/([?&])lang=(en|es)&?/, '$1').replace(/[?&]$/, '');
          history.replaceState(null, '', location.pathname + search + location.hash);
        }
        location.reload();
      });
    }
  }
  document.addEventListener('DOMContentLoaded', apply);
})();
