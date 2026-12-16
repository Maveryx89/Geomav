"use strict";
/* Herramienta «Cierres de Circuito GNSS»: cierre de un circuito de vectores ΔX ΔY ΔZ y comparación de líneas base repetidas.
   Base: Wolf & Ghilani, Topografía 14.ª ed., §14.5.3–14.5.4 (ec. 14.3–14.4, tablas 14.4 y 14.7) ·
   Ghilani & Wolf, Adjustment Computations 4.ª ed., §17.7. */

const CG_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';
const CG_GRADOS = [['AA',0.01],['A',0.1],['B',1],['C-1',10],['C-2-I',20],['C-2-II',50],['C-3',100]];   // Wolf tabla 14.4 (FGCS)
function cgCampos(l){ return (l.includes(';') ? l.split(';') : l.split(/\t+|\s+/)).map(s=>s.trim()).filter(s=>s!==''); }
function cgNum(s){ return parseFloat(String(s).replace(',','.')); }
function cgParse(txt){ const o=[], err=[];
  txt.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).forEach(l=>{ const c=cgCampos(l), v=c.slice(2,5).map(cgNum);
    if(c.length<5||v.some(isNaN)) err.push(l); else o.push({de:c[0], a:c[1], d:v}); });
  return {o,err}; }
/* Encadena los vectores en el orden dado; invierte el que viene al revés (su «hasta» coincide con el punto actual). */
function calcCierreGNSS(vs){
  if(vs.length<3) return {error:'Un circuito necesita al menos 3 vectores.'};
  const usados=[]; let act=vs[0].de, inv=0;
  for(const v of vs){
    if(v.de===act){ usados.push({...v, s:1}); act=v.a; }
    else if(v.a===act){ usados.push({...v, s:-1, de:v.a, a:v.de}); act=v.de; inv++; }
    else return {error:`El vector ${v.de}→${v.a} no continúa desde ${act}. Ordena los vectores siguiendo el circuito.`};
  }
  if(act!==vs[0].de) return {error:`El circuito no vuelve al inicio: termina en ${act} y empezó en ${vs[0].de}.`};
  const c=[0,1,2].map(k=>usados.reduce((s,u)=>s+u.s*u.d[k],0));
  const lc=Math.hypot(...c), L=usados.reduce((s,u)=>s+Math.hypot(...u.d),0);
  return {usados, c, lc, L, ppm:lc/L*1e6, razon:L/lc, inv, ruta:usados.map(u=>u.de).join('')+usados[0].de};
}
function calcLineaRepetida(a,b){
  const L=Math.hypot(...a), d=[0,1,2].map(k=>a[k]-b[k]);
  return {L, d, ppm:d.map(x=>Math.abs(x)/L*1e6), dl:Math.hypot(...d), ppmT:Math.hypot(...d)/L*1e6};
}
function renderCierreGNSS(){
  const ej='A; C; 11644,2232; 3601,2165; 3399,2550\nC; B; -3960,5442; 6681,2467; 7279,0148\nB; D; -11167,6076; -394,5204; -907,9593\nD; E; -1837,7459; -6253,8534; -6596,6697\nE; A; 5321,7164; -3634,0754; -3173,6652';
  const pill=(ok,t)=>`<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${t}</span>`;
  const body=`<div class="field-card">
    <h3>Cierre de circuito</h3>
    <div class="field-row"><label for="cg_vec">Un vector por línea, en el orden del circuito: <b>desde ; hasta ; ΔX ; ΔY ; ΔZ</b></label>
      <textarea id="cg_vec" rows="6" style="${CG_TA}">${ej}</textarea>
      <span class="hint">Si un vector está medido al revés se invierte solo. No incluyas líneas base triviales. Ejemplo: Wolf §14.5.4, circuito ACBDEA (0,0505 m · 0,99 ppm).</span></div>
    <div class="field-row"><label for="cg_grado">Grado exigido (FGCS, Wolf tabla 14.4)</label><select id="cg_grado">${CG_GRADOS.map(([g,p])=>`<option value="${p}"${g==='B'?' selected':''}>${g} · ${fmtNumTrim(p,2)} ppm · 1:${fmtNumTrim(1e6/p,0)}</option>`).join('')}</select></div>
    <button class="btn" id="btnCG" type="button">Calcular cierre</button>
    <div id="resCG"></div></div>
  <div class="field-card">
    <h3>Línea base medida dos veces</h3>
    <div class="field-inline2">${fieldRow('1.ª ΔX','cr_x1',1116.4577)}${fieldRow('2.ª ΔX','cr_x2',1116.4523)}</div>
    <div class="field-inline2">${fieldRow('1.ª ΔY','cr_y1',4596.1553)}${fieldRow('2.ª ΔY','cr_y2',4596.1610)}</div>
    <div class="field-inline2">${fieldRow('1.ª ΔZ','cr_z1',4355.9141)}${fieldRow('2.ª ΔZ','cr_z2',4355.9062)}</div>
    <button class="btn" id="btnCR" type="button">Comparar</button>
    <div id="resCR"></div></div>`;
  toolShell('cierreGNSS','Control de calidad de un levantamiento GNSS estático antes del ajuste: cierre de un circuito de líneas base (suma algebraica de ΔX, ΔY, ΔZ) en ppm, y diferencia entre dos mediciones de la misma línea base, comparados con los grados de precisión FGCS.', body);
  const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
  document.getElementById('btnCG').addEventListener('click',()=>{
    const box=document.getElementById('resCG'), P=cgParse(document.getElementById('cg_vec').value), lim=parseFloat(document.getElementById('cg_grado').value);
    if(P.err.length){ box.innerHTML=`<p class="err-msg">No se entendieron: ${P.err.map(e=>'«'+e+'»').join(', ')}</p>`; return; }
    const r=calcCierreGNSS(P.o); if(r.error){ box.innerHTML=`<p class="err-msg">${r.error}</p>`; return; }
    const ok=r.ppm<=lim;
    const tr=r.usados.map(u=>`<tr><td>${u.de}→${u.a}${u.s<0?' (inv.)':''}</td><td>${fmtNum(u.s*u.d[0],4)}</td><td>${fmtNum(u.s*u.d[1],4)}</td><td>${fmtNum(u.s*u.d[2],4)}</td><td>${fmtNum(Math.hypot(...u.d),3)}</td></tr>`).join('');
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('Circuito', r.ruta+(r.inv?` · ${r.inv} vector(es) invertido(s)`:''))}
      ${rr('Cierres cX · cY · cZ', `${fmtNum(r.c[0],4)} · ${fmtNum(r.c[1],4)} · ${fmtNum(r.c[2],4)} m`)}
      ${rr('Error de cierre lc = √(cX²+cY²+cZ²)', fmtNum(r.lc,4)+' m','accent')}
      ${rr('Longitud del circuito', fmtNum(r.L,3)+' m')}
      ${rr('Cierre relativo', fmtNum(r.ppm,2)+' ppm · 1:'+fmtNumTrim(r.razon,0),'accent big')}
      ${rr('Grado exigido ('+fmtNumTrim(lim,2)+' ppm)', pill(ok, ok?'Cumple':'No cumple: revisar líneas base del circuito'))}
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Vector</th><th>ΔX</th><th>ΔY</th><th>ΔZ</th><th>Long.</th></tr></thead><tbody>${tr}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Si un circuito no cierra, calcula los circuitos vecinos: la línea base común a todos los que fallan es la sospechosa (Wolf §14.5.4). El ppm no reemplaza los demás criterios FGCS ni el ajuste MMC de la red.</p>
    </div>`;
  });
  document.getElementById('btnCR').addEventListener('click',()=>{
    const box=document.getElementById('resCR'), ids=['x1','y1','z1','x2','y2','z2'].map(i=>val('cr_'+i));
    if(ids.some(isNaN)){ box.innerHTML='<p class="err-msg">Completa las 6 componentes.</p>'; return; }
    const r=calcLineaRepetida(ids.slice(0,3), ids.slice(3)), lim=parseFloat(document.getElementById('cg_grado').value), ok=r.ppmT<=lim;
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('Longitud de la línea base', fmtNum(r.L,3)+' m')}
      ${['X','Y','Z'].map((c,k)=>rr(`Diferencia Δ${c}`, `${fmtNum(r.d[k],4)} m · ${fmtNum(r.ppm[k],2)} ppm`)).join('')}
      ${rr('Diferencia total', fmtNum(r.dl,4)+' m · '+fmtNum(r.ppmT,2)+' ppm','accent big')}
      ${rr('Grado exigido ('+fmtNumTrim(lim,2)+' ppm)', `<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${ok?'Cumple':'No cumple'}</span>`)}
      <p class="hint" style="margin-top:8px;">ppm de cada componente = |diferencia| / longitud × 10⁶ (Wolf §14.5.3, tabla 14.7: ej. línea AF 0,84 · 0,88 · 1,23 ppm).</p>
    </div>`;
  });
}
const RENDERERS = { cierreGNSS: renderCierreGNSS };
