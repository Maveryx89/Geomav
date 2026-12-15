#!/usr/bin/env node
"use strict";
/* Validación de las apps GEOMAV (se ejecuta en cada commit con GitHub Actions; también: node scripts/validar.js).
   Revisa: 1) sintaxis JS, 2) herramientas de Topo de Bolsillo registradas en todos lados,
   3) versión de la app coherente con la caché del service worker, 4) versión declarada en cada app. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd(), errores = [], avisos = [];
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ex = p => fs.existsSync(path.join(ROOT, p));
const err = m => errores.push(m), aviso = m => avisos.push(m);

/* 1) sintaxis */
function sintaxis(p){ try{ new vm.Script(rd(p), {filename:p}); }catch(e){ err(`Sintaxis JS en ${p}: ${e.message}`); } }
function listar(dir, filtro){ const o = []; if(!ex(dir)) return o; for(const f of fs.readdirSync(path.join(ROOT, dir), {withFileTypes:true})){ const r = dir + '/' + f.name; if(f.isDirectory()) o.push(...listar(r, filtro)); else if(filtro(r)) o.push(r); } return o; }
const jsTopo = [...listar('topocalc/_comun', p=>p.endsWith('.js') && !p.endsWith('.min.js')),
  ...listar('topocalc/herramientas', p=>/\/(meta|tool)\.js$/.test(p)),
  'topocalc/catalogo.js','topocalc/precache.js','topocalc/inicio.js','topocalc/service-worker.js'].filter(ex);
const jsOtras = ['comida/sw.js','familia/sw.js','compras/sw.js','comida/shared.js','comida/cliente.js','comida/dueno.js','familia/modulos.js','assets/js/acerca-de.js','viaje/sw.js','viaje/app.js','viaje/tour.js'].filter(ex);
[...jsTopo, ...jsOtras].forEach(sintaxis);

