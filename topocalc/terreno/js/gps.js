/* GPS del teléfono (incluye «ubicación de prueba» de Android si una app puente entrega el receptor GNSS). NMEA directo: Fase 4. */
let id = null;
export let ultima = null;
export const activo = () => id !== null;
export function iniciar(alRecibir, alFallar) {
  if (!navigator.geolocation) return alFallar(new Error('Este equipo no entrega ubicación.'));
  id = navigator.geolocation.watchPosition(p => {
    ultima = { lat: p.coords.latitude, lon: p.coords.longitude, z: p.coords.altitude, precision: p.coords.accuracy, rumbo: p.coords.heading, velocidad: p.coords.speed };
    alRecibir(ultima);
  }, alFallar, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}
export function detener() { if (id !== null) navigator.geolocation.clearWatch(id); id = null; ultima = null; }
