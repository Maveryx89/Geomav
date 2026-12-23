"use strict";
/* Perfil de calle: tipos de tramo, cálculo, dibujo y archivos (DXF, Excel). Sin acceso a la pantalla: se puede probar con Node.
   El perfil avanza de izquierda a derecha; x = distancia horizontal acumulada, z = cota. */
/* e = espesor con que se dibuja (m); sin e (talud, foso) la superficie es el terreno. No interviene en ningún cálculo. */
const PC_TIPOS = {
  deslinde:  {n:'Deslinde',    c:'#B23B3B', aci:1,   punto:true},
  antejardin:{n:'Antejardín',  c:'#7FA36B', aci:92, e:0.10},
  vereda:    {n:'Vereda',      c:'#B9AE9C', aci:9, e:0.07},
  verde:     {n:'Área verde',  c:'#5E9A5A', aci:3, e:0.10},
  ciclovia:  {n:'Ciclovía',    c:'#C97B4A', aci:30, e:0.12},
  solera:    {n:'Solera',      c:'#5F6B7A', aci:8,   escalon:true},
  vado:      {n:'Vado',        c:'#D9A441', aci:40, e:0.12,  escalon:true, rampa:true},
  zarpa:     {n:'Zarpa',       c:'#A3ABB5', aci:253, e:0.15},
  cuneta:    {n:'Cuneta',      c:'#3F8FB0', aci:5, e:0.10,   canal:true},
  baden:     {n:'Badén',       c:'#7D93A6', aci:140, e:0.20, canal:true, forma:'C'},
  calzada:   {n:'Calzada',     c:'#4A4F57', aci:7, e:0.20},
  berma:     {n:'Berma',       c:'#A58A63', aci:32, e:0.20},
  mediana:   {n:'Mediana',     c:'#86A97A', aci:94, e:0.10},
  talud:     {n:'Talud',       c:'#8C6F4A', aci:34},
  foso:      {n:'Foso / canal',c:'#2C6B7E', aci:150, canal:true},
  otro:      {n:'Otro',        c:'#8E8E9A', aci:6, e:0.10}
};
const PC_PLANTILLAS = {
  urbana: {n:'Calle urbana', t:['deslinde','vereda','solera','calzada','calzada','solera','vereda','deslinde']},
  zarpa:  {n:'Calle con solera y zarpa', t:['deslinde','vereda','solera','zarpa','calzada','calzada','zarpa','solera','vereda','deslinde']},
  rural:  {n:'Camino con bermas y cunetas', t:['deslinde','cuneta','berma','calzada','calzada','berma','cuneta','deslinde']},
  pasaje: {n:'Pasaje sin veredas', t:['deslinde','calzada','deslinde']},
  baden:  {n:'Pasaje con badén central', t:['deslinde','calzada','baden','calzada','deslinde']}
};
const PC_ERR_ANG = 0.2;      // exactitud del sensor de inclinación (°)
let _pcId = 0;
function pcId(){ return Date.now().toString(36) + (_pcId++).toString(36) + Math.random().toString(36).slice(2, 5); }
function pcNum(s){ if(typeof s === 'number') return s; s = String(s == null ? '' : s).trim().replace(',', '.'); return /^[+\-]?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN; }
function pcTramo(tipo, previos){
  const t = {id:pcId(), tipo, modo:'h', a:'', d:'', p:'', L:'', ang:'', alt:'', sent:'baja', prof:'', forma:PC_TIPOS[tipo].forma || 'V', fondo:'', esp:'', nota:''};
  if(PC_TIPOS[tipo].escalon) t.sent = (previos || []).some(x => ['calzada','berma','cuneta','zarpa','baden'].includes(x.tipo)) ? 'sube' : 'baja';   // la primera solera baja a la calzada, la segunda sube
  return t;
}
function pcPlantilla(k){ const o = []; PC_PLANTILLAS[k].t.forEach(x => o.push(pcTramo(x, o))); return o; }
function pcHoy(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }   // fecha local, no UTC
function pcPerfil(){ return {id:pcId(), calle:'', km:'', fecha:pcHoy(), metodo:'tramo', hi:'', ht:'', cota0:'', control:'', tol:'0,02', obs:'', gps:null, foto:false, marcas:[], sueltas:[], tramos:[]}; }
/* ¿El tramo se mide con distancia inclinada + ángulo? Con equipo fijo, todo menos soleras y vados (su altura se mide directa: el ángulo no alcanza esa precisión). */
function pcInclinado(perfil, t){ const T = PC_TIPOS[t.tipo]; return !T.punto && !T.escalon && (perfil.metodo === 'fijo' || t.modo === 'i'); }

