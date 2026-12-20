"""Las 4 plantillas migradas (.skin.json) dentro del visor real: reemplazan la interfaz nativa, listan las escenas,
cambian de escena, ejecutan comandos del visor, audio y video. Además verifica que editor-360/skins/ esté al día.
Uso: python3 plantillas_e2e.py   (arma los tours en una carpeta temporal; capturas en $OUT o /tmp)"""
import http.server, threading, functools, os, json, shutil, tempfile, subprocess
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.environ.get('OUT', '/tmp'); TMP = tempfile.mkdtemp(prefix='tour_plantillas_')
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)

# las copias .skin.json deben coincidir con visor/skin-plantillas.js
res = subprocess.run(['node', os.path.join(HERE, 'exportar_plantillas.js'), '--verificar'], capture_output=True, text=True)
check(res.returncode == 0, 'editor-360/skins/*.skin.json al día con skin-plantillas.js ' + (res.stdout + res.stderr).strip()[:200])
PL = json.loads(subprocess.run(['node', '-e', 'process.stdout.write(JSON.stringify(require(process.argv[1])))', os.path.join(ED, 'visor', 'skin-plantillas.js')], capture_output=True, text=True).stdout)
PL = [p for p in PL if p['id'] != 'geomav']  # la plantilla GEOMAV tiene su propia prueba: plantilla_geomav_test.py

for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
shutil.copy(os.path.join(HERE, 'logo.png'), TMP)
os.makedirs(os.path.join(TMP, 'img'))
NOMBRES = ['Acceso', 'Vista aérea', 'Lote 1']
for i, c in enumerate([(40, 90, 160), (160, 90, 40), (60, 140, 80)]):
    im = Image.new('RGB', (2048, 1024), c); d = ImageDraw.Draw(im)
    for x in range(0, 2048, 128): d.line((x, 0, x, 1024), fill=(255, 255, 255), width=2)
    im.save(os.path.join(TMP, 'img', f'e{i}.jpg'), quality=70)
    im.resize((240, 120)).save(os.path.join(TMP, 'img', f't{i}.jpg'), quality=70)
def scene(i):
    return {"id": f"e{i}", "name": NOMBRES[i], "file": f"img/e{i}.jpg", "thumb": f"img/t{i}.jpg", "width": 2048, "height": 1024,
            "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.5}, "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": []}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
for p in PL:
    sk = json.loads(json.dumps(p['skin']))
    if 'variables' in sk and 'whatsapp' in sk['variables']:
        sk['variables']['whatsapp']['valor'] = '+56 9 1234 5678'; sk['variables']['correo']['valor'] = 'ventas@ejemplo.cl'
    sk['eventos'] = sk.get('eventos', {})
    t = {"name": "Loteo Las Encinas", "format": "geomav-equirect-1", "settings": {"skinEngine": sk},
         "info": {"title": "Loteo Las Encinas", "sub": "Parcelas de 5.000 m²"}, "brand": {"logo": {"file": "logo.png"}},
         "scenes": [scene(0), scene(1), scene(2)]}
    h = HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(t).replace('<', '\\u003c') + ';').replace('<!--MOTOR-->', '<script src="skin-engine.js"></script>')
    open(os.path.join(TMP, p['id'] + '.html'), 'w', encoding='utf8').write(h)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=TMP)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
