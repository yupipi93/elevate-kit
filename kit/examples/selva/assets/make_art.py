"""Selva: the procedural art of the page, drawn once into SVG files.

Run from the site folder:  python3 assets/make_art.py
Writes assets/*.svg. Every drawing is seeded, so the files come back identical.
Standard library only. The page never runs this; it only loads the SVG files.
"""
import math
import os
import random

OUT = os.path.dirname(os.path.abspath(__file__))


def f(x):
    return '%d' % round(x)


def pt(p):
    return f(p[0]) + ' ' + f(p[1])


def rot(p, a, o=(0, 0)):
    c, s = math.cos(a), math.sin(a)
    x, y = p[0] - o[0], p[1] - o[1]
    return (o[0] + x * c - y * s, o[1] + x * s + y * c)


def leaf_path(base, ang, length, width, shape=0.5, tip=0.0, asym=0.0):
    """Closed leaf outline. base point, angle (rad, 0 = +x), length, max half width.
    shape moves the widest point (0 base .. 1 tip); tip > 0 makes a drip tip."""
    n = max(4, min(14, int(length / 11)))
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        # width profile: a smooth bump whose peak sits at `shape`
        if t < shape:
            w = math.sin((t / shape) * math.pi / 2) ** 0.9
        else:
            w = math.cos(((t - shape) / (1 - shape)) * math.pi / 2) ** (0.85 + tip)
        w *= width
        x = t * length
        left.append((x, -w * (1 + asym)))
        right.append((x, w * (1 - asym)))
    pts = left + right[::-1]
    pts = [rot(p, ang) for p in pts]
    pts = [(p[0] + base[0], p[1] + base[1]) for p in pts]
    return smooth_closed(pts)


def smooth_closed(pts):
    """Catmull-Rom through points, as cubic beziers, closed."""
    n = len(pts)
    d = 'M' + pt(pts[0])
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(p2)
    return d + 'Z'


def smooth_open(pts):
    d = 'M' + pt(pts[0])
    n = len(pts)
    for i in range(n - 1):
        p0 = pts[i - 1] if i > 0 else pts[i]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < n else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(p2)
    return d


def bez(p0, p1, p2, t):
    a = (1 - t) ** 2
    b = 2 * (1 - t) * t
    c = t * t
    return (a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1])


def bez_ang(p0, p1, p2, t):
    dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0])
    dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])
    return math.atan2(dy, dx)


def svg(w, h, body, defs=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">'
            '%s%s</svg>\n' % (w, h, w, h, ('<defs>' + defs + '</defs>') if defs else '', body))


def path(d, fill, extra=''):
    return '<path d="%s" fill="%s"%s/>' % (d, fill, extra)


def stroke(d, col, w, extra=''):
    return ('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"%s/>'
            % (d, col, f(w), extra))


def write(name, text):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(text)
    print('%-26s %6d bytes' % (name, len(text)))


# ----------------------------------------------------------------- pots

def pot(cx, top, w, h, body, shade, rim, kind='taper'):
    """A glazed pot: body, a shade on the right third, a rim band, a soft foot shadow."""
    bw = w * (0.78 if kind == 'taper' else 0.96)
    out = '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#13241A" opacity=".12"/>' % (
        f(cx), f(top + h + 4), f(w * 0.62), f(w * 0.07))
    d = 'M%s %sL%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ' % (
        f(cx - w / 2), f(top), f(cx + w / 2), f(top),
        f(cx + w / 2), f(top + h * 0.7), f(cx + bw / 2), f(top + h),
        f(cx - bw / 2), f(top + h),
        f(cx - w / 2), f(top + h * 0.7), f(cx - w / 2), f(top))
    out += path(d, body)
    out += '<path d="%s" fill="%s" opacity=".55" clip-path="none"/>' % (
        'M%s %sL%s %sQ%s %s %s %sL%s %sZ' % (
            f(cx + w * 0.16), f(top), f(cx + w / 2), f(top),
            f(cx + w / 2), f(top + h * 0.7), f(cx + bw / 2), f(top + h),
            f(cx + bw * 0.12), f(top + h)), shade)
    out += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (
        f(cx - w / 2 - 4), f(top - 2), f(w + 8), f(h * 0.12), f(h * 0.04), rim)
    out += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#2E2219" opacity=".85"/>' % (
        f(cx), f(top + 1), f(w / 2 - 2), f(h * 0.035))
    return out


