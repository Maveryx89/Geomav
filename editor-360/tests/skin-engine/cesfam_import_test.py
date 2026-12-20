"""Importar un proyecto con la forma del CESFAM Paillaco (.vtp sintético): cámaras con fotos fijas (HFOV < 90°) por fecha,
modelo 3D con puntos, álbumes de fotos, galería propia de videos de YouTube (destacado + vuelos con fecha) y contacto/GA
escritos en los scripts. Revisa el lector, el editor (álbumes, videos, menú, GA, modelo principal) y el tour exportado:
parte en el modelo, menú con los álbumes y videos, y «▶ Vuelo NN» en la fecha que tiene video. Uso: python3 cesfam_import_test.py"""
import http.server, threading, functools, os, json, tempfile, zipfile, base64, io, sys, subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
from medir3d_test_glb import caja_glb  # noqa: E402
TMP = tempfile.mkdtemp(prefix='cesfam_')
def pid(n): return 'panorama_%08X_2000_1D39_419E_E094260E8FB2' % n
RC = 'C:\\Proyectos_3Dvista\\CESFAM_Paillaco\\02_Fotos_Comparador\\'
P = [(1, RC + 'Cam 1\\2023-01-04 Cam 1.jpg', 67), (2, RC + 'Cam 1\\2024-08-13 Cam 1.jpg', 67), (3, RC + 'Cam 2\\2023-01-04 Cam 2.jpg', 60), (4, RC + 'Cam 2\\2024-08-13 Cam 2.jpg', 60)]
defs = []
for n, r, hf in P:
    defs += [{"class": "PanoramaEditable", "id": pid(n), "paths": [r], "camera": "this." + pid(n) + "_camera", "hfov": hf, "hfovMax": hf, "vfov": hf * 9 / 16,
              "width": 1600, "height": 900, "sourceType": "erect"},
             {"class": "PanoramaCamera", "id": pid(n) + "_camera", "initialPosition": {"class": "PanoramaCameraPosition", "yaw": 0, "pitch": 0, "hfov": hf}}]
sprites = [{"class": "AnimatedSpriteModel3DObject", "id": "sp1", "label": "Cam 1", "worldPosition": {"x": 0, "y": 4, "z": 0}, "behaviours": [{"action": "openPanorama", "media": "this." + pid(1)}]},
           {"class": "AnimatedSpriteModel3DObject", "id": "sp2", "label": "Cam 2", "worldPosition": {"x": 3, "y": 4, "z": 1}, "behaviours": [{"action": "openPanorama", "media": "this." + pid(3)}]}]
model = {"class": "Model3D", "id": "model_C", "path": "C:\\Proyectos_3Dvista\\CESFAM_Paillaco\\01_Modelo_3D\\Cesfam Paillaco 2.1.glb", "objects": ["this.sp1", "this.sp2"], "camera": "this.cam_C"}
# cámara de vuelo inicial del modelo en 3DVista: en (-10, 24, -10), mirando a 135° y 30° hacia abajo
camC = {"class": "FlyOverModel3DCamera", "id": "cam_C", "initialX": -10, "initialY": 24, "initialZ": -10, "initialYaw": 135, "initialPitch": -30, "initialFov": 75}
RP = 'C:\\Proyectos_3Dvista\\CESFAM_Paillaco\\03_Planos\\'
fotos = [{"class": "PhotoEditable", "id": "photo_A", "path": RP + "Plano_02_Planta_acceso_A.jpg"}, {"class": "PhotoEditable", "id": "photo_B", "path": RP + "Plano_03_Planta_acceso_B.jpg"},
         {"class": "PhotoEditable", "id": "photo_U", "path": RP + "Plano_01_Emplazamiento.jpg"}]
albums = [{"class": "PhotoAlbumEditable", "id": "album_P", "playList": "this.album_P_AlbumPlayList"},
          {"class": "PhotoPlayList", "id": "album_P_AlbumPlayList", "items": [{"class": "PhotoPlayListItem", "media": "this.photo_A"}, {"class": "PhotoPlayListItem", "media": "this.photo_B"}]},
          {"class": "PhotoAlbumEditable", "id": "album_U", "playList": "this.album_U_AlbumPlayList"},
          {"class": "PhotoPlayList", "id": "album_U_AlbumPlayList", "items": [{"class": "PhotoPlayListItem", "media": "this.photo_U"}]}]
JS = ("(function(T){ var E={id:'k45lIe5YZj4',t:'Time lapse de la obra'}; var V=[{id:'3wDPf-XMMaU',t:'Vuelo 19',d:'13-08-2024'},"
      "{id:'nWgvclGVTP0',t:'Vuelo 18',d:'10-02-2024'},{fecha:'2023'},{id:'AbCdEfGhIjK',t:'Vuelo 01',d:'04-01-2023'}]; "
      "var CFG={GA:'G-WRLQ3MLLSD',WA:'56900000000',MAIL:'obra@ejemplo.cl',WEB:'https://geomav.me',MSG:'Hola, vi el recorrido'}; })(this);")
