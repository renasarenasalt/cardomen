/** What each published version brought, newest first. Add an entry with every release. */
export const CHANGES: { version: string; date: string; title: string; items: string[] }[] = [
  { version: '0.1.8', date: '18 dic 2026', title: 'Modo píxeles y borrador de verdad', items: [
    'Interruptor Vector / Píxeles arriba a la izquierda del canvas: en píxeles pintas como en una app de dibujo tradicional.',
    'Puedes tener capas de vectores y capas de píxeles juntas. Cambiar de capa cambia el modo.',
    'Convertir a píxeles: en el menú de la capa, para volver pintura una capa de vectores.',
    'Levantar pintura: con una zona (o toda la capa) la sacas como imagen para mover, escalar, girar (R) y voltear (H). Enter la aplica.',
    'El borrador quita solo lo que toca, también en píxeles: una línea se corta y lo demás se queda.',
    'La cubeta es más rápida con imágenes y también rellena en capas de píxeles.',
    'Las líneas ya no se mueven como gelatina: siguen al lápiz sin retraso.',
    'Inicio muestra tu nombre desde el primer momento.',
    'Las capas de píxeles aún no se comparten en las salas.',
  ] },
  { version: '0.1.7', date: '16 dic 2026', title: 'Notas a mano y modos de fusión', items: [
    'Botón de notas junto a la barra: agrega, borra y arrastra notas al canvas.',
    'Modos de fusión por capa.',
  ] },
  { version: '0.1.6', date: '16 dic 2026', title: 'Sombra, profundidad y cubeta', items: [
    'Pincel difuminado, de bordes suaves.',
    'Pincel de profundidad: un borde sólido y el otro difuminado.',
    'Cubeta para rellenar zonas cerradas.',
    'Zona: encierra un área y pinta solo dentro de ella.',
    'Créditos en Ajustes.',
    'Arreglado: un círculo cerrado ya no se ve relleno.',
  ] },
  { version: '0.1.5', date: '16 dic 2026', title: 'Colores fuertes', items: [
    'La barra empieza con amarillo, rojo y azul sólidos.',
    'El deslizador del pincel se ve limpio, sin el círculo encima.',
  ] },
  { version: '0.1.4', date: '16 dic 2026', title: 'Inicio propio y más a tu gusto', items: [
    'Inicio es una entrada aparte, con la portada de bienvenida y lo reciente.',
    'La barra lateral se puede plegar y dejar solo los iconos.',
    'Ajustes trae esta lista de novedades.',
    'Puedes poner todos los iconos de un solo color.',
    'El icono de la app puede ser de color, blanco o animado.',
    'Los colores de la barra de abajo se pueden agregar, cambiar y quitar.',
    'El tamaño del pincel es un deslizador, del 1 al 64.',
  ] },
  { version: '0.1.3', date: '16 dic 2026', title: 'Grafito, portada y videos', items: [
    'Tema Grafito, con grises neutros.',
    'La barra lateral va en el marco, con un icono para cada cosa.',
    'Las imágenes se ven como un feed y mantienen su forma.',
    'Portada de bienvenida que puedes cambiar.',
    'Los videos muestran miniatura y los GIF se mueven en el canvas.',
    'La carpeta de tus archivos ahora se llama Cardomen.',
  ] },
  { version: '0.1.2', date: '16 dic 2026', title: 'Primera versión', items: [
    'Canvas sin límite para dibujar y ordenar referencias.',
    'Biblioteca con carpetas, colores y paletas.',
    'La app se actualiza sola.',
  ] },
];
