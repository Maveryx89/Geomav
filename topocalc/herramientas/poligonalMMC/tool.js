"use strict";
/* Herramienta «Poligonal por Mínimos Cuadrados»: ajuste paramétrico no lineal (Gauss-Newton) de una poligonal
   o red 2D con distancias y ángulos, con σ por punto y elipses de error.
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., caps. 14–16 (ej. 16.1), 19 (elipses), 21 (residuos) ·
   Wolf & Ghilani, Topografía 14.ª ed., §16.9–16.10. */

const PM_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';


/* ---- lectura ---- */
function pmCampos(l){ return (l.includes(';') ? l.split(';') : l.split(/\t+|\s+/)).map(s=>s.trim()).filter(s=>s!==''); }
function pmNum(s){ return parseFloat(String(s).replace(',','.')); }
/* ángulo → radianes. cent: gon decimal. sex: grados decimales, o «g m s» / g°m's" */
function pmAng(s, sys){
  s=String(s).trim();
  if(sys==='cent') return pmNum(s)*Math.PI/200;
  const p=s.replace(/[°º'’"”]/g,' ').split(/\s+/).filter(Boolean).map(pmNum);
  if(p.some(isNaN)||!p.length) return NaN;
  const neg=s.trim().startsWith('-'), d=Math.abs(p[0])+(p[1]||0)/60+(p[2]||0)/3600;
  return (neg?-d:d)*Math.PI/180;
}
function pmParsePuntos(txt){ const o={}, err=[];
  txt.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).forEach(l=>{ const c=pmCampos(l), e=pmNum(c[1]), n=pmNum(c[2]); if(c.length<3||isNaN(e)||isNaN(n)) err.push(l); else o[c[0]]={e,n}; });
  return {o,err}; }
/* obs: D;de;a;dist[;σmm] · A;atrás;estación;adelante;ángulo[;σ] */
function pmParseObs(txt, sys){ const obs=[], err=[];
  txt.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).forEach(l=>{ const c=pmCampos(l), t=(c[0]||'').toUpperCase();
    if(t==='D'&&c.length>=4){ const d=pmNum(c[3]); if(isNaN(d)||d<=0) err.push(l); else obs.push({t:'D', i:c[1], j:c[2], val:d, sig: c[4]!==undefined?pmNum(c[4])/1000:NaN}); }
    else if(t==='A'&&c.length>=5){ const a=pmAng(c[4],sys); if(isNaN(a)) err.push(l); else obs.push({t:'A', b:c[1], i:c[2], f:c[3], val:a, sig: c[5]!==undefined?pmNum(c[5]):NaN}); }
    else err.push(l); });
  return {obs,err}; }

