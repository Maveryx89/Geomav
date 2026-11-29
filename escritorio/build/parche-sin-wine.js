// Parche de entorno: en este contenedor wine no funciona (segfault), y electron-builder lo usa
// sólo para ejecutar el instalador intermedio y obtener el desinstalador.
// electron-builder ya trae un extractor en JS (UninstallerReader, que usa en macOS Catalina):
// aquí se usa ese mismo extractor en Linux. No cambia el instalador resultante.
const fs = require('fs');
const f = require.resolve('app-builder-lib/out/targets/nsis/NsisTarget.js', { paths: [__dirname + '/..'] });
let s = fs.readFileSync(f, 'utf8');
const viejo = 'await (0, wine_1.execWine)(installerPath, null, [], { env: { __COMPAT_LAYER: "RunAsInvoker" } });';
const nuevo = 'await nsisUtil_1.UninstallerReader.exec(installerPath, uninstallerPath); // parche GEOMAV: sin wine';
if (s.includes(nuevo)) { console.log('ya parchado'); process.exit(0); }
if (!s.includes(viejo)) { console.error('no se encontró la línea de wine'); process.exit(1); }
fs.writeFileSync(f, s.replace(viejo, nuevo));
console.log('parchado:', f);