panel = {"class": "Container", "id": "Container_LEFT", "data": {"name": "--- LEFT PANEL"}, "behaviours": [{"class": "ExecuteJavascriptBehaviour", "action": "executeJavascript", "code": JS}]}
loc = {"album_P.label": "Planos", "album_U.label": "Ubicación", "photo_A.label": "Plano_02_Planta_acceso_A", "model_C.label": "Modelo CESFAM"}
script = {"class": "ShowProject", "medias": ["this.model_C"] + ["this." + pid(n) for n, *_ in P],
          "locales": [{"class": "Locale", "data": {k: {"class": "LocaleValue", "value": v} for k, v in loc.items()}}],
          "definitions": defs + sprites + [model, camC] + fotos + albums + [panel]}
vtp = os.path.join(TMP, 'CESFAM_v36.vtp')
with zipfile.ZipFile(vtp, 'w') as z: z.writestr('script.js', json.dumps(script)); z.writestr('version', '2026.1.2')
FOT = os.path.join(TMP, 'archivos'); os.makedirs(FOT)
for (n, r, _), c in zip(P, [(200, 40, 40), (40, 70, 200), (40, 180, 60), (220, 200, 40)]): Image.new('RGB', (1600, 900), c).save(os.path.join(FOT, r.split('\\')[-1]), quality=80)
for f in fotos: Image.new('RGB', (1200, 850), (230, 230, 230)).save(os.path.join(FOT, f['path'].split('\\')[-1]), quality=70)
caja_glb(os.path.join(FOT, 'Cesfam Paillaco 2.1.glb'))
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
# 1) lector
open(os.path.join(TMP, 's.json'), 'w').write(json.dumps(script))
out = subprocess.run(['node', '-e', "global.window=globalThis;require(process.argv[1]+'/visor/icons.js');var V=require(process.argv[1]+'/vtp-import.js');"
                      "var r=V.leer(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),'CESFAM_v36.vtp');"
                      "console.log(JSON.stringify({esc:r.escenas.map(e=>[e.nombre,e.base.plana,e.versiones.length]),alb:r.albumes.map(a=>[a.nombre,a.fotos.map(f=>f.archivo)]),vid:r.videos,c:r.contacto,arch:Object.keys(r.archivos).length,cam:r.modelos[0].camara}))",
                      ED, os.path.join(TMP, 's.json')], capture_output=True, text=True)