function pcResolver(perfil){
  const fijo = perfil.metodo === 'fijo', hi = pcNum(perfil.hi) || 0, ht = pcNum(perfil.ht) || 0, rad = Math.PI / 180;
  const cota = pcNum(perfil.cota0), z00 = isNaN(cota) ? 0 : cota;
  let x = 0, z = 0; const out = [];
  perfil.tramos.forEach((t, i) => {
    const T = PC_TIPOS[t.tipo], r = {t, T, i, x0:x, z0:z, a:NaN, d:0, falta:'', aviso:'', ez:null};
    if(T.punto){ r.a = 0; }
    else if(T.escalon){
      r.a = pcNum(t.a); const h = pcNum(t.alt);
      if(isNaN(r.a)) r.falta = 'ancho'; else if(isNaN(h)) r.falta = 'altura';
      r.d = isNaN(h) ? 0 : (t.sent === 'sube' ? 1 : -1) * Math.abs(h);
    } else if(pcInclinado(perfil, t)){
      const L = pcNum(t.L), g = pcNum(t.ang);
      if(isNaN(L)) r.falta = 'distancia'; else if(isNaN(g)) r.falta = 'ángulo';
      else {
        const X = L * Math.cos(g * rad), Z = L * Math.sin(g * rad);
        r.a = fijo ? X - x : X; r.d = fijo ? (Z + hi - ht) - z : Z;
        r.ez = Math.abs(X) * PC_ERR_ANG * rad;
        if(fijo && r.a <= 0){ r.aviso = 'El punto queda antes del tramo anterior: revisa la distancia.'; }
      }
    } else {
      r.a = pcNum(t.a); if(isNaN(r.a)) r.falta = 'ancho';
      const v = pcNum(t.modo === 'p' ? t.p : t.d);
      if(!isNaN(v)) r.d = t.modo === 'p' ? (isNaN(r.a) ? 0 : r.a * v / 100) : v;
    }
    if(!r.falta && !T.punto && r.a <= 0 && !r.aviso && !(T.escalon && r.a === 0)) r.aviso = 'El ancho debe ser mayor que cero.';
    if(r.falta || r.aviso){ r.ok = false; r.a = 0; r.d = 0; } else r.ok = true;
    r.x1 = x + r.a; r.z1 = z + r.d;
    r.pend = r.ok && r.a > 0 ? r.d / r.a * 100 : null;
    /* puntos del terreno dentro del tramo */
    r.pts = [[r.x0, r.z0]];
    if(T.escalon && !T.rampa){ r.pts.push(r.d >= 0 ? [r.x0, r.z1] : [r.x1, r.z0]); }              // cara vertical hacia la calzada
    if(T.canal && r.ok){
      const p = pcNum(t.prof), f = pcNum(t.fondo); r.prof = isNaN(p) ? null : Math.abs(p);
      if(r.prof){
        const zf = r.z0 - r.prof;
        if(t.forma === 'V') r.pts.push([r.x0 + r.a / 2, zf]);
        else if(t.forma === 'C'){ for(let k = 1; k < 16; k++){ const u = k / 16; r.pts.push([r.x0 + r.a * u, r.z0 + r.d * u - (r.prof + r.d / 2) * 4 * u * (1 - u)]); } r.quiebres = [[r.x0, r.z0], [r.x0 + r.a / 2, zf], [r.x1, r.z1]]; }          // curva: pasa por los bordes y el fondo al centro
        else { const b = t.forma === 'R' ? r.a : Math.min(isNaN(f) ? r.a / 2 : Math.max(f, 0), r.a); r.pts.push([r.x0 + (r.a - b) / 2, zf], [r.x0 + (r.a + b) / 2, zf]); }
      }
    }
    r.pts.push([r.x1, r.z1]);
    x = r.x1; z = r.z1; out.push(r);
  });
  const suma = k => out.filter(r => k.includes(r.t.tipo)).reduce((s, r) => s + r.a, 0), hay = k => out.some(r => r.t.tipo === k && r.ok);
  const dl = out.filter(r => r.T.punto), medibles = out.filter(r => !r.T.punto);
  const ctl = pcNum(perfil.control), tol = Math.abs(pcNum(perfil.tol)), completos = medibles.length > 0 && medibles.every(r => r.ok);
  return {tr:out, z00, conCota:!isNaN(cota), total:x, desnivel:z, completos, faltan:medibles.filter(r => !r.ok).length,
    calzada: hay('calzada') ? suma(['calzada']) : null,
    plataforma: hay('calzada') && hay('berma') ? suma(['calzada', 'berma']) : null,
    entreSoleras: (() => { const a = out.find(r => r.T.escalon && r.ok && r.t.sent === 'baja'), b = out.filter(r => r.T.escalon && r.ok && r.t.sent === 'sube').pop(); return a && b && b.x0 > a.x1 && (hay('zarpa') || hay('baden')) ? b.x0 - a.x1 : null; })(),          // con zarpa o badén, la calzada no llega de solera a solera
    entreDeslindes: dl.length >= 2 ? dl[dl.length - 1].x0 - dl[0].x0 : null, dl0: dl.length >= 2 ? dl[0].x0 : null, dl1: dl.length >= 2 ? dl[dl.length - 1].x0 : null,
    control: isNaN(ctl) || !completos ? null : {medido:ctl, dif:x - ctl, tol:isNaN(tol) ? 0.02 : tol, ok:Math.abs(x - ctl) <= (isNaN(tol) ? 0.02 : tol) + 1e-9}};
}
/* Grupos de tramos seguidos del mismo tipo (dos medias calzadas = una calzada) */
function pcGrupos(r, tipo){ const g = []; r.tr.forEach(q => { if(q.t.tipo !== tipo || !q.ok) return; const u = g[g.length - 1]; if(u && u.i1 === q.i - 1){ u.x1 = q.x1; u.i1 = q.i; } else g.push({x0:q.x0, x1:q.x1, i1:q.i}); }); return g; }
function pcFmt(v, d){ return (v < 0 && Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d).replace('.', ',').replace('-', '−'); }
function pcSigno(v, d){ const s = pcFmt(v, d); return /^[−0,]*$/.test(s) ? pcFmt(0, d) : (v > 0 ? '+' + s : s); }
function pcEsc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
/* Separa etiquetas sobre una línea para que no se monten (centros c, separación mínima s, entre lo y hi) */
function pcSeparar(c, s, lo, hi){
  const n = c.length; if(!n) return []; s = Math.min(s, n > 1 ? (hi - lo) / (n - 1) : s);
  const p = c.slice(); p[0] = Math.max(p[0], lo);
  for(let k = 0; k < 60; k++){ let mov = 0;
    for(let i = 1; i < n; i++){ const f = s - (p[i] - p[i - 1]); if(f > 1e-3){ p[i] += f / 2; p[i - 1] -= f / 2; mov = 1; } }
    p[0] = Math.max(p[0], lo); p[n - 1] = Math.min(p[n - 1], hi); if(!mov) break; }
  for(let i = 1; i < n; i++) p[i] = Math.max(p[i], p[i - 1] + s);
  if(p[n - 1] > hi){ p[n - 1] = hi; for(let i = n - 2; i >= 0; i--) p[i] = Math.min(p[i], p[i + 1] - s); }
  return p;
}
function pcRelieve(r){ let a = Infinity, b = -Infinity; r.tr.forEach(q => q.pts.forEach(p => { a = Math.min(a, p[1]); b = Math.max(b, p[1]); })); return isFinite(a) ? [a, b] : [0, 0]; }

