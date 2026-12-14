"""Selva, second pass: the five plants with depth, the ground plants of the forest floor and the
underside of the orbifolia leaf.

Run from the site folder:  python3 assets/make_plants.py
Every drawing is seeded, so the files come back identical. Standard library only.

Each plant is two files with the same viewBox, stacked by the page:
  pot-<name>.svg     the pot, its soil and its soft contact shadow on the floor (never moves)
  plant-<name>.svg   the foliage (sways, and leans toward the pointer's light)
Each leaf has three tones (a mid body, a dark half on the side away from the light, a light midrib
and sheen) and casts a small cut-paper shadow on the leaves behind it.
"""
import math
import random

from make_art import (f, pt, rot, leaf_path, smooth_closed, bez, bez_ang, path, stroke, write)

SHADOW = '#0A1A10'


def svg(w, h, body, defs=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">'
            '%s%s</svg>\n' % (w, h, w, h, ('<defs>' + defs + '</defs>') if defs else '', body))


def leaf_half(base, ang, length, width, shape=0.5, tip=0.0, side=-1):
    """One half of a leaf_path outline (side -1 left of the midrib, +1 right), closed on the rib."""
    n = max(4, min(14, int(length / 11)))
    pts = []
    for i in range(n + 1):
        t = i / n
        if t < shape:
            w = math.sin((t / shape) * math.pi / 2) ** 0.9
        else:
            w = math.cos(((t - shape) / (1 - shape)) * math.pi / 2) ** (0.85 + tip)
        pts.append((t * length, side * w * width))
    pts = [rot(p, ang) for p in pts]
    pts = [(p[0] + base[0], p[1] + base[1]) for p in pts]
    d = 'M' + pt(pts[0])
    for p in pts[1:]:
        d += 'L' + pt(p)
    return d + 'Z'


def leaf3(base, ang, length, width, tones, shape=0.5, tip=0.0, light_side=None, sheen=True, shadow=True):
    """A leaf in three tones with its own shadow. tones = (dark, mid, light).
    The light comes from the upper left: the half facing down-right is the dark one."""
    dark, mid, light = tones
    out = ''
    if shadow:
        sb = (base[0] + length * 0.05 + 4, base[1] + length * 0.07 + 5)
        out += path(leaf_path(sb, ang, length, width, shape, tip), SHADOW, ' opacity=".22"')
    out += path(leaf_path(base, ang, length, width, shape, tip), mid)
    if light_side is None:
        # pick the half whose normal points away from the upper-left light
        nx, ny = -math.sin(ang), math.cos(ang)
        light_side = -1 if (nx * -0.6 + ny * -0.8) > 0 else 1
    out += path(leaf_half(base, ang, length, width, shape, tip, side=-light_side), dark, ' opacity=".8"')
    tipp = (base[0] + math.cos(ang) * length * 0.92, base[1] + math.sin(ang) * length * 0.92)
    out += stroke('M%s L%s' % (pt(base), pt(tipp)), light, max(1.2, width * 0.09), ' opacity=".75"')
    if sheen and length > 26:
        sb = (base[0] + math.cos(ang) * length * 0.22, base[1] + math.sin(ang) * length * 0.22)
        sb = rot((sb[0], sb[1] - width * 0.38 * light_side), 0)
        out += path(leaf_path(sb, ang, length * 0.42, width * 0.13, shape=0.5), light, ' opacity=".45"')
    return out


