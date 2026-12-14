/* GEOMAV Editor 360 · lector de tours YA EXPORTADOS (carpeta o ZIP publicado).
   Dos orígenes:
   1) Tours de 3DVista: lee SOLO los datos del tour del usuario (el objeto de datos de script.js o
      script_general.js) con un lector de literales propio: no ejecuta ese archivo ni usa o copia
      código del reproductor de 3DVista. Las panorámicas vienen en teselas de cubo (media/panorama_X/cara/nivel/fila_col);
      el editor las rearma como equirectangulares con su propio código (ver cuboAEqui).
   2) Tours publicados del Editor 360 (tour.json + img/): si falta el original (export web en calidad
      alta) se rearma desde las teselas de cubo del propio visor GEOMAV. */
(function (root) {
  'use strict';
  var DEG = Math.PI / 180;

  /* ---------- lector de literales JS (sin eval) ---------- */
  /* Devuelve el valor del literal que empieza en s[i]. Lo que no es literal (funciones, expresiones)
     se salta y queda como undefined. trans("clave") queda como {__t:"clave"}. */
  function Lector(s) { this.s = s; this.i = 0; }
  Lector.prototype.ws = function () {
    var s = this.s;
    for (;;) {
      var c = s.charCodeAt(this.i);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 0xfeff) { this.i++; continue; }
      if (c === 47 && s[this.i + 1] === '/') { var e = s.indexOf('\n', this.i); this.i = e < 0 ? s.length : e; continue; }
      if (c === 47 && s[this.i + 1] === '*') { var f = s.indexOf('*/', this.i + 2); this.i = f < 0 ? s.length : f + 2; continue; }
      return;
    }
  };
  Lector.prototype.cadena = function () {
    var s = this.s, q = s[this.i], out = '', i = this.i + 1;
    while (i < s.length && s[i] !== q) {
      if (s[i] === '\\') {
        var n = s[i + 1];
        if (n === 'n') out += '\n'; else if (n === 't') out += '\t'; else if (n === 'r') out += '\r';
        else if (n === 'u') { out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16)); i += 4; }
        else if (n === 'x') { out += String.fromCharCode(parseInt(s.substr(i + 2, 2), 16)); i += 2; }
        else if (n === '\n') { /* continuación de línea */ }
        else out += n;
        i += 2;
      } else out += s[i++];
    }
    this.i = i + 1; return out;
  };
  /* salta una expresión cualquiera hasta , } ] de profundidad 0 */
  Lector.prototype.saltar = function () {
    var s = this.s, d = 0;
    while (this.i < s.length) {
      var c = s[this.i];
      if (c === '"' || c === "'" || c === '`') { this.cadena(); continue; }
      if (c === '/' && (s[this.i + 1] === '/' || s[this.i + 1] === '*')) { this.ws(); continue; }
      if (c === '(' || c === '[' || c === '{') d++;
      else if (c === ')' || c === ']' || c === '}') { if (d === 0) return; d--; }
      else if (c === ',' && d === 0) return;
      this.i++;
    }
  };
  Lector.prototype.valor = function () {
    this.ws(); var s = this.s, c = s[this.i];
    if (c === '{') return this.objeto();
    if (c === '[') return this.lista();
    if (c === '"' || c === "'") return this.cadena();
    var m = /^(-?(?:0x[0-9a-f]+|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?))\s*(?=[,\]}])/i.exec(s.substr(this.i, 40));
    if (m) { this.i += m[1].length; return /0x/i.test(m[1]) ? (m[1][0] === '-' ? -1 : 1) * parseInt(m[1].replace('-', ''), 16) : parseFloat(m[1]); }
    var t = s.substr(this.i, 12);
    if (/^!!\[\]/.test(t)) { this.i += 4; return true; }
    if (/^!\[\]/.test(t)) { this.i += 3; return false; }
    if (/^!0(?![\w.])/.test(t)) { this.i += 2; return true; }
    if (/^!1(?![\w.])/.test(t)) { this.i += 2; return false; }
    var w = /^(true|false|null|undefined|void 0)(?![\w$])/.exec(t);
    if (w) { this.i += w[1].length; return w[1] === 'true' ? true : w[1] === 'false' ? false : w[1] === 'null' ? null : undefined; }
    var tr = /^trans\(\s*(["'])/.exec(t);
    if (tr) {
      this.i += tr[0].length - 1; var k = this.cadena(); this.ws();
      if (s[this.i] === ')') { this.i++; return { __t: k }; }
      this.saltar(); return { __t: k };
    }
    this.saltar(); return undefined;
  };
  Lector.prototype.lista = function () {
    var a = []; this.i++;
    for (;;) {
      this.ws(); if (this.s[this.i] === ']') { this.i++; return a; }
      if (this.i >= this.s.length) throw new Error('fin inesperado');
      var v = this.valor(); if (v !== undefined) a.push(v);
      this.ws(); if (this.s[this.i] === ',') this.i++;
    }
  };
  Lector.prototype.objeto = function () {
    var o = {}, s = this.s; this.i++;
    for (;;) {
      this.ws(); if (s[this.i] === '}') { this.i++; return o; }
      if (this.i >= s.length) throw new Error('fin inesperado');
      var k;
      if (s[this.i] === '"' || s[this.i] === "'") k = this.cadena();
      else if (s[this.i] === '[') { this.i++; this.ws(); k = this.cadena(); this.ws(); this.i++; }
      else { var m = /^[\w$]+/.exec(s.substr(this.i, 200)); if (!m) { this.saltar(); if (s[this.i] === ',') this.i++; continue; } k = m[0]; this.i += k.length; }
      this.ws();
      if (s[this.i] === ':') { this.i++; var v = this.valor(); if (v !== undefined) o[k] = v; }
      else if (s[this.i] === '(') { this.saltar(); } /* método abreviado: se salta */
      this.ws(); if (s[this.i] === ',') this.i++;
    }
  };

  /* Busca el objeto de datos del tour dentro del archivo de 3DVista. */
  function objetoDatos(txt) {
    var re = /\bvar\s+script\s*=\s*\{/g, m = re.exec(txt);
    if (!m) return null;
    var L = new Lector(txt); L.i = m.index + m[0].length - 1;
    return L.objeto();
  }

  /* Archivo de textos de 3DVista (locale/xx.txt): "clave = valor" por línea. */
  function leerLocale(txt) {
    var T = {};
    String(txt || '').split(/\r?\n/).forEach(function (l) {
      if (!l || l[0] === '#') return;
      var i = l.indexOf(' = '); if (i < 0) return;
      T[l.slice(0, i).trim()] = l.slice(i + 3).replace(/\\n/g, '\n');
    });
    return T;
  }

  function ref(v) { return typeof v === 'string' ? v.replace(/^this\./, '') : ''; }

  /* Niveles de cubo de un frame: nuevo formato (cube con {face}, ancho = 6 caras) o antiguo (front/back/...). */
  var CARAS_ANT = { f: 'front', b: 'back', l: 'left', r: 'right', u: 'top', d: 'bottom' };
  function nivelesCubo(fr) {
    if (!fr) return [];
    var out = [];
    if (fr.cube && Array.isArray(fr.cube.levels)) {
      fr.cube.levels.forEach(function (L) {
        if (!L || typeof L.url !== 'string') return;
        var cara = L.height || (L.width / 6), cols = (L.colCount || 6) / 6;
        out.push({ cara: cara, filas: L.rowCount || 1, cols: cols, url: function (f, r, c) { return L.url.replace('{face}', f).replace('{row}', r).replace('{column}', c); } });
      });
    } else if (fr.front && Array.isArray(fr.front.levels)) {
      fr.front.levels.forEach(function (L, k) {
        if (!L || typeof L.url !== 'string') return;
        out.push({
          cara: L.width || L.height, filas: L.rowCount || 1, cols: L.colCount || 1,
          url: function (f, r, c) {
            var R = fr[CARAS_ANT[f]], LL = R && R.levels && R.levels[k] || L;
            return LL.url.replace('{row}', r).replace('{column}', c);
          }
        });
      });
    }
    return out.sort(function (a, b) { return b.cara - a.cara; });
  }

  /* d: objeto de datos; T: textos del locale. Devuelve {nombre, escenas:[...], avisos:[]} */
  function leerTdv(d, T, nombreArchivo) {
    if (!d || typeof d !== 'object') throw new Error('No se encontraron los datos del tour de 3DVista');
    T = T || {};
    var idx = {}, avisos = [];
    (function walk(o) {
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
      if (!o || typeof o !== 'object') return;
      if (typeof o.id === 'string' && o['class']) idx[o.id] = o;
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) walk(o[k]);
    })(d);
    function txt(v) { return v && typeof v === 'object' && v.__t ? (T[v.__t] != null ? T[v.__t] : '') : (typeof v === 'string' ? v : ''); }
    /* orden de la lista principal de reproducción (mainPlayList) */
    var orden = [];
    Object.keys(idx).forEach(function (k) {
      var o = idx[k]; if (o['class'] !== 'PlayList' || !Array.isArray(o.items)) return;
      o.items.forEach(function (it) { var m = ref(it && it.media); if (m && orden.indexOf(m) < 0 && (k === 'mainPlayList' || !orden.length || true)) orden.push(m); });
    });
    var camPorPano = {};
    Object.keys(idx).forEach(function (k) {
      var o = idx[k]; if (o['class'] !== 'PanoramaPlayListItem') return;
      var m = ref(o.media), c = ref(o.camera); if (m && c && !camPorPano[m]) camPorPano[m] = c;
    });
    var panos = Object.keys(idx).map(function (k) { return idx[k]; }).filter(function (o) { return o['class'] === 'Panorama' || o['class'] === 'HDRPanorama'; });
    panos.sort(function (a, b) { var i = orden.indexOf(a.id), j = orden.indexOf(b.id); return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j); });
    var escenas = [];
    panos.forEach(function (o, n) {
      var fr = (o.frames || [])[0], niv = nivelesCubo(fr);
      if (!niv.length) { avisos.push('“' + (txt(o.label) || o.id) + '” no tiene teselas de cubo y se omitió.'); return; }
      var cam = idx[camPorPano[o.id]] || idx[o.id + '_camera'] || {}, ip = cam.initialPosition || {};
      var nombre = txt(o.label) || txt(o.data && o.data.label) || ('Escena ' + (n + 1));
      /* enlaces: puntos del overlay que llevan a otra panorámica (posición exacta del ícono) */
      var enlaces = [], vistos = {};
      function agregar(dest, yaw, pitch) {
        if (!dest || dest === o.id || !isFinite(yaw)) return;
        var k = dest + '|' + Math.round(yaw);
        if (vistos[k]) return; vistos[k] = 1;
        enlaces.push({ destino: dest, yaw: yaw * DEG, pitch: (isFinite(pitch) ? pitch : -10) * DEG });
      }
      var adj = {};
      (o.adjacentPanoramas || []).forEach(function (a) {
        var dest = ref(a.panorama), ov = a.data && a.data.overlayID;
        if (ov) adj[ov] = dest;
        if (!ov || !idx[ov]) agregar(dest, +a.yaw, -10);
      });
      var info = [];
      (o.overlays || []).forEach(function (r) {
        var ov = idx[ref(r)]; if (!ov) return;
        var it = (ov.items || []).filter(function (x) { return x && isFinite(+x.yaw); })[0];
        if (!it) return;
        var dest = adj[ov.id] || '';
        if (!dest) {
          /* acción del área: startPanoramaWithCamera(this.panorama_X, ...) o setMediaByName/selectedIndex */
          (ov.areas || []).forEach(function (ar) {
            var a = idx[ref(ar)] || ar, cl = a && a.click;
            if (typeof cl === 'string') { var m = /this\.(panorama_[0-9A-F_]+?)(?:_camera)?\b[,)]/i.exec(cl); if (m && idx[m[1]] && idx[m[1]]['class'] && /Panorama/.test(idx[m[1]]['class'])) dest = m[1]; }
          });
        }
        if (dest) { agregar(dest, +it.yaw, +it.pitch); return; }
        var et = txt(ov.data && ov.data.label);
        if (et && !/^(Image|Arrow|Circle|Polygon)/i.test(et)) info.push({ titulo: et, yaw: +it.yaw * DEG, pitch: +(it.pitch || 0) * DEG });
      });
      escenas.push({
        id: o.id, nombre: nombre, niveles: niv,
        vista: { yaw: (+ip.yaw || 0) * DEG, pitch: (+ip.pitch || 0) * DEG, fov: (+ip.hfov > 0 && +ip.hfov < 180 ? +ip.hfov : 100) * DEG },
        enlaces: enlaces, info: info, miniatura: typeof o.thumbnailUrl === 'string' ? o.thumbnailUrl : ''
      });
    });
    var nombreTour = '';
    ['tour.name', 'tour.title'].forEach(function (k) { if (!nombreTour && T[k]) nombreTour = T[k]; });
    if (!nombreTour && d.data && typeof d.data.name === 'string' && !/^Player\d*$/.test(d.data.name)) nombreTour = d.data.name;
    return { nombre: nombreTour || String(nombreArchivo || 'Tour 3DVista').replace(/\.(zip)$/i, ''), escenas: escenas, avisos: avisos };
  }

  /* Elige el nivel de cubo que se rearma: el más chico con cara >= maxCara (se reduce después),
     o el más grande si ninguno llega. niv viene ordenado de mayor a menor. */
  function elegirNivel(niv, maxCara) {
    var ok = niv.filter(function (n) { return n.cara >= maxCara; });
    return ok.length ? ok[ok.length - 1] : niv[0];
  }

  /* ---------- rearmar equirectangular desde 6 caras (código GEOMAV) ----------
     caras: {f,b,l,r,u,d} -> ImageData/píxeles RGBA de lado S. Convención de caras = cubegen.js
     (la misma de 3DVista y de Marzipano: l f r b en línea, u arriba y d abajo de f). */
  function cuboAEqui(px, S, W) {
    var H = W / 2, out = new Uint8ClampedArray(W * H * 4), PI = Math.PI;
    for (var j = 0; j < H; j++) {
      var lat = PI / 2 - (j + 0.5) / H * PI, cl = Math.cos(lat), y = Math.sin(lat);
      for (var i = 0; i < W; i++) {
        var yaw = ((i + 0.5) / W - 0.5) * 2 * PI, x = cl * Math.sin(yaw), z = cl * Math.cos(yaw);
        var ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f, u, v;
        if (az >= ax && az >= ay) { if (z > 0) { f = 'f'; u = x / az; v = -y / az; } else { f = 'b'; u = -x / az; v = -y / az; } }
        else if (ax >= ay) { if (x > 0) { f = 'r'; u = -z / ax; v = -y / ax; } else { f = 'l'; u = z / ax; v = -y / ax; } }
        else { if (y > 0) { f = 'u'; u = x / ay; v = z / ay; } else { f = 'd'; u = x / ay; v = -z / ay; } }
        var src = px[f], fx = (u + 1) / 2 * S - 0.5, fy = (v + 1) / 2 * S - 0.5;
        var x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        var xa = x0 < 0 ? 0 : x0, xb = x0 + 1 >= S ? S - 1 : x0 + 1, ya = y0 < 0 ? 0 : y0, yb = y0 + 1 >= S ? S - 1 : y0 + 1;
        if (xa > S - 1) xa = S - 1; if (ya > S - 1) ya = S - 1;
        var a = (ya * S + xa) * 4, b = (ya * S + xb) * 4, c = (yb * S + xa) * 4, e = (yb * S + xb) * 4, o = (j * W + i) * 4;
        var w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
        out[o] = src[a] * w00 + src[b] * w10 + src[c] * w01 + src[e] * w11;
        out[o + 1] = src[a + 1] * w00 + src[b + 1] * w10 + src[c + 1] * w01 + src[e + 1] * w11;
        out[o + 2] = src[a + 2] * w00 + src[b + 2] * w10 + src[c + 2] * w01 + src[e + 2] * w11;
        out[o + 3] = 255;
      }
    }
    return out;
  }

  /* ---------- fuente de archivos: ZIP (JSZip) o carpeta (lista de File) ----------
     Devuelve un objeto con file(ruta) -> {async(tipo)} | null, igual que JSZip, ya sin la carpeta raíz. */
  function fuenteDeLista(files) {
    var m = {};
    files.forEach(function (f) { var p = (f.webkitRelativePath || f.name).replace(/\\/g, '/'); m[p] = f; });
    return fuenteDeMapa(m, function (f, tipo) { return tipo === 'string' ? f.text() : tipo === 'arraybuffer' ? f.arrayBuffer() : Promise.resolve(f); });
  }
  function fuenteDeZip(zip) {
    var m = {};
    Object.keys(zip.files).forEach(function (n) { if (!zip.files[n].dir) m[n] = zip.files[n]; });
    return fuenteDeMapa(m, function (f, tipo) { return f.async(tipo); });
  }
  function fuenteDeMapa(m, leer) {
    var rutas = Object.keys(m), low = {};
    rutas.forEach(function (p) { low[p.toLowerCase()] = p; });
    /* raíz: la carpeta más corta que trae tour.json, script_general.js o script.js */
    var marcas = ['tour.json', 'script_general.js', 'script.js'], raiz = null;
    rutas.forEach(function (p) {
      var b = p.split('/').pop().toLowerCase(); if (marcas.indexOf(b) < 0) return;
      var r = p.slice(0, p.length - b.length);
      if (raiz === null || r.length < raiz.length) raiz = r;
    });
    raiz = raiz || '';
    function file(p) {
      p = String(p || '').replace(/^\.?\//, '').split('?')[0];
      var k = m[raiz + p] ? raiz + p : low[(raiz + p).toLowerCase()];
      if (!k) { try { var dk = decodeURIComponent(raiz + p); k = m[dk] ? dk : low[dk.toLowerCase()]; } catch (e) { } }
      if (!k) return null;
      return { name: k, async: function (tipo) { return leer(m[k], tipo); } };
    }
    return {
      raiz: raiz, file: file, rutas: rutas,
      tipo: file('tour.json') ? 'geomav' : (file('script_general.js') || file('script.js')) ? 'tdv' : ''
    };
  }

  /* Lee los textos y el objeto de datos de un export de 3DVista. */
  async function datosTdv(F) {
    var cand = ['script_general.js', 'script.js', 'script_desktop.js'], d = null;
    for (var i = 0; i < cand.length && !d; i++) { var f = F.file(cand[i]); if (f) { var t = await f.async('string'); d = objetoDatos(t); } }
    if (!d) throw new Error('No se encontraron los datos del tour en script.js / script_general.js (¿es un tour exportado de 3DVista?).');
    var T = {};
    var locs = F.rutas.filter(function (p) { return p.indexOf(F.raiz) === 0 && /\/?locale\/[^/]+\.txt$/i.test(p.slice(F.raiz.length)); });
    locs.sort(function (a, b) { return (/\/es\.txt$/i.test(b) ? 1 : 0) - (/\/es\.txt$/i.test(a) ? 1 : 0); });
    if (locs.length) T = leerLocale(await F.file(locs[0].slice(F.raiz.length)).async('string'));
    return { d: d, T: T };
  }

  var api = {
    Lector: Lector, objetoDatos: objetoDatos, leerLocale: leerLocale, leerTdv: leerTdv, nivelesCubo: nivelesCubo,
    elegirNivel: elegirNivel, cuboAEqui: cuboAEqui, fuenteDeZip: fuenteDeZip, fuenteDeLista: fuenteDeLista, fuenteDeMapa: fuenteDeMapa, datosTdv: datosTdv
  };
  root.GEOMAV = root.GEOMAV || {};
  root.GEOMAV.tdv = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
