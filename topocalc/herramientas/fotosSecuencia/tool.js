"use strict";
/* Herramienta «Fotos a video» (grupo: Herramientas): Antes/Después con cortina y secuencia de fotos a video
   (avance de obra / time-lapse / pseudo bullet-time). Todo se procesa en el equipo. */
const FS = { fotos:[], modo:'cortina', W:960, H:540, pos:50, vert:true, la:'ANTES', lb:'DESPUÉS', seg:0.4, fade:true, ping:false, fecha:true, orden:'nombre',
  idx:0, play:false, raf:0, rec:false, drag:false, a:null, b:null };
function fsEl(id){ return document.getElementById(id); }
function fsMsg(t, err){ const e = fsEl('fsMsg'); if(e){ e.textContent = t||''; e.className = 'fs-msg' + (err?' err':''); } }
function fsSleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

/* ---------- carga ---------- */
async function fsCargar(files){
  if(!files || !files.length) return; fsPlay(false); fsMsg('Leyendo fotos…'); const nuevas = [];
  for(const f of files){
    try{ const bmp = await createImageBitmap(f, {imageOrientation:'from-image'}); const k = Math.min(1, 1280/Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k); c.getContext('2d').drawImage(bmp,0,0,c.width,c.height); if(bmp.close) bmp.close();
      nuevas.push({name:f.name, t:f.lastModified||0, c}); }catch(e){}
  }
  if(!nuevas.length){ fsMsg('No se pudo leer ninguna imagen.', true); return; }
  FS.fotos = FS.fotos.concat(nuevas); fsOrdenar(); fsInicio();
}
function fsOrdenar(){ FS.fotos.sort((x,y)=> FS.orden === 'fecha' ? (x.t - y.t) || x.name.localeCompare(y.name) : x.name.localeCompare(y.name, undefined, {numeric:true})); }
function fsInicio(){
  const n = FS.fotos.length; fsEl('fsVacio').style.display = n ? 'none' : ''; fsEl('fsCtl').style.display = n ? '' : 'none';
  if(n){ const f0 = FS.fotos[0].c, r = f0.width/f0.height; FS.W = 960; FS.H = Math.round(960/r/2)*2; if(FS.H > 1100){ FS.H = 1080; FS.W = Math.round(1080*r/2)*2; }
    const cv = fsEl('fsCv'); cv.width = FS.W; cv.height = FS.H; }
  fsMiniaturas(); fsInfoFotos(); fsDibuja();
}
function fsInfoFotos(){
  const n = FS.fotos.length; let m = n + (n === 1 ? ' foto' : ' fotos') + ' cargadas.';
  if(FS.modo === 'cortina'){ m = n < 2 ? 'Carga al menos 2 fotos: la 1.ª es el «antes» y la 2.ª el «después» (puedes cambiar el orden con ⇄).' : 'Arrastra sobre la imagen para mover la cortina. Antes = foto 1, Después = foto 2.'; }
  else if(n < 2) m = 'Carga 2 o más fotos para crear la secuencia.';
  fsMsg(m);
}
function fsMiniaturas(){
  const box = fsEl('fsThumbs'); box.innerHTML = '';
  FS.fotos.forEach((f, i)=>{ const d = document.createElement('div'); d.className = 'fs-th' + (FS.modo === 'cortina' ? (i<2?' on':'') : ''); const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    const x = c.getContext('2d'), k = Math.max(64/f.c.width, 48/f.c.height); x.drawImage(f.c, (64-f.c.width*k)/2, (48-f.c.height*k)/2, f.c.width*k, f.c.height*k);
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.title = 'Quitar'; b.addEventListener('click', ()=>{ FS.fotos.splice(i,1); fsPlay(false); fsInicio(); });
    d.appendChild(c); d.appendChild(b); box.appendChild(d); });
}

