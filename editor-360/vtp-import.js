/* GEOMAV Editor 360 · lector de proyectos de 3DVista (.vtp)
   Lee SOLO los datos del proyecto del usuario (script.js del .vtp: un JSON con panoramas, cámaras,
   modelo 3D y sus puntos). No usa ni copia código del reproductor de 3DVista: el tour importado
   funciona con el visor propio de GEOMAV. Las imágenes no viajan dentro del .vtp (son rutas del PC),
   por eso el editor pide la carpeta con las fotos y el modelo, y las empareja por nombre de archivo. */
(function (root) {
  'use strict';
  var deg = Math.PI / 180;
  function base(p) { return String(p || '').split(/[\\/]/).pop(); }
  function carpeta(p) { var a = String(p || '').split(/[\\/]/); return a.length > 1 ? a[a.length - 2] : ''; }
  function sinExt(n) { return String(n || '').replace(/\.[^.]+$/, ''); }
  function ref(v) { return typeof v === 'string' ? v.replace(/^this\./, '') : ''; }
  function fechaDe(t) {
    var G = root.GEOMAV; if (G && G.fechaDe) return G.fechaDe(t);
    var m = /(?:^|\D)((?:19|20)\d\d)[-_.](\d\d)[-_.](\d\d)(?!\d)/.exec(t) || null;
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = /(?:^|\D)(\d\d)[-_.](\d\d)[-_.]((?:19|20)\d\d)(?!\d)/.exec(t);
    return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  }
  function fechaTxt(f) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(f || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }

  /* d = JSON del script.js del .vtp. Devuelve {nombre, escenas, modelos, avisos, archivos}. */
  function leer(d, nombreArchivo) {
    if (!d || typeof d !== 'object') throw new Error('El archivo no parece un proyecto de 3DVista');
    var idx = {}, avisos = [];
    (function walk(o) {
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
      if (!o || typeof o !== 'object') return;
      if (typeof o.id === 'string' && o['class']) idx[o.id] = o;
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) walk(o[k]);
    })(d);
    var etiquetas = {};
    (Array.isArray(d.locales) ? d.locales : []).forEach(function (L) {
      var D = L && L.data || {};
      Object.keys(D).forEach(function (k) { var m = /^(.+)\.label$/.exec(k); if (m && D[k] && typeof D[k].value === 'string' && !etiquetas[m[1]]) etiquetas[m[1]] = D[k].value; });
    });
    /* panoramas en el orden de "medias" (el de la lista de 3DVista) */
    var orden = (Array.isArray(d.medias) ? d.medias : []).map(ref);
    var panos = Object.keys(idx).map(function (k) { return idx[k]; }).filter(function (o) { return o['class'] === 'PanoramaEditable'; });
    panos.sort(function (a, b) { var i = orden.indexOf(a.id), j = orden.indexOf(b.id); return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j); });
    var P = panos.map(function (o) {
      var ruta = (o.paths || [])[0] || '', cam = idx[ref(o.camera)] || {}, ip = cam.initialPosition || {};
      var nom = etiquetas[o.id] || sinExt(base(ruta)).replace(/[_]+/g, ' ');
      var g = o.gpsData && isFinite(+o.gpsData.latitude) && isFinite(+o.gpsData.longitude) ? { lat: +o.gpsData.latitude, lon: +o.gpsData.longitude, alt: isFinite(+o.gpsData.altitude) ? +o.gpsData.altitude : null } : null;
      return {
        id: o.id, nombre: nom, ruta: ruta, archivo: base(ruta), carpeta: carpeta(ruta), fecha: fechaDe(base(ruta)),
        vista: { yaw: (+ip.yaw || 0) * deg, pitch: (+ip.pitch || 0) * deg, fov: (+ip.hfov || +o.hfov && +o.hfov < 180 && +o.hfov || 100) * deg },
        gps: g, tipo: o.sourceType || 'erect',
        /* foto fija: en 3DVista una panorámica con HFOV menor a 360° (p. ej. fotos de dron recortadas, 67°) */
        plana: isFinite(+o.hfov) && +o.hfov > 0 && +o.hfov <= 90 ? { hfov: +o.hfov } : null
      };
    }).filter(function (p) { return p.archivo; });
    if (panos.length > P.length) avisos.push((panos.length - P.length) + ' panoramas sin ruta de archivo se omitieron.');
    /* comparador: una carpeta con 2 o más fotos con fecha = una cámara con versiones por fecha */
    var porCarpeta = {};
    P.forEach(function (p) { if (p.carpeta && p.fecha) (porCarpeta[p.carpeta] = porCarpeta[p.carpeta] || []).push(p); });
    var escenas = [], usado = {};
    P.forEach(function (p) {
      if (usado[p.id]) return;
      var g = p.carpeta && p.fecha && porCarpeta[p.carpeta];
      /* solo si cada foto de la carpeta es de una fecha distinta (un vuelo con varias fotos del mismo día no es un comparador) */
      var distintas = g && g.filter(function (x, i) { return g.map(function (y) { return y.fecha; }).indexOf(x.fecha) === i; }).length === g.length;
      if (g && g.length > 1 && distintas) {
        g = g.slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
        g.forEach(function (x) { usado[x.id] = 1; });
        escenas.push({ clave: 'cam:' + p.carpeta, nombre: p.carpeta, base: g[0], baseEtiqueta: fechaTxt(g[0].fecha),
          versiones: g.slice(1).map(function (x) { return { pano: x, etiqueta: fechaTxt(x.fecha) }; }), panos: g.map(function (x) { return x.id; }) });
      } else {
        usado[p.id] = 1;
        escenas.push({ clave: p.id, nombre: p.nombre, base: p, baseEtiqueta: '', versiones: [], panos: [p.id] });
      }
    });
    var escenaDe = {}; escenas.forEach(function (e) { e.panos.forEach(function (id) { escenaDe[id] = e; }); });
    /* destino de un punto del modelo: openPanorama (media o lista), o un id de panorama escrito en un script */
    function destino(o) {
      var B = Array.isArray(o.behaviours) ? o.behaviours : [], t = '';
      B.forEach(function (b) {
        if (t || !b) return;
        if (b.action === 'openPanorama') {
          var m = ref(b.media); if (idx[m] && idx[m]['class'] === 'PanoramaEditable') { t = m; return; }
          var pl = idx[ref(b.playList)], it = pl && pl.items || [];
          for (var i = 0; i < it.length; i++) { var x = typeof it[i] === 'string' ? idx[ref(it[i])] : it[i]; var mm = x && ref(x.media); if (idx[mm] && idx[mm]['class'] === 'PanoramaEditable') { t = mm; return; } }
        }
        var code = String(b.code || '') + ' ' + (b.sentences || []).join(' '), r = /panorama_[0-9A-F]{8}(?:_[0-9A-F]{4}){3}_[0-9A-F]{12}/.exec(code);
        if (r && idx[r[0]]) t = r[0];
      });
      return t;
    }
    /* Vista inicial del modelo en 3DVista (cámara de vuelo: posición, yaw, pitch, fov) → órbita de model-viewer
       (objetivo en el suelo donde mira la cámara, ángulo, inclinación y distancia). */
    function camaraModelo(c, spots, info) {
      if (!c) return null;
      var x = +c.initialX, y = +c.initialY, z = +c.initialZ, yaw = +c.initialYaw, pit = +c.initialPitch;
      if (![x, y, z, yaw, pit].every(isFinite) || pit > -5) return null;
      var suelo = spots.length ? spots.reduce(function (a, s) { return a + s.pos[1]; }, 0) / spots.length : (info && isFinite(+info.centerY) ? +info.centerY : y - 20);
      var R = Math.PI / 180, alto = y - suelo; if (!(alto > 0)) return null;
      var d = alto / Math.sin(-pit * R), hz = d * Math.cos(pit * R);
      var tx = x + hz * Math.sin(yaw * R), tz = z - hz * Math.cos(yaw * R), r3 = function (n) { return Math.round(n * 1000) / 1000; };
      var th = Math.atan2(x - tx, z - tz) / R; if (th < 0) th += 360;
      var hf = isFinite(+c.initialFov) ? +c.initialFov : 75;
      return { orbH: Math.round(th), orbV: Math.round(90 + pit), radM: r3(d), camT: r3(tx) + 'm ' + r3(suelo) + 'm ' + r3(tz) + 'm',
        fov: Math.round(2 * Math.atan(Math.tan(hf / 2 * R) * 9 / 16) / R) };
    }
    var modelos = Object.keys(idx).map(function (k) { return idx[k]; }).filter(function (o) { return o['class'] === 'Model3D' && o.path; }).map(function (o) {
      var spots = [];
      (o.objects || []).forEach(function (r) {
        var s = idx[ref(r)]; if (!s || !/Sprite|Hotspot/.test(s['class'])) return;
        var w = s.worldPosition || s, x = +w.x, y = +w.y, z = +w.z; if (![x, y, z].every(isFinite)) return;
        var t = destino(s), e = t && escenaDe[t];
        spots.push({ etiqueta: s.label || '', pos: [x, y, z], pano: t || '', escena: e ? e.clave : '' });
      });
      return { id: o.id, nombre: etiquetas[o.id] || sinExt(base(o.path)), ruta: o.path, archivo: base(o.path), spots: spots, camara: camaraModelo(idx[ref(o.camera)], spots, o.info) };
    });
    modelos.forEach(function (m) { var sin = m.spots.filter(function (s) { return !s.escena; }).length; if (sin) avisos.push('Modelo "' + m.nombre + '": ' + sin + ' puntos no llevan a una panorámica y no se importan.'); });
    var archivos = {};
    escenas.forEach(function (e) { archivos[e.base.archivo.toLowerCase()] = e.base.ruta; e.versiones.forEach(function (v) { archivos[v.pano.archivo.toLowerCase()] = v.pano.ruta; }); });
    modelos.forEach(function (m) { archivos[m.archivo.toLowerCase()] = m.ruta; });
    /* álbumes de fotos (Planos, Ubicación, Proyecto…): PhotoAlbumEditable → su lista → fotos con ruta en el PC */
    var albumes = Object.keys(idx).map(function (k) { return idx[k]; }).filter(function (o) { return o['class'] === 'PhotoAlbumEditable'; }).map(function (a) {
      var pl = idx[ref(a.playList)], it = pl && Array.isArray(pl.items) ? pl.items : [], fotos = [], vistos = {};
      it.forEach(function (x) {
        x = typeof x === 'string' ? idx[ref(x)] : x; var m = x && idx[ref(x.media)]; var ruta = m && (m.path || (m.paths || [])[0]);
        if (!ruta || vistos[ruta]) return; vistos[ruta] = 1;
        fotos.push({ ruta: ruta, archivo: base(ruta), nombre: etiquetas[m.id] || sinExt(base(ruta)).replace(/[_]+/g, ' ') });
      });
      return { nombre: etiquetas[a.id] || 'Álbum', fotos: fotos };
    }).filter(function (a) { return a.fotos.length; });
    albumes.forEach(function (a) { a.fotos.forEach(function (f) { archivos[f.archivo.toLowerCase()] = f.ruta; }); });
    /* datos escritos en nuestros propios scripts del tour (no es código del reproductor): videos de YouTube
       {id:'…',t:'Vuelo NN',d:'dd-mm-aaaa'}, el destacado E={id,t} y el contacto WA/MAIL/WEB/MSG y GA. */
    var txt = ''; try { txt = JSON.stringify(d); } catch (e) {}
    txt = txt.replace(/\\"/g, '"');
    var videos = [], vv = {}, rx = /\{\s*id\s*:\s*'([\w-]{11})'\s*,\s*t\s*:\s*'([^']*)'(?:\s*,\s*d\s*:\s*'([^']*)')?\s*\}/g, mm;
    var ve = /\bE\s*=\s*\{\s*id\s*:\s*'([\w-]{11})'\s*,\s*t\s*:\s*'([^']*)'/.exec(txt);
    if (ve) { vv[ve[1]] = 1; videos.push({ id: ve[1], titulo: ve[2], fecha: '', destacado: true }); }
    while ((mm = rx.exec(txt))) { if (vv[mm[1]]) continue; vv[mm[1]] = 1; videos.push({ id: mm[1], titulo: mm[2], fecha: mm[3] || '' }); }
    var lit = function (k) { var r = new RegExp('\\b' + k + "\\s*:\\s*'([^']*)'").exec(txt); return r ? r[1] : ''; };
    var contacto = { whatsapp: lit('WA'), correo: lit('MAIL'), web: lit('WEB'), mensaje: lit('MSG'), ga: /^G-[A-Z0-9]{4,14}$/i.test(lit('GA')) ? lit('GA') : '' };
    var nombre = sinExt(base(nombreArchivo || '')).replace(/_v\d+[a-z]?$/i, '').replace(/[_]+/g, ' ') || 'Tour importado';
    return { nombre: nombre, version: d.version || '', escenas: escenas, modelos: modelos, albumes: albumes, videos: videos, contacto: contacto, avisos: avisos, archivos: archivos, panoramas: P.length };
  }
  /* Empareja los archivos elegidos (File[] o nombres) con lo que pide el proyecto, sin importar mayúsculas. */
  function emparejar(r, files) {
    var por = {}; (files || []).forEach(function (f) { var n = (f.name || String(f)).toLowerCase(); if (!por[n]) por[n] = f; });
    var hay = {}, faltan = [];
    Object.keys(r.archivos).forEach(function (n) { if (por[n]) hay[n] = por[n]; else faltan.push(base(r.archivos[n])); });
    return { hay: hay, faltan: faltan };
  }
  var API = { leer: leer, emparejar: emparejar, _base: base };
  root.GEOMAV = root.GEOMAV || {}; root.GEOMAV.vtp = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
