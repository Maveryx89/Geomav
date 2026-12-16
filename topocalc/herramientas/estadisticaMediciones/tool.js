"use strict";
/* Herramienta «Estadística de Mediciones»: mediciones repetidas de una misma magnitud.
   Base: Wolf & Ghilani, Topografía 14.ª ed., §3.10–3.17 · Ghilani & Wolf, Adjustment Computations 4.ª ed., caps. 2–3. */

const EM_CRIT = {
  s3:  {k:3,      txt:'3σ (99,7 %)'},
  e95: {k:1.9599, txt:'E95 = 1,9599σ'},
  e90: {k:1.6449, txt:'E90 = 1,6449σ'},
  no:  {k:Infinity, txt:'Sin rechazo'}
};

/* Lee la lista: separa por salto de línea, punto y coma, tabulación o espacio; acepta coma decimal. */
function emParse(txt){
  return String(txt).split(/[\n;\t ]+/).map(s => s.trim()).filter(Boolean)
    .map(s => parseFloat(s.replace(',', '.')));
}

/* Una pasada: VMP, residuos, σ. conv = 'mx' (v = μ − x, Ghilani/curso) o 'xm' (v = x − μ, Wolf). */
function emPasada(xs, conv){
  const n = xs.length;
  const mu = xs.reduce((a,b)=>a+b,0)/n;
  const v = xs.map(x => conv === 'xm' ? x - mu : mu - x);
  const sv2 = v.reduce((a,b)=>a+b*b,0);
  const s = n > 1 ? Math.sqrt(sv2/(n-1)) : NaN;
  return {n, mu, v, sv2, s, sm: s/Math.sqrt(n)};
}

/* Itera: cada observación se contrasta con el VMP y la σ calculados SIN ella (residuo "externo").
   Con la σ que incluye al dato sospechoso, |v| nunca supera (n−1)/√n·σ, así que un 3σ "interno" no rechaza nada con n ≤ 10.
   Si alguna supera k·σ, se elimina la peor y se recalcula (Ghilani y Wolf, 2006). */
function calcEstadisticaMediciones(xs, crit, conv){
  const k = EM_CRIT[crit].k;
  const activos = xs.map((x,i)=>({x, i}));
  const rechazados = [];
  let r;
  for(let iter=0; iter<xs.length; iter++){
    if(activos.length < 4 || !isFinite(k)) break;
    let peor = -1, maxRat = 1, info = null;
    activos.forEach((a,j) => {
      const otros = emPasada(activos.filter((_,q)=>q!==j).map(b=>b.x), conv);
      const d = Math.abs(a.x - otros.mu), lim = k*otros.s, rat = lim > 0 ? d/lim : 0;
      if(rat > maxRat){ maxRat = rat; peor = j; info = {v: conv==='xm' ? a.x-otros.mu : otros.mu-a.x, lim}; }
    });
    if(peor < 0) break;
    rechazados.push({...activos[peor], ...info, iter: iter+1});
    activos.splice(peor, 1);
  }
  r = emPasada(activos.map(a=>a.x), conv);
  const filas = xs.map((x,i) => {
    const pos = activos.findIndex(a => a.i === i);
    const rech = rechazados.find(q => q.i === i);
    return {i, x, v: pos >= 0 ? r.v[pos] : (conv === 'xm' ? x - r.mu : r.mu - x), ok: pos >= 0, rech};
  });
  return {...r, filas, rechazados, gl: r.n - 1,
    e50: 0.6745*r.s, e90: 1.6449*r.s, e95: 1.9599*r.s,
    e50m: 0.6745*r.sm, e95m: 1.9599*r.sm, sumV: (x => Math.abs(x) < 1e-12 ? 0 : x)(r.v.reduce((a,b)=>a+b,0))};
}

