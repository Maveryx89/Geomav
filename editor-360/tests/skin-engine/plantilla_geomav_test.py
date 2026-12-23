"""Plantilla «GEOMAV (skin base de 3DVista)»: el motor la valida, el lector del .vtp saca del skin de 3DVista el título,
el azul, los botones del menú lateral, los paneles Proyecto/Contacto (foto + ficha) y el pie con los datos de la empresa,
el editor llena la plantilla y el tour exportado se ve como el skin base: título en cajas, menú lateral con los botones
del Menú del tour, panel con foto y ficha blanca, botonera redonda que mueve la vista, cortina abierta desde el inicio
con las fechas en columnas, Oswald incluida en el ZIP y celular sin errores. Uso: python3 plantilla_geomav_test.py"""
import http.server, threading, functools, os, json, tempfile, zipfile, base64, io, sys, subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='geomav_')
fails = []
def check(c, m):
    print(('OK   ' if c else 'FALLA'), m)
    if not c: fails.append(m)

# ---------- .vtp sintético con la forma del skin base (CESFAM) ----------
def pid(n): return 'panorama_%08X_2000_1D39_419E_E094260E8FB2' % n
RC = 'C:\\Proyectos_3Dvista\\OBRA\\02_Fotos_Comparador\\'
P = [(1, RC + 'Cam 1\\2023-01-04 Cam 1.jpg'), (2, RC + 'Cam 1\\2024-08-13 Cam 1.jpg'), (3, RC + 'Cam 2\\2023-01-04 Cam 2.jpg'), (4, RC + 'Cam 2\\2024-08-13 Cam 2.jpg')]
defs = []
for n, r in P:
    defs += [{"class": "PanoramaEditable", "id": pid(n), "paths": [r], "camera": "this." + pid(n) + "_camera", "hfov": 67, "hfovMax": 67, "vfov": 38,
              "width": 1600, "height": 900, "sourceType": "erect"},
             {"class": "PanoramaCamera", "id": pid(n) + "_camera", "initialPosition": {"class": "PanoramaCameraPosition", "yaw": 0, "pitch": 0, "hfov": 67}}]
RP = 'C:\\Proyectos_3Dvista\\OBRA\\03_Planos\\'
fotos = [{"class": "PhotoEditable", "id": "photo_A", "path": RP + "Plano_A.jpg"}]
albums = [{"class": "PhotoAlbumEditable", "id": "album_P", "playList": "this.album_P_AlbumPlayList"},
          {"class": "PhotoPlayList", "id": "album_P_AlbumPlayList", "items": [{"class": "PhotoPlayListItem", "media": "this.photo_A"}]}]
AZUL = 0x5CA1DE
def par(t, b=False, i=False, color=''):
    """párrafo como lo escribe 3DVista: <FONT> por defecto (negro) y dentro el <FONT> con la letra y el color"""
    x = t
    if i: x = '<I>' + x + '</I>'
    if b: x = '<B>' + x + '</B>'
    return ('<P ALIGN="left"><FONT FACE="Arial" COLOR="#000000"><FONT FACE="Oswald"' + (' COLOR="#' + color + '"' if color else '') + '>' + x + '</FONT></FONT></P>')
