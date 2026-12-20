// Pruebas de las funciones puras. Ejecutar: node --test editor-360/tests/skin-engine/
const test = require('node:test'), assert = require('node:assert/strict');
const SE = require('../../visor/skin-engine.js');
const ej = require('./ejemplo.skin.json');

test('el skin de ejemplo es válido', () => assert.deepEqual(SE.validate(ej), []));

test('validate detecta errores', () => {
  const m = (arbol) => SE.validate({ skin: { id: 'x' }, arbol });
  assert.ok(m([{ id: 'a', tipo: 'html' }]).some(e => /tipo no soportado/.test(e)));
  assert.ok(m([{ id: 'a', tipo: 'texto' }, { id: 'a', tipo: 'texto' }]).some(e => /repetido/.test(e)));
  assert.ok(m([{ id: '1x', tipo: 'texto' }]).some(e => /id inválido/.test(e)));
  assert.ok(m([{ id: 'a', tipo: 'texto', layout: { desktop: { ancla: 'norte' } } }]).some(e => /ancla/.test(e)));
  assert.ok(m([{ id: 'a', tipo: 'texto', hijos: [{ id: 'b', tipo: 'texto' }] }]).some(e => /solo contenedor/.test(e)));
  assert.ok(m([{ id: 'a', tipo: 'icono', nombre_icono: 'bomba' }]).some(e => /ícono desconocido/.test(e)));
  assert.ok(SE.validate({ skin: { id: 'x', version: 99 }, arbol: [] }).some(e => /más nueva/.test(e)));
  assert.ok(SE.validate(null).length);
});

test('herencia: móvil parte de escritorio y solo sobrescribe lo que cambia', () => {
  const n = ej.arbol[0];
  const d = SE.resolveLayout(n, 'desktop'), m = SE.resolveLayout(n, 'mobile');
  assert.equal(d.ancla, 'izq-arriba');
  assert.equal(m.ancla, 'centro-abajo');           // sobrescrito
  assert.equal(m.ancho, '100%');            // sobrescrito
  assert.equal(m.modo, 'columna');          // heredado
  assert.equal(m.espacio, 8);               // heredado
  assert.equal(d.mobile, undefined);
  assert.deepEqual(SE.overrides(n).layout.sort(), ['alto', 'ancho', 'ancla']);
});

test('herencia de estilo con estilo.mobile', () => {
  const n = { estilo: { fondo: '#000', radio: 8, mobile: { radio: 0 } } };
  assert.equal(SE.resolveStyle(n, 'mobile').radio, 0);
  assert.equal(SE.resolveStyle(n, 'mobile').fondo, '#000');
  assert.equal(SE.resolveStyle(n, 'desktop').radio, 8);
});

test('interpolate y expresiones sin eval', () => {
  const v = { a: 'Hola', lote: { estado: 'Vendido' }, on: true, n: 3 };
  assert.equal(SE.interpolate('{{a}}, {{ lote.estado }}!{{nada}}', v), 'Hola, Vendido!');
  assert.equal(SE.evalExpr('{{on}}', v), true);
  assert.equal(SE.evalExpr('{{!on}}', v), false);
  assert.equal(SE.evalExpr("{{lote.estado == 'Vendido'}}", v), true);
  assert.equal(SE.evalExpr("{{lote.estado != 'Vendido'}}", v), false);
  assert.equal(SE.evalExpr('{{n == 3}}', v), true);
  assert.equal(SE.evalExpr('{{process.exit(1)}}', v), false);
  assert.equal(SE.evalExpr('{{constructor.constructor}}', v), false);
  assert.equal(SE.evalExpr(undefined, v), true);
});

test('saneo: nada peligroso llega al CSS ni al DOM', () => {
  assert.equal(SE.safeColor('red;background:url(x)', null), null);
  assert.equal(SE.safeColor('url(javascript:alert(1))', null), null);
  assert.equal(SE.safeColor('#0af', null), '#0af');
  assert.equal(SE.safeColor('rgba(10,15,20,.6)', null), 'rgba(10,15,20,.6)');
  assert.equal(SE.safeLen('12px;color:red'), null);
  assert.equal(SE.safeLen('50%'), '50%');
  assert.equal(SE.safeLen(99999), '5000px');
  assert.equal(SE.safeSrc('javascript:alert(1)'), null);
  assert.equal(SE.safeSrc('//evil.com/x.png'), null);
  assert.equal(SE.safeSrc('http://x.com/a.png'), null);
  assert.equal(SE.safeSrc('https://geomav.me/a.png'), 'https://geomav.me/a.png');
  assert.equal(SE.safeSrc('logo.png'), 'logo.png');
  const css = SE.styleToCss({ fondo: 'red;x:y', borde: '1px solid red;x', radio: 8, opacidad: 5 }, 'texto').join(';');
  assert.ok(!/x:y|;x/.test(css));
  assert.ok(/border-radius:8px/.test(css) && /opacity:1/.test(css));
});

