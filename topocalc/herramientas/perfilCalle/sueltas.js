"use strict";
/* Medidas sueltas: lista con nombre para medir sin orden y asignar después a un tramo.
   Cada una guarda la lectura completa del láser (m): al asignar una medición indirecta pasan ancho y desnivel juntos. Mientras pcActivo es 's:', el láser escribe aquí. */
const pcSueltaTxt = s => { const m = s.m; return !m ? '' : m.v !== null ? `horizontal ${pcFmt(m.h, 3)} m · desnivel ${pcSigno(m.v, 3)} m` : m.L === null ? 'inclinación' : ''; };
const pcSueltaVal = s => { const m = s.m; return !m ? NaN : m.L === null ? m.ang : m.modo === 10 ? Math.abs(m.v) : m.v !== null ? m.h : m.L; };          // el valor principal que muestra el equipo
function pcSueltaNueva(m){
  const s = {id:pcId(), n:'', dest:'', m:m ? {modo:m.modo, L:m.L, ang:m.ang, h:m.h, v:m.v} : null, v:''}; if(m) s.v = pcFmt(pcSueltaVal(s), m.L === null ? 1 : 3).replace('−', '-');
  pcP().sueltas.push(s); pcGuardar(); pcPintarSueltas(true); return s;
}
function pcDestinos(p){          // campos a los que se puede asignar
  const o = []; p.tramos.forEach((t, i) => pcCampos(p, t).forEach(c => o.push({k:'t:' + t.id + ':' + c[0], txt:`${i + 1}. ${PC_TIPOS[t.tipo].n}: ${c[1].replace(/ \(.*\)$/, '').toLowerCase()}`, v:t[c[0]]})));
  o.push({k:'p:control', txt:'Ancho total de control', v:p.control}); return o;
}
function pcPintarSueltas(lista){
  const caja = pcEl('pcSuL'), l = pcP().sueltas, act = pcActivo === 's:', con = pcLaser && pcLaser.conectado; if(!caja) return;
  pcEl('pgSuR').innerHTML = act ? '<b class="ok">recibiendo</b>' : l.length ? `${l.length} medida${l.length > 1 ? 's' : ''}` : 'sin medidas';
  pcEl('pcSuOn').textContent = act ? 'Volver a los tramos' : 'Medir a la lista'; pcEl('pcSuMed').hidden = !act || !con; pcEl('pcSuX').hidden = !l.length;
  if(!pcEl('pcSuMsg').dataset.fijo) pcEl('pcSuMsg').textContent = act ? (con ? 'Mide con el Bosch: cada medida se agrega aquí, sin tocar los tramos.' : 'Conecta el medidor: cada medida se agregará aquí, sin tocar los tramos.') : l.length ? 'Con la flecha → asignas una medida a un tramo.' : 'Mide sin orden, ponle nombre a cada medida y asígnala después a un tramo.';
  if(!lista) return; const d = pcDestinos(pcP()), op = q => q.map(x => `<option value="${x.k}">${pcEsc(x.txt)}${isNaN(pcNum(x.v)) ? '' : ' (' + pcEsc(x.v) + ')'}</option>`).join(''), vac = d.filter(x => isNaN(pcNum(x.v))), lle = d.filter(x => !isNaN(pcNum(x.v)));
  caja.innerHTML = l.map((s, i) => { const x = [pcSueltaTxt(s), s.dest ? '→ ' + s.dest : ''].filter(Boolean).join(' · ');
    return `<div class="pc-mk"><b>${i + 1}</b><input type="text" data-sn="${s.id}" value="${pcEsc(s.n)}" placeholder="Nombre" aria-label="Nombre de la medida suelta ${i + 1}" autocomplete="off"><input type="text" class="pc-suv" inputmode="decimal" data-sv="${s.id}" value="${pcEsc(s.v)}" placeholder="metros" aria-label="Medida suelta ${i + 1}${s.m && s.m.L === null ? ' en grados' : ' en metros'}" autocomplete="off">
      <span class="pc-asg btn-sm">→<select data-sa="${s.id}" aria-label="Asignar la medida ${i + 1} a un tramo"><option value="">Asignar a…</option>${vac.length ? `<optgroup label="Por medir">${op(vac)}</optgroup>` : ''}${lle.length ? `<optgroup label="Reemplazar">${op(lle)}</optgroup>` : ''}</select></span><button type="button" class="btn-sm pc-rojo" data-sx="${s.id}" aria-label="Quitar medida suelta ${i + 1}">✕</button></div>${x ? `<p class="hint pc-sud">${pcEsc(x)}</p>` : ''}`; }).join('');
}
function pcSueltaDecir(t){ const e = pcEl('pcSuMsg'); if(!e) return; e.textContent = t; e.dataset.fijo = 1; clearTimeout(pcSueltaDecir.r); pcSueltaDecir.r = setTimeout(() => { delete e.dataset.fijo; if(e.isConnected) pcPintarSueltas(); }, 5000); }
function pcSueltaRecibir(m, val){ const s = pcSueltaNueva(m); pcDeshacer = null; pcEstadoLectura(`✔ ${val} → lista, medida ${pcP().sueltas.indexOf(s) + 1}.`); if(navigator.vibrate) navigator.vibrate(60); pcPintarActivo(); }
function pcSueltaAsignar(s, k){
  const antes = pcActivo, m = s.m; if(!m){ pcSueltaDecir('Escribe primero el valor de la medida.'); pcPintarSueltas(true); return; }
  pcActivo = k; const txt = pcActivoInfo().txt, r = pcAplicar(Object.assign({tipo:'medida', ref:2}, m), 'Lista', '');
  if(r === true) s.dest = txt; if(antes === 's:') pcActivo = 's:'; else if(r !== true) pcActivo = antes;
  pcGuardar(); pcPintarSueltas(true); pcPintarActivo(); pcSueltaDecir(r === true ? `Asignada a ${txt}.` : r);
}
function pcSueltasExcel(){
  const p = pcP(), d = [[pcTitulo(p)], ['Fecha', p.fecha], []].concat(pcSueltasFilas(p));
  pcConXLSX(() => { const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(d); ws['!cols'] = [6, 26, 12, 9, 15, 13, 34].map(w => ({wch:w})); XLSX.utils.book_append_sheet(wb, ws, 'Medidas'); XLSX.writeFile(wb, pcNombreArchivo([p]).replace('perfil_calle', 'medidas') + '.xlsx'); pcSueltaDecir('Excel descargado.'); }, pcSueltaDecir);
}
function pcSueltasEventos(){
  const tv = document.querySelector('#main .tool-view'), por = id => pcP().sueltas.find(x => x.id === id);
  const salir = () => { pcActivo = pcSiguiente(pcP()); pcPintarActivo(); };
  pcEl('pcSuOn').addEventListener('click', () => { if(pcActivo === 's:') salir(); else { pcActivo = 's:'; pcPintarActivo(); } });
  pcEl('pcSuMed').addEventListener('click', () => pcLaser.medir().catch(e => pcSueltaDecir('No se pudo pedir la medida: ' + e.message)));
  pcEl('pcSuD').addEventListener('click', () => { const s = pcSueltaNueva(null); document.querySelector(`[data-sn="${s.id}"]`).focus(); });
  pcEl('pcSuX').addEventListener('click', pcSueltasExcel);
  pcEl('pgSu').addEventListener('toggle', e => { if(!e.target.open && pcActivo === 's:') salir(); });          // al cerrar, el láser vuelve a los tramos
  tv.addEventListener('input', e => { const el = e.target, s = por(el.dataset.sn || el.dataset.sv); if(!s) return;
    if(el.dataset.sn) s.n = el.value; else { const v = pcNum(el.value), ang = s.m && s.m.L === null; s.v = el.value; s.m = isNaN(v) ? null : {modo:1, L:ang ? null : v, ang:ang ? v : null, h:null, v:null}; s.dest = ''; } pcGuardar(); });
  pcEl('pcSuL').addEventListener('change', e => { const el = e.target; if(el.dataset.sa && el.value) pcSueltaAsignar(por(el.dataset.sa), el.value); else if(el.dataset.sv) pcPintarSueltas(true); });
  pcEl('pcSuL').addEventListener('click', e => { const b = e.target.closest('[data-sx]'); if(!b) return; const p = pcP(); p.sueltas = p.sueltas.filter(s => s.id !== b.dataset.sx); pcGuardar(); pcPintarSueltas(true); });
}
