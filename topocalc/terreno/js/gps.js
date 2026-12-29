/* Posición: GPS del teléfono (incluye «ubicación de prueba» de Android) o receptor GNSS externo por NMEA
   (Web Serial: USB o Bluetooth clásico SPP; Web Bluetooth: BLE). Todo entrega el mismo objeto. */
import { ajuste } from './util.js';
import { crearLector, FIX } from './nmea.js';

const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', NUS_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
let id = null, enlace = null, avisos = {}, vigia = null;
export let ultima = null;
export const activo = () => id !== null || enlace !== null;
export const externo = () => enlace !== null;
export const nombreEnlace = () => enlace?.nombre || 'GPS del teléfono';

/* Se resta la altura del jalón (antena sobre el punto) a toda cota recibida. */
function entregar(p) {
  const jalon = ajuste.leer('jalon', 0);
  ultima = { ...p, z: Number.isFinite(p.z) ? p.z - jalon : null, jalon };
  avisos.posicion?.(ultima);
}
export function iniciar(alRecibir, alFallar, alEstado) {
  avisos = { posicion: alRecibir, fallo: alFallar, estado: alEstado };
  if (!navigator.geolocation) return alFallar(new Error('Este equipo no entrega ubicación.'));
  id = navigator.geolocation.watchPosition(p => entregar({ lat: p.coords.latitude, lon: p.coords.longitude, z: p.coords.altitude, precision: p.coords.accuracy, rumbo: p.coords.heading, velocidad: p.coords.speed }),
    alFallar, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}

function epoca(e) {
  clearTimeout(vigia);
  vigia = setTimeout(() => { ultima = null; avisos.estado?.('Receptor sin datos'); }, 5000);
  if (!e.fix) { ultima = null; return avisos.estado?.(`SIN FIX · ${e.sats ?? 0} sat`); }
  const elip = ajuste.leer('cota', 'orto') === 'elip';
  entregar({ ...e, z: e.alt === null ? null : e.alt + (elip ? e.sep || 0 : 0), solucion: FIX[e.fix] || 'GNSS' });
}

async function abrirSerie(baud) {
  if (!navigator.serial) throw new Error('Este navegador no permite puertos serie. Usa Chrome actualizado (Android 138 o superior para Bluetooth).');
  const puerto = await navigator.serial.requestPort();
  await puerto.open({ baudRate: baud });
  const lector = puerto.readable.getReader(), texto = new TextDecoder(), leer = crearLector(epoca);
  const cerrar = async () => { try { await lector.cancel(); lector.releaseLock(); await puerto.close(); } catch { /* ya cerrado */ } };
  const bucle = async yo => {
    try { for (;;) { const { value, done } = await lector.read(); if (done) break; leer(texto.decode(value, { stream: true })); } } catch { /* se perdió el enlace */ }
    if (enlace === yo) { detener(); avisos.fallo?.(new Error('Se perdió la conexión con el receptor.')); }
  };
  return { nombre: 'Receptor serie (USB/Bluetooth)', cerrar, bucle };
}
async function abrirBLE() {
  if (!navigator.bluetooth) throw new Error('Este navegador no tiene Web Bluetooth. Usa Chrome.');
  const equipo = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [NUS, 0xffe0] });
  const servidor = await equipo.gatt.connect();
  let car = null;
  for (const [servicio, c] of [[NUS, NUS_TX], [0xffe0, 0xffe1]]) {
    try { car = await (await servidor.getPrimaryService(servicio)).getCharacteristic(c); break; } catch { /* probar el siguiente */ }
  }
  if (!car) { equipo.gatt.disconnect(); throw new Error('El equipo no ofrece un puerto NMEA por BLE (UART Nordic o FFE0).'); }
  const texto = new TextDecoder(), leer = crearLector(epoca);
  const dato = ev => leer(texto.decode(ev.target.value, { stream: true }));
  let yo;
  const perdido = () => { if (enlace === yo) { detener(); avisos.fallo?.(new Error('Se perdió la conexión con el receptor.')); } };
  car.addEventListener('characteristicvaluechanged', dato);
  equipo.addEventListener('gattserverdisconnected', perdido);
  await car.startNotifications();
  return yo = { nombre: equipo.name || 'Receptor BLE', cerrar: () => { car.removeEventListener('characteristicvaluechanged', dato); equipo.removeEventListener('gattserverdisconnected', perdido); equipo.gatt.disconnect(); }, bucle: () => {} };
}
/* Debe llamarse directamente desde un toque del usuario. */
export async function conectar(tipo, baud, alRecibir, alFallar, alEstado) {
  const nuevo = tipo === 'ble' ? await abrirBLE() : await abrirSerie(baud);
  detener();
  avisos = { posicion: alRecibir, fallo: alFallar, estado: alEstado };
  enlace = nuevo; alEstado('Esperando NMEA…');
  vigia = setTimeout(() => alEstado('Sin NMEA: revisa baudios y salida GGA'), 6000);
  nuevo.bucle(nuevo);
}
export function detener() {
  if (id !== null) navigator.geolocation.clearWatch(id);
  clearTimeout(vigia);
  const e = enlace; id = null; enlace = null; ultima = null;
  e?.cerrar();
}
