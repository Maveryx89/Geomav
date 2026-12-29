/* Puente entre lon/lat (almacenado) y el plano de cálculo. Si el CRS elegido es Lat/Lon se usa el UTM del huso del lugar. */
import { CRS, esGeografico, desdeLonLat, aLonLat } from './crs.js';
export function crsPlano(crs, lon) {
  if (!esGeografico(crs)) return crs;
  return lon < -72 ? 'EPSG:32718' : 'EPSG:32719';
}
export const nombrePlano = c => `${CRS[c].largo} (${c})`;
export const aPlano = (c, coord) => { const [x, y] = desdeLonLat(c, coord[0], coord[1]); return { x, y, z: coord[2] ?? null }; };
export const aCoord = (c, p) => { const [lon, lat] = aLonLat(c, p.x, p.y); return [lon, lat, p.z ?? null]; };
