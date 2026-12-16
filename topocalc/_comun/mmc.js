"use strict";
/* Núcleo de mínimos cuadrados compartido (Ajuste y Calidad): álgebra matricial, χ² exacto y ajuste
   paramétrico no lineal (Gauss-Newton) de redes 2D con distancias (D) y ángulos (A).
   Lo usan Poligonal por MMC, Poligonal Cerrada (método MMC) y Cuadrilátero de Trilateración.
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., caps. 14–16, 19 y 21. */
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
