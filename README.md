<p align="center">
  <a href="https://github.com/renasarenasalt/cardomen"><img src="docs/images/app-cardomen.png" alt="Cardomen" width="64" height="64"></a>
&nbsp;&nbsp;
  <a href="https://github.com/renasarenasalt/seetun"><img src="docs/images/app-seetun.png" alt="Seetun" width="64" height="64"></a>
&nbsp;&nbsp;
  <a href="https://ko-fi.com/renasarenas"><img src="docs/images/app-kofi.png" alt="Ko-fi" width="64" height="64"></a>
</p>

<img src="docs/images/banner.png" alt="Cardomen: a reference board for artists" width="100%">

<p align="center">
  <b>English</b> · <a href="README.es.md">Español</a>
</p>

Cardomen is a free, open source reference board for artists. It is a canvas with no edges where you drop images, GIFs, videos and notes, draw over them and keep everything within reach, without opening a full drawing app. There is no cloud: your work stays on your PC, or as links.

Made by [renas](https://github.com/renasarenasalt). Built with Tauri 2, TypeScript, PixiJS and Rust.

![A canvas with references, sketches and extracted colors](docs/images/main.png)

## Features

### Canvas
- **Endless canvas** for images, GIFs, videos, notes and text. Drag and drop or paste anything onto it.
- **Several canvases** in tabs. Closing the last one leaves you on Home or Library.
- **Touchpad support:** two-finger pan, pinch to zoom. The mouse wheel zooms.
- **Notes** with their own panel, and text on the canvas.
- **Export** to image or PDF.

### Drawing
- **Vector or pixels:** a switch next to *Archivo* changes how you draw. Vector strokes stay objects you can move and scale. Pixel layers paint like a traditional drawing app, and you can lift paint to move, scale, rotate and flip it. Both kinds live side by side in separate layers, and you can convert a layer to pixels.
- **Tools:** vector pen, pixel pen, soft brush, depth brush (one soft edge, one solid), eraser that cuts strokes, paint bucket, shapes and arrows that snap, zone selector that keeps paint inside an area. Pen pressure is supported.
- **Layers** with blend modes (multiply, screen, overlay and more), groups, monochrome and flatten.
- **Color:** wheel, hex and opacity, eyedropper, five-color extraction, named palettes.
- **Background removal** that runs on your machine. The model (IS-Net, about 178 MB) is downloaded once and verified.

### Library and browser
- **Library** for images, GIFs, videos, audio, PDFs, notes and palettes, organised in your own folders. It can sit beside the canvas.
- **Built-in browser** to search Google Images or Pinterest and capture what you find, as a file or as a link.
- **Home** with a cover you can customise (an animated background, your own image, GIF or video), a to-do list and your recent canvases.

### Collaboration
- **Shared rooms:** a direct, encrypted peer-to-peer connection with an 8-digit code. The host decides who comes in. Nothing goes through a server.

### Around your desktop
- **Miniature view:** right-click an image, drawing or layer to open it in a small frameless window that stays on top of other apps, even when Cardomen is minimized. Move it, resize it, zoom it, close it from its right-click menu.

### The app itself
- **Three performance modes**, each with its own fish: **Lite** (hopping fish, no heavy effects), **Personalizado** (grey, you pick what stays on) and **Máximo** (every effect). Chosen in *Settings > Appearance*; the fish you pick is also the loading screen.
- **Ten themes** (Atardecer, Grafito, Gris suave, OLED, Purgito verde, Lienzo blanco, Océano, Vino, Arena, Niebla), each with its own muted palette for sidebar icons, the Vector/Pixels switch, the selected tool and primary buttons. No neon.
- **Per-OS look:** liquid-glass bars, menus and buttons plus a native toolbar and a menu bar on macOS, Mica on Windows, and one consistent icon set on both.
- **Trash** with grouped previews and restore, only where there is something to move (and on the canvas).
- **Folder tools** (open folder, copy path, change location) in the *Archivo* menu and the Mac menu bar.
- **Text tool** with font, size, bold, italic, alignment and colour.
- **Guided tour** on first launch (and from the app menu), and a "What's new" note after each update.
- **Animations** you can switch off completely for modest PCs.
- **Signed, automatic updates.**

The artwork and photos in these screenshots belong to their authors. Faces are covered on purpose.

![Vector strokes and pixel brushes on separate layers](docs/images/pixels.png)

![Home screen with canvases, notes and media](docs/images/home.png)

![Library](docs/images/library.png)

![Color picker, layers and the built-in browser](docs/images/color-browser.png)

<img src="docs/images/room.png" alt="Shared room card" width="311">

## Where the project is going

Cardomen exists to give artists a useful tool without a monthly fee or a heavy machine. That shapes the plan:

- **Cross-platform:** Linux and macOS builds are starting now. Windows is the most tested.
- **A private server you can host:** an option you can run yourself, for example with Docker, so rooms and sharing work on your own server.
- **More languages inside the app:** the interface is in Spanish today. English is next.
- **Drawing:** a rectangular selection and distort/warp for pixel layers, pixel layers shared in rooms, and shapes and fills that erase part by part.
- **Miniature view:** a live view, not a snapshot.

None of these have dates. The project is non-profit and donations and suggestions are welcome. Cardomen will not add cloud storage, accounts that are not private, or paid AI. If the only new things left to build were those, development would stop.

## Install on Windows

Download `setup.exe` from the [latest release](../../releases/latest) and run it. It installs for your user only, without administrator rights.

The installer has no code signing certificate, so Windows may warn about an unknown publisher: choose **More info**, then **Run anyway**.

To uninstall: Settings > Apps > Installed apps > Cardomen > Uninstall. Your canvases and images stay in `Pictures\Cardomen`.

The app looks for new versions when it opens. In **Ajustes** you can let them download on their own or check by hand.

## Install on Linux

Download the `.AppImage` from the [latest release](../../releases/latest), make it executable (`chmod +x Cardomen_*.AppImage`) and run it. A `.deb` is also published for Debian and Ubuntu. The AppImage updates itself; the `.deb` does not.

Known limits on Linux for now: background removal is switched off (WebKitGTK cannot load the model), and on Wayland the miniature view cannot stay on top of other windows. X11 has no such limit.

## Install on macOS

Download the `.dmg` from the [latest release](../../releases/latest), open it and drag Cardomen to Applications. The app is not signed with an Apple certificate, so the first time macOS will say it cannot verify it: right-click the app, choose **Open**, then **Open** again. If macOS says the app is "damaged", run `xattr -cr /Applications/Cardomen.app` in Terminal and open it again. It works on Apple Silicon and Intel, from macOS 11.

Known limits on macOS for now: background removal is switched off, and the app has not been tested on a real Mac yet, so expect rough edges.

## Build from source

You need Node.js 20 or newer, Rust (rustup) and Visual Studio Build Tools with "Desktop development with C++".

```sh
npm install
npm run tauri dev
```

Tests: `npm test`, `npm run build`, and `cargo test` inside `src-tauri`.

## Use

| Keys | Action |
| --- | --- |
| `V` `P` `X` `E` | Move, pen, pixel pen, eraser |
| `S` `K` `G` `Z` | Soft brush, depth brush, bucket, zone |
| `I` `C` `B` | Eyedropper, layers, library beside the canvas |
| `F` `0` | Fit everything, zoom to 100% |
| `H` `R` | Flip, rotate 90° |
| `Ctrl+T` `N` | New canvas, new note |
| `Ctrl+O` `Ctrl+E` | Import, export PNG |
| `Ctrl+L` | Search and browse |

Press `F1` in the app for the full list.

## Sources and copyright

Cardomen does not host or distribute images. What you capture from the web stays subject to its author's rights, so check them before reusing anything.

## License

GPL-3.0-or-later with additional terms (credit and name), see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Name and logo: see [TRADEMARKS.md](TRADEMARKS.md).
