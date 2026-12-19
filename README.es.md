<p align="center">
  <a href="https://github.com/renasarenasalt/cardomen"><img src="docs/images/app-cardomen.png" alt="Cardomen" width="64" height="64"></a>
&nbsp;&nbsp;
  <a href="https://github.com/renasarenasalt/seetun"><img src="docs/images/app-seetun.png" alt="Seetun" width="64" height="64"></a>
&nbsp;&nbsp;
  <a href="https://ko-fi.com/renasarenas"><img src="docs/images/app-kofi.png" alt="Ko-fi" width="64" height="64"></a>
</p>

<img src="docs/images/banner.png" alt="Cardomen: tu mesa de referencias para artistas" width="100%">

<p align="center">
  <a href="README.md">English</a> · <b>Español</b>
</p>

Cardomen es una mesa de referencias gratuita y de código abierto para artistas. Es un lienzo sin bordes donde sueltas imágenes, GIFs, videos y notas, dibujas encima y tienes todo a la mano sin abrir una app de dibujo completa. No hay nube: tu trabajo se queda en tu PC, o como enlaces.

Hecho por [renas](https://github.com/renasarenasalt). Construido con Tauri 2, TypeScript, PixiJS y Rust.

![Un lienzo con referencias, bocetos y colores extraídos](docs/images/main.png)

## Funciones

### Lienzo
- **Lienzo infinito** para imágenes, GIFs, videos, notas y texto. Arrastra y suelta, o pega, lo que quieras.
- **Varios lienzos** en pestañas. Al cerrar el último te quedas en Inicio o Biblioteca.
- **Soporte de touchpad:** dos dedos para mover, pellizco para acercar. La rueda del mouse hace zoom.
- **Notas** con su propio panel, y texto sobre el lienzo.
- **Exportar** a imagen o PDF.

### Dibujo
- **Vector o píxeles:** un interruptor junto a *Archivo* cambia cómo dibujas. Los trazos vectoriales siguen siendo objetos que puedes mover y escalar. Las capas de píxeles pintan como una app de dibujo tradicional, y puedes levantar lo pintado para moverlo, escalarlo, girarlo y voltearlo. Los dos tipos conviven en capas separadas y puedes convertir una capa a píxeles.
- **Herramientas:** lápiz vectorial, lápiz de píxeles, pincel suave, pincel de profundidad (un borde suave y otro sólido), borrador que corta trazos, cubeta, formas y flechas que se ajustan, y un selector de zona que mantiene la pintura dentro de un área. Soporta presión del lápiz.
- **Capas** con modos de fusión (multiplicar, pantalla, superponer y más), grupos, monocromo y aplanar.
- **Color:** rueda, hex y opacidad, gotero, extracción de cinco colores y paletas con nombre.
- **Quitar fondo** que corre en tu máquina. El modelo (IS-Net, unos 178 MB) se descarga una vez y se verifica.

### Biblioteca y navegador
- **Biblioteca** para imágenes, GIFs, videos, audio, PDFs, notas y paletas, organizada en tus propias carpetas. Puede ir junto al lienzo.
- **Navegador integrado** para buscar en Google Imágenes o Pinterest y capturar lo que encuentres, como archivo o como enlace.
- **Inicio** con una portada que puedes personalizar (fondo animado, tu propia imagen, GIF o video), una lista de pendientes y tus lienzos recientes.

### Colaboración
- **Salas compartidas:** conexión directa y cifrada entre pares con un código de 8 dígitos. Quien crea la sala decide quién entra. Nada pasa por un servidor.

### En tu escritorio
- **Vista en miniatura:** clic derecho en una imagen, dibujo o capa para abrirla en una ventanita sin marco que se queda encima de otras apps, incluso con Cardomen minimizado. La mueves, la redimensionas, haces zoom y la cierras desde su menú de clic derecho.

### La app
- **Tres modos de rendimiento**, cada uno con su pez: **Lite** (pez saltarín, sin efectos pesados), **Personalizado** (gris, tú eliges qué queda activo) y **Máximo** (todos los efectos). Se eligen en *Ajustes > Apariencia*; el pez elegido es también la pantalla de carga.
- **Diez temas** (Atardecer, Grafito, Gris suave, OLED, Purgito verde, Lienzo blanco, Océano, Vino, Arena, Niebla), cada uno con su paleta suave para los iconos de la barra lateral, el interruptor Vector/Píxeles, la herramienta elegida y los botones principales. Sin neones.
- **Aspecto por sistema:** vidrio líquido en barras, menús y botones, barra de herramientas nativa y barra de menús en macOS; Mica en Windows; y un mismo juego de iconos en ambos.
- **Papelera** con vistas previas agrupadas y restaurar, solo donde hay algo que mover (y en el lienzo).
- **Herramientas de carpeta** (abrir carpeta, copiar ruta, cambiar ubicación) en el menú *Archivo* y en la barra de menús de Mac.
- **Herramienta de texto** con fuente, tamaño, negrita, cursiva, alineación y color.
- **Tour guiado** en el primer inicio (y desde el menú de la app), y una nota de novedades después de cada actualización.
- **Animaciones** que puedes apagar por completo para PCs modestas.
- **Actualizaciones firmadas y automáticas.**

Las obras y fotos de estas capturas pertenecen a sus autores. Las caras están tapadas a propósito.

![Trazos vectoriales y pinceles de píxeles en capas separadas](docs/images/pixels.png)

![Pantalla de inicio con lienzos, notas y medios](docs/images/home.png)

![Biblioteca](docs/images/library.png)

![Selector de color, capas y navegador integrado](docs/images/color-browser.png)

<img src="docs/images/room.png" alt="Tarjeta de sala compartida" width="311">

## Hacia dónde va el proyecto

Cardomen existe para darle a los artistas una herramienta útil sin mensualidad y sin una máquina pesada. De ahí sale el plan:

- **Multiplataforma:** las versiones para Linux y macOS empiezan ahora. Windows es la más probada.
- **Un servidor privado que puedas alojar tú:** una opción para correr por tu cuenta, por ejemplo con Docker, para que las salas y el compartir funcionen en tu propio servidor.
- **Más idiomas dentro de la app:** hoy la interfaz está en español. El inglés es lo siguiente.
- **Dibujo:** selección rectangular y deformación para capas de píxeles, capas de píxeles compartidas en las salas, y formas y rellenos que se borren por partes.
- **Vista en miniatura:** una vista en vivo, no una foto fija.

Nada de esto tiene fecha. El proyecto no tiene fines de lucro y se aceptan donaciones y recomendaciones. Cardomen no va a agregar almacenamiento en la nube, cuentas que no sean privadas ni IA de pago. Si lo único nuevo por construir fuera eso, el desarrollo se detendría.

## Instalar en Windows

Descarga `setup.exe` de la [última versión](../../releases/latest) y ejecútalo. Se instala solo para tu usuario, sin permisos de administrador.

El instalador no tiene certificado de firma de código, así que Windows puede avisar de un editor desconocido: elige **Más información** y luego **Ejecutar de todas formas**.

Para desinstalar: Configuración > Aplicaciones > Aplicaciones instaladas > Cardomen > Desinstalar. Tus lienzos e imágenes se quedan en `Imágenes\Cardomen`.

La app busca versiones nuevas al abrirse. En **Ajustes** puedes dejar que se descarguen solas o revisar a mano.

## Instalar en Linux

Descarga el `.AppImage` de la [última versión](../../releases/latest), hazlo ejecutable (`chmod +x Cardomen_*.AppImage`) y ábrelo. También se publica un `.deb` para Debian y Ubuntu. El AppImage se actualiza solo; el `.deb` no.

Límites conocidos en Linux por ahora: quitar fondo está desactivado (WebKitGTK no puede cargar el modelo), y en Wayland la vista en miniatura no puede quedarse encima de otras ventanas. En X11 no hay ese límite.

## Instalar en macOS

Descarga el `.dmg` de la [última versión](../../releases/latest), ábrelo y arrastra Cardomen a Aplicaciones. La app no está firmada con un certificado de Apple, así que la primera vez macOS dirá que no puede verificarla: haz clic derecho sobre la app, elige **Abrir** y vuelve a elegir **Abrir**. Si macOS dice que la app está "dañada", ejecuta `xattr -cr /Applications/Cardomen.app` en la Terminal y ábrela otra vez. Funciona en Apple Silicon e Intel, desde macOS 11.

Límites conocidos en macOS por ahora: quitar fondo está desactivado, y la app todavía no se ha probado en una Mac real, así que puede haber detalles sin pulir.

## Compilar desde el código

Necesitas Node.js 20 o más nuevo, Rust (rustup) y Visual Studio Build Tools con "Desarrollo de escritorio con C++".

```sh
npm install
npm run tauri dev
```

Pruebas: `npm test`, `npm run build`, y `cargo test` dentro de `src-tauri`.

## Atajos

| Teclas | Acción |
| --- | --- |
| `V` `P` `X` `E` | Mover, lápiz, lápiz de píxeles, borrador |
| `S` `K` `G` `Z` | Pincel suave, pincel de profundidad, cubeta, zona |
| `I` `C` `B` | Gotero, capas, biblioteca junto al lienzo |
| `F` `0` | Ajustar todo, zoom al 100% |
| `H` `R` | Voltear, girar 90° |
| `Ctrl+T` `N` | Nuevo lienzo, nueva nota |
| `Ctrl+O` `Ctrl+E` | Importar, exportar PNG |
| `Ctrl+L` | Buscar y navegar |

Pulsa `F1` en la app para ver la lista completa.

## Fuentes y derechos de autor

Cardomen no aloja ni distribuye imágenes. Lo que captures de la web sigue sujeto a los derechos de su autor, así que revísalos antes de reutilizar algo.

## Licencia

GPL-3.0-or-later con términos adicionales (crédito y nombre), mira [LICENSE](LICENSE) y [NOTICE.md](NOTICE.md). Nombre y logo: mira [TRADEMARKS.md](TRADEMARKS.md).
