"use strict";
/* «Acercar fondo» con la cámara en vivo: en cada cuadro la IA recorta al sujeto, se rellena el hueco con los colores del entorno
   (relleno rápido) y se amplía el fondo con la misma geometría de la foto. Al tomar una foto, se rehace con el relleno de buena calidad. */
const AV = { on:false, stream:null, vid:null, tipo:'persona', cam:'environment', pt:null, raf:0, m:null, box:null, rec:null, t0:0, fps:0, fr:null, seg:null, sm:null, ult:0, turno:0 };
const AV_LADO = 960;
function avMsg(t, err){ const e = efEl('avMsg'); if(e){ e.textContent = t||''; e.className = 'ef-msg' + (err?' err':''); } }

async function avAbrir(){
  const turno = ++AV.turno; avParar(true); AV.on = true; efPlay(false); avVista(); avMsg('Abriendo la cámara…');
  try{
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('este navegador no permite usar la cámara (se necesita HTTPS)');
    const CP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera; if(CP && CP.requestPermissions){ try{ await CP.requestPermissions({permissions:['camera']}); }catch(e){} }
    const st = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:AV.cam}, width:{ideal:1920}, height:{ideal:1080}}, audio:false});
    if(turno !== AV.turno || !AV.on){ st.getTracks().forEach(t=>t.stop()); return; }
    AV.stream = st; const v = AV.vid = efEl('avVid'); v.srcObject = st; await v.play(); efEl('avCv').style.transform = AV.cam==='user' ? 'scaleX(-1)' : '';
    AV.m = null; AV.box = null; AV.pt = null; avCuadro(turno, null); // muestra la cámara mientras baja la IA
    const m = await afMotor(AV.tipo, avMsg); if(turno !== AV.turno) return;
    avMsg(AV.tipo==='toque' ? '👆 Toca en la imagen lo que quieres dejar en foco.' : 'Apunta a una persona.'); cancelAnimationFrame(AV.raf); avCuadro(turno, m);
  }catch(e){ if(turno !== AV.turno) return; const n = e && e.name;
    avMsg({NotAllowedError:'Permiso de cámara denegado. Actívalo en el candado junto a la dirección (o en Ajustes de Android → Apps) y vuelve a intentar.', NotFoundError:'No se encontró ninguna cámara en este equipo.', NotReadableError:'La cámara está en uso por otra app. Ciérrala y vuelve a intentar.'}[n] || 'No se pudo iniciar: ' + (e && e.message || e), true); }
}
function avParar(seguir){
  cancelAnimationFrame(AV.raf); if(AV.rec){ try{ AV.rec.stop(); }catch(e){} }
  if(AV.stream) AV.stream.getTracks().forEach(t=>t.stop()); AV.stream = null; if(!seguir){ AV.on = false; AV.turno++; avVista(); }
}

