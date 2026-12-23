"use strict";
/* Herramienta «Perfil de Calle» (grupo: herramientas). Pantalla y guardado; el cálculo y los archivos están en calculo.js, las medidas sobre la foto en foto.js y el láser Bosch en _comun/modulo-laser.js. */
const PC_CLAVE = 'tb_perfilCalle';
let pcDatos = pcCargar(), pcAbierto = null, pcActivo = null, pcLaser = null, pcUltima = null, pcDeshacer = null, pcLog = [], pcEV = 'auto', pcEVv = 1, pcPantalla = null, pcMas = false;

function pcCargar(){
  try{ const d = JSON.parse(localStorage.getItem(PC_CLAVE)); if(d && Array.isArray(d.perfiles) && d.perfiles.length){ d.perfiles = d.perfiles.map(p => Object.assign(pcPerfil(), p)); return d; } }catch(e){}
  const p = pcPerfil(); return {perfiles:[p], actual:p.id};
}
function pcGuardar(){ try{ localStorage.setItem(PC_CLAVE, JSON.stringify(pcDatos)); }catch(e){ pcAviso('No se pudo guardar en este equipo: memoria llena. Exporta tus perfiles a Excel.'); } }
function pcP(){ return pcDatos.perfiles.find(p => p.id === pcDatos.actual) || pcDatos.perfiles[0]; }
function pcEl(id){ return document.getElementById(id); }
function pcAviso(t){ const e = pcEl('pcAviso'); if(e) e.textContent = t || ''; }

/* ---------- Fotos (IndexedDB: no caben en localStorage) ---------- */
function pcFotos(modo, fn){ return new Promise((ok, mal) => { const q = indexedDB.open('tb-perfilCalle', 1); q.onupgradeneeded = () => q.result.createObjectStore('fotos'); q.onerror = () => mal(q.error);
  q.onsuccess = () => { const db = q.result, tx = db.transaction('fotos', modo), r = fn(tx.objectStore('fotos')); tx.oncomplete = () => { db.close(); ok(r && r.result); }; tx.onerror = tx.onabort = () => { db.close(); mal(tx.error); }; }; }); }
const pcFotoLeer = id => pcFotos('readonly', s => s.get(id)).catch(() => null);
async function pcFotoAchicar(file){
  const u = URL.createObjectURL(file);
  try{ const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8); }
  finally{ URL.revokeObjectURL(u); }
}

/* ---------- Campos de cada tramo: [clave, rótulo, tipo de medida que acepta del láser, ¿es obligatorio?] ---------- */
function pcCampos(p, t){
  const T = PC_TIPOS[t.tipo];
  if(T.punto) return [];
  if(T.escalon) return [['a', 'Ancho (m)', 'len', 1], ['alt', 'Altura (m)', 'len', 1]];
  const c = pcInclinado(p, t) ? [['L', p.metodo === 'fijo' ? 'Distancia al final del tramo (m)' : 'Distancia inclinada (m)', 'len', 1], ['ang', 'Ángulo (°, + sube)', 'ang', 1]]
    : t.modo === 'p' ? [['a', 'Ancho horizontal (m)', 'len', 1], ['p', 'Pendiente (%, + sube)', 'pct', 0]]
    : [['a', 'Ancho horizontal (m)', 'len', 1], ['d', 'Desnivel (m, + sube)', 'len', 0]];
  if(T.canal){ c.push(['prof', 'Profundidad desde el borde inicial (m)', 'len', 1]); if(t.forma === 'T') c.push(['fondo', 'Ancho del fondo (m)', 'len', 1]); }
  return c;
}
function pcSiguiente(p){          // primer campo obligatorio vacío, a partir del activo
  const l = []; p.tramos.forEach(t => pcCampos(p, t).forEach(c => l.push({k:'t:' + t.id + ':' + c[0], t, c})));
  const i = l.findIndex(x => x.k === pcActivo), orden = i < 0 ? l : l.slice(i + 1).concat(l.slice(0, i + 1));
  const s = orden.find(x => x.c[3] && isNaN(pcNum(x.t[x.c[0]]))); return s ? s.k : null;
}
function pcActivoInfo(){
  if(!pcActivo) return null; const p = pcP(), a = pcActivo.split(':');
  if(a[0] === 'p') return {obj:p, campo:a[1], med:'len', txt:{control:'Ancho total de control', hi:'Altura del equipo', ht:'Altura del punto apuntado'}[a[1]]};
  if(a[0] === 'f'){ const m = p.marcas.find(x => x.id === a[1]); return m ? {obj:m, m, campo:'v', med:'len', txt:`Foto, medida ${p.marcas.indexOf(m) + 1}${m.n ? ' (' + m.n + ')' : ''}`} : null; }
  const t = p.tramos.find(x => x.id === a[1]); if(!t) return null; const c = pcCampos(p, t).find(x => x[0] === a[2]); if(!c) return null;
  return {obj:t, t, campo:a[2], med:c[2], txt:`${p.tramos.indexOf(t) + 1}. ${PC_TIPOS[t.tipo].n}: ${c[1].replace(/ \(.*\)$/, '').toLowerCase()}`};
}

/* ---------- Llega una medida del láser ---------- */
function pcRecibir(m){
  if(m.tipo === 'error'){ pcEstadoLectura('⚠ ' + m.txt); return; }
  if(m.bateriaBaja) pcEl('pcBat').textContent = '🔋 Pilas bajas en el medidor'; else pcEl('pcBat').textContent = '';
  if(m.tipo === 'aviso' && m.modo > 2) pcEstadoLectura(`El equipo envió «${m.nombre}», que no se usa en el perfil. Cambia a distancia, inclinación o medición indirecta.`);
  if(m.tipo !== 'medida') return;
  const val = m.L !== null ? pcFmt(m.L, 3) + ' m' + (m.ang !== null ? ' · ' + pcSigno(m.ang, 1) + '°' : '') : pcSigno(m.ang, 1) + '°';
  pcEl('pcVal').textContent = val;
  if(m.continua) return;
  pcUltima = m;
  const ref = m.L !== null && m.modo === 1 && m.ref !== 2 ? ` Ojo: el equipo mide desde su referencia ${LASER_REF[m.ref]}.` : '';
  if(pcActivo === 's:'){ pcSueltaRecibir(m, val); return; }
  if(!pcActivo) pcActivo = pcSiguiente(pcP());
  pcAplicar(m, val, ref);
}
/* Escribe una medida en el campo activo y pasa al siguiente; devuelve true, o el motivo si no se pudo */
function pcAplicar(m, val, ref){
  const a = pcActivoInfo();
  if(!a){ const f = String(pcActivo).startsWith('f:'), x = 'Medida recibida, pero no hay un campo esperando. ' + (f ? 'Agrega otra medida a la foto, o toca un tramo, y mide de nuevo.' : 'Agrega un tramo o toca un campo y mide de nuevo.'); pcEstadoLectura(x + ref); if(f && pcEl('pcFtMsg')) pcEl('pcFtMsg').textContent = x; return x; }
  const antes = {}, poner = (k, v, d) => { antes[k] = a.obj[k]; a.obj[k] = pcFmt(v, d).replace('−', '-'); }, t = a.t;
  if(a.m && m.L !== null) poner('v', m.modo === 10 ? Math.abs(m.v) : m.v !== null ? m.h : m.L, 3);          // foto: el mismo valor principal que muestra el equipo
  else if(m.v !== null && t && !PC_TIPOS[t.tipo].escalon && ['a', 'd', 'L', 'ang', 'p'].includes(a.campo)){          // medición indirecta: trae todo de una vez
    if(pcInclinado(pcP(), t)){ poner('L', m.L, 3); poner('ang', m.ang, 2); }
    else { poner('a', m.h, 3); if(t.modo === 'p') poner('p', m.v / m.h * 100, 2); else poner('d', m.v, 3); }
  } else if(a.med === 'len' && m.L !== null){
    poner(a.campo, m.v !== null ? (['alt', 'prof'].includes(a.campo) ? Math.abs(m.v) : m.h) : m.L, 3);
  } else if(a.med === 'ang' && m.ang !== null) poner(a.campo, m.ang, 2);
  else if(a.med === 'pct' && m.ang !== null) poner(a.campo, Math.tan(m.ang * Math.PI / 180) * 100, 2);
  else { const x = a.med === 'len' ? `«${a.txt}» espera una distancia y llegó un ángulo.` : `«${a.txt}» espera un ángulo: cambia el equipo a inclinación o digítalo.`; pcEstadoLectura(x); return x; }
  pcDeshacer = {obj:a.obj, antes, activo:pcActivo, perfil:pcP().id};
  pcEstadoLectura(`✔ ${val} → ${a.txt}.${ref}`);
  if(navigator.vibrate) navigator.vibrate(60);
  if(a.m){ const s = pcP().marcas.find(x => isNaN(pcNum(x.v))); pcActivo = s ? 'f:' + s.id + ':v' : 'f:'; }
  else if(a.t || pcSiguiente(pcP())){ const s = pcSiguiente(pcP()); pcActivo = s; if(s && pcAbierto !== s.split(':')[1]){ pcAbierto = s.split(':')[1]; pcMas = false; } }
  if(a.m) pcEl(`f:${a.m.id}:v`).value = a.m.v;
  else if(!a.t) pcEl('pc_' + a.campo).value = a.obj[a.campo];      // aunque el cursor esté en ese campo
  pcGuardar(); pcPintarTramos(); pcCamposPerfil(); pcRefrescar(); return true;
}
function pcEstadoLectura(t){ const e = pcEl('pcMsg'); if(e) e.textContent = t; }
function pcPintarActivo(){
  const a = pcActivoInfo();
  document.querySelectorAll('#main .pc-esp').forEach(e => e.classList.remove('pc-esp'));
  if(a){ const e = document.querySelector(`#main [data-k="${pcActivo}"]`); if(e) e.classList.add('pc-esp'); }
  const s = pcEl('pcSig'); if(s) s.textContent = a ? a.txt : pcActivo === 's:' ? 'lista de medidas sueltas' : String(pcActivo).startsWith('f:') ? 'agrega otra medida a la foto o toca un tramo' : (pcP().tramos.length ? 'perfil completo' : 'agrega un tramo');
  const u = pcEl('pcUndo'); if(u) u.hidden = !pcDeshacer || pcDeshacer.perfil !== pcP().id;
  pcPintarMarcas(); pcPintarSueltas();
}

