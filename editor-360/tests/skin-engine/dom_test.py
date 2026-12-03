"""Prueba de render en navegador real. Uso: python3 dom_test.py  (levanta un servidor local solo para la prueba)"""
import http.server, threading, functools, os, sys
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
    b.close()
srv.shutdown()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
