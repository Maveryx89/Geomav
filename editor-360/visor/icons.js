/* GEOMAV - íconos, colores y construcción de hotspots (compartido por el editor y el visor del tour). */
(function(){
'use strict';
var G=window.GEOMAV=window.GEOMAV||{};

// Íconos de 24x24 (trazo). Cada uno es el contenido de un <path d="...">.
G.ICONS={
  flecha:   {t:'Flecha',     d:'M12 19V5M5 12l7-7 7 7'},
  puerta:   {t:'Puerta',     d:'M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16M14.5 12.5h.01'},
  escalera: {t:'Escalera',   d:'M4 20h4v-4h4v-4h4V8h4'},
  punto:    {t:'Punto',      d:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'},
  mas:      {t:'Más',        d:'M12 5v14M5 12h14'},
  info:     {t:'Info',       d:'M12 7h.01M11 11h1v6h1'},
  alerta:   {t:'Alerta',     d:'M12 4l9 16H3zM12 10v4M12 17h.01'},
  foto:     {t:'Foto',       d:'M4 7h3l2-2h6l2 2h3v12H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'},
  medida:   {t:'Medida',     d:'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2'},
  video:    {t:'Video',      d:'M8 5v14l11-7z'},
  mapa:     {t:'Mapa',       d:'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'},
  documento:{t:'Documento',  d:'M7 3h7l5 5v13H7zM14 3v5h5M9 13h6M9 17h6'},
  galeria:  {t:'Galería',    d:'M3 7h14v12H3zM7 7V4h14v12h-4M6 16l3-3 2 2 3-3 3 4'},
  pregunta: {t:'Pregunta',   d:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.7 9.3a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.9-1.1 1.6M12 16.8h.01'},
  nota:     {t:'Nota',       d:'M5 4h14v12l-5 4H5zM14 20v-4h5M8 9h8M8 12h5'},
  lote:     {t:'Lote',       d:'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14'},
  casa:     {t:'Casa',       d:'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6'},
  cubo:     {t:'Modelo 3D',  d:'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5'},
  web:      {t:'Web',        d:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z'}
};
// Íconos ofrecidos para cada tipo de hotspot.
G.SETS={
  link:['flecha','puerta','escalera','punto','mas'],
  info:['info','alerta','foto','medida','punto'],
  embed:['video','mapa','documento','web','foto'],
  galeria:['galeria','foto','mas','punto','info'],
  quiz:['pregunta','alerta','info','punto','mas'],
  nota:['nota','alerta','info','medida','punto'],
  modelo:['cubo','info','medida','punto','mas'],
  lote:['lote','casa','punto','mapa','medida']
};
G.COLORS=[
  {n:'Cobre',    v:'#D49A6A'},
  {n:'Turquesa', v:'#6FD0C0'},
  {n:'Blanco',   v:'#FFFFFF'},
  {n:'Amarillo', v:'#F2C94C'},
  {n:'Rojo',     v:'#E5604D'}
];
G.DEF={link:{icon:'flecha',color:'#D49A6A'},info:{icon:'info',color:'#6FD0C0'},embed:{icon:'video',color:'#FFFFFF'},galeria:{icon:'galeria',color:'#F2C94C'},quiz:{icon:'pregunta',color:'#F2C94C'},nota:{icon:'nota',color:'#E5604D'},modelo:{icon:'cubo',color:'#6FD0C0'},lote:{icon:'lote',color:'#3BB273'}};
G.LOTE={disponible:{c:'#3BB273',es:'Disponible',en:'Available'},reservado:{c:'#F2C94C',es:'Reservado',en:'Reserved'},vendido:{c:'#E5604D',es:'Vendido',en:'Sold'}};

/* Doce formas y cuatro animaciones. Con el color configurable cubren el
   catálogo de hotspots de 3DVista sin cargar una sola imagen. */
G.FORMAS=[['','Redondo'],['cuadrado','Cuadrado'],['pastilla','Pastilla'],['anillo','Anillo'],
  ['solido','Sólido'],['neon','Neón'],['plano','Plano'],['gota','Gota'],['hexagono','Hexágono'],
  ['marco','Marco'],['sinfondo','Solo ícono'],['placa','Placa']];
G.ANIMS=[['','Sin animación'],['pulso','Pulso'],['salto','Salto'],['giro','Giro'],['brillo','Brillo']];
G.formaOk=function(v){return G.FORMAS.some(function(x){return x[0]===v&&v})?v:''};
G.animOk=function(v){return G.ANIMS.some(function(x){return x[0]===v&&v})?v:''};
G.esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
G.icon=function(type,h){var n=h&&h.icon;return (n&&G.ICONS[n])?n:G.DEF[type].icon};
G.color=function(type,h){if(type==='lote')return (G.LOTE[h&&h.estado]||G.LOTE.disponible).c;var c=h&&h.color;return (typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))?c:G.DEF[type].color};
G.svg=function(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+G.ICONS[name].d+'"/></svg>'};

/* Elemento DOM de un hotspot. type: 'link' | 'info' | 'embed'. label: nombre mostrado bajo el ícono. */
/* ---------- coordenadas UTM (WGS84) en los hotspots: h.geo = {e, n, z, huso, hem} ---------- */
/* Fechas en nombres de versión: "2026-03-15", "15-03-2026", "15/03/26", "DJI_20260315103000". Devuelve "AAAA-MM-DD" o "". */
G.fechaDe=function(t){t=String(t||'');var m,y,mo,d,ok=function(){y=+y;mo=+mo;d=+d;if(y<100)y+=2000;if(y<1990||y>2100||mo<1||mo>12||d<1||d>31)return '';return y+'-'+(mo<10?'0':'')+mo+'-'+(d<10?'0':'')+d};
  if((m=/(?:^|\D)((?:19|20)\d\d)[-_.\/: ](\d{1,2})[-_.\/: ](\d{1,2})(?!\d)/.exec(t))){y=m[1];mo=m[2];d=m[3];return ok()}
  if((m=/(?:^|\D)(\d{1,2})[-_.\/](\d{1,2})[-_.\/](\d{4}|\d{2})(?!\d)/.exec(t))){y=m[3];mo=m[2];d=m[1];return ok()}
  if((m=/(?:^|\D)((?:19|20)\d\d)(\d\d)(\d\d)(?!\d{1,3}(?:\D|$))/.exec(t))||(m=/(?:^|\D)((?:19|20)\d\d)(\d\d)(\d\d)/.exec(t))){y=m[1];mo=m[2];d=m[3];return ok()}
  return '';};
/* Texto corto para mostrar una fecha AAAA-MM-DD: "15-03-2026". */
G.fechaTxt=function(f){var m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(f||'');return m?m[3]+'-'+m[2]+'-'+m[1]:''};
/* Clave para reconocer "la misma fecha" en otra toma: la fecha si la hay; si no, el nombre en minúsculas. */
G.claveVersion=function(t){return G.fechaDe(t)||String(t||'').trim().toLowerCase()};
/* ---------- medir sobre el modelo 3D (glTF: Y hacia arriba; 1 unidad = esc metros) ----------
   P: [[x,y,z],…]. modo: 'dist' (tramos), 'area' (polígono cerrado), 'alto' (diferencia de altura entre 2 puntos). */
G.med3d=function(P,modo,esc){
  esc=+esc>0?+esc:1;P=(P||[]).filter(function(q){return q&&q.length===3&&q.every(isFinite)}).map(function(q){return [q[0]*esc,q[1]*esc,q[2]*esc]});
  var n=P.length,r={n:n,modo:modo},d3=function(a,b){return Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])},dh=function(a,b){return Math.hypot(b[0]-a[0],b[2]-a[2])};
  if(modo==='area'){if(n<3)return r;var nx=0,ny=0,nz=0,pl=0,per=0,perH=0;
    for(var i=0;i<n;i++){var a=P[i],b=P[(i+1)%n];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1]);pl+=a[0]*b[2]-b[0]*a[2];per+=d3(a,b);perH+=dh(a,b)}
    r.area=Math.hypot(nx,ny,nz)/2;r.planta=Math.abs(pl)/2;r.perim=per;r.perimH=perH;return r}
  if(n<2)return r;
  var a0=P[0],b0=P[1];
  if(modo==='alto'){r.alto=b0[1]-a0[1];r.horiz=dh(a0,b0);r.dist=d3(a0,b0);return r}
  var t=0,th=0,segs=[];for(var k=1;k<n;k++){var s=d3(P[k-1],P[k]);segs.push(s);t+=s;th+=dh(P[k-1],P[k])}
  r.dist=t;r.horiz=th;r.segs=segs;r.desn=P[n-1][1]-P[0][1];r.pend=th>1e-9?r.desn/th*100:null;return r};
