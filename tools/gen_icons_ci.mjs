// Regenera los iconos PNG 1024 de SolarCuba Pro (ejecutar en /tmp/icongen).
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 1100 }, deviceScaleFactor: 1 });

await page.goto('file:///tmp/icongen/icon-any.html');
(await page.$('#icon')).screenshot({ path: '/tmp/icongen/any-1024.png', omitBackground: true });

await page.goto('file:///tmp/icongen/icon-maskable.html');
(await page.$('#icon')).screenshot({ path: '/tmp/icongen/maskable-1024.png' });

await browser.close();
console.log('iconos 1024 regenerados');
