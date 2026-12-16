"use strict";
/* Herramienta «Chequeo de Estación Total»: formulario, cálculo y diagrama.
   Generado a partir del index.html monolítico de topocalc. */
function svgEstacionEDM(distAB,distBC,distAC,r){
  const K=svgKit(), cb='var(--blueprint)', cs='var(--success)', ci='var(--ink)';
  K.list([[{k:'K',c:'var(--accent)',v:`${fmtNum(r.K*1000,1)} mm`},{k:'AB',c:cb,v:`${fmtNum(distAB,4)} m`},{k:'BC',c:cs,v:`${fmtNum(distBC,4)} m`},{k:'AC',c:ci,v:`${fmtNum(distAC,4)} m`}]]);
  const x0=45, W=230, y=106, tot=Math.max(distAB+distBC,1e-9), xA=x0, xB=x0+distAB/tot*W, xC=x0+W;
  K.line(xA,y,xC,y,'var(--ink-soft)',{sw:1.2,noObs:false});
  const dim=(xa,xb,yy,col,t)=>{ K.line(xa,yy,xb,yy,col,{sw:1}); [xa,xb].forEach(x=>K.line(x,yy-2.5,x,yy+2.5,col,{sw:0.9,noObs:false})); if(xb-xa>8) K.lineLabel(xa,yy,xb,yy,t,4.5,col,{out:[0,1],extras:[0,2]}); };
  dim(xA,xB,y+14,cb,'AB'); dim(xB,xC,y+14,cs,'BC'); dim(xA,xC,y-22,ci,'AC');
  [xA,xB,xC].forEach(x=>K.dot(x,y,'var(--ink-soft)',2.2));
  const lowB=(xB-xA<9||xC-xB<9);
  K.pointLabel('A',xA,y,4.5,'var(--ink-soft)',{dir:[0,-1],omit:false,rmin:4,rmax:10});
  K.pointLabel('B',xB,y,4.5,'var(--ink-soft)',{dir:[0,-1],omit:false,rmin:lowB?9:4,rmax:14});
  K.pointLabel('C',xC,y,4.5,'var(--ink-soft)',{dir:[0,-1],omit:false,rmin:4,rmax:10});
  return K.svg();
}
/* Calibración del distanciómetro por mínimos cuadrados (Ghilani y Wolf, Adjustment Computations §11.12).
   modo 'base': distancias conocidas de una línea base → Dcorr = Dmed + K + s·Dmed (recta ajustada).
   modo 'comb': puntos colineales P1…Pn medidos en todas las combinaciones → incógnitas x2…xn y K (Dmed = xj − xi − K). */
