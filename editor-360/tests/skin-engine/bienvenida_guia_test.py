"""Bienvenida y recorrido guiado del .vtp (escritos en los scripts del propio tour, var W={…} y var P=[…]): el lector
los saca como datos, el editor crea la bienvenida (Proyecto › Bienvenida) y los pasos del recorrido guiado (con las vistas
del modelo 3D principal, la cortina y el video), y el tour exportado con la plantilla GEOMAV abre la bienvenida, muestra
las novedades, parte el recorrido desde ella o desde el menú lateral, compara, reproduce el video y resalta la botonera
y el menú lateral. Uso: python3 bienvenida_guia_test.py"""
import http.server, threading, functools, os, json, tempfile, zipfile, base64, io, sys, subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ED = os.path.abspath(os.path.join(HERE, '..', '..'))
TMP = tempfile.mkdtemp(prefix='bvguia_')
sys.path.insert(0, HERE)
from medir3d_test_glb import caja_glb  # noqa: E402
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
# modelo 3D principal con 2 cámaras y cámara de vuelo inicial
sprites = [{"class": "AnimatedSpriteModel3DObject", "id": "sp1", "label": "Cam 1", "worldPosition": {"x": 0, "y": 4, "z": 0}, "behaviours": [{"action": "openPanorama", "media": "this." + pid(1)}]},
           {"class": "AnimatedSpriteModel3DObject", "id": "sp2", "label": "Cam 2", "worldPosition": {"x": 3, "y": 4, "z": 1}, "behaviours": [{"action": "openPanorama", "media": "this." + pid(3)}]}]
model = {"class": "Model3D", "id": "model_C", "path": "C:\\Proyectos_3Dvista\\OBRA\\01_Modelo_3D\\Obra.glb", "objects": ["this.sp1", "this.sp2"], "camera": "this.cam_C"}
camC = {"class": "FlyOverModel3DCamera", "id": "cam_C", "initialX": -10, "initialY": 24, "initialZ": -10, "initialYaw": 135, "initialPitch": -30, "initialFov": 75}
# scripts propios del tour: videos, bienvenida (W) y recorrido guiado (P), como en el CESFAM
JS_V = "(function(T){ var E={id:'k45lIe5YZj4',t:'Time lapse de la obra'}; var V=[{id:'AbCdEfGhIjK',t:'Vuelo 01',d:'04-01-2023'}]; })(this);"
JS_W = ("(function(){ /* ===== EDITAR AQUÍ ===== */ var W={k:'Bienvenidos',t:'Versión de prueba', p:['Primer <b>proyecto</b> de prueba.', 'Segundo párrafo <script>x</script>.'], "
        "f:'Mario · GEOMAV SpA',b:'Comenzar recorrido', v:'V. 0.02', N:[ ['V. 0.02','15-12-2026',['Botones nuevos','Guía']], ['V. 0.01','01-12-2026',['Primera versión']] ]}; "
        "window.__bvAbrir=function(){}; })();")
JS_P = ("(function(T){ /* MÓDULO RECORRIDO GUIADO */ var P=[ {t:'Inicio',x:'Vista general de la obra.',v:'ini',d:8000}, "
        "{t:'Vista superior',x:'Desde arriba.',v:[0,40,0,90,-90],d:6000}, {t:'Comparador',x:'Dos fechas lado a lado.',a:'cmp',s:'sp1',fa:'01',fb:'02',d:9000}, "
        "{t:'Time Lapse',x:'Video de la obra.',a:'tl',id:'k45lIe5YZj4',d:8000}, {t:'Menú lateral',x:'Aquí está todo.',lat:1,d:5000}, "
        "{t:'Botones',x:'Muévete con la botonera.',v:'ini',hl:'nav',d:5000,fin:1} ]; window.__guiaIniciar=function(){}; })(this);")
