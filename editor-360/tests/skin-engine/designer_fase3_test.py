"""Diseñador visual, fase 3: arrastrar/redimensionar en el lienzo, móvil por diferencias, acciones con formulario,
variables/CSV, eventos globales y plantillas migradas. Uso: python3 designer_fase3_test.py"""
import http.server, threading, functools, os, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
out = os.environ.get('OUT', '/tmp'); fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)

SKIN = {"skin": {"id": "prueba", "version": 1, "name": "Prueba"}, "arbol": [
    {"id": "caja", "tipo": "contenedor", "layout": {"desktop": {"ancla": "izq-arriba", "x": "10%", "y": 20, "ancho": 200, "alto": 100}}, "estilo": {"fondo": "#333333"}},
    {"id": "centro", "tipo": "boton", "texto": "C", "layout": {"desktop": {"ancla": "centro", "x": 40, "y": 0, "ancho": 100, "alto": 40}}, "estilo": {"fondo": "#aa3333"}},
    {"id": "fila", "tipo": "contenedor", "layout": {"desktop": {"ancla": "der-abajo", "x": 10, "y": 10, "ancho": 300, "alto": 60, "modo": "fila", "espacio": 8}}, "estilo": {"fondo": "#335533"},
     "hijos": [{"id": "hijo", "tipo": "boton", "texto": "H", "layout": {"desktop": {"ancho": 80, "alto": 40}}, "estilo": {"fondo": "#3333aa"}}]}]}
CSV = open(os.path.join(HERE, 'lotes.csv'), encoding='utf-8').read()

def caja(pg, id):
    return pg.locator(f'#sdStage [data-se="{id}"]').bounding_box()
def arrastrar(pg, x, y, dx, dy):
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + dx / 2, y + dy / 2, steps=3); pg.mouse.move(x + dx, y + dy, steps=3); pg.mouse.up(); pg.wait_for_timeout(80)
def get(pg, js='__D.get()'):
    return pg.evaluate(js)
