"""Prueba de render en navegador real. Uso: python3 dom_test.py  (levanta un servidor local solo para la prueba)"""
import http.server, threading, functools, os, sys, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))   # editor-360
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/tests/skin-engine/demo.html'
out = os.environ.get('OUT', '/tmp'); fails = []
def check(c, msg):
    print(('OK   ' if c else 'FALLA'), msg)
    if not c: fails.append(msg)
def box(pg, id):
    return pg.evaluate("id=>{const r=document.querySelector('[data-se=\"'+id+'\"]').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}", id)

with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    # --- escritorio
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_selector('[data-se="panel-izq"]')
    check(pg.evaluate('__inst.device') == 'desktop', 'auto detecta escritorio a 1280 px')
    bp = box(pg, 'panel-izq'); check(abs(bp['x']) < 1 and abs(bp['h'] - 720) < 2 and abs(bp['w'] - 1280 * .22) < 2, f'panel izquierdo 22% x 100% ({bp})')
    check(pg.inner_text('[data-se="titulo"]') == 'Alto Las Cruces', 'texto interpola {{titulo}}')
    check(pg.inner_text('[data-se="estado"]') == 'Estado: Disponible', 'texto interpola estado')
    bl = box(pg, 'logo'); check(abs(bl['x'] + bl['w'] - (1280 - 16)) < 2, f'logo anclado der-abajo ({bl})')
    pg.screenshot(path=f'{out}/skin_desktop.png')
    pg.click('[data-se="btn-contacto"]')
    check(pg.inner_text('[data-se="estado"]') == 'Estado: Reservado', 'clic en botón → fijarVariable actualiza el texto')
    pg.click('[data-se="btn-menu"]')
    check(pg.evaluate('document.querySelector(\'[data-se="panel-izq"]\').hidden') is True, 'clic en ícono → alternarVariable oculta el panel')
    pg.click('[data-se="btn-menu"]')
    check(pg.evaluate('document.querySelector(\'[data-se="panel-izq"]\').hidden') is False, 'segundo clic lo muestra otra vez')
    pg.evaluate('__inst.setActive("btn-contacto", true)')
    bg = pg.evaluate('getComputedStyle(document.querySelector(\'[data-se="btn-contacto"]\')).backgroundColor')
    check(bg == 'rgb(255, 212, 0)', f'estado activo cambia el fondo ({bg})')
    # --- cambio en vivo a móvil (herencia)
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(200)
    check(pg.evaluate('__inst.device') == 'mobile', 'al achicar a 390 px cambia a móvil sin recargar')
    bm = box(pg, 'panel-izq'); check(abs(bm['w'] - 390) < 2 and abs(bm['h'] - 320) < 2 and abs(bm['y'] + bm['h'] - 800) < 2, f'móvil: panel abajo 100% x 40% ({bm})')
    pad = pg.evaluate('getComputedStyle(document.querySelector(\'[data-se="panel-izq"]\')).paddingLeft')
    gap = pg.evaluate('getComputedStyle(document.querySelector(\'[data-se="panel-izq"]\')).rowGap')
    check(pad == '16px' and gap == '8px', f'móvil HEREDA relleno y espacio de escritorio ({pad}, {gap})')
    bt = box(pg, 'btn-menu'); check(abs(bt['x'] + bt['w'] - (390 - 12)) < 2, f'móvil: botón menú pasa a der-arriba ({bt})')
    pg.screenshot(path=f'{out}/skin_mobile.png')
    # --- seguridad
    check(not errs, f'sin errores de consola/JS ({errs})')
    # XSS y entradas hostiles
    r = pg.evaluate("""()=>{
      const bad={skin:{id:'x'},tema:{colorPrimario:'red;}body{display:none}'},variables:{v:{valor:'<img src=x onerror=window.__pwn=1>'}},
        arbol:[{id:'t',tipo:'texto',contenido:'{{v}}',estilo:{fondo:'url(javascript:window.__pwn=2)'}},
               {id:'i',tipo:'imagen',origen:'javascript:window.__pwn=3'},
               {id:'b',tipo:'boton',texto:'x'}]};
      const h=document.createElement('div');document.body.appendChild(h);
      const s=SkinEngine.render(bad,h,{device:'desktop'});
      s.find('b').click();
      return {pwn:window.__pwn||0, hayImg:!!h.querySelector('t img'), txt:s.find('t').textContent, src:s.find('i').getAttribute('src'),
              bodyVisible:getComputedStyle(document.body).display!=='none', imgs:h.querySelectorAll('[data-se=t] img').length}}""")
    check(r['pwn'] == 0 and r['imgs'] == 0 and r['src'] is None and r['bodyVisible'], f'entradas hostiles no ejecutan nada ni rompen la página ({r})')
    check(pg.evaluate("(()=>{try{SkinEngine.render({skin:{id:'x'},arbol:[{id:'a',tipo:'texto',eventos:{alClic:[{accion:'evalJS',codigo:'window.__pwn=4'}]}}]},document.body);return false}catch(e){return /acción desconocida/.test(e.message)&&!window.__pwn}})()"), 'acción desconocida (evalJS) se rechaza al validar, antes de dibujar nada')
    check(pg.evaluate("(()=>{try{SkinEngine.render({skin:{id:'x'},arbol:[{id:'a',tipo:'html'}]},document.body);return false}catch(e){return /no soportado/.test(e.message)}})()"), 'skin inválido lanza error claro y no dibuja')

    # ================= FASE 2 =================
    pg2 = b.new_page(viewport={'width': 1280, 'height': 720}); e2 = []
    pg2.on('pageerror', lambda e: e2.append(str(e)))
    pg2.add_init_script("window.__opened=[];window.open=function(u,t,f){window.__opened.push([u,t,f]);return null};")
    pg2.goto(URL); pg2.wait_for_selector('[data-se="panel-izq"]')
    hid = lambda id: pg2.evaluate('id=>document.querySelector(\'[data-se="\'+id+\'"]\').hidden', id)
    check(hid('ventana-info') is True, 'F2 ventana arranca cerrada')
    check(hid('aviso') is True, 'F2 visible:false oculta el aviso')
    pg2.click('[data-se="btn-info"]')
    check(hid('ventana-info') is False, 'F2 abrirVentana la muestra')
    check(pg2.evaluate('!!document.querySelector(\'[data-se-bd="ventana-info"]\') && !document.querySelector(\'[data-se-bd="ventana-info"]\').hidden'), 'F2 ventana modal muestra el fondo oscuro')
    check(pg2.inner_text('[data-se="ventana-info"] .se-tit') == 'Alto Las Cruces', 'F2 título de ventana interpola variables')
    bw = box(pg2, 'ventana-info'); check(abs(bw['x'] + bw['w'] / 2 - 640) < 2 and abs(bw['y'] + bw['h'] / 2 - 360) < 2, f'F2 ventana centrada por defecto ({bw})')
    pg2.keyboard.press('Escape')
    check(hid('ventana-info') is True, 'F2 Escape cierra la ventana')
    pg2.click('[data-se="btn-info"]'); pg2.click('[data-se-bd="ventana-info"]', position={'x': 5, 'y': 5})
    check(hid('ventana-info') is True, 'F2 clic en el fondo cierra la ventana')
    pg2.click('[data-se="btn-info"]'); pg2.click('[data-se="ventana-info"] .se-x')
    check(hid('ventana-info') is True, 'F2 botón ✕ cierra la ventana')
    # acción si + mostrar por etiqueta + esperar + ocultar
    pg2.click('[data-se="btn-contacto"]')
    check(hid('aviso') is False, 'F2 si(condición) → mostrar por etiqueta')
    check(pg2.inner_text('[data-se="aviso"]') == 'Estado actualizado: Reservado', 'F2 el aviso lee la variable ya cambiada')
    pg2.wait_for_timeout(700)
    check(hid('aviso') is True, 'F2 esperar 400 ms y luego ocultar por etiqueta')
    # WhatsApp
    pg2.click('[data-se="btn-wsp"]')
    op = pg2.evaluate('window.__opened')
    check(len(op) == 1 and op[0][0] == 'https://wa.me/56984867813?text=Hola%2C%20consulto%20por%20Alto%20Las%20Cruces' and 'noopener' in op[0][2], f'F2 WhatsApp: número limpio + mensaje interpolado ({op})')
    # el visor avisa de la escena
    pg2.evaluate('__inst.escena({id:"norte",titulo:"Vista Norte",indice:2})')
    check(pg2.evaluate('__inst.get("escena.titulo")') == 'Vista Norte' and pg2.evaluate('__inst.get("ultimaEscena")') == 'Vista Norte', 'F2 escena() actualiza {{escena.*}} y dispara alEntrarEscena')
    pg2.click('[data-se="btn-info"]')
    check('Última escena vista: Vista Norte' in pg2.inner_text('[data-se="ventana-info"]'), 'F2 la ventana muestra la variable fijada por el evento de escena')
    check(not e2, f'F2 sin errores JS ({e2})')

    # acciones delegadas, condiciones y límites (skin propio)
    r = pg2.evaluate("""()=>new Promise(res=>{
      const got=[];const h=document.createElement('div');h.style.cssText='position:fixed;inset:0';document.body.appendChild(h);
      const s=SkinEngine.render({skin:{id:'t'},variables:{n:{valor:0},modo:{valor:'a'}},
        eventos:{alCargarTour:[{accion:'irAEscena',escena:'inicio'},{accion:'irAEscena',escena:'x',cuando:"{{modo == 'b'}}"},
                               {accion:'eventoGA4',nombre:'cargado',valor:'{{modo}}'}],
                 alCambiarVariable:[{accion:'fijarVariable',variable:'n',valor:1}]},
        arbol:[{id:'a',tipo:'texto',contenido:'x'}]},h,{device:'desktop',onAction:a=>got.push(a)});
      s.set('modo','b');                          // alCambiarVariable → fija n (y no entra en bucle)
      // bucle infinito: cada cambio de variable cambia otra
      const l=SkinEngine.render({skin:{id:'l'},variables:{p:{valor:0},q:{valor:0}},
        eventos:{alCambiarVariable:[{accion:'alternarVariable',variable:'p'},{accion:'alternarVariable',variable:'q'}]},
        arbol:[{id:'a',tipo:'texto',contenido:'x'}]},h,{device:'desktop'});
      l.set('p',5);
      // prototype pollution
      s.set('__proto__.pwn',1);s.set('a.constructor.prototype.pwn',1);
      res({got,n:s.get('n'),pwn:({}).pwn||0,loopOk:true});
    })""")
    check(r['got'][0]['escena'] == 'inicio' and r['got'][1]['accion'] == 'eventoGA4' and r['got'][1]['valor'] == 'a' and len(r['got']) == 2, f'F2 acciones del visor se delegan, "cuando" filtra, params interpolados ({r["got"]})')
    check(r['n'] == 1, 'F2 alCambiarVariable se dispara')
    check(r['pwn'] == 0, 'F2 rutas de variable con __proto__/constructor se rechazan')
    check(r['loopOk'], 'F2 un bucle alCambiarVariable ↔ variable se corta solo (no cuelga la página)')

    # inactividad
    ri = pg2.evaluate("""()=>new Promise(res=>{
      const h=document.createElement('div');document.body.appendChild(h);let n=0;
      const s=SkinEngine.render({skin:{id:'i'},eventos:{alInactividad:{segundos:1,acciones:[{accion:'irAEscena',escena:'inicio'}]}},arbol:[{id:'a',tipo:'texto',contenido:'x'}]},h,{device:'desktop',onAction:()=>n++});
      setTimeout(()=>{const a=n;document.dispatchEvent(new Event('pointermove'));setTimeout(()=>{res({a,b:n});s.destroy()},300)},1300)})""")
    check(ri['a'] == 1 and ri['b'] == 1, f'F2 alInactividad se dispara una vez y se rearma con actividad ({ri})')
    # destroy limpia temporizadores/escuchas
    rd = pg2.evaluate("""()=>{const h=document.createElement('div');document.body.appendChild(h);let n=0;
      const s=SkinEngine.render({skin:{id:'d'},eventos:{alInactividad:{segundos:1,acciones:[{accion:'irAEscena',escena:'x'}]}},arbol:[{id:'a',tipo:'texto',contenido:'x'}]},h,{device:'desktop',onAction:()=>n++});
      s.destroy();return new Promise(r=>setTimeout(()=>r(n),1300))}""")
    check(rd == 0, 'F2 destroy() cancela los temporizadores')
    check(not e2, f'F2 sin errores JS al final ({e2})')

    # ================= FASE 4: tablas CSV y leyenda =================
    pg4 = b.new_page(viewport={'width': 1280, 'height': 720}); e4 = []
    pg4.on('pageerror', lambda e: e4.append(str(e)))
    pg4.goto(URL); pg4.wait_for_selector('[data-se="panel-izq"]')
    csv1 = open(os.path.join(os.path.dirname(__file__), 'lotes.csv'), encoding='utf8').read()
    lotes_skin = json.load(open(os.path.join(os.path.dirname(__file__), 'lotes.skin.json'), encoding='utf8'))
    pg4.evaluate("""([skin,csv])=>{
      window.__csv=csv;window.__calls=0;window.__fail=false;window.__tablas=[];
      const h=document.createElement('div');h.id='h4';h.style.cssText='position:fixed;inset:0';document.body.appendChild(h);
      window.__s4=SkinEngine.render(skin,h,{device:'desktop',
        fetch:(u,o)=>{window.__calls++;window.__lastOpts=o;return window.__fail?Promise.reject(new Error('sin red')):Promise.resolve({ok:true,text:()=>Promise.resolve(window.__csv)})},
        onTabla:(n,t,d)=>window.__tablas.push([n,t.total,d.aplicarA])})}""", [lotes_skin, csv1])
    pg4.wait_for_timeout(300)
    chips = lambda: pg4.evaluate("Array.from(document.querySelectorAll('#h4 [data-tipo=leyenda] button')).filter(b=>!b.hidden).map(b=>b.textContent)")
    check(chips() == ['2 Disponible', '1 Reservado', '2 Vendido'], f'F4 leyenda con conteos desde el CSV ({chips()})')
    check(pg4.inner_text('#h4 [data-se="titulo"]') == 'Parcela N6 Alto Las Cruces · 5 lotes', 'F4 {{lotes.total}} sale de la tabla (la fila vacía se ignora)')
    check(pg4.evaluate('__tablas')[0] == ['lotes', 5, 'lotes'], 'F4 onTabla avisa al visor con los datos y aplicarA')
    check(pg4.evaluate('__lastOpts.credentials') == 'omit' and pg4.evaluate('__lastOpts.cache') == 'no-store', 'F4 la petición no envía cookies y no usa caché')
    check(pg4.inner_text('#h4 [data-se="estado-carga"]').startswith('Tabla: ok'), 'F4 estado de carga visible: ok')
    # filtro desde la leyenda
    pg4.click('#h4 [data-clave="vendido"]')
    check(pg4.evaluate('__s4.get("filtro.vendido")') is True and pg4.evaluate("document.querySelector('#h4 [data-clave=vendido]').hasAttribute('data-off')"), 'F4 clic en la leyenda activa el filtro (variable filtro.vendido) y marca el botón')
    pg4.click('#h4 [data-clave="vendido"]')
    check(not pg4.evaluate('__s4.get("filtro.vendido")'), 'F4 segundo clic lo desactiva')
    # recarga en vivo: cambia el Sheet
    pg4.evaluate('window.__csv=window.__csv.replace("Lote 2,Disponible","Lote 2,Vendido").replace("Lote 3,Reservado","Lote 3,Disponible")')
    pg4.evaluate('__s4.recargar("lotes")'); pg4.wait_for_timeout(200)
    check(chips() == ['2 Disponible', '3 Vendido'], f'F4 al cambiar el Sheet y recargar, la leyenda se actualiza; "Reservado" sin lotes se oculta ({chips()})')
    # sin red: se conserva lo último y se avisa
    pg4.evaluate('window.__fail=true;__s4.recargar("lotes")'); pg4.wait_for_timeout(200)
    check(chips() == ['2 Disponible', '3 Vendido'] and pg4.inner_text('#h4 [data-se="estado-carga"]').startswith('Tabla: cache'), 'F4 sin red conserva los últimos datos (estado "cache")')
    # copia guardada: un segundo arranque sin red muestra los datos al instante
    r = pg4.evaluate("""()=>new Promise(res=>{
      window.__s4.destroy();window.__fail=true;
      const h=document.createElement('div');document.body.appendChild(h);
      const s=SkinEngine.render(window.__s4skin||JSON.parse(localStorage.getItem('x')||'null')||arguments[0],h,{});res(0)})""") if False else None
    r = pg4.evaluate("""(skin)=>new Promise(res=>{
      window.__s4.destroy();window.__fail=true;
      const h=document.createElement('div');document.body.appendChild(h);
      const s=SkinEngine.render(skin,h,{device:'desktop',fetch:()=>Promise.reject(new Error('sin red'))});
      res({total:s.get('lotes.total'),estado:s.get('lotes.estado')});s.destroy()})""", lotes_skin)
    check(r['total'] == 5 and r['estado'] == 'cache', f'F4 arranque sin red: usa la copia guardada en el dispositivo ({r})')
    # refresco automático
    ra = pg4.evaluate("""(skin)=>new Promise(res=>{
      localStorage.clear();window.__fail=false;let n=0;
      const sk=JSON.parse(JSON.stringify(skin));sk.variables.lotes.refresco=15;
      const h=document.createElement('div');document.body.appendChild(h);
      const s=SkinEngine.render(sk,h,{device:'desktop',fetch:()=>{n++;return Promise.resolve({ok:true,text:()=>Promise.resolve('Lote,Estado\\nLote 1,Vendido')})}});
      setTimeout(()=>{const a=n;s.destroy();res({a})},400)})""", lotes_skin)
    check(ra['a'] == 1, f'F4 una sola descarga al abrir (el refresco de 15 s no se dispara de más) ({ra})')
    # datos hostiles
    rh = pg4.evaluate("""()=>new Promise(res=>{
      const h=document.createElement('div');document.body.appendChild(h);
      const skin={skin:{id:'h'},variables:{t:{tipo:'tabla',fuente:'csv:https://x.cl/a.csv',aplicarA:'lotes'}},arbol:[{id:'l',tipo:'leyenda',tabla:'t',estados:[{clave:'vendido',etiqueta:'<img src=x onerror=window.__pwn5=1>',color:'red;x:y'}]},{id:'x',tipo:'texto',contenido:'{{t.por.a.estado}}'}]};
      const csv='Lote,Estado\\n<img src=x onerror=window.__pwn5=2>,Vendido\\n__proto__,Vendido\\nA,Vendido';
      const s=SkinEngine.render(skin,h,{device:'desktop',fetch:()=>Promise.resolve({ok:true,text:()=>Promise.resolve(csv)})});
      setTimeout(()=>res({pwn:window.__pwn5||0,imgs:h.querySelectorAll('img').length,txt:h.querySelector('[data-tipo=leyenda] button span').textContent,dot:h.querySelector('[data-tipo=leyenda] i').style.background,polluted:({}).vendido||0,x:s.find('x').textContent}),200)})""")
    check(rh['pwn'] == 0 and rh['imgs'] == 0 and rh['polluted'] == 0 and 'img' in rh['txt'] and rh['x'] == 'Vendido', f'F4 datos hostiles en CSV o etiquetas no ejecutan nada ({rh})')
    check(not e4, f'F4 sin errores JS ({e4})')
    b.close()
srv.shutdown()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