/* Texto de la medida en español de Chile: ["Distancia 12,34 m", …] */
G.med3dTxt=function(r){
  var f=function(v,d){return (+v).toLocaleString('es-CL',{minimumFractionDigits:d,maximumFractionDigits:d})},m=function(v){return f(v,2)+' m'},L=[];
  if(r.modo==='area'){if(r.area==null)return L;L.push('Área en planta '+f(r.planta,2)+' m²'+(r.planta>=10000?' ('+f(r.planta/10000,4)+' ha)':''));L.push('Área real (inclinada) '+f(r.area,2)+' m²');L.push('Perímetro '+m(r.perim));return L}
  if(r.modo==='alto'){if(r.alto==null)return L;L.push('Altura '+m(Math.abs(r.alto))+(r.alto<0?' (hacia abajo)':''));L.push('Distancia horizontal '+m(r.horiz));return L}
  if(r.dist==null)return L;L.push('Distancia '+m(r.dist)+(r.segs&&r.segs.length>1?' · '+r.segs.length+' tramos':''));L.push('Horizontal '+m(r.horiz));
  L.push('Desnivel '+(r.desn>=0?'+':'−')+m(Math.abs(r.desn))+(r.pend!=null?' · pendiente '+f(Math.abs(r.pend),1)+' %':''));return L};
G.geoOk=function(g){if(!g||typeof g!=='object')return null;var e=+g.e,n=+g.n,hu=Math.round(+g.huso||19),hem=g.hem==='N'?'N':'S';
  if(!(isFinite(e)&&isFinite(n)&&e>100000&&e<900000&&n>0&&n<10000000&&hu>=1&&hu<=60))return null;
  var z=g.z===''||g.z==null?null:+g.z;return {e:e,n:n,z:isFinite(z)?z:null,huso:hu,hem:hem}};
/* UTM → latitud/longitud (WGS84), fórmulas de Snyder; error < 1 m */
G.utmLatLon=function(E,N,huso,hem){
  var a=6378137,f=1/298.257223563,k0=0.9996,e2=f*(2-f),ep2=e2/(1-e2),x=E-500000,y=hem==='S'?N-10000000:N;
  var M=y/k0,mu=M/(a*(1-e2/4-3*e2*e2/64-5*e2*e2*e2/256)),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  var p1=mu+(3*e1/2-27*Math.pow(e1,3)/32)*Math.sin(2*mu)+(21*e1*e1/16-55*Math.pow(e1,4)/32)*Math.sin(4*mu)+(151*Math.pow(e1,3)/96)*Math.sin(6*mu)+(1097*Math.pow(e1,4)/512)*Math.sin(8*mu);
  var C1=ep2*Math.pow(Math.cos(p1),2),T1=Math.pow(Math.tan(p1),2),N1=a/Math.sqrt(1-e2*Math.pow(Math.sin(p1),2)),R1=a*(1-e2)/Math.pow(1-e2*Math.pow(Math.sin(p1),2),1.5),D=x/(N1*k0);
  var lat=p1-(N1*Math.tan(p1)/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*Math.pow(D,4)/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*Math.pow(D,6)/720);
  var lon=(D-(1+2*T1+C1)*Math.pow(D,3)/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*Math.pow(D,5)/120)/Math.cos(p1);
  return [lat*180/Math.PI,(huso*6-183)+lon*180/Math.PI]};
G.geoTxt=function(g){g=G.geoOk(g);if(!g)return '';var f=function(v,d){return v.toLocaleString('es-CL',{minimumFractionDigits:d,maximumFractionDigits:d})};
  return 'E '+f(g.e,2)+' · N '+f(g.n,2)+(g.z!=null?' · Cota '+f(g.z,2)+' m':'')+' · UTM '+g.huso+g.hem};
