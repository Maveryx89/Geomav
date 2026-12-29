/* Pestaña COGO: inversa, radiación, intersecciones, cierre y subdivisión.
   Puntos: «E N [Z]» escritos a mano o elegidos del proyecto y de la Libreta de Puntos de Topo de Bolsillo. */
import { $, esc, num, avisar } from './util.js';
import { db, capaPorNombre, tocar } from './db.js';
import { mapa } from './mapa.js';
import * as C from './calculo.js';
import { crsPlano, aPlano, aCoord, nombrePlano } from './geo.js';

let ctx, vista = null, puntos = [], poligonos = [], op = 'inversa', crs, ultimo = null;
export function iniciarCogo(c) { ctx = c; }
export function cerrar() { vista?.remove(); vista = null; }

const OPS = { inversa: 'Inversa (A → B)', radiacion: 'Directa / radiación', azaz: 'Intersección rumbo-rumbo', distdist: 'Intersección distancia-distancia', rectas: 'Intersección de rectas', cierre: 'Cierre de poligonal', sub: 'Subdividir un polígono' };

/* Puntos disponibles: vértices y puntos del proyecto + Libreta (solo WGS84/SIRGAS en UTM sur). */
async function cargar() {
  const id = await ctx.proyecto();
  const els = await db.elementos.where('proyectoId').equals(id).toArray();
  crs = crsPlano(ctx.crs(), mapa.getCenter().lng);
  puntos = []; poligonos = [];
  for (const e of els) {
    if (e.tipo === 'poligono') poligonos.push(e);
    const curvos = new Set(e.curvos);
    let v = 0;
    e.coords.forEach((c, i) => {
      if (curvos.has(i) || puntos.length > 1500) return;
      v++;
      puntos.push({ n: e.tipo === 'punto' ? (e.nombre || `punto ${puntos.length + 1}`) : `${e.nombre || e.tipo} v${v}`, ...aPlano(crs, c) });
    });
  }
  try {
    for (const p of JSON.parse(localStorage.getItem('topocalc-libreta') || '[]')) {
      if ((p.sistema && p.sistema !== 'UTM') || (p.datum && !/WGS|SIRGAS/i.test(p.datum)) || p.hemi !== 'S' || ![18, 19].includes(+p.huso)) continue;
      const [lon, lat] = proj4(+p.huso === 18 ? 'EPSG:32718' : 'EPSG:32719', 'EPSG:4326', [p.E, p.N]);
      puntos.push({ n: `${p.nombre} (Libreta)`, ...aPlano(crs, [lon, lat, p.cota]) });
    }
  } catch { /* Libreta ilegible: se ignora */ }
}

const campoPunto = (id, t) => `<div class="campo">${t}<select data-pick="${id}"><option value="">Elegir punto…</option>${puntos.map((p, i) => `<option value="${i}">${esc(p.n)}</option>`).join('')}</select><input id="${id}" placeholder="Este Norte [cota]" inputmode="text" autocomplete="off"></div>`;
const campo = (id, t, ej) => `<div class="campo">${t}<input id="${id}" placeholder="${ej}" autocomplete="off"></div>`;
const AZ = 'Azimut (grados o G M S)', EJ = 'ej. 123 30 15';