/* Cuerpo del tramo bajo la superficie, como polígono cerrado [x, z]; null si es solo terreno.
   Solera tipo A: 30 cm de alto, 16 cm en la base y hasta media altura, y ahí la cara hacia la calzada se inclina hasta el ancho superior (12 cm). */
function pcCuerpo(q, r){
  if(!q.ok || q.T.punto) return null;
  if(q.T.escalon && !q.T.rampa){
    if(!(q.a > 0)) return null; const h = Math.abs(q.d), H = Math.max(.30, h + .12), zs = Math.max(q.z0, q.z1), k = q.t.sent === 'sube' ? -1 : 1, cara = k > 0 ? q.x1 : q.x0, atras = k > 0 ? q.x0 : q.x1;
    return [[atras, zs], [cara, zs], [cara + k * .04, zs - H / 2], [cara + k * .04, zs - H], [atras, zs - H]];
  }
  const n = pcNum(q.t.esp), e = isNaN(n) ? q.T.e || 0 : Math.abs(n), p = q.pts.filter((v, i, l) => !i || Math.hypot(v[0] - l[i - 1][0], v[1] - l[i - 1][1]) > 1e-9); if(!(e > 0) || p.length < 2) return null;
  const an = r && r.tr[q.i - 1], de = r && r.tr[q.i + 1], pie = (v, sent) => v && v.ok && v.a > 0 && v.T.escalon && !v.T.rampa && v.t.sent === sent;          // la calzada llega hasta el pie de la solera (4 cm)
  if(!q.prof && q.a > .1){ const m = q.d / q.a; if(pie(an, 'baja')) p[0] = [q.x0 + .04, q.z0 + .04 * m]; if(pie(de, 'sube')) p[p.length - 1] = [q.x1 - .04, q.z1 - .04 * m]; }
  if(!q.prof) return p.concat(p.slice().reverse().map(v => [v[0], v[1] - e]));
  const nor = p.slice(1).map((v, i) => { const a = p[i], L = Math.hypot(v[0] - a[0], v[1] - a[1]); return [(v[1] - a[1]) / L, -(v[0] - a[0]) / L]; });          // cunetas: el espesor sigue la forma de las paredes
  return p.concat(p.map((v, i) => { const a = nor[Math.max(i - 1, 0)], b = nor[Math.min(i, nor.length - 1)], k = e / Math.max(.3, 1 + a[0] * b[0] + a[1] * b[1]); return i && i < p.length - 1 ? [v[0] + (a[0] + b[0]) * k, v[1] + (a[1] + b[1]) * k] : Math.abs(a[1]) < .05 ? [v[0] + a[0] * e, v[1]] : [v[0], v[1] - e / Math.abs(a[1])]; }).reverse());
}
function pcFondo(r){ return Math.min(pcRelieve(r)[0], ...r.tr.flatMap(q => (pcCuerpo(q, r) || []).map(v => v[1]))); }

