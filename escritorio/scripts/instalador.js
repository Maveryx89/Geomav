// Arma el instalador .exe con NSIS (makensis) a partir de dist/win-unpacked. No necesita Wine.
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const raiz = path.resolve(__dirname, '..');
const version = require(path.join(raiz, 'package.json')).version;
const origen = path.join(raiz, 'dist', 'win-unpacked');
const salida = path.join(raiz, 'dist', `GEOMAV-Tours-360-Instalador-${version}.exe`);
if (!fs.existsSync(path.join(origen, 'GEOMAV Tours 360.exe'))) throw new Error('Falta dist/win-unpacked: ejecuta electron-builder --win dir primero');

const makensis = process.env.MAKENSIS || 'makensis';
execFileSync(makensis, ['-V2', `-DVERSION=${version}`, `-DORIGEN=${origen}`, `-DSALIDA=${salida}`, path.join(raiz, 'build', 'instalador.nsi')], { stdio: 'inherit' });
const mb = (fs.statSync(salida).size / 1048576).toFixed(1);
console.log(`Instalador listo: ${path.relative(raiz, salida)} (${mb} MB)`);
