"use strict";
/* Herramienta «Error Esperado de Ángulo y Distancia»: σ a priori de un ángulo horizontal y de una distancia MED,
   útil para fijar pesos (1/σ²) en un ajuste y para elegir cuántas repeticiones hacer.
   Base: Ghilani & Wolf, Adjustment Computations 4.ª ed., cap. 7: ec. 7.7 (DIN 18723), 7.10 (centrado prisma),
   7.21 (centrado instrumento), 7.24 (nivelación), §7.12 (MED). */

const EA_RHO = 206264.806;
function calcErrorAngulo(o){
  // o: D1, D2 (m), alfa (rad), n, sDIN ("), st, si (m), sens ("/div), frac (div), zb, zf (rad cenitales)
  const D3=Math.sqrt(o.D1*o.D1+o.D2*o.D2-2*o.D1*o.D2*Math.cos(o.alfa));
  const T=[
    {k:'Puntería y lectura (DIN 18723): 2·σDIN/√n', s:2*o.sDIN/Math.sqrt(o.n)},
    {k:'Centrado de prismas: √(D1²+D2²)/(D1·D2)·σt·ρ', s:Math.sqrt(o.D1*o.D1+o.D2*o.D2)/(o.D1*o.D2)*o.st*EA_RHO},
    {k:'Centrado del instrumento: D3/(D1·D2)·σi/√2·ρ', s:D3/(o.D1*o.D2)*o.si/Math.SQRT2*EA_RHO},
    {k:'Nivelación: √((f·tan vb)²+(f·tan vf)²)/√n', s:Math.hypot(o.sens*o.frac*Math.tan(Math.PI/2-o.zb), o.sens*o.frac*Math.tan(Math.PI/2-o.zf))/Math.sqrt(o.n)}
  ];
  const tot=Math.sqrt(T.reduce((s,t)=>s+t.s*t.s,0)); T.forEach(t=>t.pct=tot>0?t.s*t.s/(tot*tot)*100:0);
  return {T, tot, D3};
}
function calcErrorDistancia(o){
  // o: D (m), si, st (m), a (mm), b (ppm)
  const T=[
    {k:'Centrado del instrumento σi', s:o.si},
    {k:'Centrado del prisma σt', s:o.st},
    {k:'Constante del MED a', s:o.a/1000},
    {k:'Proporcional b·ppm·D', s:o.b*1e-6*o.D}
  ];
  const tot=Math.sqrt(T.reduce((s,t)=>s+t.s*t.s,0)); T.forEach(t=>t.pct=tot>0?t.s*t.s/(tot*tot)*100:0);
  return {T, tot};
}
function eaTabla(T, fmt){ return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Fuente</th><th>σ</th><th>Aporte</th></tr></thead><tbody>${T.map(t=>`<tr><td>${t.k}</td><td>± ${fmt(t.s)}</td><td>${fmtNumTrim(t.pct,1)} %</td></tr>`).join('')}</tbody></table></div>`; }
function renderErrorAnguloDistancia(){
  const cent=angleSystem==='cent', uA=cent?'cc':'"';
  const body=`<div class="field-card">
    <h3>Ángulo horizontal</h3>
    <div class="field-inline2">${fieldRow('Distancia atrás D1 (m)','ea_d1',76.2)}${fieldRow('Distancia adelante D2 (m)','ea_d2',137.2)}</div>
    <div class="field-inline2">${fieldRow('Ángulo medido '+angleSimpleLabel(),'ea_alfa',angleSimpleDefault(50))}${fieldRow('N.º de repeticiones n (pares de caras)','ea_n',6,{step:1})}</div>
    <div class="field-inline2">${fieldRow('Precisión DIN 18723 del equipo (")','ea_din',5)}${fieldRow('σ centrado prisma (mm)','ea_st',1)}</div>
    <div class="field-inline2">${fieldRow('σ centrado instrumento (mm)','ea_si',1.5)}${fieldRow('Sensibilidad nivel ("/div)','ea_sens',30)}</div>
    <div class="field-inline2">${fieldRow('Calado dentro de (div)','ea_frac',0.3)}${fieldRow('Cenital atrás '+angleSimpleLabel(),'ea_zb',angleSimpleDefault(80))}</div>
    <div class="field-inline2">${fieldRow('Cenital adelante '+angleSimpleLabel(),'ea_zf',angleSimpleDefault(95))}<div></div></div>
    <h3>Distancia con MED</h3>
    <div class="field-inline2">${fieldRow('Distancia D (m)','ed_d',350)}${fieldRow('Precisión MED: a (mm)','ed_a',2)}</div>
    <div class="field-inline2">${fieldRow('Precisión MED: b (ppm)','ed_b',2)}${fieldRow('σ centrado instrumento (mm)','ed_si',1.5)}</div>
    <div class="field-inline2">${fieldRow('σ centrado prisma (mm)','ed_st',1)}<div></div></div>
    <button class="btn" id="btnEA" type="button">Calcular</button>
    <div id="resEA"></div></div>`;
  toolShell('errorAnguloDistancia','Error esperado (a priori) de un ángulo horizontal y de una distancia medidos con estación total, separando cada fuente: puntería y lectura, centrado del prisma, centrado del instrumento, nivelación y precisión del distanciómetro. Sirve para asignar pesos en un ajuste y para ver qué conviene mejorar.', body);
  document.getElementById('btnEA').addEventListener('click',()=>{
    const box=document.getElementById('resEA');
    const ids=['ea_d1','ea_d2','ea_n','ea_din','ea_st','ea_si','ea_sens','ea_frac','ed_d','ed_a','ed_b','ed_si','ed_st'];
    if(ids.some(i=>isNaN(val(i)))||[readAngleSimple('ea_alfa'),readAngleSimple('ea_zb'),readAngleSimple('ea_zf')].some(isNaN)){ box.innerHTML='<p class="err-msg">Completa todos los campos.</p>'; return; }
    if(!(val('ea_d1')>0&&val('ea_d2')>0&&valInt('ea_n')>=1&&val('ed_d')>0)){ box.innerHTML='<p class="err-msg">Distancias y n deben ser mayores que cero.</p>'; return; }
    const A=calcErrorAngulo({D1:val('ea_d1'),D2:val('ea_d2'),alfa:readAngleSimple('ea_alfa')*Math.PI/180,n:valInt('ea_n'),sDIN:val('ea_din'),st:val('ea_st')/1000,si:val('ea_si')/1000,sens:val('ea_sens'),frac:val('ea_frac'),zb:readAngleSimple('ea_zb')*Math.PI/180,zf:readAngleSimple('ea_zf')*Math.PI/180});
    const D=calcErrorDistancia({D:val('ed_d'),si:val('ed_si')/1000,st:val('ed_st')/1000,a:val('ed_a'),b:val('ed_b')});
    const fa=s=> cent ? fmtNum(s/0.324,1)+' cc' : fmtNum(s,1)+'"';
    const rr=(k,v,c)=>`<div class="result-row"><span class="k">${k}</span><span class="v${c?' '+c:''}">${v}</span></div>`;
    const mayorA=A.T.reduce((a,b)=>b.pct>a.pct?b:a);
    box.innerHTML=`<div class="results" style="margin-top:12px;">
      ${rr('σ del ángulo (todas las fuentes)', '± '+fa(A.tot), 'accent big')}
      ${rr('Peso sugerido para el ajuste', `σ = ${fa(A.tot)} → p = 1/σ²`)}
      ${eaTabla(A.T, fa)}
      <p class="hint">Fuente dominante: ${mayorA.k.split(':')[0]} (${fmtNumTrim(mayorA.pct,1)} %). El centrado no baja con más repeticiones: solo con visuales más largas o mejor centrado.</p>
      ${rr('σ de la distancia', '± '+fmtNum(D.tot*1000,1)+' mm', 'accent big')}
      ${rr('Precisión relativa', '1 : '+fmtNumTrim(val('ed_d')/D.tot,0))}
      ${eaTabla(D.T, s=>fmtNum(s*1000,1)+' mm')}
      <p class="hint" style="margin-top:8px;">Fórmulas: Ghilani y Wolf, <i>Adjustment Computations</i>, ec. 7.7, 7.10, 7.21, 7.24 y §7.12. Ejemplo del ángulo: ej. 7.4–7.7 del libro (pies pasados a metros).</p>
    </div>`;
  });
}
const RENDERERS = { errorAnguloDistancia: renderErrorAnguloDistancia };
