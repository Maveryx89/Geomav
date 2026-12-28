"use strict";
/* Herramienta «Efectos de foto» (grupo: Herramientas): Vértigo (Dolly Zoom), Avance de cámara y Parallax 3D a partir de UNA foto.
   Separa la foto en capas por profundidad (sujeto marcado a mano o mapa de profundidad por IA) y mueve cada capa según la
   geometría de cámara. Todo se procesa en el equipo; la IA (opcional) descarga un modelo la primera vez. */
const EF = { img:null, W:0, H:0, src:null, near:null, mask:null, hasMask:false, bin:null, layers:[], base:null, ns:0.9, r:null,
  cx:0, cy:0, K:14, efecto:'vertigo', dir:1, inten:0.8, dur:3, p:0, play:false, edit:false, brush:36, erase:false, t0:0, rec:false,
  depthSrc:'manual', iaNear:null, iaPipe:null, busy:false, maskC:null, hasSky:false, skyStyle:'atardecer', fogCv:null, skyCv:null, skyTex:{} };
const EF_MAXLADO = 1024;
function efEl(id){ return document.getElementById(id); }
function efMsg(t, err){ const e = efEl('efMsg'); if(e){ e.textContent = t||''; e.className = 'ef-msg' + (err?' err':''); } }
function efClamp(v,a,b){ return v<a?a:(v>b?b:v); }

/* ---------- carga ---------- */
function efCargar(file){
  if(!file) return;
  if(!(file.type||'').startsWith('image/') && !/\.(jpe?g|png|webp|bmp|gif)$/i.test(file.name||'')){ efMsg('Elige una imagen JPG, PNG o WebP.', true); return; }
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = ()=>{
    URL.revokeObjectURL(url);
    const k = Math.min(1, EF_MAXLADO/Math.max(img.naturalWidth, img.naturalHeight));
    EF.W = Math.max(2, Math.round(img.naturalWidth*k)); EF.H = Math.max(2, Math.round(img.naturalHeight*k));
    EF.W -= EF.W%2; EF.H -= EF.H%2;
    const c = document.createElement('canvas'); c.width = EF.W; c.height = EF.H;
    c.getContext('2d').drawImage(img,0,0,EF.W,EF.H);
    EF.src = c; EF.img = img; EF.mask = new Uint8Array(EF.W*EF.H); EF.maskC = new Uint8Array(EF.W*EF.H); EF.hasMask = false; EF.hasSky = false; EF.skyTex = {}; EF.iaNear = null; EF.p = 0; EF.play = false; afReset();
    const cv = efEl('efCv'); cv.width = EF.W; cv.height = EF.H;
    efEl('efVacio').style.display = 'none'; efEl('efCtl').style.display = '';
    efMsg('Foto cargada. Marca el sujeto con «✏️ Marcar sujeto» para un mejor resultado (o usa la IA).');
    efConstruir(); efDibujar(); afUI();
  };
  img.onerror = ()=>{ URL.revokeObjectURL(url); efMsg('No se pudo leer la imagen.', true); };
  img.src = url;
}

