"use strict";
/* Herramienta «Propagación de Errores»: σ de una magnitud calculada a partir de medidas con error.
   σ_Z = √Σ(∂Z/∂xᵢ · σᵢ)²  (medidas independientes).
   Base: Wolf & Ghilani, Topografía 14.ª ed., §3.17 · Ghilani & Wolf, Adjustment Computations 4.ª ed., caps. 6–7, §9.4. */

const PE_TA = 'padding:9px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);width:100%;font-family:var(--font-mono);resize:vertical;';
/* σ angular en la unidad del sistema activo → radianes */
function peSigRad(s){ return angleSystem==='cent' ? s*Math.PI/200/10000 : s/206264.806; }
function peUA(){ return angleSystem==='cent' ? 'cc' : '"'; }
/* Cada plantilla: campos [id, etiqueta, valor por defecto, tipo] y calc(v) → {Z, uni, terms:[{k, d, s}]} con d = ∂Z/∂x y s = σ (en unidades base). */
const PE_PLANT = {
  suma: {nombre:'Suma o diferencia de medidas (Z = a ± b ± c …)', calc:null},
  serie: {nombre:'Serie de n medidas iguales (cinta, ángulos de una poligonal)',
    campos:[['n','N.º de medidas n',9],['s','σ de cada medida',0.005]],
    calc:v=>({Z:NaN, uni:'', terms:[{k:`${v.n} × σ (σ√n)`, d:Math.sqrt(v.n), s:v.s}]})},
  area: {nombre:'Área de un rectángulo (A = a·b)',
    campos:[['a','Lado a (m)',152.25],['sa','σ a (m)',0.02],['b','Lado b (m)',73.48],['sb','σ b (m)',0.015]],
    calc:v=>({Z:v.a*v.b, uni:'m²', terms:[{k:'Lado a (∂A/∂a = b)', d:v.b, s:v.sa},{k:'Lado b (∂A/∂b = a)', d:v.a, s:v.sb}]})},
  trig: {nombre:'Desnivel trigonométrico (Δh = S·cos z + hi − hp)',
    campos:[['S','Distancia inclinada S (m)',412.53],['sS','σ S (m)',0.005],['z','ang:Ángulo cenital z',86.5],['sz','sang:σ z',5],['hi','Altura instrumento hi (m)',1.55],['shi','σ hi (m)',0.003],['hp','Altura prisma hp (m)',1.8],['shp','σ hp (m)',0.005]],
    calc:v=>({Z:v.S*Math.cos(v.z)+v.hi-v.hp, uni:'m', terms:[{k:'Distancia S (∂ = cos z)', d:Math.cos(v.z), s:v.sS},{k:'Cenital z (∂ = −S·sin z)', d:-v.S*Math.sin(v.z), s:v.sz},{k:'Altura instrumento', d:1, s:v.shi},{k:'Altura prisma', d:-1, s:v.shp}]})},
  rad: {nombre:'Punto radiado (E = E₀ + d·sin Az ; N = N₀ + d·cos Az)',
    campos:[['d','Distancia horizontal d (m)',250],['sd','σ d (m)',0.004],['az','ang:Azimut Az',38.25],['saz','sang:σ Az',5],['sc','σ centrado estación (m)',0.002]],
    calc:v=>({Z:NaN, uni:'m', pos:true, terms:[{k:'Distancia (radial)', d:1, s:v.sd},{k:'Azimut (transversal: d·σAz)', d:v.d, s:v.saz},{k:'Centrado E y N', d:Math.SQRT2, s:v.sc}],
      E:[{d:Math.sin(v.az), s:v.sd},{d:v.d*Math.cos(v.az), s:v.saz},{d:1,s:v.sc}], N:[{d:Math.cos(v.az), s:v.sd},{d:-v.d*Math.sin(v.az), s:v.saz},{d:1,s:v.sc}]})}
};
function calcPropagacion(terms){
  const T=terms.map(t=>({...t, c:Math.pow(t.d*t.s,2)})), sum=T.reduce((s,t)=>s+t.c,0);
  T.forEach(t=>t.pct=sum>0?t.c/sum*100:0);
  return {T, sigma:Math.sqrt(sum)};
}
function peBarras(T){
  const W=320, H=18+T.length*18; let s=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">`;
  T.forEach((t,i)=>{ const y=8+i*18, w=Math.max(1,t.pct/100*170);
    s+=`<text x="4" y="${y+9}" fill="var(--ink)">${t.k.length>34?t.k.slice(0,33)+'…':t.k}</text><rect x="140" y="${y}" width="${w}" height="12" rx="2" fill="${t.pct===Math.max(...T.map(q=>q.pct))?'var(--accent)':'var(--blueprint)'}" fill-opacity=".8"/><text x="${144+w}" y="${y+9}" fill="var(--ink-soft)">${fmtNumTrim(t.pct,1)} %</text>`; });
  return s+'</svg>';
}
function renderPropagacionErrores(){
  const body=`<div class="field-card">
    <div class="field-row"><label for="pe_tipo">Caso</label><select id="pe_tipo">${Object.entries(PE_PLANT).map(([k,p])=>`<option value="${k}"${k==='trig'?' selected':''}>${p.nombre}</option>`).join('')}</select></div>
    <div id="pe_campos"></div>
    <button class="btn" id="btnPE" type="button">Calcular</button>
    <div id="resPE"></div></div>`;
  toolShell('propagacionErrores','Cuánto error hereda un resultado calculado (suma de tramos, área, desnivel trigonométrico, punto radiado) a partir de la precisión de cada medida, y qué medida aporta más. Sirve para decidir qué medir con más cuidado.', body);
  const sel=document.getElementById('pe_tipo'), cont=document.getElementById('pe_campos');
  const dibujar=()=>{ const p=PE_PLANT[sel.value];
    if(sel.value==='suma'){ cont.innerHTML=`<div class="field-row"><label for="pe_suma">Una medida por línea: <b>valor ; σ</b> (use signo − para restar)</label>
      <textarea id="pe_suma" rows="5" style="${PE_TA}">125,432; 0,005\n98,117; 0,004\n-45,210; 0,006</textarea></div>`; return; }
    cont.innerHTML='<div class="field-inline2">'+p.campos.map(([id,lab,def])=>{
      if(lab.startsWith('ang:')) return fieldRow(lab.slice(4)+' '+angleSimpleLabel(),'pe_'+id,angleSimpleDefault(def));
      if(lab.startsWith('sang:')) return fieldRow(lab.slice(5)+` (${peUA()})`,'pe_'+id, angleSystem==='cent'?Math.round(def/0.324):def);
      return fieldRow(lab,'pe_'+id,def); }).join('')+'</div>'; };
  sel.addEventListener('change',()=>{ dibujar(); document.getElementById('resPE').innerHTML=''; }); dibujar();
  document.getElementById('btnPE').addEventListener('click',()=>{
    const box=document.getElementById('resPE'), tipo=sel.value, p=PE_PLANT[tipo];
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    let out, Z=NaN, uni='m', extra='', sigFinal=NaN;
    if(tipo==='suma'){
      const F=document.getElementById('pe_suma').value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>l.split(/[;\t]+|\s+/).filter(Boolean).map(x=>parseFloat(x.replace(',','.'))));
      if(!F.length||F.some(f=>f.length<2||f.some(isNaN))){ box.innerHTML='<p class="err-msg">Cada línea: «valor ; σ».</p>'; return; }
      Z=F.reduce((s,f)=>s+f[0],0); out=calcPropagacion(F.map((f,i)=>({k:`Medida ${i+1} (${fmtNumTrim(f[0],4)})`, d:Math.sign(f[0])||1, s:f[1]})));
    } else {
      const v={}; let malo=false;
      p.campos.forEach(([id,lab])=>{ let x=val('pe_'+id); if(isNaN(x)) malo=true;
        if(lab.startsWith('ang:')) x=readAngleSimple('pe_'+id)*Math.PI/180; else if(lab.startsWith('sang:')) x=peSigRad(x); v[id]=x; });
      if(malo){ box.innerHTML='<p class="err-msg">Completa todos los campos.</p>'; return; }
      const c=p.calc(v); Z=c.Z; uni=c.uni; out=calcPropagacion(c.terms);
      if(tipo==='serie') extra=rr('σ total = σ·√n', '± '+fmtNum(out.sigma,4), 'accent big');
      if(c.pos){ const sE=calcPropagacion(c.E).sigma, sN=calcPropagacion(c.N).sigma;
        sigFinal=Math.hypot(sE,sN); extra=rr('Este E − E₀', fmtNum(v.d*Math.sin(v.az),3)+' m')+rr('Norte N − N₀', fmtNum(v.d*Math.cos(v.az),3)+' m')+rr('σE', '± '+fmtNum(sE*1000,1)+' mm')+rr('σN', '± '+fmtNum(sN*1000,1)+' mm')+rr('σ posición = √(σE² + σN²)', '± '+fmtNum(Math.hypot(sE,sN)*1000,1)+' mm','accent big'); }
    }
    const tr=out.T.map(t=>`<tr><td>${t.k}</td><td>${fmtNumTrim(t.d,6)}</td><td>${fmtNumTrim(t.s,8)}</td><td>${fmtNum(Math.abs(t.d*t.s),5)}</td><td>${fmtNumTrim(t.pct,1)} %</td></tr>`).join('');
    const mayor=out.T.reduce((a,b)=>b.pct>a.pct?b:a);
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${isFinite(Z)?rr('Resultado Z', fmtNum(Z, uni==='m²'?2:4)+' '+uni):''}
      ${extra|| rr('σ de Z = √Σ(∂Z/∂x · σ)²', '± '+fmtNum(out.sigma, uni==='m²'?3:4)+' '+uni, 'accent big')}
      ${rr('E95 = 1,9599σ', '± '+fmtNum(1.9599*(isFinite(sigFinal)?sigFinal:out.sigma), uni==='m²'?3:4)+' '+uni)}
      ${rr('Término que más aporta', `${mayor.k} · ${fmtNumTrim(mayor.pct,1)} %`)}
      <div class="plot-wrap">${peBarras(out.T)}</div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Medida</th><th>∂Z/∂x</th><th>σ</th><th>|∂Z/∂x·σ|</th><th>Aporte</th></tr></thead><tbody>${tr}</tbody></table></div>
      <p class="hint" style="margin-top:8px;">Los σ angulares se pasan a radianes antes de multiplicar por la derivada (1" = 1/206 264,8 rad · 1cc = π/2 000 000 rad). Se suponen medidas independientes. Fuentes: Wolf y Ghilani, <i>Topografía</i> §3.17 · Ghilani y Wolf, <i>Adjustment Computations</i> caps. 6–7 y §9.4.</p>
    </div>`;
  });
}
const RENDERERS = { propagacionErrores: renderPropagacionErrores };