/* ---------- dibujo ---------- */
function fsCover(ctx, img, W, H){ const k = Math.max(W/img.width, H/img.height); ctx.drawImage(img, (W-img.width*k)/2, (H-img.height*k)/2, img.width*k, img.height*k); }
function fsEtiqueta(ctx, txt, x, y, al){
  if(!txt) return; const s = Math.max(14, Math.round(FS.W*0.026)); ctx.font = '700 ' + s + 'px sans-serif'; const w = ctx.measureText(txt).width + s, h = s*1.6;
  const rx = al === 'r' ? x - w : x; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(rx, y, w, h); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, rx + s/2, y + h/2);
}
function fsCortina(ctx, p, W, H, conEtiq){
  const A = FS.fotos[0].c, B = (FS.fotos[1] || FS.fotos[0]).c; fsCover(ctx, A, W, H); ctx.save(); ctx.beginPath();
  if(FS.vert) ctx.rect(0, 0, W*p, H); else ctx.rect(0, 0, W, H*p); ctx.clip(); fsCover(ctx, B, W, H); ctx.restore();
  /* la foto B (después) está a la izquierda/arriba; A (antes) al fondo */
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, W/320); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; ctx.beginPath();
  if(FS.vert){ ctx.moveTo(W*p, 0); ctx.lineTo(W*p, H); } else { ctx.moveTo(0, H*p); ctx.lineTo(W, H*p); } ctx.stroke(); ctx.shadowBlur = 0;
  const cx = FS.vert ? W*p : W/2, cy = FS.vert ? H/2 : H*p, r = Math.max(14, W/38); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#0A2240'; ctx.font = '700 ' + Math.round(r*1.1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(FS.vert ? '↔' : '↕', cx, cy + 1);
  if(conEtiq){ if(FS.vert){ fsEtiqueta(ctx, FS.lb, 12, 12, 'l'); fsEtiqueta(ctx, FS.la, W-12, 12, 'r'); } else { fsEtiqueta(ctx, FS.lb, 12, 12, 'l'); fsEtiqueta(ctx, FS.la, 12, H-12-Math.max(14, Math.round(W*0.026))*1.6, 'l'); } }
}
function fsSeqFrame(ctx, t){ /* t en fotos (puede ser fraccionario) */
  const n = FS.fotos.length; let seq = n, k = t; if(FS.ping && n > 2) seq = n*2 - 2;
  const idx = i=>{ i = ((i % seq) + seq) % seq; return i < n ? i : seq - i; };
  const i0 = Math.floor(k), fr = k - i0, a = FS.fotos[idx(i0)], b = FS.fotos[idx(i0+1)];
  ctx.clearRect(0,0,FS.W,FS.H); fsCover(ctx, a.c, FS.W, FS.H);
  if(FS.fade && fr > 0.0001){ const w = Math.min(1, Math.max(0, (fr - 0.55)/0.45)); if(w > 0){ ctx.globalAlpha = w; fsCover(ctx, b.c, FS.W, FS.H); ctx.globalAlpha = 1; } }
  if(FS.fecha){ const f = (fr > 0.55 && FS.fade) ? b : a; const d = new Date(f.t); const txt = f.t ? d.toLocaleDateString('es-CL') : f.name.replace(/\.[^.]+$/, ''); fsEtiqueta(ctx, txt, 12, FS.H - 12 - Math.max(14, Math.round(FS.W*0.026))*1.6, 'l'); }
  return seq;
}
function fsDibuja(){
  if(!FS.fotos.length) return; const cv = fsEl('fsCv'), ctx = cv.getContext('2d');
  if(FS.modo === 'cortina') fsCortina(ctx, FS.pos/100, FS.W, FS.H, true); else fsSeqFrame(ctx, FS.idx);
}
function fsPlay(on){
  FS.play = on && FS.fotos.length > 1; cancelAnimationFrame(FS.raf); const b = fsEl('fsPlay'); if(b) b.textContent = FS.play ? '⏸ Pausar' : '▶ Reproducir';
  if(!FS.play) return; const t0 = performance.now(), ctx = fsEl('fsCv').getContext('2d');
  const paso = ()=>{ if(!FS.play) return; const ms = performance.now() - t0;
    if(FS.modo === 'cortina'){ const u = (ms/2400) % 2, p = u < 1 ? u : 2 - u; FS.pos = Math.round(p*100); fsEl('fsPos').value = FS.pos; fsCortina(ctx, p, FS.W, FS.H, true); }
    else { const n = FS.fotos.length, seq = (FS.ping && n > 2) ? n*2-2 : n; FS.idx = (ms/1000/FS.seg) % seq; fsSeqFrame(ctx, FS.idx); }
    FS.raf = requestAnimationFrame(paso); };
  paso();
}

