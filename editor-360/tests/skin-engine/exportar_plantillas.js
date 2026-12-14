/* Genera editor-360/skins/<id>.skin.json desde visor/skin-plantillas.js (fuente única).
 * Uso: node editor-360/tests/skin-engine/exportar_plantillas.js            escribe los archivos
 *      node editor-360/tests/skin-engine/exportar_plantillas.js --verificar  falla si alguno está desactualizado */
'use strict';
const fs = require('fs'), path = require('path');
const ED = path.join(__dirname, '..', '..'), DIR = path.join(ED, 'skins');
const SE = require(path.join(ED, 'visor', 'skin-engine.js'));
const PL = require(path.join(ED, 'visor', 'skin-plantillas.js'));
const verificar = process.argv.includes('--verificar');
let malos = 0;
if (!verificar) fs.mkdirSync(DIR, { recursive: true });
for (const p of PL) {
  const errs = SE.validate(p.skin);
  if (errs.length) { console.error(p.id + ': inválido: ' + errs.join(' · ')); malos++; continue; }
  const f = path.join(DIR, p.skin.skin.id + '.skin.json'), txt = JSON.stringify(p.skin, null, 2) + '\n';
  if (verificar) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== txt) { console.error('desactualizado: ' + path.basename(f)); malos++; } }
  else { fs.writeFileSync(f, txt); console.log('escrito ' + path.relative(ED, f)); }
}
process.exit(malos ? 1 : 0);
