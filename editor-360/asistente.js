/* Asistente del Editor 360 (GEOMAV): el usuario escribe qué quiere hacer y recibe el paso a paso,
   con el botón de cada paso resaltado en pantalla. Funciona sin conexión: busca en las recetas de abajo.
   Paso: {tab,sub} abre esa pestaña › subpestaña; sel = selector CSS o 'h5:Título' (un subtítulo del menú);
   esc:1 = solo existe cuando el tour tiene al menos una escena; menu:0 = cierra el menú en celular. */
(function(){
'use strict';

var R=[
{id:'crear',t:'Crear un tour desde cero',k:'nuevo empezar subir cargar fotos panoramas imagenes 360 insta360 insp equirectangular agregar escenas',p:[
 {tab:'pano',sub:'lista',sel:'#btnAdd',t:'Sube tus panoramas',d:'Pulsa «+ Añadir panoramas» y elige las fotos 360 (2:1 o .insp de Insta360). También puedes arrastrarlas a la página. Cada foto será una escena.'},
 {tab:'pano',sub:'lista',sel:'#list',t:'Revisa y ordena las escenas',d:'Cambia nombres, ordénalas con ▲▼ y borra las que sobren. La primera es la que se abre al entrar.'},
 {sel:'#tourName',menu:0,t:'Ponle nombre',d:'Escribe el nombre del tour. Es el título que verá el cliente.'},
 {sel:'[data-mode=link]',menu:0,t:'Conecta las escenas',d:'Con «+ Enlace» haz clic donde va la flecha y elige a qué escena lleva.'},
 {sel:'#btnPrev',menu:0,t:'Revisa el resultado',d:'«▶ Previsualizar» muestra el tour terminado en escritorio y celular, sin exportar.'}]},
{id:'abrirzip',t:'Abrir un tour exportado (ZIP)',k:'abrir retomar continuar editar zip exportado exportados anterior cargar tour guardado recuperar 3dvista netlify publicado',p:[
 {tab:'pano',sub:'lista',sel:'#btnImport',t:'Abre el ZIP',d:'Pulsa «Abrir tour (ZIP)» y elige el ZIP: del Editor 360, el publicado en Netlify o un tour exportado de 3DVista. Reemplaza el tour actual (te pide confirmar).'},
 {tab:'tours',sub:'lista',sel:'#secTours',t:'O ábrelo desde Mis Tours',d:'Los tours guardados en este navegador aparecen aquí. Un clic y sigues donde quedaste.'}]},
{id:'vtp',t:'Importar un proyecto de 3DVista (.vtp)',k:'3dvista vtp importar migrar pasar proyecto traer convertir',p:[
 {tab:'pano',sub:'lista',sel:'#btnVtp',t:'Elige el .vtp',d:'Pulsa «Importar proyecto 3DVista (.vtp)». Lee panoramas y fotos fijas, nombres, vista inicial, fechas del comparador, el modelo 3D con sus puntos, álbumes, videos de YouTube y contacto.'},
 {tab:'pano',sub:'lista',sel:'#btnVtp',t:'Elige la carpeta de fotos',d:'Luego el editor te pide la carpeta con las fotos y el .glb del proyecto. Elige la carpeta del proyecto en tu PC.'},
 {tab:'pano',sub:'lista',sel:'#list',t:'Revisa lo importado',d:'Comprueba nombres y orden. Con «Igualar el aspecto de 3DVista» marcado, el skin queda con la plantilla GEOMAV: título, menú lateral, botonera y paneles Proyecto/Contacto.'}]},
{id:'enlace',t:'Conectar escenas con flechas (enlaces)',k:'enlace flecha conectar unir navegar pasar saltar puerta escena hotspot link',p:[
 {sel:'[data-mode=link]',menu:0,t:'Activa «+ Enlace»',d:'Pulsa este botón sobre el visor.'},
 {sel:'#pano',menu:0,t:'Haz clic donde va la flecha',d:'Una puerta, un pasillo o un punto del terreno. Se abre un panel para elegir la escena de destino.'},
 {sel:'#panel',menu:0,t:'Elige destino y estilo',d:'Elige la escena, el ícono y el color. Marca «crear enlace de regreso» para que se cree la flecha de vuelta sola.'},
 {sel:'[data-mode=view]',menu:0,t:'Pruébalo',d:'Vuelve a «Navegar» y haz clic en la flecha para comprobar que te lleva a la escena correcta.'}]},
{id:'info',t:'Agregar un punto de información',k:'info informacion punto texto dato ficha etiqueta hotspot descripcion medida material',p:[
 {sel:'[data-mode=info]',menu:0,t:'Activa «+ Info»',d:'Pulsa este botón sobre el visor.'},
 {sel:'#pano',menu:0,t:'Haz clic en el lugar',d:'Marca el punto exacto que quieres explicar.'},
 {sel:'#panel',menu:0,t:'Escribe título y texto',d:'Título corto y el detalle: medidas, materiales, avance. Opcional: coordenada UTM y cota en «📍 Coordenada UTM y cota».'}]},
{id:'utm',t:'Poner coordenada UTM y cota en un punto',k:'utm coordenada cota gnss gps norte este huso altura levantamiento csv topografia',p:[
 {sel:'[data-mode=info]',menu:0,t:'Crea o abre un punto de info',d:'Con «+ Info» crea un punto, o haz clic en uno existente para editarlo.'},
 {sel:'#panel',menu:0,t:'Abre «📍 Coordenada UTM y cota»',d:'Elige el huso (18S o 19S en Chile), escribe Este (6 cifras), Norte (7) y la cota. También puedes cargar los puntos desde el CSV del GNSS.'},
 {sel:'#btnPrev',menu:0,t:'Revisa la ficha',d:'En Previsualizar, el punto muestra la coordenada y un mapa de ubicación.'}]},
{id:'embed',t:'Insertar video de YouTube, mapa, PDF o web',k:'video youtube vimeo mapa google maps pdf web pagina incrustar insertar contenido embed drive',p:[
 {sel:'[data-mode=embed]',menu:0,t:'Activa «+ Contenido»',d:'Pulsa este botón sobre el visor.'},
 {sel:'#pano',menu:0,t:'Haz clic en el lugar',d:'Marca dónde va el botón que abre el contenido.'},
 {sel:'#panel',menu:0,t:'Pega el enlace',d:'Pega el enlace de YouTube, Vimeo, Google Maps, Drive o la web. También puedes subir un PDF.'}]},
{id:'videohs',t:'Poner un video sobre la panorama',k:'video mp4 webm pantalla bucle reproducir sobre panorama tele',p:[
 {sel:'[data-mode=video]',menu:0,t:'Activa el botón de video',d:'Pulsa este botón sobre el visor.'},
 {sel:'#pano',menu:0,t:'Haz clic donde va el video',d:'Elige un .mp4 o .webm. Se reproduce en bucle pegado a la panorama.'},
 {tab:'videos',sub:'lista',sel:'#secMedia',t:'Videos del tour',d:'Aquí ves y ordenas los videos que se abren desde el menú del tour.'}]},
{id:'galeria',t:'Agregar una galería o álbum de fotos',k:'galeria fotos album imagenes carrusel avance detalles pase',p:[
 {sel:'[data-mode=galeria]',menu:0,t:'Galería en un punto',d:'Con «+ Galería» marcas un punto que abre varias fotos a pantalla completa, con flechas y pase automático.'},
 {tab:'fotos',sub:'lista',sel:'#secMedia',t:'O un álbum general',d:'En Fotos › Lista creas álbumes que el visitante abre desde el menú del tour.'}]},
{id:'imagen',t:'Pegar un logo o imagen sobre la panorama',k:'imagen logo cartel señal plano pegar sobre panorama perspectiva',p:[
 {sel:'[data-mode=imagen]',menu:0,t:'Activa «+ Imagen»',d:'Pulsa este botón sobre el visor.'},
 {sel:'#pano',menu:0,t:'Haz clic y elige la imagen',d:'Se ajusta a la perspectiva. En el panel cambias tamaño y rotación.'}]},
{id:'vistaini',t:'Fijar la vista inicial de una escena',k:'vista inicial inicio mirar partida direccion arranque comienzo camara',p:[
 {tab:'pano',sub:'lista',sel:'#list',esc:1,t:'Elige la escena',d:'Haz clic en la escena que quieres ajustar.'},
 {sel:'#pano',menu:0,t:'Mira hacia lo importante',d:'Arrastra la panorama hasta que se vea lo que el cliente debe ver primero.'},
 {tab:'pano',sub:'ajustes',sel:'#btnInit',esc:1,t:'Pulsa «Fijar vista inicial»',d:'Listo: cada vez que alguien entre a esa escena partirá mirando ahí.'}]},
{id:'enderezar',t:'Enderezar o girar una panorama',k:'enderezar nivelar horizonte torcida chueca inclinada girar rotar orientacion norte alinear corregir',p:[
 {tab:'pano',sub:'lista',sel:'#list',esc:1,t:'Elige la escena',d:'Haz clic en la escena torcida.'},
 {tab:'pano',sub:'ajustes',sel:'#orBox',esc:1,t:'Corrige con los deslizadores',d:'Giro, inclinación y horizonte, con décimas de grado. Hazlo antes de poner enlaces y puntos: lo ya colocado no se mueve con la imagen.'},
 {tab:'pano',sub:'ajustes',sel:'#orDl',esc:1,t:'Alinear o descargar corregida',d:'Elige otra escena como referencia y pulsa «Alinear automáticamente», o descarga la imagen corregida (una o todas en ZIP).'}]},
{id:'mejorar',t:'Mejorar brillo, contraste o color',k:'brillo contraste saturacion color oscura clara mejorar imagen exposicion',p:[
 {tab:'pano',sub:'mejorar',sel:'#adjBox',esc:1,t:'Ajusta la imagen',d:'Brillo, contraste y saturación de la escena actual, en vivo. Puedes copiar los ajustes a todas las escenas.'}]},
{id:'tapa',t:'Tapar el trípode con el logo',k:'tripode tapa suelo nadir logo abajo cubrir dron sombra',p:[
 {tab:'pano',sub:'caps',sel:'h5:Tapa de trípode || #brandTools',t:'Sube la tapa',d:'Sube tu logo o una imagen circular. Se aplica a todas las escenas; mira hacia abajo para verla.'}]},
{id:'comparar',t:'Comparar fechas de una obra (cortina / avance)',k:'comparar comparador cortina fecha fechas avance obra antes despues versiones epoca linea tiempo progreso',p:[
 {tab:'pano',sub:'lista',sel:'#list',esc:1,t:'Elige la toma',d:'Haz clic en la escena tomada desde el mismo punto en varias fechas.'},
 {tab:'pano',sub:'capas',sel:'#epBox',esc:1,t:'Agrega las otras fechas',d:'En «Versiones de esta toma» escribe la fecha de esta foto (ej. 10-01-2026) y pulsa «+ Agregar versiones…» para sumar las de otras fechas. Puedes cargar muchas de una vez.'},
 {sel:'#btnPrev',menu:0,t:'Pruébalo',d:'En Previsualizar aparecen los botones de fecha, la cortina para comparar dos fechas y ▶ Ver avance.'}]},
{id:'capa',t:'Superponer un plano o etapa sobre la panorama',k:'capa superponer transparencia mezclar plano etapa overlay deslizador opacidad',p:[
 {tab:'pano',sub:'capas',sel:'#layerBox',esc:1,t:'Capa de comparación',d:'Sube otra panorama (plano o etapa anterior). El visitante la mezcla con un deslizador.'}]},
{id:'plano',t:'Agregar un plano o mapa con radar',k:'plano mapa planta ubicacion radar minimapa croquis situar',p:[
 {tab:'plan',sub:'lista',sel:'#planTools',t:'Sube el plano',d:'Sube la imagen del plano o mapa y haz clic sobre él para ubicar cada escena.'},
 {tab:'plan',sub:'hotspots',sel:'h5:Conectar automáticamente || #planTools',t:'Conecta automáticamente',d:'Opcional: crea los enlaces entre escenas vecinas según su ubicación en el plano.'},
 {tab:'plan',sub:'radar',sel:'h5:Radar || #planTools',t:'Orienta el radar',d:'Usa «vista actual como arriba» para que el radar muestre bien hacia dónde mira el visitante.'}]},
{id:'marca',t:'Poner logo y colores de la empresa',k:'logo marca colores empresa branding acento barra tipografia fuente identidad',p:[
 {tab:'skin',sub:'marca',sel:'#brandTools',t:'Logo y colores',d:'Sube el logo (sale en la barra del tour) y elige color de acento y de barras.'},
 {tab:'skin',sub:'marca',sel:'h5:Tipografía del tour || #brandTools',t:'Tipografía (opcional)',d:'Sube la fuente de la marca en .woff2.'}]},
{id:'infotour',t:'Agregar ficha de contacto y botón WhatsApp',k:'contacto info ficha telefono correo whatsapp web cotizacion como llegar boton barra',p:[
 {tab:'skin',sub:'info',sel:'#infoTools',t:'Ficha del tour',d:'Descripción, teléfono, correo, web, PDF, video y un botón de acción como «Solicitar cotización».'},
 {tab:'skin',sub:'info',sel:'h5:Botones en la barra || #infoTools',t:'Botones en la barra',d:'Hasta 3: enlace web, WhatsApp o «Cómo llegar» (abre Google Maps).'}]},
{id:'skin',t:'Cambiar o diseñar el skin (botones y menús)',k:'skin diseño diseñar menu botones plantilla estilo apariencia interfaz mascara portfolio revista miniaturas',p:[
 {tab:'skin',sub:'estilo',sel:'#secSkin',t:'Elige un estilo',d:'Parte de una plantilla (Empresa, Miniaturas, Portfolio, Revista…).'},
 {tab:'skin',sub:'estilo',sel:'#skBar',t:'Agrega elementos',d:'Con esta barra sumas contenedores, botones, textos, imágenes, pestañas y miniaturas. Arrastra y redimensiona en el lienzo.'},
 {tab:'skin',sub:'estilo',sel:'#secSkin',t:'Escritorio y celular',d:'El celular hereda el diseño de escritorio: solo cambia lo que deba verse distinto.'}]},
{id:'geomav',t:'Dejar el tour con el aspecto del skin base de 3DVista (plantilla GEOMAV)',k:'geomav 3dvista skin base cesfam aspecto igual menu lateral botonera titulo caja azul oswald proyecto contacto ficha panel foto',p:[
 {tab:'skin',sub:'estilo',sel:'#secSkin',t:'Elige la plantilla GEOMAV',d:'En Plantillas elige «GEOMAV (skin base de 3DVista)»: menú negro a la izquierda (franja ›) y ≡ arriba a la derecha con sonido, ocultar puntos, pantalla completa, compartir, ayuda e informe, título en caja blanca y azul, botonera redonda 🧹📏3D▲▼◄►●+− y letra Oswald.'},
 {tab:'skin',sub:'estilo',sel:'#secTMenu || #secSkin',t:'Botones del menú lateral',d:'Salen del Menú del tour. Para un panel como Proyecto o Contacto usa «Ventana de texto» con subtítulo y foto: se abre con la foto a la izquierda y la ficha blanca a la derecha.'},
 {tab:'pano',sub:'lista',sel:'#btnVtp',t:'O impórtalo desde 3DVista',d:'Al importar el .vtp con «Igualar el aspecto de 3DVista» marcado, la plantilla se llena sola con el título, el azul, el menú, los paneles y el contacto.'}]},
{id:'audio',t:'Agregar música de fondo o narración',k:'audio musica sonido narracion voz locucion fondo mp3',p:[
 {tab:'audio',sub:'lista',sel:'h5:Música de fondo || #audioTools',t:'Música de fondo',d:'Sube un audio que suena en bucle durante todo el tour.'},
 {tab:'pano',sub:'audio',sel:'#audioTools',esc:1,t:'Narración por escena',d:'Elige la escena y sube su narración: suena al entrar.'}]},
{id:'autoplay',t:'Hacer un recorrido automático',k:'automatico autorrotacion girar solo piloto presentacion pase recorrido automatico segundos',p:[
 {tab:'pano',sub:'piloto',sel:'#wpBox',esc:1,t:'Piloto automático',d:'Define cuántos segundos dura cada escena en el recorrido automático, o sáltala.'},
 {tab:'proy',sub:'ajustes',sel:'#setTools',t:'Actívalo en los ajustes',d:'Activa la autorrotación y el recorrido automático del tour.'}]},
{id:'bienvenida',t:'Poner una bienvenida con la versión y las novedades',k:'bienvenida bienvenidos version novedades cambios inicio portada saludo ventana al abrir patito',p:[
 {tab:'proy',sub:'bienvenida',sel:'#secBv',t:'Crea la bienvenida',d:'Escribe encabezado, título, texto y firma. Se abre al entrar al tour y con el botón «Bienvenida» del menú.'},
 {tab:'proy',sub:'bienvenida',sel:'#bvUI',t:'Versión y novedades',d:'Cada versión nueva va arriba («V. 0.38 · fecha» y una línea por novedad con «-»), sin borrar las anteriores. Desde 3DVista se importa sola.'}]},
{id:'guia',t:'Crear un recorrido guiado paso a paso',k:'recorrido guiado guia narrado historia pasos presentar cliente visita 🧭',p:[
 {tab:'proy',sub:'guia',sel:'#secGuia',t:'Agrega pasos',d:'Cada paso guarda la escena y la vista actual, con título, texto y segundos. Puede abrir la cortina, el avance o resaltar un botón.'},
 {sel:'#pano',menu:0,t:'Atajo con clic derecho',d:'Clic derecho sobre la panorama › «Paso del recorrido guiado mirando aquí».'},
 {sel:'#btnPrev',menu:0,t:'Pruébalo',d:'En Previsualizar pulsa 🧭. Para que parta solo, comparte el enlace con ?guia=1.'}]},
{id:'informe',t:'Generar el informe de avance en PDF',k:'informe reporte pdf avance hitos porcentaje mandante obra entregar documento',p:[
 {tab:'proy',sub:'informe',sel:'#secInforme',t:'Datos e hitos',d:'Completa los datos del proyecto y los hitos con su % de avance por fecha.'},
 {sel:'#btnPrev',menu:0,t:'Genera el PDF',d:'En Previsualizar abre 📄 Informe, elige la fecha y descarga el PDF. Enlace directo: ?informe=fecha.'}]},
{id:'modelo3d',t:'Agregar un modelo 3D y medir',k:'modelo 3d glb malla medir distancia area escala fotogrametria dron nube',p:[
 {tab:'m3d',sub:'lista',sel:'#secM3d',t:'Sube el modelo',d:'Sube el .glb. También puedes abrirlo desde un punto con el botón de modelo 3D sobre el visor.'},
 {tab:'m3d',sub:'ajustes',sel:'h5:Medir en el tour || #secM3dEd',t:'Medir',d:'El botón 📏 permite medir distancias y áreas sobre el modelo. Ajusta la escala si hace falta.'},
 {tab:'m3d',sub:'panos',sel:'#secM3dEd',t:'Ubica las panoramas',d:'Coloca cada panorama en el modelo para saltar del 3D a la foto 360 (Click & Go).'}]},
{id:'fotofija',t:'Mostrar una toma fija de dron (HFOV) en el comparador',k:'fija plana hfov campo vision recortada dron comparador cesfam deformada',p:[
 {tab:'pano',sub:'lista',sel:'#secPano || #btnAdd',t:'Sube la foto',d:'Una foto que no es 2:1 entra sola como foto fija. Se ve entera y sin deformarse.'},
 {tab:'pano',sub:'ajustes',sel:'h5:Foto fija (no 360)',t:'Campo de visión',d:'En «Foto fija (no 360)» escribe el HFOV de la foto (por ejemplo 67°). Desde 3DVista se importa solo.'}]},
{id:'modeloprincipal',t:'Que el tour parta en el modelo 3D (pantalla principal)',k:'modelo 3d principal inicio pantalla completa partir empezar portada volver cesfam obra camaras puntos',p:[
 {tab:'m3d',sub:'ajustes',sel:'h5:Pantalla principal || #secM3dEd',t:'Márcalo como principal',d:'En Ajustes del modelo marca «El tour parte en este modelo». Sus puntos llevan a las fotos y «◀ Modelo 3D» vuelve.'},
 {tab:'m3d',sub:'panos',sel:'#secM3dEd',t:'Ubica las cámaras',d:'Coloca cada foto o panorámica en el modelo. Al importar desde 3DVista ya vienen ubicadas.'}]},
{id:'vistasmodelo',t:'Guardar vistas del modelo 3D (superior, frente…)',k:'vistas vista superior frente lateral posterior camara modelo 3d ojo guardar angulos',p:[
 {tab:'m3d',sub:'camara',sel:'h5:Vistas del modelo || #secM3dEd',t:'Guarda las vistas',d:'Gira y acerca el modelo en la vista previa y pulsa «+ Guardar la vista actual». Ponle nombre: Superior, Frente…'},
 {tab:'proy',sub:'guia',sel:'#secGuia || #guiaUI',t:'Úsalas en el recorrido guiado',d:'Con «+ Agregar paso en el modelo 3D» el recorrido lleva la cámara a cada vista. En el tour, el botón 👁 pasa de una a otra.'}]},
{id:'lotes',t:'Marcar lotes de un loteo (precio y estado)',k:'lote lotes loteo parcela venta precio superficie estado disponible vendido reservado poligono terreno',p:[
 {sel:'[data-mode=lote]',menu:0,t:'Punto de lote',d:'Marca cada lote con número, superficie, precio y estado (disponible, reservado, vendido).'},
 {sel:'[data-mode=poligono]',menu:0,t:'Dibuja el contorno',d:'Con el polígono dibujas el área del lote sobre la panorama; toma el color según su estado.'}]},
{id:'notas',t:'Registrar notas de obra o inspección',k:'nota notas obra inspeccion observacion problema defecto bitacora',p:[
 {sel:'[data-mode=nota]',menu:0,t:'Agrega una nota',d:'Marca el lugar de la observación y escribe el detalle.'},
 {tab:'notas',sub:'lista',sel:'#secNotes',t:'Revisa todas las notas',d:'En la pestaña Notas ves la lista completa para hacer seguimiento.'}]},
{id:'quiz',t:'Crear preguntas de capacitación (e-learning)',k:'pregunta quiz evaluacion capacitacion elearning scorm moodle curso',p:[
 {sel:'[data-mode=quiz]',menu:0,t:'Agrega una pregunta',d:'Marca un punto con una pregunta y sus alternativas.'},
 {tab:'proy',sub:'elearning',sel:'#secLearn',t:'Ajustes de e-learning',d:'Nota mínima y resumen. Al publicar, «ZIP para e-learning (SCORM)» lo sube a Moodle u otra plataforma.'}]},
{id:'v360',t:'Agregar un video 360',k:'video 360 esferico insta360 recorrido grabacion',p:[
 {tab:'v360',sub:'lista',sel:'#secV360',t:'Sube el video 360',d:'Sube el video equirectangular. Se maneja como una escena más, con sus hotspots.'}]},
{id:'password',t:'Proteger el tour con contraseña',k:'contraseña clave password proteger privado bloquear acceso',p:[
 {tab:'proy',sub:'ajustes',sel:'h5:Contraseña del tour || #setTools',t:'Escribe la contraseña',d:'El visitante la tendrá que ingresar para ver el tour. Es una protección básica.'}]},
{id:'plantilla',t:'Reutilizar la configuración en otro tour',k:'plantilla reutilizar copiar configuracion json guardar ajustes otro tour mismo cliente',p:[
 {tab:'proy',sub:'ajustes',sel:'h5:Plantilla de proyecto || #setTools',t:'Guarda la plantilla',d:'Guarda marca, logo, tapa, ficha, botones y ajustes en un .json. En el siguiente tour cárgalo aquí mismo.'}]},
{id:'idioma',t:'Traducir el tour al inglés',k:'idioma ingles traduccion traducir lenguaje english',p:[
 {tab:'proy',sub:'idioma',sel:'h5:Idioma || #setTools',t:'Idioma y traducción',d:'Elige el idioma del tour y completa la traducción del contenido al inglés.'}]},
{id:'precarga',t:'Cambiar la pantalla de carga',k:'precarga carga pantalla inicio loading bienvenida portada',p:[
 {tab:'proy',sub:'precarga',sel:'h5:Pantalla de carga || #setTools',t:'Pantalla de carga',d:'Personaliza lo que ve el visitante mientras se carga el tour.'}]},
{id:'previsualizar',t:'Ver cómo queda en el celular',k:'previsualizar ver probar celular movil telefono escritorio resultado vista previa',p:[
 {sel:'#btnPrev',menu:0,t:'Previsualiza',d:'Muestra el tour terminado con todos tus ajustes.'},
 {sel:'#btnPrev',menu:0,t:'Cambia a «Celular»',d:'Arriba en la previsualización eliges Escritorio o Celular. «← Volver al editor» para seguir editando.'}]},
{id:'publicar',t:'Publicar el tour y compartir el enlace',k:'publicar subir netlify enlace link compartir qr web insertar iframe online hosting cliente',p:[
 {sel:'#btnShare',menu:0,t:'Abre «Publicar y compartir»',d:'Necesitas al menos una escena.'},
 {sel:'#btnShare',menu:0,t:'Pega tu token de Netlify',d:'La primera vez pega el token. Pulsa «☁ Publicar ahora»: recibes el enlace, el QR, los botones para compartir y el código para insertar en tu web.'},
 {sel:'#btnShare',menu:0,t:'Actualizar después',d:'Al volver a publicar se actualiza la misma dirección.'}]},
{id:'zip',t:'Descargar el tour en ZIP',k:'descargar zip exportar bajar guardar respaldo archivo entregar offline',p:[
 {sel:'#btnShare',menu:0,t:'Abre «Publicar y compartir»',d:'Ahí está el botón «Descargar ZIP».'},
 {sel:'#btnShare',menu:0,t:'Descarga y guarda',d:'El ZIP trae todo listo y un LEEME. Guárdalo: con «Abrir tour (ZIP)» lo retomas después.'}]},
{id:'deshacer',t:'Deshacer un error',k:'deshacer rehacer error volver atras borre equivoque ctrl z',p:[
 {sel:'#tbUndo',menu:0,t:'Deshacer',d:'Pulsa ↶ o Ctrl+Z. Para rehacer, Ctrl+Y.'}]}
];

/* ---- búsqueda ---- */
var STOP={de:1,la:1,el:1,los:1,las:1,un:1,una:1,unos:1,y:1,o:1,a:1,en:1,con:1,por:1,para:1,que:1,quiero:1,como:1,hago:1,hacer:1,puedo:1,mi:1,mis:1,me:1,se:1,lo:1,al:1,del:1,es:1,su:1,sus:1,tour:1,necesito:1,ayuda:1};
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9ñ ]/g,' ')}
function raiz(w){return w.length>4?w.replace(/(es|s)$/,''):w}
function toks(s){return norm(s).split(/\s+/).filter(function(w){return w&&!STOP[w]}).map(raiz)}
R.forEach(function(r){r._t=toks(r.t);r._k=toks(r.k)});
function score(r,q){
  var s=0;q.forEach(function(w){
    if(r._t.indexOf(w)>=0)s+=3;else if(r._k.indexOf(w)>=0)s+=2;
    else if(w.length>=3&&r._t.concat(r._k).some(function(x){return x.indexOf(w)===0||(x.length>=4&&w.indexOf(x)===0)}))s+=1;
  });return s;
}
function buscar(txt){
  var q=toks(txt);if(!q.length)return [];
  return R.map(function(r){return {r:r,s:score(r,q)}}).filter(function(o){return o.s>0}).sort(function(a,b){return b.s-a.s}).map(function(o){return o.r});
}

