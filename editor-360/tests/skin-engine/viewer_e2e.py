"""Punta a punta: el visor real (visor.js + marzipano) con un tour mínimo y un skin con motor.
Uso: python3 viewer_e2e.py   (no toca el repo: arma el tour en una carpeta temporal)"""
import http.server, threading, functools, os, sys, json, shutil, tempfile, copy
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='tour_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
shutil.copy(os.path.join(HERE, 'logo.png'), TMP)
os.makedirs(os.path.join(TMP, 'img'))
for i, c in enumerate([(40, 90, 160), (160, 90, 40)]):
    im = Image.new('RGB', (2048, 1024), c); d = ImageDraw.Draw(im)
    for x in range(0, 2048, 128): d.line((x, 0, x, 1024), fill=(255, 255, 255), width=2)
    im.save(os.path.join(TMP, 'img', f'e{i}.jpg'), quality=70)
skin = json.load(open(os.path.join(HERE, 'ejemplo.skin.json'), encoding='utf8'))
skin['arbol'].append({"id": "ir-norte", "tipo": "boton", "texto": "Ir al norte",
    "layout": {"desktop": {"ancla": "der-arriba", "x": 16, "y": 16, "ancho": 140, "alto": 40}},
    "estilo": {"fondo": "#0a84ff", "radio": 8, "alineacion": "center"},
    "eventos": {"alClic": [{"accion": "irAEscena", "escena": "norte", "yaw": 45}]}})
skin['arbol'].append({"id": "ir-inicio", "tipo": "boton", "texto": "Inicio",
    "layout": {"desktop": {"ancla": "der-arriba", "x": 16, "y": 64, "ancho": 140, "alto": 40}},
    "estilo": {"fondo": "#444", "radio": 8, "alineacion": "center"},
    "eventos": {"alClic": [{"accion": "irAEscena", "escena": "inicio"}, {"accion": "eventoGA4", "nombre": "volver", "valor": "{{escena.id}}"}]}})
def scene(i, name):
    return {"id": i, "name": name, "file": f"img/{'e0' if i == 'principal' else 'e1'}.jpg", "width": 2048, "height": 1024,
            "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.5}, "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": []}
def tour(settings):
    return {"name": "Tour de prueba", "format": "geomav-equirect-1", "settings": settings,
            "scenes": [scene('principal', 'Vista Principal'), scene('norte', 'Vista Norte')]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
def pagina(name, settings, con_motor=True):
    h = HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour(settings)).replace('<', '\\u003c') + ';')
    h = h.replace('<!--MOTOR-->', '<script src="skin-engine.js"></script>' if con_motor else '')
    open(os.path.join(TMP, name), 'w', encoding='utf8').write(h)
pagina('con_motor.html', {"skinEngine": skin})
pagina('sin_motor.html', {})
pagina('invalido.html', {"skinEngine": {"skin": {"id": "x"}, "arbol": [{"id": "a", "tipo": "html"}]}})
pagina('sin_archivo.html', {"skinEngine": skin}, con_motor=False)

H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=TMP); H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
def abrir(b, nombre, w=1280, h=720):
    pg = b.new_page(viewport={'width': w, 'height': h}); logs = []
    pg.on('pageerror', lambda e: logs.append('JS: ' + str(e)))
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error',) else None)
    pg.add_init_script("window.__opened=[];window.open=function(u){window.__opened.push(u);return null};")
    pg.goto(f'http://127.0.0.1:{port}/{nombre}'); pg.wait_for_timeout(900)
    return pg, logs
def ruido(logs): return [l for l in logs if 'WebGL' not in l and 'GPU' not in l and 'favicon' not in l]

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    # 1) con motor
    pg, logs = abrir(b, 'con_motor.html')
    check(pg.evaluate("!!document.getElementById('seHost')"), 'visor crea el contenedor del skin con motor')
    check(pg.evaluate("!!document.querySelector('[data-se=\"panel-izq\"]')"), 'el skin JSON se dibujó dentro del visor')
    check(pg.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba'), 'el visor sigue funcionando (título del tour)')
    pg.click('[data-se="btn-info"]')
    check('Última escena vista: Vista Principal' in pg.inner_text('[data-se="ventana-info"]'), 'la escena inicial llega al skin ({{escena.titulo}} y alEntrarEscena)')
    pg.keyboard.press('Escape')
    pg.click('[data-se="ir-norte"]'); pg.wait_for_timeout(1200)
    check('Vista Norte' in pg.evaluate("document.getElementById('ttl').textContent"), 'botón del skin → irAEscena cambia la escena del visor')
    check(pg.evaluate('__skinEngine.get("escena.id")') == 'norte' and pg.evaluate('__skinEngine.get("ultimaEscena")') == 'Vista Norte', 'cambio de escena actualiza variables del skin')
    yaw = pg.evaluate("Math.round(__skinEngine && 0)")  # sin acceso directo a la vista: se valida por el título
    pg.click('[data-se="ir-inicio"]'); pg.wait_for_timeout(1200)
    check('Vista Principal' in pg.evaluate("document.getElementById('ttl').textContent"), 'irAEscena "inicio" vuelve a la primera escena')
    pg.screenshot(path='/tmp/visor_con_motor.png')
    # 2) responsive en el visor real
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500)
    check(pg.evaluate('__skinEngine.device') == 'mobile', 'al achicar la ventana el visor pasa el skin a móvil')
    bp = pg.evaluate("(()=>{const r=document.querySelector('[data-se=\"panel-izq\"]').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})()")
    check(bp == [390, 320], f'panel móvil heredado y ajustado ({bp})')
    pg.screenshot(path='/tmp/visor_movil.png')
    check(not ruido(logs), f'sin errores de consola ({ruido(logs)})')
    # 3) sin skin con motor: no cambia nada
    pg2, l2 = abrir(b, 'sin_motor.html')
    check(pg2.evaluate("!document.getElementById('seHost') && !window.__skinEngine"), 'tour sin skin con motor: no se crea nada')
    check(pg2.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba') and not ruido(l2), f'tour sin motor funciona igual ({ruido(l2)})')
    # 4) skin inválido: el tour no se rompe
    pg3, l3 = abrir(b, 'invalido.html')
    check(pg3.evaluate("!document.getElementById('seHost')"), 'skin inválido: no se dibuja')
    check(pg3.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba'), 'skin inválido: el tour sigue funcionando')
    check(any('Skin con motor no cargado' in l for l in l3), 'skin inválido: queda un mensaje claro en consola')
    # 5) falta skin-engine.js: el tour sigue
    pg4, l4 = abrir(b, 'sin_archivo.html')
    check(pg4.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba') and pg4.evaluate("!document.getElementById('seHost')"), 'sin skin-engine.js: el tour carga igual, sin skin')
    b.close()
srv.shutdown(); shutil.rmtree(TMP, ignore_errors=True)
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