/* ---------- Lista de tramos ---------- */
function pcEntrada(k, rot, v, med){
  const signo = /\+ sube/.test(rot);
  return `<div class="field-row"><label for="${k}">${rot}</label><div class="pc-in"><input type="text" inputmode="decimal" autocomplete="off" id="${k}" data-k="${k}" data-med="${med}" value="${pcEsc(v)}">${signo ? `<button type="button" class="pc-sg" data-sg="${k}" aria-label="Cambiar signo">±</button>` : ''}</div></div>`;
}
function pcResumenTramo(q){
  if(q.T.punto) return q.t.nota ? pcEsc(q.t.nota) : 'línea';
  if(q.falta) return `<span class="pc-falta">falta ${q.falta}</span>`;
  if(q.aviso) return `<span class="pc-falta">revisar</span>`;
  const n = '\u00a0';          // espacio duro: si no cabe, el texto se corta en el punto medio
  if(q.T.escalon) return `${pcFmt(q.a, 3)}${n}m${n}· ${q.t.sent === 'sube' ? '↑' : '↓'}${n}${pcFmt(Math.abs(q.d), 3)}`;
  return `${pcFmt(q.a, 3)}${n}m` + (q.prof ? `${n}· prof.${n}${pcFmt(q.prof, 3)}` : Math.abs(q.d) > 5e-5 ? `${n}· ${pcSigno(q.pend, 1)}${n}%` : '');
}
function pcDetalle(q){
  if(q.aviso) return q.aviso;
  if(q.ez !== null && q.ok) return `Horizontal ${pcFmt(q.a, 3)} m · desnivel ${pcSigno(q.d, 3)} m. Por el ángulo (±0,2°) la altura puede variar ±${Math.round(q.ez * 1000)} mm.`;
  return '';
}
function pcPintarTramos(){
  const p = pcP(), r = pcResolver(p), caja = pcEl('pcTramos'); caja.classList.toggle('pc-gr', p.tramos.length > 0);
  if(!p.tramos.length){
    caja.innerHTML = `<p class="hint" style="margin:0 0 8px;">Parte con una plantilla y ajústala, o agrega los tramos uno a uno, de izquierda a derecha.</p><div class="pc-chips">${Object.keys(PC_PLANTILLAS).map(k => `<button type="button" class="btn-sm" data-pl="${k}">${PC_PLANTILLAS[k].n}</button>`).join('')}</div>`;
    pcEl('pcOrdH').hidden = true; pcPintarActivo(); return;
  }
  caja.innerHTML = r.tr.map(q => { const t = q.t, T = q.T, ab = pcAbierto === t.id; let h = '';
    if(ab){
      const op = (o, v) => o.map(x => `<option value="${x[0]}"${x[0] === v ? ' selected' : ''}>${x[1]}</option>`).join('');
      let mas = `<div class="field-inline2"><div class="field-row"><label for="pcTipo">Tipo</label><select id="pcTipo" data-t="tipo">${op(Object.keys(PC_TIPOS).map(k => [k, PC_TIPOS[k].n]), t.tipo)}</select></div>`;
      if(T.escalon) mas += `<div class="field-row"><label for="pcSent">Hacia la derecha</label><select id="pcSent" data-t="sent">${op([['baja', '↓ Baja a la calzada'], ['sube', '↑ Sube desde la calzada']], t.sent)}</select></div>`;
      else if(!T.punto && p.metodo !== 'fijo') mas += `<div class="field-row"><label for="pcModo">Cómo se mide</label><select id="pcModo" data-t="modo">${op([['h', 'Ancho + desnivel'], ['p', 'Ancho + pendiente %'], ['i', 'Inclinada + ángulo']], t.modo)}</select></div>`;
      if(T.canal) mas += `<div class="field-row"><label for="pcForma">Forma</label><select id="pcForma" data-t="forma">${op([['V', 'Triangular (V)'], ['T', 'Trapecial'], ['R', 'Rectangular'], ['C', 'Curva']], t.forma)}</select></div>`;
      if(!T.punto && !(T.escalon && !T.rampa)) mas += `<div class="field-row"><label for="pcEsp">Espesor en el dibujo (m)</label><input type="text" inputmode="decimal" id="pcEsp" data-t="esp" value="${pcEsc(t.esp)}" placeholder="${T.e ? pcFmt(T.e, 2) : 'solo tierra'}"></div>`;
      mas += `</div><div class="field-row"><label for="pcNota">Nota</label><input type="text" id="pcNota" data-t="nota" value="${pcEsc(t.nota)}" placeholder="${T.punto ? 'ej. cierro, reja, muro' : 'ej. hormigón, en mal estado'}"></div>
        <div class="pc-chips"><button type="button" class="btn-sm" data-ac="sub" aria-label="Mover antes">←</button><button type="button" class="btn-sm" data-ac="baj" aria-label="Mover después">→</button>${t.tipo === 'calzada' ? '<button type="button" class="btn-sm" data-ac="eje">Dividir en el eje</button>' : ''}<button type="button" class="btn-sm" data-ac="dup">Duplicar</button><button type="button" class="btn-sm pc-rojo" data-ac="del">Quitar</button></div>`;
      const campos = pcCampos(p, t), det = pcDetalle(q);
      h = `<div class="pc-cuerpo"><b class="pc-tit">${q.i + 1}. ${T.n}</b>${campos.length ? `<div class="field-inline2">${campos.map(c => pcEntrada('t:' + t.id + ':' + c[0], c[1], t[c[0]], c[2])).join('')}</div>` : ''}<p class="hint" id="pcDet">${det}</p>
        <details class="pleg-sub" id="pcMasOp"${pcMas || T.punto ? ' open' : ''}><summary>Más opciones</summary><div>${mas}</div></details></div>`;
    }
    return `<div class="pc-tr${ab ? ' ab' : ''}" data-id="${t.id}" style="order:${q.i * 2}"><button type="button" class="pc-fila" aria-expanded="${ab}"><i${T.punto ? ' data-punto' : ''} style="background:${T.c}"></i><b>${q.i + 1}. ${T.n}</b><span>${pcResumenTramo(q)}</span></button></div>${h}`; }).join('');
  pcUbicar();
  pcEl('pcOrdH').hidden = p.tramos.length < 2; pcPintarActivo(); pcPintarSueltas(!pcEl('pcSuL').contains(document.activeElement));
}
/* Mantener presionado un tramo (o arrastrarlo con el mouse) para cambiarlo de lugar */
function pcOrdenar(caja){
  let d = null;          // {el, x0, y0: dónde se tocó; x, y: dónde va; ox, oy: agarre dentro del botón; puesto, reloj, cuadro}
  const mover = () => { const el = d.el; if(!el.isConnected){ fin(false); return; }
    el.style.transform = '';
    const l = [...caja.querySelectorAll('.pc-tr')], u = l[l.length - 1].getBoundingClientRect(), dentro = o => { const r = o.getBoundingClientRect(); return d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom; };
    const o = l.find(x => x !== el && dentro(x));
    if(o) caja.insertBefore(el, l.indexOf(o) < l.indexOf(el) ? o : o.nextSibling);
    else if(d.y > u.bottom || (d.y > u.top && d.x > u.right)) l[l.length - 1].after(el);          // más allá del último
    const b = el.getBoundingClientRect(); el.style.transform = `translate(${d.x - d.ox - b.left}px,${d.y - d.oy - b.top}px) scale(1.03)`; };
  const borde = () => { if(!d || !d.puesto) return; const v = d.y < 110 ? -8 : d.y > innerHeight - 70 ? 8 : 0; if(v){ scrollBy(0, v); mover(); } if(d) d.cuadro = requestAnimationFrame(borde); };          // cerca del borde, la página avanza sola
  const tomar = () => { if(!d || !d.el.isConnected) return; const r = d.el.getBoundingClientRect(); d.ox = d.x0 - r.left; d.oy = d.y0 - r.top; const alto = r.top; d.puesto = true; caja.classList.add('pc-ord'); d.el.classList.add('pc-mov');
    scrollBy(0, d.el.getBoundingClientRect().top - alto);          // al ocultarse el tramo abierto, el botón sigue bajo el dedo
    if(navigator.vibrate) navigator.vibrate(30); mover(); borde(); };
  const fin = ok => { if(!d) return; const {el, puesto} = d; clearTimeout(d.reloj); cancelAnimationFrame(d.cuadro); d = null; if(!puesto) return;
    caja.classList.remove('pc-ord'); el.classList.remove('pc-mov'); el.style.transform = '';
    if(ok && el.isConnected){ const p = pcP(), orden = [...caja.querySelectorAll('.pc-tr')].map(e => e.dataset.id); p.tramos.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id)); pcGuardar(); }
    pcPintarTramos(); pcRefrescar(); caja.dataset.mov = 1; setTimeout(() => { delete caja.dataset.mov; }, 50); };          // el clic que sigue al soltar no abre el tramo
  caja.addEventListener('pointerdown', e => { const f = e.target.closest('.pc-fila'); if(d || !f || e.button || pcP().tramos.length < 2) return; d = {el:f.parentNode, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, pid:e.pointerId, mouse:e.pointerType === 'mouse'}; d.reloj = setTimeout(tomar, 380); });
  window.addEventListener('pointermove', e => { if(!d || e.pointerId !== d.pid) return; const lejos = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8; if(d.puesto){ d.x = e.clientX; d.y = e.clientY; mover(); } else if(lejos){ if(d.mouse){ clearTimeout(d.reloj); d.x = e.clientX; d.y = e.clientY; tomar(); } else fin(false); } });
  window.addEventListener('pointerup', e => { if(d && e.pointerId === d.pid) fin(true); }); window.addEventListener('pointercancel', e => { if(d && e.pointerId === d.pid) fin(false); });
  caja.addEventListener('touchmove', e => { if(d && d.puesto) e.preventDefault(); }, {passive:false}); caja.addEventListener('contextmenu', e => { if(e.target.closest('.pc-fila') && (d || caja.dataset.mov)) e.preventDefault(); });
  new ResizeObserver(pcUbicar).observe(caja);
}
/* El tramo abierto se despliega justo bajo su fila de botones, sin dejar huecos */
function pcUbicar(){
  const caja = pcEl('pcTramos'), c = caja && caja.querySelector('.pc-cuerpo'); if(!c) return;
  const n = getComputedStyle(caja).gridTemplateColumns.split(' ').length, i = pcP().tramos.findIndex(t => t.id === pcAbierto);
  c.style.order = ((Math.floor(i / n) + 1) * n - 1) * 2 + 1;
}
/* Actualiza resultados sin redibujar los campos (no se pierde el cursor al escribir) */
function pcRefrescar(){
  const p = pcP(), r = pcResolver(p);
  r.tr.forEach(q => { const f = document.querySelector(`.pc-tr[data-id="${q.t.id}"]`); if(!f) return; f.querySelector('.pc-fila span').innerHTML = pcResumenTramo(q); if(pcAbierto === q.t.id){ const d = pcEl('pcDet'); if(d) d.textContent = pcDetalle(q); } });
  const g = pcSVG(r, {ev:pcEV}); pcEVv = g.ev; pcEl('pcEv').textContent = `×${g.ev}`; pcEl('pcEv').setAttribute('aria-label', `Alturas ×${g.ev}, tocar para cambiar`);
  pcEl('pcDibujo').innerHTML = g.svg; pcEl('pcCajaDib').hidden = !g.svg;       // el dibujo aparece con la primera medida
  pcTitulos(r);
  pcEl('pcRes').innerHTML = pcResultados(r) + pcTabla(r);
  pcPintarActivo();
}
function pcFilas(r){
  const f = [];
  if(r.calzada !== null) f.push(['Ancho de calzada', pcFmt(r.calzada, 3) + ' m', 1]);
  if(r.entreSoleras !== null) f.push(['Entre soleras', pcFmt(r.entreSoleras, 3) + ' m', 1]);
  if(r.plataforma !== null) f.push(['Calzada + bermas', pcFmt(r.plataforma, 3) + ' m']);
  if(r.entreDeslindes !== null) f.push(['Entre deslindes (referencial)', pcFmt(r.entreDeslindes, 3) + ' m', 1]);
  f.push(['Ancho total', pcFmt(r.total, 3) + ' m'], ['Desnivel entre extremos', pcSigno(r.desnivel, 3) + ' m']);
  if(r.control) f.push(['Control: suma − medida directa', pcSigno(r.control.dif * 1000, 0) + ' mm', 0, r.control.ok]);
  return f;
}
function pcResultados(r){
  if(!(r.total > 0)) return '';
  return `<div class="results pc-r">${pcFilas(r).map(f => `<div class="result-row"><span class="k">${f[0]}</span><span class="v${f[2] ? ' accent' : ''}">${f[1]}${f[3] === undefined ? '' : f[3] ? ' <span class="pill ok">cierra</span>' : ' <span class="pill bad">revisar</span>'}</span></div>`).join('')}${r.faltan ? `<p class="err-msg">${r.faltan === 1 ? 'Falta medir 1 tramo' : `Faltan medir ${r.faltan} tramos`}: los totales son parciales.</p>` : ''}</div>`;
}
function pcTabla(r){
  if(!(r.total > 0)) return '';
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Tramo</th><th>Ancho</th><th>Desnivel</th><th>Pend. %</th><th>Dist. ac.</th><th>${r.conCota ? 'Cota' : 'Cota rel.'}</th></tr></thead><tbody>${r.tr.map(q => `<tr><td>${q.i + 1}. ${q.T.n}${q.prof ? ` (prof. ${pcFmt(q.prof, 2)})` : ''}</td><td>${q.T.punto ? '' : q.ok ? pcFmt(q.a, 3) : 'falta'}</td><td>${q.T.punto || !q.ok ? '' : pcSigno(q.d, 3)}</td><td>${q.T.escalon || q.T.punto || q.pend === null ? '' : pcSigno(q.pend, 1)}</td><td>${pcFmt(q.x1, 3)}</td><td>${pcFmt(r.z00 + q.z1, 3)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* Lo esencial de cada panel, a la vista aunque esté plegado */
function pcTitulos(r){
  const p = pcP(), n = pcDatos.perfiles.length, c = r.control;
  pcEl('pgPerfilR').textContent = pcTitulo(p) + (n > 1 ? ` (${pcDatos.perfiles.indexOf(p) + 1} de ${n})` : '');
  pcEl('pgOpcR').textContent = p.metodo === 'fijo' ? 'equipo fijo' : 'tramo por tramo';
  pcEl('pgRegR').innerHTML = [c ? `<b class="${c.ok ? 'ok' : 'bad'}">${c.ok ? 'cierra' : 'no cierra'} ${pcSigno(c.dif * 1000, 0)} mm</b>` : 'sin control', p.gps ? 'GPS' : ''].filter(Boolean).join(' · ');
  pcEl('pgResR').innerHTML = r.total > 0 ? `${r.calzada !== null ? 'calzada\u00a0' + pcFmt(r.calzada, 2) + ' · ' : ''}total\u00a0${pcFmt(r.total, 2)}\u00a0m${r.faltan ? ` · <b class="bad">${r.faltan === 1 ? 'falta 1' : 'faltan ' + r.faltan}</b>` : ''}` : 'sin medidas';
}

/* ---------- Datos del perfil ---------- */
function pcCamposPerfil(){
  const p = pcP();
  pcEl('pcSel').innerHTML = pcDatos.perfiles.map((x, i) => `<option value="${x.id}"${x.id === p.id ? ' selected' : ''}>${i + 1}. ${pcEsc(pcTitulo(x))}</option>`).join('');
  document.querySelectorAll('#main [data-p]').forEach(e => { const k = e.dataset.p; if(document.activeElement !== e) e.value = p[k]; });
  document.querySelectorAll('#main .pc-fijo').forEach(e => e.hidden = p.metodo !== 'fijo');
  pcEl('pcGpsTxt').textContent = p.gps ? `${p.gps.lat.toFixed(6)}, ${p.gps.lon.toFixed(6)} (±${Math.round(p.gps.prec)} m)` : 'Sin posición.';
  pcEl('pcLib').hidden = !p.gps; pcTitulos(pcResolver(p));
}
function pcTodo(){ pcCamposPerfil(); pcPintarTramos(); pcRefrescar(); pcPintarFoto(); pcPintarSueltas(true); }
function pcIr(id){ pcDatos.actual = id; pcEV = 'auto'; pcMas = false; pcAbierto = null; pcActivo = null; pcDeshacer = null; pcActivo = pcSiguiente(pcP()); if(pcActivo) pcAbierto = pcActivo.split(':')[1]; pcGuardar(); pcTodo(); }
function pcConfirmar(b, fn){ if(b.dataset.ok){ delete b.dataset.ok; b.textContent = b.dataset.tx; fn(); return; } b.dataset.tx = b.textContent; b.dataset.ok = 1; b.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { if(b.dataset.ok){ delete b.dataset.ok; b.textContent = b.dataset.tx; } }, 3000); }
function pcAgregar(tipo){
  const p = pcP(), i = p.tramos.findIndex(t => t.id === pcAbierto), en = i < 0 ? p.tramos.length : i + 1, t = pcTramo(tipo, p.tramos.slice(0, en));
  p.tramos.splice(en, 0, t); pcAbierto = t.id; pcMas = false; const c = pcCampos(p, t)[0]; pcActivo = c ? 't:' + t.id + ':' + c[0] : pcSiguiente(p); pcGuardar(); pcPintarTramos(); pcRefrescar();
}

/* ---------- Informe PDF, Excel y DXF ---------- */
function pcElegidos(){ const l = pcEl('pcCuales').value === 'todos' ? pcDatos.perfiles : [pcP()]; return l.filter(p => pcResolver(p).total > 0); }
function pcNombreArchivo(l){ return 'perfil_calle' + (l.length === 1 ? '_' + (pcAscii(pcTitulo(l[0])).replace(/[^A-Za-z0-9+]+/g, '_').replace(/^_+|_+$/g, '') || '1') : 's'); }
async function pcInforme(){
  const l = pcElegidos(); if(!l.length){ pcAviso('Mide al menos un tramo antes de exportar.'); return; } pcAviso('');
  const logo = document.querySelector('.brand-logo'), fila = (k, v) => v ? `<tr><td class="k">${k}</td><td class="v">${pcEsc(v)}</td></tr>` : ''; let h = '';
  for(let i = 0; i < l.length; i++){ const p = l[i], r = pcResolver(p), foto = p.foto ? await pcFotoLeer(p.id) : null;
    h += `<section class="pc-hoja"><div class="pr-header"><div class="pr-header-left"><img src="${logo.src}" alt=""><div class="pr-brand">Topo de Bolsillo<small>PERFIL TRANSVERSAL DE CALLE</small></div></div><div class="pr-meta">Fecha de medición: ${p.fecha.split('-').reverse().join('-')}<br>Perfil ${i + 1} de ${l.length}</div></div>
      <h1>${pcEsc(pcTitulo(p))}</h1>${pcSVG(r, {ev:pcEV, ancho:620, tinta:'#0A2240', suave:'#606F83', rojo:'#B23B3B'}).svg}
      <div class="pr-section-label">Resultados</div><div class="pc-dos"><table class="pr-fields">${pcFilas(r).map(f => fila(f[0], f[1] + (f[3] === undefined ? '' : f[3] ? ' (cierra)' : ' (revisar)'))).join('')}${fila('Posición GPS del celular', p.gps ? `${p.gps.lat.toFixed(6)}, ${p.gps.lon.toFixed(6)} (±${Math.round(p.gps.prec)} m)` : '')}${fila('Observaciones', p.obs)}</table>${foto && !p.marcas.length ? `<img class="pc-ft" src="${foto}" alt="">` : ''}</div>
      ${r.faltan ? `<p class="pr-desc">Perfil incompleto: ${r.faltan} tramo(s) sin medir.</p>` : ''}<div class="pr-section-label">Detalle por tramo (m)</div>${pcTabla(r)}${p.sueltas.length ? `<div class="pr-section-label">Medidas sueltas</div><table class="pr-fields">${p.sueltas.map((s, k) => fila(`${k + 1}. ${pcEsc(s.n) || 'Sin nombre'}`, isNaN(pcSueltaVal(s)) ? 'sin medir' : s.v + (s.m.L === null ? '°' : ' m') + (pcSueltaTxt(s) && s.m.L !== null ? ' (' + pcSueltaTxt(s) + ')' : ''))).join('')}</table>` : ''}${foto && p.marcas.length ? `<div class="pc-fig"><div class="pr-section-label">Medidas sobre la foto</div>${await pcFotoInforme(foto, p.marcas)}</div>` : ''}
      <p class="pr-desc" style="margin-top:8px;">Los espesores bajo la superficie son de referencia, no medidos. Medidas referenciales de terreno tomadas con distanciómetro láser. Los deslindes se dibujan donde se observaron: este perfil no los fija ni reemplaza un levantamiento con GNSS o estación total.</p></section>`; }
  let pa = pcEl('printArea'); if(!pa){ pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.className = 'pc-print'; pa.innerHTML = h;
  await Promise.all([...pa.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  document.body.classList.add('vr-printing');
  window.addEventListener('afterprint', () => { pa.className = ''; pa.innerHTML = ''; document.body.classList.remove('vr-printing'); }, {once:true});
  window.print();
}
function pcConXLSX(fn, decir){
  if(window.XLSX){ fn(); return; }
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = fn; s.onerror = () => decir('No se pudo cargar Excel (requiere conexión la primera vez).'); document.head.appendChild(s);
}
function pcExcel(){
  const l = pcElegidos(); if(!l.length){ pcAviso('Mide al menos un tramo antes de exportar.'); return; } pcAviso('Preparando Excel…');
  const armar = () => { const wb = XLSX.utils.book_new(); pcHojas(l).forEach(([n, d], i) => { const ws = XLSX.utils.aoa_to_sheet(d); ws['!cols'] = (i ? [8, 16, 11, 13, 13, 15, 14, 13, 18, 16, 26] : [24, 14, 12, 15, 12, 20, 19, 18, 18, 14, 13, 13, 17, 36]).map(w => ({wch:w})); XLSX.utils.book_append_sheet(wb, ws, n); }); XLSX.writeFile(wb, pcNombreArchivo(l) + '.xlsx'); pcAviso('Excel descargado.'); };
  pcConXLSX(armar, pcAviso);
}
function pcDescargarDXF(){ const l = pcElegidos(); if(!l.length){ pcAviso('Mide al menos un tramo antes de exportar.'); return; } downloadTextFile(pcNombreArchivo(l) + '.dxf', pcDXF(l), 'application/dxf'); pcAviso('DXF descargado: metros, escala real 1:1, una capa por tipo de tramo.'); }

/* ---------- Conexión con el medidor ---------- */
function pcEstadoLaser(e, t){
  const c = e === 'conectado', b = pcEl('pcCon'); if(!b) return;
  delete b.dataset.ok; pcEl('pcConT').textContent = c ? 'Conectado' : e === 'conectando' || e === 'reconectando' ? 'Conectando…' : 'Conectar'; b.classList.toggle('con', c); b.title = c ? 'Desconectar el medidor' : 'Conectar el medidor láser'; pcEl('pcLzCaja').hidden = false; b.disabled = e === 'conectando' || e === 'reconectando';
  pcEl('pcEst').innerHTML = c ? `<span class="pill ok"><span class="dot"></span> ${pcEsc(t)}</span>` : `<span class="hint">${pcEsc(e === 'reconectando' ? 'Reconectando, ' + t : t)}</span>`;
  pcEl('pcVivo').hidden = !c; if(c) pcEstadoLectura('Mide con el botón rojo del equipo: la medida cae en el campo marcado.');
  if(c && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { pcPantalla = w; }).catch(() => {}); else if(pcPantalla && e === 'desconectado'){ pcPantalla.release().catch(() => {}); pcPantalla = null; }
  pcPintarMarcas();
}
function pcNuevoLaser(){ return new LaserBosch({onEstado:pcEstadoLaser, onLectura:pcRecibir, onLog:t => { pcLog.push(new Date().toLocaleTimeString('es-CL') + '  ' + t); if(pcLog.length > 200) pcLog.shift(); const e = pcEl('pcLog'); if(e){ e.textContent = pcLog.join('\n'); e.scrollTop = e.scrollHeight; } }}); }
async function pcConectar(todos){
  if(!LaserBosch.disponible()){ pcVerMedidor(); return; }
  if(pcLaser && pcLaser.conectado){          // desconectar pide un segundo toque: el botón queda siempre a mano
    const b = pcEl('pcCon'), t = pcEl('pcConT'); if(b.dataset.ok){ delete b.dataset.ok; pcLaser.desconectar(); pcEl('pcLzCaja').hidden = true; return; }
    b.dataset.ok = 1; t.textContent = '¿Soltar?'; setTimeout(() => { if(b.dataset.ok){ delete b.dataset.ok; t.textContent = 'Conectado'; } }, 3000); return; }
  if(!pcLaser) pcLaser = pcNuevoLaser();
  try{ await pcLaser.conectar(todos); }
  catch(e){ pcLaser._log('Error: ' + e.name + ' ' + e.message);
    pcEstadoLaser('desconectado', e.name === 'NotFoundError' ? 'No se eligió ningún equipo. Si no aparece: enciéndelo, activa su Bluetooth, cierra MeasureOn y prueba «Buscar todos».' : e.name === 'SecurityError' ? 'Esta página no tiene permiso para usar Bluetooth.' : 'No se pudo conectar: ' + e.message); pcVerMedidor(); }
}
function pcVerMedidor(){ const c = pcEl('pcLzCaja'); c.hidden = false; c.scrollIntoView({block:'center', behavior:'smooth'}); }

function renderPerfilCalle(){
  const bt = LaserBosch.disponible(), p = (k, rot, tipo, ph) => `<div class="field-row"><label for="pc_${k}">${rot}</label><input id="pc_${k}" data-p="${k}" type="${tipo || 'text'}" ${ph ? `placeholder="${ph}"` : ''}></div>`;
  const med = (k, rot, ph) => `<div class="field-row"><label for="pc_${k}">${rot}</label><input id="pc_${k}" data-p="${k}" data-k="p:${k}" type="text" inputmode="decimal" autocomplete="off" ${ph ? `placeholder="${ph}"` : ''}></div>`;
  const body = `<style>
    .pc-chips{display:flex;flex-wrap:wrap;gap:6px}.pc-chips .btn-sm{min-height:36px}.pc-rojo{color:var(--danger)}
    #pcCon{width:auto;gap:5px;padding:0 9px;font:600 12px var(--font-body);color:var(--blueprint);white-space:nowrap}#pcCon.con{color:var(--success);border-color:currentColor}#pcCon:disabled{opacity:.6}@media (max-width:359px){#pcConT{display:none}}
    .pc-gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:6px}.pc-gs{margin:8px 0 0}
    .pc-tr{border:1px solid var(--line);border-radius:var(--radius-sm);overflow:hidden;min-width:0;background:var(--paper)}.pc-tr.ab{border-color:var(--blueprint);background:var(--blueprint-soft)}
    .pc-fila{position:relative;display:flex;flex-direction:column;justify-content:center;gap:1px;width:100%;height:100%;min-height:44px;padding:3px 4px 3px 14px;border:0;background:none;color:var(--ink);font-size:14px;text-align:left;cursor:pointer}
    .pc-fila{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.pc-ord .pc-cuerpo{display:none}.pc-ord .pc-tr{order:0!important}.pc-tr.pc-mov{position:relative;z-index:3;background:var(--paper-raised);border-color:var(--blueprint);box-shadow:0 6px 18px rgba(0,0,0,.25)}
    .pc-fila i{position:absolute;left:0;top:0;bottom:0;width:7px}.pc-fila span{font-family:var(--font-mono);font-size:12.5px;line-height:1.25;color:var(--ink-soft)}.pc-fila b{line-height:1.25}
    .pc-fila .pc-falta{color:var(--accent-text)}.pc-cuerpo{grid-column:1/-1;padding:9px 10px 10px;border:1px solid var(--blueprint);border-radius:var(--radius-sm);background:var(--paper)}.pc-tit{display:block;margin-bottom:6px;font-size:14px}.pc-cuerpo .field-inline2{align-items:end}.pc-cuerpo .field-inline2 .field-row{margin-bottom:10px}
    .pc-in{display:flex;gap:6px}.pc-in input{min-width:0}.pc-sg{flex:none;width:42px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--paper-raised);color:var(--ink);font-size:17px;cursor:pointer}
    #main input.pc-esp{border-color:var(--blueprint);box-shadow:0 0 0 3px var(--blueprint-soft)}
    .pc-lz{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pc-lz .btn-sm{min-height:40px}.pc-val{font-family:var(--font-mono);font-weight:600;font-size:26px;line-height:1.2;margin:10px 0 2px}
    .pc-log{max-height:180px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11px/1.5 var(--font-mono);background:var(--paper-sunken);border-radius:var(--radius-sm);padding:8px;margin:8px 0}
    .pc-dib svg{width:100%;height:auto;display:block}.pc-vacio{padding:22px 0;text-align:center}.pc-cab{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.pc-cab h3{margin:0}.pc-cab .btn-sm{min-height:34px;min-width:46px;font-size:13px}
    .pc-r{margin:12px 0;padding:6px 14px}.pc-arch{position:relative;display:inline-flex;align-items:center;cursor:pointer}.pc-arch input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.pc-arch:focus-within{outline:2px solid var(--blueprint);outline-offset:2px}
    .pc-ft-e{position:relative;max-width:560px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.pc-ft-e img{display:block;width:100%;border-radius:var(--radius-sm)}.pc-ft-e svg{position:absolute;inset:0;width:100%;height:100%}.pc-ft-e.dib{touch-action:none;cursor:crosshair;outline:3px solid var(--blueprint);border-radius:var(--radius-sm)}
    #pcFtA i{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;touch-action:none;cursor:move}#pcFtA i::after{content:'';position:absolute;inset:11px;border-radius:50%;border:3px solid #1565C0;background:rgba(255,255,255,.35);box-shadow:0 0 0 1.5px #fff}
    .pc-lupa{position:absolute;width:110px;height:110px;border-radius:50%;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.5);background-repeat:no-repeat;background-color:#000;box-sizing:content-box;pointer-events:none}.pc-lupa::before,.pc-lupa::after{content:'';position:absolute;background:#D7263D}.pc-lupa::before{left:54px;top:35px;width:2px;height:40px}.pc-lupa::after{top:54px;left:35px;height:2px;width:40px}
    #pcFtMsg{margin:8px 0}.pc-mk .pc-suv{flex:0 0 72px;font-family:var(--font-mono)}.pc-asg{position:relative;display:inline-flex;align-items:center;justify-content:center;font-size:17px}.pc-asg select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}.pc-asg:focus-within{outline:2px solid var(--blueprint);outline-offset:1px}.pc-sud{margin:3px 0 0 26px}.pc-mk{display:flex;align-items:center;gap:6px;margin-top:8px}.pc-mk b{flex:none;width:20px;text-align:center;font-size:13px}.pc-mk input{min-width:0;height:42px;padding:0 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);font:14px var(--font-body);flex:1}.pc-mk input[data-k]{flex:0 0 92px;font-family:var(--font-mono)}.pc-mk .btn-sm{flex:none;min-width:42px;min-height:42px}.pc-diag>summary{cursor:pointer;font-size:12.5px;color:var(--ink-soft);padding:6px 0 0}#pcDet:empty{display:none}#pcDet{margin:0 0 6px}#main .pc-cuerpo>.field-inline2 .field-row{margin-bottom:6px}
    .field-row textarea{padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);font:15px var(--font-body);width:100%}
    #main [hidden]{display:none!important}.pc-esp2{margin-top:12px}#main .tool-view .pc-cuerpo details .field-row{display:flex;flex-direction:column;align-items:stretch;margin-bottom:10px}
    #pcRes table.data-table{font-size:11.5px}#pcRes table.data-table th{font-size:9.5px;letter-spacing:0}#pcRes table.data-table th,#pcRes table.data-table td{padding-left:4px;padding-right:4px}
    @media print{.pc-print .pc-hoja{break-after:page}.pc-print .pc-hoja:last-child{break-after:auto}.pc-print svg{width:100%;height:auto}.pc-print .pc-dos{display:flex;gap:14px;align-items:flex-start}.pc-print .pc-dos table{flex:1}.pc-print .pc-ft{max-width:75mm;max-height:62mm;display:block}.pc-print .pc-ftm{display:block;width:auto!important;height:auto;max-width:100%;max-height:150mm;margin:0 auto}.pc-print .pc-fig{break-inside:avoid;margin-top:8px}.pc-print tr,.pc-print .pc-dos{break-inside:avoid}.pc-print table.data-table{font-size:10.5px}.pc-print table.data-table th,.pc-print table.data-table td{padding:3px 6px;border-bottom:1px solid #E2E4E8;color:#0A2240}.pc-print *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style>
  <details class="field-card pleg" id="pgPerfil"${pcP().calle || pcP().tramos.length ? '' : ' open'}><summary>Perfil<span id="pgPerfilR"></span></summary><div>
    <div class="field-row"><label for="pcSel">Perfil en pantalla</label><select id="pcSel"></select></div>
    <div class="field-inline2">${p('calle', 'Calle o camino')}${p('km', 'Kilometraje o punto', 'text', '0+120')}</div>
    <div class="pc-chips pc-esp2"><button type="button" class="btn-sm" id="pcRep">＋ Siguiente con los mismos tramos</button><button type="button" class="btn-sm" id="pcNvo">＋ Vacío</button><button type="button" class="btn-sm pc-rojo" id="pcBor">Borrar</button></div>
  </div></details>
  <div class="field-card" id="pcLzCaja" hidden><h3>Medidor láser Bosch</h3>
    ${bt ? `<div id="pcEst"></div>
    <div id="pcVivo" hidden><div class="pc-val" id="pcVal">—</div><p class="hint">Siguiente: <b id="pcSig"></b></p><p class="hint" id="pcMsg" aria-live="polite"></p><p class="hint" id="pcBat"></p>
      <div class="pc-chips" style="margin-top:8px;"><button type="button" class="btn-sm" id="pcMed">Medir desde el celular</button><button type="button" class="btn-sm" id="pcUndo" hidden>↶ Deshacer medida</button></div></div>
    <details class="pc-diag"><summary>¿No conecta? Diagnóstico</summary><p class="hint">Cierra MeasureOn: el equipo acepta una sola conexión. Si sigue sin aparecer, búscalo entre todos los Bluetooth y copia el registro.</p><pre class="pc-log" id="pcLog"></pre><div class="pc-chips"><button type="button" class="btn-sm" id="pcTodosBt">Buscar todos</button><button type="button" class="btn-sm" id="pcCopiar">Copiar registro</button></div></details>`
    : `<p class="hint">Este navegador no permite conectar por Bluetooth. En Android usa Chrome. Mientras tanto, digita las medidas: todo lo demás funciona igual.</p>`}
  </div>
  <div class="field-card" id="pcCajaDib"><div class="pc-cab"><h3>Dibujo</h3><button type="button" class="btn-sm" id="pcEv" title="Exageración de las alturas: toca para cambiarla"></button></div><div class="pc-dib" id="pcDibujo"></div></div>
  <div class="field-card"><h3>Tramos, de izquierda a derecha</h3>
    <p class="hint" id="pcOrdH" style="margin:-4px 0 8px;" hidden>Mantén presionado un tramo para cambiarlo de lugar.</p>
    <div id="pcTramos"></div>
    <div class="pleg-grupo pc-gs"><details class="pleg-sub" id="pgAgregar"><summary>＋ Agregar tramo</summary><div><div class="pc-chips" id="pcChips">${Object.keys(PC_TIPOS).map(k => `<button type="button" class="btn-sm" data-add="${k}">${PC_TIPOS[k].n}</button>`).join('')}</div></div></details>
    <details class="pleg-sub" id="pgOpc"><summary>Forma de medir<span id="pgOpcR"></span></summary><div>
    <div class="field-row"><label for="pc_metodo">Cómo vas a medir</label><select id="pc_metodo" data-p="metodo"><option value="tramo">Tramo por tramo</option><option value="fijo">Equipo fijo al inicio, apuntando a cada quiebre</option></select></div>
    <div class="pc-fijo" hidden><div class="field-inline2">${med('hi', 'Altura del equipo (m)')}${med('ht', 'Altura del punto apuntado (m)')}</div><p class="hint" style="margin:8px 0 10px;">Mide distancia y ángulo al final de cada tramo. Soleras y vados se miden aparte, con su ancho y altura directos.</p></div>
    </div></details></div>
  </div>
  <div class="pleg-grupo">
  <details class="field-card pleg" id="pgSu"><summary>Medidas sueltas<span id="pgSuR"></span></summary><div>
    <p class="hint" id="pcSuMsg" style="margin:0 0 8px;" aria-live="polite"></p>
    <div class="pc-chips"><button type="button" class="btn-sm" id="pcSuOn"></button><button type="button" class="btn-sm" id="pcSuMed">Medir con el láser</button><button type="button" class="btn-sm" id="pcSuD">＋ Digitar</button><button type="button" class="btn-sm" id="pcSuX">⬇ Excel de la lista</button></div>
    <div id="pcSuL"></div>
  </div></details>
  <details class="field-card pleg" id="pgFoto"><summary>Foto con medidas<span id="pgFotoR"></span></summary><div>
    <div class="pc-chips" id="pcFtNueva"><label class="btn-sm pc-arch">📷 Tomar foto<input type="file" id="pcCam" accept="image/*" capture="environment"></label><label class="btn-sm pc-arch">Elegir de la galería<input type="file" id="pcGal" accept="image/*"></label></div>
    <div id="pcFoto"></div>
  </div></details>
  <details class="field-card pleg" id="pgReg"><summary>Control y registro<span id="pgRegR"></span></summary><div>
    <div class="field-inline2">${med('control', 'Ancho total medido directo (m)')}${med('tol', 'Diferencia aceptada (m)')}</div>
    <div class="field-inline2">${med('cota0', 'Cota del inicio (m, opcional)')}${p('fecha', 'Fecha', 'date')}</div>
    <div class="field-row"><label>Posición del celular</label><div class="pc-lz"><button type="button" class="btn-sm" id="pcGps">📍 Tomar GPS</button><span class="hint" id="pcGpsTxt"></span><button type="button" class="btn-sm" id="pcLib">Guardar en Libreta</button></div></div>
    <div class="field-row"><label for="pc_obs">Observaciones</label><textarea id="pc_obs" data-p="obs" rows="2"></textarea></div>
  </div></details>
  <details class="field-card pleg" id="pgRes"><summary>Resultados<span id="pgResR"></span></summary><div><div id="pcRes"></div>
    <p class="hint" style="margin:10px 0;">El deslinde queda donde lo observaste: sirve como referencia, no para fijarlo. Para eso usa GNSS o estación total.</p></div></details>
  <details class="field-card pleg" id="pgExp"><summary>Exportar<span>PDF, Excel, DXF</span></summary><div>
    <div class="field-row"><label for="pcCuales">Qué exportar</label><select id="pcCuales"><option value="este">Este perfil</option><option value="todos">Todos los perfiles</option></select></div>
    <div class="pc-chips"><button type="button" class="btn-sm" id="pcPdf">📄 Informe PDF</button><button type="button" class="btn-sm" id="pcXls">⬇ Excel</button><button type="button" class="btn-sm" id="pcDxf">⬇ DXF (CAD)</button></div></div></details>
  </div>
  <p class="proj-msg" id="pcAviso" aria-live="polite"></p>`;
  toolShell('perfilCalle', 'Mide el perfil transversal de una calle o camino: calzada, solera, cuneta, berma, vereda, vado y deslindes. Conecta tu medidor láser Bosch o digita las medidas; el dibujo acotado, las pendientes y las cotas se arman solos.', body);
  const main = pcEl('main'), en = (id, ev, fn) => { const e = pcEl(id); if(e) e.addEventListener(ev, fn); };
  pcEl('btnExportInforme').hidden = true;          // el informe propio (📄 Informe PDF) trae foto y una hoja por perfil

  main.querySelector('.tool-view').addEventListener('input', e => {
    const el = e.target, p = pcP();
    if(el.dataset.p){ if(el.tagName === 'SELECT') return; p[el.dataset.p] = el.value; if(['calle', 'km'].includes(el.dataset.p)){ const o = pcEl('pcSel').selectedOptions[0]; if(o) o.textContent = (pcDatos.perfiles.indexOf(p) + 1) + '. ' + pcTitulo(p); } }
    else if(el.dataset.mn){ const m = p.marcas.find(x => x.id === el.dataset.mn); if(m) m.n = el.value; }
    else if(el.dataset.k){ const a = el.dataset.k.split(':'), t = (a[0] === 'f' ? p.marcas : p.tramos).find(x => x.id === a[1]); if(t) t[a[2]] = el.value; }
    else if(['nota', 'esp'].includes(el.dataset.t)){ const t = p.tramos.find(x => x.id === pcAbierto); if(t) t[el.dataset.t] = el.value; }
    else return;
    pcGuardar(); pcRefrescar();
  });
  main.querySelector('.tool-view').addEventListener('change', e => {
    const el = e.target, p = pcP();
    if(el.id === 'pc_metodo'){ p.metodo = el.value; pcMas = false; pcActivo = null; pcActivo = pcSiguiente(p); pcGuardar(); pcCamposPerfil(); pcPintarTramos(); pcRefrescar(); }
    else if(el.tagName === 'SELECT' && el.dataset.t){ const t = p.tramos.find(x => x.id === pcAbierto); if(!t) return; t[el.dataset.t] = el.value; pcActivo = null; const c = pcCampos(p, t).find(c => c[3] && isNaN(pcNum(t[c[0]]))); pcActivo = c ? 't:' + t.id + ':' + c[0] : pcSiguiente(p); pcGuardar(); pcPintarTramos(); pcRefrescar(); }
  });
  main.querySelector('.tool-view').addEventListener('focusin', e => { if(e.target.dataset.k && !['p:tol', 'p:cota0'].includes(e.target.dataset.k)){ pcActivo = e.target.dataset.k; pcPintarActivo(); } });
  main.querySelector('.tool-view').addEventListener('keydown', e => {          // «Siguiente» del teclado: salta al próximo campo por medir
    if(e.key !== 'Enter' || !e.target.dataset.k || !e.target.dataset.k.startsWith('t:')) return; e.preventDefault();
    const s = pcSiguiente(pcP()); if(!s){ e.target.blur(); return; } pcActivo = s; pcAbierto = s.split(':')[1]; pcPintarTramos(); const n = document.querySelector(`[data-k="${s}"]`); if(n) n.focus();
  });
  pcOrdenar(pcEl('pcTramos'));
  pcEl('pcTramos').addEventListener('click', e => {
    const p = pcP(), b = e.target.closest('button'); if(!b || pcEl('pcTramos').dataset.mov) return;
    if(b.dataset.pl){ p.tramos = pcPlantilla(b.dataset.pl); pcActivo = null; pcActivo = pcSiguiente(p); pcAbierto = pcActivo ? pcActivo.split(':')[1] : null; }
    else if(b.dataset.sg){ const a = b.dataset.sg.split(':'), t = p.tramos.find(x => x.id === a[1]), v = String(t[a[2]]).trim(); t[a[2]] = v.startsWith('-') ? v.slice(1) : '-' + v.replace(/^\+/, ''); pcEl(b.dataset.sg).value = t[a[2]]; pcGuardar(); pcRefrescar(); return; }
    else if(b.classList.contains('pc-fila')){ pcMas = false; const id = b.parentNode.dataset.id, t = p.tramos.find(x => x.id === id); pcAbierto = pcAbierto === id ? null : id; if(pcAbierto){ const c = pcCampos(p, t), v = c.find(x => x[3] && isNaN(pcNum(t[x[0]]))) || c[0]; if(v) pcActivo = 't:' + id + ':' + v[0]; } }
    else if(b.dataset.ac){ const i = p.tramos.findIndex(x => x.id === pcAbierto), t = p.tramos[i], ac = b.dataset.ac; if(!t) return;
      if(ac === 'del'){ p.tramos.splice(i, 1); pcAbierto = null; pcDeshacer = null; }
      else if(ac === 'dup'){ const c = Object.assign({}, t, {id:pcId()}); p.tramos.splice(i + 1, 0, c); pcAbierto = c.id; }
      else if(ac === 'eje'){ const c = Object.assign(pcTramo('calzada'), {modo:t.modo}), n = pcNum(t.a); if(!isNaN(n) && !pcInclinado(p, t)){ t.a = c.a = pcFmt(n / 2, 3); } p.tramos.splice(i + 1, 0, c); }
      else { const j = i + (ac === 'sub' ? -1 : 1); if(j < 0 || j >= p.tramos.length) return; p.tramos.splice(i, 1); p.tramos.splice(j, 0, t); }
      if(!pcActivoInfo()) pcActivo = pcSiguiente(p); }
    else return;
    pcGuardar(); pcPintarTramos(); pcRefrescar();
  });
  pcEl('pcChips').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if(b){ pcAgregar(b.dataset.add); pcEl('pgAgregar').open = false; } });
  pcEl('pcTramos').addEventListener('toggle', e => { if(e.target.id === 'pcMasOp' && !document.querySelector('.tour-capa') && !pcEl('pcTramos').querySelector('.pc-tr.ab i[data-punto]')) pcMas = e.target.open; }, true);
  en('pcSel', 'change', e => pcIr(e.target.value));
  en('pcNvo', 'click', () => { const n = pcPerfil(); n.calle = pcP().calle; pcDatos.perfiles.push(n); pcIr(n.id); pcEl('pgPerfil').open = true; });
  en('pcRep', 'click', () => { const o = pcP(), n = pcPerfil(); ['calle', 'metodo', 'tol'].forEach(k => n[k] = o[k]); n.tramos = o.tramos.map(t => Object.assign(pcTramo(t.tipo), {modo:t.modo, sent:t.sent, forma:t.forma, esp:t.esp})); pcDatos.perfiles.push(n); pcIr(n.id); pcEl('pgPerfil').open = true; pcEl('pc_km').focus(); });
  en('pcBor', 'click', e => pcConfirmar(e.target, () => { const o = pcP(); pcFotos('readwrite', s => s.delete(o.id)).catch(() => {}); pcDatos.perfiles = pcDatos.perfiles.filter(x => x !== o); if(!pcDatos.perfiles.length) pcDatos.perfiles.push(pcPerfil()); pcIr(pcDatos.perfiles[pcDatos.perfiles.length - 1].id); }));
  en('pcEv', 'click', () => { const l = [1, 2, 3, 4, 5, 10]; pcEV = l[(l.indexOf(pcEVv) + 1) % l.length]; pcRefrescar(); });
  en('pcCon', 'click', () => pcConectar(false)); en('pcTodosBt', 'click', () => pcConectar(true));
  en('pcMed', 'click', () => pcLaser.medir().catch(e => pcEstadoLectura('No se pudo pedir la medida: ' + e.message)));
  en('pcUndo', 'click', () => { const d = pcDeshacer; if(!d) return; Object.assign(d.obj, d.antes); pcActivo = d.activo; if(d.activo.startsWith('t:')) pcAbierto = d.activo.split(':')[1]; pcDeshacer = null; pcEstadoLectura('Medida deshecha: vuelve a medir.'); pcGuardar(); pcCamposPerfil(); pcPintarTramos(); pcRefrescar(); pcPintarMarcas(true); });
  en('pcCopiar', 'click', () => { const b = pcEl('pcCopiar'); navigator.clipboard.writeText(navigator.userAgent + '\n' + pcLog.join('\n')).then(() => { b.textContent = 'Copiado ✔'; }, () => { b.textContent = 'No se pudo copiar'; }).then(() => setTimeout(() => { b.textContent = 'Copiar registro'; }, 2000)); });
  en('pcGps', 'click', () => {
    const p = pcP(), txt = pcEl('pcGpsTxt'); let mejor = null, fin = false; txt.textContent = 'Buscando señal…'; pcEl('pcGps').disabled = true;
    const cerrar = m => { if(fin) return; fin = true; w.clear(); clearTimeout(tm); pcEl('pcGps').disabled = false; if(mejor){ p.gps = mejor; pcGuardar(); } if(pcP() === p){ pcCamposPerfil(); if(!mejor) txt.textContent = m; } };
    const w = geoWatchPosition(q => { const c = q.coords; if(!mejor || c.accuracy < mejor.prec) mejor = {lat:c.latitude, lon:c.longitude, prec:c.accuracy}; txt.textContent = `Afinando… ±${Math.round(mejor.prec)} m`; }, e => setTimeout(() => cerrar(e.code === 1 ? 'Permiso de ubicación denegado.' : 'No se obtuvo posición.'), 0), {enableHighAccuracy:true, timeout:20000, maximumAge:0});
    const tm = setTimeout(() => cerrar('No se obtuvo posición.'), 10000);                 // se queda con la mejor lectura de 10 segundos
  });
  en('pcLib', 'click', e => { const p = pcP(), u = latLonToUTM(p.gps.lat, p.gps.lon); agregarPunto(p.km || 'Perfil', +u.este.toFixed(3), +u.norte.toFixed(3), null, 'Perfil de calle ' + p.calle + ' (GPS celular ±' + Math.round(p.gps.prec) + ' m)', {huso:u.zona, hemi:u.hemisferio, datum:'WGS84', sistema:'UTM'}); e.target.textContent = 'Guardado ✔'; setTimeout(() => { e.target.textContent = 'Guardar en Libreta'; }, 2000); });
  pcFotoEventos(); pcSueltasEventos();
  en('pcPdf', 'click', pcInforme); en('pcXls', 'click', pcExcel); en('pcDxf', 'click', pcDescargarDXF);
  if(pcLaser && pcLaser.conectado) pcEstadoLaser('conectado', pcLaser.dev.name || 'Medidor Bosch');
  pcActivo = pcSiguiente(pcP()); pcAbierto = pcActivo ? pcActivo.split(':')[1] : null; pcTodo();
}
/* Pasos del recorrido guiado (los muestra _comun/ayuda.js) */
const RECORRIDO = () => {
  const q = s => document.querySelector('#main ' + s), fila = id => pcEl(id).closest('.field-row'), vacio = !pcP().tramos.length;
  return [
    {el:fila('pc_calle').parentNode, t:'1 · Identifica el perfil', d:'Anota la calle y el kilometraje. Cada punto que mides es un perfil: con «Siguiente con los mismos tramos» repites la estructura más adelante.'},
    {el:pcEl('pcCon'), t:'2 · Conecta el medidor', d:'Enciende el Bosch, activa su Bluetooth, cierra MeasureOn y toca este botón, siempre a la vista arriba. Si no lo tienes a mano, digita las medidas.'},
    {el:q('#pcTramos .pc-chips') && vacio ? q('#pcTramos .pc-chips') : q('.pc-fila'), t:'3 · Arma los tramos', d:vacio ? 'Elige una plantilla parecida a tu calle. Después puedes agregar, quitar o mover tramos.' : 'Van de izquierda a derecha. Toca un tramo para ver sus medidas, cambiar el tipo o quitarlo, y mantenlo presionado para cambiarlo de lugar.'},
    vacio ? {el:pcEl('pcChips'), t:'4 · Mide', d:'Con estos botones agregas tramos sueltos. Al medir con el botón rojo del Bosch, cada medida cae en el campo marcado y pasa al siguiente.'}
          : {el:q('input.pc-esp') || q('.pc-fila'), t:'4 · Mide', d:'La medida del Bosch cae en el campo marcado en azul y pasa sola al siguiente. Toca otro campo si quieres medir ese.'},
    pcEl('pcCajaDib').hidden ? {el:q('#pgRes summary'), t:'5 · Revisa el resultado', d:'Con la primera medida aparece el dibujo acotado, sin botón de calcular. Aquí se despliegan los anchos, pendientes y cotas.'}
      : {el:q('.pc-cab'), t:'5 · Revisa el dibujo', d:'Se actualiza con cada medida, sin botón de calcular. El botón «×» cambia la exageración de las alturas: de ×1 a ×5, y ×10.'},
    {el:fila('pc_control'), t:'6 · Controla el cierre', d:'Mide el ancho total de una vez y anótalo aquí: la app avisa si la suma de los tramos no coincide.'},
    {el:q('#pgFoto summary'), t:'7 · Mide sobre la foto', d:'Toma una foto y dibuja flechas encima: cada medida del Bosch, o digitada, queda escrita en la imagen y sale en el informe.'},
    {el:pcEl('pcPdf').parentNode, t:'8 · Exporta', d:'Descarga el informe PDF, el Excel o el DXF para CAD, de este perfil o de todos.'}
  ];
};
const RENDERERS = { perfilCalle: renderPerfilCalle };
