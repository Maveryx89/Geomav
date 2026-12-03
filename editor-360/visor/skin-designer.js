/* Diseñador visual de skins (.skin.json) — Editor 360 GEOMAV
 * Disposición inspirada en el editor de skin de 3DVista: barra de componentes arriba,
 * lienzo central con selector Escritorio/Móvil, panel derecho (Elementos → Etiquetas → Acciones → Propiedades).
 * Todo se edita como datos: nada de JavaScript libre. Usa SkinEngine.render/validate.
 * API: SkinDesigner.open(skin|null, { onSave(skin), title }) */
(function (root) {
  'use strict';
  var SE = function () { return root.SkinEngine; };
  var TIPOS = [['contenedor', 'Contenedor', '▭'], ['texto', 'Texto', 'T'], ['boton', 'Botón', '◉'], ['imagen', 'Imagen', '▣'], ['icono', 'Icono', '★'], ['ventana', 'Ventana', '❏'], ['leyenda', 'Leyenda', '≡']];
  var ANCLAS = ['izq-arriba', 'centro-arriba', 'der-arriba', 'izq-centro', 'centro', 'der-centro', 'izq-abajo', 'centro-abajo', 'der-abajo', 'estirar'];
  var MODOS = ['libre', 'fila', 'columna', 'grilla'];
  var ICONOS = ['menu', 'cerrar', 'flecha-izq', 'flecha-der', 'mas', 'menos', 'info', 'casa', 'telefono', 'correo', 'pin', 'play', 'pausa', 'pantalla-completa'];
  var EVENTOS = ['alClic', 'alPasarMouse', 'alSalirMouse', 'alMostrar', 'alOcultar'];
  var PLANTILLAS = {
    irAEscena: { accion: 'irAEscena', id: 'inicio' },
    mostrar: { accion: 'mostrar', etiqueta: 'panel' },
    ocultar: { accion: 'ocultar', etiqueta: 'panel' },
    alternar: { accion: 'alternar', etiqueta: 'panel' },
    abrirVentana: { accion: 'abrirVentana', componente: 'ventana1' },
    cerrarVentana: { accion: 'cerrarVentana', componente: 'ventana1' },
    alternarVariable: { accion: 'alternarVariable', variable: 'panelAbierto' },
    fijarVariable: { accion: 'fijarVariable', variable: 'estado', valor: 'x' },
    abrirURL: { accion: 'abrirURL', url: 'https://' },
    abrirWhatsApp: { accion: 'abrirWhatsApp', numero: '+56 9 0000 0000', mensaje: 'Hola, me interesa' },
    abrirCorreo: { accion: 'abrirCorreo', direccion: 'correo@ejemplo.cl', asunto: 'Consulta' },
    pantallaCompleta: { accion: 'pantallaCompleta' },
    esperar: { accion: 'esperar', ms: 500 },
    eventoGA4: { accion: 'eventoGA4', nombre: 'clic_boton' }
  };
  var CSS = '' +
    '#sdz{position:fixed;inset:0;z-index:99999;background:#1c1c20;color:#d8d8dc;font:12px/1.35 system-ui,Segoe UI,sans-serif;display:flex;flex-direction:column}' +
    '#sdz *{box-sizing:border-box}#sdz button{font:inherit;color:inherit;cursor:pointer}' +
    '#sdz .sdb{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#26262b;border-bottom:2px solid #0a9bd8;flex-wrap:wrap}' +
    '#sdz .sdb b{margin-right:8px}#sdz .sdb button{background:#33333a;border:1px solid #44444c;border-radius:4px;padding:4px 9px}' +
    '#sdz .sdb button:hover{background:#41414a}#sdz .sdb button.on{background:#0a9bd8;border-color:#0a9bd8;color:#fff}' +
    '#sdz .sdb .sp{flex:1}#sdz .sdb .ic{width:30px;padding:4px 0;text-align:center;font-size:14px}' +
    '#sdz .sdm{flex:1;display:flex;min-height:0}' +
    '#sdz .sdc{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;background:#2c2c32;padding:16px}' +
    '#sdz .sds{position:relative;background:linear-gradient(#5b9bff,#0a5fd0);box-shadow:0 0 0 1px #000,0 8px 30px #0008;overflow:hidden;flex:none}' +
    '#sdz .sds [data-se]{cursor:pointer}#sdz .sds [data-se-sel]{outline:2px solid #ffb020!important;outline-offset:1px}' +
    '#sdz .sdr{width:330px;background:#232327;border-left:1px solid #111;overflow:auto;flex:none}' +
    '#sdz details{border-bottom:1px solid #111}#sdz summary{padding:7px 10px;background:#2a2a30;font-weight:600;cursor:pointer}' +
    '#sdz .sdp{padding:8px 10px}#sdz .sdt{max-height:230px;overflow:auto;padding:2px 0}' +
    '#sdz .sdn{display:flex;align-items:center;gap:4px;padding:3px 8px;cursor:pointer;white-space:nowrap;overflow:hidden}' +
    '#sdz .sdn:hover{background:#2f2f36}#sdz .sdn.sel{background:#0a5a80;color:#fff}#sdz .sdn .ey{width:18px;opacity:.9}#sdz .sdn .ey.off{opacity:.3}' +
    '#sdz .sdf{display:grid;grid-template-columns:92px 1fr;gap:5px 8px;align-items:center;margin-bottom:6px}' +
    '#sdz input,#sdz select,#sdz textarea{background:#18181c;border:1px solid #44444c;border-radius:3px;color:#e6e6ea;padding:3px 5px;font:inherit;min-width:0;width:100%}' +
    '#sdz textarea{font-family:ui-monospace,Consolas,monospace;font-size:11px;min-height:54px;resize:vertical}' +
    '#sdz h4{margin:8px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#8d8d96}' +
    '#sdz .sdt2{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap}#sdz .sdt2 button{background:#33333a;border:1px solid #44444c;border-radius:3px;padding:2px 7px}' +
    '#sdz .sdq{padding:5px 10px;background:#18181c;border-top:1px solid #111;font-size:11px;min-height:26px}#sdz .sdq.err{color:#ff8a80}#sdz .sdq.ok{color:#9be3a4}' +
    '#sdz .sda{border:1px solid #44444c;border-radius:4px;padding:5px;margin-bottom:6px;background:#1d1d21}' +
    '#sdz .ayu{opacity:.6;font-size:11px;margin:2px 0 6px}';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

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

  function open(skin0, opts) {
    opts = opts || {};
    if (!SE()) { alert('El motor de skins no está cargado'); return; }
    if (document.getElementById('sdz')) return;
    var skin = skin0 ? clone(skin0) : skinBase();
    var undo = [], sel = null, dev = 'desktop', ocultos = {}, inst = null, ultimoOk = null, dirty = false;
    var st = document.createElement('style'); st.id = 'sdzCss'; st.textContent = CSS; document.head.appendChild(st);
    var R = document.createElement('div'); R.id = 'sdz'; document.body.appendChild(R);
    R.innerHTML = '<div class="sdb"><b>' + esc(opts.title || 'Diseñador de skin') + '</b><span id="sdAdd"></span><span class="sp"></span>' +
      '<button id="sdUn" title="Deshacer (Ctrl+Z)">↶ Deshacer</button>' +
      '<button id="sdPc" class="on" title="Escritorio">🖥 Escritorio</button><button id="sdMo" title="Móvil">📱 Móvil</button>' +
      '<button id="sdJs" title="Descargar .skin.json">⬇ JSON</button><button id="sdOk" class="on">Guardar en el tour</button><button id="sdX">Cerrar</button></div>' +
      '<div class="sdm"><div class="sdc"><div class="sds" id="sdStage"></div></div><div class="sdr" id="sdPanel"></div></div><div class="sdq" id="sdQ"></div>';
    var $ = function (s) { return R.querySelector(s); };
    var addBox = $('#sdAdd');
    TIPOS.forEach(function (t) { var b = document.createElement('button'); b.className = 'ic'; b.textContent = t[2]; b.title = 'Añadir ' + t[1]; b.onclick = function () { add(t[0]); }; addBox.appendChild(b); });

    /* ---- árbol: utilidades ---- */
    function walk(list, fn, padre) { for (var i = 0; i < list.length; i++) { if (fn(list[i], list, i, padre) === false) return false; if (Array.isArray(list[i].hijos) && walk(list[i].hijos, fn, list[i]) === false) return false; } }
    function find(id) { var r = null; walk(skin.arbol, function (n, l, i, p) { if (n.id === id) { r = { n: n, l: l, i: i, p: p }; return false; } }); return r; }
    function uniqueId(base) { var n = 1, id; do { id = base + (n++); } while (find(id)); return id; }
    function push() { undo.push(JSON.stringify(skin)); if (undo.length > 80) undo.shift(); dirty = true; }
    function msg(t, cls) { var q = $('#sdQ'); q.textContent = t; q.className = 'sdq' + (cls ? ' ' + cls : ''); }

    /* ---- lienzo ---- */
    function size() { return dev === 'mobile' ? [360, 640] : [960, 540]; }
    function drawStage() {
      var s = $('#sdStage'), sz = size(), errs = SE().validate(skin);
      s.style.width = sz[0] + 'px'; s.style.height = sz[1] + 'px';
      if (errs.length) { msg('Skin inválido: ' + errs.slice(0, 3).join(' · '), 'err'); if (!ultimoOk) return; }
      else { ultimoOk = clone(skin); msg('Válido · ' + (dev === 'mobile' ? 'móvil hereda del escritorio; solo se guardan las diferencias' : 'escritorio'), 'ok'); }
      if (inst && inst.destroy) { try { inst.destroy(); } catch (_) {} }
      s.innerHTML = '';
      try {
        inst = SE().render(errs.length ? ultimoOk : skin, s, { device: dev, onAction: function () {}, fetch: function () { return Promise.reject(new Error('diseño')); } });
      } catch (e) { msg('No se pudo dibujar: ' + e.message, 'err'); return; }
      Array.prototype.forEach.call(s.querySelectorAll('[data-se]'), function (el) {
        el.style.pointerEvents = 'auto';
        if (ocultos[el.getAttribute('data-se')]) el.style.setProperty('display', 'none', 'important');
      });
      mark();
    }
    function mark() {
      Array.prototype.forEach.call($('#sdStage').querySelectorAll('[data-se-sel]'), function (e) { e.removeAttribute('data-se-sel'); });
      if (sel) { var e = $('#sdStage').querySelector('[data-se="' + sel + '"]'); if (e) e.setAttribute('data-se-sel', '1'); }
    }
    $('#sdStage').addEventListener('click', function (ev) {
      var el = ev.target.closest && ev.target.closest('[data-se]');
      ev.preventDefault(); ev.stopPropagation();
      if (el) { sel = el.getAttribute('data-se'); drawPanel(); mark(); }
    }, true);
    ['mousedown', 'mouseup', 'mouseover', 'mouseout', 'touchstart'].forEach(function (t) { $('#sdStage').addEventListener(t, function (e) { e.stopPropagation(); }, true); });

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
      if (tipo === 'ventana') { n.titulo = 'Información'; n.visible = false; n.etiquetas = ['ventana']; n.layout = { desktop: { ancho: 360, alto: 240 } }; n.hijos = []; }
      if (tipo === 'leyenda') { n.layout = { desktop: { ancla: 'centro-abajo', y: 16 } }; }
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
    }
    function num(v) { return v !== '' && !isNaN(+v) && /^-?\d+(\.\d+)?$/.test(String(v).trim()) ? +v : v; }
    function setObj(get, k, v) { var o = get(); if (v === '' || v == null) delete o[k]; else o[k] = v; }

    /* ---- panel derecho ---- */
    function row(label, html) { return '<label>' + label + '</label><div>' + html + '</div>'; }
    function inp(id, val, ph) { return '<input data-f="' + id + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '">'; }
    function selc(id, val, opts2, vacio) { return '<select data-f="' + id + '">' + (vacio ? '<option value="">(' + vacio + ')</option>' : '') + opts2.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; }

    function treeHtml() {
      var h = '';
      (function rec(list, d) {
        list.forEach(function (n) {
          h += '<div class="sdn' + (n.id === sel ? ' sel' : '') + '" data-id="' + esc(n.id) + '" style="padding-left:' + (8 + d * 14) + 'px"><span class="ey' + (ocultos[n.id] ? ' off' : '') + '" data-ey="' + esc(n.id) + '">👁</span><span>' + esc(n.nombre || n.id) + '</span><small style="opacity:.5;margin-left:auto">' + n.tipo + '</small></div>';
          if (n.hijos) rec(n.hijos, d + 1);
        });
      })(skin.arbol, 0);
      return h || '<div class="ayu" style="padding:8px">Sin elementos. Usa los botones de arriba.</div>';
    }
    function accHtml(n) {
      n.eventos = isObj(n.eventos) ? n.eventos : {};
      var h = '';
      EVENTOS.forEach(function (ev) {
        var l = Array.isArray(n.eventos[ev]) ? n.eventos[ev] : [];
        if (!l.length && ev !== 'alClic') return;
        h += '<h4>' + ev + '</h4>';
        l.forEach(function (a, i) {
          h += '<div class="sda"><textarea data-ac="' + ev + ':' + i + '" spellcheck="false">' + esc(JSON.stringify(a, null, 1)) + '</textarea><div class="sdt2"><button data-acx="' + ev + ':' + i + '">Quitar</button></div></div>';
        });
      });
      h += '<div class="sdt2"><select id="sdNewAc"><option value="">+ Acción…</option>' + Object.keys(PLANTILLAS).map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select><select id="sdNewEv">' + EVENTOS.map(function (e) { return '<option>' + e + '</option>'; }).join('') + '</select></div>';
      h += '<div class="ayu">Cada acción es JSON simple. Objetivo: <code>"componente":"id"</code> o <code>"etiqueta":"nombre"</code>. Condicional: <code>{"accion":"si","condicion":"{{var}}","entonces":[…]}</code>.</div>';
      return h;
    }
    function propsHtml(n) {
      var L = (isObj(n.layout) && isObj(n.layout[dev === 'mobile' ? 'mobile' : 'desktop'])) ? n.layout[dev === 'mobile' ? 'mobile' : 'desktop'] : {};
      var S = dev === 'mobile' ? (isObj(n.estilo) && isObj(n.estilo.mobile) ? n.estilo.mobile : {}) : (isObj(n.estilo) ? n.estilo : {});
      var h = '<div class="sdf">';
      h += row('Id', '<input value="' + esc(n.id) + '" disabled>') + row('Nombre', inp('nombre', n.nombre));
      if (n.tipo === 'texto') h += row('Contenido', '<textarea data-f="contenido">' + esc(n.contenido) + '</textarea>');
      if (n.tipo === 'boton') h += row('Texto', inp('texto', n.texto)) + row('Icono', selc('icono', n.icono, ICONOS, 'ninguno'));
      if (n.tipo === 'icono') h += row('Icono', selc('icono', n.icono, ICONOS));
      if (n.tipo === 'imagen') h += row('Origen', inp('origen', n.origen, 'archivo.png o https://…'));
      if (n.tipo === 'ventana') h += row('Título', inp('titulo', n.titulo));
      h += row('Visible', inp('visible', typeof n.visible === 'boolean' ? String(n.visible) : n.visible, 'true / false / {{var}}'));
      h += '</div><h4>Posición y tamaño · ' + (dev === 'mobile' ? 'móvil (diferencias)' : 'escritorio') + '</h4><div class="sdf">';
      h += row('Ancla', selc('L.ancla', L.ancla, ANCLAS, 'auto')) + row('X', inp('L.x', L.x)) + row('Y', inp('L.y', L.y)) + row('Ancho', inp('L.ancho', L.ancho, '120 o 50%')) + row('Alto', inp('L.alto', L.alto, '120 o 50%'));
      if (n.tipo === 'contenedor' || n.tipo === 'ventana') h += row('Modo', selc('L.modo', L.modo, MODOS, 'libre')) + row('Espacio', inp('L.espacio', L.espacio)) + row('Relleno', inp('L.relleno', L.relleno));
      h += '</div><h4>Estilo</h4><div class="sdf">';
      h += row('Fondo', inp('S.fondo', S.fondo, '#rrggbb / rgba()')) + row('Color', inp('S.color', S.color)) + row('Tamaño', inp('S.tamano', S.tamano)) + row('Peso', inp('S.peso', S.peso)) + row('Radio', inp('S.radio', S.radio)) + row('Borde', inp('S.borde', S.borde, '1px solid #fff')) + row('Desenfoque', inp('S.desenfoque', S.desenfoque)) + row('Opacidad', inp('S.opacidad', S.opacidad, '0–1'));
      h += '</div>';
      return h;
    }
    function drawPanel() {
      var P = $('#sdPanel'), keep = {}; Array.prototype.forEach.call(P.querySelectorAll('details'), function (d) { keep[d.id] = d.open; });
      var f = sel && find(sel), n = f && f.n;
      var o = function (id, def) { return (id in keep ? keep[id] : def) ? ' open' : ''; };
      var themeH = '<div class="sdf">' + row('Nombre', inp('K.name', skin.skin.name)) + row('Color primario', inp('T.colorPrimario', (skin.tema || {}).colorPrimario)) + row('Fondo', inp('T.fondo', (skin.tema || {}).fondo)) + row('Texto', inp('T.texto', (skin.tema || {}).texto)) + row('Fuente', inp('T.fuente', (skin.tema || {}).fuente)) + row('Radio', inp('T.radio', (skin.tema || {}).radio)) + '</div>';
      P.innerHTML = '<details id="d1"' + o('d1', false) + '><summary>Propiedades de Skin</summary><div class="sdp">' + themeH + '<div class="ayu">Variables y eventos globales: edita el JSON completo con ⬇ JSON.</div></div></details>' +
        '<details id="d2"' + o('d2', true) + '><summary>Elementos</summary><div class="sdt" id="sdTree">' + treeHtml() + '</div><div class="sdp"><div class="sdt2"><button id="sdUp">↑</button><button id="sdDn">↓</button><button id="sdDup">Duplicar</button><button id="sdDel">Eliminar</button></div></div></details>' +
        (n ? '<details id="d3"' + o('d3', true) + '><summary>Etiquetas</summary><div class="sdp">' + inp('etiquetas', (n.etiquetas || []).join(', '), 'menu, panel…') + '<div class="ayu">Separadas por coma; las acciones pueden apuntar a una etiqueta.</div></div></details>' +
          '<details id="d4"' + o('d4', true) + '><summary>Acciones</summary><div class="sdp">' + accHtml(n) + '</div></details>' +
          '<details id="d5"' + o('d5', true) + '><summary>Propiedades</summary><div class="sdp">' + propsHtml(n) + '</div></details>'
          : '<div class="sdp ayu">Selecciona un elemento en el lienzo o en la lista.</div>');
      bindPanel(n);
    }
    function bindPanel(n) {
      var P = $('#sdPanel');
      Array.prototype.forEach.call(P.querySelectorAll('[data-f]'), function (i) {
        i.onchange = function () {
          var k = i.getAttribute('data-f'), v = i.value;
          change(function () {
            if (k.indexOf('K.') === 0) skin.skin[k.slice(2)] = v;
            else if (k.indexOf('T.') === 0) { skin.tema = skin.tema || {}; if (v === '') delete skin.tema[k.slice(2)]; else skin.tema[k.slice(2)] = num(v); }
            else if (!n) return;
            else if (k.indexOf('L.') === 0) { setObj(function () { return lay(n); }, k.slice(2), num(v)); limpiar(n); }
            else if (k.indexOf('S.') === 0) { setObj(function () { return est(n); }, k.slice(2), num(v)); limpiar(n); }
            else if (k === 'visible') { if (v === '') delete n.visible; else n.visible = v === 'true' ? true : v === 'false' ? false : v; }
            else { if (v === '') delete n[k]; else n[k] = v; }
          });
        };
      });
      var et = P.querySelector('[data-f="etiquetas"]');
      if (et) et.onchange = function () { change(function () { var l = et.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (l.length) n.etiquetas = l; else delete n.etiquetas; }); };
      Array.prototype.forEach.call(P.querySelectorAll('.sdn'), function (r) {
        r.onclick = function (ev) { var ey = ev.target.closest('.ey'); if (ey) { var id = ey.getAttribute('data-ey'); ocultos[id] = !ocultos[id]; drawStage(); drawPanel(); return; } sel = r.getAttribute('data-id'); drawPanel(); mark(); };
      });
      var b;
      if ((b = P.querySelector('#sdUp'))) b.onclick = function () { mover(-1); };
      if ((b = P.querySelector('#sdDn'))) b.onclick = function () { mover(1); };
      if ((b = P.querySelector('#sdDup'))) b.onclick = duplicar;
      if ((b = P.querySelector('#sdDel'))) b.onclick = borrar;
      Array.prototype.forEach.call(P.querySelectorAll('[data-ac]'), function (t) {
        t.onchange = function () {
          var p = t.getAttribute('data-ac').split(':'), a;
          try { a = JSON.parse(t.value); } catch (e) { msg('Acción: JSON inválido (' + e.message + ')', 'err'); return; }
          change(function () { n.eventos[p[0]][+p[1]] = a; });
        };
      });
      Array.prototype.forEach.call(P.querySelectorAll('[data-acx]'), function (x) {
        x.onclick = function () { var p = x.getAttribute('data-acx').split(':'); change(function () { n.eventos[p[0]].splice(+p[1], 1); if (!n.eventos[p[0]].length && p[0] !== 'alClic') delete n.eventos[p[0]]; if (!Object.keys(n.eventos).length) delete n.eventos; }); };
      });
      var na = P.querySelector('#sdNewAc');
      if (na) na.onchange = function () {
        var k = na.value, ev = P.querySelector('#sdNewEv').value; if (!k) return;
        change(function () { n.eventos = n.eventos || {}; (n.eventos[ev] = n.eventos[ev] || []).push(clone(PLANTILLAS[k])); });
      };
    }

    /* ---- barra superior ---- */
    function setDev(d) { dev = d; $('#sdPc').className = d === 'desktop' ? 'on' : ''; $('#sdMo').className = d === 'mobile' ? 'on' : ''; refresh(); }
    $('#sdPc').onclick = function () { setDev('desktop'); };
    $('#sdMo').onclick = function () { setDev('mobile'); };
    function deshacer() { if (!undo.length) return; skin = JSON.parse(undo.pop()); if (sel && !find(sel)) sel = null; refresh(); }
    $('#sdUn').onclick = deshacer;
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
      var tag = (e.target && e.target.tagName) || '';
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test(tag)) { e.preventDefault(); deshacer(); }
      if (e.key === 'Delete' && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); borrar(); }
      if (e.key === 'Escape' && !/INPUT|TEXTAREA|SELECT/.test(tag)) cerrar(false);
    }
    document.addEventListener('keydown', kd, true);
    refresh();
    return { get: function () { return clone(skin); }, close: function () { cerrar(true); } };
  }

  root.SkinDesigner = { open: open, base: skinBase };
  if (typeof module === 'object' && module.exports) module.exports = root.SkinDesigner;
})(typeof window !== 'undefined' ? window : this);