/* ---------- mapa de cercanía (0 = lejos, 1 = cerca) ---------- */
function efBoxBlur(a, w, h, rad){
  const out = new Float32Array(a.length), tmp = new Float32Array(a.length), n = rad*2+1;
  for(let y=0;y<h;y++){ let s=0; const o=y*w;
    for(let x=-rad;x<=rad;x++) s += a[o+efClamp(x,0,w-1)];
    for(let x=0;x<w;x++){ tmp[o+x] = s/n; s += a[o+Math.min(w-1,x+rad+1)] - a[o+Math.max(0,x-rad)]; } }
  for(let x=0;x<w;x++){ let s=0;
    for(let y=-rad;y<=rad;y++) s += tmp[efClamp(y,0,h-1)*w+x];
    for(let y=0;y<h;y++){ out[y*w+x] = s/n; s += tmp[Math.min(h-1,y+rad+1)*w+x] - tmp[Math.max(0,y-rad)*w+x]; } }
  return out;
}
function efMapaCercania(){
  const W = EF.W, H = EF.H, N = new Float32Array(W*H);
  // centro del sujeto
  let sx=0, sy=0, sn=0;
  if(EF.hasMask){ for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(EF.mask[y*W+x]){ sx+=x; sy+=y; sn++; } }
  if(sn>0){ EF.cx = sx/sn; EF.cy = sy/sn; } else { EF.cx = W/2; EF.cy = H*0.55; }
  const m = new Float32Array(W*H); if(EF.hasMask) for(let i=0;i<m.length;i++) m[i] = EF.mask[i] ? 1 : 0;
  const ms = m; // borde duro: evita capas intermedias con estelas
  if(EF.depthSrc === 'ia' && EF.iaNear){
    for(let i=0;i<N.length;i++) N[i] = EF.iaNear[i];
    if(sn>0){ let a=0; for(let i=0;i<m.length;i++) if(m[i]) a += N[i]; EF.ns = a/sn; }
    else { let a=0,c=0; const x0=Math.round(W*0.42), x1=Math.round(W*0.58), y0=Math.round(H*0.42), y1=Math.round(H*0.58);
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ a += N[y*W+x]; c++; } EF.ns = a/Math.max(1,c); }
    EF.ns = efClamp(EF.ns, 0.2, 0.98);
  } else {
    // sin IA: el sujeto queda cerca; el resto se aleja con el horizonte (abajo = más cerca, arriba = más lejos)
    for(let y=0;y<H;y++){ const g = 0.12 + 0.30*(y/H);
      for(let x=0;x<W;x++){ const i=y*W+x;
        let v = g;
        if(EF.hasMask) v = g*(1-ms[i]) + 0.9*ms[i];
        N[i] = v; } }
    EF.ns = 0.9;
    if(!EF.hasMask){ // sujeto por defecto: elipse suave al centro
      for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const dx=(x-W/2)/(W*0.22), dy=(y-H*0.55)/(H*0.30), d=dx*dx+dy*dy;
        if(d<1){ const w = (1-d); N[y*W+x] = Math.max(N[y*W+x], 0.12+0.78*Math.min(1,w*2.2)); } }
    }
  }
  return N;
}
function efConstruir(){
  if(!EF.src) return;
  const W = EF.W, H = EF.H, K = EF.K, N = efMapaCercania(); EF.near = N;
  const sd = EF.src.getContext('2d').getImageData(0,0,W,H).data;
  const bin = new Uint8Array(W*H), eps = 0.08, zs = 1/(eps+EF.ns);
  const rr = new Float32Array(W*H);
  for(let i=0;i<bin.length;i++){ bin[i] = Math.min(K-1, Math.floor(N[i]*K)); rr[i] = (1/(eps+N[i]))/zs; }
  EF.bin = bin; EF.r = rr;
  // r típico de cada capa
  EF.rBin = new Float32Array(K); EF.nBin = new Float32Array(K); const cnt = new Uint32Array(K);
  for(let i=0;i<bin.length;i++){ EF.rBin[bin[i]] += rr[i]; EF.nBin[bin[i]] += N[i]; cnt[bin[i]]++; }
  EF.layers = [];
  for(let k=0;k<K;k++){
    if(!cnt[k]) continue; EF.rBin[k] /= cnt[k]; EF.nBin[k] /= cnt[k];
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d'), id = cx.createImageData(W,H), d = id.data;
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const i = y*W+x, b = bin[i]; let on = (b===k);
      if(!on && b<k){ // engorda 1 px sobre las capas más lejanas para evitar grietas
        if((x>0 && bin[i-1]===k) || (x<W-1 && bin[i+1]===k) || (y>0 && bin[i-W]===k) || (y<H-1 && bin[i+W]===k)) on = true; }
      if(on){ const j=i*4; d[j]=sd[j]; d[j+1]=sd[j+1]; d[j+2]=sd[j+2]; d[j+3]=255; } }
    cx.putImageData(id,0,0);
    EF.layers.push({k, cv:c, r:EF.rBin[k], n:EF.nBin[k]});
  }
  EF.base = efFondoRelleno(sd, N);
  const fc = document.createElement('canvas'); fc.width = W; fc.height = H;
  const fx = fc.getContext('2d'), fi = fx.createImageData(W,H);
  for(let i=0;i<W*H;i++){ const j=i*4; fi.data[j]=205; fi.data[j+1]=216; fi.data[j+2]=228; fi.data[j+3]=Math.round(255*Math.pow(1-N[i],1.4)); }
  fx.putImageData(fi,0,0); EF.fogCv = fc; EF.skyCv = null;
}
/* ---------- cielo ---------- */
function efSkyMask(){
  const W = EF.W, H = EF.H, sd = EF.src.getContext('2d').getImageData(0,0,W,H).data, m = new Float32Array(W*H);
  if(EF.hasSky){ for(let i=0;i<m.length;i++) m[i] = EF.maskC[i] ? 1 : 0; }
  else {
    const cand = new Uint8Array(W*H), seen = new Uint8Array(W*H), st = new Int32Array(W*H); let sp = 0;
    for(let i=0;i<W*H;i++){ const r=sd[i*4], g=sd[i*4+1], b=sd[i*4+2], mx=Math.max(r,g,b), mn=Math.min(r,g,b), lum=.299*r+.587*g+.114*b;
      if((b>=r+8 && b>=g-6 && lum>70) || (mn>170 && mx-mn<30)) cand[i] = 1; }
    for(let x=0;x<W;x++) if(cand[x]){ st[sp++] = x; seen[x] = 1; }
    while(sp){ const i = st[--sp]; m[i] = 1; const x = i%W, y = (i/W)|0;
      if(x>0 && cand[i-1] && !seen[i-1]){ seen[i-1]=1; st[sp++]=i-1; } if(x<W-1 && cand[i+1] && !seen[i+1]){ seen[i+1]=1; st[sp++]=i+1; }
      if(y>0 && cand[i-W] && !seen[i-W]){ seen[i-W]=1; st[sp++]=i-W; } if(y<H-1 && cand[i+W] && !seen[i+W]){ seen[i+W]=1; st[sp++]=i+W; } }
  }
  return efBoxBlur(m, W, H, 2);
}
function efSkyTex(est, W, H){
  const c = document.createElement('canvas'); c.width = Math.round(W*1.4); c.height = H; const x = c.getContext('2d');
  const G = {atardecer:['#1c2a6b','#7a3f8f','#ff7e5f','#ffc27a'], noche:['#02030d','#0a1030','#16224f'], nublado:['#6b7480','#9aa3ad','#c4c9cf'], azul:['#1c6fd1','#4f9be8','#bfe0ff']}[est] || ['#1c6fd1','#bfe0ff'];
  const g = x.createLinearGradient(0,0,0,H); G.forEach((col,i)=>g.addColorStop(i/(G.length-1), col)); x.fillStyle = g; x.fillRect(0,0,c.width,H);
  const n = document.createElement('canvas'); n.width = 96; n.height = 32; const nx = n.getContext('2d'), id = nx.createImageData(96,32), A = est==='noche' ? .12 : est==='nublado' ? .8 : .55;
  for(let i=0;i<96*32;i++){ const v = Math.random(); id.data[i*4]=255; id.data[i*4+1]=255; id.data[i*4+2]=255; id.data[i*4+3]=Math.round(v*v*255*A); }
  nx.putImageData(id,0,0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; if('filter' in x) x.filter = 'blur(' + Math.round(H/40) + 'px)'; x.drawImage(n, 0, 0, c.width, H*0.75); x.filter = 'none';
  if(est === 'noche'){ for(let i=0;i<300;i++){ x.fillStyle = 'rgba(255,255,255,' + (0.3+Math.random()*0.7) + ')'; const s = Math.random()<.1 ? 2 : 1; x.fillRect(Math.random()*c.width, Math.random()*H*0.8, s, s); } }
  return c;
}
function efDibujaCielo(ctx, p){
  const W = EF.W, H = EF.H, st = EF.skyStyle;
  if(!EF.skyCv){ const m = efSkyMask(), c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), id = cx.createImageData(W,H);
    for(let i=0;i<W*H;i++){ id.data[i*4]=255; id.data[i*4+1]=255; id.data[i*4+2]=255; id.data[i*4+3]=Math.round(255*m[i]); } cx.putImageData(id,0,0); EF.skyCv = c; }
  if(!EF.skyTex[st]) EF.skyTex[st] = efSkyTex(st, W, H);
  ctx.drawImage(EF.src,0,0);
  const tint = {atardecer:['#ffb27a',.28], noche:['#3b4f86',.45], nublado:['#9aa6b5',.2]}[st];
  if(tint){ ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = Math.min(.8, tint[1]*EF.inten/0.8); ctx.fillStyle = tint[0]; ctx.fillRect(0,0,W,H); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  const t = EF._tmp || (EF._tmp = document.createElement('canvas')); t.width = W; t.height = H; const tx = t.getContext('2d');
  tx.drawImage(EF.skyTex[st], -p*0.3*W, 0); tx.globalCompositeOperation = 'destination-in'; tx.drawImage(EF.skyCv, 0, 0); tx.globalCompositeOperation = 'source-over';
  ctx.drawImage(t,0,0);
}
function efMk(){ return EF.efecto === 'cielo' ? EF.maskC : EF.mask; }
/* Fondo sin el sujeto: se rellena lo cercano con el color del entorno (pirámide push-pull a baja resolución) */
function efFondoRelleno(sd, N){
  const W = EF.W, H = EF.H, thr = EF.ns*0.72;
  const sw = Math.max(8, Math.round(W/4)), sh = Math.max(8, Math.round(H/4));
  let lv = [{w:sw, h:sh, c:new Float32Array(sw*sh*3), a:new Float32Array(sw*sh)}];
  const f = W/sw, g = H/sh;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(N[i] < thr){
    const L=lv[0], j=(Math.min(sh-1,(y/g)|0)*sw + Math.min(sw-1,(x/f)|0)); L.c[j*3]+=sd[i*4]; L.c[j*3+1]+=sd[i*4+1]; L.c[j*3+2]+=sd[i*4+2]; L.a[j]+=1; } }
  while(lv[lv.length-1].w > 2 && lv[lv.length-1].h > 2){
    const P = lv[lv.length-1], w=Math.max(1,P.w>>1), h=Math.max(1,P.h>>1), Q={w,h,c:new Float32Array(w*h*3),a:new Float32Array(w*h)};
    for(let y=0;y<P.h;y++) for(let x=0;x<P.w;x++){ const j=y*P.w+x, q=Math.min(h-1,y>>1)*w+Math.min(w-1,x>>1);
      Q.c[q*3]+=P.c[j*3]; Q.c[q*3+1]+=P.c[j*3+1]; Q.c[q*3+2]+=P.c[j*3+2]; Q.a[q]+=P.a[j]; }
    lv.push(Q); }
  // sube: donde no hay datos usa el nivel superior
  const col = new Float32Array(sw*sh*3);
  const up = (L, x, y)=>{ const j = Math.min(L.h-1,y)*L.w+Math.min(L.w-1,x); return L.a[j] ? [L.c[j*3]/L.a[j], L.c[j*3+1]/L.a[j], L.c[j*3+2]/L.a[j]] : null; };
  for(let y=0;y<sh;y++) for(let x=0;x<sw;x++){
    let v = null, lx=x, ly=y;
    for(let l=0;l<lv.length && !v;l++){ v = up(lv[l], lx, ly); lx >>= 1; ly >>= 1; }
    if(!v) v = [128,128,128]; const j=(y*sw+x)*3; col[j]=v[0]; col[j+1]=v[1]; col[j+2]=v[2]; }
  const sm = document.createElement('canvas'); sm.width = sw; sm.height = sh;
  const sc = sm.getContext('2d'), id = sc.createImageData(sw,sh);
  for(let i=0;i<sw*sh;i++){ id.data[i*4]=col[i*3]; id.data[i*4+1]=col[i*3+1]; id.data[i*4+2]=col[i*3+2]; id.data[i*4+3]=255; }
  sc.putImageData(id,0,0);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const oc = out.getContext('2d'); oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
  oc.drawImage(sm,0,0,W,H);
  // donde el fondo original es válido, se conserva el detalle real
  const valid = document.createElement('canvas'); valid.width = W; valid.height = H;
  const vc = valid.getContext('2d'), vd = vc.createImageData(W,H);
  for(let i=0;i<W*H;i++){ if(N[i] < thr){ vd.data[i*4]=sd[i*4]; vd.data[i*4+1]=sd[i*4+1]; vd.data[i*4+2]=sd[i*4+2]; vd.data[i*4+3]=255; } }
  vc.putImageData(vd,0,0); oc.drawImage(valid,0,0);
  return out;
}

