"""Coordenada UTM y cota en hotspots de información y notas: formulario, CSV de la libreta GNSS,
exportación al tour, reimportación y ficha del visor con enlace a Google Maps. Uso: python3 geo_test.py"""
import http.server, threading, functools, os, sys, json, tempfile, zipfile, io, base64
from PIL import Image
from playwright.sync_api import sync_playwright
ED = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
tmp = tempfile.mkdtemp()
csv = os.path.join(tmp, 'puntos.csv')
open(csv, 'w', encoding='utf-8').write('﻿B_4308214,6059904.902,291804.346,418.042,\n1,6059904.901,291804.325,418.088,Pr\n3,6060061.114,291896.774,416.136,Des\nbasura,sin,numeros\n')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(1200)
    pg.add_style_tag(content='#gBlock,#gSpot,#gCard{display:none!important}')  # guía de bienvenida del editor
    jpg = os.path.join(tmp, 'pano.jpg'); Image.new('RGB', (2048, 1024), (50, 100, 160)).save(jpg)
    pg.set_input_files('#fileImgs', jpg); pg.wait_for_function('__GE.S.scenes.length===1', timeout=20000)
    # conversión UTM → lat/lon (punto de Vilches, huso 19S)
    ll = pg.evaluate('GEOMAV.utmLatLon(291804.346,6059904.902,19,"S")')
    check(abs(ll[0] + 35.5827) < 0.001 and abs(ll[1] + 71.2978) < 0.001, f'UTM 19S → lat/lon correcto ({ll})')
    check(pg.evaluate('GEOMAV.geoOk({e:12,n:5})') is None and pg.evaluate('GEOMAV.geoOk({e:"<b>",n:6000000})') is None, 'coordenadas absurdas u hostiles se rechazan')
    # hotspot de información: formulario con coordenada
    pg.evaluate("window.__h={id:'hx',type:'info',yaw:0,pitch:0,title:'Hito 1',text:''};__GE.S.cur.hs.push(__h);__GE.panel(__h,false)")
    pg.wait_for_selector('#geoE', state='attached'); pg.click('.geoF summary')
    with pg.expect_file_chooser() as fc: pg.click('#geoCsv')
    fc.value.set_files(csv); pg.wait_for_timeout(300)
    check(pg.locator('#geoP option').count() == 4, 'importa la libreta GNSS (3 puntos, ignora líneas malas)')
    pg.select_option('#geoP', '2')
    check(pg.input_value('#geoE') == '291896.774' and pg.input_value('#geoN') == '6060061.114', 'elegir un punto llena Este y Norte (CSV Punto,Norte,Este)')
    check('Cota 416,14 m' in pg.inner_text('#geoInfo'), 'vista previa de la coordenada formateada')
    pg.fill('#geoE', '12'); pg.click('#pOk'); pg.wait_for_timeout(200)
    check(pg.evaluate('!__h.geo') and pg.locator('#geoE').count() == 1, 'coordenada inválida no se guarda y avisa')
    pg.fill('#geoE', '291.896,774'); pg.click('#pOk'); pg.wait_for_timeout(200)
    g = pg.evaluate('__h.geo')
    check(g == {'e': 291896.774, 'n': 6060061.114, 'z': 416.136, 'huso': 19, 'hem': 'S'}, f'guarda la coordenada (acepta 291.896,774) ({g})')
    # nota de obra también
    pg.evaluate("window.__n={id:'nx',type:'nota',yaw:1,pitch:0,title:'Grieta',text:'',estado:'abierta',fecha:''};__GE.S.cur.hs.push(__n);__GE.panel(__n,false)")
    pg.wait_for_selector('#geoE', state='attached'); pg.click('.geoF summary'); pg.select_option('#geoHu', '18'); pg.fill('#geoE', '700000'); pg.fill('#geoN', '5600000'); pg.click('#pOk'); pg.wait_for_timeout(200)
    check(pg.evaluate('__n.geo&&__n.geo.huso') == 18 and pg.evaluate('__GE.S.set.huso') == 18, 'nota de obra con coordenada y huso recordado')
    # exportación y reimportación
    pg.evaluate('__GE.S.set.notes=true')
    b64 = pg.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));window.__zip=z.blob;return btoa(s)}")
    z = zipfile.ZipFile(io.BytesIO(base64.b64decode(b64)))
    tj = json.loads(z.read('tour.json').decode())
    sc = tj['scenes'][0]
    check(sc['infoHotspots'][0]['geo']['e'] == 291896.774 and sc['notaHotspots'][0]['geo']['huso'] == 18, 'la coordenada viaja en el tour exportado')
    pg.evaluate("async()=>{await __GE.imp(new File([window.__zip],'t.zip'))}"); pg.wait_for_timeout(1500)
    re = pg.evaluate("__GE.S.scenes[0].hs.filter(h=>h.geo).map(h=>h.type+':'+h.geo.huso)")
    check(sorted(re) == ['info:19', 'nota:18'], f'reabrir el ZIP conserva las coordenadas ({re})')
    # ficha del visor
    html = pg.evaluate("GEOMAV.hotspot('info',{title:'Hito',text:'x',geo:{e:291804.346,n:6059904.902,z:418.042,huso:19}}).innerHTML")
    check('E 291.804,35 · N 6.059.904,90 · Cota 418,04 m · UTM 19S' in html and 'https://www.google.com/maps?q=-35.582' in html, 'la ficha muestra la coordenada y el enlace al mapa')
    check('geo' not in pg.evaluate("GEOMAV.hotspot('info',{title:'Hito'}).innerHTML"), 'sin coordenada la ficha no cambia')
    check(not errs, f'sin errores JS ({errs[:2]})')
    b.close()
print('\nFALLAS:', fails or 'ninguna'); sys.exit(1 if fails else 0)
