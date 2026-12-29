/* Sistemas de referencia. Los datos se guardan SIEMPRE en lon/lat (WGS84) y se proyectan al mostrar/importar.
   OJO con los códigos EPSG: 5361 = UTM 19S y 5362 = UTM 18S (5360 es el geográfico SIRGAS-Chile 2002, no una zona UTM).
   SIRGAS-Chile <-> WGS84 se trata como transformación nula (+towgs84=0): difieren en decímetros por época/tectónica,
   irrelevante con GPS de teléfono pero NO para control RTK. */
const utm = (z, ell) => `+proj=utm +zone=${z} +south +ellps=${ell} ${ell === 'GRS80' ? '+towgs84=0,0,0,0,0,0,0 ' : '+datum=WGS84 '}+units=m +no_defs`;

export const CRS = {
  'EPSG:5361':  { nombre: 'SIRGAS 19S',     largo: 'SIRGAS-Chile 2002 / UTM 19S', def: utm(19, 'GRS80') },
  'EPSG:5362':  { nombre: 'SIRGAS 18S',     largo: 'SIRGAS-Chile 2002 / UTM 18S', def: utm(18, 'GRS80') },
  'EPSG:20049': { nombre: 'SIRGAS21 19S',   largo: 'SIRGAS-Chile 2021 / UTM 19S', def: utm(19, 'GRS80') },
  'EPSG:20048': { nombre: 'SIRGAS21 18S',   largo: 'SIRGAS-Chile 2021 / UTM 18S', def: utm(18, 'GRS80') },
  'EPSG:32719': { nombre: 'WGS84 19S',      largo: 'WGS 84 / UTM 19S', def: utm(19, 'WGS84') },
  'EPSG:32718': { nombre: 'WGS84 18S',      largo: 'WGS 84 / UTM 18S', def: utm(18, 'WGS84') },
  'EPSG:4326':  { nombre: 'Lat/Lon',        largo: 'WGS 84 geográficas', def: '+proj=longlat +datum=WGS84 +no_defs' }
};
for (const [codigo, c] of Object.entries(CRS)) proj4.defs(codigo, c.def);

export const esGeografico = codigo => codigo === 'EPSG:4326';
/** [x, y] en `codigo` -> [lon, lat] */
export const aLonLat = (codigo, x, y) => esGeografico(codigo) ? [x, y] : proj4(codigo, 'EPSG:4326', [x, y]);
/** [lon, lat] -> [x, y] en `codigo` */
export const desdeLonLat = (codigo, lon, lat) => esGeografico(codigo) ? [lon, lat] : proj4('EPSG:4326', codigo, [lon, lat]);
/** ¿Parecen coordenadas UTM del hemisferio sur? (para detectar planos en coordenadas locales) */
export const pareceUTM = (x, y) => x > 100000 && x < 900000 && y > 1000000 && y < 10000000;
export const pareceLonLat = (x, y) => Math.abs(x) <= 180 && Math.abs(y) <= 90;
export const opcionesCRS = sel => Object.entries(CRS).map(([k, c]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${c.nombre}</option>`).join('');
