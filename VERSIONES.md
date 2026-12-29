# Versiones de las apps GEOMAV

Cada app muestra su versión en el botón ⓘ («Acerca de»). **Regla:** cada vez que cambie un archivo de una app, subir su versión y su caché juntas.
`node scripts/validar.js` (y GitHub Actions en cada commit) comprueba que coincidan.

| App | Dónde se define | Versión | Caché (service worker) |
|---|---|---|---|
| Topo de Bolsillo | `topocalc/_comun/rutas.js` → `TOPO_VERSION` (novedades en `topocalc/_comun/novedades-topo.js`) | 1.23.0 · v78 | `topocalc/service-worker.js` → `topocalc-v78` |
| La Cocina de Emi (cliente y panel) | `data-version` en `comida/index.html` y `comida/dueno.html` | 1.0.0 · v4 | `comida/sw.js` → `comida-v4` |
| Familia | `data-version` en `familia/index.html` | 1.0.0 · v16 | `familia/sw.js` → `familia-v16` |
| Bitácora de viaje | `data-version` en `viaje/index.html` | 1.1.1 · v3 | `viaje/sw.js` → `viaje-v3` |
| Pórticos de Vigilancia | `data-version` en `topocalc/Porticos/index.html` (novedades en `topocalc/Porticos/novedades.js`) | 1.1.0 · v47 | `topocalc/Porticos/sw.js` → `porticos-v47` |
| Pizarra Last Planner (y copia `lastplanner-obra2`) | `data-version` en `topocalc/lastplanner/index.html` y `topocalc/lastplanner-obra2/index.html` (novedades en `novedades.js` de cada carpeta) | 1.1.0 | (caché de Topo de Bolsillo) |
| Compras del súper | `data-version` en `compras/index.html` | 1.0.0 | — |
| Visor 360° | `data-version` en `360/index.html` | 1.0.0 | — |
| Generador de Firma de Correo | `data-version` en `firma/index.html` | 1.0.1 | — |

## Criterio de numeración
- **Primer número (1.x):** cambio grande o herramienta nueva. **Segundo (x.1):** mejora de una herramienta. **Tercero (x.x.1):** corrección.
- **vNN:** sube en *cada* publicación; es lo que permite saber si el teléfono cargó la última versión.

