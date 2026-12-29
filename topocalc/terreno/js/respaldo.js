/* Respaldo local: .zip con respaldo.json (también se puede restaurar el .json suelto). Restaurar AGREGA, no reemplaza. */
import { db } from './db.js';
import { descargar } from './util.js';

export async function exportar(proyectoId) {
  const proyectos = proyectoId ? [await db.proyectos.get(proyectoId)] : await db.proyectos.toArray();
  const ids = proyectos.map(p => p.id);
  const zip = new JSZip(), fotos = await db.fotos.where('proyectoId').anyOf(ids).toArray();
  const json = JSON.stringify({ formato: 'geomav-terreno', version: 3, fecha: new Date().toISOString(), proyectos,
    capas: await db.capas.where('proyectoId').anyOf(ids).toArray(), elementos: await db.elementos.where('proyectoId').anyOf(ids).toArray(), fotos: fotos.map(({ blob, ...f }) => ({ ...f, tipo: blob.type })), registros: await db.registros.where('proyectoId').anyOf(ids).toArray() });
  zip.file('respaldo.json', json);
  for (const f of fotos) zip.file(`fotos/${f.id}`, await f.blob.arrayBuffer(), { compression: 'STORE' });
  const nombre = proyectoId ? proyectos[0].nombre.replace(/[^\p{L}\p{N} _-]/gu, '') : 'todo';
  descargar(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `terreno-${nombre}-${new Date().toISOString().slice(0, 10)}.zip`);
}

export async function restaurar(archivo) {
  let texto, zip = null;
  if (/\.zip$/i.test(archivo.name)) {
    zip = await JSZip.loadAsync(await archivo.arrayBuffer());
    const f = zip.file('respaldo.json');
    if (!f) throw new Error('El zip no es un respaldo de Terreno.');
    texto = await f.async('string');
  } else texto = await archivo.text();
  const r = JSON.parse(texto);
  if (r.formato !== 'geomav-terreno' || !Array.isArray(r.proyectos)) throw new Error('No es un respaldo de Terreno.');
  // Las fotos se leen antes: una transacción de IndexedDB se cierra si espera algo ajeno a la base.
  const fotos = [];
  for (const { id, tipo, ...f } of r.fotos || []) {
    const z = zip?.file(`fotos/${id}`);
    if (z) fotos.push({ ...f, blob: new Blob([await z.async('arraybuffer')], { type: tipo }) });
  }
  await db.transaction('rw', db.proyectos, db.capas, db.elementos, db.fotos, db.registros, async () => {
    const mapP = new Map(), mapC = new Map(), mapE = new Map();
    for (const { id, ...p } of r.proyectos) mapP.set(id, await db.proyectos.add(p));
    for (const { id, ...c } of r.capas) mapC.set(id, await db.capas.add({ ...c, proyectoId: mapP.get(c.proyectoId) }));
    for (const { id, ...e } of r.elementos) mapE.set(id, await db.elementos.add({ ...e, proyectoId: mapP.get(e.proyectoId), capaId: mapC.get(e.capaId) }));
    await db.fotos.bulkAdd(fotos.map(f => ({ ...f, proyectoId: mapP.get(f.proyectoId), elementoId: mapE.get(f.elementoId) })));
    await db.registros.bulkAdd((r.registros || []).map(({ id, ...g }) => ({ ...g, proyectoId: mapP.get(g.proyectoId) })));
  });
  return r.proyectos.length;
}
