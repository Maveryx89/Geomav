#!/usr/bin/env node
"use strict";
/* Crea una herramienta nueva de Topo de Bolsillo YA REGISTRADA en todos los lugares (MIGRADAS, catálogo, menú, precache),
   sube la versión de la app y la caché, y deja el historial anotado.
   Uso:  node scripts/nueva-herramienta.js <id> "<Nombre>" "<descripción>" <grupo>
   Ej.:  node scripts/nueva-herramienta.js miHerramienta "Mi herramienta" "Hace algo útil" herramientas
   Luego edita topocalc/herramientas/<id>/tool.js y ejecuta  node scripts/validar.js  */
const fs = require('fs');
const [id, nombre, desc, grupo] = process.argv.slice(2);
const fail = m => { console.log('✖ ' + m); process.exit(1); };
const rd = p => fs.readFileSync(p, 'utf8'), wr = (p, t) => fs.writeFileSync(p, t);
if(!id || !nombre || !desc || !grupo) fail('Uso: node scripts/nueva-herramienta.js <id> "<Nombre>" "<descripción>" <grupo>');
if(!/^[a-z][A-Za-z0-9]*$/.test(id)) fail('El id debe ser camelCase sin espacios ni tildes (ej.: miHerramienta).');
const dir = 'topocalc/herramientas/' + id;
if(fs.existsSync(dir)) fail('Ya existe ' + dir);
let cat = rd('topocalc/catalogo.js');
const o = new Function(cat + ';return {GRUPOS,CATALOGO}')();
if(o.CATALOGO[id]) fail('Ya existe en el catálogo: ' + id);
if(!o.GRUPOS.some(g => g.id === grupo)) fail('Grupo inexistente. Grupos: ' + o.GRUPOS.map(g => g.id).join(', '));
const icon = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="6" y="6" width="28" height="28" rx="4"/><path d="M13 20h14M20 13v14"/></svg>';

/* carpeta de la herramienta */
const plantilla = rd('topocalc/herramientas/dollyZoomVivo/index.html');
fs.mkdirSync(dir);
wr(dir + '/index.html', plantilla.split('dollyZoomVivo').join(id).split('Dolly Zoom en cámara').join(nombre).split('data-grupo="herramientas"').join('data-grupo="' + grupo + '"'));
wr(dir + '/meta.js', '"use strict";\n/* Metadatos de la herramienta «' + nombre + '» (grupo: ' + grupo + '). */\nconst TOOLS = { ' + JSON.stringify(id) + ': ' + JSON.stringify({name: nombre, desc: desc, icon: icon}) + ' };\n');
wr(dir + '/tool.js', '"use strict";\n/* Herramienta «' + nombre + '» (grupo: ' + grupo + '). */\nfunction render' + id[0].toUpperCase() + id.slice(1) + '(){\n  const body = `<div class="card"><p>Contenido de la herramienta.</p></div>`;\n  toolShell(' + JSON.stringify(id) + ', ' + JSON.stringify(desc) + ', body);\n}\nconst RENDERERS = { ' + id + ': render' + id[0].toUpperCase() + id.slice(1) + ' };\n');

/* ficha del pedido: se completa ANTES de programar (una pantalla por pedido) */
wr(dir + '/PEDIDO.md', ['# Pedido: ' + nombre, '', desc, '',
  'Una pantalla por pedido. Adjunta un boceto o el vector (Illustrator) si hay dibujo.', '',
  '- **Para qué y quién la usa:** ', '- **Datos de entrada** (nombre, unidad, rango, de dónde salen): ', '- **Cómo se ve en el teléfono** (orden de arriba a abajo): ',
  '- **Qué hace cada botón** y fórmulas (con su fuente): ', '- **Errores** (campo vacío, coma decimal, valor imposible, sin señal): ',
  '- **Comprobación** (ejemplo con resultado conocido, obtenido fuera de la app): ', '',
  'El ejemplo de comprobación se agrega como caso en `scripts/probar-calculos.js`.', ''].join('\n'));

