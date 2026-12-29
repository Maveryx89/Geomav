/* CSV/TXT de puntos: P,N,E,Z,Desc (o P,E,N,Z,Desc). Separador ; tab , o espacios; coma decimal si el separador no es la coma. */
import { aLonLat, esGeografico } from '../crs.js';

export function leerCSV(texto, crs, orden = 'PNEZD') {
  const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const m = lineas[Math.min(1, lineas.length - 1)] || '';
  const sep = m.includes(';') ? ';' : m.includes('\t') ? '\t' : m.includes(',') ? ',' : /\s+/;
  const n = s => Number((sep === ',' ? s : s.replace(',', '.')).trim() || NaN);
  const elementos = []; let omitidas = 0;
  for (const l of lineas) {
    const [p, a, b, z, ...d] = l.split(sep).map(s => s.trim().replace(/^"|"$/g, ''));
    let va = n(a ?? ''), vb = n(b ?? '');
    if (!Number.isFinite(va) || !Number.isFinite(vb)) { omitidas++; continue; }      // encabezado o línea mala
    let E = orden === 'PENZD' ? va : vb, N = orden === 'PENZD' ? vb : va;
    const [lon, lat] = aLonLat(crs, E, N);                                           // en Lat/Lon: N = latitud, E = longitud
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || (!esGeografico(crs) && Math.abs(E) < 1000)) { omitidas++; continue; }
    const cota = z ? n(z) : NaN;
    elementos.push({ tipo: 'punto', nombre: p || '', desc: d.join(' '), coords: [[lon, lat, Number.isFinite(cota) ? cota : null]] });
  }
  return { grupos: elementos.length ? [{ capa: 'Puntos', elementos }] : [], avisos: omitidas ? [`${omitidas} línea(s) omitida(s) (encabezado o datos no válidos).`] : [] };
}