function pcSVG(r, op){
  op = op || {}; const W = op.ancho || 360, mx = 13, INK = op.tinta || 'var(--ink)', SOFT = op.suave || 'var(--ink-soft)', RED = op.rojo || 'var(--danger)', F = 'font-family="Inter,system-ui,sans-serif"';
  if(!(r.total > 0)) return {svg:'', ev:1};
  const sx = (W - 2 * mx) / r.total, X = x => mx + x * sx, [zm, zM] = pcRelieve(r), rel = zM - zm;
  let ev = pcNum(op.ev); if(isNaN(ev)){ ev = 1; for(const e of [1, 2, 5, 10]){ ev = e; if(rel * sx * e >= 24) break; } if(rel * sx * ev > 90 && ev > 1) ev = [1, 2, 5, 10].filter(e => rel * sx * e <= 90).pop() || 1; }
  const fs = 9, filas = r.tr.filter(q => q.ok);
  const nom = q => q.T.punto ? q.T.n : `${q.T.n} ${pcFmt(q.a, 2)}${q.T.escalon ? ' h ' + pcFmt(Math.abs(q.d), 2) : q.prof ? ' prof. ' + pcFmt(q.prof, 2) : ''}`;
  const alto = Math.max(...filas.map(q => nom(q).length)) * fs * 0.56 + 6, yTop = alto + 16, Y = z => yTop + (zM - z) * sx * ev, yB = Y(pcFondo(r)) + 12;
  let s = '';
  const pos = pcSeparar(filas.map(q => X((q.x0 + q.x1) / 2)), fs + 2.5, 7, W - 7);
  const via = l => l.map(p => X(p[0]).toFixed(2) + ' ' + Y(p[1]).toFixed(2)).join('L'), sup = filas.flatMap(q => q.pts), sol = q => q.T.escalon && !q.T.rampa;
  s += `<defs><pattern id="pcTierra" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#C9B08E"/><path d="M1.5 3.2l1.6-1.6M6 7.6l1.6-1.6" stroke="#8A6B45" stroke-width=".7"/><circle cx="6.4" cy="2.6" r=".55" fill="#8A6B45"/><circle cx="2.4" cy="6.8" r=".45" fill="#8A6B45"/></pattern></defs>`;
  s += `<path d="M${via(sup)}L${X(sup[sup.length - 1][0]).toFixed(2)} ${yB.toFixed(2)}L${X(sup[0][0]).toFixed(2)} ${yB.toFixed(2)}Z" fill="url(#pcTierra)"/>`;
  const cuerpo = q => { const c = pcCuerpo(q, r); if(c) s += `<path d="M${via(c)}Z" fill="${sol(q) ? '#C3C8CF' : q.T.c}" stroke="${sol(q) ? '#2B3440' : '#3A3F47'}" stroke-width="${sol(q) ? .9 : .5}" stroke-linejoin="round"/>`; };
  filas.filter(q => q.prof).forEach(cuerpo); filas.filter(q => !q.prof && !sol(q)).forEach(cuerpo);          // las paredes de una cuneta quedan detrás de lo vecino
  s += `<path d="M${filas.map(q => via(q.pts)).join('L')}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
  filas.filter(sol).forEach(cuerpo);
  filas.forEach((q, k) => {
    const xc = X((q.x0 + q.x1) / 2), yc = Y((q.pts.length === 3 && q.T.escalon ? Math.max(q.z0, q.z1) : (q.z0 + q.z1) / 2)), col = q.T.punto ? RED : INK;
    s += `<path d="M${pos[k].toFixed(2)} ${alto + 1}V${alto + 5}L${xc.toFixed(2)} ${alto + 12}V${(yc - 1.5).toFixed(2)}" fill="none" stroke="${q.T.punto ? RED : SOFT}" stroke-width=".5"/>`;
    s += `<text transform="translate(${(pos[k] + fs * .34).toFixed(2)} ${alto - 1}) rotate(-90)" font-size="${fs}" font-weight="${q.T.punto ? 700 : 500}" fill="${col}" ${F}>${pcEsc(nom(q))}</text>`;
    if(q.T.punto) s += `<path d="M${xc.toFixed(2)} ${(yc - 1).toFixed(2)}V${(yB + 4).toFixed(2)}" stroke="${RED}" stroke-width="1.4" stroke-dasharray="5 2 1.5 2"/>`;
    if(!q.T.escalon && !q.T.punto && Math.abs(q.d) > 5e-5){ const tx = pcSigno(q.pend, 1) + ' %', w = tx.length * 7 * .56; if(q.a * sx > w + 3) s += `<text x="${xc.toFixed(2)}" y="${(yB + 9).toFixed(2)}" text-anchor="middle" font-size="7" fill="${SOFT}" ${F}>${tx}</text>`; }
  });
  let y = yB + 23;
  const cota = (x0, x1, tx, col) => { const a = X(x0), b = X(x1), w = tx.length * 8.5 * .56 + 4, dentro = b - a > w + 6, m = Math.min(Math.max((a + b) / 2, w / 2 + 1), W - w / 2 - 1);
    s += `<path d="M${a.toFixed(2)} ${y - 4}V${y + 4}M${b.toFixed(2)} ${y - 4}V${y + 4}M${a.toFixed(2)} ${y}H${(dentro ? m - w / 2 : b).toFixed(2)}${dentro ? `M${(m + w / 2).toFixed(2)} ${y}H${b.toFixed(2)}` : ''}" fill="none" stroke="${col}" stroke-width=".8"/><text x="${m.toFixed(2)}" y="${dentro ? y + 3 : y + 12}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${col}" ${F}>${tx}</text>`; return !dentro; };
  const gc = pcGrupos(r, 'calzada');
  if(gc.length){ let b = false; gc.forEach(g => { b = cota(g.x0, g.x1, `Calzada ${pcFmt(g.x1 - g.x0, 2)}`, INK) || b; }); y += b ? 24 : 16; }
  if(r.entreDeslindes !== null && r.entreDeslindes > 0){ y += cota(r.dl0, r.dl1, `Entre deslindes ${pcFmt(r.entreDeslindes, 2)}`, RED) ? 24 : 16; }
  if(r.entreDeslindes === null || Math.abs(r.entreDeslindes - r.total) > 5e-4) y += cota(0, r.total, `Total ${pcFmt(r.total, 2)}`, INK) ? 24 : 16;
  s += `<text x="${W - 4}" y="${y + 1}" text-anchor="end" font-size="7" fill="${SOFT}" ${F}>Medidas en m · ${ev === 1 ? 'sin exageración vertical' : 'alturas exageradas ' + String(ev).replace('.', ',') + '×'} · espesores de referencia, no medidos</text>`;
  return {svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${(y + 6).toFixed(1)}" role="img" aria-label="Perfil transversal de la calle">${s}</svg>`, ev};
}

