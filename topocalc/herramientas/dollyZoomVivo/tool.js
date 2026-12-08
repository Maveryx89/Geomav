"use strict";
/* Herramienta «Dolly Zoom en cámara» (grupo: Herramientas): graba un Dolly Zoom REAL con la cámara del teléfono.
   Tú caminas a ritmo constante (alejándote o acercándote del sujeto) y la app mueve el zoom en tiempo real con la fórmula
   del efecto: zoom(t) = (d0 + v·t) / d0, de modo que el sujeto conserva su tamaño y el fondo se deforma.
   Usa zoom óptico de la cámara si el navegador lo permite; si no, zoom digital (recorte). Todo se procesa en el equipo. */
const DZ = { stream:null, track:null, cap:null, hw:false, vid:null, cv:null, run:false, rec:null, blob:null, url:null, raf:0, zNow:1,
  d0:3, v:0.7, T:5, dir:1, cuenta:3, aviso:'', grabando:false, ac:null, tilt:0, _seg:-1 };
function dzEl(id){ return document.getElementById(id); }
function dzMsg(t, err){ const e = dzEl('dzMsg'); if(e){ e.textContent = t||''; e.className = 'dz-msg' + (err?' err':''); } }
function dzClamp(v,a,b){ return v<a?a:(v>b?b:v); }

/* ---- zoom en función del tiempo ---- */
function dzZmax(){ return DZ.hw && DZ.cap ? DZ.cap.max : 4; }
function dzZmin(){ return DZ.hw && DZ.cap ? DZ.cap.min : 1; }
function dzPlan(){
  // alejarse (dir=1): el zoom sube de z0 a z0·(d0+v·T)/d0. Acercarse (dir=-1): el zoom baja de z0·d0/(d0−v·T) a z0.
  const d0 = DZ.d0, v = DZ.v, T = DZ.T; let ratio, z0, z1;
  if(DZ.dir > 0){ ratio = (d0 + v*T)/d0; z0 = dzZmin(); z1 = z0*ratio; }
  else { const dEnd = Math.max(0.3, d0 - v*T); ratio = d0/dEnd; z1 = dzZmin(); z0 = z1*ratio; }
  const zmax = dzZmax(), ok = Math.max(z0,z1) <= zmax + 1e-6;
  return {ratio, z0, z1, ok, zmax, dEnd: DZ.dir>0 ? d0+v*T : d0-v*T};
}
function dzZoomEn(t, pl){
  const d0 = DZ.d0, v = DZ.v;
  if(DZ.dir > 0) return dzClamp(pl.z0*(d0 + v*t)/d0, dzZmin(), dzZmax());
  return dzClamp(pl.z1*d0/Math.max(0.3, d0 - v*t), dzZmin(), dzZmax());
}
function dzResumen(){
  const pl = dzPlan(), e = dzEl('dzPlan'); if(!e) return pl;
  e.innerHTML = (DZ.dir>0 ? 'Empiezas a <b>' + DZ.d0.toFixed(1) + ' m</b> y terminas a <b>' + pl.dEnd.toFixed(1) + ' m</b>' : 'Empiezas a <b>' + DZ.d0.toFixed(1) + ' m</b> y terminas a <b>' + Math.max(0.3,pl.dEnd).toFixed(1) + ' m</b>')
    + '. El zoom va de <b>×' + pl.z0.toFixed(2) + '</b> a <b>×' + pl.z1.toFixed(2) + '</b>'
    + (DZ.hw ? ' (óptico, hasta ×' + pl.zmax.toFixed(1) + ')' : ' (digital, hasta ×4)') + '.'
    + (pl.ok ? '' : ' <span class="dz-warn">Excede el zoom disponible: baja la velocidad, la duración o empieza más lejos.</span>');
  return pl;
}