/* ---- interfaz ---- */
function $(s){return document.querySelector(s)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var css='#asBox{position:fixed;z-index:42;top:64px;right:16px;width:min(380px,94vw);max-height:calc(100vh - 84px);display:none;flex-direction:column;background:#fff;color:var(--navy,#0A2240);border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden}'+
 '#asBox.on{display:flex}#asBox header{display:flex;align-items:center;gap:8px;padding:12px 14px 6px;background:none;border:0;height:auto}#asBox header b{flex:1;font-size:15px}'+
 '#asBox header button{border:0;background:none;font-size:18px;cursor:pointer;color:inherit;padding:2px 6px}'+
 '#asQ{margin:4px 14px 8px;padding:10px 12px;font-size:15px;border:1px solid var(--line,#ccd);border-radius:8px;width:auto}'+
 '#asRes{overflow:auto;padding:0 8px 10px}#asRes small{display:block;padding:4px 8px;color:var(--mut,#667)}'+
 '#asRes .asI{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 10px;border-radius:6px;cursor:pointer;color:inherit;font:inherit;font-size:14px}'+
 '#asRes .asI:hover,#asRes .asI:focus{background:rgba(127,127,127,.14);outline:none}'+
 '#asRes ol{margin:4px 8px 10px 26px;padding:0;font-size:13.5px}#asRes ol li{margin:0 0 6px}#asRes h4{margin:6px 8px 4px;font-size:15px}'+
 '#asRes .asB{display:flex;gap:8px;padding:4px 8px}'+
 'html.t3dv #asBox{background:#2c2c31;color:var(--txt,#eee)}html.t3dv #asQ{background:#1e1e22;color:inherit;border-color:#444}'+
 '@media(max-width:600px){#asBox{top:auto;bottom:0;right:0;left:0;width:auto;border-radius:12px 12px 0 0;max-height:75vh}}';
var POP=['crear','abrirzip','vtp','comparar','plano','publicar'];
var box,q,res,receta=null,pi=-1;

function lista(rs,vacio){
  res.innerHTML=(vacio?'<small>'+vacio+'</small>':'')+rs.map(function(r){return '<button type="button" class="asI" data-id="'+r.id+'">'+esc(r.t)+'</button>'}).join('');
  Array.prototype.forEach.call(res.querySelectorAll('.asI'),function(b){b.onclick=function(){ver(b.dataset.id)}});
}
function porId(id){for(var i=0;i<R.length;i++)if(R[i].id===id)return R[i]}
function actualizar(){
  var t=q.value.trim();
  if(!t){lista(POP.map(porId),'Escribe lo que quieres hacer, por ejemplo «comparar fechas» o «poner el logo». Lo más usado:');return}
  var rs=buscar(t).slice(0,7);
  if(rs.length)lista(rs);
  else lista(POP.map(porId),'No encontré esa tarea. Prueba con otras palabras («subir fotos», «plano», «contraseña»…) o elige una de estas:');
}
function ver(id){
  var r=porId(id);if(!r)return;
  res.innerHTML='<h4>'+esc(r.t)+'</h4><ol>'+r.p.map(function(p){return '<li><b>'+esc(p.t)+'.</b> '+esc(p.d)+'</li>'}).join('')+'</ol>'+
    '<div class="asB"><button type="button" class="primary" id="asGo">▶ Guíame en pantalla</button><button type="button" id="asBk">← Otra tarea</button></div>';
  $('#asGo').onclick=function(){iniciar(r)};$('#asBk').onclick=function(){actualizar();q.focus()};
  $('#asGo').focus();
}
function abrir(){box.classList.add('on');q.value='';actualizar();setTimeout(function(){q.focus()},30)}
function cerrar(){box.classList.remove('on')}

/* ---- guía en pantalla (usa el resaltado de la guía del editor; no bloquea los clics) ---- */
function ed(){return window.__GE||{}}
function hayEscena(){try{return !!ed().S.cur}catch(e){return false}}
function visible(el){return el&&el.getClientRects().length>0}
function hallar(sel){
  if(!sel)return null;
  if(sel.indexOf(' || ')>0){var ps=sel.split(' || ');for(var k=0;k<ps.length;k++){var h=hallar(ps[k]);if(h)return h}return null}
  if(sel.indexOf('h5:')===0){var t=norm(sel.slice(3)).trim();var hs=document.querySelectorAll('#menuScroll h5');
    for(var i=0;i<hs.length;i++)if(visible(hs[i])&&norm(hs[i].textContent).trim().indexOf(t)===0)return hs[i];return null}
  var all=document.querySelectorAll(sel);for(var j=0;j<all.length;j++)if(visible(all[j]))return all[j];return null;
}
function iniciar(r){cerrar();receta=r;pi=0;paso();document.addEventListener('keydown',tecla);window.addEventListener('resize',ubicar)}
function fin(){var s=$('#gSpot'),c=$('#gCard');if(s)s.style.display='none';if(c)c.style.display='none';receta=null;pi=-1;
  document.removeEventListener('keydown',tecla);window.removeEventListener('resize',ubicar)}
function tecla(e){if(e.key==='Escape')fin();else if(e.key==='ArrowRight'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))ir(1);else if(e.key==='ArrowLeft'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))ir(-1)}
function ir(d){var n=pi+d;if(n>=receta.p.length){fin();return}pi=Math.max(0,n);paso()}
function paso(){
  var st=receta.p[pi],g=ed(),mq=window.matchMedia('(max-width:760px)');
  if(st.tab&&g.tab)try{g.tab(st.tab,st.sub)}catch(e){}
  else if(st.menu===0&&mq.matches&&g.menu)try{g.menu(false)}catch(e){}
  var c=$('#gCard'),last=pi===receta.p.length-1,falta=st.esc&&!hayEscena();
  c.innerHTML='<div class="gs">'+esc(receta.t)+' · '+(pi+1)+' de '+receta.p.length+'</div><h4>'+esc(st.t)+'</h4><p>'+esc(st.d)+'</p>'+
    (falta?'<p style="margin-top:8px"><b>Antes:</b> sube al menos un panorama; esta parte aparece cuando hay escenas.</p>':'')+
    '<div class="gdots">'+receta.p.map(function(_,i){return '<i class="'+(i<=pi?'on':'')+'"></i>'}).join('')+'</div>'+
    '<div class="gb"><button class="sk" id="asSk" type="button">Salir</button>'+(pi>0?'<button id="asPv" type="button">Atrás</button>':'')+'<button class="primary" id="asNx" type="button">'+(last?'Listo':'Siguiente')+'</button></div>';
  $('#asSk').onclick=fin;$('#asNx').onclick=function(){ir(1)};if($('#asPv'))$('#asPv').onclick=function(){ir(-1)};
  c.style.display='block';
  setTimeout(function(){var t=hallar(st.sel);if(t&&t.scrollIntoView&&t.closest('#menuScroll'))t.scrollIntoView({block:'center'});ubicar()},st.tab?360:40);
  ubicar();
}
function ubicar(){
  if(!receta)return;var s=$('#gSpot'),c=$('#gCard'),t=hallar(receta.p[pi].sel),vw=innerWidth,vh=innerHeight,cw=c.offsetWidth,ch=c.offsetHeight,x,y;
  if(!t){s.style.display='none';c.style.left=((vw-cw)/2)+'px';c.style.top=Math.max(10,(vh-ch)/2)+'px';return}
  var r=t.getBoundingClientRect(),pad=6;s.style.display='block';
  s.style.left=(r.left-pad)+'px';s.style.top=(r.top-pad)+'px';s.style.width=(r.width+pad*2)+'px';s.style.height=(r.height+pad*2)+'px';
  if(vw<600){x=(vw-cw)/2;y=r.top>vh/2?r.top-ch-16:r.bottom+16}
  else if(r.width>vw*0.5||r.height>vh*0.6){x=Math.min(r.right+16,vw-cw-10);if(x<r.right&&r.left>cw+26)x=r.left-cw-16;y=r.top+16}
  else{x=Math.min(Math.max(10,r.left),vw-cw-10);y=(r.bottom+ch+24<vh)?r.bottom+16:r.top-ch-16}
  c.style.left=Math.max(10,x)+'px';c.style.top=Math.min(Math.max(10,y),vh-ch-10)+'px';
}

