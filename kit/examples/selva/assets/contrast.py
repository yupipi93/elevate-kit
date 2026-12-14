"""Contrast check of the Selva palette (WCAG 2 ratios). Run: python3 assets/contrast.py"""
def lum(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)
# world: bg, ink, muted, accent, accent-ink, minimum ink ratio
W = {
    'base light':   ('#F2EDE3', '#13241A', '#52604F', '#EE7F9C', '#13241A', 7),
    'base dark':    ('#0E1611', '#EDE8DC', '#A1AE9F', '#F391AB', '#0E1611', 7),
    'canopy light': ('#DCE6A8', '#13241A', '#46552F', '#E8577E', '#13241A', 7),
    'canopy dark':  ('#1A230F', '#EAEED2', '#A9B28C', '#F391AB', '#1A230F', 7),
    'floor light':  ('#10221E', '#E8EEDF', '#A6BAAD', '#F4A3B8', '#13241A', 4.5),
    'floor dark':   ('#0B1815', '#E8EEDF', '#A6BAAD', '#F4A3B8', '#13241A', 4.5),
    'selva light':  ('#1E5534', '#F4F1E4', '#BCD3BE', '#F7A8BC', '#13241A', 4.5),
    'selva dark':   ('#163F27', '#F4F1E4', '#BCD3BE', '#F7A8BC', '#13241A', 4.5),
}
bad = 0
for k, (bg, ink, muted, acc, acci, need) in W.items():
    r = (ratio(bg, ink), ratio(bg, muted), ratio(acc, acci))
    ok = r[0] >= need and r[1] >= 4.5 and r[2] >= 4.5
    bad += not ok
    print('%-13s ink %.2f  muted %.2f  accent-ink/accent %.2f  %s' % (k, r[0], r[1], r[2], 'ok' if ok else 'LOW'))
raise SystemExit(1 if bad else 0)