function ceParse(txt){ return txt.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).map(l=>(l.includes(';')?l.split(';'):l.split(/\s+/)).map(x=>x.trim()).filter(Boolean)); }
function ceLS(A, L){
  const At=pmT(A), Q=pmInv(pmMul(At,A)); if(!Q) return null;
  const X=pmMul(Q,pmMul(At,L.map(x=>[x]))).map(x=>x[0]);
  const v=A.map((f,i)=>f.reduce((q,a,k)=>q+a*X[k],0)-L[i]), r=A.length-X.length;
  const S0 = r>0 ? Math.sqrt(v.reduce((q,x)=>q+x*x,0)/r) : NaN;
  return {X, v, r, S0, sX:Q.map((f,i)=>S0*Math.sqrt(f[i]))};
}
function calcCalibracionEDM(modo, filas){
  if(modo==='base'){
    const d=filas.map(f=>({ref:parseFloat(String(f[0]).replace(',','.')), med:parseFloat(String(f[1]).replace(',','.'))}));
    if(d.length<3 || d.some(x=>!(x.ref>0&&x.med>0))) return {error:'Ingresa al menos 3 líneas «distancia conocida ; distancia medida».'};
    const ls=ceLS(d.map(x=>[1, x.med]), d.map(x=>x.ref-x.med)); if(!ls) return {error:'Las distancias deben ser distintas entre sí.'};
    return {modo, K:ls.X[0], s:ls.X[1], sK:ls.sX[0], ss:ls.sX[1], S0:ls.S0, r:ls.r,
      filas:d.map((x,i)=>({t:`${fmtNum(x.ref,4)} m`, med:x.med, corr:x.med+ls.X[0]+ls.X[1]*x.med, v:ls.v[i]}))};
  }
  const nombres=[]; const add=p=>{ if(!nombres.includes(p)) nombres.push(p); };
  const d=[]; for(const f of filas){ if(f.length<3) return {error:`Línea incompleta: «${f.join(' ; ')}». Formato: desde ; hasta ; distancia.`}; add(f[0]); add(f[1]); d.push({i:f[0], j:f[1], med:parseFloat(String(f[2]).replace(',','.'))}); }
  if(nombres.length<3) return {error:'Se necesitan al menos 3 puntos colineales.'};
  if(d.some(x=>!(x.med>0))) return {error:'Hay una distancia no válida.'};
  // orden de los puntos a lo largo de la línea: el primero que aparece es el origen; el orden lo da la distancia medida desde él
  const o=nombres[0], dist0=p=>{ if(p===o) return 0; const x=d.find(x=>(x.i===o&&x.j===p)||(x.j===o&&x.i===p)); return x?x.med:NaN; };
  if(nombres.some(p=>isNaN(dist0(p)))) return {error:`Mide la distancia desde ${o} a todos los demás puntos (método de todas las combinaciones).`};
  const ord=nombres.slice().sort((a,b)=>dist0(a)-dist0(b)), col={}; ord.slice(1).forEach((p,k)=>col[p]=k);
  const u=ord.length; // (n−1) posiciones + K
  const A=d.map(x=>{ const f=new Array(u).fill(0); const [a,b]= ord.indexOf(x.i)<ord.indexOf(x.j) ? [x.i,x.j] : [x.j,x.i];
    if(b in col) f[col[b]]+=1; if(a in col) f[col[a]]-=1; f[u-1]=-1; return f; });
  if(d.length<=u) return {error:`Faltan medidas: hay ${u} incógnitas y ${d.length} distancias. Con n puntos mide las n(n−1)/2 combinaciones.`};
  const ls=ceLS(A, d.map(x=>x.med)); if(!ls) return {error:'No se pudo resolver: revisa que todos los puntos estén conectados.'};
  return {modo, K:ls.X[u-1], sK:ls.sX[u-1], S0:ls.S0, r:ls.r, ord, pos:[0,...ls.X.slice(0,u-1)],
    filas:d.map((x,i)=>({t:`${x.i}–${x.j}`, med:x.med, corr:x.med+ls.X[u-1], v:ls.v[i]}))};
}
function renderChequeoEstacion(){
  const body = `<div class="field-card">
    <h3>Colimación horizontal e índice vertical (2 caras)</h3>
    <h4 style="margin-top:6px;">Cara Izquierda (CI / directa)</h4>
    ${angleFieldHTML('ce_hzfl', 84.3025, 'Lectura horizontal a la mira, CI')}
    ${angleFieldHTML('ce_zfl', 89.5514, 'Lectura vertical (cenital) a la mira, CI')}
    <h4 style="margin-top:14px;">Cara Derecha (CD / inversa)</h4>
    ${angleFieldHTML('ce_hzfr', 264.3115, 'Lectura horizontal a la mira, CD')}
    ${angleFieldHTML('ce_zfr', 270.4450, 'Lectura vertical (cenital) a la mira, CD')}
    <h3 style="margin-top:18px;">Constante aditiva del EDM (línea base A–B–C colineal)</h3>
    ${fieldRow('Distancia medida A–B (m)','ce_ab',50.0125)}
    ${fieldRow('Distancia medida B–C (m)','ce_bc',50.0089)}
    ${fieldRow('Distancia medida A–C (m)','ce_ac',100.0175)}
    <button class="btn" id="btnCE" type="button">Calcular</button>
    <div id="resCE"></div>
  </div>
  <div class="field-card" style="margin-top:12px;">
    <h3>Calibración del distanciómetro por mínimos cuadrados</h3>
    <div class="field-row"><label for="ce_modo">Método</label><select id="ce_modo">
      <option value="comb" selected>Puntos colineales, todas las combinaciones (sin distancias conocidas)</option>
      <option value="base">Línea base con distancias conocidas (constante + factor de escala)</option></select></div>
    <div class="field-row"><label for="ce_txt" id="ce_lbl"></label><textarea id="ce_txt" rows="7" style="padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;"></textarea></div>
    <button class="btn" id="btnCal" type="button">Calibrar</button>
    <div id="resCal"></div>
  </div>${vrDatosHtml('chequeoEstacion')}`;
  toolShell('chequeoEstacion','Chequeo completo de una estación total: colimación horizontal e índice vertical por dos caras (igual que en un teodolito), más la constante aditiva del EDM a partir de tres puntos colineales A, B y C medidos con el propio instrumento (K=(AB+BC)−AC, sin necesidad de una línea base externa calibrada). Incluye calibración por mínimos cuadrados con todas las combinaciones o con línea base conocida.', body, ['CI','CD','ZI','ZD','C','i','EDM','K']);
  vrWire();
  const CE_EJ={comb:'A; B; 50,0042\nA; C; 120,0061\nA; D; 200,0057\nB; C; 70,0068\nB; D; 150,0059\nC; D; 80,0045',
    base:'50,0000; 50,0031\n120,0000; 120,0018\n200,0000; 199,9997\n350,0000; 349,9958\n500,0000; 499,9925'};
  const CE_LBL={comb:'Una por línea: desde ; hasta ; distancia medida (m)', base:'Una por línea: distancia conocida ; distancia medida (m)'};
  const ceModo=document.getElementById('ce_modo');
  const ceSet=()=>{ document.getElementById('ce_txt').value=CE_EJ[ceModo.value]; document.getElementById('ce_lbl').textContent=CE_LBL[ceModo.value]; };
  ceModo.addEventListener('change', ceSet); ceSet();
  document.getElementById('btnCal').addEventListener('click', ()=>{
    const box=document.getElementById('resCal'), r=calcCalibracionEDM(ceModo.value, ceParse(document.getElementById('ce_txt').value));
    if(r.error){ box.innerHTML=`<p class="err-msg">${r.error}</p>`; return; }
    const okK=Math.abs(r.K)<=0.005, okS = r.modo==='base' ? Math.abs(r.s*1e6)<=10 : true;
    const pill=(ok,t1,t2)=>`<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${ok?t1:t2}</span>`;
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      <div class="result-row"><span class="k">Constante aditiva K (se suma a cada medida)</span><span class="v accent big">${r.K>=0?'+':''}${fmtNum(r.K*1000,1)} ± ${fmtNum(r.sK*1000,1)} mm</span></div>
      ${r.modo==='base'?`<div class="result-row"><span class="k">Factor de escala s</span><span class="v accent">${r.s>=0?'+':''}${fmtNum(r.s*1e6,1)} ± ${fmtNum(r.ss*1e6,1)} ppm</span></div>`:''}
      <div class="result-row"><span class="k">Diagnóstico</span><span class="v">${pill(okK&&okS,'Dentro de tolerancia (K ≤ 5 mm'+(r.modo==='base'?', s ≤ 10 ppm':'')+')','Fuera de tolerancia: ingresar la corrección en el equipo o enviarlo a calibrar')}</span></div>
      <div class="result-row"><span class="k">Redundancia r · S₀ (residuo típico)</span><span class="v">${r.r} · ${isFinite(r.S0)?fmtNum(r.S0*1000,1)+' mm':'—'}</span></div>
      <div class="table-wrap" style="margin-top:8px;"><table class="data-table"><thead><tr><th>${r.modo==='base'?'Conocida':'Tramo'}</th><th>Medida</th><th>Corregida</th><th>v (mm)</th></tr></thead><tbody>${r.filas.map(f=>`<tr><td>${f.t}</td><td>${fmtNum(f.med,4)}</td><td>${fmtNum(f.corr,4)}</td><td>${fmtNum(f.v*1000,1)}</td></tr>`).join('')}</tbody></table></div>
      ${r.modo==='comb'?`<p class="tool-blurb" style="margin-top:6px;">Posiciones ajustadas sobre la línea: ${r.ord.map((p,i)=>`${p} = ${fmtNum(r.pos[i],4)} m`).join(' · ')}.</p>`:''}
      <p class="tool-blurb" style="margin-top:6px;">Corrección: D = Dmedida + K${r.modo==='base'?' + s·Dmedida':''}. Fuente: Ghilani y Wolf, <i>Adjustment Computations</i> §11.12.</p>
    </div>`;
  });
  document.getElementById('btnCE').addEventListener('click', ()=>{
    const hzFL=readAngleField('ce_hzfl'), hzFR=readAngleField('ce_hzfr'), zFL=readAngleField('ce_zfl'), zFR=readAngleField('ce_zfr');
    const ab=val('ce_ab'), bc=val('ce_bc'), ac=val('ce_ac');
    const box=document.getElementById('resCE');
    if([hzFL,hzFR,zFL,zFR,ab,bc,ac].some(isNaN)){ box.innerHTML=`<p class="err-msg">Completa las lecturas angulares y las tres distancias.</p>`; return; }
    const rAng = calcDosCaras(hzFL,hzFR,zFL,zFR);
    const rEdm = calcConstanteEDM(ab,bc,ac);
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      <div class="result-row"><span class="k">Error de colimación horizontal (C)</span><span class="v accent big">${fmtNum(rAng.Csec,1)}"</span></div>
      <div class="result-row"><span class="k">Diagnóstico colimación</span><span class="v" style="color:${rAng.okC?'inherit':'var(--accent)'}">${rAng.okC?'Dentro de tolerancia (≤20")':'Fuera de tolerancia, requiere ajuste'}</span></div>
      <div class="result-row"><span class="k">Error de índice vertical (i)</span><span class="v accent big">${fmtNum(rAng.isec,1)}"</span></div>
      <div class="result-row"><span class="k">Diagnóstico índice vertical</span><span class="v" style="color:${rAng.okI?'inherit':'var(--accent)'}">${rAng.okI?'Dentro de tolerancia (≤20")':'Fuera de tolerancia, requiere ajuste'}</span></div>
      <div class="plot-wrap">${svgTeodolitoDosCaras(hzFL,hzFR,zFL,zFR,rAng)}</div>
      <div class="result-row" style="margin-top:14px;"><span class="k">Constante aditiva del EDM (K)</span><span class="v accent big">${fmtNum(rEdm.K*1000,1)} mm</span></div>
      <div class="result-row"><span class="k">Diagnóstico EDM</span><span class="v" style="color:${rEdm.ok?'inherit':'var(--accent)'}">${rEdm.ok?'Dentro de tolerancia (≤5 mm)':'Fuera de tolerancia, requiere corrección en el equipo'}</span></div>
      <div class="plot-wrap">${svgEstacionEDM(ab,bc,ac,rEdm)}</div>
    </div>`;
  });
}

const RENDERERS = { chequeoEstacion: renderChequeoEstacion };
