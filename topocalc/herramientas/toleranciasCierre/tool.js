"use strict";
/* Herramienta «Tolerancias de Cierre»: cierre angular de poligonal, cierre de nivelación y precisión relativa.
   Base: Wolf & Ghilani, Topografía 14.ª ed., §3.17.2 (error de una serie), §5.5 (FGCS nivelación), §9.7 (K√n), §10.6 y tabla 19.4. */

/* Constantes FGCS (Wolf §9.7 y §5.5). K angular en segundos sexagesimales; m en mm. */
const TC_K_ANG = [
  {v:1.7, t:'Primer orden'},
  {v:3,   t:'Segundo orden, clase I'},
  {v:4.5, t:'Segundo orden, clase II'},
  {v:10,  t:'Tercer orden, clase I'},
  {v:12,  t:'Tercer orden, clase II'}
];
const TC_M_NIV = [
  {v:4,  t:'Primer orden, clase I (circuito)'},
  {v:5,  t:'Primer orden, clase II'},
  {v:6,  t:'Segundo orden, clase I'},
  {v:8,  t:'Segundo orden, clase II'},
  {v:12, t:'Tercer orden'}
];
const TC_PREC = [
  {v:100000, t:'Primer orden (C-1)'},
  {v:50000,  t:'Segundo orden, clase I'},
  {v:20000,  t:'Segundo orden, clase II'},
  {v:10000,  t:'Tercer orden, clase I'},
  {v:5000,   t:'Tercer orden, clase II'}
];
/* 1" = 1/3600°; 1cc = 1/10000 gon = 0,324". */
const tcUnidad = () => angleSystem === 'cent' ? 'cc' : '"';
const tcASeg = x => angleSystem === 'cent' ? x*0.324 : x;
const tcDeSeg = x => angleSystem === 'cent' ? x/0.324 : x;

function calcCierreAngular(n, eSeg, kSeg){
  const tol = kSeg*Math.sqrt(n);
  return {tol, cumple: Math.abs(eSeg) <= tol, corr: -eSeg/n, ePorAng: tol/Math.sqrt(n), razon: Math.abs(eSeg)/tol};
}
function calcCierreNivelacion(eMm, kKm, m){
  const tol = m*Math.sqrt(kKm);
  return {tol, cumple: Math.abs(eMm) <= tol, corrKm: -eMm/kKm, razon: Math.abs(eMm)/tol};
}
function calcPrecisionRelativa(eE, eN, perim, nReq){
  const e = Math.hypot(eE, eN);
  const N = e > 0 ? perim/e : Infinity;
  return {e, N, cumple: N >= nReq, eMax: perim/nReq};
}

function tcPill(ok){ return `<span class="pill ${ok?'ok':'bad'}"><span class="dot"></span>${ok?'Cumple':'No cumple'}</span>`; }
function tcBarra(razon){
  const w = Math.min(razon, 1.5)/1.5*100, ok = razon <= 1;
  return `<svg viewBox="0 0 320 34" xmlns="http://www.w3.org/2000/svg" font-family="var(--font-body)" font-size="8">
    <rect x="10" y="8" width="300" height="10" rx="5" fill="var(--line)"/>
    <rect x="10" y="8" width="${3*w}" height="10" rx="5" fill="${ok?'var(--success)':'var(--danger)'}"/>
    <line x1="${10+200}" y1="4" x2="${10+200}" y2="22" stroke="var(--ink)" stroke-width="1.2"/>
    <text x="210" y="31" text-anchor="middle" fill="var(--ink-soft)">tolerancia</text>
    <text x="10" y="31" fill="var(--ink-soft)">0</text>
    <text x="310" y="31" text-anchor="end" fill="var(--ink-soft)">1,5 × tol.</text></svg>`;
}
function tcSelect(id, lista, sel, suf){
  return `<div class="field-row"><label for="${id}">Estándar (FGCS, Wolf)</label><select id="${id}">
    ${lista.map(o=>`<option value="${o.v}"${o.v===sel?' selected':''}>${o.t} — ${suf(o.v)}</option>`).join('')}
    <option value="otro">Otro valor…</option></select></div>`;
}
const tcRR = (k,v,cls) => `<div class="result-row"><span class="k">${k}</span><span class="v${cls?' '+cls:''}">${v}</span></div>`;

