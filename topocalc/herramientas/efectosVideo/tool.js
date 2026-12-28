"use strict";
/* Herramienta «Efectos de video» (grupo: Herramientas): a partir de un video (de la galería o grabado con la cámara del teléfono)
   crea Estelas de luz, Cinemagraph, Congelar sujeto e Hiperlapse estabilizado. Todo se procesa en el equipo.
   Los cuadros resultantes se guardan como JPEG en memoria (EV.out) y luego se reproducen o se graban a video. */
const EV = { vid:null, dur:0, W:0, H:0, modo:'estela', t:0, mask:null, hasMask:false, brush:30, erase:false, edit:false, out:[], fps:15,
  play:false, busy:false, raf:0, rec:false, fr:null, stab:true, vel:8, dec:92, loopL:2, ping:true, fpsS:8, cancel:false };
const EV_MAX = 640;
function evEl(id){ return document.getElementById(id); }
function evMsg(t, err){ const e = evEl('evMsg'); if(e){ e.textContent = t||''; e.className = 'ev-msg' + (err?' err':''); } }
function evSleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function evBlob(c){ return new Promise(r=>c.toBlob(r, 'image/jpeg', .86)); }
function evCanvas(){ const c = document.createElement('canvas'); c.width = EV.W; c.height = EV.H; return c; }

/* ---------- carga y extracción de cuadros ---------- */
function evSeek(t){
  return new Promise(res=>{ const v = EV.vid, T = Math.max(0, Math.min(t, EV.dur - 0.05)); let ok = false;
    const f = ()=>{ if(ok) return; ok = true; v.removeEventListener('seeked', f); res(); };
    if(Math.abs(v.currentTime - T) < 0.002){ res(); return; }
    v.addEventListener('seeked', f); setTimeout(f, 4000); v.currentTime = T; });
}
async function evCuadro(t){ await evSeek(t); const c = evCanvas(); c.getContext('2d').drawImage(EV.vid, 0, 0, EV.W, EV.H); return c; }
async function evCargar(file){
  if(!file) return; evPlay(false); EV.out = []; evMsg('Leyendo el video…');
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try{
    await new Promise((res, rej)=>{ v.onloadedmetadata = res; v.onerror = ()=>rej(new Error('formato no compatible')); });
    if(!isFinite(v.duration)){ await new Promise(r=>{ const f = ()=>{ v.removeEventListener('timeupdate', f); r(); }; v.addEventListener('timeupdate', f); setTimeout(r, 3000); v.currentTime = 1e7; }); }
    if(!isFinite(v.duration) || v.duration <= 0) throw new Error('no se pudo leer la duración');
    EV.vid = v; EV.dur = v.duration; const k = Math.min(1, EV_MAX/Math.max(v.videoWidth, v.videoHeight));
    EV.W = Math.max(2, Math.round(v.videoWidth*k)); EV.H = Math.max(2, Math.round(v.videoHeight*k)); EV.W -= EV.W%2; EV.H -= EV.H%2;
    EV.mask = new Uint8Array(EV.W*EV.H); EV.hasMask = false; EV.t = 0;
    const cv = evEl('evCv'); cv.width = EV.W; cv.height = EV.H;
    evEl('evVacio').style.display = 'none'; evEl('evCtl').style.display = '';
    const s = evEl('evT'); s.max = Math.max(1, Math.floor(EV.dur*10)); s.value = 0;
    evMsg('Video cargado (' + EV.dur.toFixed(1) + ' s). Elige un efecto y pulsa «Crear efecto».');
    await evMostrar();
  }catch(e){ evMsg('No se pudo abrir el video: ' + (e && e.message ? e.message : e), true); }
}
async function evMostrar(){
  if(!EV.vid) return; EV.fr = await evCuadro(EV.t); const cv = evEl('evCv'), ctx = cv.getContext('2d'); ctx.drawImage(EV.fr, 0, 0);
  if(EV.hasMask && (EV.modo === 'cine' || EV.modo === 'freeze')){ const o = ctx.getImageData(0,0,EV.W,EV.H), d = o.data, m = EV.mask;
    for(let i=0;i<m.length;i++) if(m[i]){ const j=i*4; d[j]=d[j]*0.45+212*0.55; d[j+1]=d[j+1]*0.45+154*0.55; d[j+2]=d[j+2]*0.45+106*0.55; } ctx.putImageData(o,0,0); }
}