skin[5]["children"].append("this.B_Guia")
bGuia = ({"class": "Button", "id": "B_Guia", "fontFamily": "Oswald", "behaviours": [{"class": "ExecuteJavascriptBehaviour", "sentences": ["window.__guiaIniciar()"]}]})
loc["B_Guia.label"] = "Recorrido guiado"
panel = {"class": "Container", "id": "Container_LEFT", "behaviours": [{"class": "ExecuteJavascriptBehaviour", "action": "executeJavascript", "code": c} for c in (JS_V, JS_W, JS_P)]}
script["medias"] = ["this.model_C"] + script["medias"]
script["locales"] = [{"class": "Locale", "data": {k: {"class": "LocaleValue", "value": v} for k, v in loc.items()}}]
script["definitions"] += sprites + [model, camC, panel, bGuia]
vtp = os.path.join(TMP, 'OBRA_v02.vtp')
with zipfile.ZipFile(vtp, 'w') as z: z.writestr('script.js', json.dumps(script)); z.writestr('version', '2026.1.2')
FOT = os.path.join(TMP, 'archivos'); os.makedirs(FOT)
for (n, r), c in zip(P, [(200, 40, 40), (40, 70, 200), (40, 180, 60), (220, 200, 40)]): Image.new('RGB', (1600, 900), c).save(os.path.join(FOT, r.split('\\')[-1]), quality=80)
Image.new('RGB', (1200, 850), (230, 230, 230)).save(os.path.join(FOT, 'Plano_A.jpg'), quality=70)
Image.new('RGB', (900, 700), (90, 120, 160)).save(os.path.join(FOT, 'maqueta acceso.jpg'), quality=70)
Image.new('RGB', (900, 700), (160, 120, 90)).save(os.path.join(FOT, 'maqueta_patio.jpg'), quality=70)
caja_glb(os.path.join(FOT, 'Obra.glb'))

# ---------- 1) lector (node) ----------
open(os.path.join(TMP, 's.json'), 'w').write(json.dumps(script))
js = ("global.window=globalThis;require(process.argv[1]+'/visor/icons.js');require(process.argv[1]+'/tdv-import.js');var V=require(process.argv[1]+'/vtp-import.js');"
      "var r=V.leer(JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),'OBRA_v02.vtp');console.log(JSON.stringify({bv:r.bienvenida,g:r.guia,m:r.skin&&r.skin.menu.map(x=>x.act),cam:Object.keys(r.modelos[0]||{})}))")
out = subprocess.run(['node', '-e', js, ED, os.path.join(TMP, 's.json')], capture_output=True, text=True)
r = json.loads(out.stdout) if out.returncode == 0 else {}
if out.returncode: print(out.stderr)
bv = r.get('bv') or {}
check(bv.get('t') == 'Versión de prueba' and bv.get('v') == 'V. 0.02' and len(bv.get('p', [])) == 2 and bv.get('f') == 'Mario · GEOMAV SpA', f'lector: bienvenida ({bv.get("t")}, {bv.get("v")})')
check([n['v'] for n in bv.get('N', [])] == ['V. 0.02', 'V. 0.01'] and bv['N'][0]['items'] == ['Botones nuevos', 'Guía'] and bv['N'][0]['fecha'] == '15-12-2026', 'lector: novedades por versión, la nueva arriba')
g = r.get('g') or []
check([x['titulo'] for x in g] == ['Inicio', 'Vista superior', 'Comparador', 'Time Lapse', 'Menú lateral', 'Botones'], f'lector: 6 pasos del recorrido guiado ({[x["titulo"] for x in g]})')
check(g and g[0].get('modelo') == '*' and g[0]['segundos'] == 8 and g[1].get('modelo') == 'Vista superior' and g[1].get('vistaModelo', {}).get('v') == 0,
      f'lector: pasos en el modelo, el vuelo de 3DVista pasa a una vista guardada ({g[1] if len(g) > 1 else None})')
