/** What each published version brought, newest first. Add an entry with every release. */
export type Change = { version: string; date: string; title: string; items: string[]; /** A message from the author, shown with the news after the update. */ note?: string[]; /** The first release: shown with confetti. */ launch?: boolean };
export const CHANGES: Change[] = [
  { version: '1.0.0', date: '19 dic 2026', title: '¡Cardomen 1.0.0! Primera versión', launch: true, items: [
    'Lienzo infinito para imágenes, GIFs, videos, notas y texto: arrastra o pega lo que quieras. Varios canvas en pestañas; al cerrar el último te quedas en Inicio o Biblioteca.',
    'Touchpad: dos dedos mueven el canvas y pellizcar hace zoom. La rueda del mouse hace zoom. Selección por recuadro y vista en miniatura del canvas.',
    'Dibujo en Vector o Píxeles con un interruptor junto a Archivo. Capas de cada tipo juntas, convertir una capa a píxeles, y levantar la pintura para moverla, escalarla, girarla (R) y voltearla (H); Enter la aplica.',
    'Herramientas: lápiz vectorial y de píxeles, pincel suave, pincel de profundidad, cubeta rápida, zona, formas y flechas, gotero, borrador que corta solo lo que toca. Presión del lápiz compatible.',
    'Herramienta de texto (T) con barra propia: fuente, tamaño, negrita, cursiva, alineación y color.',
    'Capas con modos de fusión, grupos, monocromo y aplanar. Color con rueda, hex y opacidad, extracción de cinco colores, paletas con nombre, y barra de colores que puedes agregar, cambiar y quitar. Tamaño del pincel del 1 al 64.',
    'Notas con su propio panel, que arrastras al canvas. Quitar fondo en tu PC y exportar a imagen o PDF.',
    'Papelera con vistas previas agrupadas y restaurar; solo aparece donde hay cosas que mover (y en el canvas).',
    'Biblioteca de imágenes, GIFs, videos, audio, PDFs, notas y paletas en carpetas reales de tu disco, que puedes mover. Abrir carpeta, Copiar ruta y Cambiar ubicación están en el menú Archivo (y en la barra de menús de Mac), también para las carpetas de Inicio.',
    'Navegador integrado para buscar en Google Imágenes o Pinterest y capturar como archivo o como enlace. Tus archivos viven en la carpeta Cardomen.',
    'Salas compartidas: conexión directa y cifrada con un código de 8 dígitos. Tú decides quién entra y nada pasa por un servidor.',
    'Vista en miniatura: clic derecho en una imagen, dibujo o capa para abrir una ventana pequeña, sin botones, siempre encima y visible aunque minimices Cardomen.',
    'Inicio con portada personalizable (3 fondos animados, tu imagen, GIF o video), tus textos, lista de pendientes y lo reciente. Barra lateral con carpetas, sin contadores, que se pliega sola en ventanas angostas.',
    'Tres modos de rendimiento con su pez: Lite (saltarín, sin efectos pesados), Personalizado (gris, a tu gusto) y Máximo (todos los efectos). Se eligen en Ajustes > Apariencia con una presentación breve. El pez que elijas es también tu pantalla de carga.',
    'Diez temas: Atardecer, Grafito, Gris suave, OLED, Purgito verde, Lienzo blanco, Océano, Vino, Arena y Niebla. Cada uno tiene su propia paleta, sin neones, que pinta los iconos de la barra lateral, el interruptor Vector/Píxeles, la herramienta elegida y los botones principales.',
    'En macOS: vidrio líquido transparente en barra, menús y botones, barra de herramientas nativa, pantalla completa, iconos con trazo fino y fila seleccionada translúcida. En Windows: Mica y fila seleccionada con barra de color. Iconos de la barra de abajo redibujados con el mismo tamaño y trazo.',
    'Bienvenida nueva, bajo el agua: una tarjeta de vidrio con una escena animada por paso (canvas, carpetas, capas, vector y píxeles), un pez que marca tu avance y otro enorme que cruza la pantalla al cambiar de paso. Los botones de invitar y de notas tienen el mismo tamaño y el mismo tipo de icono que la barra.',
    'macOS más nativo: icono real de Liquid Glass (con variante oscura y de modo tintado, ya no queda dentro de un recuadro), y un tema Automático en Ajustes > Apariencia que sigue el modo claro u oscuro del sistema, también en la barra de título y los menús. En Mac arranca así por defecto.',
    'Acerca de muestra siempre el crédito del autor, con el enlace al código, y el botón Apóyame en Ko-fi ya funciona.',
    'Tour guiado en el primer arranque (repítelo desde el menú del logo), novedades tras cada actualización, ajustes en pestañas (Apariencia, Portada, Novedades, Acerca de), icono de la app en color, blanco o animado, animaciones que puedes apagar, y actualizaciones firmadas y automáticas.',
  ], note: [
    'Muchas gracias a las personas que me han ayudado estos últimos días con consejos y reportes de bugs. La idea de este proyecto es luchar por el acceso directo a aplicaciones de utilidad, sin pagos mensuales ni demasiados recursos para el desarrollo. Dicho esto, el objetivo final es llegar a soporte multiplataforma y a una opción alojable en Docker, para usarla con un servidor privado.',
    'Cardomen es una aplicación sin fines de lucro. Se aceptan donaciones y recomendaciones para seguir su desarrollo en los próximos años, que no pienso dar por terminado. Solo lo daría por finalizado si la única novedad posible fuera guardar cosas en la nube, hacer cuentas no privadas y cobrar por IA. Repito: este proyecto es para concretar una herramienta, no un dolor de bolsillo más.',
    '¡Gracias por formar parte de Cardomen!',
  ] },
];
