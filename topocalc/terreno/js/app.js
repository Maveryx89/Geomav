/* Terreno: interfaz, barra superior, pestañas y herramientas de dibujo. */
import { CRS, desdeLonLat, aLonLat, esGeografico, opcionesCRS } from './crs.js';
import { $, esc, num, ajuste, avisar, gms } from './util.js';
import { db, crearProyecto, borrarCapa, capaPorNombre, tocar, guardarImportacion } from './db.js';
import { mapa, ponerBase, dibujar, refrescarEtiquetas, alTocarElemento, verticesVisibles } from './mapa.js';
import * as gps from './gps.js';
import { importarArchivo, ACEPTA } from './importar/index.js';
import { exportar, restaurar } from './respaldo.js';
import * as medir from './medir.js';
import * as cogo from './cogo.js';
import * as cartera from './cartera.js';
import * as replanteo from './replanteo.js';
import * as gnss from './gnss.js';

let crs = ajuste.leer('crs', 'EPSG:5361');
if (!CRS[crs]) crs = 'EPSG:5361';
let proyectoId = ajuste.leer('proyecto', null);
let tab = null;

/* ---------- Barra superior ---------- */
let lectura = null;   // {lat, lon, z, fuente}
function mostrarCoords() {
  if (!lectura) return;
  const [x, y] = desdeLonLat(crs, lectura.lon, lectura.lat);
  const geo = esGeografico(crs);
  $('cE').textContent = geo ? `Lat ${lectura.lat.toFixed(7)}` : `E ${num(x)}`;
  $('cN').textContent = geo ? `Lon ${lectura.lon.toFixed(7)}` : `N ${num(y)}`;
  $('cZ').textContent = `Z ${num(lectura.z, 2)}`;
  $('filaDec').hidden = geo;   // con «Lat/Lon» elegido, la primera fila ya muestra los decimales
  $('cLat').textContent = `Lat ${lectura.lat.toFixed(6)}`;
  $('cLon').textContent = `Lon ${lectura.lon.toFixed(6)}`;
  $('cLatG').textContent = gms(lectura.lat, 'N', 'S');
  $('cLonG').textContent = gms(lectura.lon, 'E', 'W');
  $('cFuente').textContent = lectura.fuente;
  $('btnCopiar').hidden = false;
}
/* Las tres coordenadas como texto, para pegar en un mensaje o correo. */
function textoCoords() {
  const { lat, lon, z, fuente } = lectura;
  const cota = Number.isFinite(z) ? ` · Z ${num(z, 2)}${/aproximada/.test(fuente) ? ' (aprox.)' : ''}` : '';
  const dec = `Grados decimales: ${lat.toFixed(6)}, ${lon.toFixed(6)}`;
  const sexa = `GMS: ${gms(lat, 'N', 'S')} ${gms(lon, 'E', 'W')}`;
  if (esGeografico(crs)) return [dec + cota, sexa].join('\n');
  const [x, y] = desdeLonLat(crs, lon, lat);
  return [`${CRS[crs].nombre}: E ${num(x)} · N ${num(y)}${cota}`, dec, sexa].join('\n');
}
$('btnCopiar').onclick = async () => {
  const texto = textoCoords();
  try { await navigator.clipboard.writeText(texto); }
  catch {   // navegadores sin permiso de portapapeles
    const a = Object.assign(document.createElement('textarea'), { value: texto });
    document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove();
    if (!ok) return avisar('No se pudo copiar.');
  }
  avisar('Coordenadas copiadas.');
};
function alGPS(p) {
  const primero = !lectura?.gps;
  lectura = { ...p, gps: true, fuente: p.solucion ? `GNSS ${p.solucion}${p.sats != null ? ` · ${p.sats} sat` : ''}${p.jalon ? ` · jalón ${num(p.jalon, 2)} m` : ''}` : 'Posición GPS · Z aproximada' };
  mostrarCoords();
  const e = $('gps');
  e.textContent = `${p.solucion || 'GPS'} ±${p.precision < 1 ? gnss.precision(p.precision) : num(p.precision, 0) + ' m'}`;
  e.className = 'gps ' + (p.solucion === 'FLOAT' ? 'medio' : p.precision <= 5 ? 'ok' : p.precision <= 15 ? 'medio' : 'mal');
  if (!marcaGPS) { marcaGPS = L.circleMarker([p.lat, p.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#2C6B7E', fillOpacity: 1 }).addTo(mapa); halo = L.circle([p.lat, p.lon], { radius: p.precision, weight: 1, fillOpacity: 0.08, interactive: false }).addTo(mapa); }
  marcaGPS.setLatLng([p.lat, p.lon]); halo.setLatLng([p.lat, p.lon]).setRadius(p.precision);
  replanteo.posicion(p); gnss.posicion(p);
  if (primero && !replanteo.activoReplanteo()) mapa.setView([p.lat, p.lon], Math.max(mapa.getZoom(), 17));
}
let marcaGPS = null, halo = null;
function apagarGPS(msg) {
  gps.detener(); marcaGPS?.remove(); halo?.remove(); marcaGPS = halo = null;
  $('gps').textContent = 'Sin GPS'; $('gps').className = 'gps off'; $('btnGps').classList.remove('activo');
  if (msg) avisar(msg);
}
$('btnGps').onclick = () => {
  if (gps.activo()) { if (gps.ultima) mapa.setView([gps.ultima.lat, gps.ultima.lon], Math.max(mapa.getZoom(), 18)); else apagarGPS(); return; }
  encenderGPS();
};
function encenderGPS() {
  $('btnGps').classList.add('activo'); $('gps').textContent = 'Buscando señal…';
  gps.iniciar(alGPS, err => { if (err.code === 1 || !gps.ultima) apagarGPS('GPS: ' + (err.code === 1 ? 'permiso denegado. Actívalo en el navegador.' : err.message)); else $('gps').className = 'gps mal'; });
}
function estadoGNSS(texto) { $('gps').textContent = texto; $('gps').className = 'gps mal'; gnss.alEstado(texto); }
async function conectarGNSS(tipo, baud) {
  await gps.conectar(tipo, baud, alGPS, err => { apagarGPS(err.message); gnss.alEstado(err.message); }, estadoGNSS);
  $('btnGps').classList.add('activo');
}
function panelGNSS() { elegirTab(null); gnss.abrir(); }
$('gps').onclick = panelGNSS;
$('crs').innerHTML = opcionesCRS(crs);
function cambiarCRS(c) { crs = c; $('crs').value = c; ajuste.guardar('crs', c); mostrarCoords(); }
$('crs').onchange = e => cambiarCRS(e.target.value);

/* ---------- Proyecto activo ---------- */
async function asegurarProyecto() {
  if (proyectoId && await db.proyectos.get(proyectoId)) return proyectoId;
  const p = await db.proyectos.orderBy('modificado').last();
  proyectoId = p ? p.id : await crearProyecto('Mi primer proyecto');
  ajuste.guardar('proyecto', proyectoId);
  return proyectoId;
}
const capasDe = id => db.capas.where('proyectoId').equals(id).toArray();
const elementosDe = id => db.elementos.where('proyectoId').equals(id).toArray();
async function recargar(encuadrar) { const id = await asegurarProyecto(); dibujar(await capasDe(id), await elementosDe(id), encuadrar); }

/* ---------- Panel y pestañas ---------- */
function abrirPanel(titulo, html, bajo = false) {
  $('panelTit').textContent = titulo; $('panelCuerpo').innerHTML = html;
  $('panel').classList.toggle('bajo', bajo); document.body.classList.toggle('midiendo', bajo); $('panel').hidden = false;
}
function cerrarPanel() { salirModos(); $('panel').hidden = true; document.body.classList.remove('midiendo'); tab = null; marcarTab(); }
function salirModos() { medir.cerrar(); cogo.cerrar(); replanteo.cerrar(); gnss.cerrar(); }
const marcarTab = () => document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('activo', b.dataset.tab === tab));
function elegirTab(t) { salirModos(); terminarDibujo(false); document.body.classList.remove('midiendo'); tab = t; marcarTab(); $('panel').scrollTop = 0; }
$('panelX').onclick = cerrarPanel;
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
  if (tab === b.dataset.tab) return cerrarPanel();
  elegirTab(b.dataset.tab);
  if (tab === 'datos') cartera.panel();
  else if (tab === 'ajustes') panelAjustes();
  else if (tab === 'medir') medir.abrir();
  else if (tab === 'cogo') cogo.abrir();
  else replanteo.abrir();
});