function init(){
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  box=document.createElement('div');box.id='asBox';box.setAttribute('role','dialog');box.setAttribute('aria-label','Asistente: ¿qué quieres hacer?');
  box.innerHTML='<header><b>✦ ¿Qué quieres hacer?</b><button type="button" id="asX" aria-label="Cerrar">✕</button></header>'+
    '<input id="asQ" type="search" placeholder="Ej.: comparar fechas, subir plano, publicar…" autocomplete="off" aria-label="Escribe la tarea"><div id="asRes" aria-live="polite"></div>';
  document.body.appendChild(box);q=$('#asQ');res=$('#asRes');
  q.addEventListener('input',actualizar);
  q.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();var b=res.querySelector('.asI');if(b)b.click()}else if(e.key==='Escape')cerrar()});
  $('#asX').onclick=cerrar;
  var hb=$('#btnHelp');
  if(hb){var b=document.createElement('button');b.id='btnAsis';b.type='button';b.title='Asistente: escribe qué quieres hacer y te guía paso a paso (Ctrl+K)';b.textContent='✦ Asistente';
    hb.parentNode.insertBefore(b,hb);b.onclick=function(){box.classList.contains('on')?cerrar():abrir()}}
  document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();abrir()}});
}
window.GEOMAV=window.GEOMAV||{};
window.GEOMAV.asistente={recetas:R,buscar:buscar,abrir:function(){abrir()},cerrar:function(){cerrar()},guiar:function(id){var r=porId(id);if(r)iniciar(r)}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
