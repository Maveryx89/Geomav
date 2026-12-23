"use strict";
/* Herramienta «Croquis en Planta» (grupo: herramientas). Pantalla y guardado; el cálculo y los archivos están en calculo.js y el láser en _comun/modulo-laser.js. */
const CQ_CLAVE = 'tb_croquisPlanta';
let cqDatos = cqCargar(), cqActivo = null, cqModo = '', cqPrimero = null, cqDes = null, cqVista = null;          // cqModo: '' | 'dibujar' | 'diagonal'
const cqLz = LaserPanel({onMedida:cqRecibir, siguiente:cqSiguienteTxt, deshacer:cqDeshacer});

function cqCargar(){
  try{ const d = JSON.parse(localStorage.getItem(CQ_CLAVE)); if(d && Array.isArray(d.lista) && d.lista.length){ d.lista = d.lista.map(q => Object.assign(cqCroquis(), q)); return d; } }catch(e){}
  const q = cqCroquis(); return {lista:[q], actual:q.id};
}
function cqGuardar(){ try{ localStorage.setItem(CQ_CLAVE, JSON.stringify(cqDatos)); }catch(e){ cqAviso('No se pudo guardar en este equipo: memoria llena. Exporta tus croquis a Excel.'); } }
const cqQ = () => cqDatos.lista.find(q => q.id === cqDatos.actual) || cqDatos.lista[0], cqEl = id => document.getElementById(id);
function cqAviso(t){ const e = cqEl('cqAviso'); if(e) e.textContent = t || ''; }

/* ---------- Medidas: clave 'l:<lado>' o 'd:<id de la diagonal>' ---------- */
function cqCampo(k){ const q = cqQ(), a = String(k).split(':'); return a[0] === 'l' ? q.lados[+a[1]] : a[0] === 'd' ? q.diag.find(d => d.id === a[1]) : null; }
function cqSiguiente(){ const m = cqMedidas(cqQ()), i = m.findIndex(x => x.k === cqActivo), o = m.slice(i + 1).concat(m.slice(0, i + 1)), s = o.find(x => !(x.L > 0)); return s ? s.k : null; }
function cqTxt(k){ const m = cqMedidas(cqQ()).find(x => x.k === k); return m ? `${m.lado ? 'lado' : 'diagonal'} ${m.txt}` : ''; }
function cqSiguienteTxt(){ return cqTxt(cqActivo) || (cqQ().cerrada ? 'figura completa; toca una medida para repetirla' : 'primero dibuja la figura'); }
function cqRecibir(m, val){
  const c = cqActivo && cqCampo(cqActivo); if(!c) return 'Medida recibida, pero no hay un campo esperando. ' + (cqQ().cerrada ? 'Toca un lado o agrega una diagonal, y mide de nuevo.' : 'Dibuja la figura primero.');
  if(m.L === null) return 'Se espera una distancia y llegó un ángulo.';
  const v = m.v !== null ? Math.abs(m.h) : m.L, t = cqTxt(cqActivo); cqDes = {c, antes:c.v, k:cqActivo, id:cqQ().id}; c.v = cqFmt(v, 3);
  cqActivo = cqSiguiente(); cqGuardar(); cqLista(); cqRefrescar(); return `✔ ${val} → ${t}${m.v !== null ? ', distancia horizontal' : ''}.`;
}
function cqDeshacer(){ const d = cqDes; if(!d) return; d.c.v = d.antes; cqActivo = d.k; cqDes = null; cqGuardar(); cqLista(); cqRefrescar(); }