/* ---------- máscara ---------- */
function evMaskCanvas(){
  const W = EV.W, H = EV.H, c = evCanvas(), x = c.getContext('2d'), id = x.createImageData(W,H);
  for(let i=0;i<W*H;i++){ const j=i*4; id.data[j]=255; id.data[j+1]=255; id.data[j+2]=255; id.data[j+3]=EV.mask[i] ? 255 : 0; }
  x.putImageData(id,0,0); const f = evCanvas(), fx = f.getContext('2d'); if('filter' in fx) fx.filter = 'blur(3px)'; fx.drawImage(c,0,0); return f;
}
function evEnmascarar(fr, mk){ const t = evCanvas(), x = t.getContext('2d'); x.drawImage(fr,0,0); x.globalCompositeOperation = 'destination-in'; x.drawImage(mk,0,0); return t; }
function evPincel(e){
  const cv = evEl('evCv'), rc = cv.getBoundingClientRect(), W = EV.W, H = EV.H;
  const x = (e.clientX-rc.left)*W/rc.width, y = (e.clientY-rc.top)*H/rc.height, r = EV.brush*W/rc.width, r2 = r*r;
  const x0 = Math.max(0,Math.floor(x-r)), x1 = Math.min(W-1,Math.ceil(x+r)), y0 = Math.max(0,Math.floor(y-r)), y1 = Math.min(H-1,Math.ceil(y+r));
  for(let yy=y0;yy<=y1;yy++) for(let xx=x0;xx<=x1;xx++){ const dx=xx-x, dy=yy-y; if(dx*dx+dy*dy<=r2) EV.mask[yy*W+xx] = EV.erase ? 0 : 1; }
  EV.hasMask = EV.mask.some(v=>v); evPintar();
}
function evPintar(){ if(!EV.fr) return; const ctx = evEl('evCv').getContext('2d'); ctx.drawImage(EV.fr,0,0);
  if(EV.hasMask){ const o = ctx.getImageData(0,0,EV.W,EV.H), d = o.data, m = EV.mask; for(let i=0;i<m.length;i++) if(m[i]){ const j=i*4; d[j]=d[j]*0.45+212*0.55; d[j+1]=d[j+1]*0.45+154*0.55; d[j+2]=d[j+2]*0.45+106*0.55; } ctx.putImageData(o,0,0); } }

