/* Plantillas de skin con motor (.skin.json) — Editor 360 GEOMAV
 * Versiones en datos de los 4 skins históricos del visor (Menú lateral Portfolio, Miniaturas inferior,
 * Revista y Empresa). Reemplazan la interfaz nativa (interfazVisor: "ocultar") y usan los comandos del visor.
 * Las copias .skin.json en editor-360/skins/ se generan con: node editor-360/tests/skin-engine/exportar_plantillas.js */
(function (root) {
  'use strict';
  var TEMA_OSCURO = { colorPrimario: '#0a9bd8', fondo: '#111418', texto: '#ffffff', fuente: 'Inter', radio: 10, desenfoque: 12 };
  var PANEL = 'rgba(12,16,22,.82)';
  var CONTACTO = {
    whatsapp: { tipo: 'texto', valor: '' },
    correo: { tipo: 'texto', valor: '' }
  };
  /* botón de barra lateral con ícono + texto que llama a un comando del visor */
  function navBtn(id, texto, icono, comando) {
    return { id: id, tipo: 'boton', texto: texto, icono: icono, layout: { desktop: { ancho: '100%', alto: 38 } },
      estilo: { radio: 8, tamano: 14, alineacion: 'left', color: '#ffffff' }, estados: { hover: { fondo: 'rgba(255,255,255,.1)' } },
      eventos: { alClic: [{ accion: 'comandoVisor', comando: comando }] } };
  }
  function iconBtn(id, icono, eventos, extra) {
    var n = { id: id, tipo: 'icono', icono: icono, nombre: id, layout: { desktop: { ancho: 40, alto: 40 } },
      estilo: { color: '#ffffff', fondo: 'rgba(12,16,22,.7)', radio: 999, desenfoque: 8 }, estados: { hover: { fondo: 'var(--primario)' } },
      eventos: { alClic: eventos } };
    if (extra) Object.keys(extra).forEach(function (k) { n[k] = extra[k]; });
    return n;
  }
  function contactos(dir) {
    return [
      iconBtn('wa', 'telefono', [{ accion: 'abrirWhatsApp', numero: '{{whatsapp}}', mensaje: 'Hola, vi el recorrido {{tour.nombre}}' }], { visible: "{{whatsapp != ''}}" }),
      iconBtn('mail', 'correo', [{ accion: 'abrirCorreo', direccion: '{{correo}}', asunto: 'Consulta: {{tour.nombre}}' }], { visible: "{{correo != ''}}" })
    ].map(function (n) { if (dir === 'fila') n.layout.desktop = { ancho: 36, alto: 36 }; return n; });
  }

  var portfolio = {
    skin: { id: 'portfolio-lateral', version: 1, name: 'Menú lateral (Portfolio)' },
    tema: TEMA_OSCURO,
    interfazVisor: 'ocultar',
    variables: { menuAbierto: { tipo: 'booleano', valor: true }, whatsapp: CONTACTO.whatsapp, correo: CONTACTO.correo },
    arbol: [
      { id: 'lateral', tipo: 'contenedor', nombre: 'Panel lateral', visible: '{{menuAbierto}}', etiquetas: ['menu'],
        layout: { desktop: { ancla: 'izq-arriba', x: 0, y: 0, ancho: 290, alto: '100%', modo: 'columna', espacio: 10, relleno: 18, alinear: 'estirar', scroll: true },
          mobile: { ancla: 'centro-abajo', ancho: '100%', alto: '62%' } },
        estilo: { fondo: PANEL, desenfoque: 14, radio: 0, mobile: { radio: 16 } },
        hijos: [
          { id: 'logo', tipo: 'imagen', origen: '{{tour.logo}}', visible: "{{tour.logo != ''}}", layout: { desktop: { ancho: 120, alto: 60 } }, estilo: { ajuste: 'contain' } },
          { id: 'titulo', tipo: 'texto', contenido: '{{tour.nombre}}', estilo: { tamano: 20, peso: 700 } },
          { id: 'subtitulo', tipo: 'texto', contenido: '{{tour.subtitulo}}', estilo: { tamano: 13, opacidad: 0.75 } },
          { id: 'nav', tipo: 'contenedor', layout: { desktop: { ancho: '100%', modo: 'columna', espacio: 2, alinear: 'estirar' } }, hijos: [
            navBtn('bInfo', 'Información', 'info', 'info'),
            navBtn('bPlano', 'Plano', 'pin', 'plano'),
            navBtn('bCompartir', 'Compartir', 'flecha-der', 'compartir')
          ] },
          { id: 'tEscenas', tipo: 'texto', contenido: 'ESCENAS', estilo: { tamano: 11, peso: 700, opacidad: 0.6 } },
          { id: 'escenas', tipo: 'menu', origen: 'escenas', nombre: 'Lista de escenas', mostrarMiniatura: true,
            layout: { desktop: { ancho: '100%', alto: 'auto', modo: 'columna', espacio: 4, scroll: true, alinear: 'estirar' } },
            item: { alto: 44, radio: 8, tamano: 13 }, itemHover: { fondo: 'rgba(255,255,255,.08)' }, itemActivo: { fondo: 'var(--primario)' } },
          { id: 'contacto', tipo: 'contenedor', layout: { desktop: { modo: 'fila', espacio: 8 } }, hijos: contactos('fila') }
        ] },
      { id: 'abrirMenu', tipo: 'icono', icono: 'menu', nombre: 'Abrir menú', visible: '{{!menuAbierto}}',
        layout: { desktop: { ancla: 'izq-arriba', x: 12, y: 12, ancho: 42, alto: 42 }, mobile: { ancla: 'izq-abajo', y: 16 } },
        estilo: { color: '#ffffff', fondo: PANEL, radio: 10, desenfoque: 10 },
        eventos: { alClic: [{ accion: 'fijarVariable', variable: 'menuAbierto', valor: true }] } },
      { id: 'cerrarMenu', tipo: 'icono', icono: 'flecha-izq', nombre: 'Cerrar menú', visible: '{{menuAbierto}}',
        layout: { desktop: { ancla: 'izq-arriba', x: 296, y: 12, ancho: 32, alto: 32 }, mobile: { ancla: 'der-abajo', x: 12, y: '58%' } },
        estilo: { color: '#ffffff', fondo: PANEL, radio: 8 },
        eventos: { alClic: [{ accion: 'fijarVariable', variable: 'menuAbierto', valor: false }] } }
    ],
    /* en el celular el menú parte cerrado */
    eventos: { alCargarTour: [{ accion: 'si', condicion: "{{dispositivo == 'movil'}}", entonces: [{ accion: 'fijarVariable', variable: 'menuAbierto', valor: false }] }] }
  };

  var miniaturas = {
    skin: { id: 'miniaturas-inferior', version: 1, name: 'Miniaturas inferior' },
    tema: TEMA_OSCURO,
    interfazVisor: 'ocultar',
    variables: { tiraAbierta: { tipo: 'booleano', valor: true } },
    arbol: [
      { id: 'cabecera', tipo: 'contenedor', nombre: 'Barra superior',
        layout: { desktop: { ancla: 'izq-arriba', ancho: '100%', alto: 52, modo: 'fila', espacio: 10, relleno: 10, alinear: 'centro' } },
        estilo: { fondo: 'rgba(12,16,22,.6)', desenfoque: 10 },
        hijos: [
          { id: 'bTira', tipo: 'icono', icono: 'menu', nombre: 'Mostrar miniaturas', layout: { desktop: { ancho: 32, alto: 32 } }, estilo: { color: '#ffffff' },
            eventos: { alClic: [{ accion: 'alternarVariable', variable: 'tiraAbierta' }] } },
          { id: 'titulo', tipo: 'texto', contenido: '{{tour.nombre}} · {{escena.titulo}}', estilo: { tamano: 16, peso: 600, mobile: { tamano: 13 } } },
          { id: 'bInfo', tipo: 'icono', icono: 'info', nombre: 'Información', layout: { desktop: { ancho: 30, alto: 30 } }, estilo: { color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'info' }] } },
          { id: 'bFull', tipo: 'icono', icono: 'pantalla-completa', nombre: 'Pantalla completa', layout: { desktop: { ancho: 30, alto: 30 } }, estilo: { color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'pantallaCompleta' }] } }
        ] },
      { id: 'tira', tipo: 'miniaturas', origen: 'escenas', nombre: 'Tira de miniaturas', visible: '{{tiraAbierta}}',
        layout: { desktop: { ancla: 'centro-abajo', y: 0, ancho: '100%', alto: 104, modo: 'fila', espacio: 8, relleno: 8, scroll: true } },
        estilo: { fondo: 'rgba(12,16,22,.7)', desenfoque: 10 },
        item: { ancho: 120, alto: 84, radio: 6, tamano: 11, fondo: 'rgba(0,0,0,.35)', borde: '2px solid transparent' },
        itemActivo: { borde: '2px solid var(--primario)' }, itemHover: { opacidad: 0.85 } }
    ]
  };

  var revista = {
    skin: { id: 'revista', version: 1, name: 'Revista (Magazine)' },
    tema: { colorPrimario: '#e0a100', fondo: '#14110c', texto: '#ffffff', fuente: 'Georgia', radio: 6, desenfoque: 10 },
    interfazVisor: 'ocultar',
    arbol: [
      { id: 'portada', tipo: 'contenedor', nombre: 'Título',
        layout: { desktop: { ancla: 'izq-arriba', x: 24, y: 20, modo: 'fila', espacio: 14, alinear: 'centro' }, mobile: { x: 12, y: 12 } },
        hijos: [
          { id: 'logo', tipo: 'imagen', origen: '{{tour.logo}}', visible: "{{tour.logo != ''}}", layout: { desktop: { ancho: 70, alto: 70 }, mobile: { ancho: 44, alto: 44 } }, estilo: { ajuste: 'contain' } },
          { id: 'textos', tipo: 'contenedor', layout: { desktop: { modo: 'columna', espacio: 2 } }, hijos: [
            { id: 'titulo', tipo: 'texto', contenido: '{{tour.nombre}}', estilo: { tamano: 34, peso: 700, mobile: { tamano: 20 } } },
            { id: 'sub', tipo: 'texto', contenido: '{{escena.titulo}}', estilo: { tamano: 15, color: 'var(--primario)', mobile: { tamano: 12 } } }
          ] }
        ] },
      { id: 'barra', tipo: 'contenedor', nombre: 'Barra inferior',
        layout: { desktop: { ancla: 'centro-abajo', ancho: '100%', alto: 78, modo: 'fila', espacio: 26, relleno: 10, alinear: 'centro', distribuir: 'centro', envolver: true }, mobile: { alto: 'auto', relleno: 8, espacio: 4, distribuir: 'alrededor' } },
        estilo: { fondo: 'rgba(20,17,12,.78)', desenfoque: 10 },
        hijos: [
          { id: 'bEscenas', tipo: 'boton', texto: 'Escenas', icono: 'menu', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'abrirVentana', componente: 'grilla' }] } },
          { id: 'bInfo', tipo: 'boton', texto: 'Info', icono: 'info', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'info' }] } },
          { id: 'bPlano', tipo: 'boton', texto: 'Plano', icono: 'pin', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'plano' }] } },
          { id: 'bAnt', tipo: 'boton', texto: 'Anterior', icono: 'flecha-izq', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'anterior' }] } },
          { id: 'bSig', tipo: 'boton', texto: 'Siguiente', icono: 'flecha-der', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'siguiente' }] } },
          { id: 'bFull', tipo: 'boton', texto: 'Pantalla', icono: 'pantalla-completa', estilo: { tamano: 13, color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'pantallaCompleta' }] } }
        ] },
      { id: 'grilla', tipo: 'ventana', titulo: 'Escenas', layout: { desktop: { ancho: '80%', alto: '76%' }, mobile: { ancho: '94%', alto: '80%' } },
        hijos: [
          { id: 'grillaEscenas', tipo: 'miniaturas', origen: 'escenas', layout: { desktop: { ancho: '100%', modo: 'grilla', columnas: 4, espacio: 10 }, mobile: { columnas: 2 } },
            item: { alto: 130, radio: 6, tamano: 12 }, itemActivo: { borde: '2px solid var(--primario)' },
            eventos: { alElegir: [{ accion: 'cerrarVentana', componente: 'grilla' }] } }
        ] }
    ]
  };

  var empresa = {
    skin: { id: 'empresa', version: 1, name: 'Empresa (Enterprise)' },
    tema: { colorPrimario: '#1fa2ff', fondo: '#0f1a26', texto: '#ffffff', fuente: 'Inter', radio: 8, desenfoque: 0 },
    interfazVisor: 'ocultar',
    variables: { whatsapp: CONTACTO.whatsapp, correo: CONTACTO.correo },
    arbol: [
      { id: 'barra', tipo: 'contenedor', nombre: 'Barra superior',
        layout: { desktop: { ancla: 'izq-arriba', ancho: '100%', alto: 56, modo: 'fila', espacio: 14, relleno: 12, alinear: 'centro' } },
        estilo: { fondo: '#0f1a26', sombra: '0px 3px 0px var(--primario)' },
        hijos: [
          { id: 'nombre', tipo: 'texto', contenido: '{{tour.nombre}}', estilo: { tamano: 16, peso: 800, mobile: { tamano: 13 } } },
          { id: 'bEscena', tipo: 'boton', texto: '{{escena.titulo}} ▾', layout: { desktop: { alto: 34 } },
            estilo: { fondo: 'rgba(255,255,255,.08)', borde: '1px solid rgba(255,255,255,.2)', radio: 6, tamano: 13, color: '#ffffff' },
            eventos: { alClic: [{ accion: 'alternar', componente: 'desplegable' }] } },
          { id: 'bInfo', tipo: 'icono', icono: 'info', layout: { desktop: { ancho: 28, alto: 28 } }, estilo: { color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'info' }] } },
          { id: 'bFull', tipo: 'icono', icono: 'pantalla-completa', layout: { desktop: { ancho: 28, alto: 28 } }, estilo: { color: '#ffffff' }, eventos: { alClic: [{ accion: 'comandoVisor', comando: 'pantallaCompleta' }] } }
        ] },
      { id: 'desplegable', tipo: 'menu', origen: 'escenas', nombre: 'Lista desplegable', visible: false,
        layout: { desktop: { ancla: 'izq-arriba', x: 12, y: 60, ancho: 300, alto: 'auto', modo: 'columna', espacio: 2, relleno: 6, scroll: true, alinear: 'estirar' }, mobile: { ancho: '92%' } },
        estilo: { fondo: '#0f1a26', radio: 8, sombra: '0px 8px 24px rgba(0,0,0,.5)' },
        item: { alto: 36, radio: 6, tamano: 13 }, itemHover: { fondo: 'rgba(255,255,255,.08)' }, itemActivo: { fondo: 'var(--primario)' },
        eventos: { alElegir: [{ accion: 'ocultar', componente: 'desplegable' }] } },
      { id: 'redes', tipo: 'contenedor', nombre: 'Contacto',
        layout: { desktop: { ancla: 'der-centro', x: 14, modo: 'columna', espacio: 10 }, mobile: { ancla: 'der-abajo', y: 16 } },
        hijos: contactos('columna') }
    ]
  };

  var LISTA = [
    { id: 'portfolio', nombre: 'Menú lateral (Portfolio)', skin: portfolio },
    { id: 'miniaturas', nombre: 'Miniaturas inferior', skin: miniaturas },
    { id: 'revista', nombre: 'Revista (Magazine)', skin: revista },
    { id: 'empresa', nombre: 'Empresa (Enterprise)', skin: empresa }
  ];
  /* ---- bloques: piezas que se SUMAN al skin actual (biblioteca, como los bloques de 3DVista) ---- */
  var bienvenida = {
    variables: { version: { tipo: 'texto', valor: 'V. 0.01' } },
    arbol: [
      { id: 'bienvenida', tipo: 'ventana', nombre: 'Bienvenida', titulo: '{{tour.nombre}}', abierta: true, etiquetas: ['bienvenida'],
        layout: { desktop: { ancho: 460, modo: 'columna', espacio: 10 }, mobile: { ancho: '92%' } },
        estilo: { fondo: 'rgba(12,16,22,.92)', radio: 14, desenfoque: 12 },
        hijos: [
          { id: 'bvSub', tipo: 'texto', contenido: '{{tour.subtitulo}}', visible: "{{tour.subtitulo != ''}}", estilo: { tamano: 14, color: 'var(--primario)', peso: 600 } },
          { id: 'bvDesc', tipo: 'texto', contenido: '{{tour.descripcion}}', visible: "{{tour.descripcion != ''}}", estilo: { tamano: 14, opacidad: 0.85 } },
          { id: 'bvVersion', tipo: 'boton', nombre: 'Versión (abre novedades)', texto: '{{version}} · novedades ▾', layout: { desktop: { ancho: 190, alto: 30 } },
            estilo: { tamano: 12, color: '#ffffff', fondo: 'rgba(255,255,255,.08)', radio: 999, borde: '1px solid rgba(255,255,255,.2)' },
            eventos: { alClic: [{ accion: 'alternar', componente: 'bvNovedades' }] } },
          { id: 'bvNovedades', tipo: 'contenedor', nombre: 'Novedades por versión', visible: false,
            layout: { desktop: { ancho: '100%', alto: 170, modo: 'columna', relleno: 10, scroll: true } },
            estilo: { fondo: 'rgba(255,255,255,.06)', radio: 8 },
            hijos: [{ id: 'bvNovTexto', tipo: 'texto', nombre: 'Novedades (la versión nueva va arriba)',
              contenido: 'V. 0.01 · ' + new Date().toISOString().slice(0, 10).split('-').reverse().join('-') + '\n• Primera versión publicada del recorrido.', estilo: { tamano: 13 } }] },
          { id: 'bvComenzar', tipo: 'boton', texto: 'Comenzar recorrido', layout: { desktop: { ancho: '100%', alto: 42 } },
            estilo: { fondo: 'var(--primario)', color: '#ffffff', radio: 10, peso: 700, alineacion: 'center' },
            eventos: { alClic: [{ accion: 'cerrarVentana', componente: 'bienvenida' }] } }
        ] },
      { id: 'bvAbrir', tipo: 'boton', nombre: 'Botón Bienvenida', texto: '{{version}}', icono: 'info',
        layout: { desktop: { ancla: 'der-abajo', x: 14, y: 14, ancho: 96, alto: 32 } },
        estilo: { tamano: 12, color: '#ffffff', fondo: 'rgba(12,16,22,.7)', radio: 999, desenfoque: 8 },
        eventos: { alClic: [{ accion: 'abrirVentana', componente: 'bienvenida' }] } }
    ]
  };
  var BLOQUES = [{ id: 'bienvenida', nombre: 'Bienvenida con versión y novedades', bloque: bienvenida }];

  root.SkinPlantillas = LISTA;
  root.SkinBloques = BLOQUES;
  if (typeof module === 'object' && module.exports) { module.exports = LISTA; module.exports.bloques = BLOQUES; }
})(typeof window !== 'undefined' ? window : this);
