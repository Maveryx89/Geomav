"""El editor carga sin errores y empaqueta el motor solo cuando el tour usa un skin con motor."""
import http.server, threading, functools, os, sys, json
from playwright.sync_api import sync_playwright
ED = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ED); H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
skin = json.load(open(os.path.join(os.path.dirname(__file__), 'ejemplo.skin.json'), encoding='utf8'))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1500)
    check(pg.evaluate('typeof SkinEngine==="object" && SkinEngine.validate({skin:{id:"x"},arbol:[]}).length===0'), 'el editor carga el motor de skins')
    # un panorama de prueba: se sube por el selector de archivos del editor
    from PIL import Image
    import tempfile, zipfile, io
    tmp = tempfile.mkdtemp(); jpg = os.path.join(tmp, 'pano.jpg'); Image.new('RGB', (2048, 1024), (50, 100, 160)).save(jpg)
    pg.set_input_files('#fileImgs', jpg); pg.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    def zip_names(con_skin):
        pg.evaluate('(s)=>{if(s)S_set(s);else S_clear()}'.replace('S_set(s)', '__GE.S.set.skinEngine=s').replace('S_clear()', 'delete __GE.S.set.skinEngine'), skin if con_skin else None)
        b64 = pg.evaluate("async()=>{const z=await __GE.zip({});const bl=z.blob;const ab=await bl.arrayBuffer();let s='';const u=new Uint8Array(ab);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
        import base64
        return zipfile.ZipFile(io.BytesIO(base64.b64decode(b64)))
    z0 = zip_names(False)
    check('skin-engine.js' not in z0.namelist() and 'skin-engine' not in z0.read('index.html').decode(), 'ZIP sin skin con motor: no incluye skin-engine.js (tours livianos)')
    z1 = zip_names(True)
    ix = z1.read('index.html').decode()
    check('skin-engine.js' in z1.namelist() and ix.index('skin-engine.js') < ix.index('visor.js'), 'ZIP con skin con motor: incluye skin-engine.js y lo carga antes de visor.js')
    tj = json.loads(z1.read('tour.json').decode())
    check(tj['settings']['skinEngine']['skin']['id'] == 'demo-lateral', 'el skin viaja dentro del tour (tour.json)')
    check(z1.read('skin-engine.js') == open(os.path.join(ED, 'visor', 'skin-engine.js'), 'rb').read(), 'el motor del ZIP es idéntico al del repo')
    pre = pg.evaluate('document.getElementById("pvFrame")&&1')
    check(not errs, f'el editor sin errores JS ({errs})')
    b.close()
srv.shutdown()
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
