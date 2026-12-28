// ─────────────────────────────────────────────
// DATOS COMPARTIDOS DEL PORTAFOLIO
// Este archivo es la ÚNICA fuente de datos de todos los proyectos del
// portafolio (Topografía, Drones/Mapeo, Recorridos 360°, Time-Lapse).
// Lo usan tanto la portada (index.html) como las páginas dedicadas de
// cada categoría (topografia.html, drones-mapeo.html, etc.), así que
// cualquier proyecto que agregues aquí aparece automáticamente en ambos
// lugares — no hace falta tocar nada más.
//
// PARA AGREGAR UN NUEVO PROYECTO: agrega un objeto más al arreglo de la
// categoría correspondiente, con:
//   id        (único dentro de esa categoría)
//   titulo    (nombre del proyecto)
//   ubicacion (ciudad/región o referencia)
//   url       (enlace embebible del mapa/PDF/tour/video, O ruta a un archivo .glb)
//   real      (true si ya es un proyecto real, false si es ejemplo/placeholder)
//   icono     (opcional, un SVG con class="ic"; si se omite usa el ícono de la categoría)
//   modelo3d  (opcional, true si "url" es un archivo .glb de fotogrametría —
//              en ese caso se muestra en el visor 3D interactivo en vez del
//              iframe normal. Ejemplo de url: 'assets/models/mi-proyecto.glb')
//   vertical  (opcional, true si el archivo/contenido es vertical (9:16) en
//              vez de horizontal. Solo afecta la vista en CELULAR — en
//              escritorio el visor siempre se mantiene en 16:9)
// ─────────────────────────────────────────────

const proyectosPortafolio = {
  topografia: [
    {
      id: 'plano-real-1',
      titulo: 'Plano Topográfico',
      ubicacion: 'Documento PDF',
      // Enlace de Google Drive convertido a formato "preview" para poder
      // embeberlo (incluye zoom nativo del visor de Google).
      url: 'https://drive.google.com/file/d/1nS63Jp2wjZUknOJXReWGOUaiTkc49moz/preview',
      real: true,
      vertical: true
    },
    {
      id: 'plano-real-2',
      titulo: 'Plano de Subdivisión',
      ubicacion: 'Documento PDF',
      url: 'https://drive.google.com/file/d/1stbt6yNY7TZmAFCiekQeuoQi3d0lbVTq/preview',
      real: true
    }
  ],
  drones: [
    {
      id: 'lote-coipue-barrancas',
      titulo: 'Lote Coipué',
      ubicacion: 'Barrancas',
      url: 'https://drive.google.com/uc?export=download&id=1YPpTtGdQD1CePvTrqfb2e5G4H3KzBwI2',
      real: true,
      modelo3d: true,
      vertical: true
    },
    {
      id: 'cesfam-lautaro-caro-rios',
      titulo: 'Cesfam Paillaco',
      ubicacion: 'Paillaco',
      url: 'https://drive.google.com/file/d/1d89oq7ygNcAdV29CrGD4zA0l2c0_kMEz/preview',
      real: true
    },
    {
      id: 'cesfam-rauco-drones',
      titulo: 'Cesfam Rauco',
      ubicacion: 'Rauco',
      url: 'https://drive.google.com/file/d/1wQrI2CczIqyBROf7AwM1-y9OaNwOK5VJ/preview',
      real: true
    },
    {
      id: 'cesfam-chillan-viejo-drones',
      titulo: 'Cesfam Chillán Viejo',
      ubicacion: 'Chillán Viejo',
      url: 'https://drive.google.com/file/d/1bWoZGXhCGtn76Ye0PgCgNhTLCaxR_gqW/preview',
      real: true
    },
    {
      id: 'cesfam-maule-norte',
      titulo: 'Cesfam Maule Norte',
      ubicacion: 'Maule Norte',
      url: 'https://drive.google.com/file/d/1ERYcGSG3-O-HL5g_yvaskoDbqdr5N0FN/preview',
      real: true
    },
    {
      id: 'cesfam-curanipe-drones',
      titulo: 'Cesfam Curanipe',
      ubicacion: 'Curanipe',
      url: 'https://drive.google.com/file/d/1NPuS2xaB60QBmSGf934GVEYMSYQVbj_-/preview',
      real: true
    },
    {
      id: 'cesfam-vichuquen-drones',
      titulo: 'Cesfam Vichuquén',
      ubicacion: 'Vichuquén',
      url: 'https://drive.google.com/file/d/1LM3KkpcDyt8clpyY1xhQUIQCAZwVRV9M/preview',
      real: true
    }
  ],
  tours: [
    {
      id: 'porticos-ohiggins',
      titulo: 'Pórticos',
      ubicacion: "Región de O'Higgins",
      url: 'https://porticos-region-ohhiggins.netlify.app/',
      real: true
    },
    {
      id: 'parcela-n6',
      titulo: 'Parcela N°6',
      ubicacion: 'Talca, Región del Maule',
      url: 'https://parcela-n-6.netlify.app/',
      real: true,
      vertical: true
    }
  ],
  // ⚠️ RECOMENDACIÓN: sube los videos a YouTube como "No listado" (no
  // aparecen en búsquedas ni en tu canal, pero sí se pueden ver por link
  // o embebidos aquí). Copia el ID del video (lo que va después de
  // "watch?v=" en la URL) y arma el enlace con este formato:
  // https://www.youtube.com/embed/TU_ID_DE_VIDEO
  timelapse: [
    {
      id: 'cesfam-chillan-viejo',
      titulo: 'Cesfam Chillán Viejo',
      ubicacion: 'Chillán Viejo',
      url: 'https://www.youtube.com/embed/6lobJwTEWnQ',
      real: true
    },
    {
      id: 'cesfam-curanipe',
      titulo: 'Cesfam Curanipe',
      ubicacion: 'Curanipe',
      url: 'https://www.youtube.com/embed/-BHIaDkDM04',
      real: true
    },
    {
      id: 'cesfam-rauco',
      titulo: 'Cesfam Rauco',
      ubicacion: 'Rauco',
      url: 'https://www.youtube.com/embed/hLjBnSkuS3M',
      real: true
    }
  ]
};

