/* Visor de tours 360° - GEOMAV (usa Marzipano, Apache-2.0). Lee APP_DATA. */
(function(){
'use strict';
var G=window.GEOMAV,d=APP_DATA,T=d.settings||{};
/* tabla de lotes en vivo: los polígonos con título entran al sistema de estados aunque no traigan estado */
var TBL_LOTES=null;
(function(){var v=T.skinEngine&&T.skinEngine.variables;if(!v)return;Object.keys(v).forEach(function(k){if(v[k]&&v[k].tipo==='tabla'&&v[k].aplicarA==='lotes'&&!TBL_LOTES)TBL_LOTES=k});
  if(TBL_LOTES)d.scenes.forEach(function(sc){(sc.polyHotspots||[]).forEach(function(h){if(h.title&&!h.estado)h.estado='disponible'})})})();
function $(id){return document.getElementById(id)}
var viewer=new Marzipano.Viewer($('pano'),{controls:{mouseViewMode:T.mouseMode==='qtvr'?'qtvr':'drag'}});
function stop(el){['touchstart','touchmove','touchend','touchcancel','wheel','mousewheel','pointerdown'].forEach(function(e){el.addEventListener(e,function(v){v.stopPropagation()})})}

/* ---------- marca (colores y logo) ---------- */
var B=d.brand||{},bv=G.applyBrand(B);
Object.keys(bv).forEach(function(k){document.documentElement.style.setProperty(k,bv[k])});
var bar0=$('bar'),ttl0=$('ttl');
if(B.logo&&B.logo.file){
  var lg=document.createElement(G.https(B.logo.link)?'a':'div');lg.id='logo';
  if(G.https(B.logo.link)){lg.href=G.https(B.logo.link);lg.target='_blank';lg.rel='noopener'}
  var li=document.createElement('img');li.src=B.logo.file;li.alt='Logo';lg.appendChild(li);bar0.insertBefore(lg,ttl0);
}

/* ---------- propiedades del skin (elementos, etiquetas, escala, móvil) ---------- */
var TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;
function isMobSkin(){
  if(window.matchMedia('(max-width:760px)').matches)return true;
  if(TOUCH&&T.landMode==='movil'&&window.matchMedia('(max-height:500px) and (orientation:landscape)').matches)return true;
  if(TOUCH&&T.ipadGeneral===false&&window.matchMedia('(max-width:1366px)').matches)return true;
  return false;
}
(function(){
  var H=document.documentElement,hide=T.hide||{},css='',ids=function(a){return (a||[]).filter(function(x){return /^[a-zA-Z][\w-]*$/.test(x)})};
  ids(hide.pc).forEach(function(x){css+='html:not(.mob) #'+x+'{display:none!important}'});
  ids(hide.mov).forEach(function(x){css+='html.mob #'+x+'{display:none!important}'});
  var E=T.esc||{},O=T.opa||{};
  Object.keys(E).forEach(function(x){var v=+E[x];if(/^[a-zA-Z][\w-]*$/.test(x)&&v&&v!==100)css+='#'+x+'{zoom:'+Math.max(.3,Math.min(3,v/100))+'}'});
  Object.keys(O).forEach(function(x){var v=+O[x];if(/^[a-zA-Z][\w-]*$/.test(x)&&v&&v!==100)css+='#'+x+'{opacity:'+Math.max(.1,Math.min(1,v/100))+'}'});
  var PS=T.pos||{},FB={},CHL={};(T.free||[]).forEach(function(f){if(f&&f.id)FB[f.id]=f});
  Object.keys(FB).forEach(function(x){var p=FB[FB[x].parent];if(p&&p.type==='contenedor')CHL[x]=p.lay||'columna'});
  Object.keys(PS).forEach(function(x){var o=PS[x];if(!/^[a-zA-Z][\w-]*$/.test(x)||!o)return;var ch=CHL[x],r=[],u=function(k){return o[k]==='px'?'px':ch?'%':(k==='hu'||k==='tu'||k==='bu'?'vh':'vw')},n=function(v){v=+v;return isFinite(v)?v:null};
    var fx=(!ch||ch==='libre')&&['l','r','t','b'].some(function(k){return o[k+'On']});
    if(fx){r.push('position:'+(ch?'absolute':'fixed'),'z-index:25','margin:0');[['l','left'],['r','right'],['t','top'],['b','bottom']].forEach(function(k){r.push(k[1]+':'+(o[k[0]+'On']&&n(o[k[0]])!==null?n(o[k[0]])+u(k[0]+'u'):'auto'))})}
    if(n(o.w)!==null&&o.w!=='')r.push('width:'+n(o.w)+(o.wu==='px'?'px':fx&&!ch?'vw':'%'));
    if(n(o.h)!==null&&o.h!=='')r.push('height:'+n(o.h)+(o.hu==='px'?'px':fx&&!ch?'vh':'%'));
    [['xw','max-width'],['xh','max-height'],['nw','min-width'],['nh','min-height']].forEach(function(k){if(o[k[0]]!==''&&n(o[k[0]])!==null)r.push(k[1]+':'+n(o[k[0]])+'px')});
    if(r.length)css+='#'+x+'{'+r.map(function(y){return y+'!important'}).join(';')+'}';
  });
  if(T.notch){
    var m=document.querySelector('meta[name=viewport]');if(m&&m.content.indexOf('viewport-fit')<0)m.content+=',viewport-fit=cover';
    css+='#bar,#magBar{padding-left:max(8px,env(safe-area-inset-left));padding-right:max(8px,env(safe-area-inset-right))}#bar{padding-top:env(safe-area-inset-top)}#side{padding-top:env(safe-area-inset-top);padding-left:env(safe-area-inset-left)}#thumbs,#vc{margin-bottom:env(safe-area-inset-bottom)}';
  }
  if(T.orient)css+='#orW{position:fixed;inset:0;z-index:99;background:#0b1220f2;color:#fff;display:none;align-items:center;justify-content:center;text-align:center;font:600 17px/1.4 system-ui,sans-serif;padding:24px}#orW i{display:block;font-size:46px;font-style:normal;margin-bottom:10px}';
  if(css){var st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}
  var ow=null;
  if(T.orient==='vertical'||T.orient==='horizontal'){ow=document.createElement('div');ow.id='orW';document.body.appendChild(ow)}
  function upd(){
    H.classList.toggle('mob',isMobSkin());
    if(ow){var land=window.innerWidth>window.innerHeight,bad=TOUCH&&isMobSkin()&&(T.orient==='vertical'?land:!land);
      ow.innerHTML='<div><i>'+(T.orient==='vertical'?'📱':'↻')+'</i>'+(T.orient==='vertical'?'Gira el teléfono a vertical':'Gira el teléfono a horizontal')+'</div>';ow.style.display=bad?'flex':'none'}
  }
  upd();window.addEventListener('resize',upd);window.addEventListener('orientationchange',function(){setTimeout(upd,250)});
  /* elementos libres del skin (contenedor, texto, imagen, botón) */
  var IM=T.img||{},FE={};
  (T.free||[]).forEach(function(f,i){if(!f||!/^u\d+$/.test(f.id||''))return;
    if(f.type==='contenedor'){var hx0=function(c,df){return /^#[0-9a-f]{6}$/i.test(c||'')?c:df},cl=hx0(f.bg,'#0a2240'),a=Math.max(0,Math.min(100,f.bgA==null?70:+f.bgA))/100,
      rgb=parseInt(cl.slice(1,3),16)+','+parseInt(cl.slice(3,5),16)+','+parseInt(cl.slice(5,7),16),ly=f.lay||'columna',ai={start:'flex-start',center:'center',end:'flex-end',stretch:'stretch'}[f.ai]||'flex-start',ci=IM[f.id];
      var k=document.createElement('div');k.id=f.id;k.className='gfree gf-contenedor';
      k.style.cssText='position:fixed;left:'+(2+i*2)+'vw;top:'+(14+i*6)+'vh;z-index:24;margin:0;box-sizing:border-box;width:28vw;min-height:'+(ly==='libre'?'24vh':'0')+';'+(ly==='libre'?'display:block;':'display:flex;flex-direction:'+(ly==='fila'?'row':'column')+';flex-wrap:wrap;align-items:'+ai+';gap:'+Math.max(0,Math.min(60,+f.gap||0))+'px;')+
        'padding:'+Math.max(0,Math.min(80,+f.pad||0))+'px;background:rgba('+rgb+','+a+')'+(ci&&ci.file?' url("'+String(ci.file).replace(/["\\]/g,'')+'") center/cover no-repeat':'')+';border:'+Math.max(0,Math.min(20,+f.bw||0))+'px solid '+hx0(f.bc,'#ffffff')+';border-radius:'+Math.max(0,Math.min(60,+f.br||0))+'px;overflow:hidden;'+(f.blur?'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);':'')+(f.act?'cursor:pointer;':'');
      if(f.act)k.onclick=function(){RUNM({act:f.act,val:f.val,title:f.title||f.name,text:f.wtext,label:f.name})};
      FE[f.id]={e:k,f:f};return}
    var esBtn=!!f.act||f.type==='cerrar'||f.type==='icono';
    var e=document.createElement(esBtn?'button':'div');e.id=f.id;e.className='gfree gf-'+(f.type||'texto');if(esBtn)e.type='button';
    var hx=function(c,df){return /^#[0-9a-f]{3,8}$/i.test(c||'')?c:df};
    var P0=(T.pos||{})[f.id]||{},sinW=P0.w==null||P0.w==='',sinH=P0.h==null||P0.h==='';
    e.style.cssText='position:fixed;left:'+(2+i*2)+'vw;top:'+(14+i*6)+'vh;z-index:24;margin:0;box-sizing:border-box;font:'+(f.bold?'700 ':'400 ')+Math.max(8,Math.min(80,+f.fs||16))+'px/1.25 system-ui,sans-serif;color:'+hx(f.fc,'#ffffff')+';background:'+(f.bgOn?hx(f.bg,'#0a2240'):'transparent')+';border:0;border-radius:'+Math.max(0,Math.min(60,+f.br||0))+'px;padding:'+(f.type==='imagen'?0:(f.bgOn?'8px 14px':'2px 0'))+';text-align:'+(/^(left|center|right)$/.test(f.al)?f.al:'left')+';white-space:pre-line;'+(esBtn?'cursor:pointer;':'')+(f.bgOn?'':'text-shadow:0 1px 3px #000a;');
    if(f.type==='web'){
      var fr=document.createElement('iframe');var nu=G.normEmbed?G.normEmbed(f.val||''):{src:f.val||''};
      fr.src=nu.src||f.val||'';fr.title=f.name||'Contenido web';fr.loading='lazy';fr.setAttribute('allowfullscreen','');
      fr.setAttribute('allow','autoplay; fullscreen; encrypted-media; picture-in-picture');
      fr.setAttribute('referrerpolicy','no-referrer-when-downgrade');
      fr.style.cssText='display:block;width:100%;height:100%;border:0;border-radius:inherit;background:#fff';
      e.appendChild(fr);if(sinW)e.style.width='32vw';if(sinH)e.style.height='24vh';e.style.padding='0';e.style.overflow='hidden';
    }
    else if(f.type==='pestanas'){
      e.style.display='flex';e.style.flexWrap='wrap';e.style.gap='4px';e.style.background='transparent';e.style.padding='0';
      var TBS=(f.tabs||[]).filter(function(t){return t&&t.label});
      var mostrar=function(tag){
        var EQ=T.etq||{},todas={};TBS.forEach(function(t){if(t.tag)todas[t.tag]=1});
        Object.keys(EQ).forEach(function(id){
          var x=/^[a-zA-Z][\w-]*$/.test(id)&&$(id);if(!x)return;
          var ts=EQ[id]||[],dentro=ts.some(function(t){return todas[t]});
          if(!dentro)return;
          x.classList.toggle('tmhid',!(tag&&ts.indexOf(tag)>=0));
        });
      };
      TBS.forEach(function(t,k){
        var bt=document.createElement('button');bt.type='button';bt.textContent=t.label;
        bt.style.cssText='font:inherit;cursor:pointer;border:0;border-radius:inherit;padding:7px 13px;color:inherit;background:'+(f.bgOn?'transparent':'transparent');
        bt.onclick=function(ev){ev.stopPropagation();
          Array.prototype.forEach.call(e.children,function(c){c.style.opacity='.6';c.style.fontWeight='400'});
          bt.style.opacity='1';bt.style.fontWeight='700';mostrar(t.tag)};
        e.appendChild(bt);
        if(k===0)setTimeout(function(){bt.click()},0);
      });
      e.style.border='0';
    }
    else if(f.type==='desplegable'){
      var sl=document.createElement('select');sl.setAttribute('aria-label',f.text||'Ir a una escena');
      sl.style.cssText='font:inherit;color:inherit;background:transparent;border:0;border-radius:inherit;padding:6px 8px;max-width:100%';
      var o0=document.createElement('option');o0.value='';o0.textContent=f.text||'Ir a…';sl.appendChild(o0);
      (d.scenes||[]).forEach(function(sc){var o=document.createElement('option');o.value=sc.id;o.textContent=sc.name;sl.appendChild(o)});
      sl.onchange=function(){if(sl.value&&byId[sl.value])go(sl.value)};
      sl.onclick=function(ev){ev.stopPropagation()};
      e.appendChild(sl);
    }
    else if(f.type==='miniaturas'){
      var tw=Math.max(60,Math.min(240,+f.thW||110));
      e.style.display='flex';e.style.gap='6px';e.style.overflowX='auto';e.style.padding=f.bgOn?'6px':'0';
      (d.scenes||[]).forEach(function(sc){
        var bt=document.createElement('button');bt.type='button';bt.title=sc.name;
        bt.style.cssText='flex:none;width:'+tw+'px;border:0;padding:0;border-radius:8px;overflow:hidden;cursor:pointer;background:#0006;color:#fff;font:inherit';
        bt.innerHTML=(sc.thumb?'<img src="'+String(sc.thumb).replace(/"/g,'')+'" alt="" style="display:block;width:100%;height:'+Math.round(tw*0.52)+'px;object-fit:cover">':'')+
          '<span style="display:block;padding:3px 5px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span>';
        bt.querySelector('span').textContent=sc.name;
        bt.onclick=function(ev){ev.stopPropagation();if(byId[sc.id])go(sc.id)};
        e.appendChild(bt);
      });
      if(sinW)e.style.maxWidth='70vw';
      e.style.background=f.bgOn?e.style.background:'transparent';
    }
    else if(f.type==='cerrar'){
      e.textContent=f.text||'✕';
      e.onclick=function(ev){ev.stopPropagation();
        if((f.cierra||'').indexOf('etq:')===0){var tg=f.cierra.slice(4),EQ=T.etq||{};
          Object.keys(EQ).forEach(function(id){var x=/^[a-zA-Z][\w-]*$/.test(id)&&$(id);if(x&&(EQ[id]||[]).indexOf(tg)>=0)x.classList.add('tmhid')});return}
        var p=e.parentElement;if(p&&p.classList.contains('gf-contenedor'))p.classList.add('tmhid');else e.classList.add('tmhid')};
    }
    else if(f.type==='icono'){
      e.innerHTML=G.freeIcon?G.freeIcon(f.ic):'';
      if(sinW)e.style.width='44px';if(sinH)e.style.height='44px';
      e.style.display='flex';e.style.alignItems='center';e.style.justifyContent='center';e.style.padding='0';
      if(f.text)e.title=f.text;
    }
    else if(f.type==='imagen'){var c=IM[f.id];if(c&&c.file){var im=document.createElement('img');im.className='gimg';im.alt=f.text||'';im.src=c.file;im.style.cssText='display:block;width:100%;height:100%;object-fit:'+(/^(contain|cover|fill|none)$/.test(c.fit)?c.fit:'contain');e.appendChild(im);if(sinW)e.style.width='160px'}else return}
    else e.textContent=f.text||'';
    if(f.act)e.onclick=function(ev){ev.stopPropagation();RUNM({act:f.act,val:f.val,title:f.title||f.text,text:f.wtext,label:f.text})};
    FE[f.id]={e:e,f:f}});
  /* primero los sueltos, después los hijos, para que el padre exista al colgarlos */
  var hondo=function(f,n){var p=FB[f.parent];return p&&(n||0)<8?hondo(p,(n||0)+1):(n||0)};
  Object.keys(FE).sort(function(a,b){return hondo(FE[a].f)-hondo(FE[b].f)}).forEach(function(id){
    var o=FE[id],p=FE[o.f.parent];
    if(p&&p.f.type==='contenedor'){var ly=p.f.lay||'columna';
      o.e.style.position=ly==='libre'?'absolute':'relative';
      o.e.style.left=ly==='libre'?'4%':'auto';o.e.style.top=ly==='libre'?'4%':'auto';o.e.style.zIndex='1';
      if(o.f.type==='contenedor'&&ly!=='libre'){o.e.style.width=o.e.style.width||'100%'}
      p.e.appendChild(o.e)}
    else{document.body.appendChild(o.e);stop(o.e)}});
  /* etiquetas (texto de ayuda) y orden de tabulación */
  var L=T.lbl||{};
  function late(){
    Object.keys(IM).forEach(function(x){var e=/^[a-zA-Z][\w-]*$/.test(x)&&document.getElementById(x),c=IM[x];if(!e||!c||!c.file||e.querySelector('img.gimg'))return;
      var t=e.title;e.textContent='';var im=document.createElement('img');im.className='gimg';im.alt=t||'';im.src=c.file;
      im.style.cssText='display:block;width:1.7em;height:1.7em;object-fit:'+(/^(contain|cover|fill|none)$/.test(c.fit)?c.fit:'contain')+';object-position:'+(/^(left|center|right)$/.test(c.ah)?c.ah:'center')+' '+(/^(top|center|bottom)$/.test(c.av)?c.av:'center')+';pointer-events:none';
      e.appendChild(im);e.classList.add('hasimg')});
    Object.keys(L).forEach(function(x){var e=document.getElementById(x),t=String(L[x]||'').trim();if(e&&t){e.title=t;e.setAttribute('aria-label',t)}});
    if(T.tabAuto!==false)Array.prototype.forEach.call(document.querySelectorAll('.hs:not([tabindex])'),function(h){h.tabIndex=0});
  }
  if(T.tabAuto!==false)document.addEventListener('keydown',function(e){var t=e.target;if((e.key==='Enter'||e.key===' ')&&t&&t.classList&&t.classList.contains('hs')){e.preventDefault();t.click()}});
  [0,800,2500,5000].forEach(function(ms){setTimeout(late,ms)});
  window.__skinLate=late;
  /* Tool Tip con estilo */
  var TG=T.tip||null,TE=T.tipEl||{};
  if((TG||Object.keys(TE).length)&&!TOUCH){
    var tp=document.createElement('div');tp.id='gTip';tp.style.cssText='position:fixed;z-index:90;pointer-events:none;display:none';var ti=document.createElement('span');tp.appendChild(ti);document.body.appendChild(tp);
    var curEl=null,curSt=null;
    var place=function(e){var r=tp.getBoundingClientRect(),x,y;
      if(curSt.follow&&e){x=e.clientX+14;y=e.clientY+18}else{var b=curEl.getBoundingClientRect();x=b.left+b.width/2-r.width/2;y=b.bottom+8;if(y+r.height>innerHeight-4)y=b.top-r.height-8}
      x=Math.max(4,Math.min(innerWidth-r.width-4,x));y=Math.max(4,Math.min(innerHeight-r.height-4,y));tp.style.left=x+'px';tp.style.top=y+'px'};
    document.addEventListener('mouseover',function(e){
      var el=e.target.closest&&e.target.closest('[title],[data-gtip]');if(!el||el.closest('#pano')){return}
      var host=el.id?el:el.closest('[id]'),st=(host&&TE[host.id])||TG;if(!st)return;
      if(el.title){el.dataset.gtip=el.title;el.removeAttribute('title')}
      var txt=el.dataset.gtip;if(!txt)return;curEl=el;curSt=st;ti.textContent=txt;ti.style.cssText=G.tipCss(st);tp.style.display='block';place(e);
    });
    document.addEventListener('mousemove',function(e){if(curEl&&curSt&&curSt.follow)place(e)});
    document.addEventListener('mouseout',function(e){if(curEl&&(!e.relatedTarget||!curEl.contains(e.relatedTarget))){tp.style.display='none';curEl=null}});
    document.addEventListener('pointerdown',function(){tp.style.display='none';curEl=null});
  }
  /* precargar imágenes del skin (miniaturas y logo) */
  if(T.skinPreload)setTimeout(function(){(d.scenes||[]).forEach(function(s){if(s.thumb){var i=new Image();i.src=s.thumb}})},300);
})();

/* ---------- idioma de los botones ---------- */
var qLang=(/[?&]lang=(en|es)\b/.exec(location.search)||[])[1];
var LANG=qLang||((T.lang==='en'||(T.lang==='auto'&&/^en/i.test(navigator.language||'')))?'en':'es');
/* traducción del contenido: reemplaza textos exactos según d.tr {es:en} */
if(LANG==='en'&&d.tr){(function(){var M=d.tr,SKIP={id:1,target:1,file:1,files:1,url:1,scene:1,thumb:1,sky:1,estado:1,act:1,icon:1,color:1,k:1,href:1,val:1};
  function w(o){if(Array.isArray(o)){for(var i=0;i<o.length;i++){if(typeof o[i]==='string'){if(M[o[i]])o[i]=M[o[i]]}else if(o[i]&&typeof o[i]==='object')w(o[i])}return}
    for(var k in o){if(!Object.prototype.hasOwnProperty.call(o,k)||SKIP[k])continue;var v=o[k];if(typeof v==='string'){var t=v.trim();if(M[t])o[k]=M[t]}else if(v&&typeof v==='object'&&k!=='tr'&&k!=='settings'&&k!=='pass')w(v)}}
  w(d);if(T.splashText&&M[T.splashText])T.splashText=M[T.splashText];})()}
var I18={
  es:{scenes:'Escenas',gyro:'Giroscopio',auto:'Autorrotación',full:'Pantalla completa',info:'Info',infoT:'Información del tour',plan:'Plano',sound:'Sonido',tour:'Recorrido automático',pw:'Protegido con contraseña',pwIn:'Contraseña',enter:'Entrar',pwBad:'Contraseña incorrecta',close:'Cerrar',all:'Todas',
    base:'Base',groups:'Grupos',question:'Pregunta',points:'Puntos',correct:'¡Correcto!',wrong:'Incorrecto. La respuesta correcta está marcada.',next:'Seguir',score:'Puntaje',done:'Evaluación terminada',of:'de',right:'correctas',csv:'Descargar reporte (.csv)',again:'Repetir',review:'Ver resultado',qcsv:'Pregunta,Respuesta,Correcta,Puntos',
    cmp:'Comparar con cortina',tlPlay:'Ver avance',guia:'Recorrido guiado',rep:'Informe de avance',repDate:'Fecha',repCmp:'Comparar con',repNoCmp:'—',repPrint:'Imprimir / Guardar PDF',repVs:'comparado con',repOwner:'Mandante',repBuilder:'Contratista',repPlace:'Ubicación',repMade:'Emitido',repProg:'Avance de la obra',repCams:'Cámaras',repNone:'sin toma',repLast:'última toma anterior',repFoot:'Informe generado desde el recorrido 360° · GEOMAV',gStep:'Paso {n} de {m}',gEnd:'Terminar el recorrido guiado',gPrev:'Paso anterior',gNext:'Paso siguiente',gPause:'Pausa',gPlay:'Seguir',cmpOut:'Salir de comparar',share:'Compartir',copyView:'Copiar enlace de esta vista',copyTour:'Copiar enlace del tour',copied:'Enlace copiado',more:'Más opciones…',pubOnly:'Los enlaces funcionan en el tour publicado.',model:'Modelo 3D',mViews:'Vistas del modelo',mView:'Vista',loading:'Cargando…',mErr:'No se pudo cargar el modelo 3D',sTour:'Recorrido',menu:'Menú',measure:'Medir',mDist:'Distancia',mArea:'Área',mAlto:'Altura',mCopy:'Copiar',mNote3d:'Medida sobre el modelo · 1 unidad = {e}. La precisión depende del modelo.',mHint3d:'Toca dos o más puntos del modelo.',mHint3a:'Toca 3 o más puntos para encerrar el área.',mHint3h:'Toca el punto bajo y luego el alto.',mUndo:'Deshacer',mClear:'Borrar',mPer:'Perímetro',mSegs:'tramos',mHintD:'Toca dos o más puntos en el suelo.',mHintA:'Toca 3 o más puntos en el suelo para cerrar el área.',mNote:'Medida aproximada sobre suelo plano · cámara a {h}.',mGround:'Toca un punto del suelo (bajo el horizonte).',mFar:'Ese punto está demasiado lejos para medirlo bien.',media:'Fotos y videos',photos:'Fotos',videos:'Videos',sAuto:'Girar',sFull:'Pantalla',sCmp:'Comparar'},
  en:{scenes:'Scenes',gyro:'Gyroscope',auto:'Auto-rotate',full:'Fullscreen',info:'Info',infoT:'Tour information',plan:'Floor plan',sound:'Sound',tour:'Auto tour',pw:'This tour is password protected',pwIn:'Password',enter:'Enter',pwBad:'Wrong password',close:'Close',all:'All',
    base:'Base',groups:'Groups',question:'Question',points:'Points',correct:'Correct!',wrong:'Incorrect. The right answer is highlighted.',next:'Continue',score:'Score',done:'Quiz finished',of:'of',right:'correct',csv:'Download report (.csv)',again:'Try again',review:'See result',qcsv:'Question,Answer,Correct,Points',
    cmp:'Compare with slider',tlPlay:'Play progress',guia:'Guided tour',rep:'Progress report',repDate:'Date',repCmp:'Compare with',repNoCmp:'—',repPrint:'Print / Save PDF',repVs:'compared with',repOwner:'Owner',repBuilder:'Contractor',repPlace:'Location',repMade:'Issued',repProg:'Work progress',repCams:'Cameras',repNone:'no capture',repLast:'latest earlier capture',repFoot:'Report generated from the 360° tour · GEOMAV',gStep:'Step {n} of {m}',gEnd:'End guided tour',gPrev:'Previous step',gNext:'Next step',gPause:'Pause',gPlay:'Resume',cmpOut:'Exit compare',share:'Share',copyView:'Copy link to this view',copyTour:'Copy tour link',copied:'Link copied',more:'More options…',pubOnly:'Links work in the published tour.',model:'3D model',mViews:'Model views',mView:'View',loading:'Loading…',mErr:'The 3D model could not be loaded',sTour:'Tour',menu:'Menu',measure:'Measure',mDist:'Distance',mArea:'Area',mAlto:'Height',mCopy:'Copy',mNote3d:'Measured on the model · 1 unit = {e}. Accuracy depends on the model.',mHint3d:'Tap two or more points on the model.',mHint3a:'Tap 3 or more points to enclose the area.',mHint3h:'Tap the low point, then the high one.',mUndo:'Undo',mClear:'Clear',mPer:'Perimeter',mSegs:'segments',mHintD:'Tap two or more points on the ground.',mHintA:'Tap 3 or more points on the ground to close the area.',mNote:'Approximate, flat ground · camera at {h}.',mGround:'Tap a point on the ground (below the horizon).',mFar:'That point is too far to measure well.',media:'Photos & videos',photos:'Photos',videos:'Videos',sAuto:'Rotate',sFull:'Fullscreen',sCmp:'Compare'}
};
function tr(k){return (I18[LANG]&&I18[LANG][k])||I18.es[k]||k}
function nmD(x){return (LANG==='en'&&x.nameEn)?x.nameEn:x.name}
function subD(x){return (LANG==='en'&&x.subEn)?x.subEn:(x.sub||'')}
document.documentElement.lang=LANG;
/* lectura en voz alta (voz del navegador) */
function speak(txt){
  try{if(!T.tts||!window.speechSynthesis)return;window.speechSynthesis.cancel();if(!txt)return;
    var u=new SpeechSynthesisUtterance(txt);u.lang=LANG==='en'?'en-US':'es-CL';window.speechSynthesis.speak(u)}catch(e){}
}
[['bList','scenes'],['bGyro','gyro'],['bAuto','auto'],['bFull','full']].forEach(function(p){var e=$(p[0]);if(e)e.title=tr(p[1])});

/* ---------- analíticas (Google Analytics 4), solo en el tour publicado ---------- */
var GA=null;
(function(){
  var id=T.gaId;if(!/^G-[A-Z0-9]{4,14}$/.test(id||'')||!/^https?:$/.test(location.protocol))return;
  window.dataLayer=window.dataLayer||[];GA=function(){window.dataLayer.push(arguments)};
  GA('js',new Date());GA('config',id,{anonymize_ip:true});
  var sc=document.createElement('script');sc.async=true;sc.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(sc);
})();

/* ---------- video 360: el video se dibuja en un lienzo que usa Marzipano como textura ---------- */
function vid360(s){
  var W=Math.min(4096,s.width||3840),Hh=Math.round(W/2),cv=document.createElement('canvas');cv.width=W;cv.height=Hh;
  var g=cv.getContext('2d'),asset=new Marzipano.DynamicAsset(cv);
  var po=new Image();po.onload=function(){if(!r.started){g.drawImage(po,0,0,W,Hh);asset.markDirty()}};po.src=s.file;
  var v=document.createElement('video');v.src=s.video360.file;v.muted=true;v.loop=s.video360.loop!==false;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.preload='auto';v.crossOrigin='anonymous';
  var raf=0,r={asset:asset,w:W,v:v,started:false};
  function tick(){if(v.readyState>=2){g.drawImage(v,0,0,W,Hh);asset.markDirty();r.started=true}raf=requestAnimationFrame(tick)}
  r.play=function(){var p=v.play();if(p&&p.catch)p.catch(function(){});cancelAnimationFrame(raf);tick()};
  r.pause=function(){v.pause();cancelAnimationFrame(raf)};
  return r;
}

/* ---------- escenas y hotspots ---------- */
var byId={},list=$('list'),cur=null,HIST=[];
var quiz={n:0,pts:0,ans:{}};
var cmp={on:false,o:null,v2:null,sc2:null,cache:{},x:50,L:0,R:1,ui:false,prevEp:0};
var AV={t:0}; /* reproducción de la línea de tiempo (▶ Ver avance) */
var scenes=d.scenes.map(function(s){
  var m=s.multires; // cubo multiresolución (teselas) o imagen equirectangular única
  var PL=G.esPlana(s)?G.plana(Marzipano,s.file,s.width,s.height,s.plana.hfov,s.plana):null; // foto fija (no 360)
  if(PL)m=null;
  var lim=PL?PL.limiter:G.viewLimit(Marzipano,m?m.levels[m.levels.length-1].size:s.width,s.zoom);
  var view=new Marzipano.RectilinearView(s.initialViewParameters,lim);
  if(PL)var sc=viewer.createScene({source:PL.source,geometry:PL.geometry,view:view});
  else if(s.video360&&s.video360.file&&!m){var V=vid360(s);var sc=viewer.createScene({source:new Marzipano.SingleAssetSource(V.asset),geometry:new Marzipano.EquirectGeometry([{width:1}]),view:view})}
  else var sc=viewer.createScene(m?{source:Marzipano.ImageUrlSource.fromString(m.tiles,{cubeMapPreviewUrl:m.preview}),geometry:new Marzipano.CubeGeometry(m.levels),view:view,pinFirstLevel:true}
    :{source:Marzipano.ImageUrlSource.fromString(s.file),geometry:new Marzipano.EquirectGeometry([{width:s.width}]),view:view});
  var o={data:s,scene:sc};byId[s.id]=o;if(V)o.vid=V;V=null;
  view.addEventListener('change',function(){if(cur!==o)return;if(window.__radar)window.__radar();if(window.__poly)window.__poly();if(window.__flare)window.__flare();if(cmp.on)cmpSync()});
  var fx=G.adjustEffects(s.adjust);if(fx)sc.layer().setEffects(fx);
  if(s.layer&&s.layer.file){ // capa de comparación (plano, avance anterior...)
    o.op=(s.layer.opacity==null?50:s.layer.opacity)/100;
    o.layerObj=sc.createLayer({source:Marzipano.ImageUrlSource.fromString(s.layer.file),geometry:new Marzipano.EquirectGeometry([{width:s.layer.width||4096}])});
    o.layerObj.setEffects({opacity:o.op});
  }
  if(s.epochs&&s.epochs.length){ // versiones de la toma (fechas, acabados)
    o.eps=s.epochs.map(function(e){var P2=PL&&G.plana(Marzipano,e.file,e.width||s.width,e.height||s.height,s.plana.hfov,s.plana);
      var L=sc.createLayer(P2?{source:P2.source,geometry:P2.geometry}:{source:Marzipano.ImageUrlSource.fromString(e.file),geometry:new Marzipano.EquirectGeometry([{width:e.width||4096}])});L.setEffects({opacity:0});return L});
    o.epv=o.eps.map(function(){return 0});o.epi=0;
  }
  function put(el,h,opts){if(h.grp)el.dataset.grp=h.grp;stop(el);sc.hotspotContainer().createHotspot(el,{yaw:h.yaw,pitch:h.pitch},opts||G.hsOpts(h))}
  (s.imageHotspots||[]).forEach(function(h){put(G.imageHotspot(h,h.file),h,G.imageOpts)});
  (s.linkHotspots||[]).forEach(function(h){
    var t=byId[h.target]||d.scenes.filter(function(x){return x.id===h.target})[0];
    var el=G.hotspot('link',h,t&&nmD(t.data?t.data:t));
    el.addEventListener('click',function(){via(h,o)});put(el,h);
  });
  (s.infoHotspots||[]).forEach(function(h){
    var el=G.hotspot('info',h.file?Object.assign({},h,{imgSrc:h.file}):h);
    el.addEventListener('click',function(){var op=el.classList.toggle('open');speak(op?(h.title?h.title+'. ':'')+(h.text||''):'')});put(el,h);
  });
  (s.galleryHotspots||[]).forEach(function(h){
    if(!h.files||!h.files.length)return;
    var el=G.hotspot('galeria',h,h.title||'Galería');
    el.addEventListener('click',function(){G.openGallery(h.files,h.title)});put(el,h);
  });
  (s.embedHotspots||[]).forEach(function(h){
    var el=G.hotspot('embed',h,h.title||(h.pdf?'Ver PDF':'Ver contenido'));
    el.addEventListener('click',function(){
      if(h.pdf){$('mT').textContent=h.title||'PDF';$('mOpen').href=h.pdf;$('mF').src=h.pdf;$('modal').className='open';return}
      openModal(h)});put(el,h);
  });
  (s.notaHotspots||[]).forEach(function(h){
    var el=G.hotspot('nota',h);
    el.addEventListener('click',function(){var op=el.classList.toggle('open');speak(op?(h.title?h.title+'. ':'')+(h.text||''):'')});put(el,h);
  });
  (s.videoHotspots||[]).forEach(function(h){put(G.videoHotspot(h,h.file),h,G.imageOpts)});
  (s.loteHotspots||[]).forEach(function(h){
    var el=G.hotspot('lote',h,h.title||'Lote');
    el.addEventListener('click',function(){if(LOT)LOT.open(h)});put(el,h);
  });
  (s.modelHotspots||[]).forEach(function(h){
    if(!h.file)return;
    /* el modelo principal ya tiene su botón «◀ Modelo 3D»: sin punto repetido en la foto */
    if(h.principal)return;
    var el=G.hotspot('modelo',h,h.title||tr('model'));
    el.addEventListener('click',function(){openModel(h)});put(el,h);
  });
  (s.quizHotspots||[]).forEach(function(h){
    h._k=quiz.n++;quiz.pts+=h.points||10;
    var el=G.hotspot('quiz',h,h.title||tr('question'));
    h._el=el;el.addEventListener('click',function(){openQuiz(h)});put(el,h);
  });
  if(d.cap&&d.cap.file){var ch=G.imageHotspot({size:d.cap.size||30,title:''},d.cap.file);stop(ch);ch.style.pointerEvents='none';sc.hotspotContainer().createHotspot(ch,{yaw:0,pitch:-Math.PI/2+0.001},G.imageOpts)}
  var a=document.createElement('a');a.dataset.tags=(s.tags||[]).join('|');a.textContent=nmD(s);a.onclick=function(){go(s.id);list.classList.remove('open')};list.appendChild(a);o.a=a;
  return o;
});

(function(){
  var all={};d.scenes.forEach(function(s){(s.tags||[]).forEach(function(t){all[t]=1})});
  var ts=Object.keys(all).sort(function(a,b){return a.localeCompare(b,LANG)});if(!ts.length)return;
  var bar=document.createElement('div');bar.id='tags';
  function pick(t){
    Array.prototype.forEach.call(bar.children,function(b){b.className=b.dataset.t===t?'on':''});
    scenes.forEach(function(o){o.a.style.display=(!t||(o.data.tags||[]).indexOf(t)>=0)?'':'none'});
  }
  [''].concat(ts).forEach(function(t){var b=document.createElement('button');b.type='button';b.dataset.t=t;b.textContent=t||tr('all');b.onclick=function(){pick(t)};bar.appendChild(b)});
  list.insertBefore(bar,list.firstChild);pick('');window.__tagPick=function(t){var m=ts.filter(function(x){return x.toLowerCase()===String(t).toLowerCase()})[0];pick(m||'')};
  if(scenes.length>1)$('bList').style.display='';
})();

/* ---------- transición por el modelo 3D entre dos panorámicas ----------
   Si las dos escenas están ubicadas dentro del mismo modelo, en vez de un fundido
   se muestra el modelo y la cámara viaja desde el punto de una hasta el de la otra. */
var M3T={h:null,map:{},v:null,listo:false,corriendo:false};
(function(){
  (d.scenes||[]).some(function(sc){
    return (sc.modelHotspots||[]).some(function(h){
      if(!h||!h.file||!h.panos||h.panos.length<2||!h.panoTrans)return false;
      M3T.h=h;h.panos.forEach(function(p){if(p&&p.id&&p.pos)M3T.map[p.id]={pos:m3alto(p.pos,p.nrm,h.panoAlt),rum:+p.rum||0}});
      return true;
    });
  });
})();
window.__m3t=M3T;   /* visible para pruebas automáticas */
/* ---------- modelo 3D como pantalla principal del tour ----------
   Un modelo marcado "principal" se abre al iniciar, a pantalla completa y bajo la interfaz.
   Sus puntos llevan a las panorámicas o fotos; el botón "Modelo 3D" vuelve a él sin recargarlo
   (conserva la cámara). Es la forma de trabajo del CESFAM en 3DVista. */
var M3P={h:null,listo:false};
(d.scenes||[]).some(function(sc){return (sc.modelHotspots||[]).some(function(h){if(h&&h.file&&h.principal){M3P.h=h;return true}return false})});
function m3pBtn(){
  var m=$('m3d'),vis=!!(M3P.h&&!(m&&m.classList.contains('open')));
  var b=$('m3dV');
  if(!b&&M3P.h){b=document.createElement('button');b.type='button';b.id='m3dV';b.textContent='\u25C0 '+tr('model');b.setAttribute('aria-label',tr('model'));b.onclick=function(){m3pAbrir()};document.body.appendChild(b);stop(b)}
  if(b)b.className=vis?'show':'';
  var on=!!(M3P.h&&m&&m.classList.contains('principal')&&m.classList.contains('open'));
  document.body.classList.toggle('m3p',on);
  /* en el modelo principal el título no nombra la última cámara visitada */
  var t=$('ttl');if(t&&M3P.h){if(on){if(t.dataset.esc==null&&t.textContent){t.dataset.esc=t.textContent;t.textContent=d.name+' · '+(M3P.h.title||tr('model'))}}else if(t.dataset.esc!=null){t.textContent=t.dataset.esc;delete t.dataset.esc}}
}
function m3pAbrir(){if(!M3P.h)return;if(cmp.on)cmpOff();openModel(M3P.h,true)}
window.__m3p=m3pAbrir;
/* Vistas guardadas del modelo (como el botón Vistas del CESFAM): {n, h, v, r, t, f}. "*" o null = vista inicial. */
function m3dVista(v,h,x,rotulo){
  if(!v)return;var n=function(a){return a!=null&&a!==''&&isFinite(+a)};
  try{
    if(!x||x==='*'){v.cameraTarget=h.camT||'auto';v.cameraOrbit=(n(h.orbH)||n(h.orbV)||n(h.radM))?(n(h.orbH)?+h.orbH:0)+'deg '+(n(h.orbV)?+h.orbV:75)+'deg '+(n(h.radM)?(+h.radM)+'m':'auto'):'auto auto auto';v.fieldOfView=n(h.fov)?(+h.fov)+'deg':'auto'}
    else{v.removeAttribute('min-camera-orbit');v.removeAttribute('max-camera-orbit');v.cameraTarget=x.t||'auto';v.cameraOrbit=(n(x.h)?+x.h:0)+'deg '+(n(x.v)?+x.v:75)+'deg '+(n(x.r)?(+x.r)+'m':'auto');if(n(x.f))v.fieldOfView=(+x.f)+'deg'}
  }catch(e){}
  if(GA&&x&&x!=='*')GA('event','model_view',{view:String(x.n||'').slice(0,60)});
  if(!rotulo||!x||x==='*')return;
  var w=v.parentNode,L=(h.vistas||[]),lb=w&&w.querySelector('.m3vL');
  if(w&&!lb){lb=document.createElement('div');lb.className='m3vL';w.appendChild(lb)}
  if(lb){lb.textContent=tr('mView')+': '+(x.n||'')+' ('+(L.indexOf(x)+1)+'/'+L.length+')';lb.className='m3vL on';clearTimeout(lb.__t);lb.__t=setTimeout(function(){lb.className='m3vL'},2600)}
}
/* para el recorrido guiado y las pruebas: abre el modelo principal en una vista (nombre, índice o "*") */
window.__m3dIrVista=function(q,listo){
  if(!M3P.h)return false;var h=M3P.h,L=h.vistas||[],x='*';
  if(q!=null&&q!=='*'){x=typeof q==='number'?L[q]:L.filter(function(o){return String(o.n).toLowerCase()===String(q).toLowerCase()})[0];if(!x)x='*'}
  m3pAbrir();var t0=Date.now();
  (function esperar(){var m=$('m3d');if(M3P.listo&&m&&m.__v&&m.__v.loaded){m3dVista(m.__v,h,x,x!=='*');if(listo)listo();return}if(Date.now()-t0<15000)setTimeout(esperar,150)})();
  return true;
};
window.__m3pEstado=function(){var m=$('m3d');return {h:!!M3P.h,abierto:!!(m&&m.classList.contains('open')&&m.classList.contains('principal')),listo:M3P.listo}};
function m3xyz(p){var a=String(p||'').trim().split(/\s+/).map(function(t){return parseFloat(t)||0});return [a[0]||0,a[1]||0,a[2]||0]}
/* Separa la cámara del punto marcado siguiendo la normal de la superficie:
   si se marcó el suelo, la vista queda a la altura de los ojos y no dentro del piso. */
function m3alto(pos,nrm,alt){
  var a=m3xyz(pos),n=m3xyz(nrm||'0m 1m 0m'),k=alt==null?1.6:+alt;
  var L=Math.hypot(n[0],n[1],n[2])||1;
  return (a[0]+n[0]/L*k)+'m '+(a[1]+n[1]/L*k)+'m '+(a[2]+n[2]/L*k)+'m';
}
function m3tBox(){
  var m=$('m3tw');
  if(!m){m=document.createElement('div');m.id='m3tw';
    m.style.cssText='position:fixed;inset:0;z-index:60;background:#0a2240;opacity:0;transition:opacity .25s;pointer-events:none';
    document.body.appendChild(m)}
  return m;
}
function m3tPrep(){
  if(!M3T.h||M3T.v)return;
  loadMV().then(function(){
    var v=document.createElement('model-viewer');
    /* se carga de inmediato aunque esté invisible, para que la primera transición no espere */
    v.setAttribute('loading','eager');v.setAttribute('reveal','auto');
    v.setAttribute('src',M3T.h.file);G.mvApply(v,Object.assign({},M3T.h,{spin:false,anim:false,animBar:false,animClick:false}));
    v.removeAttribute('camera-controls');v.setAttribute('interaction-prompt','none');
    v.style.cssText='width:100%;height:100%;--poster-color:transparent;background:transparent';
    v.addEventListener('load',function(){M3T.listo=true});
    M3T.v=v;m3tBox().appendChild(v);
  });
}
function m3tGo(aid,bid,luego){
  var A=M3T.map[aid],B=M3T.map[bid],v=M3T.v;
  if(!A||!B||!v||!M3T.listo||M3T.corriendo){luego();return}
  M3T.corriendo=true;
  var secs=Math.max(.4,Math.min(5,+M3T.h.panoTransSecs||1.6));
  var m=m3tBox();if(v.parentElement!==m)m.appendChild(v);m.style.pointerEvents='auto';
  /* se ubica en el punto de salida sin animación y luego viaja al de llegada */
  try{
    v.removeAttribute('min-camera-orbit');v.removeAttribute('max-camera-orbit');
    v.setAttribute('interpolation-decay','1');
    v.cameraTarget=A.pos;v.cameraOrbit=(A.rum||0)+'deg 78deg 0.9m';
  }catch(e){}
  requestAnimationFrame(function(){
    m.style.opacity='1';
    setTimeout(function(){
      try{v.setAttribute('interpolation-decay',String(Math.round(secs*130)));
        v.cameraTarget=B.pos;v.cameraOrbit=(B.rum||0)+'deg 78deg 0.9m'}catch(e){}
      setTimeout(function(){
        m.style.opacity='0';m.style.pointerEvents='none';
        M3T.corriendo=false;luego();
      },secs*1000);
    },60);
  });
}
function go(id,instant){
  /* vuelo por el modelo antes del cambio de escena */
  if(!instant&&M3T.h&&cur&&cur.data.id!==id&&M3T.map[cur.data.id]&&M3T.map[id]&&!M3T.corriendo&&byId[id]){
    var orig=cur.data.id;
    m3tGo(orig,id,function(){go(id,true)});
    if(M3T.corriendo)return;
  }
  goReal(id,instant);
}
function goReal(id,instant){if(window.__skinLate)setTimeout(window.__skinLate,60);
  var o=byId[id];if(!o)return;
  var m3=$('m3d');if(m3&&m3.classList.contains('principal')&&m3.classList.contains('open')&&!window.__m3pKeep){m3.className='';m3pBtn()}
  o.scene.view().setParameters(o.data.initialViewParameters);
  /* La transición de Marzipano lleva TODAS las capas a opacidad 1: así quedaban visibles las versiones ocultas. Se respeta la opacidad de cada una. */
  o.scene.switchTo({transitionDuration:instant?0:(T.transition==='fade'?600:900),transitionUpdate:function(v,ns){
    ns.listLayers().forEach(function(L){var k=o.eps?o.eps.indexOf(L):-1,t=k>=0?o.epv[k]:(L===o.layerObj?(o.lvis!=null?o.lvis:o.op):1);L.mergeEffects({opacity:v*t})});
    ns.hotspotContainer().domElement().style.opacity=v}});
  var prevCur=cur;cur=o;if(prevCur&&prevCur!==o&&!window.__goBack){HIST.push(prevCur.data.id);if(HIST.length>50)HIST.shift()}window.__goBack=false;
  scenes.forEach(function(x){x.a.className=x===o?'on':''});
  $('ttl').textContent=d.name+(d.scenes.length>1?' · '+nmD(o.data):'');delete $('ttl').dataset.esc;
  var ss=$('ssub');if(!ss){ss=document.createElement('div');ss.id='ssub';document.body.appendChild(ss)}ss.textContent=subD(o.data);
  if(GA&&prevCur!==o)GA('event','scene_view',{scene_id:o.data.id,scene_name:o.data.name});
  var cp=$('capa');
  if(o.layerObj){cp.className='show';$('capaT').textContent=o.data.layer.name||'Capa';$('capaR').value=Math.round(o.op*100)}
  else cp.className='';
  speak('');
  var tl=$('tl');if(!tl){tl=document.createElement('div');tl.id='tl';document.body.appendChild(tl);stop(tl)}
  tl.innerHTML='';tl.className=o.eps?'show':'';
  if(o.eps){
    var pb=document.createElement('button');pb.type='button';pb.id='tlPlay';pb.className='play';pb.textContent='▶';pb.title=tr('tlPlay');pb.setAttribute('aria-label',tr('tlPlay'));pb.onclick=function(){avance(o)};tl.appendChild(pb);
    epLabels(o).forEach(function(lb,i){var b=document.createElement('button');b.type='button';b.dataset.i=i;b.textContent=lb||('#'+(i+1));b.className=i===o.epi?'on':'';
      if(vidFecha(lb))b.classList.add('vid');b.onclick=function(){avStop();setEpoch(o,i)};tl.appendChild(b)});
    if(MEDIA&&MEDIA.VD.length){var vb=document.createElement('button');vb.type='button';vb.id='tlVid';vb.className='vidB';var pp=$('tlPlay');tl.insertBefore(vb,pp?pp.nextSibling:tl.firstChild);tlVid(o)}}   /* junto a ▶: siempre a la vista aunque haya muchas fechas */
  $('pano').style.filter=G.fxFilter(o.data.adjust);
  scenes.forEach(function(x){if(x.vid&&x!==o)x.vid.pause()});
  if(o.vid)o.vid.play();if(window.__vidUI)window.__vidUI(o);
  if(window.__onGo)window.__onGo(o);
}
function setEpoch(o,i){
  o.epi=i;G.ultVer=G.claveVersion(epLabels(o)[i]);tlVid(o);
  Array.prototype.forEach.call($('tl').querySelectorAll('[data-i]'),function(b){b.className=+b.dataset.i===i?'on':'';if(+b.dataset.i===i&&b.scrollIntoView)b.scrollIntoView({block:'nearest',inline:'nearest'})});
  var from=o.epv.slice(),to=o.eps.map(function(_,k){return k===i-1?1:0}),t0=performance.now();
  (function f(t){var p=Math.min(1,(t-t0)/450);o.eps.forEach(function(L,k){o.epv[k]=from[k]+(to[k]-from[k])*p;L.setEffects({opacity:o.epv[k]})});if(p<1)requestAnimationFrame(f)})(t0);
}
/* video del vuelo de la misma fecha (como «▶ Video» de las Fotos aéreas del CESFAM): un video cuyo título
   lleva la fecha, p. ej. «Vuelo 19 · 13-08-2024». */
function vidFecha(lb){if(!MEDIA||!MEDIA.VD.length)return null;var f=G.fechaDe(String(lb||''));if(!f)return null;
  for(var i=0;i<MEDIA.VD.length;i++)if(G.fechaDe(MEDIA.VD[i].title||'')===f)return MEDIA.VD[i];return null}
function tlVid(o){var b=$('tlVid');if(!b||!o||!o.eps)return;var v=vidFecha(epLabels(o)[o.epi]);
  if(!v){b.style.display='none';return}b.style.display='';b.textContent='▶ '+String(v.title||'').split('·')[0].trim();b.title=v.title||'';
  b.onclick=function(){avStop();if(GA)GA('event','flight_video',{title:v.title||''});openModal({url:v.url,title:v.title})}}
function epLabels(o){return [(o.data.epochBase||tr('base'))].concat((o.data.epochs||[]).map(function(e){return e.label||''}))}
/* ▶ Ver avance: recorre las fechas de la toma, una cada 2,2 s, y se detiene en la última. */
function avStop(){if(AV.t){clearInterval(AV.t);AV.t=0}var p=$('tlPlay');if(p){p.textContent='▶';p.classList.remove('on')}var q=$('cmpP');if(q){q.textContent='▶ '+tr('tlPlay');q.classList.remove('on')}}
function avance(o){
  if(AV.t){avStop();return}if(!o||!o.eps)return;var n=o.eps.length;
  if(o.epi>=n)setEpoch(o,0);var p=$('tlPlay');if(p){p.textContent='❚❚';p.classList.add('on')}
  if(GA)GA('event','progress_play',{scene_id:o.data.id});
  AV.t=setInterval(function(){if(cur!==o||cmp.on){avStop();return}setEpoch(o,o.epi+1);if(o.epi>=n)avStop()},2200);
}
$('capaR').addEventListener('input',function(e){if(cur&&cur.layerObj){cur.op=e.target.value/100;cur.layerObj.setEffects({opacity:cur.op})}});
stop($('capa'));
/* Transición al usar un enlace: gira y acerca hacia la flecha y luego cambia de escena. */
function via(h,o){
  if(T.transition==='fade'){go(h.target);return}
  var p=o.scene.view().parameters();
  o.scene.lookTo({yaw:h.yaw,pitch:h.pitch,fov:Math.max(0.5,p.fov*0.5)},{transitionDuration:550},function(){go(h.target)});
}

/* ---------- contenido incrustado ---------- */
function openModal(h){
  var r=G.normEmbed(h.url);if(!r.src)return;
  $('mT').textContent=h.title||'Contenido';
  $('mOpen').href=r.src;
  $('mF').src=r.src;
  $('modal').className='open';
}
function closeModal(){$('modal').className='';$('mF').src='about:blank'}
$('mX').onclick=closeModal;
$('modal').addEventListener('click',function(e){if(e.target===$('modal'))closeModal()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeModal()});

/* ---------- autorrotación ---------- */
var auto=Marzipano.autorotate({yawSpeed:T.rotSpeed==='lenta'?0.015:T.rotSpeed==='rapida'?0.06:0.03,targetPitch:0,targetFov:Math.PI/2}),on=!!T.autorotate,bA=$('bAuto');
function setAuto(v){on=v;bA.className=v?'on':'';if(v){viewer.setIdleMovement(3000,auto);viewer.startMovement(auto)}else{viewer.stopMovement();viewer.setIdleMovement(Infinity)}}
bA.onclick=function(){setAuto(!on)};

/* ---------- giroscopio (celular) ---------- */
var bG=$('bGyro'),gm=null,gOn=false;
var canGyro=T.gyro!==false&&!!window.DeviceOrientationEvent&&(('ontouchstart' in window)||navigator.maxTouchPoints>0);
if(!canGyro)bG.style.display='none';
else{
  gm=new DeviceOrientationControlMethod();
  viewer.controls().registerMethod('deviceOrientation',gm,false);
  var gyroOn=function(){
    if(!cur)return;
    gm.getPitch(function(err,pitch){if(!err)cur.scene.view().setPitch(pitch)});
    viewer.controls().enableMethod('deviceOrientation');
    gOn=true;bG.className='on';
    if(on)setAuto(false);
    vrPanel(true);
  };
  var gyroOff=function(){viewer.controls().disableMethod('deviceOrientation');gOn=false;bG.className='';vrPanel(false)};
  bG.onclick=function(){
    if(gOn){gyroOff();return}
    var DOE=window.DeviceOrientationEvent;
    if(typeof DOE.requestPermission==='function'){DOE.requestPermission().then(function(r){if(r==='granted')gyroOn()}).catch(function(){})}
    else gyroOn();
  };
}

/* ---------- panel grande para usar el tour con el celular en el soporte (giroscopio / VR) ----------
   Botones gigantes para cambiar de escena y salir sin tener que apuntar a la barra pequeña. */
function vrPanel(ver){
  var b=$('vrbar');
  if(!ver){if(b)b.className='';document.body.classList.remove('vrmode');return}
  if(T.vrPanel===false)return;
  document.body.classList.add('vrmode');
  if(!b){
    if(!$('vrCss')){var st=document.createElement('style');st.id='vrCss';
      st.textContent='#vrbar{position:fixed;left:0;right:0;bottom:0;z-index:40;display:none;gap:10px;padding:14px;justify-content:center;background:linear-gradient(transparent,#000a 40%)}'+
      '#vrbar.on{display:flex}#vrbar button{flex:1;max-width:160px;min-height:68px;font-size:26px;border:0;border-radius:16px;background:#0a2240cc;color:#fff;cursor:pointer;backdrop-filter:blur(4px)}'+
      '#vrbar button:active{background:#D49A6Acc}body.vrmode #bar0{opacity:.35}body.vrmode #vc,body.vrmode #tl,body.vrmode #ssub{display:none}@media(min-width:900px){#vrbar button{min-height:56px}}';
      document.head.appendChild(st)}
    b=document.createElement('div');b.id='vrbar';
    var mk=function(t,lab,fn){var x=document.createElement('button');x.type='button';x.textContent=t;x.setAttribute('aria-label',lab);x.onclick=fn;b.appendChild(x);return x};
    mk('◀',tr('prev')||'Escena anterior',function(){ACT({act:'lista',val:'ant'})});
    mk('▶',tr('next')||'Escena siguiente',function(){ACT({act:'lista',val:'sig'})});
    if($('bPlan'))mk('▦','Plano',function(){$('bPlan').click()});
    mk('✕','Salir del giroscopio',function(){var g=$('bGyro');if(g)g.click()});
    document.body.appendChild(b);stop(b);
  }
  b.className='on';
}

/* ---------- doble toque / doble clic: acercar y alejar ---------- */
var last=0,lx=0,ly=0,dx=0,dy=0;
$('pano').addEventListener('pointerdown',function(e){dx=e.clientX;dy=e.clientY});
$('pano').addEventListener('pointerup',function(e){
  if(!cur||e.target.closest('.hs'))return;
  if(Math.hypot(e.clientX-dx,e.clientY-dy)>8)return; // fue un arrastre
  var now=Date.now();
  if(now-last<320&&Math.hypot(e.clientX-lx,e.clientY-ly)<30){
    last=0;
    var p=cur.scene.view().parameters(),base=cur.data.initialViewParameters.fov;
    cur.scene.lookTo({fov:p.fov>base*0.75?Math.max(0.45,base*0.45):base},{transitionDuration:350});
  }else{last=now;lx=e.clientX;ly=e.clientY}
});

/* ---------- Click & Go: clic en el suelo avanza a la escena enlazada en esa dirección ---------- */
(function(){
  if(!T.clickGo)return;var pa=$('pano'),x0=0,y0=0;
  function cand(e){
    if(!cur)return null;var r=pa.getBoundingClientRect(),c=cur.scene.view().screenToCoordinates({x:e.clientX-r.left,y:e.clientY-r.top});
    if(!c||c.pitch==null||c.pitch>-0.12)return null;
    var best=null,bd=0.6;(cur.data.linkHotspots||[]).forEach(function(h){var a=Math.abs(Math.atan2(Math.sin(h.yaw-c.yaw),Math.cos(h.yaw-c.yaw)));if(a<bd){bd=a;best=h}});return best;
  }
  pa.addEventListener('pointerdown',function(e){x0=e.clientX;y0=e.clientY});
  pa.addEventListener('pointerup',function(e){if(e.target.closest('.hs')||Math.hypot(e.clientX-x0,e.clientY-y0)>8)return;var h=cand(e);if(h)via(h,cur)});
  pa.addEventListener('pointermove',function(e){if(e.buttons)return;pa.style.cursor=cand(e)?'pointer':''});
})();

/* ---------- barra y controles ---------- */
/* ---------- ficha de información del tour ---------- */
(function(){
  var I=d.info;if(!I)return;
  var mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(I.email||'')?I.email:'',tel=/^[+0-9 ()\-]{6,}$/.test(I.phone||'')?I.phone:'';
  var web=G.https(I.web),pdf=G.https(I.pdf),bu=G.https(I.btnUrl),vid=I.video?G.normEmbed(I.video):{};
  if(!(I.title||I.sub||I.desc||mail||tel||web||pdf||bu||vid.src))return;
  var m=document.createElement('div');m.id='info';
  var box=document.createElement('div');box.id='ibox';m.appendChild(box);
  function el(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
  var x=el('button',null,'✕');x.id='iX';x.setAttribute('aria-label',tr('close'));box.appendChild(x);
  if(I.title)box.appendChild(el('h2',null,I.title));
  if(I.sub)box.appendChild(el('div','isub',I.sub));
  if(I.desc)box.appendChild(el('p',null,I.desc));
  var vw=null;if(vid.src){vw=el('div','ivid');box.appendChild(vw)}
  var acts=el('div','iacts');
  function link(txt,href,cls,ext){var a=el('a',cls,txt);a.href=href;if(ext){a.target='_blank';a.rel='noopener'}acts.appendChild(a)}
  if(tel)link('📞 '+tel,'tel:'+tel.replace(/[^+0-9]/g,''));
  if(mail)link('✉ '+mail,'mailto:'+mail);
  if(web)link('🌐 Sitio web',web,null,true);
  if(pdf)link('📄 '+(I.pdfLabel||'PDF'),pdf,null,true);
  if(bu)link(I.btnText||'Más información',bu,'cta',true);
  if(acts.childNodes.length)box.appendChild(acts);
  document.body.appendChild(m);
  var b=el('button',null,'ⓘ '+(I.btnLabel||tr('info')));b.id='bInfo';b.title=tr('infoT');
  bar0.insertBefore(b,$('bList'));
  function open(v){m.className=v?'open':'';if(vw){vw.innerHTML='';if(v){var f=document.createElement('iframe');f.src=vid.src;f.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';f.setAttribute('allowfullscreen','');f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-presentation');f.title='Video';vw.appendChild(f)}}}
  b.onclick=function(){open(true)};x.onclick=function(){open(false)};m.addEventListener('click',function(e){if(e.target===m)open(false)});
  stop(m);
})();
$('bList').onclick=function(){list.classList.toggle('open')};
$('bFull').onclick=function(){var e=document.documentElement;if(document.fullscreenElement)document.exitFullscreen();else if(e.requestFullscreen)e.requestFullscreen()};
if(scenes.length<2||T.sceneList===false)$('bList').style.display='none';
if(T.fullscreen===false)$('bFull').style.display='none';
if(T.viewControls===false||(T.ctrlMobile==='hide'&&(('ontouchstart' in window)||navigator.maxTouchPoints>0)))$('vc').style.display='none';
else{
  var cm=viewer.controls(),pr=function(id,ax,v){cm.registerMethod(id,new Marzipano.ElementPressControlMethod($(id),ax,v,3),true)};
  pr('vUp','y',-0.7);pr('vDown','y',0.7);pr('vLeft','x',-0.7);pr('vRight','x',0.7);pr('vIn','zoom',-0.7);pr('vOut','zoom',0.7);
}
/* Con el modelo 3D principal en pantalla, los mismos botones ▲▼◀▶ + − mueven la cámara del modelo
   (como la grilla de navegación del CESFAM). Mantener pulsado repite. */
(function(){
  var vc=$('vc');if(!vc)return;var AX={vUp:[0,-1,1],vDown:[0,1,1],vLeft:[-1,0,1],vRight:[1,0,1],vIn:[0,0,0.96],vOut:[0,0,1.04]},t=0;
  function mv(){var m=$('m3d');return document.body.classList.contains('m3p')&&m&&m.__v}
  function paso(a){var v=mv();if(!v||!v.getCameraOrbit)return;var o=v.getCameraOrbit(),k=Math.PI/90;
    try{v.removeAttribute('min-camera-orbit');v.removeAttribute('max-camera-orbit')}catch(e){}
    v.cameraOrbit=(o.theta+a[0]*k)+'rad '+Math.max(0.02,Math.min(Math.PI-0.02,o.phi+a[1]*k))+'rad '+(o.radius*a[2])+'m'}
  function fin(){clearInterval(t);t=0}
  ['pointerdown','mousedown','touchstart'].forEach(function(ev){vc.addEventListener(ev,function(e){
    var b=e.target&&e.target.closest&&e.target.closest('button');if(!b||!AX[b.id]||!mv())return;
    e.stopPropagation();if(ev==='touchstart')e.preventDefault();if(ev!=='pointerdown')return;
    fin();var a=AX[b.id];paso(a);t=setInterval(function(){paso(a)},40)},true)});
  ['pointerup','pointercancel','pointerleave','mouseup','touchend'].forEach(function(ev){vc.addEventListener(ev,fin,true)});
  window.addEventListener('blur',fin);
  window.__m3dNav=function(id,n){var a=AX[id];if(!a||!mv())return false;for(var i=0;i<(n||1);i++)paso(a);return true};
})();
/* ---------- plano / mapa con radar ---------- */
(function(){
  var P=d.plan;if(!P||!P.file||!(P.pins||[]).length)return;
  var box=document.createElement('div');box.id='plan';
  var pb=document.createElement('div');pb.id='pbox';
  var im=document.createElement('img');im.src=P.file;im.alt='Plano';im.draggable=false;pb.appendChild(im);
  var rd=document.createElement('div');rd.id='radar';pb.appendChild(rd);
  var pins={};
  P.pins.forEach(function(p){
    if(!byId[p.scene])return;
    var b=document.createElement('button');b.className='pin';b.style.left=p.x+'%';b.style.top=p.y+'%';b.title=byId[p.scene].data.name;b.setAttribute('aria-label',byId[p.scene].data.name);
    b.onclick=function(){go(p.scene)};pb.appendChild(b);pins[p.scene]=p;p.el=b;
  });
  box.appendChild(pb);var nm=document.createElement('div');nm.className='pn';pb.appendChild(nm);
  document.body.appendChild(box);stop(box);
  var bp=document.createElement('button');bp.id='bPlan';bp.title=tr('plan');bp.textContent='🗺';
  bar0.insertBefore(bp,$('bGyro'));
  bp.onclick=function(){box.classList.toggle('open');bp.className=box.classList.contains('open')?'on':''};
  if(P.open)bp.onclick();
  var acc=getComputedStyle(document.documentElement).getPropertyValue('--v-acc')||'#D49A6A';
  window.__radar=function(){
    if(!cur)return;var p=pins[cur.data.id];
    P.pins.forEach(function(q){if(q.el)q.el.classList.toggle('on',q===p)});
    if(!p||P.radar===false){rd.style.display='none';nm.textContent=p?'':'';return}
    nm.textContent=cur.data.name;
    var v=cur.scene.view(),deg=((v.yaw()-(p.north||0))*180/Math.PI),fov=v.fov()*180/Math.PI;
    rd.style.display='block';rd.style.left=p.x+'%';rd.style.top=p.y+'%';
    var rc=/^#[0-9a-f]{3,8}$/i.test(P.rc||'')?P.rc:acc.trim(),rs=Math.max(40,Math.min(240,+P.rs||90));
    rd.style.width=rd.style.height=rs+'px';rd.style.margin=(-rs/2)+'px 0 0 '+(-rs/2)+'px';rd.style.opacity=P.ro==null?1:Math.max(.1,Math.min(1,+P.ro));
    rd.style.background='conic-gradient(from '+(deg-fov/2)+'deg at 50% 50%,'+rc+' 0deg,'+rc+' '+fov+'deg,transparent '+fov+'deg)';
  };
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);window.__radar()};
})();

/* ---------- audio: música de fondo y narración por escena ---------- */
var snd={on:true,music:null,narr:null,gesture:false,mvol:0.5};
(function(){
  var hasN=d.scenes.some(function(s){return s.audio&&s.audio.file});
  if(!(d.music&&d.music.file)&&!hasN)return;
  var bS=document.createElement('button');bS.id='bSnd';bS.title=tr('sound');bS.textContent='🔊';bar0.insertBefore(bS,$('bFull'));
  if(d.music&&d.music.file){snd.music=new Audio(d.music.file);snd.music.loop=d.music.loop!==false;snd.mvol=(d.music.volume==null?40:d.music.volume)/100;snd.music.volume=snd.mvol}
  function duck(){if(snd.music)snd.music.volume=snd.narr&&!snd.narr.ended&&!snd.narr.paused?snd.mvol*0.35:snd.mvol}
  snd.sync=function(){bS.textContent=snd.on?'🔊':'🔇';bS.className=snd.on?'on':''};
  snd.startMusic=function(){if(snd.music&&snd.on)snd.music.play().catch(function(){})};
  snd.narrate=function(o){
    if(snd.narr){snd.narr.pause();snd.narr=null}
    duck();
    if(!snd.on||!o.data.audio||!o.data.audio.file)return null;
    var a=new Audio(o.data.audio.file);snd.narr=a;a.onplay=a.onpause=a.onended=duck;
    var pr=a.play();if(pr&&pr.catch)pr.catch(function(){snd.narr=null;duck()});
    return a;
  };
  bS.onclick=function(){snd.on=!snd.on;snd.sync();
    if(snd.on){snd.startMusic();if(cur)snd.narrate(cur)}
    else{if(snd.music)snd.music.pause();if(snd.narr){snd.narr.pause();snd.narr=null}}};
  snd.sync();
  var first=function(){if(snd.gesture)return;snd.gesture=true;snd.startMusic();if(cur&&!snd.narr)snd.narrate(cur)};
  ['pointerdown','keydown','touchend'].forEach(function(ev){document.addEventListener(ev,first,{once:false,passive:true})});
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);if(snd.gesture)snd.narrate(o)};
})();

/* ---------- recorrido automático ---------- */
var pilot={on:false,t:null};
(function(){
  if(T.pilot===false||scenes.length<2)return;
  var bP=document.createElement('button');bP.id='bPilot';bP.title=tr('tour');bP.textContent='▶';bar0.insertBefore(bP,$('bGyro')&&$('bPlan')?$('bPlan'):$('bGyro'));
  function seq(){return scenes.filter(function(o){return !o.data.skip})}
  function wait(){
    clearTimeout(pilot.t);if(!pilot.on||!cur)return;
    var a=snd.narr,next=function(){pilotNext()};
    if(a&&!a.ended){a.addEventListener('ended',function f(){a.removeEventListener('ended',f);if(pilot.on&&snd.narr===a)pilot.t=setTimeout(next,900)})}
    else pilot.t=setTimeout(next,Math.max(2,cur.data.secs||T.pilotSecs||8)*1000);
  }
  function pilotNext(){
    if(!pilot.on)return;var q=seq(),i=q.indexOf(cur),n=q[i+1];
    if(!n){if(T.pilotLoop===false){setPilot(false);return}n=q[0]}
    if(!n){setPilot(false);return}
    go(n.data.id);
  }
  window.pilotNext=pilotNext;
  function wpsRun(o){
    if(!pilot.on||cur!==o)return;var w=o.data.wps;if(!w||!w.length)return;
    viewer.stopMovement();viewer.setIdleMovement(Infinity);
    var leg=Math.max(1500,((o.data.secs||T.pilotSecs||8)*1000)/w.length),i=0;
    (function step(){if(!pilot.on||cur!==o)return;var p=w[i++];if(!p)return;o.scene.lookTo({yaw:p.yaw,pitch:p.pitch,fov:p.fov},{transitionDuration:leg},step)})();
  }
  function setPilot(v){
    pilot.on=v;bP.textContent=v?'❚❚':'▶';bP.className=v?'on':'';clearTimeout(pilot.t);
    if(v){if(on)setAuto(false);setAuto(true);if(cur&&cur.data.skip){var q=seq();if(q[0])go(q[0].data.id)}if(window.__first)window.__first();wait();if(cur)wpsRun(cur)}
  }
  window.setPilot=setPilot;
  bP.onclick=function(){setPilot(!pilot.on)};
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);if(pilot.on){setTimeout(wait,50);var w=o.data.wps;if(w&&w.length)setTimeout(function(){wpsRun(o)},120);else setAuto(true)}};
  $('pano').addEventListener('pointerdown',function(e){if(pilot.on&&!e.target.closest('.hs'))setPilot(false)});
})();

/* ---------- grupos de hotspots (mostrar u ocultar) y botones del tour ---------- */
(function(){
  var gs={},keys=['linkHotspots','infoHotspots','embedHotspots','imageHotspots','galleryHotspots','quizHotspots','notaHotspots','videoHotspots','modelHotspots','loteHotspots','polyHotspots'];
  d.scenes.forEach(function(s){keys.forEach(function(k){(s[k]||[]).forEach(function(h){if(h.grp)gs[h.grp]=1})})});
  var names=Object.keys(gs).sort(function(a,b){return a.localeCompare(b,LANG)});
  if(names.length){
    var box=document.createElement('div');box.id='grp';box.title=tr('groups');var hid={};
    var btn={};
    var apply=function(){window.__grpHid=hid;Array.prototype.forEach.call(document.querySelectorAll('.hs[data-grp]'),function(e){e.classList.toggle('ghid',!!hid[e.dataset.grp])});if(window.__poly)window.__poly()};
    names.forEach(function(n){var b=document.createElement('button');b.type='button';b.className='on';b.textContent=n;btn[n]=b;
      b.onclick=function(){hid[n]=!hid[n];b.className=hid[n]?'':'on';apply()};box.appendChild(b)});
    // usado por los enlaces directos: f(nombre) devuelve true si el grupo debe ocultarse
    window.__grpSet=function(f){names.forEach(function(n){hid[n]=!!f(n);btn[n].className=hid[n]?'':'on'});apply()};
    document.body.appendChild(box);stop(box);
  }
  (d.buttons||[]).slice(0,3).forEach(function(b){
    var href=G.https(b.href);if(!href||!b.label)return;
    var a=document.createElement('a');a.className='cbtn';a.href=href;a.target='_blank';a.rel='noopener';a.textContent=String(b.label).slice(0,20);
    bar0.insertBefore(a,$('bFull'));
  });
})();

/* ---------- pantalla de carga con marca ---------- */
(function(){
  if(!T.splash)return;
  var sp=document.createElement('div');sp.id='splash';if(/^#[0-9a-f]{6}$/i.test(T.splashBg||''))sp.style.background=T.splashBg;
  if(B.logo&&B.logo.file){var im=document.createElement('img');im.src=B.logo.file;im.alt='';sp.appendChild(im)}
  var h2=document.createElement('h2');h2.textContent=d.name||'';sp.appendChild(h2);
  if(T.splashText){var p=document.createElement('p');p.textContent=T.splashText;sp.appendChild(p)}
  var ind=document.createElement('i'),bar=null,pc=null;sp.appendChild(ind);document.body.appendChild(sp);
  var t0=Date.now(),minMs=(+T.splashMin||0)*1000,loaded=T.splashBar===false,ready=false,done=false;
  function hide(force){if(done)return;if(!force&&!(ready&&loaded))return;var wt=minMs-(Date.now()-t0);if(!force&&wt>0){setTimeout(function(){hide()},wt);return}done=true;sp.className='out';setTimeout(function(){sp.remove()},700)}
  sp.addEventListener('click',function(){hide(true)});
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);setTimeout(function(){ready=true;hide()},1300)};
  setTimeout(function(){hide(true)},Math.max(12000,minMs+1000));
  if(T.splashBar!==false&&d.scenes[0]){
    var f=d.scenes[0].multires?d.scenes[0].multires.preview:d.scenes[0].file;
    try{var x=new XMLHttpRequest();x.open('GET',f);x.responseType='blob';
      x.onprogress=function(e){if(!e.lengthComputable)return;if(!bar){bar=document.createElement('span');bar.className='sbar';bar.appendChild(document.createElement('b'));pc=document.createElement('span');pc.className='spc';ind.replaceWith(bar);sp.appendChild(pc)}var q=Math.round(e.loaded/e.total*100);bar.firstChild.style.width=q+'%';pc.textContent=q+'%'};
      x.onloadend=function(){if(bar){bar.firstChild.style.width='100%';pc.textContent='100%'}loaded=true;hide()};
      x.send()}catch(e){loaded=true}
  }
})();

/* ---------- preguntas de seguridad con puntaje ---------- */
var qbtn=null,qz=null;
function allQuiz(){var r=[];d.scenes.forEach(function(s){(s.quizHotspots||[]).forEach(function(h){r.push(h)})});return r}
function qScore(){var s=0,ok=0,n=0;allQuiz().forEach(function(h){var a=quiz.ans[h._k];if(a){n++;if(a.right){ok++;s+=h.points||10}}});return {s:s,ok:ok,n:n}}
function qSync(){
  if(!qbtn)return;var r=qScore();qbtn.textContent='★ '+r.s+'/'+quiz.pts;
  allQuiz().forEach(function(h){if(h._el)h._el.classList.toggle('done',!!quiz.ans[h._k])});
}
function qClose(){if(qz)qz.className=''}
function qShell(){
  if(qz)return $('qbox');
  qz=document.createElement('div');qz.id='qz';qz.innerHTML='<div id="qbox"></div>';document.body.appendChild(qz);stop(qz);
  qz.addEventListener('click',function(e){if(e.target===qz)qClose()});return $('qbox');
}
function qBtn(box,txt,cls,fn){var b=document.createElement('button');b.type='button';b.textContent=txt;if(cls)b.className=cls;b.onclick=fn;box.appendChild(b);return b}
function openQuiz(h){
  var box=qShell(),a=quiz.ans[h._k];box.innerHTML='';
  var t=document.createElement('h3');t.textContent=h.title;box.appendChild(t);
  var opts=document.createElement('div');box.appendChild(opts);
  var fb=document.createElement('div');fb.className='qf';
  (h.opts||[]).forEach(function(o,i){
    var b=document.createElement('button');b.type='button';b.className='qo';b.textContent=o;
    if(a){b.disabled=true;if(i===h.ok)b.className+=' ok';else if(i===a.pick)b.className+=' bad'}
    b.onclick=function(){
      if(quiz.ans[h._k])return;var right=i===h.ok;quiz.ans[h._k]={pick:i,right:right};qSync();
      if(GA)GA('event','quiz_answer',{question:h.title.slice(0,80),correct:right});
      openQuiz(h);
    };
    opts.appendChild(b);
  });
  if(a){fb.textContent=(a.right?tr('correct'):tr('wrong'))+(h.expl?'\n'+h.expl:'');box.appendChild(fb)}
  var act=document.createElement('div');act.className='qa';box.appendChild(act);
  if(a&&qScore().n===allQuiz().length)qBtn(act,tr('review'),'cta',qResult);
  qBtn(act,tr('close'),a?'':'',qClose);
  qz.className='open';
}
function qResult(){
  var box=qShell(),r=qScore();box.innerHTML='';
  var t=document.createElement('h3');t.textContent=tr('done');box.appendChild(t);
  var p=document.createElement('div');p.className='qf';p.textContent=tr('score')+': '+r.s+' '+tr('of')+' '+quiz.pts+' · '+r.ok+' '+tr('of')+' '+r.n+' '+tr('right');box.appendChild(p);
  var act=document.createElement('div');act.className='qa';box.appendChild(act);
  qBtn(act,tr('csv'),'cta',function(){
    function q(x){return '"'+String(x).replace(/"/g,'""')+'"'}
    var rows=[tr('qcsv')];
    allQuiz().forEach(function(h){var a=quiz.ans[h._k];rows.push([q(h.title),q(a?h.opts[a.pick]:''),a&&a.right?'1':'0',a&&a.right?(h.points||10):0].join(','))});
    rows.push(['"Total"','""','"'+r.ok+'"',r.s].join(','));
    var bl=new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),u=URL.createObjectURL(bl),l=document.createElement('a');l.href=u;l.download='reporte-evaluacion.csv';document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);
  });
  qBtn(act,tr('again'),'',function(){quiz.ans={};qSync();qClose()});
  qBtn(act,tr('close'),'',qClose);
  if(GA)GA('event','quiz_complete',{score:r.s,max:quiz.pts});
  qz.className='open';
}
if(quiz.n){
  qbtn=document.createElement('button');qbtn.id='bQuiz';qbtn.title=tr('points');
  bar0.insertBefore(qbtn,$('bFull'));qbtn.onclick=function(){if(qScore().n===quiz.n&&quiz.n)qResult()};qSync();
}
document.addEventListener('keydown',function(e){if(e.key==='Escape')qClose()});

/* ---------- cortina comparadora: dos fechas lado a lado ---------- */
function cmpOpts(o){
  var s=o.data,a=[{label:s.epochBase||tr('base'),base:true}];
  (s.epochs||[]).forEach(function(e,i){a.push({label:e.label||('#'+(i+2)),file:e.file,width:e.width,height:e.height,ei:i+1})});
  if(s.layer&&s.layer.file)a.push({label:s.layer.name||'Capa',file:s.layer.file,width:s.layer.width,layer:true});
  return a;
}
function cmpLeft(o,opt){ // lado izquierdo = visor principal (base, versión o capa)
  if(o.eps){var ei=opt.ei||0;o.epi=ei;o.eps.forEach(function(L,k){o.epv[k]=k===ei-1?1:0;L.setEffects({opacity:o.epv[k]})})}
  if(o.layerObj){o.lvis=opt.layer?1:0;o.layerObj.setEffects({opacity:o.lvis})}
}
function cmpRight(o,opt){ // lado derecho = segundo visor, recortado por la cortina
  var s=o.data,key=s.id+'|'+(opt.base?'base':opt.file),sc=cmp.cache[key];
  if(!sc){
    var m=opt.base&&s.multires,w=opt.base?s.width:(opt.width||4096);
    var PL=G.esPlana(s)&&!opt.layer?G.plana(Marzipano,opt.base?s.file:opt.file,opt.base?s.width:(opt.width||s.width),opt.base?s.height:(opt.height||s.height),s.plana.hfov,s.plana):null;
    var lim=PL?PL.limiter:Marzipano.RectilinearView.limit.traditional(m?m.levels[m.levels.length-1].size:w,100*Math.PI/180);
    var view=new Marzipano.RectilinearView(o.scene.view().parameters(),lim);
    sc=PL?cmp.v2.createScene({source:PL.source,geometry:PL.geometry,view:view}):cmp.v2.createScene(m?{source:Marzipano.ImageUrlSource.fromString(m.tiles,{cubeMapPreviewUrl:m.preview}),geometry:new Marzipano.CubeGeometry(m.levels),view:view,pinFirstLevel:true}
      :{source:Marzipano.ImageUrlSource.fromString(opt.base?s.file:opt.file),geometry:new Marzipano.EquirectGeometry([{width:w}]),view:view});
    if(opt.base){var fx=G.adjustEffects(s.adjust);if(fx)sc.layer().setEffects(fx)}
    cmp.cache[key]=sc;
  }
  cmp.sc2=sc;cmpSync();sc.switchTo({transitionDuration:0});
}
function cmpSync(){if(!cmp.on||!cmp.sc2||!cur)return;var p=cur.scene.view().parameters();cmp.sc2.view().setParameters({yaw:p.yaw,pitch:p.pitch,fov:p.fov})}
function cmpPos(x){cmp.x=Math.max(2,Math.min(98,x));$('pano2').style.clipPath='inset(0 0 0 '+cmp.x+'%)';var r=$('pano').getBoundingClientRect(),h=$('cmpH');h.style.left=(r.left+r.width*cmp.x/100)+'px';h.style.top=r.top+'px';h.style.bottom='auto';h.style.height=r.height+'px';h.setAttribute('aria-valuenow',Math.round(cmp.x))}
function cmpLists(){
  var a=cmpOpts(cmp.o);
  [['cmpL','L'],['cmpR','R']].forEach(function(p){
    var box=$(p[0]);box.innerHTML='';
    a.forEach(function(opt,i){var b=document.createElement('button');b.type='button';b.textContent=opt.label;b.className=i===cmp[p[1]]?'on':'';
      b.onclick=function(){cmp[p[1]]=i;cmpApply()};box.appendChild(b);if(i===cmp[p[1]])setTimeout(function(){b.scrollIntoView({block:'nearest'})},0)});
  });
}
function cmpApply(){var a=cmpOpts(cmp.o);cmpLeft(cmp.o,a[cmp.L]);cmpRight(cmp.o,a[cmp.R]);cmpLists();if(GA)GA('event','compare',{scene_id:cmp.o.data.id,left:a[cmp.L].label,right:a[cmp.R].label})}
function cmpUI(){
  if(cmp.ui)return;cmp.ui=true;
  var p2=document.createElement('div');p2.id='pano2';$('pano').parentNode.insertBefore(p2,$('pano').nextSibling);
  var h=document.createElement('div');h.id='cmpH';h.tabIndex=0;h.setAttribute('role','slider');h.setAttribute('aria-label',tr('cmp'));h.setAttribute('aria-valuemin','0');h.setAttribute('aria-valuemax','100');h.innerHTML='<i>&#9664;&#9654;</i>';
  var L=document.createElement('div');L.id='cmpL';L.className='cmpS';
  var R=document.createElement('div');R.id='cmpR';R.className='cmpS';
  var X=document.createElement('button');X.id='cmpX';X.type='button';X.textContent='✕ '+tr('cmpOut');X.onclick=cmpOff;
  var P=document.createElement('button');P.id='cmpP';P.type='button';P.textContent='▶ '+tr('tlPlay');P.onclick=cmpPlay;
  [h,L,R,X,P].forEach(function(e){document.body.appendChild(e);stop(e)});
  var drag=false;
  h.addEventListener('pointerdown',function(e){drag=true;try{h.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
  h.addEventListener('pointermove',function(e){if(!drag)return;var r=$('pano').getBoundingClientRect();cmpPos((e.clientX-r.left)/r.width*100)});
  ['pointerup','pointercancel'].forEach(function(ev){h.addEventListener(ev,function(){drag=false})});
  h.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'){cmpPos(cmp.x-4);e.preventDefault()}else if(e.key==='ArrowRight'){cmpPos(cmp.x+4);e.preventDefault()}});
}
/* En comparar, ▶ avanza el lado derecho por las fechas siguientes a la del lado izquierdo. */
function cmpPlay(){
  if(AV.t){avStop();return}if(!cmp.on)return;
  var a=cmpOpts(cmp.o),last=a.length-1;if(a[last].layer)last--;
  var sig=function(r){r++;if(r===cmp.L)r++;return r};
  if(sig(cmp.R)>last){cmp.R=cmp.L===0?1:0;cmpApply()}
  var q=$('cmpP');q.textContent='❚❚ '+tr('tlPlay');q.classList.add('on');
  AV.t=setInterval(function(){if(!cmp.on){avStop();return}var r=sig(cmp.R);if(r>last){avStop();return}cmp.R=r;cmpApply();if(sig(r)>last)avStop()},2200);
}
function cmpOn(li,ri){
  if(!cur||cmp.on)return;var a=cmpOpts(cur);if(a.length<2)return;
  if(window.setPilot&&pilot.on)window.setPilot(false);
  cmpUI();cmp.o=cur;cmp.on=true;cmp.prevEp=cur.epi||0;
  document.body.classList.add('cmp');$('pano2').style.display='block';
  if(!cmp.v2)cmp.v2=new Marzipano.Viewer($('pano2'),{controls:{mouseViewMode:'drag'}});else cmp.v2.updateSize();
  cmp.L=li>=0&&li<a.length?li:0;cmp.R=ri>=0&&ri<a.length?ri:a.length-1;if(cmp.R===cmp.L)cmp.R=cmp.L?0:1;
  cmpApply();cmpPos(50);var b=$('bCmp');if(b)b.className='on';
}
function cmpOff(){
  if(!cmp.on)return;cmp.on=false;var o=cmp.o;
  document.body.classList.remove('cmp');$('pano2').style.display='none';
  avStop();
  if(o.eps){o.epv=o.eps.map(function(){return 0});o.eps.forEach(function(L){L.setEffects({opacity:0})});if(cur===o)setEpoch(o,cmp.prevEp);else o.epi=0}
  if(o.layerObj){o.lvis=null;o.layerObj.setEffects({opacity:o.op})}
  var b=$('bCmp');if(b)b.className='';
}
(function(){
  if(!scenes.some(function(o){return cmpOpts(o).length>1}))return;
  var b=document.createElement('button');b.id='bCmp';b.type='button';b.title=tr('cmp');b.setAttribute('aria-label',tr('cmp'));b.textContent='◧';b.style.display='none';
  bar0.insertBefore(b,$('bFull'));b.onclick=function(){if(cmp.on)cmpOff();else cmpOn()};
  /* Al cambiar de cámara se mantiene la comparación (y la fecha vista) buscando la misma fecha o el mismo nombre en la nueva toma. */
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);avStop();
    var busca=function(a,k){for(var i=0;i<a.length;i++)if(G.claveVersion(a[i].label)===k)return i;return -1};
    if(cmp.on&&cmp.o!==o){
      var a0=cmpOpts(cmp.o),kL=G.claveVersion(a0[cmp.L].label),kR=G.claveVersion(a0[cmp.R].label),x=cmp.x;cmpOff();
      var a=cmpOpts(o);if(a.length>1){var li=busca(a,kL),ri=busca(a,kR);if(li<0)li=0;if(ri<0||ri===li)ri=li===a.length-1?0:a.length-1;cmpOn(li,ri);cmpPos(x)}
    }else if(!cmp.on&&o.eps&&G.ultVer){var i=busca(epLabels(o).map(function(l){return {label:l}}),G.ultVer);if(i>=0&&i!==o.epi)setEpoch(o,i)}
    b.style.display=cmpOpts(o).length>1?'':'none'};
  document.addEventListener('keydown',function(e){if(e.key==='Escape')cmpOff()});
})();

/* ---------- recorrido guiado paso a paso: texto + cámara + acción (settings.guia) ----------
   guia = {pasos:[{titulo,texto,escena,vista:{yaw,pitch,fov},segundos,accion,izq,der,comando,resaltar}], inicio:false}
   accion: '' | 'comparar' (fechas izq/der) | 'avance' (▶ de la línea de tiempo) | 'comando' (info, plano, medios, escenas, medir, compartir)
   resaltar: anillo sobre un botón del visor (mismas claves que comando).
   modelo: vista del modelo 3D principal (nombre de la vista guardada o "*" = vista inicial); el paso ocurre en el modelo. */
var GU={on:false,i:-1,t:0,rem:0,dur:0,pausa:false,raf:0,demo:0};
(function(){
  var g=T.guia,P=g&&Array.isArray(g.pasos)?g.pasos.filter(function(x){return x&&typeof x==='object'}):[];
  if(!P.length)return;
  var BTN={info:'bInfo',plano:'bPlan',medios:'bMedia',escenas:'bList',medir:'bMeasure',compartir:'bShare',comparar:'bCmp',pantalla:'bFull',recorrido:'bPilot',menu:'bList',vistas:'bM3Vistas',navegacion:'vc',modelo3d:'m3dV'};
  var bar0=$('bar'),b=document.createElement('button');b.id='bGuia';b.type='button';b.title=tr('guia');b.setAttribute('aria-label',tr('guia'));b.textContent='🧭';
  bar0.insertBefore(b,$('bFull'));b.onclick=function(){if(GU.on)fin();else iniciar(0)};
  var box=document.createElement('div');box.id='guia';box.setAttribute('role','dialog');box.setAttribute('aria-label',tr('guia'));
  box.innerHTML='<div class="gHd"><span id="gN"></span><button type="button" id="gX" aria-label="'+tr('gEnd')+'">✕</button></div><b id="gT"></b><p id="gTx"></p>'+
    '<div class="gBar"><i id="gP"></i></div><div class="gCt"><button type="button" id="gA" aria-label="'+tr('gPrev')+'">◀</button><button type="button" id="gPa" aria-label="'+tr('gPause')+'">❚❚</button><button type="button" id="gS" aria-label="'+tr('gNext')+'">▶</button></div>';
  document.body.appendChild(box);stop(box);
  var ring=document.createElement('div');ring.id='guiaRing';document.body.appendChild(ring);
  $('gX').onclick=fin;$('gA').onclick=function(){paso(GU.i-1)};$('gS').onclick=function(){if(GU.i>=P.length-1)fin();else paso(GU.i+1)};
  $('gPa').onclick=function(){pausar(!GU.pausa)};
  function txt(v){return String(v==null?'':v)}
  function resaltar(k){var id=BTN[k]||k,e=k&&document.getElementById(id);
    /* plantilla con botonera y menú lateral propios (skin base de 3DVista) */
    if(k&&document.body.classList.contains('se-todo')){var SEL={navegacion:'[data-se=botonera]',menuLateral:'[data-se=lateral]',menu:'[data-se=lateral]'};
      if(k==='menuLateral'||k==='menu'){if(window.__skinEngine)window.__skinEngine.set('menuAbierto',true);GU.lat=true}
      if(SEL[k])e=document.querySelector(SEL[k])}
    if(!e||!e.offsetParent){ring.className='';return}var r=e.getBoundingClientRect(),m=6;
    ring.style.left=(r.left-m)+'px';ring.style.top=(r.top-m)+'px';ring.style.width=(r.width+2*m)+'px';ring.style.height=(r.height+2*m)+'px';ring.className='on'}
  function comando(k){var e=document.getElementById(BTN[k]||'');if(e){e.click();GU.abierto=k}}
  /* cierra lo que abrió un paso "Abrir…" (ficha, plano, medios, menú) antes de seguir */
  function cerrarAbierto(){if(GU.lat){GU.lat=false;if(window.__skinEngine)window.__skinEngine.set('menuAbierto',false)}
    if(GU.abierto==='video'){GU.abierto=0;closeModal();return}
    if(!GU.abierto)return;var k=GU.abierto;GU.abierto=0;
    var m=$('info');if(k==='info'&&m&&m.className==='open')m.click();
    if(k==='escenas'&&list)list.classList.remove('open');
    GU.esc=true;try{document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))}finally{GU.esc=false}}
  function demoCortina(){cancelAnimationFrame(GU.demo);var t0=performance.now(),K=[50,25,75,50];
    (function f(t){if(!cmp.on||!GU.on)return;var p=Math.min(1,(t-t0)/4200),s=p*3,k=Math.min(2,Math.floor(s)),u=s-k,e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;cmpPos(K[k]+(K[k+1]-K[k])*e);if(p<1)GU.demo=requestAnimationFrame(f)})(t0)}
  function accion(st){
    if(!GU.on)return;var a=st.accion||'';
    if(a==='comparar'){var o=cur,L=cmpOpts(o);if(L.length<2)return;var bu=function(v,d){if(v==null||v==='')return d;var k=G.claveVersion(v);for(var i=0;i<L.length;i++)if(G.claveVersion(L[i].label)===k)return i;var n=parseInt(v,10);return n>=1&&n<=L.length?n-1:d};
      if(cmp.on)cmpOff();cmpOn(bu(st.izq,0),bu(st.der,L.length-1));setTimeout(demoCortina,900)}
    else if(a==='avance'){if(cur&&cur.eps&&!AV.t){setEpoch(cur,0);setTimeout(function(){if(GU.on&&!AV.t)avance(cur)},600)}}
    else if(a==='comando'&&st.comando)comando(st.comando);
    else if(a==='video'&&st.video){var vid=String(st.video),vd=MEDIA&&MEDIA.VD.filter(function(x){return String(x.url||'').indexOf(vid)>=0})[0];
      openModal({url:vd?vd.url:'https://www.youtube.com/watch?v='+vid,title:vd?vd.title:st.titulo});GU.abierto='video'}
    if(st.resaltar)setTimeout(function(){if(GU.on&&P[GU.i]===st)resaltar(st.resaltar)},a==='comando'?400:0);
  }
  function tic(){cancelAnimationFrame(GU.raf);var last=performance.now();
    (function f(t){if(!GU.on)return;if(!GU.pausa){GU.rem-=t-last;$('gP').style.width=Math.max(0,Math.min(100,100-GU.rem/GU.dur*100))+'%';
      if(GU.rem<=0){if(GU.i>=P.length-1){fin();return}paso(GU.i+1);return}}last=t;GU.raf=requestAnimationFrame(f)})(last)}
  function paso(i){
    if(i<0)i=0;if(i>=P.length)return;var st=P[i],prevSt=P[GU.i];GU.i=i;GU.pausa=false;
    ring.className='';cancelAnimationFrame(GU.demo);avStop();
    if(cmp.on&&st.accion!=='comparar')cmpOff();
    cerrarAbierto();
    $('gN').textContent=tr('gStep').replace('{n}',i+1).replace('{m}',P.length);$('gT').textContent=txt(st.titulo);$('gTx').textContent=txt(st.texto);
    box.classList.toggle('gTop',st.accion==='video');box.classList.toggle('gTopM',st.resaltar==='navegacion');   /* arriba para no tapar el video o la botonera */
    $('gPa').textContent='❚❚';$('gA').disabled=i===0;$('gS').textContent=i===P.length-1?'✓':'▶';
    GU.dur=GU.rem=Math.max(2,Math.min(300,+st.segundos||8))*1000;$('gP').style.width='0%';
    var v=st.vista&&isFinite(+st.vista.yaw)?{yaw:+st.vista.yaw,pitch:+st.vista.pitch||0,fov:+st.vista.fov||1.4}:null;
    var mira=function(){if(GU.on&&P[GU.i]===st&&v&&cur)cur.scene.lookTo(v,{transitionDuration:1400})};
    /* paso en el modelo 3D principal: abre el modelo y lleva la cámara a la vista guardada */
    if(st.modelo!=null&&st.modelo!==''&&M3P.h){window.__m3dIrVista(st.modelo,function(){if(GU.on&&P[GU.i]===st)setTimeout(function(){accion(st)},200)})}
    else{
      var m3=$('m3d');if(m3&&m3.classList.contains('principal')&&m3.classList.contains('open')&&st.escena){m3.className='';m3pBtn()}
      if(st.escena&&byId[st.escena]&&(!cur||cur.data.id!==st.escena)){go(st.escena,true);setTimeout(mira,150);setTimeout(function(){accion(st)},1100)}
      else{mira();setTimeout(function(){accion(st)},v?900:200)}
    }
    if(GA)GA('event','guide_step',{step:i+1,title:txt(st.titulo).slice(0,90)});
    tic();
  }
  function pausar(v){if(!GU.on)return;GU.pausa=v;$('gPa').textContent=v?'▶':'❚❚';$('gPa').setAttribute('aria-label',v?tr('gPlay'):tr('gPause'));box.classList.toggle('pausa',v)}
  function iniciar(i){
    if(window.setPilot&&pilot.on)window.setPilot(false);GU.auto=on;if(on)setAuto(false);
    bvCerrar();GU.on=true;box.className='on';document.body.classList.add('guia');b.className='on';
    if(GA)GA('event','guide_start',{steps:P.length});paso(i||0);
  }
  function fin(){
    if(!GU.on)return;cerrarAbierto();GU.on=false;cancelAnimationFrame(GU.raf);cancelAnimationFrame(GU.demo);avStop();if(cmp.on)cmpOff();
    box.className='';ring.className='';document.body.classList.remove('guia');b.className='';if(GU.auto)setAuto(true);
    if(GA)GA('event','guide_end',{step:GU.i+1,of:P.length});GU.i=-1;
  }
  $('pano').addEventListener('pointerdown',function(){if(GU.on&&!GU.pausa)pausar(true)});
  document.addEventListener('pointerdown',function(e){if(GU.on&&!GU.pausa&&e.target&&e.target.closest&&e.target.closest('#m3d model-viewer'))pausar(true)},true);
  document.addEventListener('keydown',function(e){if(!GU.on||GU.esc)return;if(e.key==='Escape')fin();else if(e.key===' '&&e.target===document.body){pausar(!GU.pausa);e.preventDefault()}});
  window.addEventListener('resize',function(){if(GU.on&&P[GU.i]&&P[GU.i].resaltar)resaltar(P[GU.i].resaltar)});
  window.__guia={iniciar:iniciar,fin:fin,paso:function(i){if(GU.on)paso(i)},estado:function(){return {on:GU.on,i:GU.i,n:P.length,pausa:GU.pausa}}};
  if(g.inicio===true)setTimeout(function(){if(!GU.on)iniciar(0)},1600);
})();