## Historial de Topo de Bolsillo
- **1.23.0 · v78** — Terreno: botón Copiar coordenadas.
- **1.22.0 · v77** — Terreno: grados decimales y GMS bajo las coordenadas UTM.
- **1.21.2 · v76** — Botón «Acerca de» dentro de Terreno.
- **1.21.1 · v75** — Terreno con la paleta de colores de Topo de Bolsillo.
- **1.21.0 · v74** — Terreno fase 5: ficha PDF del predio (plano, coordenadas y QR) y vista de cámara AR.
- **1.20.0 · v73** — Terreno fase 4: receptor GNSS/RTK por NMEA (USB, Bluetooth y BLE), altura de jalón y captura promediando épocas.
- **1.19.0 · v72** — Terreno fase 3: replanteo guiado (flecha, voz, registro y CSV), aviso de límite, elevación y pendiente (cotas propias o DEM abierto).
- **1.18.0 · v71** — Terreno fase 2: Medir (tramos y fachada), COGO (inversa, radiación, intersecciones, cierre, subdivisión), cartera con estados y precio, ficha con fotos.
- **1.17.0 · v70** — «Terreno» (`topocalc/terreno/`), fase 1: mapa con CRS SIRGAS-Chile/WGS84, importador DXF/KML/KMZ/GeoJSON/CSV, proyectos en IndexedDB, capas y respaldo .zip.
- **1.16.0 · v69** — Conversor de Coordenadas: botón «Compartir coordenadas» (`navigator.share`; si no existe, copia el texto) con los tres formatos y enlace a Google Maps. Botón «Pegar» por formato: `leerCoordenada` detecta decimal, GMS, UTM o enlace largo de Maps; también actúa al pegar a mano en un campo.
- **1.15.0 · v68** — Conversor de Coordenadas: botón «Copiar» por formato con el par completo (`data-copiar` en `utm/tool.js`); decimal y GMS se pegan directo en Google Maps.
- **1.14.1 · v67** — Área táctil de 44 px en botones y campos con pantalla táctil (`pointer:coarse` en `estilo.css`), íconos de línea en los botones compartidos y contraste del botón activo en modo oscuro (Efectos de foto, Efectos de video, Fotos a video).
- **1.14.0 · v66** — Efectos de foto: efecto «Acercar fondo» (`acercar.js`): recorte con un toque (MediaPipe, desde jsdelivr y storage.googleapis.com), cámara en vivo (`vivo.js`), relleno del hueco con PatchMatch y ampliación del fondo con geometría de Dolly Zoom.
- **1.13.0 · v65** — Herramienta nueva «Videosaludo de Santa».
- **1.12.0 · v64** — Corrección de Transformación de Datum (faltaba la excentricidad de los elipsoides), tasa de retención según el año, desbordes en Alinear Fotos y Mapa Interactivo, números con coma o punto, pruebas de cálculo (`scripts/probar-calculos.js`) y ficha de pedido en el generador.
- **1.11.1 · v62** — Perfil de Calle: el botón de alturas suma ×3 y ×4.
- **1.11.0 · v61** — Perfil de Calle: medidas sueltas con nombre (`sueltas.js`), que se asignan después a un tramo o se exportan. El dibujo y el DXF muestran cada tramo con su espesor (`e` en `PC_TIPOS`, editable) sobre el terreno, y la solera tipo A. Tramos nuevos: zarpa y badén. Tramos y paneles en botones por fila (`.pleg-grupo` en `estilo.css`, reutilizable), medidor en la barra superior y alturas con un botón.
- **1.10.0 · v60** — Herramienta nueva «Croquis en Planta»: figura cerrada a partir de lados y diagonales por mínimos cuadrados (`calculo.js`), con superficie ±, control y DXF. El láser Bosch pasa a `_comun/modulo-laser.js`, con la tarjeta reutilizable `LaserPanel`. Perfil de Calle: los tramos se reordenan manteniéndolos presionados.
- **1.9.0 · v59** — Perfil de Calle: medidas sobre la foto (`foto.js`): flechas con valor del láser o digitado, nombre opcional, lupa al ajustar, foto descargable; salen en el PDF y el Excel.
- **1.8.0 · v58** — Paneles plegables reutilizables (`details.pleg` en `estilo.css`; `ayuda.js` recuerda si quedaron abiertos y el recorrido los abre mientras muestra el paso), estrenados en Perfil de Calle. Recorrido guiado de Perfil de Calle corregido: una herramienta puede declarar sus pasos en `RECORRIDO`.
- **1.7.0 · v57** — «Perfil de Calle» visible en el grupo Herramientas; conexión comprobada con un Bosch GLM 100-25 C real.
- **1.6.0 · v56** — Herramienta nueva «Perfil de Calle», publicada oculta para prueba: perfil transversal en terreno con medidor láser Bosch por Web Bluetooth (`laser.js`) o medidas digitadas; dibujo, control de cierre, PDF, Excel y DXF (`calculo.js`).
El historial completo, el que ve el usuario en el ⓘ, está en `topocalc/_comun/novedades-topo.js` (Pórticos: `topocalc/Porticos/novedades.js`; Last Planner: `novedades.js` de su carpeta). **Regla:** en cada subida, agregar arriba la novedad; `scripts/validar.js` lo comprueba.
- **1.5.0 · v55** — Mejoras con mínimos cuadrados y precisión: Nivelación Diferencial (chequeo ΣBS−ΣFS, cierre contra BM, tolerancia m√K y cotas compensadas), Poligonal Cerrada (método MMC con σ y elipses, semáforo de precisión), Nivelación Trigonométrica (σ del desnivel), Chequeo de Estación Total (calibración del distanciómetro por MMC), Cuadriláteros (residuos y S₀; ajuste MMC de los 6 lados) y Radiación (σ de cada punto). Núcleo MMC compartido en `topocalc/_comun/mmc.js`.
- **1.4.0 · v54** — Nuevo grupo **Ajuste y Calidad** con 9 herramientas: Estadística de Mediciones, Tolerancias de Cierre, Media Ponderada, Propagación de Errores, Error Esperado de Ángulo y Distancia, Ajuste de Red de Nivelación (MMC), Poligonal por Mínimos Cuadrados, Helmert 2D por MMC y Cierres de Circuito GNSS.
- **1.3.0 · v53** — Novedades por versión en el ⓘ de todas las apps de topocalc.
- **1.2.1 · v52** — Visor de Video: subtítulos configurables.
- **1.2.0 · v51** — Registro de errores en el equipo (botón ⚠ si algo falla) y generador de herramientas nuevas (`scripts/nueva-herramienta.js`).
- **1.1.1 · v50** — Se agrega el `meta.js` que faltaba en Replanteo de un Punto; validación automática (`scripts/validar.js` + GitHub Actions).
- **1.1.0 · v49** — La versión aparece en ⓘ en todas las apps.
- **1.1.0 · v46–v48** — Efectos de foto (rack focus, bokeh, niebla, wiggle, zoom 3D, cielo; botón de IA de profundidad); Dolly Zoom (metrónomo, nivel, encuadre fantasma); nuevas herramientas Efectos de video y Fotos a video.
- **1.0.0 · v45** — Efectos de foto y Dolly Zoom en cámara registrados en el menú.

## Pruebas de cálculo
`node scripts/probar-calculos.js` compara las calculadoras con resultados conocidos (también corre en GitHub Actions). El esperado siempre viene de fuera de la app.

## Cómo crear una herramienta nueva (sin olvidar nada)
```
node scripts/nueva-herramienta.js miHerramienta "Mi herramienta" "Qué hace en una línea" herramientas
```
Crea la carpeta (`index.html`, `meta.js`, `tool.js`) y la registra sola en `MIGRADAS`, `catalogo.js` (grupo y ficha) y `precache.js`; sube la versión de la app y la caché y anota el historial.
Después: editar `topocalc/herramientas/miHerramienta/tool.js` y correr `node scripts/validar.js`.
Grupos disponibles: proyecto, conversiones, geodesia, correcciones, levantamiento, ajuste, superficies, altimetria, vias, obras, foto, chequeos, gestion, herramientas.

## Registro de errores
`topocalc/_comun/errores.js` guarda en el teléfono (no envía nada a internet) los últimos 30 errores de JavaScript. Si hay alguno, aparece un botón rojo **⚠ N errores** abajo a la izquierda: al tocarlo se ven y se pueden **copiar** (para pegarlos en el chat) o borrar.
