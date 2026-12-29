/* Panel GNSS: fuente de posición, estado de la solución, altura de jalón y captura de puntos promediando épocas. */
import { $, esc, num, ajuste, avisar } from './util.js';
import { db, capaPorNombre, tocar } from './db.js';
import * as gps from './gps.js';

let ctx, abierto = false, captura = null, estado = '';
export function iniciarGNSS(c) { ctx = c; }
export const precision = m => m < 1 ? `${num(m * 100, m < 0.1 ? 1 : 0)} cm` : `${num(m, 1)} m`;

export function abrir() {
  abierto = true;
  const tel = !gps.externo();
  ctx.abrirPanel('GNSS', `
    <div id="gDatos" class="datos"></div>
    <div class="botones"><button data-g="telefono" class="${gps.activo() && tel ? 'prim' : ''}">📱 Teléfono</button><button data-g="serie">🔌 USB / Bluetooth</button><button data-g="ble">ᛒ BLE</button>${gps.activo() ? '<button data-g="apagar">Apagar</button>' : ''}</div>
    <div class="campo">Baudios (solo USB o serie)<select id="gBaud">${[9600, 38400, 57600, 115200, 230400, 460800].map(b => `<option ${b === ajuste.leer('baud', 115200) ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
    <div class="campo">Altura de antena / jalón (m)<input id="gJalon" type="text" inputmode="decimal" value="${String(ajuste.leer('jalon', 0)).replace('.', ',')}"></div>
    <div class="campo">Cota del receptor<select id="gCota"><option value="orto">Ortométrica (la que envía el receptor)</option><option value="elip" ${ajuste.leer('cota', 'orto') === 'elip' ? 'selected' : ''}>Elipsoidal</option></select></div>
    <h3>Capturar punto</h3>
    <div class="campo">Nombre<input id="gNombre" type="text" autocomplete="off"></div>
    <div class="botones"><select id="gProm" aria-label="Épocas">${[1, 5, 10].map(n => `<option value="${n}" ${ajuste.leer('promedio', 5) === n ? 'selected' : ''}>${n} época(s)</option>`).join('')}</select><button class="prim" data-g="capturar">📍 Capturar</button></div>
    <p class="nota">Las correcciones RTK (radio o NTRIP) las debe recibir el propio receptor: desde el navegador no se pueden enviar. Si usas una app puente con «ubicación de prueba» en Android, elige <b>Teléfono</b>. Las coordenadas quedan en el datum de la base o red de corrección.</p>`);
  $('gBaud').onchange = e => ajuste.guardar('baud', +e.target.value);
  $('gProm').onchange = e => ajuste.guardar('promedio', +e.target.value);
  $('gCota').onchange = e => ajuste.guardar('cota', e.target.value);
  $('gJalon').onchange = e => {
    const v = Number(e.target.value.replace(',', '.'));
    if (!(v >= 0 && v < 20)) return avisar('Altura no válida (0 a 20 m).');
    ajuste.guardar('jalon', v);
  };
  $('panelCuerpo').querySelectorAll('[data-g]').forEach(b => b.onclick = () => accion(b.dataset.g));
  nombrar(); pintar(gps.ultima);
}
export function cerrar() { abierto = false; if (captura) { clearTimeout(captura.vence); captura = null; avisar('Captura cancelada.'); } }

async function nombrar() {
  const pid = await ctx.proyecto();
  const n = await db.elementos.where('proyectoId').equals(pid).filter(e => e.tipo === 'punto').count();
  if ($('gNombre') && !$('gNombre').value) $('gNombre').value = `G${n + 1}`;
}
function pintar(p) {
  if (!abierto || !$('gDatos')) return;
  const fila = (a, b) => `<span>${a}</span><b>${b}</b>`;
  $('gDatos').innerHTML = fila('Fuente', esc(gps.activo() ? gps.nombreEnlace() : 'Apagada')) + (!p ? fila('Estado', esc(estado || 'Sin posición')) : `
    ${p.solucion ? fila('Solución', p.solucion) : ''}${fila('Precisión horizontal', '±' + precision(p.precision) + (p.estimada ? ' (estimada)' : ''))}
    ${p.sigZ != null ? fila('Precisión vertical', '±' + precision(p.sigZ)) : ''}${p.sats != null ? fila('Satélites', p.sats) : ''}
    ${p.hdop != null ? fila('HDOP', num(p.hdop, 1)) : ''}${p.edad != null ? fila('Edad de corrección', num(p.edad, 1) + ' s') : ''}
    ${fila('Cota en el suelo', p.z === null ? '—' : num(p.z, p.solucion === 'FIX' ? 3 : 1) + ' m')}`);
}
export function posicion(p) {
  pintar(p);
  if (captura) { captura.lect.push(p); if (captura.lect.length >= captura.n) guardar(); else avisar(`Capturando… ${captura.lect.length}/${captura.n}. No muevas el jalón.`, 20000); }
}
export function alEstado(t) { estado = t; pintar(gps.ultima); }

async function accion(a) {
  if (a === 'apagar') { ctx.apagarGPS(); return abrir(); }
  if (a === 'telefono') { ctx.apagarGPS(); ctx.activarGPS(); return abrir(); }
  if (a === 'serie' || a === 'ble') {
    try { await ctx.conectarGNSS(a, ajuste.leer('baud', 115200)); if (abierto) abrir(); }
    catch (e) { if (e.name !== 'NotFoundError') avisar(e.message, 9000); }
    return;
  }
  if (a === 'capturar') {
    if (!gps.ultima) return avisar('Todavía no hay posición.');
    if (captura) return;
    captura = { n: ajuste.leer('promedio', 5), lect: [], vence: setTimeout(guardar, 30000) };
    posicion(gps.ultima);
  }
}
async function guardar() {
  if (!captura) return;
  const { lect, n, vence } = captura; captura = null; clearTimeout(vence);
  const m = k => lect.reduce((s, q) => s + q[k], 0) / lect.length;
  // La solución que se informa es la peor de la serie.
  const peor = lect.reduce((a, b) => b.precision > a.precision ? b : a);
  const coord = [m('lon'), m('lat'), lect.every(q => q.z !== null) ? m('z') : null];
  const pid = await ctx.proyecto(), nombre = $('gNombre')?.value.trim() || 'G';
  const solucion = lect.find(q => q.solucion && q.solucion !== 'FIX')?.solucion || peor.solucion || 'Teléfono';
  const desc = `${solucion} ±${precision(peor.precision)}${peor.estimada ? ' (estimada)' : ''} · ${lect.length}/${n} época(s) · jalón ${num(peor.jalon, 3)} m`;
  await db.elementos.add({ proyectoId: pid, capaId: await capaPorNombre(pid, 'GNSS'), tipo: 'punto', nombre, desc, coords: [coord] });
  await tocar(pid); await ctx.recargar(); navigator.vibrate?.(100);
  avisar(`${nombre} guardado: ${desc}.`, 7000);
  if ($('gNombre')) { $('gNombre').value = ''; nombrar(); }
}
