/* Pórticos · Novedades por versión (se ven en el ⓘ «Acerca de»).
   Regla: en cada subida, agregar ARRIBA una entrada con la misma vNN del service worker (sw.js). */
window.GM_NOVEDADES = [
  { v: 'v47', f: '2026-12-23', t: ['Ficha técnica: planos PDF actualizados a la última versión en los 61 pórticos, todos con Layout 1 y Layout 2.'] },
  { v: 'v46', f: '2026-12-18', t: ['Informe (Resumen ejecutivo), hoja 2: nueva plantilla con el título de cada partida arriba y su color debajo, columnas alineadas.', 'Se agregan las columnas Grouting, Empalmes y Rep. vereda (estas dos desde los comentarios con esa observación).'] },
  { v: 'v45', f: '2026-12-17', t: ['Ruta en vehículo: ya se puede calcular estando en movimiento (antes daba error). Con «Salir desde mi ubicación», la ruta parte del punto donde estabas al calcular; toca Recalcular para actualizarla.', 'Con el GPS activo, al calcular la ruta la app pregunta si quieres salir desde tu ubicación.'] },
  { v: 'v44', f: '2026-12-17', t: ['Al abrir la ficha de un pórtico, el punto queda centrado en el espacio libre del mapa (a la izquierda de la ficha en computador, arriba de ella en el teléfono).'] },
  { v: 'v43', f: '2026-12-16', t: ['Listado y mapa de Pórticos con el formato del mapa de Google: en el teléfono, cuadro vertical (5:7) casi a todo el ancho y bordes redondeados.', 'En computador: listado y mapa lado a lado con la misma altura.', 'Botones sobre el mapa como en Google: ampliar a pantalla completa, «Abrir en Maps» y Mi ubicación.'] },
  { v: 'v42', f: '2026-12-16', t: ['Recorrido guiado renovado: recorre las 5 secciones (incluye mapa con nombres, recorrido virtual e indicadores), con barra de progreso.', 'En computador: botón «Recorrido guiado» en la barra superior, junto a Instalar.'] },
  { v: 'v41', f: '2026-12-15', t: ['Novedades por versión en el ⓘ (esta lista).'] },
  { v: 'v40', f: '2026-12-15', t: ['Mapa: los nombres de los pórticos aparecen desde zoom 12 y se acomodan solos (derecha, izquierda, arriba o abajo) para no encimarse.'] },
  { v: 'v39', f: '2026-12-15', t: ['Mapa: nombres con fondo blanco y borde; el pórtico seleccionado en rojo.'] },
  { v: 'v38', f: '2026-12-15', t: ['Mapa: nombre de cada pórtico (ej. P13) junto a su punto al acercarse.'] },
  { v: 'v37', f: '2026-12-08', t: ['Versión visible en el ⓘ.', 'Registro de errores en el equipo (botón ⚠ si algo falla).'] },
  { v: 'v36', f: '2026-12-07', t: ['Estadísticas de uso (Google Analytics).'] },
  { v: 'v35', f: '2026-11-30', t: ['Mapa: el recuadro del pórtico se adapta al zoom.'] },
  { v: 'v32–v34', f: '2026-11-30', t: ['Escritorio: ventana del pórtico, Semanal e Intermedio más compactos.', 'Clima e historial lado a lado.', 'Indicadores ordenados para escritorio.'] },
  { v: 'v29–v31', f: '2026-11-28', t: ['Diálogos propios (sin ventanas del navegador).', 'Ruta compacta y leyendas cortas en el mapa.'] },
  { v: 'v26–v28', f: '2026-11-28', t: ['Funciona sin señal (capas y datos guardados en el teléfono).', 'Visor 3D con leyenda plegable.', '«Registrar partida» fijo; Clima e Historial a la derecha.'] },
  { v: 'v21–v25', f: '2026-11-28', t: ['Organigrama del equipo de la obra.', 'Indicadores en una fila de botones con paneles desplegables.', 'Ventana del pórtico compacta en el teléfono (pestañas e iconos).'] },
  { v: 'v15–v20', f: '2026-11-27', t: ['Ficha técnica lateral, con planos y coordenadas LIC/PROP/UTM.', 'Versión móvil compacta: iconos en el listado, menú ⋮ y controles en una fila.'] },
  { v: 'v12–v14', f: '2026-11-26', t: ['Fotos de partida con la cámara del teléfono.', 'Anotaciones sobre la foto: cotas, texto y trazos, con color, grosor y edición posterior.'] },
  { v: 'v2–v11', f: '2026-11-23', t: ['Visor 3D de pórticos Tipo T y L con el estado de ejecución de cada pieza.', 'Capas, corte, cotas, notas y soporte del gabinete según plano.'] },
  { v: 'v1', f: '2026-11-06', t: ['App instalable en el teléfono.', 'Conteo único de estado: la app y el informe usan la misma definición.'] }
];
