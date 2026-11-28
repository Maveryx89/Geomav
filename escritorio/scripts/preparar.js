// Copia el editor web (../editor-360) dentro de www/ para empaquetarlo en la app de escritorio.
// Reemplaza la fuente Inter de Google Fonts por una copia local, para que todo funcione sin internet.
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..', '..');
const www = path.resolve(__dirname, '..', 'www');

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });

fs.cpSync(path.join(raiz, 'editor-360'), path.join(www, 'editor-360'), { recursive: true });
fs.mkdirSync(path.join(www, 'assets', 'img'), { recursive: true });
for (const f of ['geomav-icono.png', 'favicon-32.png', 'apple-touch-icon.png']) {
  fs.copyFileSync(path.join(raiz, 'assets', 'img', f), path.join(www, 'assets', 'img', f));
}
fs.copyFileSync(path.join(raiz, 'favicon.ico'), path.join(www, 'favicon.ico'));

// Fuente Inter local
const fuente = path.dirname(require.resolve('@fontsource-variable/inter/package.json'));
const dFont = path.join(www, 'fonts', 'inter');
fs.mkdirSync(path.join(dFont, 'files'), { recursive: true });
let css = fs.readFileSync(path.join(fuente, 'index.css'), 'utf8');
css = css.replace(/font-family:\s*'Inter Variable'/g, "font-family: 'Inter'");
fs.writeFileSync(path.join(dFont, 'inter.css'), css);
for (const f of fs.readdirSync(path.join(fuente, 'files'))) {
  if (/latin.*wght-normal\.woff2$/.test(f)) fs.copyFileSync(path.join(fuente, 'files', f), path.join(dFont, 'files', f));
}

const idx = path.join(www, 'editor-360', 'index.html');
let html = fs.readFileSync(idx, 'utf8');
html = html
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.g[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^>]*>/, '<link href="/fonts/inter/inter.css" rel="stylesheet">');
fs.writeFileSync(idx, html);

console.log('Editor copiado en', www);
