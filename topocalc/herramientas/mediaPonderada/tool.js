"use strict";
/* Herramienta «Media Ponderada»: valor más probable de una magnitud medida con distinta precisión.
   Base: Wolf & Ghilani, Topografía 14.ª ed., §3.20 · Ghilani & Wolf, Adjustment Computations 4.ª ed., cap. 10. */

const MP_MODOS = {
  sigma: {col:'σ', txt:'σ de cada valor → p = 1/σ²', peso: x => 1/(x*x)},
  long:  {col:'L (km)', txt:'Longitud del itinerario → p = 1/L (nivelación)', peso: x => 1/x},
  rep:   {col:'n.º', txt:'N.º de repeticiones → p = n', peso: x => x},
  peso:  {col:'p', txt:'Peso directo', peso: x => x}
};
const MP_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';

/* Lee líneas «valor ; dato» (acepta coma decimal si el separador es ; o tabulación). */
function mpParse(txt){
  return txt.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
    const p = l.split(/[;\t]+|\s+/).filter(Boolean).map(s=>parseFloat(s.replace(',','.')));
    return {x:p[0], d:p[1]};
  });
}
function calcMediaPonderada(filas, modo){
  const F = filas.map((f,i)=>({i, x:f.x, d:f.d, p:MP_MODOS[modo].peso(f.d)}));
  const sp = F.reduce((s,f)=>s+f.p,0);
  const mu = F.reduce((s,f)=>s+f.p*f.x,0)/sp;
  F.forEach(f=>{ f.v = mu - f.x; f.pv2 = f.p*f.v*f.v; f.pn = f.p/sp; });
  const n = F.length, spv2 = F.reduce((s,f)=>s+f.pv2,0);
  const s0 = n>1 ? Math.sqrt(spv2/(n-1)) : NaN;      // σ de la unidad de peso (a posteriori)
  const smu = s0/Math.sqrt(sp);                         // σ de la media ponderada
  const smuPriori = modo==='sigma' ? 1/Math.sqrt(sp) : NaN;   // con σ conocidas
  return {F, sp, mu, n, spv2, s0, smu, smuPriori, media: F.reduce((s,f)=>s+f.x,0)/n};
}
function svgMediaPonderada(r, dec){
  const W=320, H=40+r.n*16, x0=70, x1=W-20;
  const xs=r.F.map(f=>f.x); let lo=Math.min(...xs), hi=Math.max(...xs);
  if(!(hi>lo)){ lo-=1; hi+=1; } const pad=(hi-lo)*0.1; lo-=pad; hi+=pad;
  const X=v=>x0+(v-lo)/(hi-lo)*(x1-x0), pmax=Math.max(...r.F.map(f=>f.pn));
  let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">`;
  s+=`<line x1="${X(r.mu)}" y1="10" x2="${X(r.mu)}" y2="${H-14}" stroke="var(--accent)" stroke-width="1.4"/>`;
  s+=`<text x="${X(r.mu)}" y="8" text-anchor="middle" fill="var(--accent-text)" font-weight="700">media ponderada ${fmtNum(r.mu,dec)}</text>`;
  s+=`<line x1="${X(r.media)}" y1="14" x2="${X(r.media)}" y2="${H-14}" stroke="var(--ink-soft)" stroke-dasharray="2 2"/>`;
  r.F.forEach((f,k)=>{ const y=24+k*16, rad=2+6*Math.sqrt(f.pn/pmax);
    s+=`<text x="4" y="${y+3}" fill="var(--ink-soft)">n.º ${f.i+1} · ${fmtNumTrim(f.pn*100,1)} %</text><circle cx="${X(f.x)}" cy="${y}" r="${rad}" fill="var(--blueprint)" fill-opacity=".55"/>`; });
  s+=`<text x="${x0}" y="${H-2}" fill="var(--ink-soft)">Círculo = peso relativo · línea punteada = media simple ${fmtNum(r.media,dec)}</text>`;
  return s+'</svg>';
}
function renderMediaPonderada(){
  const ej = '102,523; 2\n102,530; 4\n102,518; 3';
  const body = `<div class="field-card">
    <h3>Valores y su precisión</h3>
    <div class="field-row"><label for="mp_modo">Cómo se pondera</label><select id="mp_modo">
      ${Object.entries(MP_MODOS).map(([k,m])=>`<option value="${k}"${k==='long'?' selected':''}>${m.txt}</option>`).join('')}</select></div>
    <div class="field-row"><label for="mp_datos">Una línea por valor: <b>valor ; dato del peso</b></label>
      <textarea id="mp_datos" rows="6" style="${MP_TA}">${ej}</textarea>
      <span class="hint">Ejemplo cargado: cota de un BM llegando por 3 itinerarios de 2, 4 y 3 km. Use ; entre columnas si escribe coma decimal.</span></div>
    <div class="field-inline2">${fieldRow('Unidad','mp_uni','m',{type:'text'})}${fieldRow('Decimales','mp_dec',4,{step:1})}</div>
    <button class="btn" id="btnMP" type="button">Calcular</button>
    <div id="resMP"></div></div>`;
  toolShell('mediaPonderada','Valor más probable de una magnitud medida varias veces con distinta precisión (distintos itinerarios, equipos o número de repeticiones). Los pesos son inversamente proporcionales a la varianza.', body);
  document.getElementById('btnMP').addEventListener('click', ()=>{
    const box=document.getElementById('resMP'), modo=document.getElementById('mp_modo').value;
    const filas=mpParse(document.getElementById('mp_datos').value);
    const dec=Math.min(Math.max(isNaN(valInt('mp_dec'))?4:valInt('mp_dec'),0),8), uni=document.getElementById('mp_uni').value.trim(), u=uni?' '+uni:'';
    if(filas.length<2 || filas.some(f=>isNaN(f.x)||isNaN(f.d))){ box.innerHTML='<p class="err-msg">Ingresa al menos 2 líneas con «valor ; dato del peso».</p>'; return; }
    if(filas.some(f=>!(f.d>0))){ box.innerHTML='<p class="err-msg">El dato del peso (σ, L, n o p) debe ser mayor que cero.</p>'; return; }
    const r=calcMediaPonderada(filas, modo);
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    const tr=r.F.map(f=>`<tr><td>${f.i+1}</td><td>${fmtNum(f.x,dec)}</td><td>${fmtNumTrim(f.d,4)}</td><td>${fmtNumTrim(f.p,4)}</td><td>${fmtNumTrim(f.pn*100,1)} %</td><td>${fmtNum(f.v,dec+1)}</td><td>${fmtNum(f.pv2,2*dec+1)}</td></tr>`).join('');
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('Media ponderada x̄ = Σpx / Σp', fmtNum(r.mu,dec)+u, 'accent big')}
      ${rr('Media simple (comparación)', fmtNum(r.media,dec)+u)}
      ${rr('Σp', fmtNumTrim(r.sp,4))}
      ${rr('Σpv²', fmtNum(r.spv2,2*dec+1))}
      ${rr('σ₀ de la unidad de peso = √(Σpv²/(n−1))', '± '+fmtNum(r.s0,dec+1))}
      ${rr('σ de la media ponderada = σ₀/√Σp', '± '+fmtNum(r.smu,dec+1)+u, 'accent')}
      ${modo==='sigma'?rr('σ de la media con σ conocidas = 1/√Σ(1/σ²)', '± '+fmtNum(r.smuPriori,dec+1)+u):''}
      <div class="plot-wrap">${svgMediaPonderada(r,dec)}</div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>N.º</th><th>x</th><th>${MP_MODOS[modo].col}</th><th>p</th><th>Peso %</th><th>v = x̄ − x</th><th>pv²</th></tr></thead><tbody>${tr}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Nivelación: p = 1/L porque la varianza crece con la longitud. Ángulos con distinto n.º de repeticiones: p = n. Fuentes: Wolf y Ghilani, <i>Topografía</i> §3.20 · Ghilani y Wolf, <i>Adjustment Computations</i> cap. 10.</p>
    </div>`;
  });
}
const RENDERERS = { mediaPonderada: renderMediaPonderada };