/* relleno rápido del hueco: cada fila se completa entre sus bordes izquierdo y derecho (muro con muro, suelo con suelo) y se suaviza */
function avRelleno(d, a, w, h){ // d RGBA, a = peso del sujeto 0..1 → Float32 RGB
  const c = new Float32Array(w*h*3), hu = new Uint8Array(w*h), vacias = []; for(let i=0;i<w*h;i++){ hu[i] = a[i]>0.02 ? 1 : 0; for(let k=0;k<3;k++) c[i*3+k] = d[i*4+k]; }
  const borde = (y,x,s)=>{ const o=[0,0,0]; let n=0; for(let q=0;q<4;q++){ const X=x+q*s; if(X<0||X>=w||hu[y*w+X]) break; for(let k=0;k<3;k++) o[k]+=c[(y*w+X)*3+k]; n++; } return n ? o.map(v=>v/n) : null; };
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ if(!hu[y*w+x]) continue; let e=x; while(e<w && hu[y*w+e]) e++;
    let A = borde(y,x-1,-1), B = borde(y,e,1); if(!A && !B){ vacias.push(y); break; } A = A||B; B = B||A;
    for(let q=x;q<e;q++){ let f=(q-x+1)/(e-x+1); f=f*f*(3-2*f); for(let k=0;k<3;k++) c[(y*w+q)*3+k]=A[k]*(1-f)+B[k]*f; } x = e; }
  for(const y of vacias){ let y1=-1; for(let q=1;q<h && y1<0;q++) for(const Y of [y-q,y+q]) if(Y>=0&&Y<h&&!vacias.includes(Y)){ y1=Y; break; } if(y1>=0) c.copyWithin(y*w*3, y1*w*3, (y1+1)*w*3); }
  const o = c.slice(); for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(hu[y*w+x]) for(let k=0;k<3;k++){ let s=0,n=0; for(let q=-2;q<=2;q++){ const Y=y+q; if(Y>=0&&Y<h){ s+=c[(Y*w+x)*3+k]; n++; } } o[(y*w+x)*3+k]=s/n; }
  return o;
}
function avCuadro(turno, motor){
  if(turno !== AV.turno || !AV.on) return;
  const sigue = ()=>{ AV.raf = requestAnimationFrame(()=>avCuadro(turno, motor)); }, v = AV.vid, vw = v.videoWidth, vh = v.videoHeight; if(!vw || v.readyState<2) return sigue();
  const k = Math.min(1, AV_LADO/Math.max(vw,vh)), W = Math.round(vw*k/2)*2, H = Math.round(vh*k/2)*2, cv = efEl('avCv'); if(cv.width!==W || cv.height!==H){ cv.width = W; cv.height = H; AV.m = null; AV.box = null; }
  // el recorte y la imagen salen del mismo cuadro: así el contorno no se atrasa al mover la cámara
  const fr = AV.fr || (AV.fr = document.createElement('canvas')); if(fr.width!==W||fr.height!==H){ fr.width=W; fr.height=H; } fr.getContext('2d').drawImage(v,0,0,W,H);
  const x = cv.getContext('2d'); let listo = false;
  if(motor && (AV.tipo==='persona' || AV.pt)){
    try{ listo = avComponer(cv, fr, motor, W, H); }catch(e){ avMsg('La IA falló en este equipo: ' + (e && e.message || e), true); motor = null; }
    const t = performance.now(); if(AV.ult) AV.fps = AV.fps*0.9 + 1000/Math.max(1,t-AV.ult)*0.1; AV.ult = t;
    if(motor && !AV.rec) avMsg(listo ? Math.round(AV.fps) + ' cuadros por segundo' : (AV.tipo==='toque' ? 'Se perdió el sujeto. 👆 Tócalo de nuevo.' : 'Apunta a una persona. Para otro objeto, cambia a «Lo que toque».'));
  }
  if(!listo){ x.setTransform(1,0,0,1,0,0); x.drawImage(fr,0,0); }
  sigue();
}
function avComponer(cv, fr, motor, W, H){
  const q = Math.min(1, (AV.tipo==='toque'?512:256)/Math.max(W,H)), w = Math.round(W*q), h = Math.round(H*q), ch = AV.seg || (AV.seg = document.createElement('canvas')); if(ch.width!==w||ch.height!==h){ ch.width=w; ch.height=h; } ch.getContext('2d',{willReadFrequently:true}).drawImage(fr,0,0,w,h);
  const s = afSegmenta(motor, AV.tipo, ch, AV.pt), n = s.w*s.h; if(s.w!==w || s.h!==h) throw new Error('tamaño de recorte inesperado');
  let a = s.a; if(AV.m && AV.m.length===n){ for(let i=0;i<n;i++) a[i] = a[i]*0.7 + AV.m[i]*0.3; } // suaviza el parpadeo del contorno
  let c=0,sx=0,sy=0,y0=h,y1=0; const fil = new Uint16Array(h); for(let y=0;y<h;y++) for(let X=0;X<w;X++) if(a[y*w+X]>0.5){ c++; sx+=X; sy+=y; fil[y]++; }
  if(c < n*0.004 || c > n*0.92){ AV.m = null; AV.box = null; if(AV.tipo==='toque') AV.pt = null; return false; }
  AV.m = a; const mn = Math.max(1, w*0.008); for(let y=0;y<h;y++) if(fil[y]>=mn){ y0=Math.min(y0,y); y1=y; }
  const cx = sx/c, cy = sy/c;
  if(AV.tipo==='toque'){ // el punto sigue al sujeto: su centro, o el píxel del sujeto más cercano a él
    let bx=cx,by=cy,md=1e9; if(!(a[(cy|0)*w+(cx|0)]>0.8)) for(let y=0;y<h;y+=3) for(let X=0;X<w;X+=3) if(a[y*w+X]>0.9){ const d=(X-cx)*(X-cx)+(y-cy)*(y-cy); if(d<md){ md=d; bx=X; by=y; } } AV.pt = [(bx+0.5)/w,(by+0.5)/h]; }
  const nb = {cx:cx/q, cy:cy/q, y0:y0/q, y1:y1/q}, b = AV.box; if(b) for(const k in nb) nb[k] = b[k]*0.75 + nb[k]*0.25; nb.cortado = b && b.cortado ? nb.y1 > H*0.95 : nb.y1 > H*0.98; AV.box = nb;
  // fondo sin el sujeto
  const rs = Math.max(1,Math.round(Math.max(w,h)/110)), an = efBoxBlur(a.map(z=>z>0.3?1:0),w,h,rs), z = 4, lw = Math.max(8,Math.round(w/z)), lh = Math.max(8,Math.round(h/z)), chi = afAux('chi',lw,lh), hx = chi.getContext('2d',{willReadFrequently:true});
  hx.drawImage(ch,0,0,lw,lh); const id = hx.getImageData(0,0,lw,lh), al = new Float32Array(lw*lh); for(let y=0;y<h;y++) for(let X=0;X<w;X++){ const j=Math.min(lh-1,(y*lh/h)|0)*lw+Math.min(lw-1,(X*lw/w)|0); if(an[y*w+X]>al[j]) al[j]=an[y*w+X]; }
  const re = avRelleno(id.data, al, lw, lh); for(let i=0;i<lw*lh;i++){ id.data[i*4]=re[i*3]; id.data[i*4+1]=re[i*3+1]; id.data[i*4+2]=re[i*3+2]; id.data[i*4+3]=255; } hx.putImageData(id,0,0);
  const masc = (nom, arr, f)=>{ const c2 = afAux(nom,w,h), g = c2.getContext('2d'), d = g.createImageData(w,h); for(let i=0;i<n;i++) d.data[i*4+3] = 255*efClamp(f(arr[i]),0,1); g.putImageData(d,0,0); return c2; };
  const capa = (nom, m2, img)=>{ const c2 = afAux(nom,W,H), g = c2.getContext('2d'); g.globalCompositeOperation='source-over'; g.clearRect(0,0,W,H); g.imageSmoothingQuality='high'; g.drawImage(m2,0,0,W,H); g.globalCompositeOperation='source-in'; g.drawImage(img,0,0,W,H); return c2; };
  const li = afAux('li',W,H), lx = li.getContext('2d'); lx.drawImage(fr,0,0); lx.drawImage(capa('hu',masc('m1',an,t=>t*6),chi),0,0);
  const su = capa('su', masc('m2',a,t=>(t-0.45)*3), fr);
  const p = AV.rec && efEl('avPoco').checked ? efClamp((performance.now()-AV.t0-500)/3000,0,1) : 1, e = p*p*(3-2*p);
  afDibujar(cv, e, {limpio:li, suj:su, box:nb, suelo:nb.cortado ? 1 : (nb.y1-0.12*(nb.y1-nb.y0))/H, W0:W, H0:H}); return true;
}
const avLienzos = {}; function afAux(n, w, h){ const c = avLienzos[n] || (avLienzos[n] = document.createElement('canvas')); if(c.width!==w||c.height!==h){ c.width=w; c.height=h; } return c; }

