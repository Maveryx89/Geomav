/* Pestaña Replanteo: guiado a puntos (flecha, distancia, voz/tono, registro) y aviso de límite. */
import { $, esc, num, ajuste, avisar, descargar } from './util.js';
import { db } from './db.js';
import { mapa } from './mapa.js';
import * as C from './calculo.js';
import { crsPlano, aPlano } from './geo.js';
import * as gps from './gps.js';
import { precision as txtPrec } from './gnss.js';

const UMBRALES = [1, 2, 5, 10, 20];
let ctx, activo = false, modo = 'puntos', objetivos = [], poligonos = [], grupos = [], grupo = 0, idx = 0, polIdx = 0;
let brujula = null, marca = null, resalte = null, audio = null, bloqueo = null, ultimaVoz = 0, ultimoTono = 0, promedio = null;
export function iniciarReplanteo(c) { ctx = c; }
export const activoReplanteo = () => activo;

/* ---------- Brújula del teléfono (norte magnético; suficiente para orientarse) ---------- */
function orientar(e) {
  let h = null;
  if (Number.isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading;
  else if (e.absolute && Number.isFinite(e.alpha)) h = 360 - e.alpha;
  if (h === null) return;
  brujula = C.norm360(h + (screen.orientation?.angle || 0));
  if (activo && modo === 'puntos') flecha();
}
async function sensores() {
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch { /* sin brújula */ }
  addEventListener('deviceorientationabsolute', orientar); addEventListener('deviceorientation', orientar);
}
const rumboEquipo = () => brujula ?? (gps.ultima?.velocidad > 0.7 ? gps.ultima.rumbo : null);

/* ---------- Sonido ---------- */
const silencio = () => ajuste.leer('silencio', false);
function tono(freq = 880, ms = 150) {
  if (silencio()) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = freq; g.gain.value = 0.25; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + ms / 1000);
}
function decir(texto) {
  if (silencio() || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto); u.lang = 'es-CL'; speechSynthesis.speak(u);
}
// Con receptor de precisión se muestran centímetros.
const metros = v => Math.abs(v) < 10 ? num(Math.abs(v), (gps.ultima?.precision ?? 9) < 0.5 ? 2 : 1) : num(Math.abs(v), 0);

/* ---------- Apertura ---------- */
export async function abrir(elemento, modoInicial) {
  sensores(); // antes de cualquier espera: iOS y el audio exigen un toque del usuario
  audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  const pid = await ctx.proyecto();
  const [capas, els] = await Promise.all([db.capas.where('proyectoId').equals(pid).toArray(), db.elementos.where('proyectoId').equals(pid).toArray()]);
  poligonos = els.filter(e => e.tipo === 'poligono');
  grupos = [];
  for (const e of els) {
    if (e.tipo === 'punto') continue;
    const curvos = new Set(e.curvos);
    const pts = e.coords.filter((_, i) => !curvos.has(i)).map((c, i) => ({ nombre: `V${i + 1}`, coord: c }));
    grupos.push({ titulo: `${e.nombre || (e.tipo === 'linea' ? 'Línea' : 'Polígono')} (${pts.length} vértices)`, id: e.id, pts });
  }
  for (const c of capas) {
    const pts = els.filter(e => e.capaId === c.id && e.tipo === 'punto').map((e, i) => ({ nombre: e.nombre || `P${i + 1}`, coord: e.coords[0] }));
    if (pts.length) grupos.push({ titulo: `Puntos de «${c.nombre}» (${pts.length})`, id: 'c' + c.id, pts });
  }
  grupo = Math.max(0, grupos.findIndex(g => g.id === elemento?.id)); idx = 0;
  polIdx = Math.max(0, poligonos.findIndex(p => p.id === elemento?.id));
  if (modoInicial) modo = modoInicial;
  activo = true;
  ctx.activarGPS();
  try { bloqueo = await navigator.wakeLock?.request('screen'); } catch { bloqueo = null; }
  dibujarPanel();
}
export function cerrar() {
  if (!activo) return;
  activo = false; promedio = null;
  removeEventListener('deviceorientationabsolute', orientar); removeEventListener('deviceorientation', orientar);
  marca?.remove(); resalte?.remove(); marca = resalte = null;
  bloqueo?.release(); bloqueo = null; window.speechSynthesis?.cancel();
}
document.addEventListener('visibilitychange', async () => {
  if (activo && !document.hidden) try { bloqueo = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ }
});

