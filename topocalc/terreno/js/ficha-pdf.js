/* Ficha PDF del predio (jsPDF + QR, todo en el teléfono): plano vectorial, resumen y cuadro de coordenadas. */
import { num, ajuste, avisar, descargar } from './util.js';
import { db } from './db.js';
import { area, tramos, gms, redondo } from './calculo.js';
import { crsPlano, aPlano, nombrePlano } from './geo.js';

const cargar = src => new Promise((ok, mal) => {
  if (document.querySelector(`script[data-v="${src}"]`)) return ok();
  const s = document.createElement('script'); s.src = src; s.dataset.v = src; s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('No se pudo cargar el generador de PDF.')); }; document.head.append(s);
});
/* Las fuentes base de PDF solo cubren Latin-1. */
const limpio = t => String(t ?? '').replace(/[^\x20-\x7E -ÿ\n]/g, '?');

export function vertices(e) {
  const curvos = new Set(e.curvos);
  return e.coords.filter((_, i) => !curvos.has(i));
}

export async function crear(e, crsElegido, opciones = {}) {
  await Promise.all([cargar('vendor/jspdf.umd.min.js'), cargar('vendor/qrcode.js')]);
  const proyecto = await db.proyectos.get(e.proyectoId);
  const crs = crsPlano(crsElegido, e.coords[0][0]), todos = e.coords.map(c => aPlano(crs, c)), K = vertices(e).map(c => aPlano(crs, c));
  const A = area(todos), T = tramos(K, true), per = tramos(todos, true).reduce((s, t) => s + t.d, 0);
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const texto = (t, x, y, o) => doc.text(limpio(t), x, y, o);
  const fuente = (tam, negrita) => { doc.setFont('helvetica', negrita ? 'bold' : 'normal'); doc.setFontSize(tam); };

  fuente(15, true); texto(e.nombre || 'Predio', 14, 16);
  fuente(9); texto(`${proyecto?.nombre || ''} · ${new Date().toLocaleDateString('es-CL')}`, 14, 21.5);
  if (opciones.autor) texto(`Elaborado por: ${opciones.autor}`, 196, 21.5, { align: 'right' });

  /* Plano: se encaja en el marco con una escala gráfica exacta. */
  const marco = { x: 14, y: 25, w: 182, h: 130 };
  doc.setDrawColor(30); doc.setLineWidth(0.4); doc.rect(marco.x, marco.y, marco.w, marco.h);
  const xs = todos.map(p => p.x), ys = todos.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min((marco.w - 40) / Math.max(x1 - x0, 0.01), (marco.h - 34) / Math.max(y1 - y0, 0.01));   // mm por metro
  const P = p => [marco.x + marco.w / 2 + (p.x - (x0 + x1) / 2) * k, marco.y + marco.h / 2 - (p.y - (y0 + y1) / 2) * k];
  doc.setLineWidth(0.6); doc.setDrawColor(44, 107, 126); doc.setFillColor(221, 232, 234);
  const pl = todos.map(P);
  doc.lines(pl.slice(1).map((p, i) => [p[0] - pl[i][0], p[1] - pl[i][1]]), pl[0][0], pl[0][1], [1, 1], 'FD', true);
  const centro = K.reduce((c, p) => { const q = P(p); return [c[0] + q[0] / K.length, c[1] + q[1] / K.length]; }, [0, 0]);
  fuente(7);
  for (const t of T) {
    const a = P(K[t.i]), b = P(K[t.j]), largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (largo < 11) continue;                                      // los tramos muy cortos quedan solo en el cuadro
    let ang = -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    const r = ang * Math.PI / 180, rot = `${num(t.d)} m`, ancho = doc.getTextWidth(rot) / 2;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [-Math.sin(r), -Math.cos(r)];
    const lado = (m[0] - centro[0]) * n[0] + (m[1] - centro[1]) * n[1] >= 0 ? 1.6 : -3.4;   // hacia afuera
    doc.text(rot, m[0] + n[0] * lado - Math.cos(r) * ancho, m[1] + n[1] * lado + Math.sin(r) * ancho, { angle: ang });
  }
  fuente(8, true); doc.setFillColor(44, 107, 126);
  K.forEach((p, i) => {
    const q = P(p), dx = q[0] - centro[0], dy = q[1] - centro[1], d = Math.hypot(dx, dy) || 1;
    doc.circle(q[0], q[1], 0.8, 'F');
    if (K.length <= 60) texto(`K${i + 1}`, q[0] + dx / d * 4.5, q[1] + dy / d * 4.5 + 1, { align: 'center' });
  });
  /* Norte de cuadrícula y barra de escala */
  const nx = marco.x + marco.w - 10, ny = marco.y + 6;
  doc.setFillColor(20); doc.triangle(nx, ny, nx - 3, ny + 10, nx, ny + 7.5, 'F'); doc.setLineWidth(0.3); doc.setDrawColor(20); doc.triangle(nx, ny, nx + 3, ny + 10, nx, ny + 7.5, 'S');
  fuente(9, true); texto('N', nx, ny + 14, { align: 'center' });
  const metros = redondo(50 / k), L = metros * k, bx = marco.x + 6, by = marco.y + marco.h - 7;
  for (let i = 0; i < 4; i++) { doc.setFillColor(i % 2 ? 255 : 20); doc.rect(bx + i * L / 4, by, L / 4, 1.8, 'FD'); }
  fuente(7); texto('0', bx, by - 1); texto(`${num(metros, metros < 1 ? 1 : 0)} m`, bx + L, by - 1, { align: 'center' });

  /* Resumen */
  let y = marco.y + marco.h + 8;
  const fila = (a, b) => { fuente(9); texto(a, 14, y); fuente(9, true); texto(b, 52, y); y += 5; };
  fila('Superficie', `${num(A)} m²  (${num(A / 10000, 4)} ha)`);
  fila('Perímetro', `${num(per)} m`);
  fila('Vértices', String(K.length));
  if (e.fachada != null) { const t = tramos(todos, true)[e.fachada]; if (t) fila('Fachada', `${num(t.d)} m`); }
  if (opciones.comercial && proyecto?.estado) fila('Estado', proyecto.estado);
  if (opciones.comercial && proyecto?.precio != null && proyecto.precio !== '') fila('Precio', `${num(+proyecto.precio, proyecto.moneda === 'UF' ? 2 : 0)} ${proyecto.moneda || ''}`);
  fila('Referencia', `${nombrePlano(crs)} · ${crs}`);

  /* QR con la ubicación del centro */
  const lon = e.coords.reduce((s, c) => s + c[0], 0) / e.coords.length, lat = e.coords.reduce((s, c) => s + c[1], 0) / e.coords.length;
  const url = `https://www.google.com/maps?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
  const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), lado = 30, qx = 196 - lado, qy = marco.y + marco.h + 6;
  doc.setFillColor(0);
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (qr.isDark(f, c)) doc.rect(qx + c * lado / n, qy + f * lado / n, lado / n + 0.02, lado / n + 0.02, 'F');
  doc.link(qx, qy, lado, lado, { url }); fuente(7); texto('Ubicación en el mapa', qx + lado / 2, qy + lado + 3.5, { align: 'center' });

  /* Cuadro de coordenadas */
  y = Math.max(y, qy + lado + 9);
  const col = [16, 44, 74, 106, 130, 156, 194], cab = ['Vértice', 'Este (m)', 'Norte (m)', 'Cota (m)', 'Tramo', 'Distancia (m)', 'Azimut'];
  const encabezado = () => {
    doc.setFillColor(221, 232, 234); doc.rect(14, y - 4, 182, 6, 'F'); fuente(8, true);
    cab.forEach((t, i) => texto(t, col[i], y, i === 6 ? { align: 'right' } : undefined)); y += 6; fuente(8);
  };
  encabezado();
  K.forEach((p, i) => {
    if (y > 278) { doc.addPage(); y = 18; encabezado(); }
    const t = T[i];
    [`K${i + 1}`, num(p.x), num(p.y), p.z == null ? '-' : num(p.z), `K${t.i + 1}-K${t.j + 1}`, num(t.d), gms(t.az)].forEach((v, c) => texto(v, col[c], y, c === 6 ? { align: 'right' } : undefined));
    y += 4.6;
  });
  const curvo = K.length !== todos.length;
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i); fuente(7); doc.setTextColor(90);
    texto(`Documento referencial: no reemplaza un plano firmado ni fija deslindes. Distancias y azimutes de cuadrícula UTM.${curvo ? ' Los tramos curvos figuran por su cuerda.' : ''}`, 14, 288);
    texto(`GeoMav · Topo de Bolsillo · ${i}/${paginas}`, 196, 292, { align: 'right' }); doc.setTextColor(0);
  }
  return doc;
}

export async function generar(e, crs, opciones, compartir) {
  try {
    const doc = await crear(e, crs, opciones);
    const nombre = `ficha-${(e.nombre || 'predio').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'predio'}.pdf`;
    const archivo = new File([doc.output('blob')], nombre, { type: 'application/pdf' });
    if (compartir && navigator.canShare?.({ files: [archivo] })) await navigator.share({ files: [archivo], title: e.nombre || 'Ficha' });
    else descargar(archivo, nombre);
  } catch (err) { if (err.name !== 'AbortError') avisar(err.message, 9000); }
}