/* registro: rutas.js (MIGRADAS) */
let ru = rd('topocalc/_comun/rutas.js'); const mi = ru.indexOf('MIGRADAS'), ar = ru.indexOf('[', mi);
if(mi < 0 || ar < 0) fail('No se encontró MIGRADAS en rutas.js');
ru = ru.slice(0, ar + 1) + JSON.stringify(id) + ',' + ru.slice(ar + 1);
/* registro: catalogo.js (grupo + entrada) */
const gi = cat.indexOf('"id": ' + JSON.stringify(grupo)), ti = cat.indexOf('"tools": [', gi), te = cat.indexOf(']', ti);
if(gi < 0 || ti < 0 || te < 0) fail('No se pudo editar el grupo en catalogo.js');
cat = cat.slice(0, te).replace(/\s+$/, '') + ',\n   ' + JSON.stringify(id) + '\n  ' + cat.slice(te);
const ci = cat.indexOf('const CATALOGO = {'); if(ci < 0) fail('No se encontró CATALOGO');
const cuerpo = JSON.stringify({name: nombre, desc: desc, icon: icon, grupo: grupo, oculta: false, migrada: true}, null, 1).split('\n').map((l, i) => i ? ' ' + l : l).join('\n');
const fin = ci + 'const CATALOGO = {'.length; cat = cat.slice(0, fin) + '\n ' + JSON.stringify(id) + ': ' + cuerpo + ',' + cat.slice(fin);
/* registro: precache.js */
let pc = rd('topocalc/precache.js'); const pm = pc.match(/^(\s*)"herramientas\//m); if(!pm) fail('No se encontró la lista de herramientas en precache.js');
const ind = pm[1].replace(/\n/g, ''), lin = ['/', '/index.html', '/meta.js', '/tool.js'].map(s => ind + '"herramientas/' + id + s + '",').join('\n') + '\n';
pc = pc.slice(0, pm.index) + lin + pc.slice(pm.index);
/* versión de la app y caché */
const mv = ru.match(/TOPO_VERSION = '(\d+)\.(\d+)\.(\d+) · v(\d+)'/); if(!mv) fail('No se entendió TOPO_VERSION');
const nueva = mv[1] + '.' + (+mv[2] + 1) + '.0 · v' + (+mv[4] + 1);
ru = ru.replace(mv[0], "TOPO_VERSION = '" + nueva + "'");
let sw = rd('topocalc/service-worker.js'); if(!/topocalc-v\d+/.test(sw)) fail('No se encontró la caché del service worker');
sw = sw.replace(/'topocalc-v\d+'/, "'topocalc-v" + (+mv[4] + 1) + "'");
let vm = fs.existsSync('VERSIONES.md') ? rd('VERSIONES.md') : null;
if(vm){ vm = vm.replace(/\| 1\.\d+\.\d+ · v\d+ \| `topocalc\/service-worker\.js` → `topocalc-v\d+` \|/, '| ' + nueva + ' | `topocalc/service-worker.js` → `topocalc-v' + (+mv[4] + 1) + '` |').replace('## Historial de Topo de Bolsillo\n', '## Historial de Topo de Bolsillo\n- **' + nueva + '** — Herramienta nueva «' + nombre + '».\n'); wr('VERSIONES.md', vm); }
wr('topocalc/_comun/rutas.js', ru); wr('topocalc/catalogo.js', cat); wr('topocalc/precache.js', pc); wr('topocalc/service-worker.js', sw);
console.log('✔ Herramienta «' + nombre + '» creada en ' + dir + '\n  Versión de la app: ' + nueva + '\n  Siguiente: editar ' + dir + '/tool.js y ejecutar  node scripts/validar.js\n  Antes: completar ' + dir + '/PEDIDO.md; después agregar su caso y ejecutar  node scripts/probar-calculos.js\n  Falta: agregar arriba la novedad de esta versión en topocalc/_comun/novedades-topo.js');
