"use strict";
/* Croquis en planta: arma la figura a partir de distancias entre vértices (lados y diagonales) por mínimos cuadrados.
   El dibujo a mano solo aporta la forma aproximada; las medidas fijan el tamaño. Sin acceso a la pantalla: se puede probar con Node.
   Coordenadas locales en metros, x a la derecha, y hacia arriba. */
let _cqId = 0;
function cqId(){ return Date.now().toString(36) + (_cqId++).toString(36) + Math.random().toString(36).slice(2, 5); }
function cqNum(s){ s = String(s == null ? '' : s).trim().replace(',', '.'); return /^\+?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN; }
function cqFmt(v, d){ return (v < 0 && Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d).replace('.', ',').replace('-', '−'); }
function cqEsc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function cqHoy(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function cqCroquis(){ return {id:cqId(), nombre:'', fecha:cqHoy(), err:'0,01', obs:'', cerrada:false, v:[], lados:[], diag:[]}; }          // v: vértices dibujados; lados[i]: del vértice i al i+1
const CQ_FORMAS = {
  tri: {n:'Triángulo', v:[[0, 0], [1, 0], [.45, .8]]},
  cua: {n:'Cuadrilátero', v:[[0, 0], [1, 0], [1, .75], [0, .75]]},
  cin: {n:'Cinco lados', v:[[0, 0], [1, 0], [1.1, .6], [.55, .95], [-.05, .65]]},
  ele: {n:'En L', v:[[0, 0], [1.1, 0], [1.1, .5], [.5, .5], [.5, 1], [0, 1]]}
};

const cqCruz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cqDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function cqArea(v){ let s = 0; v.forEach((p, i) => { const q = v[(i + 1) % v.length]; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; }          // con signo: positiva si gira contra el reloj
function cqCortan(a, b, c, d){ return cqCruz(a, b, c) * cqCruz(a, b, d) < 0 && cqCruz(c, d, a) * cqCruz(c, d, b) < 0; }
function cqSeCruza(v){ const n = v.length; for(let i = 0; i < n; i++) for(let j = i + 2; j < n; j++){ if(i === 0 && j === n - 1) continue; if(cqCortan(v[i], v[(i + 1) % n], v[j], v[(j + 1) % n])) return true; } return false; }
/* Diagonales que bastan para fijar la figura (n − 3): corta siempre la oreja mejor formada, así ninguna sale del polígono */
function cqDiagonales(v){
  const s = Math.sign(cqArea(v)) || 1, idx = v.map((_, i) => i), out = [];
  while(idx.length > 3){
    let mejor = -1, val = -1;
    idx.forEach((b, k) => { const a = idx[(k + idx.length - 1) % idx.length], c = idx[(k + 1) % idx.length], A = v[a], B = v[b], C = v[c];
      if(cqCruz(A, B, C) * s <= 1e-12 || idx.some(i => i !== a && i !== b && i !== c && cqCruz(A, B, v[i]) * s >= 0 && cqCruz(B, C, v[i]) * s >= 0 && cqCruz(C, A, v[i]) * s >= 0)) return;
      const l = [cqDist(A, B), cqDist(B, C), cqDist(C, A)], q = cqCruz(A, B, C) * s / Math.max(...l) ** 2; if(q > val){ val = q; mejor = k; } });
    if(mejor < 0) break;
    const a = idx[(mejor + idx.length - 1) % idx.length], c = idx[(mejor + 1) % idx.length]; out.push([Math.min(a, c), Math.max(a, c)]); idx.splice(mejor, 1);
  }
  return out;
}
/* Resuelve A·x = b (A simétrica definida positiva); null si es singular */
function cqSistema(A, b){
  const n = b.length, M = A.map((f, i) => [...f, b[i]]);
  for(let i = 0; i < n; i++){ let p = i; for(let k = i + 1; k < n; k++) if(Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; if(Math.abs(M[p][i]) < 1e-14) return null; [M[i], M[p]] = [M[p], M[i]];
    for(let k = i + 1; k < n; k++){ const f = M[k][i] / M[i][i]; if(f) for(let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = Array(n).fill(0); for(let i = n - 1; i >= 0; i--){ let s = M[i][n]; for(let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}
function cqFila(p, m){ const f = Array(p.length * 2).fill(0), d = cqDist(p[m.a], p[m.b]) || 1e-9, ux = (p[m.b][0] - p[m.a][0]) / d, uy = (p[m.b][1] - p[m.a][1]) / d; f[2 * m.a] = -ux; f[2 * m.a + 1] = -uy; f[2 * m.b] = ux; f[2 * m.b + 1] = uy; return {f, w:m.L - d}; }
/* Levenberg-Marquardt: con pocas medidas mueve lo mínimo el dibujo; con todas, llega a la solución exacta o de mínimos cuadrados */
function cqAjustar(p0, med){
  let p = p0.map(q => q.slice()), n = p.length * 2, lam = .1; const costo = q => med.reduce((s, m) => s + (m.L - cqDist(q[m.a], q[m.b])) ** 2, 0); let c = costo(p);
  for(let it = 0; it < 300 && c > 1e-22; it++){
    const N = Array.from({length:n}, () => Array(n).fill(0)), t = Array(n).fill(0);
    med.forEach(m => { const {f, w} = cqFila(p, m), k = [2 * m.a, 2 * m.a + 1, 2 * m.b, 2 * m.b + 1]; k.forEach(i => { t[i] += f[i] * w; k.forEach(j => { N[i][j] += f[i] * f[j]; }); }); });
    for(let i = 0; i < n; i++) N[i][i] += lam;
    const d = cqSistema(N, t); if(!d) break; const q = p.map((v, i) => [v[0] + d[2 * i], v[1] + d[2 * i + 1]]), cq = costo(q);
    if(cq < c){ const fin = c - cq < 1e-16 * (1 + c) && Math.max(...d.map(Math.abs)) < 1e-9; p = q; c = cq; lam = Math.max(lam / 5, 1e-9); if(fin) break; } else { lam *= 4; if(lam > 1e8) break; }
  }
  return {p, c};
}
function cqMedidas(q){ const n = q.v.length, o = []; q.lados.forEach((l, i) => o.push({k:'l:' + i, a:i, b:(i + 1) % n, L:cqNum(l.v), txt:`${i + 1}–${(i + 1) % n + 1}`, n:l.n, lado:true})); q.diag.forEach(d => o.push({k:'d:' + d.id, a:d.a, b:d.b, L:cqNum(d.v), txt:`${d.a + 1}–${d.b + 1}`, n:'Diagonal', lado:false})); return o; }
/* Resultado: {p, med, listo, faltan (medidas independientes que faltan), area, sArea, perimetro, ang, control, aviso} */
function cqResolver(q){
  const n = q.v.length, med = cqMedidas(q), ok = med.filter(m => m.L > 0), r = {p:q.v, med, listo:false, faltan:0, area:null, perimetro:null, ang:null, control:null, aviso:'', escala:false};
  if(!q.cerrada || n < 3) return r;
  if(ok.length) r.escala = true;
  const razon = ok.map(m => m.L / (cqDist(q.v[m.a], q.v[m.b]) || 1)).sort((a, b) => a - b), k = razon.length ? razon[razon.length >> 1] : 1, base = q.v.map(v => [v[0] * k, v[1] * k]), tam = Math.max(...base.map(v => cqDist(v, base[0]))), giro = v => v.map((b, i) => Math.sign(cqCruz(v[(i + n - 1) % n], b, v[(i + 1) % n]))).join();
  const sig = cqNum(q.err) || .01; let s = cqAjustar(base, ok);
  for(let i = 1; i <= 8 && Math.sqrt(s.c / Math.max(1, ok.length)) > sig; i++){          // dibujo muy distinto de la realidad: prueba otras partidas sin cambiar los quiebres de la figura
    const z = cqAjustar(base.map((v, j) => [v[0] + tam * .3 * Math.sin(i * 12.9 + j * 78.2), v[1] + tam * .3 * Math.sin(i * 39.3 + j * 11.1)]), ok); if(z.c < s.c * .9 && giro(z.p) === giro(base)) s = z; }
  r.p = s.p;
  /* determinación: matriz con el vértice 1 fijo y el lado 1–2 sobre el eje x */
  const rot = Math.atan2(r.p[1][1] - r.p[0][1], r.p[1][0] - r.p[0][0]), co = Math.cos(rot), se = Math.sin(rot), P = r.p.map(v => { const x = v[0] - r.p[0][0], y = v[1] - r.p[0][1]; return [x * co + y * se, y * co - x * se]; });
  const col = [2]; for(let i = 4; i < 2 * n; i++) col.push(i);
  const F = ok.map(m => { const f = cqFila(P, m); return col.map(c => f.f[c]); }), M = F.map(f => f.slice()); let rango = 0;
  const usadas = new Set(); for(;;){ let bi = -1, bj = -1, b = 1e-6; for(let i = rango; i < M.length; i++) for(let j = 0; j < col.length; j++) if(!usadas.has(j) && Math.abs(M[i][j]) > b){ b = Math.abs(M[i][j]); bi = i; bj = j; } if(bi < 0) break; [M[rango], M[bi]] = [M[bi], M[rango]]; usadas.add(bj); for(let i = rango + 1; i < M.length; i++){ const g = M[i][bj] / M[rango][bj]; if(g) for(let j = 0; j < col.length; j++) M[i][j] -= g * M[rango][j]; } rango++; }
  r.faltan = col.length - rango;
  const res = ok.map(m => ({m, e:cqDist(r.p[m.a], r.p[m.b]) - m.L})); ok.forEach((m, i) => { m.e = res[i].e; });
  const peor = res.reduce((a, b) => !a || Math.abs(b.e) > Math.abs(a.e) ? b : a, null), malo = peor && Math.abs(peor.e) > 3 * sig, extra = ok.length - rango;
  const dudosas = () => { const o = res.filter(x => Math.abs(x.e) > .3 * Math.abs(peor.e)).map(x => x.m.txt).slice(0, 4); return o.join(', '); };
  if(malo) r.aviso = `Las medidas no forman la figura (diferencia de ${cqFmt(Math.abs(peor.e), 3)} m). Revisa ${dudosas()}, o si los vértices del dibujo están en el orden correcto.`;
  if(extra > 0 && peor) r.control = {max:Math.abs(peor.e), ok:!malo, n:extra};
  if(!r.faltan && !malo){
    if(cqSeCruza(r.p) || Math.sign(cqArea(r.p)) !== Math.sign(cqArea(q.v))){ r.aviso = 'Con estas medidas los lados se cruzan. Revisa los valores o dibuja de nuevo la figura.'; return r; }
    r.listo = true; r.area = Math.abs(cqArea(r.p)); const sg = Math.sign(cqArea(r.p));
    r.perimetro = r.p.reduce((t, v, i) => t + cqDist(v, r.p[(i + 1) % n]), 0);
    r.ang = r.p.map((b, i) => { const a = r.p[(i + n - 1) % n], c = r.p[(i + 1) % n], g = Math.atan2(sg * cqCruz(b, c, a), (c[0] - b[0]) * (a[0] - b[0]) + (c[1] - b[1]) * (a[1] - b[1])) * 180 / Math.PI; return g < 0 ? g + 360 : g; });
    const recta = r.ang.findIndex(g => Math.abs(g - 180) < 12); if(recta >= 0 && n > 3) r.aviso = `La esquina ${recta + 1} queda casi en línea. Comprueba que en el dibujo quiebre hacia el lado correcto: con las mismas medidas podría ir hacia el otro.`;
    /* incertidumbre de la superficie por propagación del error de cada medida */
    const N = col.map((_, i) => col.map((_, j) => F.reduce((t, f) => t + f[i] * f[j], 0))), g = Array(2 * n).fill(0); P.forEach((v, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n]; g[2 * i] = (c[1] - a[1]) / 2; g[2 * i + 1] = (a[0] - c[0]) / 2; });
    const gg = col.map(c => g[c]), x = cqSistema(N, gg); r.sArea = x ? sig * Math.sqrt(Math.max(0, x.reduce((t, v, i) => t + v * gg[i], 0))) : null;
    if(r.sArea !== null && r.sArea > .05 * r.area) r.aviso = 'Figura muy sensible: alguna esquina queda casi en línea con sus vecinas. Agrega otra diagonal para asegurar la superficie.';
  }
  return r;
}
/* Coordenadas locales para exportar: esquina 1 en (0, 0) y lado 1–2 sobre el eje X */
function cqLocales(p){ const L = cqDist(p[0], p[1]) || 1, c = (p[1][0] - p[0][0]) / L, s = (p[1][1] - p[0][1]) / L; return p.map(v => { const x = v[0] - p[0][0], y = v[1] - p[0][1]; return [x * c + y * s, y * c - x * s]; }); }
function cqTitulo(q){ return q.nombre.trim() || 'Croquis sin nombre'; }

/* ---------- Dibujo SVG ---------- */
function cqSVG(q, r, o){
  o = Object.assign({ancho:360, alto:300, tinta:'var(--ink)', suave:'var(--ink-soft)', azul:'var(--blueprint)', falta:'var(--accent-text)', papel:'var(--paper-raised)', relleno:'var(--blueprint-soft)', activa:null, elige:null}, o);
  const p = r.p, n = p.length, xs = p.map(v => v[0]), ys = p.map(v => v[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0 || 1, dy = Math.max(...ys) - y0 || 1, mg = 44, e = Math.min((o.ancho - 2 * mg) / dx, (o.alto - 2 * mg) / dy), H = Math.min(o.alto, dy * e + 2 * mg), ox = (o.ancho - dx * e) / 2;
  const S = v => [+(ox + (v[0] - x0) * e).toFixed(1), +(H - mg - (v[1] - y0) * e).toFixed(1)], s = p.map(S), sg = Math.sign(cqArea(p)) || 1; let h = `<path d="M${s.map(v => v.join(' ')).join('L')}Z" fill="${o.relleno}"/>`;
  const rot = (m, a, b, fuera) => { let g = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; const L = cqDist(a, b) || 1, nx = (b[1] - a[1]) / L * -sg, ny = -(b[0] - a[0]) / L * -sg, k = fuera ? 11 : 0, f = fuera ? .5 : .42, x = a[0] + (b[0] - a[0]) * f + nx * k, y = a[1] + (b[1] - a[1]) * f + ny * k; if(g > 90) g -= 180; if(g <= -90) g += 180; const ok = m.L > 0, t = ok ? cqFmt(m.L, 2) : '?', c = m.k === o.activa ? o.azul : ok ? o.tinta : o.falta;
    return `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${g.toFixed(1)})" text-anchor="middle" dy=".35em" font-size="12.5" font-weight="600" fill="${c}" stroke="${o.papel}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${t}</text>`; };
  const D = r.med.filter(m => !m.lado), l = r.med.filter(m => m.lado);
  D.concat(l).forEach(m => { const a = s[m.a], b = s[m.b], act = m.k === o.activa, c = act ? o.azul : m.L > 0 ? (m.lado ? o.tinta : o.suave) : o.falta; h += `<path d="M${a.join(' ')}L${b.join(' ')}" stroke="${c}" stroke-width="${act ? 3.5 : m.lado ? 2 : 1.2}"${m.lado ? '' : ' stroke-dasharray="6 4"'} fill="none" stroke-linecap="round"/>`; });
  D.forEach(m => { h += rot(m, s[m.a], s[m.b], false); }); l.forEach(m => { h += rot(m, s[m.a], s[m.b], true); });
  s.forEach((v, i) => { h += `<circle cx="${v[0]}" cy="${v[1]}" r="9" fill="${o.elige === i ? o.azul : o.papel}" stroke="${o.azul}" stroke-width="1.6"/><text x="${v[0]}" y="${v[1]}" dy=".36em" text-anchor="middle" font-size="11" font-weight="700" fill="${o.elige === i ? o.papel : o.azul}">${i + 1}</text>`; });
  return {svg:`<svg viewBox="0 0 ${o.ancho} ${H.toFixed(0)}" role="img" aria-label="Croquis en planta" font-family="Inter, Arial, sans-serif">${h}</svg>`, s, ancho:o.ancho, alto:H};
}

/* ---------- DXF (AutoCAD R12, metros, escala real) ---------- */
function cqAscii(s){ return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–−]/g, '-').replace(/[^\x20-\x7e]/g, ' '); }
function cqDXF(lista){
  const e = [], n = v => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(4), capas = [['LADOS', 7], ['DIAGONALES', 8], ['VERTICES', 5], ['MEDIDAS', 2], ['TEXTOS', 7]]; let x0 = 0;
  const texto = (c, x, y, h, t, rot, j) => { e.push('0', 'TEXT', '8', c, '10', n(x), '20', n(y), '30', '0', '40', n(h), '1', cqAscii(t), '50', n(rot || 0)); if(j) e.push('72', '1', '11', n(x), '21', n(y), '31', '0'); };
  lista.forEach(q => { const r = cqResolver(q); if(!r.listo) return; const lo = cqLocales(r.p), mx = Math.min(...lo.map(v => v[0])), my = Math.min(...lo.map(v => v[1])), p = lo.map(v => [v[0] - mx + x0, v[1] - my]), an = Math.max(...p.map(v => v[0])) - x0, al = Math.max(...p.map(v => v[1])), h = Math.max(.05, Math.max(an, al) / 60), sg = Math.sign(cqArea(p));
    e.push('0', 'POLYLINE', '8', 'LADOS', '66', '1', '10', '0', '20', '0', '30', '0', '70', '1'); p.forEach(v => e.push('0', 'VERTEX', '8', 'LADOS', '10', n(v[0]), '20', n(v[1]), '30', '0')); e.push('0', 'SEQEND', '8', 'LADOS');
    r.med.filter(m => m.L > 0).forEach(m => { const a = p[m.a], b = p[m.b], L = cqDist(a, b); if(!m.lado) e.push('0', 'LINE', '8', 'DIAGONALES', '10', n(a[0]), '20', n(a[1]), '30', '0', '11', n(b[0]), '21', n(b[1]), '31', '0');
      let g = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if(g > 90) g -= 180; if(g <= -90) g += 180; const k = m.lado ? h * 1.6 : h * .5; texto('MEDIDAS', (a[0] + b[0]) / 2 + (b[1] - a[1]) / L * sg * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) / L * sg * k, h, m.L.toFixed(3) + (m.lado && m.n ? ' ' + m.n : ''), g, true); });
    p.forEach((v, i) => { e.push('0', 'POINT', '8', 'VERTICES', '10', n(v[0]), '20', n(v[1]), '30', '0'); texto('VERTICES', v[0] + h * .4, v[1] + h * .4, h, String(i + 1)); });
    texto('TEXTOS', x0, -h * 5, h * 1.4, cqTitulo(q) + '  -  ' + q.fecha); texto('TEXTOS', x0, -h * 7.5, h * 1.2, `SUPERFICIE ${r.area.toFixed(2)} m2   PERIMETRO ${r.perimetro.toFixed(3)} m`); x0 += an + Math.max(an, al) * .6; });
  const enc = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0', '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', String(capas.length)];
  capas.forEach(c => enc.push('0', 'LAYER', '2', c[0], '70', '0', '62', String(c[1]), '6', 'CONTINUOUS'));
  return enc.concat(['0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'], e, ['0', 'ENDSEC', '0', 'EOF', '']).join('\r\n');
}
/* ---------- Excel ---------- */
function cqHojas(lista){
  const f = (v, d) => v === null || !isFinite(v) ? '' : +v.toFixed(d), usados = new Set(['Resumen']), res = [['Croquis', 'Fecha', 'Superficie (m²)', '± (m²)', 'Superficie (ha)', 'Perímetro (m)', 'Mayor diferencia de control (m)', 'Observaciones']], hojas = [];
  lista.forEach((q, i) => { const r = cqResolver(q), c = cqLocales(r.p); res.push([cqTitulo(q), q.fecha, f(r.area, 2), f(r.sArea, 2), f(r.area / 1e4, 4), f(r.perimetro, 3), r.control ? f(r.control.max, 3) : '', q.obs]);
    let nom = `${i + 1} ${cqTitulo(q)}`.replace(/[\[\]:*?\/\\]/g, '-').slice(0, 28); while(usados.has(nom)) nom += '_'; usados.add(nom);
    hojas.push([nom, [[cqTitulo(q)], ['Fecha', q.fecha], [], ['Medida', 'Tipo', 'Medido (m)', 'Ajustado (m)', 'Diferencia (m)', 'Colinda con / nota'], ...r.med.map(m => [m.txt, m.lado ? 'Lado' : 'Diagonal', m.L > 0 ? f(m.L, 3) : 'falta', f(cqDist(r.p[m.a], r.p[m.b]), 3), m.L > 0 ? f(m.e, 3) : '', m.lado ? m.n : '']), [], ['Vértice', 'X local (m)', 'Y local (m)', 'Ángulo interior (°)'], ...c.map((v, k) => [k + 1, f(v[0], 3), f(v[1], 3), f(r.ang[k], 2)]), [], ['Coordenadas locales: esquina 1 en (0, 0) y lado 1–2 sobre el eje X, sin orientación al norte. Medidas referenciales: no fijan deslinde.']]]); });
  return [['Resumen', res], ...hojas];
}
if(typeof module !== 'undefined') module.exports = {CQ_FORMAS, cqCroquis, cqResolver, cqDiagonales, cqArea, cqDist, cqSVG, cqDXF, cqHojas, cqSeCruza, cqAjustar};