G.geoHtml=function(g){g=G.geoOk(g);if(!g)return '';var ll=G.utmLatLon(g.e,g.n,g.huso,g.hem);
  return '<div class="geo"><span>'+G.esc(G.geoTxt(g))+'</span><a href="https://www.google.com/maps?q='+ll[0].toFixed(6)+','+ll[1].toFixed(6)+'" target="_blank" rel="noopener">Ver en mapa ↗</a></div>'};
/* puntos de un levantamiento (CSV: Punto, Norte, Este, Cota, Descripción; también acepta Este antes que Norte) */
G.parsePuntos=function(txt){var out=[];String(txt||'').replace(/^﻿/,'').split(/\r?\n/).forEach(function(l){
  var c=l.split(/[,;\t]/).map(function(x){return x.trim()});if(c.length<4)return;
  var a=parseFloat(c[1]),b=parseFloat(c[2]),z=parseFloat(c[3]);if(!isFinite(a)||!isFinite(b))return;
  var n=a>1000000?a:b,e=a>1000000?b:a;if(!(n>1000000&&e>100000&&e<900000))return;
  out.push({p:c[0].slice(0,40),n:n,e:e,z:isFinite(z)?z:null,d:(c[4]||'').slice(0,60)})});return out};

G.hotspot=function(type,h,label){
  var el=document.createElement('div');
  el.className='hs '+type;
  el.style.setProperty('--c',G.color(type,h));
  var html='<div class="dot">'+G.svg(G.icon(type,h))+'</div>';
  if(type==='info'||type==='nota')html+='<div class="bubble">'+(h.imgSrc?'<img class="fimg" alt="" src="'+G.esc(h.imgSrc)+'">':'')+'<b>'+G.esc(h.title||'Información')+'</b>'+G.esc(h.text||'')+(type==='nota'?'<div class="nmeta">'+G.esc((h.estado==='resuelta'?'Resuelta':'Abierta')+(h.fecha?' · '+h.fecha:''))+'</div>':'')+(h.geo?G.geoHtml(h.geo):'')+'</div>';
  else html+='<div class="lbl">'+G.esc(label||'')+'</div>';
  el.innerHTML=html;
  if(h&&(h.fijo==='piso'||h.fijo==='pared'))el.classList.add('fj-'+h.fijo);
  var fo=G.formaOk(h&&h.forma),an=G.animOk(h&&h.anim);
  if(fo)el.querySelector('.dot').classList.add('f-'+fo);
  if(an)el.classList.add('an-'+an);
  if(type==='nota'&&h.estado==='resuelta')el.classList.add('res');
  if(type==='lote')el.classList.add('e-'+(G.LOTE[h.estado]?h.estado:'disponible'));
  var rot=h.rotation!=null?h.rotation:h.rot;
  if(type==='link'&&rot)el.querySelector('svg').style.transform='rotate('+rot+'deg)';
  return el;
};

/* Normaliza el enlace de contenido incrustado. Devuelve {src} o {err}. Solo https. */
G.normEmbed=function(raw){
  raw=String(raw||'').trim();
  if(!raw)return {err:'Pega un enlace.'};
  var m=raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);if(m)raw=m[1];
  var u;try{u=new URL(raw)}catch(e){return {err:'El enlace no es válido.'}}
  if(u.protocol!=='https:')return {err:'Solo se aceptan enlaces que empiecen con https://'};
  var h=u.hostname.replace(/^www\./,''),id=null;
  if(h==='youtu.be')id=u.pathname.slice(1);
  else if(h==='youtube.com'||h==='m.youtube.com'||h==='youtube-nocookie.com'){
    if(u.pathname==='/watch')id=u.searchParams.get('v');
    else{var pm=u.pathname.match(/^\/(embed|shorts|live)\/([\w-]+)/);if(pm)id=pm[2]}
  }
  if(id&&/^[\w-]{6,}$/.test(id))return {src:'https://www.youtube-nocookie.com/embed/'+id};
  if(h==='vimeo.com'){var vm=u.pathname.match(/^\/(\d+)/);if(vm)return {src:'https://player.vimeo.com/video/'+vm[1]}}
  if(h==='player.vimeo.com')return {src:u.href};
  if(h==='drive.google.com'){var dm=u.pathname.match(/\/file\/d\/([\w-]+)/);if(dm)return {src:'https://drive.google.com/file/d/'+dm[1]+'/preview'}}
  if(h==='google.com'&&u.pathname.indexOf('/maps/embed')===0)return {src:u.href};
  if(h==='google.com'&&u.pathname==='/maps'&&u.searchParams.get('output')==='embed'&&u.searchParams.get('q'))return {src:u.href};
  if(h==='maps.app.goo.gl'||h==='goo.gl'||(h==='google.com'&&u.pathname.indexOf('/maps')===0))
    return {err:'Ese enlace de Google Maps no se puede incrustar. En Google Maps usa Compartir → Insertar un mapa y pega el código completo.'};
  return {src:u.href};
};

