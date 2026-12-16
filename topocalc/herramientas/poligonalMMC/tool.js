"use strict";
/* Herramienta «Poligonal por Mínimos Cuadrados»: ajuste paramétrico no lineal (Gauss-Newton) de una poligonal
   o red 2D con distancias y ángulos, con σ por punto y elipses de error.
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., caps. 14–16 (ej. 16.1), 19 (elipses), 21 (residuos) ·
   Wolf & Ghilani, Topografía 14.ª ed., §16.9–16.10. */

const PM_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';
const PM_RHO = 180/Math.PI*3600;   // segundos por radián

function pmT(A){ return A[0].map((_,j)=>A.map(r=>r[j])); }
function pmMul(A,B){ return A.map(r=>B[0].map((_,j)=>r.reduce((s,a,k)=>s+a*B[k][j],0))); }
function pmInv(M){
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
function pmLnG(z){ const g=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];
  let x=z, y=z, t=x+5.5; t-=(x+0.5)*Math.log(t); let s=1.000000000190015; for(const c of g) s+=c/++y; return -t+Math.log(2.5066282746310005*s/x); }
function pmGP(a,x){ if(x<=0) return 0;
  if(x<a+1){ let ap=a, sum=1/a, del=sum; for(let n=0;n<500;n++){ ap++; del*=x/ap; sum+=del; if(Math.abs(del)<Math.abs(sum)*1e-14) break; } return sum*Math.exp(-x+a*Math.log(x)-pmLnG(a)); }
  let b=x+1-a, c=1e300, d=1/b, h=d; for(let i=1;i<500;i++){ const an=-i*(i-a); b+=2; d=an*d+b; if(Math.abs(d)<1e-300) d=1e-300; c=b+an/c; if(Math.abs(c)<1e-300) c=1e-300; d=1/d; const del=d*c; h*=del; if(Math.abs(del-1)<1e-14) break; }
  return 1-Math.exp(-x+a*Math.log(x)-pmLnG(a))*h; }
function pmChi2(p,r){ let lo=0, hi=Math.max(10,r*10); for(let i=0;i<200;i++){ const m=(lo+hi)/2; if(pmGP(r/2,m/2)<p) lo=m; else hi=m; } return (lo+hi)/2; }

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

const pmAz=(p,q)=>{ let a=Math.atan2(q.e-p.e, q.n-p.n); return a<0?a+2*Math.PI:a; };
const pmNorm=a=>{ while(a>Math.PI) a-=2*Math.PI; while(a<=-Math.PI) a+=2*Math.PI; return a; };

