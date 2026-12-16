# Cardomen

Tu mesa de referencias: un canvas sin limites para juntar imagenes, dibujar encima y tener todo a mano. Sin nube: se guarda en tu PC o como enlaces.

![Pantalla de bienvenida de Cardomen](docs/bienvenida.png)

> En desarrollo. Descarga el instalador (`setup.exe`) de la ultima version en [Releases](../../releases/latest).

## Instalar (Windows)
Descarga el `setup.exe` de la [ultima version](../../releases/latest) y abrelo. Se instala solo para tu usuario, sin permisos de administrador.

Windows puede avisar que el editor es desconocido, porque el instalador no tiene certificado de firma de codigo: "Mas informacion" y "Ejecutar de todas formas".

**Desinstalar:** Configuracion > Aplicaciones > Aplicaciones instaladas > Cardomen > Desinstalar. Tus canvas e imagenes se quedan en `Imagenes\Cardomen\`.

## Actualizaciones
La app busca versiones nuevas al abrirse. En **Ajustes** puedes elegir que se descarguen solas, o buscarlas a mano. Cada actualizacion va firmada y se instala cuando pulsas "Reiniciar".

## Publicar una version nueva
Cada subida a `main` compila el instalador y publica la version `0.1.N`.

La llave que firma las actualizaciones se crea una sola vez con `LLAVE.bat`. Guarda una copia de `%USERPROFILE%\.tauri\cardomen.key`: sin ella las apps ya instaladas no aceptan mas actualizaciones.

## Que hace
- **Inicio:** canvas, notas, paletas, imagenes, videos y audio. Todo se puede arrastrar sobre otra cosa: a carpetas, a un canvas o a la biblioteca.
- **Canvas:** lapiz vectorial y de pixeles, formas y flechas que se pegan, texto, capas, selector de color, quitar fondo.
- **Buscar:** navegador integrado con captura de imagenes y tableros.
- **Sala compartida:** conexion directa y cifrada con un codigo de 8 numeros.
- **Temas:** en Ajustes.

## Desarrollo
Requisitos: Node.js 20+, Rust (rustup) y Visual Studio Build Tools con "Desarrollo para el escritorio con C++".

    npm install
    npm run tauri dev

Pruebas: `npm test`, `npm run build` y `cargo test` en `src-tauri`. Licencia: GPL-3.0-or-later.
