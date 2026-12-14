"""Importar proyecto de 3DVista (.vtp): lector de datos (panoramas, nombres, vista inicial, fechas del comparador,
modelo 3D y sus puntos) y flujo del editor (elegir .vtp, elegir archivos, importar, exportar).
Usa un .vtp sintético con la misma estructura que los proyectos reales; si existe la carpeta de Vilches
en /mnt/project-files también lo prueba con el proyecto real. Uso: python3 vtp_test.py"""
import http.server, threading, functools, os, json, shutil, tempfile, zipfile, struct, base64, io, subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='vtp_')
def pid(n): return 'panorama_%08X_2929_9A8D_41C4_78AB131011F1' % n
def pano(n, ruta, yaw=0, pitch=0):
    return {"class": "PanoramaEditable", "id": pid(n), "paths": [ruta], "camera": "this." + pid(n) + "_camera", "hfov": 360, "vfov": 180,
            "width": 2048, "height": 1024, "sourceType": "erect", "gpsData": {"class": "GPSData", "latitude": -35.5, "longitude": -71.3, "altitude": 400},
            "frames": [{"class": "CubicPanoramaFrame", "cube": {"class": "ImageResource", "levels": []}}]}, \
           {"class": "PanoramaCamera", "id": pid(n) + "_camera", "initialPosition": {"class": "PanoramaCameraPosition", "yaw": yaw, "pitch": pitch}}
R = 'C:\\Proyectos_3Dvista\\Obra\\02_Fotos_Comparador\\'
defs = []
P = [(1, R + 'Cam 1\\01- 05-09-2026.jpg', 90, -10), (2, R + 'Cam 1\\01- 17-10-2026_alineada.jpg', 0, 0), (3, R + 'Cam 2\\2026-09-05 Cam 2.jpg', 0, 0),
     (4, R + 'Cam 2\\2026-10-17 Cam 2.jpg', 0, 0), (5, 'C:\\Vuelo\\DJI_20261208150822_0003_V.JPG', -150, -30), (6, 'C:\\Vuelo\\DJI_20261208150950_0004_V.JPG', 0, 0)]
for n, r, y, pt in P: defs += list(pano(n, r, y, pt))
sprites = [{"class": "AnimatedSpriteModel3DObject", "id": "sprite_A", "label": "Cam 1", "worldPosition": {"x": 1.5, "y": 2, "z": -3},
            "behaviours": [{"action": "openPanorama", "class": "PanoramaBehaviour", "media": "this." + pid(2)}]},
           {"class": "AnimatedSpriteModel3DObject", "id": "sprite_B", "label": "Norte", "x": -4, "y": 1, "z": 2,
            "behaviours": [{"class": "ExecuteJavascriptBehaviour", "action": "executeJavascript", "code": "(function(T){var o=T['" + pid(5) + "'];})(this);"}]},
           {"class": "AnimatedSpriteModel3DObject", "id": "sprite_C", "label": "Nada", "worldPosition": {"x": 0, "y": 0, "z": 0}, "behaviours": []}]
model = {"class": "Model3D", "id": "model_X", "path": "C:\\Proyectos_3Dvista\\Obra\\01_Modelo_3D\\obra.glb", "objects": ["this.model_X_0", "this.sprite_A", "this.sprite_B", "this.sprite_C"]}
script = {"class": "ShowProject", "medias": ["this.model_X"] + ["this." + pid(n) for n, *_ in P],
          "locales": [{"class": "Locale", "data": {pid(5) + ".label": {"class": "LocaleValue", "value": "Vista Norte"}, "model_X.label": {"class": "LocaleValue", "value": "Modelo de la obra"}}}],
          "preloadPlayer": {"class": "Player", "definitions": defs + sprites + [model]}}
vtp = os.path.join(TMP, 'Obra_Prueba_v07.vtp')
with zipfile.ZipFile(vtp, 'w') as z:
    z.writestr('script.js', json.dumps(script)); z.writestr('version', '2026.1.2'); z.writestr('info', '{"class":"SkinInfo"}')
