/* Respaldo local: .zip con respaldo.json (también se puede restaurar el .json suelto). Restaurar AGREGA, no reemplaza. */
import { db } from './db.js';
import { descargar } from './util.js';

export async function exportar(proyectoId) {
  const proyectos = proyectoId ? [await db.proyectos.get(proyectoId)] : await db.proyectos.toArray();
  const ids = proyectos.map(p => p.id);
  const json = JSON.stringify({ formato: 'geomav-terreno', version: 1, fecha: new Date().toISOString(), proyectos,
    capas: await db.capas.where('proyectoId').anyOf(ids).toArray(), elementos: await db.elementos.where('proyectoId').anyOf(ids).toArray() });
  const zip = new JSZip(); zip.file('respaldo.json', json);
  const nombre = proyectoId ? proyectos[0].nombre.replace(/[^\p{L}\p{N} _-]/gu, '') : 'todo';
  descargar(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `terreno-${nombre}-${new Date().toISOString().slice(0, 10)}.zip`);
}

export async function restaurar(archivo) {
  let texto;
  if (/\.zip$/i.test(archivo.name)) {
    const f = (await JSZip.loadAsync(await archivo.arrayBuffer())).file('respaldo.json');
    if (!f) throw new Error('El zip no es un respaldo de Terreno.');
    texto = await f.async('string');
  } else texto = await archivo.text();
  const r = JSON.parse(texto);
  if (r.formato !== 'geomav-terreno' || !Array.isArray(r.proyectos)) throw new Error('No es un respaldo de Terreno.');
  await db.transaction('rw', db.proyectos, db.capas, db.elementos, async () => {
    const mapP = new Map(), mapC = new Map();
    for (const { id, ...p } of r.proyectos) mapP.set(id, await db.proyectos.add(p));
    for (const { id, ...c } of r.capas) mapC.set(id, await db.capas.add({ ...c, proyectoId: mapP.get(c.proyectoId) }));
    await db.elementos.bulkAdd(r.elementos.map(({ id, ...e }) => ({ ...e, proyectoId: mapP.get(e.proyectoId), capaId: mapC.get(e.capaId) })));
  });
  return r.proyectos.length;
}
