/* Recorrido guiado de la bitácora.
   - "visita": se muestra la primera vez que alguien abre la bitácora.
   - "viajero": se muestra la primera vez que el viajero entra al modo edición.
   Para anunciar novedades, sube TOUR_VER y marca los pasos nuevos con since. */
(function () {
  const TOUR_VER = { visita: 1, viajero: 1 };
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const V = () => window.VIAJE || {};

  function pasos(tipo) {
    const L = []; const add = o => L.push(Object.assign({ since: 1 }, o));
    if (tipo === 'visita') {
      add({ t: 'Bienvenido a la bitácora', d: 'Aquí se sigue día a día el viaje en Escarabajo 1982: kilómetros, ruta, fotos y lugares. Te lo mostramos en medio minuto.' });
      add({ sel: '.stats', t: 'El viaje en cifras', d: 'Kilómetros recorridos según el odómetro, días de viaje y países visitados. Se actualiza con cada jornada nueva.' });
      add({ sel: '#tramos', t: 'Tramos', d: 'El viaje se divide en tramos. Cuando haya más de uno, aquí eliges cuál ver.' });
      add({ sel: '#map', t: 'Mapa de la ruta', d: 'La ida va en verde y el retorno en naranja. Los puntos naranjos son sitios destacados. Toca un tramo del mapa para ver esa jornada.' });
      add({ sel: '.tw', t: 'Jornada por jornada', d: 'Cada fila es un día: desde dónde, hasta dónde, km del día y acumulado. Tócala para ver la nota y las fotos.' });
      add({ sel: '#strip', t: 'Fotos', d: 'Todas las fotos del tramo, en orden. Toca una para verla en grande.' });
      add({ sel: '#kmlLink', t: 'Llévala a Google Maps', d: 'Descarga la ruta en KML e impórtala en Google My Maps para verla o compartirla.' });
      add({ sel: '#tourLink', t: 'Manual y recorrido', d: 'Al final de la página están el manual de uso y este recorrido, por si quieres verlo de nuevo.' });
      add({ sel: '#btnLogin', t: 'Modo viajero', d: 'Es la entrada del viajero para anotar el viaje. Si solo estás mirando, no necesitas entrar.' });
    } else {
      add({ pre: () => V().openPanel && V().openPanel('jor'), t: 'Modo viajero', d: 'Desde aquí anotas el viaje. Funciona sin señal: todo queda guardado en el teléfono y se sube solo cuando vuelve internet.' });
      add({ pre: () => V().openPanel('jor'), sel: '.sync', t: 'Estado de subida', d: 'Aquí ves si todo está sincronizado o cuántos cambios esperan señal. "Sincronizar" fuerza la subida.' });
      add({ pre: () => V().openPanel('jor'), sel: '#jHitos', t: 'Recorrido del día', d: '"Desde" se llena solo con el último destino. Escribe "Hasta" y, si pasaste por otros lugares, agrega paradas intermedias. Si "Hasta" queda vacío, cuenta como día de estadía.' });
      add({ pre: () => V().openPanel('jor'), sel: '#jHint', t: 'Lugares nuevos', d: 'Si el lugar no está en la lista, aparece un botón para ubicarlo: usa tu GPS (funciona sin internet) o toca el mapa.' });
      add({ pre: () => V().openPanel('jor'), sel: '#jOdo', t: 'Odómetro', d: 'Anota lo que marca el odómetro al llegar y los km del día se calculan solos.' });
      add({ pre: () => V().openPanel('jor'), sel: '#jFotos', t: 'Fotos', d: 'Elige varias de la galería. Se achican en el teléfono antes de subir para no gastar datos.' });
      add({ pre: () => V().openPanel('sit'), sel: '#fSit', t: 'Sitios', d: 'Marca lugares que valga la pena recordar: camping, paso fronterizo, taller o mirador, con nota y fotos.' });
      add({ pre: () => V().openPanel('via'), sel: '#fTramo', t: 'Tramos y portada', d: 'Cuando empiece otra etapa, crea un tramo nuevo. Aquí también cambias la foto de portada y el título.' });
      add({ pre: () => { V().closePanel(); }, sel: '.tw', t: 'Corregir una jornada', d: 'Toca cualquier jornada de la tabla y luego "Editar" para cambiarla o borrarla.' });
      add({ pre: () => V().openPanel('ayu'), sel: '[data-pane="ayu"]', t: 'Ayuda', d: 'Aquí tienes un resumen, el botón para repetir este recorrido y el manual de uso completo.' });
    }
    return L;
  }
  const visto = tipo => { try { return +(localStorage.getItem('viaje_tour_' + tipo) || 0); } catch (_) { return 0; } };
  const marca = tipo => { try { localStorage.setItem('viaje_tour_' + tipo, String(TOUR_VER[tipo])); } catch (_) {} };

  function mostrar(tipo, todo) {
    const seen = visto(tipo); let L = pasos(tipo); const nuevo = !todo && seen > 0;
    if (!todo) L = L.filter(s => s.since > seen);
    if (!L.length) { marca(tipo); return; }
    document.querySelectorAll('.tour').forEach(x => x.remove());
    let i = 0, target = null;
    const root = document.createElement('div'); root.className = 'tour'; document.body.appendChild(root);
    const cerrar = () => { marca(tipo); window.removeEventListener('resize', ubica); document.removeEventListener('keydown', tecla); root.remove(); };
    const tecla = e => { if (e.key === 'Escape') cerrar(); if (e.key === 'ArrowRight') sig(); if (e.key === 'ArrowLeft' && i > 0) { i--; pinta(); } };
    document.addEventListener('keydown', tecla);
    function ubica() {
      const hole = root.querySelector('.thole'), card = root.querySelector('.tcard'); if (!card) return;
      const H = window.innerHeight;
      if (target && document.contains(target) && target.getClientRects().length) {
        const r = target.getBoundingClientRect(), p = 6, top0 = Math.max(r.top - p, 4), bot = Math.min(r.bottom + p, H - 4);
        hole.style.cssText = `display:block;left:${r.left - p}px;top:${top0}px;width:${r.width + 2 * p}px;height:${Math.max(bot - top0, 20)}px`;
        const ch = card.offsetHeight, below = H - bot, above = top0;
        const top = below >= ch + 24 ? bot + 14 : above >= ch + 24 ? top0 - 14 - ch : H - ch - 16;
        card.style.top = Math.max(16, top) + 'px';
      } else { hole.style.display = 'none'; card.style.top = Math.max(16, (H - card.offsetHeight) / 2) + 'px'; }
      root.querySelector('.tbd').style.background = target ? 'transparent' : 'rgba(15,25,21,.6)';
    }
    function sig() { if (i >= L.length - 1) cerrar(); else { i++; pinta(); } }
    function pinta() {
      const s = L[i], last = i === L.length - 1;
      try { s.pre && s.pre(); } catch (_) {}
      root.innerHTML = `<div class="tbd"></div><div class="thole"></div><div class="tcard" role="dialog" aria-label="${esc(s.t)}">` +
        (nuevo ? '<div class="te">Novedades</div>' : '') + `<div class="tt">${esc(s.t)}</div><div class="td">${esc(s.d)}</div>` +
        `<div class="tf"><span class="tm">${i + 1} de ${L.length}</span><span style="flex:1"></span>${last ? '' : '<button class="ghost tl" data-ts>Saltar</button>'}${i > 0 ? '<button class="ghost" data-tp>Atrás</button>' : ''}<button data-tn>${last ? 'Terminar' : 'Siguiente'}</button></div></div>`;
      target = s.sel ? $(s.sel) : null;
      if (target) { const pnl = target.closest('.panel'); if (!pnl) target.scrollIntoView({ block: 'center' }); else target.scrollIntoView({ block: 'nearest' }); }
      setTimeout(ubica, 60); setTimeout(ubica, 320);
      root.querySelector('[data-tn]').focus();
    }
    root.onclick = e => {
      if (e.target.closest('[data-tn]')) sig();
      else if (e.target.closest('[data-tp]')) { if (i > 0) { i--; pinta(); } }
      else if (e.target.closest('[data-ts]')) cerrar();
    };
    window.addEventListener('resize', ubica);
    pinta();
  }
  window.tourAuto = tipo => { if (visto(tipo) < TOUR_VER[tipo] && !document.querySelector('.tour')) setTimeout(() => mostrar(tipo, false), 500); };
  window.tourShow = tipo => mostrar(tipo, true);
})();