# ----------------------------------------------------------------- the five plants

def zz_plant():
    r = random.Random(11)
    W, H = 400, 520
    body = ''
    cx, base = 200, 392
    stems = [(-0.42, 300), (-0.22, 340), (-0.05, 365), (0.1, 330), (0.28, 300), (0.46, 250), (-0.6, 220)]
    darks = ['#1E4A2C', '#245634', '#1B4029', '#2B5F38']
    for k, (lean, ln) in enumerate(stems):
        p0 = (cx + lean * 30, base)
        p2 = (cx + lean * 300, base - ln)
        p1 = (cx + lean * 90, base - ln * 0.55)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#3D5A2A', 5.5 - k * 0.3)
        pairs = 7 + r.randint(0, 2)
        for i in range(pairs):
            t = 0.28 + 0.72 * i / pairs
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            size = 30 + 10 * math.sin(t * math.pi)
            for side in (-1, 1):
                la = a + side * (0.95 - 0.35 * t)
                col = darks[(i + k + (side > 0)) % len(darks)]
                body += path(leaf_path(b, la, size, size * 0.36, shape=0.45), col)
                hl = leaf_path(rot((b[0] + 3, b[1]), 0), la - side * 0.05, size * 0.7, size * 0.09, shape=0.5)
                body += path(hl, '#8FBF7A', ' opacity=".35"')
        tip = bez(p0, p1, p2, 1)
        body += path(leaf_path(tip, bez_ang(p0, p1, p2, 1), 30, 11), darks[k % 4])
    body += pot(cx, base - 6, 150, 112, '#2C302B', '#1A1D19', '#3A3F38')
    return svg(W, H, body)


def calathea():
    W, H = 400, 520
    cx, base = 200, 360
    body = ''
    leaves = [(-1.1, 170, 48), (-0.7, 205, 54), (-0.3, 230, 58), (0.12, 222, 60), (0.5, 196, 54), (0.9, 165, 48),
              (-0.15, 140, 46), (0.32, 136, 44)]
    for k, (spread, ln, sz) in enumerate(leaves):
        p0 = (cx + spread * 12, base)
        p2 = (cx + spread * 150, base - ln)
        p1 = (cx + spread * 50, base - ln * 0.6)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#5D7B3E', 3)
        a = bez_ang(p0, p1, p2, 1) + spread * 0.25
        # a broad, nearly round blade
        d = leaf_path(p2, a, sz * 2.0, sz * 0.86, shape=0.46, tip=0.25)
        gid = 'cal%d' % k
        body += path(d, '#6E9A55')
        # silver stripes: arcs across the blade from the midrib, clipped to the blade
        body += '<clipPath id="%s"><path d="%s"/></clipPath><g clip-path="url(#%s)">' % (gid, d, gid)
        for s in range(1, 9):
            t = s / 9.0
            c = (p2[0] + math.cos(a) * sz * 2 * t, p2[1] + math.sin(a) * sz * 2 * t)
            for side in (-1, 1):
                q = rot((c[0] + sz, c[1]), a + side * (math.pi / 2 - 0.55), c)
                m = rot((c[0] + sz * 0.5, c[1] + side * sz * 0.08), a + side * (math.pi / 2 - 0.4), c)
                body += stroke('M%s Q%s %s' % (pt(c), pt(m), pt(q)), '#C9DDB4', 4.2 * (1 - abs(t - 0.5)) + 1.2,
                               ' opacity=".9"')
        body += '</g>'
        tipp = (p2[0] + math.cos(a) * sz * 2, p2[1] + math.sin(a) * sz * 2)
        body += stroke('M%s L%s' % (pt(p2), pt(tipp)), '#4C7238', 2.2)
    body += pot(cx, base - 4, 170, 122, '#B9CDBC', '#93AE9A', '#CBDCCB')
    return svg(W, H, body)