html_proy = par('EDIFICIO DE PRUEBA', True, True) + par('CENTRO DE SALUD · REGIÓN DE PRUEBA', color='5CA1DE') + '<P><FONT FACE="Arial" COLOR="#000000">Descripción del proyecto de prueba.</FONT></P><P><FONT FACE="Arial" COLOR="#000000">Mandante: Gobierno Regional.</FONT></P>'
html_cto = par('CONTACTO', True, True) + par('EMPRESA DE PRUEBA', color='5CA1DE') + '<P><FONT FACE="Arial" COLOR="#000000">Escríbenos por WhatsApp.</FONT></P>'
html_pie = '<p><FONT FACE="Oswald">GEOMAV SpA</FONT></p><p><FONT FACE="Oswald">geomav.me</FONT></p><p><FONT FACE="Oswald">obra@ejemplo.cl</FONT></p>'
SK = 'C:/Proyectos_3Dvista/OBRA/04_Skin_Base/'
skin = [
    # título: caja blanca + caja azul con dos rótulos Oswald
    {"class": "Container", "id": "Cont_Titulo", "children": ["this.Lab_T", "this.Lab_S", "this.Caja_B", "this.Caja_A"]},
    {"class": "Label", "id": "Lab_T", "fontFamily": "Oswald"}, {"class": "Label", "id": "Lab_S", "fontFamily": "Oswald"},
    {"class": "Container", "id": "Caja_B", "backgroundColor": [0xFFFFFF], "backgroundOpacity": 1},
    {"class": "Container", "id": "Caja_A", "backgroundColor": [AZUL], "backgroundOpacity": 1},
    # menú lateral: botones Oswald; Proyecto/Contacto abren paneles con foto + HTMLText
    {"class": "Container", "id": "Cont_Menu", "children": ["this.B_Fotos", "this.B_Planos", "this.B_Proy", "this.B_Cto", "this.B_Bv"]},
    {"class": "Button", "id": "B_Fotos", "fontFamily": "Oswald"}, {"class": "Button", "id": "B_Planos", "fontFamily": "Oswald"},
    {"class": "Button", "id": "B_Proy", "fontFamily": "Oswald", "behaviours": [{"action": "showComponents", "componentsToApply": ["this.Panel_Proy"]}]},
    {"class": "Button", "id": "B_Cto", "fontFamily": "Oswald", "behaviours": [{"action": "showComponents", "componentsToApply": ["this.Panel_Cto"]}]},
    {"class": "Button", "id": "B_Bv", "fontFamily": "Oswald"},
    {"class": "Container", "id": "Panel_Proy", "children": ["this.Img_Proy", "this.Tx_Proy"]},
    {"class": "Image", "id": "Img_Proy", "scaleMode": "fit_outside"}, {"class": "HTMLText", "id": "Tx_Proy"},
    {"class": "Container", "id": "Panel_Cto", "children": ["this.Img_Cto", "this.Tx_Cto"]},
    {"class": "Image", "id": "Img_Cto", "scaleMode": "fit_outside"}, {"class": "HTMLText", "id": "Tx_Cto"},
    # pie del menú: texto de la empresa junto a los botones de contacto
    {"class": "Container", "id": "Cont_Pie", "children": ["this.Tx_Pie", "this.IB_Wa"]},
    {"class": "HTMLText", "id": "Tx_Pie"}, {"class": "IconButton", "id": "IB_Wa"}]
loc = {"album_P.label": "Planos", "Lab_T.text": "Edificio de prueba", "Lab_S.text": "Obra · Control de avance",
       "B_Fotos.label": "Fotos aéreas", "B_Planos.label": "Planos", "B_Proy.label": "Proyecto", "B_Cto.label": "Contacto", "B_Bv.label": "Bienvenida",
       "Img_Proy.path": "file:///" + SK + "maqueta%20acceso.jpg", "Img_Cto.path": "file:///" + SK + "maqueta_patio.jpg",
       "Tx_Proy.html": html_proy, "Tx_Cto.html": html_cto, "Tx_Pie.html": html_pie}
script = {"class": "ShowProject", "medias": ["this." + pid(n) for n, _ in P],
          "locales": [{"class": "Locale", "data": {k: {"class": "LocaleValue", "value": v} for k, v in loc.items()}}],
          "definitions": defs + fotos + albums + skin}
vtp = os.path.join(TMP, 'OBRA_v01.vtp')
with zipfile.ZipFile(vtp, 'w') as z: z.writestr('script.js', json.dumps(script)); z.writestr('version', '2026.1.2')
FOT = os.path.join(TMP, 'archivos'); os.makedirs(FOT)
for (n, r), c in zip(P, [(200, 40, 40), (40, 70, 200), (40, 180, 60), (220, 200, 40)]): Image.new('RGB', (1600, 900), c).save(os.path.join(FOT, r.split('\\')[-1]), quality=80)
Image.new('RGB', (1200, 850), (230, 230, 230)).save(os.path.join(FOT, 'Plano_A.jpg'), quality=70)
Image.new('RGB', (900, 700), (90, 120, 160)).save(os.path.join(FOT, 'maqueta acceso.jpg'), quality=70)
Image.new('RGB', (900, 700), (160, 120, 90)).save(os.path.join(FOT, 'maqueta_patio.jpg'), quality=70)

# ---------- 1) motor y lector (node) ----------
open(os.path.join(TMP, 's.json'), 'w').write(json.dumps(script))
js = ("global.window=globalThis;require(process.argv[1]+'/visor/icons.js');var SE=require(process.argv[1]+'/visor/skin-engine.js');"
      "var L=require(process.argv[1]+'/visor/skin-plantillas.js');var V=require(process.argv[1]+'/vtp-import.js');"
      "var g=L.filter(p=>p.id==='geomav')[0];var r=V.leer(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),'OBRA_v01.vtp');"
      "console.log(JSON.stringify({val:g?SE.validate(g.skin):['sin plantilla'],tema:g&&g.skin.tema,ui:g&&g.skin.interfazVisor,sk:r.skin,arch:Object.keys(r.archivos)}))")
