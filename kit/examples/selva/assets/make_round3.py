"""Selva, third pass: the drawings added after the second creativity audit.

Run from the site folder:  python3 assets/make_round3.py
Seeded and standard library only, so the files come back identical.

  leaf-orb-face.svg   the striped face of the orbifolia, drawn round so the flood stays round:
                      silver-green bands along the lateral veins, a dark half away from the light,
                      a darker midrib, a curl at the upper edge and a pink rim (the underside showing)
  skyline-far.svg     Manchester seen from the balcony, as two masks (the page colours them):
  skyline-near.svg    mill chimneys, a viaduct of brick arches, terraced roofs with chimney pots,
                      a warehouse block with a water tower, a spire and a crane
"""
import math
import os
import random

OUT = os.path.dirname(os.path.abspath(__file__))


def f(x):
    return '%d' % round(x)


def fp(x):
    return ('%.1f' % x).rstrip('0').rstrip('.')


def write(name, text):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(text)
    print('%-22s %6d bytes' % (name, len(text)))


# ------------------------------------------------------------------ the orbifolia face
def orb_face():
    W = 600
    C = 300
    R = 296
    # the leaf: a near circle with a short tip at the top, all inside the round flood shape
    pts = []
    n = 72
    for i in range(n):
        a = -math.pi / 2 + i * 2 * math.pi / n
        tip = math.exp(-((a + math.pi / 2) ** 2) / 0.02) * 0.0
        r = R * (0.99 + 0.008 * math.cos(2 * (a + math.pi / 2)) + tip)
        pts.append((C + math.cos(a) * r, C + math.sin(a) * r * 0.985))
    outline = 'M' + ' L'.join('%s %s' % (fp(x), fp(y)) for x, y in pts) + 'Z'
    deep, band, silver, rib, shade, sheen, pink = ('#3C6A45', '#5E8F5F', '#BCD2B2', '#2A4C32',
                                                   '#22402A', '#E4EEDC', '#D9809B')
    body = ['<defs><clipPath id="lf"><path d="%s"/></clipPath>'
            '<radialGradient id="lt" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".22"/>'
            '<stop offset=".55" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
            '<linearGradient id="dk" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="%s" stop-opacity="0"/>'
            '<stop offset="1" stop-color="%s" stop-opacity=".55"/></linearGradient></defs>' % (outline, shade, shade)]
    body.append('<path d="%s" fill="%s"/>' % (outline, deep))
    g = ['<g clip-path="url(#lf)">']
    # lateral veins: from the midrib out to the margin, curving up; a broad pale band rides each one
    top, bot = 20, 588
    k = 10
    for side in (-1, 1):
        for i in range(k):
            t = (i + 0.6) / (k + 0.4)
            y0 = bot - t * (bot - top) * 0.96
            x0 = C
            reach = R * 1.15
            ang = math.radians(-28 - 10 * t)
            x1 = C + side * reach * math.cos(ang) * 0.55
            y1 = y0 + reach * math.sin(ang) * 0.55 - 30
            x2 = C + side * reach * math.cos(ang)
            y2 = y0 + reach * math.sin(ang) * 0.9 - 40
            d = 'M%s %s Q%s %s %s %s' % (f(x0), f(y0), f(x1), f(y1), f(x2), f(y2))
            w = 30 - 10 * abs(t - 0.45)
            g.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (d, band, f(w * 1.7)))
            g.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" opacity=".9"/>' % (d, silver, f(w)))
            g.append('<path d="%s" fill="none" stroke="%s" stroke-width="3" opacity=".55"/>' % (d, rib))
    # the dark half away from the upper-left light, and the light on the near half
    g.append('<rect x="0" y="0" width="600" height="600" fill="url(#dk)"/>')
    g.append('<rect x="0" y="0" width="600" height="600" fill="url(#lt)"/>')
    # midrib: dark groove with a pale ridge beside it
    g.append('<path d="M300 596 C 296 420 304 220 300 18" fill="none" stroke="%s" stroke-width="14"/>' % rib)
    g.append('<path d="M294 596 C 290 420 298 220 295 22" fill="none" stroke="%s" stroke-width="3" opacity=".5"/>' % sheen)
    # the curl at the upper right edge: the leaf rolls toward the viewer and shows its pink underside
    g.append('<path d="M392 34 C 470 60 540 120 572 196 C 520 170 470 150 430 104 C 410 80 398 58 392 34 Z" fill="%s" opacity=".95"/>' % pink)
    g.append('<path d="M392 34 C 440 70 486 110 572 196" fill="none" stroke="%s" stroke-width="4" opacity=".45"/>' % shade)
    g.append('<path d="M380 44 C 430 90 480 130 556 204 C 500 196 450 170 418 130 C 398 104 386 74 380 44 Z" fill="%s" opacity=".35"/>' % shade)
    # sheen streaks on the lit half
    g.append('<path d="M150 170 C 190 130 240 110 270 104 C 236 140 196 170 150 196 Z" fill="%s" opacity=".35"/>' % sheen)
    g.append('</g>')
    body += g
    # the rim: a thin line of the pink underside all round the edge
    body.append('<path d="%s" fill="none" stroke="%s" stroke-width="7" opacity=".7"/>' % (outline, pink))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s</svg>\n'
            % (W, W, W, W, ''.join(body)))


