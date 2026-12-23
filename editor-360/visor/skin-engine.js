/* GEOMAV Editor 360 · motor de skins (fase 1: núcleo)
 * El skin es DATOS (JSON), no código. Este módulo lo valida y lo dibuja.
 * Fase 1: contenedor, texto, imagen, boton, icono · layout escritorio/móvil con herencia · tema · variables.
 * Sin eval, sin innerHTML, sin JavaScript libre: todo valor se valida antes de llegar al DOM.
 * Diseño: ver doc 38 del proyecto (esquema técnico v0.2). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SkinEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 1;
  var TIPOS = ['contenedor', 'texto', 'imagen', 'boton', 'icono', 'ventana', 'leyenda', 'menu', 'miniaturas'];
  /* menu y miniaturas: lista de escenas que entrega el visor (inst.escenas); se ordenan con layout.modo como un contenedor */
  var LISTAS = ['menu', 'miniaturas'];
  var CON_HIJOS = ['contenedor', 'ventana'];
  /* acciones que el motor resuelve solo, y las que delega al visor (onAction) */
  var ACC_PROPIAS = ['alternarVariable', 'fijarVariable', 'mostrar', 'ocultar', 'alternar', 'abrirVentana', 'cerrarVentana',
    'abrirURL', 'abrirWhatsApp', 'abrirCorreo', 'pantallaCompleta', 'esperar', 'si'];
  var ACC_VISOR = ['irAEscena', 'reproducirAudio', 'pausarAudio', 'controlVideo', 'eventoGA4', 'comandoVisor', 'menuTour'];
  /* comandos que el visor resuelve con sus propios botones (aunque la interfaz nativa esté oculta) */
  var COMANDOS = ['info', 'plano', 'recorrido', 'compartir', 'giroscopio', 'autorrotar', 'pantallaCompleta', 'sonido', 'comparar', 'medios', 'escenas', 'anterior', 'siguiente', 'avance', 'guia', 'informe',
    /* modelo 3D y navegación (botonera tipo 3DVista: ▲ ▼ ◄ ► + − ● 3D 👁 📏) */
    'modelo3d', 'vistas', 'medir', 'arriba', 'abajo', 'izquierda', 'derecha', 'acercar', 'alejar', 'centrar', 'ocultarPuntos', 'ayuda'];
  var MODOS_VIDEO = ['reproducir', 'pausar', 'alternar', 'silenciar', 'sonido'];
  var EVENTOS_NODO = ['alClic', 'alPasarMouse', 'alSalirMouse', 'alMostrar', 'alOcultar', 'alElegir'];
  var EVENTOS_GLOBALES = ['alCargarTour', 'alEntrarEscena', 'alSalirEscena', 'alCambiarVariable', 'alInactividad'];
  var RESERVADAS = ['escena', 'lote', 'cambio', 'filtro', 'tour', 'dispositivo'];
  var ESTADOS_BASE = [{ clave: 'disponible', etiqueta: 'Disponible', color: '#3BB273' }, { clave: 'reservado', etiqueta: 'Reservado', color: '#F2C94C' }, { clave: 'vendido', etiqueta: 'Vendido', color: '#E5604D' }];
  var ANCLAS = ['izq-arriba', 'centro-arriba', 'der-arriba', 'izq-centro', 'centro', 'der-centro',
    'izq-abajo', 'centro-abajo', 'der-abajo', 'estirar'];
  var MODOS = ['libre', 'fila', 'columna', 'grilla'];
  var ALINEAR = { inicio: 'flex-start', centro: 'center', fin: 'flex-end', estirar: 'stretch' };
  var DISTRIBUIR = { inicio: 'flex-start', centro: 'center', fin: 'flex-end', entre: 'space-between', alrededor: 'space-around' };
  var ID_RE = /^[a-zA-Z][\w-]*$/;
  var VAR_RE = /^[a-zA-Z][\w.]*$/;
  var DECL_RE = /^[a-zA-Z]\w*$/;
  var PELIGRO = { __proto__: 1, constructor: 1, prototype: 1 };

  /* ---------- íconos propios (trazos SVG, 24x24) ---------- */
  var ICONOS = {
    menu: 'M3 6h18M3 12h18M3 18h18',
    cerrar: 'M6 6l12 12M18 6L6 18',
    'flecha-izq': 'M15 5l-7 7 7 7',
    'flecha-der': 'M9 5l7 7-7 7',
    mas: 'M12 5v14M5 12h14',
    menos: 'M5 12h14',
    info: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 100-18 9 9 0 000 18z',
    casa: 'M4 11l8-7 8 7M6 10v10h12V10',
    telefono: 'M5 4h4l2 5-2 1a11 11 0 005 5l1-2 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
    correo: 'M3 6h18v12H3zM3 7l9 7 9-7',
    pin: 'M12 21s-7-6.2-7-11a7 7 0 1114 0c0 4.8-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
    play: 'M8 5l11 7-11 7z',
    pausa: 'M8 5v14M16 5v14',
    'pantalla-completa': 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
  };

  /* ---------- utilidades de validación (nada pasa al DOM sin esto) ---------- */
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function clamp(v, a, b) { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : null; }

  function safeColor(c, dflt) {
    if (typeof c !== 'string') return dflt;
    c = c.trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c)) return c;
    if (/^(rgb|hsl)a?\(\s*[\d.%\s,\/-]+\)$/i.test(c)) return c;
    if (/^var\(--(primario|fondo|texto)\)$/.test(c)) return c;
    if (c === 'transparent') return c;
    return dflt;
  }

  /* medida: número (px), "12px", "50%", "10vw", "10vh", "auto" */
  function safeLen(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.max(-5000, Math.min(5000, v)) + 'px';
    if (typeof v !== 'string') return null;
    v = v.trim();
    if (v === 'auto') return v;
    var m = /^(-?\d+(?:\.\d+)?)(px|%|vw|vh)$/.exec(v);
    if (!m) return null;
    return Math.max(-5000, Math.min(5000, +m[1])) + m[2];
  }

  function safeBorde(b) {
    if (typeof b !== 'string') return null;
    var m = /^(\d{1,2})px (solid|dashed|dotted) (.+)$/.exec(b.trim());
    if (!m) return null;
    var col = safeColor(m[3], null);
    return col ? m[1] + 'px ' + m[2] + ' ' + col : null;
  }

  function safeSombra(s) {
    if (typeof s !== 'string') return null;
    var m = /^(-?\d{1,3})px (-?\d{1,3})px (\d{1,3})px (.+)$/.exec(s.trim());
    if (!m) return null;
    var col = safeColor(m[4], null);
    return col ? m[1] + 'px ' + m[2] + 'px ' + m[3] + 'px ' + col : null;
  }

  function safeFuente(f) {
    return typeof f === 'string' && /^[\w\s-]{1,40}$/.test(f.trim()) ? f.trim() : null;
  }

  /* origen de imagen: https, ruta relativa o data:image (nunca javascript:) */
  function safeSrc(s) {
    if (typeof s !== 'string') return null;
    s = s.trim();
    if (/^https:\/\/[^\s"'<>\\]+$/i.test(s)) return s;
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif);base64,[a-z0-9+\/=]+$/i.test(s)) return s;
    if (/^(?![a-z][a-z0-9+.-]*:)(?!\/\/)[\w@%+~.\/-]+$/i.test(s)) return s;
    return null;
  }


  /* ---------- tablas desde CSV (Google Sheets publicado, etc.) ---------- */
  function sinTildes(s) { s = String(s == null ? '' : s); return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s; }
  function normKey(s) { return sinTildes(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); }
  /* "Lote 5-f", "lote 5 - F", "5-f" → "5-f" */
  function normLote(s) { return sinTildes(s).toLowerCase().replace(/^\s*(lote|parcela)\s*/, '').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim(); }
  function normEstado(s) {
    var k = normKey(s);
    if (k.indexOf('dispon') === 0) return 'disponible';
    if (k.indexOf('reserv') === 0) return 'reservado';
    if (k.indexOf('vend') === 0) return 'vendido';
    return k || 'sin_estado';
  }

  /* CSV con comillas, saltos de línea dentro de celdas y separador , ; o tabulación */
  function parseCSV(text) {
    text = String(text || '').replace(/^﻿/, '');
    var first = text.split(/\r?\n/, 1)[0] || '', sep = ',', best = -1;
    [',', ';', '\t'].forEach(function (c) { var n = first.split(c).length; if (n > best) { best = n; sep = c; } });
    var rows = [], row = [], cell = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function construirTabla(filasCrudas, decl) {
    decl = decl || {};
    var head = (filasCrudas[0] || []).map(normKey), idx = [];
    head.forEach(function (h, i) { if (h) idx.push(i); });
    var filas = [];
    for (var r = 1; r < filasCrudas.length; r++) {
      var src = filasCrudas[r], o = {}, vacia = true;
      idx.forEach(function (i) { var v = String(src[i] == null ? '' : src[i]).trim(); o[head[i]] = v; if (v) vacia = false; });
      if (!vacia) filas.push(o);
    }
    var clave = normKey(decl.clave || '') || (head.indexOf('lote') >= 0 ? 'lote' : head[0] || ''), campo = normKey(decl.campoEstado || 'estado');
    var por = {}, conteo = { disponible: 0, reservado: 0, vendido: 0 };
    filas.forEach(function (f) {
      var k = normLote(f[clave]); if (k && !PELIGRO[k] && !Object.prototype.hasOwnProperty.call(por, k)) por[k] = f;
      var e = normEstado(f[campo]); conteo[e] = (conteo[e] || 0) + 1;
    });
    return { filas: filas, por: por, conteo: conteo, total: filas.length, columnas: head.filter(Boolean) };
  }

  function safeHttps(u) {
    return typeof u === 'string' && /^https:\/\/[^\s"'<>\\]+$/i.test(u.trim()) ? u.trim() : null;
  }
  function safeEmail(e) { return typeof e === 'string' && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e.trim()) ? e.trim() : null; }
  function safePhone(t) { t = String(t == null ? '' : t).replace(/[^\d]/g, ''); return t.length >= 8 && t.length <= 15 ? t : null; }

  /* ---------- herencia escritorio → móvil ---------- */
  function merge(a, b) {
    var o = {}, k;
    for (k in (a || {})) if (k !== 'mobile') o[k] = a[k];
    for (k in (b || {})) o[k] = b[k];
    return o;
  }

  /* layout: móvil parte de escritorio y solo sobrescribe lo que cambia */
  function resolveLayout(node, device) {
    var L = isObj(node.layout) ? node.layout : {};
    var d = isObj(L.desktop) ? L.desktop : {};
    return device === 'mobile' ? merge(d, isObj(L.mobile) ? L.mobile : {}) : merge(d, {});
  }

  /* estilo: base + (estilo.mobile en móvil) */
  function resolveStyle(node, device) {
    var S = isObj(node.estilo) ? node.estilo : {};
    return device === 'mobile' ? merge(S, isObj(S.mobile) ? S.mobile : {}) : merge(S, {});
  }

  /* qué propiedades están sobrescritas en móvil (el editor las marca con un punto) */
  function overrides(node) {
    var L = isObj(node.layout) && isObj(node.layout.mobile) ? Object.keys(node.layout.mobile) : [];
    var S = isObj(node.estilo) && isObj(node.estilo.mobile) ? Object.keys(node.estilo.mobile) : [];
    return { layout: L, estilo: S };
  }

  /* ---------- variables y expresiones (sin eval) ---------- */
  function lookup(vars, name) {
    var p = name.split('.'), v = vars;
    for (var i = 0; i < p.length; i++) {
      if (v === null || typeof v !== 'object' || !Object.prototype.hasOwnProperty.call(v, p[i])) return undefined;
      v = v[p[i]];
    }
    return v;
  }

  function interpolate(str, vars) {
    return String(str == null ? '' : str).replace(/\{\{\s*([a-zA-Z][\w.]*)\s*\}\}/g, function (_, n) {
      var v = lookup(vars, n);
      return v === undefined || v === null ? '' : String(v);
    });
  }

  function evalExpr(expr, vars) {
    if (expr === undefined || expr === null || expr === '') return true;
    if (typeof expr === 'boolean') return expr;
    var s = String(expr).trim(), m = /^\{\{\s*(.+?)\s*\}\}$/.exec(s);
    if (!m) return !!s && s !== 'false' && s !== '0';
    s = m[1];
    var c = /^([a-zA-Z][\w.]*)\s*(==|!=)\s*(?:'([^']*)'|(-?\d+(?:\.\d+)?)|(true|false))$/.exec(s);
    if (c) {
      var a = lookup(vars, c[1]), b = c[3] !== undefined ? c[3] : c[4] !== undefined ? +c[4] : c[5] === 'true';
      var eq = typeof b === 'number' ? +a === b : a === b;
      return c[2] === '==' ? eq : !eq;
    }
    var n = /^(!?)([a-zA-Z][\w.]*)$/.exec(s);
    if (n) { var t = !!lookup(vars, n[2]); return n[1] ? !t : t; }
    return false;
  }

  /* ---------- validación del archivo .skin.json ---------- */
  function validate(skin) {
    var errs = [], ids = {};
    if (!isObj(skin)) return ['El skin debe ser un objeto'];
    if (!isObj(skin.skin) || !skin.skin.id) errs.push('Falta skin.id');
    if (skin.skin && skin.skin.version !== undefined && skin.skin.version > VERSION)
      errs.push('Versión de skin ' + skin.skin.version + ' más nueva que el motor (' + VERSION + ')');
    if (!Array.isArray(skin.arbol)) { errs.push('Falta arbol (lista de componentes)'); return errs; }
    if (skin.interfazVisor !== undefined && ['mantener', 'ocultar', 'ocultarTodo'].indexOf(skin.interfazVisor) < 0) errs.push('interfazVisor debe ser "mantener", "ocultar" u "ocultarTodo"');
    if (isObj(skin.variables)) Object.keys(skin.variables).forEach(function (k) {
      var vd = skin.variables[k];
      if (!DECL_RE.test(k)) errs.push('Nombre de variable inválido: ' + k);
      else if (RESERVADAS.indexOf(k) >= 0) errs.push('Nombre de variable reservado: ' + k);
      else if (isObj(vd) && vd.tipo === 'tabla') {
        var fu = typeof vd.fuente === 'string' && vd.fuente.indexOf('csv:') === 0 ? safeHttps(vd.fuente.slice(4)) : null;
        if (!fu && !Array.isArray(vd.filas)) errs.push('Variable ' + k + ': la tabla necesita fuente "csv:https://…" o filas');
        if (vd.refresco !== undefined && !(+vd.refresco >= 15 && +vd.refresco <= 3600)) errs.push('Variable ' + k + ': refresco debe estar entre 15 y 3600 segundos');
        if (vd.aplicarA !== undefined && vd.aplicarA !== 'lotes') errs.push('Variable ' + k + ': aplicarA desconocido "' + vd.aplicarA + '"');
      }
    });
    function checkAcciones(list, p, depth) {
      if (!Array.isArray(list)) { errs.push(p + ': las acciones deben ser una lista'); return; }
      if (depth > 4) { errs.push(p + ': acciones anidadas en exceso'); return; }
      list.forEach(function (a, i) {
        var q = p + '/acción#' + i;
        if (!isObj(a)) { errs.push(q + ': debe ser objeto'); return; }
        if (ACC_PROPIAS.indexOf(a.accion) < 0 && ACC_VISOR.indexOf(a.accion) < 0) { errs.push(q + ': acción desconocida "' + a.accion + '"'); return; }
        if (a.accion === 'si') { checkAcciones(a.entonces || [], q + '/entonces', depth + 1); if (a.sino !== undefined) checkAcciones(a.sino, q + '/sino', depth + 1); }
        if ((a.accion === 'alternarVariable' || a.accion === 'fijarVariable') && !VAR_RE.test(a.variable || '')) errs.push(q + ': variable inválida');
        if (a.accion === 'comandoVisor' && COMANDOS.indexOf(a.comando) < 0) errs.push(q + ': comando de visor desconocido "' + a.comando + '"');
        if (a.accion === 'controlVideo' && a.modo !== undefined && MODOS_VIDEO.indexOf(a.modo) < 0) errs.push(q + ': modo de video desconocido "' + a.modo + '"');
        if (a.accion === 'reproducirAudio' && !safeSrc(a.audio)) errs.push(q + ': reproducirAudio necesita audio (https o ruta del tour)');
        if (a.accion === 'menuTour' && !(typeof a.etiqueta === 'string' && a.etiqueta) && !(a.item >= 0)) errs.push(q + ': menuTour necesita etiqueta (texto del botón del menú del tour) o item');
      });
    }
    function checkEventos(ev, validos, p) {
      if (ev === undefined) return;
      if (!isObj(ev)) { errs.push(p + ': eventos debe ser objeto'); return; }
      Object.keys(ev).forEach(function (k) {
        if (validos.indexOf(k) < 0) { errs.push(p + ': evento desconocido "' + k + '"'); return; }
        if (k === 'alInactividad') { if (!isObj(ev[k]) || !(+ev[k].segundos > 0)) errs.push(p + ': alInactividad necesita segundos'); else checkAcciones(ev[k].acciones || [], p + '/' + k, 1); }
        else checkAcciones(ev[k], p + '/' + k, 1);
      });
    }
    checkEventos(skin.eventos, EVENTOS_GLOBALES, '');
    (function walk(list, path) {
      list.forEach(function (n, i) {
        var p = path + '/' + (isObj(n) && n.id ? n.id : '#' + i);
        if (!isObj(n)) { errs.push(p + ': el componente debe ser un objeto'); return; }
        if (!ID_RE.test(n.id || '')) errs.push(p + ': id inválido');
        else if (ids[n.id]) errs.push(p + ': id repetido');
        else ids[n.id] = 1;
        if (TIPOS.indexOf(n.tipo) < 0) errs.push(p + ': tipo no soportado "' + n.tipo + '"');
        var L = isObj(n.layout) ? n.layout : {};
        ['desktop', 'mobile'].forEach(function (d) {
          var l = L[d]; if (l === undefined) return;
          if (!isObj(l)) { errs.push(p + ': layout.' + d + ' debe ser objeto'); return; }
          if (l.ancla !== undefined && ANCLAS.indexOf(l.ancla) < 0) errs.push(p + ': ancla inválida "' + l.ancla + '"');
          if (l.modo !== undefined && MODOS.indexOf(l.modo) < 0) errs.push(p + ': modo inválido "' + l.modo + '"');
        });
        if (n.tipo === 'leyenda') {
          var tv = isObj(skin.variables) && skin.variables[n.tabla];
          if (!tv || tv.tipo !== 'tabla') errs.push(p + ': la leyenda necesita tabla = nombre de una variable de tipo tabla');
          if (n.estados !== undefined && (!Array.isArray(n.estados) || n.estados.some(function (e) { return !isObj(e) || !/^[a-z][a-z0-9_]*$/.test(e.clave || ''); })))
            errs.push(p + ': estados debe ser lista de {clave, etiqueta, color}');
        }
        if (LISTAS.indexOf(n.tipo) >= 0 && n.origen !== undefined && n.origen !== 'escenas' && n.origen !== 'menuTour') errs.push(p + ': origen de la lista debe ser "escenas" o "menuTour"');
        if (n.tipo === 'icono' && n.nombre_icono !== undefined && !ICONOS[n.nombre_icono])
          errs.push(p + ': ícono desconocido "' + n.nombre_icono + '"');
        checkEventos(n.eventos, EVENTOS_NODO, p);
        if (n.hijos !== undefined) {
          if (!Array.isArray(n.hijos)) errs.push(p + ': hijos debe ser lista');
          else if (CON_HIJOS.indexOf(n.tipo) < 0 && n.hijos.length) errs.push(p + ': solo contenedor y ventana admiten hijos');
          else walk(n.hijos, p);
        }
      });
    })(skin.arbol, '');
    return errs;
  }

  /* ---------- layout / estilo → declaraciones CSS seguras ---------- */
  function layoutToCss(l, parentModo) {
    var r = [], len;
    var enFlujo = parentModo === 'fila' || parentModo === 'columna' || parentModo === 'grilla';
    r.push('box-sizing:border-box', 'margin:0');
    if (l.ancho !== undefined && (len = safeLen(l.ancho))) r.push('width:' + len);
    if (l.alto !== undefined && (len = safeLen(l.alto))) r.push('height:' + len);
    if (!enFlujo) {
      r.push('position:absolute');
      var a = ANCLAS.indexOf(l.ancla) >= 0 ? l.ancla : 'izq-arriba';
      var x = safeLen(l.x == null ? 0 : l.x) || '0px', y = safeLen(l.y == null ? 0 : l.y) || '0px';
      var h = a.indexOf('izq') === 0 ? 'izq' : a.indexOf('der') === 0 ? 'der' : 'centro';
      var v = /arriba$/.test(a) ? 'arriba' : /abajo$/.test(a) ? 'abajo' : 'centro';
      if (a === 'estirar') { r.push('left:' + x, 'top:' + y, 'right:' + x, 'bottom:' + y); }
      else {
        var tx = '0', ty = '0';
        if (h === 'izq') r.push('left:' + x);
        else if (h === 'der') r.push('right:' + x);
        else { r.push('left:calc(50% + ' + x + ')'); tx = '-50%'; }
        if (v === 'arriba') r.push('top:' + y);
        else if (v === 'abajo') r.push('bottom:' + y);
        else { r.push('top:calc(50% + ' + y + ')'); ty = '-50%'; }
        if (tx !== '0' || ty !== '0') r.push('transform:translate(' + tx + ',' + ty + ')');
      }
    }
    var z = clamp(l.z, 0, 999); if (z !== null) r.push('z-index:' + z);
    return r;
  }

  function containerCss(l) {
    var r = [], modo = MODOS.indexOf(l.modo) >= 0 ? l.modo : 'libre', e = clamp(l.espacio, 0, 100), p = clamp(l.relleno, 0, 200);
    if (modo === 'fila' || modo === 'columna') {
      r.push('display:flex', 'flex-direction:' + (modo === 'fila' ? 'row' : 'column'));
      if (l.envolver) r.push('flex-wrap:wrap');
      r.push('align-items:' + (ALINEAR[l.alinear] || 'flex-start'));
      if (DISTRIBUIR[l.distribuir]) r.push('justify-content:' + DISTRIBUIR[l.distribuir]);
    } else if (modo === 'grilla') {
      var c = clamp(l.columnas, 1, 12) || 2;
      r.push('display:grid', 'grid-template-columns:repeat(' + c + ',minmax(0,1fr))');
    }
    if (e !== null) r.push('gap:' + e + 'px');
    if (p !== null) r.push('padding:' + p + 'px');
    if (l.scroll === true) r.push('overflow:auto');
    return r;
  }

  function styleToCss(s, tipo) {
    var r = [], v;
    if (s.fondo !== undefined && (v = safeColor(s.fondo, null))) r.push('background:' + v);
    if (s.color !== undefined && (v = safeColor(s.color, null))) r.push('color:' + v);
    if (s.borde !== undefined && (v = safeBorde(s.borde))) r.push('border:' + v);
    if ((v = clamp(s.radio, 0, 999)) !== null) r.push('border-radius:' + v + 'px');
    if ((v = clamp(s.opacidad, 0, 1)) !== null) r.push('opacity:' + v);
    if (s.sombra !== undefined && (v = safeSombra(s.sombra))) r.push('box-shadow:' + v);
    if ((v = clamp(s.desenfoque, 0, 40)) !== null && v > 0)
      r.push('backdrop-filter:blur(' + v + 'px)', '-webkit-backdrop-filter:blur(' + v + 'px)');
    if (s.fuente !== undefined && (v = safeFuente(s.fuente))) r.push('font-family:"' + v + '",system-ui,sans-serif');
    if ((v = clamp(s.tamano, 8, 120)) !== null) r.push('font-size:' + v + 'px');
    if ((v = clamp(s.peso, 100, 900)) !== null) r.push('font-weight:' + Math.round(v / 100) * 100);
    if (/^(left|center|right)$/.test(s.alineacion)) r.push('text-align:' + s.alineacion);
    if (s.cursiva === true) r.push('font-style:italic');
    if (s.mayusculas === true) r.push('text-transform:uppercase');
    if ((v = clamp(s.interlineado, 0.8, 3)) !== null) r.push('line-height:' + v);
    if (s.bordeAbajo !== undefined && (v = safeBorde(s.bordeAbajo))) r.push('border-bottom:' + v);
    if (tipo === 'imagen' && /^(cover|contain)$/.test(s.ajuste)) r.push('object-fit:' + s.ajuste);
    return r;
  }

  function themeCss(t) {
    t = isObj(t) ? t : {};
    var r = [], v;
    r.push('--primario:' + safeColor(t.colorPrimario, '#0a84ff'));
    r.push('--fondo:' + safeColor(t.fondo, '#0b0f14'));
    r.push('--texto:' + safeColor(t.texto, '#ffffff'));
    r.push('--radio:' + (clamp(t.radio, 0, 999) == null ? 12 : clamp(t.radio, 0, 999)) + 'px');
    r.push('--desenfoque:' + (clamp(t.desenfoque, 0, 40) == null ? 0 : clamp(t.desenfoque, 0, 40)) + 'px');
    if ((v = safeFuente(t.fuente))) r.push('--fuente:"' + v + '",system-ui,sans-serif');
    return r;
  }

  /* ---------- render ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';

  function crearIcono(nombre, color) {
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', ICONOS[nombre] || ICONOS.info);
    svg.appendChild(p);
    return svg;
  }

  function mobileDefault() {
    return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width:760px)').matches;
  }

  /* render(skin, host, opts) → instancia
   * opts.device: 'desktop' | 'mobile' | 'auto' (por defecto auto, mismo corte de 760 px del visor)
   * opts.onAction(accion, nodo): acciones que resuelve el visor (irAEscena, reproducirAudio, pausarAudio, controlVideo, eventoGA4)
   * opts.onVariable(nombre, valor): aviso cuando cambia una variable
   * opts.onTabla(nombre, tabla, declaración): aviso cuando una tabla (CSV) se carga o se actualiza
   * opts.fetch: reemplazo de fetch (pruebas)
   * Instancia: set/get, setDevice, escena(info), setActive, find, porEtiqueta, destroy */
  function render(skin, host, opts) {
    opts = opts || {};
    var errs = validate(skin);
    if (errs.length) { var e = new Error('Skin inválido:\n' + errs.join('\n')); e.errores = errs; throw e; }

    var listas = [], escenasLista = [], menuLista = [], vars = {}, subs = [], byId = {}, device = 'desktop', forzado = {}, previo = {}, limpiar = [];
    var presupuesto = 0, profEv = 0, vivo = true;
    var rootEl = document.createElement('div');
    rootEl.className = 'se-root';
    rootEl.setAttribute('data-skin', String(skin.skin.id).replace(/[^\w-]/g, ''));
    rootEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
    var styleEl = document.createElement('style');
    var uid = 'se' + Math.random().toString(36).slice(2, 7);
    rootEl.id = uid;

    var tablas = {};
    if (isObj(skin.variables)) Object.keys(skin.variables).forEach(function (k) {
      var d = skin.variables[k];
      if (isObj(d) && d.tipo === 'tabla') {
        tablas[k] = d;
        vars[k] = Array.isArray(d.filas) ? construirTabla([Object.keys(d.filas[0] || {})].concat(d.filas.map(function (f) { return Object.keys(d.filas[0] || {}).map(function (c) { return f[c]; }); })), d)
          : { filas: [], por: {}, conteo: { disponible: 0, reservado: 0, vendido: 0 }, total: 0, columnas: [] };
        vars[k].estado = Array.isArray(d.filas) ? 'ok' : 'cargando';
      } else vars[k] = isObj(d) && 'valor' in d ? d.valor : undefined;
    });
    var EV = isObj(skin.eventos) ? skin.eventos : {};

    function sel(id) { return '#' + uid + ' [data-se="' + id + '"]'; }

    /* ---- CSS del dispositivo activo ---- */
    function nodeCss(n, parentModo) {
      var l = resolveLayout(n, device), s = resolveStyle(n, device), out = [];
      if ((n.tipo === 'ventana') && l.ancla === undefined) l = merge(l, { ancla: 'centro' });
      if (n.tipo === 'leyenda' && l.ancla === undefined) l = merge(l, { ancla: 'centro-abajo', y: 16 });
      var defs = [];
      if (n.tipo === 'boton' || n.tipo === 'icono') defs.push('cursor:pointer', 'border:0', 'background:transparent', 'color:inherit', 'font:inherit', 'padding:0');
      if (n.tipo === 'texto' || n.tipo === 'boton') defs.push('white-space:pre-line');
      if (n.tipo === 'leyenda') defs.push('display:flex', 'flex-wrap:wrap', 'gap:8px', 'justify-content:center', 'max-width:96%', 'z-index:20');
      if (n.tipo === 'ventana') defs.push('z-index:50', 'max-width:94%', 'max-height:90%', 'overflow:auto', 'padding:16px', 'background:var(--fondo)', 'border-radius:var(--radio)', 'color:var(--texto)', 'display:flex', 'flex-direction:column', 'gap:8px');
      if (isObj(n.eventos) && Array.isArray(n.eventos.alClic) && n.tipo !== 'boton' && n.tipo !== 'icono') defs.push('cursor:pointer');
      var base = defs.concat(layoutToCss(l, parentModo), styleToCss(s, n.tipo));
      if (n.tipo === 'contenedor' || LISTAS.indexOf(n.tipo) >= 0) base = base.concat(containerCss(l));
      if (LISTAS.indexOf(n.tipo) >= 0) {
        var it = isObj(n.item) ? n.item : {}, il = [], lw, lh;
        if ((lw = safeLen(it.ancho))) il.push('width:' + lw); if ((lh = safeLen(it.alto))) il.push('height:' + lh);
        out.push(sel(n.id) + ' .se-it{display:flex;flex-direction:' + (n.tipo === 'miniaturas' ? 'column' : 'row') + ';align-items:' + (n.tipo === 'miniaturas' ? 'stretch' : 'center') + ';gap:6px;flex:none;cursor:pointer;border:0;padding:' + (n.tipo === 'miniaturas' ? '0' : '8px 10px') + ';background:transparent;color:inherit;font:inherit;text-align:left;overflow:hidden;' + il.concat(styleToCss(it, 'boton')).join(';') + '}');
        out.push(sel(n.id) + (n.tipo === 'miniaturas' ? ' .se-it img{display:block;width:100%;min-height:0;flex:1;object-fit:cover;border-radius:inherit}' : ' .se-it img{display:block;width:3.2em;height:100%;max-height:2.6em;flex:none;object-fit:cover;border-radius:4px}'));
        out.push(sel(n.id) + ' .se-it span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}');
        if (isObj(n.itemHover)) out.push(sel(n.id) + ' .se-it:hover{' + styleToCss(n.itemHover, 'boton').join(';') + '}');
        if (isObj(n.itemActivo)) out.push(sel(n.id) + ' .se-it[data-activo="1"]{' + styleToCss(n.itemActivo, 'boton').join(';') + '}');
      }
      out.push(sel(n.id) + '{' + base.join(';') + '}');
      var est = isObj(n.estados) ? n.estados : {};
      if (isObj(est.hover)) out.push(sel(n.id) + ':hover{' + styleToCss(est.hover, n.tipo).join(';') + '}');
      if (isObj(est.activo)) out.push(sel(n.id) + '[data-activo="1"]{' + styleToCss(est.activo, n.tipo).join(';') + '}');
      return out.join('');
    }

    function buildCss() {
      var css = ['#' + uid + '{' + themeCss(skin.tema).join(';') + ';font-family:var(--fuente,system-ui,sans-serif);color:var(--texto)}',
        '#' + uid + ' [data-se],#' + uid + ' [data-se-bd]{pointer-events:auto}',
        '#' + uid + ' [data-se-bd]{position:absolute;inset:0;z-index:49;background:rgba(0,0,0,.5)}',
        '#' + uid + ' [data-se][hidden],#' + uid + ' [data-se-bd][hidden]{display:none!important}',
        '#' + uid + ' [data-tipo="leyenda"] button{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;border:0;background:rgba(10,15,20,.65);color:#fff;font:inherit;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
        '#' + uid + ' [data-tipo="leyenda"] button[hidden]{display:none}',
        '#' + uid + ' [data-tipo="leyenda"] button[data-off]{opacity:.45;text-decoration:line-through}',
        '#' + uid + ' [data-tipo="leyenda"] i{width:12px;height:12px;border-radius:50%;display:inline-block}',
        '#' + uid + ' [data-se] .se-tit{margin:0;font-size:1.15em;font-weight:700;padding-right:36px}',
        '#' + uid + ' [data-se] .se-x{position:absolute;top:8px;right:8px;width:28px;height:28px;cursor:pointer;border:0;background:transparent;color:inherit;padding:0}'];
      (function walk(list, parentModo) {
        list.forEach(function (n) {
          css.push(nodeCss(n, parentModo));
          if (n.hijos) {
            var l = resolveLayout(n, device);
            /* la ventana ordena a sus hijos en columna (es display:flex), así que van en flujo */
            walk(n.hijos, n.tipo === 'contenedor' ? (MODOS.indexOf(l.modo) >= 0 ? l.modo : 'libre') : n.tipo === 'ventana' ? 'columna' : 'libre');
          }
        });
      })(skin.arbol, 'libre');
      styleEl.textContent = css.join('\n');
    }

    /* ---- visibilidad: lo forzado por acciones manda; si no, la expresión "visible" ---- */
    function estaVisible(n) { return forzado[n.id] !== undefined ? forzado[n.id] : evalExpr(n.visible, vars); }

    function refrescar() {
      subs.forEach(function (f) { f(); });
      Object.keys(byId).forEach(function (id) {
        var b = byId[id], v = estaVisible(b.nodo);
        b.el.hidden = !v;
        if (b.bd) b.bd.hidden = !v;
        if (previo[id] !== undefined && previo[id] !== v) fireNodo(b.nodo, v ? 'alMostrar' : 'alOcultar');
        previo[id] = v;
      });
    }

    /* ---- acciones ---- */
    function objetivos(a) {
      if (a.componente && byId[a.componente]) return [a.componente];
      if (a.etiqueta) return Object.keys(byId).filter(function (k) { return (byId[k].nodo.etiquetas || []).indexOf(a.etiqueta) >= 0; });
      return [];
    }
    function interp(a, k) { return interpolate(a[k], vars); }

    function fijar(name, val) {
      var p = name.split('.'), o = vars, i;
      for (i = 0; i < p.length; i++) if (PELIGRO[p[i]]) return false;
      for (i = 0; i < p.length - 1; i++) { if (!isObj(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
      o[p[p.length - 1]] = val;
      return true;
    }

    function ejecutarUna(a, prof, fin) {
      if (!vivo) return;
      if (++presupuesto > 500) return;
      var ac = a.accion, t, u;
      switch (ac) {
        case 'alternarVariable': inst.set(a.variable, !lookup(vars, a.variable)); break;
        case 'fijarVariable': inst.set(a.variable, typeof a.valor === 'string' ? interp(a, 'valor') : a.valor); break;
        case 'mostrar': case 'abrirVentana': objetivos(a).forEach(function (k) { forzado[k] = true; }); refrescar(); break;
        case 'ocultar': case 'cerrarVentana': objetivos(a).forEach(function (k) { forzado[k] = false; }); refrescar(); break;
        case 'alternar': objetivos(a).forEach(function (k) { forzado[k] = !estaVisible(byId[k].nodo); }); refrescar(); break;
        case 'abrirURL': u = safeHttps(interp(a, 'url')); if (u) abrir(u); break;
        case 'abrirWhatsApp':
          t = safePhone(interp(a, 'numero'));
          if (t) abrir('https://wa.me/' + t + (a.mensaje ? '?text=' + encodeURIComponent(interp(a, 'mensaje')) : ''));
          break;
        case 'abrirCorreo':
          t = safeEmail(interp(a, 'direccion'));
          if (t) abrir('mailto:' + t + '?subject=' + encodeURIComponent(interp(a, 'asunto')) + '&body=' + encodeURIComponent(interp(a, 'mensaje')));
          break;
        case 'pantallaCompleta':
          try {
            if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
          } catch (x) { /* el navegador puede negarlo */ }
          break;
        case 'si':
          if (prof < 4) { ejecutarLista(evalExpr(a.condicion, vars) ? a.entonces || [] : a.sino || [], prof + 1, fin); return; }
          break;
        default:
          if (ACC_VISOR.indexOf(ac) >= 0 && opts.onAction) {
            var c = {}; Object.keys(a).forEach(function (k) { c[k] = typeof a[k] === 'string' ? interpolate(a[k], vars) : a[k]; });
            try { opts.onAction(c, a); } catch (x) { if (typeof console !== 'undefined') console.error(x); }
          }
      }
      if (fin) fin();
    }

    function abrir(url) {
      if (url.indexOf('mailto:') === 0) { var l = document.createElement('a'); l.href = url; l.rel = 'noopener'; l.click(); return; }
      try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (x) { /* bloqueado */ }
    }

    function ejecutarLista(lista, prof, fin) {
      var i = 0;
      (function sig() {
        if (!vivo) return;
        while (i < lista.length) {
          var a = lista[i++];
          if (!isObj(a)) continue;
          if (a.cuando !== undefined && !evalExpr(a.cuando, vars)) continue;
          if (a.accion === 'esperar') { var ms = clamp(a.ms, 0, 10000) || 0; var h = setTimeout(sig, ms); limpiar.push(function () { clearTimeout(h); }); return; }
          if (a.accion === 'si') { ejecutarUna(a, prof, sig); return; }
          ejecutarUna(a, prof);
        }
        if (fin) fin();
      })();
    }

    function lanzar(lista) { presupuesto = 0; ejecutarLista(lista, 0); }
    function fireNodo(n, ev) { var l = isObj(n.eventos) ? n.eventos[ev] : null; if (Array.isArray(l)) lanzar(l); }
    function fireGlobal(ev) { if (Array.isArray(EV[ev])) lanzar(EV[ev]); }

    /* ---- tablas en vivo (CSV publicado): primero la copia guardada, luego la red, y se repite cada "refresco" segundos ---- */
    function claveCache(name) { return 'geomav_se_' + String(skin.skin.id).replace(/[^\w-]/g, '') + '_' + name; }
    function aplicarTabla(name, decl, texto, estado) {
      var t = construirTabla(parseCSV(texto), decl);
      t.estado = estado;
      try { t.actualizado = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }); } catch (x) { t.actualizado = ''; }
      inst.set(name, t);
      if (opts.onTabla) { try { opts.onTabla(name, t, decl); } catch (x) { if (typeof console !== 'undefined') console.error(x); } }
    }
    function cargarTabla(name, decl) {
      var url = safeHttps(String(decl.fuente || '').slice(4));
      var f = opts.fetch || (typeof fetch === 'function' ? fetch.bind(typeof window !== 'undefined' ? window : undefined) : null);
      if (!url || !f) return;
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
      limpiar.push(function () { clearTimeout(to); if (ctl) ctl.abort(); });
      f(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (txt) {
          clearTimeout(to);
          if (!vivo) return;
          if (txt.length > 1000000) throw new Error('tabla demasiado grande');
          aplicarTabla(name, decl, txt, 'ok');
          try { localStorage.setItem(claveCache(name), txt); } catch (x) { /* sin almacenamiento */ }
        })
        .catch(function () {
          clearTimeout(to);
          if (!vivo) return;
          var t = vars[name];
          if (t && t.estado !== 'cache') { t.estado = t.total ? 'cache' : 'error'; refrescar(); }
        });
    }
    function iniciarTablas() {
      Object.keys(tablas).forEach(function (name) {
        var d = tablas[name];
        if (Array.isArray(d.filas)) { if (opts.onTabla) opts.onTabla(name, vars[name], d); return; }
        try { var c = localStorage.getItem(claveCache(name)); if (c) aplicarTabla(name, d, c, 'cache'); } catch (x) { /* nada */ }
        cargarTabla(name, d);
        var seg = clamp(d.refresco, 15, 3600);
        if (seg) { var iv = setInterval(function () { cargarTabla(name, d); }, seg * 1000); limpiar.push(function () { clearInterval(iv); }); }
      });
    }

    /* ---- construcción de nodos ---- */
    function make(n, padre) {
      var tag = n.tipo === 'boton' || n.tipo === 'icono' ? 'button' : n.tipo === 'imagen' ? 'img' : 'div';
      var el = document.createElement(tag);
      el.setAttribute('data-se', n.id);
      el.setAttribute('data-tipo', n.tipo);
      if (n.nombre) el.setAttribute('aria-label', String(n.nombre).slice(0, 80));
      if (tag === 'button') el.type = 'button';
      if (Array.isArray(n.etiquetas))
        el.setAttribute('data-etiquetas', n.etiquetas.filter(function (t) { return typeof t === 'string' && /^[\w-]+$/.test(t); }).join(' '));

      var textoFn = null, bd = null;
      if (n.tipo === 'texto' || n.tipo === 'boton') {
        var plantilla = String(n.contenido == null ? (n.texto == null ? '' : n.texto) : n.contenido);
        var span = n.tipo === 'boton' ? document.createElement('span') : el;
        textoFn = function () { span.textContent = interpolate(plantilla, vars); };
        if (n.tipo === 'boton') {
          if (n.icono && ICONOS[n.icono]) {
            var ic = document.createElement('i'); ic.style.cssText = 'display:inline-block;width:1.2em;height:1.2em;margin-right:.4em;vertical-align:middle';
            ic.appendChild(crearIcono(n.icono)); el.appendChild(ic);
          }
          el.appendChild(span);
        }
        textoFn();
      } else if (n.tipo === 'imagen') {
        var org = String(n.origen == null ? '' : n.origen);
        if (/\{\{/.test(org)) subs.push(function () { var s2 = safeSrc(interpolate(org, vars)); if (s2) { if (el.getAttribute('src') !== s2) el.src = s2; el.style.visibility = ''; } else { el.removeAttribute('src'); el.style.visibility = 'hidden'; } });
        else { var src = safeSrc(org); if (src) el.src = src; }
        el.alt = String(n.alt || n.nombre || '').slice(0, 120);
        el.draggable = false;
      } else if (n.tipo === 'icono') {
        el.appendChild(crearIcono(n.nombre_icono || n.icono));
      } else if (n.tipo === 'leyenda') {
        var estados = Array.isArray(n.estados) && n.estados.length ? n.estados : ESTADOS_BASE, ocultarVacios = n.ocultarVacios !== false;
        var chips = estados.map(function (e) {
          var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-clave', e.clave); b.setAttribute('aria-pressed', 'true');
          var dot = document.createElement('i'); dot.style.background = safeColor(e.color, '#999'); b.appendChild(dot);
          var tx = document.createElement('span'); b.appendChild(tx);
          b.addEventListener('click', function () { inst.set('filtro.' + e.clave, !lookup(vars, 'filtro.' + e.clave)); });
          el.appendChild(b);
          return { b: b, tx: tx, e: e };
        });
        subs.push(function () {
          var tb = vars[n.tabla] || {}, cn = tb.conteo || {};
          chips.forEach(function (c) {
            var k = +cn[c.e.clave] || 0, off = !!lookup(vars, 'filtro.' + c.e.clave);
            c.tx.textContent = k + ' ' + String(c.e.etiqueta == null ? c.e.clave : c.e.etiqueta).slice(0, 30);
            c.b.hidden = ocultarVacios && k === 0; c.b.setAttribute('aria-pressed', String(!off));
            if (off) c.b.setAttribute('data-off', '1'); else c.b.removeAttribute('data-off');
          });
        });
      } else if (LISTAS.indexOf(n.tipo) >= 0) {
        el.setAttribute('role', 'list');
        listas.push({ n: n, el: el });
      } else if (n.tipo === 'ventana') {
        el.setAttribute('role', 'dialog');
        if (n.modal !== false) el.setAttribute('aria-modal', 'true');
        var x = document.createElement('button'); x.type = 'button'; x.className = 'se-x'; x.setAttribute('aria-label', 'Cerrar');
        x.appendChild(crearIcono('cerrar'));
        x.addEventListener('click', function () { forzado[n.id] = false; refrescar(); });
        el.appendChild(x);
        if (n.titulo) { var h3 = document.createElement('h3'); h3.className = 'se-tit'; el.appendChild(h3); var pt = String(n.titulo); subs.push(function () { h3.textContent = interpolate(pt, vars); }); }
        if (n.contenido) { var pp = document.createElement('p'); pp.style.cssText = 'margin:0;white-space:pre-line'; el.appendChild(pp); var pc = String(n.contenido); subs.push(function () { pp.textContent = interpolate(pc, vars); }); }
        if (n.modal !== false) {
          bd = document.createElement('div'); bd.setAttribute('data-se-bd', n.id);
          if (n.cerrarAlFondo !== false) bd.addEventListener('click', function () { forzado[n.id] = false; refrescar(); });
        }
        if (n.abierta !== true) forzado[n.id] = false;
      }

      if (textoFn) subs.push(textoFn);

      var ev = isObj(n.eventos) ? n.eventos : {};
      if (Array.isArray(ev.alClic)) el.addEventListener('click', function () { lanzar(ev.alClic); });
      if (Array.isArray(ev.alPasarMouse)) el.addEventListener('mouseenter', function () { lanzar(ev.alPasarMouse); });
      if (Array.isArray(ev.alSalirMouse)) el.addEventListener('mouseleave', function () { lanzar(ev.alSalirMouse); });

      byId[n.id] = { nodo: n, el: el, bd: bd };
      if (Array.isArray(n.hijos)) n.hijos.forEach(function (h) { el.appendChild(make(h, el)); });
      if (bd) padre.appendChild(bd);
      return el;
    }

    /* ---- listas de escenas (menu / miniaturas) ---- */
    function dibujarLista(L) {
      var n = L.n, el = L.el, etq = typeof n.filtroEtiqueta === 'string' ? n.filtroEtiqueta : '';
      var conTitulo = n.mostrarTitulo !== false, conMini = n.mostrarMiniatura !== undefined ? !!n.mostrarMiniatura : n.tipo === 'miniaturas';
      while (el.firstChild) el.removeChild(el.firstChild);
      /* menú del tour (Planos, Proyecto, Contacto, Videos…): lo arma el editor y se ve igual que el resto del skin */
      if (n.origen === 'menuTour') {
        menuLista.forEach(function (m, i) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'se-it'; b.setAttribute('role', 'listitem'); b.setAttribute('data-item', String(i));
          if (n.mostrarIcono === true && m.icono) { var ic = document.createElement('i'); ic.className = 'se-ic'; ic.textContent = m.icono; b.appendChild(ic); }
          var t = document.createElement('span'); t.textContent = m.titulo; b.appendChild(t);
          b.addEventListener('click', function () { lanzar([{ accion: 'menuTour', item: i, etiqueta: m.titulo }].concat(isObj(n.eventos) && Array.isArray(n.eventos.alElegir) ? n.eventos.alElegir : [])); });
          el.appendChild(b);
        });
        return;
      }
      escenasLista.forEach(function (e) {
        if (etq && e.etiquetas.indexOf(etq) < 0) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'se-it'; b.setAttribute('role', 'listitem');
        b.setAttribute('data-escena', e.id); b.title = e.titulo;
        if (conMini && e.miniatura) { var im = document.createElement('img'); im.src = e.miniatura; im.alt = ''; im.loading = 'lazy'; im.draggable = false; b.appendChild(im); }
        if (conTitulo || !(conMini && e.miniatura)) { var t = document.createElement('span'); t.textContent = e.titulo; b.appendChild(t); }
        b.addEventListener('click', function () {
          var lista = [{ accion: 'irAEscena', escena: e.id }].concat(isObj(n.eventos) && Array.isArray(n.eventos.alElegir) ? n.eventos.alElegir : []);
          lanzar(lista);
        });
        el.appendChild(b);
      });
      marcarListas();
    }
    function marcarListas() {
      var act = vars.escena && vars.escena.id;
      listas.forEach(function (L) {
        Array.prototype.forEach.call(L.el.querySelectorAll('.se-it'), function (b) {
          if (b.getAttribute('data-escena') === act) b.setAttribute('data-activo', '1'); else b.removeAttribute('data-activo');
        });
      });
    }

    var inst = {
      el: rootEl,
      /* el visor entrega la lista de escenas: [{id, titulo, miniatura, etiquetas}] */
      escenas: function (lista) {
        escenasLista = (Array.isArray(lista) ? lista : []).slice(0, 500).filter(isObj).map(function (e) {
          return { id: String(e.id == null ? '' : e.id), titulo: String(e.titulo == null ? (e.id == null ? '' : e.id) : e.titulo).slice(0, 120),
            miniatura: safeSrc(e.miniatura) || '', etiquetas: Array.isArray(e.etiquetas) ? e.etiquetas.map(String) : [] };
        });
        listas.forEach(dibujarLista);
      },
      /* botones del menú del tour: [{titulo, icono}] (el visor ejecuta la acción de cada uno) */
      menuTour: function (lista) {
        menuLista = (Array.isArray(lista) ? lista : []).slice(0, 60).filter(isObj).map(function (m) {
          return { titulo: String(m.titulo == null ? '' : m.titulo).slice(0, 80), icono: String(m.icono == null ? '' : m.icono).slice(0, 4) };
        });
        listas.forEach(dibujarLista);
      },
      /* datos del tour: {{tour.nombre}}, {{tour.subtitulo}}, {{tour.descripcion}}, {{tour.logo}} */
      tour: function (info) {
        info = isObj(info) ? info : {};
        var t = {}; ['nombre', 'subtitulo', 'descripcion', 'logo'].forEach(function (k) { t[k] = info[k] == null ? '' : String(info[k]).slice(0, 400); });
        fijar('tour', t); refrescar();
      },
      vars: vars,
      get device() { return device; },
      set: function (name, val) {
        if (!VAR_RE.test(name) || !fijar(name, val)) return;
        refrescar();
        if (opts.onVariable) opts.onVariable(name, val);
        if (profEv < 3 && Array.isArray(EV.alCambiarVariable)) {
          profEv++; try { fijar('cambio.variable', name); fijar('cambio.valor', val); lanzar(EV.alCambiarVariable); } finally { profEv--; }
        }
      },
      get: function (name) { return lookup(vars, name); },
      setDevice: function (d) {
        d = d === 'mobile' ? 'mobile' : 'desktop';
        if (d === device && styleEl.textContent) return;
        device = d; rootEl.setAttribute('data-device', d); vars.dispositivo = d === 'mobile' ? 'movil' : 'escritorio'; buildCss(); if (styleEl.parentNode) refrescar();
      },
      /* el visor avisa del cambio de escena: actualiza {{escena.*}} y dispara alSalirEscena / alEntrarEscena */
      escena: function (info) {
        info = isObj(info) ? info : {};
        if (vars.escena && vars.escena.id !== undefined) { fireGlobal('alSalirEscena'); }
        fijar('escena', { id: String(info.id == null ? '' : info.id), titulo: String(info.titulo == null ? '' : info.titulo),
          indice: +info.indice || 0, etiquetas: Array.isArray(info.etiquetas) ? info.etiquetas.join(' ') : String(info.etiquetas || '') });
        refrescar();
        marcarListas();
        fireGlobal('alEntrarEscena');
      },
      setActive: function (id, on) { if (byId[id]) { if (on) byId[id].el.setAttribute('data-activo', '1'); else byId[id].el.removeAttribute('data-activo'); } },
      find: function (id) { return byId[id] ? byId[id].el : null; },
      porEtiqueta: function (t) { return Object.keys(byId).filter(function (k) { return (byId[k].nodo.etiquetas || []).indexOf(t) >= 0; }).map(function (k) { return byId[k].el; }); },
      recargar: function (name) { if (tablas[name] && !Array.isArray(tablas[name].filas)) cargarTabla(name, tablas[name]); },
      ejecutar: function (lista) { if (Array.isArray(lista)) lanzar(lista); },
      destroy: function () {
        vivo = false;
        limpiar.forEach(function (f) { try { f(); } catch (x) { /* nada */ } });
        if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
        byId = {}; subs = [];
      }
    };

    skin.arbol.forEach(function (n) { rootEl.appendChild(make(n, rootEl)); });
    rootEl.insertBefore(styleEl, rootEl.firstChild);
    host.appendChild(rootEl);

    /* Escape cierra la ventana abierta que quede más arriba */
    var onKey = function (e) {
      if (e.key !== 'Escape') return;
      var abiertas = Object.keys(byId).filter(function (k) { return byId[k].nodo.tipo === 'ventana' && estaVisible(byId[k].nodo); });
      if (abiertas.length) { forzado[abiertas[abiertas.length - 1]] = false; refrescar(); }
    };
    document.addEventListener('keydown', onKey); limpiar.push(function () { document.removeEventListener('keydown', onKey); });

    /* inactividad: alInactividad {segundos, acciones}; se rearma con cualquier actividad */
    if (isObj(EV.alInactividad) && +EV.alInactividad.segundos > 0) {
      var seg = Math.max(1, Math.min(3600, +EV.alInactividad.segundos)), th = null, disp = false;
      var rearmar = function () { disp = false; clearTimeout(th); th = setTimeout(function () { if (!disp) { disp = true; lanzar(EV.alInactividad.acciones || []); } }, seg * 1000); };
      ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { document.addEventListener(n, rearmar, { passive: true }); });
      limpiar.push(function () { clearTimeout(th); ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { document.removeEventListener(n, rearmar); }); });
      rearmar();
    }

    var modo = opts.device || 'auto';
    if (modo === 'auto') {
      inst.setDevice(mobileDefault() ? 'mobile' : 'desktop');
      if (typeof window !== 'undefined' && window.matchMedia) {
        var mq = window.matchMedia('(max-width:760px)'), fn = function () { inst.setDevice(mq.matches ? 'mobile' : 'desktop'); };
        if (mq.addEventListener) { mq.addEventListener('change', fn); limpiar.push(function () { mq.removeEventListener('change', fn); }); }
      }
    } else inst.setDevice(modo);

    refrescar();
    iniciarTablas();
    fireGlobal('alCargarTour');
    return inst;
  }

  return {
    VERSION: VERSION, TIPOS: TIPOS, ANCLAS: ANCLAS, ICONOS: Object.keys(ICONOS),
    validate: validate, render: render,
    resolveLayout: resolveLayout, resolveStyle: resolveStyle, overrides: overrides,
    interpolate: interpolate, evalExpr: evalExpr,
    safeColor: safeColor, safeLen: safeLen, safeSrc: safeSrc, safeHttps: safeHttps, safePhone: safePhone, safeEmail: safeEmail,
    parseCSV: parseCSV, construirTabla: construirTabla, normKey: normKey, normLote: normLote, normEstado: normEstado,
    ACCIONES: ACC_PROPIAS.concat(ACC_VISOR), EVENTOS: EVENTOS_NODO.concat(EVENTOS_GLOBALES), EVENTOS_NODO: EVENTOS_NODO, EVENTOS_GLOBALES: EVENTOS_GLOBALES,
    COMANDOS: COMANDOS, MODOS_VIDEO: MODOS_VIDEO, LISTAS: LISTAS,
    layoutToCss: layoutToCss, styleToCss: styleToCss
  };
});