/* ---------- Dibujo a mano ---------- */
function cqCerrar(v){
  const q = cqQ(), n = v.length;
  if(n < 3) return; if(cqSeCruza(v)){ cqEl('cqMsg').textContent = 'Los lados se cruzan. Quita la última esquina y sigue el contorno en orden.'; return; }
  q.v = v; q.cerrada = true; q.lados = v.map(() => ({v:'', n:''})); q.diag = cqDiagonales(v).map(([a, b]) => ({id:cqId(), a, b, v:''})); cqModo = ''; cqDes = null; cqActivo = 'l:0'; cqGuardar(); cqTodo();
}
function cqTocar(ev){
  const q = cqQ(), svg = cqEl('cqDib').querySelector('svg'); if(!svg) return; const b = svg.getBoundingClientRect(), W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height, x = (ev.clientX - b.left) / b.width * W, y = (ev.clientY - b.top) / b.height * H;
  if(!q.cerrada){ if(cqModo !== 'dibujar') return; const v = q.v;
    if(v.length > 2 && Math.hypot(v[0][0] * W - x, H - v[0][1] * W - y) < 24){ cqCerrar(v); return; }
    if(v.length && Math.hypot(v[v.length - 1][0] * W - x, H - v[v.length - 1][1] * W - y) < 12) return;
    v.push([x / W, (H - y) / W]); cqGuardar(); cqRefrescar(); return; }
  if(cqModo === 'diagonal'){ let i = -1, dm = 30; cqVista.s.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - y); if(d < dm){ dm = d; i = k; } }); if(i < 0) return;
    if(cqPrimero === null || cqPrimero === i){ cqPrimero = cqPrimero === i ? null : i; cqRefrescar(); return; }
    const a = Math.min(i, cqPrimero), c = Math.max(i, cqPrimero), n = q.v.length, ya = q.diag.find(d => d.a === a && d.b === c); cqPrimero = null;
    if(c - a === 1 || (a === 0 && c === n - 1)){ cqRefrescar(); cqEl('cqMsg').textContent = 'Esas esquinas ya están unidas por un lado. Elige dos que no sean vecinas.'; return; }
    if(!ya) q.diag.push({id:cqId(), a, b:c, v:''}); cqModo = ''; cqActivo = 'd:' + (ya || q.diag[q.diag.length - 1]).id; cqGuardar(); cqLista(); cqRefrescar(); return; }
  let mejor = null, dm = 22; cqMedidas(q).forEach(m => { const A = cqVista.s[m.a], B = cqVista.s[m.b], dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(A[0] + t * dx - x, A[1] + t * dy - y); if(d < dm){ dm = d; mejor = m.k; } });
  if(mejor){ cqActivo = mejor; cqRefrescar(); }
}
function cqLienzo(q){          // mientras se dibuja: cuadrícula y esquinas marcadas
  const W = 360, H = 300; let g = ''; for(let i = 30; i < W; i += 30) g += `M${i} 0V${H}`; for(let i = 30; i < H; i += 30) g += `M0 ${i}H${W}`; const s = q.v.map(v => [v[0] * W, H - v[1] * W]);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lienzo para marcar las esquinas"><path d="${g}" stroke="var(--line)" stroke-width="1"/>${s.length > 1 ? `<path d="M${s.map(v => v.join(' ')).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>` : ''}${s.length > 2 ? `<path d="M${s[s.length - 1].join(' ')}L${s[0].join(' ')}" stroke="var(--ink-soft)" stroke-width="1.4" stroke-dasharray="5 5"/>` : ''}${s.map((v, i) => `<circle cx="${v[0]}" cy="${v[1]}" r="${i ? 9 : 13}" fill="var(--paper-raised)" stroke="var(--blueprint)" stroke-width="${i ? 1.6 : 2.6}"/><text x="${v[0]}" y="${v[1]}" dy=".36em" text-anchor="middle" font-size="11" font-weight="700" fill="var(--blueprint)">${i + 1}</text>`).join('')}</svg>`;
}

/* ---------- Pantalla ---------- */
function cqLista(){
  const q = cqQ(); cqEl('cqMed').hidden = !q.cerrada; if(!q.cerrada){ cqEl('cqLados').innerHTML = cqEl('cqDiag').innerHTML = ''; return; }
  const m = cqMedidas(q), val = x => `<input type="text" inputmode="decimal" autocomplete="off" data-k="${x.k}" value="${cqEsc(cqCampo(x.k).v)}" placeholder="metros" aria-label="${x.lado ? 'Lado' : 'Diagonal'} ${x.txt} en metros">`;
  cqEl('cqLados').innerHTML = m.filter(x => x.lado).map(x => `<div class="cq-f"><b>${x.txt}</b><input type="text" data-n="${x.a}" value="${cqEsc(x.n)}" placeholder="Colinda con" aria-label="Colinda con, lado ${x.txt}" autocomplete="off">${val(x)}</div>`).join('');
  cqEl('cqDiag').innerHTML = m.filter(x => !x.lado).map(x => `<div class="cq-f"><b>${x.txt}</b><span>Diagonal</span>${val(x)}<button type="button" class="btn-sm cq-rojo" data-x="${x.k.slice(2)}" aria-label="Quitar diagonal ${x.txt}">✕</button></div>`).join('');
}
function cqFilas(r){
  const f = [['Superficie', cqFmt(r.area, 2) + ' m²' + (r.sArea !== null ? ` ± ${cqFmt(r.sArea, 2)}` : ''), 1]]; if(r.area >= 1000) f.push(['Superficie (ha)', cqFmt(r.area / 1e4, 4) + ' ha']); f.push(['Perímetro', cqFmt(r.perimetro, 3) + ' m']);
  if(r.control) f.push([`Control con ${r.control.n} medida${r.control.n > 1 ? 's' : ''} de más`, cqFmt(r.control.max * 1000, 0) + ' mm', 0, r.control.ok]); return f;
}
function cqTablas(r){
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Medida</th><th>Medido</th><th>Ajustado</th><th>Dif. mm</th><th>Colinda con</th></tr></thead><tbody>${r.med.map(m => `<tr><td>${m.txt}</td><td>${m.L > 0 ? cqFmt(m.L, 3) : ''}</td><td>${cqFmt(cqDist(r.p[m.a], r.p[m.b]), 3)}</td><td>${m.L > 0 ? cqFmt(m.e * 1000, 0) : ''}</td><td>${m.lado ? cqEsc(m.n) : 'Diagonal'}</td></tr>`).join('')}</tbody></table></div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>Esquina</th><th>X local</th><th>Y local</th><th>Ángulo interior</th></tr></thead><tbody>${cqLocales(r.p).map((v, i) => `<tr><td>${i + 1}</td><td>${cqFmt(v[0], 3)}</td><td>${cqFmt(v[1], 3)}</td><td>${cqFmt(r.ang[i], 2)}°</td></tr>`).join('')}</tbody></table></div>`;
}
/* Redibuja figura y resultados sin tocar los campos (no se pierde el cursor al escribir) */
function cqRefrescar(){
  const q = cqQ(), r = cqResolver(q), dib = !q.cerrada, n = cqDatos.lista.length, falt = r.med.filter(m => !(m.L > 0)).length, d = cqEl('cqDib');
  cqEl('cqFormas').hidden = !dib || cqModo === 'dibujar' || q.v.length > 0; cqEl('cqTrazo').hidden = !dib || !(cqModo === 'dibujar' || q.v.length); cqEl('cqFig').hidden = dib;
  if(dib && q.v.length) cqModo = 'dibujar';
  d.hidden = dib && cqModo !== 'dibujar'; d.classList.toggle('toca', cqModo !== '');
  if(dib){ d.innerHTML = cqModo === 'dibujar' ? cqLienzo(q) : ''; cqEl('cqCie').disabled = q.v.length < 3; }
  else { cqVista = cqSVG(q, r, {activa:cqActivo, elige:cqPrimero}); d.innerHTML = cqVista.svg; }
  cqEl('cqMsg').textContent = dib ? (cqModo === 'dibujar' ? (q.v.length < 3 ? 'Toca las esquinas en orden, siguiendo el contorno. No importa el tamaño.' : 'Sigue marcando, o toca la esquina 1 para cerrar.') : 'Elige la forma más parecida, o dibuja la tuya marcando las esquinas.')
    : cqModo === 'diagonal' ? (cqPrimero === null ? 'Toca una esquina.' : `Esquina ${cqPrimero + 1}. Toca la otra esquina de la diagonal.`)
    : r.aviso || (r.listo ? 'Figura a escala. Toca un lado para repetir su medida.' : !falt && r.faltan ? `Falta${r.faltan > 1 ? 'n' : ''} ${r.faltan} diagonal${r.faltan > 1 ? 'es' : ''} para fijar la figura: agrégala${r.faltan > 1 ? 's' : ''} abajo.` : `Falta${falt > 1 ? 'n' : ''} ${falt} medida${falt > 1 ? 's' : ''}. El dibujo toma su forma real al completarlas.`);
  cqEl('cqMsg').classList.toggle('err-msg', !dib && !!r.aviso && cqModo === ''); cqEl('cqMas').textContent = cqModo === 'diagonal' ? 'Cancelar' : '＋ Agregar diagonal';
  cqEl('pgCroR').textContent = cqTitulo(q) + (n > 1 ? ` (${cqDatos.lista.indexOf(q) + 1} de ${n})` : '');
  cqEl('pgResR').innerHTML = r.listo ? `${cqFmt(r.area, 2)} m² · perím. ${cqFmt(r.perimetro, 2)} m` : r.aviso ? '<b class="bad">revisar medidas</b>' : 'sin completar';
  cqEl('cqRes').innerHTML = r.listo ? `<div class="results">${cqFilas(r).map(f => `<div class="result-row"><span class="k">${f[0]}</span><span class="v${f[2] ? ' accent' : ''}">${f[1]}${f[3] === undefined ? '' : f[3] ? ' <span class="pill ok">cierra</span>' : ' <span class="pill bad">revisar</span>'}</span></div>`).join('')}</div>${cqTablas(r)}<p class="hint" style="margin-top:10px;">El ± supone un error de ${cqEsc(q.err)} m en cada medida. ${r.control ? '' : 'Mide una diagonal de más para tener control. '}Las coordenadas parten en la esquina 1, con el lado 1–2 sobre el eje X. Medidas referenciales: no fijan deslinde.</p>` : '<p class="hint">Aparecen cuando la figura queda completa.</p>';
  document.querySelectorAll('#cqMed .cq-esp').forEach(e => e.classList.remove('cq-esp')); const a = cqActivo && document.querySelector(`#cqMed [data-k="${cqActivo}"]`); if(a) a.classList.add('cq-esp');
  cqLz.refrescar(!!cqDes && cqDes.id === q.id);
}
function cqTodo(){
  const q = cqQ(); cqEl('cqSel').innerHTML = cqDatos.lista.map((x, i) => `<option value="${x.id}"${x.id === q.id ? ' selected' : ''}>${i + 1}. ${cqEsc(cqTitulo(x))}</option>`).join('');
  document.querySelectorAll('#main [data-p]').forEach(e => { e.value = q[e.dataset.p]; }); cqLista(); cqRefrescar();
}
function cqIr(id){ cqDatos.actual = id; cqModo = ''; cqPrimero = null; cqDes = null; cqActivo = null; cqActivo = cqSiguiente(); cqGuardar(); cqTodo(); }
function cqConfirmar(b, fn){ if(b.dataset.ok){ delete b.dataset.ok; b.textContent = b.dataset.tx; fn(); return; } b.dataset.tx = b.textContent; b.dataset.ok = 1; b.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { if(b.dataset.ok){ delete b.dataset.ok; b.textContent = b.dataset.tx; } }, 3000); }

