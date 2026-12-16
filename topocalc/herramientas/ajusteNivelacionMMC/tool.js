"use strict";
/* Herramienta «Ajuste de Red de Nivelación (MMC)»: ajuste paramétrico por mínimos cuadrados de desniveles.
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., cap. 12 (ej. 12.1), cap. 21 (residuos estandarizados) ·
   Wolf & Ghilani, Topografía 14.ª ed., §16.6. */

const AN_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';

/* ---- álgebra matricial mínima ---- */
function anT(A){ return A[0].map((_,j)=>A.map(r=>r[j])); }
function anMul(A,B){ return A.map(r=>B[0].map((_,j)=>r.reduce((s,a,k)=>s+a*B[k][j],0))); }
function anInv(M){
  const n=M.length, A=M.map((r,i)=>[...r, ...M.map((_,j)=>i===j?1:0)]);
  for(let c=0;c<n;c++){
    let p=c; for(let r=c+1;r<n;r++) if(Math.abs(A[r][c])>Math.abs(A[p][c])) p=r;
    if(Math.abs(A[p][c])<1e-12*Math.max(1,Math.abs(A[c][c]))) return null;
    [A[c],A[p]]=[A[p],A[c]]; const d=A[c][c];
    for(let j=0;j<2*n;j++) A[c][j]/=d;
    for(let r=0;r<n;r++) if(r!==c){ const f=A[r][c]; if(f) for(let j=0;j<2*n;j++) A[r][j]-=f*A[c][j]; }
  }
  return A.map(r=>r.slice(n));
}
/* χ²: función gamma incompleta regularizada P(a,x) y cuantil por bisección (Numerical Recipes 6.2) */
function anLnGamma(z){ const g=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];
  let x=z, y=z, t=x+5.5; t-=(x+0.5)*Math.log(t); let ser=1.000000000190015; for(const c of g) ser+=c/++y; return -t+Math.log(2.5066282746310005*ser/x); }
function anGammaP(a,x){
  if(x<=0) return 0;
  if(x<a+1){ let ap=a, sum=1/a, del=sum; for(let n=0;n<500;n++){ ap++; del*=x/ap; sum+=del; if(Math.abs(del)<Math.abs(sum)*1e-14) break; } return sum*Math.exp(-x+a*Math.log(x)-anLnGamma(a)); }
  let b=x+1-a, c=1e300, d=1/b, h=d; for(let i=1;i<500;i++){ const an=-i*(i-a); b+=2; d=an*d+b; if(Math.abs(d)<1e-300) d=1e-300; c=b+an/c; if(Math.abs(c)<1e-300) c=1e-300; d=1/d; const del=d*c; h*=del; if(Math.abs(del-1)<1e-14) break; }
  return 1-Math.exp(-x+a*Math.log(x)-anLnGamma(a))*h;
}
function anChi2(p, r){ let lo=0, hi=Math.max(10, r*10); for(let i=0;i<200;i++){ const m=(lo+hi)/2; if(anGammaP(r/2,m/2)<p) lo=m; else hi=m; } return (lo+hi)/2; }