/* ---------- efectos ---------- */
async function evEstela(){
  const n = Math.min(150, Math.max(2, Math.floor(EV.dur*EV.fpsS))), dt = EV.dur/n, dec = EV.dec/100, acc = evCanvas(), ax = acc.getContext('2d'); EV.out = [];
  for(let i=0;i<n && !EV.cancel;i++){
    const f = await evCuadro(i*dt);
    if(i === 0) ax.drawImage(f,0,0); else { ax.globalCompositeOperation = 'source-over'; ax.fillStyle = 'rgba(0,0,0,' + (1-dec) + ')'; ax.fillRect(0,0,EV.W,EV.H); ax.globalCompositeOperation = 'lighten'; ax.drawImage(f,0,0); }
    ax.globalCompositeOperation = 'source-over'; EV.out.push(await evBlob(acc)); evMsg('Procesando estelas… ' + Math.round((i+1)/n*100) + '%'); }
  EV.fps = 15;
}
async function evCine(){
  if(!EV.hasMask){ evMsg('Primero pinta con el dedo la zona que debe moverse (agua, humo, pelo…).', true); return false; }
  const fps = 12, n = Math.max(4, Math.round(EV.loopL*fps)), t0 = EV.t, fr = []; EV.out = [];
  for(let i=0;i<n && !EV.cancel;i++){ fr.push(await evCuadro(Math.min(t0 + i/fps, EV.dur-0.06))); evMsg('Leyendo cuadros… ' + Math.round((i+1)/n*50) + '%'); }
  const mk = evMaskCanvas(), seq = []; for(let i=0;i<n;i++) seq.push(i); if(EV.ping) for(let i=n-2;i>0;i--) seq.push(i);
  for(let k=0;k<seq.length && !EV.cancel;k++){ const c = evCanvas(), x = c.getContext('2d'); x.drawImage(fr[0],0,0); x.drawImage(evEnmascarar(fr[seq[k]], mk),0,0); EV.out.push(await evBlob(c)); evMsg('Componiendo… ' + (50+Math.round((k+1)/seq.length*50)) + '%'); }
  EV.fps = fps; return true;
}
async function evFreeze(){
  if(!EV.hasMask){ evMsg('Primero pinta con el dedo el sujeto que se congelará (en el momento elegido de la línea de tiempo).', true); return false; }
  const fps = 12, tMax = Math.min(EV.dur, 8), n = Math.max(4, Math.floor(tMax*fps)), fi = Math.min(n-1, Math.max(0, Math.round(EV.t*fps))), fr = []; EV.out = [];
  for(let i=0;i<n && !EV.cancel;i++){ fr.push(await evCuadro(Math.min(i/fps, EV.dur-0.06))); evMsg('Leyendo cuadros… ' + Math.round((i+1)/n*50) + '%'); }
  const sub = evEnmascarar(fr[fi], evMaskCanvas());
  for(let i=0;i<n && !EV.cancel;i++){ const c = evCanvas(), x = c.getContext('2d'); x.drawImage(fr[i],0,0); if(i >= fi) x.drawImage(sub,0,0); EV.out.push(await evBlob(c)); evMsg('Componiendo… ' + (50+Math.round((i+1)/n*50)) + '%'); }
  EV.fps = fps; return true;
}
function evGris(c){ const s = document.createElement('canvas'); s.width = 128; s.height = 72; const x = s.getContext('2d'); x.drawImage(c,0,0,128,72);
  const d = x.getImageData(0,0,128,72).data, g = new Uint8Array(128*72); for(let i=0;i<g.length;i++) g[i] = (d[i*4]*77 + d[i*4+1]*150 + d[i*4+2]*29) >> 8; return g; }
