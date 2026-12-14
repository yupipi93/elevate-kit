"""Selva, fifth pass: the descent's masks baked into plain, pre-coloured pictures.

Run from the site folder:  python3 assets/make_flats.py   (needs Pillow for the WebP files)

A CSS mask on a large element that moves with the scroll is re-rasterised by the GPU while it
moves, and on real graphics cards that showed as the whole scene blinking (14 Dec 2026). So the
moving parts of the descent carry no mask any more: each silhouette is a picture already painted
in its colour, one per theme, with the alpha of the old mask. The colours are the --c-far,
--c-mid, --c-near and --c-sun tokens of css/selva.css; change them together.

  layer-{far,mid,near}-{light,dark}.webp   the three forest strips (from mask-*.webp)
  veil-{1,8,4}-{light,dark}.svg            the out-of-focus near leaves (from leaf-*.svg)
  dapple-{light,dark}.svg                  the shrinking sun with its leaf holes (from dapple.svg)
"""
import os
import re

OUT = os.path.dirname(os.path.abspath(__file__))

COLOURS = {
    'light': {'far': '#A2BE68', 'mid': '#4F8A4B', 'near': '#0B1A14', 'sun': '#FFF0BA'},
    'dark': {'far': '#3E5A28', 'mid': '#24452A', 'near': '#040B08', 'sun': '#ECE2AA'},
}


def rgb(hexc):
    return tuple(int(hexc[i:i + 2], 16) for i in (1, 3, 5))


def recolour_svg(src, dst, colour):
    """Every paint in the drawing becomes one colour; opacity and shape stay, so the alpha the
    old mask used is exactly the alpha of the new picture."""
    with open(os.path.join(OUT, src)) as fh:
        text = fh.read()
    text = re.sub(r'(fill|stroke)="#[0-9A-Fa-f]{3,8}"', lambda m: '%s="%s"' % (m.group(1), colour), text)
    with open(os.path.join(OUT, dst), 'w') as fh:
        fh.write(text)


def tint_webp(src, dst, colour):
    from PIL import Image
    alpha = Image.open(os.path.join(OUT, src)).convert('RGBA').getchannel('A')
    im = Image.new('RGBA', alpha.size, rgb(colour) + (255,))
    im.putalpha(alpha)
    im.save(os.path.join(OUT, dst), 'WEBP', quality=82, alpha_quality=90, method=6)


def main():
    for theme, c in COLOURS.items():
        for name in ('far', 'mid', 'near'):
            tint_webp('mask-%s.webp' % name, 'layer-%s-%s.webp' % (name, theme), c[name])
        for n in (1, 8, 4):
            recolour_svg('leaf-%d.svg' % n, 'veil-%d-%s.svg' % (n, theme), c['near'])
        recolour_svg('dapple.svg', 'dapple-%s.svg' % theme, c['sun'])


if __name__ == '__main__':
    main()