check(len(g) > 4 and g[2].get('accion') == 'comparar' and g[2].get('escena') and g[2]['izq'] == 1 and g[2]['der'] == 2, f'lector: paso con la cortina en la cámara del punto ({g[2] if len(g) > 2 else None})')
check(len(g) > 5 and g[3].get('accion') == 'video' and g[3].get('video') == 'k45lIe5YZj4' and g[4].get('resaltar') == 'menuLateral' and g[5].get('resaltar') == 'navegacion', 'lector: video, menú lateral y botonera')
check(r.get('m', [])[:1] == ['fotos'] and 'guia' in r.get('m', []) and 'bienvenida' in r.get('m', []), f'lector: el menú lateral trae Bienvenida y Recorrido guiado ({r.get("m")})')
check('camara0' not in r.get('cam', []), 'lector: la cámara original del modelo no se exporta en los datos')

# ---------- 2) editor + 3) tour exportado ----------
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srvE = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ED)); threading.Thread(target=srvE.serve_forever, daemon=True).start()
OUT = os.path.join(TMP, 'tour'); os.makedirs(OUT)
srvT = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=OUT)); threading.Thread(target=srvT.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pe = b.new_page(viewport={'width': 1400, 'height': 900}); ee = []; pe.on('pageerror', lambda e: ee.append(str(e)))
    pe.on('dialog', lambda d: d.accept()); pe.route('**/img.youtube.com/**', lambda rt: rt.abort())
    pe.goto(f'http://127.0.0.1:{srvE.server_address[1]}/index.html'); pe.wait_for_timeout(1200)
    pe.set_input_files('#fileVtp', vtp); pe.wait_for_selector('#vtpDlg.open', timeout=10000)
    pe.set_input_files('#fileVtpFs', [os.path.join(FOT, f) for f in sorted(os.listdir(FOT))]); pe.wait_for_timeout(400)
    pe.click('#vtpGo'); pe.wait_for_function("(document.querySelector('#vtpP')||{}).textContent.indexOf('Listo')===0", timeout=90000); pe.wait_for_timeout(600)
    check('bienvenida' in pe.inner_text('#vtpP') and 'recorrido guiado de 6 pasos' in pe.inner_text('#vtpP'), f'editor: el resumen nombra bienvenida y recorrido ({pe.inner_text("#vtpP")})')
    st = pe.evaluate("""(()=>{const S=__GE.S,P=S.set.guia.pasos,mp=S.scenes.flatMap(s=>s.hs).find(h=>h.type==='modelo'&&h.principal);return {bv:S.set.bienvenida,
        p:P.map(x=>[x.titulo,x.modelo||'',x.accion||'',x.izq||'',x.der||'',x.video||'',x.resaltar||'',!!x.escena]),vis:(mp&&mp.vistas||[]).map(v=>v.n),menu:S.tmenu.map(m=>[m.label,m.act])}})()""")
    check(st['bv'] and st['bv']['v'] == 'V. 0.02' and st['bv']['inicio'] is True and st['bv']['guia'] is True, 'editor: bienvenida guardada (se abre al entrar, con botón del recorrido)')
    check(st['vis'] == ['Vista superior'], f'editor: el vuelo del paso queda como vista del modelo, editable en 3D › Cámara ({st["vis"]})')
    check(st['p'] == [['Inicio', '*', '', '', '', '', '', False], ['Vista superior', 'Vista superior', '', '', '', '', '', False],
                      ['Comparador', '', 'comparar', '04-01-2023', '13-08-2024', '', '', True], ['Time Lapse', '', 'video', '', '', 'k45lIe5YZj4', '', False],
                      ['Menú lateral', '*', '', '', '', '', 'menuLateral', False], ['Botones', '*', '', '', '', '', 'navegacion', False]], f'editor: pasos del recorrido ({st["p"]})')
    lab = [m[0] for m in st['menu']]
    check(lab == ['Fotos aéreas', 'Planos', 'Proyecto', 'Contacto', 'Bienvenida', 'Recorrido guiado'], f'editor: menú con Bienvenida y Recorrido guiado ({lab})')
    pe.evaluate("__GE.tab&&__GE.tab('proy','bienvenida')") if pe.evaluate("!!(window.__GE&&__GE.tab)") else None
    pe.evaluate("(document.querySelector('[data-tab=proy]')||{click(){}}).click()"); pe.wait_for_timeout(200)
    pe.evaluate("(document.querySelector('#subRow [data-sub=bienvenida]')||{click(){}}).click()"); pe.wait_for_timeout(300)
    check(pe.evaluate("(document.getElementById('bvV')||{}).value") == 'V. 0.02' and 'V. 0.01 · 01-12-2026\n- Primera versión' in pe.evaluate("(document.getElementById('bvN')||{}).value||''"),
          'editor: Proyecto › Bienvenida muestra la versión y las novedades para editarlas')
    pe.evaluate("const t=document.getElementById('bvN');t.value='V. 0.03 · 20-12-2026\\n- Bienvenida nueva\\n\\n'+t.value;t.dispatchEvent(new Event('input'))")
    check(pe.evaluate("__GE.S.set.bienvenida.N.map(n=>n.v).join(',')") == 'V. 0.03,V. 0.02,V. 0.01' and pe.evaluate("__GE.S.set.bienvenida.v+'|'+document.getElementById('bvV').value") == 'V. 0.03|V. 0.03', 'editor: agregar una versión arriba conserva las anteriores y pasa a ser la versión del tour')
    check(not ee, f'editor sin errores ({ee[:2]})')
    b64 = pe.evaluate("async()=>{const z=await __GE.zip({});const u=new Uint8Array(await z.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}")
    zipfile.ZipFile(io.BytesIO(base64.b64decode(b64))).extractall(OUT)
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.route('**/*youtube*/**', lambda rt: rt.abort()); pg.route('**/googletagmanager.com/**', lambda rt: rt.abort())
    pg.goto(f'http://127.0.0.1:{srvT.server_address[1]}/index.html')
    pg.wait_for_function("(()=>{const v=document.querySelector('#m3d model-viewer');return v&&v.loaded})()", timeout=40000); pg.wait_for_timeout(1500)
    w = pg.evaluate("""(()=>{const w=document.getElementById('bvW');return w&&{open:w.classList.contains('open'),t:w.querySelector('.bvT').textContent,b:w.querySelectorAll('.bvX b').length,
        sc:w.querySelectorAll('script').length,v:w.querySelector('.bvV').textContent,g:!!w.querySelector('.bvG')}})()""")
    check(w and w['open'] and w['t'] == 'Versión de prueba', f'tour: la bienvenida se abre sola al entrar ({w})')
    check(w and w['b'] == 1 and w['sc'] == 0, 'tour: el texto admite <b> y no inyecta otras etiquetas')
    check(w and w['v'].startswith('V. 0.03') and w['g'], 'tour: muestra la versión y el botón «▶ Recorrido guiado»')
    pg.click('#bvW .bvV'); pg.wait_for_timeout(200)
    nv = pg.evaluate("[document.querySelector('#bvW .bvN').classList.contains('open'),[...document.querySelectorAll('#bvW .bvN div')].map(d=>d.firstChild.textContent)]")
    check(nv[0] and nv[1] == ['V. 0.03', 'V. 0.02', 'V. 0.01'], f'tour: «ver novedades» despliega cada versión, la nueva arriba ({nv})')
    pg.click('#bvW .bvG'); pg.wait_for_timeout(1500)
    e0 = pg.evaluate("[__guia.estado().on,__guia.estado().i,document.getElementById('gT').textContent,document.getElementById('bvW').classList.contains('open')]")
    check(e0 == [True, 0, 'Inicio', False], f'tour: «▶ Recorrido guiado» cierra la bienvenida y parte en el paso 1 ({e0})')
    check(pg.evaluate("getComputedStyle(document.querySelector('#guia b')).fontFamily").startswith('Oswald'), 'tour: barra del recorrido con el estilo de la plantilla (Oswald)')
    pg.evaluate("__guia.paso(2)"); pg.wait_for_timeout(2800)
    c = pg.evaluate("[document.body.classList.contains('cmp'),(document.querySelector('#cmpL button.on')||{}).textContent,(document.querySelector('#cmpR button.on')||{}).textContent]")
    check(c == [True, '04-01-2023', '13-08-2024'], f'paso Comparador: abre la cortina con las dos fechas ({c})')
    pg.evaluate("__guia.paso(3)"); pg.wait_for_timeout(1500)
    check(pg.evaluate("document.getElementById('modal').className") == 'open' and 'Time lapse' in pg.inner_text('#mT') and not pg.evaluate("document.body.classList.contains('cmp')"),
          'paso Time Lapse: cierra la cortina y abre el video')
    pg.evaluate("__guia.paso(4)"); pg.wait_for_timeout(1200)
    check(pg.evaluate("document.getElementById('modal').className") == '' and pg.evaluate("__skinEngine.get('menuAbierto')") is True and pg.evaluate("document.getElementById('guiaRing').className") == 'on',
          'paso Menú lateral: cierra el video, abre el menú lateral y lo resalta')
    pg.evaluate("__guia.paso(5)"); pg.wait_for_timeout(2500)
    rg = pg.evaluate("(()=>{const a=document.getElementById('guiaRing').getBoundingClientRect(),b=document.querySelector('[data-se=botonera]').getBoundingClientRect();return [document.getElementById('guiaRing').className,Math.abs(a.left-b.left)<12&&Math.abs(a.top-b.top)<12]})()")
    check(pg.evaluate("__skinEngine.get('menuAbierto')") is False and rg == ['on', True], f'paso Botones: cierra el menú y resalta la botonera redonda ({rg})')
    pg.evaluate("__guia.fin()"); pg.wait_for_timeout(300)
    pg.evaluate("__skinEngine.set('menuAbierto',true)"); pg.wait_for_timeout(300)
    it = pg.evaluate("[...document.querySelectorAll('#seHost .se-it')].map(b=>b.textContent.trim())")
    check('Bienvenida' in it and 'Recorrido guiado' in it, f'menú lateral: Bienvenida y Recorrido guiado ({it})')
    pg.evaluate("[...document.querySelectorAll('#seHost .se-it')].find(b=>b.textContent.trim()==='Bienvenida').click()"); pg.wait_for_timeout(400)
    check(pg.evaluate("document.getElementById('bvW').classList.contains('open')"), 'menú lateral: «Bienvenida» la vuelve a abrir')
    pg.evaluate("document.querySelector('#bvW .bvC').click()"); pg.wait_for_timeout(200)
    pg.evaluate("__skinEngine.set('menuAbierto',true)"); pg.wait_for_timeout(300)
    pg.evaluate("[...document.querySelectorAll('#seHost .se-it')].find(b=>b.textContent.trim()==='Recorrido guiado').click()"); pg.wait_for_timeout(800)
    check(pg.evaluate("__guia.estado().on"), 'menú lateral: «Recorrido guiado» lo inicia')
    check(not er, f'tour sin errores ({er[:2]})')
    pg.close()
    pm = b.new_page(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True); erm = []; pm.on('pageerror', lambda e: erm.append(str(e)))
    pm.route('**/*youtube*/**', lambda rt: rt.abort())
    pm.goto(f'http://127.0.0.1:{srvT.server_address[1]}/index.html'); pm.wait_for_timeout(4000)
    bx = pm.evaluate("(()=>{const r=document.querySelector('#bvW .bvP').getBoundingClientRect();return [Math.round(r.width),r.left>=0&&r.right<=390]})()")
    check(bx[1] and bx[0] >= 340, f'celular: la bienvenida cabe en la pantalla ({bx})')
    check(not erm, f'celular sin errores ({erm[:2]})')
    b.close()
print('\n' + ('TODO OK' if not fails else f'{len(fails)} FALLAS'))
sys.exit(1 if fails else 0)
