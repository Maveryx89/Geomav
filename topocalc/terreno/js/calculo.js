/* Cálculos planos (cuadrícula UTM). Puntos = {x: Este, y: Norte, z?}. Azimut en grados desde el Norte, horario.
   Sin dependencias: se puede probar con Node. */
const rad = g => g * Math.PI / 180;
export const norm360 = a => ((a % 360) + 360) % 360;
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const azimut = (a, b) => norm360(Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI);

/* Área con signo (positiva = antihorario). Se resta el primer punto para no perder precisión con coordenadas UTM. */
export function areaSigno(p) {
  let s = 0; const o = p[0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += (a.x - o.x) * (b.y - o.y) - (b.x - o.x) * (a.y - o.y);
  }
  return s / 2;
}
export const area = p => p.length < 3 ? 0 : Math.abs(areaSigno(p));
export function tramos(p, cerrado) {
  const n = cerrado && p.length > 2 ? p.length : p.length - 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => { const j = (i + 1) % p.length; return { i, j, d: dist(p[i], p[j]), az: azimut(p[i], p[j]) }; });
}
export const largo = (p, cerrado) => tramos(p, cerrado).reduce((s, t) => s + t.d, 0);

export function rumbo(az) {
  if (az <= 90) return { ns: 'N', ang: az, ew: 'E' };
  if (az <= 180) return { ns: 'S', ang: 180 - az, ew: 'E' };
  if (az <= 270) return { ns: 'S', ang: az - 180, ew: 'O' };
  return { ns: 'N', ang: 360 - az, ew: 'O' };
}
export function gms(g) {
  let s = Math.round(Math.abs(g) * 36000);             // décimas de segundo
  const d = Math.floor(s / 36000); s -= d * 36000;
  const m = Math.floor(s / 600); s -= m * 600;
  return `${g < 0 ? '-' : ''}${d}°${String(m).padStart(2, '0')}'${(s / 10).toFixed(1).padStart(4, '0')}"`;
}
/* Acepta «123.5», «123,5», «123 30 00» o 123°30'00". */
export function leerAngulo(t) {
  const p = String(t).trim().replace(/,/g, '.').split(/[°'"\s]+/).filter(Boolean).map(Number);
  if (!p.length || p.length > 3 || p.some(v => !Number.isFinite(v))) return NaN;
  if (p.slice(1).some(v => v < 0 || v >= 60)) return NaN;
  const g = Math.abs(p[0]) + (p[1] || 0) / 60 + (p[2] || 0) / 3600;
  return String(t).trim().startsWith('-') ? -g : g;
}
export const radiacion = (a, az, d) => ({ x: a.x + d * Math.sin(rad(az)), y: a.y + d * Math.cos(rad(az)) });

export function inversa(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), az = azimut(a, b);
  const dz = Number.isFinite(a.z) && Number.isFinite(b.z) ? b.z - a.z : null;
  return { dx, dy, d, az, dz, pendiente: dz !== null && d > 0 ? dz / d * 100 : null };
}
/* Intersección de dos direcciones. Devuelve null si son paralelas o si el cruce queda hacia atrás. */
export function interAz(a, azA, b, azB) {
  const u = { x: Math.sin(rad(azA)), y: Math.cos(rad(azA)) }, v = { x: Math.sin(rad(azB)), y: Math.cos(rad(azB)) };
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-9) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  const s = (dx * v.y - dy * v.x) / den, t = (dx * u.y - dy * u.x) / den;
  return s < 0 || t < 0 ? null : { x: a.x + s * u.x, y: a.y + s * u.y };
}
/* Intersección distancia-distancia: hasta dos soluciones, {izq, der} mirando de A hacia B. */
export function interDist(a, ra, b, rb) {
  const d = dist(a, b);
  if (!d || ra + rb < d - 1e-9 || Math.abs(ra - rb) > d + 1e-9) return null;
  const l = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - l * l));
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, mx = a.x + l * ux, my = a.y + l * uy;
  return { izq: { x: mx - h * uy, y: my + h * ux }, der: { x: mx + h * uy, y: my - h * ux } };
}
/* Recorre lados [{az, d}] desde `inicio`: error de cierre respecto del punto de partida. */
export function cierre(inicio, lados) {
  const pts = [inicio];
  for (const l of lados) pts.push(radiacion(pts.at(-1), l.az, l.d));
  const fin = pts.at(-1), ex = fin.x - inicio.x, ey = fin.y - inicio.y, e = Math.hypot(ex, ey), per = lados.reduce((s, l) => s + l.d, 0);
  return { pts, ex, ey, e, perimetro: per, precision: e > 1e-9 ? per / e : Infinity };
}
/* Corta el polígono con una paralela al lado `lado` para que la parte junto a ese lado tenga `objetivo` m².
   Devuelve null si el área no es posible o si la línea corta el deslinde más de 2 veces (predio muy irregular). */