/* ---- cámara ---- */
async function dzIniciar(){
  dzMsg('Abriendo la cámara…');
  try{
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('este navegador no permite usar la cámara (se necesita HTTPS)');
    const CP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera;
    if(CP && CP.requestPermissions){ try{ await CP.requestPermissions({permissions:['camera']}); }catch(e){} }
    DZ.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:1920}, height:{ideal:1080}}, audio:false});
    DZ.track = DZ.stream.getVideoTracks()[0];
    DZ.cap = (DZ.track.getCapabilities && DZ.track.getCapabilities()) || {};
    DZ.hw = !!(DZ.cap.zoom && DZ.cap.zoom.max > DZ.cap.zoom.min); if(DZ.hw) DZ.cap = DZ.cap.zoom; else DZ.cap = null;
    const v = dzEl('dzVid'); v.srcObject = DZ.stream; v.muted = true; v.playsInline = true; await v.play();
    DZ.vid = v; DZ.zNow = dzZmin();
    const cv = dzEl('dzCv'), W = v.videoWidth || 1280, H = v.videoHeight || 720; cv.width = W; cv.height = H; DZ.cv = cv;
    dzEl('dzVisor').style.aspectRatio = W + ' / ' + H;
    dzEl('dzIni').style.display = 'none';
    dzEl('dzModo').textContent = DZ.hw ? 'Zoom óptico de la cámara' : 'Zoom digital (recorte)';
    cv.style.display = DZ.hw ? 'none' : ''; v.style.display = DZ.hw ? '' : 'none';
    dzMsg(''); dzResumen(); dzVistaPrevia(); dzNivelIniciar();
  }catch(e){
    const n = e && e.name, base = {NotAllowedError:'Permiso de cámara denegado. En Chrome: toca el candado junto a la dirección → Permisos → Cámara → Permitir. En la app: Ajustes de Android → Apps → Topo de Bolsillo → Permisos → Cámara → Permitir; luego vuelve y pulsa «Activar cámara».',
      PermissionDeniedError:'Permiso de cámara denegado. Actívalo en los ajustes de Android (Apps → Topo de Bolsillo → Permisos → Cámara).',
      NotFoundError:'No se encontró ninguna cámara en este equipo.', NotReadableError:'La cámara está en uso por otra app. Ciérrala y vuelve a intentar.',
      OverconstrainedError:'La cámara no admite la resolución pedida.', SecurityError:'El navegador bloqueó la cámara (se necesita una página segura, HTTPS).'}[n];
    dzMsg('No se pudo abrir la cámara' + (n ? ' (' + n + ')' : '') + ': ' + (base || (e && e.message ? e.message : e)), true);
  }
}
function dzDibujaFrame(z){
  const cv = DZ.cv, c = cv.getContext('2d'), W = cv.width, H = cv.height, w = W/z, h = H/z;
  c.drawImage(DZ.vid, (W-w)/2, (H-h)/2, w, h, 0, 0, W, H);
}
function dzAplicaZoom(z){
  DZ.zNow = z; const r = dzEl('dzZ'); if(r) r.textContent = '×' + z.toFixed(2);
  if(DZ.hw){ if(!DZ._busy){ DZ._busy = true; DZ.track.applyConstraints({advanced:[{zoom:z}]}).catch(()=>{}).then(()=>{ DZ._busy = false; }); } }
  else if(DZ.vid) dzDibujaFrame(z);
}
function dzVistaPrevia(){
  cancelAnimationFrame(DZ.raf);
  const paso = ()=>{ if(!DZ.grabando){ if(!DZ.hw) dzDibujaFrame(DZ.zNow); DZ.raf = requestAnimationFrame(paso); } };
  paso();
}
function dzParar(){
  cancelAnimationFrame(DZ.raf); DZ.grabando = false;
  if(DZ.stream) DZ.stream.getTracks().forEach(t=>t.stop()); DZ.stream = null; DZ.track = null;
}

/* ---- metrónomo y nivel ---- */
function dzAudio(){ try{ if(!DZ.ac) DZ.ac = new (window.AudioContext || window.webkitAudioContext)(); if(DZ.ac.state === 'suspended') DZ.ac.resume(); }catch(e){} }
function dzBip(f, d){ const m = dzEl('dzMet'); if(!m || !m.checked || !DZ.ac) return;
  try{ const o = DZ.ac.createOscillator(), g = DZ.ac.createGain(); o.frequency.value = f; g.gain.value = .15; o.connect(g); g.connect(DZ.ac.destination); o.start(); o.stop(DZ.ac.currentTime + (d||.07)); }catch(e){} }