def ruido(logs): return [l for l in logs if 'WebGL' not in l and 'GPU' not in l and 'favicon' not in l]
INIT = """window.__opened=[];window.open=function(u){window.__opened.push(u);return null};
window.__audio=[];window.Audio=function(u){var a={src:u,paused:true,loop:false,volume:1,currentTime:0,play:function(){a.paused=false;return Promise.resolve()},pause:function(){a.paused=true}};window.__audio.push(a);return a};"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for p in PL:
        nm = p['id']; pg = b.new_page(viewport={'width': 1280, 'height': 720}); logs = []
        pg.on('pageerror', lambda e: logs.append('JS: ' + str(e))); pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' else None)
        pg.add_init_script(INIT)
        pg.goto(f'http://127.0.0.1:{port}/{nm}.html'); pg.wait_for_timeout(1000)
        check(pg.evaluate("getComputedStyle(document.getElementById('bar')).display") == 'none' and pg.evaluate("document.body.classList.contains('se-solo')"), f'{nm}: reemplaza la interfaz nativa (barra oculta)')
        txt = pg.evaluate("document.getElementById('seHost').innerText")
        check('Loteo Las Encinas' in txt or nm == 'miniaturas', f'{nm}: muestra {{{{tour.nombre}}}}')
        if nm == 'revista': pg.click('[data-se="bEscenas"]'); pg.wait_for_timeout(200)
        if nm == 'empresa': pg.click('[data-se="bEscena"]'); pg.wait_for_timeout(200)
        items = pg.evaluate("Array.from(document.querySelectorAll('#seHost .se-it')).filter(e=>e.offsetParent).map(e=>e.textContent)")
        check(items == NOMBRES, f'{nm}: lista las escenas del tour ({items})')
        check(pg.evaluate("document.querySelector('#seHost .se-it[data-escena=\"e0\"]').getAttribute('data-activo')") == '1', f'{nm}: marca la escena activa')
        pg.click('#seHost .se-it[data-escena="e2"]'); pg.wait_for_timeout(900)
        check(pg.evaluate('__skinEngine.get("escena.id")') == 'e2', f'{nm}: elegir en la lista cambia la escena del visor')
        if nm == 'revista':
            check(pg.evaluate("document.querySelector('[data-se=grilla]').hidden"), 'revista: la grilla se cierra al elegir (alElegir)')
            pg.click('[data-se="bSig"]'); pg.wait_for_timeout(900)
            check(pg.evaluate('__skinEngine.get("escena.id")') == 'e0', 'revista: comando "siguiente" avanza (y da la vuelta)')
            pg.click('[data-se="bInfo"]'); pg.wait_for_timeout(300)
        if nm == 'empresa':
            check(pg.evaluate("document.querySelector('[data-se=desplegable]').hidden"), 'empresa: el desplegable se cierra al elegir')
            pg.click('[data-se="wa"]')
            check(pg.evaluate('window.__opened[0]||""').startswith('https://wa.me/56912345678?text=Hola%2C%20vi%20el%20recorrido%20Loteo%20Las%20Encinas'), 'empresa: WhatsApp con nombre del tour')
        pg.screenshot(path=f'{OUT}/visor_plantilla_{nm}.png')
        pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500)
        check(pg.evaluate('__skinEngine.device') == 'mobile', f'{nm}: pasa a móvil al achicar')
        if nm == 'portfolio':
            check(pg.evaluate('__skinEngine.get("dispositivo")') == 'movil', 'portfolio: {{dispositivo}} = movil')
        pg.screenshot(path=f'{OUT}/visor_plantilla_{nm}_movil.png')
        check(not ruido(logs), f'{nm}: sin errores de consola ({ruido(logs)[:2]})')
        pg.close()

    # portfolio en celular desde el inicio: el menú parte cerrado (alCargarTour + si dispositivo)
    pg = b.new_page(viewport={'width': 390, 'height': 800}); pg.add_init_script(INIT)
    pg.goto(f'http://127.0.0.1:{port}/portfolio.html'); pg.wait_for_timeout(1000)
    check(pg.evaluate("document.querySelector('[data-se=lateral]').hidden") and not pg.evaluate("document.querySelector('[data-se=abrirMenu]').hidden"), 'portfolio en celular: menú cerrado y botón para abrirlo')
    pg.click('[data-se="abrirMenu"]'); pg.wait_for_timeout(200)
    check(not pg.evaluate("document.querySelector('[data-se=lateral]').hidden"), 'portfolio en celular: el botón abre el menú')
    # comandoVisor, audio y video ejecutados por el visor
    pg.evaluate("""(()=>{const v=document.createElement('video');v.id='vid1';v.muted=false;document.body.appendChild(v);
      window.__vp=0;v.play=function(){window.__vp++;return Promise.resolve()};})()""")
    pg.evaluate("""__skinEngine.ejecutar([{accion:'reproducirAudio',audio:'media/fondo.mp3',bucle:true,volumen:0.4},
      {accion:'controlVideo',modo:'reproducir',video:'vid1'},{accion:'controlVideo',modo:'silenciar'},{accion:'comandoVisor',comando:'siguiente'}])""")
    pg.wait_for_timeout(900)
    au = pg.evaluate('window.__audio.map(a=>[a.src,a.paused,a.loop,a.volume])')
    check(au == [['media/fondo.mp3', False, True, 0.4]], f'reproducirAudio: suena en bucle con volumen ({au})')
    pg.evaluate("__skinEngine.ejecutar([{accion:'pausarAudio'}])")
    check(pg.evaluate('window.__audio[0].paused'), 'pausarAudio sin archivo pausa todo')
    check(pg.evaluate('window.__vp') == 1 and pg.evaluate("document.getElementById('vid1').muted"), 'controlVideo: reproducir y silenciar')
    check(pg.evaluate('__skinEngine.get("escena.id")') == 'e1', 'comandoVisor siguiente cambia de escena')
    pg.evaluate("__skinEngine.ejecutar([{accion:'reproducirAudio',audio:'javascript:alert(1)'}])")
    check(len(pg.evaluate('window.__audio')) == 1, 'audio con origen hostil se ignora')
    b.close()
print('\nFALLAS:', fails or 'ninguna'); raise SystemExit(1 if fails else 0)
