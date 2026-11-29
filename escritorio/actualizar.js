// Actualizaciones de GEOMAV Tours 360 desde las Releases de GitHub (tags escritorio-vX.Y.Z).
// Busca la versión más nueva, descarga el instalador, verifica su SHA-256 y lo ejecuta en modo silencioso;
// el instalador cierra la app, reemplaza los archivos y la vuelve a abrir. Los tours del usuario no se tocan.
const { app, dialog, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

const REPO = 'Maveryx89/Geomav';
const PAGINA = `https://github.com/${REPO}/releases`;
const CADA = 6 * 3600 * 1000; // revisión automática como máximo cada 6 horas

const archivoConf = () => path.join(app.getPath('userData'), 'actualizaciones.json');
function leerConf() {
  try { return Object.assign({ auto: true, ultima: 0, omitir: '' }, JSON.parse(fs.readFileSync(archivoConf(), 'utf8'))); }
  catch (e) { return { auto: true, ultima: 0, omitir: '' }; }
}
function guardarConf(c) { try { fs.writeFileSync(archivoConf(), JSON.stringify(c)); } catch (e) { /* sin importancia */ } }

function cmp(a, b) {
  const x = String(a).split('.').map(n => parseInt(n, 10) || 0), y = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1; }
  return 0;
}

async function ultimaVersion() {
  const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
    headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'GEOMAV-Tours-360/' + app.getVersion() }
  });
  if (!r.ok) throw new Error('GitHub respondió ' + r.status);
  const lista = await r.json();
  let mejor = null;
  for (const rel of lista) {
    const m = /^escritorio-v(\d+\.\d+\.\d+)$/.exec(rel.tag_name || '');
    if (!m || rel.draft || rel.prerelease) continue;
    const exe = (rel.assets || []).find(a => /\.exe$/i.test(a.name));
    if (!exe) continue;
    if (!mejor || cmp(m[1], mejor.version) > 0) {
      mejor = { version: m[1], notas: (rel.body || '').trim(), url: exe.browser_download_url, nombre: exe.name, bytes: exe.size,
        sha256: /^sha256:([0-9a-f]{64})$/i.test(exe.digest || '') ? exe.digest.slice(7).toLowerCase() : '' };
    }
  }
  return mejor;
}

async function descargar(info, win) {
  const destino = path.join(app.getPath('temp'), 'geomav-actualizacion', info.nombre);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const r = await net.fetch(info.url, { headers: { 'User-Agent': 'GEOMAV-Tours-360/' + app.getVersion() } });
  if (!r.ok || !r.body) throw new Error('No se pudo descargar (' + r.status + ')');
  const total = Number(r.headers.get('content-length')) || info.bytes || 0;
  const hash = crypto.createHash('sha256'), out = fs.createWriteStream(destino), lector = r.body.getReader();
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      hash.update(value); n += value.length;
      if (!out.write(Buffer.from(value))) await new Promise(ok => out.once('drain', ok));
      if (win && total) { win.setProgressBar(n / total); win.setTitle(`GEOMAV Tours 360 · descargando actualización ${Math.round(n / total * 100)}%`); }
    }
  } finally {
    await new Promise(ok => out.end(ok));
    if (win) { win.setProgressBar(-1); win.setTitle('GEOMAV Tours 360'); }
  }
  if (total && n !== total) throw new Error('La descarga quedó incompleta');
  if (info.sha256 && hash.digest('hex') !== info.sha256) { fs.rmSync(destino, { force: true }); throw new Error('El archivo descargado no coincide con el publicado (SHA-256)'); }
  return destino;
}

let ocupado = false;
// manual: true cuando el usuario lo pide desde el menú (avisa también si no hay novedades o si falla).
async function buscar(win, manual) {
  if (ocupado) return;
  const c = leerConf();
  if (!manual && (!c.auto || Date.now() - c.ultima < CADA)) return;
  ocupado = true;
  try {
    const info = await ultimaVersion();
    c.ultima = Date.now(); guardarConf(c);
    if (!info || cmp(info.version, app.getVersion()) <= 0) {
      if (manual) dialog.showMessageBox(win, { type: 'info', title: 'Actualizaciones', message: 'Tienes la versión más reciente', detail: 'GEOMAV Tours 360 ' + app.getVersion() });
      return;
    }
    if (!manual && c.omitir === info.version) return;
    const notas = info.notas ? '\n\nNovedades:\n' + info.notas.slice(0, 900) : '';
    const r = await dialog.showMessageBox(win, {
      type: 'info', title: 'Actualización disponible', noLink: true,
      buttons: ['Descargar e instalar', 'Más tarde', 'Omitir esta versión'], defaultId: 0, cancelId: 1,
      message: `Hay una versión nueva: ${info.version}`,
      detail: `Tienes la ${app.getVersion()}. La descarga pesa ${(info.bytes / 1048576).toFixed(0)} MB. Al instalar, la app se cierra y se vuelve a abrir sola; tus tours no se tocan.${notas}`
    });
    if (r.response === 2) { c.omitir = info.version; guardarConf(c); return; }
    if (r.response !== 0) return;
    const exe = await descargar(info, win);
    const ok = await dialog.showMessageBox(win, {
      type: 'question', title: 'Instalar actualización', noLink: true, buttons: ['Instalar y reiniciar', 'Cancelar'], defaultId: 0, cancelId: 1,
      message: `Versión ${info.version} descargada`, detail: 'Guarda (descarga el ZIP de) tu tour si tienes cambios sin exportar antes de continuar.'
    });
    if (ok.response !== 0) return;
    spawn(exe, ['/S', '/ACTUALIZAR'], { detached: true, stdio: 'ignore' }).unref();
    app.exit(0);
  } catch (e) {
    if (manual) {
      const r = await dialog.showMessageBox(win, { type: 'warning', title: 'Actualizaciones', buttons: ['Abrir página de descargas', 'Cerrar'], defaultId: 1,
        message: 'No se pudo buscar o instalar la actualización', detail: String(e && e.message || e) + '\n\nRevisa tu conexión a internet o descarga el instalador desde GitHub.' });
      if (r.response === 0) shell.openExternal(PAGINA);
    }
  } finally { ocupado = false; }
}

module.exports = {
  buscar,
  automatico: () => leerConf().auto,
  setAutomatico: (v) => { const c = leerConf(); c.auto = !!v; guardarConf(c); },
  pagina: PAGINA
};