/* ---------- polígonos sobre el panorama (yaw/pitch) ---------- */
function v3(y,p){var c=Math.cos(p);return [c*Math.sin(y),Math.sin(p),c*Math.cos(y)]}
function yp(v){var n=Math.hypot(v[0],v[1],v[2])||1;return {yaw:Math.atan2(v[0]/n,v[2]/n),pitch:Math.asin(Math.max(-1,Math.min(1,v[1]/n)))}}
G.polyCenter=function(pts){var s=[0,0,0];pts.forEach(function(q){var v=v3(q.yaw,q.pitch);s[0]+=v[0];s[1]+=v[1];s[2]+=v[2]});return yp(s)};
/* Puntos en pantalla del contorno (aristas densificadas). null si alguna parte queda detrás de la cámara. */
G.polyScreen=function(view,pts,closed){
  var out=[],n=pts.length,seg=8;
  for(var i=0;i<n;i++){
    var a=v3(pts[i].yaw,pts[i].pitch),last=(i===n-1&&!closed);
    var b=last?a:v3(pts[(i+1)%n].yaw,pts[(i+1)%n].pitch);
    for(var k=0;k<(last?1:seg);k++){
      var t=k/seg,q=yp([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
      var c=view.coordinatesToScreen(q);if(!c||!isFinite(c.x))return null;out.push(c);
    }
  }
  return out;
};
G.pip=function(x,y,P){var ins=false;for(var i=0,j=P.length-1;i<P.length;j=i++){var a=P[i],b=P[j];if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x))ins=!ins}return ins};
G.polyColor=function(h){return (h.estado&&G.LOTE[h.estado])?G.LOTE[h.estado].c:((typeof h.color==='string'&&/^#[0-9a-f]{6}$/i.test(h.color))?h.color:'#6FD0C0')};
/* Dibuja los polígonos de una escena en un <svg> superpuesto. list: [{h,pts}] */
G.drawPolys=function(svg,view,list,opts){
  opts=opts||{};var NS='http://www.w3.org/2000/svg',r=svg.getBoundingClientRect();
  svg.setAttribute('viewBox','0 0 '+Math.max(1,r.width)+' '+Math.max(1,r.height));
  while(svg.firstChild)svg.removeChild(svg.firstChild);
  var hit=[];
  list.forEach(function(it){
    var h=it.h,sp=G.polyScreen(view,it.pts||h.pts,true);if(!sp||sp.length<3)return;
    var col=G.polyColor(h),op=(h.op==null?35:h.op)/100;
    var pg=document.createElementNS(NS,'polygon');pg.setAttribute('points',sp.map(function(c){return c.x.toFixed(1)+','+c.y.toFixed(1)}).join(' '));
    pg.setAttribute('fill',col);pg.setAttribute('fill-opacity',String(it.hover?Math.min(.85,op+.25):op));pg.setAttribute('stroke',col);pg.setAttribute('stroke-width',it.hover?'3':'2');pg.setAttribute('stroke-linejoin','round');
    pg.setAttribute('class','pg'+(h.estado?' e-'+h.estado:'')+(h.grp?' g-'+String(h.grp).replace(/\W+/g,'_'):''));if(h.grp)pg.dataset.grp=h.grp;
    svg.appendChild(pg);hit.push({h:h,sp:sp});
    if(h.title&&opts.labels!==false){
      var c=view.coordinatesToScreen(G.polyCenter(it.pts||h.pts));
      if(c){var t=document.createElementNS(NS,'text');t.setAttribute('x',c.x);t.setAttribute('y',c.y);t.setAttribute('class','pgt'+(h.estado?' e-'+h.estado:''));if(h.grp)t.dataset.grp=h.grp;t.textContent=h.title;svg.appendChild(t)}
    }
  });
  if(opts.draft&&opts.draft.length){
    var dp=G.polyScreen(view,opts.draft,false);
    if(dp){var pl=document.createElementNS(NS,'polyline');pl.setAttribute('points',dp.map(function(c){return c.x+','+c.y}).join(' '));pl.setAttribute('class','pgd');svg.appendChild(pl)}
    opts.draft.forEach(function(q,i){var c=view.coordinatesToScreen(q);if(!c)return;var ci=document.createElementNS(NS,'circle');ci.setAttribute('cx',c.x);ci.setAttribute('cy',c.y);ci.setAttribute('r',i===0?7:5);ci.setAttribute('class','pgv'+(i===0?' first':''));svg.appendChild(ci)});
  }
  return hit;
};
G.polyHit=function(hit,x,y){for(var i=hit.length-1;i>=0;i--){if(G.pip(x,y,hit[i].sp))return hit[i].h}return null};

/* Gamma y enfoque (filtro SVG sobre el visor). a.g: -100..100, a.sh: 0..100. Devuelve el valor para style.filter. */
/* Estilo de Tool Tip (editor y visor) */
G.tipCss=function(s){
  s=s||{};var hx=function(c,d){return /^#[0-9a-f]{6}$/i.test(c||'')?c:d};
  var rg=function(c,a){var n=parseInt(hx(c,'#000000').slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+Math.max(0,Math.min(1,+a||0))+')'};
  var sh=function(col,op,ang,dist,blur){if(!(+op))return 'none';var r=(+ang||0)*Math.PI/180,dd=+dist||0;return (Math.cos(r)*dd).toFixed(1)+'px '+(Math.sin(r)*dd).toFixed(1)+'px '+Math.max(0,+blur||0)+'px '+rg(col,op)};
  var n=function(v,d){v=+v;return isFinite(v)?Math.max(0,Math.min(60,v)):d},fs=Math.max(8,Math.min(40,+s.fs||12));
  return 'display:inline-block;opacity:'+(s.op==null?1:Math.max(.1,Math.min(1,+s.op)))+';padding:'+n(s.pt,4)+'px '+n(s.pr,6)+'px '+n(s.pb,4)+'px '+n(s.pl,6)+'px;'+
    'background:'+(s.transp?'transparent':hx(s.bg,'#ffffff'))+';border:'+n(s.bw,1)+'px solid '+hx(s.bc,'#808080')+';border-radius:'+n(s.br,3)+'px;'+
    'font-family:"'+String(s.font||'Arial').replace(/[^\w \-]/g,'')+'",sans-serif;font-weight:'+(s.b?700:400)+';font-style:'+(s.i?'italic':'normal')+';text-align:'+(/^(left|center|right)$/.test(s.al)?s.al:'center')+';'+
    'color:'+hx(s.fc,'#222222')+';font-size:'+(s.adapt?'clamp(9px,'+(fs/12.8).toFixed(2)+'vw,'+fs+'px)':fs+'px')+';box-shadow:'+sh(s.sc,s.so,s.sa,s.sd,s.sb)+';text-shadow:'+sh(s.tc,s.to,s.ta,s.td,s.tb)+';line-height:1.3;white-space:nowrap;max-width:320px';
};
G.fxFilter=function(a){
  a=a||{};var g=+a.g||0,sh=+a.sh||0;if(!g&&!sh)return '';
  var NS='http://www.w3.org/2000/svg',id='gmvFx',f=document.getElementById(id);
  if(!f){var sv=document.createElementNS(NS,'svg');sv.setAttribute('width','0');sv.setAttribute('height','0');sv.style.position='absolute';f=document.createElementNS(NS,'filter');f.id=id;f.setAttribute('color-interpolation-filters','sRGB');sv.appendChild(f);document.body.appendChild(sv)}
  while(f.firstChild)f.removeChild(f.firstChild);
  if(g){var ct=document.createElementNS(NS,'feComponentTransfer'),ex=Math.pow(2,-g/100);['R','G','B'].forEach(function(c){var fn=document.createElementNS(NS,'feFunc'+c);fn.setAttribute('type','gamma');fn.setAttribute('amplitude','1');fn.setAttribute('exponent',ex.toFixed(3));fn.setAttribute('offset','0');ct.appendChild(fn)});f.appendChild(ct)}
  if(sh){var k=sh/100*.8,cm=document.createElementNS(NS,'feConvolveMatrix');cm.setAttribute('order','3');cm.setAttribute('preserveAlpha','true');cm.setAttribute('kernelMatrix',[0,-k,0,-k,1+4*k,-k,0,-k,0].map(function(x){return x.toFixed(3)}).join(' '));f.appendChild(cm)}
  return 'url(#'+id+')';
};

/* Límites de zoom por escena: z={min,max} en grados de campo visual. */
G.viewLimit=function(M,res,z){
  var mx=(z&&z.max?z.max:100)*Math.PI/180,mn=(z&&z.min?z.min:1)*Math.PI/180;
  var t=M.RectilinearView.limit.traditional(res,mx);
  return z&&(z.min||z.max)?M.util.compose(t,M.RectilinearView.limit.vfov(mn,mx)):t;
};

/* Foto fija (no 360): una foto normal de dron o cámara con su campo de visión horizontal (HFOV).
   Se dibuja en la cara frontal de un cubo, que es una proyección rectilínea de 90°: la foto se ve sin
   deformarse, igual que la foto original. Las demás caras quedan negras. Se arma por teselas de 512 px
   desde la foto cargada una sola vez, así la memoria depende del tamaño de la foto y no del cubo.
   Sirve hasta 90° de HFOV (las fotos de dron recortadas suelen tener 55–80°).
   Devuelve {source, geometry, limiter}: el limitador encuadra la foto completa en pantalla y permite
   acercarse hasta 2,5× sin salir de la foto. */
G.planaMax=90;
G.plana=function(M,url,w,h,hfovDeg,z){
  var hf=Math.max(5,Math.min(G.planaMax,+hfovDeg||70))*Math.PI/180,t=Math.tan(hf/2),r=(+h||1)/(+w||1),T=512;
  var S=Math.max(T,Math.min(4096,Math.round((+w||2048)/t/T)*T)),lv=[{tileSize:T,size:T}];if(S>T)lv.push({tileSize:T,size:S});
  var imgP=null;
  function cargar(){if(!imgP)imgP=new Promise(function(ok,no){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){ok(i)};i.onerror=function(){imgP=null;no(new Error('No se pudo cargar '+url))};i.src=url});return imgP}
  function negro(){var c=document.createElement('canvas');c.width=c.height=8;var g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,8,8);return c}
  var source={loadAsset:function(stage,tile,done){
    var vivo=true,L=lv[tile.z]?lv[tile.z].size:S,pw=L*t,ph=pw*r,ox=(L-pw)/2,oy=(L-ph)/2,x0=tile.x*T,y0=tile.y*T;
    var dentro=tile.face==='f'&&x0<ox+pw&&x0+T>ox&&y0<oy+ph&&y0+T>oy;
    var fin=function(c){setTimeout(function(){if(vivo)done(null,tile,new M.StaticAsset(c))},0)};
    if(!dentro)fin(negro());
    else cargar().then(function(img){
      if(!vivo)return;var c=document.createElement('canvas');c.width=c.height=T;var g=c.getContext('2d');
      g.fillStyle='#000';g.fillRect(0,0,T,T);g.drawImage(img,ox-x0,oy-y0,pw,ph);fin(c);
    },function(e){if(vivo)done(e,tile)});
    return function(){vivo=false;done.apply(null,arguments)};
  }};
  var vf=2*Math.atan(t*r),zmax=(z&&z.zoom===false)?1:2.5;
  /* fov de Marzipano = vertical. Encaja la foto entera según la forma de la pantalla. */
  function encaje(a){a=a>0?a:16/9;return Math.max(vf,2*Math.atan(t/a))}
  var limiter=function(p){
    var a=p.width&&p.height?p.width/p.height:16/9,fit=encaje(a),mn=Math.min(fit,2*Math.atan(Math.tan(fit/2)/zmax));
    p.fov=Math.max(mn,Math.min(fit,p.fov||fit));p.roll=0;
    var tv=Math.tan(p.fov/2),th=tv*a;
    /* centro permitido: la ventana no sale de la foto (en tangentes, exacto para la cara frontal) */
    var my=Math.max(0,t-th),mp=Math.max(0,t*r-tv);
    var ty=Math.max(-my,Math.min(my,Math.tan(p.yaw||0))),tp=Math.max(-mp,Math.min(mp,Math.tan(p.pitch||0)));
    p.yaw=Math.atan(ty);p.pitch=Math.atan(tp);
    return p;
  };
  return {source:source,geometry:new M.CubeGeometry(lv),limiter:limiter,fit:encaje};
};
/* ¿La escena es una foto fija? Acepta {plana:{hfov}} del tour o del editor. */
G.esPlana=function(s){return !!(s&&s.plana&&+s.plana.hfov>0)};

/* Ajustes de imagen (brillo, contraste, saturación: -100..100) -> efectos de color de Marzipano. null si no hay cambios. */
G.adjustEffects=function(a){
  a=a||{};var b=+a.b||0,c=+a.c||0,sa=+a.s||0;
  if(!b&&!c&&!sa)return null;
  var k=1+c/100,s=1+sa/100,lr=.2126,lg=.7152,lb=.0722,o=.5*(1-k)+b/200;
  var m=[[s+(1-s)*lr,(1-s)*lg,(1-s)*lb],[(1-s)*lr,s+(1-s)*lg,(1-s)*lb],[(1-s)*lr,(1-s)*lg,s+(1-s)*lb]];
  var M=[m[0][0]*k,m[0][1]*k,m[0][2]*k,0, m[1][0]*k,m[1][1]*k,m[1][2]*k,0, m[2][0]*k,m[2][1]*k,m[2][2]*k,0, 0,0,0,1];
  return {colorMatrix:M,colorOffset:[o,o,o,0]};
};

/* Mapa de Google por dirección o coordenadas (sin clave de API). */
G.mapEmbed=function(q){return 'https://www.google.com/maps?q='+encodeURIComponent(String(q||'').trim().slice(0,200))+'&output=embed'};

/* Imagen anclada al panorama (logo, señal, plano...). h: {yaw,pitch,size (grados de ancho),title}. */
G.PERSP_R=1000;
G.imageHotspot=function(h,src){
  var el=document.createElement('div');el.className='hs imagen';
  var im=document.createElement('img');im.src=src;im.alt=G.esc(h.title||'');im.draggable=false;
  im.style.width=(2*G.PERSP_R*Math.tan((Math.max(3,Math.min(120,+h.size||20)))*Math.PI/360))+'px';
  el.appendChild(im);
  if(h.title){var l=document.createElement('div');l.className='lbl';l.textContent=h.title;el.appendChild(l)}
  return el;
};
G.imageOpts={perspective:{radius:G.PERSP_R}};
/* Orientación del hotspot: pegado al piso o a la pared en vez de mirar a la cámara.
   Con perspective, Marzipano deja el elemento tangente a la esfera (pared);
   para el piso se suma la rotación que falta hasta dejarlo horizontal. */
G.hsOpts=function(h){
  var m=h&&h.fijo;if(m!=='piso'&&m!=='pared')return undefined;
  var ex=m==='piso'?('rotateX('+(-(Math.PI/2+(+h.pitch||0))*180/Math.PI).toFixed(2)+'deg)'):'';
  return {perspective:{radius:G.PERSP_R,extraTransforms:ex}};
};
/* Video anclado al panorama: en bucle, sin sonido. h: {size,title}. */
G.videoHotspot=function(h,src){
  var el=document.createElement('div');el.className='hs imagen';
  var v=document.createElement('video');v.src=src;v.muted=true;v.loop=true;v.autoplay=true;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('muted','');v.draggable=false;
  v.style.width=(2*G.PERSP_R*Math.tan((Math.max(3,Math.min(120,+h.size||30)))*Math.PI/360))+'px';
  el.appendChild(v);var p=v.play();if(p&&p.catch)p.catch(function(){});
  if(h.title){var l=document.createElement('div');l.className='lbl';l.textContent=h.title;el.appendChild(l)}
  return el;
};

/* Marca: color de acento y color de barras. Devuelve las variables CSS del visor y ajusta el color por defecto de los enlaces. */
G.HEX=/^#[0-9a-f]{6}$/i;
G.applyBrand=function(b){
  b=b||{};var acc=G.HEX.test(b.accent)?b.accent:'#D49A6A';G.DEF.link.color=acc;
  var bar=G.HEX.test(b.bar)?b.bar:null;
  function rgb(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]}
  function lum(h){var c=rgb(h);return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255}
  var v={'--v-acc':acc,'--v-onacc':lum(acc)>0.55?'#0A1118':'#FFFFFF'};
  if(bar){var c=rgb(bar);v['--v-bar']=bar;v['--v-bbg']='rgba('+c.join(',')+',.72)';v['--v-pbg']='rgba('+c.join(',')+',.95)'}
  return v;
};
/* URLs seguras para la ficha de información */
G.https=function(u){u=String(u||'').trim();return /^https:\/\/[^\s]+\.[^\s]+$/i.test(u)?u:''};

/* SHA-256 (hex) en JS puro: sirve también al abrir el tour desde un archivo local. */
G.sha256=function(str){
  function R(n,x){return (x>>>n)|(x<<(32-n))}
  var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var b=unescape(encodeURIComponent(str)),l=b.length,w=[],i,j;
  for(i=0;i<l;i++)w[i>>2]|=b.charCodeAt(i)<<(24-(i%4)*8);
  w[l>>2]|=0x80<<(24-(l%4)*8);w[(((l+8)>>6)<<4)+15]=l*8;
  for(var o=0;o<w.length;o+=16){
    var W=[],a=H[0],bb=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for(j=0;j<64;j++){
      if(j<16)W[j]=w[o+j]|0;else{var s0=R(7,W[j-15])^R(18,W[j-15])^(W[j-15]>>>3),s1=R(17,W[j-2])^R(19,W[j-2])^(W[j-2]>>>10);W[j]=(W[j-16]+s0+W[j-7]+s1)|0}
      var S1=R(6,e)^R(11,e)^R(25,e),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[j]+W[j])|0,S0=R(2,a)^R(13,a)^R(22,a),mj=(a&bb)^(a&c)^(bb&c),t2=(S0+mj)|0;
      h=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0;
    }
    H[0]=(H[0]+a)|0;H[1]=(H[1]+bb)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h)|0;
  }
  return H.map(function(x){return ('00000000'+(x>>>0).toString(16)).slice(-8)}).join('');
};

