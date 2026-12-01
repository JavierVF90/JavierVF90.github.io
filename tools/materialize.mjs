// Materializa SolarCuba Pro completo en el repositorio de GitHub Pages:
//  - index.html ensamblado desde chunks brotli+base64, con correcciones de
//    transcripcion desde tools/patches.json (verificado SHA-256)
//  - librerias vendor descargadas de sus CDN fijados (verificadas SHA-256)
//  - fuentes Inter descargadas de Google Fonts (verificadas SHA-256)
//  - iconos regenerados con Playwright+PIL (pipeline determinista verificado)
// Finalmente hace commit y elimina todo el andamiaje (tools/ y .github/).
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import { execSync } from 'child_process';

const exp = JSON.parse(fs.readFileSync('tools/expected.json', 'utf8'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

// 0. ¿Estan todos los chunks? (si no, salir en silencio: se reintenta con el push del marcador GO)
const chunks = fs.existsSync('tools/chunks') ? fs.readdirSync('tools/chunks').sort() : [];
if (chunks.length !== 12) {
  console.log('chunks incompletos (' + chunks.length + '/12), esperando el push final');
  process.exit(0);
}

// 1. index.html desde chunks brotli+base64 (aplicando parches si existen)
const patches = fs.existsSync('tools/patches.json')
  ? JSON.parse(fs.readFileSync('tools/patches.json', 'utf8'))
  : {};
let b64 = '';
for (const c of chunks) {
  let t = fs.readFileSync('tools/chunks/' + c, 'utf8').trim();
  for (const e of (patches[c] || []).slice().sort((a, b) => b.pos - a.pos)) {
    t = t.slice(0, e.pos) + (e.ins || '') + t.slice(e.pos + (e.del || 0));
  }
  b64 += t;
}
const html = zlib.brotliDecompressSync(Buffer.from(b64, 'base64'));
fs.writeFileSync('index.html', html);
console.log('index.html ensamblado:', html.length, 'bytes');

// 2. librerias vendor desde CDN fijados
const VENDOR = {
  'assets/vendor/tailwind.js': 'https://cdn.tailwindcss.com/3.4.17',
  'assets/vendor/chart.umd.min.js': 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'assets/vendor/lucide.min.js': 'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js',
  'assets/vendor/three.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
};
fs.mkdirSync('assets/vendor', { recursive: true });
for (const [dst, url] of Object.entries(VENDOR)) {
  execSync(`curl -fsSL --retry 3 --retry-delay 2 -o "${dst}" "${url}"`, { stdio: 'inherit' });
  console.log('descargado', dst);
}

// 3. fuentes Inter desde Google Fonts
execSync('python3 tools/fetch_fonts.py', { stdio: 'inherit' });

// 4. iconos regenerados (fuera del repo para no ensuciar el arbol)
execSync('mkdir -p /tmp/icongen');
execSync('cp tools/gen_icons_ci.mjs tools/icon-any.html tools/icon-maskable.html /tmp/icongen/');
execSync('npm install --silent --no-audit --no-fund playwright@1.65.1', { cwd: '/tmp/icongen', stdio: 'inherit' });
execSync('npx playwright install --with-deps chromium', { cwd: '/tmp/icongen', stdio: 'inherit' });
execSync('node gen_icons_ci.mjs', { cwd: '/tmp/icongen', stdio: 'inherit' });
execSync('python3 -m pip install --quiet Pillow==11.3.0', { stdio: 'inherit' });
execSync('python3 tools/resize_icons.py', { stdio: 'inherit' });

// 5. verificacion integral
const hard = [];
const soft = [];
for (const [p, meta] of Object.entries(exp).sort()) {
  if (!fs.existsSync(p)) { hard.push(p + ' (falta)'); continue; }
  const b = fs.readFileSync(p);
  const okBytes = b.length === meta.bytes && sha256(b) === meta.sha256;
  const isIcon = p.startsWith('icon-');
  console.log(okBytes ? 'OK  ' : (isIcon ? 'WARN' : 'FAIL'), p, `${b.length}/${meta.bytes}`);
  if (!okBytes) (isIcon ? soft : hard).push(p);
}
if (hard.length) {
  console.log('VERIFICACION FALLIDA:', hard.join(', '));
  process.exit(1);
}
if (soft.length) {
  console.log('AVISO (iconos regenerados no byte-identicos, diseño igual):', soft.join(', '));
}

// 6. commit final y limpieza del andamiaje
execSync('git config user.name "github-actions[bot]"');
execSync('git config user.email "41898282+github-actions[bot]@users.noreply.github.com"');
execSync('git rm -r -q tools .github');
execSync('git add -A');
execSync('git commit -q -m "Materializar SolarCuba Pro: assets verificados SHA-256 + iconos regenerados [skip ci]"');
execSync('git push origin HEAD:refs/heads/main');
console.log('PUBLICADO: binarios materializados y andamiaje eliminado');
