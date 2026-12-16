"use strict";
/* Herramienta «Helmert 2D por Mínimos Cuadrados»: transformación conforme de 4 parámetros desde puntos comunes.
   E = a·x − b·y + Tx ; N = b·x + a·y + Ty · escala = √(a²+b²) · rotación = atan2(b, a).
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., §18.2–18.4 (ej. 18.1) · Wolf & Ghilani, Topografía §11.8 ·
   IDE Chile, Geodesia en Chile (SIRGAS) 2018, §3.2 (parámetros por MMC). */

const HL_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';
function hlCampos(l){ return (l.includes(';') ? l.split(';') : l.split(/\t+|\s+/)).map(s=>s.trim()).filter(s=>s!==''); }
function hlNum(s){ return parseFloat(String(s).replace(',','.')); }
function hlParse(txt, n){ const o=[], err=[];
  txt.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).forEach(l=>{ const c=hlCampos(l), v=c.slice(1,n+1).map(hlNum);
    if(c.length<n+1||v.some(isNaN)) err.push(l); else o.push({p:c[0], v}); });
  return {o,err}; }
function hlInv4(M){ const n=M.length, A=M.map((r,i)=>[...r,...M.map((_,j)=>i===j?1:0)]);
  for(let c=0;c<n;c++){ let p=c; for(let r=c+1;r<n;r++) if(Math.abs(A[r][c])>Math.abs(A[p][c])) p=r;
    if(Math.abs(A[p][c])<1e-14) return null; [A[c],A[p]]=[A[p],A[c]]; const d=A[c][c];
    for(let j=0;j<2*n;j++) A[c][j]/=d; for(let r=0;r<n;r++) if(r!==c){ const f=A[r][c]; for(let j=0;j<2*n;j++) A[r][j]-=f*A[c][j]; } }
  return A.map(r=>r.slice(n)); }