export async function abrir() {
  await cargar();
  vista?.remove(); vista = L.layerGroup().addTo(mapa); ultimo = null;
  ctx.abrirPanel('COGO', `<div class="campo">Cálculo<select id="op">${Object.entries(OPS).map(([k, v]) => `<option value="${k}" ${k === op ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <p class="nota">Coordenadas en ${esc(nombrePlano(crs))}. Escribe «E N» separados por espacio.</p><div id="form"></div>
    <div class="botones"><button class="prim" id="calc">Calcular</button></div><div id="sal"></div>`, true);
  $('op').onchange = e => { op = e.target.value; formulario(); };
  $('calc').onclick = calcular;
  formulario();
}
function formulario() {
  $('sal').innerHTML = ''; vista.clearLayers();
  $('form').innerHTML = {
    inversa: () => campoPunto('a', 'Punto A') + campoPunto('b', 'Punto B'),
    radiacion: () => campoPunto('a', 'Punto base') + campo('az', AZ, EJ) + campo('d', 'Distancia horizontal (m)', 'ej. 25,40') + campo('dz', 'Desnivel (m, opcional)', 'ej. -0,35'),
    azaz: () => campoPunto('a', 'Punto A') + campo('az', 'Azimut desde A', EJ) + campoPunto('b', 'Punto B') + campo('az2', 'Azimut desde B', EJ),
    distdist: () => campoPunto('a', 'Punto A') + campo('d', 'Distancia desde A (m)', '') + campoPunto('b', 'Punto B') + campo('d2', 'Distancia desde B (m)', ''),
    rectas: () => campoPunto('a', 'Recta 1: punto A') + campoPunto('b', 'Recta 1: punto B') + campoPunto('c', 'Recta 2: punto C') + campoPunto('e', 'Recta 2: punto D'),
    cierre: () => campoPunto('a', 'Punto de partida') + '<div class="campo">Lados: un renglón por lado, «azimut ; distancia»<textarea id="lados" rows="5" placeholder="90 ; 50\n180 00 00 ; 40"></textarea></div>',
    sub: () => `<div class="campo">Polígono<select id="pol">${poligonos.map((p, i) => `<option value="${i}">${esc(p.nombre || 'Polígono ' + (i + 1))}</option>`).join('') || '<option value="">— sin polígonos en el proyecto —</option>'}</select></div>
      <div class="campo">Cortar paralelo al lado<select id="lado"></select></div>` + campo('sup', 'Superficie del lote a separar (m²)', 'ej. 5000')
  }[op]();
  $('form').querySelectorAll('[data-pick]').forEach(s => s.onchange = () => {
    const p = puntos[s.value]; if (p) $(s.dataset.pick).value = `${p.x.toFixed(3)} ${p.y.toFixed(3)}${p.z === null ? '' : ' ' + p.z}`;
  });
  if (op === 'sub' && poligonos.length) {
    const lados = () => {
      const P = poligonos[$('pol').value].coords.map(c => aPlano(crs, c));
      $('lado').innerHTML = C.tramos(P, true).map(t => `<option value="${t.i}">${t.i + 1}–${t.j + 1}: ${num(t.d)} m (az ${C.gms(t.az)})</option>`).join('');
      dibujar([{ pts: P, cerrado: true, rotular: true }]);
    };
    $('pol').onchange = lados; lados();
  }
}

const n = t => Number(String(t).trim().replace(',', '.') || NaN);
function punto(id) {
  const p = $(id).value.trim().split(/[;\s]+/).filter(Boolean).map(n);
  if (p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || p[0] < 1000 || p[1] < 1000) throw new Error('Revisa las coordenadas: «Este Norte» en metros UTM.');
  return { x: p[0], y: p[1], z: Number.isFinite(p[2]) ? p[2] : null };
}
const angulo = id => { const a = C.leerAngulo($(id).value); if (!Number.isFinite(a)) throw new Error('Azimut no válido. Usa 123,5 o 123 30 00.'); return C.norm360(a); };
const metros = id => { const d = n($(id).value); if (!(d > 0)) throw new Error('La distancia o superficie debe ser mayor que cero.'); return d; };

function dibujar(formas) {
  vista.clearLayers();
  const todos = [];
  for (const f of formas) {
    const lls = f.pts.map(p => { const c = aCoord(crs, p); return [c[1], c[0]]; });
    todos.push(...lls);
    if (lls.length > 1) (f.cerrado ? L.polygon : L.polyline)(lls, { color: f.color || '#8e24aa', weight: 3, fillOpacity: 0.1, dashArray: f.trazo, interactive: false }).addTo(vista);
    if (f.rotular || lls.length === 1) lls.forEach((q, i) => L.circleMarker(q, { radius: 5, color: f.color || '#8e24aa', interactive: false }).bindTooltip(f.rotular ? String(i + 1) : 'Resultado', { permanent: true, className: 'vert', direction: 'top' }).addTo(vista));
  }
  if (todos.length) mapa.fitBounds(L.latLngBounds(todos), { paddingTopLeft: [30, 130], paddingBottomRight: [30, window.innerHeight * 0.5], maxZoom: 20 });
}
const fila = (k, v) => `<span>${k}</span><b>${v}</b>`;
const coordTxt = p => fila('Este', num(p.x, 3)) + fila('Norte', num(p.y, 3)) + (p.z === null || p.z === undefined ? '' : fila('Cota', num(p.z, 3)));
function mostrar(html, resultado) {
  ultimo = resultado || null;
  $('sal').innerHTML = `<div class="datos">${html}</div>${ultimo ? '<div class="botones"><button id="guardar">💾 Guardar resultado en el proyecto</button></div>' : ''}`;
  if (ultimo) $('guardar').onclick = guardar;
  $('sal').scrollIntoView({ block: 'nearest' });
}

function calcular() {
  try {
    if (op === 'inversa') {
      const a = punto('a'), b = punto('b'), r = C.inversa(a, b), rb = C.rumbo(r.az);
      dibujar([{ pts: [a, b], rotular: true }]);
      mostrar(fila('Distancia horizontal', num(r.d, 3) + ' m') + fila('Azimut', `${C.gms(r.az)} (${num(r.az, 4)}°)`) + fila('Rumbo', `${rb.ns} ${C.gms(rb.ang)} ${rb.ew}`)
        + fila('ΔE', num(r.dx, 3) + ' m') + fila('ΔN', num(r.dy, 3) + ' m') + (r.dz === null ? fila('ΔZ / pendiente', 'sin cota en ambos puntos') : fila('ΔZ', num(r.dz, 3) + ' m') + fila('Pendiente', num(r.pendiente, 2) + ' %')));
    } else if (op === 'radiacion') {
      const a = punto('a'), az = angulo('az'), d = metros('d'), dz = n($('dz').value);
      const p = { ...C.radiacion(a, az, d), z: a.z !== null && Number.isFinite(dz) ? a.z + dz : null };
      dibujar([{ pts: [a, p] }, { pts: [p] }]);
      mostrar(coordTxt(p), [{ tipo: 'punto', coords: [p] }]);
    } else if (op === 'azaz' || op === 'rectas') {
      let a, b, az1, az2;
      if (op === 'azaz') { a = punto('a'); b = punto('b'); az1 = angulo('az'); az2 = angulo('az2'); }
      else { a = punto('a'); b = punto('c'); az1 = C.azimut(a, punto('b')); az2 = C.azimut(b, punto('e')); }
      // Rectas: se prolongan en ambos sentidos; rumbo-rumbo: solo hacia adelante.
      const dirs = op === 'rectas' ? [[0, 0], [0, 180], [180, 0], [180, 180]] : [[0, 0]];
      let p = null; for (const [x, y] of dirs) p ||= C.interAz(a, az1 + x, b, az2 + y);
      if (!p) throw new Error('No hay intersección (direcciones paralelas o que se alejan).');
      p.z = null;
      dibujar([{ pts: [a, p], trazo: '6 4' }, { pts: [b, p], trazo: '6 4' }, { pts: [p] }]);
      mostrar(coordTxt(p) + fila('Distancia desde ' + (op === 'rectas' ? 'A' : 'A'), num(C.dist(a, p), 3) + ' m') + fila('Distancia desde ' + (op === 'rectas' ? 'C' : 'B'), num(C.dist(b, p), 3) + ' m'), [{ tipo: 'punto', coords: [p] }]);
    } else if (op === 'distdist') {
      const a = punto('a'), b = punto('b'), r = C.interDist(a, metros('d'), b, metros('d2'));
      if (!r) throw new Error('Los círculos no se cortan: revisa las distancias.');
      dibujar([{ pts: [a, r.izq, b, r.der], cerrado: true, trazo: '6 4' }, { pts: [r.izq] }, { pts: [r.der] }]);
      mostrar(fila('Solución IZQUIERDA (mirando A→B)', '') + coordTxt(r.izq) + fila('Solución DERECHA', '') + coordTxt(r.der), [{ tipo: 'punto', coords: [{ ...r.izq, z: null }] }, { tipo: 'punto', coords: [{ ...r.der, z: null }] }]);
    } else if (op === 'cierre') {
      const a = punto('a');
      const lados = $('lados').value.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => {
        const [az, d] = l.split(';'), r = { az: C.leerAngulo(az ?? ''), d: n(d ?? '') };
        if (!Number.isFinite(r.az) || !(r.d > 0)) throw new Error(`Lado ${i + 1} mal escrito. Formato: azimut ; distancia`);
        return r;
      });
      if (lados.length < 2) throw new Error('Ingresa al menos 2 lados.');
      const r = C.cierre(a, lados);
      dibujar([{ pts: r.pts, rotular: true }]);
      mostrar(fila('Perímetro', num(r.perimetro) + ' m') + fila('Error en E', num(r.ex, 3) + ' m') + fila('Error en N', num(r.ey, 3) + ' m') + fila('Error de cierre', num(r.e, 3) + ' m') + fila('Precisión relativa', r.precision === Infinity || r.e < 0.0005 ? 'cierre exacto' : '1 : ' + Math.round(r.precision)),
        [{ tipo: 'linea', coords: r.pts.map(p => ({ ...p, z: null })) }]);
    } else {
      const e = poligonos[$('pol').value]; if (!e) throw new Error('Primero mide o importa un polígono.');
      const P = e.coords.map(c => aPlano(crs, c)), obj = metros('sup'), r = C.subdividir(P, +$('lado').value, obj);
      if (!r) throw new Error(obj >= C.area(P) ? `La superficie total es ${num(C.area(P))} m².` : 'No se puede con una sola línea paralela a ese lado (deslinde muy irregular). Prueba otro lado.');
      dibujar([{ pts: r.lote, cerrado: true, color: '#2e7d32', rotular: true }, { pts: r.resto, cerrado: true, color: '#8e24aa' }]);
      mostrar(fila('Lote (verde)', num(C.area(r.lote)) + ' m²') + fila('Resto', num(C.area(r.resto)) + ' m²') + fila('Línea de corte', num(C.dist(r.corte[0], r.corte[1]), 3) + ' m')
        + r.corte.map((p, i) => fila(`Corte ${i + 1}`, `E ${num(p.x, 3)}<br>N ${num(p.y, 3)}`)).join(''),
        [{ tipo: 'poligono', coords: r.lote }, { tipo: 'poligono', coords: r.resto }]);
    }
  } catch (e) { avisar(e.message, 8000); }
}
async function guardar() {
  const proyectoId = await ctx.proyecto(), capaId = await capaPorNombre(proyectoId, 'COGO');
  let k = await db.elementos.where('capaId').equals(capaId).count();
  await db.elementos.bulkAdd(ultimo.map(r => ({ proyectoId, capaId, tipo: r.tipo, nombre: `C${++k}`, desc: OPS[op], coords: r.coords.map(p => aCoord(crs, p)) })));
  await tocar(proyectoId); await ctx.recargar(); avisar('Guardado en la capa «COGO».');
  $('guardar').disabled = true;
}
