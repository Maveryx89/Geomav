"use strict";
/* Efecto «Acercar fondo» de Efectos de foto (compresión de teleobjetivo): el sujeto no cambia de tamaño y el fondo crece detrás de él.
   1) sujeto: un toque (IA) o pincel; 2) se borra del fondo y se rellena el hueco con textura de la misma foto;
   3) el fondo se amplía ×S y el suelo se estira entre el fondo y los pies con la geometría real de un Dolly Zoom; 4) se pega el sujeto encima. */
const AF = { S:1.8, blur:25, suelo:null, limpio:null, suj:null, box:null, sucio:true, ocupado:false, V:null, fs:null, quitar:false, guia:false, orig:false };
function afReset(){ AF.limpio = null; AF.suj = null; AF.box = null; AF.sucio = true; AF.suelo = null; AF.orig = false; }
function afActivo(){ return EF.efecto === 'acercar'; }

/* ---------- relleno del hueco: PatchMatch multiescala ---------- */
function afReduce(L){ // mitad de tamaño, promediando solo lo que no es hueco
  const w = Math.max(1, L.w>>1), h = Math.max(1, L.h>>1), c = new Float32Array(w*h*3), m = new Uint8Array(w*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let r=0,g=0,b=0,n=0;
    for(let k=0;k<4;k++){ const j = Math.min(L.h-1,2*y+(k>>1))*L.w + Math.min(L.w-1,2*x+(k&1)); if(!L.m[j]){ r+=L.c[j*3]; g+=L.c[j*3+1]; b+=L.c[j*3+2]; n++; } }
    const i = y*w+x; if(n){ c[i*3]=r/n; c[i*3+1]=g/n; c[i*3+2]=b/n; } m[i] = n<4 ? 1 : 0; }
  return {w, h, c, m};
}
function afDifunde(L){ // primer relleno, a la escala más chica: promedio de vecinos ya conocidos
  const {w,h,c} = L, ok = new Uint8Array(w*h); let falta = 0; for(let i=0;i<w*h;i++){ ok[i] = L.m[i]?0:1; if(L.m[i]) falta++; }
  while(falta){ const nuevos = [];
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x; if(ok[i]) continue; let r=0,g=0,b=0,n=0;
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=w||Y>=h) continue; const j=Y*w+X; if(ok[j]){ r+=c[j*3]; g+=c[j*3+1]; b+=c[j*3+2]; n++; } }
      if(n) nuevos.push([i,r/n,g/n,b/n]); }
    if(!nuevos.length) break;
    for(const q of nuevos){ c[q[0]*3]=q[1]; c[q[0]*3+1]=q[2]; c[q[0]*3+2]=q[3]; ok[q[0]]=1; falta--; } }
}
const afPausa = ()=>new Promise(r=>setTimeout(r,0));
async function afRellena(sd, mask, W, H, aviso){ // sd RGBA original, mask 1=hueco → RGBA sin sujeto
  const c0 = new Float32Array(W*H*3); for(let i=0;i<W*H;i++){ c0[i*3]=sd[i*4]; c0[i*3+1]=sd[i*4+1]; c0[i*3+2]=sd[i*4+2]; }
  const piv = [{w:W,h:H,c:c0,m:mask}]; while(Math.min(piv[piv.length-1].w, piv[piv.length-1].h) > 40) piv.push(afReduce(piv[piv.length-1]));
  const R = 3; let nx = null, ny = null, pw = 0, ph = 0, prev = null, sem = 7;
  const azar = ()=>{ sem = (sem*1103515245 + 12345) & 0x7fffffff; return sem/0x7fffffff; };
  for(let l=piv.length-1;l>=0;l--){
    const L = piv[l], w = L.w, h = L.h, c = L.c;
    if(!prev) afDifunde(L); else for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x; if(L.m[i]){ const j=(Math.min(ph-1,y>>1)*pw+Math.min(pw-1,x>>1))*3; c[i*3]=prev[j]; c[i*3+1]=prev[j+1]; c[i*3+2]=prev[j+2]; } }
    // fuente válida: parche completo dentro de la imagen y fuera del hueco (imagen integral)
    const I = new Int32Array((w+1)*(h+1)); for(let y=0;y<h;y++){ let s=0; for(let x=0;x<w;x++){ s+=L.m[y*w+x]; I[(y+1)*(w+1)+x+1] = I[y*(w+1)+x+1]+s; } }
    const suma = (x0,y0,x1,y1)=>I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0];
    const val = new Uint8Array(w*h), lista = [], obj = [];
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x;
      if(x>=R&&y>=R&&x<w-R&&y<h-R&&!suma(x-R,y-R,x+R+1,y+R+1)){ val[i]=1; lista.push(i); }
      else if(suma(Math.max(0,x-R),Math.max(0,y-R),Math.min(w,x+R+1),Math.min(h,y+R+1))) obj.push(i); }
    if(!lista.length || !obj.length){ prev = c; pw = w; ph = h; nx = null; continue; }
    const NX = new Int16Array(w*h), NY = new Int16Array(w*h), D = new Float32Array(w*h), fino = l===0;
    const paso = fino ? 2 : 1; // en la escala final basta comparar la mitad de los píxeles del parche
    const dist = (x,y,u,v,tope)=>{ let s=0,n=0;
      for(let dy=-R;dy<=R;dy+=paso){ const Y=y+dy; if(Y<0||Y>=h) continue; for(let dx=-R;dx<=R;dx+=paso){ const X=x+dx; if(X<0||X>=w) continue;
        const a=(Y*w+X)*3, b=((v+dy)*w+u+dx)*3, r=c[a]-c[b], g=c[a+1]-c[b+1], q=c[a+2]-c[b+2], pe=L.m[Y*w+X]?1:3; s+=pe*(r*r+g*g+q*q); n+=pe; }
        if(tope!==undefined && s > tope*60*3) return Infinity; }
      const ale = (v-y)/h; return s/n*(1 + 1.5*Math.abs(ale)) + 200*ale*ale; }; // prefiere textura de una altura parecida (muro con muro, suelo con suelo)
    for(const i of obj){ const x=i%w, y=(i/w)|0; let u,v;
      if(nx){ const j=Math.min(ph-1,y>>1)*pw+Math.min(pw-1,x>>1); u=nx[j]*2+(x&1); v=ny[j]*2+(y&1); }
      if(!nx || u<0||v<0||u>=w||v>=h||!val[v*w+u]){ const k=lista[(azar()*lista.length)|0]; u=k%w; v=(k/w)|0; }
      NX[i]=u; NY[i]=v; }
    const esObj = new Uint8Array(w*h); for(const i of obj) esObj[i]=1;
    const vueltas = fino ? 1 : (l>=piv.length-2 ? 8 : (l===1 ? 2 : 4));
    for(let it=0;it<vueltas;it++){
      for(const i of obj) D[i] = dist(i%w,(i/w)|0,NX[i],NY[i]);
      for(let ps=0;ps<(fino?1:3);ps++){ const inv = ps&1, sg = inv?1:-1;
        for(let q=0;q<obj.length;q++){ const i = obj[inv?obj.length-1-q:q], x=i%w, y=(i/w)|0;
          const prueba = (u,v)=>{ if(u<0||v<0||u>=w||v>=h||!val[v*w+u]) return; const d=dist(x,y,u,v,D[i]); if(d<D[i]){ D[i]=d; NX[i]=u; NY[i]=v; } };
          if(x+sg>=0&&x+sg<w&&esObj[i+sg]) prueba(NX[i+sg]-sg, NY[i+sg]);
          if(y+sg>=0&&y+sg<h&&esObj[i+sg*w]) prueba(NX[i+sg*w], NY[i+sg*w]-sg);
          if(!fino) for(let rd=Math.max(w,h);rd>=1;rd>>=1) prueba(NX[i]+Math.round((azar()*2-1)*rd), NY[i]+Math.round((azar()*2-1)*rd)); } }
      // votación: cada píxel del hueco promedia los parches que lo cubren
      const nu = new Float32Array(w*h*3), pe = new Float32Array(w*h), rv = fino ? 1 : R;
      for(const i of obj){ const x=i%w, y=(i/w)|0, u=NX[i], v=NY[i], k=1/(30+D[i]);
        for(let dy=-rv;dy<=rv;dy++) for(let dx=-rv;dx<=rv;dx++){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=w||Y>=h) continue; const j=Y*w+X; if(!L.m[j]) continue; const b=((v+dy)*w+u+dx)*3;
          nu[j*3]+=k*c[b]; nu[j*3+1]+=k*c[b+1]; nu[j*3+2]+=k*c[b+2]; pe[j]+=k; } }
      for(let j=0;j<w*h;j++) if(L.m[j] && pe[j]){ c[j*3]=nu[j*3]/pe[j]; c[j*3+1]=nu[j*3+1]/pe[j]; c[j*3+2]=nu[j*3+2]/pe[j]; }
      if(l<3) await afPausa();
    }
    nx = NX; ny = NY; prev = c; pw = w; ph = h;
    if(aviso) aviso(Math.round((piv.length-l)/piv.length*100)); await afPausa();
  }
  const out = new ImageData(W,H); for(let i=0;i<W*H;i++){ out.data[i*4]=c0[i*3]; out.data[i*4+1]=c0[i*3+1]; out.data[i*4+2]=c0[i*3+2]; out.data[i*4+3]=255; }
  return out;
}