r = json.loads(out.stdout) if out.returncode == 0 else {}
if out.returncode: print(out.stderr)
check(r.get('esc') == [['Cam 1', {'hfov': 67}, 1], ['Cam 2', {'hfov': 60}, 1]], f'lector: cámaras como foto fija con su HFOV y 2 fechas ({r.get("esc")})')
check(r.get('alb') == [['Planos', ['Plano_02_Planta_acceso_A.jpg', 'Plano_03_Planta_acceso_B.jpg']], ['Ubicación', ['Plano_01_Emplazamiento.jpg']]], f'lector: álbumes con sus fotos ({r.get("alb")})')
V = r.get('vid', [])
check([v['id'] for v in V] == ['k45lIe5YZj4', '3wDPf-XMMaU', 'nWgvclGVTP0', 'AbCdEfGhIjK'] and V[0].get('destacado') and V[1]['fecha'] == '13-08-2024', f'lector: videos (destacado primero, luego los vuelos con fecha) ({[v["titulo"] for v in V]})')
check(r.get('c', {}).get('whatsapp') == '56900000000' and r['c']['correo'] == 'obra@ejemplo.cl' and r['c']['ga'] == 'G-WRLQ3MLLSD', 'lector: contacto y GA de los scripts del tour')
check(r.get('cam') == {'orbH': 225, 'orbV': 60, 'radM': 40, 'camT': '14.495m 4m 14.495m', 'fov': 47}, f'lector: vista inicial del modelo desde la cámara de 3DVista ({r.get("cam")})')
check(r.get('arch') == 8, f'lector: pide 4 fotos + modelo + 3 fotos de álbum ({r.get("arch")})')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED)); threading.Thread(target=srvE.serve_forever, daemon=True).start()
OUT = os.path.join(TMP, 'tour'); os.makedirs(OUT)
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=OUT)); threading.Thread(target=srvT.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []; pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.on('dialog', lambda d: d.accept())
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.set_input_files('#fileVtp', vtp); pe.wait_for_selector('#vtpDlg.open', timeout=10000)
    t = pe.inner_text('#vtpDlg')
    check('2 álbum' in t and '4 videos' in t, f'diálogo: anuncia álbumes y videos')
    pe.set_input_files('#fileVtpFs', [os.path.join(FOT, f) for f in sorted(os.listdir(FOT))]); pe.wait_for_timeout(400)
    pe.click('#vtpGo'); pe.wait_for_function('window.__GE.S.scenes.length===2&&window.__GE.S.videos.length===4', timeout=60000); pe.wait_for_timeout(800)
    st = pe.evaluate("""(()=>{const S=__GE.S;return {plana:S.scenes.map(s=>s.plana&&s.plana.hfov),alb:S.albums.map(a=>[a.name,a.images.length]),vid:S.videos.map(v=>v.title),
        ga:S.set.gaId,menu:S.tmenu.map(m=>[m.label,m.act,m.val]),pr:S.scenes[0].hs.filter(h=>h.type==='modelo').map(h=>!!h.principal),camT:(S.scenes[0].hs.find(h=>h.type==='modelo')||{}).camT}})()""")
    check(st['plana'] == [67, 60], f'editor: cámaras como foto fija ({st["plana"]})')
    check(st['alb'] == [['Planos', 2], ['Ubicación', 1]], f'editor: álbumes con sus fotos ({st["alb"]})')
    check(st['vid'][:2] == ['Time lapse de la obra', 'Vuelo 19 · 13-08-2024'] and len(st['vid']) == 4, f'editor: videos con título y fecha ({st["vid"]})')
    check(st['ga'] == 'G-WRLQ3MLLSD', 'editor: ID de Google Analytics')
    check(st['pr'] == [True], 'editor: el modelo queda como pantalla principal')
    check(st.get('camT') == '14.495m 4m 14.495m', f'editor: el modelo guarda el punto de mira de 3DVista ({st.get("camT")})')
    lab = [m[0] for m in st['menu']]
    check(lab == ['Modelo 3D', 'Planos', 'Ubicación', 'Videos', 'WhatsApp', 'Correo', 'Sitio web'], f'editor: menú como el del CESFAM ({lab})')
    check(not ee, f'editor sin errores ({ee[:2]})')
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    zipfile.ZipFile(io.BytesIO(base64.b64decode(b64))).extractall(OUT)
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.route('**/*youtube*/**', lambda rt: rt.abort()); pg.route('**/googletagmanager.com/**', lambda rt: rt.abort())
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/index.html')
    pg.wait_for_function("(()=>{const v=document.querySelector('#m3d model-viewer');return v&&v.loaded})()", timeout=40000); pg.wait_for_timeout(500)
    check(pg.evaluate("window.__m3pEstado().abierto"), 'tour exportado: parte en el modelo 3D')
    cam = pg.evaluate("(()=>{const v=document.querySelector('#m3d model-viewer');return [v.getAttribute('camera-target'),v.getAttribute('camera-orbit')]})()")
    check(cam == ['14.495m 4m 14.495m', '225deg 60deg 40.000m'], f'tour exportado: el modelo parte en la vista de 3DVista ({cam})')
    check(pg.inner_text('#ttl') == 'CESFAM · Modelo CESFAM', f'título: nombra el modelo, no la última cámara ({pg.inner_text("#ttl")})')
    m = pg.evaluate("Array.from(document.querySelectorAll('#tmDD button span')).map(s=>s.textContent)")
    check(m[:4] == ['Modelo 3D', 'Planos', 'Ubicación', 'Videos'], f'tour exportado: menú con modelo, álbumes y videos ({m})')
    pg.evaluate("document.querySelectorAll('#m3d .mvhs')[0].click()"); pg.wait_for_timeout(1500)
    check(pg.evaluate("document.querySelectorAll('#pano .hs.modelo').length") == 0, 'en la foto no se repite el punto del modelo principal (ya está «◀ Modelo 3D»)')
    check(pg.inner_text('#ttl') == 'CESFAM · Cam 1', f'título: vuelve a la cámara al salir del modelo ({pg.inner_text("#ttl")})')
    kids = pg.evaluate("Array.from(document.getElementById('tl').children).map(b=>b.id||b.textContent).slice(0,3)")
    check(kids[:2] == ['tlPlay', 'tlVid'], f'«▶ Vuelo» queda junto a ▶, siempre a la vista ({kids})')
    sol = pg.evaluate("(()=>{const a=document.getElementById('tl').getBoundingClientRect(),b=document.getElementById('vc').getBoundingClientRect();return a.right<=b.left||a.bottom<=b.top})()")
    check(sol, 'la línea de fechas no tapa los botones ▲▼◀▶')
    tl = pg.evaluate("Array.from(document.querySelectorAll('#tl button[data-i]')).map(b=>[b.textContent,b.classList.contains('vid')])")
    check(tl == [['04-01-2023', True], ['13-08-2024', True]], f'línea de tiempo marca las fechas con video ({tl})')
    vb = pg.evaluate("(()=>{const b=document.getElementById('tlVid');return [b.textContent,b.style.display]})()")
    check(vb == ['▶ Vuelo 01', ''], f'en 04-01-2023 aparece «▶ Vuelo 01» ({vb})')
    pg.click('#tl button[data-i="1"]'); pg.wait_for_timeout(400)
    check(pg.evaluate("document.getElementById('tlVid').textContent") == '▶ Vuelo 19', 'al pasar a 13-08-2024 cambia a «▶ Vuelo 19»')
    pg.click('#tlVid'); pg.wait_for_timeout(500)
    check(pg.evaluate("document.getElementById('modal').className") == 'open' and 'Vuelo 19' in pg.inner_text('#mT'), 'el botón abre el video del vuelo')
    check(not er, f'tour sin errores ({er[:2]})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
sys.exit(1 if fails else 0)
