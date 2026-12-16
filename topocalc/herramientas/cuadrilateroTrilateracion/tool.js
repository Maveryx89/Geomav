"use strict";
/* Herramienta «Ajuste de Cuadrilátero (Trilateración)»: formulario, cálculo y diagrama.
   Generado a partir del index.html monolítico de topocalc. */
function heronArea(a,b,c){ const s=(a+b+c)/2; const t=s*(s-a)*(s-b)*(s-c); return t>0?Math.sqrt(t):0; }
function trilateracionCuadrilatero(a,b,c,d,e,f){
  const areaBCE = heronArea(b,c,e);
  const areaADE = heronArea(a,d,e);
  // Ángulos en el vértice común por LEY DE COSENOS: acos devuelve 0°-180° y por eso sirve también para ángulos obtusos
  // (el asin anterior nunca pasaba de 90°: un ángulo de 100° se mostraba como 80°).
  const clamp = x => Math.max(-1, Math.min(1, x));
  const alpha1 = toDeg(Math.acos(clamp((b*b + e*e - c*c)/(2*b*e))));   // entre b y e (triángulo BCE)
  const alpha2 = toDeg(Math.acos(clamp((a*a + e*e - d*d)/(2*a*e))));   // entre a y e (triángulo ADE)
  const alphaT = alpha1+alpha2;
  const ladoCalc = Math.sqrt(a*a+b*b-2*a*b*Math.cos(toRad(alphaT)));
  const cierre = f-ladoCalc;
  const errorRelativo = ladoCalc!==0 ? Math.abs(f/cierre) : Infinity;
  return {areaBCE, areaADE, alpha1, alpha2, alphaT, ladoCalc, cierre, errorRelativo};
}
/* Ajuste MMC de los 6 lados (Ghilani y Wolf, Adjustment Computations cap. 14): vértices A, B, C, D;
   a=AB, b=BC, c=CD, d=DA, e=BD (diagonal), f=AC (control). B fijo y azimut B→C fijo (datum mínimo) → r = 1. */
