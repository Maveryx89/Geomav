"""Abrir tours ya exportados: ZIP o carpeta, del Editor 360 (también el ZIP web en calidad alta, sin originales)
y de 3DVista (formato 2025+ con script_general.js + locale, y formato antiguo con script.js y caras front/back...).
Los tours de 3DVista son sintéticos con la misma estructura que un export real: 6 caras de colores distintos
para comprobar que la panorámica se rearma con la orientación correcta. Uso: python3 abrir_tour_test.py"""
import http.server, threading, functools, os, json, tempfile, zipfile, io, base64, shutil
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='abrir_')
COL = {'f': (220, 40, 40), 'r': (40, 200, 40), 'b': (40, 40, 220), 'l': (230, 220, 40), 'u': (240, 240, 240), 'd': (30, 30, 30)}
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
def pid(n): return 'panorama_%08X_8A76_2071_41CC_9ED378D879DD' % n

def tiles(base, pid_, fmt, nuevo, cara=1024, tile=512):
    """Escribe las teselas de cubo como las deja 3DVista: nivel 0 = cara completa, nivel 1 = mitad."""
    n = cara // tile
    for f, c in COL.items():
        for lvl, (sz, nn) in enumerate([(cara, n), (cara // 2, max(1, n // 2))]):
            ts = sz // nn
            d = os.path.join(base, 'media', pid_ + '_0', f, str(lvl)); os.makedirs(d, exist_ok=True)
            for r in range(nn):
                for k in range(nn):
                    Image.new('RGB', (ts, ts), c).save(os.path.join(d, '%d_%d.%s' % (r, k, fmt)), quality=90)
    def lv(sz, nn, lvl):
        if nuevo: return {"class": "TiledImageResourceLevel", "width": sz * 6, "height": sz, "rowCount": nn, "colCount": nn * 6, "url": "media/%s_0/{face}/%d/{row}_{column}.%s" % (pid_, lvl, fmt), "tags": "ondemand"}
        return lambda f: {"class": "TiledImageResourceLevel", "width": sz, "height": sz, "rowCount": nn, "colCount": nn, "url": "media/%s_0/%s/%d/{row}_{column}.%s" % (pid_, f, lvl, fmt), "tags": "ondemand"}
    L = [lv(cara, n, 0), lv(cara // 2, max(1, n // 2), 1)]
    if nuevo: return {"class": "CubicPanoramaFrame", "cube": {"class": "ImageResource", "levels": L}}
    nom = {'f': 'front', 'b': 'back', 'l': 'left', 'r': 'right', 'u': 'top', 'd': 'bottom'}
    fr = {"class": "CubicPanoramaFrame"}
    for f, k in nom.items(): fr[k] = {"class": "ImageResource", "levels": [x(f) for x in L]}
    return fr

def tdv_nuevo(dest):
    """Export 2025+: script.js (runtime) + script_general.js (datos, claves sin comillas, trans()) + locale/es.txt"""
    os.makedirs(dest, exist_ok=True)
    defs = []
    for n, (yaw, dest_n) in enumerate([(-30, 2), (45, 1)], start=1):
        fr = tiles(dest, pid(n), 'webp', True)
        defs.append({"id": pid(n), "class": "Panorama", "label": "@@T" + pid(n) + ".label@@", "hfov": 360, "vfov": 180, "frames": [fr],
                     "overlays": ["this.overlay_%d" % n], "adjacentPanoramas": [{"class": "AdjacentPanorama", "yaw": yaw + 1, "panorama": "this." + pid(dest_n), "data": {"overlayID": "overlay_%d" % n}}],
                     "thumbnailUrl": "media/%s_t.webp" % pid(n)})
        defs.append({"id": pid(n) + "_camera", "class": "PanoramaCamera", "initialPosition": {"class": "PanoramaCameraPosition", "yaw": 20 * n, "pitch": -5, "hfov": 110}})
        defs.append({"id": "overlay_%d" % n, "class": "HotspotPanoramaOverlay", "data": {"label": "Arrow 01"}, "items": [{"class": "HotspotPanoramaOverlayImage", "yaw": yaw, "pitch": -12, "hfov": 10}], "areas": ["this.area_%d" % n]})
        defs.append({"id": "area_%d" % n, "class": "HotspotPanoramaOverlayArea", "click": "this.startPanoramaWithCamera(this.%s, this.%s_camera)" % (pid(dest_n), pid(dest_n))})
    defs.append({"id": "overlay_info", "class": "HotspotPanoramaOverlay", "data": {"label": "Bodega de materiales"}, "items": [{"class": "HotspotPanoramaOverlayImage", "yaw": 100, "pitch": 3}], "areas": []})
    defs[0]["overlays"].append("this.overlay_info")
    pl = {"id": "mainPlayList", "class": "PlayList", "items": [{"class": "PanoramaPlayListItem", "media": "this." + pid(2), "camera": "this." + pid(2) + "_camera"},
                                                                {"class": "PanoramaPlayListItem", "media": "this." + pid(1), "camera": "this." + pid(1) + "_camera"}]}
    data = {"id": "rootPlayer", "class": "Player", "data": {"name": "Player455"}, "definitions": defs + [pl],
            "scripts": "@@FN@@"}
    txt = json.dumps(data, indent=1)
    import re
    txt = re.sub(r'"([A-Za-z_$][\w$]*)":', r'\1:', txt)                 # claves sin comillas, como el export real
    txt = re.sub(r'"@@T([^@]+)@@"', r'trans("\1")', txt)
    txt = txt.replace('"@@FN@@"', '{ init: function(){ var a = {x: [1,2,{y:"}"}]}; return a; }, otra: function(b){ return b ? !![] : ![]; } }')
    txt = txt.replace('hfov: 360', 'hfov: 0x168').replace('"partial"', 'partial')
    js = ('(function () {\n var translateObjs = {};\n function trans(a, b) { return (translateObjs[a] = a), ""; }\n'
          ' var script = ' + txt + ';\n if (script["data"] == undefined) script["data"] = {};\n TDV["PlayerAPI"]["defineScript"](script);\n})();\n//Generated with v2026.1.2\n')
    open(os.path.join(dest, 'script_general.js'), 'w').write(js)
    open(os.path.join(dest, 'script.js'), 'w').write('(TDV["Tour"] = function () {}); // runtime, no trae datos\n')
    os.makedirs(os.path.join(dest, 'locale'), exist_ok=True)
    open(os.path.join(dest, 'locale', 'es.txt'), 'w').write('#: locale=es\n\n## Media\n\n### Title\n%s.label = Acceso Norte\n%s.label = Patio central\n\n## Tour\n\n### Title\ntour.name = Obra Demo 3DVista\n' % (pid(1), pid(2)))
    open(os.path.join(dest, 'index.htm'), 'w').write('<html></html>')

def tdv_antiguo(dest):
    """Export antiguo (2019-2022): todo en script.js con comillas y caras front/back/left/right/top/bottom."""
    os.makedirs(dest, exist_ok=True)
    fr = tiles(dest, pid(7), 'jpg', False)
    data = {"id": "rootPlayer", "class": "Player", "definitions": [
        {"id": pid(7), "class": "Panorama", "label": "Sala antigua", "frames": [fr], "hfov": 360},
        {"id": pid(7) + "_camera", "class": "PanoramaCamera", "initialPosition": {"class": "PanoramaCameraPosition", "yaw": -90, "pitch": 0}},
        {"id": "mainPlayList", "class": "PlayList", "items": [{"class": "PanoramaPlayListItem", "media": "this." + pid(7), "camera": "this." + pid(7) + "_camera"}]}],
        "scripts": {"x": "@@F@@"}}
    txt = json.dumps(data, indent=1).replace('"@@F@@"', 'function(a){ if(a){ return "}"; } }')
    open(os.path.join(dest, 'script.js'), 'w').write('(function(){\n    var script = ' + txt + ';\n    TDV.PlayerAPI.defineScript(script);\n})();\n')

def zipdir(src, out, prefijo=''):
    with zipfile.ZipFile(out, 'w') as z:
        for r, _, fs in os.walk(src):
            for f in fs:
                p = os.path.join(r, f); z.write(p, prefijo + os.path.relpath(p, src).replace(os.sep, '/'))

NUEVO = os.path.join(TMP, 'export_2026'); tdv_nuevo(NUEVO)
ANT = os.path.join(TMP, 'export_antiguo'); tdv_antiguo(ANT)
ZN = os.path.join(TMP, 'Obra_Demo_netlify.zip'); zipdir(NUEVO, ZN, 'Obra Demo/')       # ZIP con carpeta raíz
ZA = os.path.join(TMP, 'antiguo.zip'); zipdir(ANT, ZA)
# 1) lector en Node
import subprocess
out = subprocess.run(['node', '-e', """
var T=require(process.argv[1]+'/tdv-import.js'),fs=require('fs');
var d=T.objetoDatos(fs.readFileSync(process.argv[2]+'/script_general.js','utf8')),L=T.leerLocale(fs.readFileSync(process.argv[2]+'/locale/es.txt','utf8'));
var r=T.leerTdv(d,L,'x.zip');
console.log(JSON.stringify({nombre:r.nombre,esc:r.escenas.map(function(e){return [e.nombre,e.niveles.length,e.niveles[0].cara,e.niveles[0].url('r',1,0),Math.round(e.vista.yaw*180/Math.PI),Math.round(e.vista.fov*180/Math.PI),e.enlaces.map(function(l){return [l.destino.slice(-6),Math.round(l.yaw*180/Math.PI),Math.round(l.pitch*180/Math.PI)]}),e.info.map(function(n){return n.titulo})]}),
 n:T.elegirNivel(r.escenas[0].niveles,2048).cara,n2:T.elegirNivel(r.escenas[0].niveles,512).cara}));""", ED, NUEVO], capture_output=True, text=True)
if out.returncode: print(out.stderr)
r = json.loads(out.stdout or '{}')
E = r.get('esc', [])
check(r.get('nombre') == 'Obra Demo 3DVista', f'nombre del tour desde locale ({r.get("nombre")})')
check([e[0] for e in E] == ['Patio central', 'Acceso Norte'], f'escenas en el orden de la lista principal y con su nombre del locale ({[e[0] for e in E]})')
check(E and E[0][1:4] == [2, 1024, 'media/%s_0/r/0/1_0.webp' % pid(2)], f'niveles de cubo y ruta de teselas por cara ({E[:1] and E[0][1:4]})')
check(E and E[1][4:6] == [20, 110], f'vista inicial desde la cámara ({E and E[1][4:6]})')
check(len(E) > 1 and E[1][6] == [[pid(2)[-6:], -30, -12]], f'enlace en la posición exacta del ícono, no la del adyacente ({E[1][6] if len(E) > 1 else None})')
check(len(E) > 1 and E[1][7] == ['Bodega de materiales'] and E[0][7] == [], 'punto con título = punto de información; "Arrow 01" no')
check(r.get('n') == 1024 and r.get('n2') == 512, 'elige el nivel más chico que alcance la calidad pedida')

H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ED); H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
PX = """(i)=>new Promise(res=>{const sc=__GE.S.scenes[i],im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);
 const W=c.width,H=c.height,px=(x,y)=>Array.from(g.getImageData(Math.floor(x),Math.floor(y),1,1).data.slice(0,3));
 res({W,H,f:px(W*.5,H*.5),r:px(W*.75,H*.5),b:px(2,H*.5),l:px(W*.25,H*.5),u:px(W*.5,2),d:px(W*.5,H-3),f2:px(W*.5+W*0.06,H*.5-H*0.06)})};im.src=sc.url})"""
def cerca(a, b, t=40): return a and all(abs(x - y) <= t for x, y in zip(a, b))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1500)
    check(pg.locator('#btnImportDir').count() == 1, 'botón «Abrir carpeta» junto a «Abrir tour (ZIP)»')
    # 2) ZIP de 3DVista (formato 2025+, con carpeta raíz)
    pg.set_input_files('#fileZip', ZN); pg.wait_for_function('window.__ultimoTdv', timeout=60000)
    st = pg.evaluate('({u:__ultimoTdv,n:__GE.S.name,esc:__GE.S.scenes.map(s=>[s.id,s.name,s.width,s.height,+(s.init.yaw*180/Math.PI).toFixed(0),s.hs.map(h=>[h.type,h.target||h.title,+(h.yaw*180/Math.PI).toFixed(0)])])})')
    print('     ', json.dumps(st)[:400])
    check(st['n'] == 'Obra Demo 3DVista' and len(st['esc']) == 2, 'ZIP de 3DVista: 2 escenas y nombre del tour')
    check(st['esc'][0][2:4] == [4096, 2048], f'panorámica rearmada de 4096×2048 desde caras de 1024 ({st["esc"][0][2:4]})')
    check(st['esc'][1][4] == 20, 'vista inicial aplicada')
    hs1 = st['esc'][1][5]
    check(['link', st['esc'][0][0], -30] in hs1 and any(h[0] == 'info' and h[1] == 'Bodega de materiales' for h in hs1), f'enlace a la otra escena y punto de información ({hs1})')
    c = pg.evaluate(PX, 0)
    ok = all(cerca(c[k], COL[k]) for k in 'frbldu')
    check(ok, f'orientación del cubo: frente al centro, derecha a 90°, atrás en ±180°, arriba y abajo ({ {k: c[k] for k in "frbldu"} })')
    check(not st['u']['incompletas'], 'sin escenas incompletas')
    # 3) carpeta de 3DVista (formato antiguo), con el botón Abrir carpeta
    pg.evaluate('delete window.__ultimoTdv')
    pg.set_input_files('#fileTourDir', ANT); pg.wait_for_function('window.__ultimoTdv', timeout=60000)
    st = pg.evaluate('({esc:__GE.S.scenes.map(s=>[s.name,s.width,+(s.init.yaw*180/Math.PI).toFixed(0)])})')
    check(st['esc'] == [['Sala antigua', 4096, -90]], f'carpeta de 3DVista antiguo (script.js, caras front/back...) ({st["esc"]})')
    c = pg.evaluate(PX, 0)
    check(all(cerca(c[k], COL[k]) for k in 'frbldu'), 'orientación correcta también en el formato antiguo')
    # 4) tour del Editor 360 publicado en calidad alta (ZIP web sin originales): se rearma desde las teselas
    jpg = os.path.join(TMP, 'pano.jpg'); im = Image.new('RGB', (4096, 2048))
    im.paste(COL['b'], (0, 0, 512, 2048)); im.paste(COL['l'], (512, 0, 1536, 2048)); im.paste(COL['f'], (1536, 0, 2560, 2048)); im.paste(COL['r'], (2560, 0, 3584, 2048)); im.paste(COL['b'], (3584, 0, 4096, 2048))
    im.save(jpg, quality=92)
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1200)
    pg.set_input_files('#fileImgs', jpg); pg.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    pg.evaluate("()=>{__GE.S.name='Mi obra';__GE.S.set.quality='cube';__GE.S.scenes[0].hs.push({id:'hx',type:'info',yaw:0.5,pitch:0,title:'Punto A',text:'hola'})}")
    b64 = pg.evaluate("async()=>{const z=await __GE.zip({web:true});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    zw = zipfile.ZipFile(io.BytesIO(base64.b64decode(b64)))
    sid = json.loads(zw.read('tour.json'))['scenes'][0]
    check(sid['file'] not in zw.namelist() and any('/1/f/0/0.jpg' in n for n in zw.namelist()), 'el ZIP web en calidad alta no trae el original, solo teselas')
    WEB = os.path.join(TMP, 'web'); zw.extractall(WEB)
    ZW = os.path.join(TMP, 'mi-obra-netlify.zip'); zipdir(WEB, ZW, 'mi-obra/')
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1200)
    pg.set_input_files('#fileZip', ZW); pg.wait_for_function('__GE.S.scenes.length===1&&__GE.S.name==="Mi obra"', timeout=60000)
    st = pg.evaluate('__GE.S.scenes.map(s=>[s.width,s.height,s.hs.map(h=>h.title)])')
    check(st[0][0] >= 4096 and st[0][2] == ['Punto A'], f'ZIP web del Editor 360 (con carpeta raíz): escena rearmada desde teselas y hotspots ({st})')
    c = pg.evaluate(PX, 0)
    check(all(cerca(c[k], COL[k], 50) for k in 'frbl'), f'la escena rearmada mantiene la orientación ({ {k: c[k] for k in "frbl"} })')
    # 5) la misma carpeta publicada, con Abrir carpeta
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1200)
    pg.set_input_files('#fileTourDir', WEB); pg.wait_for_function('__GE.S.scenes.length===1&&__GE.S.name==="Mi obra"', timeout=60000)
    check(True, 'carpeta publicada del Editor 360 se abre con «Abrir carpeta»')
    # 6) algo que no es un tour
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1200)
    ZX = os.path.join(TMP, 'otra.zip')
    with zipfile.ZipFile(ZX, 'w') as z: z.writestr('hola.txt', 'x')
    pg.set_input_files('#fileZip', ZX); pg.wait_for_timeout(800)
    t = pg.evaluate("Array.from(document.querySelectorAll('.toast,#toast')).map(e=>e.textContent).join(' ')")
    check('No se reconoce el tour' in t, f'aviso claro si el ZIP no es un tour ({t[:120]})')
    check(not errs, f'sin errores de página ({errs[:2]})')
    b.close()
srv.shutdown(); shutil.rmtree(TMP, ignore_errors=True)
print('\nTODO OK' if not fails else f'\n{len(fails)} FALLAS')
raise SystemExit(1 if fails else 0)