/* ---------- preparación ---------- */
function afLienzo(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function afAlfa(a, W, H, f){ const c = afLienzo(W,H), x = c.getContext('2d'), id = x.createImageData(W,H); for(let i=0;i<W*H;i++) id.data[i*4+3] = Math.round(255*efClamp(f(a[i]),0,1)); x.putImageData(id,0,0); return c; }
async function afPreparar(){
  if(!EF.src || !EF.hasMask || AF.ocupado) return; AF.ocupado = true; const src = EF.src;
  try{
    const W = EF.W, H = EF.H; efMsg('Rellenando el fondo detrás del sujeto…'); await new Promise(r=>setTimeout(r,30));
    const m = new Float32Array(W*H); let x0=W,x1=0,y0=H,y1=0,sx=0,sy=0,n=0;
    for(let i=0;i<m.length;i++) if(EF.mask[i]){ m[i]=1; const x=i%W, y=(i/W)|0; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; sx+=x; sy+=y; n++; }
    if(!n || n > W*H*0.9){ efMsg('Marca el sujeto dejando algo de fondo a la vista.', true); return; }
    AF.box = {x0,x1,y0,y1,cx:sx/n,cy:sy/n,cortado:y1>=H-Math.max(3,H*0.012)};
    if(AF.suelo === null) AF.suelo = AF.box.cortado ? 1 : (y1 - 0.12*(y1-y0))/H;
    efEl('afSuelo').value = Math.round(AF.suelo*100); efEl('afSueloBox').style.display = AF.box.cortado ? 'none' : '';
    const rad = Math.max(3, Math.round(Math.max(W,H)*0.007)), ancho = efBoxBlur(m,W,H,rad), hueco = new Uint8Array(W*H); for(let i=0;i<hueco.length;i++) hueco[i] = ancho[i]>0.02 ? 1 : 0;
    const relleno = await afRellena(src.getContext('2d').getImageData(0,0,W,H).data, hueco, W, H, p=>efMsg('Rellenando el fondo detrás del sujeto… ' + p + '%'));
    if(EF.src !== src) return;
    // versión final en buena resolución (hasta 2048 px): detalle original fuera del hueco, relleno dentro
    const nw = EF.img.naturalWidth, nh = EF.img.naturalHeight, k = Math.max(1, Math.min(2048/Math.max(W,H), Math.max(nw,nh)/Math.max(W,H))), GW = Math.round(W*k/2)*2, GH = Math.round(H*k/2)*2;
    const rc = afLienzo(W,H); rc.getContext('2d').putImageData(relleno,0,0);
    const ah = afAlfa(efBoxBlur(ancho,W,H,1),W,H,v=>v*12), hu = afLienzo(GW,GH), hx = hu.getContext('2d'); hx.imageSmoothingQuality = 'high'; hx.drawImage(ah,0,0,GW,GH); hx.globalCompositeOperation = 'source-in'; hx.drawImage(rc,0,0,GW,GH);
    AF.limpio = afLienzo(GW,GH); const lx = AF.limpio.getContext('2d'); lx.imageSmoothingQuality = 'high'; lx.drawImage(EF.img,0,0,GW,GH); lx.drawImage(hu,0,0);
    AF.suj = afLienzo(GW,GH); const s = AF.suj.getContext('2d'); s.imageSmoothingQuality = 'high'; const rs = Math.max(1, Math.round(Math.max(W,H)/420)); s.drawImage(afAlfa(efBoxBlur(efBoxBlur(m,W,H,rs),W,H,rs),W,H,v=>(v-0.54)*(1.3+rs)+0.5),0,0,GW,GH); // contorno suavizado: la IA lo entrega escalonado
     s.globalCompositeOperation = 'source-in'; s.drawImage(EF.img,0,0,GW,GH);
    AF.sucio = false; EF.p = 1; efEl('efP').value = 100; efMsg('Listo. Mueve «Cuánto acercar» y guarda la foto o el video.');
  } finally { AF.ocupado = false; }
  if(EF.src !== src && EF.hasMask) return afPreparar();
  efDibujar();
}

/* ---------- dibujo ---------- */
function afGeo(H, p, st){ // geometría para el avance p, en píxeles de un lienzo de alto H
  const k = H/st.H0, b = st.box, S = 1 + (AF.S-1)*p, yf = b.y1*k; let cy = b.cy*k;
  if(b.cortado || st.suelo*H >= yf-2) return {S, cy, yb:null};
  const yb = st.suelo*H; cy = Math.min(yb-1, Math.max(cy, yb - 0.35*(yf-yb)/Math.max(0.01, AF.S-1))); // horizonte: se conserva al menos el 65 % del suelo entre el fondo y los pies
  const rb = (yf-cy)/(yb-cy), t = rb*(S-1)/(rb-S);
  return {S, cy, yb, yf, t, yb2: cy + S*(yb-cy)};
}
function afDibujar(cv, p, vivo){
  const st = vivo || {limpio:AF.limpio, suj:AF.suj, box:AF.box, suelo:AF.suelo, W0:EF.W, H0:EF.H}, x = cv.getContext('2d'), W = cv.width, H = cv.height; x.setTransform(1,0,0,1,0,0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  if(!vivo && (AF.orig || !AF.limpio)){ x.drawImage(EF.img && AF.limpio ? EF.img : EF.src,0,0,W,H); return; }
  const f = st.limpio, e = f.width/W, g = afGeo(H,p,st), cx = st.box.cx*W/st.W0, S = g.S;
  const finY = g.yb === null ? H : Math.min(H, Math.ceil(g.yb2));
  x.drawImage(f, (cx-cx/S)*e, (g.cy-g.cy/S)*e, W/S*e, finY/S*e, 0, 0, W, finY);
  if(g.yb !== null) for(let y=finY;y<H;y++){ let ys = y, s = 1;
    if(y < g.yf){ const r = (1+g.t)*(g.yf-g.cy)/(y-g.cy) - g.t; ys = g.cy + (g.yf-g.cy)/r; s = (y-g.cy)/(ys-g.cy); }
    x.drawImage(f, (cx-cx/s)*e, Math.min(ys*e, f.height-1), W/s*e, 1, 0, y, W, 1); }
  if(AF.blur>0 && ('filter' in x)){ // desenfoque del fondo, que se apaga en el suelo cerca de los pies
    const bl = AF.blur/100*0.016*Math.max(W,H)*p, t = AF._b || (AF._b = afLienzo(W,H)); t.width = W; t.height = H; const tx = t.getContext('2d');
    if(bl>0.3){ const mg = Math.ceil(bl*2); tx.filter = 'blur(' + bl.toFixed(1) + 'px)'; tx.drawImage(cv,-mg,-mg,W+2*mg,H+2*mg); tx.filter = 'none';
      if(g.yb !== null){ const gr = tx.createLinearGradient(0,g.yb2,0,g.yf); gr.addColorStop(0,'#000'); gr.addColorStop(1,'rgba(0,0,0,0)'); tx.globalCompositeOperation = 'destination-in'; tx.fillStyle = gr; tx.fillRect(0,0,W,H); }
      x.drawImage(t,0,0); } }
  x.drawImage(st.suj,0,0,W,H);
  if(AF.guia && !vivo && !EF.rec && g.yb !== null){ x.strokeStyle = '#D49A6A'; x.lineWidth = Math.max(2,H/250); x.setLineDash([12,8]); x.beginPath(); x.moveTo(0,g.yb2); x.lineTo(W,g.yb2); x.stroke(); x.setLineDash([]); }
}
function afFoto(){ // exporta a la resolución preparada, no a la de pantalla
  if(!AF.limpio){ efMsg('Primero toca el sujeto en la foto.', true); return; }
  const c = afLienzo(AF.limpio.width, AF.limpio.height), g = AF.guia, o = AF.orig; AF.guia = AF.orig = false; afDibujar(c, EF.p || 1); AF.guia = g; AF.orig = o;
  c.toBlob(b=>{ if(b) efEntregar(b,'fondo-cerca.jpg'); }, 'image/jpeg', 0.93);
}

/* ---------- recorte por IA: MediaPipe, compartido con la cámara en vivo ---------- */
const AF_LIB = window.AF_LIB || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/';
const AF_MOD = window.AF_MOD || 'https://storage.googleapis.com/mediapipe-models/';
const AF_MODELO = { toque:'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite', persona:'image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite' };
async function afBaja(url, aviso){ // descarga con avance
  const r = await fetch(url); if(!r.ok) throw new Error('descarga ' + r.status); const tot = +r.headers.get('content-length') || 0, lec = r.body.getReader(), tr = []; let n = 0;
  for(;;){ const {done, value} = await lec.read(); if(done) break; tr.push(value); n += value.length; if(aviso && tot) aviso(Math.min(100, Math.round(n/tot*100))); }
  const o = new Uint8Array(n); let p = 0; for(const x of tr){ o.set(x,p); p += x.length; } return o;
}
const afMotores = {};
function afMotor(tipo, aviso){ // tipo: 'toque' (cualquier objeto, por un punto) o 'persona' (automático, más rápido)
  if(!afMotores[tipo]){ afMotores[tipo] = (async()=>{
    aviso('Descargando la IA que recorta (solo la primera vez)…');
    if(!AF.V){ AF.V = await import(AF_LIB + 'vision_bundle.mjs'); AF.fs = await AF.V.FilesetResolver.forVisionTasks(AF_LIB + 'wasm'); }
    const buf = await afBaja(AF_MOD + AF_MODELO[tipo], p=>aviso('Descargando la IA que recorta… ' + p + '%')), K = tipo==='toque' ? AF.V.InteractiveSegmenter : AF.V.ImageSegmenter;
    const crear = d=>K.createFromOptions(AF.fs, Object.assign({baseOptions:{modelAssetBuffer:buf.slice(), delegate:d}, outputConfidenceMasks:true, outputCategoryMask:false}, tipo==='toque' ? {} : {runningMode:'VIDEO'}));
    try{ return await crear('GPU'); }catch(e){ return await crear('CPU'); } })();
    afMotores[tipo].catch(()=>{ delete afMotores[tipo]; }); }
  return afMotores[tipo];
}
function afSegmenta(m, tipo, cv, pt){ // → {w, h, a: confianza 0..1}
  const r = tipo==='toque' ? m.segment(cv, {keypoint:{x:pt[0], y:pt[1]}}) : m.segmentForVideo(cv, performance.now()), k = r.confidenceMasks[0], o = {w:k.width, h:k.height, a:k.getAsFloat32Array().slice()}; r.close(); return o;
}

/* ---------- sujeto con un toque ---------- */
async function afToque(e){
  if(!EF.src || AF.ocupado || EF.edit) return; const cv = efEl('efCv'), rc = cv.getBoundingClientRect();
  const esc = Math.min(rc.width/EF.W, rc.height/EF.H), px = (e.clientX-rc.left-(rc.width-EF.W*esc)/2)/esc, py = (e.clientY-rc.top-(rc.height-EF.H*esc)/2)/esc; if(px<0||py<0||px>=EF.W||py>=EF.H) return;
  const suma = EF.hasMask; if(AF.quitar && !suma){ efMsg('Primero toca el sujeto; después puedes quitar partes.', true); return; }
  efPlay(false); AF.ocupado = true; const src = EF.src; let ok = false;
  try{
    const m = await afMotor('toque', efMsg); efMsg('Recortando el sujeto…'); await new Promise(r=>setTimeout(r,30)); if(EF.src !== src) return;
    const s = afSegmenta(m, 'toque', src, [px/EF.W, py/EF.H]), antes = EF.mask.slice();
    // el primer toque define el sujeto; los siguientes le agregan o le quitan la pieza tocada
    for(let y=0;y<EF.H;y++) for(let x=0;x<EF.W;x++){ const i=y*EF.W+x, v = s.a[Math.min(s.h-1,(y*s.h/EF.H)|0)*s.w + Math.min(s.w-1,(x*s.w/EF.W)|0)] > 0.5 ? 1 : 0; EF.mask[i] = !suma ? v : (AF.quitar ? (v ? 0 : EF.mask[i]) : (v | EF.mask[i])); }
    afLimpiaMascara(); ok = EF.mask.some(v=>v); if(!ok){ EF.mask.set(antes); efMsg('No reconocí un sujeto ahí. Prueba tocando más al centro.', true); }
    EF.hasMask = EF.mask.some(v=>v); AF.sucio = true;
  }catch(err){ efMsg('No se pudo usar la IA (' + (err && err.message || err) + '). Usa «Marcar sujeto» y píntalo con el dedo.', true); }
  finally{ AF.ocupado = false; }
  if(ok){ AF.suelo = null; await afPreparar(); efConstruir(); }
}
function afLimpiaMascara(){ // quita islas sueltas y tapa agujeros chicos
  const W = EF.W, H = EF.H, m = EF.mask, et = new Int32Array(W*H), pila = new Int32Array(W*H); let tot = 0; for(const v of m) tot += v;
  let id = 0; for(let s=0;s<W*H;s++){ if(et[s]) continue; id++; const val = m[s]; let sp = 0, borde = false; const comp = []; pila[sp++] = s; et[s] = id;
    while(sp){ const i = pila[--sp], x = i%W, y = (i/W)|0; comp.push(i); if(!x||!y||x===W-1||y===H-1) borde = true;
      if(x&&!et[i-1]&&m[i-1]===val){et[i-1]=id;pila[sp++]=i-1;} if(x<W-1&&!et[i+1]&&m[i+1]===val){et[i+1]=id;pila[sp++]=i+1;} if(y&&!et[i-W]&&m[i-W]===val){et[i-W]=id;pila[sp++]=i-W;} if(y<H-1&&!et[i+W]&&m[i+W]===val){et[i+W]=id;pila[sp++]=i+W;} }
    if(val ? comp.length < tot*0.03 : (!borde && comp.length < tot*0.01)) for(const i of comp) m[i] = val?0:1; }
}

/* ---------- interfaz ---------- */
const AF_CTL = `<div id="afCtl" style="display:none">
  <div class="ef-row"><label>Cuánto acercar <b id="afSv">×1.8</b><input type="range" id="afS" min="100" max="300" value="180"></label>
    <label>Desenfoque del fondo<input type="range" id="afB" min="0" max="100" value="25"></label></div>
  <div class="ef-row" style="margin-top:8px"><button type="button" class="btn-sm" id="afOrig">👁 Ver original</button><button type="button" class="btn-sm" id="afOtro">👆 Elegir otro sujeto</button><button type="button" class="btn-sm" id="afQuitar">➕ Tocar agrega</button></div>
  <div class="ef-row" style="margin-top:8px"><label id="afSueloBox">Dónde termina el suelo<input type="range" id="afSuelo" min="5" max="99" value="80"></label></div></div>`;
function afUI(){ const on = afActivo(); efEl('afCtl').style.display = on ? '' : 'none'; ['efInt','efDS'].forEach(i=>{ efEl(i).closest('label').style.display = on ? 'none' : ''; }); efEl('efIAbtn').style.display = on ? 'none' : '';
  avUI(on); if(!on || !EF.src) return;
  if(!EF.hasMask) efMsg('👆 Toca el sujeto en la foto y la app lo recorta sola.'); else if(AF.sucio) afPreparar(); else { EF.p = 1; efEl('efP').value = 100; efDibujar(); } }
function afInit(){
  avInit();
  const cv = efEl('efCv'); cv.addEventListener('click', e=>{ if(afActivo()) afToque(e); });
  const sinPausa = ()=>{ AF.orig = false; efEl('afOrig').textContent = '👁 Ver original'; };
  efEl('afS').addEventListener('input', e=>{ AF.S = e.target.value/100; efEl('afSv').textContent = '×' + AF.S.toFixed(1); sinPausa(); if(!EF.play && !EF.p){ EF.p = 1; efEl('efP').value = 100; } efDibujar(); });
  efEl('afB').addEventListener('input', e=>{ AF.blur = +e.target.value; sinPausa(); efDibujar(); });
  const su = efEl('afSuelo'); su.addEventListener('input', ()=>{ AF.suelo = su.value/100; AF.guia = true; sinPausa(); efDibujar(); }); su.addEventListener('change', ()=>{ AF.guia = false; efDibujar(); });
  efEl('afOrig').addEventListener('click', ()=>{ efPlay(false); AF.orig = !AF.orig; efEl('afOrig').textContent = AF.orig ? '✨ Ver efecto' : '👁 Ver original'; efDibujar(); });
  efEl('afOtro').addEventListener('click', ()=>{ if(!EF.src || AF.ocupado) return; efPlay(false); afReset(); EF.mask.fill(0); EF.hasMask = false; efDibujar(); afUI(); });
  efEl('afQuitar').addEventListener('click', e=>{ AF.quitar = !AF.quitar; e.target.textContent = AF.quitar ? '➖ Tocar quita' : '➕ Tocar agrega'; e.target.classList.toggle('on', AF.quitar); });
}
