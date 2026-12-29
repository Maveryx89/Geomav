export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }) : '—';
export const ajuste = {
  leer(k, def) { try { return JSON.parse(localStorage.getItem('terreno_' + k)) ?? def; } catch { return def; } },
  guardar(k, v) { try { localStorage.setItem('terreno_' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
};
let t;
export function avisar(msg, ms = 4000) { const a = $('aviso'); a.textContent = msg; a.hidden = false; clearTimeout(t); t = setTimeout(() => { a.hidden = true; }, ms); }
export function descargar(blob, nombre) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** Texto de un archivo: UTF-8 y, si falla, Windows-1252 (DXF/CSV antiguos con tildes y ñ). */
export async function leerTexto(archivo) {
  const buf = await archivo.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}

/* Grados decimales → GMS, p. ej. 35°25'13.48"S (mismo formato del Conversor de Coordenadas). */
export function gms(v, positivo, negativo) {
  const t = Math.round(Math.abs(v) * 360000);   // centésimas de segundo: evita mostrar 60.00"
  const g = Math.floor(t / 360000), m = Math.floor(t / 6000) % 60, s = (t % 6000) / 100;
  return `${g}°${String(m).padStart(2, '0')}'${s.toFixed(2).padStart(5, '0')}"${v < 0 ? negativo : positivo}`;
}