export function subdividir(p, lado, objetivo) {
  const total = area(p);
  if (p.length < 3 || !(objetivo > 0 && objetivo < total)) return null;
  const a = p[lado], b = p[(lado + 1) % p.length], d = dist(a, b), signo = Math.sign(areaSigno(p));
  const n = { x: -signo * (b.y - a.y) / d, y: signo * (b.x - a.x) / d };          // normal hacia el interior
  const h = q => (q.x - a.x) * n.x + (q.y - a.y) * n.y;
  const recortar = (k, dentro) => {
    const out = []; let cruces = 0;
    for (let i = 0; i < p.length; i++) {
      const u = p[i], v = p[(i + 1) % p.length], hu = h(u) - k, hv = h(v) - k;
      const iu = dentro ? hu <= 0 : hu > 0, iv = dentro ? hv <= 0 : hv > 0;
      if (iu) out.push(u);
      if (iu !== iv) { const t = hu / (hu - hv); out.push({ x: u.x + t * (v.x - u.x), y: u.y + t * (v.y - u.y), corte: true }); cruces++; }
    }
    return { out, cruces };
  };
  const alturas = p.map(h);
  let lo = Math.min(...alturas), hi = Math.max(...alturas);
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (area(recortar(m, true).out) < objetivo) lo = m; else hi = m; }
  const k = (lo + hi) / 2, A = recortar(k, true), B = recortar(k, false);
  if (A.cruces !== 2 || Math.abs(area(A.out) - objetivo) > 0.01) return null;
  return { lote: A.out, resto: B.out, corte: A.out.filter(q => q.corte) };
}

/* ---------- Replanteo y límite ---------- */
export function distSegmento(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
export function dentro(p, pol) {
  let in_ = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const a = pol[i], b = pol[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) in_ = !in_;
  }
  return in_;
}
export function limite(p, pol) {
  let d = Infinity, lado = 0;
  for (let i = 0; i < pol.length; i++) { const k = distSegmento(p, pol[i], pol[(i + 1) % pol.length]); if (k < d) { d = k; lado = i; } }
  return { d, lado, dentro: dentro(p, pol) };
}
/* Posición del objetivo respecto de quien mira hacia `rumboEquipo`. */
export function relativo(az, d, rumboEquipo) {
  const a = rad(az - rumboEquipo);
  return { adelante: d * Math.cos(a), derecha: d * Math.sin(a) };
}