# ------------------------------------------------------------------ the skyline masks
def skyline(near):
    W, H = 2400, 420
    rnd = random.Random(14 if near else 61)
    shapes = []
    base = H

    def rect(x, y, w, h):
        shapes.append('M%s %sh%sv%sh%sZ' % (f(x), f(y), f(w), f(h), f(-w)))

    if not near:
        # far: towers, a spire, a crane and the long warehouse blocks, flat and pale
        x = 0
        while x < W:
            w = rnd.randint(90, 220)
            h = rnd.randint(120, 260)
            rect(x, base - h, w, h)
            if rnd.random() < 0.3:
                rect(x + w * 0.3, base - h - 40, w * 0.25, 40)
            x += w + rnd.randint(-20, 30)
        # a spire
        shapes.append('M1520 %s L1560 120 L1600 %sZ' % (f(base - 200), f(base - 200)))
        rect(1530, base - 200, 60, 200)
        # a crane
        rect(760, 60, 14, base - 60)
        rect(600, 60, 420, 12)
        shapes.append('M767 60 L700 112 L712 112 L767 72Z')
        rect(980, 72, 4, 90)
        rect(965, 160, 34, 22)
    else:
        # near: a viaduct of brick arches across the whole width, with terraces and mills behind it
        x = 0
        while x < W:
            w = rnd.randint(160, 300)
            h = rnd.randint(70, 150)
            # pitched terrace roof with chimney pots
            shapes.append('M%s %s L%s %s L%s %s L%s %s L%s %sZ' % (
                f(x), f(base), f(x), f(base - h), f(x + w / 2), f(base - h - 46), f(x + w), f(base - h), f(x + w), f(base)))
            for c in range(rnd.randint(1, 3)):
                cx = x + w * (0.2 + 0.6 * rnd.random())
                rect(cx, base - h - 60 - rnd.randint(0, 20), 18, 60)
                rect(cx - 3, base - h - 66, 24, 8)
            x += w
        # two mill chimneys and a mill block with a water tower
        for mx, mh in ((420, 330), (1880, 360)):
            shapes.append('M%s %s L%s %s L%s %s L%s %sZ' % (f(mx - 22), f(base), f(mx - 12), f(base - mh),
                                                          f(mx + 12), f(base - mh), f(mx + 22), f(base)))
            rect(mx - 16, base - mh - 10, 32, 12)
        rect(1100, base - 230, 380, 230)
        rect(1380, base - 290, 70, 60)
        rect(1370, base - 296, 90, 10)
        # the viaduct: a band with round arches cut out (even-odd)
        vt = base - 120
        d = 'M0 %s H%s V%s H0Z' % (f(vt), f(W), f(base))
        ax = 20
        while ax < W:
            d += ' M%s %s V%s A52 52 0 0 1 %s %s V%sZ' % (f(ax), f(base), f(vt + 70), f(ax + 104), f(vt + 70), f(base))
            ax += 150
        shapes.append('|' + d)
    plain = ' '.join(x for x in shapes if not x.startswith('|'))
    holes = ''.join('<path fill-rule="evenodd" d="%s" fill="#000"/>' % x[1:] for x in shapes if x.startswith('|'))
    body = '<path d="%s" fill="#000"/>%s' % (plain, holes)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" '
            'preserveAspectRatio="xMidYMax slice">%s</svg>\n' % (W, H, W, H, body))


if __name__ == '__main__':
    write('leaf-orb-face.svg', orb_face())
    write('skyline-far.svg', skyline(False))
    write('skyline-near.svg', skyline(True))
