"""Menú del clic derecho (ctx-menu.js) en el editor real y en el diseñador de skins. Uso: python3 menu_contextual_test.py"""
import http.server, threading, functools, os, tempfile, json
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='ctx_e2e_')
imgs = []
for i, c in enumerate([(40, 90, 160), (160, 90, 40)]):
    im = Image.new('RGB', (1024, 512), c); ImageDraw.Draw(im).text((500, 250), str(i), fill=(255, 255, 255))
    f = os.path.join(TMP, f'escena{i + 1}.jpg'); im.save(f, quality=60); imgs.append(f)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
NHS = "__GE.S.cur.hs.length"
def abierto(pg): return pg.locator('#ctxM').count() == 1
def item(pg, id): pg.click(f'#ctxM [data-ctx="{id}"], .ctxS [data-ctx="{id}"]'); pg.wait_for_timeout(150)
def centro(pg):
    r = pg.evaluate("(()=>{const r=document.getElementById('pano').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    return r[0], r[1]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); pg.wait_for_timeout(1200)
    pg.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
    pg.set_input_files('#fileImgs', imgs); pg.wait_for_function('__GE.S.scenes.length===2', timeout=20000)
    pg.wait_for_timeout(500)

    # Chrome no aparece fuera de los campos; en campos de texto sí
    prev = "sel=>{const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:50,clientY:50});document.querySelector(sel).dispatchEvent(e);return e.defaultPrevented}"
    check(pg.evaluate(prev, '#tabs') and abierto(pg), 'clic derecho en el editor abre el menú propio (no el de Chrome)')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    check(not abierto(pg), 'Esc cierra el menú')
    check(not pg.evaluate(prev, '#tourName') and not abierto(pg), 'en un campo de texto se deja el menú de Chrome (copiar/pegar)')

    # panorama: agregar un punto de información donde se hizo clic
    x, y = centro(pg); x += 120
    esp = pg.evaluate(f"(()=>{{const r=document.getElementById('pano').getBoundingClientRect();return __GE.S.cur.ms.view().screenToCoordinates({{x:{x}-r.left,y:{y}-r.top}})}})()")
    pg.mouse.click(x, y, button='right'); pg.wait_for_timeout(200)
    check(abierto(pg) and 'Escena' in pg.inner_text('#ctxM .ch') or abierto(pg), 'clic derecho en la panorama abre su menú')
    pg.hover('#ctxM [data-ctx="agregar"]'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/ctx_pano.png')
    check(pg.locator('.ctxS [data-ctx="add-info"]').count() == 1 and pg.locator('.ctxS [data-ctx="add-link"]').count() == 1, 'submenú «Agregar aquí» con todos los tipos de hotspot')
    item(pg, 'add-info')
    pd = pg.evaluate("__GE.S.pending&&{t:__GE.S.pending.type,y:__GE.S.pending.yaw,p:__GE.S.pending.pitch}")
    check(pd and pd['t'] == 'info' and abs(pd['y'] - esp['yaw']) < 1e-3 and abs(pd['p'] - esp['pitch']) < 1e-3, f'crea el hotspot de información justo en el punto del clic ({pd})')
    pg.fill('#pTi', 'Tablero eléctrico') if pg.locator('#pTi').count() else None
    pg.click('#pOk'); pg.wait_for_timeout(300)
    n0 = pg.evaluate(NHS)
    check(n0 == 1, 'se guarda con el botón Guardar del panel')

    # el clic derecho no crea hotspots en modo edición
    pg.click('#modes [data-mode="nota"]'); pg.mouse.click(x - 250, y, button='right'); pg.wait_for_timeout(200)
    check(pg.evaluate("!__GE.S.pending") and abierto(pg), 'en modo «+ Nota» el clic derecho abre el menú y no crea una nota')
    item(pg, 'navegar')
    check(pg.evaluate("__GE.S.mode") == 'view', '«Volver a navegar» sale del modo edición')

    # menú del hotspot
    hs = '#pano .hs'
    pg.wait_for_selector(hs)
    pg.click(hs, button='right'); pg.wait_for_timeout(200)
    hd = pg.inner_text('#ctxM .ch') if abierto(pg) else ''
    check('Información' in hd or 'INFORMACIÓN' in hd, f'clic derecho sobre un hotspot abre su propio menú ({hd})')
    item(pg, 'duplicar')
    check(pg.evaluate(NHS) == 2, 'Duplicar')
    pg.locator(hs).first.click(button='right'); pg.wait_for_timeout(150); item(pg, 'copiar')
    check(pg.evaluate("!!__GE.S.clip"), 'Copiar')
    pg.mouse.click(x - 200, y + 60, button='right'); pg.wait_for_timeout(150)
    check(pg.locator('#ctxM [data-ctx="pegar"].d').count() == 0, '«Pegar hotspot aquí» se habilita con algo copiado')
    item(pg, 'pegar')
    check(pg.evaluate(NHS) == 3, 'Pegar aquí')
    pg.locator(hs).first.click(button='right'); pg.wait_for_timeout(150); item(pg, 'editar')
    check(pg.is_visible('#panel'), 'Editar abre el panel del hotspot')
    pg.keyboard.press('Delete'); pg.wait_for_timeout(200)
    check(pg.evaluate(NHS) == 2 and not pg.is_visible('#panel'), 'Supr elimina el hotspot abierto en el panel')
    pg.wait_for_timeout(600)  # el historial agrupa los cambios hechos en menos de 350 ms
    pg.locator(hs).first.click(button='right'); pg.wait_for_timeout(150); item(pg, 'eliminar')
    check(pg.evaluate(NHS) == 1, 'Eliminar desde el menú')
    pg.wait_for_timeout(500)
    pg.mouse.click(x - 200, y + 60, button='right'); pg.wait_for_timeout(150); item(pg, 'undo')
    pg.wait_for_timeout(200)
    n = pg.evaluate(NHS)
    check(n == 2, f'Deshacer desde el menú recupera el hotspot ({n})')

    # vista inicial y recorrido guiado desde la panorama
    pg.mouse.click(x, y, button='right'); pg.wait_for_timeout(150); item(pg, 'vista-inicial')
    ini = pg.evaluate("__GE.S.cur.init")
    check(abs(ini['yaw'] - esp['yaw']) < 1e-3, f'«Vista inicial mirando aquí» ({ini})')
    pg.mouse.click(x, y, button='right'); pg.wait_for_timeout(150); item(pg, 'guia-paso')
    g = pg.evaluate("__GE.S.set.guia")
    check(g and len(g['pasos']) == 1 and g['pasos'][0]['escena'] == pg.evaluate("__GE.S.cur.id"), 'agrega un paso al recorrido guiado con esa vista')

    # teclado: ↓ y Enter
    pg.mouse.click(x, y, button='right'); pg.wait_for_timeout(150)
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown')
    f = pg.evaluate("document.querySelector('#ctxM .ctxI.f')&&document.querySelector('#ctxM .ctxI.f').dataset.ctx")
    check(f == 'pegar', f'↓ recorre las opciones ({f})')
    pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(150)
    check(pg.locator('.ctxS').count() == 1, '→ abre el submenú')
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    check(not abierto(pg), '← y Esc cierran por niveles')

    # lista de escenas
    cur = pg.evaluate("__GE.S.cur.id")
    otra = pg.evaluate("__GE.S.scenes.find(s=>s!==__GE.S.cur).id")
    pg.locator('#list .sc').nth(1).click(button='right', position={'x': 20, 'y': 20}); pg.wait_for_timeout(150)
    check(abierto(pg), 'clic derecho en una escena de la lista')
    item(pg, 'saltar')
    check(pg.evaluate("__GE.S.scenes[1].skip") is True, 'Saltar en el recorrido')
    pg.locator('#list .sc').nth(1).click(button='right', position={'x': 20, 'y': 20}); pg.wait_for_timeout(150)
    lnk_antes = pg.evaluate("__GE.S.cur.hs.filter(h=>h.type==='link').length")
    item(pg, 'enlazar') if pg.evaluate("__GE.S.scenes[1]!==__GE.S.cur") else None
    check(pg.evaluate("__GE.S.cur.hs.filter(h=>h.type==='link').length") == lnk_antes + 1, 'Enlazar desde la escena actual crea el enlace (y su regreso)')
    pg.locator('#list .sc').nth(1).click(button='right', position={'x': 20, 'y': 20}); pg.wait_for_timeout(150); item(pg, 'inicio')
    check(pg.evaluate("__GE.S.scenes[0].id") != cur and pg.locator('#list .sc').nth(0).locator('.first').count() == 1, 'Usar como escena de inicio')
    pg.locator('#list .sc').nth(0).click(button='right', position={'x': 20, 'y': 20}); pg.wait_for_timeout(150); item(pg, 'abrir')
    check(pg.evaluate("__GE.S.cur.id") == otra, 'Abrir la escena')
    pg.screenshot(path='/tmp/ctx_editor.png')

    # diseñador de skins
    sk = open(os.path.join(HERE, 'ejemplo.skin.json'), encoding='utf-8').read()
    pg.evaluate("sk=>{window.__D=SkinDesigner.open(JSON.parse(sk),{onSave:k=>0})}", sk)
    pg.wait_for_selector('#sdz [data-se="panel-izq"]'); pg.wait_for_timeout(300)
    nT = pg.locator('#sdTree .sdn').count()
    pg.click('#sdz [data-se="panel-izq"]', button='right', position={'x': 10, 'y': 10}); pg.wait_for_timeout(200)
    hd = pg.evaluate("document.querySelector('#ctxM .ch').textContent") if abierto(pg) else ''
    check('panel-izq' in hd, f'diseñador: clic derecho sobre un elemento del lienzo ({hd})')
    pg.screenshot(path='/tmp/ctx_disenador.png')
    item(pg, 'duplicar')
    check(pg.locator('#sdTree .sdn').count() > nT, 'diseñador: Duplicar')
    pg.locator('#sdTree .sdn[data-id="panel-izq"]').click(button='right'); pg.wait_for_timeout(150)
    check(abierto(pg), 'diseñador: clic derecho también en el árbol de Elementos')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check(not abierto(pg) and pg.locator('#sdz').count() == 1, 'Esc cierra el menú sin cerrar el diseñador')
    pg.locator('#sdTree .sdn[data-id="panel-izq"]').click(button='right'); pg.wait_for_timeout(150); item(pg, 'eliminar')
    check(pg.locator('#sdz [data-se="panel-izq"]').count() == 0, 'diseñador: Eliminar')
    pg.evaluate("window.__D.close()")
    check(not errs, f'sin errores JS ({errs})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