def pot_svg(W, H, cx, top, w, h, tones, kind='taper', basket=False):
    """Pot with three tones, a rim, the soil and a soft shadow on the floor."""
    body_c, shade_c, light_c = tones
    bw = w * (0.76 if kind == 'taper' else 0.94)
    defs = ('<radialGradient id="cs"><stop offset="0" stop-color="%s" stop-opacity=".42"/>'
            '<stop offset=".6" stop-color="%s" stop-opacity=".16"/><stop offset="1" stop-color="%s" stop-opacity="0"/>'
            '</radialGradient>' % (SHADOW, SHADOW, SHADOW))
    out = '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="url(#cs)"/>' % (f(cx + w * 0.12), f(top + h), f(w * 0.95), f(w * 0.13))
    d = 'M%s %sL%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (
        f(cx - w / 2), f(top), f(cx + w / 2), f(top),
        f(cx + w / 2), f(top + h * 0.7), f(cx + bw / 2), f(top + h),
        f(cx - bw / 2), f(top + h), f(cx - w / 2), f(top + h * 0.7), f(cx - w / 2), f(top))
    out += path(d, body_c)
    # the shade: right 40 % of the body
    out += path('M%s %sL%s %sQ%s %s %s %sL%s %sZ' % (
        f(cx + w * 0.1), f(top), f(cx + w / 2), f(top), f(cx + w / 2), f(top + h * 0.7),
        f(cx + bw / 2), f(top + h), f(cx + bw * 0.06), f(top + h)), shade_c, ' opacity=".85"')
    # a light band on the left
    out += path('M%s %sL%s %sL%s %sL%s %sZ' % (
        f(cx - w * 0.36), f(top + h * 0.1), f(cx - w * 0.26), f(top + h * 0.1),
        f(cx - bw * 0.2), f(top + h * 0.92), f(cx - bw * 0.3), f(top + h * 0.92)), light_c, ' opacity=".55"')
    if basket:
        for j in range(8):
            y = top + h * (0.14 + j * 0.105)
            out += stroke('M%s %sL%s %s' % (f(cx - w / 2 + j * 1.6), f(y), f(cx + w / 2 - j * 1.6), f(y)),
                          shade_c, 2.2, ' opacity=".55"')
    out += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (
        f(cx - w / 2 - 5), f(top - 3), f(w + 10), f(h * 0.11), f(h * 0.04), light_c)
    out += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" opacity=".6"/>' % (
        f(cx + w * 0.14), f(top - 3), f(w * 0.36 + 5), f(h * 0.11), f(h * 0.04), shade_c)
    out += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#2B2018"/>' % (f(cx), f(top + 1), f(w / 2 - 3), f(h * 0.04))
    return svg(W, H, out, defs)


# ----------------------------------------------------------------- the five plants

def zz():
    r = random.Random(11)
    W, H = 600, 800
    cx, base = 300, 600
    tones = [('#0F2E1B', '#1F4D2D', '#7FB06A'), ('#12351F', '#265A35', '#8CC077'), ('#0D2817', '#1B4429', '#73A563')]
    stems = [(-0.6, 330), (-0.42, 450), (0.46, 380), (-0.22, 520), (0.28, 470), (-0.05, 560), (0.1, 500)]
    body = ''
    for k, (lean, ln) in enumerate(stems):
        p0 = (cx + lean * 40, base)
        p2 = (cx + lean * 420, base - ln)
        p1 = (cx + lean * 120, base - ln * 0.55)
        body += stroke('M%s Q%s %s' % (pt((p0[0] + 4, p0[1])), pt((p1[0] + 4, p1[1] + 6)), pt((p2[0] + 4, p2[1] + 6))),
                       SHADOW, 9 - k * 0.4, ' opacity=".2"')
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#3D5A2A', 8 - k * 0.4)
        body += stroke('M%s Q%s %s' % (pt((p0[0] - 2, p0[1])), pt((p1[0] - 2, p1[1])), pt((p2[0] - 2, p2[1]))),
                       '#7C9A4A', 2, ' opacity=".6"')
        pairs = 7 + r.randint(0, 2)
        for i in range(pairs):
            t = 0.26 + 0.72 * i / pairs
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            size = 44 + 16 * math.sin(t * math.pi)
            for side in (-1, 1):
                la = a + side * (0.95 - 0.35 * t)
                body += leaf3(b, la, size, size * 0.36, tones[(i + k + (side > 0)) % 3], shape=0.45)
        tip = bez(p0, p1, p2, 1)
        body += leaf3(tip, bez_ang(p0, p1, p2, 1), 46, 16, tones[k % 3])
    return svg(W, H, body)


