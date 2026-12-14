"""Punta a punta: el visor real (visor.js + marzipano) con un tour mínimo y un skin con motor.
Uso: python3 viewer_e2e.py   (no toca el repo: arma el tour en una carpeta temporal)"""
import http.server, threading, functools, os, sys, json, shutil, tempfile, copy
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='tour_e2e_')
for f in ['visor.js', 'visor.css', 'icons.js', 'gyro.js', 'skin-engine.js']:
    shutil.copy(os.path.join(ED, 'visor', f), TMP)
shutil.copy(os.path.join(ED, 'marzipano.min.js'), os.path.join(TMP, 'marzipano.js'))
shutil.copy(os.path.join(HERE, 'logo.png'), TMP)
os.makedirs(os.path.join(TMP, 'img'))
for i, c in enumerate([(40, 90, 160), (160, 90, 40)]):
    im = Image.new('RGB', (2048, 1024), c); d = ImageDraw.Draw(im)
    for x in range(0, 2048, 128): d.line((x, 0, x, 1024), fill=(255, 255, 255), width=2)
    im.save(os.path.join(TMP, 'img', f'e{i}.jpg'), quality=70)
skin = json.load(open(os.path.join(HERE, 'ejemplo.skin.json'), encoding='utf8'))
skin['arbol'].append({"id": "ir-norte", "tipo": "boton", "texto": "Ir al norte",
    "layout": {"desktop": {"ancla": "der-arriba", "x": 16, "y": 16, "ancho": 140, "alto": 40}},
    "estilo": {"fondo": "#0a84ff", "radio": 8, "alineacion": "center"},
    "eventos": {"alClic": [{"accion": "irAEscena", "escena": "norte", "yaw": 45}]}})
skin['arbol'].append({"id": "ir-inicio", "tipo": "boton", "texto": "Inicio",
    "layout": {"desktop": {"ancla": "der-arriba", "x": 16, "y": 64, "ancho": 140, "alto": 40}},
    "estilo": {"fondo": "#444", "radio": 8, "alineacion": "center"},
    "eventos": {"alClic": [{"accion": "irAEscena", "escena": "inicio"}, {"accion": "eventoGA4", "nombre": "volver", "valor": "{{escena.id}}"}]}})
def scene(i, name):
    return {"id": i, "name": name, "file": f"img/{'e0' if i == 'principal' else 'e1'}.jpg", "width": 2048, "height": 1024,
            "initialViewParameters": {"yaw": 0, "pitch": 0, "fov": 1.5}, "linkHotspots": [], "infoHotspots": [], "embedHotspots": [], "imageHotspots": []}
def poly(titulo, y0, y1, estado=None):
    h = {"pts": [[y0, 0.05], [y1, 0.05], [y1, 0.35], [y0, 0.35]], "title": titulo, "op": 35}
    if estado: h["estado"] = estado
    return h
def tour(settings, polys=False):
    return {"name": "Tour de prueba", "format": "geomav-equirect-1", "settings": settings, "info": {"phone": "+56 9 8486 7813"},
            "scenes": [dict(scene('principal', 'Vista Principal'), **({"polyHotspots": [poly('Lote 1', -0.65, -0.35), poly('Lote 2', -0.15, 0.15, 'vendido'), poly('Lote 5-f', 0.35, 0.65, 'disponible')]} if polys else {})), scene('norte', 'Vista Norte')]}
HTML = open(os.path.join(HERE, 'visor_base.html'), encoding='utf8').read()
def pagina(name, settings, con_motor=True, polys=False):
    h = HTML.replace('/*APP_DATA*/', 'var APP_DATA=' + json.dumps(tour(settings, polys)).replace('<', '\\u003c') + ';')
    h = h.replace('<!--MOTOR-->', '<script src="skin-engine.js"></script>' if con_motor else '')
    open(os.path.join(TMP, name), 'w', encoding='utf8').write(h)
pagina('con_motor.html', {"skinEngine": skin})
lotes_skin = json.load(open(os.path.join(HERE, 'lotes.skin.json'), encoding='utf8'))
CSV = open(os.path.join(HERE, 'lotes.csv'), encoding='utf8').read()
pagina('lotes.html', {"skinEngine": lotes_skin}, polys=True)
pagina('sin_motor.html', {})
pagina('invalido.html', {"skinEngine": {"skin": {"id": "x"}, "arbol": [{"id": "a", "tipo": "html"}]}})
pagina('sin_archivo.html', {"skinEngine": skin}, con_motor=False)

H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=TMP); H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
def abrir(b, nombre, w=1280, h=720):
    pg = b.new_page(viewport={'width': w, 'height': h}); logs = []
    pg.on('pageerror', lambda e: logs.append('JS: ' + str(e)))
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error',) else None)
    pg.add_init_script("window.__opened=[];window.open=function(u){window.__opened.push(u);return null};")
    pg.goto(f'http://127.0.0.1:{port}/{nombre}'); pg.wait_for_timeout(900)
    return pg, logs
