import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
<header>
  <div class="eyebrow">LOCAL VIDEO ENCODING</div>
  <h1>GRICE</h1><div class="sub">METHOD · BROWSER EDITION 0.2</div>
</header>
<main>
  <section class="panel">
    <h2>01 / Importar video</h2>
    <label class="drop" for="file"><span class="plus">＋</span><b>Seleccionar un video</b><small>El archivo se procesa en este dispositivo</small></label>
    <input id="file" type="file" accept="video/*">
    <div id="fileInfo" class="fileinfo" hidden></div>
    <video id="preview" controls playsinline hidden></video>
  </section>
  <section class="panel">
    <h2>02 / Configuración GRICE</h2>
    <div class="grid">
      <label>Resolución máxima
        <select id="resolution">
          <option value="2560">Hasta 1440p (lado largo 2560)</option>
          <option value="1920">Hasta 1080p (lado largo 1920)</option>
          <option value="1280">Hasta 720p (lado largo 1280)</option>
          <option value="0">Conservar resolución original</option>
        </select>
      </label>
      <label>FPS
        <select id="fps">
          <option value="source">Conservar FPS / tiempos originales</option>
          <option value="60">60 FPS</option><option value="30">30 FPS</option>
        </select>
      </label>
      <label>Calidad (CRF)
        <select id="crf">
          <option value="18">Muy alta · archivo mayor</option>
          <option value="20" selected>Equilibrada</option>
          <option value="23">Más ligero</option>
        </select>
      </label>
      <label>Velocidad
        <select id="preset">
          <option value="ultrafast">Priorizar velocidad</option>
          <option value="veryfast" selected>Equilibrada para móvil</option>
          <option value="faster">Más compresión, más tiempo</option>
        </select>
      </label>
    </div>
    <p class="hint">GRICE conserva la orientación y proporción del original. No amplía videos pequeños ni fuerza 60 FPS si eliges conservar los originales.</p>
    <button id="run" disabled>COMPRIMIR CON GRICE</button>
    <button id="cancel" class="secondary" disabled>Cancelar proceso</button>
    <div class="progress"><span id="fill"></span></div>
    <p id="status" role="status">Selecciona un video para empezar.</p>
    <div id="result" class="result" hidden></div>
  </section>
  <section class="panel">
    <h2>03 / Privacidad y límites</h2>
    <p>El archivo de video se procesa dentro del navegador y no se envía a un servidor de GRICE. Para iniciar la aplicación se descargan los componentes del motor desde la web, por lo que se necesita conexión a internet.</p>
    <p class="small">Esta versión usa FFmpeg.wasm de un solo hilo. Videos muy grandes pueden superar la memoria disponible del navegador o tardar mucho. Ninguna aplicación web puede garantizar procesar cualquier tamaño en cualquier teléfono. Prueba primero con una copia corta.</p>
  </section>