/* ---------- exportar ---------- */
function fsTipo(){ const c = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']; return c.find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || ''; }
function fsEntregar(blob, nombre){
  const f = new File([blob], nombre, {type:blob.type});
  if(navigator.canShare && navigator.canShare({files:[f]})){ navigator.share({files:[f], title:nombre}).catch(()=>fsBajar(blob, nombre)); return; }
  fsBajar(blob, nombre);
}
function fsBajar(blob, nombre){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
function fsFoto(){
  if(!FS.fotos.length) return; fsPlay(false); const cv = fsEl('fsCv'); fsDibuja();
  cv.toBlob(b=>fsEntregar(b, FS.modo === 'cortina' ? 'antes-despues.png' : 'secuencia.png'), 'image/png');
}
async function fsVideo(){
  if(FS.rec || FS.fotos.length < 2){ if(FS.fotos.length < 2) fsMsg('Carga al menos 2 fotos.', true); return; }
  const tipo = fsTipo(); if(!tipo){ fsMsg('Este navegador no puede grabar video.', true); return; }
  fsPlay(false); FS.rec = true; fsEl('fsVid').disabled = true; const cv = fsEl('fsCv'), ctx = cv.getContext('2d'), fps = 30, chunks = [];
  const mr = new MediaRecorder(cv.captureStream(fps), {mimeType:tipo, videoBitsPerSecond:8000000}); mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); };
  const fin = new Promise(r=>{ mr.onstop = r; }); let total, dibuja;
  if(FS.modo === 'cortina'){ total = Math.round(5*fps); dibuja = k=>{ const u = k/total; let p; if(u < .12) p = 0; else if(u < .45) p = (u-.12)/.33; else if(u < .55) p = 1; else if(u < .88) p = 1 - (u-.55)/.33; else p = 0; p = p*p*(3-2*p); fsCortina(ctx, p, FS.W, FS.H, true); }; }
  else { const n = FS.fotos.length, seq = (FS.ping && n > 2) ? n*2-2 : n, dur = Math.max(1, (seq - (FS.ping ? 0 : 1) + 1) * FS.seg); total = Math.round(dur*fps); dibuja = k=>{ const t = k/fps/FS.seg; fsSeqFrame(ctx, Math.min(t, seq - (FS.ping ? 0.0001 : 0.0001))); }; }
  mr.start(); const t0 = performance.now();
  for(let k=0;k<total;k++){ const tk = t0 + k*1000/fps; await new Promise(res=>{ const f = ()=>{ if(performance.now() >= tk) res(); else requestAnimationFrame(f); }; f(); }); dibuja(k); if(k%15 === 0) fsMsg('Grabando video… ' + Math.round(k/total*100) + '%'); }
  await fsSleep(200); mr.stop(); await fin; FS.rec = false; fsEl('fsVid').disabled = false;
  const blob = new Blob(chunks, {type:tipo.split(';')[0]}); fsMsg('Video listo (' + (blob.size/1048576).toFixed(1) + ' MB).');
  fsEntregar(blob, (FS.modo === 'cortina' ? 'antes-despues' : 'secuencia') + (tipo.indexOf('mp4') >= 0 ? '.mp4' : '.webm')); fsDibuja();
}