/* comunes: [{p, v:[x, y, E, N]}] ; nuevos: [{p, v:[x, y]}] */
function calcHelmert2D(comunes, nuevos){
  const n=comunes.length; if(n<2) return {error:'Se necesitan al menos 2 puntos comunes (con 2 la solución es exacta, sin control de errores).'};
  // centrado para estabilidad numérica
  const cx=comunes.reduce((s,q)=>s+q.v[0],0)/n, cy=comunes.reduce((s,q)=>s+q.v[1],0)/n;
  const A=[], L=[];
  comunes.forEach(q=>{ const x=q.v[0]-cx, y=q.v[1]-cy; A.push([x,-y,1,0]); L.push(q.v[2]); A.push([y,x,0,1]); L.push(q.v[3]); });
  const N=[0,1,2,3].map(i=>[0,1,2,3].map(j=>A.reduce((s,r)=>s+r[i]*r[j],0))), Q=hlInv4(N);
  if(!Q) return {error:'Los puntos comunes coinciden o son insuficientes para definir la transformación.'};
  const U=[0,1,2,3].map(i=>A.reduce((s,r,k)=>s+r[i]*L[k],0)), X=Q.map(r=>r.reduce((s,q,j)=>s+q*U[j],0));
  const v=A.map((r,k)=>r.reduce((s,a,j)=>s+a*X[j],0)-L[k]);
  const rdf=2*n-4, vtv=v.reduce((s,x)=>s+x*x,0), S0= rdf>0?Math.sqrt(vtv/rdf):NaN;
  const [a,b,tx0,ty0]=X, Tx=tx0-a*cx+b*cy, Ty=ty0-b*cx-a*cy;
  const esc=Math.hypot(a,b); let rot=Math.atan2(b,a); if(rot<0) rot+=2*Math.PI;
  const sa=S0*Math.sqrt(Q[0][0]), sb=S0*Math.sqrt(Q[1][1]);
  const tr=(x,y)=>({E:a*x-b*y+Tx, N:b*x+a*y+Ty});
  const res=comunes.map((q,k)=>({p:q.p, vE:-v[2*k], vN:-v[2*k+1], vp:Math.hypot(v[2*k],v[2*k+1])}));   // v = destino − transformado
  // σ de los puntos transformados: J Q Jᵀ (en coordenadas centradas)
  const sig=(x,y)=>{ const J=[[x-cx,-(y-cy),1,0],[y-cy,x-cx,0,1]].map(r=>[0,1,2,3].map(j=>r.reduce((s,a,i)=>s+a*Q[i][j],0)));
    const qE=J[0].reduce((s,q,j)=>s+q*[x-cx,-(y-cy),1,0][j],0), qN=J[1].reduce((s,q,j)=>s+q*[y-cy,x-cx,0,1][j],0); return {sE:S0*Math.sqrt(qE), sN:S0*Math.sqrt(qN)}; };
  const nv=nuevos.map(q=>({p:q.p, x:q.v[0], y:q.v[1], ...tr(q.v[0],q.v[1]), ...(rdf>0?sig(q.v[0],q.v[1]):{sE:NaN,sN:NaN})}));
  return {a,b,Tx,Ty,esc,rot,sa,sb,S0,rdf,vtv,res,nv,rmse:Math.sqrt(vtv/n)};
}
function renderHelmert2D(){
  const ejC='A; 121,622; -128,066; 1049422,40; 51089,20\nB; 141,228; 187,718; 1049413,95; 49659,30\nC; 175,802; 135,728; 1049244,95; 49884,95';
  const ejN='1; 174,148; -120,262\n2; 513,520; -192,130\n3; 754,444; -67,706\n4; 972,788; 120,994';
  const body=`<div class="field-card">
    <h3>Puntos comunes</h3>
    <div class="field-row"><label for="hl_com">Una por línea: <b>nombre ; x ; y (origen) ; E ; N (destino)</b></label>
      <textarea id="hl_com" rows="5" style="${HL_TA}">${ejC}</textarea>
      <span class="hint">Ejemplo: Ghilani, ej. 18.1 (resultado: escala 4,51962 · rotación 183°13'05" · S₀² = 0,0195).</span></div>
    <h3>Puntos a transformar (opcional)</h3>
    <div class="field-row"><label for="hl_nue"><b>nombre ; x ; y</b></label>
      <textarea id="hl_nue" rows="4" style="${HL_TA}">${ejN}</textarea></div>
    <button class="btn" id="btnHL" type="button">Calcular transformación</button>
    <div id="resHL"></div></div>`;
  toolShell('helmert2D','Transformación conforme 2D (Helmert, 4 parámetros: 2 traslaciones, 1 rotación y 1 factor de escala) estimada por mínimos cuadrados desde puntos con coordenadas en ambos sistemas. Sirve para pasar un levantamiento local a UTM/SIRGAS o entre sistemas planos; con 3 o más puntos comunes entrega residuos y precisión.', body);
  document.getElementById('btnHL').addEventListener('click',()=>{
    const box=document.getElementById('resHL'), C=hlParse(document.getElementById('hl_com').value,4), Nn=hlParse(document.getElementById('hl_nue').value,2);
    if(C.err.length||Nn.err.length){ box.innerHTML=`<p class="err-msg">No se entendieron: ${[...C.err,...Nn.err].map(e=>'«'+e+'»').join(', ')}</p>`; return; }
    const r=calcHelmert2D(C.o, Nn.o); if(r.error){ box.innerHTML=`<p class="err-msg">${r.error}</p>`; return; }
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    const ok=isFinite(r.S0);
    const tres=r.res.map(q=>`<tr><td>${q.p}</td><td>${fmtNum(q.vE,3)}</td><td>${fmtNum(q.vN,3)}</td><td>${fmtNum(q.vp,3)}</td></tr>`).join('');
    const tn=r.nv.map(q=>`<tr><td><b>${q.p}</b></td><td>${fmtNum(q.E,3)}</td><td>${fmtNum(q.N,3)}</td><td>${ok?fmtNum(q.sE,3):'—'}</td><td>${ok?fmtNum(q.sN,3):'—'}</td></tr>`).join('');
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('a = s·cos θ', fmtNum(r.a,8)+(ok?' ± '+fmtNum(r.sa,8):''))}
      ${rr('b = s·sin θ', fmtNum(r.b,8)+(ok?' ± '+fmtNum(r.sb,8):''))}
      ${rr('Tx', fmtNum(r.Tx,4))}${rr('Ty', fmtNum(r.Ty,4))}
      ${rr('Factor de escala s = √(a² + b²)', fmtNum(r.esc,8), 'accent big')}
      ${rr('Rotación θ', fmtAngle(r.rot*180/Math.PI), 'accent')}
      ${rr('Redundancia r = 2n − 4', r.rdf)}
      ${rr('S₀ (m) · S₀²', ok?fmtNum(r.S0,4)+' · '+fmtNum(r.S0*r.S0,4):'— (2 puntos: solución exacta, sin control)')}
      ${rr('RMS de residuos por punto', fmtNum(r.rmse,4)+' m')}
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Común</th><th>vE = E − E′</th><th>vN = N − N′</th><th>|v|</th></tr></thead><tbody>${tres}</tbody></table></div>
      ${r.nv.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Punto</th><th>E</th><th>N</th><th>σE</th><th>σN</th></tr></thead><tbody>${tn}</tbody></table></div>`:''}
      <p class="hint" style="margin-top:8px;">Un residuo mucho mayor que los demás indica un punto común mal identificado o mal medido: quítalo y recalcula. Para precisión cartográfica, el error de la transformación no debería superar 0,2 mm × escala (IDE Chile §5). Fuentes: Ghilani y Wolf, <i>Adjustment Computations</i> §18.2 · Wolf y Ghilani, <i>Topografía</i> §11.8.</p>
    </div>`;
    if(r.nv.length && typeof addCSVButton==='function') addCSVButton(box,'helmert2d.csv',['punto,este,norte',...r.nv.map(q=>`${q.p},${q.E.toFixed(4)},${q.N.toFixed(4)}`)].join('\n'));
  });
}
const RENDERERS = { helmert2D: renderHelmert2D };
