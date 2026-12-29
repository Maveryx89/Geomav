/* Pestaña Datos (proyectos como cartera) y ficha de parcela con fotos. */
import { $, esc, num, avisar, descargar, ajuste } from './util.js';
import { db, borrarProyecto, crearProyecto, tocar } from './db.js';
import { area, largo, cardinal } from './calculo.js';
import { crsPlano, aPlano, nombrePlano } from './geo.js';
import { comprimir } from './fotos.js';
import * as relieve from './relieve.js';
import * as fichaPdf from './ficha-pdf.js';
import * as ar from './ar.js';

export const ESTADOS = { tecnico: 'Técnico', venta: 'En venta', alquiler: 'En alquiler', reservado: 'Reservado', vendido: 'Vendido' };
let ctx, filtro = 'todos', urls = [];
export function iniciarCartera(c) { ctx = c; }
const soltar = () => { urls.forEach(URL.revokeObjectURL); urls = []; };

/* Miniatura SVG del polígono más grande del proyecto. */
function miniatura(els) {
  let mejor = null, max = 0;
  for (const e of els) {
    if (e.tipo !== 'poligono') continue;
    const c = crsPlano('EPSG:4326', e.coords[0][0]), P = e.coords.map(x => aPlano(c, x)), a = area(P);
    if (a > max) { max = a; mejor = P; }
  }
  if (!mejor) return '<svg class="mini" viewBox="0 0 60 60" aria-hidden="true"></svg>';
  const xs = mejor.map(p => p.x), ys = mejor.map(p => p.y), x0 = Math.min(...xs), y1 = Math.max(...ys);
  const k = 52 / Math.max(Math.max(...xs) - x0, y1 - Math.min(...ys)) || 1;
  const dx = (60 - (Math.max(...xs) - x0) * k) / 2, dy = (60 - (y1 - Math.min(...ys)) * k) / 2;
  return `<svg class="mini" viewBox="0 0 60 60" aria-hidden="true"><polygon points="${mejor.map(p => `${(dx + (p.x - x0) * k).toFixed(1)},${(dy + (y1 - p.y) * k).toFixed(1)}`).join(' ')}"/></svg>`;
}

