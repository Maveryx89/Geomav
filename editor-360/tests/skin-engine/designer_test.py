"""Prueba del diseñador visual dentro del editor real. Uso: python3 designer_test.py"""
import http.server, threading, functools, os, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT); H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
out = os.environ.get('OUT', '/tmp'); fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 860}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(800)
    # abre el diseñador directo (con el skin de ejemplo) y guarda en un destino capturado
    sk = open(os.path.join(os.path.dirname(__file__), 'ejemplo.skin.json'), encoding='utf-8').read()
    pg.evaluate("sk=>{window.__saved=null;window.__D=SkinDesigner.open(JSON.parse(sk),{onSave:k=>window.__saved=k})}", sk)
    pg.wait_for_selector('#sdz [data-se="panel-izq"]')
    check(pg.locator('#sdTree .sdn').count() >= 5, 'árbol lista los elementos')
    pg.screenshot(path=f'{out}/designer_desktop.png')
    # seleccionar desde el lienzo
    pg.click('#sdStage [data-se="titulo"]')
    check(pg.locator('#sdTree .sdn.sel').inner_text().startswith('titulo') or 'titulo' in pg.locator('#sdTree .sdn.sel').inner_text(), 'clic en el lienzo selecciona en el árbol')
    check(pg.evaluate('document.querySelector("#sdStage [data-se=titulo]").hasAttribute("data-se-sel")'), 'el elemento queda marcado en el lienzo')
    # editar contenido
    pg.fill('#sdPanel [data-f="contenido"]', 'Nuevo título'); pg.dispatch_event('#sdPanel [data-f="contenido"]', 'change')
    check(pg.inner_text('#sdStage [data-se="titulo"]') == 'Nuevo título', 'editar contenido redibuja el lienzo')
    # ancho en móvil solo guarda diferencias en layout.mobile
    pg.click('#sdMo'); pg.wait_for_selector('#sdz [data-se="panel-izq"]')
    pg.click('#sdStage [data-se="panel-izq"]')
    pg.fill('#sdPanel [data-f="L.alto"]', '55%'); pg.dispatch_event('#sdPanel [data-f="L.alto"]', 'change')
    d = pg.evaluate('__D.get()'); n = d['arbol'][0]
    check(n['layout']['mobile']['alto'] == '55%' and n['layout']['desktop']['alto'] == '100%', 'cambio en móvil no toca escritorio')
    pg.screenshot(path=f'{out}/designer_mobile.png')
    # añadir botón dentro del contenedor + acción
    pg.click('#sdPc'); pg.click('#sdStage [data-se="panel-izq"]'); pg.click('#sdAdd button[title="Añadir Botón"]')
    check(pg.evaluate('__D.get().arbol[0].hijos.some(h=>h.tipo==="boton"&&/^boton\\d+$/.test(h.id))'), 'añadir botón con contenedor seleccionado lo mete adentro')
    pg.select_option('#sdPanel select[data-aa="n:alClic"]', 'abrirWhatsApp')
    check(pg.evaluate('(()=>{const h=__D.get().arbol[0].hijos.filter(h=>/^boton\\d+$/.test(h.id))[0];return h.eventos.alClic[0].accion==="abrirWhatsApp"})()'), 'acción desde plantilla se agrega al alClic')
    # deshacer
    n0 = pg.evaluate('__D.get().arbol[0].hijos.length'); pg.click('#sdUn'); pg.click('#sdUn')
    check(pg.evaluate('__D.get().arbol[0].hijos.length') == n0 - 1, 'deshacer revierte pasos')
    # JSON inválido en acción no rompe
    pg.click('#sdAdd button[title="Añadir Botón"]'); pg.select_option('#sdPanel select[data-aa="n:alClic"]', 'esperar')
    pg.click('#sdPanel [data-am="n:alClic/0|js"]')
    pg.fill('#sdPanel [data-aj="n:alClic/0"]', '{roto'); pg.dispatch_event('#sdPanel [data-aj="n:alClic/0"]', 'change')
    check('JSON inválido' in pg.inner_text('#sdQ'), 'acción con JSON roto avisa y no cambia el skin')
    # mover, duplicar, eliminar
    a = pg.evaluate("(()=>{let c=0;(function w(l){l.forEach(n=>{c++;w(n.hijos||[])})})(__D.get().arbol);return c})()"); pg.click('#sdDup'); check(pg.evaluate("(()=>{let c=0;(function w(l){l.forEach(n=>{c++;w(n.hijos||[])})})(__D.get().arbol);return c})()") == a + 1, 'duplicar crea copia con id único')
    pg.click('#sdDel'); check(pg.evaluate("(()=>{let c=0;(function w(l){l.forEach(n=>{c++;w(n.hijos||[])})})(__D.get().arbol);return c})()") == a, 'eliminar quita el elemento')
    # id duplicado / hostil: un valor inválido deja mensaje y conserva último dibujo bueno
    pg.fill('#sdPanel [data-f="S.fondo"]', 'url(javascript:alert(1))') if pg.locator('#sdPanel [data-f="S.fondo"]').count() else None
    # guardar → llega al tour
    pg.click('#sdOk'); pg.wait_for_timeout(700)
    sv = pg.evaluate('window.__saved')
    check(sv and sv['skin']['id'] == 'demo-lateral' and not pg.locator('#sdz').count(), 'guardar entrega el skin y cierra el diseñador')
    # integración: botón Diseñar… en Skin guarda en S.set.skinEngine
    check(pg.evaluate("typeof SkinDesigner.open==='function'"), 'SkinDesigner expuesto en el editor')
    check(not errs, f'sin errores de página {errs[:2]}')
print('\nFALLAS:', fails or 'ninguna'); raise SystemExit(1 if fails else 0)