/* Diagrama: cada medición como punto sobre su valor, con bandas ±σ y ±kσ alrededor del VMP. */
function svgEstadistica(r, k, dec, uni){
  const W=320, H=150, x0=18, x1=W-18, yAx=104;
  const xs = r.filas.map(f=>f.x);
  const lim = isFinite(k) ? k*r.s : 3*r.s;
  let lo = Math.min(...xs, r.mu - lim), hi = Math.max(...xs, r.mu + lim);
  if(!(hi > lo)){ lo -= 1; hi += 1; }
  const pad = (hi-lo)*0.06; lo -= pad; hi += pad;
  const X = v => x0 + (v-lo)/(hi-lo)*(x1-x0);
  const f = v => fmtNum(v, dec);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">`;
  if(isFinite(k)) s += `<rect x="${X(r.mu-lim)}" y="22" width="${X(r.mu+lim)-X(r.mu-lim)}" height="${yAx-22}" fill="var(--success-soft)"/>`;
  s += `<rect x="${X(r.mu-r.s)}" y="22" width="${X(r.mu+r.s)-X(r.mu-r.s)}" height="${yAx-22}" fill="var(--blueprint)" fill-opacity=".12"/>`;
  s += `<line x1="${x0}" y1="${yAx}" x2="${x1}" y2="${yAx}" stroke="var(--ink-soft)" stroke-width="0.8"/>`;
  s += `<line x1="${X(r.mu)}" y1="16" x2="${X(r.mu)}" y2="${yAx+4}" stroke="var(--accent)" stroke-width="1.4"/>`;
  s += `<text x="${X(r.mu)}" y="12" text-anchor="middle" fill="var(--accent-text)" font-weight="700">VMP ${f(r.mu)} ${uni}</text>`;
  // puntos apilados si caen en la misma columna
  const pila = {};
  r.filas.forEach(fl => {
    const cx = X(fl.x), col = Math.round(cx/5);
    pila[col] = (pila[col]||0) + 1;
    const cy = yAx - 6 - (pila[col]-1)*7;
    s += fl.ok
      ? `<circle cx="${cx}" cy="${cy}" r="3" fill="var(--blueprint)"/>`
      : `<g stroke="var(--danger)" stroke-width="1.6"><line x1="${cx-3}" y1="${cy-3}" x2="${cx+3}" y2="${cy+3}"/><line x1="${cx-3}" y1="${cy+3}" x2="${cx+3}" y2="${cy-3}"/></g>`;
  });
  const t = (v,lbl,c) => `<line x1="${X(v)}" y1="${yAx}" x2="${X(v)}" y2="${yAx+4}" stroke="${c}"/><text x="${X(v)}" y="${yAx+13}" text-anchor="middle" fill="${c}">${lbl}</text>`;
  s += t(r.mu-r.s,'−σ','var(--blueprint)') + t(r.mu+r.s,'+σ','var(--blueprint)');
  if(isFinite(k)) s += t(r.mu-lim,`−${fmtNumTrim(k,2)}σ`,'var(--success)') + t(r.mu+lim,`+${fmtNumTrim(k,2)}σ`,'var(--success)');
  s += `<text x="${x0}" y="${H-12}" fill="var(--ink-soft)">● aceptada   ✕ rechazada   banda azul ±σ (68 %)${isFinite(k)?'   banda verde = límite de rechazo':''}</text>`;
  s += `<text x="${x0}" y="${H-2}" fill="var(--ink-soft)">${f(lo)}</text><text x="${x1}" y="${H-2}" text-anchor="end" fill="var(--ink-soft)">${f(hi)}</text>`;
  return s + '</svg>';
}

