"use strict";
/* Foto con medidas: flechas dibujadas sobre la foto del perfil, cada una con su valor (láser o digitado).
   Las posiciones se guardan como fracción del ancho y alto (0 a 1): sirven igual en pantalla, en el informe y en la foto descargada. */
let pcFt = null, pcFtDib = false;          // foto en pantalla {id, u, W, H} y modo dibujo
const pcAcotar = v => Math.min(1, Math.max(0, v));
const pcMarcaTxt = m => { const v = pcNum(m.v); return [m.n.trim(), isNaN(v) ? '?' : pcFmt(v, 3) + ' m'].filter(Boolean).join(' '); };

/* Contenido SVG de las flechas para una foto de W × H */
function pcMarcasSVG(marcas, W, H, activa){
  const fs = W * .04, g = W * .006, X = v => +(v * W).toFixed(1), Y = v => +(v * H).toFixed(1);
  return marcas.map((m, i) => {
    const x1 = X(m.x1), y1 = Y(m.y1), x2 = X(m.x2), y2 = Y(m.y2), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, p = Math.min(fs * .75, L * .4);
    const punta = (x, y, s) => `M${(x + s * ux * p - uy * p * .5).toFixed(1)} ${(y + s * uy * p + ux * p * .5).toFixed(1)}L${x} ${y}L${(x + s * ux * p + uy * p * .5).toFixed(1)} ${(y + s * uy * p - ux * p * .5).toFixed(1)}`;
    const d = `M${x1} ${y1}L${x2} ${y2}${punta(x1, y1, 1)}${punta(x2, y2, -1)}`, txt = pcMarcaTxt(m), an = Math.min(W, (txt.length * .56 + 2.6) * fs), al = fs * 1.6;
    let cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    if(Math.abs(ux) * L < an * 1.25 && Math.abs(uy) * L < al * 2.5) cy += (cy > al * 2 ? -1 : 1) * (Math.abs(uy) * L / 2 + al);          // flecha corta: el rótulo va al lado para no taparla
    cx = Math.min(W - an / 2, Math.max(an / 2, cx)); cy = Math.min(H - al / 2, Math.max(al / 2, cy));
    const col = m.id === activa ? '#1565C0' : '#D7263D';
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#fff" stroke-width="${(g * 2.1).toFixed(1)}"/><path d="${d}" stroke="${col}" stroke-width="${g.toFixed(1)}"/></g>`
      + `<rect x="${(cx - an / 2).toFixed(1)}" y="${(cy - al / 2).toFixed(1)}" width="${an.toFixed(1)}" height="${al.toFixed(1)}" rx="${(fs * .35).toFixed(1)}" fill="#fff" stroke="${col}" stroke-width="${(g * .6).toFixed(1)}"/>`
      + `<circle cx="${(cx - an / 2 + fs * .95).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(fs * .6).toFixed(1)}" fill="${col}"/><text x="${(cx - an / 2 + fs * .95).toFixed(1)}" y="${(cy + fs * .28).toFixed(1)}" font-family="Arial, sans-serif" font-size="${(fs * .8).toFixed(1)}" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>`
      + `<text x="${(cx + fs * .75).toFixed(1)}" y="${(cy + fs * .35).toFixed(1)}" font-family="Arial, sans-serif" font-size="${fs.toFixed(1)}" font-weight="700" fill="#0A2240" text-anchor="middle">${pcEsc(txt)}</text>`;
  }).join('');
}
function pcMedidaFoto(u){ return new Promise(ok => { const i = new Image(); i.onload = () => ok({W:i.naturalWidth, H:i.naturalHeight, i}); i.onerror = () => ok(null); i.src = u; }); }
/* Para el informe: foto y flechas en un solo SVG */
async function pcFotoInforme(u, marcas){ const d = await pcMedidaFoto(u); return d ? `<svg class="pc-ftm" viewBox="0 0 ${d.W} ${d.H}" style="aspect-ratio:${d.W}/${d.H}"><image href="${u}" width="${d.W}" height="${d.H}"/>${pcMarcasSVG(marcas, d.W, d.H)}</svg>` : ''; }
async function pcFotoGuardar(){
  const p = pcP(), f = pcFt; if(!f) return;
  const c = document.createElement('canvas'), base = await pcMedidaFoto(f.u); c.width = f.W; c.height = f.H; const x = c.getContext('2d'); x.drawImage(base.i, 0, 0);
  const s = await pcMedidaFoto('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${f.W}" height="${f.H}" viewBox="0 0 ${f.W} ${f.H}">${pcMarcasSVG(p.marcas, f.W, f.H)}</svg>`)); if(s) x.drawImage(s.i, 0, 0);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = pcNombreArchivo([p]).replace('perfil_calle', 'foto_medidas') + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/jpeg', .9);
}

