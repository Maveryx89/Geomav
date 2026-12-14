"""Comparador de avance: línea de tiempo con ▶ Ver avance, fecha que se mantiene al cambiar de cámara,
cortina que sigue activa entre cámaras (busca la misma fecha) y carga masiva de versiones con fecha en el editor.
Uso: python3 comparador_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='cmp_e2e_')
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
tour = {"name": "Avance", "format": "geomav-equirect-1", "settings": {}, "info": {},
        "scenes": [sc('cam1', 'Cam 1', '10-01-2026', ['15-02-2026', '20-03-2026']),
                   sc('cam2', 'Cam 2', '2026-01-10', ['20/03/2026']),   # mismas fechas escritas distinto, falta febrero
                   sc('cam3', 'Cam 3', '', [])]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
open(os.path.join(TMP, 'tour.html'), 'w', encoding='utf8').write(
    HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour) + ';').replace('<!--MOTOR-->', ''))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP))
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
for s in (srvT, srvE): threading.Thread(target=s.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
ON = "Array.from(document.querySelectorAll('%s button.on')).map(b=>b.textContent).join('|')"
def px(pg, x, y):
    im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); return im.getpixel((x, y))
def es(c, ref): return all(abs(a - b) < 25 for a, b in zip(c, ref))
AZUL, NARANJO, VERDE = (40, 90, 160), (160, 90, 40), (40, 160, 90)
def ir(pg, k): pg.evaluate(f"document.querySelectorAll('#list a')[{k}].click()"); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/tour.html'); pg.wait_for_timeout(1200)
    # helpers de fecha
    r = pg.evaluate("['DJI_20260315103000_0001','15/03/26','Avance 15.03.2026','Pintura'].map(GEOMAV.fechaDe)")
    check(r == ['2026-03-15', '2026-03-15', '2026-03-15', ''], f'reconoce fechas en nombres ({r})')
    check(pg.evaluate("GEOMAV.claveVersion('2026-01-10')===GEOMAV.claveVersion('10-01-2026')"), 'misma fecha escrita distinto = misma versión')
    # línea de tiempo
    tl = pg.evaluate("Array.from(document.querySelectorAll('#tl button')).map(b=>b.textContent)")
    check(tl == ['▶', '10-01-2026', '15-02-2026', '20-03-2026'], f'línea de tiempo con ▶ y las 3 fechas ({tl})')
    pg.click('#tl button[data-i="2"]'); pg.wait_for_timeout(600)
    ir(pg, 1)
    check(pg.evaluate(ON % '#tl') == '20/03/2026', 'al cambiar de cámara se mantiene la fecha vista (20-03 → 20/03)')
    pg.wait_for_timeout(700); check(es(px(pg, 640, 200), NARANJO), 'y se ve la imagen de esa fecha')
    ir(pg, 0)
    check(pg.evaluate(ON % '#tl') == '20-03-2026', 'al volver se mantiene la fecha')
    pg.click('#tl button[data-i="0"]'); pg.wait_for_timeout(300)
    # ▶ Ver avance
    pg.click('#tlPlay')
    check(pg.evaluate("document.getElementById('tlPlay').textContent") == '❚❚', '▶ cambia a pausa mientras avanza')
    pg.wait_for_timeout(5000)
    check(pg.evaluate(ON % '#tl') == '20-03-2026' and pg.evaluate("document.getElementById('tlPlay').textContent") == '▶', '▶ recorre las fechas y se detiene en la última')
    pg.click('#tl button[data-i="0"]'); pg.click('#tlPlay'); pg.wait_for_timeout(300); pg.click('#tlPlay')
    pg.wait_for_timeout(2600)
    check(pg.evaluate(ON % '#tl') == '10-01-2026', 'pausar detiene el avance')
    # cortina entre cámaras
    pg.click('#bCmp'); pg.wait_for_timeout(600)
    check(pg.evaluate("document.body.classList.contains('cmp')"), 'abre la cortina')
    check(pg.evaluate(ON % '#cmpL') == '10-01-2026' and pg.evaluate(ON % '#cmpR') == '20-03-2026', 'cortina: primera fecha vs última')
    pg.click('#cmpR button:nth-child(2)'); pg.wait_for_timeout(300)
    ir(pg, 1)
    check(pg.evaluate("document.body.classList.contains('cmp')"), 'la cortina sigue activa al cambiar de cámara')
    check(pg.evaluate(ON % '#cmpL') == '2026-01-10' and pg.evaluate(ON % '#cmpR') == '20/03/2026',
          f'busca la misma fecha a la izquierda; si falta la derecha usa la última ({pg.evaluate(ON % "#cmpL")} / {pg.evaluate(ON % "#cmpR")})')
    pg.wait_for_timeout(900)
    check(es(px(pg, 300, 200), AZUL) and es(px(pg, 1000, 200), NARANJO), 'tras la transición cada lado muestra su fecha (las versiones ocultas no reaparecen)')
    pg.screenshot(path='/tmp/comparador_cam2.png')
    ir(pg, 2)
    check(not pg.evaluate("document.body.classList.contains('cmp')"), 'en una cámara sin versiones la cortina se cierra sola')
    # ▶ en la cortina
    ir(pg, 0); pg.click('#bCmp'); pg.wait_for_timeout(500)
    pg.click('#cmpR button:nth-child(2)'); pg.wait_for_timeout(300)
    pg.click('#cmpP'); pg.wait_for_timeout(2700)
    check(pg.evaluate(ON % '#cmpR') == '20-03-2026', '▶ en la cortina avanza el lado derecho por las fechas')
    pg.click('#cmpX'); pg.wait_for_timeout(300)
    # comando del skin
    check(pg.evaluate("!!window.GEOMAV") and 'avance' in open(os.path.join(ED, 'visor', 'skin-engine.js'), encoding='utf8').read(), 'comandoVisor "avance" disponible para los skins')
    check(not errs, f'sin errores JS en el visor ({errs})')

    # editor: carga masiva con fechas
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []
    pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
    base = os.path.join(TMP, 'img', 'e0.jpg')
    pe.set_input_files('#fileImgs', base); pe.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    fs = []
    for n in ['DJI_20260320101010_0001.jpg', 'avance 15-02-2026.jpg', 'pintura final.jpg']:
        q = os.path.join(TMP, n); shutil.copy(base, q); fs.append(q)
    # una foto con EXIF de fecha y nombre sin fecha
    im = Image.open(base); ex = Image.Exif(); ex[0x9003] = '2026:01:25 09:00:00'; ex[0x0132] = '2026:01:25 09:00:00'
    q = os.path.join(TMP, 'R0010023.jpg'); im.save(q, exif=ex); fs.append(q)
    pe.evaluate("__GE.panel&&0")
    pe.set_input_files('#fileEpoch', fs); pe.wait_for_function('(__GE.S.cur.epochs||[]).length===4', timeout=20000)
    lb = pe.evaluate("__GE.S.cur.epochs.map(e=>e.label)")
    check(lb == ['25-01-2026', '15-02-2026', '20-03-2026', 'pintura final'], f'carga varias versiones, toma la fecha (EXIF o nombre) y las ordena ({lb})')
    check(not ee, f'sin errores JS en el editor ({ee})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