</main>
<footer>GRICE METHOD · 0.2.0 · Experimental</footer>`;

const $ = id => document.getElementById(id);
const fileInput = $('file');
const runButton = $('run');
const cancelButton = $('cancel');
const statusEl = $('status');
const fill = $('fill');
const result = $('result');
let ffmpeg;
let loaded = false;
let busy = false;
let currentUrl;
let selectedFile;
let aborting = false;

const bytes = n => n < 1048576 ? `${(n/1024).toFixed(1)} KB` : `${(n/1048576).toFixed(1)} MB`;
function say(message) { statusEl.textContent = message; }

fileInput.addEventListener('change', () => {
  selectedFile = fileInput.files?.[0];
  result.hidden = true;
  if (!selectedFile) { runButton.disabled = true; return; }
  $('fileInfo').hidden = false;
  $('fileInfo').textContent = `${selectedFile.name} · ${bytes(selectedFile.size)} · ${selectedFile.type || 'tipo no identificado'}`;
  const preview = $('preview');
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(selectedFile);
  preview.src = currentUrl;
  preview.hidden = false;
  runButton.disabled = false;
  say('Video seleccionado. Ajusta la exportación.');
});

async function loadEngine() {
  if (loaded) return;
  say('Cargando el motor GRICE. La primera carga puede tardar…');
  ffmpeg = new FFmpeg();
  ffmpeg.on('log', ({message}) => {
    // Keep verbose FFmpeg output out of the page; useful for debugging.
    console.debug('[GRICE]', message);
  });
  ffmpeg.on('progress', ({progress}) => {
    if (Number.isFinite(progress)) fill.style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
  });

  // The Vite build bundles FFmpeg's worker as a same-origin asset.
  // Only the WebAssembly core is fetched from the pinned CDN version.
  const coreBase = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
  const coreURL = await toBlobURL(`${coreBase}/ffmpeg-core.js`, 'text/javascript');
  const wasmURL = await toBlobURL(`${coreBase}/ffmpeg-core.wasm`, 'application/wasm');
  await ffmpeg.load({ coreURL, wasmURL });
  loaded = true;
}

runButton.addEventListener('click', async () => {
  if (!selectedFile || busy) return;
  busy = true; aborting = false;
  runButton.disabled = true; cancelButton.disabled = false;
  fill.style.width = '0%'; result.hidden = true;
  const safeExt = (selectedFile.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const inputName = `grice_input.${safeExt}`;
  const outputName = 'GRICE_METHOD.mp4';
  try {
    await loadEngine();
    say('Preparando el archivo local…');
    const inputData = new Uint8Array(await selectedFile.arrayBuffer());
    await ffmpeg.writeFile(inputName, inputData);
    // Release the JS-side reference as soon as FFmpeg has its own copy.
    inputData.fill(0);

    const maxSide = Number($('resolution').value);
    const fps = $('fps').value;
    const crf = $('crf').value;
    const preset = $('preset').value;
    const args = ['-i', inputName, '-map', '0:v:0', '-map', '0:a?'];

    if (maxSide > 0) {
      const w = `if(gte(iw,ih),min(iw,${maxSide}),-2)`;
      const h = `if(gte(iw,ih),-2,min(ih,${maxSide}))`;
      args.push('-vf', `scale=${w}:${h}:flags=lanczos`);
    }
    if (fps !== 'source') args.push('-r', fps);
    args.push(
      '-c:v', 'libx264', '-preset', preset, '-crf', crf,
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k',
      '-movflags', '+faststart', '-sn', '-y', outputName
    );
    say('Comprimiendo en este dispositivo. No cierres la pestaña…');
    const exitCode = await ffmpeg.exec(args);
    if (aborting) throw new Error('Proceso cancelado.');
    if (exitCode !== 0) throw new Error(`FFmpeg terminó con código ${exitCode}.`);
    say('Preparando descarga…');
    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data], {type:'video/mp4'});
    if (currentUrl && currentUrl.startsWith('blob:')) {
      // Keep the preview URL until a new file is selected.
    }
    const outUrl = URL.createObjectURL(blob);
    result.innerHTML = '';
    const title = document.createElement('b');
    title.textContent = 'Compresión terminada';
    const detail = document.createElement('p');
    detail.textContent = `Original: ${bytes(selectedFile.size)} · Resultado: ${bytes(blob.size)}`;
    const link = document.createElement('a');
    link.href = outUrl; link.download = 'GRICE_METHOD.mp4';
    link.textContent = 'Descargar GRICE_METHOD.mp4';
    result.append(title, detail, link);
    result.hidden = false;
    say('Listo. Reproduce el resultado y comprueba imagen y audio.');
    try { await ffmpeg.deleteFile(inputName); await ffmpeg.deleteFile(outputName); } catch {}
  } catch (error) {
    console.error(error);
    say(`No se pudo completar: ${error?.message || error}. Prueba con un archivo más corto o una resolución menor.`);
  } finally {
    busy = false; runButton.disabled = !selectedFile; cancelButton.disabled = true;
  }
});

cancelButton.addEventListener('click', async () => {
  if (!busy || !ffmpeg) return;
  aborting = true;
  say('Solicitando cancelación…');
  try { await ffmpeg.terminate(); } catch {}
  loaded = false;
  busy = false;
  runButton.disabled = !selectedFile;
  cancelButton.disabled = true;
  say('Proceso cancelado. Puedes volver a intentarlo.');
});
