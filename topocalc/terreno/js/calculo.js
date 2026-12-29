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
