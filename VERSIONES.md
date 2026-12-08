# Versiones de las apps GEOMAV

Cada app muestra su versión en el botón ⓘ («Acerca de»). **Regla:** cada vez que cambie un archivo de una app, subir su versión y su caché juntas.
`node scripts/validar.js` (y GitHub Actions en cada commit) comprueba que coincidan.

| App | Dónde se define | Versión | Caché (service worker) |
|---|---|---|---|
| Topo de Bolsillo (incluye Pórticos y Last Planner) | `topocalc/_comun/rutas.js` → `TOPO_VERSION` | 1.1.1 · v50 | `topocalc/service-worker.js` → `topocalc-v50` |
| La Cocina de Emi (cliente y panel) | `data-version` en `comida/index.html` y `comida/dueno.html` | 1.0.0 · v4 | `comida/sw.js` → `comida-v4` |
| Familia | `data-version` en `familia/index.html` | 1.0.0 · v16 | `familia/sw.js` → `familia-v16` |
| Compras del súper | `data-version` en `compras/index.html` | 1.0.0 | — |
| Visor 360° | `data-version` en `360/index.html` | 1.0.0 | — |
| Generador de Firma de Correo | `data-version` en `firma/index.html` | 1.0.0 | — |

## Criterio de numeración
- **Primer número (1.x):** cambio grande o herramienta nueva. **Segundo (x.1):** mejora de una herramienta. **Tercero (x.x.1):** corrección.
- **vNN:** sube en *cada* publicación; es lo que permite saber si el teléfono cargó la última versión.

## Historial de Topo de Bolsillo
- **1.1.1 · v50** — Se agrega el `meta.js` que faltaba en Replanteo de un Punto; validación automática (`scripts/validar.js` + GitHub Actions).
- **1.1.0 · v49** — La versión aparece en ⓘ en todas las apps.
- **1.1.0 · v46–v48** — Efectos de foto (rack focus, bokeh, niebla, wiggle, zoom 3D, cielo; botón de IA de profundidad); Dolly Zoom (metrónomo, nivel, encuadre fantasma); nuevas herramientas Efectos de video y Fotos a video.
- **1.0.0 · v45** — Efectos de foto y Dolly Zoom en cámara registrados en el menú.