def nodo(pg, id):
    return pg.evaluate("id=>{let r=null;(function w(l){l.forEach(n=>{if(n.id===id)r=n;w(n.hijos||[])})})(__D.get().arbol);return r}", id)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("""([sk,csv])=>{window.__D=SkinDesigner.open(JSON.parse(sk),{onSave:k=>window.__saved=k,
      fetch:()=>Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(csv)})})}""", [json.dumps(SKIN), CSV])
    pg.wait_for_selector('#sdStage [data-se="caja"]')

    # --- 1. arrastrar mueve y conserva la unidad (% sigue en %) ---
    bx = caja(pg, 'caja'); arrastrar(pg, bx['x'] + 50, bx['y'] + 50, 96, 30)
    L = nodo(pg, 'caja')['layout']['desktop']
    check(L['x'] == '20%' and L['y'] == 50, f'arrastrar mueve y conserva % ({L.get("x")}, {L.get("y")})')
    check(pg.locator('#sdSel').is_visible(), 'marco de selección con manillas visible')
    # --- 2. manilla esquina redimensiona ---
    h = pg.locator('#sdSel i[data-h="se"]').bounding_box()
    arrastrar(pg, h['x'] + 5, h['y'] + 5, 50, 20)
    L = nodo(pg, 'caja')['layout']['desktop']
    check(L['ancho'] == 250 and L['alto'] == 120 and L['x'] == '20%', f'manilla redimensiona sin mover ({L.get("ancho")}×{L.get("alto")})')
    # manilla oeste: cambia ancho y x a la vez
    h = pg.locator('#sdSel i[data-h="w"]').bounding_box()
    arrastrar(pg, h['x'] + 5, h['y'] + 5, -48, 0)
    L = nodo(pg, 'caja')['layout']['desktop']
    check(L['ancho'] == 298 and L['x'] == '15%', f'manilla izquierda ajusta x y ancho ({L.get("x")}, {L.get("ancho")})')
    # --- 3. imán al centro con ancla centro ---
    bx = caja(pg, 'centro'); arrastrar(pg, bx['x'] + 50, bx['y'] + 20, -37, 3)
    L = nodo(pg, 'centro')['layout']['desktop']
    check(L['x'] == 0 and L['y'] == 0, f'imán centra el elemento (x={L.get("x")}, y={L.get("y")})')
    # --- 4. hijo de una fila: no se mueve, sí cambia tamaño ---
    bx = caja(pg, 'hijo'); arrastrar(pg, bx['x'] + 20, bx['y'] + 20, 60, 0)
    n = nodo(pg, 'hijo')
    check('x' not in n['layout']['desktop'] and 'contenedor' in pg.inner_text('#sdQ'), 'elemento dentro de fila no se mueve y se avisa')
    h = pg.locator('#sdSel i[data-h="e"]').bounding_box(); arrastrar(pg, h['x'] + 5, h['y'] + 5, 20, 0)
    check(nodo(pg, 'hijo')['layout']['desktop']['ancho'] == 100, 'elemento dentro de fila sí se redimensiona')
    # --- 5. flechas desplazan (Mayús 10 px) ---
    pg.click('#sdTree .sdn[data-id="caja"]'); pg.mouse.move(5, 5)
    pg.keyboard.press('Shift+ArrowRight'); pg.keyboard.press('ArrowDown')
    L = nodo(pg, 'caja')['layout']['desktop']
    check(L['x'] == '16%' and L['y'] == 51, f'flechas desplazan ({L.get("x")}, {L.get("y")})')
    pg.screenshot(path=f'{out}/fase3_lienzo_escritorio.png')
    # --- 6. móvil: el arrastre escribe solo diferencias ---
    pg.click('#sdMo'); pg.wait_for_selector('#sdStage [data-se="caja"]')
    d0 = json.dumps(nodo(pg, 'caja')['layout']['desktop'], sort_keys=True)
    pg.click('#sdTree .sdn[data-id="caja"]')
    bx = caja(pg, 'caja'); arrastrar(pg, bx['x'] + 40, bx['y'] + 40, 20, 40)
    n = nodo(pg, 'caja')
    check(sorted(n['layout']['mobile'].keys()) == ['x', 'y'] and json.dumps(n['layout']['desktop'], sort_keys=True) == d0, f'móvil guarda solo x/y en layout.mobile ({n["layout"].get("mobile")})')
    check(pg.locator('#sdPanel label.ovr').count() >= 2 and pg.locator('#sdTree .sdn[data-id="caja"] small[title]').count() == 1, 'diferencias marcadas con punto en Propiedades y en Elementos')
    check('escritorio:' in (pg.get_attribute('#sdPanel [data-f="L.ancho"]', 'placeholder') or ''), 'campo heredado muestra el valor de escritorio')
    pg.click('#sdPanel [data-rst="L.x"]')
    check('x' not in nodo(pg, 'caja')['layout']['mobile'], 'restablecer a escritorio quita la diferencia')
    pg.screenshot(path=f'{out}/fase3_lienzo_movil.png')
    pg.click('#sdPc')

    # --- 7. acciones con formulario ---
    pg.click('#sdTree .sdn[data-id="centro"]')
    pg.select_option('#sdPanel select[data-aa="n:alClic"]', 'irAEscena')
    pg.select_option('#sdPanel select[data-af="n:alClic/0|escena"]', 'escena2')
    pg.fill('#sdPanel [data-af="n:alClic/0|yaw"]', '45'); pg.dispatch_event('#sdPanel [data-af="n:alClic/0|yaw"]', 'change')
    a = nodo(pg, 'centro')['eventos']['alClic'][0]
    check(a == {'accion': 'irAEscena', 'escena': 'escena2', 'yaw': 45}, f'irAEscena por campos ({a})')
    pg.select_option('#sdPanel select[data-aa="n:alClic"]', 'si')
    pg.fill('#sdPanel [data-af="n:alClic/1|condicion"]', "{{dispositivo == 'movil'}}"); pg.dispatch_event('#sdPanel [data-af="n:alClic/1|condicion"]', 'change')
    pg.select_option('#sdPanel select[data-aa="n:alClic/1/entonces"]', 'comandoVisor')
    pg.select_option('#sdPanel select[data-af="n:alClic/1/entonces/0|comando"]', 'plano')
    pg.select_option('#sdPanel select[data-aa="n:alClic/1/sino"]', 'reproducirAudio')
    pg.fill('#sdPanel [data-af="n:alClic/1/sino/0|audio"]', 'media/fondo.mp3'); pg.dispatch_event('#sdPanel [data-af="n:alClic/1/sino/0|audio"]', 'change')
    pg.check('#sdPanel [data-af="n:alClic/1/sino/0|bucle"]')
    a = nodo(pg, 'centro')['eventos']['alClic'][1]
    check(a['accion'] == 'si' and a['entonces'] == [{'accion': 'comandoVisor', 'comando': 'plano'}] and a['sino'][0] == {'accion': 'reproducirAudio', 'audio': 'media/fondo.mp3', 'bucle': True}, f'si/entonces/sino anidados por campos')
    pg.click('#sdPanel [data-am="n:alClic/1|up"]')
    check(nodo(pg, 'centro')['eventos']['alClic'][0]['accion'] == 'si', 'reordenar acciones con ↑')
    pg.select_option('#sdPanel select[data-aa="n:alClic"]', 'mostrar')
    pg.fill('#sdPanel [data-af="n:alClic/2|componente"]', 'caja'); pg.dispatch_event('#sdPanel [data-af="n:alClic/2|componente"]', 'change')
    check(pg.locator('#sdDLcomp option[value="caja"]').count() == 1, 'componentes sugeridos en la lista del campo')
    check(pg.evaluate('SkinEngine.validate(__D.get()).length') == 0, 'skin válido tras editar acciones')

    # --- 8. variables y tabla CSV ---
    pg.evaluate("document.querySelector('#d6').open=true")
    pg.click('#sdVAdd')
    pg.fill('#sdPanel [data-vn="variable1"]', 'miVar'); pg.dispatch_event('#sdPanel [data-vn="variable1"]', 'change')
    pg.select_option('#sdPanel select[data-vf="V|miVar|tipo"]', 'booleano')
    pg.check('#sdPanel [data-vf="V|miVar|valor"]')
    check(get(pg)['variables']['miVar'] == {'tipo': 'booleano', 'valor': True}, 'variable creada, renombrada y tipada por formulario')
    pg.click('#sdVTab')
    pg.fill('#sdPanel [data-vf="V|tabla1|fuente"]', 'https://docs.google.com/spreadsheets/d/e/x/pub?output=csv'); pg.dispatch_event('#sdPanel [data-vf="V|tabla1|fuente"]', 'change')
    pg.check('#sdPanel [data-vf="V|tabla1|aplicarA"]')
    t = get(pg)['variables']['tabla1']
    check(t['fuente'].startswith('csv:https://docs.google.com') and t['aplicarA'] == 'lotes', 'tabla CSV configurada por campos')
    pg.click('#sdPanel [data-vp="tabla1"]'); pg.wait_for_timeout(200)
    r = pg.inner_text('#sdPanel [data-vpr="tabla1"]')
    check('filas' in r and '✓' in r, f'Probar CSV lee la planilla ({r[:60]})')
    pg.fill('#sdPanel [data-vn="miVar"]', 'mal nombre'); pg.dispatch_event('#sdPanel [data-vn="miVar"]', 'change')
    check('miVar' in get(pg)['variables'] and 'Nombre de variable' in pg.inner_text('#sdQ'), 'nombre de variable inválido se rechaza')

    # --- 9. eventos globales ---
    pg.evaluate("document.querySelector('#d7').open=true")
    pg.select_option('#sdPanel select[data-gn]', 'alInactividad')
    pg.fill('#sdPanel [data-gs]', '30'); pg.dispatch_event('#sdPanel [data-gs]', 'change')
    pg.select_option('#sdPanel select[data-aa="g:alInactividad"]', 'ocultar')
    pg.select_option('#sdPanel select[data-gn]', 'alCargarTour')
    pg.select_option('#sdPanel select[data-aa="g:alCargarTour"]', 'eventoGA4')
    E = get(pg)['eventos']
    check(E['alInactividad']['segundos'] == 30 and E['alInactividad']['acciones'][0]['accion'] == 'ocultar' and E['alCargarTour'][0]['accion'] == 'eventoGA4', 'eventos globales editados por formulario')
    check(pg.evaluate('SkinEngine.validate(__D.get()).length') == 0, 'skin válido tras variables y eventos globales')
    pg.screenshot(path=f'{out}/fase3_panel_datos.png')

    # --- 10. leyenda crea su tabla si no existe; menú y miniaturas muestran escenas ---
    pg.select_option('#sdTpl', '_base')
    pg.click('#sdStage', position={'x': 900, 'y': 500})
    pg.click('#sdAdd button[title="Añadir Menú de escenas"]')
    check(pg.locator('#sdStage [data-tipo="menu"] .se-it').count() == 5, 'menú de escenas muestra las escenas (muestra)')
    pg.click('#sdStage', position={'x': 900, 'y': 500})
    pg.click('#sdAdd button[title="Añadir Leyenda"]')
    check(get(pg)['variables'].get('lotes', {}).get('tipo') == 'tabla', 'leyenda nueva crea la tabla "lotes"')

    # --- 11. plantillas migradas: cargan, son válidas y se dibujan en escritorio y móvil ---
    nombres = pg.evaluate('SkinPlantillas.map(p=>p.id)')
    check(nombres == ['portfolio', 'miniaturas', 'revista', 'empresa', 'geomav'], f'5 plantillas disponibles ({nombres})')
    for i, nm in enumerate(nombres):
        pg.select_option('#sdTpl', str(i)); pg.wait_for_timeout(150)
        sk = get(pg)
        ok = pg.evaluate('SkinEngine.validate(__D.get()).length') == 0 and sk['interfazVisor'] == ('ocultarTodo' if nm == 'geomav' else 'ocultar')
        items = pg.locator('#sdStage .se-it').count()
        check(ok and (items >= 5 or nm == 'revista'), f'plantilla {nm}: válida, reemplaza la interfaz, lista {items} ítems')
        pg.screenshot(path=f'{out}/plantilla_{nm}_escritorio.png')
        pg.click('#sdMo'); pg.wait_for_timeout(150); pg.screenshot(path=f'{out}/plantilla_{nm}_movil.png'); pg.click('#sdPc')
    # revista: la grilla de escenas está en una ventana; al seleccionarla en Elementos se abre para editarla
    pg.select_option('#sdTpl', '2'); pg.click('#sdTree .sdn[data-id="grillaEscenas"]')
    check(pg.locator('#sdStage [data-se="grilla"]').is_visible() and pg.locator('#sdStage [data-se="grillaEscenas"] .se-it').count() == 5, 'seleccionar dentro de una ventana la abre en el lienzo')
    # rehacer
    pg.click('#sdUn'); pg.click('#sdRe')
    check(get(pg)['skin']['id'] == 'revista', 'deshacer y rehacer')
    # --- 12. bloque "Bienvenida con versión y novedades" se suma al skin (dos veces: ids sin choque) ---
    pg.select_option('#sdBlq', '0'); pg.select_option('#sdBlq', '0')
    sk = get(pg); ids = [n['id'] for n in sk['arbol']]
    b2 = [n for n in sk['arbol'] if n['id'] == 'bienvenida2']
    check('bienvenida' in ids and b2 and b2[0]['hijos'][-1]['eventos']['alClic'][0]['componente'] == 'bienvenida2' and sk['variables']['version']['tipo'] == 'texto',
          'bloque Bienvenida se suma dos veces con ids y acciones renombrados')
    check(pg.evaluate('SkinEngine.validate(__D.get()).length') == 0 and sk['skin']['id'] == 'revista', 'el skin sigue válido y conserva la plantilla')
    pg.screenshot(path=f'{out}/bloque_bienvenida.png')
    pg.click('#sdTree .ey[data-ey="bienvenida2"]'); pg.click('#sdTree .sdn[data-id="bienvenida"]')
    t = pg.locator('#sdStage [data-se="bienvenida"] .se-tit').bounding_box(); arrastrar(pg, t['x'] + 20, t['y'] + 8, 40, 0)
    L = nodo(pg, 'bienvenida')['layout']['desktop']
    check(L.get('x') == 40 and 'ancla' not in L, f'ventana sin ancla (centro) se arrastra sin saltar ({L})')
    # comportamiento real del bloque (fuera del lienzo de diseño, donde los clics no ejecutan acciones)
    r = pg.evaluate("""(()=>{const B=SkinBloques[0].bloque,h=document.createElement('div');h.style.cssText='position:fixed;inset:0;z-index:1';document.body.appendChild(h);
      const i=SkinEngine.render({skin:{id:'bv'},variables:B.variables,arbol:B.arbol},h,{device:'desktop'});i.tour({nombre:'Loteo X',subtitulo:'Etapa 1'});
      const q=id=>i.find(id),o=[];o.push(!q('bienvenida').hidden, q('bienvenida').innerText.includes('Loteo X'), q('bvNovedades').hidden);
      q('bvVersion').click();o.push(!q('bvNovedades').hidden, q('bvNovTexto').textContent.startsWith('V. 0.01'));
      q('bvComenzar').click();o.push(q('bienvenida').hidden);q('bvAbrir').click();o.push(!q('bienvenida').hidden, q('bvAbrir').textContent.includes('V. 0.01'));
      i.destroy();h.remove();return o})()""")
    check(all(r), f'bienvenida: abre al inicio, versión despliega novedades, Comenzar cierra y el botón la reabre ({r})')
    pg.click('#sdOk'); pg.wait_for_timeout(700)
    check(pg.evaluate('window.__saved&&window.__saved.skin.id') == 'revista', 'guardar en el tour entrega la plantilla editada')
    check(not errs, f'sin errores de página {errs[:2]}')
print('\nFALLAS:', fails or 'ninguna'); raise SystemExit(1 if fails else 0)
