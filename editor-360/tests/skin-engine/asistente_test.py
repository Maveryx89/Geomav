"""Asistente «¿Qué quieres hacer?» (asistente.js): búsqueda, recetas y guía en pantalla. Uso: python3 asistente_test.py"""
import http.server, threading, functools, os, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='asis_e2e_')
imgs = []
for i, c in enumerate([(40, 90, 160), (160, 90, 40)]):
    f = os.path.join(TMP, f'escena{i + 1}.jpg'); Image.new('RGB', (1024, 512), c).save(f, quality=60); imgs.append(f)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
# frases como las escribiría Mario -> receta esperada en el primer lugar
FRASES = {
    'quiero comparar dos fechas de la obra': 'comparar', 'como subo las fotos 360': 'crear',
    'abrir un tour que ya exporte': 'abrirzip', 'pasar un proyecto de 3dvista': 'vtp',
    'poner el plano de la planta': 'plano', 'publicar y mandar el link al cliente': 'publicar',
    'enderezar el horizonte': 'enderezar', 'logo de la empresa': 'marca', 'informe pdf de avance': 'informe',
    'contraseña': 'password', 'lotes vendidos': 'lotes', 'medir distancias en el modelo': 'modelo3d',
    'flecha para pasar a otra escena': 'enlace', 'coordenada utm': 'utm', 'video de youtube': 'embed',
    'whatsapp': 'infotour', 'tapar el tripode': 'tapa', 'descargar zip': 'zip', 'ver en el celular': 'previsualizar',
}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for vw, vh, nom in [(1400, 900, 'escritorio'), (390, 844, 'celular')]:
        pg = b.new_page(viewport={'width': vw, 'height': vh}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.add_init_script("localStorage.setItem('geomav-editor-guia','1')")
        pg.goto(URL); pg.wait_for_timeout(1000)
        if nom == 'escritorio':
            for f, id in FRASES.items():
                got = pg.evaluate("t=>(GEOMAV.asistente.buscar(t)[0]||{}).id", f)
                check(got == id, f'«{f}» -> {id} (obtuvo {got})')
            check(pg.evaluate("GEOMAV.asistente.buscar('xyzzy qwerty').length") == 0, 'texto sin sentido no inventa resultados')
        # abrir con el botón y elegir con Enter
        check(pg.locator('#btnAsis').is_visible() or nom == 'celular', f'{nom}: botón ✦ Asistente en la barra')
        pg.keyboard.press('Control+k'); pg.wait_for_timeout(150)
        check(pg.locator('#asBox.on').count() == 1, f'{nom}: Ctrl+K abre el asistente')
        check(pg.locator('#asRes .asI').count() >= 5, f'{nom}: sin texto muestra las tareas más usadas')
        pg.fill('#asQ', 'no existe nada asi zzz'); pg.wait_for_timeout(100)
        check('No encontré' in pg.inner_text('#asRes'), f'{nom}: aviso cuando no encuentra la tarea')
        pg.fill('#asQ', 'comparar fechas'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
        check(pg.locator('#asRes ol li').count() == 3, f'{nom}: Enter muestra el paso a paso de la receta')
        pg.click('#asGo'); pg.wait_for_timeout(500)
        check(pg.locator('#gCard').is_visible() and 'Antes:' in pg.inner_text('#gCard'), f'{nom}: sin escenas avisa que primero hay que subir panoramas')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
        check(not pg.locator('#gCard').is_visible(), f'{nom}: Esc cierra la guía')
        # con escenas: cada paso de cada receta encuentra su botón (salvo el panel de hotspot, que se abre al hacer clic)
        pg.set_input_files('#fileImgs', imgs); pg.wait_for_function('__GE.S.scenes.length===2', timeout=20000); pg.wait_for_timeout(400)
        sin = []
        ids = pg.evaluate("GEOMAV.asistente.recetas.map(r=>r.id)")
        for id in ids:
            n = pg.evaluate("id=>GEOMAV.asistente.recetas.find(r=>r.id===id).p.length", id)
            pg.evaluate("id=>GEOMAV.asistente.guiar(id)", id)
            for i in range(n):
                pg.wait_for_timeout(420)
                sel = pg.evaluate("i=>{const r=GEOMAV.asistente.recetas.find(r=>r.id===%r);return r.p[i].sel}" % id, i)
                ok = pg.evaluate("()=>{const s=document.getElementById('gSpot');return s.style.display==='block'&&s.offsetWidth>12}")
                card = pg.evaluate("()=>{const r=document.getElementById('gCard').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1}")
                if not card: sin.append(f'{id}#{i + 1} tarjeta fuera de pantalla')
                if not ok and sel != '#panel': sin.append(f'{id}#{i + 1} {sel}')
                if i < n - 1: pg.click('#asNx')
            pg.click('#asNx'); pg.wait_for_timeout(80)
        check(not sin, f'{nom}: todos los pasos resaltan su botón con la tarjeta en pantalla' + ('' if not sin else ': ' + ', '.join(sin)))
        check(not pg.locator('#gCard').is_visible(), f'{nom}: «Listo» cierra la guía')
        # la guía no bloquea: se puede pulsar el botón resaltado
        pg.evaluate("GEOMAV.asistente.guiar('enlace')"); pg.wait_for_timeout(300)
        pg.click('[data-mode=link]', force=False); pg.wait_for_timeout(100)
        check(pg.evaluate("document.querySelector('[data-mode=link]').classList.contains('on')"), f'{nom}: se puede pulsar el botón resaltado durante la guía')
        pg.keyboard.press('Escape')
        if nom == 'escritorio':
            pg.dispatch_event('#tabs', 'contextmenu'); pg.wait_for_timeout(150)
            check(pg.locator('#ctxM [data-ctx="asistente"]').count() == 1, 'clic derecho ofrece «Asistente»')
            pg.keyboard.press('Escape')
        check(not errs, f'{nom}: sin errores de JavaScript ' + ('' if not errs else str(errs[:3])))
        pg.close()
    b.close()
srv.shutdown()
print('\nTODO OK' if not fails else f'\n{len(fails)} FALLAS')
raise SystemExit(1 if fails else 0)