/* ---------- geometría de cámara ---------- */
function efEscala(r, p){ // escala de una capa con profundidad relativa r (sujeto = 1)
  const I = EF.inten*p*EF.dir;
  if(EF.efecto === 'vertigo'){ const t = I; const den = Math.max(0.12, r + t); return efClamp((1+t)*r/den, 0.25, 4); }
  if(EF.efecto === 'avance'){ const u = EF.inten*p*0.7*(EF.dir>0?1:-0.6); const den = Math.max(0.12, r - u); return efClamp(r/den, 0.3, 4); }
  return 1;
}
function efDibujar(){
  const cv = efEl('efCv'); if(!cv || !EF.src) return;
  const ctx = cv.getContext('2d'), W = EF.W, H = EF.H;
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,H);
  if(EF.edit){ ctx.drawImage(EF.src,0,0);
    if(EF.efecto === 'cielo' ? EF.hasSky : EF.hasMask){ const o = ctx.getImageData(0,0,W,H), d = o.data, m = efMk();
      for(let i=0;i<m.length;i++) if(m[i]){ const j=i*4; d[j]=d[j]*0.45+212*0.55; d[j+1]=d[j+1]*0.45+154*0.55; d[j+2]=d[j+2]*0.45+106*0.55; }
      ctx.putImageData(o,0,0); }
    return; }
  if(EF.efecto === 'acercar'){ afDibujar(cv, EF.p); return; }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const p = EF.p, cx = EF.cx, cy = EF.cy;
  if(EF.efecto === 'cielo'){ efDibujaCielo(ctx, p); return; }
  if(EF.efecto === 'niebla'){ ctx.drawImage(EF.src,0,0); if(EF.fogCv){ ctx.globalAlpha = efClamp(EF.inten*p*0.85, 0, 1); ctx.drawImage(EF.fogCv,0,0); ctx.globalAlpha = 1; } return; }
  if(EF.efecto === 'rack' || EF.efecto === 'bokeh'){
    const nf = EF.efecto === 'rack' ? 0.92 - p*0.8 : EF.ns, amp = (EF.efecto === 'rack' ? 26 : 30*(0.3+0.7*p))*EF.inten, hay = ('filter' in ctx);
    const put = (cvs, n, g)=>{ const b = hay ? Math.min(40, Math.round(Math.abs(n-nf)*amp)) : 0; ctx.filter = b>0 ? 'blur(' + b + 'px)' : 'none';
      if(g){ ctx.setTransform(g,0,0,g, W/2*(1-g), H/2*(1-g)); } ctx.drawImage(cvs,0,0); ctx.setTransform(1,0,0,1,0,0); };
    put(EF.base, 0.05, 1.08); for(const L of EF.layers) put(L.cv, L.n); ctx.filter = 'none'; return; }
  if(EF.efecto === 'zoom3d'){
    const put = (cvs, n)=>{ const s = 1 + 0.35*EF.inten*p*(0.45+n); ctx.setTransform(s,0,0,s, cx-s*cx, cy-s*cy); ctx.drawImage(cvs,0,0); };
    put(EF.base, 0.05); for(const L of EF.layers) put(L.cv, L.n); ctx.setTransform(1,0,0,1,0,0); return; }
  if(EF.efecto === 'parallax' || EF.efecto === 'wiggle'){
    const A = EF.inten*0.035*W, ang = p*Math.PI*2, wg = EF.efecto === 'wiggle', dx = wg ? Math.sin(ang)*A*1.5 : Math.cos(ang)*A, dy = wg ? 0 : Math.sin(ang)*A*0.55, z0 = 1.07;
    const draw = (cvs, n)=>{ const off = (n-0.25)*2; const ox = -dx*off, oy = -dy*off;
      ctx.setTransform(z0,0,0,z0, W/2*(1-z0)+ox, H/2*(1-z0)+oy); ctx.drawImage(cvs,0,0); };
    draw(EF.base, 0.05); for(const L of EF.layers) draw(L.cv, L.n);
    ctx.setTransform(1,0,0,1,0,0); return;
  }
  const rb = EF.layers.length ? Math.max.apply(null, EF.layers.map(L=>L.r)) : 3;
  const put = (cvs, r)=>{ const s = efEscala(r, p); ctx.setTransform(s,0,0,s, cx-s*cx, cy-s*cy); ctx.drawImage(cvs,0,0); };
  put(EF.base, rb); for(const L of EF.layers) put(L.cv, L.r);
  ctx.setTransform(1,0,0,1,0,0);
}