function dibujarPanel() {
  const cabecera = `<div class="botones"><button data-r="modo" data-v="puntos" class="${modo === 'puntos' ? 'prim' : ''}">➤ A puntos</button><button data-r="modo" data-v="limite" class="${modo === 'limite' ? 'prim' : ''}">⚠ Aviso de límite</button><button data-r="voz" aria-label="Sonido">${silencio() ? '🔇' : '🔊'}</button></div>`;
  let cuerpo;
  if (modo === 'puntos') {
    cuerpo = !grupos.length ? '<p class="nota">Importa o mide un polígono o puntos para replantear.</p>' : `
      <div class="campo">Objetivos<select id="rGrupo">${grupos.map((g, i) => `<option value="${i}" ${i === grupo ? 'selected' : ''}>${esc(g.titulo)}</option>`).join('')}</select></div>
      <div class="paginas"><button data-r="ant" aria-label="Anterior">‹</button><b id="rNombre"></b><button data-r="sig" aria-label="Siguiente">›</button></div>
      <div class="guia"><svg viewBox="-50 -50 100 100" width="104" height="104" aria-hidden="true"><circle r="46"/><g id="rAguja"><path d="M0 -38 22 28 0 16 -22 28Z"/></g></svg>
        <div><b id="rDist">—</b><span id="rRel">Esperando GPS…</span><span id="rDelta"></span></div></div>
      <p class="nota" id="rModo"></p>
      <div class="botones"><button class="prim" data-r="registrar">✔ Registrar replanteo</button><select id="rProm" aria-label="Lecturas a promediar">${[1, 5, 10].map(n => `<option value="${n}" ${ajuste.leer('promedio', 5) === n ? 'selected' : ''}>${n} lectura(s)</option>`).join('')}</select><button data-r="registros">Registros</button></div>`;
  } else {
    cuerpo = !poligonos.length ? '<p class="nota">Importa o mide un polígono primero.</p>' : `
      <div class="campo">Predio<select id="rPol">${poligonos.map((p, i) => `<option value="${i}" ${i === polIdx ? 'selected' : ''}>${esc(p.nombre || 'Polígono ' + (i + 1))}</option>`).join('')}</select></div>
      <div id="rEstado" class="estado">Esperando GPS…</div><div id="rLim" class="grande"></div><p class="nota" id="rPrec"></p>
      <div class="botones">${UMBRALES.map(u => `<button data-r="umbral" data-v="${u}" class="${u === ajuste.leer('umbral', 5) ? 'prim' : ''}">${u} m</button>`).join('')}</div>
      <p class="nota">Avisa al acercarte a menos de la distancia elegida. Solo funciona con esta pantalla abierta.</p>`;
  }
  ctx.abrirPanel('Replanteo', cabecera + cuerpo, true);
  if ($('rGrupo')) $('rGrupo').onchange = e => { grupo = +e.target.value; idx = 0; objetivo(true); };
  if ($('rProm')) $('rProm').onchange = e => ajuste.guardar('promedio', +e.target.value);
  if ($('rPol')) $('rPol').onchange = e => { polIdx = +e.target.value; ultimaVoz = 0; verPoligono(); if (gps.ultima) posicion(gps.ultima); };
  $('panelCuerpo').querySelectorAll('[data-r]').forEach(b => b.onclick = () => accion(b.dataset.r, b.dataset.v));
  marca?.remove(); resalte?.remove(); marca = resalte = null;
  if (modo === 'puntos' && grupos.length) objetivo(true);
  if (modo === 'limite' && poligonos.length) { verPoligono(); if (gps.ultima) posicion(gps.ultima); }
}
function accion(a, v) {
  if (a === 'modo') { modo = v; return dibujarPanel(); }
  if (a === 'voz') { ajuste.guardar('silencio', !silencio()); window.speechSynthesis?.cancel(); dibujarPanel(); return tono(); }
  if (a === 'ant' || a === 'sig') { const n = grupos[grupo].pts.length; idx = (idx + (a === 'sig' ? 1 : n - 1)) % n; return objetivo(true); }
  if (a === 'umbral') { ajuste.guardar('umbral', +v); ultimaVoz = 0; dibujarPanel(); return tono(); }
  if (a === 'registrar') return registrar();
  if (a === 'registros') return registros();
}
function verPoligono() {
  resalte?.remove();
  resalte = L.polygon(poligonos[polIdx].coords.map(c => [c[1], c[0]]), { color: '#d50000', weight: 4, fill: false, interactive: false }).addTo(mapa);
  mapa.fitBounds(resalte.getBounds(), { paddingTopLeft: [30, 130], paddingBottomRight: [30, window.innerHeight - $('panel').offsetTop + 10], maxZoom: 20 });
}
function objetivo(centrar) {
  objetivos = grupos[grupo].pts; promedio = null;
  const o = objetivos[idx], p = [o.coord[1], o.coord[0]];
  $('rNombre').innerHTML = `${esc(o.nombre)} <small>${idx + 1} / ${objetivos.length}</small>`;
  marca?.remove();
  marca = L.circleMarker(p, { radius: 13, color: '#d50000', weight: 4, fillOpacity: 0.2, interactive: false }).addTo(mapa);
  if (centrar) {
    // centra el objetivo en la parte del mapa que queda visible entre la barra y el panel
    const z = Math.max(mapa.getZoom(), 19), visible = (115 + $('panel').offsetTop) / 2;
    mapa.setView(mapa.unproject(mapa.project(p, z).add([0, mapa.getSize().y / 2 - visible]), z), z, { animate: false });
  }
  if (gps.ultima) posicion(gps.ultima);
}
function datosObjetivo(p) {
  const o = objetivos[idx], crs = crsPlano(ctx.crs(), o.coord[0]), a = aPlano(crs, [p.lon, p.lat, p.z]), b = aPlano(crs, o.coord);
  return { o, crs, a, b, ...C.inversa(a, b) };
}
function flecha() {
  if (!gps.ultima || !objetivos[idx] || !$('rAguja')) return;
  const r = datosObjetivo(gps.ultima), h = rumboEquipo();
  $('rAguja').setAttribute('transform', `rotate(${C.norm360(r.az - (h ?? 0)).toFixed(0)})`);
  if (h === null) { $('rRel').textContent = `Azimut ${num(r.az, 0)}° (${C.cardinal(r.az)})`; $('rModo').textContent = 'Sin brújula: la flecha está referida al norte.'; return r; }
  const q = C.relativo(r.az, r.d, h);
  $('rRel').textContent = `${metros(q.adelante)} m ${q.adelante >= 0 ? 'adelante' : 'atrás'} · ${metros(q.derecha)} m ${q.derecha >= 0 ? 'a la derecha' : 'a la izquierda'}`;
  $('rModo').textContent = brujula === null ? 'Dirección según tu movimiento: camina para orientar.' : 'Flecha según la brújula del teléfono.';
  return r;
}
export function posicion(p) {
  if (!activo) return;
  if (modo === 'puntos') {
    if (!objetivos[idx] || !$('rDist')) return;
    if (promedio) sumarLectura(p);
    const r = flecha(); if (!r) return;
    $('rDist').textContent = `${metros(r.d)} m`;
    $('rDelta').textContent = `ΔE ${metros(r.dx)} m al ${r.dx >= 0 ? 'este' : 'oeste'} · ΔN ${metros(r.dy)} m al ${r.dy >= 0 ? 'norte' : 'sur'} · ${p.solucion || 'GPS'} ±${txtPrec(p.precision)}`;
    const ahora = Date.now(), llegada = Math.max(0.03, Math.min(p.precision * 1.5, 3));
    if (r.d <= llegada) { if (ahora - ultimoTono > 1500) { ultimoTono = ahora; tono(1320, 300); navigator.vibrate?.(200); } }
    else if (ahora - ultimaVoz > 7000) { ultimaVoz = ahora; decir(`${r.o.nombre}, a ${metros(r.d)} metros. ${$('rRel').textContent.replace(/ m /g, ' metros ').replace('·', ',')}`); }
  } else {
    if (!poligonos[polIdx] || !$('rEstado')) return;
    const e = poligonos[polIdx], crs = crsPlano(ctx.crs(), e.coords[0][0]), pol = e.coords.map(c => aPlano(crs, c));
    const r = C.limite(aPlano(crs, [p.lon, p.lat]), pol), umbral = ajuste.leer('umbral', 5), cerca = r.d <= umbral;
    const texto = `${r.dentro ? 'Estás dentro' : 'Estás fuera'}${cerca ? ', cerca del límite' : ''}`;
    $('rEstado').textContent = texto;
    $('rEstado').className = 'estado ' + (cerca ? 'cerca' : r.dentro ? 'dentro' : 'fuera');
    $('rLim').textContent = `A ${metros(r.d)} m del límite`;
    $('rPrec').textContent = `${p.solucion || 'Teléfono'} ±${txtPrec(p.precision)}` + (p.precision >= umbral ? ' — la precisión es peor que la distancia de aviso: no confíes en el dentro/fuera.' : '');
    if (cerca && Date.now() - ultimaVoz > 5000) { ultimaVoz = Date.now(); tono(660, 250); navigator.vibrate?.([200, 100, 200]); setTimeout(() => decir(`${texto}, a ${metros(r.d)} metros`), 350); }
  }
}

