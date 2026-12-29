/* NMEA 0183 (puro, probado en Node): GGA da la época; GST la precisión; RMC rumbo y velocidad. */
export const FIX = { 0: 'SIN FIX', 1: 'SINGLE', 2: 'DGPS', 3: 'PPS', 4: 'FIX', 5: 'FLOAT', 6: 'ESTIMADA', 9: 'SBAS' };
const num = s => (s === undefined || s === '' ? null : Number.isFinite(+s) ? +s : null);
export function sumaControl(cuerpo) { let x = 0; for (let i = 0; i < cuerpo.length; i++) x ^= cuerpo.charCodeAt(i); return x.toString(16).toUpperCase().padStart(2, '0'); }
function grados(v, h) {
  const n = num(v); if (n === null || !h) return null;
  const g = Math.floor(n / 100), d = g + (n - g * 100) / 60;
  return h === 'S' || h === 'W' ? -d : d;
}
/* Devuelve {tipo, campos} solo si la suma de control es correcta. */
export function sentencia(linea) {
  const m = /\$([^$*]+)\*([0-9A-Fa-f]{2})\s*$/.exec(linea);
  if (!m || sumaControl(m[1]) !== m[2].toUpperCase()) return null;
  const campos = m[1].split(',');
  return { tipo: campos[0].slice(-3), campos };
}
/* Error horizontal aproximado (m) cuando el receptor no envía GST: HDOP × un valor típico según el tipo de solución. */
export const estimar = (fix, hdop) => (hdop || 2) * ({ 2: 0.8, 4: 0.015, 5: 0.3, 9: 1 }[fix] ?? 3);
export function crearLector(alEpoca) {
  let resto = '', gst = null, rmc = null;
  function linea(l) {
    const s = sentencia(l); if (!s) return;
    const c = s.campos;
    if (s.tipo === 'GST') gst = { t: c[1], lat: num(c[6]), lon: num(c[7]), alt: num(c[8]), n: 0 };
    else if (s.tipo === 'RMC') rmc = { vel: num(c[7]) === null ? null : num(c[7]) * 0.514444, rumbo: num(c[8]) };
    else if (s.tipo === 'GGA') {
      const fix = num(c[6]) || 0, lat = grados(c[2], c[3]), lon = grados(c[4], c[5]), hdop = num(c[8]);
      // GST suele llegar después de GGA: se usa la última, mientras no tenga más de 3 épocas.
      const g = gst && gst.n++ < 3 && gst.lat !== null && gst.lon !== null ? gst : null;
      alEpoca({ fix: lat === null || lon === null ? 0 : fix, lat, lon, sats: num(c[7]), hdop, alt: num(c[9]), sep: num(c[11]), edad: num(c[13]),
        precision: g ? Math.hypot(g.lat, g.lon) : estimar(fix, hdop), estimada: !g, sigZ: g?.alt ?? null, rumbo: rmc?.rumbo ?? null, velocidad: rmc?.vel ?? null });
    }
  }
  return texto => {
    const partes = (resto + texto).split(/\r?\n/);
    resto = partes.pop().slice(-512);
    partes.forEach(linea);
  };
}