/* ---------- animación ---------- */
function efTick(ts){
  if(!EF.play){ return; }
  if(!EF.t0) EF.t0 = ts;
  const ph = ((ts-EF.t0)/1000/EF.dur) % 2; EF.p = ph<1 ? ph : 2-ph;
  const s = efEl('efP'); if(s) s.value = Math.round(EF.p*100);
  efDibujar(); requestAnimationFrame(efTick);
}
function efPlay(on){
  EF.play = on; EF.t0 = 0; const b = efEl('efPlay'); if(b) b.textContent = on ? '⏸ Pausar' : '▶ Reproducir';
  if(on){ EF.edit = false; efEditUI(); requestAnimationFrame(efTick); }
}
function efEditUI(){
  const b = efEl('efEdit'), br = efEl('efBrushBox');
  if(b) b.textContent = EF.edit ? '✔ Listo' : (EF.efecto === 'cielo' ? '✏️ Marcar cielo' : '✏️ Marcar sujeto');
  if(br) br.style.display = EF.edit ? '' : 'none';
  const cv = efEl('efCv'); if(cv) cv.style.touchAction = EF.edit ? 'none' : 'auto';
}

/* ---------- pincel ---------- */
function efPincel(e){
  const cv = efEl('efCv'), rc = cv.getBoundingClientRect(), W = EF.W, H = EF.H;
  const x = (e.clientX-rc.left)*W/rc.width, y = (e.clientY-rc.top)*H/rc.height, r = EF.brush*W/rc.width*1.0, r2 = r*r;
  const x0 = Math.max(0,Math.floor(x-r)), x1 = Math.min(W-1,Math.ceil(x+r)), y0 = Math.max(0,Math.floor(y-r)), y1 = Math.min(H-1,Math.ceil(y+r));
  for(let yy=y0;yy<=y1;yy++) for(let xx=x0;xx<=x1;xx++){ const dx=xx-x, dy=yy-y; if(dx*dx+dy*dy<=r2) efMk()[yy*W+xx] = EF.erase?0:1; }
  if(EF.efecto === 'cielo') EF.hasSky = EF.maskC.some(v=>v); else EF.hasMask = EF.mask.some(v=>v);
  efDibujar();
}