test('layoutToCss: anclas y flujo', () => {
  const abs = SE.layoutToCss({ ancla: 'der-abajo', x: 16, y: 16, ancho: 120 }, 'libre').join(';');
  assert.ok(/position:absolute/.test(abs) && /right:16px/.test(abs) && /bottom:16px/.test(abs) && /width:120px/.test(abs));
  const c = SE.layoutToCss({ ancla: 'centro' }, 'libre').join(';');
  assert.ok(/translate\(-50%,-50%\)/.test(c));
  const flujo = SE.layoutToCss({ ancla: 'der-abajo', ancho: '100%' }, 'columna').join(';');
  assert.ok(!/position:absolute/.test(flujo) && /width:100%/.test(flujo));
});

test('fase 2: validación de eventos y acciones', () => {
  const m = (extra) => SE.validate(Object.assign({ skin: { id: 'x' }, arbol: [{ id: 'a', tipo: 'texto' }] }, extra));
  assert.deepEqual(m({ eventos: { alEntrarEscena: [{ accion: 'fijarVariable', variable: 'v', valor: 1 }] } }), []);
  assert.ok(m({ eventos: { alExplotar: [] } }).some(e => /evento desconocido/.test(e)));
  assert.ok(m({ eventos: { alCargarTour: [{ accion: 'evalJS', codigo: 'x' }] } }).some(e => /acción desconocida/.test(e)));
  assert.ok(m({ eventos: { alInactividad: { acciones: [] } } }).some(e => /segundos/.test(e)));
  assert.ok(m({ variables: { 'a.b': {} } }).some(e => /Nombre de variable inválido/.test(e)));
  assert.ok(m({ variables: { escena: {} } }).some(e => /reservado/.test(e)));
  const prof = { accion: 'si', condicion: '{{a}}', entonces: [] };
  let anid = prof; for (let i = 0; i < 6; i++) anid = { accion: 'si', condicion: '{{a}}', entonces: [anid] };
  assert.ok(m({ eventos: { alCargarTour: [anid] } }).some(e => /anidadas/.test(e)));
  assert.ok(SE.validate({ skin: { id: 'x' }, arbol: [{ id: 'a', tipo: 'texto', eventos: { alTeclazo: [] } }] }).some(e => /evento desconocido/.test(e)));
  assert.equal(SE.safeHttps('http://x.com'), null);
  assert.equal(SE.safeHttps('https://wa.me/1'), 'https://wa.me/1');
  assert.equal(SE.safePhone('+56 9 8486 7813'), '56984867813');
  assert.equal(SE.safePhone('12'), null);
  assert.equal(SE.safeEmail('a@b.cl'), 'a@b.cl');
  assert.equal(SE.safeEmail('a@b.cl" onclick="x'), null);
});

test('fase 4: CSV y tablas', () => {
  const csv = 'Lote;Estado;Superficie útil (m²);Precio (UF);Observaciones\r\nLote 1;Vendido;10.000;1.500;"con, coma\nsalto"\r\n5-f;Disponible;11.592;1.925;\r\n;;;;\r\n';
  const rows = SE.parseCSV(csv);
  assert.equal(rows.length, 4);                       // sin la última fila vacía de saltos; la de ;;;; se cuenta y luego se descarta
  const t = SE.construirTabla(rows, {});
  assert.equal(t.total, 2);
  assert.deepEqual(t.conteo, { disponible: 1, reservado: 0, vendido: 1 });
  assert.deepEqual(t.columnas, ['lote', 'estado', 'superficie_util_m', 'precio_uf', 'observaciones']);
  assert.equal(t.por['1'].observaciones, 'con, coma\nsalto');
  assert.equal(t.por['5-f'].precio_uf, '1.925');
  assert.equal(SE.parseCSV('a,b\n1,"x ""q"" y"\n')[1][1], 'x "q" y');
  assert.equal(SE.parseCSV('﻿a\tb\n1\t2')[1][1], '2');
  assert.equal(SE.normLote('Lote 5 - F'), '5-f'); assert.equal(SE.normLote('LOTE 6-a'), '6-a'); assert.equal(SE.normLote('Parcela 12'), '12');
  assert.equal(SE.normEstado('Disponibles'), 'disponible'); assert.equal(SE.normEstado('VENDIDA'), 'vendido'); assert.equal(SE.normEstado('Reservado '), 'reservado'); assert.equal(SE.normEstado(''), 'sin_estado');
  const cl = SE.construirTabla(SE.parseCSV('Parcela,Estado\n__proto__,Vendido\nconstructor,Vendido\nA,Vendido'), { clave: 'Parcela' });
  assert.equal(Object.keys(cl.por).join(), 'a');      // claves peligrosas ignoradas
  assert.equal(({}).vendido, undefined);
});