/* Contexto compartido con las pestañas */
const ctx = {
  abrirPanel, cerrarPanel, recargar: enc => recargar(enc), proyecto: asegurarProyecto, crs: () => crs,
  activar: async id => { proyectoId = id; ajuste.guardar('proyecto', id); await recargar(true); },
  medir: e => { elegirTab('medir'); medir.abrir(e); },
  replantear: (e, modo) => { elegirTab('replanteo'); replanteo.abrir(e, modo); },
  activarGPS: () => { if (!gps.activo()) encenderGPS(); },
  apagarGPS: () => apagarGPS(), conectarGNSS
};
medir.iniciarMedir(ctx); cogo.iniciarCogo(ctx); cartera.iniciarCartera(ctx); replanteo.iniciarReplanteo(ctx); gnss.iniciarGNSS(ctx);
alTocarElemento((e, ev) => {
  if (dib || medir.midiendo() || replanteo.activoReplanteo()) return;                 // el toque sigue al mapa y agrega el vértice
  L.DomEvent.stop(ev);
  elegirTab(null); cartera.ficha(e.id);
});

async function panelCapas() {
  elegirTab(null);
  const id = await asegurarProyecto(), capas = await capasDe(id), els = await elementosDe(id), base = ajuste.leer('base', 'osm');
  abrirPanel('Capas', `
    <div class="campo">Mapa base<select id="selBase">${[['osm', 'Calles (OpenStreetMap)'], ['sat', 'Satélite (solo en línea)'], ['xyz', 'XYZ propio'], ['nada', 'Sin mapa base']].map(([v, t]) => `<option value="${v}" ${v === base ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <label class="item"><input type="checkbox" id="chkEtq" ${ajuste.leer('etiquetas', true) ? 'checked' : ''}> <span class="crece">Etiquetas de vértices (visibles al acercar)</span></label>
    ${capas.map(c => `<div class="item"><input type="checkbox" data-capa="${c.id}" ${c.visible ? 'checked' : ''} aria-label="Mostrar"><input type="color" data-color="${c.id}" value="${c.color}" aria-label="Color">
      <div class="crece"><b>${esc(c.nombre)}</b><small>${els.filter(e => e.capaId === c.id).length} elemento(s)</small></div>
      <button class="peligro" data-a="borrarCapa" data-id="${c.id}" aria-label="Eliminar capa">🗑</button></div>`).join('') || '<p class="nota">Este proyecto aún no tiene capas.</p>'}`);
  $('selBase').onchange = e => { if (e.target.value === 'xyz' && !ajuste.leer('xyz', '')) avisar('Define la dirección XYZ en Ajustes.'); ponerBase(e.target.value); };
  $('chkEtq').onchange = e => { ajuste.guardar('etiquetas', e.target.checked); refrescarEtiquetas(); };
  $('panelCuerpo').querySelectorAll('[data-capa],[data-color]').forEach(i => i.onchange = async () => {
    await db.capas.update(+(i.dataset.capa || i.dataset.color), i.dataset.capa ? { visible: i.checked } : { color: i.value }); recargar();
  });
}
$('btnCapas').onclick = panelCapas;

async function panelAjustes() {
  const est = await navigator.storage?.estimate?.() || {};
  abrirPanel('Ajustes', `
    <div class="campo">Sistema de coordenadas<select id="ajCrs">${Object.entries(CRS).map(([k, c]) => `<option value="${k}" ${k === crs ? 'selected' : ''}>${c.largo} · ${k}</option>`).join('')}</select></div>
    <p class="nota">Talca y la Región del Maule usan el huso 19S.</p>
    <div class="campo">Capa XYZ propia (ortofoto, teselas)<input id="ajXyz" type="url" placeholder="https://…/{z}/{x}/{y}.png" value="${esc(ajuste.leer('xyz', ''))}"></div>
    <div class="botones"><button data-a="xyz">Usar esta capa</button></div>
    <h3>Almacenamiento</h3><p class="nota">${est.usage != null ? `En uso: ${num(est.usage / 1048576, 1)} MB de ${num(est.quota / 1048576, 0)} MB disponibles.` : 'Sin información.'}</p>
    <h3>GNSS / RTK</h3><div class="botones"><button id="ajGnss">🛰 Receptor, jalón y captura de puntos</button></div>`);
  $('ajGnss').onclick = panelGNSS;
  $('ajCrs').onchange = e => cambiarCRS(e.target.value);
}

/* ---------- Importar ---------- */
function pedirArchivo(acepta) {
  return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = acepta; i.onchange = () => ok(i.files[0]); i.click(); });
}
function panelImportar() {
  elegirTab('datos');
  abrirPanel('Importar', `
    <p class="nota">DXF · KML/KMZ · GeoJSON · CSV/TXT. DWG: convertir a DXF. NCZ: próximamente.</p>
    <div class="campo">CRS del archivo (DXF, CSV, GeoJSON proyectado)<select id="impCrs">${opcionesCRS(crs)}</select></div>
    <div class="campo">Columnas del CSV/TXT<select id="impOrden"><option value="PNEZD">P, N, E, Z, Desc</option><option value="PENZD">P, E, N, Z, Desc</option></select></div>
    <div class="botones"><button class="prim" id="impElegir">Elegir archivo</button></div>`);
  $('impElegir').onclick = () => {
    const c = $('impCrs').value, orden = $('impOrden').value;
    // El tipo «*/*» evita que Android oculte los .dxf/.kmz
    pedirArchivo(/Android/i.test(navigator.userAgent) ? '' : ACEPTA).then(async f => {
      if (!f) return;
      try {
        avisar('Leyendo ' + f.name + '…', 60000);
        const { grupos, avisos } = await importarArchivo(f, c, orden);
        if (!grupos.length) return avisar('No se encontraron elementos. ' + avisos.join(' '), 9000);
        await guardarImportacion(await asegurarProyecto(), grupos);
        cambiarCRS(c); cerrarPanel(); await recargar(true);
        avisar(`Importados ${grupos.reduce((s, g) => s + g.elementos.length, 0)} elemento(s). ${avisos.join(' ')}`, avisos.length ? 9000 : 4000);
      } catch (e) { avisar(e.message, 12000); }
    });
  };
}

/* ---------- Acciones de los paneles ---------- */
$('panelCuerpo').onclick = async ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const id = +b.dataset.id, a = b.dataset.a;
  try {
    if (a === 'importar') return panelImportar();
    if (a === 'nuevo') return cartera.nuevo();
    if (a === 'abrir') { cerrarPanel(); return ctx.activar(id); }
    if (a === 'compartir') return exportar(id);
    if (a === 'respaldo') return exportar();
    if (a === 'restaurar') { const f = await pedirArchivo('.zip,.json'); if (f) { avisar(`Restaurado(s) ${await restaurar(f)} proyecto(s).`); cartera.panel(); } return; }
    if (a === 'borrar') { if (!await cartera.borrar(id)) return; if (id === proyectoId) proyectoId = null; await recargar(true); return cartera.panel(); }
    if (a === 'borrarCapa') { if (!confirm('¿Eliminar esta capa y sus elementos?')) return; await borrarCapa(id); await recargar(); return panelCapas(); }
    if (a === 'xyz') {
      const u = $('ajXyz').value.trim();
      if (!/^https:\/\/.*\{z\}/.test(u) || !u.includes('{x}') || !u.includes('{y}')) return avisar('La dirección debe empezar con https:// e incluir {z}, {x} e {y}.');
      ajuste.guardar('xyz', u); ponerBase('xyz'); return avisar('Capa XYZ activada.');
    }
    if (a === 'herr') return herramienta(b.dataset.v);
  } catch (e) { avisar(e.message, 9000); }
};

/* ---------- Herramientas rápidas y dibujo ---------- */
$('btnHerr').onclick = () => {
  elegirTab(null);
  abrirPanel('Herramientas', `<div class="botones">
    ${[['punto', '📍 Punto'], ['gps', '🛰 Punto en mi posición'], ['linea', '╱ Línea'], ['poligono', '⬠ Polígono']].map(([v, t]) => `<button data-a="herr" data-v="${v}">${t}</button>`).join('')}
    <button data-a="importar">⬆ Importar</button></div>`);
};
let dib = null;   // {tipo, pts:[[lon,lat,z]], vista}
async function herramienta(v) {
  if (v === 'gps') {
    const p = gps.ultima; if (!p) return avisar('Activa primero el GPS (botón ◎) y espera señal.');
    cerrarPanel(); return guardarElemento('punto', [[p.lon, p.lat, p.z]], `GPS ±${num(p.precision, 1)} m`);
  }
  cerrarPanel();
  dib = { tipo: v, pts: [], vista: L.layerGroup().addTo(mapa) };
  $('dibujo').hidden = false; $('btnHerr').hidden = $('btnGps').hidden = true; pintarDibujo();
}
function pintarDibujo() {
  $('dibujoTxt').textContent = `Toca el mapa para marcar ${dib.tipo === 'punto' ? 'el punto' : 'los vértices'} (${dib.pts.length})`;
  dib.vista.clearLayers();
  const pts = dib.pts.map(c => [c[1], c[0]]);
  if (pts.length > 1) (dib.tipo === 'poligono' ? L.polygon : L.polyline)(pts, { dashArray: '6 4', interactive: false }).addTo(dib.vista);
  pts.forEach(p => L.circleMarker(p, { radius: 5, interactive: false }).addTo(dib.vista));
}
async function guardarElemento(tipo, coords, desc = '') {
  const id = await asegurarProyecto(), capaId = await capaPorNombre(id, 'Dibujo');
  const n = await db.elementos.where('capaId').equals(capaId).count();
  await db.elementos.add({ proyectoId: id, capaId, tipo, nombre: `${{ punto: 'P', linea: 'L', poligono: 'Pol' }[tipo]}${n + 1}`, desc, coords });
  await tocar(id); await recargar(); avisar('Guardado en la capa «Dibujo».');
}
function terminarDibujo(guardar) {
  if (!dib) return;
  const { tipo, pts, vista } = dib;
  if (guardar && pts.length < { punto: 1, linea: 2, poligono: 3 }[tipo]) return avisar('Faltan vértices.');
  vista.remove(); dib = null; $('dibujo').hidden = true; $('btnHerr').hidden = $('btnGps').hidden = false;
  if (guardar) guardarElemento(tipo, pts);
}
$('dibTerminar').onclick = () => terminarDibujo(true);
$('dibCancelar').onclick = () => terminarDibujo(false);
$('dibDeshacer').onclick = () => { dib.pts.pop(); pintarDibujo(); };
/* Ajuste (snap): si el toque cae a menos de 14 px de un vértice existente, usa sus coordenadas exactas. */
function capturar(latlng) {
  const p = mapa.latLngToContainerPoint(latlng);
  let mejor = null, d = 14;
  for (const c of verticesVisibles()) {
    const q = mapa.latLngToContainerPoint([c[1], c[0]]).distanceTo(p);
    if (q < d) { d = q; mejor = c; }
  }
  return mejor ? [...mejor] : [latlng.lng, latlng.lat, null];
}
mapa.on('click', e => {
  if (dib) {
    if (dib.tipo === 'punto') dib.pts = [];
    dib.pts.push(capturar(e.latlng)); return pintarDibujo();
  }
  if (medir.midiendo()) return medir.agregar(capturar(e.latlng));
  if (!gps.activo()) { lectura = { lat: e.latlng.lat, lon: e.latlng.lng, z: null, fuente: 'Punto tocado en el mapa' }; mostrarCoords(); }
});

/* ---------- Buscar: coordenadas, proyectos o elementos ---------- */
$('btnBuscar').onclick = () => {
  elegirTab(null);
  abrirPanel('Buscar', `<div class="campo">Coordenadas («E N» o «lat, lon») o nombre<input id="q" type="search" autocomplete="off"></div>
    <p class="nota">UTM se interpreta en ${esc(CRS[crs].largo)}.</p><div id="res"></div>`);
  const q = $('q'); q.focus();
  q.oninput = async () => {
    const t = q.value.trim(), res = $('res'); res.innerHTML = ''; if (t.length < 2) return;
    const fila = (titulo, sub, fn) => { const d = document.createElement('div'); d.className = 'item'; d.innerHTML = `<div class="crece"><b>${esc(titulo)}</b><small>${esc(sub)}</small></div><button>Ir</button>`; d.querySelector('button').onclick = fn; res.append(d); };
    const partes = t.split(t.includes(';') ? ';' : /,\s+|\s+|,(?=\s*-)/).filter(Boolean).map(s => Number(s.replace(',', '.')));
    if (partes.length === 2 && partes.every(Number.isFinite)) {
      const [a, b] = partes, geo = Math.abs(a) <= 90 && Math.abs(b) <= 180;
      const [lon, lat] = geo ? [b, a] : aLonLat(crs, a, b);
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) fila('Ir a las coordenadas', geo ? 'Latitud, longitud' : CRS[crs].nombre, () => {
        cerrarPanel(); mapa.setView([lat, lon], 18); L.popup().setLatLng([lat, lon]).setContent(esc(t)).openOn(mapa);
      });
    }
    const low = t.toLowerCase();
    (await db.proyectos.toArray()).filter(p => p.nombre.toLowerCase().includes(low)).forEach(p => fila(p.nombre, 'Proyecto', () => { proyectoId = p.id; ajuste.guardar('proyecto', p.id); cerrarPanel(); recargar(true); }));
    (await elementosDe(proyectoId)).filter(e => e.nombre.toLowerCase().includes(low)).slice(0, 30).forEach(e => fila(e.nombre, e.tipo, () => { cerrarPanel(); mapa.fitBounds(L.latLngBounds(e.coords.map(c => [c[1], c[0]])), { maxZoom: 19 }); }));
  };
};

/* ---------- Arranque ---------- */
recargar(true).catch(e => avisar('No se pudo abrir la base local: ' + e.message, 15000));
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/topocalc/service-worker.js').catch(() => {});