/* Galería a pantalla completa (imágenes por URL). Estilos en línea: sirve en el visor y en el editor. */
/* aplica los ajustes de un modelo 3D (cámara, entorno, luces) a un <model-viewer>; lo usan el visor y la vista previa del editor */
G.mvApply=function(v,h){
  function at(k,val){if(val==null||val===''||val===false)v.removeAttribute(k);else v.setAttribute(k,val===true?'':String(val))}
  function n(x){return x!=null&&x!==''&&!isNaN(+x)}
  at('camera-controls',true);at('touch-action','pan-y');
  at('auto-rotate',h.spin!==false);at('auto-rotate-delay',h.spin!==false?0:null);at('rotation-per-second',n(h.rps)?(+h.rps)+'deg':null);
  at('autoplay',!!h.anim);at('exposure',n(h.exp)?+h.exp:null);
  at('camera-orbit',(n(h.orbH)||n(h.orbV)||n(h.radM))?(n(h.orbH)?+h.orbH:0)+'deg '+(n(h.orbV)?+h.orbV:75)+'deg '+(n(h.radM)?(+h.radM).toFixed(3)+'m':'auto'):null);
  at('field-of-view',n(h.fov)?(+h.fov)+'deg':null);
  at('camera-target',/^-?[\d.]+m -?[\d.]+m -?[\d.]+m$/.test(h.camT||'')?h.camT:null);   /* punto al que mira la vista inicial (p. ej. importada de 3DVista) */
  at('min-camera-orbit',(n(h.minV)||n(h.minR))?'auto '+(n(h.minV)?(+h.minV)+'deg':'auto')+' '+(n(h.minR)?(+h.minR)+'%':'auto'):null);
  at('max-camera-orbit',(n(h.maxV)||n(h.maxR))?'auto '+(n(h.maxV)?(+h.maxV)+'deg':'auto')+' '+(n(h.maxR)?(+h.maxR)+'%':'auto'):null);
  var sky=h.sky||'';at('skybox-image',h.bg==='escena'&&sky?sky:null);
  at('environment-image',h.ilum==='neutral'?'neutral':((h.ilum==='escena'||h.bg==='escena')&&sky?sky:null));
  at('tone-mapping',/^(neutral|aces|agx)$/.test(h.tone||'')?h.tone:null);
  at('shadow-intensity',h.floor===false?0:(n(h.shadow)?+h.shadow:1));at('shadow-softness',n(h.soft)?+h.soft:null);
  var bc=/^#[0-9a-f]{3,8}$/i.test(h.bgc||'')?h.bgc:'#ffffff';
  v.style.background=h.bg==='oscuro'?'#15171c':h.bg==='color'?bc:h.bg==='transp'?'transparent':'';
  /* animaciones, variantes y objetos (materiales ocultos) */
  v.__h=h;at('animation-name',h.animName||null);at('autoplay',!!h.anim&&!h.animOnce);at('variant-name',h.variant||null);
  try{v.timeScale=n(h.animSpeed)?Math.max(.1,Math.min(4,+h.animSpeed)):1}catch(e){}
  if(!v.__mvl){v.__mvl=1;v.addEventListener('load',function(){v.__played=0;G.mvPost(v)});v.addEventListener('variant-applied',function(){G.mvPost(v)})}
  if(v.loaded)G.mvPost(v);
};
G.mvPost=function(v){
  var h=v.__h||{},hid=h.hideMat||[];
  ((v.model&&v.model.materials)||[]).forEach(function(m){try{if(m.isLoaded===false)return;var pb=m.pbrMetallicRoughness,c=pb.baseColorFactor;
    if(m.__a==null){m.__a=c[3];m.__m=m.getAlphaMode()}
    var off=hid.indexOf(m.name)>=0;if(!off&&m.__a===c[3]&&m.getAlphaMode()===m.__m)return;m.setAlphaMode(off?'BLEND':m.__m);pb.setBaseColorFactor([c[0],c[1],c[2],off?0:m.__a])}catch(e){}});
  if(h.anim&&h.animOnce&&!v.__played){v.__played=1;try{v.play({repetitions:1})}catch(e){}}
  if(!h.anim){try{v.pause()}catch(e){}}
  if(h.anim&&h.animSeq&&!v.__seq)G.mvSeq(v,h);
  if(h.anim&&h.animBar&&!v.__bar)G.mvBar(v,h);
  if(h.animClick&&!v.__clk){v.__clk=1;v.addEventListener('click',function(e){
    if(e.target&&e.target.closest&&e.target.closest('.mvhs,.mvbar,.mvVar'))return;
    try{v.paused?v.play():v.pause()}catch(x){}});}
};
/* Reproduce todas las animaciones del modelo una tras otra. */
G.mvSeq=function(v,h){
  var L=v.availableAnimations||[];if(L.length<2)return;v.__seq=1;var i=Math.max(0,L.indexOf(h.animName||L[0]));
  var paso=function(){
    v.animationName=L[i%L.length];
    try{v.play({repetitions:1})}catch(e){}
    var d=(v.duration||3)/Math.max(.1,+h.animSpeed||1);
    v.__seqT=setTimeout(function(){i++;if(i>=L.length&&h.animOnce){if(!h.animLast)try{v.pause()}catch(e){}return}paso()},d*1000+120);
  };
  paso();
};
/* Barra de control de la animación (reproducir/pausar y avance). */
G.mvBar=function(v,h){
  v.__bar=1;
  var w=v.parentElement;if(w&&getComputedStyle(w).position==='static')w.style.position='relative';
  var b=document.createElement('div');b.className='mvbar';
  b.style.cssText='position:absolute;left:10px;right:10px;bottom:10px;z-index:3;display:flex;gap:8px;align-items:center;background:#0a2240cc;border-radius:10px;padding:6px 10px';
  var p=document.createElement('button');p.type='button';p.setAttribute('aria-label','Reproducir o pausar');
  p.style.cssText='border:0;background:transparent;color:#fff;font-size:15px;cursor:pointer;min-width:22px';
  var r=document.createElement('input');r.type='range';r.min=0;r.max=1000;r.value=0;r.setAttribute('aria-label','Avance de la animación');r.style.cssText='flex:1;accent-color:#D49A6A';
  b.appendChild(p);b.appendChild(r);(w||v).appendChild(b);
  var mano=false;
  p.textContent=v.paused?'▶':'❚❚';
  p.onclick=function(e){e.stopPropagation();try{v.paused?v.play():v.pause()}catch(x){}p.textContent=v.paused?'▶':'❚❚'};
  r.oninput=function(){mano=true;try{v.currentTime=(+r.value/1000)*(v.duration||0);v.pause()}catch(x){}p.textContent='▶'};
  r.onchange=function(){mano=false};
  (function tic(){if(!b.isConnected)return;if(!mano&&v.duration)r.value=Math.round((v.currentTime/v.duration)*1000)%1001;
    p.textContent=v.paused?'▶':'❚❚';requestAnimationFrame(tic)})();
};
/* hotspots sobre el modelo 3D: botones en slots de model-viewer */
G.mvHs=function(v,list,onClick){
  Array.prototype.forEach.call(v.querySelectorAll('.mvhs'),function(e){e.remove()});
  if(!G.__mvhsCss){G.__mvhsCss=1;var st=document.createElement('style');
    st.textContent='.mvhs-vis{opacity:0;pointer-events:none;transition:opacity .18s}.mvhs-vis[data-visible],.mvhs-vis[visible]{opacity:1;pointer-events:auto}';
    document.head.appendChild(st)}
  (list||[]).forEach(function(x,i){if(!x||!x.pos)return;
    var b=document.createElement('button');b.type='button';b.className='mvhs';b.slot='hotspot-'+i;b.dataset.position=x.pos;b.dataset.normal=x.nrm||'0m 1m 0m';
    if(x.vis){b.dataset.visibilityAttribute='visible';b.classList.add('mvhs-vis')}
    b.style.cssText='width:24px;height:24px;border-radius:50%;border:2px solid #fff;background:'+(/^#[0-9a-f]{3,8}$/i.test(x.color||'')?x.color:'#D49A6A')+';box-shadow:0 1px 4px #0008;cursor:pointer;padding:0;position:relative;font:600 12px system-ui,sans-serif;color:#fff';
    if(x.ic&&G.freeIcon&&x.kind!=='pano'){b.innerHTML=G.freeIcon(x.ic);b.style.display='flex';b.style.alignItems='center';b.style.justifyContent='center';b.style.width=b.style.height='28px'}
    else if(x.kind==='pano'){b.style.width=b.style.height='26px';b.style.background=/^#[0-9a-f]{3,8}$/i.test(x.color||'')?x.color:'#1F9BDE';b.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:auto"><circle cx="12" cy="12" r="3"/><path d="M3 9a9 9 0 0 1 18 0"/><path d="M3 15a9 9 0 0 0 18 0"/></svg>'}
    else b.textContent=String(i+1);
    var t=document.createElement('span');t.style.cssText='position:absolute;left:28px;top:50%;transform:translateY(-50%);background:#fffffff0;color:#111;border-radius:6px;padding:5px 8px;white-space:nowrap;max-width:240px;text-align:left;font-weight:600;box-shadow:0 2px 8px #0004;pointer-events:none';
    t.textContent=x.title||'';if(!x.title)t.style.display='none';
    var d=document.createElement('div');d.style.cssText='font-weight:400;white-space:normal;margin-top:2px;display:none;width:200px';d.textContent=x.text||'';t.appendChild(d);b.appendChild(t);
    b.onclick=function(e){e.stopPropagation();if(onClick&&onClick(x,b)===false)return;if(x.text){var on=d.style.display==='none';d.style.display=on?'block':'none';t.style.display=on||x.title?'':'none';t.style.whiteSpace=on?'normal':'nowrap'}};
    v.appendChild(b)});
};
G.freeIcon=function(k){var P={
  casa:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.6v.4"/>',
  mapa:'<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  foto:'<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.4"/><path d="M8 6l1.6-2h4.8L16 6"/>',
  video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5 21 8v8l-5-2.5z"/>',
  plano:'<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h8M11 4v16M11 15h10"/>',
  contacto:'<path d="M4 5h16v14H4z"/><circle cx="9.5" cy="11" r="2.4"/><path d="M6 17c.6-2 2-3 3.5-3S12.4 15 13 17"/><path d="M15 9h3M15 12h3"/>',
  descarga:'<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  compartir:'<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.2-4.2M8.4 13.2l7.2 4.2"/>',
  ayuda:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.3-.9.8-.9 1.5v.3"/><path d="M12 16.6v.4"/>',
  mas:'<path d="M12 5v14M5 12h14"/>',
  menos:'<path d="M5 12h14"/>'};
  return '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(P[k]||P.info)+'</svg>'};
G.openGallery=function(urls,title,o){
  o=o||{};var caps=o.caps||[],descs=o.descs||[],dur=Math.max(1,+o.dur||4);
  if(!urls||!urls.length)return;
  var i=0,timer=null,ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;font:14px system-ui,sans-serif;color:#fff';
  var top=document.createElement('div');top.style.cssText='position:absolute;top:0;left:0;right:0;display:flex;gap:10px;align-items:center;padding:10px 14px';
  var tt=document.createElement('b');tt.style.cssText='flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';tt.textContent=title||'Galería';
  function btn(txt,label){var b=document.createElement('button');b.textContent=txt;b.setAttribute('aria-label',label);b.style.cssText='background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:8px;min-width:38px;height:38px;font-size:16px;cursor:pointer;padding:0 10px';return b}
  var play=btn('▶ Pase','Pase automático'),x=btn('✕','Cerrar'),cnt=document.createElement('span');cnt.style.cssText='opacity:.8;font-size:13px';
  top.appendChild(tt);top.appendChild(cnt);top.appendChild(play);top.appendChild(x);
  var im=document.createElement('img');im.style.cssText='max-width:94vw;max-height:78vh;object-fit:contain;border-radius:6px;user-select:none';im.alt='';
  var cp=document.createElement('div');cp.style.cssText='max-width:90vw;text-align:center;margin-top:10px;line-height:1.35';var cpT=document.createElement('b'),cpD=document.createElement('div');cpD.style.cssText='opacity:.8;font-size:13px;margin-top:2px';cp.appendChild(cpT);cp.appendChild(cpD);
  var pv=btn('‹','Anterior'),nx=btn('›','Siguiente');
  [pv,nx].forEach(function(b){b.style.cssText+='position:absolute;top:50%;transform:translateY(-50%);width:46px;height:56px;font-size:28px'});pv.style.left='10px';nx.style.right='10px';
  ov.appendChild(top);ov.appendChild(im);ov.appendChild(cp);if(urls.length>1){ov.appendChild(pv);ov.appendChild(nx)}else play.style.display='none';
  function show(n){i=(n+urls.length)%urls.length;im.src=urls[i];cnt.textContent=(i+1)+' / '+urls.length;cpT.textContent=caps[i]||'';cpD.textContent=descs[i]||'';cp.style.display=(caps[i]||descs[i])?'':'none'}
  function stopP(){clearInterval(timer);timer=null;play.textContent='▶ Pase'}
  function close(){stopP();document.removeEventListener('keydown',key);ov.remove()}
  function key(e){if(e.key==='Escape')close();else if(e.key==='ArrowRight')show(i+1);else if(e.key==='ArrowLeft')show(i-1)}
  pv.onclick=function(){show(i-1)};nx.onclick=function(){show(i+1)};x.onclick=close;
  play.onclick=function(){if(timer)stopP();else{play.textContent='❚❚ Pausa';timer=setInterval(function(){show(i+1)},dur*1000)}};
  ov.addEventListener('click',function(e){if(e.target===ov)close()});
  var sx=0;ov.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});
  ov.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)show(i+(dx<0?1:-1))},{passive:true});
  document.addEventListener('keydown',key);document.body.appendChild(ov);show(0);
};
})();