def pothos():
    r = random.Random(5)
    W, H = 400, 560
    cx, top = 200, 130
    body = ''
    # a floating shelf
    body += '<rect x="40" y="%s" width="320" height="12" rx="3" fill="#B08B64"/>' % f(top + 96)
    body += '<rect x="40" y="%s" width="320" height="5" fill="#8C6A49"/>' % f(top + 103)
    vines = [(-80, 300, -0.5), (-30, 400, -0.2), (40, 370, 0.25), (95, 250, 0.55), (-120, 180, -0.8)]
    def heart(b, ang, s, col, marble):
        # heart shaped leaf: two lobes at the stem end
        out = path(leaf_path(b, ang, s, s * 0.42, shape=0.32, tip=0.2), col)
        for i in range(3):
            t = r.uniform(0.2, 0.8)
            q = (b[0] + math.cos(ang) * s * t, b[1] + math.sin(ang) * s * t)
            q = rot((q[0] + r.uniform(-6, 6), q[1]), 0)
            out += path(leaf_path(q, ang + r.uniform(-1.2, 1.2), s * r.uniform(0.18, 0.32),
                                  s * 0.05, shape=0.5), marble, ' opacity=".85"')
        return out
    for k, (dx, ln, lean) in enumerate(vines):
        p0 = (cx + dx * 0.4, top + 70)
        p1 = (cx + dx * 1.1, top + 110)
        p2 = (cx + dx * 1.2 + lean * 40, top + 70 + ln)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#6B8A3A', 2.4)
        n = int(ln / 34)
        for i in range(n):
            t = (i + 0.6) / n
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            side = -1 if i % 2 else 1
            col = ['#4F8B3F', '#5E9A49', '#467E38'][(i + k) % 3]
            body += heart(b, a + side * 1.1, 40 - 10 * t, col, '#EDEBCF')
    # crown of leaves above the pot
    for i in range(9):
        a = -math.pi / 2 + (i - 4) * 0.32
        b = (cx + (i - 4) * 6, top + 62)
        body += heart(b, a, 44 + (4 - abs(i - 4)) * 4, ['#4F8B3F', '#5E9A49'][i % 2], '#EDEBCF')
    body += pot(cx, top + 30, 120, 68, '#E9E2D3', '#CFC5B2', '#F3EDE1')
    return svg(W, H, body)


def kentia():
    r = random.Random(3)
    W, H = 420, 620
    cx, base = 210, 480
    body = ''
    fronds = [(-1.25, 290), (-0.85, 380), (-0.45, 430), (-0.1, 450), (0.25, 430), (0.62, 380), (1.0, 300),
              (-0.62, 300), (0.4, 320)]
    greens = ['#2E6B3B', '#377A44', '#2A5F36', '#3F854C']
    for k, (lean, ln) in enumerate(fronds):
        p0 = (cx + lean * 6, base)
        p1 = (cx + lean * 120, base - ln * 0.95)
        p2 = (cx + lean * 260, base - ln * 0.55)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), '#5B6B33', 3)
        n = 16
        for i in range(n):
            t = 0.22 + 0.78 * i / n
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            ll = 70 * math.sin(math.pi * (0.25 + 0.75 * (t - 0.22) / 0.78)) + 16
            for side in (-1, 1):
                la = a + side * 1.0 + (0.5 if lean * side < 0 else 0.25) * side
                droop = la + (0.45 if math.cos(la) > 0 else -0.45) * (1 if math.sin(la) < 0 else 0.2)
                body += path(leaf_path(b, droop, ll, 4.6, shape=0.35), greens[(i + k) % 4])
    # woven basket
    body += '<ellipse cx="%s" cy="%s" rx="105" ry="10" fill="#13241A" opacity=".12"/>' % (f(cx), f(base + 128))
    body += path('M%s %sL%s %sL%s %sL%s %sZ' % (f(cx - 100), f(base - 2), f(cx + 100), f(base - 2),
                                                 f(cx + 82), f(base + 124), f(cx - 82), f(base + 124)), '#C9A777')
    for j in range(9):
        y = base + 6 + j * 13
        body += stroke('M%s %sL%s %s' % (f(cx - 98 + j * 2), f(y), f(cx + 98 - j * 2), f(y)), '#A9875A', 2.2,
                       ' opacity=".8"')
    for j in range(-6, 7):
        body += stroke('M%s %sL%s %s' % (f(cx + j * 15), f(base), f(cx + j * 12.5), f(base + 122)), '#B6935F', 1.2,
                       ' opacity=".7"')
    body += '<rect x="%s" y="%s" width="210" height="12" rx="4" fill="#B79461"/>' % (f(cx - 105), f(base - 8))
    return svg(W, H, body)


