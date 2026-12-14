"""Medir sobre el modelo 3D: cálculos (distancia, desnivel, pendiente, área en planta y real, altura, escala),
botón 📏 en la ventana del modelo, clic real sobre una caja de 10 × 4 × 6 m y opción del editor. Uso: python3 medir3d_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, struct
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='m3d_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js', 'model-viewer.min.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
os.makedirs(os.path.join(TMP, 'img')); Image.new('RGB', (1024, 512), (60, 90, 140)).save(os.path.join(TMP, 'img', 'e0.jpg'))

def caja_glb(path, sx=10.0, sy=4.0, sz=6.0):
    """Caja sólida de sx × sy × sz metros, base en y=0, centrada en x/z."""
    x0, x1, z0, z1 = -sx / 2, sx / 2, -sz / 2, sz / 2
    caras = [  # 4 vértices por cara, normal hacia afuera
        ((x0, 0, z1), (x1, 0, z1), (x1, sy, z1), (x0, sy, z1), (0, 0, 1)),
        ((x1, 0, z0), (x0, 0, z0), (x0, sy, z0), (x1, sy, z0), (0, 0, -1)),
        ((x1, 0, z1), (x1, 0, z0), (x1, sy, z0), (x1, sy, z1), (1, 0, 0)),
        ((x0, 0, z0), (x0, 0, z1), (x0, sy, z1), (x0, sy, z0), (-1, 0, 0)),
        ((x0, sy, z1), (x1, sy, z1), (x1, sy, z0), (x0, sy, z0), (0, 1, 0)),
        ((x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1), (0, -1, 0))]
    pos, nor, idx = [], [], []
    for c in caras:
        b = len(pos)
        for v in c[:4]: pos.append(v); nor.append(c[4])
        idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    pb = b''.join(struct.pack('<3f', *v) for v in pos); nb = b''.join(struct.pack('<3f', *v) for v in nor)
    ib = b''.join(struct.pack('<H', i) for i in idx); ib += b'\0' * ((4 - len(ib) % 4) % 4)
    binb = pb + nb + ib
    gl = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
          "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "indices": 2, "material": 0}]}],
          "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [0.8, 0.6, 0.4, 1], "metallicFactor": 0, "roughnessFactor": 1}}],
          "buffers": [{"byteLength": len(binb)}],
          "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(pb), "target": 34962},
                          {"buffer": 0, "byteOffset": len(pb), "byteLength": len(nb), "target": 34962},
                          {"buffer": 0, "byteOffset": len(pb) + len(nb), "byteLength": len(idx) * 2, "target": 34963}],
          "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(pos), "type": "VEC3", "min": [x0, 0, z0], "max": [x1, sy, z1]},
                        {"bufferView": 1, "componentType": 5126, "count": len(nor), "type": "VEC3"},
                        {"bufferView": 2, "componentType": 5123, "count": len(idx), "type": "SCALAR"}]}
    js = json.dumps(gl).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
    open(path, 'wb').write(out)
caja_glb(os.path.join(TMP, 'caja.glb'))

def tour(mh):
    return {"name": "Medir 3D", "format": "geomav-equirect-1", "settings": {}, "info": {},
            "scenes": [{"id": "s1", "name": "Obra", "file": "img/e0.jpg", "width": 1024, "height": 512, "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.5},
                        "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": [], "modelHotspots": [mh]}]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
for nombre, mh in [('t1.html', {"yaw": 0, "pitch": 0, "title": "Caja", "file": "caja.glb", "spin": False, "orbH": 0, "orbV": 60}),
                   ('t2.html', {"yaw": 0, "pitch": 0, "title": "Caja", "file": "caja.glb", "spin": False, "noMedir": True})]:
    open(os.path.join(TMP, nombre), 'w', encoding='utf8').write(HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour(mh)) + ';').replace('<!--MOTOR-->', ''))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP))
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
for s in (srvT, srvE): threading.Thread(target=s.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
ST = "window.__m3dMedir.estado()"
def abrir_modelo(pg):
    pg.evaluate("document.querySelector('#pano .hs').click()")
    pg.wait_for_function("(()=>{const v=document.querySelector('#m3d model-viewer');return v&&v.loaded})()", timeout=30000); pg.wait_for_timeout(800)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/t1.html'); pg.wait_for_timeout(1200)
    # cálculos
    r = pg.evaluate("GEOMAV.med3dTxt(GEOMAV.med3d([[0,0,0],[3,0,4],[3,2,4]],'dist'))")
    check(r == ['Distancia 7,00 m · 2 tramos', 'Horizontal 5,00 m', 'Desnivel +2,00 m · pendiente 40,0 %'], f'distancia, horizontal, desnivel y pendiente ({r})')
    r = pg.evaluate("GEOMAV.med3dTxt(GEOMAV.med3d([[0,0,0],[10,0,0],[10,5,10],[0,5,10]],'area'))")
    check(r == ['Área en planta 100,00 m²', 'Área real (inclinada) 111,80 m²', 'Perímetro 42,36 m'], f'área en planta y real ({r})')
    r = pg.evaluate("GEOMAV.med3dTxt(GEOMAV.med3d([[0,0,0],[0,1.5,2],[9,9,9]],'alto',2))")
    check(r == ['Altura 3,00 m', 'Distancia horizontal 4,00 m'], f'altura con escala 2 m por unidad ({r})')
    r = pg.evaluate("GEOMAV.med3dTxt(GEOMAV.med3d([[0,0,0],[200,0,0],[200,0,100],[0,0,100]],'area'))[0]")
    check('(2,0000 ha)' in r, f'áreas grandes también en hectáreas ({r})')
    # ventana del modelo
    abrir_modelo(pg)
    check(pg.is_visible('#m3d .m3M'), 'la ventana del modelo trae el botón 📏')
    pg.click('#m3d .m3M'); pg.wait_for_timeout(200)
    check(pg.is_visible('#m3d .m3mp') and 'Toca dos o más puntos' in pg.inner_text('#m3d .m3mr'), 'abre el panel de medir con la instrucción')
    vb = pg.evaluate("(()=>{const r=document.querySelector('#m3d model-viewer').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    cx, cy = vb[0] + vb[2] / 2, vb[1] + vb[3] / 2
    hit = pg.evaluate(f"(()=>{{const h=document.querySelector('#m3d model-viewer').positionAndNormalFromPoint({cx},{cy});return h?[h.position.x,h.position.y,h.position.z]:null}})()")
    check(hit is not None, f'el clic al centro cae sobre la caja ({hit})')
    pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
    pg.mouse.click(cx + 60, cy + 20); pg.wait_for_timeout(300)
    e = pg.evaluate(ST)
    check(len(e['P']) == 2 and e['txt'] and e['txt'][0].startswith('Distancia'), f'dos clics reales sobre el modelo miden ({e["txt"]})')
    check(pg.locator('#m3d .mvm').count() == 2 and pg.locator('#m3d .m3ms polyline').count() == 1, 'marca los puntos y dibuja la línea')
    pg.screenshot(path='/tmp/medir3d.png')
    # puntos conocidos sobre la caja (10 × 4 × 6)
    pg.click('#m3d .m3c')
    pg.evaluate("[[-5,4,-3],[5,4,-3],[5,4,3],[-5,4,3]].forEach(q=>window.__m3dMedir.agregar(q))"); pg.wait_for_timeout(100)
    check(pg.evaluate(ST)['txt'][0] == 'Distancia 26,00 m · 3 tramos', 'tramos sobre el techo de la caja: 10 + 6 + 10 = 26 m')
    pg.click('#m3d [data-m="area"]'); pg.evaluate("[[-5,4,-3],[5,4,-3],[5,4,3],[-5,4,3]].forEach(q=>window.__m3dMedir.agregar(q))"); pg.wait_for_timeout(100)
    e = pg.evaluate(ST)
    check(e['txt'][0] == 'Área en planta 60,00 m²' and e['txt'][2] == 'Perímetro 32,00 m', f'área del techo 60 m² y perímetro 32 m ({e["txt"]})')
    check(pg.locator('#m3d .m3ms polygon').count() == 1, 'el área se dibuja como polígono')
    pg.click('#m3d [data-m="alto"]'); pg.evaluate("[[5,0,3],[5,4,3],[0,0,0]].forEach(q=>window.__m3dMedir.agregar(q))")
    check(pg.evaluate(ST)['P'] == [[0, 0, 0]], 'en Altura, un tercer punto empieza una medida nueva')
    pg.evaluate("window.__m3dMedir.agregar([0,4,0])")
    check(pg.evaluate(ST)['txt'][0] == 'Altura 4,00 m', 'altura de la caja 4 m')
    pg.click('#m3d .m3u'); check(len(pg.evaluate(ST)['P']) == 1, 'Deshacer quita el último punto')
    pg.click('#m3d .m3M'); pg.wait_for_timeout(100)
    check(not pg.is_visible('#m3d .m3mp') and pg.locator('#m3d .mvm').count() == 0, 'al apagar Medir se limpian los puntos')
    check(not errs, f'sin errores JS ({errs})')
    pg2 = b.new_page(viewport={'width': 1280, 'height': 800})
    pg2.goto(f'http://127.0.0.1:{srvT.server_address[1]}/t2.html'); pg2.wait_for_timeout(1200); abrir_modelo(pg2)
    check(not pg2.is_visible('#m3d .m3M'), 'el editor puede ocultar el botón Medir en un modelo')
    # editor: opción de escala viaja en el tour
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []
    pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1000)
    src = open(os.path.join(ED, 'index.html'), encoding='utf8').read()
    check("['noMedir','escala','animName'" in src and "num('escala','Escala: metros por unidad del modelo'" in src, 'el editor guarda “Ocultar Medir” y la escala del modelo y las reabre')
    check(not ee, f'sin errores JS en el editor ({ee})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