/* coordenadas aproximadas por arrastre: ángulo con atrás y estación conocidos + distancia estación-adelante */
function pmAproximar(C, obs){
  const dist=(a,b)=>{ const o=obs.find(o=>o.t==='D'&&((o.i===a&&o.j===b)||(o.i===b&&o.j===a))); return o?o.val:NaN; };
  let cambio=true;
  while(cambio){ cambio=false;
    obs.filter(o=>o.t==='A').forEach(o=>{
      if(C[o.b]&&C[o.i]&&!C[o.f]){ const d=dist(o.i,o.f); if(d>0){ const az=pmAz(C[o.i],C[o.b])+o.val; C[o.f]={e:C[o.i].e+d*Math.sin(az), n:C[o.i].n+d*Math.cos(az)}; cambio=true; } }
      else if(C[o.f]&&C[o.i]&&!C[o.b]){ const d=dist(o.i,o.b); if(d>0){ const az=pmAz(C[o.i],C[o.f])-o.val; C[o.b]={e:C[o.i].e+d*Math.sin(az), n:C[o.i].n+d*Math.cos(az)}; cambio=true; } }
    }); }
  return C;
}
/* opt: {sa: σ ángulo por defecto ("), sdA: mm, sdB: ppm, sys} */
function calcPoligonalMMC(fijos, aprox, obs, opt){
  const C={}; Object.entries(fijos).forEach(([k,p])=>C[k]={...p}); Object.entries(aprox).forEach(([k,p])=>{ if(!fijos[k]) C[k]={...p}; });
  const nombres=new Set(); obs.forEach(o=>(o.t==='D'?[o.i,o.j]:[o.b,o.i,o.f]).forEach(p=>nombres.add(p)));
  pmAproximar(C, obs);
  const falta=[...nombres].filter(p=>!C[p]);
  if(falta.length) return {error:`No se pudo calcular una posición aproximada de: ${falta.join(', ')}. Agrégalas en «Coordenadas aproximadas» o revisa que cada punto tenga un ángulo y una distancia que lo enlacen.`};
  const inc=[...nombres].filter(p=>!fijos[p]);
  if(!inc.length) return {error:'No hay puntos por ajustar: todos son fijos.'};
  const u=2*inc.length, m=obs.length, r=m-u;
  if(r<0) return {error:`Faltan observaciones: ${u} incógnitas (E y N de ${inc.length} puntos) y ${m} observaciones.`};
  // pesos (σ en m y en radianes)
  const conv = opt.sys==='cent' ? Math.PI/200/10000 : 1/PM_RHO;   // unidad de σ angular → rad
  obs.forEach(o=>{ if(o.t==='D') o.s = isFinite(o.sig)&&o.sig>0 ? o.sig : Math.hypot(opt.sdA/1000, opt.sdB*1e-6*o.val);
                   else o.s = (isFinite(o.sig)&&o.sig>0 ? o.sig : opt.sa)*conv; o.w=1/(o.s*o.s); });
  const col={}; inc.forEach((p,k)=>{ col[p]=2*k; });
  let it=0, X, J, K, Q;
  for(it=1; it<=25; it++){
    J=[]; K=[];
    obs.forEach(o=>{ const fila=new Array(u).fill(0);
      const put=(p,de,dn)=>{ if(p in col){ fila[col[p]]+=de; fila[col[p]+1]+=dn; } };
      if(o.t==='D'){ const a=C[o.i], b=C[o.j], d=Math.hypot(b.e-a.e,b.n-a.n);
        put(o.i,(a.e-b.e)/d,(a.n-b.n)/d); put(o.j,(b.e-a.e)/d,(b.n-a.n)/d); K.push(o.val-d); }
      else { const I=C[o.i], B=C[o.b], F=C[o.f];
        const db2=(B.e-I.e)**2+(B.n-I.n)**2, df2=(F.e-I.e)**2+(F.n-I.n)**2;
        // θ = az(I,F) − az(I,B)
        put(o.f,(F.n-I.n)/df2,-(F.e-I.e)/df2); put(o.b,-(B.n-I.n)/db2,(B.e-I.e)/db2);
        put(o.i,-(F.n-I.n)/df2+(B.n-I.n)/db2,(F.e-I.e)/df2-(B.e-I.e)/db2);
        K.push(pmNorm(o.val-(pmAz(I,F)-pmAz(I,B)))); }
      J.push(fila); });
    const JtW=pmT(J).map(rw=>rw.map((a,i)=>a*obs[i].w));
    Q=pmInv(pmMul(JtW,J));
    if(!Q) return {error:'La red es indeterminada: falta control (se necesita al menos un punto fijo y una dirección conocida, o dos puntos fijos) o hay puntos sin observaciones suficientes.'};
    X=pmMul(Q,pmMul(JtW,K.map(k=>[k])));
    inc.forEach(p=>{ C[p].e+=X[col[p]][0]; C[p].n+=X[col[p]+1][0]; });
    if(Math.max(...X.map(x=>Math.abs(x[0])))<1e-6) break;
  }
  // residuos con la última linealización: v = JX − K
  const JX=pmMul(J,X), v=JX.map((x,i)=>x[0]-K[i]);
  const vtwv=v.reduce((s,vi,i)=>s+obs[i].w*vi*vi,0);
  const S0 = r>0 ? Math.sqrt(vtwv/r) : NaN;
  let chi=null, usaPriori=false;
  if(r>0){ const lo=pmChi2(0.025,r), hi=pmChi2(0.975,r); chi={x2:vtwv, lo, hi, ok: vtwv>=lo&&vtwv<=hi}; usaPriori=chi.ok; }
  const Sx = usaPriori ? 1 : (isFinite(S0)?S0:1);
  // factor 95 %: χ²(2) si σ₀ a priori; F de Fisher (2, r) si σ₀ a posteriori
  const k95 = usaPriori||!(r>0) ? Math.sqrt(pmChi2(0.95,2)) : Math.sqrt(2*(r/2)*(Math.pow(0.05,-2/r)-1));
  const puntos=inc.map(p=>{ const i=col[p], qe=Q[i][i], qn=Q[i+1][i+1], qen=Q[i][i+1];
    const m_=(qe+qn)/2, rad=Math.sqrt(((qe-qn)/2)**2+qen*qen), l1=m_+rad, l2=Math.max(m_-rad,0);
    // eje mayor: vector propio de λ1 = (E, N) = (λ1 − qn, qen); azimut = atan2(E, N)
    let az = Math.abs(qen)<1e-18 ? (qe>=qn ? Math.PI/2 : 0) : Math.atan2(l1-qn, qen);
    if(az<0) az+=Math.PI; if(az>=Math.PI) az-=Math.PI;
    return {p, e:C[p].e, n:C[p].n, se:Sx*Math.sqrt(qe), sn:Sx*Math.sqrt(qn), a:Sx*Math.sqrt(l1), b:Sx*Math.sqrt(l2), az}; });
  // residuos estandarizados: Qvv = W⁻¹ − J Q Jᵀ
  const JQ=pmMul(J,Q);
  obs.forEach((o,i)=>{ o.v=v[i]; const qvv=1/o.w-JQ[i].reduce((s,a,k)=>s+a*J[i][k],0); o.sv=(isFinite(S0)?S0:1)*Math.sqrt(Math.max(qvv,0)); o.est=o.sv>1e-15?o.v/o.sv:NaN; o.sosp=isFinite(o.est)&&Math.abs(o.est)>3.29; });
  return {C, fijos, inc, puntos, obs, r, S0, vtwv, chi, usaPriori, Sx, k95, it, conv};
}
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