def lemon():
    r = random.Random(8)
    W, H = 400, 560
    cx, base = 200, 430
    body = ''
    # trunk and branches
    body += stroke('M%s %s C%s %s %s %s %s %s' % (f(cx), f(base), f(cx - 6), f(base - 80), f(cx + 8),
                                                  f(base - 130), f(cx), f(base - 190)), '#6B5338', 9)
    for a, l in ((-0.9, 80), (-0.35, 110), (0.3, 105), (0.85, 80), (-1.4, 60), (1.3, 62)):
        o = (cx, base - 170)
        e = (o[0] + math.sin(a) * l, o[1] - math.cos(a) * l)
        body += stroke('M%s Q%s %s' % (pt(o), pt(((o[0] + e[0]) / 2 + 10 * a, (o[1] + e[1]) / 2)), pt(e)),
                       '#6B5338', 4)
    greens = ['#2F6A35', '#3B7B3E', '#285C2E', '#4A8A45']
    cy = base - 250
    items = []
    for i in range(150):
        ang = r.uniform(0, math.tau)
        rr = 125 * math.sqrt(r.random())
        p = (cx + math.cos(ang) * rr * 1.08, cy + math.sin(ang) * rr * 0.78)
        items.append((p[1], p))
    items.sort()
    for _, p in items:
        a = r.uniform(0, math.tau)
        body += path(leaf_path(p, a, r.uniform(26, 36), r.uniform(8, 10), shape=0.45), r.choice(greens))
    for i in range(8):
        ang = r.uniform(0, math.tau)
        rr = 105 * math.sqrt(r.uniform(0.2, 1))
        p = (cx + math.cos(ang) * rr, cy + math.sin(ang) * rr * 0.75 + 12)
        body += '<ellipse cx="%s" cy="%s" rx="13" ry="11" fill="#F2C94C"/>' % (f(p[0]), f(p[1]))
        body += '<ellipse cx="%s" cy="%s" rx="5" ry="3.5" fill="#FFF2B8" opacity=".7"/>' % (
            f(p[0] - 4), f(p[1] - 4))
    body += pot(cx, base - 2, 150, 110, '#D8CDB8', '#BBAE95', '#E4DACA', 'straight')
    return svg(W, H, body)


# ----------------------------------------------------------------- hero cut-paper leaves