/* ---------- interfaz ---------- */
const FS_INFO = {
  cortina:'<strong>Antes / Después:</strong> compara dos fotos con una cortina deslizable (ideal para avance de obra o un levantamiento). Exporta una imagen o un video con el barrido animado.',
  secuencia:'<strong>Secuencia a video:</strong> convierte varias fotos en un video (time-lapse de obra). Con fotos tomadas alrededor de un sujeto sale un efecto «bullet-time» simple. Se ordenan por nombre o por fecha.'
};
const FS_CSS = `
.fs-wrap{display:flex; flex-direction:column; gap:12px; max-width:720px;}
.fs-vis{position:relative; background:var(--paper-sunken); border:1px solid var(--line); border-radius:var(--radius-md); overflow:hidden; display:flex; align-items:center; justify-content:center; min-height:200px;}
.fs-vis canvas{display:block; width:100%; height:auto; max-height:60vh; object-fit:contain; touch-action:none;}
.fs-vacio{position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:16px; text-align:center; color:var(--ink-soft); font-size:13px;}
.fs-row{display:flex; flex-wrap:wrap; gap:8px; align-items:center;}
.fs-row label{font-size:12px; color:var(--ink-soft); display:flex; flex-direction:column; gap:3px; flex:1 1 140px; min-width:120px;}
.fs-row input[type=range]{width:100%;} .fs-row input[type=text], .fs-row select{padding:6px 8px; border:1px solid var(--line); border-radius:var(--radius-sm); font-size:13px; width:100%; box-sizing:border-box;}
.fs-tabs{display:flex; gap:6px;} .fs-tabs .btn-sm{flex:1 1 auto;} .fs-tabs .on{background:var(--ink); color:var(--paper); border-color:var(--ink);}
.fs-pri{background:var(--accent); color:var(--accent-ink); border-color:var(--accent);}
.fs-msg{font-size:12.5px; color:var(--ink-soft); min-height:1.2em;} .fs-msg.err{color:var(--danger);}
.fs-info{font-size:12.5px; color:var(--ink-soft); background:var(--blueprint-soft); border-radius:var(--radius-sm); padding:8px 10px;}
.fs-thumbs{display:flex; gap:6px; overflow-x:auto; padding:2px 0;} .fs-th{position:relative; flex:0 0 auto; border:2px solid transparent; border-radius:6px; overflow:hidden;} .fs-th.on{border-color:var(--accent);}
.fs-th canvas{display:block;} .fs-th button{position:absolute; top:0; right:0; width:20px; height:20px; border:0; background:rgba(0,0,0,.6); color:#fff; font-size:14px; line-height:1; cursor:pointer;}
`;
function fsSel(m){
  FS.modo = m; fsPlay(false); document.querySelectorAll('#fsTabs .btn-sm').forEach(b=>b.classList.toggle('on', b.dataset.m === m)); fsEl('fsInfo').innerHTML = FS_INFO[m];
  fsEl('fsBoxC').style.display = m === 'cortina' ? '' : 'none'; fsEl('fsBoxS').style.display = m === 'secuencia' ? '' : 'none'; fsEl('fsPos').parentNode.style.display = m === 'cortina' ? '' : 'none';
  if(FS.fotos.length){ fsMiniaturas(); fsInfoFotos(); fsDibuja(); }
}
function fsInit(){
  const f = fsEl('fsFile'); fsEl('fsPick').addEventListener('click', ()=>f.click()); fsEl('fsPick2').addEventListener('click', ()=>f.click());
  f.addEventListener('change', ()=>{ fsCargar(Array.from(f.files)); f.value = ''; });
  document.querySelectorAll('#fsTabs .btn-sm').forEach(b=>b.addEventListener('click', ()=>fsSel(b.dataset.m)));
  fsEl('fsPos').addEventListener('input', e=>{ FS.pos = +e.target.value; fsPlay(false); fsDibuja(); });
  fsEl('fsDir').addEventListener('change', e=>{ FS.vert = e.target.value === 'v'; fsDibuja(); });
  fsEl('fsLa').addEventListener('input', e=>{ FS.la = e.target.value; fsDibuja(); }); fsEl('fsLb').addEventListener('input', e=>{ FS.lb = e.target.value; fsDibuja(); });
  fsEl('fsSwap').addEventListener('click', ()=>{ if(FS.fotos.length > 1){ const t = FS.fotos[0]; FS.fotos[0] = FS.fotos[1]; FS.fotos[1] = t; fsMiniaturas(); fsDibuja(); } });
  fsEl('fsSeg').addEventListener('input', e=>{ FS.seg = +e.target.value; fsEl('fsSegv').textContent = FS.seg.toFixed(2) + ' s'; });
  fsEl('fsFade').addEventListener('change', e=>{ FS.fade = e.target.checked; }); fsEl('fsPing').addEventListener('change', e=>{ FS.ping = e.target.checked; });
  fsEl('fsFecha').addEventListener('change', e=>{ FS.fecha = e.target.checked; fsDibuja(); });
  fsEl('fsOrden').addEventListener('change', e=>{ FS.orden = e.target.value; fsOrdenar(); fsMiniaturas(); fsDibuja(); });
  fsEl('fsPlay').addEventListener('click', ()=>fsPlay(!FS.play)); fsEl('fsVid').addEventListener('click', fsVideo); fsEl('fsFoto').addEventListener('click', fsFoto);
  const cv = fsEl('fsCv'), mueve = e=>{ if(FS.modo !== 'cortina' || !FS.drag) return; const rc = cv.getBoundingClientRect(); const p = FS.vert ? (e.clientX-rc.left)/rc.width : (e.clientY-rc.top)/rc.height; FS.pos = Math.round(Math.max(0, Math.min(1, p))*100); fsEl('fsPos').value = FS.pos; fsDibuja(); };
  cv.addEventListener('pointerdown', e=>{ FS.drag = true; fsPlay(false); cv.setPointerCapture(e.pointerId); mueve(e); }); cv.addEventListener('pointermove', mueve);
  const up = ()=>{ FS.drag = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  fsSel('cortina');
}
function renderFotosSecuencia(){
  const body = `<style>${FS_CSS}</style>
  <div class="fs-wrap">
    <div class="fs-tabs" id="fsTabs"><button type="button" class="btn-sm on" data-m="cortina">◐ Antes / Después</button><button type="button" class="btn-sm" data-m="secuencia">🎞 Secuencia a video</button></div>
    <div class="fs-info" id="fsInfo"></div>
    <div class="fs-vis"><canvas id="fsCv" width="960" height="540" aria-label="Vista previa"></canvas>
      <div class="fs-vacio" id="fsVacio"><span>Elige las fotos de tu galería (2 o más).</span><button type="button" class="btn-sm fs-pri" id="fsPick">🖼 Elegir fotos</button></div></div>
    <input type="file" id="fsFile" accept="image/*" multiple hidden>
    <small id="fsMsg" class="fs-msg" aria-live="polite"></small>
    <div id="fsCtl" style="display:none">
      <div class="fs-thumbs" id="fsThumbs"></div>
      <div id="fsBoxC"><div class="fs-row"><label>Posición de la cortina<input type="range" id="fsPos" min="0" max="100" value="50"></label>
        <label>Dirección<select id="fsDir"><option value="v">Vertical (izq./der.)</option><option value="h">Horizontal (arriba/abajo)</option></select></label></div>
        <div class="fs-row" style="margin-top:6px"><label>Etiqueta «antes»<input type="text" id="fsLa" value="ANTES" maxlength="24"></label><label>Etiqueta «después»<input type="text" id="fsLb" value="DESPUÉS" maxlength="24"></label>
        <button type="button" class="btn-sm" id="fsSwap" title="Intercambiar antes y después">⇄</button></div></div>
      <div id="fsBoxS"><div class="fs-row"><label>Segundos por foto <b id="fsSegv">0.40 s</b><input type="range" id="fsSeg" min="0.05" max="3" step="0.05" value="0.4"></label>
        <label>Orden<select id="fsOrden"><option value="nombre">Por nombre</option><option value="fecha">Por fecha</option></select></label></div>
        <div class="fs-row" style="margin-top:6px"><label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="fsFade" checked style="width:auto"> Fundido</label>
        <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="fsPing" style="width:auto"> Ida y vuelta</label>
        <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="fsFecha" checked style="width:auto"> Fecha</label></div></div>
      <div class="fs-row" style="margin-top:8px"><button type="button" class="btn-sm" id="fsPlay">▶ Reproducir</button><button type="button" class="btn-sm fs-pri" id="fsVid">🎬 Guardar video</button>
        <button type="button" class="btn-sm" id="fsFoto">🖼 Guardar imagen</button><button type="button" class="btn-sm" id="fsPick2">＋ Más fotos</button></div>
    </div>
  </div>`;
  toolShell('fotosSecuencia', 'Compara <strong>antes y después</strong> con una cortina deslizable, o convierte varias fotos en un <strong>video</strong> (avance de obra, time-lapse). Todo se procesa en tu equipo.', body);
  const ab = document.querySelector('.tool-view .action-bar'); if(ab) ab.style.display = 'none';
  fsInit();
}
const RENDERERS = { fotosSecuencia: renderFotosSecuencia };