function svgPoligonalMMC(res){
  const W=320, H=230, todos=Object.keys(res.C);
  const xs=todos.map(p=>res.C[p].e), ys=todos.map(p=>res.C[p].n);
  const minE=Math.min(...xs), maxE=Math.max(...xs), minN=Math.min(...ys), maxN=Math.max(...ys);
  const sc=Math.min(260/Math.max(maxE-minE,1e-6), 170/Math.max(maxN-minN,1e-6));
  const X=e=>30+(e-minE)*sc+(260-(maxE-minE)*sc)/2, Y=n=>200-(n-minN)*sc-(170-(maxN-minN)*sc)/2;
  const amax=Math.max(...res.puntos.map(p=>p.a*res.k95),1e-9), ex=Math.max(1, 14/(amax*sc));   // exageración de elipses
  let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">`;
  const lineas=new Set();
  res.obs.forEach(o=>{ const par=o.t==='D'?[o.i,o.j]:[o.i,o.f]; const k=[...par].sort().join('|'); if(lineas.has(k)) return; lineas.add(k);
    const a=res.C[par[0]], b=res.C[par[1]]; s+=`<line x1="${X(a.e)}" y1="${Y(a.n)}" x2="${X(b.e)}" y2="${Y(b.n)}" stroke="var(--ink-soft)" stroke-width="0.7"${o.t==='A'&&!res.obs.some(d=>d.t==='D'&&[d.i,d.j].sort().join('|')===k)?' stroke-dasharray="2 2"':''}/>`; });
  res.puntos.forEach(p=>{ const rot=(p.az*180/Math.PI);   // azimut del eje mayor, horario desde el norte
    s+=`<ellipse cx="${X(p.e)}" cy="${Y(p.n)}" rx="${p.b*res.k95*sc*ex}" ry="${p.a*res.k95*sc*ex}" transform="rotate(${rot} ${X(p.e)} ${Y(p.n)})" fill="var(--blueprint)" fill-opacity=".15" stroke="var(--blueprint)" stroke-width="0.9"/>`; });
  todos.forEach(k=>{ const p=res.C[k], x=X(p.e), y=Y(p.n), fijo=!!res.fijos[k];
    s+= fijo?`<path d="M${x} ${y-5} L${x+4.5} ${y+3} L${x-4.5} ${y+3}Z" fill="var(--accent)"/>`:`<circle cx="${x}" cy="${y}" r="2.2" fill="var(--ink)"/>`;
    s+=`<text x="${x+5}" y="${y-5}" font-weight="700" fill="var(--ink)">${k}</text>`; });
  s+=`<text x="6" y="${H-16}" fill="var(--ink-soft)">▲ fijo · ● ajustado · elipses al 95 % exageradas ×${fmtNumTrim(ex,0)}</text>`;
  s+=`<path d="M300 14 v-9 M297 9 l3 -4 l3 4" stroke="var(--ink-soft)" fill="none"/><text x="300" y="24" text-anchor="middle" fill="var(--ink-soft)">N</text>`;
  return s+'</svg>';
}
function renderPoligonalMMC(){
  const cent = angleSystem==='cent';
  const ejF='Q; 1000,00; 800,00\nR; 1000,00; 1000,00\nS; 1223,00; 1186,50\nT; 1400,00; 1186,50';
  const ejO = cent
    ? 'D; R; U; 200,00; 50\nD; U; S; 100,00; 80\nA; Q; R; U; 266,6667; 93\nA; R; U; S; 166,6667; 93\nA; U; S; T; 266,6852; 93'
    : 'D; R; U; 200,00; 50\nD; U; S; 100,00; 80\nA; Q; R; U; 240 00 00; 30\nA; R; U; S; 150 00 00; 30\nA; U; S; T; 240 01 00; 30';
  const uA = cent?'cc':'"';
  const body=`<div class="field-card">
    <h3>Puntos fijos (control)</h3>
    <div class="field-row"><label for="pm_fijos">Una por línea: <b>nombre ; Este ; Norte</b></label>
      <textarea id="pm_fijos" rows="4" style="${PM_TA}">${ejF}</textarea></div>
    <h3>Observaciones</h3>
    <div class="field-row"><label for="pm_obs">Distancia: <b>D ; desde ; hasta ; distancia [; σ mm]</b><br>Ángulo horario: <b>A ; atrás ; estación ; adelante ; ángulo [; σ ${uA}]</b></label>
      <textarea id="pm_obs" rows="8" style="${PM_TA}">${ejO}</textarea>
      <span class="hint">${cent?'Ángulos en gon decimales.':'Ángulos en «g m s» (240 00 00) o en grados decimales.'} Ejemplo: Ghilani, ej. 16.1 (unidades en pies en el libro; resultado U: E 1173,09 · N 1099,99).</span></div>
    <div class="field-inline2">${fieldRow(`σ ángulo por defecto (${uA})`,'pm_sa',cent?15:5)}${fieldRow('σ distancia: a (mm)','pm_sda',2)}</div>
    <div class="field-inline2">${fieldRow('σ distancia: b (ppm)','pm_sdb',2)}<div></div></div>
    <details style="margin:6px 0;"><summary class="hint">Coordenadas aproximadas (solo si el cálculo no las encuentra)</summary>
      <textarea id="pm_aprox" rows="3" style="${PM_TA}" placeholder="nombre ; Este ; Norte"></textarea></details>
    <button class="btn" id="btnPM" type="button">Ajustar</button>
    <div id="resPM"></div></div>`;
  toolShell('poligonalMMC','Ajuste riguroso por mínimos cuadrados de una poligonal (cerrada, encuadrada o abierta con control) o de una red 2D con distancias y ángulos: coordenadas más probables, σ de cada punto, elipses de error al 95 %, residuos estandarizados y prueba χ². Las coordenadas aproximadas se calculan solas por arrastre.', body);
  document.getElementById('btnPM').addEventListener('click',()=>{
    const box=document.getElementById('resPM'), sys=angleSystem;
    const F=pmParsePuntos(document.getElementById('pm_fijos').value), Ap=pmParsePuntos(document.getElementById('pm_aprox').value), O=pmParseObs(document.getElementById('pm_obs').value, sys);
    const errs=[...F.err,...Ap.err,...O.err];
    if(errs.length){ box.innerHTML=`<p class="err-msg">No se entendieron estas líneas: ${errs.map(e=>'«'+e+'»').join(', ')}</p>`; return; }
    if(!Object.keys(F.o).length||!O.obs.length){ box.innerHTML='<p class="err-msg">Faltan puntos fijos u observaciones.</p>'; return; }
    const r=calcPoligonalMMC(F.o, Ap.o, O.obs, {sa:val('pm_sa'), sdA:val('pm_sda')||0, sdB:val('pm_sdb')||0, sys});
    if(r.error){ box.innerHTML=`<p class="err-msg">${r.error}</p>`; return; }
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    const pill=(ok,t)=>`<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${t}</span>`;
    const angTxt=rad=>fmtAngle(rad*180/Math.PI), vAng=rad=> sys==='cent'? fmtNum(rad/r.conv,1)+' cc' : fmtNum(rad*PM_RHO,1)+'"';
    const azTxt=rad=>fmtAngle(rad*180/Math.PI);
    const tp=r.puntos.map(p=>`<tr><td><b>${p.p}</b></td><td>${fmtNum(p.e,3)}</td><td>${fmtNum(p.n,3)}</td><td>${fmtNum(p.se*1000,1)}</td><td>${fmtNum(p.sn*1000,1)}</td><td>${fmtNum(p.a*r.k95*1000,1)} / ${fmtNum(p.b*r.k95*1000,1)}</td><td>${azTxt(p.az)}</td></tr>`).join('');
    const to=r.obs.map(o=>`<tr${o.sosp?' style="color:var(--danger);font-weight:700;"':''}><td>${o.t==='D'?`D ${o.i}–${o.j}`:`∠ ${o.b}-${o.i}-${o.f}`}</td><td>${o.t==='D'?fmtNum(o.val,3):angTxt(o.val)}</td><td>${o.t==='D'?fmtNum(o.v*1000,1)+' mm':vAng(o.v)}</td><td>${isFinite(o.est)?fmtNum(o.est,2):'—'}</td></tr>`).join('');
    const nS=r.obs.filter(o=>o.sosp).length;
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('Incógnitas / observaciones / redundancia r', `${2*r.inc.length} / ${r.obs.length} / ${r.r}`)}
      ${rr('Iteraciones', r.it)}
      ${rr('Desv. estándar de referencia S₀', isFinite(r.S0)?fmtNum(r.S0,2):'— (sin redundancia)', 'accent big')}
      ${r.chi?rr(`Prueba χ² (95 %, r = ${r.r}): ${fmtNum(r.chi.lo,2)} ≤ ${fmtNum(r.chi.x2,2)} ≤ ${fmtNum(r.chi.hi,2)}`, pill(r.chi.ok, r.chi.ok?'Acepta → σ con σ₀ = 1':'Rechaza → σ con S₀')):''}
      ${r.r>0?rr('Observaciones sospechosas (|v/σv| > 3,29)', nS?pill(false,nS):pill(true,'ninguna')):''}
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Punto</th><th>Este</th><th>Norte</th><th>σE mm</th><th>σN mm</th><th>Elipse 95 % a/b mm</th><th>Az. eje a</th></tr></thead><tbody>${tp}</tbody></table></div>
      <div class="plot-wrap">${svgPoligonalMMC(r)}</div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Obs.</th><th>Medido</th><th>v</th><th>v/σv</th></tr></thead><tbody>${to}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Gauss-Newton: X = (JᵀWJ)⁻¹JᵀWK, se itera hasta que las correcciones < 0,001 mm. Pesos 1/σ²: distancia σ = √(a² + (b·ppm·D)²). Elipse: ejes √λ de Qxx del punto × σ₀ × ${fmtNum(r.k95,3)} (95 %). Fuentes: Ghilani y Wolf, <i>Adjustment Computations</i> caps. 15, 16, 19 y 21 · Wolf y Ghilani, <i>Topografía</i> §16.9–16.10.</p>
    </div>`;
    const csv=['punto,este,norte,sigmaE_mm,sigmaN_mm', ...r.puntos.map(p=>`${p.p},${p.e.toFixed(4)},${p.n.toFixed(4)},${(p.se*1000).toFixed(1)},${(p.sn*1000).toFixed(1)}`)];
    if(typeof addCSVButton==='function') addCSVButton(box,'poligonal_mmc.csv',csv.join('\n'));
  });
}
const RENDERERS = { poligonalMMC: renderPoligonalMMC };
