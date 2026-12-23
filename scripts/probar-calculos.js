#!/usr/bin/env node
"use strict";
/* Comprueba las calculadoras de Topo de Bolsillo contra resultados conocidos.
   REGLA: el valor esperado viene de FUERA de la app (geometría a mano, pyproj, ejemplos publicados), nunca de lo que la app devuelve.
   Uso:  node scripts/probar-calculos.js
   Para agregar un caso: caso('herramienta', 'qué se prueba', fn => { igual(fn('nombreFuncion')(...), esperado, tolerancia); }); */
const fs = require('fs'), vm = require('vm'), path = require('path');
const raiz = path.join(__dirname, '..', 'topocalc');

/* Los archivos de la app tocan la pantalla al cargar: se les entrega un «navegador» vacío que acepta cualquier cosa. */
function nada(){
  const p = new Proxy(function(){}, {
    get: (_, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === Symbol.iterator ? function*(){} : p,
    apply: () => p, construct: () => p, set: () => true });
  return p;
}
function cargar(herramienta){
  const ctx = { document: nada(), navigator: {userAgent:''}, localStorage: nada(), sessionStorage: nada(), location: nada(),
    MutationObserver: nada(), setTimeout, setInterval: nada(), console };
  ctx.window = ctx; vm.createContext(ctx);
  const archivos = ['_comun/rutas.js', '_comun/nucleo.js', '_comun/modulo-levantamiento.js'];
  if(herramienta) archivos.push('herramientas/' + herramienta + '/tool.js');
  const codigo = archivos.map(a => fs.readFileSync(path.join(raiz, a), 'utf8').replace(/^"use strict";/m, '')).join('\n;\n');
  vm.runInContext(codigo, ctx, {filename: herramienta || 'nucleo'});
  return nombre => vm.runInContext(nombre, ctx);
}
function igual(real, esperado, tol, que){
  if(typeof esperado === 'number' ? !(Math.abs(real - esperado) <= (tol || 1e-9)) : real !== esperado)
    throw new Error((que ? que + ': ' : '') + 'se esperaba ' + esperado + ' y dio ' + real);
}
const casos = [];
const caso = (herr, desc, prueba) => casos.push({herr, desc, prueba});
const WGS_A = 6378137, WGS_F = 1/298.257223563;

/* ---------- lector de números ---------- */
caso(null, 'coma y punto decimal; separador de miles rechazado', f => {
  const n = f('leerNumero');
  igual(n('12,5'), 12.5); igual(n('12.5'), 12.5); igual(n('-35,4264'), -35.4264); igual(n(' 1250,75 '), 1250.75);
  for(const malo of ['1.250,75', '12,5,3', '12m', '', '-']) igual(Number.isNaN(n(malo)), true, 0, 'debe rechazar «' + malo + '»');
});

/* ---------- coordenadas y datum (esperado: pyproj) ---------- */
caso(null, 'UTM huso 19S, cuatro puntos de Chile', f => {
  [[-35.4264,-71.6554,258925.5184,6076429.5991], [-20.2133,-69.0989,489668.5455,7764911.5474],
   [-53.1638,-70.9171,371836.8580,4107791.4675], [-33.4489,-70.6693,344846.7203,6297700.1556]].forEach(([la,lo,e,n]) => {
    const r = f('latLonToUTM')(la, lo); igual(r.zona, 19); igual(r.este, e, 0.001, 'Este'); igual(r.norte, n, 0.001, 'Norte');
    const g = f('utmToLatLon')(e, n, 19, 'S'); igual(g.lat, la, 1e-7, 'lat'); igual(g.lon, lo, 1e-7, 'lon');
  });
});
caso('datumTransform', 'PSAD56 → SIRGAS, zona norte (EPSG:6949)', f => {
  const r = f('calcDatumTransform')(-20.2133, -69.0989, 1000, -302, 272, -360, 'toSirgas');
  igual(r.lat, -20.2169464355, 1e-7, 'lat'); igual(r.lon, -69.1006708620, 1e-7, 'lon'); igual(r.h, 1024.9686, 0.001, 'altura');
});
/* Ejemplo publicado de Vincenty (Geoscience Australia): Flinders Peak → Buninyong, GRS80 */
const FP = [-(37+57/60+3.72030/3600), 144+25/60+29.52440/3600], BU = [-(37+39/60+10.15610/3600), 143+55/60+35.38390/3600];
caso('inversoGeodesico', 'Flinders Peak → Buninyong: distancia y azimut', f => {
  const r = f('vincentyInverse')(FP[0], FP[1], BU[0], BU[1], WGS_A, 1/298.257222101);
  igual(r.dist, 54972.271, 0.001, 'distancia'); igual(r.az1, 306+52/60+5.37/3600, 3e-6, 'azimut');
});
caso('directoGeodesico', 'Flinders Peak → Buninyong: punto de llegada', f => {
  const r = f('vincentyDirect')(FP[0], FP[1], 306+52/60+5.37/3600, 54972.271, WGS_A, 1/298.257222101);
  igual(r.lat2, BU[0], 1e-7, 'lat'); igual(r.lon2, BU[1], 1e-7, 'lon');
});

/* ---------- planimetría (esperado: geometría a mano) ---------- */
caso(null, 'área por coordenadas: rectángulo 100 × 50', f => {
  igual(f('calcAreaCoords')([{e:0,n:0},{e:100,n:0},{e:100,n:50},{e:0,n:50}]).areaM2, 5000, 1e-6);
});
caso(null, 'radiación: azimut 90° y 180°, 100 m', f => {
  const a = f('calcRadiacionPunto')(1000, 2000, 90, 100); igual(a.E, 1100, 1e-9); igual(a.N, 2000, 1e-9);
  const b = f('calcRadiacionPunto')(1000, 2000, 180, 100); igual(b.E, 1000, 1e-9); igual(b.N, 1900, 1e-9);
});
caso('rumbo', 'rumbo y distancia: triángulo 3-4-5 hacia el SO', f => {
  const r = f('calcRumboDistancia')(0, 0, -30, -40);
  igual(r.dist, 50, 1e-9); igual(r.az, 216.869897646, 1e-6); igual(r.rumbo.ns + r.rumbo.ew, 'SW');
});
caso('interseccion', 'intersección de dos azimutes a 45°', f => {
  const r = f('calcInterseccion')(0, 0, 45, 100, 0, 315); igual(r.E, 50, 1e-9); igual(r.N, 50, 1e-9); igual(r.ang, 90, 1e-9);
});
caso('distPuntoLinea', 'distancia de un punto a una línea', f => {
  const r = f('calcDistanciaPuntoLinea')(0, 0, 100, 0, 30, 20); igual(r.dist, 20, 1e-9); igual(r.distDesdeA, 30, 1e-9); igual(r.lado, 'izquierda');
});
caso('poligonal', 'cuadrado de 100 m sin error de cierre', f => {
  const r = f('calcPoligonal')(4, 0, 1/60, [90,90,90,90], [1,2,3,4].map(() => ({dist:100})), 0, 0, 'bowditch');
  igual(r.errLineal, 0, 1e-6, 'error lineal'); igual(r.areaM2, 10000, 1e-4, 'área'); igual(r.perimetro, 400, 1e-9);
});
caso('poligonal', 'Bowditch reparte el cierre y vuelve al punto de partida', f => {
  const r = f('calcPoligonal')(4, 0, 1/60, [90,90,90,90], [100,100,100.04,100].map(d => ({dist:d})), 0, 0, 'bowditch');
  igual(r.errLineal, 0.04, 1e-6, 'error lineal'); igual(r.coordE[4], 0, 1e-6); igual(r.coordN[4], 0, 1e-6);
});

/* ---------- altimetría ---------- */
caso('nivelDif', 'nivelación diferencial con dos posiciones del instrumento', f => {
  /* cada fila: BS (si se movió el nivel, sobre el punto anterior) y FS al punto nuevo */
  const o = f('calcNivelacionDiferencial')(100, [{bs:1.5, fs:0.5}, {bs:2.0, fs:1.0}, {bs:NaN, fs:1.4}]);
  igual(o[0].cota, 101, 1e-9, 'punto 1'); igual(o[1].cota, 102, 1e-9, 'punto 2'); igual(o[2].cota, 101.6, 1e-9, 'punto 3, misma estación');
});
caso('pendienteDosPuntos', 'pendiente 5 %', f => {
  const r = f('calcPendienteDosPuntos')(0, 0, 10, 60, 80, 15); igual(r.distH, 100, 1e-9); igual(r.pendientePct, 5, 1e-9);
});
caso('cotaProgresiva', 'cota a 250 m con pendiente −2 %', f => {
  igual(f('calcCotaProgresiva')(1000, 50, -2, 1250).Ceval, 45, 1e-9);
});

/* ---------- vías y obras ---------- */
caso('curvaC', 'curva circular R = 100, Δ = 90°', f => {
  const r = f('calcCurvaCircular')(100, 90);
  igual(r.T, 100, 1e-9, 'T'); igual(r.Lc, 50*Math.PI, 1e-9, 'Lc'); igual(r.C, 100*Math.SQRT2, 1e-9, 'C');
  igual(r.E, 41.421356237, 1e-6, 'E'); igual(r.M, 29.289321881, 1e-6, 'M');
});
caso('curvaV', 'curva vertical +2 % / −2 % en 100 m', f => {
  const r = f('calcCurvaVertical')(2, -2, 100); igual(r.A, 4); igual(r.K, 25); igual(r.e, 0.5, 1e-9);
  const t = f('calcCurvaVerticalReplanteo')(2, -2, 100, 50, 500, 30);
  igual(t.rows.find(x => x.x === 50).cota, 29.5, 1e-9, 'cota bajo el PIV');
});
caso('volumen', 'volumen por áreas extremas y prismoidal', f => {
  const r = f('calcVolumenTierra')(10, 30, 20, 18); igual(r.vExtremas, 400, 1e-9); igual(r.vPrismoidal, 373.333333333, 1e-6);
});
caso('areaIrregular', 'y = x² entre 0 y 4: trapecios 22, Simpson 64/3', f => {
  igual(f('calcAreaTrapecios')(1, [0,1,4,9,16]), 22, 1e-9); igual(f('calcAreaSimpson')(1, [0,1,4,9,16]), 64/3, 1e-9);
});
caso('areaElipsoidal', 'cuadrilátero de 0,1° cerca de Talca (esperado: proyección equivalente de pyproj)', f => {
  igual(f('areaElipsoidal')(-35.5, -35.4, -71.7, -71.6, WGS_A, WGS_F), 100725535.09, 1);
});

/* ---------- correcciones y gestión ---------- */
caso('corrTemp', 'huincha de 30 m a 10 °C sobre la estándar', f => {
  igual(f('calcCorrTemperatura')(30, 30, 20, 0.0000117).Ct, 0.00351, 1e-9);
});
caso('corrTension', '50 N sobre la tensión estándar en 30 m', f => {
  igual(f('calcCorrTension')(30, 100, 50, 6, 200000).Cp, 0.00125, 1e-9);
});
caso('reducHorizonte', '100 m a 60°', f => {
  const r = f('calcReduccionHorizonte')(100, 60); igual(r.Dh, 50, 1e-9); igual(r.Dv, 86.602540378, 1e-6);
});
caso('boletaHonorarios', 'retención por año (Ley 21.133) e IVA', f => {
  const t = f('tasaRetencion'); igual(t(2026), 15.25); igual(t(2027), 16); igual(t(2028), 17);
  igual(f('calcBoletaLiquidoABruto')(420000, 16).bruto, 500000, 1e-6); igual(f('calcIVA')(100000, 19, 'neto').total, 119000);
});

let mal = 0;
for(const c of casos){
  try{ c.prueba(cargar(c.herr)); }
  catch(e){ mal++; console.log('✖ ' + (c.herr || 'núcleo') + ' · ' + c.desc + '\n    ' + e.message); }
}
const herr = new Set(casos.map(c => c.herr).filter(Boolean));
console.log((mal ? '✖ ' + mal + ' de ' + casos.length + ' casos fallan.' : '✔ ' + casos.length + ' casos de cálculo correctos.'));
process.exit(mal ? 1 : 0);