/* ---------- Pendientes ---------- */
/* Plano z = a·x + b·y + c por mínimos cuadrados: pendiente general (%) y hacia dónde baja (azimut). */
export function planoMedio(p) {
  const n = p.length; if (n < 3) return null;
  const m = k => p.reduce((s, q) => s + q[k], 0) / n, mx = m('x'), my = m('y'), mz = m('z');
  let xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
  for (const q of p) { const x = q.x - mx, y = q.y - my, z = q.z - mz; xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z; }
  const det = xx * yy - xy * xy; if (Math.abs(det) < 1e-6 * (xx * yy || 1)) return null;
  const a = (xz * yy - yz * xy) / det, b = (yz * xx - xz * xy) / det;
  return { pendiente: Math.hypot(a, b) * 100, bajaHacia: norm360(Math.atan2(-a, -b) * 180 / Math.PI) };
}
/* Triangulación de Delaunay (Bowyer-Watson). Suficiente para algunos miles de puntos. */
export function delaunay(pts) {
  const n = pts.length; if (n < 3) return [];
  const ox = pts[0].x, oy = pts[0].y, P = pts.map(q => ({ x: q.x - ox, y: q.y - oy }));
  const R = 20 * Math.max(1, ...P.map(q => Math.abs(q.x) + Math.abs(q.y)));
  P.push({ x: -R, y: -R }, { x: R, y: -R }, { x: 0, y: R });
  const tri = (a, b, c) => {
    const A = P[a], B = P[b], C = P[c], d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
    const x = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d, y = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
    return { v: [a, b, c], x, y, r2: (A.x - x) ** 2 + (A.y - y) ** 2 };
  };
  let T = [tri(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const q = P[i], bordes = new Map();
    T = T.filter(t => {
      if ((q.x - t.x) ** 2 + (q.y - t.y) ** 2 > t.r2 * (1 + 1e-12)) return true;
      for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a; bordes.set(key, bordes.has(key) ? null : [a, b]); }
      return false;
    });
    for (const e of bordes.values()) if (e) { const t = tri(e[0], e[1], i); if (t) T.push(t); }
  }
  return T.filter(t => t.v.every(v => v < n)).map(t => t.v);
}
/* Pendiente media y máxima (%) de los triángulos, ponderada por área; omite astillas (ángulos < 10°). */
export function pendientesTIN(pts) {
  let suma = 0, areaT = 0, max = 0;
  for (const [i, j, k] of delaunay(pts)) {
    const a = pts[i], b = pts[j], c = pts[k];
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nz = ux * vy - uy * vx, A = Math.abs(nz) / 2;
    const L2 = Math.max(ux * ux + uy * uy, vx * vx + vy * vy, (c.x - b.x) ** 2 + (c.y - b.y) ** 2);
    if (A / L2 < 0.08) continue;
    const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz) / Math.abs(nz) * 100;
    suma += s * A; areaT += A; max = Math.max(max, s);
  }
  return areaT ? { media: suma / areaT, max } : null;
}
export const cardinal = az => ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(norm360(az) / 45) % 8];

/* ---------- Realidad aumentada ---------- */
/* Matriz W3C DeviceOrientation (ejes del teléfono expresados en Este, Norte, Arriba). */
export function matrizOrientacion(alpha, beta, gamma) {
  const a = rad(alpha), b = rad(beta), g = rad(gamma), cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  return [[cA * cG - sA * sB * sG, -cB * sA, cA * sG + cG * sA * sB], [cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB], [-cB * sG, sB, cB * cG]];
}
/* Vector (este, norte, arriba) → cámara: x derecha, y arriba, f hacia adelante. `ajuste` gira el azimut; `giro` es el de la pantalla. */
export function aCamara(R, v, ajuste = 0, giro = 0) {
  const k = rad(ajuste), e = v[0] * Math.cos(k) + v[1] * Math.sin(k), n = v[1] * Math.cos(k) - v[0] * Math.sin(k), u = v[2];
  const x = R[0][0] * e + R[1][0] * n + R[2][0] * u, y = R[0][1] * e + R[1][1] * n + R[2][1] * u, z = R[0][2] * e + R[1][2] * n + R[2][2] * u;
  const t = rad(giro);
  return { x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t), f: -z };
}
/* Recorta un tramo por el plano delantero de la cámara. */
export function recortar(a, b, cerca = 0.3) {
  if (a.f < cerca && b.f < cerca) return null;
  const corte = (p, q) => { const t = (cerca - p.f) / (q.f - p.f); return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y), f: cerca }; };
  return [a.f < cerca ? corte(a, b) : a, b.f < cerca ? corte(b, a) : b];
}
/* Largo «redondo» (1, 2 o 5 ×10ⁿ) para barras de escala. */
export function redondo(m) { const p = 10 ** Math.floor(Math.log10(m)); return (m >= 5 * p ? 5 : m >= 2 * p ? 2 : 1) * p; }
