// ─────────────────────────────────────────────
// PÁGINA ÍNDICE DEL PORTAFOLIO (/portafolio/)
// Arma las tarjetas a partir de portafolio-data.js (proyectosPortafolio y
// enVivo): no hay que tocar esta página para agregar proyectos.
// Dos vistas: «Por servicio» (secciones por tipo) y «Por proyecto» (agrupa
// todo lo que hay de una misma obra: tour, time-lapse, vuelo, planos).
// ─────────────────────────────────────────────
(function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Clave de obra: une "Cesfam Chillán Viejo" y "CESFAM Chillán Viejo", etc.
  const obraDe = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^levantamiento\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const servicios = [
    { id: 'tours', nombre: 'Recorridos 360°', icono: iconosPorTipo.tours, pagina: 'recorridos-360.html', desc: 'Tours virtuales para seguimiento de obra, venta de parcelas y levantamientos.' },
    { id: 'timelapse', nombre: 'Time-Lapse de Obra', icono: iconosPorTipo.timelapse, pagina: 'timelapse-obra.html', desc: 'El avance completo de una obra en un video corto.' },
    { id: 'drones', nombre: 'Drones / Mapeo', icono: iconosPorTipo.drones, pagina: 'drones-mapeo.html', desc: 'Ortomosaicos, modelos 3D y planos de vuelo.' },
    { id: 'topografia', nombre: 'Topografía', icono: iconosPorTipo.topografia, pagina: 'topografia.html', desc: 'Planos topográficos y de subdivisión.' },
    { id: 'imagenes', nombre: 'Imágenes 360°', icono: iconosPorTipo.imagenes360, pagina: 'imagenes-360.html', desc: 'Fotos 360° sueltas de terrenos y propiedades.' }
  ];
  const estados = { publicado: 'Publicado', obra: 'En preparación', pronto: 'Próximamente' };

  // ── Lista única de elementos ──
  const items = [];
  const urlsTour = new Set();
  (typeof enVivo !== 'undefined' ? enVivo : []).forEach(p => {
    if (p.url) urlsTour.add(p.url);
    items.push({ servicio: 'tours', titulo: p.titulo, lugar: p.lugar, tipo: p.tipo, estado: p.estado, detalle: p.detalle,
      href: p.url || '', externo: !!p.url, mini: p.mini ? '../' + p.mini : '', obra: obraDe(p.titulo) });
  });
  (proyectosPortafolio.tours || []).filter(p => p.real && !urlsTour.has(p.url)).forEach(p => {
    items.push({ servicio: 'tours', titulo: p.titulo, lugar: p.ubicacion, tipo: 'Recorrido 360°', estado: 'publicado', detalle: '',
      href: p.url, externo: true, obra: obraDe(p.titulo) });
  });
  ['timelapse', 'drones', 'topografia'].forEach(tipo => {
    const pag = servicios.find(s => s.id === tipo).pagina;
    (proyectosPortafolio[tipo] || []).filter(p => p.real).forEach(p => {
      items.push({ servicio: tipo, titulo: p.titulo, lugar: p.ubicacion, tipo: servicios.find(s => s.id === tipo).nombre, estado: 'publicado',
        detalle: '', href: pag + '?p=' + encodeURIComponent(p.id), externo: false, obra: obraDe(p.titulo) });
    });
  });
  items.push({ servicio: 'imagenes', titulo: 'Galería de imágenes 360°', lugar: 'Varios proyectos', tipo: 'Imágenes 360°', estado: 'publicado',
    detalle: 'Fotos 360° de terrenos y propiedades, una por punto.', href: 'imagenes-360.html', externo: false, obra: '' });

  // ── Tarjeta ──
  function tarjeta(it, conServicio) {
    const etiqueta = conServicio ? it.tipo : (it.lugar || it.tipo);
    const leer = !it.href ? '' : it.servicio === 'tours' ? 'Abrir recorrido ↗' : it.servicio === 'timelapse' ? 'Ver video →' : 'Ver proyecto →';
    const est = it.estado !== 'publicado' ? `<span class="porta-estado ${it.estado}">${estados[it.estado]}</span>` : '';
    const mini = it.mini ? `<span class="porta-mini" style="background-image:url('${esc(it.mini)}')"></span>` : '';
    const cuerpo = `${mini}<span class="articulo-card-etiqueta">${esc(etiqueta)}</span>${est}
      <h3 class="articulo-card-titulo">${esc(it.titulo)}</h3>
      ${it.detalle ? `<p class="articulo-card-resumen">${esc(it.detalle)}</p>` : conServicio && it.lugar ? `<p class="articulo-card-resumen">${esc(it.lugar)}</p>` : ''}
      ${leer ? `<span class="articulo-card-leer">${leer}</span>` : '<span class="articulo-card-leer">Muy pronto</span>'}`;
    const datos = `data-texto="${esc((it.titulo + ' ' + it.lugar + ' ' + it.tipo + ' ' + it.detalle).toLowerCase())}"`;
    return it.href
      ? `<a class="articulo-card" href="${esc(it.href)}" ${it.externo ? 'target="_blank" rel="noopener"' : ''} ${datos}>${cuerpo}</a>`
      : `<div class="articulo-card proximamente" ${datos}>${cuerpo}</div>`;
  }

  const cont = document.getElementById('portaContenido');
  const buscador = document.getElementById('buscadorPorta');
  const estado = document.getElementById('buscadorPortaEstado');
  let vista = 'servicio';

  function pintar() {
    let html = '';
    if (vista === 'servicio') {
      servicios.forEach(s => {
        const lista = items.filter(i => i.servicio === s.id);
        if (!lista.length) return;
        html += `<div class="porta-bloque"><div class="porta-bloque-cab"><h2>${s.icono} ${s.nombre} <small>${lista.length}</small></h2>
          <a href="${s.pagina}" class="porta-ver-todo">Ver con visor →</a></div><p class="porta-bloque-desc">${s.desc}</p>
          <div class="articulos-grid">${lista.map(i => tarjeta(i, false)).join('')}</div></div>`;
      });
    } else {
      const grupos = new Map();
      items.filter(i => i.obra).forEach(i => { if (!grupos.has(i.obra)) grupos.set(i.obra, []); grupos.get(i.obra).push(i); });
      // Primero las obras con más material
      const varios = [...grupos.values()].filter(l => l.length > 1).sort((a, b) => b.length - a.length);
      const sueltos = [...grupos.values()].filter(l => l.length === 1).flat();
      varios.forEach(lista => {
        const nombre = lista.find(i => i.servicio === 'tours') || lista[0];
        html += `<div class="porta-bloque"><div class="porta-bloque-cab"><h2>${esc(nombre.titulo)} <small>${lista.length}</small></h2></div>
          <p class="porta-bloque-desc">${esc(nombre.lugar || '')}</p>
          <div class="articulos-grid">${lista.map(i => tarjeta(i, true)).join('')}</div></div>`;
      });
      if (sueltos.length) html += `<div class="porta-bloque"><div class="porta-bloque-cab"><h2>Otros proyectos <small>${sueltos.length}</small></h2></div>
          <p class="porta-bloque-desc">Proyectos con un solo servicio.</p>
          <div class="articulos-grid">${sueltos.map(i => tarjeta(i, true)).join('')}</div></div>`;
    }
    cont.innerHTML = html;
    filtrar();
  }

  function filtrar() {
    const q = buscador.value.trim().toLowerCase();
    let n = 0;
    cont.querySelectorAll('.porta-bloque').forEach(b => {
      let vis = 0;
      b.querySelectorAll('.articulo-card').forEach(c => { const ok = !q || c.dataset.texto.includes(q); c.hidden = !ok; if (ok) vis++; });
      b.hidden = vis === 0; n += vis;
    });
    estado.textContent = q ? (n ? `${n} resultado${n === 1 ? '' : 's'}` : 'Sin resultados. Prueba con otra palabra.') : '';
  }

  document.querySelectorAll('.porta-vista button').forEach(b => b.addEventListener('click', () => {
    vista = b.dataset.vista;
    document.querySelectorAll('.porta-vista button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    pintar();
  }));
  buscador.addEventListener('input', filtrar);
  pintar();
})();