// Íconos por defecto según la pestaña, usados si el proyecto no define uno propio
// Íconos de línea (SVG) por categoría; heredan el color del texto.
const iconosPorTipo = {
  topografia: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/></svg>',
  drones: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 10.5h5v4h-5zM9.5 11 6 8M14.5 11 18 8M9.5 14 6 17M14.5 14l3.5 3"/><circle cx="5" cy="7" r="2.2"/><circle cx="19" cy="7" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/></svg>',
  tours: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><path d="M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/></svg>',
  timelapse: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>',
  imagenes360: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.3"/></svg>'
};

// ─────────────────────────────────────────────
// RECORRIDOS 360° POR OBRA (página /portafolio/, sección Recorridos 360°)
// Para agregar o actualizar una obra solo se edita este arreglo.
//   estado: 'publicado' | 'obra' (en preparación) | 'pronto' (próximamente)
//   mini: (opcional) miniatura, ruta desde la raíz del sitio sin "/" inicial.
//   url: enlace del tour publicado (Netlify). Vacío = aún sin publicar.
// ─────────────────────────────────────────────
const enVivo = [
  { id:'cesfam-paillaco', titulo:'CESFAM Paillaco', lugar:'Paillaco, Los Ríos', tipo:'Seguimiento de obra', estado:'publicado', version:'V. 0.36',
    detalle:'Comparador de fechas, videos de cada vuelo, time-lapse y recorrido guiado.', fecha:'Comparador + time-lapse', url:'https://cesfam-paillaco-2022.netlify.app/', color:'#2C6B7E', forma:'obra' },
  { id:'san-rafael', titulo:'San Rafael', lugar:'Vida Nueva II · San Rafael, Maule', tipo:'Seguimiento de obra', estado:'publicado', version:'V. 0.18',
    detalle:'Cámaras por calle, galería de videos y recorrido guiado.', fecha:'Cámaras + videos', url:'https://vida-nueva-ii.netlify.app/', color:'#3b5d8c', forma:'obra' },
  { id:'parcela-n6', titulo:'Parcela N°6', lugar:'Talca, Maule', tipo:'Loteo · venta de parcelas', estado:'publicado', version:'Publicado',
    detalle:'21 lotes con disponibilidad en colores: disponible, reservado y vendido.', fecha:'21 lotes', url:'https://parcela-n-6.netlify.app/', color:'#4f7a3a', forma:'lote' },
  { id:'vilches', titulo:'Levantamiento Vilches', lugar:'Vilches, Maule', tipo:'Levantamiento topográfico', estado:'obra', version:'V. 0.08',
    detalle:'Modelo 3D color y elevación con cortina comparadora, curvas de nivel y fotos 360°.', fecha:'Vuelo 08-12-2026', url:'', mini:'assets/img/vivo/vilches-mini.jpg' },
  { id:'cesfam-chillan', titulo:'CESFAM Chillán Viejo', lugar:'Chillán Viejo, Ñuble', tipo:'Seguimiento de obra', estado:'pronto', version:'Próximamente',
    detalle:'Tour 360° en preparación. Mientras tanto, mira el time-lapse de la obra.', fecha:'Time-lapse disponible', url:'', enlaceAlt:'?tipo=timelapse&p=cesfam-chillan-viejo#portafolio', color:'#55606e', forma:'obra' },
  { id:'cesfam-rauco', titulo:'CESFAM Rauco', lugar:'Rauco, Maule', tipo:'Seguimiento de obra', estado:'pronto', version:'Próximamente',
    detalle:'Tour 360° en preparación. Mientras tanto, mira el time-lapse de la obra.', fecha:'Time-lapse disponible', url:'', enlaceAlt:'?tipo=timelapse&p=cesfam-rauco#portafolio', color:'#55606e', forma:'obra' }
];