def big_leaf(kind, col, vein, seed, W=600, H=600):
    r = random.Random(seed)
    body = ''
    c = (W / 2, H / 2)
    if kind == 'banana':
        base = (40, H * 0.55)
        d = leaf_path(base, -0.12, W * 0.9, H * 0.2, shape=0.5, tip=0.1)
        body += path(d, col)
        # tears: thin slits in the paper colour of the vein
        for i in range(7):
            t = r.uniform(0.15, 0.9)
            p = (base[0] + W * 0.9 * t, base[1] - W * 0.9 * t * 0.12)
            side = r.choice((-1, 1))
            q = rot((p[0] + H * 0.2, p[1]), -0.12 + side * 1.25, p)
            body += stroke('M%s L%s' % (pt(p), pt(q)), vein, 2.4, ' opacity=".7"')
        body += stroke('M%s L%s' % (pt(base), pt(rot((base[0] + W * 0.9, base[1]), -0.12, base))), vein, 4)
    elif kind == 'alocasia':
        base = (W * 0.5, H * 0.08)
        d = leaf_path(base, math.pi / 2, H * 0.86, W * 0.34, shape=0.22, tip=0.3)
        body += path(d, col)
        body += stroke('M%s L%s' % (pt(base), pt((W * 0.5, H * 0.94))), vein, 4)
        for i in range(6):
            t = 0.15 + i * 0.13
            p = (W * 0.5, H * 0.08 + H * 0.86 * t)
            for s in (-1, 1):
                q = (p[0] + s * W * 0.3 * (1 - t * 0.6), p[1] + H * 0.12)
                body += stroke('M%s Q%s %s' % (pt(p), pt((p[0] + s * W * 0.12, p[1] + 10)), pt(q)), vein, 2.2,
                               ' opacity=".8"')
    elif kind == 'fern':
        p0, p1, p2 = (W * 0.1, H * 0.95), (W * 0.35, H * 0.2), (W * 0.95, H * 0.08)
        body += stroke('M%s Q%s %s' % (pt(p0), pt(p1), pt(p2)), col, 5)
        n = 18
        for i in range(n):
            t = 0.05 + 0.95 * i / n
            b = bez(p0, p1, p2, t)
            a = bez_ang(p0, p1, p2, t)
            ln = H * 0.22 * math.sin(math.pi * (0.15 + 0.85 * t)) ** 0.8 + 10
            for s in (-1, 1):
                body += path(leaf_path(b, a + s * 1.15, ln, ln * 0.16, shape=0.3), col)
    elif kind == 'palm':
        o = (W * 0.5, H * 0.98)
        for i in range(13):
            a = -math.pi + 0.18 + i * (math.pi - 0.36) / 12
            body += path(leaf_path(o, a, H * (0.78 + 0.12 * math.sin(i)), W * 0.05, shape=0.55), col)
        body += '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (f(o[0]), f(o[1]), f(W * 0.06), vein)
    elif kind == 'philo':
        base = (W * 0.5, H * 0.05)
        body += path(leaf_path(base, math.pi / 2, H * 0.9, W * 0.4, shape=0.38, tip=0.1), col)
        # lobes cut as paper-coloured wedges
        for i in range(5):
            t = 0.25 + i * 0.14
            for s in (-1, 1):
                p = (W * 0.5 + s * W * (0.36 - 0.1 * abs(t - 0.45)), H * 0.05 + H * 0.9 * t)
                q = (W * 0.5 + s * W * 0.1, p[1] + H * 0.05)
                body += path('M%s L%s L%s Z' % (pt(p), pt(q), pt((p[0], p[1] + H * 0.05))), 'none')
                body += stroke('M%s L%s' % (pt(q), pt(p)), vein, 6)
        body += stroke('M%s L%s' % (pt(base), pt((W * 0.5, H * 0.95))), vein, 4)
    elif kind == 'orbifolia':
        base = (W * 0.5, H * 0.04)
        d = leaf_path(base, math.pi / 2, H * 0.92, W * 0.42, shape=0.48, tip=0.15)
        body += '<clipPath id="o"><path d="%s"/></clipPath>' % d
        body += path(d, col)
        body += '<g clip-path="url(#o)">'
        for s in range(1, 12):
            t = s / 12.0
            cpt = (W * 0.5, H * 0.04 + H * 0.92 * t)
            for side in (-1, 1):
                q = (cpt[0] + side * W * 0.5, cpt[1] - H * 0.16)
                m = (cpt[0] + side * W * 0.2, cpt[1] - H * 0.02)
                body += stroke('M%s Q%s %s' % (pt(cpt), pt(m), pt(q)), vein, 9 * (1 - abs(t - 0.5)) + 3,
                               ' opacity=".9"')
        body += '</g>'
        body += stroke('M%s L%s' % (pt(base), pt((W * 0.5, H * 0.96))), vein, 4)
    elif kind == 'anthurium':
        base = (W * 0.5, H * 0.12)
        # heart spathe in the accent, one spadix
        d = leaf_path(base, math.pi / 2, H * 0.72, W * 0.36, shape=0.3, tip=0.2)
        body += path(d, col)
        body += stroke('M%s Q%s %s' % (pt((W * 0.5, H * 0.22)), pt((W * 0.58, H * 0.12)),
                                       pt((W * 0.68, H * 0.02))), vein, 18)
    return svg(W, H, body)


