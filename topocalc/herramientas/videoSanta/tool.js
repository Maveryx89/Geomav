"use strict";
/* Herramienta «Videosaludo de Santa» (grupo: Diversión). Santa animado que saluda por su nombre;
   la voz la graba o sube el usuario. Todo se procesa en el equipo. */
function renderVideoSanta(){
  const campo = 'class="sv-in"';
  toolShell('videoSanta', 'El Viejito Pascuero saluda por su nombre. Un adulto pone la voz y la app crea un video para enviar. Todo queda en tu teléfono.', `
  <style>
  .sv canvas,.sv video{width:100%;max-width:420px;display:block;margin:0 auto;border-radius:14px}
  .sv-in,.sv-btn{font:inherit;box-sizing:border-box;width:100%;margin-top:8px;padding:11px;border-radius:10px;border:1px solid #2C6B7E}
  .sv-in{background:transparent;color:inherit}
  .sv-btn{display:block;background:#2C6B7E;color:#fff;border:0;font-weight:600;text-align:center;cursor:pointer}
  .sv-btn.rojo{background:#c1121f}.sv-btn:disabled{opacity:.45}
  </style>
  <div class="card sv">
    <canvas id="sv_c" width="720" height="1280"></canvas>
    <input id="sv_nombre" ${campo} placeholder="Nombre del niño o niña" aria-label="Nombre">
    <input id="sv_edad" ${campo} inputmode="numeric" placeholder="Edad (opcional)" aria-label="Edad">
    <input id="sv_logro" ${campo} placeholder="Algo bueno que hizo (opcional)" aria-label="Logro">
    <input id="sv_regalo" ${campo} placeholder="Regalo que pidió (opcional)" aria-label="Regalo">
    <textarea id="sv_texto" ${campo} rows="8" aria-label="Mensaje"></textarea>
    <p>Lee el mensaje con voz ronca y pausada; la app la hace más grave.</p>
    <button type="button" id="sv_grabar" class="sv-btn">🎙️ Grabar voz</button>
    <label class="sv-btn">📁 Subir audio<input id="sv_audio" type="file" accept="audio/*,video/*" hidden></label>
    <label for="sv_tono">Gravedad de la voz</label>
    <input id="sv_tono" type="range" min="0.7" max="1" step="0.01" value="0.85" style="width:100%">
    <button type="button" id="sv_probar" class="sv-btn">▶️ Ensayar</button>
    <button type="button" id="sv_crear" class="sv-btn rojo">🎬 Crear video</button>
    <p id="sv_estado" role="status"></p>
    <video id="sv_salida" controls playsinline hidden></video>
    <button type="button" id="sv_bajar" class="sv-btn rojo" hidden>⬇️ Guardar o compartir</button>
  </div>`);
  const $ = id => document.getElementById('sv_'+id), cv = $('c'), g = cv.getContext('2d');
  const estado = t => $('estado').textContent = t;
let editado=false, voz=null, boca=0, lineas=[], inicio=0, dur=0, activo=false, ac, an, datos, video=null, ext='mp4', fuentes=[];

function guion(){
  if(editado)return;
  const n=$('nombre').value.trim()||'pequeño amigo', e=$('edad').value.trim(), l=$('logro').value.trim(), r=$('regalo').value.trim();
  $('texto').value=`¡Jo, jo, jo! ¡Hola, ${n}! Soy el Viejito Pascuero, y te saludo desde el Polo Norte. ${e?`¡Ya tienes ${e} años, qué grande estás! `:''}${l?`Los duendes me contaron que ${l}. ¡Estoy muy orgulloso de ti! `:'Sé que este año te has esforzado mucho. '}${r?`Recibí tu carta pidiendo ${r}. Haré todo lo posible. `:''}Esta noche acuéstate temprano, que los renos ya están listos. ¡Feliz Navidad, ${n}! ¡Jo, jo, jo!`;
}
['nombre','edad','logro','regalo'].forEach(i=>$(i).oninput=guion);
$('texto').oninput=()=>editado=true; guion();

function audioCtx(){ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume();return ac}
async function cargar(blob){
  try{voz=await audioCtx().decodeAudioData(await blob.arrayBuffer());estado(`✅ Voz lista (${Math.round(voz.duration)} s)`)}
  catch(e){voz=null;estado('No pude leer ese audio. Prueba con MP3, M4A o WAV.')}
}
$('audio').onchange=e=>e.target.files[0]&&cargar(e.target.files[0]);

let mic=null;
$('grabar').onclick=async()=>{
  if(mic){mic.stop();return}
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:true}), trozos=[];
    mic=new MediaRecorder(s);
    mic.ondataavailable=e=>trozos.push(e.data);
    mic.onstop=()=>{s.getTracks().forEach(t=>t.stop());mic=null;$('grabar').textContent='🎙️ Grabar de nuevo';cargar(new Blob(trozos))};
    mic.start();$('grabar').textContent='⏹️ Detener grabación';estado('🔴 Grabando: lee el mensaje');
  }catch(e){estado('Micrófono no disponible aquí. Graba con la grabadora del teléfono y usa "Subir audio".')}
};