/* ---------- IA (opcional) ---------- */
function efBtnIA(txt){ const b = efEl('efIAbtn'); if(b){ b.textContent = txt; b.disabled = /⏳/.test(txt); } }
async function efIA(){
  if(!EF.src){ efMsg('Primero carga una foto y luego elige «IA».', true); efEl('efDS').value = 'manual'; return; }
  if(EF.busy){ efMsg('Ya se está descargando el modelo, espera un momento…'); return; }
  EF.busy = true;
  try{
    efMsg('Conectando para descargar la librería de IA…'); efBtnIA('⏳ Conectando…');
    if(!EF.iaPipe){
      const mod = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm');
      try{ mod.env.backends.onnx.wasm.proxy = true; mod.env.backends.onnx.wasm.numThreads = 1; }catch(e){}   // el cálculo corre en un hilo aparte: la pantalla no se congela
      EF.iaPipe = await mod.pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { progress_callback: p=>{ if(p && p.status === 'progress' && isFinite(p.progress)) { efMsg('Descargando modelo de IA… ' + Math.round(p.progress) + '%'); efBtnIA('⏳ Descargando… ' + Math.round(p.progress) + '%'); } else if(p && p.status === 'initiate') efMsg('Conectando para descargar el modelo…'); } });
    }
    efMsg('Calculando profundidad… (puede tardar unos segundos)'); efBtnIA('⏳ Calculando…');
    await new Promise(r=>setTimeout(r,80));
    const kk = Math.min(1, 392/Math.max(EF.src.width, EF.src.height)), sc = document.createElement('canvas'); sc.width = Math.round(EF.src.width*kk); sc.height = Math.round(EF.src.height*kk); sc.getContext('2d').drawImage(EF.src,0,0,sc.width,sc.height);
    const url = sc.toDataURL('image/jpeg', .9), out = await EF.iaPipe(url), dep = out.depth;
    const c = document.createElement('canvas'); c.width = dep.width; c.height = dep.height;
    const cx = c.getContext('2d'), id = cx.createImageData(dep.width, dep.height), ch = dep.channels || 1;
    for(let i=0;i<dep.width*dep.height;i++){ const v = dep.data[i*ch]; id.data[i*4]=v; id.data[i*4+1]=v; id.data[i*4+2]=v; id.data[i*4+3]=255; }
    cx.putImageData(id,0,0);
    const c2 = document.createElement('canvas'); c2.width = EF.W; c2.height = EF.H;
    const c2x = c2.getContext('2d'); c2x.imageSmoothingQuality = 'high'; c2x.drawImage(c,0,0,EF.W,EF.H);
    const d2 = c2x.getImageData(0,0,EF.W,EF.H).data, near = new Float32Array(EF.W*EF.H);
    for(let i=0;i<near.length;i++) near[i] = d2[i*4]/255;
    EF.iaNear = efBoxBlur(near, EF.W, EF.H, 1); EF.depthSrc = 'ia';
    efEl('efDS').value = 'ia'; efConstruir(); efDibujar(); efMsg('Profundidad por IA lista. Si quieres, marca el sujeto para fijar el foco del efecto.'); efBtnIA('✔ IA lista (recalcular)');
  }catch(err){
    EF.depthSrc = 'manual'; efEl('efDS').value = 'manual';
    efBtnIA('⬇ Reintentar descarga de IA'); efMsg('No se pudo usar la IA (' + (err && err.message ? err.message : err) + '). Revisa tu conexión o marca el sujeto a mano.', true);
  }
  EF.busy = false;
}