/* ---------- foto y video ---------- */
async function avFoto(){ // congela el cuadro y pasa al flujo de foto, con relleno de buena calidad y todos los ajustes
  if(!AV.m || !AV.box){ avMsg('Primero tiene que aparecer el sujeto.', true); return; }
  const m = AV.m.slice(), w = AV.seg.width, h = AV.seg.height, c = document.createElement('canvas'), fr = AV.fr; c.width = fr.width; c.height = fr.height; c.getContext('2d').drawImage(fr,0,0);
  const b = await new Promise(r=>c.toBlob(r,'image/jpeg',0.95)); avParar(); const prev = EF.src; efCargar(new File([b],'camara.jpg',{type:'image/jpeg'}));
  for(let i=0;i<200 && EF.src===prev;i++) await new Promise(r=>setTimeout(r,25)); if(EF.src===prev) return;
  const g = document.createElement('canvas'); g.width = w; g.height = h; const gx = g.getContext('2d'), d = gx.createImageData(w,h); for(let i=0;i<w*h;i++) d.data[i*4+3] = m[i]*255; gx.putImageData(d,0,0);
  const G = document.createElement('canvas'); G.width = EF.W; G.height = EF.H; const Gx = G.getContext('2d'); Gx.imageSmoothingQuality = 'high'; Gx.drawImage(g,0,0,EF.W,EF.H); const o = Gx.getImageData(0,0,EF.W,EF.H).data;
  for(let i=0;i<EF.mask.length;i++) EF.mask[i] = o[i*4+3]>127 ? 1 : 0; afLimpiaMascara(); EF.hasMask = EF.mask.some(z=>z); AF.sucio = true; await afPreparar(); efConstruir();
}
function avGrabar(){
  if(AV.rec){ AV.rec.stop(); return; } if(!AV.box){ avMsg('Primero tiene que aparecer el sujeto.', true); return; }
  const tipo = efTipoVideo(); if(!tipo){ avMsg('Este navegador no puede grabar video.', true); return; }
  const tr = [], mr = new MediaRecorder(efEl('avCv').captureStream(30), {mimeType:tipo, videoBitsPerSecond:8000000}); AV.rec = mr; AV.t0 = performance.now(); efEl('avRec').textContent = '⏹ Detener';
  const reloj = setInterval(()=>avMsg('● Grabando… ' + Math.round((performance.now()-AV.t0)/1000) + ' s'), 250);
  mr.ondataavailable = e=>{ if(e.data && e.data.size) tr.push(e.data); };
  mr.onstop = ()=>{ clearInterval(reloj); AV.rec = null; efEl('avRec').textContent = '⏺ Grabar video'; const b = new Blob(tr,{type:tipo.split(';')[0]}), v = efEl('avRes'); if(!b.size) return; AV.blob = b; if(AV.url) URL.revokeObjectURL(AV.url); v.src = AV.url = URL.createObjectURL(b); efEl('avResBox').style.display = ''; };
  mr.start(500);
}