def ruido(logs): return [l for l in logs if 'WebGL' not in l and 'GPU' not in l and 'favicon' not in l]

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    # 1) con motor
    pg, logs = abrir(b, 'con_motor.html')
    check(pg.evaluate("!!document.getElementById('seHost')"), 'visor crea el contenedor del skin con motor')
    check(pg.evaluate("!!document.querySelector('[data-se=\"panel-izq\"]')"), 'el skin JSON se dibujó dentro del visor')
    check(pg.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba'), 'el visor sigue funcionando (título del tour)')
    pg.click('[data-se="btn-info"]')
    check('Última escena vista: Vista Principal' in pg.inner_text('[data-se="ventana-info"]'), 'la escena inicial llega al skin ({{escena.titulo}} y alEntrarEscena)')
    pg.keyboard.press('Escape')
    pg.click('[data-se="ir-norte"]'); pg.wait_for_timeout(1200)
    check('Vista Norte' in pg.evaluate("document.getElementById('ttl').textContent"), 'botón del skin → irAEscena cambia la escena del visor')
    check(pg.evaluate('__skinEngine.get("escena.id")') == 'norte' and pg.evaluate('__skinEngine.get("ultimaEscena")') == 'Vista Norte', 'cambio de escena actualiza variables del skin')
    yaw = pg.evaluate("Math.round(__skinEngine && 0)")  # sin acceso directo a la vista: se valida por el título
    pg.click('[data-se="ir-inicio"]'); pg.wait_for_timeout(1200)
    check('Vista Principal' in pg.evaluate("document.getElementById('ttl').textContent"), 'irAEscena "inicio" vuelve a la primera escena')
    pg.screenshot(path='/tmp/visor_con_motor.png')
    # 2) responsive en el visor real
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500)
    check(pg.evaluate('__skinEngine.device') == 'mobile', 'al achicar la ventana el visor pasa el skin a móvil')
    bp = pg.evaluate("(()=>{const r=document.querySelector('[data-se=\"panel-izq\"]').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})()")
    check(bp == [390, 320], f'panel móvil heredado y ajustado ({bp})')
    pg.screenshot(path='/tmp/visor_movil.png')
    check(not ruido(logs), f'sin errores de consola ({ruido(logs)})')

    # ================= FASE 4: lotes en vivo sobre polígonos =================
    pgl = b.new_page(viewport={'width': 1280, 'height': 720}); ll = []
    pgl.on('pageerror', lambda e: ll.append('JS: ' + str(e))); pgl.on('console', lambda m: ll.append(m.text) if m.type == 'error' else None)
    pgl.add_init_script("window.__csv=" + json.dumps(CSV) + ";window.fetch=function(u,o){window.__fu=u;return Promise.resolve({ok:true,text:function(){return Promise.resolve(window.__csv)}})};window.open=function(u){(window.__opened=window.__opened||[]).push(u)};")
    pgl.goto(f'http://127.0.0.1:{port}/lotes.html'); pgl.wait_for_timeout(1200)
    estados = lambda: pgl.evaluate("""(()=>{const o={};const k=[...document.querySelectorAll('#polyV polygon, #polyV text')];
      for(let i=0;i<k.length;i++){if(k[i].tagName==='text'){o[k[i].textContent]=(k[i-1].getAttribute('class')||'').replace(/.*e-/,'')}}return o})()""")
    e = estados()
    check(e == {'Lote 1': 'vendido', 'Lote 2': 'disponible', 'Lote 5-f': 'disponible'}, f'F4 visor: la tabla manda sobre el estado guardado en cada polígono ({e})')
    fills = pgl.evaluate("Array.from(document.querySelectorAll('#polyV polygon')).map(p=>p.getAttribute('fill').toLowerCase())")
    check(fills == ['#ff4a3d', '#ffffff', '#ffffff'], f'F4 visor: colores de estado definidos en la leyenda del skin (blanco/amarillo/rojo) ({fills})')
    check(pgl.evaluate("getComputedStyle(document.getElementById('lotL')).display") == 'none', 'F4 visor: la leyenda base se oculta si el skin trae su propia leyenda')
    chips = pgl.evaluate("Array.from(document.querySelectorAll('[data-tipo=leyenda] button')).filter(b=>!b.hidden).map(b=>b.textContent)")
    check(chips == ['2 Disponible', '1 Reservado', '2 Vendido'], f'F4 visor: leyenda del skin con conteos de la tabla ({chips})')
    check(pgl.evaluate('__fu').startswith('https://docs.google.com/'), 'F4 visor: pidió la tabla a la URL del skin')
    def clic(titulo):
        pgl.evaluate("""(t)=>{const k=[...document.querySelectorAll('#polyV polygon, #polyV text')];for(let i=0;i<k.length;i++)if(k[i].tagName==='text'&&k[i].textContent===t){window.__pc=k[i-1].getAttribute('points').split(' ').map(p=>p.split(',').map(Number))}}""", titulo)
        c = pgl.evaluate("[window.__pc.reduce((a,p)=>a+p[0],0)/window.__pc.length, window.__pc.reduce((a,p)=>a+p[1],0)/window.__pc.length]")
        pgl.mouse.click(c[0], c[1]); pgl.wait_for_timeout(250)
    clic('Lote 5-f')
    ficha = pgl.evaluate("({cls:document.getElementById('lotW').className,t:document.querySelector('#lotW h3').textContent,b:document.querySelector('#lotW .lb').textContent,d:document.querySelector('#lotW .ld').textContent,p:document.querySelector('#lotW p').textContent,wa:!!document.querySelector('#lotW .cbtn')})")
    check(ficha == {'cls': 'open', 't': 'Lote 5-f', 'b': 'Disponible', 'd': '11.592 m² · 1.925 UF', 'p': 'Superficie total: 11.786 m²', 'wa': True}, f'F4 visor: ficha con datos de la tabla ({ficha})')
    pgl.keyboard.press('Escape'); clic('Lote 1')
    f1 = pgl.evaluate("({b:document.querySelector('#lotW .lb').textContent,d:document.querySelector('#lotW .ld').textContent,wa:!!document.querySelector('#lotW .cbtn')})")
    check(f1 == {'b': 'Vendido', 'd': '10.000 m²', 'wa': False}, f'F4 visor: lote vendido sin precio ni botón de contacto ({f1})')
    pgl.keyboard.press('Escape')
    # el Sheet cambia: Lote 1 pasa a Disponible y Lote 5-f a Reservado
    pgl.evaluate('window.__csv=window.__csv.replace("Lote 1,Vendido","Lote 1,Disponible").replace("Lote 5-f,Disponible","Lote 5-f,Reservado");__skinEngine.recargar("lotes")'); pgl.wait_for_timeout(400)
    e2 = estados()
    check(e2 == {'Lote 1': 'disponible', 'Lote 2': 'disponible', 'Lote 5-f': 'reservado'}, f'F4 visor: al cambiar el Sheet los polígonos cambian de color sin recargar ({e2})')
    chips2 = pgl.evaluate("Array.from(document.querySelectorAll('[data-tipo=leyenda] button')).filter(b=>!b.hidden).map(b=>b.textContent)")
    check(chips2 == ['2 Disponible', '2 Reservado', '1 Vendido'], f'F4 visor: la leyenda sigue a la tabla ({chips2})')
    clic('Lote 5-f')
    f2 = pgl.evaluate("({b:document.querySelector('#lotW .lb').textContent,d:document.querySelector('#lotW .ld').textContent})")
    check(f2 == {'b': 'Reservado', 'd': '11.592 m²'}, f'F4 visor: la ficha refleja el nuevo estado (reservado, sin precio) ({f2})')
    pgl.keyboard.press('Escape')
    pgl.click('[data-tipo=leyenda] [data-clave=reservado]')
    check(pgl.evaluate("document.body.classList.contains('lh-reservado')"), 'F4 visor: chip de la leyenda del skin filtra por estado (clase lh-reservado)')
    pgl.click('[data-se=btn-wsp]')
    check(pgl.evaluate('window.__opened')[0].startswith('https://wa.me/56984867813?text=Hola%2C%20consulto%20por%20la%20Parcela%20N6'), 'F4 visor: botón WhatsApp del skin')
    pgl.screenshot(path='/tmp/visor_lotes.png')
    check(not ruido(ll), f'F4 visor: sin errores de consola ({ruido(ll)})')
    # 3) sin skin con motor: no cambia nada
    pg2, l2 = abrir(b, 'sin_motor.html')
    check(pg2.evaluate("!document.getElementById('seHost') && !window.__skinEngine"), 'tour sin skin con motor: no se crea nada')
    check(pg2.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba') and not ruido(l2), f'tour sin motor funciona igual ({ruido(l2)})')
    # 4) skin inválido: el tour no se rompe
    pg3, l3 = abrir(b, 'invalido.html')
    check(pg3.evaluate("!document.getElementById('seHost')"), 'skin inválido: no se dibuja')
    check(pg3.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba'), 'skin inválido: el tour sigue funcionando')
    check(any('Skin con motor no cargado' in l for l in l3), 'skin inválido: queda un mensaje claro en consola')
    # 5) falta skin-engine.js: el tour sigue
    pg4, l4 = abrir(b, 'sin_archivo.html')
    check(pg4.evaluate("document.getElementById('ttl').textContent").startswith('Tour de prueba') and pg4.evaluate("!document.getElementById('seHost')"), 'sin skin-engine.js: el tour carga igual, sin skin')
    b.close()
srv.shutdown(); shutil.rmtree(TMP, ignore_errors=True)
print('\nRESULTADO:', 'TODO OK' if not fails else f'{len(fails)} falla(s)'); sys.exit(1 if fails else 0)
