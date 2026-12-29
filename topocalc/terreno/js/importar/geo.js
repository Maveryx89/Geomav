/* GeoJSON, KML y KMZ. */
import { aLonLat, pareceLonLat } from '../crs.js';
import { leerTexto } from '../util.js';

export function desdeGeoJSON(gj, crs, capaDef) {
  const capas = new Map(); let omitidos = 0;
  const conv = c => { const [lon, lat] = pareceLonLat(c[0], c[1]) ? c : aLonLat(crs, c[0], c[1]); return [lon, lat, Number.isFinite(c[2]) ? c[2] : null]; };
  const sumar = (props, tipo, coords) => {
    if (tipo === 'poligono' && coords.length > 3) {                                   // quita el vértice de cierre repetido
      const a = coords[0], b = coords.at(-1);
      if (a[0] === b[0] && a[1] === b[1]) coords = coords.slice(0, -1);
    }
    const capa = String(props.layer || props.capa || capaDef);
    if (!capas.has(capa)) capas.set(capa, []);
    capas.get(capa).push({ tipo, nombre: String(props.name ?? props.nombre ?? ''), desc: String(props.description?.value ?? props.description ?? props.desc ?? ''), coords: coords.map(conv) });
  };
  const geom = (g, p) => {
    if (!g) { omitidos++; return; }
    const c = g.coordinates;
    if (g.type === 'Point') sumar(p, 'punto', [c]);
    else if (g.type === 'MultiPoint') c.forEach(x => sumar(p, 'punto', [x]));
    else if (g.type === 'LineString') sumar(p, 'linea', c);
    else if (g.type === 'MultiLineString') c.forEach(x => sumar(p, 'linea', x));
    else if (g.type === 'Polygon') c.forEach(r => sumar(p, 'poligono', r));
    else if (g.type === 'MultiPolygon') c.forEach(pol => pol.forEach(r => sumar(p, 'poligono', r)));
    else if (g.type === 'GeometryCollection') g.geometries.forEach(x => geom(x, p));
    else omitidos++;
  };
  const feats = gj.type === 'FeatureCollection' ? gj.features : gj.type === 'Feature' ? [gj] : [{ geometry: gj }];
  feats.forEach(f => geom(f.geometry, f.properties || {}));
  return { grupos: [...capas].map(([capa, elementos]) => ({ capa, elementos })), avisos: omitidos ? [`${omitidos} elemento(s) sin geometría compatible.`] : [] };
}

export async function leerKML(archivo, capa) {
  let texto;
  if (/\.kmz$/i.test(archivo.name)) {
    const zip = await JSZip.loadAsync(await archivo.arrayBuffer());
    const kml = Object.values(zip.files).find(f => /\.kml$/i.test(f.name));
    if (!kml) throw new Error('El KMZ no contiene ningún KML.');
    texto = await kml.async('string');
  } else texto = await leerTexto(archivo);
  const xml = new DOMParser().parseFromString(texto, 'text/xml');
  if (xml.querySelector('parsererror')) throw new Error('El KML está dañado.');
  return desdeGeoJSON(toGeoJSON.kml(xml), 'EPSG:4326', capa);
}
