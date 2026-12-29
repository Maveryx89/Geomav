/* Mapa Leaflet: bases (con caché de mosaicos vistos), capas del proyecto y etiquetas de vértices. */
import { esc, ajuste } from './util.js';

const CACHE_TILES = 'geomav-terreno-tiles';   // sin prefijo «topocalc-»: el service worker no la borra al actualizar
const MAX_TILES = 1500;

/* Capa de mosaicos que guarda lo que ya se vio, para usarlo sin señal. No hay descarga masiva (los proveedores la prohíben). */
const CapaCache = L.TileLayer.extend({
  createTile(coords, done) {
    const img = document.createElement('img');
    const url = this.getTileUrl(coords);
    const directo = () => { img.onload = () => done(null, img); img.onerror = e => done(e, img); img.src = url; };
    (async () => {
      const cache = await caches.open(CACHE_TILES);
      let r = await cache.match(url);
      if (!r) {
        r = await fetch(url, { mode: 'cors' });
        if (!r.ok) throw new Error(r.status);
        await cache.put(url, r.clone());
        if (Math.random() < 0.02) { const k = await cache.keys(); for (let i = 0; i < k.length - MAX_TILES; i++) await cache.delete(k[i]); }
      }
      const obj = URL.createObjectURL(await r.blob());
      img.onload = () => { URL.revokeObjectURL(obj); done(null, img); };
      img.src = obj;
    })().catch(directo);
    return img;
  }
});

export const mapa = L.map('mapa', { preferCanvas: true, zoomControl: false, maxZoom: 22 }).setView([-35.4264, -71.6554], 14);
let base = null;
export function ponerBase(id) {
  if (base) mapa.removeLayer(base);
  const o = { maxZoom: 22, maxNativeZoom: 19 };
  const xyz = ajuste.leer('xyz', '');
  if (id === 'sat') base = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { ...o, attribution: 'Imágenes © Esri' });   // solo en línea (misma capa que geomav.me/mapa)
  else if (id === 'xyz' && xyz) base = new CapaCache(xyz, { ...o, attribution: 'Capa XYZ propia' });
  else if (id === 'nada') base = null;
  else base = new CapaCache('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { ...o, attribution: '© OpenStreetMap' });
  base?.addTo(mapa);
  ajuste.guardar('base', id);
}
ponerBase(ajuste.leer('base', 'osm'));

const vectores = L.layerGroup().addTo(mapa);
const etiquetas = L.layerGroup().addTo(mapa);
let datos = { capas: [], elementos: [] };
const ll = c => [c[1], c[0]];

let alTocar = null;
export const alTocarElemento = fn => { alTocar = fn; };
export const verticesVisibles = () => { const v = new Set(datos.capas.filter(c => c.visible).map(c => c.id)); return datos.elementos.filter(e => v.has(e.capaId)).flatMap(e => e.coords); };
export function dibujar(capas, elementos, encuadrar) {
  datos = { capas, elementos };
  vectores.clearLayers();
  const porId = new Map(capas.map(c => [c.id, c]));
  const limites = L.latLngBounds([]);
  for (const e of elementos) {
    const c = porId.get(e.capaId);
    if (!c?.visible) continue;
    const pts = e.coords.map(ll);
    const est = { color: c.color, weight: 2.5 };
    const f = e.tipo === 'poligono' ? L.polygon(pts, { ...est, fillOpacity: 0.12 })
      : e.tipo === 'linea' ? L.polyline(pts, est)
      : L.circleMarker(pts[0], { radius: 5, color: '#fff', weight: 2, fillColor: c.color, fillOpacity: 1 });
    f.on('click', ev => alTocar?.(e, ev));
    f.addTo(vectores);
    pts.forEach(p => limites.extend(p));
  }
  if (encuadrar && limites.isValid()) mapa.fitBounds(limites, { paddingTopLeft: [30, 130], paddingBottomRight: [30, 80], maxZoom: 19 });
  rotular();
}

/* Etiquetas solo al acercarse y dentro de la vista (un DXF puede traer miles de vértices). */
function rotular() {
  etiquetas.clearLayers();
  if (mapa.getZoom() < 17 || !ajuste.leer('etiquetas', true)) return;
  const vista = mapa.getBounds();
  const porId = new Map(datos.capas.map(c => [c.id, c]));
  let n = 0;
  for (const e of datos.elementos) {
    const c = porId.get(e.capaId);
    if (!c?.visible || !c.etiquetas) continue;
    const curvos = new Set(e.curvos);
    let vertice = 0;
    for (let i = 0; i < e.coords.length && n < 400; i++) {
      if (curvos.has(i)) continue;
      vertice++;
      const p = ll(e.coords[i]);
      if (!vista.contains(p)) continue;
      const texto = e.tipo === 'punto' ? e.nombre : String(vertice);
      if (!texto) continue;
      L.tooltip({ permanent: true, direction: 'top', className: 'vert', offset: [0, -3] }).setLatLng(p).setContent(esc(texto)).addTo(etiquetas);
      n++;
    }
  }
}
mapa.on('moveend', rotular);
export const refrescarEtiquetas = rotular;
