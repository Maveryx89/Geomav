/* IndexedDB (Dexie). Un proyecto tiene capas; cada capa tiene elementos con coords [[lon, lat, z|null], ...]. */
export const db = new Dexie('geomav-terreno');
db.version(1).stores({ proyectos: '++id, nombre, modificado', capas: '++id, proyectoId', elementos: '++id, proyectoId, capaId' });
db.version(2).stores({ fotos: '++id, proyectoId, elementoId' });
db.version(3).stores({ registros: '++id, proyectoId' });

export const COLORES = ['#e53935', '#1565c0', '#f9a825', '#2e7d32', '#8e24aa', '#00838f', '#ef6c00', '#000000'];
export const tocar = id => db.proyectos.update(id, { modificado: Date.now() });
export const crearProyecto = nombre => db.proyectos.add({ nombre, creado: Date.now(), modificado: Date.now() });

export async function borrarProyecto(id) {
  await db.transaction('rw', db.proyectos, db.capas, db.elementos, db.fotos, db.registros, async () => {
    await db.registros.where('proyectoId').equals(id).delete();
    await db.fotos.where('proyectoId').equals(id).delete();
    await db.elementos.where('proyectoId').equals(id).delete();
    await db.capas.where('proyectoId').equals(id).delete();
    await db.proyectos.delete(id);
  });
}
export async function borrarCapa(id) {
  await db.transaction('rw', db.capas, db.elementos, db.fotos, async () => {
    await db.fotos.where('elementoId').anyOf(await db.elementos.where('capaId').equals(id).primaryKeys()).delete();
    await db.elementos.where('capaId').equals(id).delete();
    await db.capas.delete(id);
  });
}
export async function capaPorNombre(proyectoId, nombre, color) {
  const capas = await db.capas.where('proyectoId').equals(proyectoId).toArray();
  const c = capas.find(x => x.nombre === nombre);
  return c ? c.id : db.capas.add({ proyectoId, nombre, color: color || COLORES[capas.length % COLORES.length], visible: true, etiquetas: true });
}
/** grupos: [{ capa, color, elementos:[{tipo, nombre, desc, coords}] }] */
export async function guardarImportacion(proyectoId, grupos) {
  await db.transaction('rw', db.proyectos, db.capas, db.elementos, async () => {
    for (const g of grupos) {
      const capaId = await capaPorNombre(proyectoId, g.capa, g.color);
      await db.elementos.bulkAdd(g.elementos.map(e => ({ ...e, proyectoId, capaId })));
    }
    await tocar(proyectoId);
  });
}
