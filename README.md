<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/banner-light.png">
  <img src="docs/images/banner-dark.png" alt="cardomen: a reference board for Windows" width="100%">
</picture>

An open source reference board for artists, built with Tauri, TypeScript and Rust.

Cardomen is a canvas with no edges where you drop images, videos and notes, draw over them and keep everything within reach, without opening a full drawing app. There is no cloud: your work stays on your PC, or as links.

Made by [renas](https://github.com/renasarenasalt).

![A canvas with references, sketches and extracted colors](docs/images/main.png)

## Features

- **Endless canvas** for images, GIFs, videos, notes and text. Drag and drop or paste anything onto it.
- **Vector or pixels:** a switch next to *Archivo* changes how you draw. Vector strokes stay objects you can move and scale; pixel layers paint like a traditional drawing app, with lift-and-transform (move, scale, rotate, flip). Both kinds live side by side in separate layers.
- **Drawing on top:** vector pen, pixel pen, soft brush, a depth brush (one soft edge, one solid), eraser, paint bucket, shapes and arrows that snap. A zone selector keeps paint inside an area.
- **Layers** with blend modes (multiply, screen, overlay and more), grouping, monochrome and flatten.
- **Color:** wheel, hex and opacity, eyedropper, five-color extraction and named palettes.
- **Background removal** that runs on your machine. The model (IS-Net, about 178 MB) is downloaded once and verified.
- **Library** for images, GIFs, videos, audio, PDFs, notes and palettes, organised in your own folders. It can sit beside the canvas.
- **Built-in browser** to search Google Images or Pinterest and capture what you find, as a file or as a link.
- **Shared rooms:** a direct, encrypted peer-to-peer connection with an 8-digit code. The host decides who comes in.
- **Export** to image or PDF.
- **A short guided tour** on first launch (and from the app menu), and an option to turn animations off on modest PCs.
- **Themes**, custom accent colors and automatic, signed updates.

The artwork and photos in these screenshots belong to their authors.

## Status

Early work. Windows only for now, and the interface is in Spanish.

![Vector strokes and pixel brushes on separate layers](docs/images/pixels.png)

![Home screen with canvases, notes and media](docs/images/home.png)

![Library](docs/images/library.png)

![Color picker, layers and the built-in browser](docs/images/color-browser.png)

<img src="docs/images/room.png" alt="Shared room card" width="311">

## Install on Windows

Download `setup.exe` from the [latest release](../../releases/latest) and run it. It installs for your user only, without administrator rights.

The installer has no code signing certificate, so Windows may warn about an unknown publisher: choose **More info**, then **Run anyway**.

To uninstall: Settings > Apps > Installed apps > Cardomen > Uninstall. Your canvases and images stay in `Pictures\Cardomen`.

The app looks for new versions when it opens. In **Ajustes** you can let them download on their own or check by hand.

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

## Releasing

Every push to `main` that changes more than documentation builds the installer and publishes version `0.1.N`. The key that signs updates is created once with `LLAVE.bat`. Keep a copy of `%USERPROFILE%\.tauri\cardomen.key`: without it, installed apps cannot accept further updates.

## Sources and copyright

Cardomen does not host or distribute images. What you capture from the web stays subject to its author's rights, so check them before reusing anything.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