def calathea():
    W, H = 760, 800
    cx, base = 380, 560
    leaves = [(-1.1, 250, 70), (0.9, 245, 70), (-0.7, 300, 78), (0.5, 290, 78), (-0.3, 345, 84), (0.12, 330, 86),
              (-0.15, 205, 66), (0.32, 200, 64)]
    body = ''
    for k, (spread, ln, sz) in enumerate(leaves):
        p0 = (cx + spread * 18, base)
        p2 = (cx + spread * 175, base - ln)
        p1 = (cx + spread * 70, base - ln * 0.6)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#5D7B3E', 4)
        a = bez_ang(p0, p1, p2, 1) + spread * 0.25
        d = leaf_path(p2, a, sz * 2.0, sz * 0.86, shape=0.46, tip=0.25)
        sh = leaf_path((p2[0] + 8, p2[1] + 12), a, sz * 2.0, sz * 0.86, shape=0.46, tip=0.25)
        body += path(sh, SHADOW, ' opacity=".2"')
        gid = 'cal%d' % k
        body += path(d, '#6E9A55')
        body += '<clipPath id="%s"><path d="%s"/></clipPath><g clip-path="url(#%s)">' % (gid, d, gid)
        for s in range(1, 10):
            t = s / 10.0
            c = (p2[0] + math.cos(a) * sz * 2 * t, p2[1] + math.sin(a) * sz * 2 * t)
            for side in (-1, 1):
                q = rot((c[0] + sz, c[1]), a + side * (math.pi / 2 - 0.55), c)
                m = rot((c[0] + sz * 0.5, c[1] + side * sz * 0.08), a + side * (math.pi / 2 - 0.4), c)
                body += stroke('M%s Q%s %s' % (pt(c), pt(m), pt(q)), '#D3E4BE', 5.5 * (1 - abs(t - 0.5)) + 1.4,
                               ' opacity=".9"')
        # the dark half, over the stripes, so the stripes darken too
        body += path(leaf_half(p2, a, sz * 2.0, sz * 0.86, 0.46, 0.25, side=1 if spread < 0 else -1), '#1F3D22', ' opacity=".38"')
        body += '</g>'
        tipp = (p2[0] + math.cos(a) * sz * 2, p2[1] + math.sin(a) * sz * 2)
        body += stroke('M%s L%s' % (pt(p2), pt(tipp)), '#3F6530', 3)
        body += stroke('M%s L%s' % (pt((p2[0] - 2, p2[1] - 2)), pt((tipp[0] - 2, tipp[1] - 2))), '#E3EFD0', 1.2, ' opacity=".7"')
    return svg(W, H, body)


def pothos(part):
    r = random.Random(5)
    W, H = 600, 800
    cx, top = 300, 200
    tones = [('#2E5F27', '#4F8B3F', '#B9D99A'), ('#36692C', '#5E9A49', '#C6E2A6'), ('#284F22', '#467E38', '#A9CD8A')]

    def heart(b, ang, s, tn):
        out = leaf3(b, ang, s, s * 0.44, tn, shape=0.32, tip=0.2)
        for i in range(3):
            t = r.uniform(0.2, 0.8)
            q = (b[0] + math.cos(ang) * s * t + r.uniform(-6, 6), b[1] + math.sin(ang) * s * t)
            out += path(leaf_path(q, ang + r.uniform(-1.2, 1.2), s * r.uniform(0.18, 0.32), s * 0.05, shape=0.5),
                        '#F1EED2', ' opacity=".85"')
        return out
    body = ''
    if part == 'vines':
        vines = [(-120, 470, -0.5), (-45, 560, -0.2), (60, 520, 0.25), (140, 380, 0.55), (-180, 300, -0.8)]
        for k, (dx, ln, lean) in enumerate(vines):
            p0 = (cx + dx * 0.4, top + 100)
            p1 = (cx + dx * 1.1, top + 150)
            p2 = (cx + dx * 1.2 + lean * 60, top + 100 + ln)
            body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#6B8A3A', 3.2)
            n = int(ln / 44)
            for i in range(n):
                t = (i + 0.6) / n
                b = bez(p0, p1, p2, t)
                a = bez_ang(p0, p1, p2, t)
                side = -1 if i % 2 else 1
                body += heart(b, a + side * 1.1, 58 - 14 * t, tones[(i + k) % 3])
    else:
        for i in range(13):
            a = -math.pi / 2 + (i - 6) * 0.27
            b = (cx + (i - 6) * 9, top + 96)
            body += heart(b, a, 96 + (6 - abs(i - 6)) * 8, tones[i % 3])
    return svg(W, H, body)


def kentia():
    W, H = 840, 900
    cx, base = 420, 690
    fronds = [(-1.25, 400, 0), (1.0, 420, 0), (-0.85, 520, 1), (0.62, 520, 1), (-0.62, 420, 0), (0.4, 450, 0),
              (-0.45, 600, 2), (0.25, 600, 2), (-0.1, 640, 2)]
    tones = [('#173F22', '#245A31', '#5E9C5E'), ('#1D4D2A', '#2E6B3B', '#6FAE6A'), ('#24602F', '#3B8048', '#8CC57F')]
    body = ''
    for k, (lean, ln, depth) in enumerate(fronds):
        tn = tones[depth]
        p0 = (cx + lean * 8, base)
        p1 = (cx + lean * 170, base - ln * 0.95)
        p2 = (cx + lean * 300, base - ln * 0.55)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#5B6B33', 4)
        n = 14
        for i in range(n):
            t = 0.2 + 0.8 * i / n
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            ll = 100 * math.sin(math.pi * (0.25 + 0.75 * (t - 0.2) / 0.8)) + 22
            for side in (-1, 1):
                la = a + side * 1.0 + (0.5 if lean * side < 0 else 0.25) * side
                droop = la + (0.45 if math.cos(la) > 0 else -0.45) * (1 if math.sin(la) < 0 else 0.2)
                body += leaf3(b, droop, ll, 7.5, tn, shape=0.35, sheen=False, shadow=(i % 3 == 0))
    return svg(W, H, body)