/* ---------- DXF (AutoCAD R12, metros, escala real 1:1, con guitarra de distancias y cotas) ---------- */
function pcAscii(s){ return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/−/g, '-').replace(/[^\x20-\x7e]/g, ' '); }
function pcTitulo(p){ return [p.calle || 'Calle sin nombre', p.km ? (/^\d/.test(p.km) ? 'Km ' : '') + p.km : ''].filter(Boolean).join(' · '); }
function pcDXF(perfiles){
  const e = [], n = v => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(4);
  const capas = [['PERFIL', 7], ['GUITARRA', 8], ['ESPESORES', 8], ['TEXTOS', 7], ['COTAS', 2]].concat(Object.keys(PC_TIPOS).map(k => [k.toUpperCase(), PC_TIPOS[k].aci]));
  const linea = (c, a, b) => e.push('0', 'LINE', '8', c, '10', n(a[0]), '20', n(a[1]), '30', '0', '11', n(b[0]), '21', n(b[1]), '31', '0');
  const poli = (c, pts) => { e.push('0', 'POLYLINE', '8', c, '66', '1', '10', '0', '20', '0', '30', '0', '70', '0'); pts.forEach(p => e.push('0', 'VERTEX', '8', c, '10', n(p[0]), '20', n(p[1]), '30', '0')); e.push('0', 'SEQEND', '8', c); };
  const texto = (c, x, y, h, t, rot, centro) => { e.push('0', 'TEXT', '8', c, '10', n(x), '20', n(y), '30', '0', '40', n(h), '1', pcAscii(t), '50', String(rot || 0)); if(centro) e.push('72', '1', '11', n(x), '21', n(y), '31', '0'); };
  let y0 = 0;
  perfiles.forEach(p => {
    const r = pcResolver(p); if(!(r.total > 0)) return;
    const [zm, zM] = pcRelieve(r), S = (x, z) => [x, y0 + z - zM], H = 0.09, tr = r.tr.filter(q => q.ok), base = y0 - (zM - Math.min(zm, pcFondo(r) + 0.35)) - 0.5;
    texto('TEXTOS', 0, y0 + 2.2, 0.2, pcTitulo(p) + (p.fecha ? '  -  ' + p.fecha : ''));
    tr.forEach(q => { const c = pcCuerpo(q, r); if(c) poli('ESPESORES', c.concat([c[0]]).map(v => S(v[0], v[1]))); });
    tr.forEach(q => { const c = q.t.tipo.toUpperCase();
      if(q.T.punto){ linea(c, [q.x0, y0 + 0.2], S(q.x0, zm - 0.5)); }
      else poli(c, q.pts.map(v => S(v[0], v[1]))); });
    poli('PERFIL', tr.flatMap(q => q.pts).map(v => S(v[0], v[1])));
    const cx = pcSeparar(tr.map(q => (q.x0 + q.x1) / 2), 0.16, -1e6, 1e6);
    tr.forEach((q, k) => { linea('GUITARRA', [cx[k], y0 + 0.35], S((q.x0 + q.x1) / 2, Math.max(q.z0, q.z1))); texto('TEXTOS', cx[k] + H / 2, y0 + 0.4, H, q.T.punto ? q.T.n : `${q.T.n} ${q.a.toFixed(3)}${q.T.escalon ? ' h=' + Math.abs(q.d).toFixed(3) : q.prof ? ' prof=' + q.prof.toFixed(3) : (Math.abs(q.d) > 5e-5 ? ' ' + q.pend.toFixed(1) + '%' : '')}`, 90); });
    /* guitarra: distancia acumulada y cota en cada quiebre */
    const V = []; tr.forEach(q => (q.quiebres || q.pts).forEach(v => { const u = V[V.length - 1]; if(!u || Math.abs(u[0] - v[0]) > 1e-6 || Math.abs(u[1] - v[1]) > 1e-6) V.push(v); }));
    const px = pcSeparar(V.map(v => v[0]), 0.13, -1e6, 1e6), b1 = base - 0.75, b2 = b1 - 0.75, iz = Math.min(-0.05, px[0] - 0.1), de = Math.max(r.total + 0.05, px[px.length - 1] + 0.1);
    [base, b1, b2].forEach(y => linea('GUITARRA', [iz - 1.3, y], [de, y]));
    texto('TEXTOS', iz - 1.25, base - 0.42, H, 'DISTANCIA'); texto('TEXTOS', iz - 1.25, b1 - 0.42, H, r.conCota ? 'COTA' : 'COTA RELATIVA');
    V.forEach((v, k) => { linea('GUITARRA', S(v[0], v[1]), [v[0], base + 0.12]); linea('GUITARRA', [v[0], base + 0.12], [px[k], base]); texto('TEXTOS', px[k] + H / 2, base - 0.68, H, v[0].toFixed(3), 90); texto('TEXTOS', px[k] + H / 2, b1 - 0.68, H, (r.z00 + v[1]).toFixed(3), 90); });
    /* cotas principales */
    let yc = b2 - 0.35; const cota = (a, b, t) => { linea('COTAS', [a, yc], [b, yc]); [a, b].forEach(x => linea('COTAS', [x, yc - 0.08], [x, yc + 0.08])); texto('COTAS', (a + b) / 2, yc + 0.05, 0.12, t, 0, true); };
    const gc = pcGrupos(r, 'calzada'); if(gc.length){ gc.forEach(g => cota(g.x0, g.x1, 'CALZADA ' + (g.x1 - g.x0).toFixed(3))); yc -= 0.4; }
    if(r.entreDeslindes){ cota(r.dl0, r.dl1, 'ENTRE DESLINDES ' + r.entreDeslindes.toFixed(3)); yc -= 0.4; }
    cota(0, r.total, 'TOTAL ' + r.total.toFixed(3));
    y0 = yc - 3.5;
  });
  const enc = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0', '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', String(capas.length)];
  capas.forEach(c => enc.push('0', 'LAYER', '2', c[0], '70', '0', '62', String(c[1]), '6', 'CONTINUOUS'));
  enc.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  return enc.concat(e, ['0', 'ENDSEC', '0', 'EOF', '']).join('\r\n');
}