export async function panel() {
  soltar();
  const activo = await ctx.proyecto();
  const ps = await db.proyectos.orderBy('modificado').reverse().toArray();
  const els = await db.elementos.toArray();
  const estado = p => p.estado || 'tecnico';
  const cuenta = k => ps.filter(p => estado(p) === k).length;
  ctx.abrirPanel('Proyectos', `
    <div class="botones"><button class="prim" data-a="importar">⬆ Importar archivo</button><button data-a="nuevo">＋ Proyecto</button></div>
    <div class="chips fila-chips">${[['todos', 'Todos', ps.length], ...Object.entries(ESTADOS).map(([k, v]) => [k, v, cuenta(k)])].map(([k, v, n]) => `<button data-c="filtro" data-v="${k}" class="${k === filtro ? 'sel' : ''}">${v} ${n}</button>`).join('')}</div>
    ${ps.filter(p => filtro === 'todos' || estado(p) === filtro).map(p => `<div class="tarjeta ${p.id === activo ? 'activa' : ''}">
      <button class="cuerpo" data-a="abrir" data-id="${p.id}">${miniatura(els.filter(e => e.proyectoId === p.id))}<span class="crece"><b>${esc(p.nombre)}</b>
        <small><em class="est ${estado(p)}">${ESTADOS[estado(p)]}</em> ${p.id === activo ? '· abierto' : ''}</small></span></button>
      <div class="acciones">${estado(p) === 'tecnico' ? '<span class="crece"></span>' : `<label class="precio">Precio <input inputmode="decimal" data-precio="${p.id}" value="${p.precio ?? ''}"><select data-moneda="${p.id}">${['CLP', 'UF'].map(m => `<option ${p.moneda === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>`}
        <button data-c="editar" data-id="${p.id}" aria-label="Editar">✏️</button><button data-a="compartir" data-id="${p.id}" aria-label="Compartir">📤</button><button class="peligro" data-a="borrar" data-id="${p.id}" aria-label="Eliminar">🗑</button></div></div>`).join('') || '<p class="nota">No hay proyectos con ese estado.</p>'}
    <h3>Respaldo</h3><p class="nota">Si borras los datos del navegador se pierden los proyectos y las fotos. Respalda después de cada jornada.</p>
    <div class="botones"><button data-a="respaldo">⬇ Respaldar todo (.zip)</button><button data-a="restaurar">⬆ Restaurar respaldo</button></div>`);
  const cuerpo = $('panelCuerpo');
  cuerpo.querySelectorAll('[data-c=filtro]').forEach(b => b.onclick = () => { filtro = b.dataset.v; panel(); });
  cuerpo.querySelectorAll('[data-c=editar]').forEach(b => b.onclick = () => editar(+b.dataset.id));
  cuerpo.querySelectorAll('[data-precio]').forEach(i => i.onchange = async () => {
    const t = i.value.trim();                                  // «1.850» y «1.850,5» son miles; «1850.5» es decimal
    const v = Number((/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '') : t).replace(',', '.'));
    await db.proyectos.update(+i.dataset.precio, { precio: i.value.trim() && Number.isFinite(v) ? v : null, moneda: cuerpo.querySelector(`[data-moneda="${i.dataset.precio}"]`).value });
    avisar('Precio guardado.', 1500);
  });
  cuerpo.querySelectorAll('[data-moneda]').forEach(s => s.onchange = () => db.proyectos.update(+s.dataset.moneda, { moneda: s.value }));
}

async function editar(id) {
  const p = id ? await db.proyectos.get(id) : {};
  ctx.abrirPanel(id ? 'Editar proyecto' : 'Nuevo proyecto', `
    <div class="campo">Nombre<input id="pNombre" value="${esc(p.nombre || '')}"></div>
    <div class="campo">Estado<select id="pEstado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === (p.estado || 'tecnico') ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="campo">Notas (cliente, rol, ubicación)<textarea id="pNotas" rows="3">${esc(p.notas || '')}</textarea></div>
    <div class="botones"><button class="prim" id="pOk">Guardar</button><button id="pNo">Cancelar</button></div>`);
  $('pNo').onclick = panel;
  $('pOk').onclick = async () => {
    const d = { nombre: $('pNombre').value.trim(), estado: $('pEstado').value, notas: $('pNotas').value.trim(), modificado: Date.now() };
    if (!d.nombre) return avisar('Ponle un nombre.');
    if (id) await db.proyectos.update(id, d);
    else { const nuevo = await crearProyecto(d.nombre); await db.proyectos.update(nuevo, d); await ctx.activar(nuevo); }
    filtro = 'todos'; panel();
  };
}
export const nuevo = () => editar(0);
export async function borrar(id) {
  if (!confirm('¿Eliminar este proyecto con sus geometrías y fotos? No se puede deshacer.')) return false;
  await borrarProyecto(id); return true;
}

export async function ficha(id) {
  soltar();
  const e = await db.elementos.get(id); if (!e) return;
  const capa = await db.capas.get(e.capaId), fotos = await db.fotos.where('elementoId').equals(id).toArray();
  const crs = crsPlano(ctx.crs(), e.coords[0][0]), P = e.coords.map(c => aPlano(crs, c)), pol = e.tipo === 'poligono';
  let datos = '';
  if (e.tipo === 'punto') datos = `<span>Este</span><b>${num(P[0].x, 3)}</b><span>Norte</span><b>${num(P[0].y, 3)}</b><span>Cota</span><b>${num(P[0].z, 3)}</b>`;
  else {
    const A = area(P), per = largo(P, pol), f = e.fachada;
    datos = `${pol ? `<span>Superficie</span><b>${num(A)} m² · ${num(A / 10000, 4)} ha</b>` : ''}<span>${pol ? 'Perímetro' : 'Longitud'}</span><b>${num(per)} m</b>
      ${f !== null && f !== undefined ? `<span>Fachada</span><b class="fach">${num(Math.hypot(P[(f + 1) % P.length].x - P[f].x, P[(f + 1) % P.length].y - P[f].y))} m</b>` : ''}<span>Vértices</span><b>${e.coords.length - (e.curvos?.length || 0)}</b>`;
  }
  ctx.abrirPanel(e.nombre || capa.nombre, `
    <p class="nota">${{ punto: 'Punto', linea: 'Línea', poligono: 'Superficie' }[e.tipo]} · ${esc(capa.nombre)}${e.desc ? ' · ' + esc(e.desc) : ''}</p>
    <div class="botones"><button id="fCam">📷 Tomar foto</button><button id="fGal">🖼 Desde la galería</button></div>
    <div class="fotos">${fotos.map(f => { const u = URL.createObjectURL(f.blob); urls.push(u); return `<figure><img src="${u}" alt="Foto"><button data-ver="${f.id}" aria-label="Guardar foto">⬇</button><button class="peligro" data-quitar="${f.id}" aria-label="Eliminar foto">🗑</button></figure>`; }).join('')}</div>
    <div class="datos">${datos}</div>${e.tipo === 'punto' ? '' : `<p class="nota">Cuadrícula ${esc(nombrePlano(crs))}.</p>`}
    ${pol ? '<div class="botones"><button id="fLimite">⚠ Aviso de límite</button><button id="fRelieve">⛰ Elevación y pendiente</button></div><div id="relieve"></div><h3>Ficha PDF</h3><div class="campo">Elaborado por<input id="fAutor" type="text" autocomplete="name"></div><label class="item"><input type="checkbox" id="fComercial"> <span class="crece">Incluir estado y precio del proyecto</span></label><div class="botones"><button id="fPdf" class="prim">📄 Descargar PDF</button><button id="fPdfEnviar">Compartir</button><button id="fAr">📷 Ver en cámara (AR)</button></div>' : ''}
    <div class="botones">${e.tipo === 'punto' ? '' : '<button id="fReplantear">➤ Replantear</button><button class="prim" id="fMedir">📏 Ver y editar en Medir</button>'}<button id="fNombre">✏️ Nombre</button><button class="peligro" id="fBorrar">🗑 Eliminar</button></div>`);
  const agregar = camara => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    if (camara) i.capture = 'environment'; else i.multiple = true;
    i.onchange = async () => {
      try {
        for (const f of i.files) await db.fotos.add({ proyectoId: e.proyectoId, elementoId: id, fecha: Date.now(), blob: await comprimir(f) });
        await tocar(e.proyectoId); ficha(id);
      } catch (err) { avisar('No se pudo guardar la foto: ' + err.message, 8000); }
    };
    i.click();
  };
  $('fCam').onclick = () => agregar(true);
  $('fGal').onclick = () => agregar(false);
  const cuerpo = $('panelCuerpo');
  cuerpo.querySelectorAll('[data-ver]').forEach(b => b.onclick = async () => descargar((await db.fotos.get(+b.dataset.ver)).blob, `${e.nombre || 'foto'}-${b.dataset.ver}.webp`));
  cuerpo.querySelectorAll('[data-quitar]').forEach(b => b.onclick = async () => { if (confirm('¿Eliminar esta foto?')) { await db.fotos.delete(+b.dataset.quitar); ficha(id); } });
  if ($('fMedir')) $('fMedir').onclick = () => ctx.medir(e);
  if ($('fReplantear')) $('fReplantear').onclick = () => ctx.replantear(e, 'puntos');
  if (pol) {
    $('fLimite').onclick = () => ctx.replantear(e, 'limite');
    $('fRelieve').onclick = () => verRelieve(e);
    $('fAutor').value = ajuste.leer('autor', '');
    $('fAutor').onchange = ev => ajuste.guardar('autor', ev.target.value.trim());
    const pdf = compartir => { const autor = $('fAutor').value.trim(); ajuste.guardar('autor', autor); fichaPdf.generar(e, ctx.crs(), { autor, comercial: $('fComercial').checked }, compartir); };
    $('fPdf').onclick = () => pdf(false); $('fPdfEnviar').onclick = () => pdf(true);
    $('fAr').onclick = () => ar.abrir(e, ctx.crs(), ctx.activarGPS);
  }
  $('fNombre').onclick = async () => { const n = prompt('Nombre', e.nombre)?.trim(); if (n) { await db.elementos.update(id, { nombre: n }); await ctx.recargar(); ficha(id); } };
  $('fBorrar').onclick = async () => {
    if (!confirm('¿Eliminar este elemento y sus fotos?')) return;
    await db.transaction('rw', db.elementos, db.fotos, async () => { await db.fotos.where('elementoId').equals(id).delete(); await db.elementos.delete(id); });
    ctx.cerrarPanel(); ctx.recargar();
  };
}

/* Elevación y pendiente: primero las cotas del archivo; el DEM en línea solo si se pide. */
function htmlRelieve(r) {
  const pct = v => num(v, 1) + ' %';
  return `<h3>${r.fuente} (${r.n} puntos)</h3><div class="datos"><span>Elevación</span><b>${num(r.min, 1)} a ${num(r.max, 1)} m</b><span>Media</span><b>${num(r.media, 1)} m</b>
    ${r.tin ? `<span>Pendiente media / máx.</span><b>${pct(r.tin.media)} / ${pct(r.tin.max)}</b>` : ''}
    ${r.plano ? `<span>Pendiente general</span><b>${pct(r.plano.pendiente)}${r.plano.pendiente >= 1 ? ' hacia ' + cardinal(r.plano.bajaHacia) : ''}</b>` : ''}</div>
    ${r.fuente.startsWith('DEM') ? `<p class="nota">Aproximado: incluye árboles y construcciones y no reemplaza un levantamiento.${r.chico ? ' El predio es pequeño para esta resolución: la pendiente no es fiable.' : ''}<br>Terrain Tiles (AWS Open Data / Mapzen); SRTM cortesía del U.S. Geological Survey.</p>` : ''}`;
}
async function verRelieve(e) {
  const caja = $('relieve');
  const propio = relieve.desdeArchivo(e, await db.elementos.where('proyectoId').equals(e.proyectoId).toArray());
  caja.innerHTML = (propio ? htmlRelieve(propio) : '<p class="nota">El archivo no trae cotas dentro de este predio.</p>') + '<div class="botones"><button id="fDem">Estimar con DEM en línea</button></div>';
  $('fDem').onclick = async () => {
    const b = $('fDem'); b.disabled = true; b.textContent = 'Descargando…';
    try { const d = await relieve.desdeDEM(e); b.parentElement.remove(); caja.insertAdjacentHTML('beforeend', htmlRelieve(d)); }
    catch (err) { b.disabled = false; b.textContent = 'Reintentar DEM'; avisar(navigator.onLine ? err.message : 'Sin conexión: el DEM necesita internet.', 7000); }
  };
}