/* ---------- interfaz ---------- */
const AV_HTML = `<div id="avBox" style="display:none">
  <button type="button" class="btn-sm ef-pri" id="avIni" style="width:100%">📹 Usar la cámara en vivo</button>
  <div id="avVivo" style="display:none">
    <div class="ef-row" style="margin-bottom:8px"><button type="button" class="btn-sm" id="avTipo">🧍 Sujeto: persona</button><button type="button" class="btn-sm" id="avCam">🔄 Cambiar cámara</button><button type="button" class="btn-sm" id="avFin">✕ Cerrar</button></div>
    <div class="ef-vis"><canvas id="avCv" width="640" height="480" aria-label="Cámara con el fondo acercado"></canvas><video id="avVid" playsinline muted style="position:absolute;width:2px;height:2px;opacity:0;pointer-events:none"></video></div>
    <small id="avMsg" class="ef-msg" aria-live="polite" style="display:block;margin:6px 0"></small>
    <div class="ef-row"><label>Cuánto acercar <b id="avSv">×1.8</b><input type="range" id="avS" min="100" max="300" value="180"></label><label>Desenfoque del fondo<input type="range" id="avB" min="0" max="100" value="25"></label></div>
    <div class="ef-row" style="margin-top:8px"><button type="button" class="btn-sm ef-pri" id="avFoto">📸 Tomar foto</button><button type="button" class="btn-sm" id="avRec">⏺ Grabar video</button>
      <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="avPoco" checked style="width:auto"> Acercar de a poco al grabar</label></div>
    <div id="avResBox" style="display:none;margin-top:10px"><video id="avRes" controls playsinline loop style="width:100%;max-height:60vh;background:#000;border-radius:var(--radius-md)"></video><button type="button" class="btn-sm ef-pri" id="avGuardar" style="margin-top:8px">⬇ Guardar video</button></div>
  </div></div>`;