/* ---------- modelo 3D (.glb) en ventana ---------- */
function loadMV(){
  if(window.customElements&&customElements.get('model-viewer'))return Promise.resolve();
  if(loadMV.p)return loadMV.p;
  var src=(window.GEOMAV_MV||'model-viewer.min.js');
  mvLocal(src);
  loadMV.p=new Promise(function(ok,no){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){loadMV.p=null;no()};document.head.appendChild(s)});
  return loadMV.p;
}
/* Los modelos comprimidos (Draco, KTX2/Basis) necesitan un decodificador.
   model-viewer lo baja de Google; aquí se apunta a la copia que viaja en el tour,
   para que funcione sin internet (app de escritorio, obra, intranet). */
function mvLocal(src){
  try{
    /* Los modelos comprimidos (Draco, KTX2/Basis) necesitan un decodificador.
       model-viewer lo baja de Google; aquí se apunta a la copia que viaja en el
       tour, para que funcione sin internet. La ruta se lee al cargar el script,
       de modo que esto tiene que quedar puesto antes de insertarlo. */
    var dir=String(src||'').replace(/[^/]*$/,'');
    window.GEOMAV_DRACO=dir+'draco/';
    window.GEOMAV_KTX2=dir+'ktx2/';
  }catch(e){}
}
/* ---------- informe de avance (📄): elige fecha, arma una hoja imprimible y se guarda como PDF con el navegador ----------
   settings.informe = {boton, mandante, contratista, ubicacion, hitos:[{fecha,avance,texto}]} */
