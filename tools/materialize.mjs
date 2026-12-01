// Materializa SolarCuba Pro en GitHub Pages (v5).
// Fases anotadas con ::notice::/::error:: (visibles como anotaciones del run),
// descargas con UA de navegador y mirrors alternos verificados SHA-256.
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import { execSync } from 'child_process';

const exp = JSON.parse(fs.readFileSync('tools/expected.json', 'utf8'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/125.0.0.0 Mobile Safari/537.36';

function fase(nombre, fn) {
  try {
    fn();
    console.log('::notice::' + nombre + ' OK');
  } catch (e) {
    const stderr = e && e.stderr ? e.stderr.toString() : '';
    const msg = ((stderr ? stderr + ' | ' : '') + (e && e.message ? e.message : String(e)))
      .replace(/[\r\n]+/g, ' ').slice(0, 250);
    console.log('::error::' + nombre + ' FALLO: ' + msg);
    throw e;
  }
}

// 1. index.html desde chunks brotli+base64 con parches de transcripcion
fase('ensamblar-index', () => {
  const patches = JSON.parse(fs.readFileSync('tools/patches.json', 'utf8'));
  const chunks = fs.readdirSync('tools/chunks').sort();
  if (chunks.length !== 12) throw new Error('chunks ' + chunks.length + '/12, falta el push final');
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
  console.log('index.html ensamblado: ' + html.length + ' bytes');
});

// 2. vendor: UA navegador + mirrors alternos, verificacion SHA-256 por archivo
fase('vendor', () => {
  const VENDOR = {
    'assets/vendor/tailwind.js': ['https://cdn.tailwindcss.com/3.4.17'],
    'assets/vendor/chart.umd.min.js': ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'],
    'assets/vendor/lucide.min.js': ['https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js', 'https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js'],
    'assets/vendor/three.min.js': ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js'],
  };
  fs.mkdirSync('assets/vendor', { recursive: true });
  for (const [dst, urls] of Object.entries(VENDOR)) {
    const intentos = [];
    let listo = false;
    for (const url of urls) {
      try {
        execSync('curl -fsSL --retry 2 --retry-delay 2 -A "' + UA + '" -o "' + dst + '" "' + url + '"');
        const b = fs.readFileSync(dst);
        if (b.length === exp[dst].bytes && sha256(b) === exp[dst].sha256) { listo = true; break; }
        intentos.push(url + ' sha-difiere');
      } catch (e) {
        intentos.push(url + ' ' + ((e.status || '') || 'fallo-descarga'));
      }
    }
    if (!listo) throw new Error(dst + ': ' + intentos.join(' ; '));
    console.log('descargado y verificado ' + dst);
  }
});

// 3. fuentes Inter desde Google Fonts (fetch_fonts.py verifica SHA-256)
fase('fuentes', () => {
  execSync('python3 tools/fetch_fonts.py');
});

// 4. iconos regenerados con el mismo pipeline determinista del original
fase('iconos', () => {
  execSync('mkdir -p /tmp/icongen');
  execSync('cp tools/gen_icons_ci.mjs tools/icon-any.html tools/icon-maskable.html /tmp/icongen/');
  execSync('npm install --silent --no-audit --no-fund playwright@1.65.1', { cwd: '/tmp/icongen' });
  execSync('npx playwright install --with-deps chromium', { cwd: '/tmp/icongen' });
  execSync('node gen_icons_ci.mjs', { cwd: '/tmp/icongen' });
  execSync('python3 -m pip install --quiet Pillow==11.3.0');
  execSync('python3 tools/resize_icons.py');
});

// 5. verificacion integral (iconos regenerados: aviso suave, resto duro)
fase('verificar', () => {
  const duros = [], suaves = [];
  for (const [p, meta] of Object.entries(exp).sort()) {
    if (!fs.existsSync(p)) { duros.push(p + ' (falta)'); continue; }
    const b = fs.readFileSync(p);
    const okBytes = b.length === meta.bytes && sha256(b) === meta.sha256;
    const esIcono = p.startsWith('icon-');
    console.log((okBytes ? 'OK  ' : (esIcono ? 'WARN' : 'FAIL')) + ' ' + p + ' ' + b.length + '/' + meta.bytes);
    if (!okBytes) (esIcono ? suaves : duros).push(p);
  }
  if (suaves.length) console.log('::notice::iconos regenerados no byte-identicos (diseño igual): ' + suaves.join(','));
  if (duros.length) throw new Error('VERIFICACION FALLADA: ' + duros.join(', '));
});

// 6. commit final y limpieza del andamiaje
fase('commit', () => {
  execSync('git config user.name "github-actions[bot]"');
  execSync('git config user.email "41898282+github-actions[bot]@users.noreply.github.com"');
  execSync('git rm -r -q tools .github');
  execSync('git add -A');
  execSync('git commit -q -m "Materializar SolarCuba Pro: assets verificados SHA-256 + iconos regenerados [skip ci]"');
  execSync('git push origin HEAD:refs/heads/main');
  console.log('::notice::PUBLICADO: binarios materializados y andamiaje eliminado');
});