/* ---------- Pantalla ---------- */
async function pcPintarFoto(){
  const p = pcP(), u = p.foto ? await pcFotoLeer(p.id) : null, d = u ? await pcMedidaFoto(u) : null; if(pcP() !== p || !pcEl('pcFoto')) return;
  pcFt = d ? {id:p.id, u, W:d.W, H:d.H} : null; pcFtDib = false; pcEl('pcFtNueva').hidden = !!d;
  pcEl('pcFoto').innerHTML = !d ? '' : `<div class="pc-ft-e" id="pcFtE" style="width:min(100%,${(58 * d.W / d.H).toFixed(1)}vh)"><img src="${u}" alt="Foto del perfil" draggable="false"><svg id="pcFtS" viewBox="0 0 ${d.W} ${d.H}" aria-hidden="true"></svg><div id="pcFtA"></div><div class="pc-lupa" id="pcLupa" hidden></div></div>
    <p class="hint" id="pcFtMsg" aria-live="polite"></p>
    <div class="pc-chips"><button type="button" class="btn-sm" id="pcFtMas">＋ Agregar medida</button><button type="button" class="btn-sm" id="pcFtMed">Medir con el láser</button></div>
    <div id="pcFtL"></div>
    <div class="pc-chips pc-esp2"><button type="button" class="btn-sm" id="pcFtG">⬇ Guardar foto</button><button type="button" class="btn-sm pc-rojo" id="pcFotoX">Quitar foto</button></div>`;
  pcPintarMarcas(true);
}
/* lista = true también redibuja los campos (se pierde el cursor) */
function pcPintarMarcas(lista){
  const p = pcP(), n = p.marcas.length, faltan = p.marcas.filter(m => isNaN(pcNum(m.v))).length;
  pcEl('pgFotoR').innerHTML = !p.foto ? 'sin foto' : !n ? 'sin medidas' : `${n} medida${n > 1 ? 's' : ''}${faltan ? ` · <b class="bad">${faltan === 1 ? 'falta 1' : 'faltan ' + faltan}</b>` : ''}`;
  if(!pcFt || pcFt.id !== p.id || !pcEl('pcFtS')) return;
  const a = pcActivoInfo(), act = a && a.m, con = pcLaser && pcLaser.conectado;
  pcEl('pcFtS').innerHTML = pcMarcasSVG(p.marcas, pcFt.W, pcFt.H, act && act.id);
  pcEl('pcFtE').classList.toggle('dib', pcFtDib); pcEl('pcFtMas').textContent = pcFtDib ? 'Cancelar' : '＋ Agregar medida';
  pcEl('pcFtA').innerHTML = act && !pcFtDib ? [1, 2].map(e => `<i data-pt="${e}" style="left:${act['x' + e] * 100}%;top:${act['y' + e] * 100}%"></i>`).join('') : '';
  pcEl('pcFtMed').hidden = !con || !act || pcFtDib;
  pcEl('pcFtMsg').textContent = pcFtDib ? 'Arrastra el dedo de un extremo al otro de lo que vas a medir.' : act ? `Medida ${p.marcas.indexOf(act) + 1}: ${con ? 'mide con el Bosch' : 'digita el valor o conecta el medidor'}. Los círculos mueven sus extremos.` : n ? 'Toca una flecha para corregirla o medirla de nuevo.' : 'Agrega una medida y dibuja una flecha sobre la foto.';
  pcEl('pcFtG').hidden = !n;
  if(lista) pcEl('pcFtL').innerHTML = p.marcas.map((m, i) => `<div class="pc-mk"><b>${i + 1}</b><input type="text" data-mn="${m.id}" value="${pcEsc(m.n)}" placeholder="Nombre" aria-label="Nombre de la medida ${i + 1}" autocomplete="off"><input type="text" inputmode="decimal" id="f:${m.id}:v" data-k="f:${m.id}:v" value="${pcEsc(m.v)}" placeholder="metros" aria-label="Medida ${i + 1} en metros" autocomplete="off"><button type="button" class="btn-sm pc-rojo" data-mx="${m.id}" aria-label="Quitar medida ${i + 1}">✕</button></div>`).join('');
}
function pcMarcaElegir(m){ pcActivo = m ? 'f:' + m.id + ':v' : 'f:'; pcPintarActivo(); }          // 'f:' = foto sin campo esperando: la próxima medida no cae en un tramo por error
/* Aumento del punto que tapa el dedo */
function pcLupa(x, y){
  const l = pcEl('pcLupa'), e = pcEl('pcFtE'); l.hidden = x === null; if(x === null) return; const w = e.clientWidth, h = e.clientHeight, z = 2.5, r = 55;
  l.style.cssText = `${x < .5 ? 'right' : 'left'}:6px;top:6px;background-image:url("${pcFt.u}");background-size:${w * z}px ${h * z}px;background-position:${r - x * w * z}px ${r - y * h * z}px`;
}
function pcFotoEventos(){
  const caja = pcEl('pcFoto'); let ar = null;          // arrastre en curso: {m, e: extremo, nueva}
  const pos = ev => { const b = pcEl('pcFtE').getBoundingClientRect(); return [pcAcotar((ev.clientX - b.left) / b.width), pcAcotar((ev.clientY - b.top) / b.height)]; };
  const fin = ok => { if(!ar) return; const {m, nueva, antes} = ar, p = pcP(); ar = null; pcLupa(null);
    const b = pcEl('pcFtE'), largo = Math.hypot((m.x2 - m.x1) * b.clientWidth, (m.y2 - m.y1) * b.clientHeight);
    if(!ok || largo < 12){ if(nueva) p.marcas = p.marcas.filter(x => x !== m); else Object.assign(m, antes); pcPintarMarcas(true); if(ok) pcEl('pcFtMsg').textContent = 'Muy corta: arrastra de un extremo al otro.'; return; }
    pcFtDib = false; pcGuardar(); if(nueva) pcPintarMarcas(true); pcMarcaElegir(m); };
  caja.addEventListener('pointerdown', ev => {
    if(ar || !ev.target.closest('#pcFtE')) return; const pt = ev.target.dataset.pt, [x, y] = pos(ev);
    if(pcFtDib){ const m = {id:pcId(), x1:x, y1:y, x2:x, y2:y, n:'', v:''}; pcP().marcas.push(m); ar = {m, e:2, nueva:true}; }
    else if(pt){ const a = pcActivoInfo(); if(!a || !a.m) return; ar = {m:a.m, e:+pt, antes:Object.assign({}, a.m)}; }
    else return;
    ar.pid = ev.pointerId; ev.preventDefault(); pcEl('pcFtE').setPointerCapture(ev.pointerId); pcLupa(x, y);
  });
  caja.addEventListener('pointermove', ev => { if(!ar || ev.pointerId !== ar.pid) return; const [x, y] = pos(ev); ar.m['x' + ar.e] = x; ar.m['y' + ar.e] = y; pcLupa(x, y);
    pcEl('pcFtS').innerHTML = pcMarcasSVG(pcP().marcas, pcFt.W, pcFt.H, ar.m.id); const i = pcEl('pcFtA').querySelector(`[data-pt="${ar.e}"]`); if(i){ i.style.left = x * 100 + '%'; i.style.top = y * 100 + '%'; } });
  caja.addEventListener('pointerup', ev => { if(ar && ev.pointerId === ar.pid) fin(true); }); caja.addEventListener('pointercancel', ev => { if(ar && ev.pointerId === ar.pid) fin(false); });
  caja.addEventListener('click', ev => {
    const p = pcP(), b = ev.target.closest('button');
    if(!b){ if(!ev.target.closest('#pcFtE') || ev.target.dataset.pt || pcFtDib) return;          // toque sobre la foto: elige la flecha más cercana
      const c = pcEl('pcFtE'), [x, y] = pos(ev), W = c.clientWidth, H = c.clientHeight; let mejor = null, dm = 26;
      p.marcas.forEach(m => { const ax = m.x1 * W, ay = m.y1 * H, dx = m.x2 * W - ax, dy = m.y2 * H - ay, t = pcAcotar(((x * W - ax) * dx + (y * H - ay) * dy) / (dx * dx + dy * dy || 1)), d = Math.hypot(ax + t * dx - x * W, ay + t * dy - y * H); if(d < dm){ dm = d; mejor = m; } });
      if(mejor) pcMarcaElegir(mejor); return; }
    if(b.id === 'pcFtMas'){ pcFtDib = !pcFtDib; pcPintarMarcas(); }
    else if(b.id === 'pcFtMed') pcLaser.medir().catch(e => { pcEl('pcFtMsg').textContent = 'No se pudo pedir la medida: ' + e.message; });
    else if(b.id === 'pcFtG') pcFotoGuardar();
    else if(b.dataset.mx){ p.marcas = p.marcas.filter(m => m.id !== b.dataset.mx); if(pcDeshacer && pcDeshacer.obj.id === b.dataset.mx) pcDeshacer = null; pcActivo = 'f:'; pcGuardar(); pcPintarMarcas(true); pcPintarActivo(); }
    else if(b.id === 'pcFotoX'){ const quitar = () => { p.foto = false; p.marcas = []; pcDeshacer = null; pcFotos('readwrite', s => s.delete(p.id)).catch(() => {}); pcActivo = pcSiguiente(p); pcGuardar(); pcPintarFoto(); pcPintarActivo(); }; if(p.marcas.length) pcConfirmar(b, quitar); else quitar(); }
  });
  ['pcCam', 'pcGal'].forEach(id => pcEl(id).addEventListener('change', async e => { const f = e.target.files[0], p = pcP(); e.target.value = ''; if(!f) return;
    try{ const u = await pcFotoAchicar(f); await pcFotos('readwrite', s => s.put(u, p.id)); p.foto = true; p.marcas = []; pcGuardar(); pcPintarFoto(); }catch(x){ pcEl('pcFoto').innerHTML = '<p class="err-msg">No se pudo guardar la foto.</p>'; } }));
  pcEl('pgFoto').addEventListener('toggle', e => { if(!e.target.open && String(pcActivo).startsWith('f:')){ pcFtDib = false; pcActivo = pcSiguiente(pcP()); pcPintarActivo(); } });          // al cerrar, el láser vuelve a los tramos
}
