// GEOMAV Tours 360 - aplicación de escritorio (Electron) que empaqueta el editor de geomav.me/editor-360
const { app, BrowserWindow, Menu, protocol, net, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const actualizar = require('./actualizar');

const ESQUEMA = 'geomav';
const ORIGEN = ESQUEMA + '://app';
const INICIO = ORIGEN + '/editor-360/index.html';
const WWW = path.join(__dirname, 'www');

protocol.registerSchemesAsPrivileged([
  { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

// Una sola ventana: si se abre otra vez (o con un .zip), se reutiliza la existente.
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

let win = null;
let zipPendiente = zipEnArgs(process.argv);

function zipEnArgs(argv) {
  const f = argv.slice(1).find(a => /\.zip$/i.test(a) && fs.existsSync(a));
  return f || null;
}

/* ---------- tamaño y posición de la ventana ---------- */
const archivoEstado = () => path.join(app.getPath('userData'), 'ventana.json');
function leerEstado() {
  try { return JSON.parse(fs.readFileSync(archivoEstado(), 'utf8')); } catch (e) { return { width: 1440, height: 900 }; }
}
function guardarEstado() {
  if (!win) return;
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(archivoEstado(), JSON.stringify({ ...b, max: win.isMaximized() }));
  } catch (e) { /* sin importancia */ }
}

/* ---------- abrir un tour (.zip) en el editor ---------- */
// El editor ya acepta arrastrar un ZIP; se simula ese arrastre con el archivo elegido.
async function abrirZip(ruta) {
  if (!win || !ruta) return;
  const datos = fs.readFileSync(ruta);
  win.webContents.send('abrir-zip', { nombre: path.basename(ruta), datos });
  if (win.isMinimized()) win.restore();
  win.focus();
}

function clic(selector) {
  if (win) win.webContents.executeJavaScript(`(function(){var b=document.querySelector(${JSON.stringify(selector)});if(b&&!b.disabled)b.click()})()`);
}

/* ---------- menú en español ---------- */
function menu() {
  const plantilla = [
    {
      label: 'Archivo', submenu: [
        { label: 'Añadir panoramas…', accelerator: 'CmdOrCtrl+N', click: () => clic('#btnAdd') },
        {
          label: 'Abrir tour (ZIP)…', accelerator: 'CmdOrCtrl+O', click: async () => {
            const r = await dialog.showOpenDialog(win, { title: 'Abrir tour', filters: [{ name: 'Tour GEOMAV (ZIP)', extensions: ['zip'] }], properties: ['openFile'] });
            if (!r.canceled && r.filePaths[0]) abrirZip(r.filePaths[0]);
          }
        },
        { type: 'separator' },
        { label: 'Previsualizar', accelerator: 'F5', click: () => clic('#btnPrev') },
        { label: 'Publicar y compartir / Descargar ZIP…', accelerator: 'CmdOrCtrl+S', click: () => clic('#btnShare') },
        { type: 'separator' },
        { label: 'Salir', role: 'quit' }
      ]
    },
    {
      label: 'Editar', submenu: [
        { label: 'Deshacer', role: 'undo' }, { label: 'Rehacer', role: 'redo' }, { type: 'separator' },
        { label: 'Cortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Pegar', role: 'paste' },
        { label: 'Seleccionar todo', role: 'selectAll' }
      ]
    },
    {
      label: 'Ver', submenu: [
        { label: 'Mostrar u ocultar menú lateral', accelerator: 'CmdOrCtrl+B', click: () => clic('#btnMenu') },
        { type: 'separator' },
        { label: 'Acercar', role: 'zoomIn' }, { label: 'Alejar', role: 'zoomOut' }, { label: 'Tamaño normal', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla completa', role: 'togglefullscreen' },
        { label: 'Recargar', role: 'reload' },
        { label: 'Herramientas de desarrollo', role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Ayuda', submenu: [
        { label: 'Guía paso a paso', accelerator: 'F1', click: () => clic('#btnHelp') },
        { label: 'Sitio GEOMAV', click: () => shell.openExternal('https://geomav.me') },
        { label: 'Cómo publicar en Netlify', click: () => shell.openExternal('https://app.netlify.com/drop') },
        { type: 'separator' },
        { label: 'Buscar actualizaciones…', click: () => actualizar.buscar(win, true) },
        { label: 'Buscar actualizaciones al iniciar', type: 'checkbox', checked: actualizar.automatico(), click: (it) => actualizar.setAutomatico(it.checked) },
        { label: 'Ver todas las versiones', click: () => shell.openExternal(actualizar.pagina) },
        { type: 'separator' },
        {
          label: 'Acerca de GEOMAV Tours 360', click: () => dialog.showMessageBox(win, {
            type: 'info', title: 'Acerca de', icon: path.join(__dirname, 'www', 'assets', 'img', 'geomav-icono.png'),
            message: 'GEOMAV Tours 360 · versión ' + app.getVersion(),
            detail: 'Editor de recorridos virtuales 360° de GEOMAV SpA (Talca, Chile).\nFunciona sin internet; solo publicar en Netlify y los contenidos incrustados (YouTube, mapas) necesitan conexión.\n\nUsa Marzipano, JSZip, OpenCV.js y model-viewer (licencias en la carpeta de instalación).'
          })
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla));
}

/* ---------- ventana principal ---------- */
function crearVentana() {
  const e = leerEstado();
  win = new BrowserWindow({
    x: e.x, y: e.y, width: e.width || 1440, height: e.height || 900, minWidth: 980, minHeight: 640,
    title: 'GEOMAV Tours 360', backgroundColor: '#0A1118', show: false,
    icon: path.join(__dirname, 'www', 'assets', 'img', 'geomav-icono.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false }
  });
  if (e.max) win.maximize();
  win.once('ready-to-show', () => { win.show(); setTimeout(() => actualizar.buscar(win, false), 8000); });
  ['resize', 'move', 'close'].forEach(ev => win.on(ev, guardarEstado));

  // Enlaces externos (YouTube, Netlify, WhatsApp, etc.) se abren en el navegador del sistema.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => {
    if (url.startsWith(INICIO)) return;
    ev.preventDefault();
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
  });

  // Confirmar antes de cerrar si el editor avisa cambios sin guardar.
  win.webContents.on('will-prevent-unload', (ev) => {
    const r = dialog.showMessageBoxSync(win, {
      type: 'question', buttons: ['Salir sin guardar', 'Cancelar'], defaultId: 1, cancelId: 1,
      title: 'Cambios sin guardar', message: '¿Salir sin descargar el ZIP del tour?',
      detail: 'Si no exportaste el tour, perderás los cambios.'
    });
    if (r === 0) ev.preventDefault();
  });

  // Descargas (ZIP del tour, QR, plantillas, CSV): diálogo "Guardar como" de Windows.
  win.webContents.session.on('will-download', (ev, item) => {
    const dir = app.getPath('documents');
    item.setSaveDialogOptions({ title: 'Guardar', defaultPath: path.join(dir, item.getFilename()) });
  });

  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS('#btnFull,#gate{display:none!important}');
    if (zipPendiente) { const z = zipPendiente; zipPendiente = null; setTimeout(() => abrirZip(z), 600); }
  });

  win.loadURL(INICIO);
}

/* ---------- archivos del editor servidos desde geomav://app/ ---------- */
function servir() {
  protocol.handle(ESQUEMA, (req) => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const archivo = path.normalize(path.join(WWW, rel));
    if (!archivo.startsWith(WWW + path.sep) || !fs.existsSync(archivo)) return new Response('No encontrado', { status: 404 });
    return net.fetch(pathToFileURL(archivo).toString());
  });
}

app.on('second-instance', (ev, argv) => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  const z = zipEnArgs(argv);
  if (z) abrirZip(z);
});

app.whenReady().then(() => {
  servir();
  menu();
  crearVentana();
});

app.on('window-all-closed', () => app.quit());
