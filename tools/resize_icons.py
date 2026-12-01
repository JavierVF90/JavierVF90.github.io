#!/usr/bin/env python3
"""Reduce los iconos 1024 regenerados a 512/192 (mismo pipeline que el original)."""
from PIL import Image

jobs = [
    ('/tmp/icongen/any-1024.png', 'icon-512.png', 512),
    ('/tmp/icongen/any-1024.png', 'icon-192.png', 192),
    ('/tmp/icongen/maskable-1024.png', 'icon-maskable-512.png', 512),
    ('/tmp/icongen/maskable-1024.png', 'icon-maskable-192.png', 192),
]
for src, dst, size in jobs:
    im = Image.open(src).convert('RGBA')
    im = im.resize((size, size), Image.LANCZOS)
    im.save(dst, 'PNG', optimize=True)
    print(dst, size, 'OK')