(function(){
  var C=T.informe&&typeof T.informe==='object'?T.informe:{};
  /* fechas del tour: cada toma con versiones aporta sus fechas (misma fecha escrita distinto = una sola) */
  var F={},CAMS=[];
  scenes.forEach(function(o){var s=o.data;if(!s.epochs||!s.epochs.length)return;
    var L=[{label:s.epochBase||tr('base'),file:s.file||(s.multires&&s.multires.preview)||''}].concat(s.epochs.map(function(e){return {label:e.label||'',file:e.file}}));
    var cam={o:o,v:[]};L.forEach(function(x){var k=G.claveVersion(x.label);if(!k)return;cam.v.push({k:k,file:x.file,label:x.label});if(!F[k])F[k]={k:k,label:x.label,f:G.fechaDe(x.label)}});CAMS.push(cam)});
  var FE=Object.keys(F).map(function(k){return F[k]}).sort(function(a,b){if(a.f&&b.f)return a.f<b.f?-1:a.f>b.f?1:0;return a.f?-1:b.f?1:0});
  if(C.boton===false||(!FE.length&&C.boton!==true))return;
  var HI=(Array.isArray(C.hitos)?C.hitos:[]).filter(function(x){return x&&G.fechaDe(x.fecha)}).map(function(x){return {f:G.fechaDe(x.fecha),av:Math.max(0,Math.min(100,+x.avance||0)),tx:String(x.texto||'')}}).sort(function(a,b){return a.f<b.f?-1:1});
  var bar0=$('bar'),b=document.createElement('button');b.id='bInforme';b.type='button';b.title=tr('rep');b.setAttribute('aria-label',tr('rep'));b.textContent='📄';
  bar0.insertBefore(b,$('bFull'));
  var w=document.createElement('div');w.id='informe';w.setAttribute('role','dialog');w.setAttribute('aria-label',tr('rep'));
  w.innerHTML='<div class="ihd"><b>'+tr('rep')+'</b><label>'+tr('repDate')+' <select id="iFe"></select></label><label>'+tr('repCmp')+' <select id="iCo"></select></label>'+
    '<button type="button" id="iPr">🖨 '+tr('repPrint')+'</button><button type="button" id="iX" aria-label="'+tr('close')+'">✕</button></div><div class="ipg" id="iPg"></div>';
  document.body.appendChild(w);stop(w);
  var op=function(sel,L,v,vacio){sel.innerHTML=(vacio?'<option value="">'+vacio+'</option>':'')+L.map(function(x){return '<option value="'+x.k.replace(/"/g,'&quot;')+'"'+(x.k===v?' selected':'')+'>'+(x.f?G.fechaTxt(x.f):x.label).replace(/</g,'&lt;')+'</option>'}).join('')};
  function el(t,c,tx){var e=document.createElement(t);if(c)e.className=c;if(tx!=null)e.textContent=tx;return e}
  function fTxt(x){return x?(x.f?G.fechaTxt(x.f):x.label):''}
  /* toma de una cámara a una fecha: la de esa fecha, o la última anterior (se avisa) */
  function toma(cam,k){var idx=FE.map(function(x){return x.k}),i=idx.indexOf(k),mejor=null;
    cam.v.forEach(function(v){var j=idx.indexOf(v.k);if(j<=i&&(!mejor||j>mejor.j))mejor={j:j,v:v}});return mejor?{v:mejor.v,exacta:mejor.v.k===k}:null}
  function vista(cam,t,titulo){
    var fig=el('figure','ivw'),yaw=+((cam.o.data.initialViewParameters||{}).yaw)||0,px=((yaw/(2*Math.PI)+0.5)%1+1)%1*100;
    var im=el('div','iim');if(t&&t.v.file){im.style.backgroundImage='url("'+String(t.v.file).replace(/["\\\n]/g,'')+'")';im.style.backgroundPosition=px.toFixed(1)+'% 50%'}else im.classList.add('vacia');
    fig.appendChild(im);var lb=t&&t.v.label&&G.fechaTxt(G.fechaDe(t.v.label))!==titulo&&t.v.label!==titulo?t.v.label:(t&&!t.exacta?G.fechaTxt(G.fechaDe(t.v.label))||t.v.label:'');
    fig.appendChild(el('figcaption',null,titulo+(t?(lb?' · '+lb:''):' · '+tr('repNone'))+(t&&!t.exacta?' ('+tr('repLast')+')':'')));return fig}
  function armar(){
    var k=$('iFe').value,kc=$('iCo').value,x=F[k],xc=kc&&F[kc],pg=$('iPg'),I=d.info||{},hoy=new Date();pg.innerHTML='';
    var hd=el('header','icab');if(B.logo&&B.logo.file){var lg=el('img');lg.src=B.logo.file;lg.alt='';hd.appendChild(lg)}
    var ht=el('div');ht.appendChild(el('h1',null,I.title||d.name||''));if(I.sub)ht.appendChild(el('p','isub',I.sub));
    ht.appendChild(el('p','ifecha',tr('rep')+' · '+fTxt(x)+(xc?' · '+tr('repVs')+' '+fTxt(xc):'')));hd.appendChild(ht);pg.appendChild(hd);
    var dt=[[tr('repOwner'),C.mandante],[tr('repBuilder'),C.contratista],[tr('repPlace'),C.ubicacion],[tr('repMade'),hoy.toLocaleDateString('es-CL')]].filter(function(r){return r[1]});
    if(dt.length){var tb=el('table','idat');dt.forEach(function(r){var tr0=el('tr');tr0.appendChild(el('th',null,r[0]));tr0.appendChild(el('td',null,String(r[1])));tb.appendChild(tr0)});pg.appendChild(tb)}
    /* avance: último hito hasta la fecha elegida */
    if(HI.length&&x&&x.f){var hs=HI.filter(function(h){return h.f<=x.f}),u=hs[hs.length-1];
      var sec=el('section','iav');sec.appendChild(el('h2',null,tr('repProg')));
      if(u){var br=el('div','ibar');var fi=el('i');fi.style.width=u.av+'%';br.appendChild(fi);sec.appendChild(el('p','ipct',u.av.toLocaleString('es-CL')+' % · '+G.fechaTxt(u.f)));sec.appendChild(br)}
      if(hs.length){var ul=el('ul','ihi');hs.forEach(function(h){ul.appendChild(el('li',null,G.fechaTxt(h.f)+' · '+h.av.toLocaleString('es-CL')+' %'+(h.tx?' · '+h.tx:'')))});sec.appendChild(ul)}
      pg.appendChild(sec)}
    /* cámaras */
    var sc=el('section','icams');sc.appendChild(el('h2',null,tr('repCams')+' ('+CAMS.length+')'));
    CAMS.forEach(function(cam){var ca=el('article','icam');ca.appendChild(el('h3',null,nmD(cam.o.data)+(subD(cam.o.data)?' · '+subD(cam.o.data):'')));
      var row=el('div','ifig'+(xc?' dos':''));if(xc)row.appendChild(vista(cam,toma(cam,kc),fTxt(xc)));row.appendChild(vista(cam,toma(cam,k),fTxt(x)));ca.appendChild(row);
      var N=(cam.o.data.notaHotspots||[]).filter(function(n){var nf=n&&G.fechaDe(n.fecha);return n&&(n.title||n.text)&&!(nf&&x&&x.f&&nf>x.f)});
      if(N.length){var ul=el('ul','inot');N.forEach(function(n){ul.appendChild(el('li',null,(n.estado?'['+n.estado+'] ':'')+(n.title||'')+(n.text?': '+n.text:'')+(n.fecha?' · '+n.fecha:'')))});ca.appendChild(ul)}
      sc.appendChild(ca)});
    pg.appendChild(sc);
    var pie=el('footer','ipie',tr('repFoot'));if(T.siteUrl&&/^https:\/\//.test(T.siteUrl)){pie.appendChild(document.createTextNode(' · '+T.siteUrl))}pg.appendChild(pie);
  }
  function abrir(k){
    var kk=k&&F[G.claveVersion(k)]?G.claveVersion(k):(G.ultVer&&F[G.ultVer]?G.ultVer:(FE.length?FE[FE.length-1].k:''));
    op($('iFe'),FE,kk);op($('iCo'),FE,'',tr('repNoCmp'));armar();w.className='open';document.body.classList.add('informe');
    if(GA)GA('event','report_open',{date:kk})}
  function cerrar(){w.className='';document.body.classList.remove('informe')}
  b.onclick=function(){abrir()};$('iX').onclick=cerrar;$('iFe').onchange=armar;$('iCo').onchange=armar;
  $('iPr').onclick=function(){if(GA)GA('event','report_print',{date:$('iFe').value});window.print()};
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&w.className)cerrar()});
  window.__informe={abrir:abrir,cerrar:cerrar,fechas:function(){return FE.map(fTxt)}};
})();
/* Medir sobre el modelo 3D: distancia (con horizontal, desnivel y pendiente), área (planta y real) y altura.
   Los puntos se marcan con clic sobre el modelo; 1 unidad del modelo = h.escala metros (por defecto 1). */
function medir3d(m,w,v,h){
  var bt=m.querySelector('.m3M'),off=T.measure===false||!!h.noMedir;bt.style.display=off?'none':'';bt.classList.remove('on');v.__midiendo=false;
  if(off){bt.onclick=null;return}
  var ME={on:false,modo:'dist',P:[]},NS='http://www.w3.org/2000/svg',raf=0;
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('class','m3ms');
  var pn=document.createElement('div');pn.className='m3mp';
  pn.innerHTML='<div class="m3mm"><button type="button" data-m="dist" class="on">'+tr('mDist')+'</button><button type="button" data-m="area">'+tr('mArea')+'</button><button type="button" data-m="alto">'+tr('mAlto')+'</button></div>'+
    '<div class="m3mr" aria-live="polite"></div><div class="m3mb"><button type="button" class="m3u">'+tr('mUndo')+'</button><button type="button" class="m3c">'+tr('mClear')+'</button><button type="button" class="m3k">'+tr('mCopy')+'</button></div>'+
    '<small class="m3mn"></small>';
  w.appendChild(svg);w.appendChild(pn);
  var esc=+h.escala>0?+h.escala:1;
  pn.querySelector('.m3mn').textContent=tr('mNote3d').replace('{e}',esc===1?'1 m':(esc.toLocaleString('es-CL',{maximumFractionDigits:4})+' m'));
  function hint(){return ME.modo==='area'?tr('mHint3a'):ME.modo==='alto'?tr('mHint3h'):tr('mHint3d')}
  function marcas(){
    Array.prototype.forEach.call(v.querySelectorAll('.mvm'),function(e){e.remove()});
    ME.P.forEach(function(q,i){var b=document.createElement('div');b.className='mvm';b.slot='hotspot-mm'+i;b.dataset.position=q[0]+'m '+q[1]+'m '+q[2]+'m';v.appendChild(b)});
    dibujar();
  }
  function dibujar(){
    var r=G.med3d(ME.P,ME.modo,esc),L=G.med3dTxt(r),box=pn.querySelector('.m3mr');
    box.innerHTML='';(L.length?L:[hint()]).forEach(function(t,i){var d=document.createElement('div');d.textContent=t;if(i===0&&L.length)d.className='b';box.appendChild(d)});
    var pts=[];ME.P.forEach(function(_,i){var q=null;try{q=v.queryHotspot('hotspot-mm'+i)}catch(e){}if(q&&q.canvasPosition)pts.push(q.canvasPosition.x.toFixed(1)+','+q.canvasPosition.y.toFixed(1))});
    svg.innerHTML='';if(pts.length<2)return;
    var el=document.createElementNS(NS,ME.modo==='area'&&pts.length>2?'polygon':'polyline');el.setAttribute('points',pts.join(' '));svg.appendChild(el);
  }
  function bucle(){cancelAnimationFrame(raf);if(!ME.on||!v.isConnected)return;dibujar();raf=requestAnimationFrame(function(){setTimeout(bucle,60)})}
  function agregar(q){if(ME.modo==='alto'&&ME.P.length>=2)ME.P=[];ME.P.push(q);marcas();
    if(GA&&((ME.modo==='dist'&&ME.P.length===2)||(ME.modo==='area'&&ME.P.length===3)||(ME.modo==='alto'&&ME.P.length===2)))GA('event','model_measure',{mode:ME.modo,title:h.title||''})}
  function set(on){ME.on=on;v.__midiendo=on;bt.classList.toggle('on',on);w.classList.toggle('midiendo',on);if(!on){ME.P=[];marcas()}else{dibujar();bucle()}}
  bt.onclick=function(){set(!ME.on)};
  Array.prototype.forEach.call(pn.querySelectorAll('[data-m]'),function(b){b.onclick=function(){ME.modo=b.dataset.m;ME.P=[];
    Array.prototype.forEach.call(pn.querySelectorAll('[data-m]'),function(x){x.classList.toggle('on',x===b)});marcas()}});
  pn.querySelector('.m3u').onclick=function(){ME.P.pop();marcas()};
  pn.querySelector('.m3c').onclick=function(){ME.P=[];marcas()};
  pn.querySelector('.m3k').onclick=function(){var L=G.med3dTxt(G.med3d(ME.P,ME.modo,esc));if(!L.length)return;var t=(h.title||tr('model'))+'\n'+L.join('\n');
    try{navigator.clipboard.writeText(t).then(function(){speak&&speak(tr('copied'))},function(){})}catch(e){}};
  var dn=null;
  v.addEventListener('pointerdown',function(e){dn=ME.on?[e.clientX,e.clientY]:null});
  v.addEventListener('pointerup',function(e){
    if(!ME.on||!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>6)return;
    if(e.target&&e.target.closest&&e.target.closest('.mvhs,.mvm'))return;
    var hit=null;try{hit=v.positionAndNormalFromPoint(e.clientX,e.clientY)}catch(x){}
    if(!hit||!hit.position)return;var p=hit.position;agregar([+p.x.toFixed(4),+p.y.toFixed(4),+p.z.toFixed(4)]);
  });
  v.addEventListener('camera-change',function(){if(ME.on)dibujar()});
  window.__m3dMedir={activar:set,modo:function(k){var b=pn.querySelector('[data-m="'+k+'"]');if(b)b.click()},agregar:agregar,estado:function(){return {on:ME.on,modo:ME.modo,P:ME.P.slice(),txt:G.med3dTxt(G.med3d(ME.P,ME.modo,esc))}}};
}
function openModel(h,principal){
  var m=$('m3d');
  if(M3P.h&&h===M3P.h)principal=true;
  if(principal&&M3P.listo&&m&&m.__h===h){m.className='open principal';m3pBtn();if(GA)GA('event','model_open',{title:h.title||'',principal:true});return}
  if(!m){
    m=document.createElement('div');m.id='m3d';
    m.innerHTML='<div class="mbox"><div class="mhd"><b></b><button type="button" class="m3W" id="bM3Vistas" title="'+tr('mViews')+'" aria-label="'+tr('mViews')+'" style="display:none">&#128065;</button><button type="button" class="m3M" title="'+tr('measure')+'" aria-label="'+tr('measure')+'">📏</button><button type="button" class="m3X" aria-label="'+tr('close')+'">✕</button></div><div class="mvw"><span class="mld">'+tr('loading')+'</span></div></div>';
    document.body.appendChild(m);stop(m);
    var close=function(){if(m.classList.contains('principal'))return;m.className='';m.querySelector('.mvw').innerHTML='';if(m.__h===M3P.h)M3P.listo=false;m.__h=null;m3pBtn()};
    m.querySelector('.mhd .m3X').onclick=close;
    m.querySelector('.mhd .m3W').onclick=function(){var L=(m.__h&&m.__h.vistas)||[];if(!L.length||!m.__v)return;m.__vi=((m.__vi==null?-1:m.__vi)+1)%L.length;m3dVista(m.__v,m.__h,L[m.__vi],true)};
    m.addEventListener('click',function(e){if(e.target===m)close()});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&m.className)close()});
  }
  m.querySelector('.mhd b').textContent=h.title||tr('model');
  m.querySelector('.mhd .m3W').style.display=(h.vistas||[]).length?'':'none';
  var w=m.querySelector('.mvw');w.innerHTML='<span class="mld">'+tr('loading')+'</span>';m.className=principal?'open principal':'open';
  if(m.__h===M3P.h)M3P.listo=false;m.__h=h;m3pBtn();
  if(GA)GA('event','model_open',{title:h.title||''});
  loadMV().then(function(){
    if(!m.classList.contains('open')||m.__h!==h)return;
    var v=document.createElement('model-viewer');
    v.setAttribute('src',h.file);G.mvApply(v,h);w.style.background=h.bg==='transp'?'transparent':'';
    /* panorámicas ubicadas dentro del modelo: punto por cada una y vuelo hasta ella */
    var PA=(h.panos||[]).filter(function(x){return x&&x.pos&&byId[x.id]});
    /* en modo principal el modelo solo se oculta: al volver conserva la cámara */
    var cerrar=function(){if(principal){m.className='';m3pBtn();return}m.className='';w.innerHTML='';m.__h=null};
    var xyz=m3xyz;
    function volar(p,luego){
      var secs=Math.max(0.3,Math.min(6,+h.panoSecs||1.5));
      if(h.panoFly===false){luego();return}
      try{
        v.removeAttribute('min-camera-orbit');
        v.setAttribute('interpolation-decay',String(Math.round(secs*130)));
        var o=v.getCameraOrbit();
        v.cameraTarget=p;
        v.cameraOrbit=o.theta+'rad '+o.phi+'rad 0.8m';
      }catch(e){}
      setTimeout(luego,secs*1000);
    }
    function irA(id,p,n){
      if(!byId[id])return;
      volar(m3alto(p,n,h.panoAlt),function(){if(!m.classList.contains('open'))return;cerrar();go(id)});
    }
    var lista=(h.mhs||[]).concat(PA.map(function(x){return {pos:x.pos,nrm:x.nrm,kind:'pano',title:(byId[x.id]||{}).name||'',target:x.id,__pano:1}}));
    /* ejecuta todas las acciones de un hotspot del modelo, en orden */
    function correr(A){
      (A||[]).forEach(function(a){
        if(!a||!a.act)return;
        if(a.act==='escena'){if(byId[a.val]){cerrar();go(a.val)}return}
        RUNM({act:a.act,val:a.val,title:a.title,text:a.text,label:a.title||''});
      });
    }
    G.mvHs(v,lista,function(x){
      if(x.__pano){irA(x.target,x.pos,x.nrm);return false}
      var A=(x.acts||[]).filter(function(a){return a&&a.act});
      if(A.length){correr(A);if(!x.text)return false;return}
      if(x.target&&byId[x.target]){cerrar();go(x.target);return false}
    });
    /* acción propia de cada parte del modelo */
    if(h.actObj&&Object.keys(h.actObj).length&&v.materialFromPoint){
      var dn2=null;
      v.addEventListener('pointerdown',function(e){dn2=[e.clientX,e.clientY]});
      v.addEventListener('pointerup',function(e){
        if(v.__midiendo||!dn2||Math.hypot(e.clientX-dn2[0],e.clientY-dn2[1])>6)return;
        if(e.target&&e.target.closest&&e.target.closest('.mvhs,.mvbar,.mvVar'))return;
        var mt=null;try{mt=v.materialFromPoint(e.clientX,e.clientY)}catch(x){}
        if(!mt)return;var a=h.actObj[mt.name];if(!a||!a.act)return;
        correr([a]);
      });
    }
    /* Click & Go: clic en cualquier parte del modelo → panorámica más cercana */
    if(h.panoGo&&PA.length){
      var dn=null;
      v.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY]});
      v.addEventListener('pointerup',function(e){
        if(v.__midiendo||!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>6)return;
        if(e.target&&e.target.closest&&e.target.closest('.mvhs'))return;
        var hit=v.positionAndNormalFromPoint&&v.positionAndNormalFromPoint(e.clientX,e.clientY);
        if(!hit)return;
        var q=xyz(hit.position.toString()),mejor=null,dm=Infinity;
        PA.forEach(function(x){var a=xyz(x.pos),d=(a[0]-q[0])*(a[0]-q[0])+(a[1]-q[1])*(a[1]-q[1])+(a[2]-q[2])*(a[2]-q[2]);if(d<dm){dm=d;mejor=x}});
        if(mejor)irA(mejor.id,mejor.pos,mejor.nrm);
      });
    }
    if(h.varUI)v.addEventListener('load',function(){var V=v.availableVariants||[];if(V.length<2)return;var sl=document.createElement('select');sl.className='mvVar';sl.setAttribute('aria-label','Variante');
      V.forEach(function(n){var o=document.createElement('option');o.textContent=n;o.value=n;if(n===h.variant)o.selected=true;sl.appendChild(o)});
      sl.onchange=function(){v.variantName=sl.value};sl.style.cssText='position:absolute;left:10px;bottom:10px;z-index:2;padding:6px 8px;border-radius:8px;border:1px solid #0003;font:14px system-ui,sans-serif';w.style.position='relative';w.appendChild(sl)});
    v.setAttribute('ar','');v.setAttribute('alt',h.title||tr('model'));
    v.addEventListener('error',function(){w.innerHTML='<span class="mld">'+tr('mErr')+'</span>'});
    if(principal)v.setAttribute('interaction-prompt','none');   /* sin el vaivén de ayuda: es la pantalla principal */
    w.innerHTML='';w.appendChild(v);medir3d(m,w,v,h);if(principal)M3P.listo=true;m.__v=v;m.__vi=null;
    /* FX: viñeteado y niebla como capa sobre el modelo */
    var vg=Math.max(0,Math.min(100,+h.vig||0)),fg=Math.max(0,Math.min(100,+h.fog||0));
    if(vg||fg){
      var hx2=function(c,df){return /^#[0-9a-f]{6}$/i.test(c||'')?c:df};
      var cv=hx2(h.vigc,'#000000'),cf=hx2(h.fogc,'#dfe6ef');
      var ov=document.createElement('div');ov.className='mvfx';
      ov.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2;border-radius:inherit;'+
        (fg?'background:'+cf+';opacity:'+(fg/100*0.85).toFixed(2)+';':'')+
        (vg?'box-shadow:inset 0 0 '+Math.round(vg*1.6)+'px '+Math.round(vg*0.9)+'px '+cv+';':'');
      if(getComputedStyle(w).position==='static')w.style.position='relative';
      w.appendChild(ov);
    }
  }).catch(function(){w.innerHTML='<span class="mld">'+tr('mErr')+'</span>'});
}