/* ---------- exportar ---------- */
function efTipoVideo(){ const c = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']; return c.find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || ''; }
function efEntregar(blob, nombre){
  const f = new File([blob], nombre, {type:blob.type});
  if(navigator.canShare && navigator.canShare({files:[f]})){ navigator.share({files:[f], title:nombre}).catch(()=>efBajar(blob,nombre)); return; }
  efBajar(blob, nombre);
}
function efBajar(blob, nombre){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function efFoto(){ if(EF.efecto === 'acercar'){ afFoto(); return; } efEl('efCv').toBlob(b=>{ if(b) efEntregar(b, 'efecto-' + EF.efecto + '.png'); }, 'image/png'); }
async function efVideo(){
  if(!EF.src || EF.rec) return;
  if(EF.efecto === 'acercar'){ if(!AF.limpio){ efMsg('Primero toca el sujeto en la foto.', true); return; } AF.orig = false; }
  const tipo = efTipoVideo(); if(!tipo){ efMsg('Este navegador no puede grabar video. Usa «Guardar foto» o graba la pantalla.', true); return; }
  efPlay(false); EF.edit = false; efEditUI(); EF.rec = true;
  const cv = efEl('efCv'), st = cv.captureStream(30), chunks = [];
  const mr = new MediaRecorder(st, {mimeType:tipo, videoBitsPerSecond:6000000});
  mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); };
  const fin = new Promise(r=>{ mr.onstop = r; });
  mr.start(); const t0 = performance.now(), D = EF.dur*1000*2;
  await new Promise(res=>{ const paso = ts=>{ const ph = (ts-t0)/(EF.dur*1000); EF.p = ph<1 ? ph : Math.max(0,2-ph);
      efEl('efP').value = Math.round(EF.p*100); efDibujar(); efMsg('Grabando… ' + Math.min(100,Math.round((ts-t0)/D*100)) + '%');
      if(ts-t0 < D) requestAnimationFrame(paso); else res(); }; requestAnimationFrame(paso); });
  mr.stop(); await fin; EF.rec = false; EF.p = EF.efecto === 'acercar' ? 1 : 0; efEl('efP').value = EF.p*100; efDibujar();
  const blob = new Blob(chunks, {type:tipo.split(';')[0]});
  efMsg('Video listo (' + (blob.size/1048576).toFixed(1) + ' MB).');
  efEntregar(blob, 'efecto-' + EF.efecto + (tipo.indexOf('mp4')>=0 ? '.mp4' : '.webm'));
}