function renderEstadisticaMediciones(){
  const ejemplo = '213,285\n213,270\n213,350\n213,280\n213,265\n213,290';
  const body = `<div class="field-card">
    <h3>Mediciones</h3>
    <div class="field-row"><label for="em_datos">Valores medidos (uno por línea, o separados por espacio o ;)</label>
      <textarea id="em_datos" rows="7" style="padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;">${ejemplo}</textarea>
      <span class="hint">Acepta coma o punto decimal. Las mediciones deben venir sin equivocaciones groseras y con los errores sistemáticos ya corregidos.</span></div>
    <div class="field-inline2">
      ${fieldRow('Unidad','em_uni','m',{type:'text'})}
      ${fieldRow('Decimales','em_dec',4,{step:1})}
    </div>
    <div class="field-row"><label for="em_crit">Criterio de rechazo</label>
      <select id="em_crit">
        <option value="s3" selected>3σ — 99,7 % (Wolf §3.16)</option>
        <option value="e95">E95 = 1,9599σ</option>
        <option value="e90">E90 = 1,6449σ</option>
        <option value="no">Sin rechazo</option>
      </select></div>
    <div class="field-row"><label for="em_conv">Convención del residuo</label>
      <select id="em_conv">
        <option value="mx" selected>v = VMP − x (Ghilani y Wolf 2006 · material Iplacex)</option>
        <option value="xm">v = x − VMP (Wolf, Topografía)</option>
      </select></div>
    <button class="btn" id="btnEM" type="button">Calcular</button>
    <div id="resEM"></div>
  </div>`;
  toolShell('estadisticaMediciones','Valor más probable, residuos, desviación estándar, errores probables (50, 90 y 95 %) y rechazo iterativo de observaciones de una magnitud medida varias veces con el mismo equipo y método.', body);
  document.getElementById('btnEM').addEventListener('click', ()=>{
    const box = document.getElementById('resEM');
    const xs = emParse(document.getElementById('em_datos').value);
    const dec = Math.min(Math.max(isNaN(valInt('em_dec')) ? 4 : valInt('em_dec'), 0), 8);
    const uni = document.getElementById('em_uni').value.trim();
    const crit = document.getElementById('em_crit').value, conv = document.getElementById('em_conv').value;
    if(xs.some(isNaN)){ box.innerHTML = `<p class="err-msg">Hay un valor que no es número. Revisa la lista.</p>`; return; }
    if(xs.length < 3){ box.innerHTML = `<p class="err-msg">Ingresa al menos 3 mediciones.</p>`; return; }
    const r = calcEstadisticaMediciones(xs, crit, conv);
    const u = uni ? ' '+uni : '', f = v => fmtNum(v, dec) + u, f2 = v => fmtNum(v, dec+1) + u;
    const rr = (k,v,cls) => `<div class="result-row"><span class="k">${k}</span><span class="v${cls?' '+cls:''}">${v}</span></div>`;
    const filas = r.filas.map(fl => `<tr${fl.ok?'':' style="color:var(--danger);text-decoration:line-through;"'}>
        <td>${fl.i+1}</td><td>${fmtNum(fl.x,dec)}</td><td>${fmtNum(fl.v,dec+1)}</td><td>${fl.ok?fmtNum(fl.v*fl.v,2*dec+1):'—'}</td>
        <td>${fl.ok?'✓':'✕ (paso '+fl.rech.iter+')'}</td></tr>`).join('');
    const rech = r.rechazados.length
      ? `<p class="hint" style="margin-top:8px;">Rechazadas: ${r.rechazados.map(q=>`n.º ${q.i+1} (${fmtNum(q.x,dec)}; dista ${fmtNum(Math.abs(q.v),dec+1)} del VMP de las demás, límite ${fmtNum(q.lim,dec+1)})`).join(' · ')}. Cada sospechosa se compara con el VMP y la σ de las demás; el cálculo se repitió sin ellas.</p>`
      : `<p class="hint" style="margin-top:8px;">Ninguna observación supera el criterio ${EM_CRIT[crit].txt}.</p>`;
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      ${rr('Valor más probable (VMP)', f(r.mu), 'accent big')}
      ${rr('Observaciones usadas / grados de libertad', `${r.n} / ${r.gl}`)}
      ${rr('Σv (chequeo ≈ 0)', fmtNum(r.sumV, dec+2))}
      ${rr('Σv²', fmtNum(r.sv2, 2*dec+1))}
      ${rr('Desviación estándar σ = √(Σv²/(n−1))', '± '+f2(r.s))}
      ${rr('Error probable E50 = 0,6745σ', '± '+f2(r.e50))}
      ${rr('Error 90 % E90 = 1,6449σ', '± '+f2(r.e90))}
      ${rr('Error 95 % E95 = 1,9599σ', '± '+f2(r.e95))}
      ${rr('σ de la media = σ/√n', '± '+f2(r.sm))}
      ${rr('E50 / E95 de la media', '± '+f2(r.e50m)+' / ± '+f2(r.e95m))}
      ${rr('Resultado', `${f(r.mu)} ± ${fmtNum(r.sm,dec+1)}`, 'accent')}
      <div class="plot-wrap">${svgEstadistica(r, EM_CRIT[crit].k, dec, uni)}</div>
      ${rech}
      <div class="table-wrap" style="margin-top:8px;"><table class="data-table">
        <thead><tr><th>N.º</th><th>x</th><th>v</th><th>v²</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Fuentes: Wolf y Ghilani, <i>Topografía</i> 14.ª ed., §3.10–3.17 · Ghilani y Wolf, <i>Adjustment Computations</i> 4.ª ed., caps. 2–3.</p>
    </div>`;
  });
}

const RENDERERS = { estadisticaMediciones: renderEstadisticaMediciones };