function evDesplaza(a, b){
  const w = 128, h = 72, R = 7, m = R+1; let best = 1e18, bx = 0, by = 0;
  for(let dy=-R;dy<=R;dy++) for(let dx=-R;dx<=R;dx++){ let s = 0;
    for(let y=m;y<h-m;y+=2){ const ya = (y+dy)*w, yb = y*w; for(let x=m;x<w-m;x+=2) s += Math.abs(a[ya+x+dx] - b[yb+x]); }
    if(s < best){ best = s; bx = dx; by = dy; } }
  return [bx, by];
}
async function evHiper(){
  const step = EV.vel/30, n = Math.min(450, Math.max(2, Math.floor((EV.dur-0.1)/step))), raw = [], grises = []; EV.out = [];
  for(let j=0;j<n && !EV.cancel;j++){ const f = await evCuadro(j*step); raw.push(await evBlob(f)); if(EV.stab) grises.push(evGris(f)); evMsg('Leyendo cuadros… ' + Math.round((j+1)/n*(EV.stab?60:100)) + '%'); }
  if(!EV.stab){ EV.out = raw; EV.fps = 30; return; }
  const P = [[0,0]]; for(let j=1;j<n;j++){ const s = evDesplaza(grises[j-1], grises[j]); P.push([P[j-1][0]+s[0], P[j-1][1]+s[1]]); }
  const k = 12, sx = EV.W/128, sy = EV.H/72, zoom = 1.14, lim = EV.W*0.06;
  for(let j=0;j<n && !EV.cancel;j++){
    let ax = 0, ay = 0, c = 0; for(let q=Math.max(0,j-k); q<=Math.min(n-1,j+k); q++){ ax += P[q][0]; ay += P[q][1]; c++; } ax /= c; ay /= c;
    const cx = Math.max(-lim, Math.min(lim, (P[j][0]-ax)*sx)), cy = Math.max(-lim, Math.min(lim, (P[j][1]-ay)*sy));
    const bmp = await createImageBitmap(raw[j]), o = evCanvas(), x = o.getContext('2d');
    x.setTransform(zoom,0,0,zoom, EV.W/2*(1-zoom)+cx, EV.H/2*(1-zoom)+cy); x.drawImage(bmp,0,0); x.setTransform(1,0,0,1,0,0); if(bmp.close) bmp.close();
    EV.out.push(await evBlob(o)); evMsg('Estabilizando… ' + (60+Math.round((j+1)/n*40)) + '%'); }
  EV.fps = 30;
}
async function evCrear(){
  if(!EV.vid || EV.busy) return; EV.busy = true; EV.cancel = false; evPlay(false); EV.edit = false; evEditUI(); evEl('evCrear').disabled = true;
  try{
    let ok = true; const t0 = performance.now();
    if(EV.modo === 'estela') await evEstela(); else if(EV.modo === 'cine') ok = await evCine(); else if(EV.modo === 'freeze') ok = await evFreeze(); else await evHiper();
    if(ok !== false && EV.out.length){ evMsg('Listo: ' + EV.out.length + ' cuadros en ' + ((performance.now()-t0)/1000).toFixed(1) + ' s. Reproduciendo… guarda el video o la foto.'); evPlay(true); }
  }catch(e){ evMsg('Error al procesar: ' + (e && e.message ? e.message : e), true); }
  EV.busy = false; evEl('evCrear').disabled = false;
}

/* ---------- reproducción y exportación ---------- */
function evPlay(on){
  EV.play = on && EV.out.length > 0; cancelAnimationFrame(EV.raf); const b = evEl('evPlay'); if(b) b.textContent = EV.play ? '⏸ Pausar' : '▶ Reproducir';
  if(!EV.play) return; const cv = evEl('evCv'), ctx = cv.getContext('2d'); let t0 = performance.now(), last = -1, lock = false;
  const paso = ()=>{ if(!EV.play) return; const i = Math.floor((performance.now()-t0)/1000*EV.fps) % EV.out.length;
    if(i !== last && !lock){ lock = true; last = i; createImageBitmap(EV.out[i]).then(b=>{ ctx.drawImage(b,0,0,EV.W,EV.H); if(b.close) b.close(); lock = false; }); }
    EV.raf = requestAnimationFrame(paso); };
  paso();
}
function evTipo(){ const c = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']; return c.find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || ''; }
function evEntregar(blob, nombre){
  const f = new File([blob], nombre, {type:blob.type});
  if(navigator.canShare && navigator.canShare({files:[f]})){ navigator.share({files:[f], title:nombre}).catch(()=>evBajar(blob, nombre)); return; }
  evBajar(blob, nombre);
}
function evBajar(blob, nombre){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
async function evVideo(){
  if(!EV.out.length){ evMsg('Primero crea el efecto.', true); return; } if(EV.rec) return;
  const tipo = evTipo(); if(!tipo){ evMsg('Este navegador no puede grabar video.', true); return; }
  evPlay(false); EV.rec = true; const cv = evEl('evCv'), ctx = cv.getContext('2d'), chunks = [], st = cv.captureStream(EV.fps), mr = new MediaRecorder(st, {mimeType:tipo, videoBitsPerSecond:6000000});
  mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); }; const fin = new Promise(r=>{ mr.onstop = r; });
  const reps = EV.modo === 'cine' ? Math.max(1, Math.ceil(4/(EV.out.length/EV.fps))) : 1, total = EV.out.length*reps; mr.start(); const t0 = performance.now();
  for(let k=0;k<total;k++){ const tk = t0 + k*1000/EV.fps; await new Promise(res=>{ const f = ()=>{ if(performance.now() >= tk) res(); else requestAnimationFrame(f); }; f(); });
    const b = await createImageBitmap(EV.out[k % EV.out.length]); ctx.drawImage(b,0,0,EV.W,EV.H); if(b.close) b.close(); if(k%10 === 0) evMsg('Guardando video… ' + Math.round(k/total*100) + '%'); }
  await evSleep(200); mr.stop(); await fin; EV.rec = false;
  const blob = new Blob(chunks, {type:tipo.split(';')[0]}); evMsg('Video listo (' + (blob.size/1048576).toFixed(1) + ' MB).');
  evEntregar(blob, 'efecto-' + EV.modo + (tipo.indexOf('mp4') >= 0 ? '.mp4' : '.webm')); evPlay(true);
}
function evFoto(){ if(!EV.out.length){ evMsg('Primero crea el efecto.', true); return; } const i = EV.modo === 'estela' ? EV.out.length-1 : 0; evEntregar(EV.out[i], 'efecto-' + EV.modo + '.jpg'); }