/* ---------- efectos de clima por escena (nieve, lluvia, polvo) ---------- */
(function(){
  if(!d.scenes.some(function(s){return s.fx}))return;
  try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){}
  var cv=document.createElement('canvas');cv.id='fx';cv.setAttribute('aria-hidden','true');$('pano').parentNode.insertBefore(cv,$('bar'));
  var g=cv.getContext('2d'),P=[],kind='',raf=0,W=0,H=0,dpr=Math.min(2,window.devicePixelRatio||1);
  function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)}
  size();addEventListener('resize',size);
  function spawn(k,any){
    var p={x:Math.random()*W,y:any?Math.random()*H:-12};
    if(k==='lluvia'){p.v=9+Math.random()*7;p.dx=-1.5;p.l=10+Math.random()*12}
    else if(k==='nieve'){p.v=0.6+Math.random()*1.3;p.r=1+Math.random()*2.6;p.ph=Math.random()*6.3}
    else{p.v=0.15+Math.random()*0.35;p.r=0.6+Math.random()*1.6;p.ph=Math.random()*6.3;p.y=any?p.y:Math.random()*H;p.a=0}
    return p;
  }
  function frame(){
    g.clearRect(0,0,W,H);
    var n=P.length;
    for(var i=0;i<n;i++){var p=P[i];
      if(kind==='lluvia'){p.y+=p.v;p.x+=p.dx;g.strokeStyle='rgba(200,215,235,.45)';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+p.dx*2,p.y-p.l);g.stroke()}
      else if(kind==='nieve'){p.ph+=0.02;p.y+=p.v;p.x+=Math.sin(p.ph)*0.6;g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(p.x,p.y,p.r,0,6.283);g.fill()}
      else{p.ph+=0.01;p.y-=p.v*0.3;p.x+=Math.sin(p.ph)*0.4+p.v;p.a=Math.min(1,p.a+0.01);g.fillStyle='rgba(230,205,160,'+(0.35*p.a)+')';g.beginPath();g.arc(p.x,p.y,p.r,0,6.283);g.fill()}
      if(p.y>H+20||p.x<-20||p.x>W+20||p.y<-30)P[i]=spawn(kind,false);
    }
    raf=requestAnimationFrame(frame);
  }
  function set(k){
    if(k===kind)return;kind=k;cancelAnimationFrame(raf);g.clearRect(0,0,W,H);P=[];
    if(!k)return;var n=Math.round((k==='lluvia'?260:k==='nieve'?170:90)*Math.min(1.5,W*H/1.4e6+.4));
    for(var i=0;i<n;i++)P.push(spawn(k,true));frame();
  }
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);set(o.data.fx||'')};
})();