function anParse(txt, nCols){
  return txt.split('\n').map(l=>l.trim()).filter(l=>l && !l.startsWith('#')).map(l=>{
    const p=l.split(/[;\t]+|\s+/).filter(Boolean);
    return p.slice(0,nCols).map((s,i)=>i===0||(nCols===4&&i===1)?s:parseFloat(s.replace(',','.')));
  });
}
/* fijos: {nombre: cota}; tramos: [{de,a,dh,dato}]; modo 'L' (km) o 'S' (σ en mm); sk = σ por km (mm/√km) */
function calcAjusteNivelacion(fijos, tramos, modo, sk){
  const inc=[]; tramos.forEach(t=>[t.de,t.a].forEach(p=>{ if(!(p in fijos) && !inc.includes(p)) inc.push(p); }));
  const u=inc.length, m=tramos.length;
  if(!u) return {error:'Todos los puntos son fijos: no hay nada que ajustar.'};
  if(m<u) return {error:`Faltan observaciones: hay ${u} cotas incógnitas y solo ${m} tramos.`};
  const conPriori = modo==='S' || (modo==='L' && sk>0);
  const A=[], L=[], w=[];
  tramos.forEach(t=>{
    const fila=new Array(u).fill(0); let l=t.dh;
    if(t.a in fijos) l-=fijos[t.a]; else fila[inc.indexOf(t.a)]+=1;
    if(t.de in fijos) l+=fijos[t.de]; else fila[inc.indexOf(t.de)]-=1;
    A.push(fila); L.push([l]);
    const s2 = modo==='S' ? Math.pow(t.dato/1000,2) : (sk>0 ? Math.pow(sk/1000,2)*t.dato : t.dato);   // m²
    w.push(1/s2);
  });
  const At=anT(A), AtW=At.map(r=>r.map((a,i)=>a*w[i]));
  const N=anMul(AtW,A), Q=anInv(N);
  if(!Q) return {error:'La red no se puede resolver: algún punto no está conectado (directa o indirectamente) con una cota fija.'};
  const X=anMul(Q, anMul(AtW,L)), AX=anMul(A,X);
  const v=AX.map((r,i)=>r[0]-L[i][0]);
  const vtwv=v.reduce((s,vi,i)=>s+w[i]*vi*vi,0), r=m-u;
  const S0 = r>0 ? Math.sqrt(vtwv/r) : NaN;
  const puntos=inc.map((p,i)=>({p, H:X[i][0], s:S0*Math.sqrt(Q[i][i])}));
  // Qvv = W⁻¹ − A Q Aᵀ (diagonal)
  const AQ=anMul(A,Q);
  const obs=tramos.map((t,i)=>{
    const qll=1/w[i], qvv=qll-AQ[i].reduce((s,a,k)=>s+a*A[i][k],0);
    const sv=S0*Math.sqrt(Math.max(qvv,0)), est = sv>1e-12 ? v[i]/sv : NaN;
    return {...t, v:v[i], aj:t.dh+v[i], sigma:Math.sqrt(qll), est, sosp: isFinite(est) && Math.abs(est)>3.29};
  });
  let chi=null;
  if(conPriori && r>0){ const lo=anChi2(0.025,r), hi=anChi2(0.975,r); chi={x2:vtwv, lo, hi, ok: vtwv>=lo && vtwv<=hi}; }
  return {inc, puntos, obs, r, S0, vtwv, chi, conPriori, fijos};
}
function svgRedNivelacion(res){
  const pts=[...Object.keys(res.fijos).filter(k=>res.obs.some(o=>o.de===k||o.a===k)), ...res.inc], n=pts.length;
  const W=320, H=200, cx=160, cy=104, R=Math.min(74, 30+n*6);
  const P={}; pts.forEach((p,i)=>{ const a=-Math.PI/2+2*Math.PI*i/n; P[p]=[cx+R*Math.cos(a), cy+R*Math.sin(a)]; });
  let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">`;
  s+=`<defs><marker id="anFl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="var(--ink-soft)"/></marker></defs>`;
  res.obs.forEach(o=>{ const a=P[o.de], b=P[o.a]; if(!a||!b) return;
    const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, ux=dx/l, uy=dy/l;
    const c=o.sosp?'var(--danger)':'var(--ink-soft)';
    s+=`<line x1="${a[0]+ux*9}" y1="${a[1]+uy*9}" x2="${b[0]-ux*9}" y2="${b[1]-uy*9}" stroke="${c}" stroke-width="${o.sosp?1.6:0.9}" marker-end="url(#anFl)"/>`;
    s+=`<text x="${(a[0]+b[0])/2-uy*7}" y="${(a[1]+b[1])/2+ux*7+3}" text-anchor="middle" fill="${c}" font-size="7">v ${fmtNum(o.v*1000,1)}</text>`; });
  pts.forEach(p=>{ const [x,y]=P[p], fijo=p in res.fijos;
    s+= fijo ? `<path d="M${x} ${y-7} L${x+6} ${y+4} L${x-6} ${y+4}Z" fill="var(--accent)"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="var(--blueprint)"/>`;
    s+=`<text x="${x}" y="${y-10}" text-anchor="middle" font-weight="700" fill="var(--ink)">${p}</text>`; });
  s+=`<text x="6" y="${H-4}" fill="var(--ink-soft)">▲ cota fija · ● ajustada · flecha = sentido del desnivel · v en mm${res.obs.some(o=>o.sosp)?' · rojo = residuo sospechoso':''}</text>`;
  return s+'</svg>';
}
function renderAjusteNivelacionMMC(){
  const ejF='A; 437,596', ejT='A; B; 10,509; 6\nB; C; 5,360; 4\nC; D; -8,523; 5\nD; A; -7,348; 3\nB; D; -3,167; 4\nA; C; 15,881; 12';
  const body=`<div class="field-card">
    <h3>Cotas fijas (BM)</h3>
    <div class="field-row"><label for="an_fijos">Una por línea: <b>nombre ; cota</b></label>
      <textarea id="an_fijos" rows="2" style="${AN_TA}">${ejF}</textarea></div>
    <h3>Tramos observados</h3>
    <div class="field-row"><label for="an_modo">Cuarta columna</label><select id="an_modo">
      <option value="S" selected>σ del desnivel (mm)</option><option value="L">Longitud del tramo (km)</option></select></div>
    <div class="field-row"><label for="an_tramos">Una por línea: <b>desde ; hasta ; desnivel (m) ; σ o L</b></label>
      <textarea id="an_tramos" rows="7" style="${AN_TA}">${ejT}</textarea>
      <span class="hint">Desnivel = cota(hasta) − cota(desde). Ejemplo cargado: Ghilani, ej. 12.1 (resultado B 448,1087 · C 453,4685 · D 444,9436).</span></div>
    <div id="an_skRow">${fieldRow('σ por km (mm/√km), opcional: activa la prueba χ²','an_sk','',{placeholder:'ej. 4'})}</div>
    <button class="btn" id="btnAN" type="button">Ajustar red</button>
    <div id="resAN"></div></div>`;
  toolShell('ajusteNivelacionMMC','Ajuste riguroso por mínimos cuadrados de una red de nivelación con uno o más BM fijos: cotas más probables, residuos, desviación estándar de referencia S₀, σ de cada cota, residuos estandarizados (detección de errores groseros) y prueba χ².', body);
  const skRow=document.getElementById('an_skRow'), modoSel=document.getElementById('an_modo');
  const upd=()=>{ skRow.style.display = modoSel.value==='L' ? '' : 'none'; }; modoSel.addEventListener('change',upd); upd();
  document.getElementById('btnAN').addEventListener('click',()=>{
    const box=document.getElementById('resAN'), modo=modoSel.value, sk=val('an_sk');
    const fijos={}; let malo=false;
    anParse(document.getElementById('an_fijos').value,2).forEach(f=>{ if(f.length<2||isNaN(f[1])) malo=true; else fijos[f[0]]=f[1]; });
    const tramos=anParse(document.getElementById('an_tramos').value,4).map(f=>({de:f[0],a:f[1],dh:f[2],dato:f[3]}));
    if(malo||!Object.keys(fijos).length){ box.innerHTML='<p class="err-msg">Ingresa al menos una cota fija con «nombre ; cota».</p>'; return; }
    if(!tramos.length||tramos.some(t=>!t.a||isNaN(t.dh)||!(t.dato>0))){ box.innerHTML='<p class="err-msg">Cada tramo necesita «desde ; hasta ; desnivel ; σ o L», con σ o L mayor que cero.</p>'; return; }
    const r=calcAjusteNivelacion(fijos,tramos,modo,modo==='L'?sk:NaN);
    if(r.error){ box.innerHTML=`<p class="err-msg">${r.error}</p>`; return; }
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    const pill=(ok,t)=>`<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${t}</span>`;
    const tp=r.puntos.map(p=>`<tr><td><b>${p.p}</b></td><td>${fmtNum(p.H,4)}</td><td>${isFinite(p.s)?'± '+fmtNum(p.s*1000,1):'—'}</td></tr>`).join('');
    const to=r.obs.map(o=>`<tr${o.sosp?' style="color:var(--danger);font-weight:700;"':''}><td>${o.de}→${o.a}</td><td>${fmtNum(o.dh,4)}</td><td>${fmtNum(o.v*1000,1)}</td><td>${fmtNum(o.aj,4)}</td><td>${isFinite(o.est)?fmtNum(o.est,2):'—'}</td></tr>`).join('');
    const nSosp=r.obs.filter(o=>o.sosp).length;
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('Incógnitas / observaciones / redundancia r', `${r.inc.length} / ${r.obs.length} / ${r.r}`)}
      ${rr('vᵀWv', fmtNum(r.vtwv,4))}
      ${rr('Desv. estándar de referencia S₀ = √(vᵀWv/r)', isFinite(r.S0)?fmtNum(r.S0,3):'— (sin redundancia)', 'accent big')}
      ${r.chi?rr(`Prueba χ² (95 %, r = ${r.r}): ${fmtNum(r.chi.lo,2)} ≤ ${fmtNum(r.chi.x2,2)} ≤ ${fmtNum(r.chi.hi,2)}`, pill(r.chi.ok, r.chi.ok?'Acepta: precisión a priori coherente':'Rechaza: revisar pesos o datos')):(!r.conPriori?'<p class="hint">Con pesos 1/L sin σ por km, S₀ solo compara tramos entre sí; ingresa σ por km para la prueba χ².</p>':'')}
      ${r.r>0?rr('Residuos sospechosos (|v/σv| > 3,29)', nSosp?pill(false,nSosp+' tramo(s)'):pill(true,'ninguno')):''}
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Punto</th><th>Cota ajustada (m)</th><th>σ (mm)</th></tr></thead><tbody>${tp}</tbody></table></div>
      <div class="plot-wrap">${svgRedNivelacion(r)}</div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Tramo</th><th>Δh obs.</th><th>v (mm)</th><th>Δh ajust.</th><th>v/σv</th></tr></thead><tbody>${to}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Ecuación de observación: H(hasta) − H(desde) = Δh + v · X = (AᵀWA)⁻¹AᵀWL · σ de cada cota = S₀√Qxx. Pesos: 1/σ² o 1/L. Fuentes: Ghilani y Wolf, <i>Adjustment Computations</i> caps. 12 y 21 · Wolf y Ghilani, <i>Topografía</i> §16.6.</p>
    </div>`;
    const csv=['punto,cota,sigma_mm', ...r.puntos.map(p=>`${p.p},${p.H.toFixed(4)},${(p.s*1000).toFixed(1)}`)];
    if(typeof addCSVButton==='function') addCSVButton(box,'red_nivelacion_ajustada.csv',csv.join('\n'));
  });
}
const RENDERERS = { ajusteNivelacionMMC: renderAjusteNivelacionMMC };
