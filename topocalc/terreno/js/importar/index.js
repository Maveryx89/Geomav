import { leerDXF } from './dxf.js';
import { leerCSV } from './csv.js';
import { desdeGeoJSON, leerKML } from './geo.js';
import { leerTexto } from '../util.js';

export const ACEPTA = '.dxf,.dwg,.ncz,.kml,.kmz,.geojson,.json,.csv,.txt';
export const AYUDA_DWG = 'Los DWG no se leen en el teléfono. Conviértelo a DXF: en AutoCAD/Civil 3D usa GUARDARCOMO → «DXF de AutoCAD 2010–2018»; sin AutoCAD, usa ODA File Converter (gratuito, en PC).';

export async function importarArchivo(archivo, crs, orden) {
  const ext = archivo.name.split('.').pop().toLowerCase();
  const capa = archivo.name.replace(/\.[^.]+$/, '');
  if (ext === 'dwg') throw new Error(AYUDA_DWG);
  if (ext === 'ncz') throw new Error('NCZ (Netcad): próximamente. Por ahora exporta a DXF o KML desde Netcad.');
  if (ext === 'kml' || ext === 'kmz') return leerKML(archivo, capa);
  const texto = await leerTexto(archivo);
  if (ext === 'dxf') return leerDXF(texto, crs);
  if (ext === 'csv' || ext === 'txt') return leerCSV(texto, crs, orden);
  if (ext === 'geojson' || ext === 'json') return desdeGeoJSON(JSON.parse(texto), crs, capa);
  throw new Error('Formato no compatible: .' + ext);
}
