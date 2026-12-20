"""Vistas guardadas del modelo 3D (botón 👁, como «Vistas» del CESFAM), botones ▲▼◀▶ + − sobre el modelo principal
y recorrido guiado con pasos en el modelo. También el editor: guarda las vistas y los pasos en el ZIP.
Uso: python3 modelo_vistas_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, sys, base64, math
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
from medir3d_test_glb import caja_glb  # noqa: E402
TMP = tempfile.mkdtemp(prefix='m3v_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js', 'model-viewer.min.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
os.makedirs(os.path.join(TMP, 'img'))
for n, c in [('f0', (200, 40, 40)), ('f1', (40, 70, 200))]: Image.new('RGB', (1600, 900), c).save(os.path.join(TMP, 'img', n + '.jpg'))
caja_glb(os.path.join(TMP, 'caja.glb'))
VISTAS = [{"n": "Superior", "h": 90, "v": 5, "r": 30, "t": "0m 2m 0m", "f": 40}, {"n": "Frente", "h": 0, "v": 70, "r": 22, "t": "0m 2m 0m", "f": 40}]
c1 = {"id": "cam1", "name": "Cam 1", "file": "img/f0.jpg", "width": 1600, "height": 900, "plana": {"hfov": 67}, "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.2},
      "epochBase": "04-01-2023", "epochs": [{"file": "img/f1.jpg", "width": 1600, "height": 900, "label": "13-08-2024"}],
      "modelHotspots": [{"yaw": 0, "pitch": -0.5, "title": "Modelo", "file": "caja.glb", "spin": False, "principal": True, "vistas": VISTAS,
                         "panos": [{"id": "cam1", "pos": "0m 4m 0m", "nrm": "0m 1m 0m"}], "panoFly": False}]}
guia = {"pasos": [{"titulo": "Desde arriba", "texto": "a", "segundos": 4, "modelo": "Superior"},
                  {"titulo": "Cámara 1", "texto": "b", "segundos": 4, "escena": "cam1", "accion": "comparar", "izq": "04-01-2023", "der": "13-08-2024"},
                  {"titulo": "Frente", "texto": "c", "segundos": 4, "modelo": "Frente", "resaltar": "vistas"}]}
tour = {"name": "Vistas", "format": "geomav-equirect-1", "settings": {"guia": guia}, "info": {}, "scenes": [c1]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
open(os.path.join(TMP, 't.html'), 'w', encoding='utf8').write(HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour) + ';').replace('<!--MOTOR-->', ''))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP))
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
for s in (srvT, srvE): threading.Thread(target=s.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
ORB = "(()=>{const v=document.querySelector('#m3d model-viewer');const o=v.getCameraOrbit(),t=v.getCameraTarget();return [o.theta*180/Math.PI,o.phi*180/Math.PI,o.radius,t.y]})()"
def cerca(o, x, tol=2.0): return abs(((o[0] - x['h'] + 180) % 360) - 180) < tol and abs(o[1] - x['v']) < tol and (abs(o[2] - x['r']) < 0.5 or o[2] < x['r'])  # el radio lo limita el alejamiento máximo del modelo

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/t.html')
    pg.wait_for_function("(()=>{const v=document.querySelector('#m3d model-viewer');return v&&v.loaded})()", timeout=30000); pg.wait_for_timeout(600)
    check(pg.evaluate("getComputedStyle(document.getElementById('bM3Vistas')).display") != 'none', 'botón 👁 Vistas visible en el modelo')
    check(pg.evaluate("document.querySelector('#m3d model-viewer').getAttribute('interaction-prompt')") == 'none', 'modelo principal sin el vaivén de ayuda')
    pg.click('#bM3Vistas'); pg.wait_for_timeout(2500)
    o = pg.evaluate(ORB); check(cerca(o, VISTAS[0]) and abs(o[3] - 2) < 0.1, f'1er clic: vista Superior ({[round(x, 1) for x in o]})')
    check('Superior (1/2)' in pg.inner_text('#m3d .m3vL'), f'rótulo «Vista: Superior (1/2)» ({pg.inner_text("#m3d .m3vL")})')
    pg.click('#bM3Vistas'); pg.wait_for_timeout(2500)
    o = pg.evaluate(ORB); check(cerca(o, VISTAS[1]), f'2º clic: vista Frente ({[round(x, 1) for x in o]})')
    pg.click('#bM3Vistas'); pg.wait_for_timeout(300); check('Superior (1/2)' in pg.inner_text('#m3d .m3vL'), '3er clic vuelve a la primera')
    # navegación con los botones del visor
    pg.wait_for_timeout(2500); o1 = pg.evaluate(ORB)
    pg.hover('#vLeft'); pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); pg.wait_for_timeout(1200)
    o2 = pg.evaluate(ORB); check(abs(((o2[0] - o1[0] + 180) % 360) - 180) > 5, f'◀ mantenido gira el modelo ({round(o1[0], 1)} → {round(o2[0], 1)})')
    pg.hover('#vIn'); pg.mouse.down(); pg.wait_for_timeout(500); pg.mouse.up(); pg.wait_for_timeout(1200)
    o3 = pg.evaluate(ORB); check(o3[2] < o2[2] - 0.5, f'+ acerca el modelo (radio {round(o2[2], 1)} → {round(o3[2], 1)})')
    pg.hover('#vUp'); pg.mouse.down(); pg.wait_for_timeout(400); pg.mouse.up(); pg.wait_for_timeout(1200)
    o4 = pg.evaluate(ORB); check(o4[1] < o3[1] - 2, f'▲ inclina el modelo ({round(o3[1], 1)} → {round(o4[1], 1)})')
    # recorrido guiado con pasos en el modelo
    pg.evaluate("window.__guia.iniciar(0)"); pg.wait_for_timeout(3000)
    o = pg.evaluate(ORB); e = pg.evaluate("window.__m3pEstado()")
    check(e['abierto'] and cerca(o, VISTAS[0]), f'guía paso 1: modelo en vista Superior ({[round(x, 1) for x in o]})')
    pg.evaluate("window.__guia.paso(1)"); pg.wait_for_timeout(2500)
    check(not pg.evaluate("window.__m3pEstado().abierto") and pg.evaluate("document.body.classList.contains('cmp')"), 'guía paso 2: oculta el modelo y abre la cortina en Cam 1')
    pg.evaluate("window.__guia.paso(2)"); pg.wait_for_timeout(3000)
    o = pg.evaluate(ORB)
    check(pg.evaluate("window.__m3pEstado().abierto") and not pg.evaluate("document.body.classList.contains('cmp')") and cerca(o, VISTAS[1]), f'guía paso 3: cierra la cortina y vuelve al modelo en vista Frente ({[round(x, 1) for x in o]})')
    check(pg.evaluate("document.getElementById('guiaRing').className") == 'on', 'guía: resalta el botón 👁')
    pg.evaluate("window.__guia.fin()")
    check(not errs, f'sin errores de página ({errs[:2]})')
    # editor
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []; pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1500)
    pe.set_input_files('#fileImgs', os.path.join(TMP, 'img', 'f0.jpg')); pe.wait_for_timeout(2000)
    g64 = base64.b64encode(open(os.path.join(TMP, 'caja.glb'), 'rb').read()).decode()
    pe.evaluate("""b64=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const bl=new Blob([u],{type:'model/gltf-binary'});const sc=__GE.S.scenes[0];
      sc.hs.push({id:'m1',type:'modelo',yaw:0,pitch:-0.4,title:'Modelo',spin:false,blob:bl,url:URL.createObjectURL(bl),fname:'caja.glb',principal:true,
        vistas:[{n:'Superior',h:90,v:5,r:30,t:'0m 2m 0m',f:40}]});__GE.S.set.guia={inicio:false,pasos:[{titulo:'x',texto:'',segundos:5,modelo:'Superior'}]}}""", g64)
    pe.evaluate("__GE.tab('proy','guia')"); pe.wait_for_timeout(400)
    opts = pe.evaluate("Array.from(document.querySelectorAll('.guM option')).map(o=>o.textContent)")
    check(opts == ['Vista inicial del modelo', 'Vista: Superior'], f'editor: el paso ofrece las vistas del modelo ({opts})')
    check(pe.locator('#guAddM').count() == 1, 'editor: botón «+ Agregar paso en el modelo 3D»')
    pe.evaluate("__GE.tab('m3d','camara')"); pe.wait_for_timeout(800)
    check(pe.locator('.m3vR').count() == 1 and pe.locator('#m3vAdd').count() == 1, 'editor: 3D › Cámara lista las vistas y permite guardar otra')
    t = pe.evaluate("async()=>{const z=await __GE.zip({});const J=await JSZip.loadAsync(z.blob);return JSON.parse(await J.file('tour.json').async('string'))}")
    mh = t['scenes'][0]['modelHotspots'][0]
    check(mh.get('principal') is True and mh.get('vistas', [{}])[0].get('n') == 'Superior' and t['settings']['guia']['pasos'][0]['modelo'] == 'Superior', 'editor: el ZIP lleva modelo principal, vistas y paso en el modelo')
    check(not ee, f'editor sin errores ({ee[:2]})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
sys.exit(1 if fails else 0)