out = subprocess.run(['node', '-e', js, ED, os.path.join(TMP, 's.json')], capture_output=True, text=True)
r = json.loads(out.stdout) if out.returncode == 0 else {}
if out.returncode: print(out.stderr)
check(r.get('val') == [], f'motor: la plantilla GEOMAV es válida ({r.get("val")})')
check((r.get('tema') or {}).get('fuente') == 'Oswald' and r.get('ui') == 'ocultarTodo', 'plantilla: Oswald y reemplaza toda la interfaz del visor (botonera propia)')
s = r.get('sk') or {}
check(s.get('titulo') == 'Edificio de prueba' and s.get('subtitulo') == 'Obra · Control de avance' and s.get('azul') == '#5CA1DE', f'lector: título, subtítulo y azul del skin ({s.get("titulo")}, {s.get("subtitulo")}, {s.get("azul")})')
acts = [(m['etiqueta'], m['act']) for m in s.get('menu', [])]
check(acts == [('Fotos aéreas', 'fotos'), ('Planos', 'album'), ('Proyecto', 'ficha'), ('Contacto', 'ficha'), ('Bienvenida', 'bienvenida')], f'lector: botones del menú lateral ({acts})')
fp = next((m['ficha'] for m in s.get('menu', []) if m['etiqueta'] == 'Proyecto'), {})
check(fp.get('titulo') == 'EDIFICIO DE PRUEBA' and fp.get('sub') == 'CENTRO DE SALUD · REGIÓN DE PRUEBA' and 'Mandante' in fp.get('texto', '') and fp.get('foto') == 'maqueta acceso.jpg',
      f'lector: panel Proyecto con título, subtítulo, ficha y foto ({fp})')
check(s.get('pie') == 'GEOMAV SpA\ngeomav.me\nobra@ejemplo.cl', f'lector: pie del menú ({s.get("pie")!r})')
check(sorted((s.get('archivos') or {}).keys()) == ['maqueta acceso.jpg', 'maqueta_patio.jpg'] and 'maqueta acceso.jpg' not in r.get('arch', []), 'lector: fotos de los paneles como opcionales (no cuentan como faltantes)')