def lemon():
    r = random.Random(8)
    W, H = 600, 800
    cx, base = 300, 620
    body = ''
    body += stroke('M%s %s C%s %s %s %s %s %s' % (f(cx), f(base), f(cx - 8), f(base - 110), f(cx + 10),
                                                  f(base - 180), f(cx), f(base - 260)), '#5B4530', 14)
    body += stroke('M%s %s C%s %s %s %s %s %s' % (f(cx - 3), f(base), f(cx - 11), f(base - 110), f(cx + 7),
                                                  f(base - 180), f(cx - 3), f(base - 260)), '#8E7253', 3, ' opacity=".7"')
    for a, l in ((-0.9, 110), (-0.35, 150), (0.3, 140), (0.85, 110), (-1.4, 80), (1.3, 84)):
        o = (cx, base - 235)
        e = (o[0] + math.sin(a) * l, o[1] - math.cos(a) * l)
        body += stroke('M%s Q%s %s' % (pt(o), pt(((o[0] + e[0]) / 2 + 14 * a, (o[1] + e[1]) / 2)), pt(e)), '#5B4530', 6)
    tones = [('#173F1E', '#2A5F2F', '#6FA868'), ('#1F4E25', '#3B7B3E', '#86BE78'), ('#2C6331', '#4A8A45', '#A3D08F')]
    cy = base - 350
    items = []
    for i in range(190):
        ang = r.uniform(0, math.tau)
        rr = 175 * math.sqrt(r.random())
        p = (cx + math.cos(ang) * rr * 1.08, cy + math.sin(ang) * rr * 0.78)
        items.append((p[1], p))
    items.sort()
    for _, p in items:
        a = r.uniform(0, math.tau)
        # leaves higher in the crown catch more light
        lvl = 2 if p[1] < cy - 50 else (1 if p[1] < cy + 50 else 0)
        body += leaf3(p, a, r.uniform(36, 50), r.uniform(11, 14), tones[lvl], shape=0.45, sheen=False,
                      shadow=(r.random() < 0.6))
    for i in range(9):
        ang = r.uniform(0, math.tau)
        rr = 150 * math.sqrt(r.uniform(0.2, 1))
        p = (cx + math.cos(ang) * rr, cy + math.sin(ang) * rr * 0.75 + 16)
        body += '<ellipse cx="%s" cy="%s" rx="19" ry="16" fill="%s" opacity=".25"/>' % (f(p[0] + 4), f(p[1] + 6), SHADOW)
        body += '<ellipse cx="%s" cy="%s" rx="19" ry="16" fill="#E9B83A"/>' % (f(p[0]), f(p[1]))
        body += '<ellipse cx="%s" cy="%s" rx="15" ry="12" fill="#F6D45A"/>' % (f(p[0] - 3), f(p[1] - 3))
        body += '<ellipse cx="%s" cy="%s" rx="6" ry="4" fill="#FFF4C4" opacity=".85"/>' % (f(p[0] - 7), f(p[1] - 7))
    return svg(W, H, body)


# ----------------------------------------------------------------- forest floor

def ground(lit):
    """A band of low plants on the forest floor, 1600 x 500. lit=False: near-black silhouettes;
    lit=True: the same plants in their colours, shown only where the light falls."""
    r = random.Random(21)
    W, H = 1600, 500
    body = ''
    darkset = [('#030B07', '#06120C', '#0C1E15')]
    litset = [('#2D5A2A', '#4F8B3F', '#B8DB8E'), ('#1F4D2D', '#3B7B3E', '#9FD08A'), ('#3B6B2E', '#6E9A55', '#D3E4BE')]
    for i in range(30):
        x = r.uniform(-40, W + 40)
        kind = r.choice(('fern', 'fern', 'blade', 'round'))
        n = r.randint(4, 8)
        h = r.uniform(110, 260)
        tn = darkset[0] if not lit else litset[i % 3]
        for j in range(n):
            a = -math.pi / 2 + (j - (n - 1) / 2) * r.uniform(0.22, 0.34)
            b = (x + r.uniform(-8, 8), H)
            if kind == 'fern':
                body += leaf3(b, a, h, h * 0.08, tn, shape=0.4, sheen=False, shadow=lit)
            elif kind == 'blade':
                body += leaf3(b, a, h * 0.8, h * 0.13, tn, shape=0.45, sheen=lit, shadow=lit)
            else:
                st = (b[0] + math.cos(a) * h * 0.4, b[1] + math.sin(a) * h * 0.4)
                body += stroke('M%s L%s' % (pt(b), pt(st)), tn[1], 3)
                body += leaf3(st, a, h * 0.42, h * 0.2, tn, shape=0.45, sheen=lit, shadow=lit)
    return svg(W, H, body)