FOT = os.path.join(TMP, 'Obra'); os.makedirs(FOT)
cols = [(40, 90, 160), (160, 90, 40), (40, 160, 90), (120, 60, 140), (200, 200, 60), (60, 200, 200)]
for (n, r, *_), c in zip(P, cols): Image.new('RGB', (2048, 1024), c).save(os.path.join(FOT, r.split('\\')[-1]), quality=70)
# modelo glb mínimo (un triángulo)
pos = struct.pack('<9f', 0, 0, 0, 1, 0, 0, 0, 1, 0)
gl = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
      "buffers": [{"byteLength": 36}], "bufferViews": [{"buffer": 0, "byteLength": 36}], "accessors": [{"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3", "min": [0, 0, 0], "max": [1, 1, 0]}]}
js = json.dumps(gl).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(os.path.join(FOT, 'obra.glb'), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + 36) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', 36, 0x004E4942) + pos)
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
# 1) lector en Node
open(os.path.join(TMP, 'script.json'), 'w').write(json.dumps(script))
out = subprocess.run(['node', '-e', """
global.window=globalThis;require(process.argv[1]+'/visor/icons.js');var V=require(process.argv[1]+'/vtp-import.js');
var r=V.leer(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),'Obra_Prueba_v07.vtp');
console.log(JSON.stringify({nombre:r.nombre,esc:r.escenas.map(function(e){return [e.nombre,e.base.archivo,e.baseEtiqueta,e.versiones.map(function(v){return v.etiqueta}),+(e.base.vista.yaw*180/Math.PI).toFixed(1),+(e.base.vista.pitch*180/Math.PI).toFixed(1)]}),
 mod:r.modelos.map(function(m){return [m.nombre,m.archivo,m.spots.map(function(s){return [s.etiqueta,s.escena,s.pos]})]}),avisos:r.avisos,arch:Object.keys(r.archivos).length,
 emp:V.emparejar(r,['01- 05-09-2026.JPG','obra.glb']).faltan.length}));""", ED, os.path.join(TMP, 'script.json')], capture_output=True, text=True)