def mask_strip(seed, W=1440, H=1800, n=24, kinds=('banana', 'alocasia', 'fern', 'palm')):
    """A tall strip of leaf silhouettes in black, used as a CSS mask (the colour comes from tokens)."""
    r = random.Random(seed)
    body = ''
    for i in range(n):
        x = r.uniform(-0.1, 1.0) * W
        y = r.uniform(0, 1) * H
        k = r.choice(kinds)
        s = r.uniform(0.35, 0.8)
        a = r.uniform(-40, 40) + (0 if k != 'banana' else r.choice((0, 180)))
        inner = big_leaf(k, '#000', '#000', r.randint(0, 999))
        inner = inner.split('>', 1)[1].rsplit('</svg>', 1)[0]
        body += '<g transform="translate(%s %s) rotate(%s 300 300) scale(%s)">%s</g>' % (
            f(x), f(y), f(a), f(s), inner)
    # strip ids so several leaves in one file do not clash
    body = body.replace('id="o"', 'id="o%d"' % seed).replace('url(#o)', 'url(#o%d)' % seed)
    return svg(W, H, body)


def window_mark():
    return svg(24, 24, stroke('M5 21V8a7 7 0 0 1 14 0v13Z M12 3v18 M5 13h14', '#13241A', 1.6))


def favicon():
    d = leaf_path((7, 25), -0.85, 30, 9.5, shape=0.45, tip=0.2)
    return svg(32, 32, '<rect width="32" height="32" rx="8" fill="#1E5534"/>' + path(d, '#EE7F9C') +
               stroke('M7 25 L25 7', '#1E5534', 1.4))


if __name__ == '__main__':
    write('plant-zz.svg', zz_plant())
    write('plant-calathea.svg', calathea())
    write('plant-pothos.svg', pothos())
    write('plant-kentia.svg', kentia())
    write('plant-lemon.svg', lemon())
    pal = [('banana', '#3F7344', '#2C5A35', 4), ('alocasia', '#22503A', '#14382A', 7),
           ('fern', '#6E9A4E', '#6E9A4E', 2), ('palm', '#2D6040', '#1B4A30', 9),
           ('philo', '#4E8650', '#DCE6A8', 1), ('orbifolia', '#5E8A4F', '#C9DDB4', 3),
           ('anthurium', '#E8577E', '#F2D16B', 5), ('fern', '#173F2D', '#173F2D', 12)]
    for i, (k, c, v, s) in enumerate(pal):
        write('leaf-%d.svg' % (i + 1), big_leaf(k, c, v, s))
    # The three masks are rasterised to assets/mask-*.webp (alpha only, 720 x 900) by a headless
    # Chrome screenshot and then deleted: an SVG mask this size was too slow to paint per frame.
    write('mask-far.svg', mask_strip(21, n=30, kinds=('fern', 'banana', 'alocasia')))
    write('mask-mid.svg', mask_strip(34, n=26, kinds=('alocasia', 'banana', 'philo')))
    write('mask-near.svg', mask_strip(55, n=12, kinds=('fern', 'alocasia', 'banana')))
    write('favicon.svg', favicon())
