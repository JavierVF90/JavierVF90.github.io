#!/usr/bin/env python3
"""Descarga los woff2 de Inter (latin y latin-ext) desde Google Fonts y verifica SHA-256."""
import urllib.request, re, hashlib, json, os, sys

UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/125.0.0.0 Mobile Safari/537.36'
CSS_URL = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap'
D = 'assets/fonts'
os.makedirs(D, exist_ok=True)
exp = json.load(open('tools/expected.json'))

req = urllib.request.Request(CSS_URL, headers={'User-Agent': UA})
css = urllib.request.urlopen(req, timeout=60).read().decode()
blocks = re.findall(r'/\*\s*([\w-]+)\s*\*/\s*(@font-face\s*\{[^}]*\})', css)
n = 0
fails = []
for subset, block in blocks:
    if subset not in ('latin', 'latin-ext'):
        continue
    url = re.search(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', block).group(1)
    w = re.search(r'font-weight:\s*(\d+)', block).group(1)
    fname = 'inter-%s-%s.woff2' % (w, subset)
    data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60).read()
    open(os.path.join(D, fname), 'wb').write(data)
    want = exp['assets/fonts/' + fname]['sha256']
    got = hashlib.sha256(data).hexdigest()
    print(fname, len(data), 'OK' if got == want else 'SHA MISMATCH')
    if got != want:
        fails.append(fname)
    n += 1
if fails or n != 10:
    print('FALLO fuentes:', fails, 'descargadas:', n)
    sys.exit(1)
print('10/10 fuentes woff2 verificadas')
