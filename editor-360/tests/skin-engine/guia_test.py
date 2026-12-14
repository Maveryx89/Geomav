"""Recorrido guiado paso a paso (texto + cámara + acción): visor (pasos, cortina, avance, resaltar, pausa, URL)
y editor (panel Proyecto › Recorrido guiado, exportación). Uso: python3 guia_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='guia_e2e_')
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
GUIA = {"inicio": False, "pasos": [
    {"titulo": "Bienvenida", "texto": "Obra de prueba", "escena": "cam1", "vista": {"yaw": 0.5, "pitch": 0, "fov": 1.2}, "segundos": 30, "resaltar": "pantalla"},
    {"titulo": "Cámara 2", "texto": "Otra vista", "escena": "cam2", "vista": {"yaw": -1, "pitch": 0.1, "fov": 1.3}, "segundos": 30},
    {"titulo": "Comparador", "texto": "Enero vs marzo", "escena": "cam1", "segundos": 30, "accion": "comparar", "izq": "2026-01-10", "der": "20-03-2026"},
    {"titulo": "Avance", "texto": "Mira el avance", "escena": "cam1", "segundos": 4, "accion": "avance"},
    {"titulo": "Fin", "texto": "<b>sin html</b>", "escena": "cam3", "segundos": 2, "accion": "comando", "comando": "info"}]}
tour = {"name": "Guía", "format": "geomav-equirect-1", "settings": {"guia": GUIA, "autorotate": True}, "info": {"title": "Guía"},
        "scenes": [sc('cam1', 'Cam 1', '10-01-2026', ['15-02-2026', '20-03-2026']), sc('cam2', 'Cam 2', '', []), sc('cam3', 'Cam 3', '', [])]}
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
E = "window.__guia.estado()"
def ttl(pg): return pg.evaluate("document.getElementById('ttl').textContent")
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/tour.html'); pg.wait_for_timeout(1200)
    check(pg.locator('#bGuia').count() == 1 and not pg.is_visible('#guia'), 'botón 🧭 en la barra; la tarjeta parte oculta')
    pg.click('#bGuia'); pg.wait_for_timeout(1700)
    check(pg.is_visible('#guia') and pg.inner_text('#gN').lower() == 'paso 1 de 5' and pg.inner_text('#gT') == 'Bienvenida', 'inicia en el paso 1 con título y contador')
    check(pg.evaluate("document.getElementById('guiaRing').className") == 'on', 'resalta el botón pedido con un anillo')
    pg.click('#gS'); pg.wait_for_timeout(1500)
    check(pg.evaluate(E)['i'] == 1 and 'Cam 2' in ttl(pg), 'paso 2 cambia a la escena indicada')
    check(pg.evaluate("document.getElementById('guiaRing').className") == '', 'el anillo se quita al cambiar de paso')
    pg.click('#gS'); pg.wait_for_timeout(1800)
    check(pg.evaluate("document.body.classList.contains('cmp')") and pg.evaluate(ON % '#cmpL') == '10-01-2026' and pg.evaluate(ON % '#cmpR') == '20-03-2026', 'paso 3 abre la cortina con las fechas pedidas')
    check(pg.is_visible('#guia'), 'la tarjeta sigue visible sobre la cortina')
    pg.screenshot(path='/tmp/guia_cortina.png')
    pg.click('#gA'); pg.wait_for_timeout(1200)
    check(pg.evaluate(E)['i'] == 1 and not pg.evaluate("document.body.classList.contains('cmp')"), '◀ vuelve al paso 2 y cierra la cortina')
    pg.click('#gPa'); pg.wait_for_timeout(300)
    check(pg.evaluate(E)['pausa'] and pg.inner_text('#gPa') == '▶', 'pausa')
    pg.mouse.click(640, 300); pg.wait_for_timeout(200)
    pg.evaluate("window.__guia.paso(3)"); pg.wait_for_timeout(2000)
    check(pg.evaluate("document.getElementById('tlPlay').textContent") == '❚❚' or pg.evaluate(ON % '#tl') != '10-01-2026', 'paso “Ver avance” reproduce la línea de tiempo')
    pg.wait_for_timeout(2600)
    st = pg.evaluate(E)
    check(st['i'] == 4, f'avanza solo al terminar los segundos del paso ({st})')
    check('Cam 3' in ttl(pg) and pg.inner_text('#gTx') == '<b>sin html</b>', 'último paso: escena 3 y el texto se muestra como texto')
    pg.wait_for_timeout(2700)
    check(not pg.evaluate(E)['on'] and not pg.is_visible('#guia'), 'termina solo después del último paso')
    pg.click('#bGuia'); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(not pg.evaluate(E)['on'], 'Esc termina el recorrido')
    check(not errs, f'sin errores JS ({errs})')
    pg2 = b.new_page(viewport={'width': 390, 'height': 800}); e2 = []
    pg2.on('pageerror', lambda e: e2.append(str(e)))
    pg2.goto(f'http://127.0.0.1:{srvT.server_address[1]}/tour.html?guia=2'); pg2.wait_for_timeout(2200)
    st = pg2.evaluate(E)
    check(st['on'] and st['i'] == 1, f'enlace ?guia=2 abre el recorrido en el paso 2 ({st})')
    r = pg2.evaluate("(()=>{const g=document.getElementById('guia').getBoundingClientRect();return [Math.round(g.left),Math.round(g.right)]})()")
    check(r[0] >= 0 and r[1] <= 390, f'en celular la tarjeta cabe en pantalla ({r})')
    pg2.screenshot(path='/tmp/guia_movil.png')
    check(not e2, f'sin errores JS en celular ({e2})')

    # editor
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []
    pe.on('pageerror', lambda e: ee.append(str(e))); pe.on('dialog', lambda d: d.accept())
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
    pe.set_input_files('#fileImgs', os.path.join(TMP, 'img', 'e0.jpg')); pe.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    pe.evaluate("__GE.tab('proy','guia')"); pe.wait_for_timeout(300)
    check(pe.is_visible('#guAdd'), 'Proyecto › Recorrido guiado muestra el panel')
    pe.evaluate("__GE.S.cur.ms.view().setParameters({yaw:0.7,pitch:0.1,fov:1.1})")
    pe.click('#guAdd'); pe.fill('.guT', 'Acceso'); pe.fill('.guTx', 'Entrada principal'); pe.select_option('.guA', 'comando')
    pe.select_option('.guC', 'plano'); pe.select_option('.guR', 'plano'); pe.click('#guAdd')
    g = pe.evaluate("__GE.S.set.guia")
    p0 = g['pasos'][0]
    check(len(g['pasos']) == 2 and p0['titulo'] == 'Acceso' and p0['comando'] == 'plano' and abs(p0['vista']['yaw'] - 0.7) < 0.01 and p0['escena'] == pe.evaluate("__GE.S.cur.id"), f'agrega pasos con la vista actual y su acción ({p0})')
    pe.click('.guP[data-i="1"] .guUp'); pe.wait_for_timeout(100)
    check(pe.evaluate("__GE.S.set.guia.pasos[1].titulo") == 'Acceso', '↑ reordena los pasos')
    pe.select_option('.guP[data-i="0"] .guA', 'comparar'); pe.wait_for_timeout(100)
    check(pe.locator('.guP[data-i="0"] small.warn').count() == 1, 'avisa si la escena no tiene fechas para comparar')
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));window.__zip=z.blob;return btoa(s)}")
    import base64, zipfile, io as _io
    tj = json.loads(zipfile.ZipFile(_io.BytesIO(base64.b64decode(b64))).read('tour.json').decode())
    check(len(tj['settings']['guia']['pasos']) == 2 and tj['settings']['guia']['pasos'][1]['titulo'] == 'Acceso', 'el recorrido guiado viaja en el tour exportado')
    pe.evaluate("__GE.S.set.guia={pasos:[]}")
    pe.evaluate("async()=>{await __GE.imp(new File([window.__zip],'t.zip'))}"); pe.wait_for_timeout(1500)
    gi = pe.evaluate("__GE.S.set.guia")
    check(gi and len(gi.get('pasos', [])) == 2, f'reabrir el ZIP conserva los pasos ({str(gi)[:200]})')
    check(not ee, f'sin errores JS en el editor ({ee})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
