/* Cámara AR: dibuja los vértices y lados del predio sobre la imagen. Orientativo (GPS + brújula). */
import { $, num, avisar } from './util.js';
import { matrizOrientacion, aCamara, recortar } from './calculo.js';
import { crsPlano, aPlano } from './geo.js';
import { vertices } from './ficha-pdf.js';
import { precision } from './gnss.js';
import * as gps from './gps.js';

const OJOS = 1.5;   // altura supuesta del teléfono sobre el terreno (m)
let v = null;       // estado de la vista abierta
export const activaAR = () => !!v;

function orientar(ev) {
  if (!v) return;
  if (Number.isFinite(ev.webkitCompassHeading)) v.o = [360 - ev.webkitCompassHeading, ev.beta, ev.gamma];
  else if ((ev.absolute || ev.type === 'deviceorientationabsolute') && Number.isFinite(ev.alpha)) v.o = [ev.alpha, ev.beta, ev.gamma];
}

export async function abrir(e, crsElegido, activarGPS) {
  cerrar();
  if (!navigator.mediaDevices?.getUserMedia) return avisar('Este navegador no permite usar la cámara.');
  const caja = document.createElement('div');
  caja.id = 'ar';
  caja.innerHTML = `<video autoplay playsinline muted></video><canvas></canvas>
    <div class="arriba"><div id="arAviso">Buscando posición…</div><button id="arCerrar" aria-label="Cerrar">✕</button></div>
    <label class="abajo">Ajustar brújula <b id="arGrados">0°</b><input id="arAjuste" type="range" min="-90" max="90" value="0"><small>Alinea los marcadores con un vértice que reconozcas.</small></label>`;
  document.body.append(caja);
  const crs = crsPlano(crsElegido, e.coords[0][0]);
  v = { caja, crs, o: null, ajuste: 0, pts: vertices(e).map(c => aPlano(crs, c)), cerrado: e.tipo === 'poligono' };
  const yo = v;
  $('arCerrar').onclick = cerrar;
  $('arAjuste').oninput = ev => { yo.ajuste = +ev.target.value; $('arGrados').textContent = `${yo.ajuste}°`; };
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch { /* sin brújula */ }
  addEventListener('deviceorientationabsolute', orientar); addEventListener('deviceorientation', orientar);
  activarGPS();
  try {
    const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (v !== yo) return flujo.getTracks().forEach(t => t.stop());
    yo.flujo = flujo; caja.querySelector('video').srcObject = flujo;
  } catch (err) { cerrar(); return avisar('No se pudo abrir la cámara: ' + (err.name === 'NotAllowedError' ? 'permiso denegado.' : err.message), 8000); }
  try { yo.bloqueo = await navigator.wakeLock?.request('screen'); } catch { /* opcional */ }
  if (v === yo) dibujar();
}

function dibujar() {
  if (!v) return;
  v.cuadro = requestAnimationFrame(dibujar);
  const lienzo = v.caja.querySelector('canvas'), video = v.caja.querySelector('video'), W = v.caja.clientWidth, H = v.caja.clientHeight, d = devicePixelRatio || 1;
  if (lienzo.width !== Math.round(W * d) || lienzo.height !== Math.round(H * d)) { lienzo.width = Math.round(W * d); lienzo.height = Math.round(H * d); }
  const g = lienzo.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  const p = gps.ultima, aviso = $('arAviso');
  if (!p) return void (aviso.textContent = 'Buscando posición…');
  if (!v.o) return void (aviso.textContent = 'Sin brújula: mueve el teléfono en forma de 8. Si no aparece, este equipo no permite AR.');
  aviso.textContent = `⚠ Solo referencial · ${p.solucion || 'GPS'} ±${precision(p.precision)}: los marcadores pueden verse desplazados. No fijes deslindes con esta vista.`;

  // Foco en píxeles: se asume un campo de ~66° en el lado largo de la cámara, recortada para cubrir la pantalla.
  const vw = video.videoWidth || W, vh = video.videoHeight || H, escala = Math.max(W / vw, H / vh);
  const foco = Math.max(vw, vh) * escala / 2 / Math.tan(33 * Math.PI / 180);
  const R = matrizOrientacion(...v.o), giro = screen.orientation?.angle || 0, yo = aPlano(v.crs, [p.lon, p.lat]);
  const cam = v.pts.map(q => ({ suelo: aCamara(R, [q.x - yo.x, q.y - yo.y, -OJOS], v.ajuste, giro), alto: aCamara(R, [q.x - yo.x, q.y - yo.y, 0.3], v.ajuste, giro), dist: Math.hypot(q.x - yo.x, q.y - yo.y) }));
  const pantalla = c => [W / 2 + foco * c.x / c.f, H / 2 - foco * c.y / c.f];
  const tramo = (a, b) => { const r = recortar(a, b); if (!r) return; g.beginPath(); g.moveTo(...pantalla(r[0])); g.lineTo(...pantalla(r[1])); g.stroke(); };
  g.lineWidth = 4; g.strokeStyle = '#ffd600'; g.shadowColor = '#000'; g.shadowBlur = 4;
  const n = cam.length;
  for (let i = 0; i < (v.cerrado ? n : n - 1); i++) tramo(cam[i].suelo, cam[(i + 1) % n].suelo);
  g.textAlign = 'center'; g.font = '800 16px system-ui,sans-serif';
  cam.forEach((c, i) => {
    g.strokeStyle = '#ff1744'; tramo(c.suelo, c.alto);
    if (c.alto.f < 0.3) return;
    const [x, y] = pantalla(c.alto);
    g.fillStyle = '#fff'; g.fillText(`K${i + 1} · ${num(c.dist, c.dist < 10 ? 1 : 0)} m`, x, y - 8);
  });
}

export function cerrar() {
  if (!v) return;
  cancelAnimationFrame(v.cuadro); v.flujo?.getTracks().forEach(t => t.stop()); v.bloqueo?.release(); v.caja.remove(); v = null;
  removeEventListener('deviceorientationabsolute', orientar); removeEventListener('deviceorientation', orientar);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) cerrar(); });
