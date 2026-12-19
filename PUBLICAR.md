# Publicar la web de Cardomen en GitHub Pages (gratis)

Esta carpeta es el sitio completo: copia TODO su contenido a la raíz de una rama del repositorio.

1. En GitHub, en el repositorio `renasarenasalt/cardomen`, crea una rama nueva (por ejemplo `gh-pages`) o usa una carpeta `/docs`.
   Aviso: `docs/` ya existe en el repositorio con las capturas del README, así que lo más limpio es la rama `gh-pages`.
2. Sube a esa rama `index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `.nojekyll`, `css/` y `assets/`.
3. Ve a Settings > Pages > Build and deployment > Source: "Deploy from a branch", rama `gh-pages`, carpeta `/ (root)`. Guarda.
4. En uno o dos minutos la web estará en https://renasarenasalt.github.io/cardomen/

Si cambias el nombre de usuario, el repositorio o usas un dominio propio, reemplaza `https://renasarenasalt.github.io/cardomen/` en `index.html` (canonical, og:url, og:image, twitter:image y JSON-LD), `robots.txt` y `sitemap.xml`. En `404.html` cambia también la base `/cardomen/`.
