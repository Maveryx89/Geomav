// ─────────────────────────────────────────────
// PROYECTOS EN VIVO — datos y visor
// Para agregar o actualizar una obra solo se edita este arreglo.
//   estado: 'publicado' | 'obra' (en preparación) | 'pronto'
//   portada: imagen de portada (captura del tour). Si falta, se dibuja una.
//   url: enlace del tour publicado (Netlify). Vacío = aún sin publicar.
//   pano: (opcional) foto 360° equirectangular, se usa si aún no hay tour publicado.
// ─────────────────────────────────────────────
const enVivo = [
  { id:'cesfam-paillaco', titulo:'CESFAM Paillaco', lugar:'Paillaco, Los Ríos', tipo:'Seguimiento de obra', estado:'publicado', version:'V. 0.36',
    detalle:'Comparador de fechas, videos de cada vuelo, time-lapse y recorrido guiado.', fecha:'Comparador + time-lapse', url:'https://cesfam-paillaco-2022.netlify.app/', color:'#2C6B7E', forma:'obra' },
  { id:'san-rafael', titulo:'San Rafael', lugar:'Vida Nueva II · San Rafael, Maule', tipo:'Seguimiento de obra', estado:'publicado', version:'V. 0.18',
    detalle:'Cámaras por calle, galería de videos y recorrido guiado.', fecha:'Cámaras + videos', url:'https://vida-nueva-ii.netlify.app/', color:'#3b5d8c', forma:'obra' },
  { id:'parcela-n6', titulo:'Parcela N°6', lugar:'Talca, Maule', tipo:'Loteo · venta de parcelas', estado:'publicado', version:'Publicado',
    detalle:'21 lotes con disponibilidad en colores: disponible, reservado y vendido.', fecha:'21 lotes', url:'https://parcela-n-6.netlify.app/', color:'#4f7a3a', forma:'lote' },
  { id:'vilches', titulo:'Levantamiento Vilches', lugar:'Vilches, Maule', tipo:'Levantamiento topográfico', estado:'obra', version:'V. 0.08',
    detalle:'Modelo 3D color y elevación con cortina comparadora, curvas de nivel y fotos 360°.', fecha:'Vuelo 08-12-2026', url:'', portada:'assets/img/vivo/vilches-portada.jpg', mini:'assets/img/vivo/vilches-mini.jpg', pano:'assets/img/vivo/vilches-360.jpg' },
  { id:'cesfam-chillan', titulo:'CESFAM Chillán Viejo', lugar:'Chillán Viejo, Ñuble', tipo:'Seguimiento de obra', estado:'pronto', version:'Próximamente',
    detalle:'Tour 360° en preparación. Mientras tanto, mira el time-lapse de la obra.', fecha:'Time-lapse disponible', url:'', enlaceAlt:'?tipo=timelapse&p=cesfam-chillan-viejo#portafolio', color:'#55606e', forma:'obra' },
  { id:'cesfam-rauco', titulo:'CESFAM Rauco', lugar:'Rauco, Maule', tipo:'Seguimiento de obra', estado:'pronto', version:'Próximamente',
    detalle:'Tour 360° en preparación. Mientras tanto, mira el time-lapse de la obra.', fecha:'Time-lapse disponible', url:'', enlaceAlt:'?tipo=timelapse&p=cesfam-rauco#portafolio', color:'#55606e', forma:'obra' }
];
const textoEstado = { publicado:'Publicado', obra:'En preparación', pronto:'Próximamente' };

// Portada dibujada (solo mientras no haya captura real del tour)
function dibujo(p){
  let curvas=''; for(let i=0;i<8;i++) curvas+=`<ellipse cx="${310-i*8}" cy="${60+i*5}" rx="${40+i*30}" ry="${24+i*17}" fill="none" stroke="rgba(255,255,255,${(.16-i*.015).toFixed(3)})" stroke-width="1.2"/>`;
  let f='';
  if(p.forma==='obra') f=`<rect x="115" y="88" width="165" height="86" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.55)"/><rect x="132" y="104" width="58" height="54" fill="rgba(212,154,106,.6)"/><rect x="200" y="104" width="62" height="26" fill="rgba(255,255,255,.32)"/><rect x="200" y="136" width="30" height="22" fill="rgba(255,255,255,.22)"/><line x1="60" y1="196" x2="350" y2="196" stroke="rgba(255,255,255,.4)" stroke-width="7"/>`;
  else for(let r=0;r<3;r++)for(let k=0;k<5;k++){const v=[0,2,3,9].includes(r*5+k);f+=`<rect x="${88+k*46}" y="${66+r*42}" width="42" height="38" fill="${v?'rgba(220,60,60,.55)':'rgba(255,255,255,.18)'}" stroke="rgba(255,255,255,.7)"/>`;}
  return `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g-${p.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.color}"/><stop offset="1" stop-color="#0A2240"/></linearGradient></defs><rect width="400" height="250" fill="url(#g-${p.id})"/>${curvas}<g transform="translate(150,-45) scale(.72)" opacity=".85">${f}</g></svg>`;
}

const visor = document.getElementById('vivoVisor');
const lista = document.getElementById('vivoLista');
let activo = 'vilches';