/* ---------- Registro (promedia N lecturas) ---------- */
function registrar() {
  if (!gps.ultima) return avisar('Todavía no hay posición GPS.');
  if (promedio) return;
  promedio = { n: ajuste.leer('promedio', 5), lect: [], o: objetivos[idx], vence: setTimeout(() => guardarRegistro(), 20000) };
  sumarLectura(gps.ultima);
}
function sumarLectura(p) {
  promedio.lect.push(p);
  if (promedio.lect.length >= promedio.n) guardarRegistro(); else avisar(`Midiendo… ${promedio.lect.length}/${promedio.n}. No te muevas.`, 20000);
}
async function guardarRegistro() {
  if (!promedio) return;
  const { lect, o, vence } = promedio; promedio = null; clearTimeout(vence);
  if (objetivos[idx] !== o) return;
  const m = k => lect.reduce((s, q) => s + q[k], 0) / lect.length, conZ = lect.every(q => Number.isFinite(q.z));
  const p = { lat: m('lat'), lon: m('lon'), z: conZ ? m('z') : null, precision: m('precision') };
  const solucion = lect.find(q => q.solucion && q.solucion !== 'FIX')?.solucion || lect[0].solucion || 'Teléfono';
  const r = datosObjetivo(p), error = C.dist(r.a, r.b);
  await db.registros.add({ proyectoId: await ctx.proyecto(), fecha: Date.now(), nombre: o.nombre, objetivo: o.coord, medido: [p.lon, p.lat, p.z], precision: p.precision, error, lecturas: lect.length, solucion, jalon: lect[0].jalon });
  tono(1760, 200); navigator.vibrate?.(100);
  avisar(`${o.nombre} registrado: error ${num(error, 2)} m (${solucion} ±${txtPrec(p.precision)}, ${lect.length} lectura(s)).`, 7000);
}
async function registros() {
  const pid = await ctx.proyecto(), lista = (await db.registros.where('proyectoId').equals(pid).sortBy('fecha')).reverse();
  ctx.abrirPanel('Registros de replanteo', `<div class="botones"><button id="rVolver">‹ Volver</button>${lista.length ? '<button class="prim" id="rCsv">⬇ Exportar CSV</button>' : ''}</div>
    ${lista.map(r => `<div class="item"><div class="crece"><b>${esc(r.nombre)} · error ${num(r.error, 2)} m</b><small>${new Date(r.fecha).toLocaleString('es-CL')} · ${r.solucion || 'GPS'} ±${txtPrec(r.precision)} · ${r.lecturas} lectura(s)</small></div><button class="peligro" data-borrar="${r.id}" aria-label="Eliminar">🗑</button></div>`).join('') || '<p class="nota">Sin registros.</p>'}`, true);
  $('rVolver').onclick = dibujarPanel;
  $('panelCuerpo').querySelectorAll('[data-borrar]').forEach(b => b.onclick = async () => { if (confirm('¿Eliminar este registro?')) { await db.registros.delete(+b.dataset.borrar); registros(); } });
  if ($('rCsv')) $('rCsv').onclick = () => {
    const crs = crsPlano(ctx.crs(), lista[0].objetivo[0]);
    const filas = [...lista].reverse().map(r => {
      const t = aPlano(crs, r.objetivo), m = aPlano(crs, r.medido);
      const n = (v, d) => v.toFixed(d).replace('.', ',');
      return [r.nombre.replace(/[;\n]/g, ' '), new Date(r.fecha).toLocaleString('es-CL').replace(',', ''), n(t.x, 3), n(t.y, 3), n(m.x, 3), n(m.y, 3), m.z === null ? '' : n(m.z, 2), n(r.error, 3), n(r.precision, 3), r.lecturas, r.solucion || '', r.jalon == null ? '' : n(r.jalon, 3)].join(';');
    });
    descargar(new Blob(['﻿Punto;Fecha;E teórico;N teórico;E medido;N medido;Cota aprox;Error m;Precisión m;Lecturas;Solución;Jalón m;CRS ' + crs + '\n' + filas.join('\n')], { type: 'text/csv' }), 'replanteo.csv');
  };
}