def orb_back():
    """The underside of a Calathea orbifolia: a dusty purple pink with pale veins (600 x 600, the same
    outline as leaf-6.svg)."""
    W, H = 600, 600
    base = (W * 0.5, H * 0.04)
    d = leaf_path(base, math.pi / 2, H * 0.92, W * 0.42, shape=0.48, tip=0.15)
    body = '<clipPath id="ob"><path d="%s"/></clipPath>' % d
    body += path(d, '#B46A86')
    body += '<g clip-path="url(#ob)">'
    body += path(leaf_half(base, math.pi / 2, H * 0.92, W * 0.42, 0.48, 0.15, side=1), '#8E4D69', ' opacity=".7"')
    for s in range(1, 12):
        t = s / 12.0
        cpt = (W * 0.5, H * 0.04 + H * 0.92 * t)
        for side in (-1, 1):
            q = (cpt[0] + side * W * 0.5, cpt[1] - H * 0.16)
            m = (cpt[0] + side * W * 0.2, cpt[1] - H * 0.02)
            body += stroke('M%s Q%s %s' % (pt(cpt), pt(m), pt(q)), '#E7B9C8', 2.4, ' opacity=".8"')
    body += '</g>'
    body += stroke('M%s L%s' % (pt(base), pt((W * 0.5, H * 0.96))), '#F3D3DC', 6)
    return svg(W, H, body)


def dapple():
    """The forest fleck as a mask: a disc of light with leaf shadows cut out of it (evenodd holes),
    400 x 400. Used as a CSS mask on the fleck, so its colour stays a token."""
    r = random.Random(17)
    W = H = 400
    c, R = 200, 196
    d = 'M%s %s A%s %s 0 1 0 %s %s A%s %s 0 1 0 %s %sZ' % (f(c - R), f(c), f(R), f(R), f(c + R), f(c), f(R), f(R), f(c - R), f(c))
    placed = []
    tries = 0
    while len(placed) < 9 and tries < 400:
        tries += 1
        ang = r.uniform(0, math.tau)
        rr = R * math.sqrt(r.uniform(0.05, 0.62))
        p = (c + math.cos(ang) * rr, c + math.sin(ang) * rr)
        ln = r.uniform(70, 120)
        if any(math.hypot(p[0] - q[0], p[1] - q[1]) < (ln + l2) * 0.62 for q, l2 in placed):
            continue
        placed.append((p, ln))
        a = r.uniform(0, math.tau)
        base = (p[0] - math.cos(a) * ln / 2, p[1] - math.sin(a) * ln / 2)
        d += leaf_path(base, a, ln, ln * 0.2, shape=0.45)
    return svg(W, H, '<path d="%s" fill="#000" fill-rule="evenodd"/>' % d)


if __name__ == '__main__':
    write('plant-zz.svg', zz())
    write('pot-zz.svg', pot_svg(600, 800, 300, 594, 210, 160, ('#2C302B', '#171A16', '#4A5047')))
    write('plant-calathea.svg', calathea())
    write('pot-calathea.svg', pot_svg(760, 800, 380, 554, 240, 170, ('#B9CDBC', '#8FAA96', '#DCE8DC')))
    write('plant-pothos.svg', pothos('crown'))
    write('plant-pothos-vines.svg', pothos('vines'))
    write('pot-pothos.svg', pot_svg(600, 800, 300, 236, 210, 120, ('#E9E2D3', '#C2B79F', '#FAF6EC')))
    write('plant-kentia.svg', kentia())
    write('pot-kentia.svg', pot_svg(840, 900, 420, 684, 290, 190, ('#C9A777', '#9F7E50', '#E2C79A'), basket=True))
    write('plant-lemon.svg', lemon())
    write('pot-lemon.svg', pot_svg(600, 800, 300, 614, 220, 160, ('#D8CDB8', '#B1A389', '#EEE6D6'), kind='straight'))
    write('ground-dark.svg', ground(False))
    write('ground-lit.svg', ground(True))
    write('leaf-orb-back.svg', orb_back())
    write('dapple.svg', dapple())