/* ---------- Informe PDF, Excel y DXF ---------- */
function cqElegidos(){ const l = (cqEl('cqCuales').value === 'todos' ? cqDatos.lista : [cqQ()]).filter(q => cqResolver(q).listo); if(!l.length) cqAviso('Completa las medidas de la figura antes de exportar.'); return l; }
function cqArchivo(l){ return 'croquis' + (l.length === 1 ? '_' + (cqAscii(cqTitulo(l[0])).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || '1') : 's'); }
async function cqInforme(){
  const l = cqElegidos(); if(!l.length) return; cqAviso(''); const logo = document.querySelector('.brand-logo'), fila = (k, v) => v ? `<tr><td class="k">${k}</td><td class="v">${cqEsc(v)}</td></tr>` : '';
  const h = l.map((q, i) => { const r = cqResolver(q); return `<section class="cq-hoja"><div class="pr-header"><div class="pr-header-left"><img src="${logo.src}" alt=""><div class="pr-brand">Topo de Bolsillo<small>CROQUIS EN PLANTA</small></div></div><div class="pr-meta">Fecha de medición: ${q.fecha.split('-').reverse().join('-')}<br>Croquis ${i + 1} de ${l.length}</div></div><h1>${cqEsc(cqTitulo(q))}</h1>${cqSVG(q, r, {ancho:620, alto:430, tinta:'#0A2240', suave:'#606F83', azul:'#2C6B7E', falta:'#B23B3B', papel:'#fff', relleno:'#EEF4F6'}).svg}
    <div class="pr-section-label">Resultados</div><table class="pr-fields">${cqFilas(r).map(f => fila(f[0], f[1] + (f[3] === undefined ? '' : f[3] ? ' (cierra)' : ' (revisar)'))).join('')}${fila('Error supuesto por medida', q.err + ' m')}${fila('Observaciones', q.obs)}</table><div class="pr-section-label">Medidas y esquinas (m)</div><div class="cq-dos">${cqTablas(r)}</div>
    <p class="pr-desc" style="margin-top:8px;">${r.aviso ? cqEsc(r.aviso) + ' ' : ''}Medidas referenciales de terreno. Coordenadas locales: esquina 1 en (0, 0) y lado 1–2 sobre el eje X, sin orientación al norte. Este croquis no fija deslindes ni reemplaza un levantamiento topográfico.</p></section>`; }).join('');
  let pa = cqEl('printArea'); if(!pa){ pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.className = 'cq-print'; pa.innerHTML = h; await Promise.all([...pa.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); document.body.classList.add('vr-printing');
  window.addEventListener('afterprint', () => { pa.className = ''; pa.innerHTML = ''; document.body.classList.remove('vr-printing'); }, {once:true}); window.print();
}
function cqExcel(){
  const l = cqElegidos(); if(!l.length) return; cqAviso('Preparando Excel…');
  const armar = () => { const wb = XLSX.utils.book_new(); cqHojas(l).forEach(([n, d], i) => { const ws = XLSX.utils.aoa_to_sheet(d); ws['!cols'] = (i ? [12, 14, 14, 19, 15, 28] : [26, 12, 16, 9, 16, 14, 28, 36]).map(w => ({wch:w})); XLSX.utils.book_append_sheet(wb, ws, n); }); XLSX.writeFile(wb, cqArchivo(l) + '.xlsx'); cqAviso('Excel descargado.'); };
  if(window.XLSX){ armar(); return; }
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = armar; s.onerror = () => cqAviso('No se pudo cargar Excel (requiere conexión la primera vez).'); document.head.appendChild(s);
}

function renderCroquisPlanta(){
  const body = `<style>
    .cq-ch{display:flex;flex-wrap:wrap;gap:6px}.cq-ch .btn-sm{min-height:40px}.cq-rojo{color:var(--danger)}.cq-ch+.cq-ch,.cq-m{margin-top:10px}
    #cqDib{max-width:560px;margin:0 auto}#cqDib svg{width:100%;height:auto;display:block}#cqDib.toca{outline:2px solid var(--blueprint);border-radius:var(--radius-sm);cursor:crosshair;touch-action:manipulation}#cqMsg{margin:8px 0}#cqMsg.err-msg{color:var(--danger)}
    .cq-f{display:flex;align-items:center;gap:6px;margin-top:6px}.cq-f b{flex:none;width:38px;font-size:13.5px;font-family:var(--font-mono)}.cq-f span{flex:1;font-size:13px;color:var(--ink-soft)}.cq-f input{min-width:0;flex:1;height:42px;padding:0 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);font-size:15px}.cq-f input[data-k]{flex:0 0 104px;font-family:var(--font-mono)}.cq-f .btn-sm{flex:none;min-width:42px;min-height:42px}
    #main input.cq-esp{border-color:var(--blueprint);box-shadow:0 0 0 3px var(--blueprint-soft)}#main [hidden]{display:none!important}
    #cqRes .table-wrap{margin-top:10px}#cqRes table.data-table{font-size:11.5px}#cqRes table.data-table th{font-size:9.5px;letter-spacing:0}#cqRes table.data-table th,#cqRes table.data-table td{padding-left:5px;padding-right:5px}
    .field-row textarea{padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);font:15px var(--font-body);width:100%}
    @media print{.cq-print .cq-hoja{break-after:page}.cq-print .cq-hoja:last-child{break-after:auto}.cq-print svg{width:100%;height:auto;max-height:92mm}.cq-print .cq-dos{display:flex;gap:16px;align-items:flex-start}.cq-print .cq-dos .table-wrap{flex:1}.cq-print tr{break-inside:avoid}.cq-print table.data-table{font-size:10.5px;width:100%}.cq-print table.data-table th,.cq-print table.data-table td{padding:3px 6px;border-bottom:1px solid #E2E4E8;color:#0A2240}.cq-print *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style>
  <details class="field-card pleg" id="pgCro"><summary>Croquis<span id="pgCroR"></span></summary><div>
    <div class="field-row"><label for="cqSel">Croquis en pantalla</label><select id="cqSel"></select></div>
    <div class="field-inline2"><div class="field-row"><label for="cq_nombre">Nombre del croquis</label><input id="cq_nombre" data-p="nombre" type="text" placeholder="ej. Patio norte"></div><div class="field-row"><label for="cq_fecha">Fecha</label><input id="cq_fecha" data-p="fecha" type="date"></div></div>
    <div class="field-row"><label for="cq_err">Error esperado por medida (m)</label><input id="cq_err" data-p="err" type="text" inputmode="decimal"></div>
    <div class="field-row"><label for="cq_obs">Observaciones</label><textarea id="cq_obs" data-p="obs" rows="2"></textarea></div>
    <div class="cq-ch cq-m"><button type="button" class="btn-sm" id="cqNvo">＋ Croquis nuevo</button><button type="button" class="btn-sm" id="cqRed">Dibujar de nuevo</button><button type="button" class="btn-sm cq-rojo" id="cqBor">Borrar</button></div>
  </div></details>
  ${cqLz.html()}
  <div class="field-card"><h3>Figura</h3><div id="cqDib"></div><p class="hint" id="cqMsg" aria-live="polite"></p>
    <div id="cqFormas"><div class="cq-ch">${Object.keys(CQ_FORMAS).map(k => `<button type="button" class="btn-sm" data-f="${k}">${CQ_FORMAS[k].n}</button>`).join('')}<button type="button" class="btn-sm" id="cqDibujar">✏ Dibujar esquinas</button></div></div>
    <div class="cq-ch" id="cqTrazo"><button type="button" class="btn-sm" id="cqCie">✔ Cerrar figura</button><button type="button" class="btn-sm" id="cqQui">↶ Quitar última</button></div>
    <div id="cqFig"><div id="cqMed"><div id="cqLados"></div><div id="cqDiag"></div><div class="cq-ch cq-m"><button type="button" class="btn-sm" id="cqMas">＋ Agregar diagonal</button></div></div></div>
  </div>
  <details class="field-card pleg" id="pgRes"><summary>Resultados<span id="pgResR"></span></summary><div id="cqRes"></div></details>
  <details class="field-card pleg" id="pgExp"><summary>Exportar<span>PDF, Excel, DXF</span></summary><div><div class="field-row"><label for="cqCuales">Qué exportar</label><select id="cqCuales"><option value="este">Este croquis</option><option value="todos">Todos los croquis</option></select></div>
    <div class="cq-ch cq-m"><button type="button" class="btn-sm" id="cqPdf">📄 Informe PDF</button><button type="button" class="btn-sm" id="cqXls">⬇ Excel</button><button type="button" class="btn-sm" id="cqDxf">⬇ DXF (CAD)</button></div></div></details>
  <p class="proj-msg" id="cqAviso" aria-live="polite"></p>`;
  toolShell('croquisPlanta', 'Superficie, perímetro y plano a escala de un terreno, patio o recinto midiendo solo distancias. Dibuja la forma aproximada y mide lados y diagonales con el láser Bosch o con huincha. En pendiente, usa la longitud indirecta del Bosch: entrega la distancia horizontal.', body);
  cqEl('btnExportInforme').hidden = true;          // el informe propio lleva una hoja por croquis
  const en = (id, ev, fn) => cqEl(id).addEventListener(ev, fn), tv = document.querySelector('#main .tool-view'), nuevo = () => { const q = cqCroquis(); cqDatos.lista.push(q); cqIr(q.id); };
  cqLz.iniciar();
  tv.addEventListener('input', e => { const el = e.target, q = cqQ();
    if(el.dataset.p){ q[el.dataset.p] = el.value; if(el.dataset.p === 'nombre') cqEl('cqSel').selectedOptions[0].textContent = (cqDatos.lista.indexOf(q) + 1) + '. ' + cqTitulo(q); }
    else if(el.dataset.k) cqCampo(el.dataset.k).v = el.value; else if(el.dataset.n) q.lados[+el.dataset.n].n = el.value; else return; cqGuardar(); cqRefrescar(); });
  tv.addEventListener('focusin', e => { if(e.target.dataset.k && cqActivo !== e.target.dataset.k){ cqActivo = e.target.dataset.k; cqRefrescar(); } });
  tv.addEventListener('keydown', e => { if(e.key !== 'Enter' || !e.target.dataset.k) return; e.preventDefault(); const s = cqSiguiente(); if(!s){ e.target.blur(); return; } document.querySelector(`#cqMed [data-k="${s}"]`).focus(); });
  en('cqDib', 'click', cqTocar);
  en('cqFormas', 'click', e => { const b = e.target.closest('button'); if(!b) return; if(b.dataset.f) cqCerrar(CQ_FORMAS[b.dataset.f].v.map(v => v.slice())); else { cqModo = 'dibujar'; cqRefrescar(); } });
  en('cqCie', 'click', () => cqCerrar(cqQ().v)); en('cqQui', 'click', () => { const q = cqQ(); if(q.v.length) q.v.pop(); if(!q.v.length) cqModo = ''; cqGuardar(); cqRefrescar(); });
  en('cqMas', 'click', () => { cqModo = cqModo === 'diagonal' ? '' : 'diagonal'; cqPrimero = null; cqRefrescar(); });
  en('cqDiag', 'click', e => { const b = e.target.closest('[data-x]'); if(!b) return; const q = cqQ(); q.diag = q.diag.filter(d => d.id !== b.dataset.x); if(cqDes && cqDes.k === 'd:' + b.dataset.x) cqDes = null; if(cqActivo === 'd:' + b.dataset.x) cqActivo = cqSiguiente(); cqGuardar(); cqLista(); cqRefrescar(); });
  en('cqSel', 'change', e => cqIr(e.target.value)); en('cqNvo', 'click', nuevo);
  en('cqRed', 'click', e => { const f = () => { Object.assign(cqQ(), {cerrada:false, v:[], lados:[], diag:[]}); cqIr(cqQ().id); }; if(cqMedidas(cqQ()).some(m => m.L > 0)) cqConfirmar(e.target, f); else f(); });
  en('cqBor', 'click', e => cqConfirmar(e.target, () => { cqDatos.lista = cqDatos.lista.filter(x => x !== cqQ()); if(cqDatos.lista.length) cqIr(cqDatos.lista[cqDatos.lista.length - 1].id); else nuevo(); }));
  en('cqPdf', 'click', cqInforme); en('cqXls', 'click', cqExcel); en('cqDxf', 'click', () => { const l = cqElegidos(); if(!l.length) return; downloadTextFile(cqArchivo(l) + '.dxf', cqDXF(l), 'application/dxf'); cqAviso('DXF descargado: metros, escala real 1:1, lados como polilínea cerrada.'); });
  cqActivo = cqSiguiente(); cqTodo();
}
/* Pasos del recorrido guiado (los muestra _comun/ayuda.js) */
const RECORRIDO = () => { const q = cqQ().cerrada, f = s => document.querySelector('#main ' + s); return [
  {el:cqEl('lzCon'), t:'1 · Conecta el medidor', d:'Enciende el Bosch, activa su Bluetooth, cierra MeasureOn y toca este botón. Si no lo tienes a mano, digita las medidas.'},
  q ? {el:cqEl('cqDib'), t:'2 · Tu figura', d:'Toca un lado o una diagonal para medirlo. Al completar las medidas, el dibujo toma su forma real.'}
    : {el:cqEl('cqFormas').hidden ? cqEl('cqDib') : cqEl('cqFormas'), t:'2 · Dibuja la forma', d:'Elige la más parecida o marca las esquinas en orden con «Dibujar esquinas». No importa el tamaño: lo dan las medidas.'},
  q ? {el:f('#cqMed input.cq-esp') || f('#cqLados'), t:'3 · Mide', d:'Cada medida del Bosch cae en el campo marcado y pasa sola al siguiente: primero los lados, después las diagonales.'} : null,
  q ? {el:cqEl('cqMas'), t:'4 · Controla', d:'Agrega una diagonal de más tocando dos esquinas: la app avisa si alguna medida no cuadra.'} : null,
  {el:f('#pgRes summary'), t:(q ? 5 : 3) + ' · Revisa el resultado', d:'Superficie con su ±, perímetro, ángulos y coordenadas locales de cada esquina.'},
  {el:f('#pgExp summary'), t:(q ? 6 : 4) + ' · Exporta', d:'Informe PDF, Excel o DXF a escala real para CAD.'}
].filter(Boolean); };
const RENDERERS = { croquisPlanta: renderCroquisPlanta };
