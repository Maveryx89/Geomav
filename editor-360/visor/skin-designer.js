/* Diseñador visual de skins (.skin.json) — Editor 360 GEOMAV
 * Disposición inspirada en el editor de skin de 3DVista: barra de componentes arriba,
 * lienzo central con selector Escritorio/Móvil, panel derecho (Propiedades de Skin → Datos → Eventos globales →
 * Elementos → Etiquetas → Acciones → Propiedades).
 * Todo se edita como datos: nada de JavaScript libre. Usa SkinEngine.render/validate.
 * Lienzo: arrastrar mueve, las manillas redimensionan, flechas desplazan 1 px (Mayús: 10 px), Alt desactiva el imán.
 * Móvil hereda de escritorio: en modo móvil solo se escriben las diferencias (layout.mobile, estilo.mobile).
 * API: SkinDesigner.open(skin|null, { onSave(skin), title, escenas:[{id,titulo,miniatura}], tour:{nombre,subtitulo,logo} }) */
(function (root) {
  'use strict';
  var SE = function () { return root.SkinEngine; };
  var TIPOS = [['contenedor', 'Contenedor', '▭'], ['texto', 'Texto', 'T'], ['boton', 'Botón', '◉'], ['imagen', 'Imagen', '▣'], ['icono', 'Icono', '★'],
    ['ventana', 'Ventana', '❏'], ['menu', 'Menú de escenas', '☰'], ['miniaturas', 'Miniaturas', '▦'], ['leyenda', 'Leyenda', '≡']];
  var ANCLAS = ['izq-arriba', 'centro-arriba', 'der-arriba', 'izq-centro', 'centro', 'der-centro', 'izq-abajo', 'centro-abajo', 'der-abajo', 'estirar'];
  var MODOS = ['libre', 'fila', 'columna', 'grilla'];
  var ALINEAR = ['inicio', 'centro', 'fin', 'estirar'];
  var DISTRIBUIR = ['inicio', 'centro', 'fin', 'entre', 'alrededor'];
  var ICONOS = ['menu', 'cerrar', 'flecha-izq', 'flecha-der', 'mas', 'menos', 'info', 'casa', 'telefono', 'correo', 'pin', 'play', 'pausa', 'pantalla-completa'];
  var EVENTOS = ['alClic', 'alPasarMouse', 'alSalirMouse', 'alMostrar', 'alOcultar'];
  var EV_GLOBALES = ['alCargarTour', 'alEntrarEscena', 'alSalirEscena', 'alCambiarVariable', 'alInactividad'];
  var EV_NOMBRE = { alClic: 'Al hacer clic', alPasarMouse: 'Al pasar el mouse', alSalirMouse: 'Al salir el mouse', alMostrar: 'Al mostrarse', alOcultar: 'Al ocultarse',
    alElegir: 'Al elegir una escena', alCargarTour: 'Al cargar el tour', alEntrarEscena: 'Al entrar a una escena', alSalirEscena: 'Al salir de una escena',
    alCambiarVariable: 'Al cambiar una variable', alInactividad: 'Tras inactividad' };
  var COMANDOS = ['info', 'plano', 'recorrido', 'compartir', 'giroscopio', 'autorrotar', 'pantallaCompleta', 'sonido', 'comparar', 'medios', 'escenas', 'anterior', 'siguiente', 'avance', 'guia', 'informe',
    'modelo3d', 'vistas', 'medir', 'arriba', 'abajo', 'izquierda', 'derecha', 'acercar', 'alejar', 'centrar', 'ocultarPuntos', 'ayuda'];
  var MODOS_VIDEO = ['alternar', 'reproducir', 'pausar', 'silenciar', 'sonido'];
  var TIPOS_VAR = ['booleano', 'texto', 'numero', 'tabla'];

  /* acciones: nombre visible, valores iniciales y campos del formulario.
   * Tipos de campo: t (texto), n (número), a (texto largo), c (casilla), s:[opciones], esc (escena), comp (componente), etq (etiqueta), var (variable), ven (ventana) */
  var ACC = {
    irAEscena: ['Ir a escena', { escena: 'inicio' }, [['escena', 'Escena', 'esc'], ['yaw', 'Yaw (°)', 'n'], ['pitch', 'Pitch (°)', 'n'], ['fov', 'FOV (°)', 'n']]],
    mostrar: ['Mostrar', { etiqueta: 'panel' }, [['componente', 'Componente', 'comp'], ['etiqueta', 'o etiqueta', 'etq']]],
    ocultar: ['Ocultar', { etiqueta: 'panel' }, [['componente', 'Componente', 'comp'], ['etiqueta', 'o etiqueta', 'etq']]],
    alternar: ['Mostrar/ocultar', { etiqueta: 'panel' }, [['componente', 'Componente', 'comp'], ['etiqueta', 'o etiqueta', 'etq']]],
    abrirVentana: ['Abrir ventana', { componente: '' }, [['componente', 'Ventana', 'ven']]],
    cerrarVentana: ['Cerrar ventana', { componente: '' }, [['componente', 'Ventana', 'ven']]],
    alternarVariable: ['Alternar variable', { variable: 'panelAbierto' }, [['variable', 'Variable', 'var']]],
    fijarVariable: ['Fijar variable', { variable: '', valor: '' }, [['variable', 'Variable', 'var'], ['valor', 'Valor', 'v']]],
    abrirURL: ['Abrir enlace', { url: 'https://' }, [['url', 'URL (https)', 't']]],
    abrirWhatsApp: ['WhatsApp', { numero: '+56 9 0000 0000', mensaje: 'Hola, me interesa' }, [['numero', 'Número', 't'], ['mensaje', 'Mensaje', 'a']]],
    abrirCorreo: ['Correo', { direccion: 'correo@ejemplo.cl', asunto: 'Consulta' }, [['direccion', 'Correo', 't'], ['asunto', 'Asunto', 't'], ['mensaje', 'Mensaje', 'a']]],
    comandoVisor: ['Comando del visor', { comando: 'info' }, [['comando', 'Comando', ['s', COMANDOS]]]],
    pantallaCompleta: ['Pantalla completa', {}, []],
    reproducirAudio: ['Reproducir audio', { audio: 'https://' }, [['audio', 'Archivo o URL', 't'], ['bucle', 'En bucle', 'c'], ['reiniciar', 'Desde el inicio', 'c'], ['volumen', 'Volumen 0–1', 'n']]],
    pausarAudio: ['Pausar audio', {}, [['audio', 'Audio (vacío = todos)', 't']]],
    controlVideo: ['Control de video', { modo: 'alternar' }, [['modo', 'Modo', ['s', MODOS_VIDEO]], ['video', 'Video (id; vacío = todos)', 't']]],
    eventoGA4: ['Evento GA4', { nombre: 'clic_boton' }, [['nombre', 'Nombre', 't'], ['valor', 'Valor', 't']]],
    esperar: ['Esperar', { ms: 500 }, [['ms', 'Milisegundos', 'n']]],
    si: ['Si… entonces', { condicion: '{{variable}}', entonces: [] }, [['condicion', 'Condición', 't']]]
  };

  var CSS = '' +
    '#sdz{position:fixed;inset:0;z-index:99999;background:#1c1c20;color:#d8d8dc;font:12px/1.35 system-ui,Segoe UI,sans-serif;display:flex;flex-direction:column}' +
    '#sdz *{box-sizing:border-box}#sdz button{font:inherit;color:inherit;cursor:pointer}' +
    '#sdz .sdb{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#26262b;border-bottom:2px solid #0a9bd8;flex-wrap:wrap}' +
    '#sdz .sdb b{margin-right:8px}#sdz .sdb button,#sdz .sdb select{background:#33333a;border:1px solid #44444c;border-radius:4px;padding:4px 9px;color:inherit;font:inherit}' +
    '#sdz .sdb button:hover{background:#41414a}#sdz .sdb button.on{background:#0a9bd8;border-color:#0a9bd8;color:#fff}' +
    '#sdz .sdb select{width:auto}#sdz .sdb .sp{flex:1}#sdz .sdb .ic{width:30px;padding:4px 0;text-align:center;font-size:14px}' +
    '#sdz .sdm{flex:1;display:flex;min-height:0}' +
    '#sdz .sdc{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;background:#2c2c32;padding:16px}' +
    '#sdz .sds{position:relative;background:linear-gradient(#5b9bff,#0a5fd0);box-shadow:0 0 0 1px #000,0 8px 30px #0008;overflow:hidden;flex:none;touch-action:none;user-select:none}' +
    '#sdz .sds [data-se]{cursor:pointer}#sdz .sds [data-se-sel]{outline:1px dashed #ffb020!important;outline-offset:1px}' +
    '#sdz .sdo{position:absolute;z-index:100000;border:2px solid #ffb020;pointer-events:none;display:none}' +
    '#sdz .sdo i{position:absolute;width:10px;height:10px;background:#fff;border:2px solid #ffb020;border-radius:2px;pointer-events:auto;margin:-6px 0 0 -6px}' +
    '#sdz .sdo i[data-h=nw],#sdz .sdo i[data-h=se]{cursor:nwse-resize}#sdz .sdo i[data-h=ne],#sdz .sdo i[data-h=sw]{cursor:nesw-resize}' +
    '#sdz .sdo i[data-h=n],#sdz .sdo i[data-h=s]{cursor:ns-resize}#sdz .sdo i[data-h=e],#sdz .sdo i[data-h=w]{cursor:ew-resize}' +
    '#sdz .sdo.flujo i:not([data-h=e]):not([data-h=s]):not([data-h=se]){display:none}' +
    '#sdz .sdg{position:absolute;z-index:99999;background:#ff3d9a;pointer-events:none;display:none}' +
    '#sdz .sdr{width:340px;background:#232327;border-left:1px solid #111;overflow:auto;flex:none}' +
    '#sdz details{border-bottom:1px solid #111}#sdz summary{padding:7px 10px;background:#2a2a30;font-weight:600;cursor:pointer}' +
    '#sdz .sdp{padding:8px 10px}#sdz .sdt{max-height:230px;overflow:auto;padding:2px 0}' +
    '#sdz .sdn{display:flex;align-items:center;gap:4px;padding:3px 8px;cursor:pointer;white-space:nowrap;overflow:hidden}' +
    '#sdz .sdn:hover{background:#2f2f36}#sdz .sdn.sel{background:#0a5a80;color:#fff}#sdz .sdn .ey{width:18px;opacity:.9}#sdz .sdn .ey.off{opacity:.3}' +
    '#sdz .sdf{display:grid;grid-template-columns:92px 1fr;gap:5px 8px;align-items:center;margin-bottom:6px}' +
    '#sdz .sdf>label{position:relative}#sdz .sdf>label.ovr::before{content:"";position:absolute;left:-7px;top:5px;width:5px;height:5px;border-radius:50%;background:#ffb020}' +
    '#sdz .sdf>div{display:flex;gap:3px;min-width:0}#sdz .rst{flex:none;background:#33333a;border:1px solid #44444c;border-radius:3px;padding:0 5px}' +
    '#sdz input,#sdz select,#sdz textarea{background:#18181c;border:1px solid #44444c;border-radius:3px;color:#e6e6ea;padding:3px 5px;font:inherit;min-width:0;width:100%}' +
    '#sdz input[type=checkbox]{width:auto}#sdz input::placeholder{color:#77777f;font-style:italic}' +
    '#sdz textarea{font-family:ui-monospace,Consolas,monospace;font-size:11px;min-height:46px;resize:vertical}' +
    '#sdz h4{margin:8px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#8d8d96}' +
    '#sdz .sdt2{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;align-items:center}#sdz .sdt2 button{background:#33333a;border:1px solid #44444c;border-radius:3px;padding:2px 7px}' +
    '#sdz .sdt2 select{width:auto;flex:1}' +
    '#sdz .sdq{padding:5px 10px;background:#18181c;border-top:1px solid #111;font-size:11px;min-height:26px;display:flex;gap:12px}#sdz .sdq.err{color:#ff8a80}#sdz .sdq.ok{color:#9be3a4}' +
    '#sdz .sdq span:last-child{margin-left:auto;color:#ffb020}' +
    '#sdz .sda{border:1px solid #44444c;border-radius:4px;padding:5px;margin-bottom:6px;background:#1d1d21}' +
    '#sdz .sda>header{display:flex;align-items:center;gap:4px;margin-bottom:4px}#sdz .sda>header b{flex:1}' +
    '#sdz .sda>header button{background:#33333a;border:1px solid #44444c;border-radius:3px;padding:0 6px}' +
    '#sdz .sda .sdf{grid-template-columns:84px 1fr;margin-bottom:2px}#sdz .sdsub{margin:4px 0 0 8px;padding-left:6px;border-left:2px solid #0a9bd8}' +
    '#sdz .sdv{border:1px solid #44444c;border-radius:4px;padding:5px;margin-bottom:6px}' +
    '#sdz .ayu{opacity:.6;font-size:11px;margin:2px 0 6px}#sdz code{background:#18181c;padding:0 3px;border-radius:3px}';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { return v !== '' && /^-?\d+(\.\d+)?$/.test(String(v).trim()) ? +v : v; }
  /* valor escrito en un campo libre: true/false/número o texto */
  function valorLibre(v) { return v === 'true' ? true : v === 'false' ? false : num(v); }

  function skinBase() {
    return {
      skin: { id: 'mi-skin', version: 1, name: 'Mi skin' },
      tema: { colorPrimario: '#0a84ff', fondo: '#0b0f14', texto: '#ffffff', fuente: 'Inter', radio: 12, desenfoque: 12 },
      variables: { panelAbierto: { tipo: 'booleano', valor: true } },
      arbol: [{
        id: 'panel', tipo: 'contenedor', nombre: 'Panel', visible: '{{panelAbierto}}', etiquetas: ['panel'],
        layout: { desktop: { ancla: 'izq-arriba', x: 0, y: 0, ancho: '24%', alto: '100%', modo: 'columna', espacio: 8, relleno: 16 }, mobile: { ancla: 'centro-abajo', ancho: '100%', alto: '38%' } },
        estilo: { fondo: 'rgba(10,15,20,.65)', desenfoque: 12, radio: 12 },
        hijos: [{ id: 'titulo', tipo: 'texto', contenido: 'Mi proyecto', estilo: { tamano: 22, peso: 700, color: '#ffffff' } }]
      }]
    };
  }

  /* escenas de muestra para ver menús y miniaturas mientras se diseña */
  function escenasMuestra() {
    var col = ['#2e7d5b', '#3a6ea5', '#a5673a', '#7a3aa5', '#a53a52'];
    return ['Acceso', 'Vista aérea', 'Lote 1', 'Lote 2', 'Áreas verdes'].map(function (t, i) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100" fill="' + col[i] + '"/><path d="M0 70l40-25 30 15 40-30 50 35v35H0z" fill="#0004"/></svg>';
      return { id: 'escena' + (i + 1), titulo: t, miniatura: 'data:image/svg+xml;base64,' + btoa(svg) };
    });
  }

  function open(skin0, opts) {
    opts = opts || {};
    if (!SE()) { alert('El motor de skins no está cargado'); return; }
    if (document.getElementById('sdz')) return;
    var skin = skin0 ? clone(skin0) : skinBase();
    var escenas = Array.isArray(opts.escenas) && opts.escenas.length ? opts.escenas : escenasMuestra();
    /* botones del Menú del tour (origen «menuTour»): los del tour o, si no hay, unos de muestra como los del skin base */
    var menuTour = Array.isArray(opts.menuTour) && opts.menuTour.length ? opts.menuTour : ['Fotos aéreas', 'Ubicación', 'Planos', 'Proyecto', 'Contacto', 'Videos'].map(function (t) { return { titulo: t, icono: '' }; });
    var tourInfo = isObj(opts.tour) ? opts.tour : { nombre: 'Mi proyecto', subtitulo: 'Recorrido virtual 360', logo: '' };
    var undo = [], redo = [], sel = null, dev = 'desktop', ocultos = {}, inst = null, ultimoOk = null, dirty = false, drag = null;
    var st = document.createElement('style'); st.id = 'sdzCss'; st.textContent = CSS; document.head.appendChild(st);
    var R = document.createElement('div'); R.id = 'sdz'; document.body.appendChild(R);
    var plantillas = Array.isArray(root.SkinPlantillas) ? root.SkinPlantillas : [];
    var bloques = Array.isArray(root.SkinBloques) ? root.SkinBloques : [];
    R.innerHTML = '<div class="sdb"><b>' + esc(opts.title || 'Diseñador de skin') + '</b><span id="sdAdd"></span>' +
      '<select id="sdTpl" title="Partir de una plantilla"><option value="">Plantilla…</option><option value="_base">En blanco</option>' +
      plantillas.map(function (p, i) { return '<option value="' + i + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select>' +
      '<select id="sdBlq" title="Sumar un bloque al skin actual"><option value="">+ Bloque…</option>' + bloques.map(function (p, i) { return '<option value="' + i + '">' + esc(p.nombre) + '</option>'; }).join('') + '</select><span class="sp"></span>' +
      '<button id="sdUn" title="Deshacer (Ctrl+Z)">↶</button><button id="sdRe" title="Rehacer (Ctrl+Y)">↷</button>' +
      '<button id="sdPc" class="on" title="Escritorio">🖥 Escritorio</button><button id="sdMo" title="Móvil">📱 Móvil</button>' +
      '<button id="sdJs" title="Descargar .skin.json">⬇ JSON</button><button id="sdOk" class="on">Guardar en el tour</button><button id="sdX">Cerrar</button></div>' +
      '<div class="sdm"><div class="sdc"><div class="sds" id="sdStage"></div></div><div class="sdr" id="sdPanel"></div></div><div class="sdq" id="sdQ"><span id="sdQm"></span><span id="sdQd"></span></div>';
    var $ = function (s) { return R.querySelector(s); };
    var addBox = $('#sdAdd');
    TIPOS.forEach(function (t) { var b = document.createElement('button'); b.className = 'ic'; b.textContent = t[2]; b.title = 'Añadir ' + t[1]; b.onclick = function () { add(t[0]); }; addBox.appendChild(b); });
    var dl = document.createElement('div'); dl.style.display = 'none'; R.appendChild(dl);

    /* ---- árbol: utilidades ---- */
    function walk(list, fn, padre) { for (var i = 0; i < list.length; i++) { if (fn(list[i], list, i, padre) === false) return false; if (Array.isArray(list[i].hijos) && walk(list[i].hijos, fn, list[i]) === false) return false; } }
    function find(id) { var r = null; walk(skin.arbol, function (n, l, i, p) { if (n.id === id) { r = { n: n, l: l, i: i, p: p }; return false; } }); return r; }
    function todos() { var r = []; walk(skin.arbol, function (n) { r.push(n); }); return r; }
    function uniqueId(base) { var n = 1, id; do { id = base + (n++); } while (find(id)); return id; }
    function push() { undo.push(JSON.stringify(skin)); if (undo.length > 100) undo.shift(); redo = []; dirty = true; }
    function msg(t, cls) { $('#sdQm').textContent = t; $('#sdQ').className = 'sdq' + (cls ? ' ' + cls : ''); }
    function dato(t) { $('#sdQd').textContent = t || ''; }
    function datalists() {
      var etq = {}, vars = Object.keys(isObj(skin.variables) ? skin.variables : {});
      todos().forEach(function (n) { (n.etiquetas || []).forEach(function (t) { etq[t] = 1; }); });
      function L(id, vals) { return '<datalist id="' + id + '">' + vals.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>'; }
      dl.innerHTML = L('sdDLcomp', todos().map(function (n) { return n.id; })) + L('sdDLetq', Object.keys(etq)) +
        L('sdDLvar', vars.concat(['filtro.disponible', 'filtro.reservado', 'filtro.vendido'])) + L('sdDLesc', ['inicio'].concat(escenas.map(function (e) { return e.id; })));
    }

    /* ---- lienzo ---- */
    function size() { return dev === 'mobile' ? [360, 640] : [960, 540]; }
    function drawStage() {
      var s = $('#sdStage'), sz = size(), errs = SE().validate(skin);
      s.style.width = sz[0] + 'px'; s.style.height = sz[1] + 'px';
      if (errs.length) { msg('Skin inválido: ' + errs.slice(0, 3).join(' · '), 'err'); if (!ultimoOk) return; }
      else { ultimoOk = clone(skin); msg('Válido · ' + (dev === 'mobile' ? 'móvil hereda del escritorio; solo se guardan las diferencias' : 'escritorio') + ' · arrastra para mover, manillas para tamaño', 'ok'); }
      if (inst && inst.destroy) { try { inst.destroy(); } catch (_) {} }
      s.innerHTML = '';
      try {
        inst = SE().render(errs.length ? ultimoOk : skin, s, { device: dev, onAction: function () {}, fetch: function () { return Promise.reject(new Error('diseño')); } });
        if (inst.tour) inst.tour(tourInfo);
        if (inst.escenas) { inst.escenas(escenas); inst.escena({ id: escenas[0].id, titulo: escenas[0].titulo, indice: 1 }); }
        if (inst.menuTour) inst.menuTour(menuTour);
      } catch (e) { msg('No se pudo dibujar: ' + e.message, 'err'); return; }
      Array.prototype.forEach.call(s.querySelectorAll('[data-se],[data-se-bd]'), function (el) {
        var id = el.getAttribute('data-se') || el.getAttribute('data-se-bd');
        if (el.hasAttribute('data-se')) el.style.pointerEvents = 'auto';
        if (ocultos[id]) el.style.setProperty('display', 'none', 'important');
      });
      var o = document.createElement('div'); o.className = 'sdo'; o.id = 'sdSel';
      ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (h) { var i = document.createElement('i'); i.setAttribute('data-h', h); o.appendChild(i); });
      s.appendChild(o);
      ['gx', 'gy'].forEach(function (g) { var d = document.createElement('div'); d.className = 'sdg'; d.id = 'sd' + g; s.appendChild(d); });
      abrirVentanaDe(sel);
      mark();
    }
    /* si lo seleccionado está dentro de una ventana cerrada, se abre para poder editarlo */
    function abrirVentanaDe(id) {
      var f = id && find(id); if (!f || !inst || !inst.ejecutar) return;
      var cadena = [];
      (function sube(x) { var g = find(x); if (!g) return; if (g.n.tipo === 'ventana') cadena.push(g.n.id); if (g.p) sube(g.p.id); })(id);
      cadena.forEach(function (v) { inst.ejecutar([{ accion: 'abrirVentana', componente: v }]); });
    }
    function elDe(id) { return id ? $('#sdStage').querySelector('[data-se="' + id + '"]') : null; }
    function mark() {
      Array.prototype.forEach.call($('#sdStage').querySelectorAll('[data-se-sel]'), function (e) { e.removeAttribute('data-se-sel'); });
      var e = elDe(sel); if (e) e.setAttribute('data-se-sel', '1');
      overlay();
    }
    function overlay() {
      var o = $('#sdSel'); if (!o) return;
      var e = elDe(sel);
      if (!e || !e.getClientRects().length) { o.style.display = 'none'; dato(sel && !e ? sel + ' · oculto en este momento' : ''); return; }
      var s = $('#sdStage').getBoundingClientRect(), r = e.getBoundingClientRect();
      o.style.display = 'block'; o.style.left = (r.left - s.left) + 'px'; o.style.top = (r.top - s.top) + 'px'; o.style.width = r.width + 'px'; o.style.height = r.height + 'px';
      o.className = 'sdo' + (enFlujo(sel) ? ' flujo' : '');
      var pos = { nw: [0, 0], n: [50, 0], ne: [100, 0], e: [100, 50], se: [100, 100], s: [50, 100], sw: [0, 100], w: [0, 50] };
      Array.prototype.forEach.call(o.children, function (i) { var p = pos[i.getAttribute('data-h')]; i.style.left = p[0] + '%'; i.style.top = p[1] + '%'; });
      var L = SE().resolveLayout(find(sel).n, dev);
      dato(sel + ' · ' + Math.round(r.width) + '×' + Math.round(r.height) + ' px · ancla ' + anclaDe(find(sel).n, L));
    }

    /* ---- arrastrar y redimensionar ---- */
    /* un elemento dentro de un contenedor fila/columna/grilla (o de una ventana) lo ubica su padre: solo se cambia el tamaño */
    function enFlujo(id) {
      var f = find(id); if (!f || !f.p) return false;
      if (f.p.tipo === 'ventana') return true;
      var m = SE().resolveLayout(f.p, dev).modo;
      return m === 'fila' || m === 'columna' || m === 'grilla';
    }
    function marco(el) {
      var op = el.offsetParent || $('#sdStage'), r = op.getBoundingClientRect();
      return { x: r.left + op.clientLeft, y: r.top + op.clientTop, w: op.clientWidth || r.width, h: op.clientHeight || r.height };
    }
    /* ancla efectiva: la ventana va al centro y la leyenda abajo al centro si no se indica */
    function anclaDe(n, L) { return L.ancla || (n.tipo === 'ventana' ? 'centro' : n.tipo === 'leyenda' ? 'centro-abajo' : 'izq-arriba'); }
    function rectRel(el, M) { var r = el.getBoundingClientRect(); return { l: r.left - M.x, t: r.top - M.y, w: r.width, h: r.height }; }
    /* conserva la unidad del valor actual (% o px) */
    function enUnidad(px, actual, base) {
      if (typeof actual === 'string' && /%$/.test(actual.trim())) return (Math.round(px / base * 1000) / 10) + '%';
      if (typeof actual === 'string' && /vw$/.test(actual.trim())) return (Math.round(px / size()[0] * 1000) / 10) + 'vw';
      if (typeof actual === 'string' && /vh$/.test(actual.trim())) return (Math.round(px / size()[1] * 1000) / 10) + 'vh';
      return Math.round(px);
    }
    /* rectángulo (px, relativo al padre) → x/y según el ancla */
    function rectALayout(r, L, M) {
      var a = ANCLAS.indexOf(L.ancla) >= 0 ? L.ancla : 'izq-arriba';
      var h = a.indexOf('izq') === 0 ? 'izq' : a.indexOf('der') === 0 ? 'der' : 'centro';
      var v = /arriba$/.test(a) ? 'arriba' : /abajo$/.test(a) ? 'abajo' : 'centro';
      var x = h === 'izq' ? r.l : h === 'der' ? M.w - (r.l + r.w) : (r.l + r.w / 2) - M.w / 2;
      var y = v === 'arriba' ? r.t : v === 'abajo' ? M.h - (r.t + r.h) : (r.t + r.h / 2) - M.h / 2;
      return { x: x, y: y };
    }
    /* escribe en el layout del dispositivo activo; en móvil, un valor igual al de escritorio no se guarda */
    function escribirLayout(n, cambios) {
      var k = dev === 'mobile' ? 'mobile' : 'desktop';
      n.layout = isObj(n.layout) ? n.layout : {};
      n.layout[k] = isObj(n.layout[k]) ? n.layout[k] : {};
      var D = isObj(n.layout.desktop) ? n.layout.desktop : {};
      Object.keys(cambios).forEach(function (c) {
        if (k === 'mobile' && JSON.stringify(D[c]) === JSON.stringify(cambios[c])) delete n.layout.mobile[c];
        else n.layout[k][c] = cambios[c];
      });
      limpiar(n);
    }
    function aplicarRect(id, r, M, conTamano, conPos) {
      var n = find(id).n, L = SE().resolveLayout(n, dev), c = {};
      if (conTamano) { c.ancho = enUnidad(r.w, L.ancho, M.w); c.alto = enUnidad(r.h, L.alto, M.h); }
      if (conPos) { var p = rectALayout(r, { ancla: anclaDe(n, L) }, M); c.x = enUnidad(p.x, L.x, M.w); c.y = enUnidad(p.y, L.y, M.h); }
      escribirLayout(n, c);
    }
    /* imán: bordes y centro del padre (6 px) */
    function iman(r, M, modo, alt) {
      var gx = null, gy = null; if (alt) return { r: r, gx: gx, gy: gy };
      var T = 6, xs = [0, M.w / 2, M.w], ys = [0, M.h / 2, M.h];
      function prueba(val, lineas) { for (var i = 0; i < lineas.length; i++) if (Math.abs(val - lineas[i]) <= T) return lineas[i] - val; return null; }
      if (modo === 'move') {
        var dx = [prueba(r.l, xs), prueba(r.l + r.w / 2, xs), prueba(r.l + r.w, xs)].filter(function (v) { return v !== null; })[0];
        var dy = [prueba(r.t, ys), prueba(r.t + r.h / 2, ys), prueba(r.t + r.h, ys)].filter(function (v) { return v !== null; })[0];
        if (dx !== undefined) { r.l += dx; gx = [r.l, r.l + r.w / 2, r.l + r.w].filter(function (v) { return xs.some(function (x) { return Math.abs(x - v) < 0.5; }); })[0]; }
        if (dy !== undefined) { r.t += dy; gy = [r.t, r.t + r.h / 2, r.t + r.h].filter(function (v) { return ys.some(function (y) { return Math.abs(y - v) < 0.5; }); })[0]; }
      } else {
        if (/e/.test(modo)) { var d1 = prueba(r.l + r.w, xs); if (d1 !== null) { r.w += d1; gx = r.l + r.w; } }
        if (/w/.test(modo)) { var d2 = prueba(r.l, xs); if (d2 !== null) { r.l += d2; r.w -= d2; gx = r.l; } }
        if (/s/.test(modo)) { var d3 = prueba(r.t + r.h, ys); if (d3 !== null) { r.h += d3; gy = r.t + r.h; } }
        if (/n/.test(modo)) { var d4 = prueba(r.t, ys); if (d4 !== null) { r.t += d4; r.h -= d4; gy = r.t; } }
      }
      return { r: r, gx: gx, gy: gy };
    }
    function guias(M, gx, gy) {
      var s = $('#sdStage').getBoundingClientRect(), X = $('#sdgx'), Y = $('#sdgy');
      if (X) { X.style.display = gx == null ? 'none' : 'block'; if (gx != null) { X.style.left = (M.x - s.left + gx) + 'px'; X.style.top = (M.y - s.top) + 'px'; X.style.width = '1px'; X.style.height = M.h + 'px'; } }
      if (Y) { Y.style.display = gy == null ? 'none' : 'block'; if (gy != null) { Y.style.top = (M.y - s.top + gy) + 'px'; Y.style.left = (M.x - s.left) + 'px'; Y.style.height = '1px'; Y.style.width = M.w + 'px'; } }
    }
    function previsualizar(d, r) {
      var el = d.el;
      el.style.translate = '';
      if (d.modo !== 'move') { el.style.width = r.w + 'px'; el.style.height = r.h + 'px'; }
      var a = rectRel(el, d.M);
      el.style.translate = (r.l - a.l) + 'px ' + (r.t - a.t) + 'px';
      overlay();
      dato(d.id + ' · ' + Math.round(r.l) + ', ' + Math.round(r.t) + ' · ' + Math.round(r.w) + '×' + Math.round(r.h) + ' px' + (d.modo === 'move' ? '' : ' · Alt: sin imán'));
    }
    function inicioArrastre(ev, id, modo) {
      var el = elDe(id); if (!el) return;
      var n = find(id).n, L = SE().resolveLayout(n, dev), flujo = enFlujo(id);
      if (modo === 'move' && flujo) { msg('Este elemento lo ordena su contenedor (fila/columna/grilla): solo se cambia su tamaño o su orden en Elementos.', ''); return; }
      if (L.ancla === 'estirar') { msg('Ancla "estirar": cambia el ancla en Propiedades para mover o redimensionar con el mouse.', ''); return; }
      if (flujo && /[nw]/.test(modo)) return;
      var M = marco(el);
      drag = { id: id, el: el, modo: modo, M: M, r0: rectRel(el, M), x0: ev.clientX, y0: ev.clientY, movido: false, flujo: flujo };
      try { $('#sdStage').setPointerCapture(ev.pointerId); } catch (_) {}
    }
    function moverArrastre(ev) {
      var d = drag; if (!d) return;
      var dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
      if (!d.movido && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      d.movido = true;
      var r = { l: d.r0.l, t: d.r0.t, w: d.r0.w, h: d.r0.h };
      if (d.modo === 'move') { r.l += dx; r.t += dy; }
      else {
        if (/e/.test(d.modo)) r.w = Math.max(8, d.r0.w + dx);
        if (/s/.test(d.modo)) r.h = Math.max(8, d.r0.h + dy);
        if (/w/.test(d.modo)) { r.w = Math.max(8, d.r0.w - dx); r.l = d.r0.l + d.r0.w - r.w; }
        if (/n/.test(d.modo)) { r.h = Math.max(8, d.r0.h - dy); r.t = d.r0.t + d.r0.h - r.h; }
      }
      var m = iman(r, d.M, d.modo, ev.altKey || d.flujo);
      guias(d.M, m.gx, m.gy);
      d.r = m.r; previsualizar(d, m.r);
    }
    function finArrastre() {
      var d = drag; drag = null; guias({}, null, null);
      if (!d || !d.movido || !d.r) return;
      push();
      aplicarRect(d.id, d.r, d.M, d.modo !== 'move', !d.flujo);
      refresh();
    }
    /* flechas del teclado: desplaza 1 px (Mayús: 10 px) */
    function empujar(dx, dy) {
      var el = elDe(sel); if (!el || enFlujo(sel)) return;
      var L = SE().resolveLayout(find(sel).n, dev); if (L.ancla === 'estirar') return;
      var M = marco(el), r = rectRel(el, M); r.l += dx; r.t += dy;
      push(); aplicarRect(sel, r, M, false, true); refresh();
    }
    var stage = $('#sdStage');
    stage.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      var h = ev.target.closest && ev.target.closest('.sdo i');
      ev.preventDefault(); ev.stopPropagation();
      if (h && sel) { inicioArrastre(ev, sel, h.getAttribute('data-h')); return; }
      var el = ev.target.closest && ev.target.closest('[data-se]');
      if (!el) { sel = null; drawPanel(); mark(); return; }
      var id = el.getAttribute('data-se');
      if (id !== sel) { sel = id; drawPanel(); mark(); }
      inicioArrastre(ev, id, 'move');
    }, true);
    stage.addEventListener('pointermove', function (ev) { if (drag) { ev.preventDefault(); moverArrastre(ev); } });
    stage.addEventListener('pointerup', function () { finArrastre(); });
    stage.addEventListener('pointercancel', function () { if (drag) { drag = null; guias({}, null, null); drawStage(); } });
    stage.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); }, true);
    ['mousedown', 'mouseup', 'mouseover', 'mouseout', 'touchstart'].forEach(function (t) { stage.addEventListener(t, function (e) { e.stopPropagation(); }, true); });

    /* ---- edición ---- */
    function change(fn) { push(); fn(); refresh(); }
    function refresh() { drawStage(); drawPanel(); }
    function add(tipo) {
      push();
      var tgt = sel && find(sel), lista = skin.arbol, padreModo = false;
      if (tgt && (tgt.n.tipo === 'contenedor' || tgt.n.tipo === 'ventana')) { tgt.n.hijos = tgt.n.hijos || []; lista = tgt.n.hijos; padreModo = true; }
      else if (tgt) lista = tgt.l;
      var n = { id: uniqueId(tipo), tipo: tipo };
      if (tipo === 'contenedor') { n.layout = { desktop: { ancho: '100%', alto: 120, modo: 'columna', espacio: 8, relleno: 8 } }; n.estilo = { fondo: 'rgba(255,255,255,.1)', radio: 8 }; n.hijos = []; }
      if (tipo === 'texto') { n.contenido = 'Texto nuevo'; n.estilo = { tamano: 16, color: '#ffffff' }; }
      if (tipo === 'boton') { n.texto = 'Botón'; n.layout = { desktop: { ancho: 160, alto: 40 } }; n.estilo = { fondo: 'var(--primario)', radio: 10, color: '#ffffff', alineacion: 'center' }; n.eventos = { alClic: [] }; }
      if (tipo === 'imagen') { n.origen = ''; n.layout = { desktop: { ancho: 120, alto: 80 } }; }
      if (tipo === 'icono') { n.icono = 'info'; n.layout = { desktop: { ancho: 32, alto: 32 } }; n.estilo = { color: '#ffffff' }; n.eventos = { alClic: [] }; }
      if (tipo === 'ventana') { n.titulo = 'Información'; n.etiquetas = ['ventana']; n.layout = { desktop: { ancho: 360, alto: 240 } }; n.hijos = []; }
      if (tipo === 'menu') { n.origen = 'escenas'; n.layout = { desktop: { ancho: 240, alto: 'auto', modo: 'columna', espacio: 2, relleno: 6, alinear: 'estirar' } }; n.estilo = { fondo: 'rgba(10,15,20,.7)', radio: 8 }; n.item = { alto: 34, radio: 6, tamano: 13 }; n.itemActivo = { fondo: 'var(--primario)' }; }
      if (tipo === 'miniaturas') { n.origen = 'escenas'; n.layout = { desktop: { ancho: '100%', alto: 100, modo: 'fila', espacio: 8, relleno: 8, scroll: true } }; n.estilo = { fondo: 'rgba(10,15,20,.6)' }; n.item = { ancho: 120, alto: 82, radio: 6, tamano: 11 }; n.itemActivo = { borde: '2px solid var(--primario)' }; }
      if (tipo === 'leyenda') {
        n.layout = { desktop: { ancla: 'centro-abajo', y: 16 } };
        var tb = Object.keys(isObj(skin.variables) ? skin.variables : {}).filter(function (k) { return skin.variables[k] && skin.variables[k].tipo === 'tabla'; })[0];
        if (!tb) { skin.variables = isObj(skin.variables) ? skin.variables : {}; tb = 'lotes'; skin.variables.lotes = { tipo: 'tabla', fuente: 'csv:https://docs.google.com/spreadsheets/d/e/…/pub?output=csv', refresco: 60, aplicarA: 'lotes', clave: 'Lote' }; msg('Se creó la tabla "lotes": pega la URL del Sheet publicado en Variables y datos.', ''); }
        n.tabla = tb;
      }
      if (!padreModo && tipo !== 'ventana' && tipo !== 'leyenda' && !tgt) { n.layout = n.layout || { desktop: {} }; n.layout.desktop.ancla = n.layout.desktop.ancla || 'centro'; }
      lista.push(n); sel = n.id; refresh();
    }
    function borrar() { var f = sel && find(sel); if (!f) return; push(); f.l.splice(f.i, 1); sel = null; refresh(); }
    function duplicar() { var f = sel && find(sel); if (!f) return; push(); var c = clone(f.n); (function re(n) { n.id = uniqueId(String(n.id).replace(/\d+$/, '') || 'n'); (n.hijos || []).forEach(re); })(c); f.l.splice(f.i + 1, 0, c); sel = c.id; refresh(); }
    function mover(d) { var f = sel && find(sel); if (!f) return; var j = f.i + d; if (j < 0 || j >= f.l.length) return; push(); var x = f.l.splice(f.i, 1)[0]; f.l.splice(j, 0, x); refresh(); }
    function lay(n) { n.layout = isObj(n.layout) ? n.layout : {}; var k = dev === 'mobile' ? 'mobile' : 'desktop'; n.layout[k] = isObj(n.layout[k]) ? n.layout[k] : {}; return n.layout[k]; }
    function est(n) { n.estilo = isObj(n.estilo) ? n.estilo : {}; if (dev === 'mobile') { n.estilo.mobile = isObj(n.estilo.mobile) ? n.estilo.mobile : {}; return n.estilo.mobile; } return n.estilo; }
    function limpiar(n) {
      ['desktop', 'mobile'].forEach(function (k) { if (n.layout && isObj(n.layout[k]) && !Object.keys(n.layout[k]).length) delete n.layout[k]; });
      if (n.layout && !Object.keys(n.layout).length) delete n.layout;
      if (n.estilo && isObj(n.estilo.mobile) && !Object.keys(n.estilo.mobile).length) delete n.estilo.mobile;
      if (n.estilo && !Object.keys(n.estilo).length) delete n.estilo;
      if (isObj(n.item) && !Object.keys(n.item).length) delete n.item;
    }
    function setObj(o, k, v) { if (v === '' || v == null) delete o[k]; else o[k] = v; }

    /* ---- panel derecho: piezas ---- */
    function row(label, html, cls) { return '<label' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '</label><div>' + html + '</div>'; }
    function inp(id, val, ph, extra) { return '<input data-f="' + id + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '"' + (extra || '') + '>'; }
    function selc(id, val, opts2, vacio, attr) { return '<select ' + (attr || 'data-f') + '="' + id + '">' + (vacio ? '<option value="">(' + vacio + ')</option>' : '') + opts2.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; }
    /* campo de layout/estilo: en móvil muestra el valor heredado de escritorio como sugerencia y marca las sobrescrituras */
    function campoDev(grupo, k, label, n, ph, opciones) {
      var mob = dev === 'mobile', D = grupo === 'L' ? (isObj(n.layout) && isObj(n.layout.desktop) ? n.layout.desktop : {}) : (isObj(n.estilo) ? n.estilo : {});
      var M = grupo === 'L' ? (isObj(n.layout) && isObj(n.layout.mobile) ? n.layout.mobile : {}) : (isObj(n.estilo) && isObj(n.estilo.mobile) ? n.estilo.mobile : {});
      var val = mob ? M[k] : D[k], her = mob && D[k] !== undefined ? 'escritorio: ' + D[k] : (ph || ''), ovr = mob && M[k] !== undefined;
      var ctl = opciones ? selc(grupo + '.' + k, val, opciones, mob && D[k] !== undefined ? 'hereda: ' + D[k] : 'auto') : inp(grupo + '.' + k, val, her);
      return row(label, ctl + (ovr ? '<button class="rst" data-rst="' + grupo + '.' + k + '" title="Restablecer a escritorio">↺</button>' : ''), ovr ? 'ovr' : '');
    }

    function treeHtml() {
      var h = '';
      (function rec(list, d) {
        list.forEach(function (n) {
          var o = SE().overrides(n), mo = o.layout.length + o.estilo.length;
          h += '<div class="sdn' + (n.id === sel ? ' sel' : '') + '" data-id="' + esc(n.id) + '" style="padding-left:' + (8 + d * 14) + 'px"><span class="ey' + (ocultos[n.id] ? ' off' : '') + '" data-ey="' + esc(n.id) + '">👁</span><span>' + esc(n.nombre || n.id) + '</span>' +
            (mo ? '<small title="Tiene diferencias en móvil" style="color:#ffb020">📱' + mo + '</small>' : '') + '<small style="opacity:.5;margin-left:auto">' + n.tipo + '</small></div>';
          if (n.hijos) rec(n.hijos, d + 1);
        });
      })(skin.arbol, 0);
      return h || '<div class="ayu" style="padding:8px">Sin elementos. Usa los botones de arriba o una plantilla.</div>';
    }

    /* ---- acciones con formulario por campo ----
     * Ruta de una lista: "n:alClic" (elemento seleccionado), "g:alCargarTour" (evento global), y anidadas "…/0/entonces". */
    function listaPorRuta(ruta, crear) {
      var p = ruta.split('/'), cab = p.shift().split(':'), lista;
      if (cab[0] === 'n') {
        var n = sel && find(sel) && find(sel).n; if (!n) return null;
        if (crear) { n.eventos = isObj(n.eventos) ? n.eventos : {}; n.eventos[cab[1]] = Array.isArray(n.eventos[cab[1]]) ? n.eventos[cab[1]] : []; }
        lista = isObj(n.eventos) ? n.eventos[cab[1]] : null;
      } else {
        if (crear) skin.eventos = isObj(skin.eventos) ? skin.eventos : {};
        var E = isObj(skin.eventos) ? skin.eventos : {};
        if (cab[1] === 'alInactividad') { if (crear && !isObj(E.alInactividad)) E.alInactividad = { segundos: 60, acciones: [] }; lista = isObj(E.alInactividad) ? E.alInactividad.acciones : null; if (crear && !Array.isArray(lista)) lista = E.alInactividad.acciones = []; }
        else { if (crear && !Array.isArray(E[cab[1]])) E[cab[1]] = []; lista = E[cab[1]]; }
      }
      while (lista && p.length) { var a = lista[+p.shift()], k = p.shift(); if (!a) return null; if (crear && !Array.isArray(a[k])) a[k] = []; lista = a[k]; }
      return Array.isArray(lista) ? lista : null;
    }
    function accionPorRuta(ruta) { var i = ruta.lastIndexOf('/'), l = listaPorRuta(ruta.slice(0, i)); return l ? l[+ruta.slice(i + 1)] : null; }
    function ventanas() { return todos().filter(function (n) { return n.tipo === 'ventana'; }).map(function (n) { return n.id; }); }
    function campoAccion(ruta, a, c) {
      var k = c[0], t = c[2], v = a[k], at = 'data-af="' + esc(ruta) + '|' + k + '"';
      var input = function (lista) { return '<input ' + at + ' value="' + esc(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v) + '"' + (lista ? ' list="' + lista + '"' : '') + '>'; };
      if (t === 'c') return row(c[1], '<input type="checkbox" ' + at + (v === true ? ' checked' : '') + '>');
      if (t === 'a') return row(c[1], '<textarea ' + at + '>' + esc(v == null ? '' : v) + '</textarea>');
      if (Array.isArray(t)) return row(c[1], selc(ruta + '|' + k, v, t[1], null, 'data-af'));
      if (t === 'ven') return row(c[1], selc(ruta + '|' + k, v, ventanas(), 'elige', 'data-af'));
      if (t === 'esc') return row(c[1], selc(ruta + '|' + k, v, [['inicio', 'Primera escena']].concat(escenas.map(function (e) { return [e.id, e.titulo]; })).concat(v && v !== 'inicio' && !escenas.some(function (e) { return e.id === v; }) ? [[v, v]] : []), null, 'data-af'));
      return row(c[1], input({ comp: 'sdDLcomp', etq: 'sdDLetq', 'var': 'sdDLvar' }[t]));
    }
    function accListHtml(lista, ruta) {
      var h = '';
      (lista || []).forEach(function (a, i) {
        var r = ruta + '/' + i, def = ACC[a && a.accion], json = a && a.__json;
        h += '<div class="sda"><header><b>' + esc(def ? def[0] : (a && a.accion) || '?') + '</b>' +
          '<button data-am="' + esc(r) + '|up" title="Subir">↑</button><button data-am="' + esc(r) + '|dn" title="Bajar">↓</button>' +
          '<button data-am="' + esc(r) + '|js" title="Opciones avanzadas (JSON)">{ }</button><button data-am="' + esc(r) + '|x" title="Quitar">✕</button></header>';
        if (!def || json) {
          var limpio = clone(a); delete limpio.__json;
          h += '<textarea data-aj="' + esc(r) + '" spellcheck="false">' + esc(JSON.stringify(limpio, null, 1)) + '</textarea>';
        } else {
          h += '<div class="sdf">' + def[2].map(function (c) { return campoAccion(r, a, c); }).join('') + row('Solo si', '<input data-af="' + esc(r) + '|cuando" value="' + esc(a.cuando == null ? '' : a.cuando) + '" placeholder="{{variable}} (opcional)">') + '</div>';
          if (a.accion === 'si') {
            h += '<div class="sdsub"><h4>Entonces</h4>' + accListHtml(a.entonces || [], r + '/entonces') + '</div>';
            h += '<div class="sdsub"><h4>Si no</h4>' + accListHtml(a.sino || [], r + '/sino') + '</div>';
          }
        }
        h += '</div>';
      });
      h += '<div class="sdt2">' + selc(ruta, '', Object.keys(ACC).map(function (k) { return [k, ACC[k][0]]; }), '+ Acción…', 'data-aa') + '</div>';
      return h;
    }
    function accHtml(n) {
      var ev = isObj(n.eventos) ? n.eventos : {}, h = '', lista = EVENTOS.concat(SE().LISTAS && SE().LISTAS.indexOf(n.tipo) >= 0 ? ['alElegir'] : []);
      lista.forEach(function (e) {
        var l = Array.isArray(ev[e]) ? ev[e] : [];
        if (!l.length && e !== 'alClic' && !(e === 'alElegir')) return;
        h += '<h4>' + EV_NOMBRE[e] + '</h4>' + accListHtml(l, 'n:' + e);
      });
      var libres = lista.filter(function (e) { return !(Array.isArray(ev[e]) && ev[e].length) && e !== 'alClic' && e !== 'alElegir'; });
      if (libres.length) h += '<div class="sdt2">' + selc('', '', libres.map(function (e) { return [e, EV_NOMBRE[e]]; }), '+ Otro evento…', 'data-nev') + '</div>';
      h += '<div class="ayu">Objetivo de mostrar/ocultar: un componente o una etiqueta (varios a la vez). <code>Solo si</code> ejecuta la acción cuando la condición se cumple.</div>';
      return h;
    }

    /* ---- variables, datos (CSV) y eventos globales ---- */
    function varsHtml() {
      var V = isObj(skin.variables) ? skin.variables : {}, h = '';
      Object.keys(V).forEach(function (k) {
        var d = isObj(V[k]) ? V[k] : {}, tipo = d.tipo || 'texto', p = 'V|' + k + '|';
        h += '<div class="sdv"><div class="sdf">' + row('Nombre', '<input data-vn="' + esc(k) + '" value="' + esc(k) + '"><button class="rst" data-vx="' + esc(k) + '" title="Quitar variable">✕</button>') +
          row('Tipo', selc(p + 'tipo', tipo, TIPOS_VAR, null, 'data-vf'));
        if (tipo === 'booleano') h += row('Valor inicial', '<input type="checkbox" data-vf="' + esc(p) + 'valor"' + (d.valor === true ? ' checked' : '') + '>');
        else if (tipo !== 'tabla') h += row('Valor inicial', '<input data-vf="' + esc(p) + 'valor" value="' + esc(d.valor == null ? '' : d.valor) + '">');
        else {
          var u = typeof d.fuente === 'string' ? d.fuente.replace(/^csv:/, '') : '';
          h += row('CSV publicado', '<input data-vf="' + esc(p) + 'fuente" value="' + esc(u) + '" placeholder="https://docs.google.com/…/pub?output=csv">') +
            row('Refresco (s)', '<input data-vf="' + esc(p) + 'refresco" value="' + esc(d.refresco == null ? '' : d.refresco) + '" placeholder="15–3600">') +
            row('Columna clave', '<input data-vf="' + esc(p) + 'clave" value="' + esc(d.clave == null ? '' : d.clave) + '" placeholder="Lote">') +
            row('Colorea lotes', '<input type="checkbox" data-vf="' + esc(p) + 'aplicarA"' + (d.aplicarA === 'lotes' ? ' checked' : '') + '> <small>polígonos por estado</small>') +
            row('', '<button class="rst" data-vp="' + esc(k) + '">Probar CSV</button> <small data-vpr="' + esc(k) + '"></small>');
        }
        h += '</div></div>';
      });
      h += '<div class="sdt2"><button id="sdVAdd">+ Variable</button><button id="sdVTab">+ Tabla CSV</button></div>';
      h += '<div class="ayu">Úsalas en textos y condiciones con <code>{{nombre}}</code>. Tablas: <code>{{lotes.total}}</code>, <code>{{lotes.conteo.disponible}}</code>. Del visor: <code>{{escena.titulo}}</code>, <code>{{tour.nombre}}</code>, <code>{{dispositivo}}</code>.</div>';
      return h;
    }
    function globalesHtml() {
      var E = isObj(skin.eventos) ? skin.eventos : {}, h = '';
      EV_GLOBALES.forEach(function (e) {
        var activo = e === 'alInactividad' ? isObj(E[e]) : Array.isArray(E[e]);
        if (!activo) return;
        h += '<h4>' + EV_NOMBRE[e] + ' <button class="rst" data-gx="' + e + '" title="Quitar evento">✕</button></h4>';
        if (e === 'alInactividad') h += '<div class="sdf">' + row('Segundos', '<input data-gs="1" value="' + esc(E[e].segundos) + '">') + '</div>';
        h += accListHtml(e === 'alInactividad' ? E[e].acciones || [] : E[e], 'g:' + e);
      });
      var libres = EV_GLOBALES.filter(function (e) { return !(e === 'alInactividad' ? isObj(E[e]) : Array.isArray(E[e])); });
      if (libres.length) h += '<div class="sdt2">' + selc('', '', libres.map(function (e) { return [e, EV_NOMBRE[e]]; }), '+ Evento global…', 'data-gn') + '</div>';
      h += '<div class="ayu">En <i>Al cambiar una variable</i> están <code>{{cambio.variable}}</code> y <code>{{cambio.valor}}</code>.</div>';
      return h;
    }

    function propsHtml(n) {
      var h = '<div class="sdf">';
      h += row('Id', '<input value="' + esc(n.id) + '" disabled>') + row('Nombre', inp('nombre', n.nombre));
      if (n.tipo === 'texto') h += row('Contenido', '<textarea data-f="contenido">' + esc(n.contenido) + '</textarea>');
      if (n.tipo === 'boton') h += row('Texto', inp('texto', n.texto)) + row('Icono', selc('icono', n.icono, ICONOS, 'ninguno'));
      if (n.tipo === 'icono') h += row('Icono', selc('icono', n.icono, ICONOS));
      if (n.tipo === 'imagen') h += row('Origen', inp('origen', n.origen, 'archivo.png, https://… o {{tour.logo}}'));
      if (n.tipo === 'ventana') h += row('Título', inp('titulo', n.titulo)) + row('Contenido', '<textarea data-f="contenido">' + esc(n.contenido || '') + '</textarea>') +
        row('Modal', '<input type="checkbox" data-fc="modal"' + (n.modal !== false ? ' checked' : '') + '>') + row('Abierta al inicio', '<input type="checkbox" data-fc="abierta"' + (n.abierta === true ? ' checked' : '') + '>');
      if (n.tipo === 'menu' || n.tipo === 'miniaturas') {
        h += row('Origen', n.tipo === 'menu' ? selc('origen', n.origen || 'escenas', [['escenas', 'Escenas del tour'], ['menuTour', 'Menú del tour (Planos, Proyecto, Contacto…)']]) : '<input value="Escenas del tour" disabled>') + row('Solo etiqueta', inp('filtroEtiqueta', n.filtroEtiqueta, 'todas')) +
          row('Ver título', '<input type="checkbox" data-fc="mostrarTitulo"' + (n.mostrarTitulo !== false ? ' checked' : '') + '>') +
          row('Ver miniatura', '<input type="checkbox" data-fc="mostrarMiniatura"' + ((n.mostrarMiniatura !== undefined ? n.mostrarMiniatura : n.tipo === 'miniaturas') ? ' checked' : '') + '>');
      }
      if (n.tipo === 'leyenda') {
        var tablas = Object.keys(isObj(skin.variables) ? skin.variables : {}).filter(function (k) { return skin.variables[k] && skin.variables[k].tipo === 'tabla'; });
        h += row('Tabla', selc('tabla', n.tabla, tablas, 'elige'));
      }
      h += row('Visible', inp('visible', typeof n.visible === 'boolean' ? String(n.visible) : n.visible, 'true / false / {{var}}'));
      h += '</div><h4>Posición y tamaño · ' + (dev === 'mobile' ? 'móvil (● = diferencia)' : 'escritorio') + '</h4><div class="sdf">';
      h += campoDev('L', 'ancla', 'Ancla', n, '', ANCLAS) + campoDev('L', 'x', 'X', n, '0') + campoDev('L', 'y', 'Y', n, '0') + campoDev('L', 'ancho', 'Ancho', n, '120 o 50%') + campoDev('L', 'alto', 'Alto', n, '120 o 50%') + campoDev('L', 'z', 'Capa (z)', n, '0–999');
      if (['contenedor', 'ventana', 'menu', 'miniaturas'].indexOf(n.tipo) >= 0) h += campoDev('L', 'modo', 'Ordenar', n, '', MODOS) + campoDev('L', 'columnas', 'Columnas', n, '2') + campoDev('L', 'alinear', 'Alinear', n, '', ALINEAR) + campoDev('L', 'distribuir', 'Distribuir', n, '', DISTRIBUIR) + campoDev('L', 'espacio', 'Espacio', n) + campoDev('L', 'relleno', 'Relleno', n) + campoDev('L', 'scroll', 'Scroll', n, 'true / false');
      h += '</div><h4>Estilo</h4><div class="sdf">';
      h += campoDev('S', 'fondo', 'Fondo', n, '#rrggbb / rgba()') + campoDev('S', 'color', 'Color', n) + campoDev('S', 'tamano', 'Tamaño letra', n) + campoDev('S', 'peso', 'Peso', n, '400 / 700') + campoDev('S', 'alineacion', 'Alinear texto', n, '', ['left', 'center', 'right']) +
        campoDev('S', 'fuente', 'Fuente', n) + campoDev('S', 'radio', 'Radio', n) + campoDev('S', 'borde', 'Borde', n, '1px solid #fff') + campoDev('S', 'sombra', 'Sombra', n, '0px 4px 12px rgba(0,0,0,.4)') + campoDev('S', 'desenfoque', 'Desenfoque', n) + campoDev('S', 'opacidad', 'Opacidad', n, '0–1');
      if (n.tipo === 'imagen') h += campoDev('S', 'ajuste', 'Ajuste', n, '', ['cover', 'contain']);
      h += '</div><h4>Estados</h4><div class="sdf">' +
        row('Hover: fondo', '<input data-fe="hover|fondo" value="' + esc(isObj(n.estados) && isObj(n.estados.hover) ? n.estados.hover.fondo || '' : '') + '">') +
        row('Activo: fondo', '<input data-fe="activo|fondo" value="' + esc(isObj(n.estados) && isObj(n.estados.activo) ? n.estados.activo.fondo || '' : '') + '">') + '</div>';
      if (n.tipo === 'menu' || n.tipo === 'miniaturas') {
        var I = isObj(n.item) ? n.item : {}, IA = isObj(n.itemActivo) ? n.itemActivo : {};
        h += '<h4>Ítem de la lista</h4><div class="sdf">' + ['ancho', 'alto', 'fondo', 'color', 'tamano', 'radio', 'borde'].map(function (k) { return row(k === 'tamano' ? 'Tamaño letra' : k[0].toUpperCase() + k.slice(1), '<input data-fi="item|' + k + '" value="' + esc(I[k] == null ? '' : I[k]) + '">'); }).join('') +
          row('Activo: fondo', '<input data-fi="itemActivo|fondo" value="' + esc(IA.fondo || '') + '">') + row('Activo: borde', '<input data-fi="itemActivo|borde" value="' + esc(IA.borde || '') + '">') + '</div>';
      }
      return h;
    }
    function drawPanel() {
      var P = $('#sdPanel'), keep = {}, scroll = P.scrollTop; Array.prototype.forEach.call(P.querySelectorAll('details'), function (d) { keep[d.id] = d.open; });
      var f = sel && find(sel), n = f && f.n;
      var o = function (id, def) { return (id in keep ? keep[id] : def) ? ' open' : ''; };
      var T = isObj(skin.tema) ? skin.tema : {};
      var themeH = '<div class="sdf">' + row('Nombre', inp('K.name', skin.skin.name)) + row('Id', inp('K.id', skin.skin.id)) + row('Color primario', inp('T.colorPrimario', T.colorPrimario)) + row('Fondo', inp('T.fondo', T.fondo)) + row('Texto', inp('T.texto', T.texto)) + row('Fuente', inp('T.fuente', T.fuente)) + row('Radio', inp('T.radio', T.radio)) + row('Desenfoque', inp('T.desenfoque', T.desenfoque)) +
        row('Interfaz del visor', selc('I.interfaz', skin.interfazVisor || 'mantener', [['mantener', 'Mantener (el skin se suma)'], ['ocultar', 'Ocultar (el skin la reemplaza)']])) + '</div>';
      datalists();
      P.innerHTML = '<details id="d1"' + o('d1', false) + '><summary>Propiedades de Skin</summary><div class="sdp">' + themeH + '</div></details>' +
        '<details id="d6"' + o('d6', false) + '><summary>Variables y datos</summary><div class="sdp">' + varsHtml() + '</div></details>' +
        '<details id="d7"' + o('d7', false) + '><summary>Eventos globales</summary><div class="sdp">' + globalesHtml() + '</div></details>' +
        '<details id="d2"' + o('d2', true) + '><summary>Elementos</summary><div class="sdt" id="sdTree">' + treeHtml() + '</div><div class="sdp"><div class="sdt2"><button id="sdUp">↑</button><button id="sdDn">↓</button><button id="sdDup">Duplicar</button><button id="sdDel">Eliminar</button></div></div></details>' +
        (n ? '<details id="d3"' + o('d3', true) + '><summary>Etiquetas</summary><div class="sdp">' + inp('etiquetas', (n.etiquetas || []).join(', '), 'menu, panel…') + '<div class="ayu">Separadas por coma; las acciones pueden apuntar a una etiqueta.</div></div></details>' +
          '<details id="d4"' + o('d4', true) + '><summary>Acciones</summary><div class="sdp">' + accHtml(n) + '</div></details>' +
          '<details id="d5"' + o('d5', true) + '><summary>Propiedades</summary><div class="sdp">' + propsHtml(n) + '</div></details>'
          : '<div class="sdp ayu">Selecciona un elemento en el lienzo o en la lista.</div>');
      P.scrollTop = scroll;
      bindPanel(n);
    }
    function bindPanel(n) {
      var P = $('#sdPanel');
      function cada(sel2, fn) { Array.prototype.forEach.call(P.querySelectorAll(sel2), fn); }
      cada('[data-f]', function (i) {
        i.onchange = function () {
          var k = i.getAttribute('data-f'), v = i.value;
          if (k === 'K.id' && !/^[a-zA-Z][\w-]*$/.test(v)) { msg('Id de skin: letras, números y guiones, empezando con letra.', 'err'); return; }
          change(function () {
            if (k.indexOf('K.') === 0) skin.skin[k.slice(2)] = v;
            else if (k === 'I.interfaz') { if (v === 'mantener') delete skin.interfazVisor; else skin.interfazVisor = v; }
            else if (k.indexOf('T.') === 0) { skin.tema = skin.tema || {}; setObj(skin.tema, k.slice(2), num(v)); }
            else if (!n) return;
            else if (k.indexOf('L.') === 0) { setObj(lay(n), k.slice(2), k === 'L.scroll' ? (v === 'true' ? true : v === 'false' ? false : v) : num(v)); limpiar(n); }
            else if (k.indexOf('S.') === 0) { setObj(est(n), k.slice(2), num(v)); limpiar(n); }
            else if (k === 'visible') { if (v === '') delete n.visible; else n.visible = v === 'true' ? true : v === 'false' ? false : v; }
            else setObj(n, k, v);
          });
        };
      });
      cada('[data-rst]', function (b) { b.onclick = function () { var k = b.getAttribute('data-rst'); change(function () { var o = k[0] === 'L' ? lay(n) : est(n); delete o[k.slice(2)]; limpiar(n); }); }; });
      cada('[data-fc]', function (c) { c.onchange = function () { var k = c.getAttribute('data-fc'); change(function () {
        var def = k === 'modal' || k === 'mostrarTitulo' ? true : k === 'mostrarMiniatura' ? n.tipo === 'miniaturas' : false;
        if (c.checked === def) delete n[k]; else n[k] = c.checked; }); }; });
      cada('[data-fe]', function (i) { i.onchange = function () { var p = i.getAttribute('data-fe').split('|'); change(function () {
        n.estados = isObj(n.estados) ? n.estados : {}; n.estados[p[0]] = isObj(n.estados[p[0]]) ? n.estados[p[0]] : {}; setObj(n.estados[p[0]], p[1], i.value);
        if (!Object.keys(n.estados[p[0]]).length) delete n.estados[p[0]]; if (!Object.keys(n.estados).length) delete n.estados; }); }; });
      cada('[data-fi]', function (i) { i.onchange = function () { var p = i.getAttribute('data-fi').split('|'); change(function () {
        n[p[0]] = isObj(n[p[0]]) ? n[p[0]] : {}; setObj(n[p[0]], p[1], num(i.value)); if (!Object.keys(n[p[0]]).length) delete n[p[0]]; }); }; });
      var et = P.querySelector('[data-f="etiquetas"]');
      if (et) et.onchange = function () { change(function () { var l = et.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (l.length) n.etiquetas = l; else delete n.etiquetas; }); };
      cada('.sdn', function (r) {
        r.onclick = function (ev) { var ey = ev.target.closest('.ey'); if (ey) { var id = ey.getAttribute('data-ey'); ocultos[id] = !ocultos[id]; drawStage(); drawPanel(); return; } sel = r.getAttribute('data-id'); drawStage(); drawPanel(); };
      });
      var b;
      if ((b = P.querySelector('#sdUp'))) b.onclick = function () { mover(-1); };
      if ((b = P.querySelector('#sdDn'))) b.onclick = function () { mover(1); };
      if ((b = P.querySelector('#sdDup'))) b.onclick = duplicar;
      if ((b = P.querySelector('#sdDel'))) b.onclick = borrar;

      /* acciones */
      cada('[data-af]', function (i) {
        i.onchange = function () {
          var p = i.getAttribute('data-af').split('|'), ruta = p[0], k = p[1];
          change(function () {
            var a = accionPorRuta(ruta); if (!a) return;
            var v = i.type === 'checkbox' ? i.checked : i.value, def = ACC[a.accion], tipo = def && (def[2].filter(function (c) { return c[0] === k; })[0] || [])[2];
            if (i.type === 'checkbox') { if (v) a[k] = true; else delete a[k]; return; }
            if (v === '') { delete a[k]; return; }
            a[k] = tipo === 'n' ? num(v) : tipo === 'v' ? valorLibre(v) : v;
          });
        };
      });
      cada('[data-aa]', function (s) {
        s.onchange = function () { var k = s.value, ruta = s.getAttribute('data-aa'); if (!k) return;
          change(function () { var l = listaPorRuta(ruta, true); if (!l) return; var a = clone(ACC[k][1]); a.accion = k;
            if (k === 'abrirVentana' || k === 'cerrarVentana') a.componente = ventanas()[0] || ''; if (k === 'si') { a.entonces = []; }
            var o = { accion: k }; Object.keys(a).forEach(function (x) { if (x !== 'accion') o[x] = a[x]; }); l.push(o); }); };
      });
      cada('[data-am]', function (bt) {
        bt.onclick = function () {
          var p = bt.getAttribute('data-am').split('|'), ruta = p[0], op = p[1], j = ruta.lastIndexOf('/'), base = ruta.slice(0, j), i = +ruta.slice(j + 1);
          if (op === 'js') { var a = accionPorRuta(ruta); if (a) { if (a.__json) delete a.__json; else Object.defineProperty(a, '__json', { value: true, enumerable: false, configurable: true }); drawPanel(); } return; }
          change(function () {
            var l = listaPorRuta(base); if (!l) return;
            if (op === 'x') l.splice(i, 1);
            else { var k2 = op === 'up' ? i - 1 : i + 1; if (k2 < 0 || k2 >= l.length) return; var x = l.splice(i, 1)[0]; l.splice(k2, 0, x); }
            podarEventos();
          });
        };
      });
      cada('[data-aj]', function (t) {
        t.onchange = function () {
          var ruta = t.getAttribute('data-aj'), j = ruta.lastIndexOf('/'), a;
          try { a = JSON.parse(t.value); } catch (e) { msg('Acción: JSON inválido (' + e.message + ')', 'err'); return; }
          if (!isObj(a)) { msg('Acción: debe ser un objeto {…}', 'err'); return; }
          change(function () { var l = listaPorRuta(ruta.slice(0, j)); if (l) l[+ruta.slice(j + 1)] = a; });
        };
      });
      cada('[data-nev]', function (s) { s.onchange = function () { if (!s.value) return; var e = s.value; change(function () { n.eventos = isObj(n.eventos) ? n.eventos : {}; n.eventos[e] = []; }); }; });

      /* eventos globales */
      cada('[data-gn]', function (s) { s.onchange = function () { if (!s.value) return; var e = s.value; change(function () { listaPorRuta('g:' + e, true); }); }; });
      cada('[data-gx]', function (bt) { bt.onclick = function () { var e = bt.getAttribute('data-gx'); change(function () { delete skin.eventos[e]; if (!Object.keys(skin.eventos).length) delete skin.eventos; }); }; });
      cada('[data-gs]', function (i) { i.onchange = function () { var v = +i.value; if (!(v > 0)) { msg('Inactividad: segundos debe ser mayor que 0', 'err'); return; } change(function () { skin.eventos.alInactividad.segundos = v; }); }; });

      /* variables */
      cada('[data-vn]', function (i) {
        i.onchange = function () {
          var viejo = i.getAttribute('data-vn'), nuevo = i.value.trim();
          if (!/^[a-zA-Z]\w*$/.test(nuevo)) { msg('Nombre de variable: letras, números y _ (sin espacios).', 'err'); return; }
          if (skin.variables[nuevo]) { msg('Ya existe una variable "' + nuevo + '".', 'err'); return; }
          change(function () { var V = {}; Object.keys(skin.variables).forEach(function (k) { V[k === viejo ? nuevo : k] = skin.variables[k]; }); skin.variables = V;
            todos().forEach(function (x) { if (x.tabla === viejo) x.tabla = nuevo; }); });
        };
      });
      cada('[data-vx]', function (bt) { bt.onclick = function () { var k = bt.getAttribute('data-vx'); change(function () { delete skin.variables[k]; if (!Object.keys(skin.variables).length) delete skin.variables; }); }; });
      cada('[data-vf]', function (i) {
        i.onchange = function () {
          var p = i.getAttribute('data-vf').split('|'), k = p[1], campo = p[2], v = i.type === 'checkbox' ? i.checked : i.value;
          change(function () {
            var d = skin.variables[k] = isObj(skin.variables[k]) ? skin.variables[k] : {};
            if (campo === 'tipo') {
              Object.keys(d).forEach(function (x) { delete d[x]; }); d.tipo = v;
              if (v === 'booleano') d.valor = false; else if (v === 'numero') d.valor = 0; else if (v === 'texto') d.valor = ''; else { d.fuente = 'csv:https://'; d.refresco = 60; }
            } else if (campo === 'valor') d.valor = d.tipo === 'booleano' ? !!v : d.tipo === 'numero' ? (isFinite(+v) ? +v : 0) : v;
            else if (campo === 'fuente') d.fuente = 'csv:' + String(v).trim();
            else if (campo === 'refresco') { if (v === '') delete d.refresco; else d.refresco = +v; }
            else if (campo === 'clave') { if (v === '') delete d.clave; else d.clave = v; }
            else if (campo === 'aplicarA') { if (v) d.aplicarA = 'lotes'; else delete d.aplicarA; }
          });
        };
      });
      cada('[data-vp]', function (bt) {
        bt.onclick = function () {
          var k = bt.getAttribute('data-vp'), out = P.querySelector('[data-vpr="' + k + '"]'), d = skin.variables[k], u = SE().safeHttps(String(d.fuente || '').replace(/^csv:/, ''));
          if (!u) { out.textContent = 'URL https no válida'; return; }
          out.textContent = 'Leyendo…';
          (opts.fetch || root.fetch)(u, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
            .then(function (txt) { var t = SE().construirTabla(SE().parseCSV(txt), d); out.textContent = '✓ ' + t.total + ' filas · columnas: ' + t.columnas.join(', ').slice(0, 120) + ' · disponibles ' + (t.conteo.disponible || 0); })
            .catch(function (e) { out.textContent = '✗ ' + e.message + ' (¿Sheet publicado como CSV?)'; });
        };
      });
      if ((b = P.querySelector('#sdVAdd'))) b.onclick = function () { change(function () { skin.variables = isObj(skin.variables) ? skin.variables : {}; var k = 'variable', i = 1; while (skin.variables[k + i]) i++; skin.variables[k + i] = { tipo: 'texto', valor: '' }; }); };
      if ((b = P.querySelector('#sdVTab'))) b.onclick = function () { change(function () { skin.variables = isObj(skin.variables) ? skin.variables : {}; var k = 'tabla', i = 1; while (skin.variables[k + i]) i++; skin.variables[k + i] = { tipo: 'tabla', fuente: 'csv:https://', refresco: 60, clave: 'Lote' }; }); P.querySelector('#d6').open = true; };
    }
    /* quita listas de eventos vacías (salvo alClic, que se deja visible) */
    function podarEventos() {
      var n = sel && find(sel) && find(sel).n;
      if (n && isObj(n.eventos)) { Object.keys(n.eventos).forEach(function (e) { if (Array.isArray(n.eventos[e]) && !n.eventos[e].length && e !== 'alClic') delete n.eventos[e]; }); if (!Object.keys(n.eventos).length) delete n.eventos; }
    }

    /* ---- barra superior ---- */
    function setDev(d) { dev = d; $('#sdPc').className = d === 'desktop' ? 'on' : ''; $('#sdMo').className = d === 'mobile' ? 'on' : ''; refresh(); }
    $('#sdPc').onclick = function () { setDev('desktop'); };
    $('#sdMo').onclick = function () { setDev('mobile'); };
    function deshacer() { if (!undo.length) return; redo.push(JSON.stringify(skin)); skin = JSON.parse(undo.pop()); if (sel && !find(sel)) sel = null; refresh(); }
    function rehacer() { if (!redo.length) return; undo.push(JSON.stringify(skin)); skin = JSON.parse(redo.pop()); if (sel && !find(sel)) sel = null; refresh(); }
    $('#sdUn').onclick = deshacer; $('#sdRe').onclick = rehacer;
    $('#sdTpl').onchange = function () {
      var v = $('#sdTpl').value; $('#sdTpl').value = ''; if (!v) return;
      if (dirty && !confirm('Reemplazar el skin actual por la plantilla? (se puede deshacer)')) return;
      push(); skin = v === '_base' ? skinBase() : clone(plantillas[+v].skin); sel = null; refresh();
      msg('Plantilla cargada: ' + (skin.skin.name || skin.skin.id) + '. Ajusta y guarda en el tour.', 'ok');
    };
    /* suma un bloque de la biblioteca: renombra ids que choquen y agrega sus variables si faltan */
    $('#sdBlq').onchange = function () {
      var v = $('#sdBlq').value; $('#sdBlq').value = ''; if (v === '') return;
      var B = clone(bloques[+v].bloque), mapa = {};
      walk(B.arbol, function (n) { var id = n.id; if (find(id)) { var i = 2; while (find(id + i) || mapa[id + i]) i++; mapa[id] = id + i; } });
      var ren = function (x) { return mapa[x] || x; };
      walk(B.arbol, function (n) { n.id = ren(n.id); (function fix(ev) { if (!isObj(ev)) return; Object.keys(ev).forEach(function (k) { (Array.isArray(ev[k]) ? ev[k] : []).forEach(function fa(a) { if (a.componente) a.componente = ren(a.componente); (a.entonces || []).forEach(fa); (a.sino || []).forEach(fa); }); }); })(n.eventos); });
      push();
      skin.variables = isObj(skin.variables) ? skin.variables : {};
      Object.keys(B.variables || {}).forEach(function (k) { if (!skin.variables[k]) skin.variables[k] = B.variables[k]; });
      B.arbol.forEach(function (n) { skin.arbol.push(n); });
      sel = B.arbol[0].id; refresh();
      msg('Bloque sumado: ' + bloques[+v].nombre + '. Edita la versión en Variables y las novedades en el texto del bloque.', 'ok');
    };
    $('#sdJs').onclick = function () {
      var errs = SE().validate(skin); if (errs.length) { msg('No se descarga: ' + errs[0], 'err'); return; }
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(skin, null, 2)], { type: 'application/json' }));
      a.href = u; a.download = String(skin.skin.id || 'skin').replace(/[^\w-]/g, '') + '.skin.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
    };
    function cerrar(force) {
      if (!force && dirty && !confirm('Hay cambios sin guardar. ¿Cerrar de todos modos?')) return;
      document.removeEventListener('keydown', kd, true);
      if (inst && inst.destroy) { try { inst.destroy(); } catch (_) {} }
      R.remove(); st.remove();
    }
    $('#sdX').onclick = function () { cerrar(false); };
    $('#sdOk').onclick = function () {
      var errs = SE().validate(skin); if (errs.length) { msg('No se guarda: ' + errs[0], 'err'); return; }
      if (opts.onSave) opts.onSave(clone(skin));
      dirty = false; msg('Guardado en el tour', 'ok'); setTimeout(function () { cerrar(true); }, 500);
    };
    function kd(e) {
      var tag = (e.target && e.target.tagName) || '', enCampo = /INPUT|TEXTAREA|SELECT/.test(tag);
      if (enCampo) return;
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); deshacer(); }
      else if ((e.key === 'y' && (e.ctrlKey || e.metaKey)) || (e.key === 'Z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); rehacer(); }
      else if (e.key === 'Delete') { e.preventDefault(); borrar(); }
      else if (e.key === 'Escape') cerrar(false);
      else if (sel && /^Arrow/.test(e.key)) {
        e.preventDefault(); var p = e.shiftKey ? 10 : 1;
        empujar(e.key === 'ArrowLeft' ? -p : e.key === 'ArrowRight' ? p : 0, e.key === 'ArrowUp' ? -p : e.key === 'ArrowDown' ? p : 0);
      }
    }
    /* clic derecho: menú propio (GEOMAV.ctxMenu, ctx-menu.js del editor) */
    R.addEventListener('contextmenu', function (ev) {
      var CM = window.GEOMAV && window.GEOMAV.ctxMenu; if (!CM || CM.nativo(ev)) return;
      ev.preventDefault(); ev.stopPropagation();
      var comunes = [{ sep: 1 }, { t: 'Deshacer', k: 'Ctrl+Z', id: 'undo', dis: !undo.length, fn: deshacer }, { t: 'Rehacer', k: 'Ctrl+Y', id: 'redo', dis: !redo.length, fn: rehacer },
        { t: 'Ver ' + (dev === 'mobile' ? 'escritorio' : 'celular'), id: 'disp', fn: function () { setDev(dev === 'mobile' ? 'desktop' : 'mobile'); } }];
      var el = ev.target.closest && (ev.target.closest('#sdStage [data-se]') || ev.target.closest('.sdn[data-id]'));
      var id = el && (el.getAttribute('data-se') || el.getAttribute('data-id')), f = id && find(id);
      var agregar = TIPOS.map(function (t) { return { t: t[2] + '  ' + t[1], id: 'add-' + t[0], fn: function () { add(t[0]); } }; });
      if (!f) { sel = null; refresh(); CM(ev.clientX, ev.clientY, [{ t: 'Agregar', id: 'agregar', sub: agregar }].concat(comunes), 'Diseñador de skin'); return; }
      if (id !== sel) { sel = id; refresh(); }
      var cont = f.n.tipo === 'contenedor' || f.n.tipo === 'ventana';
      CM(ev.clientX, ev.clientY, [
        { t: cont ? 'Agregar dentro' : 'Agregar al lado', id: 'agregar', sub: agregar },
        { sep: 1 },
        { t: 'Duplicar', id: 'duplicar', fn: duplicar },
        { t: 'Subir en el orden', id: 'subir', dis: f.i === 0, fn: function () { mover(-1); } },
        { t: 'Bajar en el orden', id: 'bajar', dis: f.i === f.l.length - 1, fn: function () { mover(1); } },
        { t: (ocultos[id] ? 'Mostrar' : 'Ocultar') + ' en el lienzo', id: 'ocultar', fn: function () { ocultos[id] = !ocultos[id]; drawStage(); drawPanel(); } },
        { sep: 1 },
        { t: 'Eliminar', k: 'Supr', id: 'eliminar', peligro: 1, fn: borrar }
      ].concat(comunes), (f.n.tipo || '') + ' · ' + id);
    });
    document.addEventListener('keydown', kd, true);
    refresh();
    return { get: function () { return clone(skin); }, close: function () { cerrar(true); }, device: function (d) { setDev(d === 'mobile' ? 'mobile' : 'desktop'); }, select: function (id) { sel = id; refresh(); } };
  }

  root.SkinDesigner = { open: open, base: skinBase, ACCIONES: ACC };
  if (typeof module === 'object' && module.exports) module.exports = root.SkinDesigner;
})(typeof window !== 'undefined' ? window : this);