function renderToleranciasCierre(){
  const U = tcUnidad();
  const body = `<div class="field-row-3">
  <div class="field-card">
    <h3>Cierre angular de poligonal</h3>
    ${fieldRow('N.º de ángulos (vértices) n','tc_n',6,{step:1})}
    ${fieldRow(`Error de cierre observado (${U})`,'tc_ea',angleSystem==='cent'?45:15)}
    <span class="hint">Σ ángulos medidos − (n − 2)·${angleSystem==='cent'?'200ᵍ':'180°'} (interiores).</span>
    ${tcSelect('tc_ksel', TC_K_ANG, 4.5, v => angleSystem==='cent' ? fmtNumTrim(v/0.324,1)+'cc √n' : fmtNumTrim(v,1)+'" √n')}
    ${fieldRow(`K propio (${U})`,'tc_k','',{placeholder:'solo si eliges «Otro valor»'})}
    <button class="btn" id="btnTCA" type="button">Calcular</button>
    <div id="resTCA"></div>
  </div>
  <div class="field-card">
    <h3>Cierre de nivelación</h3>
    ${fieldRow('Error de cierre (mm)','tc_en',9)}
    ${fieldRow('Longitud del circuito K (km)','tc_kkm',2.4)}
    ${tcSelect('tc_msel', TC_M_NIV, 8, v => v+' mm √K')}
    ${fieldRow('m propio (mm)','tc_m','',{placeholder:'solo si eliges «Otro valor»'})}
    <button class="btn" id="btnTCN" type="button">Calcular</button>
    <div id="resTCN"></div>
  </div>
  <div class="field-card">
    <h3>Precisión relativa de poligonal</h3>
    ${fieldRow('Error de cierre en Este ΣΔE (m)','tc_ee',0.034)}
    ${fieldRow('Error de cierre en Norte ΣΔN (m)','tc_eno',-0.021)}
    ${fieldRow('Perímetro (m)','tc_per',1250.40)}
    ${tcSelect('tc_psel', TC_PREC, 10000, v => '1:'+fmtNumTrim(v,0))}
    ${fieldRow('N propio (1:N)','tc_p','',{placeholder:'solo si eliges «Otro valor»'})}
    <button class="btn" id="btnTCP" type="button">Calcular</button>
    <div id="resTCP"></div>
  </div></div>
  <p class="hint" style="margin-top:10px;">Constantes del FGCS citadas en Wolf y Ghilani, <i>Topografía</i> 14.ª ed. (§5.5, §9.7, tabla 19.4). Si tu proyecto usa la norma MOP o Bienes Nacionales, elige «Otro valor» e ingresa su constante.</p>`;
  toolShell('toleranciasCierre','Compara el error de cierre de una poligonal o de una nivelación con su tolerancia, e indica cuánto corregir. Los errores aleatorios se acumulan con √n: por eso la tolerancia crece con la raíz del número de ángulos o de kilómetros.', body);

  const leerSel = (sel, propio) => { const s = document.getElementById(sel).value; return s === 'otro' ? val(propio) : parseFloat(s); };

  document.getElementById('btnTCA').addEventListener('click', ()=>{
    const box = document.getElementById('resTCA');
    const n = valInt('tc_n'), e = val('tc_ea');
    const sel = document.getElementById('tc_ksel').value;
    const kSeg = sel === 'otro' ? tcASeg(val('tc_k')) : parseFloat(sel);
    if(!(n >= 3) || isNaN(e) || !(kSeg > 0)){ box.innerHTML = `<p class="err-msg">Completa n (≥ 3), el error de cierre y K.</p>`; return; }
    const r = calcCierreAngular(n, tcASeg(e), kSeg);
    const fa = x => fmtNum(tcDeSeg(x), 1) + U;
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      ${tcRR('Tolerancia K√n', '± '+fa(r.tol), 'accent big')}
      ${tcRR('Error observado', fa(tcASeg(e)))}
      ${tcRR('Resultado', tcPill(r.cumple))}
      ${tcRR('Corrección por ángulo (−e/n)', r.cumple ? fa(r.corr) : '— repetir mediciones')}
      ${tcRR('Uso de la tolerancia', fmtNum(r.razon*100,0)+' %')}
      <div class="plot-wrap">${tcBarra(r.razon)}</div>
    </div>`;
  });

  document.getElementById('btnTCN').addEventListener('click', ()=>{
    const box = document.getElementById('resTCN');
    const e = val('tc_en'), k = val('tc_kkm'), m = leerSel('tc_msel','tc_m');
    if(isNaN(e) || !(k > 0) || !(m > 0)){ box.innerHTML = `<p class="err-msg">Completa el error, la longitud y m.</p>`; return; }
    const r = calcCierreNivelacion(e, k, m);
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      ${tcRR('Tolerancia m√K', '± '+fmtNum(r.tol,1)+' mm', 'accent big')}
      ${tcRR('Error observado', fmtNum(e,1)+' mm')}
      ${tcRR('Resultado', tcPill(r.cumple))}
      ${tcRR('Corrección por km (−e/K)', r.cumple ? fmtNum(r.corrKm,2)+' mm/km' : '— repetir nivelación')}
      ${tcRR('Uso de la tolerancia', fmtNum(r.razon*100,0)+' %')}
      <div class="plot-wrap">${tcBarra(r.razon)}</div>
      <p class="hint" style="margin-top:6px;">La corrección de cada punto es proporcional a su distancia acumulada desde el inicio (Wolf §5.6).</p>
    </div>`;
  });

  document.getElementById('btnTCP').addEventListener('click', ()=>{
    const box = document.getElementById('resTCP');
    const eE = val('tc_ee'), eN = val('tc_eno'), per = val('tc_per'), nReq = leerSel('tc_psel','tc_p');
    if(isNaN(eE) || isNaN(eN) || !(per > 0) || !(nReq > 0)){ box.innerHTML = `<p class="err-msg">Completa ΣΔE, ΣΔN, perímetro y la precisión exigida.</p>`; return; }
    const r = calcPrecisionRelativa(eE, eN, per, nReq);
    box.innerHTML = `<div class="results" style="margin-top:12px;">
      ${tcRR('Error de cierre lineal e = √(ΣΔE² + ΣΔN²)', fmtNum(r.e,3)+' m')}
      ${tcRR('Precisión relativa', isFinite(r.N) ? '1 : '+fmtNumTrim(Math.floor(r.N),0) : 'cierre perfecto', 'accent big')}
      ${tcRR('Exigida', '1 : '+fmtNumTrim(nReq,0))}
      ${tcRR('Resultado', tcPill(r.cumple))}
      ${tcRR('Error lineal máximo admisible', fmtNum(r.eMax,3)+' m')}
      <div class="plot-wrap">${tcBarra(r.e / r.eMax)}</div>
      <p class="hint" style="margin-top:6px;">Si cumple, compensa en «Poligonal Cerrada» (Bowditch o Tránsito).</p>
    </div>`;
  });
}

const RENDERERS = { toleranciasCierre: renderToleranciasCierre };
