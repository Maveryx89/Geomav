"use strict";
/* Herramienta «Nivelación Trigonométrica»: formulario, cálculo y diagrama.
   Generado a partir del index.html monolítico de topocalc. */
function calcNivelacionTrig(D,anguloDeg,hi,hm){
  const a = toRad(anguloDeg);
  return {desnivel: D*Math.tan(a) + hi - hm};
}
function calcCurvaturaRefraccion(D_m){
  const Dkm = D_m/1000;
  return 0.0675*Dkm*Dkm; // metros, correccion combinada (curvatura - refraccion), valida para D en km
}
/* σ del desnivel por propagación (Ghilani y Wolf, Adjustment Computations §9.4 · cap. 6):
   horizontal: Δh = D·tan α + hi − hm · inclinada: Δh = S·sen α + hi − hm.  σ en m y σα en rad. */
function calcSigmaDesnivelTrig(modo, Din, angDeg, sD, sA, sHi, sHm){
  const a=toRad(angDeg);
  const dD = modo==='i' ? Math.sin(a) : Math.tan(a);
  const dA = modo==='i' ? Din*Math.cos(a) : Din/(Math.cos(a)**2);
  const t=[['Distancia', dD*sD], ['Ángulo vertical', dA*sA], ['Altura instrumento', sHi], ['Altura de mira/señal', sHm]];
  const s=Math.sqrt(t.reduce((q,x)=>q+x[1]*x[1],0));
  return {sigma:s, terms:t.map(([k,v])=>({k, v:Math.abs(v), pct: s>0? v*v/(s*s)*100 : 0}))};
}
function renderNivel(){
  const body = `<div class="field-card">
    <div class="field-row"><label>Tipo de distancia ingresada</label>
      <select id="n_modo"><option value="h" selected>Horizontal</option><option value="i">Inclinada (a lo largo de la visual)</option></select>
    </div>
    ${fieldRow('Distancia (m)','n_d',85.4)}
    ${fieldRow(`Ángulo vertical ${angleSimpleLabel()}, desde horizonte`,'n_ang',angleSimpleDefault(6.2))}
    ${fieldRow('Altura del instrumento (m)','n_hi',1.52)}
    ${fieldRow('Altura de mira/señal (m)','n_hm',1.80)}
    <div class="field-row" style="flex-direction:row; align-items:center; gap:8px;">
      <input type="checkbox" id="n_cr" style="width:auto;">
      <label for="n_cr" style="margin:0;">Aplicar corrección por curvatura y refracción (visuales &gt; 300 m)</label>
    </div>
    <details style="margin:6px 0 10px;"><summary style="cursor:pointer;font-weight:600;">Precisión del desnivel (σ, opcional)</summary>
      <div class="field-inline2">
        ${fieldRow('σ distancia (mm)','n_sd',5)}
        ${fieldRow(`σ ángulo vertical (${angleSystem==='cent'?'cc':'"'})`,'n_sa',angleSystem==='cent'?15:5)}
      </div>
      <div class="field-inline2">
        ${fieldRow('σ altura instrumento (mm)','n_shi',2)}
        ${fieldRow('σ altura de mira (mm)','n_shm',2)}
      </div>
    </details>
    <button class="btn" id="btnN" type="button">Calcular</button>
    <div id="resN"></div>
  </div>`;
  toolShell('nivel','Desnivel entre dos puntos por trigonometría — distancia horizontal o inclinada, ángulo vertical, altura de instrumento y de mira. Corresponde a los tres métodos clásicos de nivelación trigonométrica. Opcional: σ del desnivel por propagación de errores.', body, ['HI']);
  document.getElementById('btnN').addEventListener('click', ()=>{
    const modo=document.getElementById('n_modo').value;
    const Din=val('n_d'), ang=readAngleSimple('n_ang'), hi=val('n_hi'), hm=val('n_hm'), aplicarCR=document.getElementById('n_cr').checked;
    const box=document.getElementById('resN');
    if([Din,ang,hi,hm].some(isNaN)){ box.innerHTML=`<p class="err-msg">Completa todos los campos.</p>`; return; }
    const D = modo==='i' ? Din*Math.cos(toRad(ang)) : Din;
    const r = calcNivelacionTrig(D,ang,hi,hm);
    let desnivel = r.desnivel;
    let crRow = '';
    if(aplicarCR){
      const cr = calcCurvaturaRefraccion(D);
      desnivel += cr;
      crRow = `<div class="result-row"><span class="k">Corrección curvatura+refracción</span><span class="v">+${fmtNum(cr,4)} m</span></div>`;
    }
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      <div class="result-row"><span class="k">Distancia horizontal usada</span><span class="v">${fmtNum(D,3)} m</span></div>
      ${crRow}
      <div class="result-row"><span class="k">Desnivel</span><span class="v accent big">${fmtNum(desnivel,3)} m</span></div>
      ${(()=>{ const sd=val('n_sd'), sa=val('n_sa'), shi=val('n_shi'), shm=val('n_shm');
        if([sd,sa,shi,shm].some(isNaN)) return '';
        const saRad = angleSystem==='cent' ? sa*Math.PI/200/10000 : sa/206264.806;
        const q = calcSigmaDesnivelTrig(modo, Din, ang, sd/1000, saRad, shi/1000, shm/1000);
        return `<div class="result-row"><span class="k">σ del desnivel (68 %)</span><span class="v accent">± ${fmtNum(q.sigma*1000,1)} mm</span></div>
        <div class="result-row"><span class="k">Error al 95 % (1,96σ)</span><span class="v">± ${fmtNum(q.sigma*1960,1)} mm</span></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Fuente</th><th>Aporte (mm)</th><th>% de σ²</th></tr></thead><tbody>${q.terms.map(t=>`<tr><td>${t.k}</td><td>${fmtNum(t.v*1000,2)}</td><td>${fmtNum(t.pct,1)} %</td></tr>`).join('')}</tbody></table></div>`; })()}
      <div class="plot-wrap">${svgTrianguloVertical(ang, D, hi, hm, desnivel, {Di:D/Math.max(Math.cos(toRad(ang)),1e-9)})}</div>
    </div>`;
  });
}

const RENDERERS = { nivel: renderNivel };
