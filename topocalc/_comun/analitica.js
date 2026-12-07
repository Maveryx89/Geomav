/* Google Analytics 4 — Topo de Bolsillo y sus apps (herramientas, Pórticos, Pizarra, etc.)
   Un solo archivo para todas las páginas de /topocalc/: cambia aquí el ID y queda en todas.
   - Cada página envía su vista con su ruta (page_path) y su título, y el parámetro «app» con el nombre corto de la app.
   - Solo mide en la web publicada (geomav.me); no mide en la app Android (Capacitor) ni en pruebas locales.
   - Eventos automáticos al tocar botones de exportar, importar, compartir/imprimir y calcular.
   - Otros scripts pueden enviar eventos propios con: tdbEvento('nombre', { ... }) */
(function () {
  'use strict';
  var GA_ID = 'G-WRLQ3MLLSD';   // ← ID de medición de GA4 (formato G-XXXXXXXXXX). Vacío = no se mide nada.

  window.tdbEvento = function () {};
  if (!/^G-[A-Z0-9]{4,14}$/.test(GA_ID)) return;
  if (!/^(www\.)?geomav\.me$/.test(location.hostname)) return;
  var cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) return;

  // Nombre corto de la app según la carpeta: /topocalc/herramientas/area/ → «area», /topocalc/Porticos/ → «Porticos»
  var partes = location.pathname.replace(/^\/topocalc\/?/, '').split('/').filter(Boolean);
  if (partes.length && /\.html$/.test(partes[partes.length - 1])) {
    var pag = partes.pop().replace(/\.html$/, '');
    if (pag !== 'index') partes.push(pag);
  }
  if (partes[0] === 'herramientas') partes.shift();
  var app = partes.join('/') || 'inicio';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  gtag('js', new Date());
  gtag('config', GA_ID, { app: app, page_title: document.title, page_path: location.pathname + location.hash });

  window.tdbEvento = function (nombre, params) {
    var p = params || {};
    p.app = app;
    gtag('event', nombre, p);
  };

  // Eventos por texto del botón: funciona en todas las apps sin tocar cada una
  var REGLAS = [
    ['exportar', /export|descarg|excel|\bpdf\b|\bkml\b|\bkmz\b|\bdxf\b|\bcsv\b|guardar archivo/i],
    ['importar', /import|cargar (archivo|planilla|excel|csv)|abrir archivo/i],
    ['compartir', /compartir|imprimir|whatsapp/i],
    ['calcular', /calcul|resolver/i]
  ];
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('button, a, [role="button"], input[type="button"], input[type="submit"]');
    if (!el) return;
    var txt = (el.innerText || el.value || el.title || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    if (!txt) return;
    for (var i = 0; i < REGLAS.length; i++) {
      if (REGLAS[i][1].test(txt)) { window.tdbEvento(REGLAS[i][0], { boton: txt.slice(0, 60) }); return; }
    }
  }, true);
})();