/* ---------- interfaz ---------- */
const EF_INFO = {
  acercar:'<strong>Acercar fondo:</strong> toca el sujeto. Se queda nítido y del mismo tamaño, y el fondo crece detrás de él, como con un teleobjetivo.',
  vertigo:'<strong>Vértigo (Dolly Zoom):</strong> la cámara se aleja mientras el zoom se acerca. El sujeto mantiene su tamaño y el fondo se estira hacia él.',
  avance:'<strong>Avance de cámara:</strong> la cámara se acerca al sujeto con perspectiva real; lo cercano crece más rápido que el fondo.',
  parallax:'<strong>Parallax 3D:</strong> la cámara gira suavemente alrededor del sujeto y las capas cercanas se mueven más que las lejanas.',
  wiggle:'<strong>Wiggle 3D:</strong> balanceo lateral rápido que da sensación de relieve, como las fotos 3D de las redes.',
  zoom3d:'<strong>Zoom 3D (Ken Burns):</strong> acercamiento lento en el que lo cercano crece más que el fondo.',
  rack:'<strong>Enfoque animado:</strong> el foco pasa del primer plano al fondo, con desenfoque tipo cine.',
  niebla:'<strong>Niebla:</strong> el fondo se va cubriendo de bruma según su distancia.',
  bokeh:'<strong>Bokeh:</strong> sujeto nítido y fondo desenfocado; el avance abre el diafragma.',
  cielo:'<strong>Cambio de cielo:</strong> detecta el cielo por color y lo reemplaza. Si no lo detecta bien, pulsa «Marcar cielo» y píntalo con el dedo.'
};
const EF_CSS = `
.ef-wrap{display:flex; flex-direction:column; gap:12px; max-width:720px;}
.ef-vis{position:relative; background:var(--paper-sunken); border:1px solid var(--line); border-radius:var(--radius-md); overflow:hidden; display:flex; align-items:center; justify-content:center; min-height:220px;}
.ef-vis canvas{display:block; width:100%; height:auto; max-height:62vh; object-fit:contain;}
.ef-vacio{position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:16px; text-align:center; color:var(--ink-soft); font-size:13px;}
.ef-row{display:flex; flex-wrap:wrap; gap:8px; align-items:center;}
.ef-row label{font-size:12px; color:var(--ink-soft); display:flex; flex-direction:column; gap:3px; flex:1 1 140px; min-width:120px;}
.ef-row input[type=range]{width:100%;}
.ef-row select{padding:6px 8px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); background:var(--paper-raised); color:var(--ink); font:inherit; font-size:13px;}
.ef-tabs{display:flex; gap:6px; flex-wrap:wrap;}
.ef-tabs .btn-sm{flex:1 1 auto;}
.ef-tabs .on{background:var(--ink); color:var(--paper); border-color:var(--ink);}
.ef-pri{background:var(--accent); color:var(--accent-ink); border-color:var(--accent);}
.ef-msg{font-size:12.5px; color:var(--ink-soft); min-height:1.2em;} .ef-msg.err{color:var(--danger);}
.ef-info{font-size:12.5px; color:var(--ink-soft); background:var(--blueprint-soft); border-radius:var(--radius-sm); padding:8px 10px;}
`;
function efSel(id){ EF.efecto = id; document.querySelectorAll('#efTabs .btn-sm').forEach(b=>b.classList.toggle('on', b.dataset.e===id));
  efEl('efInfo').innerHTML = EF_INFO[id]; efEl('efDirBox').style.display = (id==='vertigo' || id==='avance') ? '' : 'none'; efEl('efSkyBox').style.display = id==='cielo' ? '' : 'none'; efEditUI(); if(EF.src && !EF.edit) efDibujar(); afUI(); }
