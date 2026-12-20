"""Foto fija (no 360) y modelo 3D como pantalla principal (lo que usa el CESFAM en 3DVista).
Foto fija: se ve entera y sin deformar (esquinas en su lugar), encaje en pantalla vertical, límites de zoom,
versiones por fecha y cortina. Modelo principal: abre al iniciar, sus puntos llevan a la foto, «◀ Modelo 3D»
vuelve sin recargarlo, #escena= no lo abre. Importador .vtp: HFOV ≤ 90° = foto fija. Uso: python3 plana_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, io, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
TMP = tempfile.mkdtemp(prefix='plana_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js', 'model-viewer.min.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
os.makedirs(os.path.join(TMP, 'img'))
ROJO, VERDE, AZUL, AMARILLO, BLANCO = (200, 40, 40), (40, 180, 60), (40, 70, 200), (220, 200, 40), (240, 240, 240)
def foto(path, fondo=None):
    """Foto 16:9 con cuatro cuadrantes de color (para ver que no queda girada ni espejada) y una cruz al centro."""
    im = Image.new('RGB', (1600, 900)); d = ImageDraw.Draw(im)
    if fondo: d.rectangle([0, 0, 1600, 900], fill=fondo)
    else:
        d.rectangle([0, 0, 800, 450], fill=ROJO); d.rectangle([800, 0, 1600, 450], fill=VERDE)
        d.rectangle([0, 450, 800, 900], fill=AZUL); d.rectangle([800, 450, 1600, 900], fill=AMARILLO)
    d.rectangle([790, 300, 810, 600], fill=BLANCO); im.save(path, quality=90)
foto(os.path.join(TMP, 'img', 'f0.jpg')); foto(os.path.join(TMP, 'img', 'f1.jpg'), (150, 60, 160)); foto(os.path.join(TMP, 'img', 'f2.jpg'), (30, 160, 170))
Image.new('RGB', (1024, 512), (90, 90, 90)).save(os.path.join(TMP, 'img', 'e0.jpg'))
from medir3d_test_glb import caja_glb  # noqa: E402
caja_glb(os.path.join(TMP, 'caja.glb'))

def escena(i, name, eps=True):
    s = {"id": i, "name": name, "file": "img/f0.jpg", "width": 1600, "height": 900, "plana": {"hfov": 67},
         "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.17}, "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": []}
    if eps:
        s["epochBase"] = "04-01-2023"; s["epochs"] = [{"file": "img/f1.jpg", "width": 1600, "height": 900, "label": "21-11-2023"},
                                                      {"file": "img/f2.jpg", "width": 1600, "height": 900, "label": "13-08-2024"}]
    return s
def tour(principal):
    c1 = escena('cam1', 'Cam 1'); c2 = escena('cam2', 'Cam 2', False)
    mh = {"yaw": 0, "pitch": -0.5, "title": "Modelo CESFAM", "file": "caja.glb", "spin": False, "principal": principal,
          "panos": [{"id": "cam1", "pos": "0m 4m 0m", "nrm": "0m 1m 0m"}, {"id": "cam2", "pos": "3m 4m 1m", "nrm": "0m 1m 0m"}], "panoFly": False}
    c1["modelHotspots"] = [mh]
    return {"name": "CESFAM prueba", "format": "geomav-equirect-1", "settings": {}, "info": {}, "scenes": [c1, c2]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
for n, pr in [('t1.html', False), ('t2.html', True)]:
    open(os.path.join(TMP, n), 'w', encoding='utf8').write(HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour(pr)) + ';').replace('<!--MOTOR-->', ''))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP))
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
for s in (srvT, srvE): threading.Thread(target=s.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
def shot(pg): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
def es(c, ref, tol=40): return all(abs(a - b) < tol for a, b in zip(c, ref))
URL = f'http://127.0.0.1:{srvT.server_address[1]}/'

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + 't1.html'); pg.wait_for_timeout(2500)
    im = shot(pg)
    check(es(im.getpixel((300, 200)), ROJO) and es(im.getpixel((980, 200)), VERDE) and es(im.getpixel((300, 560)), AZUL) and es(im.getpixel((980, 560)), AMARILLO),
          f'foto fija: cada cuadrante en su lugar, sin girar ni espejar ({im.getpixel((300, 200))} {im.getpixel((980, 200))} {im.getpixel((300, 560))} {im.getpixel((980, 560))})')
    check(es(im.getpixel((8, 360)), ROJO, 200) and not es(im.getpixel((8, 360)), (0, 0, 0), 20), 'la foto llena la pantalla 16:9 (sin bordes negros a los lados)')
    check(es(im.getpixel((640, 300)), BLANCO) or es(im.getpixel((640, 420)), BLANCO), 'la cruz central queda al centro de la pantalla')
    # sin deformar: el borde rojo/azul (mitad de la foto) cae a media altura
    col = [im.getpixel((300, y)) for y in range(200, 560)]
    corte = next((200 + k for k, c in enumerate(col) if es(c, AZUL)), None)
    check(corte is not None and abs(corte - 360) < 12, f'la mitad de la foto queda a media pantalla (corte en y={corte})')
    # límites: no se puede alejar ni girar fuera de la foto
    r = pg.evaluate("""(function(){var s=GEOMAV.plana(Marzipano,'x',1600,900,67);
      var p=s.limiter({yaw:1,pitch:1,fov:3,width:1280,height:720});var q=s.limiter({yaw:1,pitch:1,fov:0.01,width:1280,height:720});
      var r=s.limiter({yaw:0,pitch:0,fov:3,width:720,height:1280});
      return {fov:p.fov,yaw:p.yaw,pitch:p.pitch,zf:q.fov,zy:q.yaw,vfov:r.fov}})()""")
    import math
    t = math.tan(67 * math.pi / 360); vf = 2 * math.atan(t * 900 / 1600)
    check(abs(r['fov'] - vf) < 1e-3 and abs(r['yaw']) < 1e-6 and abs(r['pitch']) < 1e-6, f'alejado al máximo: encaje exacto y centrado ({r})')
    check(abs(math.tan(r['zf'] / 2) - math.tan(vf / 2) / 2.5) < 1e-3 and r['zy'] > 0.05 and r['zy'] < 67 * math.pi / 360, 'acerca hasta 2,5× y deja moverse solo dentro de la foto')
    check(abs(r['vfov'] - 2 * math.atan(t * 1280 / 720)) < 1e-3, 'en pantalla vertical encaja por el ancho')
    # pantalla vertical real
    pg.set_viewport_size({'width': 400, 'height': 800}); pg.wait_for_timeout(800); im = shot(pg)
    check(es(im.getpixel((200, 60)), (0, 0, 0), 30) and es(im.getpixel((100, 380)), ROJO), 'celular vertical: foto entera al centro con franjas negras arriba y abajo')
    pg.set_viewport_size({'width': 1280, 'height': 720}); pg.wait_for_timeout(800)
    # versiones por fecha
    pg.click('#tl button[data-i="2"]'); pg.wait_for_timeout(900)
    check(es(shot(pg).getpixel((300, 200)), (30, 160, 170)), 'versión por fecha (13-08-2024) se ve como foto fija')
    pg.click('#tl button[data-i="0"]'); pg.wait_for_timeout(900)
    # cortina
    pg.click('#bCmp'); pg.wait_for_timeout(1500); im = shot(pg)
    check(es(im.getpixel((300, 200)), ROJO) and es(im.getpixel((1000, 200)), (30, 160, 170)), f'cortina: izquierda primera fecha, derecha la última, ambas como foto fija ({im.getpixel((300, 200))} {im.getpixel((1000, 200))})')
    pg.click('#bCmp'); pg.wait_for_timeout(500)
    check(not pg.evaluate("window.__m3pEstado().h"), 'sin modelo principal no aparece el botón Modelo 3D')
    check(not errs, f'sin errores de página ({errs[:2]})')

    # modelo principal
    errs.clear(); pg.goto(URL + 't2.html')
    pg.wait_for_function("(()=>{const v=document.querySelector('#m3d model-viewer');return v&&v.loaded})()", timeout=30000); pg.wait_for_timeout(800)
    e = pg.evaluate("window.__m3pEstado()")
    check(e['abierto'] and e['listo'], f'el tour parte en el modelo 3D a pantalla completa ({e})')
    box = pg.evaluate("(function(){var r=document.querySelector('#m3d .mbox').getBoundingClientRect();return [r.width,r.height]})()")
    check(box[0] >= 1279 and box[1] >= 719, f'el modelo ocupa toda la pantalla ({box})')
    check(pg.evaluate("getComputedStyle(document.querySelector('#m3d .m3X')).display") == 'none', 'sin ✕ (no se cierra: es la pantalla principal)')
    check(pg.evaluate("getComputedStyle(document.getElementById('bar')).zIndex>getComputedStyle(document.getElementById('m3d')).zIndex"), 'la barra del tour queda encima del modelo')
    n = pg.evaluate("document.querySelectorAll('#m3d .mvhs').length")
    check(n == 2, f'los 2 puntos de cámara se ven sobre el modelo ({n})')
    pg.evaluate("document.querySelectorAll('#m3d .mvhs')[0].click()"); pg.wait_for_timeout(1500)
    e = pg.evaluate("window.__m3pEstado()")
    check(not e['abierto'] and pg.evaluate("document.getElementById('m3dV').className") == 'show', 'al pulsar Cam 1 se oculta el modelo y aparece «◀ Modelo 3D»')
    check(es(shot(pg).getpixel((300, 200)), ROJO), 'y se ve la foto fija de la cámara')
    pg.evaluate("document.querySelector('#m3d model-viewer').__marca=1")
    pg.click('#m3dV'); pg.wait_for_timeout(800)
    e = pg.evaluate("window.__m3pEstado()")
    check(e['abierto'] and pg.evaluate("document.querySelector('#m3d model-viewer').__marca") == 1, '«◀ Modelo 3D» vuelve al mismo modelo sin recargarlo (conserva la cámara)')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check(pg.evaluate("window.__m3pEstado().abierto"), 'Esc no cierra la pantalla principal')
    pg.evaluate("document.querySelectorAll('#list a')[1].click()"); pg.wait_for_timeout(900)
    check(not pg.evaluate("window.__m3pEstado().abierto"), 'ir a otra escena desde el menú oculta el modelo')
    errs2 = list(errs)
    pg.goto(URL + 't2.html#escena=cam2'); pg.wait_for_timeout(3000)
    check(not pg.evaluate("window.__m3pEstado().abierto") and pg.evaluate("document.getElementById('m3dV').className") == 'show', 'enlace directo #escena= abre la escena, con «◀ Modelo 3D» disponible')
    check(not errs2, f'sin errores de página ({errs2[:2]})')

    # importador .vtp: HFOV ≤ 90 = foto fija
    pe = b.new_page(); pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1500)
    r = pe.evaluate("""(function(){var d={medias:[],locales:[],x:[
      {id:'p1','class':'PanoramaEditable',hfov:67,paths:['C:\\\\P\\\\Cam 1\\\\2023-01-04 Cam 1.jpg'],camera:'c1'},
      {id:'p2','class':'PanoramaEditable',hfov:360,paths:['C:\\\\P\\\\pano.jpg'],camera:'c2'}]};
      var r=GEOMAV.vtp.leer(d,'x.vtp');return r.escenas.map(function(e){return e.base.plana})})()""")
    check(r[0] == {'hfov': 67} and r[1] is None, f'importador: foto de 67° = foto fija, 360° = panorámica ({r})')
    # editor: una foto que no es 2:1 entra como foto fija; el ajuste viaja en el ZIP y vuelve al reabrirlo
    ee = []; pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.set_input_files('#fileImgs', os.path.join(TMP, 'img', 'f0.jpg')); pe.wait_for_timeout(2500)
    check(pe.evaluate("__GE.S.scenes[0].plana&&__GE.S.scenes[0].plana.hfov") == 70, 'editor: foto 16:9 se carga como foto fija (70°)')
    pe.evaluate("__GE.S.scenes[0].plana={hfov:67}")
    zb = pe.evaluate("async()=>{const z=await __GE.zip({});window.__zb=z.blob;const J=await JSZip.loadAsync(z.blob);const t=JSON.parse(await J.file('tour.json').async('string'));return t.scenes[0].plana}")
    check(zb == {'hfov': 67}, f'editor: el ZIP guarda la foto fija con su HFOV ({zb})')
    r2 = pe.evaluate("async()=>{await __GE.imp(new File([window.__zb],'t.zip'));await new Promise(r=>setTimeout(r,2500));const S=__GE.S.scenes;return S[S.length-1].plana}")
    check(bool(r2) and r2.get('hfov') == 67, f'editor: al reabrir el ZIP sigue siendo foto fija ({r2})')
    check(not ee, f'editor sin errores ({ee[:2]})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
sys.exit(1 if fails else 0)
