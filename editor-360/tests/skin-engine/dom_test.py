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
               {id:'b',tipo:'boton',texto:'x',eventos:{alClic:[{accion:'evalJS',codigo:'window.__pwn=4'}]}}]};
      const h=document.createElement('div');document.body.appendChild(h);
      const s=SkinEngine.render(bad,h,{device:'desktop'});
      s.find('b').click();
      return {pwn:window.__pwn||0, hayImg:!!h.querySelector('t img'), txt:s.find('t').textContent, src:s.find('i').getAttribute('src'),
              bodyVisible:getComputedStyle(document.body).display!=='none', imgs:h.querySelectorAll('[data-se=t] img').length}}""")
    check(r['pwn'] == 0 and r['imgs'] == 0 and r['src'] is None and r['bodyVisible'], f'entradas hostiles no ejecutan nada ni rompen la página ({r})')
    check(pg.evaluate("(()=>{try{SkinEngine.render({skin:{id:'x'},arbol:[{id:'a',tipo:'html'}]},document.body);return false}catch(e){return /no soportado/.test(e.message)}})()"), 'skin inválido lanza error claro y no dibuja')
    b.close()
srv.shutdown()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