r = json.loads(out.stdout or '{}') if out.returncode == 0 else {}
if out.returncode: print(out.stderr)
check(r.get('nombre') == 'Obra Prueba', f'nombre del tour desde el archivo, sin la versión ({r.get("nombre")})')
E = r.get('esc', [])
check(len(E) == 4, f'4 escenas: 2 cámaras de comparador + 2 fotos sueltas ({[e[0] for e in E]})')
check(E and E[0][:4] == ['Cam 1', '01- 05-09-2026.jpg', '05-09-2026', ['17-10-2026']], f'Cam 1 con base y versión por fecha ({E[:1]})')
check(len(E) > 1 and E[1][2:4] == ['05-09-2026', ['17-10-2026']], 'Cam 2 reconoce fechas escritas como AAAA-MM-DD')
check(len(E) > 2 and E[2][0] == 'Vista Norte' and E[3][0] == 'DJI 20261208150950 0004 V', 'nombres de 3DVista, o del archivo si no tienen')
check(len(E) > 2 and E[2][4:] == [-150.0, -30.0] and E[0][4:] == [90.0, -10.0], 'vista inicial (yaw/pitch) de cada panorámica')
M = r.get('mod', [])
check(M and M[0][0] == 'Modelo de la obra' and M[0][1] == 'obra.glb', 'modelo 3D con su nombre y archivo')
check(M and [s[:2] for s in M[0][2]] == [['Cam 1', 'cam:Cam 1'], ['Norte', pid(5)], ['Nada', '']], f'puntos del modelo → escena (por openPanorama y por script) ({M and M[0][2]})')
check(r.get('avisos') and 'no llevan a una panorámica' in r['avisos'][0], 'avisa de puntos sin destino')
check(r.get('arch') == 7 and r.get('emp') == 5, 'empareja archivos por nombre sin importar mayúsculas')

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []
    pe.on('pageerror', lambda e: ee.append(str(e))); pe.on('dialog', lambda d: d.accept())
    pe.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
    pe.set_input_files('#fileVtp', vtp); pe.wait_for_selector('#vtpDlg.open', timeout=10000)
    t = pe.inner_text('#vtpDlg')
    check('4' in t and 'Cam 1' in t and 'Modelo 3D: Modelo de la obra' in t and pe.is_disabled('#vtpGo'), 'muestra el resumen y espera las fotos')
    pe.set_input_files('#fileVtpFs', [os.path.join(FOT, f) for f in sorted(os.listdir(FOT)) if 'DJI_20261208150950' not in f]); pe.wait_for_timeout(300)
    t = pe.inner_text('#vtpDlg')
    check('Encontrados 6 de 7' in t and 'DJI_20261208150950_0004_V.JPG' in t, 'cuenta los encontrados y lista los que faltan')
    pe.click('#vtpGo'); pe.wait_for_function('window.__GE.S.scenes.length===3', timeout=60000); pe.wait_for_timeout(500)
    st = pe.evaluate("""(()=>{const S=__GE.S;return {name:S.name,esc:S.scenes.map(s=>[s.name,s.epochBase,(s.epochs||[]).map(e=>e.label),+(s.init.yaw*180/Math.PI).toFixed(1)]),
      mod:S.scenes[0].hs.filter(h=>h.type==='modelo').map(h=>[h.title,h.fname,(h.panos||[]).map(x=>[x.id,x.pos])]),ids:S.scenes.map(s=>s.id)}})()""")
    check(st['name'] == 'Obra Prueba', 'el tour toma el nombre del proyecto')
    check([e[:3] for e in st['esc']] == [['Cam 1', '05-09-2026', ['17-10-2026']], ['Cam 2', '05-09-2026', ['17-10-2026']], ['Vista Norte', '', []]], f'escenas importadas con versiones por fecha ({st["esc"]})')
    check(st['esc'][2][3] == -150.0, 'respeta la vista inicial')
    md = st['mod']
    check(md and md[0][0] == 'Modelo de la obra' and [x[1] for x in md[0][2]] == ['1.5m 2m -3m', '-4m 1m 2m'] and md[0][2][0][0] == st['ids'][0] and md[0][2][1][0] == st['ids'][2],
          f'modelo 3D con las panorámicas ubicadas en sus puntos ({md})')
    check('Listo: 3 escenas, 2 versiones por fecha, 1 modelo' in pe.inner_text('#vtpP'), 'informa el resultado')
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    tj = json.loads(zipfile.ZipFile(io.BytesIO(base64.b64decode(b64))).read('tour.json').decode())
    s0 = tj['scenes'][0]
    check(len(s0.get('epochs', [])) == 1 and s0['modelHotspots'][0]['panos'][0]['pos'] == '1.5m 2m -3m', 'lo importado se exporta como tour GEOMAV (versiones y modelo)')
    check(not ee, f'sin errores JS ({ee})')
    # proyecto real, si está disponible
    V = '/mnt/project-files/vilches/Vilches'
    if os.path.exists(V + '/05_Proyecto_3DVista/Vilches_v10.vtp'):
        pr = b.new_page(viewport={'width': 1400, 'height': 900}); er = []
        pr.on('pageerror', lambda e: er.append(str(e))); pr.on('dialog', lambda d: d.accept())
        pr.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); pr.wait_for_timeout(1000)
        pr.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')
        pr.set_input_files('#fileVtp', V + '/05_Proyecto_3DVista/Vilches_v10.vtp'); pr.wait_for_selector('#vtpDlg.open')
        fotos = [os.path.join(V, '02_Fotos_360', f) for f in sorted(os.listdir(V + '/02_Fotos_360'))]
        # en el disco las fotos fueron renombradas (Vilches_360_01_DJI_…): se copian con el nombre que espera 3DVista
        tmpv = tempfile.mkdtemp(); fs = []
        for f in fotos:
            n = os.path.basename(f); n2 = n[n.index('DJI_'):] if 'DJI_' in n else n; q = os.path.join(tmpv, n2)
            Image.open(f).resize((4096, 2048)).save(q, quality=80); fs.append(q)
        pr.set_input_files('#fileVtpFs', fs); pr.wait_for_timeout(300)
        pr.click('#vtpGo'); pr.wait_for_function('window.__GE.S.scenes.length===4', timeout=120000)
        nm = pr.evaluate("__GE.S.scenes.map(s=>s.name)")
        check(nm == ['Norte', 'Centro', 'Arriba a 80m', 'Sur'], f'proyecto real Vilches: 4 escenas con sus nombres de 3DVista ({nm})')
        check(not er, f'sin errores JS con el proyecto real ({er})')
    else:
        print('(sin carpeta de Vilches: se omite la prueba con el proyecto real)')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
raise SystemExit(1 if fails else 0)
