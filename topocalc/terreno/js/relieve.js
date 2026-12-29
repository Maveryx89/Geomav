/* Elevación y pendiente de un polígono: con las cotas del archivo del usuario o con un DEM abierto en línea
   (AWS Terrain Tiles, formato Terrarium; en Chile proviene de SRTM, ~30 m). Orientativo: no es un levantamiento. */
import * as C from './calculo.js';
import { crsPlano, aPlano, aCoord } from './geo.js';

const Z = 13;
function resumen(pts, fuente) {
  const zs = pts.map(p => p.z), plano = C.planoMedio(pts), tin = C.pendientesTIN(pts);
  return { fuente, n: pts.length, min: Math.min(...zs), max: Math.max(...zs), media: zs.reduce((a, b) => a + b, 0) / zs.length, plano, tin };
}
/* Cotas de vértices y puntos que caen dentro (o a menos de 1 m) del polígono. */
export function desdeArchivo(poligono, elementos) {
  const crs = crsPlano('EPSG:4326', poligono.coords[0][0]), pol = poligono.coords.map(c => aPlano(crs, c)), vistos = new Map();
  for (const e of elementos) for (const c of e.coords) {
    if (!Number.isFinite(c[2])) continue;
    const p = aPlano(crs, c);
    if (C.dentro(p, pol) || C.limite(p, pol).d < 1) vistos.set(`${p.x.toFixed(2)},${p.y.toFixed(2)}`, p);
  }
  const pts = [...vistos.values()];
  return pts.length >= 3 ? resumen(pts.slice(0, 3000), 'Cotas del archivo') : null;
}

const teselas = new Map();
async function tesela(x, y) {
  const k = `${x}/${y}`;
  if (!teselas.has(k)) teselas.set(k, (async () => {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`);
    if (!r.ok) throw new Error('No se pudo descargar la elevación.');
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
    return g.getImageData(0, 0, 256, 256).data;
  })().catch(e => { teselas.delete(k); throw e; }));
  return teselas.get(k);
}
/* Cota interpolada (bilineal entre centros de píxel). */
async function cota(lon, lat) {
  const n = 2 ** Z, r = lat * Math.PI / 180;
  const px = (lon + 180) / 360 * n * 256 - 0.5, py = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * 256 - 0.5;
  const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
  const leer = async (x, y) => { const d = await tesela(Math.floor(x / 256), Math.floor(y / 256)), i = ((y % 256) * 256 + (x % 256)) * 4; return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; };
  const [a, b, c, d] = await Promise.all([leer(x0, y0), leer(x0 + 1, y0), leer(x0, y0 + 1), leer(x0 + 1, y0 + 1)]);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
export async function desdeDEM(poligono) {
  const crs = crsPlano('EPSG:4326', poligono.coords[0][0]), pol = poligono.coords.map(c => aPlano(crs, c));
  const xs = pol.map(p => p.x), ys = pol.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (Math.max(x1 - x0, y1 - y0) > 5000) throw new Error('El predio supera los 5 km: divídelo para analizarlo.');
  const paso = Math.max(20, Math.sqrt((x1 - x0) * (y1 - y0) / 400)), planos = [...pol];
  for (let x = x0 + paso / 2; x < x1; x += paso) for (let y = y0 + paso / 2; y < y1; y += paso) if (C.dentro({ x, y }, pol)) planos.push({ x, y });
  const pts = [];
  for (const p of planos) { const [lon, lat] = aCoord(crs, p); pts.push({ x: p.x, y: p.y, z: await cota(lon, lat) }); }
  return { ...resumen(pts, 'DEM en línea (~30 m)'), chico: Math.max(x1 - x0, y1 - y0) < 90 };
}