# ---------- 2) editor + 3) tour exportado ----------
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
    check('plantilla GEOMAV' in t and pe.is_checked('#vtpSk'), 'diálogo: ofrece «Igualar el aspecto de 3DVista» (marcado)')
    pe.set_input_files('#fileVtpFs', [os.path.join(FOT, f) for f in sorted(os.listdir(FOT))]); pe.wait_for_timeout(400)
    check('2 de 2' in pe.inner_text('#vtpDlg'), 'diálogo: encontró las 2 fotos de los paneles')
    pe.click('#vtpGo'); pe.wait_for_function("(document.querySelector('#vtpP')||{}).textContent.indexOf('Listo')===0", timeout=60000); pe.wait_for_timeout(600)
    st = pe.evaluate("""(()=>{const S=__GE.S,k=S.set.skinEngine||{};return {id:k.skin&&k.skin.id,az:k.tema&&k.tema.colorPrimario,pie:k.variables&&k.variables.pie&&k.variables.pie.valor,
        t:S.info.title,s:S.info.sub,menu:S.tmenu.map(m=>[m.label,m.act,m.sub||'',!!m.file])}})()""")
    check(st['id'] == 'geomav-3dvista' and st['az'] == '#5CA1DE', f'editor: skin con la plantilla GEOMAV y el azul del tour ({st["id"]}, {st["az"]})')
    check(st['t'] == 'Edificio de prueba' and st['s'] == 'Obra · Control de avance', 'editor: título y subtítulo del tour')
    check(st['pie'] == 'GEOMAV SpA\ngeomav.me\nobra@ejemplo.cl', 'editor: pie del menú en la variable «pie»')
    check(st['menu'] == [['Fotos aéreas', 'escena', '', False], ['Planos', 'album', '', False], ['Proyecto', 'ventana', 'CENTRO DE SALUD · REGIÓN DE PRUEBA', True],
                         ['Contacto', 'ventana', 'EMPRESA DE PRUEBA', True]], f'editor: Menú del tour sin Bienvenida y con paneles con foto ({st["menu"]})')
    check(not ee, f'editor sin errores ({ee[:2]})')
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    zf = zipfile.ZipFile(io.BytesIO(base64.b64decode(b64))); nm = zf.namelist(); zf.extractall(OUT)
    check('fuentes/oswald.woff2' in nm and 'fuentes/OFL-Oswald.txt' in nm, 'ZIP: incluye Oswald y su licencia OFL')
    check(sum(1 for n in nm if n.startswith('docs/menu_')) == 2, 'ZIP: fotos de los paneles en docs/')

    def tour(vp, mobile=False):
        pg = b.new_page(viewport=vp, is_mobile=mobile, has_touch=mobile); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/index.html'); pg.wait_for_function('window.__skinEngine', timeout=20000); pg.wait_for_timeout(1200)
        return pg, er
    pg, er = tour({'width': 1280, 'height': 720})
    tit = pg.evaluate("Array.from(document.querySelectorAll('[data-se=tituloTexto],[data-se=subtituloTexto]')).map(e=>e.textContent)")
    check(tit == ['Edificio de prueba', 'Obra · Control de avance'], f'tour: título en caja blanca y caja azul ({tit})')
    check(pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--v-acc').trim()").upper() == '#5CA1DE', 'tour: el acento del visor toma el azul del skin')
    check(pg.evaluate("document.fonts.check('italic 700 20px Oswald')"), 'tour: Oswald cargada')
    check(pg.evaluate("document.body.classList.contains('cmp')"), 'tour: la cortina del comparador se abre sola en la toma con fechas')
    cols = pg.evaluate("[...document.querySelectorAll('#cmpL button')].map(b=>[b.textContent,Math.round(b.getBoundingClientRect().width)])")
    check([c[0] for c in cols] == ['04-01-2023', '13-08-2024'] and all(c[1] == 130 for c in cols), f'tour: fechas en columna de 130 px ({cols})')
    lr = pg.evaluate("[document.getElementById('cmpL').getBoundingClientRect().left,document.getElementById('cmpR').getBoundingClientRect().right]")
    check(lr[0] < 100 and lr[1] > 1150, f'tour: «antes» a la izquierda y «después» a la derecha ({lr})')
    check(pg.evaluate("getComputedStyle(document.getElementById('bar')||document.body).display") == 'none' or pg.evaluate("!document.getElementById('bar')"), 'tour: sin la barra nativa del visor')
    # botonera: ▲ ◄ + − ● no rompen nada (mueven la vista de la foto)
    for k in ['bnArriba', 'bnIzq', 'bnMas', 'bnMenos', 'bnCentro']: pg.evaluate("k=>document.querySelector('[data-se='+k+']').click()", k)
    pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('[data-se=bnCortina]').click()"); pg.wait_for_timeout(300)
    check(not pg.evaluate("document.body.classList.contains('cmp')"), 'botonera: 🧹 cierra la cortina')
    pg.evaluate("document.querySelector('[data-se=bnCortina]').click()"); pg.wait_for_timeout(300)
    check(pg.evaluate("document.body.classList.contains('cmp')"), 'botonera: 🧹 la vuelve a abrir')
    pg.evaluate("window.__skinEngine.set('menuAbierto',true)"); pg.wait_for_timeout(400)
    items = pg.evaluate("[...document.querySelectorAll('#seHost .se-it')].map(b=>b.textContent.trim())")
    check(items == ['Fotos aéreas', 'Planos', 'Proyecto', 'Contacto'], f'menú lateral: botones del Menú del tour ({items})')
    check('GEOMAV SpA' in pg.evaluate("(document.querySelector('[data-se=pieTexto]')||{}).textContent||''"), 'menú lateral: pie con los datos de la empresa')
    pg.evaluate("[...document.querySelectorAll('#seHost .se-it')].find(b=>b.textContent.trim()==='Proyecto').click()"); pg.wait_for_timeout(800)
    fw = pg.evaluate("""(()=>{const w=document.getElementById('fichaW');if(!w)return null;const i=w.querySelector('.fcImg img');return {vis:getComputedStyle(w).display!=='none',
        h2:(w.querySelector('h2')||{}).textContent,h4:(w.querySelector('h4')||{}).textContent,img:i&&i.naturalWidth,txt:(w.querySelector('p')||{}).textContent||''}})()""")
    check(fw and fw['vis'] and fw['h2'] == 'EDIFICIO DE PRUEBA' and fw['h4'] == 'CENTRO DE SALUD · REGIÓN DE PRUEBA' and fw['img'] == 900 and 'Mandante' in fw['txt'],
          f'panel Proyecto: foto a la izquierda y ficha blanca con título, subtítulo y texto ({fw})')
    check(not pg.evaluate("window.__skinEngine.get('menuAbierto')"), 'el menú lateral se cierra al elegir un botón')
    pg.evaluate("document.querySelector('#fichaW .fcX').click()"); pg.wait_for_timeout(300)
    check(pg.evaluate("!document.getElementById('fichaW').classList.contains('open')&&getComputedStyle(document.getElementById('fichaW')).display==='none'"), 'panel: ✕ lo cierra')
    # menú a la izquierda (franja ›) y ≡ arriba a la derecha con su columna de botones redondos
    pg.evaluate("window.__skinEngine.set('menuAbierto',false)"); pg.wait_for_timeout(300)
    rl = pg.evaluate("(()=>{const r=document.querySelector('[data-se=franja]').getBoundingClientRect(),a=document.querySelector('[data-se=abrirMenu]').getBoundingClientRect();return {fx:Math.round(r.left),fw:Math.round(r.width),ax:Math.round(a.left),ah:Math.round(a.top)}})()")
    check(rl['fx'] == 0 and rl['fw'] == 42 and rl['ax'] < 60, f'menú plegado: franja de 42 px a la izquierda con la flecha ({rl})')
    pg.evaluate("window.__skinEngine.set('menuAbierto',true)"); pg.wait_for_timeout(300)
    check(pg.evaluate("Math.round(document.querySelector('[data-se=lateral]').getBoundingClientRect().left)") == 0, 'menú abierto: pegado a la izquierda')
    pg.evaluate("window.__skinEngine.set('menuAbierto',false)")
    pg.evaluate("document.querySelector('[data-se=abrirAjustes]').click()"); pg.wait_for_timeout(300)
    ids = pg.evaluate("[...document.querySelectorAll('[data-se=ajustes] [data-se]')].map(e=>e.dataset.se)")
    check(ids == ['ajCerrar', 'ajSonido', 'ajPuntos', 'ajPantalla', 'ajCompartir', 'ajAyuda', 'ajInforme'], f'≡: columna de botones ({ids})')
    pg.evaluate("document.querySelector('[data-se=ajPuntos]').click()")
    check(pg.evaluate("document.body.classList.contains('sinPuntos')"), '≡: ocultar puntos')
    pg.evaluate("document.querySelector('[data-se=ajPuntos]').click()")
    check(not pg.evaluate("document.body.classList.contains('sinPuntos')"), '≡: mostrar puntos otra vez')
    pg.evaluate("document.querySelector('[data-se=ajAyuda]').click()"); pg.wait_for_timeout(300)
    check('Ocultar o mostrar los puntos' in pg.evaluate("document.querySelector('#txtW p').textContent"), '≡: ? abre la ayuda con cada botón')
    pg.evaluate("document.querySelector('#txtW .lx').click()")
    pg.evaluate("document.querySelector('[data-se=ajCerrar]').click()"); pg.wait_for_timeout(200)
    check(pg.evaluate("!!document.querySelector('[data-se=abrirAjustes]')"), '≡: ✕ vuelve a mostrar el ≡')
    pg.screenshot(path='/tmp/izq_cerrado.png')
    pg.evaluate("window.__skinEngine.set('menuAbierto',true)"); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/izq_abierto.png')
    pg.evaluate("window.__skinEngine.set('menuAbierto',false);window.__skinEngine.set('ajustesAbiertos',true)"); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/izq_ajustes.png')
    check(not er, f'tour sin errores ({er[:2]})')
    pg.close()
    pm, erm = tour({'width': 390, 'height': 780}, True)
    bt = pm.evaluate("(()=>{const r=document.querySelector('[data-se=bnMas]').getBoundingClientRect();return Math.round(r.width)})()")
    check(bt == 40, f'celular: botones redondos de 40 px ({bt})')
    pm.evaluate("window.__skinEngine.set('menuAbierto',true)"); pm.wait_for_timeout(300)
    w = pm.evaluate("Math.round(document.querySelector('[data-se=lateral]').getBoundingClientRect().width)")
    check(290 <= w <= 310, f'celular: menú lateral al 78 % del ancho ({w})')
    check(not erm, f'celular sin errores ({erm[:2]})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
sys.exit(1 if fails else 0)