/* ---------- interfaz ---------- */
const EV_INFO = {
  estela:'<strong>Estelas de luz:</strong> los puntos brillantes dejan su recorrido (autos de noche, luces, estrellas). Usa trípode o apoya el teléfono; la cámara debe estar quieta.',
  cine:'<strong>Cinemagraph:</strong> foto fija con una sola zona en movimiento. Elige el instante de inicio en la línea de tiempo, pinta la zona que se mueve y ajusta el largo del loop. Cámara quieta.',
  freeze:'<strong>Congelar sujeto:</strong> en el instante que elijas, el sujeto queda detenido y el resto del video sigue. Cámara quieta; pinta el sujeto sobre ese cuadro.',
  hiper:'<strong>Hiperlapse:</strong> acelera un video grabado caminando o en auto y, si lo activas, estabiliza el temblor (recorta un poco los bordes).'
};
const EV_CSS = `
.ev-wrap{display:flex; flex-direction:column; gap:12px; max-width:720px;}
.ev-vis{position:relative; background:var(--paper-sunken); border:1px solid var(--line); border-radius:var(--radius-md); overflow:hidden; display:flex; align-items:center; justify-content:center; min-height:200px;}
.ev-vis canvas{display:block; width:100%; height:auto; max-height:60vh; object-fit:contain;}
.ev-vacio{position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:16px; text-align:center; color:var(--ink-soft); font-size:13px;}
.ev-row{display:flex; flex-wrap:wrap; gap:8px; align-items:center;}
.ev-row label{font-size:12px; color:var(--ink-soft); display:flex; flex-direction:column; gap:3px; flex:1 1 140px; min-width:120px;}
.ev-row input[type=range]{width:100%;}
.ev-tabs{display:flex; gap:6px; flex-wrap:wrap;} .ev-tabs .btn-sm{flex:1 1 auto;} .ev-tabs .on{background:var(--ink); color:var(--paper); border-color:var(--ink);}
.ev-pri{background:var(--accent); color:var(--accent-ink); border-color:var(--accent);}
.ev-msg{font-size:12.5px; color:var(--ink-soft); min-height:1.2em;} .ev-msg.err{color:var(--danger);}
.ev-info{font-size:12.5px; color:var(--ink-soft); background:var(--blueprint-soft); border-radius:var(--radius-sm); padding:8px 10px;}
`;
function evEditUI(){
  const b = evEl('evEdit'), br = evEl('evBrushBox'); if(b) b.textContent = EV.edit ? '✔ Listo' : '✏️ Pintar zona'; if(br) br.style.display = EV.edit ? '' : 'none';
  const cv = evEl('evCv'); if(cv) cv.style.touchAction = EV.edit ? 'none' : 'auto';
}
function evSel(id){
  EV.modo = id; document.querySelectorAll('#evTabs .btn-sm').forEach(b=>b.classList.toggle('on', b.dataset.m === id)); evEl('evInfo').innerHTML = EV_INFO[id];
  const sh = (el, v)=>{ evEl(el).style.display = v ? '' : 'none'; };
  sh('evBoxEstela', id==='estela'); sh('evBoxCine', id==='cine'); sh('evBoxHiper', id==='hiper'); sh('evBoxT', id==='cine' || id==='freeze'); sh('evPaint', id==='cine' || id==='freeze');
  EV.out = []; evPlay(false); EV.edit = false; evEditUI(); if(EV.vid) evMostrar();
}
function evInit(){
  const f = evEl('evFile'), c = evEl('evCam');
  evEl('evPick').addEventListener('click', ()=>f.click()); evEl('evPick2').addEventListener('click', ()=>f.click()); evEl('evPickCam').addEventListener('click', ()=>c.click());
  f.addEventListener('change', ()=>{ evCargar(f.files[0]); f.value = ''; }); c.addEventListener('change', ()=>{ evCargar(c.files[0]); c.value = ''; });
  document.querySelectorAll('#evTabs .btn-sm').forEach(b=>b.addEventListener('click', ()=>evSel(b.dataset.m)));
  evEl('evT').addEventListener('input', e=>{ EV.t = e.target.value/10; evEl('evTv').textContent = EV.t.toFixed(1) + ' s'; if(!EV.busy){ evPlay(false); clearTimeout(EV._tm); EV._tm = setTimeout(evMostrar, 120); } });
  evEl('evFps').addEventListener('input', e=>{ EV.fpsS = +e.target.value; evEl('evFpsv').textContent = EV.fpsS + ' /s'; });
  evEl('evDec').addEventListener('input', e=>{ EV.dec = +e.target.value; evEl('evDecv').textContent = EV.dec >= 100 ? 'permanente' : EV.dec + '%'; });
  evEl('evLoop').addEventListener('input', e=>{ EV.loopL = +e.target.value; evEl('evLoopv').textContent = EV.loopL + ' s'; });
  evEl('evPing').addEventListener('change', e=>{ EV.ping = e.target.checked; });
  evEl('evVel').addEventListener('input', e=>{ EV.vel = +e.target.value; evEl('evVelv').textContent = '×' + EV.vel; });
  evEl('evStab').addEventListener('change', e=>{ EV.stab = e.target.checked; });
  evEl('evEdit').addEventListener('click', ()=>{ if(!EV.vid) return; EV.edit = !EV.edit; evPlay(false); evEditUI(); if(EV.edit) evMostrar(); });
  evEl('evBrush').addEventListener('input', e=>{ EV.brush = +e.target.value; });
  evEl('evErase').addEventListener('click', e=>{ EV.erase = !EV.erase; e.target.classList.toggle('on', EV.erase); e.target.textContent = EV.erase ? '🧽 Borrando' : '🧽 Borrar'; });
  evEl('evClear').addEventListener('click', ()=>{ if(EV.mask){ EV.mask.fill(0); EV.hasMask = false; evPintar(); } });
  evEl('evCrear').addEventListener('click', evCrear); evEl('evPlay').addEventListener('click', ()=>evPlay(!EV.play));
  evEl('evVid').addEventListener('click', evVideo); evEl('evFoto').addEventListener('click', evFoto);
  const cv = evEl('evCv'); let down = false;
  cv.addEventListener('pointerdown', e=>{ if(!EV.edit) return; down = true; cv.setPointerCapture(e.pointerId); evPincel(e); });
  cv.addEventListener('pointermove', e=>{ if(EV.edit && down) evPincel(e); });
  const up = ()=>{ down = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  evSel('estela');
}
function renderEfectosVideo(){
  const body = `<style>${EV_CSS}</style>
  <div class="ev-wrap">
    <div class="ev-tabs" id="evTabs">
      <button type="button" class="btn-sm on" data-m="estela">✨ Estelas de luz</button><button type="button" class="btn-sm" data-m="cine">🌊 Cinemagraph</button>
      <button type="button" class="btn-sm" data-m="freeze">❄ Congelar sujeto</button><button type="button" class="btn-sm" data-m="hiper">⏩ Hiperlapse</button>
    </div>
    <div class="ev-info" id="evInfo"></div>
    <div class="ev-vis"><canvas id="evCv" width="640" height="360" aria-label="Vista previa"></canvas>
      <div class="ev-vacio" id="evVacio"><span>Elige un video de tu galería o grábalo con la cámara del teléfono.</span>
        <button type="button" class="btn-sm ev-pri" id="evPick">🎞 Elegir video</button><button type="button" class="btn-sm" id="evPickCam">📹 Grabar con la cámara</button></div></div>
    <input type="file" id="evFile" accept="video/*" hidden><input type="file" id="evCam" accept="video/*" capture="environment" hidden>
    <small id="evMsg" class="ev-msg" aria-live="polite"></small>
    <div id="evCtl" style="display:none">
      <div class="ev-row" id="evBoxT"><label>Instante en el video <b id="evTv">0.0 s</b><input type="range" id="evT" min="0" max="10" value="0"></label></div>
      <div class="ev-row" id="evBoxEstela"><label>Cuadros por segundo <b id="evFpsv">8 /s</b><input type="range" id="evFps" min="3" max="15" value="8"></label>
        <label>Persistencia de la estela <b id="evDecv">92%</b><input type="range" id="evDec" min="60" max="100" value="92"></label></div>
      <div class="ev-row" id="evBoxCine"><label>Largo del loop <b id="evLoopv">2 s</b><input type="range" id="evLoop" min="1" max="4" step="0.5" value="2"></label>
        <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="evPing" checked style="width:auto"> Ida y vuelta (sin salto)</label></div>
      <div class="ev-row" id="evBoxHiper"><label>Velocidad <b id="evVelv">×8</b><input type="range" id="evVel" min="2" max="16" value="8"></label>
        <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="evStab" checked style="width:auto"> Estabilizar</label></div>
      <div class="ev-row" id="evPaint" style="margin-top:8px"><button type="button" class="btn-sm" id="evEdit">✏️ Pintar zona</button>
        <span id="evBrushBox" class="ev-row" style="display:none; flex:1 1 220px"><label>Pincel<input type="range" id="evBrush" min="10" max="80" value="30"></label><button type="button" class="btn-sm" id="evErase">🧽 Borrar</button><button type="button" class="btn-sm" id="evClear">Limpiar</button></span></div>
      <div class="ev-row" style="margin-top:8px"><button type="button" class="btn-sm ev-pri" id="evCrear">⚙ Crear efecto</button><button type="button" class="btn-sm" id="evPlay">▶ Reproducir</button>
        <button type="button" class="btn-sm" id="evVid">🎬 Guardar video</button><button type="button" class="btn-sm" id="evFoto">🖼 Guardar foto</button><button type="button" class="btn-sm" id="evPick2">↺ Otro video</button></div>
    </div>
  </div>`;
  toolShell('efectosVideo', 'Crea <strong>estelas de luz</strong>, <strong>cinemagraph</strong>, <strong>congelar sujeto</strong> e <strong>hiperlapse estabilizado</strong> a partir de un video. Elígelo de la galería o grábalo con la cámara del teléfono. Todo se procesa en tu equipo.', body);
  const ab = document.querySelector('.tool-view .action-bar'); if(ab) ab.style.display = 'none';
  evInit();
}
const RENDERERS = { efectosVideo: renderEfectosVideo };