function avVista(){ const v = AV.on; efEl('avVivo').style.display = v ? '' : 'none'; efEl('avIni').style.display = v ? 'none' : ''; ['efVis','efMsg'].forEach(i=>{ efEl(i).style.display = v ? 'none' : ''; }); efEl('efCtl').style.display = !v && EF.src ? '' : 'none';
  if(v){ efEl('avS').value = AF.S*100; efEl('avSv').textContent = '×' + AF.S.toFixed(1); AF.blur = +efEl('avB').value; } else { efEl('afB').value = AF.blur; } }
function avUI(on){ efEl('avBox').style.display = on ? '' : 'none'; if(!on && AV.on) avParar(); }
function avInit(){
  efEl('avIni').addEventListener('click', avAbrir); efEl('avFin').addEventListener('click', ()=>avParar()); efEl('avFoto').addEventListener('click', avFoto); efEl('avRec').addEventListener('click', avGrabar);
  efEl('avGuardar').addEventListener('click', ()=>{ if(AV.blob) efEntregar(AV.blob, 'fondo-cerca' + (AV.blob.type.indexOf('mp4')>=0 ? '.mp4' : '.webm')); });
  efEl('avCam').addEventListener('click', ()=>{ AV.cam = AV.cam==='user' ? 'environment' : 'user'; avAbrir(); });
  efEl('avTipo').addEventListener('click', e=>{ AV.tipo = AV.tipo==='persona' ? 'toque' : 'persona'; e.target.textContent = AV.tipo==='persona' ? '🧍 Sujeto: persona' : '👆 Sujeto: lo que toque'; avAbrir(); });
  efEl('avS').addEventListener('input', e=>{ AF.S = e.target.value/100; efEl('avSv').textContent = efEl('afSv').textContent = '×' + AF.S.toFixed(1); efEl('afS').value = e.target.value; }); efEl('avB').addEventListener('input', e=>{ AF.blur = +e.target.value; });
  efEl('avCv').addEventListener('click', e=>{ if(AV.tipo!=='toque') return; const c = efEl('avCv'), r = c.getBoundingClientRect(), k = Math.min(r.width/c.width, r.height/c.height); let X = (e.clientX-r.left-(r.width-c.width*k)/2)/(c.width*k); const Y = (e.clientY-r.top-(r.height-c.height*k)/2)/(c.height*k); if(AV.cam==='user') X = 1-X; if(X>0&&X<1&&Y>0&&Y<1){ AV.pt = [X,Y]; AV.m = null; AV.box = null; } });
  window.addEventListener('pagehide', ()=>avParar()); document.addEventListener('visibilitychange', ()=>{ if(document.hidden && AV.on) avParar(); });
}