function calcTrilateracionMMC(a,b,c,d,e,f,r0,sdA,sdB){
  const t1=toRad(r0.alpha1), t2=toRad(r0.alpha1+r0.alpha2);
  const fijos={B:{e:0,n:0}, _AZ:{e:0,n:1e4}};
  const aprox={C:{e:0,n:b}, D:{e:e*Math.sin(t1), n:e*Math.cos(t1)}, A:{e:a*Math.sin(t2), n:a*Math.cos(t2)}};
  const L=[['a','A','B',a],['b','B','C',b],['c','C','D',c],['d','D','A',d],['e','B','D',e],['f','A','C',f]];
  const obs=[{t:'A', b:'_AZ', i:'B', f:'C', val:0, sig:1e-4}, ...L.map(([k,i,j,v])=>({t:'D', i, j, val:v, sig:NaN, k}))];
  const res=calcPoligonalMMC(fijos, aprox, obs, {sa:1, sdA, sdB, sys:'sex'});
  if(res.error) return res;
  const C=res.C, P=['A','B','C','D'].map(k=>C[k]);
  let a2=0; for(let i=0;i<4;i++){ const p=P[i], q=P[(i+1)%4]; a2+=p.e*q.n-q.e*p.n; }
  res.lados=res.obs.filter(o=>o.t==='D').map(o=>({k:o.k, med:o.val, aj:Math.hypot(C[o.j].e-C[o.i].e, C[o.j].n-C[o.i].n), v:o.v, s:o.s}));
  res.area=Math.abs(a2)/2;
  return res;
}
function renderCuadrilateroTrilateracion(){
  const body = `<div class="field-card">
    <p class="tool-blurb" style="margin-top:0;">Cuadrilátero con 6 lados medidos: 4 perimetrales (a, b, c, d) + 2 diagonales (e = diagonal entre los vértices de a-b y c-d; f = la otra diagonal, la que se compara con el lado calculado como control de cierre).</p>
    <div class="field-inline2">${fieldRow('Lado a (m)','qt_a',100.004)}${fieldRow('Lado b (m)','qt_b',95.297)}</div>
    <div class="field-inline2">${fieldRow('Lado c (m)','qt_c',91.195)}${fieldRow('Lado d (m)','qt_d',170.290)}</div>
    <div class="field-inline2">${fieldRow('Diagonal e (m)','qt_e',142.130)}${fieldRow('Diagonal / lado de control f (m)','qt_f',174.689)}</div>
    <div class="field-inline2">${fieldRow('σ distancia: a (mm)','qt_sda',3)}${fieldRow('σ distancia: b (ppm)','qt_sdb',3)}</div>
    <button class="btn" id="btnQT" type="button">Calcular</button>
    <div id="resQT"></div>
  </div>`;
  toolShell('cuadrilateroTrilateracion','Compensación de un cuadrilátero por trilateración: a partir de los 6 lados medidos, obtiene las áreas de los triángulos por la fórmula de Herón, deriva los ángulos en el vértice común y controla el cierre comparando el lado f medido contra el que resulta de la ley de cosenos.', body);
  document.getElementById('btnQT').addEventListener('click', ()=>{
    const a=val('qt_a'), b=val('qt_b'), c=val('qt_c'), d=val('qt_d'), e=val('qt_e'), f=val('qt_f');
    const box=document.getElementById('resQT');
    if([a,b,c,d,e,f].some(isNaN) || [a,b,c,d,e].some(v=>v<=0)){ box.innerHTML=`<p class="err-msg">Completa los 6 lados (mayores a 0).</p>`; return; }
    const triOk = (x,y,z)=> x+y>z && x+z>y && y+z>x;
    if(!triOk(b,c,e) || !triOk(a,d,e)){ box.innerHTML=`<p class="err-msg">Los lados no forman triángulos válidos: en cada triángulo (b, c, e) y (a, d, e) un lado debe ser menor que la suma de los otros dos.</p>`; return; }
    const r = trilateracionCuadrilatero(a,b,c,d,e,f);
    box.innerHTML = `<div class="results" style="margin-top:14px;">
      <div class="result-row"><span class="k">Ángulo α1</span><span class="v">${fmtAngle(r.alpha1)}</span></div>
      <div class="result-row"><span class="k">Ángulo α2</span><span class="v">${fmtAngle(r.alpha2)}</span></div>
      <div class="result-row"><span class="k">Ángulo total (α1+α2)</span><span class="v">${fmtAngle(r.alphaT)}</span></div>
      <div class="result-row"><span class="k">Lado f calculado (ley de cosenos)</span><span class="v accent big">${fmtNum(r.ladoCalc,3)} m</span></div>
      <div class="result-row"><span class="k">Cierre (f medido − f calculado)</span><span class="v">${fmtNum(r.cierre,4)} m</span></div>
      <div class="result-row"><span class="k">Área del triángulo BCE</span><span class="v">${fmtNum(r.areaBCE,3)} m²</span></div>
      <div class="result-row"><span class="k">Área del triángulo ADE</span><span class="v">${fmtNum(r.areaADE,3)} m²</span></div>
      ${(()=>{ const sdA=val('qt_sda'), sdB=val('qt_sdb'); if([sdA,sdB].some(x=>isNaN(x)||x<0)||!(f>0)) return '';
        if(Math.abs(r.cierre) > f/1000) return `<p class="tool-blurb" style="margin-top:12px;">Ajuste por mínimos cuadrados no aplicado: el cierre (${fmtNum(r.cierre,3)} m) supera 1:1.000 de f, lo que indica un error grueso en algún lado. Revisa las medidas.</p>`;
        const m=calcTrilateracionMMC(a,b,c,d,e,f,r,sdA,sdB); if(m.error) return `<p class="err-msg">${m.error}</p>`;
        return `<h3 style="margin-top:14px;">Ajuste por mínimos cuadrados (6 lados, r = ${m.r})</h3>
        <div class="result-row"><span class="k">Desv. estándar de referencia S₀</span><span class="v accent">${fmtNum(m.S0,2)}</span></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Lado</th><th>Medido</th><th>Ajustado</th><th>v (mm)</th></tr></thead><tbody>${m.lados.map(l=>`<tr><td>${l.k}</td><td>${fmtNum(l.med,3)}</td><td>${fmtNum(l.aj,4)}</td><td>${fmtNum(l.v*1000,1)}</td></tr>`).join('')}</tbody></table></div>
        <div class="result-row"><span class="k">Área del cuadrilátero ajustado</span><span class="v">${fmtNum(m.area,3)} m²</span></div>
        <p class="tool-blurb" style="margin-top:6px;">Reparte el cierre entre los 6 lados según su peso 1/σ² (σ = a + b·ppm·D), en vez de cargarlo solo a f. S₀ ≈ 1 indica que las precisiones supuestas son realistas. Fuente: Ghilani y Wolf, <i>Adjustment Computations</i> cap. 14.</p>`; })()}
      <div class="plot-wrap">${svgCuadrilatero('lados', "coordenadas_de_una_curva.xlsx · hoja 'trilateracion'")}</div>
    </div>`;
  });
}

const RENDERERS = { cuadrilateroTrilateracion: renderCuadrilateroTrilateracion };
