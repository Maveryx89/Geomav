"use strict";
/* Herramienta «Visor de Video»: reproduce dentro de la app videos de Dailymotion, YouTube, Vimeo, Google Drive,
   archivos directos (.mp4/.webm) y videos del propio equipo. Usa los reproductores oficiales de cada plataforma (iframe)
   y no extrae ni descarga contenido de terceros. */
const VV_HIST_KEY = 'topocalc_visorvideo_hist';
/* Dailymotion ya no deja incrustar con la dirección genérica (player.html?video=ID responde «Forbidden»): exige el identificador de un reproductor.
   xjnde es el reproductor por defecto público de Dailymotion; si se crea uno propio en Dailymotion Studio, basta cambiar este valor. */
const VV_DM_PLAYER = 'xjnde';
const VV_PLAT = { dailymotion:'Dailymotion', youtube:'YouTube', vimeo:'Vimeo', drive:'Google Drive', archivo:'archivo de video' };

/* Interpreta un enlace (o un código <iframe> pegado) y devuelve cómo reproducirlo; null si no se reconoce. */
function vvParse(raw){
  let s = String(raw || '').trim();
  if(!s) return null;
  const mi = s.match(/src\s*=\s*["']([^"']+)["']/i);          // admite pegar un código <iframe ...>
  if(mi) s = mi[1];
  if(s.startsWith('//')) s = 'https:' + s;
  if(!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u; try{ u = new URL(s); }catch(e){ return null; }
  const h = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const seg = u.pathname.split('/').filter(Boolean);

  if(h === 'dailymotion.com' || h === 'dai.ly' || h === 'geo.dailymotion.com'){
    let id = null;
    if(h === 'geo.dailymotion.com') id = u.searchParams.get('video');
    else if(h === 'dai.ly') id = seg[0];
    else { const i = seg.indexOf('video'); if(i >= 0 && seg[i+1]) id = seg[i+1].split('_')[0]; }
    if(id && /^[a-z0-9]{5,12}$/i.test(id))
      return { plat:'dailymotion', id, embed:'https://geo.dailymotion.com/player/' + VV_DM_PLAYER + '.html?video=' + id, orig:'https://www.dailymotion.com/video/' + id };
    return null;
  }
  if(h === 'youtube.com' || h === 'youtube-nocookie.com' || h === 'music.youtube.com' || h === 'youtu.be'){
    let id = null;
    if(h === 'youtu.be') id = seg[0];
    else if(seg[0] === 'watch') id = u.searchParams.get('v');
    else if(['embed','shorts','live','v'].includes(seg[0])) id = seg[1];
    if(id === 'videoseries') id = null;
    if(id && /^[\w-]{11}$/.test(id))
      return { plat:'youtube', id, vert: seg[0] === 'shorts' ? true : undefined, embed:'https://www.youtube-nocookie.com/embed/' + id + '?rel=0&playsinline=1', orig:'https://www.youtube.com/watch?v=' + id };
    const list = u.searchParams.get('list');
    if(list && /^[\w-]{10,}$/.test(list))
      return { plat:'youtube', id:list, embed:'https://www.youtube-nocookie.com/embed/videoseries?list=' + list, orig:'https://www.youtube.com/playlist?list=' + list };
    return null;
  }
  if(h === 'vimeo.com' || h === 'player.vimeo.com'){
    const i = seg.findIndex(x => /^\d{6,12}$/.test(x));
    if(i < 0) return null;
    const id = seg[i];
    let hash = u.searchParams.get('h');
    if(!hash && seg[i+1] && /^[a-f0-9]{8,12}$/i.test(seg[i+1])) hash = seg[i+1];
    if(hash && !/^[a-f0-9]{6,16}$/i.test(hash)) hash = null;
    return { plat:'vimeo', id, embed:'https://player.vimeo.com/video/' + id + (hash ? '?h=' + hash : ''), orig:'https://vimeo.com/' + id + (hash ? '/' + hash : '') };
  }
  if(h === 'drive.google.com'){
    const i = seg.indexOf('d');
    const id = i >= 0 ? seg[i+1] : u.searchParams.get('id');
    if(id && /^[\w-]{10,}$/.test(id))
      return { plat:'drive', id, embed:'https://drive.google.com/file/d/' + id + '/preview', orig:'https://drive.google.com/file/d/' + id + '/view',
               descarga:'https://drive.google.com/uc?export=download&id=' + id };
    return null;
  }
  if(/\.(mp4|m4v|webm|ogv|mov)$/i.test(u.pathname))
    return { plat:'archivo', id:decodeURIComponent(seg[seg.length-1] || u.hostname), video:u.href, orig:u.href, descarga:u.href };
  return null;
}

function vvHistLeer(){ try{ const a = JSON.parse(localStorage.getItem(VV_HIST_KEY) || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function vvHistGuardar(a){ try{ localStorage.setItem(VV_HIST_KEY, JSON.stringify(a)); }catch(e){} }

/* Datos del video desde la API pública de cada plataforma (todas aceptan consultas desde el navegador):
   { t: título, img: miniatura, vert: true/false/undefined (formato vertical) }. Campos vacíos si no hay datos
   (Google Drive privado, archivos directos, sin conexión). */
function vvInfo(v){
  const j = url => fetch(url).then(r => r.ok ? r.json() : { st:r.status }).catch(() => ({ st:0 }));
  const noembed = () => j('https://noembed.com/embed?url=' + encodeURIComponent(v.orig)).then(d => d.title ? { t:d.title, img:d.thumbnail_url } : { err:true });
  let p;
  if(v.plat === 'dailymotion')
    p = j('https://api.dailymotion.com/video/' + v.id + '?fields=title,thumbnail_240_url,aspect_ratio')
      .then(d => d.title ? { t:d.title, img:d.thumbnail_240_url, vert: d.aspect_ratio ? d.aspect_ratio < 1 : undefined }
                 : (d.st === 404 || d.st === 403) ? { gone:true } : { err:true });
  else if(v.plat === 'youtube')   // el oEmbed de YouTube siempre informa 16:9; lo vertical se sabe por el enlace /shorts/
    p = j('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(v.orig))
      .then(d => d.title ? d : (d.st === 404 || d.st === 401 || d.st === 403) ? { gone:true } : noembed()).then(d => d.gone ? d : ({ t:d.t || d.title, img:d.img || d.thumbnail_url, vert: v.vert ? true : (/[?&]list=/.test(v.orig) ? undefined : false) }));
  else if(v.plat === 'vimeo')
    p = j('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent(v.orig))
      .then(d => d.title ? { t:d.title, img:d.thumbnail_url, vert: d.width && d.height ? d.height > d.width : undefined }
                 : d.st === 404 ? { gone:true } : { err:true });
  else if(v.plat === 'archivo') p = Promise.resolve({ t:String(v.id || '').replace(/\.[a-z0-9]{2,4}$/i, '') });
  else p = Promise.resolve({});
  return p.then(d => ({ t:String(d.t || '').trim(), img:/^https:\/\//.test(d.img || '') ? d.img : '', vert:d.vert, gone:!!d.gone, err:!!d.err }))
          .catch(() => ({ t:'', img:'', err:true }));
}

/* ── Subtítulos ──────────────────────────────────────────────────────────────────────────────────────────────
   1) Los de la plataforma (YouTube/Vimeo): se activan solos en el idioma preferido y, en YouTube, se ajusta su tamaño
      con la API del reproductor. Su estilo fino y su posición los dibuja la plataforma dentro de su iframe: no se pueden
      cambiar desde la app (en PC se pueden arrastrar con el mouse; colores en ⚙ › Subtítulos › Opciones del reproductor).
   2) Subtítulos propios (.srt/.vtt): la app los dibuja encima del video, sincronizados con el reproductor, con estilo,
      tamaño y posición totalmente configurables. Funcionan con YouTube, Vimeo, archivos directos y videos del equipo. */
const VV_SUBS_CFG = 'topocalc_visorvideo_subs';
const VV_SUBS_ARCH = 'topocalc_visorvideo_srt';
const VV_SUBS_DEF = { auto:true, lang:'es', yt:1, tam:130, pos:12, color:'#ffffff', fondo:'semi', fuente:'sans', borde:true, negrita:false };
const VV_FUENTES = { sans:'Inter, system-ui, sans-serif', serif:'Georgia, "Times New Roman", serif', mono:'ui-monospace, Consolas, monospace', legible:'Verdana, Tahoma, sans-serif', angosta:'"Arial Narrow", "Roboto Condensed", sans-serif' };
const VV_FONDOS = { no:'transparent', claro:'rgba(0,0,0,.35)', semi:'rgba(0,0,0,.65)', solido:'#000' };

function vvCfgLeer(){ try{ return Object.assign({}, VV_SUBS_DEF, JSON.parse(localStorage.getItem(VV_SUBS_CFG) || '{}')); }catch(e){ return Object.assign({}, VV_SUBS_DEF); } }
function vvCfgGuardar(c){ try{ localStorage.setItem(VV_SUBS_CFG, JSON.stringify(c)); }catch(e){} }
/* Archivos de subtítulos guardados por video (los 6 más recientes): [{ u, n: nombre, c: texto, off: desfase en s }] */
function vvArchLeer(){ try{ const a = JSON.parse(localStorage.getItem(VV_SUBS_ARCH) || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function vvArchGuardar(a){ try{ localStorage.setItem(VV_SUBS_ARCH, JSON.stringify(a.slice(0, 6))); return true; }catch(e){ return false; } }

/* Lee .srt o .vtt → [{ a: inicio s, b: fin s, t: texto }] ordenado. */
function vvParseSubs(txt){
  const seg = s => { const m = s.trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : NaN; };
  const out = [];
  String(txt || '').replace(/\r/g, '').replace(/^﻿/, '').split(/\n{2,}/).forEach(bloque => {
    const l = bloque.split('\n'), i = l.findIndex(x => x.includes('-->'));
    if(i < 0) return;
    const [x, y] = l[i].split('-->'), a = seg(x), b = seg((y || '').trim().split(/\s+/)[0]);
    const t = l.slice(i + 1).join('\n').replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '').trim();
    if(!isNaN(a) && !isNaN(b) && t) out.push({ a, b, t });
  });
  return out.sort((p, q) => p.a - q.a);
}

/* Carga una sola vez la API oficial de un reproductor (YouTube / Vimeo). */
const vvApis = {};
function vvCargarApi(nombre){
  if(nombre === 'yt' && window.YT && YT.Player) return Promise.resolve();
  if(nombre === 'vimeo' && window.Vimeo && Vimeo.Player) return Promise.resolve();
  if(vvApis[nombre]) return vvApis[nombre];
  vvApis[nombre] = new Promise((ok, mal) => {
    const s = document.createElement('script');
    if(nombre === 'yt'){
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if(prev) try{ prev(); }catch(e){} ok(); };
      s.src = 'https://www.youtube.com/iframe_api';
    } else { s.src = 'https://player.vimeo.com/api/player.js'; s.onload = () => ok(); }
    s.onerror = () => { vvApis[nombre] = null; mal(); };
    document.head.appendChild(s);
  });
  return vvApis[nombre];
}

/* Dirección del reproductor con los parámetros de subtítulos (el código para incrustar sigue usando v.embed limpio). */
function vvSrcReproductor(v, cfg, propios){
  if(v.plat === 'youtube'){
    let s = v.embed + '&enablejsapi=1&hl=es&origin=' + encodeURIComponent(location.origin);
    if(cfg.auto && !propios) s += '&cc_load_policy=1' + (cfg.lang ? '&cc_lang_pref=' + cfg.lang : '');
    return s;
  }
  if(v.plat === 'vimeo' && cfg.auto && cfg.lang && !propios) return v.embed + (v.embed.includes('?') ? '&' : '?') + 'texttrack=' + cfg.lang;
  return v.embed;
}

/* Aplica el estilo de los subtítulos propios como variables CSS sobre un contenedor. */
function vvEstiloCC(el, c){
  if(!el) return;
  el.style.setProperty('--cc-tam', c.tam / 100);
  el.style.setProperty('--cc-pos', c.pos + '%');
  el.style.setProperty('--cc-color', c.color);
  el.style.setProperty('--cc-bg', VV_FONDOS[c.fondo] || VV_FONDOS.semi);
  el.style.setProperty('--cc-font', VV_FUENTES[c.fuente] || VV_FUENTES.sans);
  el.style.setProperty('--cc-peso', c.negrita ? 700 : 500);
  el.style.setProperty('--cc-sombra', c.borde ? '0 0 2px #000, 0 0 4px #000, 1px 1px 2px #000' : 'none');
}

function renderVisorVideo(){
  const body = `<style>
    .vv-btns{display:flex; flex-wrap:wrap; gap:8px; margin:10px 0;}
    .vv-btns .btn{flex:1 1 100%;}
    .vv-btns .btn-sm{flex:1 1 auto; text-align:center; cursor:pointer;}
    .vv-wrap{position:relative; width:100%; margin:14px auto 0; background:#000;}   /* sin border-radius/overflow: recortar un video en reproducción con esquinas redondeadas causa fallas de dibujo en Chrome de Android */
    .vv-h{aspect-ratio:16/9;}
    .vv-v{aspect-ratio:9/16; max-width:360px;}
    .vv-wrap iframe,.vv-wrap video{position:absolute; inset:0; width:100%; height:100%; border:0; background:#000;}
    .vv-acc{display:flex; flex-wrap:wrap; gap:8px; margin:10px 0;}
    .vv-acc .btn-sm{text-decoration:none; display:inline-flex; align-items:center;}
    .vv-hist{margin-top:14px;}
    .vv-hist h3{font-size:13px; margin:0 0 8px;}
    .vv-chips{display:flex; flex-wrap:wrap; gap:6px;}
    .vv-chips{flex-direction:column; flex-wrap:nowrap;}
    .vv-item{display:flex; align-items:stretch; border:1px solid var(--blueprint); border-radius:12px; overflow:hidden;}
    .vv-chip{flex:1 1 auto; min-width:0; border:0; background:transparent; color:inherit; padding:8px 12px; font:inherit; font-size:13.5px; text-align:left; cursor:pointer; line-height:1.3;}
    .vv-chip b{display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2; overflow:hidden; font-weight:600; font-size:13px; line-height:1.25; word-break:break-word;}   /* nombre en hasta 2 líneas sin agrandar la fila */
    .vv-chip small{display:block; opacity:.65; font-size:11px; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;}
    .vv-chip{display:flex; align-items:center; gap:10px; padding:6px 10px 6px 6px;}
    .vv-chip span{min-width:0; flex:1 1 auto;}
    .vv-mini{flex:0 0 auto; width:56px; height:56px; border-radius:8px; object-fit:cover; background:#0003;}
    .vv-mini.vacia{display:flex; align-items:center; justify-content:center; font-size:20px; opacity:.6;}
    .vv-del,.vv-fav{flex:0 0 44px; border:0; border-left:1px solid var(--blueprint); background:transparent; color:inherit; font-size:16px; cursor:pointer;}
    .vv-fav{opacity:.45;} .vv-fav.on{opacity:1;}
    .vv-item.fav{border-color:var(--copper, #D49A6A);}
    .vv-titulo{margin:12px 0 0; font-weight:600; font-size:15px; line-height:1.35;}
    .vv-titulo:empty{display:none;}
    .vv-wrap{container-type:size;}
    .vv-cc{position:absolute; left:4%; right:4%; bottom:var(--cc-pos,12%); z-index:2; text-align:center; pointer-events:none; line-height:1.35; font-size:18px; font-size:calc(var(--cc-tam,1.3) * 4.6cqmin);}
    .vv-cc:empty,.vv-cc.off{display:none;}
    .vv-cc span{padding:.08em .4em; border-radius:4px; background:var(--cc-bg,rgba(0,0,0,.65)); color:var(--cc-color,#fff); font-family:var(--cc-font,inherit); font-weight:var(--cc-peso,500); text-shadow:var(--cc-sombra,none); white-space:pre-line; -webkit-box-decoration-break:clone; box-decoration-break:clone;}
    .vv-wrap:fullscreen{aspect-ratio:auto; max-width:none; width:100vw; height:100vh;}
    .vv-wrap:-webkit-full-screen{aspect-ratio:auto; max-width:none; width:100vw; height:100vh;}
    /* Botones y menú de subtítulos sobre el video, al estilo de los reproductores */
    .vv-ctl{position:absolute; top:8px; right:8px; z-index:4; display:flex; gap:6px;}
    .vv-ib{width:36px; height:36px; border:0; border-radius:50%; background:rgba(20,20,20,.62); color:#fff; font:700 12px/1 Inter, system-ui, sans-serif; cursor:pointer; display:flex; align-items:center; justify-content:center; padding:0; opacity:.8; transition:opacity .15s, background .15s;}
    .vv-ib:hover,.vv-ib:focus-visible,.vv-ib.on{opacity:1;} .vv-ib svg{width:20px; height:20px;}
    .vv-ib.cc{font-size:11.5px; letter-spacing:.02em;} .vv-ib.cc.on{box-shadow:inset 0 -3px 0 #e53935;}
    .vv-ib[hidden],.vv-menu[hidden]{display:none !important;}
    .vv-menu{position:absolute; top:50px; right:8px; z-index:5; width:min(290px, calc(100% - 16px)); max-height:calc(100% - 58px); overflow:auto; overscroll-behavior:contain;
      background:rgba(28,28,28,.94); color:#eee; border-radius:12px; padding:6px 0; font:13.5px/1.3 Inter, system-ui, sans-serif; box-shadow:0 6px 24px rgba(0,0,0,.45);}
    .vv-mr{display:flex; align-items:center; gap:10px; width:100%; border:0; background:none; color:inherit; font:inherit; text-align:left; padding:9px 14px; cursor:pointer; min-height:40px;}
    .vv-mr:hover,.vv-mr:focus-visible{background:rgba(255,255,255,.1); outline:none;}
    .vv-mr .l{flex:1 1 auto; min-width:0;} .vv-mr .v{opacity:.7; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:52%;} .vv-mr .v::after{content:' ›';}
    .vv-mr .ck{width:16px; flex:0 0 16px; text-align:center;}
    .vv-mr .v.nx::after{content:'';}
    .vv-mr[data-h]{border-bottom:1px solid rgba(255,255,255,.15); margin-bottom:4px; font-weight:600;}
    .vv-sw{flex:0 0 34px; height:18px; border-radius:9px; background:#666; position:relative; transition:background .15s;} .vv-sw::after{content:''; position:absolute; top:2px; left:2px; width:14px; height:14px; border-radius:50%; background:#fff; transition:left .15s;}
    .vv-sw.on{background:#e53935;} .vv-sw.on::after{left:18px;}
    .vv-mn{font-size:11.5px; opacity:.65; padding:6px 14px 8px; line-height:1.4; margin:0;} .vv-mn.warn{opacity:1; color:#ffcc80;}
    .vv-msep{height:1px; background:rgba(255,255,255,.12); margin:4px 0;}
    .vv-msync{display:flex; align-items:center; justify-content:center; gap:10px; padding:10px 14px;}
    .vv-msync button{border:0; border-radius:8px; background:rgba(255,255,255,.14); color:#fff; font:inherit; padding:8px 12px; cursor:pointer;}
    .vv-msync b{min-width:58px; text-align:center; font-variant-numeric:tabular-nums;}
  </style>
  <div class="field-card">
    <div class="field-row"><label for="vv_url">Enlace del video</label>
      <input type="url" id="vv_url" inputmode="url" placeholder="https://www.dailymotion.com/video/…" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
    <div class="vv-btns">
      <button class="btn" id="vv_ver" type="button">▶ Ver video</button>
      <button class="btn-sm" id="vv_pegar" type="button">📋 Pegar y ver</button>
      <label class="btn-sm" for="vv_file">📁 Video del equipo</label>
      <input type="file" id="vv_file" accept="video/*" hidden>
    </div>
    <div class="field-row"><label for="vv_fmt">Formato en pantalla</label>
      <select id="vv_fmt"><option value="v" selected>Vertical 9:16</option><option value="h">Horizontal 16:9</option></select></div>
    <div id="vv_msg"></div>
    <input type="file" id="vs_file" accept=".srt,.vtt,text/vtt,application/x-subrip" hidden>
  </div>
  <div id="vv_player"></div>
  <div class="vv-hist" id="vv_hist"></div>`;
  toolShell('visorVideo', 'Mira videos dentro de la app pegando su enlace: Dailymotion, YouTube, Vimeo, Google Drive o un archivo .mp4/.webm. También reproduce videos guardados en tu equipo. Se usan los reproductores oficiales de cada plataforma.', body);
  const ab = document.querySelector('.tool-view .action-bar'); if(ab) ab.style.display = 'none';

  const $ = id => document.getElementById(id);
  let actual = null, objUrl = null;
  const msg = (t, err) => { $('vv_msg').innerHTML = t ? `<p class="${err ? 'err-msg' : 'proj-msg'}" role="${err ? 'alert' : 'status'}">${t}</p>` : ''; };

  /* Recientes: favoritos (⭐) arriba y sin límite; el resto, los 8 últimos. */
  const VV_MAX = 8;
  function ordenar(a){
    const f = a.filter(x => x.fav), r = a.filter(x => !x.fav).slice(0, VV_MAX);
    return f.concat(r);
  }
  function dibujarHist(){
    const a = vvHistLeer();
    $('vv_hist').innerHTML = a.length ? `<h3>Videos recientes</h3><div class="vv-chips">${a.map((x, i) => {
      const plat = vrEsc(VV_PLAT[x.p] || x.p);
      const nom = x.t ? vrEsc(x.t) : plat + ' · ' + vrEsc(String(x.id).slice(0, 22));
      const mini = x.img ? `<img class="vv-mini" src="${vrEsc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i class="vv-mini vacia">▶</i>`;
      return `<div class="vv-item${x.fav ? ' fav' : ''}"><button type="button" class="vv-chip" data-i="${i}" title="${nom}">${mini}<span><b>${nom}</b>${x.gone ? '<small>⚠ Ya no está disponible en la plataforma</small>' : x.t ? `<small>${plat}</small>` : ''}</span></button>`
        + `<button type="button" class="vv-fav${x.fav ? ' on' : ''}" data-i="${i}" aria-label="${x.fav ? 'Quitar de favoritos' : 'Marcar como favorito'}" aria-pressed="${x.fav ? 'true' : 'false'}">⭐</button>`
        + `<button type="button" class="vv-del" data-i="${i}" aria-label="Quitar de recientes">✕</button></div>`; }).join('')}</div>
      ${a.some(x => !x.fav) ? `<button type="button" class="btn-sm" id="vv_borrar" style="margin-top:10px;">🗑 Borrar recientes</button>` : ''}` : '';
    document.querySelectorAll('.vv-chip').forEach(b => b.addEventListener('click', () => { $('vv_url').value = a[+b.dataset.i].u; ver(); }));
    document.querySelectorAll('.vv-del').forEach(b => b.addEventListener('click', () => {
      const u = a[+b.dataset.i].u; vvHistGuardar(vvHistLeer().filter(x => x.u !== u)); dibujarHist(); }));
    document.querySelectorAll('.vv-fav').forEach(b => b.addEventListener('click', () => {
      const u = a[+b.dataset.i].u, h = vvHistLeer(), e = h.find(x => x.u === u); if(!e) return;
      if(e.fav) delete e.fav; else e.fav = 1;
      vvHistGuardar(ordenar(h)); dibujarHist(); }));
    const bb = $('vv_borrar'); if(bb) bb.addEventListener('click', () => {
      const nf = a.filter(x => x.fav).length;
      if(confirm(nf ? '¿Borrar los videos recientes? Tus ' + nf + ' favorito(s) se mantienen.' : '¿Borrar todos los videos recientes?')){
        vvHistGuardar(a.filter(x => x.fav)); dibujarHist(); } });
    a.filter(x => !x.inf).forEach(x => completarInfo(x));   // recientes sin datos (incluye los antiguos): se consultan una vez
  }
  /* Busca título, miniatura y formato; los guarda en el reciente. Si el video está en pantalla, ajusta título y formato. */
  const intentados = new Set();   // una consulta por video en cada apertura de la herramienta
  let cola = Promise.resolve();   // de a una consulta a la vez, para no saturar a la plataforma
  function completarInfo(x){
    const v = vvParse(x.u); if(!v || intentados.has(x.u)) return;
    if(x.vert) v.vert = true;
    intentados.add(x.u);
    cola = cola.then(() => vvInfo(v)).then(d => {
      if(d.err && !d.t) return;                               // falla de red o de la plataforma: se reintenta la próxima vez
      const a = vvHistLeer(), e = a.find(y => y.u === x.u); if(!e) return;
      if(d.t) e.t = d.t; if(d.img) e.img = d.img; if(d.gone) e.gone = 1; if(d.vert !== undefined) e.vert = d.vert;
      e.inf = 1;
      vvHistGuardar(a); dibujarHist();
      if(actual && actual.orig === x.u){
        const h = $('vv_titulo'); if(h && d.t) h.textContent = d.t;
        if(e.f === undefined && d.vert !== undefined) aplicarFormato(d.vert ? 'v' : 'h');
      }
    });
  }
  function recordar(v){
    if(v.local) return;
    const h = vvHistLeer(), prev = h.find(x => x.u === v.orig) || {};
    const e = Object.assign({}, prev, { u:v.orig, p:v.plat, id:v.id });
    if(v.vert) e.vert = true;
    vvHistGuardar(ordenar([e].concat(h.filter(x => x.u !== v.orig)))); dibujarHist();
  }
  /* Cambia vertical/horizontal sin recargar el reproductor (el video sigue donde iba). */
  function aplicarFormato(f){
    $('vv_fmt').value = f;
    const w = $('vv_player').querySelector('.vv-wrap');
    if(w){ w.classList.toggle('vv-v', f === 'v'); w.classList.toggle('vv-h', f !== 'v'); }
  }
  function copiar(texto){
    const ok = () => msg('Código copiado. Pégalo en tu página web.', false);
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(texto).then(ok).catch(() => msg('No se pudo copiar automáticamente.', true)); return; }
    try{ const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); ok(); }catch(e){ msg('No se pudo copiar automáticamente.', true); }
  }
  function mostrar(v){
    actual = v;
    subAct = subsDe(v); cues = subAct ? vvParseSubs(subAct.c) : null; ccOn = true;
    const g = v.local ? null : vvHistLeer().find(x => x.u === v.orig);
    const fGuard = g ? (g.f !== undefined ? g.f : (g.vert !== undefined ? (g.vert ? 'v' : 'h') : null)) : (v.vert ? 'v' : null);
    if(fGuard) $('vv_fmt').value = fGuard;
    const vertical = $('vv_fmt').value === 'v';
    const media = v.video
      ? `<video controls playsinline preload="metadata" src="${vrEsc(v.video)}"></video>`
      : `<iframe src="${vrEsc(vvSrcReproductor(v, cfg, !!cues))}" title="Reproductor de video" allow="autoplay; fullscreen; picture-in-picture; encrypted-media; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    const nombre = VV_PLAT[v.plat];
    const tit0 = v.local ? v.id : ((vvHistLeer().find(x => x.u === v.orig) || {}).t || '');
    $('vv_player').innerHTML = `<p class="vv-titulo" id="vv_titulo">${vrEsc(tit0)}</p><div class="vv-wrap ${vertical ? 'vv-v' : 'vv-h'}">${media}<div class="vv-cc" id="vv_cc"></div>
      <div class="vv-ctl"><button type="button" class="vv-ib cc" id="vv_ccbtn" aria-label="Subtítulos" title="Subtítulos (activar / desactivar)">CC</button><button type="button" class="vv-ib" id="vv_fs" aria-label="Pantalla completa con subtítulos" title="Pantalla completa con subtítulos" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button><button type="button" class="vv-ib" id="vv_gear" aria-label="Configurar subtítulos" aria-haspopup="true" aria-expanded="false" title="Configurar subtítulos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>
      <div class="vv-menu" id="vv_menu" role="menu" hidden></div></div>
      <div class="vv-acc">
        ${v.orig && !v.local ? `<a class="btn-sm" href="${vrEsc(v.orig)}" target="_blank" rel="noopener">↗ ${v.video ? 'Abrir archivo' : 'Abrir en ' + nombre}</a>` : ''}
        ${v.descarga ? `<a class="btn-sm" href="${vrEsc(v.descarga)}" target="_blank" rel="noopener" download>⬇ Descargar archivo</a>` : ''}
        ${v.embed ? `<button class="btn-sm" id="vv_copy" type="button">&lt;/&gt; Copiar código para incrustar</button>` : ''}
      </div>
      <p class="proj-msg">${v.local ? 'El video se reproduce solo en este equipo; no se sube a ningún servidor.'
        : v.video ? 'Si el video no se reproduce, revisa que el enlace apunte directo al archivo y que el servidor permita su reproducción.'
        : 'Requiere conexión a internet. Si no carga, el autor desactivó la incrustación o la plataforma lo bloquea: usa «Abrir en ' + nombre + '».'}</p>`;
    const vid = $('vv_player').querySelector('video');
    if(vid) vid.addEventListener('loadedmetadata', () => { if(vid.videoWidth && vid.videoHeight && !(g && g.f !== undefined)) aplicarFormato(vid.videoHeight > vid.videoWidth ? 'v' : 'h'); });
    if(vid) vid.addEventListener('error', () => msg('No se pudo reproducir este archivo (formato no compatible o enlace inválido).', true));
    const bc = $('vv_copy');
    if(bc) bc.addEventListener('click', () => {
      const ratio = $('vv_fmt').value === 'v' ? '9/16' : '16/9';
      copiar(`<iframe src="${v.embed}" style="width:100%;aspect-ratio:${ratio};border:0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`);
    });
    $('vv_fs').addEventListener('click', pantallaCompleta);
    $('vv_ccbtn').addEventListener('click', alternarCC);
    $('vv_gear').addEventListener('click', e => { e.stopPropagation(); if($('vv_menu').hidden) menuAbrir('main'); else menuCerrar(); });
    $('vv_menu').addEventListener('click', menuClick);
    conectarReproductor(v);
  }
  function ver(){
    msg('');
    const v = vvParse($('vv_url').value);
    if(!v){ $('vv_player').innerHTML = ''; actual = null; msg('No reconozco ese enlace. Usa uno de Dailymotion, YouTube, Vimeo, Google Drive o un archivo .mp4/.webm.', true); return; }
    mostrar(v); recordar(v);
  }

  $('vv_ver').addEventListener('click', ver);
  $('vv_url').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); $('vv_url').blur(); ver(); } });
  $('vv_pegar').addEventListener('click', () => {
    if(!(navigator.clipboard && navigator.clipboard.readText)){ msg('Tu navegador no permite pegar automáticamente: pega el enlace en el cuadro y presiona «Ver video».', true); return; }
    navigator.clipboard.readText().then(t => { $('vv_url').value = String(t).trim(); ver(); })
      .catch(() => msg('No se pudo leer el portapapeles: pega el enlace en el cuadro y presiona «Ver video».', true));
  });
  $('vv_file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if(!f) return;
    msg('');
    if(!/^video\//.test(f.type)){ msg('Ese archivo no es un video.', true); return; }
    if(objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(f);
    $('vv_url').value = '';
    mostrar({ plat:'archivo', id:f.name, video:objUrl, local:true });
    e.target.value = '';
  });
  $('vv_fmt').addEventListener('change', () => {
    if(!actual) return;
    aplicarFormato($('vv_fmt').value);
    if(!actual.local){   // la elección manual queda guardada para ese video
      const a = vvHistLeer(), e = a.find(x => x.u === actual.orig);
      if(e){ e.f = $('vv_fmt').value; vvHistGuardar(a); }
    }
  });

  /* ── Subtítulos: botón CC (encender/apagar), ⚙ menú desplegable sobre el video y capa de subtítulos propios ── */
  let cfg = vvCfgLeer(), cues = null, subAct = null, reloj = null, tAhora = null, ytP = null, vimP = null, ccOn = true;
  const memSubs = {};   // subtítulos de esta sesión que no cupieron en el almacenamiento
  const claveSubs = v => v ? (v.local ? 'local:' + v.id : v.orig) : null;
  const subsDe = v => { const k = claveSubs(v); return k ? (memSubs[k] || vvArchLeer().find(x => x.u === k) || null) : null; };
  const sinSync = () => actual && (actual.plat === 'dailymotion' || actual.plat === 'drive');
  const plataformaCC = () => actual && (actual.plat === 'youtube' || actual.plat === 'vimeo');
  const OPC = {
    lang:   ['Idioma', [['es','Español'],['en','Inglés'],['pt','Portugués'],['fr','Francés'],['de','Alemán'],['it','Italiano'],['','El del video']]],
    yt:     ['Tamaño', [[-1,'Pequeño'],[0,'Normal'],[1,'Grande'],[2,'Muy grande'],[3,'Enorme']]],
    tam:    ['Tamaño', [70,85,100,130,160,200,250].map(x => [x, x + ' %'])],
    pos:    ['Altura', [[0,'Abajo del todo'],[6,'Baja'],[12,'Normal'],[20,'Un poco más arriba'],[30,'Media'],[45,'Centro'],[70,'Arriba']]],
    color:  ['Color', [['#ffffff','Blanco'],['#ffe14d','Amarillo'],['#7fe9ff','Celeste'],['#9dff8a','Verde'],['#ffb3d9','Rosado']]],
    fondo:  ['Fondo', [['no','Sin fondo'],['claro','Sombra suave'],['semi','Semitransparente'],['solido','Negro sólido']]],
    fuente: ['Letra', [['sans','Moderna'],['legible','Muy legible'],['angosta','Angosta'],['serif','Clásica'],['mono','Máquina de escribir']]]
  };
  const valor = k => { const o = OPC[k][1].find(x => String(x[0]) === String(cfg[k])); return o ? o[1] : String(cfg[k]); };
  const fila = (attrs, l, extra) => `<button type="button" class="vv-mr" role="menuitem" ${attrs}><span class="l">${l}</span>${extra || ''}</button>`;
  const sub = (k, l) => fila(`data-ir="${k}"`, l || OPC[k][0], `<span class="v">${vrEsc(valor(k))}</span>`);
  const sw = (k, l) => fila(`data-tg="${k}" role="menuitemcheckbox" aria-checked="${cfg[k] ? 'true' : 'false'}"`, l, `<span class="vv-sw${cfg[k] ? ' on' : ''}"></span>`);
  function htmlMenu(pag){
    if(OPC[pag]){
      const [tit, ops] = OPC[pag];
      const t = pag === 'yt' ? 'Tamaño en YouTube' : pag === 'lang' ? 'Idioma preferido' : tit + ' del subtítulo';
      return fila('data-ir="main" data-h="1"', '‹ ' + t)
        + ops.map(([v, l]) => fila(`data-set="${pag}" data-v="${vrEsc(String(v))}" role="menuitemradio" aria-checked="${String(v) === String(cfg[pag])}"`,
            l, '').replace('<span class="l">', `<span class="ck">${String(v) === String(cfg[pag]) ? '✓' : ''}</span><span class="l">`)).join('');
    }
    if(pag === 'sync'){
      const off = ((subAct && subAct.off) || 0).toFixed(1).replace('.', ',');
      return fila('data-ir="main" data-h="1"', '‹ Sincronía')
        + `<div class="vv-msync"><button type="button" data-sync="-0.5">◀ −0,5 s</button><b>${off} s</b><button type="button" data-sync="0.5">+0,5 s ▶</button></div>`
        + `<p class="vv-mn">Si el texto aparece antes que la voz, toca +0,5 s; si llega tarde, −0,5 s.</p>`
        + fila('data-sync="0"', '↺ Volver a 0');
    }
    let h = '';
    if(cues){
      h += fila('data-acc="quitar"', '📄 ' + vrEsc(subAct.n), '<span class="v nx" style="opacity:.85">Quitar ✕</span>');
      h += sub('tam') + sub('pos') + sub('color') + sub('fondo') + sub('fuente') + sw('borde', 'Contorno oscuro') + sw('negrita', 'Negrita');
      h += fila('data-ir="sync"', 'Sincronía', `<span class="v">${((subAct.off || 0)).toFixed(1).replace('.', ',')} s</span>`);
      h += fila('data-acc="reset"', '↺ Restablecer estilo');
      if(sinSync()) h += `<p class="vv-mn warn">⚠ Con ${VV_PLAT[actual.plat]} la app no puede leer el tiempo del video: estos subtítulos no se sincronizan.</p>`;
      else if(memSubs[subAct.u]) h += `<p class="vv-mn">No hubo espacio para guardarlos: valen solo en esta sesión.</p>`;
    } else {
      if(plataformaCC()){
        h += sw('auto', 'Activar al abrir videos') + sub('lang');
        if(actual.plat === 'youtube') h += sub('yt');
        h += `<p class="vv-mn">La posición y el color de los subtítulos de ${VV_PLAT[actual.plat]} los fija la plataforma. Para elegirlos tú, carga un archivo propio.</p><div class="vv-msep"></div>`;
      }
      h += fila('data-acc="cargar"', '📄 Cargar subtítulos (.srt / .vtt)');
      h += `<p class="vv-mn${sinSync() ? ' warn' : ''}">${sinSync() ? '⚠ Con ' + VV_PLAT[actual.plat] + ' los subtítulos propios no se pueden sincronizar: funcionan con YouTube, Vimeo y archivos de video.' : 'Se dibujan encima del video con el tamaño, color y altura que elijas, y quedan guardados para este video.'}</p>`;
    }
    return h;
  }
  let pagina = 'main';
  function menuAbrir(pag){
    const m = $('vv_menu'); if(!m) return;
    pagina = pag; m.innerHTML = htmlMenu(pag); m.hidden = false; m.scrollTop = 0;
    $('vv_gear').classList.add('on'); $('vv_gear').setAttribute('aria-expanded', 'true');
  }
  function menuCerrar(){
    const m = $('vv_menu'); if(!m || m.hidden) return;
    m.hidden = true; $('vv_gear').classList.remove('on'); $('vv_gear').setAttribute('aria-expanded', 'false');
  }
  function refrescarMenu(){ const m = $('vv_menu'); if(m && !m.hidden) menuAbrir(pagina); }
  function guardarCfg(k){
    vvCfgGuardar(cfg); vvEstiloCC($('vv_player'), cfg);
    if(ytP && !cues){
      try{
        if(k === 'yt') ytP.setOption('captions', 'fontSize', +cfg.yt);
        if(k === 'lang' && ccOn && cfg.lang) ytP.setOption('captions', 'track', { languageCode: cfg.lang });
      }catch(e){}
    }
    if(vimP && !cues && k === 'lang' && ccOn && cfg.lang) vimP.enableTextTrack(cfg.lang).catch(() => {});
  }
  function menuClick(e){
    e.stopPropagation();
    const b = e.target.closest('button'); if(!b) return;
    const d = b.dataset;
    if(d.ir){ menuAbrir(d.ir); return; }
    if(d.set){ const k = d.set; cfg[k] = typeof VV_SUBS_DEF[k] === 'number' ? +d.v : d.v; guardarCfg(k); menuAbrir('main'); return; }
    if(d.tg){ cfg[d.tg] = !cfg[d.tg]; guardarCfg(d.tg); refrescarMenu(); return; }
    if(d.sync !== undefined && subAct){
      const n = +d.sync; subAct.off = n ? Math.round(((subAct.off || 0) + n) * 10) / 10 : 0;
      if(!memSubs[subAct.u]){ const a = vvArchLeer(), x = a.find(y => y.u === subAct.u); if(x){ x.off = subAct.off; vvArchGuardar(a); } }
      refrescarMenu(); tick(); return;
    }
    if(d.acc === 'cargar'){ menuCerrar(); $('vs_file').click(); return; }
    if(d.acc === 'quitar'){ quitarSubs(); refrescarMenu(); return; }
    if(d.acc === 'reset'){ ['tam','pos','color','fondo','fuente','borde','negrita'].forEach(k => { cfg[k] = VV_SUBS_DEF[k]; }); guardarCfg('reset'); refrescarMenu(); }
  }
  document.addEventListener('click', e => { if(!e.target.closest('#vv_menu, #vv_gear')) menuCerrar(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') menuCerrar(); });

  function actualizarBotones(){
    const hay = !!(cues && cues.length), cc = $('vv_ccbtn'), fs = $('vv_fs');
    if(fs) fs.hidden = !hay;
    if(cc){ cc.hidden = !(hay || plataformaCC()); cc.classList.toggle('on', ccOn); cc.setAttribute('aria-pressed', ccOn ? 'true' : 'false'); }
    const capa = $('vv_cc'); if(capa) capa.classList.toggle('off', !ccOn);
  }
  /* CC: enciende o apaga los subtítulos que haya (propios o de la plataforma) sin recargar el video. */
  function alternarCC(e){
    e.stopPropagation();
    ccOn = !ccOn;
    if(!cues){
      try{
        if(ytP){ if(ccOn){ ytP.loadModule('captions'); ytP.setOption('captions', 'fontSize', +cfg.yt); if(cfg.lang) ytP.setOption('captions', 'track', { languageCode: cfg.lang }); } else ytP.unloadModule('captions'); }
        if(vimP){ if(ccOn) vimP.enableTextTrack(cfg.lang || 'es').catch(() => vimP.getTextTracks().then(t => t[0] && vimP.enableTextTrack(t[0].language, t[0].kind)).catch(() => {})); else vimP.disableTextTrack().catch(() => {}); }
      }catch(er){}
    }
    actualizarBotones();
  }
  function pintar(txt){
    const cc = $('vv_cc'); if(!cc || cc.dataset.t === txt) return;
    cc.dataset.t = txt; cc.innerHTML = txt ? '<span>' + vrEsc(txt) + '</span>' : '';
  }
  function detener(){ if(reloj) clearInterval(reloj); reloj = null; }
  function tick(){
    if(!$('vv_cc') || !cues){ detener(); return; }
    const t0 = tAhora ? tAhora() : null;
    if(typeof t0 !== 'number' || isNaN(t0)){ pintar(''); return; }
    const t = t0 - ((subAct && subAct.off) || 0), c = cues.find(x => t >= x.a && t <= x.b);
    pintar(c ? c.t : '');
  }
  function arrancar(){ detener(); pintar(''); if(cues && cues.length) reloj = setInterval(tick, 150); }
  /* YouTube: tamaño, idioma y encendido de sus subtítulos (API del reproductor; opciones no documentadas, por eso con try). */
  function aplicarYT(inicio){
    if(!ytP || typeof ytP.setOption !== 'function') return;
    try{
      if(cues || !ccOn){ if(inicio) ytP.unloadModule('captions'); return; }
      if(inicio && cfg.auto) ytP.loadModule('captions');
      ytP.setOption('captions', 'fontSize', +cfg.yt);
      if(inicio && cfg.auto && cfg.lang) ytP.setOption('captions', 'track', { languageCode: cfg.lang });
    }catch(e){}
  }
  function conectarReproductor(v){
    detener(); ytP = null; vimP = null; tAhora = null; ccOn = !!(cues || cfg.auto);
    vvEstiloCC($('vv_player'), cfg);
    const w = $('vv_player').querySelector('.vv-wrap'), vid = w && w.querySelector('video'), ifr = w && w.querySelector('iframe');
    if(vid) tAhora = () => vid.currentTime;
    else if(ifr && v.plat === 'youtube')
      vvCargarApi('yt').then(() => {
        if(!ifr.isConnected) return;
        const p = new YT.Player(ifr, { events:{
          onReady: () => { if(!ifr.isConnected) return; ytP = p; tAhora = () => typeof p.getCurrentTime === 'function' ? p.getCurrentTime() : null; aplicarYT(true); },
          onApiChange: () => { if(ytP === p) aplicarYT(false); } } });
      }).catch(() => {});
    else if(ifr && v.plat === 'vimeo')
      vvCargarApi('vimeo').then(() => {
        if(!ifr.isConnected) return;
        const p = new Vimeo.Player(ifr); let s = 0;
        p.on('timeupdate', d => { s = d.seconds; }); p.on('seeked', d => { s = d.seconds; });
        vimP = p; tAhora = () => s;
        if(cues || !ccOn) p.disableTextTrack().catch(() => {});
      }).catch(() => {});
    actualizarBotones(); arrancar();
  }
  function pantallaCompleta(e){
    if(e) e.stopPropagation();
    if(document.fullscreenElement || document.webkitFullscreenElement){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const w = $('vv_player').querySelector('.vv-wrap'); if(!w) return;
    const rq = w.requestFullscreen || w.webkitRequestFullscreen;
    if(!rq){ msg('Este navegador no permite pantalla completa con subtítulos propios (pasa en iPhone).', true); return; }
    const r = rq.call(w);
    const girar = () => { if(!w.classList.contains('vv-v') && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); };
    if(r && r.then) r.then(girar).catch(() => msg('No se pudo pasar a pantalla completa.', true)); else girar();
  }
  function quitarSubs(){
    if(!subAct) return;
    const k = subAct.u; delete memSubs[k]; vvArchGuardar(vvArchLeer().filter(x => x.u !== k));
    subAct = null; cues = null; detener(); pintar(''); ccOn = !!cfg.auto;
    try{ if(ytP && ccOn){ ytP.loadModule('captions'); ytP.setOption('captions', 'fontSize', +cfg.yt); } if(vimP && ccOn && cfg.lang) vimP.enableTextTrack(cfg.lang).catch(() => {}); }catch(er){}
    actualizarBotones();
  }
  $('vs_file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if(!f || !actual) return;
    if(f.size > 2e6){ msg('Ese archivo es demasiado grande para ser de subtítulos.', true); return; }
    f.text().then(txt => {
      const c = vvParseSubs(txt);
      if(!c.length){ msg('No encontré subtítulos en ese archivo. Usa uno con formato .srt o .vtt.', true); return; }
      const k = claveSubs(actual), ent = { u:k, n:f.name, c:txt, off:0 };
      delete memSubs[k];
      if(!vvArchGuardar([ent].concat(vvArchLeer().filter(x => x.u !== k)))) memSubs[k] = ent;
      subAct = ent; cues = c; ccOn = true; msg('');
      try{ if(ytP) ytP.unloadModule('captions'); if(vimP) vimP.disableTextTrack().catch(() => {}); }catch(er){}   // sin subtítulos dobles
      actualizarBotones(); arrancar(); menuAbrir('main');
    }).catch(() => msg('No se pudo leer el archivo.', true));
  });
  dibujarHist();
}

const RENDERERS = { visorVideo: renderVisorVideo };