function pintar(){
  const p = enVivo.find(x => x.id === activo);
  visor.classList.remove('activo');
  const portada = p.portada ? `<div class="vivo-portada" style="background-image:url('${p.portada}')"></div>` : `<div class="vivo-portada">${dibujo(p)}</div>`;
  let acciones;
  if(p.estado === 'pronto'){
    acciones = `<a class="boton boton-acento" href="${p.enlaceAlt}">Ver time-lapse</a>`;
  } else {
    acciones = `<button type="button" class="boton boton-acento" id="vivoIniciar">▶ Iniciar recorrido</button>` +
      (p.url ? `<a class="boton boton-blanco-contorno" href="${p.url}" target="_blank" rel="noopener">Pantalla completa ↗</a>` : `<span class="boton boton-blanco-contorno" style="opacity:.6;cursor:default">Pantalla completa</span>`);
  }
  const avance = p.avance != null
    ? `<div class="vivo-avance"><b><i style="width:${p.avance}%"></i></b>Avance ${p.avance}% · ${p.fecha}</div>`
    : `<div class="vivo-avance">${p.fecha}</div>`;
  visor.innerHTML = portada +
    `<div class="vivo-capa"><div class="vivo-chips"><span class="vivo-chip ${p.estado}">${textoEstado[p.estado]}</span><span class="vivo-chip">${p.tipo}</span><span class="vivo-chip">${p.version}</span></div>
     <div><div class="vivo-titulo">${p.titulo}</div><p class="vivo-sub">${p.lugar} · ${p.detalle}</p>${avance}<div class="vivo-acciones">${acciones}</div></div></div>
     <div class="vivo-3d" id="vivo3d"></div>
     <div class="vivo-barra"><span id="vivoAviso">Arrastra para mirar alrededor</span><button type="button" id="vivoCerrar">✕ Cerrar</button></div>`;
  lista.innerHTML = enVivo.map(x => `<button type="button" class="vivo-item" data-id="${x.id}" aria-pressed="${x.id===activo}">
      <span class="vivo-mini" ${x.mini?`style="background-image:url('${x.mini}')"`:''}>${x.mini?'':dibujo(x)}</span>
      <span><strong>${x.titulo}</strong><small>${x.lugar}</small><small>${x.tipo} · ${x.fecha}</small></span>
      <span class="vivo-punto ${x.estado}" title="${textoEstado[x.estado]}"></span></button>`).join('');
}

lista.addEventListener('click', e => {
  const b = e.target.closest('.vivo-item'); if(!b) return;
  activo = b.dataset.id; pararPano(); pintar();
  if(window.innerWidth < 960) visor.scrollIntoView({behavior:'smooth', block:'center'});
});
visor.addEventListener('click', e => {
  if(e.target.closest('#vivoIniciar')) iniciar();
  if(e.target.closest('#vivoCerrar')){ pararPano(); pintar(); }
});

// ── Visor ──
// En geomav.me: carga el tour 3DVista (p.url) en un iframe dentro del recuadro.
// Si aún no hay tour publicado pero hay foto 360° (pano), se abre la foto.
let pano = null;
function iniciar(){
  const p = enVivo.find(x => x.id === activo);
  visor.classList.add('activo');
  const caja = document.getElementById('vivo3d');
  if(p.url){
    caja.innerHTML = `<iframe src="${p.url}" title="Recorrido 360° ${p.titulo}" allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen; autoplay" allowfullscreen style="width:100%;height:100%;border:0;display:block"></iframe>`;
    caja.style.cursor = 'auto';
    document.getElementById('vivoAviso').textContent = p.titulo;
    return;
  }
  if(!p.pano) return;
  document.getElementById('vivoAviso').textContent = 'Cargando foto 360°…';
  cargarThree().then(() => abrirPano(caja, p.pano)).catch(() => { document.getElementById('vivoAviso').textContent = 'No se pudo cargar el visor'; });
}
function cargarThree(){
  if(window.THREE) return Promise.resolve();
  return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
}
function abrirPano(caja, src){
  const T = window.THREE, w = caja.clientWidth, h = caja.clientHeight;
  const ren = new T.WebGLRenderer({antialias:true}); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.setSize(w, h); caja.appendChild(ren.domElement);
  const esc = new T.Scene(), cam = new T.PerspectiveCamera(75, w/h, .1, 100);
  const geo = new T.SphereGeometry(50, 64, 40); geo.scale(-1, 1, 1);
  new T.TextureLoader().load(src, tex => { esc.add(new T.Mesh(geo, new T.MeshBasicMaterial({map:tex}))); document.getElementById('vivoAviso').textContent = 'Vilches · foto 360° · arrastra para mirar'; });
  let lon = 0, lat = -25, arr = null, auto = true, vivo = true;
  caja.onpointerdown = e => { arr = {x:e.clientX, y:e.clientY, lon, lat}; auto = false; caja.setPointerCapture(e.pointerId); caja.style.cursor = 'grabbing'; };
  caja.onpointermove = e => { if(!arr) return; lon = arr.lon - (e.clientX-arr.x)*.15; lat = Math.max(-85, Math.min(85, arr.lat + (e.clientY-arr.y)*.15)); };
  caja.onpointerup = () => { arr = null; caja.style.cursor = 'grab'; };
  caja.onwheel = e => { e.preventDefault(); cam.fov = Math.max(35, Math.min(95, cam.fov + e.deltaY*.04)); cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(() => { const W = caja.clientWidth, H = caja.clientHeight; if(!W) return; ren.setSize(W, H); cam.aspect = W/H; cam.updateProjectionMatrix(); }); ro.observe(caja);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function bucle(){ if(!vivo) return; if(auto && !reducido) lon += .04;
    const f = T.MathUtils.degToRad(90-lat), t = T.MathUtils.degToRad(lon);
    cam.lookAt(Math.sin(f)*Math.cos(t), Math.cos(f), Math.sin(f)*Math.sin(t)); ren.render(esc, cam); requestAnimationFrame(bucle); })();
  pano = () => { vivo = false; ro.disconnect(); ren.dispose(); };
}
function pararPano(){ if(pano){ pano(); pano = null; } }

pintar();
