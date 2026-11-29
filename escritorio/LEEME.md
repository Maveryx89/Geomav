# GEOMAV Tours 360 — app de escritorio para Windows

Empaqueta el editor web de `editor-360/` como programa instalable (Electron + instalador NSIS en español).

- Funciona **sin internet**: editor, visor, fuente Inter y visor 3D van incluidos. Solo publicar en Netlify y los contenidos incrustados (YouTube, Maps) usan conexión.
- Guarda con el diálogo **Guardar como** de Windows (ZIP del tour, QR, plantillas, CSV).
- Menú en español con atajos: Ctrl+N añadir panoramas · Ctrl+O abrir tour ZIP · F5 previsualizar · Ctrl+S publicar/descargar · F1 guía.
- "Abrir con…" un `.zip` de tour lo carga directamente.
- Se instala por usuario (sin permisos de administrador), con accesos en el escritorio y el menú Inicio, y desinstalador en Configuración > Aplicaciones.

## Compilar

```bash
cd escritorio
npm ci
npm start            # probar la app
npm run instalador   # dist/GEOMAV-Tours-360-Instalador-X.Y.Z.exe  (requiere makensis: apt install nsis / choco install nsis)
```

`npm run preparar` copia `../editor-360` a `www/` antes de cada compilación: cualquier mejora del editor web entra en la próxima versión del programa.

## Publicar una versión

Crea un tag `escritorio-v1.0.1` y súbelo: GitHub Actions compila y crea la Release con el instalador. También se puede lanzar a mano desde Actions.

## Nota sobre Windows SmartScreen

El instalador no está firmado con certificado de código, así que Windows puede mostrar "Windows protegió su PC". Pulsa **Más información → Ejecutar de todas formas**. Para quitar el aviso hay que comprar un certificado de firma de código.

## Actualizaciones automáticas

La app revisa las Releases públicas de GitHub (`Maveryx89/Geomav`), con tags `escritorio-vX.Y.Z`:

- **Al abrirse:** a los 8 segundos busca una versión nueva, como máximo cada 6 horas. Se desactiva en *Ayuda › Buscar actualizaciones al iniciar*.
- **A mano:** *Ayuda › Buscar actualizaciones…*.
- **Si hay versión nueva:** la descarga, verifica su SHA-256 y ejecuta el instalador en silencio (`/S`). El instalador espera a que la app se cierre, reemplaza los archivos y vuelve a abrirla.

**Para publicar una versión nueva:**
1. Escribe las novedades en `NOVEDADES.md`.
2. Haz commit en `escritorio-windows`.
3. Crea el tag y súbelo: `git tag escritorio-v1.2.0 && git push origin escritorio-v1.2.0`.
4. El workflow *App de escritorio (Windows)* compila el instalador y crea la Release. Desde ese momento, las apps instaladas la ofrecen.