/* ---------- dibujo ---------- */
const circ=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
const elip=(x,y,a,b,c,rot=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,rot,0,7);g.fill()};
const rect=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);g.fill()};
const poli=(p,c)=>{g.fillStyle=c;g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.fill()};

function dibujar(t){
  // pared y ventana nevada
  rect(0,0,720,1280,0,'#5a1f24');
  for(let x=0;x<720;x+=60)rect(x,0,26,1280,0,'#63242a');
  rect(40,110,250,300,120,'#e9d8a6');rect(55,125,220,270,105,'#16325c');
  circ(220,190,28,'#fff3c4');
  g.save();g.beginPath();g.rect(55,125,220,270);g.clip();
  for(let i=0;i<50;i++)circ(55+(i*97)%220+Math.sin(t+i)*8,125+(i*53+t*40)%270,2+i%3,'#fff');
  g.restore();
  // árbol
  poli([[590,120],[480,400],[700,400]],'#1f6f43');poli([[590,230],[455,560],[720,560]],'#1b613b');poli([[590,360],[430,760],[740,760]],'#175434');
  circ(590,118,18,'#ffd166');
  [[560,300],[630,350],[530,470],[640,500],[590,420],[500,650],[660,620],[580,700]].forEach(([x,y],i)=>circ(x,y,12,Math.sin(t*3+i*2)>0?['#ffd166','#ef476f','#4cc9f0'][i%3]:'#8a6d3b'));
  const b=Math.sin(t*2)*5;
  g.save();g.translate(0,b);
  // cuerpo y cinturón
  elip(360,1010,250,300,'#c1121f');rect(330,780,60,420,10,'#fff');
  rect(125,1030,470,55,20,'#222');rect(320,1022,80,72,12,'#ffd166');rect(340,1040,40,36,6,'#222');
  // brazo quieto
  elip(150,950,62,170,'#a50f1a',.35);circ(98,1100,55,'#1d3b2a');
  // brazo que saluda
  g.save();g.translate(500,900);g.rotate(-.8+Math.sin(t*5)*(t%8<3?.22:.02));
  rect(-40,-30,230,100,50,'#c1121f');rect(160,-35,45,110,20,'#fff');circ(245,15,52,'#1d3b2a');circ(232,-35,20,'#1d3b2a');
  g.restore();
  // cabeza
  elip(360,590,160,170,'#f2b98f');circ(200,610,38,'#f2b98f');circ(520,610,38,'#f2b98f');
  // barba
  [[230,690,70],[490,690,70],[260,770,85],[460,770,85],[360,810,110],[310,850,70],[410,850,70],[360,900,60]].forEach(([x,y,r])=>circ(x,y,r,'#f7f7f2'));
  // ojos, lentes, cejas
  const parp=t%4<.15?2:15;
  [295,425].forEach(x=>{elip(x,560,13,parp,'#2b2118');if(parp>5)circ(x+4,554,4,'#fff');
    g.strokeStyle='#d4a017';g.lineWidth=5;g.beginPath();g.arc(x,565,48,0,7);g.stroke();
    elip(x,500-boca*8,52,17,'#fff',x<360?-.15:.15)});
  g.beginPath();g.moveTo(343,562);g.quadraticCurveTo(360,550,377,562);g.stroke();
  circ(255,630,26,'#ee9480');circ(465,630,26,'#ee9480');
  // boca y bigote
  elip(360,712,46,10+boca*38,'#5b1a1a');elip(360,728+boca*22,28,6+boca*10,'#d9606e');
  elip(300,680,80,34,'#fff',-.25);elip(420,680,80,34,'#fff',.25);circ(360,638,40,'#e58f7a');
  // gorro
  g.fillStyle='#c1121f';g.beginPath();g.moveTo(200,470);g.bezierCurveTo(230,230,470,220,600,500);g.lineTo(520,470);g.fill();
  circ(598,505,42,'#fff');rect(185,430,350,80,40,'#fff');
  g.restore();
  // nieve y subtítulo
  if(lineas.length&&activo){
    const i=Math.min(lineas.length-1,Math.floor((t-inicio-1.2)/dur*lineas.length));
    if(i>=0){rect(30,1120,660,130,24,'rgba(10,15,35,.82)');g.fillStyle='#fff';g.font='bold 34px system-ui,sans-serif';g.textAlign='center';
      lineas[i].forEach((l,k)=>g.fillText(l,360,1175+k*46-(lineas[i].length-1)*14,620))}
  }else if($('nombre').value.trim()){g.fillStyle='#ffd166';g.font='bold 52px system-ui,sans-serif';g.textAlign='center';g.fillText('¡Para '+$('nombre').value.trim()+'!',360,70,680)}
}
function partir(txt){
  g.font='bold 34px system-ui,sans-serif';const out=[];let l='';
  txt.split(/\s+/).filter(Boolean).forEach(p=>{if(l&&g.measureText(l+' '+p).width>600){out.push(l);l=p}else l=l?l+' '+p:p});
  if(l)out.push(l);const bl=[];for(let i=0;i<out.length;i+=2)bl.push(out.slice(i,i+2));return bl;
}
(function ciclo(ms){
  const t=(ms||0)/1000;
  if(activo&&an){an.getByteTimeDomainData(datos);let s=0;for(const v of datos)s+=((v-128)/128)**2;boca=Math.min(1,Math.sqrt(s/datos.length)*5)}
  else if(activo)boca=Math.abs(Math.sin(t*11))*.6;else boca=0;
  dibujar(t);requestAnimationFrame(ciclo);
})();

