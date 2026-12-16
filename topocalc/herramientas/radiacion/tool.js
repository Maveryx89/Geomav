"use strict";
/* Herramienta «Radiación (Polares Múltiples)»: formulario, cálculo y diagrama.
   Generado a partir del index.html monolítico de topocalc. */
let radN = 4;
/* σ de un punto radiado por propagación (Ghilani y Wolf, Adjustment Computations caps. 6–7):
   E = E0 + d·sen Az, N = N0 + d·cos Az. σd = √(a² + (b·ppm·d)²); σ transversal = d·σAz; centrado sumado en E y N. */
function calcSigmaRadiado(azDeg, d, sAzRad, sdA, sdB, sCent){
  const az=toRad(azDeg), sd=Math.hypot(sdA, sdB*1e-6*d), st=d*sAzRad;
  const se=Math.sqrt((Math.sin(az)*sd)**2 + (Math.cos(az)*st)**2 + sCent*sCent);
  const sn=Math.sqrt((Math.cos(az)*sd)**2 + (Math.sin(az)*st)**2 + sCent*sCent);
  return {sd, st, se, sn, sp:Math.hypot(se,sn)};
}
function renderRadiacion(){
  const body = `<div class="field-card">
    <div class="field-inline2">
      ${fieldRow('Coord. Este de la estación','rd_e0',5000)}
      ${fieldRow('Coord. Norte de la estación','rd_n0',10000)}
    </div>
  </div>
  <div class="field-row"><label>Número de puntos a radiar</label>
    <div class="n-stepper"><button type="button" id="rdMinus">−</button><span class="n-val" id="rdNVal">${radN}</span><button type="button" id="rdPlus">+</button></div>
  </div>
  <div id="rdPoints"></div>
  <details class="field-card" style="margin-top:10px;"><summary style="cursor:pointer;font-weight:600;">Precisión de cada punto (σ, opcional)</summary>
    <div class="field-inline2">
      ${fieldRow(`σ azimut / dirección (${angleSystem==='cent'?'cc':'"'})`,'rd_saz',angleSystem==='cent'?15:5)}
      ${fieldRow('σ centrado estación + prisma (mm)','rd_sc',2)}
    </div>
    <div class="field-inline2">
      ${fieldRow('σ distancia: a (mm)','rd_sda',2)}
      ${fieldRow('σ distancia: b (ppm)','rd_sdb',2)}
    </div>
  </details>
  <button class="btn" id="btnRD" type="button">Calcular Coordenadas</button>
  <div id="resRD"></div>`;
  toolShell('radiacion','Levantamiento por radiación: desde una estación conocida, mide azimut y distancia a varios puntos para obtener sus coordenadas Este/Norte.', body);
  const draw = ()=>{
    let html='';
    for(let i=0;i<radN;i++){
      html += `<div class="station-block">
        <div class="st-label">Punto P${i+1}</div>
        ${angleFieldHTML(`rd_az_${i}`, 30+i*40, 'Azimut')}
        <div class="field-row"><label>Distancia (m)</label><input type="number" step="any" id="rd_d_${i}" value="${50+i*10}"></div>
      </div>`;
    }
    document.getElementById('rdPoints').innerHTML = html;
  };
  draw();
  document.getElementById('rdMinus').addEventListener('click', ()=>{ if(radN>1){radN--; document.getElementById('rdNVal').textContent=radN; draw();}});
  document.getElementById('rdPlus').addEventListener('click', ()=>{ if(radN<20){radN++; document.getElementById('rdNVal').textContent=radN; draw();}});
  document.getElementById('btnRD').addEventListener('click', ()=>{
    const E0=val('rd_e0'), N0=val('rd_n0'); const box=document.getElementById('resRD');
    if(isNaN(E0)||isNaN(N0)){ box.innerHTML=`<p class="err-msg">Completa la coordenada de la estación.</p>`; return; }
    const pts=[];
    for(let i=0;i<radN;i++){
      const az=readAngleField(`rd_az_${i}`), d=val(`rd_d_${i}`);
      if(isNaN(az)||isNaN(d)){ box.innerHTML=`<p class="err-msg">Completa azimut y distancia de todos los puntos.</p>`; return; }
      const rr = calcRadiacionPunto(E0,N0,az,d);
      pts.push({E:rr.E, N:rr.N, az, d});
    }
    const sg=['rd_saz','rd_sc','rd_sda','rd_sdb'].map(val), conSig=!sg.some(isNaN);
    if(conSig){ const sAz = angleSystem==='cent' ? sg[0]*Math.PI/200/10000 : sg[0]/206264.806;
      pts.forEach(p=>{ p.sig = calcSigmaRadiado(p.az, p.d, sAz, sg[2]/1000, sg[3], sg[1]/1000); }); }
    let trs='';
    pts.forEach((p,i)=>{ trs += `<tr><td>P${i+1}</td><td>${fmtAngle(p.az)}</td><td>${fmtNum(p.d,3)}</td><td>${fmtNum(p.E,3)}</td><td>${fmtNum(p.N,3)}</td>${conSig?`<td>${fmtNum(p.sig.se*1000,1)}</td><td>${fmtNum(p.sig.sn*1000,1)}</td><td><b>${fmtNum(p.sig.sp*1000,1)}</b></td>`:''}</tr>`; });
    box.innerHTML = `<div class="results" style="margin-top:14px;">
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Punto</th><th>Azimut</th><th>Dist.</th><th>Este</th><th>Norte</th>${conSig?'<th>σE mm</th><th>σN mm</th><th>σP mm</th>':''}</tr></thead><tbody>${trs}</tbody></table></div>
      ${conSig?`<p class="tool-blurb" style="margin-top:6px;">σP = √(σE² + σN²) (68 %); al 95 % multiplica por 2,45. El error transversal d·σAz crece con la distancia: el punto más lejano es el menos preciso. Fuente: Ghilani y Wolf, <i>Adjustment Computations</i> caps. 6–7.</p>`:''}
      <div class="plot-wrap">${svgRadiacion(E0,N0,pts)}</div>
    </div>`;

    const csvRows = ['nombre,este,norte,cota'];
    pts.forEach((p,i)=> csvRows.push(`P${i+1},${p.E},${p.N},`));
    if(conSig){ csvRows[0]+=',sigmaE_m,sigmaN_m,sigmaP_m'; pts.forEach((p,i)=>{ csvRows[i+1]+=`,${p.sig.se},${p.sig.sn},${p.sig.sp}`; }); }
    addCSVButton(box, 'radiacion.csv', csvRows.join('\n'));

    const btnGuardar = document.createElement('button');
    btnGuardar.type='button'; btnGuardar.className='btn-sm'; btnGuardar.style.marginTop='8px'; btnGuardar.style.marginLeft='8px';
    btnGuardar.textContent='💾 Guardar puntos en la Libreta';
    btnGuardar.addEventListener('click', ()=>{
      const grupoRad = 'Radiación ' + fechaCorta();
      pts.forEach((p,i)=> agregarPunto(`P${i+1}`, p.E, p.N, null, '', {grupo: grupoRad}));
      btnGuardar.textContent = `Guardado (${pts.length} puntos) ✓`;
    });
    box.appendChild(btnGuardar);
  });
}

const RENDERERS = { radiacion: renderRadiacion };
