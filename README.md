# GRICE METHOD 0.2

Prototipo web de compresión de video local en navegador, pensado primero para Android/Chrome.

## Privacidad
- El archivo de video seleccionado se procesa en el navegador.
- Esta aplicación no contiene código para subir videos a un servidor de GRICE.
- La primera carga descarga la interfaz/motor FFmpeg desde dependencias web/CDN. Por eso requiere conexión.
- No es una app completamente offline todavía.

## Requisitos
- Node.js 20 o superior.
- Chrome/Chromium moderno.
- Conexión a internet para instalar dependencias y descargar el core de FFmpeg.

## Ejecutar para pruebas
```bash
npm install
npm run dev -- --host 0.0.0.0
```
Abre la URL HTTPS o la dirección local que indique Vite. Para probar en el teléfono y otro dispositivo de la misma red, usa un entorno de desarrollo seguro o despliega la carpeta compilada en un hosting estático HTTPS.

## Compilar
```bash
npm run build
npm run preview
```
La salida lista para alojar queda en `dist/`.

## Publicar
Publica el contenido de `dist/` en un hosting estático que entregue HTTPS. No abras `index.html` como `file://`: los navegadores restringen los Web Workers desde el origen `null`, que fue la causa del error de GRICE 0.1.

## Límites importantes
- FFmpeg.wasm es un codificador por software en WebAssembly; puede ser lento y consumir mucha memoria en teléfonos.
- No se puede prometer que procese videos de cualquier duración/tamaño en cualquier Android.
- Algunos formatos/códecs de entrada pueden no estar incluidos en el core FFmpeg seleccionado.
- GRICE no puede evitar la recompresión que aplique TikTok u otra plataforma.
- Esta versión usa un core de un solo hilo para priorizar compatibilidad; no requiere SharedArrayBuffer/COOP/COEP.


## Publicar gratis en GitHub Pages (desde una computadora es más sencillo)
1. Crea un repositorio nuevo en GitHub, por ejemplo `grice-method`.
2. Extrae este ZIP y sube el CONTENIDO del proyecto al repositorio (incluye la carpeta oculta `.github/workflows/deploy.yml`).
3. En GitHub abre Settings → Pages y elige **GitHub Actions** como Source.
4. Abre la pestaña Actions y espera a que el flujo **Deploy GRICE METHOD to GitHub Pages** termine correctamente.
5. GitHub mostrará la dirección HTTPS del sitio en Settings → Pages.

El `vite.config.js` usa `base: './'` para rutas relativas en el sitio compilado.