/* 2) herramientas registradas */
let CATALOGO = {}, GRUPOS = [];
try{ const o = new Function(rd('topocalc/catalogo.js') + ';return {GRUPOS,CATALOGO}')(); CATALOGO = o.CATALOGO; GRUPOS = o.GRUPOS; }catch(e){ err('No se pudo leer topocalc/catalogo.js: ' + e.message); }
let migradas = [];
try{ const r = rd('topocalc/_comun/rutas.js'), i = r.indexOf('MIGRADAS'), a = r.indexOf('[', i), b = r.indexOf(']', a); migradas = JSON.parse('[' + r.slice(a+1, b).replace(/'/g,'"').replace(/,\s*$/,'') + ']'); }catch(e){ err('No se pudo leer MIGRADAS en rutas.js: ' + e.message); }
const precache = ex('topocalc/precache.js') ? rd('topocalc/precache.js') : '';
const enGrupos = new Set(GRUPOS.flatMap(g=>g.tools||[]));
for(const d of fs.readdirSync(path.join(ROOT,'topocalc/herramientas'), {withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name)){
  const b = 'topocalc/herramientas/' + d;
  for(const f of ['index.html','meta.js','tool.js']) if(!ex(`${b}/${f}`)) err(`${d}: falta ${f}`);
  if(!CATALOGO[d]) err(`${d}: no está en CATALOGO (catalogo.js)`);
  else if(CATALOGO[d].migrada !== true) err(`${d}: en catalogo.js falta "migrada": true`);
  if(!enGrupos.has(d)) aviso(`${d}: no aparece en ningún grupo del menú`);
  if(!migradas.includes(d)) err(`${d}: falta en MIGRADAS (rutas.js) → página en blanco`);
  if(!precache.includes(`herramientas/${d}/tool.js`)) err(`${d}: falta en precache.js`);
  if(ex(`${b}/index.html`) && !rd(`${b}/index.html`).includes(`data-herramienta="${d}"`)) err(`${d}: index.html no declara data-herramienta="${d}"`);
}
for(const id of enGrupos) if(!CATALOGO[id]) err(`${id}: está en un grupo del menú pero no en CATALOGO`);

/* 3) versión de Topo de Bolsillo vs caché del service worker */
const sw = ex('topocalc/service-worker.js') ? rd('topocalc/service-worker.js') : '', mSw = sw.match(/CACHE_VERSION\s*=\s*'topocalc-v(\d+)'/);
const ru = ex('topocalc/_comun/rutas.js') ? rd('topocalc/_comun/rutas.js') : '', mV = ru.match(/TOPO_VERSION\s*=\s*'([^']+)'/);
if(!mSw) err('service-worker.js: no se encontró CACHE_VERSION'); if(!mV) err('rutas.js: no se encontró TOPO_VERSION');
if(mSw && mV){ const n = (mV[1].match(/v(\d+)\s*$/)||[])[1]; if(n !== mSw[1]) err(`Versión desfasada: TOPO_VERSION="${mV[1]}" pero el service worker es v${mSw[1]} (deben terminar en el mismo vNN)`); }

/* novedades por versión (ⓘ): la primera entrada debe ser la versión publicada (mismo vNN, o la misma versión si no lleva vNN) */
function novedades(nf, version){
  sintaxis(nf); const v1 = (rd(nf).match(/v:\s*'([^']*)'/)||[])[1] || '';
  const n = (version.match(/v(\d+)\s*$/)||[])[1], n1 = (v1.match(/v(\d+)\s*$/)||[])[1];
  if(n ? n1 !== n : v1 !== version) err(`${nf}: la primera novedad es "${v1}" pero la app es "${version}" (agrega arriba lo que cambió en esta subida)`);
}
if(mV){ if(ex('topocalc/_comun/novedades-topo.js')) novedades('topocalc/_comun/novedades-topo.js', mV[1]); else err('falta topocalc/_comun/novedades-topo.js'); }

/* 4) versión declarada en cada app y coherente con su caché */
const apps = [['comida/index.html','comida/sw.js',/const V='comida-v(\d+)'/],['comida/dueno.html','comida/sw.js',/const V='comida-v(\d+)'/],['familia/index.html','familia/sw.js',/const V = 'familia-v(\d+)'/],['viaje/index.html','viaje/sw.js',/const V = 'viaje-v(\d+)'/],
  ['topocalc/Porticos/index.html','topocalc/Porticos/sw.js',/const VERSION = 'porticos-v(\d+)'/],
  ['topocalc/lastplanner/index.html',null],['topocalc/lastplanner-obra2/index.html',null],
  ['compras/index.html',null],['360/index.html',null],['firma/index.html',null]];
for(const [h, s, re] of apps){ if(!ex(h)) continue; const m = rd(h).match(/acerca-de\.js"[^>]*data-version="([^"]+)"/);
  if(!m){ err(`${h}: el ⓘ no declara data-version`); continue; }
  if(s && ex(s)){ const c = rd(s).match(re), n = (m[1].match(/v(\d+)\s*$/)||[])[1]; if(c && n !== c[1]) err(`${h}: versión "${m[1]}" no coincide con la caché ${s} (v${c[1]})`); }
  /* novedades por versión (opcional): la primera entrada debe ser la vNN publicada */
  const nf = path.dirname(h) + '/novedades.js';
  if(ex(nf)) novedades(nf, m[1]); }

// Registro de errores: debe existir, estar en precache y cargarse desde tema.js
if(!ex('topocalc/_comun/errores.js')) err('falta topocalc/_comun/errores.js');
else{
  if(!precache.includes('_comun/errores.js')) err('_comun/errores.js falta en precache.js');
  if(ex('topocalc/_comun/tema.js') && !rd('topocalc/_comun/tema.js').includes('errores.js')) err('tema.js no carga _comun/errores.js');
}

avisos.forEach(a=>console.log('⚠ ' + a));
if(errores.length){ errores.forEach(e=>console.log('✖ ' + e)); console.log(`\n${errores.length} problema(s).`); process.exit(1); }
console.log(`✔ Validación correcta (${jsTopo.length + jsOtras.length} archivos JS, ${Object.keys(CATALOGO).length} herramientas en catálogo, versión ${mV ? mV[1] : '?'}).`);