function pcSueltasFilas(p){ return [['N°', 'Nombre', 'Medida', 'Unidad', 'Horizontal (m)', 'Desnivel (m)', 'Asignada a'], ...p.sueltas.map((s, k) => { const n = pcNum(s.v), m = s.m || {}, i = m.v !== null && m.v !== undefined; return [k + 1, s.n, isNaN(n) ? 'falta' : n, m.L === null ? '°' : 'm', i ? +m.h.toFixed(3) : '', i ? +m.v.toFixed(3) : '', s.dest]; })]; }
/* ---------- Excel: una hoja de resumen y una por perfil ---------- */
function pcHojas(perfiles){
  const v = (x, d) => x === null || x === undefined || !isFinite(x) ? '' : +x.toFixed(d === undefined ? 3 : d), usados = new Set(['Resumen']);
  const res = [['Calle', 'Km / punto', 'Fecha', 'Ancho total (m)', 'Calzada (m)', 'Calzada + bermas (m)', 'Entre deslindes (m)', 'Desnivel total (m)', 'Control directo (m)', 'Diferencia (m)', 'Latitud', 'Longitud', 'Precisión GPS (m)', 'Observaciones']], hojas = [];
  perfiles.forEach((p, i) => {
    const r = pcResolver(p), g = p.gps || {};
    res.push([p.calle, p.km, p.fecha, v(r.total), v(r.calzada), v(r.plataforma), v(r.entreDeslindes), v(r.desnivel), r.control ? v(r.control.medido) : '', r.control ? v(r.control.dif) : '', v(g.lat, 7), v(g.lon, 7), v(g.prec, 1), p.obs]);
    let nom = ((i + 1) + ' ' + (p.km || p.calle || 'Perfil')).replace(/[\[\]:*?\/\\]/g, '-').slice(0, 28); while(usados.has(nom)) nom += '_'; usados.add(nom);
    hojas.push([nom, [[pcTitulo(p)], ['Fecha', p.fecha], [], ['N°', 'Tramo', 'Ancho (m)', 'Desnivel (m)', 'Pendiente (%)', 'Profundidad (m)', 'Dist. inicio (m)', 'Dist. fin (m)', r.conCota ? 'Cota inicio (m)' : 'Cota rel. inicio (m)', r.conCota ? 'Cota fin (m)' : 'Cota rel. fin (m)', 'Nota'],
      ...r.tr.map(q => [q.i + 1, q.T.n, q.ok ? (q.T.punto ? '' : v(q.a)) : 'falta', q.ok && !q.T.punto ? v(q.d) : '', q.T.escalon ? '' : v(q.pend, 2), v(q.prof), v(q.x0), v(q.x1), v(r.z00 + q.z0), v(r.z00 + q.z1), q.t.nota]),
      [], ['', 'Ancho total', v(r.total), v(r.desnivel)], ...(p.marcas.length ? [[], ['Medidas sobre la foto'], ['N°', 'Nombre', 'Medida (m)'], ...p.marcas.map((m, k) => [k + 1, m.n, isNaN(pcNum(m.v)) ? 'falta' : v(pcNum(m.v))]), []] : []), ...(p.sueltas.length ? [[], ['Medidas sueltas'], ...pcSueltasFilas(p), []] : []), ['', 'Medidas referenciales de terreno: no fijan deslinde.']]]);
  });
  return [['Resumen', res], ...hojas];
}
if(typeof module !== 'undefined') module.exports = {PC_TIPOS, PC_PLANTILLAS, pcTramo, pcPlantilla, pcPerfil, pcResolver, pcSVG, pcDXF, pcHojas, pcSeparar, pcNum, pcFmt, pcSigno};
