"""Render the two forest-floor SVGs from make_plants.py to WebP (2400 x 750) with headless Chrome:
a 334 KB SVG under a moving mask took 20 to 27 s per screenshot in software rendering.
Run from anywhere after make_plants.py: python3 assets/raster_ground.py; then delete the SVGs."""
import importlib.util, base64, io
from PIL import Image
import os
KIT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
spec = importlib.util.spec_from_file_location('check', KIT + '/tools/check.py')
C = importlib.util.module_from_spec(spec); spec.loader.exec_module(C)
A = KIT + '/examples/selva/assets'
t = C.Target(KIT + '/examples/selva', port=8341)
with t, C.Browser('/usr/bin/google-chrome', timeout=300) as b:
    C.enable_domains(b)
    b.call('Emulation.setDeviceMetricsOverride', width=1600, height=500, deviceScaleFactor=1.5, mobile=False)
    b.call('Emulation.setDefaultBackgroundColorOverride', color={'r': 0, 'g': 0, 'b': 0, 'a': 0})
    for name in ('ground-dark', 'ground-lit'):
        b.navigate(t.url.rsplit('/', 1)[0] + '/assets/' + name + '.svg')
        b.wait_load(30)
        b.settle(800, frames=False)
        r = b.call('Page.captureScreenshot', timeout=120, format='png', captureBeyondViewport=False)
        im = Image.open(io.BytesIO(base64.b64decode(r['data']))).convert('RGBA')
        print(name, im.size, im.getpixel((5, 5)))
        im.save(A + '/' + name + '.webp', 'WEBP', quality=82, method=6)