function dzNivelIniciar(){
  const el = dzEl('dzNivel'); if(!el || DZ._nv) return; DZ._nv = true;
  const h = e=>{ const a = e.accelerationIncludingGravity; if(!a || a.x == null || a.y == null) return;
    const ang = (screen.orientation && screen.orientation.angle) || 0; let th;
    if(ang === 90) th = Math.atan2(a.y, a.x); else if(ang === 270) th = Math.atan2(-a.y, -a.x); else if(ang === 180) th = Math.atan2(a.x, -a.y); else th = Math.atan2(-a.x, a.y);
    const d = th*180/Math.PI; DZ.tilt = d; el.textContent = (d>=0?'+':'') + d.toFixed(1) + '°'; el.className = 'dz-nivel' + (Math.abs(d) < 1.5 ? ' ok' : ''); };
  const go = ()=>window.addEventListener('devicemotion', h);
  if(window.DeviceMotionEvent && DeviceMotionEvent.requestPermission){ DeviceMotionEvent.requestPermission().then(r=>{ if(r === 'granted') go(); }).catch(()=>{}); } else go();
}

/* ---- grabación ---- */
function dzTipo(){ const c = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']; return c.find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || ''; }
async function dzGrabar(){
  if(DZ.grabando || !DZ.stream) { if(!DZ.stream) dzMsg('Primero activa la cámara.', true); return; }
  const pl = dzPlan(); if(!pl.ok){ dzMsg('El zoom necesario supera el disponible. Ajusta velocidad, duración o distancia.', true); return; }
  const tipo = dzTipo(); if(!tipo){ dzMsg('Este navegador no puede grabar video.', true); return; }
  DZ.grabando = true; cancelAnimationFrame(DZ.raf); dzEl('dzGrab').disabled = true; dzAudio();
  const z0 = pl.z0; dzAplicaZoom(z0);
  const cnt = dzEl('dzCuenta');
  for(let i=DZ.cuenta;i>0;i--){ cnt.style.display = 'flex'; cnt.textContent = i; dzBip(660); dzMsg('Prepárate: encuadra el sujeto y empieza a ' + (DZ.dir>0?'alejarte':'acercarte') + ' al terminar la cuenta.'); if(navigator.vibrate) try{ navigator.vibrate(60); }catch(e){}
    const t0 = performance.now(); await new Promise(r=>{ const f = ts=>{ if(!DZ.hw) dzDibujaFrame(z0); if(ts-t0<1000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); }
  cnt.textContent = '¡YA!'; dzBip(1200, .25); setTimeout(()=>{ cnt.style.display = 'none'; }, 500);
  const fuente = DZ.hw ? DZ.stream : DZ.cv.captureStream(30), chunks = [];
  const mr = new MediaRecorder(fuente, {mimeType:tipo, videoBitsPerSecond:8000000});
  mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); };
  const fin = new Promise(r=>{ mr.onstop = r; });
  mr.start(250); const t0 = performance.now(); DZ._seg = -1;
  await new Promise(res=>{ const paso = ts=>{ const t = (ts-t0)/1000; dzAplicaZoom(dzZoomEn(Math.min(t, DZ.T), pl)); const sg = Math.floor(t); if(sg !== DZ._seg){ DZ._seg = sg; dzBip(880); }
      dzEl('dzBar').style.width = Math.min(100, t/DZ.T*100) + '%'; dzMsg('Grabando… ' + t.toFixed(1) + ' / ' + DZ.T + ' s · mantén el ritmo y el sujeto en el centro');
      if(t < DZ.T) requestAnimationFrame(paso); else res(); }; requestAnimationFrame(paso); });
  mr.stop(); await fin; DZ.grabando = false; dzEl('dzGrab').disabled = false; dzEl('dzBar').style.width = '0%';
  if(navigator.vibrate) try{ navigator.vibrate([80,60,80]); }catch(e){}
  DZ.blob = new Blob(chunks, {type:tipo.split(';')[0]}); if(DZ.url) URL.revokeObjectURL(DZ.url); DZ.url = URL.createObjectURL(DZ.blob);
  const rv = dzEl('dzRes'); rv.src = DZ.url; dzEl('dzResBox').style.display = '';
  dzMsg('Listo (' + (DZ.blob.size/1048576).toFixed(1) + ' MB). Revisa el resultado y guárdalo.');
  dzAplicaZoom(dzZmin()); dzVistaPrevia();
}
function dzGuardar(){
  if(!DZ.blob) return; const ext = DZ.blob.type.indexOf('mp4')>=0 ? '.mp4' : '.webm', nombre = 'dolly-zoom' + ext, f = new File([DZ.blob], nombre, {type:DZ.blob.type});
  if(navigator.canShare && navigator.canShare({files:[f]})){ navigator.share({files:[f], title:nombre}).catch(()=>dzBajar(nombre)); return; }
  dzBajar(nombre);
}
function dzBajar(nombre){ const a = document.createElement('a'); a.href = DZ.url; a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(()=>a.remove(), 3000); }

/* ---- interfaz ---- */
const DZ_CSS = `
.dz-wrap{display:flex; flex-direction:column; gap:12px; max-width:720px;}
.dz-visor{position:relative; background:#000; border-radius:var(--radius-md); overflow:hidden; min-height:200px; width:100%;}
.dz-visor video,.dz-visor canvas{position:absolute; inset:0; width:100%; height:100%; object-fit:cover;}
.dz-guia{position:absolute; inset:0; width:100%; height:100%; pointer-events:none;}
.dz-cuenta{position:absolute; inset:0; display:none; align-items:center; justify-content:center; font-size:72px; font-weight:800; color:#fff; text-shadow:0 2px 12px rgba(0,0,0,.6);}
.dz-zoom{position:absolute; left:8px; top:8px; background:rgba(0,0,0,.55); color:#fff; padding:3px 8px; border-radius:12px; font-size:12px; font-family:var(--font-mono);}
.dz-barra{height:4px; background:var(--line); border-radius:2px; overflow:hidden;} .dz-barra>div{height:100%; width:0; background:var(--accent);}
.dz-row{display:flex; flex-wrap:wrap; gap:8px;}
.dz-row label{font-size:12px; color:var(--ink-soft); display:flex; flex-direction:column; gap:3px; flex:1 1 130px; min-width:110px;}
.dz-row input[type=range],.dz-row select{width:100%;}
.dz-row select{padding:6px 8px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); background:var(--paper-raised); color:var(--ink); font:inherit; font-size:13px;}
.dz-pri{background:var(--accent); color:var(--accent-ink); border-color:var(--accent);}
.dz-msg{font-size:12.5px; color:var(--ink-soft); min-height:1.2em;} .dz-msg.err{color:var(--danger);}
.dz-info{font-size:12.5px; color:var(--ink-soft); background:var(--blueprint-soft); border-radius:var(--radius-sm); padding:8px 10px;}
.dz-warn{color:var(--danger); font-weight:600;}
.dz-ghost{position:absolute; inset:0; width:100%; height:100%; opacity:.35; pointer-events:none; object-fit:cover;}
.dz-nivel{position:absolute; right:8px; top:8px; background:rgba(0,0,0,.55); color:#fff; padding:3px 8px; border-radius:12px; font-size:12px; font-family:var(--font-mono);} .dz-nivel.ok{background:rgba(38,105,75,.85);}
.dz-res video{width:100%; border-radius:var(--radius-md); background:#000; max-height:60vh;}
`;
function dzLee(){ DZ.d0 = +dzEl('dzD').value/10; DZ.v = +dzEl('dzV').value/100; DZ.T = +dzEl('dzT').value; DZ.dir = +dzEl('dzDir').value;
  dzEl('dzDv').textContent = DZ.d0.toFixed(1) + ' m'; dzEl('dzVv').textContent = DZ.v.toFixed(2) + ' m/s'; dzEl('dzTv').textContent = DZ.T + ' s';
  const pl = dzResumen(); if(!DZ.grabando && DZ.stream) dzAplicaZoom(pl.z0); }
function dzInit(){
  dzEl('dzIni').addEventListener('click', dzIniciar);
  ['dzD','dzV','dzT','dzDir'].forEach(id=>dzEl(id).addEventListener('input', dzLee));
  dzEl('dzGrab').addEventListener('click', dzGrabar);
  dzEl('dzFijar').addEventListener('click', ()=>{ const g = dzEl('dzGhost'), b = dzEl('dzFijar');
    if(g.style.display !== 'none'){ g.style.display = 'none'; b.textContent = '📌 Fijar encuadre'; return; }
    if(!DZ.vid){ dzMsg('Primero activa la cámara.', true); return; }
    g.width = DZ.vid.videoWidth || 1280; g.height = DZ.vid.videoHeight || 720; g.getContext('2d').drawImage(DZ.hw ? DZ.vid : DZ.cv, 0, 0, g.width, g.height); g.style.display = ''; b.textContent = '✖ Quitar encuadre'; });
  dzEl('dzGuardar').addEventListener('click', dzGuardar);
  dzEl('dzOtra').addEventListener('click', ()=>{ dzEl('dzResBox').style.display = 'none'; });
  window.addEventListener('pagehide', dzParar);
  dzLee();
}
function renderDollyZoomVivo(){
  const body = `<style>${DZ_CSS}</style>
  <div class="dz-wrap">
    <div class="dz-info"><b>Cómo se hace:</b> pon el teléfono en un trípode o sostenlo firme, encuadra al sujeto y pulsa «Grabar». Tras la cuenta regresiva, camina <b>a paso constante</b> alejándote (o acercándote) del sujeto mientras la app mueve el zoom. Cuanto más pareja sea tu velocidad, mejor el efecto. Ideal: sujeto con fondo lejano y con detalle (pasillo, calle, edificio).</div>
    <div class="dz-visor" id="dzVisor" style="aspect-ratio:16/9"><video id="dzVid" playsinline muted></video><canvas id="dzCv" width="1280" height="720" style="display:none"></canvas>
      <svg class="dz-guia" viewBox="0 0 100 100" preserveAspectRatio="none"><g stroke="rgba(255,255,255,.55)" stroke-width=".3" fill="none"><path d="M33.3 0V100M66.6 0V100M0 33.3H100M0 66.6H100"/><circle cx="50" cy="50" r="6"/><path d="M50 40V60M40 50H60"/></g></svg>
      <canvas class="dz-ghost" id="dzGhost" style="display:none"></canvas><div class="dz-nivel" id="dzNivel" title="Inclinación del teléfono (verde = nivelado)">0.0°</div><div class="dz-zoom" id="dzZ">×1.00</div><div class="dz-cuenta" id="dzCuenta"></div></div>
    <div class="dz-barra"><div id="dzBar"></div></div>
    <button type="button" class="btn-sm dz-pri" id="dzIni">📷 Activar cámara</button>
    <small id="dzMsg" class="dz-msg" aria-live="polite"></small>
    <div id="dzAjustes">
      <div class="dz-row"><label>Distancia inicial al sujeto <b id="dzDv"></b><input type="range" id="dzD" min="10" max="150" value="30"></label>
        <label>Velocidad al caminar <b id="dzVv"></b><input type="range" id="dzV" min="30" max="150" value="70"></label>
        <label>Duración <b id="dzTv"></b><input type="range" id="dzT" min="2" max="10" value="5"></label></div>
      <div class="dz-row" style="margin-top:8px"><label>Sentido<select id="dzDir"><option value="1">Alejarme del sujeto (zoom +)</option><option value="-1">Acercarme al sujeto (zoom −)</option></select></label>
        <label>Modo detectado<span id="dzModo" style="font-size:13px;color:var(--ink)">—</span></label></div>
      <p class="dz-info" id="dzPlan" style="margin-top:8px"></p>
      <div class="dz-row" style="margin-top:8px"><label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="dzMet" checked style="width:auto"> Metrónomo (1 pitido por segundo)</label><button type="button" class="btn-sm" id="dzFijar">📌 Fijar encuadre</button></div>
      <button type="button" class="btn-sm dz-pri" id="dzGrab" style="margin-top:8px">⏺ Grabar Dolly Zoom</button>
    </div>
    <div class="dz-res" id="dzResBox" style="display:none"><video id="dzRes" controls playsinline loop></video>
      <div class="dz-row" style="margin-top:8px"><button type="button" class="btn-sm dz-pri" id="dzGuardar">⬇ Guardar / compartir</button><button type="button" class="btn-sm" id="dzOtra">Grabar otra</button></div></div>
  </div>`;
  toolShell('dollyZoomVivo', 'Graba un <strong>Dolly Zoom real</strong> con la cámara del teléfono: tú caminas a paso constante y la app mueve el zoom con la fórmula del efecto para que el sujeto conserve su tamaño y el fondo se deforme.', body);
  const ab = document.querySelector('.tool-view .action-bar'); if(ab) ab.style.display = 'none';
  dzInit();
}
const RENDERERS = { dollyZoomVivo: renderDollyZoomVivo };