function efInit(){
  const f = efEl('efFile'), cv = efEl('efCv');
  efEl('efPick').addEventListener('click', ()=>f.click());
  efEl('efPick2').addEventListener('click', ()=>f.click());
  f.addEventListener('change', ()=>{ efCargar(f.files[0]); f.value=''; });
  document.querySelectorAll('#efTabs .btn-sm').forEach(b=>b.addEventListener('click', ()=>efSel(b.dataset.e)));
  efEl('efP').addEventListener('input', e=>{ efPlay(false); EF.p = e.target.value/100; efDibujar(); });
  efEl('efInt').addEventListener('input', e=>{ EF.inten = e.target.value/100; efDibujar(); });
  efEl('efDur').addEventListener('input', e=>{ EF.dur = +e.target.value; });
  efEl('efDir').addEventListener('change', e=>{ EF.dir = +e.target.value; efDibujar(); });
  efEl('efSky').addEventListener('change', e=>{ EF.skyStyle = e.target.value; efDibujar(); });
  efEl('efPlay').addEventListener('click', ()=>{ if(EF.src) efPlay(!EF.play); });
  efEl('efEdit').addEventListener('click', ()=>{ if(!EF.src) return; if(EF.edit){ EF.edit = false; efEditUI(); efConstruir(); EF.p = 0; efEl('efP').value = 0; efDibujar(); efMsg('Sujeto actualizado.'); AF.sucio = true; afUI(); } else { efPlay(false); EF.edit = true; efEditUI(); efDibujar(); efMsg('Pinta con el dedo sobre el sujeto. Luego pulsa «Listo».'); } });
  efEl('efBrush').addEventListener('input', e=>{ EF.brush = +e.target.value; });
  efEl('efErase').addEventListener('click', e=>{ EF.erase = !EF.erase; e.target.classList.toggle('on', EF.erase); e.target.textContent = EF.erase ? '🧽 Borrando' : '🧽 Borrar'; });
  efEl('efClear').addEventListener('click', ()=>{ if(EF.mask){ efMk().fill(0); if(EF.efecto === 'cielo') EF.hasSky = false; else { EF.hasMask = false; AF.sucio = true; AF.limpio = null; } EF.skyCv = null; efDibujar(); } });
  efEl('efIAbtn').addEventListener('click', ()=>{ if(EF.iaNear && EF.depthSrc === 'ia') EF.iaNear = null; efIA(); });
  efEl('efDS').addEventListener('change', e=>{ if(e.target.value==='ia'){ if(EF.iaNear){ EF.depthSrc='ia'; efConstruir(); efDibujar(); } else efIA(); } else { EF.depthSrc='manual'; efConstruir(); efDibujar(); } });
  efEl('efFoto').addEventListener('click', ()=>{ if(EF.src) efFoto(); });
  efEl('efVid').addEventListener('click', efVideo);
  let down = false;
  cv.addEventListener('pointerdown', e=>{ if(!EF.edit) return; down = true; cv.setPointerCapture(e.pointerId); efPincel(e); });
  cv.addEventListener('pointermove', e=>{ if(EF.edit && down) efPincel(e); });
  const up = ()=>{ down = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  afInit(); efSel('vertigo'); efEditUI();
}
function renderEfectosFoto(){
  const body = `<style>${EF_CSS}</style>
  <div class="ef-wrap" id="efRoot">
    <div class="ef-tabs" id="efTabs">
      <button type="button" class="btn-sm on" data-e="vertigo">🌀 Vértigo (Dolly Zoom)</button>
      <button type="button" class="btn-sm" data-e="acercar">🏔 Acercar fondo</button>
      <button type="button" class="btn-sm" data-e="avance">🎥 Avance</button>
      <button type="button" class="btn-sm" data-e="parallax">🧊 Parallax</button>
      <button type="button" class="btn-sm" data-e="wiggle">↔ Wiggle</button>
      <button type="button" class="btn-sm" data-e="zoom3d">🔍 Zoom 3D</button>
      <button type="button" class="btn-sm" data-e="rack">🎯 Enfoque</button>
      <button type="button" class="btn-sm" data-e="bokeh">📸 Bokeh</button>
      <button type="button" class="btn-sm" data-e="niebla">🌫 Niebla</button>
      <button type="button" class="btn-sm" data-e="cielo">🌅 Cielo</button>
    </div>
    <div class="ef-info" id="efInfo"></div>
    ${AV_HTML}
    <div class="ef-vis" id="efVis"><canvas id="efCv" width="640" height="480" aria-label="Vista previa del efecto"></canvas>
      <div class="ef-vacio" id="efVacio"><span>Elige una foto (mejor si el sujeto está bien separado del fondo).</span><button type="button" class="btn-sm ef-pri" id="efPick">📷 Elegir foto o tomar una</button></div></div>
    <input type="file" id="efFile" accept="image/*" hidden>
    <small id="efMsg" class="ef-msg" aria-live="polite"></small>
    <div id="efCtl" style="display:none;">${AF_CTL}
      <div class="ef-row"><label>Progreso del efecto<input type="range" id="efP" min="0" max="100" value="0"></label>
        <label>Intensidad<input type="range" id="efInt" min="10" max="150" value="80"></label>
        <label>Duración (s)<input type="range" id="efDur" min="1" max="8" step="0.5" value="3"></label></div>
      <div class="ef-row" style="margin-top:8px">
        <label id="efDirBox">Sentido<select id="efDir"><option value="1">Alejar cámara + zoom</option><option value="-1">Acercar cámara + zoom atrás</option></select></label>
        <label id="efSkyBox" style="display:none">Cielo nuevo<select id="efSky"><option value="atardecer">Atardecer</option><option value="noche">Noche estrellada</option><option value="nublado">Nublado dramático</option><option value="azul">Azul intenso</option></select></label>
        <label>Profundidad<select id="efDS"><option value="manual">Sujeto marcado a mano</option><option value="ia">IA (descarga ~25 MB)</option></select></label>
        <button type="button" class="btn-sm" id="efIAbtn" style="align-self:flex-end">⬇ Descargar IA (~25 MB)</button></div>
      <div class="ef-row" style="margin-top:8px"><button type="button" class="btn-sm" id="efEdit">✏️ Marcar sujeto</button>
        <span id="efBrushBox" class="ef-row" style="display:none; flex:1 1 220px"><label>Pincel<input type="range" id="efBrush" min="10" max="90" value="36"></label>
          <button type="button" class="btn-sm" id="efErase">🧽 Borrar</button><button type="button" class="btn-sm" id="efClear">Limpiar</button></span></div>
      <div class="ef-row" style="margin-top:8px"><button type="button" class="btn-sm ef-pri" id="efPlay">▶ Reproducir</button>
        <button type="button" class="btn-sm" id="efVid">🎬 Guardar video</button><button type="button" class="btn-sm" id="efFoto">🖼 Guardar foto</button>
        <button type="button" class="btn-sm" id="efPick2">↺ Otra foto</button></div>
    </div>
  </div>`;
  toolShell('efectosFoto', 'Convierte <strong>una foto</strong> en un video con <strong>Vértigo (Dolly Zoom)</strong>, fondo más cerca del sujeto, avance, parallax y wiggle 3D, zoom 3D, enfoque animado, bokeh, niebla o cambio de cielo. Marca el sujeto con el dedo (o usa la IA para estimar la profundidad), ajusta la intensidad y guarda el video. Todo se procesa en tu equipo. Para un Dolly Zoom real con cámara en movimiento, graba un video acercando el zoom mientras caminas hacia atrás.', body);
  const ab = document.querySelector('.tool-view .action-bar'); if(ab) ab.style.display = 'none';
  efInit();
}
const RENDERERS = { efectosFoto: renderEfectosFoto };
