"""Informe de avance (📄): fechas del tour, hoja con avance, cámaras, notas y comparación; impresión/PDF;
enlace ?informe=; panel del editor. Uso: python3 informe_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='inf_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
os.makedirs(os.path.join(TMP, 'img'))
for i, c in enumerate([(40, 90, 160), (160, 90, 40), (40, 160, 90), (120, 120, 120)]):
    im = Image.new('RGB', (1024, 512), c); ImageDraw.Draw(im).text((500, 250), str(i), fill=(255, 255, 255))
    im.save(os.path.join(TMP, 'img', f'e{i}.jpg'), quality=60)
def sc(i, name, base, eps):
    s = {"id": i, "name": name, "file": "img/e0.jpg", "width": 1024, "height": 512, "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.5},
         "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": []}
    if eps:
        s["epochBase"] = base; s["epochs"] = [{"file": f"img/e{k + 1}.jpg", "width": 1024, "label": l} for k, l in enumerate(eps)]
    return s
INF = {"mandante": "Servicio de Salud", "contratista": "Constructora Uno", "ubicacion": "Calle 1, Paillaco",
       "hitos": [{"fecha": "05-01-2026", "avance": 10, "texto": "Inicio"}, {"fecha": "2026-02-14", "avance": 35, "texto": "Obra gruesa"}, {"fecha": "18/03/2026", "avance": 60, "texto": "Techumbre"}, {"fecha": "malo", "avance": 99}]}
s1 = sc('cam1', 'Cam 1', '10-01-2026', ['15-02-2026', '20-03-2026'])
s1["notaHotspots"] = [{"yaw": 0, "pitch": 0, "title": "Grieta muro", "text": "revisar", "estado": "abierta", "fecha": "2026-03-20"}]
tour = {"name": "Obra Informe", "format": "geomav-equirect-1", "settings": {"informe": INF}, "info": {"title": "CESFAM Prueba", "sub": "Control de avance"},
        "brand": {"logo": {"file": "img/e3.jpg"}},
        "scenes": [s1, sc('cam2', 'Cam 2', '2026-01-10', ['20/03/2026']), sc('cam3', 'Cam 3', '', [])]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
open(os.path.join(TMP, 'tour.html'), 'w', encoding='utf8').write(
    HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour) + ';').replace('<!--MOTOR-->', ''))
t2 = dict(tour, settings={"informe": {"boton": False}})
open(os.path.join(TMP, 'sin.html'), 'w', encoding='utf8').write(
    HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(t2) + ';').replace('<!--MOTOR-->', ''))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP))
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
for s in (srvT, srvE): threading.Thread(target=s.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/tour.html'); pg.wait_for_timeout(1200)
    check(pg.locator('#bInforme').count() == 1, 'botón 📄 aparece solo porque hay versiones con fecha')
    f = pg.evaluate("window.__informe.fechas()")
    check(f == ['10-01-2026', '15-02-2026', '20-03-2026'], f'reúne las fechas de todas las cámaras sin repetir ({f})')
    pg.click('#bInforme'); pg.wait_for_timeout(300)
    t = pg.inner_text('#iPg')
    check(pg.is_visible('#informe'), 'abre el informe')
    check('CESFAM Prueba' in t and 'Informe de avance · 20-03-2026' in t, 'encabezado con nombre del tour y la última fecha')
    check('Servicio de Salud' in t and 'Constructora Uno' in t and 'Calle 1, Paillaco' in t, 'datos del proyecto')
    check('60 % · 18-03-2026' in t and 'Obra gruesa' in t and '99' not in t.split('Cámaras')[0].replace('2026', ''), f'avance = último hito hasta la fecha, ignora hitos sin fecha')
    check(pg.locator('#iPg .icam').count() == 2, 'una ficha por cámara con versiones (2)')
    check('Grieta muro' in t and '[abierta]' in t, 'incluye las notas de obra de la cámara')
    pg.select_option('#iFe', label='10-01-2026'); pg.wait_for_timeout(150)
    check('Grieta muro' not in pg.inner_text('#iPg'), 'no muestra notas con fecha posterior a la del informe')
    check('10-01-2026 · 10-01-2026' not in pg.inner_text('#iPg'), 'el pie de foto no repite la fecha')
    pg.select_option('#iFe', label='15-02-2026'); pg.wait_for_timeout(150)
    t = pg.inner_text('#iPg')
    check('35 % · 14-02-2026' in t and 'Techumbre' not in t, 'al cambiar la fecha cambia el avance')
    check('última toma anterior' in t, 'si a una cámara le falta la fecha, usa la toma anterior y lo dice')
    pg.select_option('#iCo', label='10-01-2026'); pg.wait_for_timeout(150)
    check(pg.locator('#iPg .ifig.dos').count() == 2 and pg.locator('#iPg figure').count() == 4 and 'comparado con 10-01-2026' in pg.inner_text('#iPg'), 'comparar con otra fecha pone dos vistas por cámara')
    bg = pg.evaluate("getComputedStyle(document.querySelector('#iPg .iim')).backgroundImage")
    check('img/e' in bg, f'cada vista usa la foto de esa fecha ({bg[:60]})')
    pg.screenshot(path='/tmp/informe.png')
    # impresión
    pg.emulate_media(media='print')
    check(not pg.is_visible('#bar') and not pg.is_visible('#informe .ihd') and pg.is_visible('#iPg'), 'al imprimir solo sale la hoja del informe')
    pdf = pg.pdf(format='A4', print_background=True)
    open('/tmp/informe_prueba.pdf', 'wb').write(pdf)
    check(len(pdf) > 5000 and pdf[:4] == b'%PDF', f'se genera el PDF ({len(pdf)} bytes)')
    pg.emulate_media(media='screen')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    check(not pg.is_visible('#informe'), 'Esc cierra el informe')
    check(not errs, f'sin errores JS ({errs})')
    pg2 = b.new_page(viewport={'width': 390, 'height': 800})
    pg2.goto(f'http://127.0.0.1:{srvT.server_address[1]}/tour.html?informe=15-02-2026'); pg2.wait_for_timeout(1600)
    check(pg2.is_visible('#informe') and 'Informe de avance · 15-02-2026' in pg2.inner_text('#iPg'), 'enlace ?informe=15-02-2026 abre en esa fecha (celular)')
    pg2.screenshot(path='/tmp/informe_movil.png')
    pg3 = b.new_page(); pg3.goto(f'http://127.0.0.1:{srvT.server_address[1]}/sin.html'); pg3.wait_for_timeout(1000)
    check(pg3.locator('#bInforme').count() == 0, 'el editor puede ocultar el botón')
    # editor
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []
    pe.on('pageerror', lambda e: ee.append(str(e))); pe.on('dialog', lambda d: d.accept())
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
    pe.set_input_files('#fileImgs', os.path.join(TMP, 'img', 'e0.jpg')); pe.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    pe.evaluate("__GE.tab('proy','informe')"); pe.wait_for_timeout(300)
    check(pe.is_visible('#infAdd'), 'Proyecto › Informe muestra el panel')
    pe.fill('.infK[data-k="mandante"]', 'Municipalidad'); pe.click('#infAdd')
    pe.fill('.infF', '2026-03-20'); pe.press('.infF', 'Tab'); pe.wait_for_timeout(100)
    pe.fill('.infA', '45'); pe.fill('.infT', 'Losa'); pe.select_option('#infBt', 'si')
    c = pe.evaluate("__GE.S.set.informe")
    check(c['mandante'] == 'Municipalidad' and c['hitos'] == [{'fecha': '20-03-2026', 'avance': 45, 'texto': 'Losa'}] and c['boton'] is True, f'guarda datos e hitos (normaliza la fecha) ({c})')
    import base64, zipfile, io as _io
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    tj = json.loads(zipfile.ZipFile(_io.BytesIO(base64.b64decode(b64))).read('tour.json').decode())
    check(tj['settings']['informe']['hitos'][0]['avance'] == 45, 'los datos del informe viajan en el tour exportado')
    check(not ee, f'sin errores JS en el editor ({ee})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