/* ---------- sonido y video ---------- */
function campanas(salidas,cuando){
  [0,.18,.36,.6,.78,.96].forEach(d=>[1568,2349].forEach(f=>{
    const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=f;
    v.gain.setValueAtTime(.06,cuando+d);v.gain.exponentialRampToValueAtTime(.001,cuando+d+.35);
    o.connect(v);salidas.forEach(s=>v.connect(s));o.start(cuando+d);o.stop(cuando+d+.4);fuentes.push(o)}));
}
function actuar(extra){
  audioCtx();lineas=partir($('texto').value);
  const rate=+$('tono').value, salidas=[ac.destination,...extra];
  dur=voz?voz.duration/rate:Math.max(8,$('texto').value.length/13);
  an=null;fuentes=[];campanas(salidas,ac.currentTime);
  if(voz){
    const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=voz;s.playbackRate.value=rate;
    f.type='lowshelf';f.frequency.value=250;f.gain.value=5;
    an=ac.createAnalyser();datos=new Uint8Array(an.fftSize);
    s.connect(f);f.connect(an);salidas.forEach(d=>an.connect(d));s.start(ac.currentTime+1.2);fuentes.push(s);
  }
  campanas(salidas,ac.currentTime+1.4+dur);
  inicio=performance.now()/1000;activo=true;
  return (dur+2.9)*1000;
}
function ocupado(v){['probar','crear','grabar'].forEach(i=>$(i).disabled=v)}
$('probar').onclick=()=>{ocupado(true);estado(voz?'Ensayando…':'Ensayo sin voz');setTimeout(()=>{activo=false;ocupado(false);estado('')},actuar([]))};
$('crear').onclick=()=>{
  if(!window.MediaRecorder||!cv.captureStream){estado('Este navegador no puede crear video. Abre la página en Chrome o Safari, o graba la pantalla mientras ensayas.');return}
  audioCtx();
  const dest=ac.createMediaStreamDestination(), flujo=cv.captureStream(30);
  dest.stream.getAudioTracks().forEach(x=>flujo.addTrack(x));
  const tipo=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  const rec=new MediaRecorder(flujo,{...(tipo&&{mimeType:tipo}),videoBitsPerSecond:3e6}), trozos=[];
  rec.ondataavailable=e=>e.data.size&&trozos.push(e.data);
  rec.onstop=()=>{
    activo=false;ocupado(false);flujo.getTracks().forEach(x=>x.stop());
    video=new Blob(trozos,{type:rec.mimeType});ext=rec.mimeType.includes('mp4')?'mp4':'webm';
    $('salida').src=URL.createObjectURL(video);$('salida').hidden=$('bajar').hidden=false;
    estado('🎉 Video listo. Revísalo y guárdalo.');
  };
  ocupado(true);estado(voz?'Creando video, no cambies de pantalla…':'Creando video SIN voz (solo campanas y subtítulos)…');
  rec.start();setTimeout(()=>rec.stop(),actuar([dest]));
};
$('bajar').onclick=async()=>{
  const nombre=`saludo-santa.${ext}`, file=new File([video],nombre,{type:video.type.split(';')[0]});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(video);a.download=nombre;a.click();estado('Video descargado.');
};
}
const RENDERERS = { videoSanta: renderVideoSanta };
