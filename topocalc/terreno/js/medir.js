/* Pestaña Medir: polígono o línea con vértices arrastrables, tramos, superficie y fachada. */
import { $, esc, num, avisar } from './util.js';
import { db, capaPorNombre, tocar } from './db.js';
import { mapa } from './mapa.js';
import { area, tramos, gms } from './calculo.js';
import { crsPlano, aPlano, nombrePlano } from './geo.js';
import * as gps from './gps.js';

let ctx, m = null;   // {coords, cerrado, fachada, id, vista}
export const midiendo = () => !!m;
export function iniciarMedir(c) { ctx = c; }

export function abrir(elemento) {
  cerrar();
  m = { coords: elemento ? elemento.coords.map(c => [...c]) : [], cerrado: elemento ? elemento.tipo === 'poligono' : true,
    fachada: elemento?.fachada ?? null, id: elemento?.id ?? null, curvos: elemento?.curvos, nombre: elemento?.nombre || '', vista: L.layerGroup().addTo(mapa) };
  ctx.abrirPanel('Medir', '', true);
  pintar();
  if (elemento && m.coords.length > 1) mapa.fitBounds(L.latLngBounds(m.coords.map(c => [c[1], c[0]])), { paddingTopLeft: [30, 130], paddingBottomRight: [30, window.innerHeight * 0.45], maxZoom: 20 });
}
export function cerrar() { m?.vista.remove(); m = null; }
export function agregar(coord) {
  m.coords.push(coord);
  if (m.curvos) m.curvos = undefined;
  pintar();
}

function pintar() {
  const { coords, cerrado, vista } = m;
  vista.clearLayers();
  const lls = coords.map(c => [c[1], c[0]]);
  const pol = cerrado && coords.length > 2;
  const forma = lls.length > 1 ? (pol ? L.polygon : L.polyline)(lls, { color: '#1565c0', weight: 3, fillOpacity: 0.15, interactive: false }).addTo(vista) : null;
  const crs = coords.length ? crsPlano(ctx.crs(), coords[0][0]) : null;
  const P = coords.map(c => aPlano(crs, c));
  const T = tramos(P, cerrado);
  if (m.fachada !== null && m.fachada >= T.length) m.fachada = null;
  const rotulos = L.layerGroup().addTo(vista);
  T.forEach(t => {
    const a = lls[t.i], b = lls[t.j];
    if (t.i === m.fachada) L.polyline([a, b], { color: '#ef6c00', weight: 7, interactive: false }).addTo(vista);
    const px = mapa.latLngToLayerPoint(a).distanceTo(mapa.latLngToLayerPoint(b));
    if (px > 55) L.tooltip({ permanent: true, direction: 'center', className: 'vert' }).setLatLng([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).setContent(`${num(t.d)} m`).addTo(rotulos);
  });
  lls.forEach((p, i) => {
    const mk = L.marker(p, { draggable: true, icon: L.divIcon({ className: 'nodo', html: `<span>${i + 1}</span>`, iconSize: [30, 30] }) }).addTo(vista);
    mk.on('drag', ev => { const q = ev.target.getLatLng(); lls[i] = q; forma?.setLatLngs(lls); });
    mk.on('dragend', ev => { const q = ev.target.getLatLng(); m.coords[i] = [q.lng, q.lat, null]; pintar(); });
  });

  const A = pol ? area(P) : 0, per = T.reduce((s, t) => s + t.d, 0);
  $('panelTit').textContent = `Medir · ${coords.length} punto(s)`;
  $('panelCuerpo').innerHTML = `
    <div class="botones"><button data-m="tipo">${cerrado ? '⬠ Polígono' : '╱ Línea'}</button><button data-m="gps">🛰 Mi posición</button><button data-m="deshacer">↶ Deshacer</button><button data-m="limpiar">Limpiar</button><button class="prim" data-m="guardar">💾 Guardar</button></div>
    ${coords.length < 2 ? '<p class="nota">Toca el mapa para marcar vértices. Arrastra un número para corregirlo. Se ajusta solo a vértices existentes.</p>' : `
    <div class="datos">${pol ? `<span>Superficie</span><b>${num(A)} m² · ${num(A / 10000, 4)} ha</b>` : ''}
      <span>${pol ? 'Perímetro' : 'Longitud'}</span><b>${num(per)} m</b>
      ${m.fachada !== null ? `<span>Fachada</span><b class="fach">${num(T[m.fachada].d)} m</b>` : ''}</div>
    <p class="nota">Toca un tramo para marcarlo como fachada.</p>
    <div class="chips">${T.map(t => `<button data-m="fachada" data-i="${t.i}" class="${t.i === m.fachada ? 'sel' : ''}">${t.i + 1}–${t.j + 1}: ${num(t.d)} m<small>Az ${gms(t.az)}</small></button>`).join('')}</div>
    <p class="nota">Medidas en cuadrícula: ${esc(nombrePlano(crs))}.</p>`}`;
  $('panelCuerpo').querySelectorAll('[data-m]').forEach(b => b.onclick = () => accion(b.dataset.m, +b.dataset.i));
}
mapa.on('zoomend', () => { if (m) pintar(); });

async function accion(a, i) {
  if (a === 'tipo') { m.cerrado = !m.cerrado; m.fachada = null; }
  else if (a === 'gps') { const p = gps.ultima; if (!p) return avisar('Activa primero el GPS (botón ◎ arriba del panel).'); return agregar([p.lon, p.lat, p.z]); }
  else if (a === 'deshacer') { m.coords.pop(); m.curvos = undefined; }
  else if (a === 'limpiar') { m.coords = []; m.fachada = null; m.id = null; m.nombre = ''; m.curvos = undefined; }
  else if (a === 'fachada') m.fachada = m.fachada === i ? null : i;
  else if (a === 'guardar') return guardar();
  pintar();
}
async function guardar() {
  const tipo = m.cerrado ? 'poligono' : 'linea';
  if (m.coords.length < (m.cerrado ? 3 : 2)) return avisar('Faltan vértices.');
  const nombre = prompt('Nombre', m.nombre || (m.cerrado ? 'Parcela' : 'Línea'))?.trim();
  if (!nombre) return;
  const proyectoId = await ctx.proyecto();
  const datos = { tipo, nombre, coords: m.coords, fachada: m.fachada, curvos: m.curvos };
  if (m.id && await db.elementos.get(m.id)) await db.elementos.update(m.id, datos);
  else m.id = await db.elementos.add({ ...datos, desc: '', proyectoId, capaId: await capaPorNombre(proyectoId, 'Medición') });
  m.nombre = nombre;
  await tocar(proyectoId); await ctx.recargar(); avisar('Guardado. Toca la figura fuera de Medir para ver su ficha.');
}
