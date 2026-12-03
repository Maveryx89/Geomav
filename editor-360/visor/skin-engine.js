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
  var TIPOS = ['contenedor', 'texto', 'imagen', 'boton', 'icono'];
  var ANCLAS = ['izq-arriba', 'centro-arriba', 'der-arriba', 'izq-centro', 'centro', 'der-centro',
    'izq-abajo', 'centro-abajo', 'der-abajo', 'estirar'];
  var MODOS = ['libre', 'fila', 'columna', 'grilla'];
  var ALINEAR = { inicio: 'flex-start', centro: 'center', fin: 'flex-end', estirar: 'stretch' };
  var ID_RE = /^[a-zA-Z][\w-]*$/;
  var VAR_RE = /^[a-zA-Z][\w.]*$/;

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
    if (isObj(skin.variables)) Object.keys(skin.variables).forEach(function (k) {
      if (!VAR_RE.test(k)) errs.push('Nombre de variable inválido: ' + k);
    });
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
        if (n.tipo === 'icono' && n.nombre_icono !== undefined && !ICONOS[n.nombre_icono])
          errs.push(p + ': ícono desconocido "' + n.nombre_icono + '"');
        if (n.hijos !== undefined) {
          if (!Array.isArray(n.hijos)) errs.push(p + ': hijos debe ser lista');
          else if (n.tipo !== 'contenedor' && n.hijos.length) errs.push(p + ': solo contenedor admite hijos');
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
   * opts.onAction(accion, nodo): para acciones que el visor resuelve (irAEscena, abrirURL…; fases 2+) */
  function render(skin, host, opts) {
    opts = opts || {};
    var errs = validate(skin);
    if (errs.length) { var e = new Error('Skin inválido:\n' + errs.join('\n')); e.errores = errs; throw e; }

    var vars = {}, subs = [], byId = {}, device = 'desktop';
    var rootEl = document.createElement('div');
    rootEl.className = 'se-root';
    rootEl.setAttribute('data-skin', String(skin.skin.id).replace(/[^\w-]/g, ''));
    rootEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
    var styleEl = document.createElement('style');
    var uid = 'se' + Math.random().toString(36).slice(2, 7);
    rootEl.id = uid;

    if (isObj(skin.variables)) Object.keys(skin.variables).forEach(function (k) {
      var d = skin.variables[k]; vars[k] = isObj(d) && 'valor' in d ? d.valor : undefined;
    });

    function sel(id) { return '#' + uid + ' [data-se="' + id + '"]'; }

    function nodeCss(n, parentModo) {
      var l = resolveLayout(n, device), s = resolveStyle(n, device), out = [];
      var defs = [];
      if (n.tipo === 'boton' || n.tipo === 'icono') defs.push('cursor:pointer', 'border:0', 'background:transparent', 'color:inherit', 'font:inherit', 'padding:0');
      if (n.tipo === 'texto' || n.tipo === 'boton') defs.push('white-space:pre-line');
      var base = defs.concat(layoutToCss(l, parentModo), styleToCss(s, n.tipo));
      if (n.tipo === 'contenedor') base = base.concat(containerCss(l));
      out.push(sel(n.id) + '{' + base.join(';') + '}');
      var est = isObj(n.estados) ? n.estados : {};
      if (isObj(est.hover)) out.push(sel(n.id) + ':hover{' + styleToCss(est.hover, n.tipo).join(';') + '}');
      if (isObj(est.activo)) out.push(sel(n.id) + '[data-activo="1"]{' + styleToCss(est.activo, n.tipo).join(';') + '}');
      return out.join('');
    }

    function buildCss() {
      var css = ['#' + uid + '{' + themeCss(skin.tema).join(';') + ';font-family:var(--fuente,system-ui,sans-serif);color:var(--texto)}',
        '#' + uid + ' [data-se]{pointer-events:auto}',
        '#' + uid + ' [data-se][hidden]{display:none!important}'];
      (function walk(list, parentModo) {
        list.forEach(function (n) {
          css.push(nodeCss(n, parentModo));
          if (n.hijos) walk(n.hijos, n.tipo === 'contenedor' ? (MODOS.indexOf(resolveLayout(n, device).modo) >= 0 ? resolveLayout(n, device).modo : 'libre') : 'libre');
        });
      })(skin.arbol, 'libre');
      styleEl.textContent = css.join('\n');
    }

    function runAction(a, n) {
      if (!isObj(a)) return;
      if (a.accion === 'alternarVariable' && VAR_RE.test(a.variable || '')) inst.set(a.variable, !vars[a.variable]);
      else if (a.accion === 'fijarVariable' && VAR_RE.test(a.variable || '')) inst.set(a.variable, a.valor);
      else if (opts.onAction) opts.onAction(a, n);
    }

    function make(n) {
      var tag = n.tipo === 'boton' ? 'button' : n.tipo === 'icono' ? 'button' : n.tipo === 'imagen' ? 'img' : 'div';
      var el = document.createElement(tag);
      el.setAttribute('data-se', n.id);
      el.setAttribute('data-tipo', n.tipo);
      if (n.nombre) el.setAttribute('aria-label', String(n.nombre).slice(0, 80));
      if (tag === 'button') el.type = 'button';
      if (n.etiquetas && Array.isArray(n.etiquetas))
        el.setAttribute('data-etiquetas', n.etiquetas.filter(function (t) { return typeof t === 'string' && /^[\w-]+$/.test(t); }).join(' '));

      var textoFn = null;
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
        var src = safeSrc(n.origen);
        if (src) el.src = src;
        el.alt = String(n.alt || n.nombre || '').slice(0, 120);
        el.draggable = false;
      } else if (n.tipo === 'icono') {
        el.appendChild(crearIcono(n.nombre_icono || n.icono));
      }

      var vis = function () { el.hidden = !evalExpr(n.visible, vars); };
      vis();
      subs.push(function () { if (textoFn) textoFn(); vis(); });

      var ev = isObj(n.eventos) ? n.eventos : {};
      if (Array.isArray(ev.alClic)) el.addEventListener('click', function () { ev.alClic.forEach(function (a) { runAction(a, n); }); });

      byId[n.id] = { nodo: n, el: el };
      if (Array.isArray(n.hijos)) n.hijos.forEach(function (h) { el.appendChild(make(h)); });
      return el;
    }

    var inst = {
      el: rootEl,
      vars: vars,
      get device() { return device; },
      set: function (name, val) {
        if (!VAR_RE.test(name)) return;
        vars[name] = val;
        subs.forEach(function (f) { f(); });
        if (opts.onVariable) opts.onVariable(name, val);
      },
      get: function (name) { return lookup(vars, name); },
      setDevice: function (d) {
        d = d === 'mobile' ? 'mobile' : 'desktop';
        if (d === device && styleEl.textContent) return;
        device = d; rootEl.setAttribute('data-device', d); buildCss();
      },
      setActive: function (id, on) { if (byId[id]) { if (on) byId[id].el.setAttribute('data-activo', '1'); else byId[id].el.removeAttribute('data-activo'); } },
      find: function (id) { return byId[id] ? byId[id].el : null; },
      porEtiqueta: function (t) { return Object.keys(byId).filter(function (k) { return (byId[k].nodo.etiquetas || []).indexOf(t) >= 0; }).map(function (k) { return byId[k].el; }); },
      destroy: function () {
        if (inst._off) inst._off();
        if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
        byId = {}; subs = [];
      }
    };

    skin.arbol.forEach(function (n) { rootEl.appendChild(make(n)); });
    rootEl.insertBefore(styleEl, rootEl.firstChild);
    host.appendChild(rootEl);

    var modo = opts.device || 'auto';
    if (modo === 'auto') {
      inst.setDevice(mobileDefault() ? 'mobile' : 'desktop');
      if (typeof window !== 'undefined' && window.matchMedia) {
        var mq = window.matchMedia('(max-width:760px)'), fn = function () { inst.setDevice(mq.matches ? 'mobile' : 'desktop'); };
        if (mq.addEventListener) { mq.addEventListener('change', fn); inst._off = function () { mq.removeEventListener('change', fn); }; }
      }
    } else inst.setDevice(modo);

    return inst;
  }

  return {
    VERSION: VERSION, TIPOS: TIPOS, ANCLAS: ANCLAS, ICONOS: Object.keys(ICONOS),
    validate: validate, render: render,
    resolveLayout: resolveLayout, resolveStyle: resolveStyle, overrides: overrides,
    interpolate: interpolate, evalExpr: evalExpr,
    safeColor: safeColor, safeLen: safeLen, safeSrc: safeSrc,
    layoutToCss: layoutToCss, styleToCss: styleToCss
  };
});
