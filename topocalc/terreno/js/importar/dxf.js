/* DXF ASCII. Entidades: POINT, LINE, LWPOLYLINE, POLYLINE (con arcos «bulge»), CIRCLE, ARC, TEXT, MTEXT, INSERT (solo punto de inserción). */
import { aLonLat, pareceUTM, pareceLonLat, esGeografico } from '../crs.js';

const PASO = Math.PI / 36;   // arcos discretizados cada 5°

/* Vértices intermedios de un tramo con bulge = tan(ángulo/4). */
function arcoBulge(a, b, bulge) {
  const ang = 4 * Math.atan(bulge), dx = b.x - a.x, dy = b.y - a.y, cuerda = Math.hypot(dx, dy);
  if (!cuerda) return [];
  const r = cuerda / (2 * Math.sin(ang / 2)), h = r * Math.cos(ang / 2);
  const cx = (a.x + b.x) / 2 - h * dy / cuerda, cy = (a.y + b.y) / 2 + h * dx / cuerda;
  const a0 = Math.atan2(a.y - cy, a.x - cx), n = Math.ceil(Math.abs(ang) / PASO), R = Math.abs(r);
  return Array.from({ length: n - 1 }, (_, i) => { const t = a0 + ang * (i + 1) / n; return { x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), z: a.z, curva: true }; });
}
function polilinea(verts, cerrada) {
  const out = [];
  verts.forEach((v, i) => {
    out.push(v);
    const sig = verts[i + 1] || (cerrada ? verts[0] : null);
    if (v.bulge && sig) out.push(...arcoBulge(v, sig, v.bulge));
  });
  return out;
}
const arco = (c, r, ini, fin) => {
  let barrido = fin - ini; while (barrido <= 0) barrido += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(barrido / PASO));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: c.x + r * Math.cos(ini + barrido * i / n), y: c.y + r * Math.sin(ini + barrido * i / n), z: c.z, curva: i > 0 && i < n }));
};

export function leerDXF(texto, crs) {
  if (texto.startsWith('AutoCAD Binary DXF')) throw new Error('Es un DXF binario. En el CAD usa «Guardar como» DXF ASCII (R2010–R2018).');
  const dxf = new DxfParser().parseSync(texto);
  const tabla = dxf?.tables?.layer?.layers || {};
  const capas = new Map(), ignoradas = {}; let fuera = 0;
  const sumar = (ent, tipo, pts, nombre = '') => {
    const espejo = (ent.extrusionDirectionZ ?? ent.extrusionDirection?.z) < 0 ? -1 : 1;   // entidades dibujadas «desde abajo» (OCS)
    const coords = [], curvos = [];
    for (const p of pts) {
      const x = p.x * espejo, y = p.y;
      const ok = esGeografico(crs) ? pareceLonLat(x, y) : pareceUTM(x, y);
      if (!ok) { fuera++; return; }
      const [lon, lat] = aLonLat(crs, x, y), z = p.z ?? ent.elevation;
      if (p.curva) curvos.push(coords.length);
      coords.push([lon, lat, Number.isFinite(z) && z !== 0 ? z : null]);
    }
    if (!coords.length) return;
    const capa = ent.layer || '0';
    if (!capas.has(capa)) capas.set(capa, []);
    capas.get(capa).push({ tipo, nombre, desc: ent.type, coords, ...(curvos.length && { curvos }) });
  };
  for (const e of dxf?.entities || []) {
    if (e.inPaperSpace) continue;
    if (e.type === 'POINT') sumar(e, 'punto', [e.position]);
    else if (e.type === 'LINE') sumar(e, 'linea', e.vertices);
    else if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && !e.isPolyfaceMesh && !e.is3dPolygonMesh) {
      const v = polilinea(e.vertices, e.shape);
      sumar(e, e.shape && v.length > 2 ? 'poligono' : 'linea', v);
    }
    else if (e.type === 'CIRCLE') sumar(e, 'poligono', arco(e.center, e.radius, 0, 2 * Math.PI).slice(0, -1).map(p => ({ ...p, curva: true })));
    else if (e.type === 'ARC') sumar(e, 'linea', arco(e.center, e.radius, e.startAngle, e.endAngle));
    else if (e.type === 'TEXT' || e.type === 'MTEXT') sumar(e, 'punto', [e.startPoint || e.position], String(e.text || '').replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;]*;|[{}]/g, ''));
    else if (e.type === 'INSERT') sumar(e, 'punto', [e.position], e.name);
    else ignoradas[e.type] = (ignoradas[e.type] || 0) + 1;
  }
  const avisos = [];
  if (fuera) avisos.push(`${fuera} entidad(es) fuera de rango ${esGeografico(crs) ? 'Lat/Lon' : 'UTM'}: ¿plano en coordenadas locales o CRS equivocado?`);
  const ig = Object.entries(ignoradas).map(([k, v]) => `${v} ${k}`).join(', ');
  if (ig) avisos.push(`No importado: ${ig}.`);
  const color = n => Number.isFinite(tabla[n]?.color) && tabla[n].color !== 0xffffff ? '#' + tabla[n].color.toString(16).padStart(6, '0') : undefined;
  return { grupos: [...capas].map(([capa, elementos]) => ({ capa, color: color(capa), elementos })), avisos };
}