test('fase 4: validación de tabla y leyenda', () => {
  const base = (vars, arbol) => SE.validate({ skin: { id: 'x' }, variables: vars, arbol: arbol || [{ id: 'a', tipo: 'texto' }] });
  const lotes = require('./lotes.skin.json');
  assert.deepEqual(SE.validate(lotes), []);
  assert.ok(base({ t: { tipo: 'tabla' } }).some(e => /necesita fuente/.test(e)));
  assert.ok(base({ t: { tipo: 'tabla', fuente: 'csv:http://x.com/a.csv' } }).some(e => /necesita fuente/.test(e)));
  assert.ok(base({ t: { tipo: 'tabla', fuente: 'https://x.com/a.csv' } }).some(e => /necesita fuente/.test(e)));
  assert.ok(base({ t: { tipo: 'tabla', fuente: 'csv:https://x.com/a.csv', refresco: 2 } }).some(e => /refresco/.test(e)));
  assert.ok(base({ t: { tipo: 'tabla', fuente: 'csv:https://x.com/a.csv', aplicarA: 'todo' } }).some(e => /aplicarA/.test(e)));
  assert.deepEqual(base({ t: { tipo: 'tabla', filas: [{ lote: '1', estado: 'Vendido' }] } }), []);
  assert.ok(base({}, [{ id: 'l', tipo: 'leyenda', tabla: 'nada' }]).some(e => /necesita tabla/.test(e)));
  assert.ok(base({ t: { tipo: 'tabla', filas: [] }, filtro: { valor: 1 } }).some(e => /reservado/.test(e)));
});

test('fase 3: listas de escenas, comandos del visor, audio/video e interfazVisor', () => {
  const m = (arbol, extra) => SE.validate(Object.assign({ skin: { id: 'x' }, arbol }, extra || {}));
  const clic = (a) => [{ id: 'b', tipo: 'boton', eventos: { alClic: [a] } }];
  assert.deepEqual(m([{ id: 'm', tipo: 'menu', origen: 'escenas', eventos: { alElegir: [{ accion: 'ocultar', componente: 'm' }] } }, { id: 't', tipo: 'miniaturas' }]), []);
  assert.ok(m([{ id: 'm', tipo: 'menu', origen: 'lotes' }]).some(e => /origen de la lista/.test(e)));
  assert.deepEqual(m(clic({ accion: 'comandoVisor', comando: 'plano' })), []);
  assert.ok(m(clic({ accion: 'comandoVisor', comando: 'borrarTodo' })).some(e => /comando de visor/.test(e)));
  assert.deepEqual(m(clic({ accion: 'reproducirAudio', audio: 'media/fondo.mp3' })), []);
  assert.ok(m(clic({ accion: 'reproducirAudio', audio: 'javascript:alert(1)' })).some(e => /reproducirAudio/.test(e)));
  assert.ok(m(clic({ accion: 'controlVideo', modo: 'explotar' })).some(e => /modo de video/.test(e)));
  assert.deepEqual(m([], { interfazVisor: 'ocultar' }), []);
  assert.ok(m([], { interfazVisor: 'borrar' }).some(e => /interfazVisor/.test(e)));
  assert.ok(m([], { variables: { tour: { valor: 1 } } }).some(e => /reservado/.test(e)));
  assert.ok(m([], { variables: { dispositivo: { valor: 1 } } }).some(e => /reservado/.test(e)));
});

test('las 4 plantillas migradas y la GEOMAV son válidas y reemplazan la interfaz', () => {
  const PL = require('../../visor/skin-plantillas.js');
  assert.deepEqual(PL.map(p => p.id), ['portfolio', 'miniaturas', 'revista', 'empresa', 'geomav']);
  PL.forEach(p => { assert.deepEqual(SE.validate(p.skin), [], p.id); assert.equal(p.skin.interfazVisor, p.id === 'geomav' ? 'ocultarTodo' : 'ocultar'); });
});