/* ---------- enlaces directos: index.html#escena=ID&yaw=..&pitch=..&fov=..&ocultar=Grupo ---------- */
function linkParams(){
  var q={},str=(location.search||'').replace(/^\?/,'')+'&'+(location.hash||'').replace(/^#/,'');
  str.split('&').forEach(function(kv){if(!kv)return;var i=kv.indexOf('=');try{q[decodeURIComponent(i<0?kv:kv.slice(0,i)).toLowerCase()]=i<0?'':decodeURIComponent(kv.slice(i+1).replace(/\+/g,' '))}catch(e){}});
  return q;
}
function sceneFrom(v){
  if(v==null||v==='')return null;if(byId[v])return byId[v];
  if(/^\d+$/.test(v)&&scenes[+v-1])return scenes[+v-1];
  var lv=String(v).toLowerCase();return scenes.filter(function(o){return o.data.name.toLowerCase()===lv||(o.data.nameEn||'').toLowerCase()===lv})[0]||null;
}
function applyLink(q,first){
  var o=sceneFrom(q.escena||q.scene||q.media),deg=Math.PI/180;
  if(o&&o!==cur)go(o.data.id,first);
  else if(first&&!cur&&scenes.length)go(scenes[Math.min(d.start||0,scenes.length-1)].data.id,true);
  if(cur&&(q.yaw||q.pitch||q.fov)){
    var p=cur.scene.view().parameters(),num=function(x,def){var n=parseFloat(x);return isFinite(n)?n*deg:def};
    cur.scene.view().setParameters({yaw:num(q.yaw,p.yaw),pitch:num(q.pitch,p.pitch),fov:num(q.fov,p.fov)});
  }
  if(window.__grpSet){
    var sp=function(x){return String(x).split(',').map(function(t){return t.trim().toLowerCase()}).filter(Boolean)};
    if(q.grupos!=null){var only=sp(q.grupos);window.__grpSet(function(n){return only.indexOf(n.toLowerCase())<0})}
    else if(q.ocultar!=null){var hid=sp(q.ocultar);window.__grpSet(function(n){return hid.indexOf(n.toLowerCase())>=0})}
  }
  if(q.etiqueta!=null&&window.__tagPick)window.__tagPick(q.etiqueta);
  if(q.informe!=null&&q.informe!=='0'&&window.__informe)setTimeout(function(){window.__informe.abrir(q.informe)},300);
  if(q.guia!=null&&q.guia!=='0'&&window.__guia)setTimeout(function(){window.__guia.iniciar(Math.max(0,(parseInt(q.guia,10)||1)-1))},400);
  else if(T.bienvenida&&T.bienvenida.inicio!==false&&q.informe==null)setTimeout(function(){if(!GU.on)bvWin()},900);
  if(q.comparar!=null&&q.comparar!=='0'&&cur){cmpOff();cmpOn((parseInt(q.izq,10)||1)-1,q.der?parseInt(q.der,10)-1:-1)}
  return !!o;
}
function baseUrl(){
  if(/^https?:$/.test(location.protocol))return location.href.split('#')[0];
  return (d.publish&&d.publish.url)||'';
}
function viewUrl(){
  var b=baseUrl();if(!b||!cur)return '';var p=cur.scene.view().parameters(),r=function(x){return Math.round(x*1800/Math.PI)/10};
  return b+'#escena='+encodeURIComponent(cur.data.id)+'&yaw='+r(p.yaw)+'&pitch='+r(p.pitch)+'&fov='+r(p.fov)+(cmp.on?'&comparar=1&izq='+(cmp.L+1)+'&der='+(cmp.R+1):'');
}
addEventListener('hashchange',function(){applyLink(linkParams(),false)});

/* ---------- compartir desde el tour ---------- */
(function(){
  if(T.share===false)return;
  var b=document.createElement('button');b.id='bShare';b.type='button';b.title=tr('share');b.setAttribute('aria-label',tr('share'));
  b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/></svg>';
  bar0.insertBefore(b,$('bFull'));
  var box=document.createElement('div');box.id='shr';document.body.appendChild(box);stop(box);
  function copy(t){
    var done=function(){msg.textContent=tr('copied')};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,fb);else fb();
    function fb(){var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy');done()}catch(e){}a.remove()}
  }
  var msg;
  function draw(){
    var tour=baseUrl(),view=viewUrl(),name=d.name||'Tour 360°';box.innerHTML='';
    function btn(txt,fn){var x=document.createElement('button');x.type='button';x.textContent=txt;x.onclick=fn;box.appendChild(x);return x}
    function lnk(txt,href){var a=document.createElement('a');a.textContent=txt;a.href=href;a.target='_blank';a.rel='noopener';box.appendChild(a)}
    if(!tour){var s=document.createElement('small');s.textContent=tr('pubOnly');box.appendChild(s);return}
    btn('🔗 '+tr('copyView'),function(){copy(view)});
    btn('🌐 '+tr('copyTour'),function(){copy(tour)});
    var e=encodeURIComponent;
    lnk('WhatsApp','https://wa.me/?text='+e(name+' '+view));
    lnk('Facebook','https://www.facebook.com/sharer/sharer.php?u='+e(view));
    lnk('LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='+e(view));
    lnk('X','https://twitter.com/intent/tweet?text='+e(name)+'&url='+e(view));
    lnk('✉ Email','mailto:?subject='+e(name)+'&body='+e(view));
    if(navigator.share)btn(tr('more'),function(){navigator.share({title:name,url:view}).catch(function(){})});
    msg=document.createElement('small');box.appendChild(msg);
  }
  b.onclick=function(){var op=!box.classList.contains('open');if(op)draw();box.classList.toggle('open',op);b.className=op?'on':'';if(op&&GA)GA('event','share_open',{})};
  document.addEventListener('pointerdown',function(e){if(box.classList.contains('open')&&!box.contains(e.target)&&e.target!==b&&!b.contains(e.target)){box.classList.remove('open');b.className=''}});
})();

/* ---------- lotes: ventana reutilizable, leyenda y filtro por estado ---------- */
var LOT=(function(){
  function collect(){var a=[];d.scenes.forEach(function(s){(s.loteHotspots||[]).forEach(function(h){a.push(h)});(s.polyHotspots||[]).forEach(function(h){if(h.estado)a.push(h)})});return a}
  var all=collect();
  if(!all.length)return null;
  function est(h){return G.LOTE[h.estado]?h.estado:'disponible'}
  function lbl(k){return G.LOTE[k][LANG==='en'?'en':'es']}
  var I=d.info||{},wa='';
  (d.buttons||[]).forEach(function(b){if(!wa&&b.k==='wa'&&G.https(b.href)){var m=/wa\.me\/(\d+)/.exec(b.href)||/phone=(\d+)/.exec(b.href);if(m)wa=m[1]}});
  if(!wa&&/^[+0-9 ()\-]{6,}$/.test(I.phone||''))wa=I.phone.replace(/\D/g,'');
  var mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(I.email||'')?I.email:'';
  var w=document.createElement('div');w.id='lotW';w.setAttribute('role','dialog');
  w.innerHTML='<button type="button" class="lx" aria-label="'+tr('close')+'">✕</button><span class="lb"></span><h3></h3><div class="ld"></div><p></p><div class="la"></div>';
  document.body.appendChild(w);stop(w);
  w.querySelector('.lx').onclick=function(){w.className=''};
  document.addEventListener('keydown',function(e){if(e.key==='Escape')w.className=''});
  function open(h){
    var k=est(h),b=w.querySelector('.lb');b.textContent=lbl(k);b.style.background=G.LOTE[k].c;
    w.querySelector('h3').textContent=h.title||'';
    var dd=[];if(h.sup)dd.push(h.sup+(/m/.test(String(h.sup))?'':' m²'));if(h.precio)dd.push(h.precio);
    w.querySelector('.ld').textContent=dd.join(' · ');
    w.querySelector('p').textContent=h.text||'';
    var a=w.querySelector('.la');a.innerHTML='';
    var msg=(LANG==='en'?'Hello, I am interested in ':'Hola, me interesa el ')+(h.title||'')+' ('+(d.name||'')+')';
    if(k!=='vendido'){
      if(wa){var x=document.createElement('a');x.className='cbtn';x.target='_blank';x.rel='noopener';x.href='https://wa.me/'+wa+'?text='+encodeURIComponent(msg);x.textContent='💬 WhatsApp';a.appendChild(x)}
      if(mail){var y=document.createElement('a');y.className='cbtn alt';y.href='mailto:'+mail+'?subject='+encodeURIComponent(h.title||'')+'&body='+encodeURIComponent(msg);y.textContent='✉ '+(LANG==='en'?'Email':'Correo');a.appendChild(y)}
    }
    w.className='open';
  }
  /* leyenda con conteo y filtro (se reconstruye cuando cambian los estados desde la tabla) */
  var lg=document.createElement('div');lg.id='lotL';var hid={};
  function build(){
    var cnt={disponible:0,reservado:0,vendido:0};collect().forEach(function(h){cnt[est(h)]++});
    lg.innerHTML='';
    Object.keys(cnt).forEach(function(k){if(!cnt[k])return;
      var b=document.createElement('button');b.type='button';b.innerHTML='<i style="background:'+G.LOTE[k].c+'"></i>';b.appendChild(document.createTextNode(cnt[k]+' '+lbl(k)));
      b.title=LANG==='en'?'Show / hide':'Mostrar / ocultar';b.setAttribute('aria-pressed',!hid[k]);b.classList.toggle('off',!!hid[k]);
      b.onclick=function(){hid[k]=!hid[k];b.classList.toggle('off',!!hid[k]);b.setAttribute('aria-pressed',!hid[k]);document.body.classList.toggle('lh-'+k,!!hid[k])};
      lg.appendChild(b)});
  }
  build();document.body.appendChild(lg);stop(lg);
  return {open:open,refresh:build};
})();

/* ---------- álbumes de fotos y videos ---------- */
var MEDIA=(function(){
  var AL=(d.albums||[]).filter(function(a){return a.files&&a.files.length}),VD=(d.videos||[]).filter(function(v){return G.normEmbed(v.url).src});
  if(!AL.length&&!VD.length)return null;
  function yt(u){var m=/youtube-nocookie\.com\/embed\/([\w-]+)/.exec(G.normEmbed(u).src||'');return m?'https://img.youtube.com/vi/'+m[1]+'/mqdefault.jpg':''}
  function openAlbum(i){var a=AL[i];if(a)G.openGallery(a.files,a.name,{caps:a.caps,descs:a.descs,dur:a.dur})}
  var ov=null;
  function close(){if(ov)ov.className=''}
  function card(img,txt,fn,badge){var b=document.createElement('button');b.type='button';b.className='gc';
    var ph=document.createElement('i');ph.className='gph';ph.textContent='▶';if(img){var im=document.createElement('img');im.src=img;im.alt='';im.loading='lazy';im.onerror=function(){im.replaceWith(ph)};b.appendChild(im)}else b.appendChild(ph)
    var s=document.createElement('span');s.textContent=txt+(badge?' · '+badge:'');b.appendChild(s);b.onclick=function(){close();fn()};return b}
  function open(only){
    if(!ov){ov=document.createElement('div');ov.id='mgrid';document.body.appendChild(ov);stop(ov);
      ov.addEventListener('click',function(e){if(e.target===ov)close()});document.addEventListener('keydown',function(e){if(e.key==='Escape')close()})}
    ov.innerHTML='';var bx=document.createElement('div');bx.className='gbox';
    var hd=document.createElement('div');hd.className='ghd';var t=document.createElement('b');t.textContent=only==='v'?tr('videos'):only==='a'?tr('photos'):tr('media');hd.appendChild(t);
    var x=document.createElement('button');x.type='button';x.textContent='✕';x.setAttribute('aria-label',tr('close'));x.onclick=close;hd.appendChild(x);bx.appendChild(hd);
    var gl=document.createElement('div');gl.className='glist';
    if(only!=='v')AL.forEach(function(a,i){gl.appendChild(card(a.files[0],a.name,function(){openAlbum(i)},a.files.length+' 📷'))});
    if(only!=='a')VD.forEach(function(v){gl.appendChild(card(yt(v.url),v.title||tr('videos'),function(){openModal({url:v.url,title:v.title})}))});
    bx.appendChild(gl);ov.appendChild(bx);ov.className='open';
  }
  var bar0=$('bar'),b=document.createElement('button');b.id='bMedia';b.type='button';b.title=tr('media');b.textContent='🖼';
  b.onclick=function(){open()};bar0.insertBefore(b,$('bShare')||$('bFull'));
  return {AL:AL,VD:VD,open:open,openAlbum:openAlbum};
})();

/* ---------- acciones (grilla tipo 3DVista + GEOMAV) ---------- */
function clickId(id){var e=$(id);if(e){e.click();return true}return false}
function popImg(src,title){
  var w=$('imgW');if(!w){w=document.createElement('div');w.id='imgW';w.innerHTML='<button type="button" class="lx" aria-label="'+tr('close')+'">✕</button><figure><img alt=""><figcaption></figcaption></figure>';document.body.appendChild(w);stop(w);
    w.onclick=function(e){if(e.target===w||e.target.closest('.lx'))w.className=''};document.addEventListener('keydown',function(e){if(e.key==='Escape')w.className=''})}
  w.querySelector('img').src=src;w.querySelector('figcaption').textContent=title||'';w.className='open';
}
function ACT(m){
  var A=m.act,v=String(m.val||'').trim();
  if(A==='video360'){if(byId[v])go(v)}
  else if(A==='videos'){if(MEDIA){var vd=MEDIA.VD[+v];if(v!==''&&vd)openModal({url:vd.url,title:vd.title});else MEDIA.open('v')}}
  else if(A==='audio')clickId('bSnd');
  else if(A==='modelo'){var p=v.split('|'),o=byId[p[0]],h=o&&(o.data.modelHotspots||[])[+p[1]];if(h){if(cur!==o)go(p[0]);openModel(h)}}
  else if(A==='imagen'){if(m.file)popImg(m.file,m.title)}
  else if(A==='media'){if(MEDIA)MEDIA.open()}
  else if(A==='web'){openModal({url:v,title:m.label})}
  else if(A==='obj3d'||A==='var3d'){
    var mv=document.querySelector('#m3d model-viewer');
    if(!mv){try{toast&&toast('Abre primero el modelo 3D')}catch(e){}return}
    if(A==='var3d'){try{mv.variantName=v}catch(e){}return}
    try{var H=mv.__h||{};H.hideMat=(H.hideMat||[]).slice();
      var k=H.hideMat.indexOf(v);if(k>=0)H.hideMat.splice(k,1);else H.hideMat.push(v);
      mv.__h=H;G.mvPost(mv)}catch(e){}
  }
  else if(A==='pdf'){if(m.file){$('mT').textContent=m.label||'PDF';$('mOpen').href=m.file;$('mF').src=m.file;$('modal').className='open'}else openModal({url:v,title:m.label})}
  else if(A==='descarga'){if(m.file){var a=document.createElement('a');a.href=m.file;a.download=m.name||'';document.body.appendChild(a);a.click();a.remove()}}
  else if(A==='componente'){if(v.indexOf('etq:')===0){var tg=v.slice(4),EQ=T.etq||{};Object.keys(EQ).forEach(function(id){var x=/^[a-zA-Z][\w-]*$/.test(id)&&$(id);if(x&&(EQ[id]||[]).indexOf(tg)>=0)x.classList.toggle('tmhid')})}else{var e=/^[a-zA-Z][\w-]*$/.test(v)&&$(v);if(e)e.classList.toggle('tmhid')}}
  else if(A==='hotspots')document.body.classList.toggle('nohs');
  else if(A==='hotspot'){var o2=byId[v];if(o2){if(cur!==o2)go(v,true);o2.scene.view().setParameters({yaw:+m.yaw||0,pitch:+m.pitch||0})}}
  else if(A==='atras'){var id=HIST.pop();if(id&&byId[id]){window.__goBack=true;go(id)}}
  else if(A==='compartir')clickId('bShare');
  else if(A==='multimedia'){if(cur&&cur.vid){if(cur.vid.v.paused)cur.vid.play();else cur.vid.pause();if(window.__vidUI)window.__vidUI(cur)}else clickId('bSnd')}
  else if(A==='lista'){if(scenes.length>1&&cur){var i=scenes.indexOf(cur),n=(i+(v==='ant'?-1:1)+scenes.length)%scenes.length;go(scenes[n].data.id)}}
  else if(A==='idioma'){var to=v==='en'||v==='es'?v:(LANG==='en'?'es':'en'),q=location.search.replace(/[?&]lang=(en|es)\b/,'');location.search=(q?q+'&':'?')+'lang='+to}
  else if(A==='captura'){try{var url=viewer.stage().takeSnapshot({quality:92}),a2=document.createElement('a');a2.href=url;a2.download=((d.name||'tour')+(cur?' - '+nmD(cur.data):'')).replace(/[\\/:*?"<>|]+/g,'')+'.jpg';document.body.appendChild(a2);a2.click();a2.remove()}catch(e){}}
  else if(A==='voz'){try{if(window.speechSynthesis){speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(m.text||m.label);u.lang=LANG==='en'?'en-US':'es-CL';speechSynthesis.speak(u)}}catch(e){}}
  else if(A==='elearning')clickId('bQuiz');
  else if(A==='whatsapp'){var n2=v.replace(/\D/g,'');if(n2)window.open('https://wa.me/'+n2+(m.text?'?text='+encodeURIComponent(m.text):''),'_blank','noopener')}
  else if(A==='llamar'){var t=v.replace(/[^\d+]/g,'');if(t)location.href='tel:'+t}
  else if(A==='correo'){if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))location.href='mailto:'+v+(m.title?'?subject='+encodeURIComponent(m.title):'')}
  else if(A==='mapa'){if(v)window.open('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(v),'_blank','noopener')}
  else if(A==='recorrido')clickId('bPilot');
  else if(A==='guia'){if(window.__guia)window.__guia.iniciar(0)}
  else if(A==='bienvenida')bvWin();
  else if(A==='informe'){if(window.__informe)window.__informe.abrir(v)}
  else if(A==='medir')clickId('bMeasure');
  else if(A==='comparar')clickId('bCmp');
  else if(A==='full')clickId('bFull');
  else if(A==='autorrot')clickId('bAuto');
}

/* ---------- menú de botones configurable ---------- */
/* ventana de texto y ejecutor de acciones compartido (menú de botones y elementos libres del skin) */
var TXW=null;
function txtWin(){if(TXW)return TXW;var w=TXW=document.createElement('div');w.id='txtW';w.setAttribute('role','dialog');
  w.innerHTML='<button type="button" class="lx" aria-label="'+tr('close')+'">✕</button><h3></h3><p></p>';document.body.appendChild(w);stop(w);
  w.querySelector('.lx').onclick=function(){w.className=''};document.addEventListener('keydown',function(e){if(e.key==='Escape')w.className=''});return w}
var FCW=null;
function fichaWin(m){
  if(!FCW){FCW=document.createElement('div');FCW.id='fichaW';FCW.setAttribute('role','dialog');FCW.setAttribute('aria-modal','true');
    FCW.innerHTML='<div class="fcBox"><div class="fcImg"><img alt=""></div><div class="fcTx"><i class="fcRaya"></i><h2></h2><h4></h4><p></p></div><button type="button" class="fcX" aria-label="'+tr('close')+'">✕</button></div>';
    document.body.appendChild(FCW);stop(FCW);
    var cerrar=function(){FCW.className=''};FCW.querySelector('.fcX').onclick=cerrar;
    FCW.addEventListener('click',function(e){if(e.target===FCW)cerrar()});document.addEventListener('keydown',function(e){if(e.key==='Escape')cerrar()})}
  var im=FCW.querySelector('.fcImg img'),f0=String(m.file||''),src=/^(https:|blob:)/i.test(f0)||/^[\w\-./]+$/.test(f0)&&f0.indexOf('..')<0?f0:'';
  FCW.querySelector('.fcImg').style.display=src?'':'none';if(src)im.src=src;
  FCW.querySelector('h2').textContent=m.title||m.label||'';
  var h4=FCW.querySelector('h4');h4.textContent=m.sub||'';h4.style.display=m.sub?'':'none';
  FCW.querySelector('p').textContent=m.text||'';FCW.className='open'+(src?'':' sinFoto');
  if(GA)GA('event','menu_ficha',{ficha:String(m.label||'').slice(0,60)});
}
/* ---------- bienvenida (settings.bienvenida): ventana al abrir el tour con la versión y sus novedades ----------
   Texto propio del usuario: se escapa todo y solo se permiten <b> e <i>. */
var BVW=null;
function bvHtml(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/&lt;(\/?)(b|i|strong|em)&gt;/gi,'<$1$2>')}
function bvCerrar(){if(BVW)BVW.className=''}
function bvWin(){
  var B=T.bienvenida;if(!B||typeof B!=='object')return;
  if(!BVW){BVW=document.createElement('div');BVW.id='bvW';BVW.setAttribute('role','dialog');BVW.setAttribute('aria-modal','true');document.body.appendChild(BVW);stop(BVW);
    BVW.addEventListener('click',function(e){if(e.target===BVW)bvCerrar()});document.addEventListener('keydown',function(e){if(e.key==='Escape')bvCerrar()})}
  var N=Array.isArray(B.N)?B.N:[],hayG=B.guia!==false&&!!window.__guia;
  var h='<div class="bvP"><button type="button" class="bvC" aria-label="'+tr('close')+'">×</button>'+(B.k?'<div class="bvK">'+bvHtml(B.k)+'</div>':'')+'<div class="bvT">'+bvHtml(B.t||d.name||'')+'</div>';
  (Array.isArray(B.p)?B.p:[]).forEach(function(x){h+='<p class="bvX">'+bvHtml(x)+'</p>'});
  if(B.v||N.length){h+='<button type="button" class="bvV">'+bvHtml(B.v||'')+(N.length?' · ver novedades ▸':'')+'</button><div class="bvN">';
    N.forEach(function(n){h+='<div>'+bvHtml(n&&n.v)+'<span>'+bvHtml(n&&n.fecha)+'</span></div><ul>'+((n&&Array.isArray(n.items))?n.items:[]).map(function(x){return '<li>'+bvHtml(x)+'</li>'}).join('')+'</ul>'});h+='</div>'}
  if(B.f)h+='<div class="bvF">'+bvHtml(B.f)+'</div>';
  h+='<div class="bvBs"><button type="button" class="bvB">'+bvHtml(B.b||'Comenzar recorrido')+'</button>'+(hayG?'<button type="button" class="bvB bvG">▶ '+tr('guia')+'</button>':'')+'</div></div>';
  BVW.innerHTML=h;
  var vb=BVW.querySelector('.bvV'),nb=BVW.querySelector('.bvN');
  if(vb&&N.length)vb.onclick=function(){var ab=nb.classList.toggle('open');vb.textContent=(B.v||'')+(ab?' · ocultar novedades ▾':' · ver novedades ▸')};
  BVW.querySelector('.bvC').onclick=bvCerrar;BVW.querySelector('.bvB').onclick=bvCerrar;
  var g=BVW.querySelector('.bvG');if(g)g.onclick=function(){bvCerrar();setTimeout(function(){if(window.__guia)window.__guia.iniciar(0)},350)};
  BVW.className='open';if(GA)GA('event','welcome_open',{version:String(B.v||'').slice(0,20)});
}
window.__bienvenida={abrir:bvWin,cerrar:bvCerrar};
function RUNM(m){
    var dd=$('tmDD');if(dd)dd.className='';var w;
    if(m.act==='escena'){if(byId[m.val])go(m.val)}
    else if(m.act==='album'){if(MEDIA){var i=-1;MEDIA.AL.forEach(function(a,k){if(i<0&&a.name===m.val)i=k});if(i>=0)MEDIA.openAlbum(i);else MEDIA.open('a')}}
    else if(m.act==='videos'){if(MEDIA)MEDIA.open('v')}
    else if(m.act==='ventana'){
      /* con foto o subtítulo: ficha como los paneles Proyecto y Contacto del skin base de 3DVista (foto a la izquierda, ficha blanca a la derecha) */
      if(m.file||m.sub){fichaWin(m);return}
      w=txtWin();w.querySelector('h3').textContent=m.title||m.label||'';w.querySelector('p').textContent=m.text||'';w.className='open'}
    else if(m.act==='contacto'){var b=$('bInfo');if(b)b.click()}
    else if(m.act==='plano'){var p=$('bPlan');if(p)p.click()}
    else if(m.act==='url'){var u=G.https(m.val);if(u)window.open(u,'_blank','noopener')}
    else if(m.act)ACT(m);
}
window.__runm=RUNM;   /* permite ejecutar una acción desde fuera (pruebas automáticas) */
var TMENU=(function(){
  var L=(d.menu||[]).filter(function(m){return m&&m.label});if(!L.length)return null;
  document.addEventListener('keydown',function(e){if(e.key==='Escape')dd.className=''});
  var run=RUNM;
  window.__tmAuto=function(){L.forEach(function(m){if(m.auto)run(m)})};
  function item(m,cls){var b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML='<i></i>';b.firstChild.textContent=m.icon||'•';var s=document.createElement('span');s.textContent=m.label;b.appendChild(s);b.onclick=function(){run(m)};return b}
  var dd=document.createElement('div');dd.id='tmDD';L.forEach(function(m){dd.appendChild(item(m,'sk-b'))});document.body.appendChild(dd);stop(dd);
  var bt=document.createElement('button');bt.id='bTMenu';bt.type='button';bt.title=tr('menu');bt.textContent='▤ '+tr('menu');
  bt.onclick=function(){dd.className=dd.className?'':'open'};
  var bar0=$('bar');bar0.insertBefore(bt,$('ttl').nextSibling);
  $('pano').addEventListener('pointerdown',function(){dd.className=''});
  return {L:L,item:item};
})();

/* ---------- medición de distancias y áreas sobre el suelo (altura de cámara) ---------- */
(function(){
  if(T.measure===false)return;
  var M={on:false,area:false,pts:[]},NS='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(NS,'svg');svg.id='msvg';document.body.appendChild(svg);
  var p=document.createElement('div');p.id='msr';
  p.innerHTML='<div class="mh"><b>'+tr('measure')+'</b><button type="button" class="mx" aria-label="'+tr('close')+'">✕</button></div>'+
    '<div class="mm"><button type="button" data-m="d" class="on">'+tr('mDist')+'</button><button type="button" data-m="a">'+tr('mArea')+'</button></div>'+
    '<div class="mv"></div><small class="mt"></small><div class="mb"><button type="button" class="mu">↶ '+tr('mUndo')+'</button><button type="button" class="mc">'+tr('mClear')+'</button></div>';
  document.body.appendChild(p);stop(p);
  var b=document.createElement('button');b.id='bMeasure';b.type='button';b.title=tr('measure');b.textContent='📏';
  $('bar').insertBefore(b,$('bMedia')||$('bShare')||$('bFull'));
  function H(){var h=+(cur&&cur.data.camH);return h>0?h:1.6}
  function gp(c){var d=H()/Math.tan(c.pitch);return {x:d*Math.sin(c.yaw),z:d*Math.cos(c.yaw)}}
  function back(g){return {yaw:Math.atan2(g.x,g.z),pitch:Math.atan2(H(),Math.hypot(g.x,g.z))}}
  function dist(a,c){return Math.hypot(a.x-c.x,a.z-c.z)}
  function fmt(v,u){return (v>=100?Math.round(v).toLocaleString(LANG==='en'?'en':'es-CL'):v.toLocaleString(LANG==='en'?'en':'es-CL',{maximumFractionDigits:2}))+' '+u}
  function rect(){return $('pano').getBoundingClientRect()}
  function draw(){
    while(svg.firstChild)svg.removeChild(svg.firstChild);
    if(!M.on||!cur)return;
    var v=cur.scene.view(),r=rect(),P=M.pts,segs=[];
    var n=P.length,closed=M.area&&n>2;
    for(var i=0;i<n-1+(closed?1:0);i++)segs.push([P[i],P[(i+1)%n]]);
    segs.forEach(function(s){
      var dd='',pen=false;
      for(var k=0;k<=24;k++){var t=k/24,g={x:s[0].x+(s[1].x-s[0].x)*t,z:s[0].z+(s[1].z-s[0].z)*t},q=v.coordinatesToScreen(back(g));
        if(!q){pen=false;continue}dd+=(pen?'L':'M')+(q.x+r.left).toFixed(1)+' '+(q.y+r.top).toFixed(1);pen=true}
      var pa=document.createElementNS(NS,'path');pa.setAttribute('d',dd);svg.appendChild(pa);
      var mid=v.coordinatesToScreen(back({x:(s[0].x+s[1].x)/2,z:(s[0].z+s[1].z)/2}));
      if(mid){var tx=document.createElementNS(NS,'text');tx.setAttribute('x',mid.x+r.left);tx.setAttribute('y',mid.y+r.top-8);tx.textContent=fmt(dist(s[0],s[1]),'m');svg.appendChild(tx)}
    });
    P.forEach(function(g){var q=v.coordinatesToScreen(back(g));if(!q)return;var c=document.createElementNS(NS,'circle');c.setAttribute('cx',q.x+r.left);c.setAttribute('cy',q.y+r.top);c.setAttribute('r',6);svg.appendChild(c)});
    var tot=0;for(var j=0;j<n-1;j++)tot+=dist(P[j],P[j+1]);
    var out='';
    if(M.area){if(n>2){var A=0;for(var m=0;m<n;m++){var a=P[m],c2=P[(m+1)%n];A+=a.x*c2.z-c2.x*a.z}tot+=dist(P[n-1],P[0]);out='<b>'+fmt(Math.abs(A)/2,'m²')+'</b><span>'+tr('mPer')+': '+fmt(tot,'m')+'</span>'}else out='<span>'+tr('mHintA')+'</span>'}
    else out=n>1?'<b>'+fmt(tot,'m')+'</b>'+(n>2?'<span>'+(n-1)+' '+tr('mSegs')+'</span>':''):'<span>'+tr('mHintD')+'</span>';
    p.querySelector('.mv').innerHTML=out;
  }
  function set(on){M.on=on;b.classList.toggle('on',on);p.className=on?'open':'';document.body.classList.toggle('measuring',on);if(!on)M.pts=[];
    p.querySelector('.mt').textContent=tr('mNote').replace('{h}',fmt(H(),'m'));draw()}
  b.onclick=function(){set(!M.on)};
  p.querySelector('.mx').onclick=function(){set(false)};
  p.querySelector('.mu').onclick=function(){M.pts.pop();draw()};
  p.querySelector('.mc').onclick=function(){M.pts=[];draw()};
  Array.prototype.forEach.call(p.querySelectorAll('.mm button'),function(x){x.onclick=function(){M.area=x.dataset.m==='a';Array.prototype.forEach.call(p.querySelectorAll('.mm button'),function(y){y.classList.toggle('on',y===x)});draw()}});
  var dn=null,pe=$('pano');
  pe.addEventListener('pointerdown',function(e){dn=M.on?{x:e.clientX,y:e.clientY,t:Date.now()}:null},true);
  pe.addEventListener('pointerup',function(e){
    if(!M.on||!dn||!cur)return;var q=dn;dn=null;
    if(Math.hypot(e.clientX-q.x,e.clientY-q.y)>6||Date.now()-q.t>700)return;
    var r=rect(),c=cur.scene.view().screenToCoordinates({x:e.clientX-r.left,y:e.clientY-r.top});
    if(!c||!(c.pitch>0.02)){toastM(tr('mGround'));return}
    var g=gp(c);if(Math.hypot(g.x,g.z)>H()*60){toastM(tr('mFar'));return}
    M.pts.push(g);draw();
  },true);
  var tm=null;function toastM(t){var el=p.querySelector('.mt'),o=el.textContent;el.textContent=t;el.classList.add('warn');clearTimeout(tm);tm=setTimeout(function(){el.textContent=o;el.classList.remove('warn')},2200)}
  scenes.forEach(function(o){o.scene.view().addEventListener('change',function(){if(M.on&&cur===o)draw()})});
  addEventListener('resize',draw);
  var pv=window.__onGo;window.__onGo=function(o){if(pv)pv(o);if(M.on){M.pts=[];set(true)}};
})();

/* ---------- skins: distribución de la interfaz (clásico, lateral, miniaturas, revista, empresa) ---------- */
(function(){
  var K=T.skin||'clasico';if(T.skinMobile&&T.skinMobile!=='igual'&&isMobSkin())K=T.skinMobile;var PV=K,PF=({portfolio:1,claro:1,inmobiliaria:1,negro2:1,negro3:1,comunidad:1,comunidadazul:1})[K]===1,VM={ola:'vehiculo',travel:'revista',modern:'revista',antique:'revista',comazul:'community'},VX=VM[K]||null;if(PF)K='lateral';if(VX)K=VX;if(['lateral','miniaturas','revista','empresa','community','mini','vehiculo','flyover','elearning'].indexOf(K)<0)return;
  var body=document.body,I=d.info||{},marks=[];
  body.classList.add('sk-'+K);if(PF){body.classList.add('sk-portfolio');body.classList.add('sk-v-'+PV)}if(VX)body.classList.add('sk-v-'+PV);
  function el(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
  function card(o,cls){
    var a=el('button',cls);a.type='button';a.title=nmD(o.data);
    if(o.data.thumb){var im=el('img');im.src=o.data.thumb;im.alt='';im.loading='lazy';a.appendChild(im)}
    a.appendChild(el('span',null,nmD(o.data)));
    a.onclick=function(){go(o.data.id);closeGrid();if(K==='lateral'&&mqS.matches)body.classList.remove('sopen')};
    marks.push({o:o,e:a});return a;
  }
  function proxy(id,label,ico){ // botón que reutiliza uno existente del visor
    var src=$(id);if(!src)return null;
    var b=el('button','sk-b');b.type='button';b.innerHTML='<i>'+ico+'</i>';b.appendChild(el('span',null,label));
    b.onclick=function(){src.click()};return b;
  }
  /* grilla de escenas (revista y empresa) */
  var grid=null;
  function closeGrid(){if(grid)grid.className=''}
  function openGrid(){
    if(!grid){
      grid=el('div');grid.id='sgrid';var bx=el('div','gbox'),hd=el('div','ghd');
      hd.appendChild(el('b',null,tr('scenes')));var x=el('button',null,'✕');x.type='button';x.setAttribute('aria-label',tr('close'));x.onclick=closeGrid;hd.appendChild(x);
      bx.appendChild(hd);var gl=el('div','glist');scenes.forEach(function(o){gl.appendChild(card(o,'gc'))});bx.appendChild(gl);
      grid.appendChild(bx);document.body.appendChild(grid);stop(grid);
      grid.addEventListener('click',function(e){if(e.target===grid)closeGrid()});
      document.addEventListener('keydown',function(e){if(e.key==='Escape')closeGrid()});
      mark(cur);
    }
    grid.className='open';
  }
  function mark(o){marks.forEach(function(m){m.e.classList.toggle('on',m.o===o)});var m=marks.filter(function(m){return m.o===o&&m.e.offsetParent})[0];if(m)m.e.scrollIntoView({block:'nearest',inline:'nearest'})}
  function contacts(box,round){
    var mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(I.email||'')?I.email:'',tel=/^[+0-9 ()\-]{6,}$/.test(I.phone||'')?I.phone:'',web=G.https(I.web);
    var L=[];
    if(tel)L.push(['📞',tel,'tel:'+tel.replace(/[^+0-9]/g,'')]);
    (d.buttons||[]).forEach(function(b){var h=G.https(b.href);if(h)L.push([b.k==='wa'?'💬':b.k==='maps'?'📍':'🔗',b.label,h])});
    if(mail)L.push(['✉',mail,'mailto:'+mail]);
    if(web)L.push(['🌐',web.replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,''),web]);
    L.forEach(function(c){var a=el('a',round?'sk-r':'sk-c');a.href=c[2];if(/^https?:/.test(c[2])){a.target='_blank';a.rel='noopener'}a.title=c[1];
      a.appendChild(el('i',null,c[0]));if(!round)a.appendChild(el('span',null,c[1]));box.appendChild(a)});
    return L.length;
  }
  var mqS=window.matchMedia('(max-width:760px)');
  var bL=$('bList');

  if(K==='lateral'){
    var side=el('aside');side.id='side';
    var hd=el('div','shd');
    if(B.logo&&B.logo.file){var li=el('img');li.src=B.logo.file;li.alt='Logo';hd.appendChild(li)}
    hd.appendChild(el('h2',null,d.name||''));if(I.sub)hd.appendChild(el('p',null,I.sub));
    side.appendChild(hd);
    var nav=el('div','snav');
    [proxy('bInfo',tr('info'),'ⓘ'),proxy('bPlan',tr('plan'),'🗺'),proxy('bPilot',tr('tour'),'▶'),proxy('bShare',tr('share'),'⤴')].forEach(function(b){if(b)nav.appendChild(b)});
    if(TMENU){nav.innerHTML='';TMENU.L.forEach(function(m){nav.appendChild(TMENU.item(m,'sk-b'))});var sh=proxy('bShare',tr('share'),'⤴');if(sh)nav.appendChild(sh)}
    else if(MEDIA){MEDIA.AL.forEach(function(a,i){var x=el('button','sk-b');x.type='button';x.innerHTML='<i>📁</i>';x.appendChild(el('span',null,a.name));x.onclick=function(){MEDIA.openAlbum(i)};nav.appendChild(x)});
      if(MEDIA.VD.length){var y=el('button','sk-b');y.type='button';y.innerHTML='<i>🎬</i>';y.appendChild(el('span',null,tr('videos')));y.onclick=function(){MEDIA.open('v')};nav.appendChild(y)}}
    if(PF&&scenes.length>1){var gb=el('button','sk-b');gb.type='button';gb.innerHTML='<i>▦</i>';gb.appendChild(el('span',null,tr('scenes')));gb.onclick=function(){openGrid();if(mqS.matches)body.classList.remove('sopen')};nav.insertBefore(gb,nav.firstChild)}
    if(nav.childNodes.length)side.appendChild(nav);
    if(!PF&&scenes.length>1){side.appendChild(el('h5',null,tr('scenes')));var sl=el('div','slist');scenes.forEach(function(o){sl.appendChild(card(o,'sc'))});side.appendChild(sl)}
    var ft=el('div','sft');if(contacts(ft,false))side.appendChild(ft);
    document.body.appendChild(side);stop(side);
    var tg=el('button',null,'‹');tg.id='sTog';tg.type='button';tg.title=tr('scenes');document.body.appendChild(tg);stop(tg);
    tg.onclick=function(){body.classList.toggle('sclosed');tg.textContent=body.classList.contains('sclosed')?'›':'‹';setTimeout(resize,280)};
    if(PF){
      var pc=el('button','pf-c','‹');pc.type='button';pc.setAttribute('aria-label',tr('close'));pc.title=tr('close');
      var po=el('button','pf-o');po.id='pfOpen';po.type='button';po.setAttribute('aria-label',tr('scenes'));po.title=tr('scenes');po.innerHTML='<span></span><span></span><span></span>';
      (ft.parentNode?ft:side).appendChild(pc);document.body.appendChild(po);stop(po);
      pc.onclick=po.onclick=function(){if(mqS.matches)body.classList.toggle('sopen');else tg.click()};
    }
    bL.style.display='';bL.onclick=function(){body.classList.toggle('sopen')};
    $('pano').addEventListener('pointerdown',function(){if(mqS.matches)body.classList.remove('sopen')});
  }
  if(K==='miniaturas'){
    var tb=el('div');tb.id='thumbs';scenes.forEach(function(o){tb.appendChild(card(o,'tc'))});
    document.body.appendChild(tb);stop(tb);
    bL.onclick=function(){body.classList.toggle('tclosed')};bL.title=tr('scenes');
    if(scenes.length<2)body.classList.add('tclosed');
  }
  if(K==='revista'){
    var mt=el('div');mt.id='magT';
    if(B.logo&&B.logo.file){var ml=$('logo');if(ml)mt.appendChild(ml)}
    var tx=el('div');tx.appendChild(el('h1',null,d.name||''));var ms=el('p');tx.appendChild(ms);mt.appendChild(tx);document.body.appendChild(mt);
    var mb=el('div');mb.id='magBar';
    Array.prototype.slice.call($('bar').children).forEach(function(c){
      if(c.id==='ttl'||c.id==='logo')return;
      if(c.id==='bInfo')c.textContent='ⓘ';if(c.id==='bTMenu')c.textContent='▤';
      var w=el('div','mi');w.appendChild(c);var SL={bList:'scenes',bInfo:'info',bPlan:'plan',bPilot:'sTour',bGyro:'gyro',bAuto:'sAuto',bFull:'sFull',bSnd:'sound',bCmp:'sCmp',bShare:'share',bQuiz:'points',bMedia:'media',bMeasure:'measure',bTMenu:'menu'},lb=SL[c.id]?tr(SL[c.id]):(c.title||c.textContent||'');w.appendChild(el('small',null,lb));
      if(c.style.display==='none')w.style.display='none';
      new MutationObserver(function(){w.style.display=c.style.display==='none'?'none':''}).observe(c,{attributes:true,attributeFilter:['style']});
      mb.appendChild(w);
    });
    document.body.appendChild(mb);stop(mb);
    bL.onclick=openGrid;
    var pv0=window.__onGo;window.__onGo=function(o){if(pv0)pv0(o);ms.textContent=nmD(o.data)+(subD(o.data)?' · '+subD(o.data):(I.sub?' · '+I.sub:''))};
  }
  if(K==='empresa'){
    var t=$('ttl');t.textContent='';
    var nm=el('b','enm',I.title||d.name||'');
    var sb=el('button','esc');sb.type='button';sb.innerHTML='<span></span> ▾';sb.onclick=openGrid;
    $('bar').insertBefore(nm,t);$('bar').insertBefore(sb,t);
    bL.style.display='none';
    var so=el('div');so.id='social';if(contacts(so,true)){document.body.appendChild(so);stop(so)}
    var pv1=window.__onGo;window.__onGo=function(o){if(pv1)pv1(o);$('ttl').textContent='';sb.firstChild.textContent=nmD(o.data)};
    if(scenes.length<2)sb.style.display='none';
  }
  var _es=(T.lang!=='en'),L2=function(a,b){return _es?a:b};
  /* ---- Community: portada de galería con todas las escenas ---- */
  if(K==='community'){
    var por=el('div');por.id='portada';
    var ph=el('div','phd');
    if(B.logo&&B.logo.file){var pl=el('img');pl.src=B.logo.file;pl.alt='Logo';ph.appendChild(pl)}
    ph.appendChild(el('h1',null,I.title||d.name||''));
    if(I.sub)ph.appendChild(el('p',null,I.sub));
    if(I.desc)ph.appendChild(el('p','pds',I.desc));
    por.appendChild(ph);
    var pg=el('div','pgrid');scenes.forEach(function(o){pg.appendChild(card(o,'pc'))});por.appendChild(pg);
    var pf=el('div','pft');if(contacts(pf,false))por.appendChild(pf);
    document.body.appendChild(por);stop(por);
    var abrirPortada=function(){por.classList.add('open')};
    por.addEventListener('click',function(e){if(e.target===por)por.classList.remove('open')});
    var cerrar=el('button',null,'✕');cerrar.type='button';cerrar.className='pcx';cerrar.setAttribute('aria-label',tr('close'));
    cerrar.onclick=function(){por.classList.remove('open')};por.appendChild(cerrar);
    bL.onclick=abrirPortada;bL.title=tr('scenes');
    var _cg=closeGrid;closeGrid=function(){_cg();por.classList.remove('open')};
    var primera=true,pvC=window.__onGo;
    window.__onGo=function(o){if(pvC)pvC(o);
      if(primera){primera=false;if(scenes.length>1&&T.portadaAuto!==false)setTimeout(abrirPortada,150)}};
  }
  /* ---- Mini: lo mínimo; miniaturas que se despliegan y flechas grandes ---- */
  if(K==='mini'){
    var mw=el('div');mw.id='minT';
    scenes.forEach(function(o){mw.appendChild(card(o,'tc'))});
    document.body.appendChild(mw);stop(mw);
    body.classList.add('mclosed');
    bL.onclick=function(){body.classList.toggle('mclosed')};bL.title=tr('scenes');
    if(scenes.length>1){
      [['‹','ant','mPrev'],['›','sig','mNext']].forEach(function(p){
        var b2=el('button',null,p[0]);b2.type='button';b2.id=p[2];b2.setAttribute('aria-label',p[1]==='ant'?L2('Escena anterior','Previous scene'):L2('Escena siguiente','Next scene'));
        b2.onclick=function(){ACT({act:'lista',val:p[1]})};document.body.appendChild(b2);stop(b2);
      });
    }
  }
  /* ---- Vehículo: vistas del objeto en una tira inferior con nombre ---- */
  if(K==='vehiculo'){
    var vt=el('div');vt.id='vehT';
    vt.appendChild(el('h1',null,I.title||d.name||''));
    var vs=el('p');vt.appendChild(vs);document.body.appendChild(vt);
    var vb=el('div');vb.id='vehB';
    scenes.forEach(function(o){
      var b3=el('button','vv');b3.type='button';b3.appendChild(el('span',null,nmD(o.data)));
      b3.onclick=function(){go(o.data.id)};marks.push({o:o,e:b3});vb.appendChild(b3);
    });
    document.body.appendChild(vb);stop(vb);
    bL.style.display='none';
    var pvV=window.__onGo;window.__onGo=function(o){if(pvV)pvV(o);vs.textContent=subD(o.data)||I.sub||''};
  }
  /* ---- Flyover: panel de hitos a la izquierda y plano en la esquina ---- */
  if(K==='flyover'){
    var fp=el('aside');fp.id='flyP';
    var fh=el('div','fhd');
    if(B.logo&&B.logo.file){var fl=el('img');fl.src=B.logo.file;fl.alt='Logo';fh.appendChild(fl)}
    fh.appendChild(el('h2',null,I.title||d.name||''));
    if(I.sub)fh.appendChild(el('p',null,I.sub));
    fp.appendChild(fh);
    fp.appendChild(el('h5',null,tr('scenes')));
    var fl2=el('div','flist');
    scenes.forEach(function(o){
      var b4=el('button','fh2');b4.type='button';
      if(o.data.thumb){var fi=el('img');fi.src=o.data.thumb;fi.alt='';fi.loading='lazy';b4.appendChild(fi)}
      var ft2=el('div','ft2');ft2.appendChild(el('b',null,nmD(o.data)));
      if(subD(o.data))ft2.appendChild(el('span',null,subD(o.data)));
      b4.appendChild(ft2);
      b4.onclick=function(){go(o.data.id);if(mqS.matches)body.classList.remove('fopen')};
      marks.push({o:o,e:b4});fl2.appendChild(b4);
    });
    fp.appendChild(fl2);
    var fn=el('div','fnav');
    [proxy('bInfo',tr('info'),'ⓘ'),proxy('bPilot',tr('tour'),'▶'),proxy('bShare',tr('share'),'⤴')].forEach(function(b5){if(b5)fn.appendChild(b5)});
    if(fn.childNodes.length)fp.appendChild(fn);
    document.body.appendChild(fp);stop(fp);
    bL.onclick=function(){body.classList.toggle('fopen')};bL.title=tr('scenes');
    /* el plano queda abierto en la esquina, como mini-mapa */
    if($('bPlan')&&$('bPlan').style.display!=='none'){
      body.classList.add('fmap');
      setTimeout(function(){var p=$('plan');if(!p||p.style.display==='none'||!p.offsetParent)$('bPlan').click()},400);
    }
  }
  /* ---- E-Learning: cabecera con avance y pie con Atrás / Siguiente / Terminar ---- */
  if(K==='elearning'){
    var eh=el('div');eh.id='elH';
    var et=el('div','eht');et.appendChild(el('b',null,I.title||d.name||''));
    var ep=el('span','epc');et.appendChild(ep);eh.appendChild(et);
    var eb=el('div','ebar');var ei=el('i');eb.appendChild(ei);eh.appendChild(eb);
    document.body.appendChild(eh);stop(eh);
    var ef=el('div');ef.id='elF';
    var mk2=function(txt,fn,cls){var b6=el('button',cls||null,txt);b6.type='button';b6.onclick=fn;ef.appendChild(b6);return b6};
    var bAnt=mk2('‹ '+L2('Anterior','Previous'),function(){ACT({act:'lista',val:'ant'})});
    var eLbl=el('span','elb');ef.appendChild(eLbl);
    var bSig=mk2(L2('Siguiente','Next')+' ›',function(){ACT({act:'lista',val:'sig'})});
    var bFin=mk2('✔ '+L2('Terminar','Finish'),function(){if($('bInfo'))$('bInfo').click()},'efin');
    document.body.appendChild(ef);stop(ef);
    bL.onclick=openGrid;
    var vistas={};
    var pvE=window.__onGo;window.__onGo=function(o){
      if(pvE)pvE(o);
      vistas[o.data.id]=1;
      var n=Object.keys(vistas).length,tot=scenes.length||1,i2=scenes.indexOf(o)+1;
      ei.style.width=Math.round(n/tot*100)+'%';
      ep.textContent=n+' / '+tot;
      eLbl.textContent=(i2||1)+' · '+nmD(o.data);
      bAnt.disabled=i2<=1;bSig.disabled=i2>=tot;
      bFin.style.display=n>=tot?'':'none';
    };
  }
  function resize(){viewer.updateSize();if(cmp.v2)cmp.v2.updateSize();if(cmp.on)cmpPos(cmp.x)}
  var pv=window.__onGo;window.__onGo=function(o){if(pv)pv(o);mark(o)};
  resize();addEventListener('resize',function(){setTimeout(resize,50)});
})();

/* ---------- polígonos (lotes, áreas) ---------- */
(function(){
  if(!d.scenes.some(function(s){return s.polyHotspots&&s.polyHotspots.length}))return;
  var NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.id='polyV';$('pano').appendChild(svg);
  var hits=[],hov=null,raf=0;
  function list(){var L=(cur&&cur.data.polyHotspots)||[],gh=window.__grpHid||{};
    return L.filter(function(h){return !(h.grp&&gh[h.grp])}).map(function(h){if(!h._p)h._p=h.pts.map(function(q){return {yaw:q[0],pitch:q[1]}});return {h:h,pts:h._p,hover:h===hov}})}
  function draw(){raf=0;if(!cur)return;hits=G.drawPolys(svg,cur.scene.view(),list())}
  window.__poly=function(){if(!raf)raf=requestAnimationFrame(draw)};
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);hov=null;if(card)card.className='';window.__poly()};
  addEventListener('resize',window.__poly);
  var card=document.createElement('div');card.id='polyC';card.innerHTML='<button type="button" class="px" aria-label="'+tr('close')+'">✕</button><b></b><div class="pd"></div><p></p>';document.body.appendChild(card);stop(card);
  card.querySelector('.px').onclick=function(){card.className=''};
  function at(e){var r=$('pano').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,h=G.polyHit(hits,x,y);
    if(h&&document.body.classList.contains('lh-'+h.estado))h=null;return h}
  var dn=null;
  $('pano').addEventListener('pointerdown',function(e){dn={x:e.clientX,y:e.clientY,t:Date.now()}},true);
  $('pano').addEventListener('pointerup',function(e){
    if(!dn||document.body.classList.contains('measuring'))return;var q=dn;dn=null;
    if(Math.hypot(e.clientX-q.x,e.clientY-q.y)>6||Date.now()-q.t>600||e.target.closest('.hs'))return;
    var h=at(e);if(!h){card.className='';return}
    if(GA)GA('event','poly_click',{title:h.title||''});
    if(h.estado&&LOT){LOT.open(h);return}
    if(h.target&&byId[h.target]){go(h.target);return}
    if(!h.title&&!h.text)return;
    card.querySelector('b').textContent=h.title||'';
    var dd=[];if(h.sup)dd.push(h.sup+(/m/.test(String(h.sup))?'':' m²'));if(h.precio)dd.push(h.precio);
    card.querySelector('.pd').textContent=dd.join(' · ');card.querySelector('p').textContent=h.text||'';
    card.style.left=Math.min(innerWidth-330,Math.max(8,e.clientX+12))+'px';card.style.top=Math.min(innerHeight-160,Math.max(8,e.clientY+12))+'px';
    card.className='open';speak((h.title||'')+'. '+(h.text||''));
  },true);
  $('pano').addEventListener('pointermove',function(e){if(e.pointerType!=='mouse'||e.buttons)return;var h=at(e);$('pano').style.cursor=h?'pointer':'';if(h!==hov){hov=h;window.__poly()}});
})();

/* ---------- destello de lente ---------- */
(function(){
  if(!d.scenes.some(function(s){return s.flare}))return;
  var cv=document.createElement('canvas');cv.id='flare';cv.setAttribute('aria-hidden','true');$('pano').appendChild(cv);
  var g=cv.getContext('2d'),raf=0,dpr=Math.min(2,window.devicePixelRatio||1);
  function draw(){
    raf=0;var W=cv.clientWidth,H=cv.clientHeight;if(cv.width!==Math.round(W*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    var f=cur&&cur.data.flare;if(!f)return;var p=cur.scene.view().coordinatesToScreen(f);if(!p)return;
    var cx=W/2,cy=H/2,dx=cx-p.x,dy=cy-p.y,dist=Math.hypot(dx,dy),diag=Math.hypot(W,H)/2;if(dist>diag*1.25)return;
    var k=Math.max(0,1-dist/(diag*1.25)),R=Math.min(W,H);
    var gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,R*.45);gr.addColorStop(0,'rgba(255,250,235,'+(.85*k)+')');gr.addColorStop(.12,'rgba(255,236,190,'+(.45*k)+')');gr.addColorStop(1,'rgba(255,220,160,0)');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(255,240,210,'+(.25*k)+')';g.lineWidth=1.5;g.beginPath();g.moveTo(p.x-R*.35,p.y);g.lineTo(p.x+R*.35,p.y);g.stroke();
    [[.35,.035,'255,200,120',.25],[.6,.02,'140,200,255',.3],[.85,.06,'200,255,200',.12],[1.25,.09,'255,170,120',.10],[1.6,.03,'170,160,255',.22],[1.9,.12,'255,220,170',.07]].forEach(function(a){
      var x=p.x+dx*a[0]*2/1.9,y=p.y+dy*a[0]*2/1.9,r=R*a[1];var q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba('+a[2]+','+(a[3]*k)+')');q.addColorStop(.7,'rgba('+a[2]+','+(a[3]*k*.6)+')');q.addColorStop(1,'rgba('+a[2]+',0)');g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,6.283);g.fill()});
  }
  window.__flare=function(){if(!raf)raf=requestAnimationFrame(draw)};
  var prev=window.__onGo;window.__onGo=function(o){if(prev)prev(o);window.__flare()};
  addEventListener('resize',window.__flare);
})();

/* ---------- controles del video 360 ---------- */
(function(){
  if(!scenes.some(function(o){return o.vid}))return;
  var box=document.createElement('div');box.id='vid360';
  var bp=document.createElement('button'),bs=document.createElement('button');bp.type=bs.type='button';box.appendChild(bp);box.appendChild(bs);document.body.appendChild(box);stop(box);
  function ui(o){var v=o&&o.vid;box.className=v?'show':'';if(!v)return;bp.textContent=v.v.paused?'▶':'❚❚';bs.style.display=o.data.video360.sound?'':'none';bs.textContent=v.v.muted?'🔇':'🔊'}
  window.__vidUI=ui;
  bp.onclick=function(){if(!cur||!cur.vid)return;if(cur.vid.v.paused)cur.vid.play();else cur.vid.pause();ui(cur)};
  bs.onclick=function(){if(!cur||!cur.vid)return;cur.vid.v.muted=!cur.vid.v.muted;if(!cur.vid.v.muted)cur.vid.play();ui(cur)};
  scenes.forEach(function(o){if(o.vid){o.vid.v.addEventListener('play',function(){if(cur===o)ui(o)});o.vid.v.addEventListener('pause',function(){if(cur===o)ui(o)})}});
})();

/* ---------- entrada desde arriba (efecto planeta) ---------- */
function intro(o){
  var v=o.scene.view(),p=o.data.initialViewParameters;
  v.setParameters({yaw:p.yaw-Math.PI/2,pitch:Math.PI/2-0.02,fov:Math.PI*0.62});
  setTimeout(function(){if(cur===o)o.scene.lookTo(p,{transitionDuration:3800})},T.splash?Math.max(1600,(+T.splashMin||0)*1000+400):500);
}

/* ---------- modo kiosco: vuelve al inicio tras inactividad ---------- */
(function(){
  var ms=(+T.idleSecs||0)*1000;if(!ms||!scenes.length)return;var last=Date.now();
  ['pointerdown','keydown','wheel','touchstart','mousemove'].forEach(function(e){document.addEventListener(e,function(){last=Date.now()},{passive:true,capture:true})});
  setInterval(function(){
    if(Date.now()-last<ms)return;last=Date.now();
    var bp=$('bPilot');if(bp&&bp.className==='on')return;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    ['lotW','polyC'].forEach(function(id){var e=$(id);if(e)e.className=''});
    var first=scenes[0];go(first.data.id);if(M3P.h)m3pAbrir();else if(T.intro==='planeta')intro(first);
    if(T.pilotStart&&window.setPilot)setTimeout(function(){window.setPilot(true)},T.intro==='planeta'?4500:800);
  },5000);
})();

/* ---------- contraseña simple (protección débil, solo en el navegador) ---------- */
function startTour(){
  if(scenes.length){var lp=linkParams();applyLink(lp,true);setAuto(on);
    if(M3P.h&&!(lp.escena||lp.scene||lp.media))m3pAbrir();
    else if(T.intro==='planeta'&&lp.yaw==null&&cur)intro(cur)}
  if(T.pilotStart&&window.setPilot)window.setPilot(true);
  if(/^(alum|radial|aro|contorno|neon|cuadro|solido)$/.test(T.barStyle||''))document.body.setAttribute('data-bs',T.barStyle);
  if(window.__tmAuto)setTimeout(window.__tmAuto,900);
  if(M3T.h)setTimeout(m3tPrep,1200);   /* precarga el modelo para las transiciones */
}
(function(){
  var K=T.pass;
  if(!K||!K.hash){startTour();return}
  var ok=false;try{ok=sessionStorage.getItem('gm_'+K.hash)==='1'}catch(e){}
  if(ok){startTour();return}
  var g=document.createElement('div');g.id='gate';
  g.innerHTML='<form><h2></h2><div style="opacity:.8;font-size:13px">'+tr('pw')+'</div><input type="password" id="gPw" placeholder="'+tr('pwIn')+'" autocomplete="off" aria-label="'+tr('pwIn')+'"><div class="er" id="gEr"></div><button type="submit">'+tr('enter')+'</button></form>';
  g.querySelector('h2').textContent=d.name||'Tour 360°';
  document.body.appendChild(g);
  g.querySelector('form').onsubmit=function(e){
    e.preventDefault();
    if(G.sha256(K.salt+$('gPw').value)===K.hash){try{sessionStorage.setItem('gm_'+K.hash,'1')}catch(x){}g.remove();startTour()}
    else{$('gEr').textContent=tr('pwBad');$('gPw').select()}
  };
  setTimeout(function(){$('gPw').focus()},50);
})();
/* aplica la tabla (estado, superficies, precio, observaciones) a los polígonos y lotes del tour, buscando por título */
function aplicarLotes(t){
  var SE=window.SkinEngine,por=t&&t.por;if(!SE||!por)return;
  function pick(r,pre){var ks=Object.keys(r);for(var i=0;i<pre.length;i++)for(var j=0;j<ks.length;j++)if((ks[j]===pre[i]||ks[j].indexOf(pre[i])===0)&&r[ks[j]]!=='')return [ks[j],r[ks[j]]];return null}
  d.scenes.forEach(function(sc){(sc.polyHotspots||[]).concat(sc.loteHotspots||[]).forEach(function(h){
    var r=por[SE.normLote(h.title||'')];if(!r)return;
    var k=SE.normEstado(r.estado);if(G.LOTE[k])h.estado=k;
    var su=pick(r,['superficie_util','util','sup']),to=pick(r,['superficie_total','total']),pr=pick(r,['precio','valor']),ob=pick(r,['observaciones','detalle','nota','descripcion']);
    if(su)h.sup=su[1];
    h.precio=(h.estado==='disponible'&&pr)?pr[1]+(/uf/.test(pr[0])&&!/uf/i.test(pr[1])?' UF':''):undefined;
    var tx=[];if(to)tx.push((LANG==='en'?'Total area: ':'Superficie total: ')+to[1]+(/m/.test(to[1])?'':' m²'));if(ob)tx.push(ob[1]);
    if(tx.length)h.text=tx.join('\n');
  })});
  if(LOT&&LOT.refresh)LOT.refresh();
  if(window.__poly)window.__poly();
}

/* ---------- motor de skins (T.skinEngine: skin en JSON, ver skin-engine.js) ---------- */
(function(){
  var SK=T.skinEngine,SE=window.SkinEngine;
  if(!SK||!SE)return;
  var inst=null,host;
  try{
    host=document.createElement('div');host.id='seHost';host.style.cssText='position:fixed;inset:0;z-index:30;pointer-events:none';document.body.appendChild(host);
    inst=SE.render(SK,host,{device:isMobSkin()?'mobile':'desktop',
    onVariable:function(n,v){var m=/^filtro\.([a-z][a-z0-9_]*)$/.exec(n);if(m)document.body.classList.toggle('lh-'+m[1],!!v)},
    onTabla:function(n,t,decl){if(decl&&decl.aplicarA==='lotes')aplicarLotes(t)},
    onAction:function(a){
      if(a.accion==='irAEscena'){
        var id=a.escena==='inicio'&&d.scenes[0]?d.scenes[0].id:a.escena;
        if(!byId[id])return;
        go(id);
        var yw=parseFloat(a.yaw),pt=parseFloat(a.pitch),fv=parseFloat(a.fov);
        if(isFinite(yw)||isFinite(pt)||isFinite(fv)){var p={},R=Math.PI/180;if(isFinite(yw))p.yaw=yw*R;if(isFinite(pt))p.pitch=pt*R;if(isFinite(fv))p.fov=fv*R;byId[id].scene.view().setParameters(p)}
      }
      else if(a.accion==='eventoGA4'&&GA){GA('event',String(a.nombre||'skin_evento').replace(/[^\w]/g,'_').slice(0,40),{valor:a.valor==null?'':String(a.valor).slice(0,100)})}
      else if(a.accion==='comandoVisor')seComando(a.comando);
      else if(a.accion==='menuTour'&&TMENU){var L=TMENU.L,m=null;if(typeof a.etiqueta==='string')L.forEach(function(x){if(!m&&x.label===a.etiqueta)m=x});if(!m&&a.item>=0)m=L[a.item|0];if(m)RUNM(m)}
      else if(a.accion==='reproducirAudio')seAudio(a,true);
      else if(a.accion==='pausarAudio')seAudio(a,false);
      else if(a.accion==='controlVideo')seVideo(a);
    }});
  }catch(e){if(window.console)console.error('Skin con motor no cargado:',e&&e.message||e);if(host&&host.parentNode)host.parentNode.removeChild(host);return}
  /* comandos del visor: reutilizan sus botones aunque la interfaz nativa esté oculta */
  /* «?»: lista cada botón del skin con su nombre (el que se le puso en el diseñador) */
  function seAyuda(){
    var L=[];(function rec(N){(N||[]).forEach(function(n){
      if((n.tipo==='boton'||n.tipo==='icono')&&n.nombre&&n.visible!==false&&n.eventos&&n.eventos.alClic&&n.eventos.alClic.length&&!/^(Cerrar|Espacio)/.test(n.nombre))L.push((n.texto&&n.tipo==='boton'?n.texto+'  ':'')+n.nombre);rec(n.hijos)})})(SK.arbol);
    var w=txtWin();w.querySelector('h3').textContent='¿Qué hace cada botón?';w.querySelector('p').textContent=L.join('\n');w.querySelector('p').style.whiteSpace='pre-line';w.className='open';
  }
  function seComando(c){
    var ids={info:'bInfo',plano:'bPlan',recorrido:'bPilot',compartir:'bShare',giroscopio:'bGyro',autorrotar:'bAuto',pantallaCompleta:'bFull',sonido:'bSnd',comparar:'bCmp',medios:'bMedia',escenas:'bList'};
    if(c==='guia'){if(window.__guia)window.__guia.iniciar(0);return}
    if(c==='informe'){if(window.__informe)window.__informe.abrir();return}
    if(c==='modelo3d'){if(window.__m3p)window.__m3p();return}
    if(c==='ocultarPuntos'){document.body.classList.toggle('sinPuntos');return}
    if(c==='ayuda'){seAyuda();return}
    /* botonera tipo 3DVista: sobre el modelo principal mueve su cámara; sobre una foto o panorámica, la vista */
    var NAV={arriba:['vUp',0,-1,1],abajo:['vDown',0,1,1],izquierda:['vLeft',-1,0,1],derecha:['vRight',1,0,1],acercar:['vIn',0,0,0.85],alejar:['vOut',0,0,1.18]};
    var m3=document.body.classList.contains('m3p');
    if(NAV[c]){var n=NAV[c];if(m3&&window.__m3dNav){window.__m3dNav(n[0],n[3]===1?12:4);return}
      if(!cur)return;var vw=cur.scene.view(),pp=vw.parameters(),R=Math.PI/18;vw.setParameters({yaw:pp.yaw+n[1]*R,pitch:pp.pitch+n[2]*R,fov:pp.fov*n[3]});return}
    if(c==='centrar'){if(m3&&window.__m3dIrVista){window.__m3dIrVista('*');return}if(cur)cur.scene.view().setParameters(cur.data.initialViewParameters);return}
    if(c==='vistas'){var bw=document.getElementById('bM3Vistas');if(m3&&bw)bw.click();return}
    if(c==='medir'){var mm=m3&&document.querySelector('#m3d .m3M');if(mm){mm.click();return}var bm=document.getElementById('bMeasure');if(bm)bm.click();return}
    if(c==='avance'){var pa=document.getElementById(cmp.on?'cmpP':'tlPlay');if(pa)pa.click();return}
    if(c==='anterior'||c==='siguiente'){if(!scenes.length)return;var i=Math.max(0,scenes.indexOf(cur)),j=(i+(c==='siguiente'?1:-1)+scenes.length)%scenes.length;go(scenes[j].data.id);return}
    var b=ids[c]&&document.getElementById(ids[c]);if(b)b.click();
  }
  /* audio: una pista por archivo; pausarAudio sin audio pausa todas */
  var AUD={};
  function seAudio(a,play){
    var u=String(a.audio||'').trim();
    if(!play){Object.keys(AUD).forEach(function(k){if(!u||k===u)AUD[k].pause()});return}
    if(!SE.safeSrc(u))return;
    var au=AUD[u]||(AUD[u]=new Audio(u));au.loop=a.bucle===true;var v=parseFloat(a.volumen);if(isFinite(v))au.volume=Math.max(0,Math.min(1,v));
    if(a.reiniciar===true)au.currentTime=0;var pr=au.play();if(pr&&pr.catch)pr.catch(function(){});
  }
  /* video: actúa sobre los videos de la página (o los de la etiqueta/clase indicada en "video") */
  function seVideo(a){
    var q=String(a.video||'').trim(),L=Array.prototype.slice.call(document.querySelectorAll('video')).filter(function(v){return !q||v.id===q||v.classList.contains(q)||v.getAttribute('data-video')===q});
    L.forEach(function(v){var m=a.modo||'alternar';
      if(m==='reproducir'||(m==='alternar'&&v.paused)){var pr=v.play();if(pr&&pr.catch)pr.catch(function(){})}
      else if(m==='pausar'||m==='alternar')v.pause();
      else if(m==='silenciar')v.muted=true;else if(m==='sonido')v.muted=false});
  }
  /* datos del tour y lista de escenas para {{tour.*}}, menu y miniaturas */
  try{var I0=d.info||{};inst.tour({nombre:I0.title||d.name||'',subtitulo:I0.sub||'',descripcion:I0.desc||'',logo:B&&B.logo&&B.logo.file||''})}catch(e){}
  inst.escenas(scenes.map(function(o){return {id:o.data.id,titulo:nmD(o.data),miniatura:o.data.thumb||'',etiquetas:o.data.tags||[]}}));
  if(inst.menuTour)inst.menuTour(TMENU?TMENU.L.map(function(m){return {titulo:m.label,icono:m.icon||''}}):[]);
  /* el skin puede reemplazar la interfaz nativa (barra, lista y distribuciones de skin) */
  if(SK.interfazVisor==='ocultar'||SK.interfazVisor==='ocultarTodo'){var sti=document.createElement('style');sti.textContent='#bar,#list,#side,#sTog,#pfOpen,#thumbs,#magT,#magBar,#social,#portada{display:none!important}';document.head.appendChild(sti);document.body.classList.add('se-solo')}
  /* «ocultarTodo»: el skin trae también la botonera (▲▼◄► + − 3D 👁 📏), como el skin base de 3DVista */
  if(SK.interfazVisor==='ocultarTodo'){var st2=document.createElement('style');st2.textContent='#vc,#m3dV,#tmDD,#m3d.principal .mhd{display:none!important}';var cpT=SK.tema&&SK.tema.colorPrimario;if(cpT&&/^#[0-9a-f]{3,8}$/i.test(cpT))document.documentElement.style.setProperty('--v-acc',cpT);document.head.appendChild(st2);document.body.classList.add('se-todo')}
  function hayLeyenda(L){return (L||[]).some(function(n){return n.tipo==='leyenda'||hayLeyenda(n.hijos)})}
  /* los colores de estado de la leyenda del skin mandan sobre los de fábrica (polígonos, fichas y leyenda) */
  (function col(L){(L||[]).forEach(function(n){if(n.tipo==='leyenda'&&Array.isArray(n.estados))n.estados.forEach(function(e){if(e&&G.LOTE[e.clave]&&/^#[0-9a-f]{6}$/i.test(e.color||''))G.LOTE[e.clave].c=e.color});col(n.hijos)})})(SK.arbol);
  if(window.__poly)window.__poly();
  if(hayLeyenda(SK.arbol)){var bl=document.getElementById('lotL');if(bl)bl.style.display='none';var st=document.createElement('style');st.textContent='#lotL{display:none!important}';document.head.appendChild(st)}
  function dev(){inst.setDevice(isMobSkin()?'mobile':'desktop')}
  addEventListener('resize',dev);addEventListener('orientationchange',function(){setTimeout(dev,250)});
  function hook(o){if(!o||!o.data)return;inst.escena({id:o.data.id,titulo:nmD(o.data),indice:scenes.indexOf(o)+1,etiquetas:o.data.tags||[]})}
  var pv=window.__onGo;window.__onGo=function(o){if(pv)pv(o);hook(o)};
  if(cur)hook(cur);
  /* Plantilla GEOMAV: la cortina del comparador se abre sola en las tomas con fechas (como el skin base de 3DVista); 🧹 la cierra */
  if(SK.interfazVisor==='ocultarTodo'){
    var autoCmp=function(o){if(!o||cmp.on||document.body.classList.contains('m3p')||cmpOpts(o).length<2)return;setTimeout(function(){if(cur===o&&!cmp.on&&!document.body.classList.contains('m3p'))cmpOn()},120)};
    var pv3=window.__onGo;window.__onGo=function(o){if(pv3)pv3(o);autoCmp(o)};autoCmp(cur);
  }
  window.__skinEngine=inst;   /* acceso para pruebas automáticas */
})();
})();

