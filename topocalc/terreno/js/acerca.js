/* Botón ⓘ «Acerca de» (módulo compartido de Topo de Bolsillo), fijo en la barra superior. */
(function () {
  function poner(src, alTerminar, datos) {
    var s = document.createElement('script');
    s.src = src;
    for (var k in datos || {}) s.setAttribute('data-' + k, datos[k]);
    s.onload = s.onerror = alTerminar || null;
    document.head.appendChild(s);
  }
  poner('../_comun/novedades-topo.js', function () {
    poner('../_comun/acerca-de.js', null, {
      app: 'Topo de Bolsillo', version: window.TOPO_VERSION || '',
      desc: 'Terreno: mapa, medición, replanteo, GNSS y ficha de predios. Funciona sin conexión.',
      host: '#barra .fila', clase: 'ico'
    });
  });
})();
