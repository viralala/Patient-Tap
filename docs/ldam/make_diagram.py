"""Generates patient-tap-breadboard.svg (breadboard wiring diagram).
Run: python make_diagram.py   (then screenshot the SVG with Edge headless for a PNG)."""
import math, os

W, H = 2000, 2010
X0, DX = 143, 27.4
X = lambda c: X0 + (c - 1) * DX
ROW = {'T+': 205, 'T-': 240, 'a': 305, 'b': 332, 'c': 359, 'd': 386, 'e': 413,
       'f': 517, 'g': 544, 'h': 571, 'i': 598, 'j': 625, 'B+': 688, 'B-': 712}
P = lambda c, r: (X(c), ROW[r])

RED, BLK, GRY, BLU, GRN, ORG = '#d94b4b', '#2f2f2f', '#8a8a8a', '#3a86d9', '#6a9f2f', '#e8a020'
PNK, PUR, TEAL, BRN = '#d9558a', '#8a6bd9', '#1fa070', '#d9663a'
FONT = "Helvetica, Arial, sans-serif"

els, badges = [], []
add = els.append


def text(x, y, s, size=24, weight='normal', fill='#222', anchor='start', extra=''):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}" {extra}>{s}</text>')


def dot(p, color, r=6.5):
    add(f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{r}" fill="{color}"/>')


def badge(n, p, color):
    badges.append(f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="15.5" fill="#fff" stroke="{color}" stroke-width="3"/>'
                  f'<text x="{p[0]:.1f}" y="{p[1] + 6.5:.1f}" font-family="{FONT}" font-size="{19 if len(str(n)) < 3 else 15}" '
                  f'font-weight="bold" text-anchor="middle" fill="#111">{n}</text>')


def poly_point(pts, t):
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    d = sum(seg) * t
    for i, s in enumerate(seg):
        if d <= s or i == len(seg) - 1:
            u = d / s if s else 0
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u)
        d -= s


def wire(pts, color, n=None, bt=0.5, off=(0, 0), w=6, ends=True):
    d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    add(f'<path d="{d}" stroke="{color}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    if ends:
        dot(pts[0], color); dot(pts[-1], color)
    if n is not None:
        b = poly_point(pts, bt); badge(n, (b[0] + off[0], b[1] + off[1]), color)


def bez(p0, c1, c2, p1, t):
    u = 1 - t
    return tuple(u**3 * p0[i] + 3 * u * u * t * c1[i] + 3 * u * t * t * c2[i] + t**3 * p1[i] for i in (0, 1))


def arc(p0, c1, c2, p1, color, n=None, bt=0.5, off=(0, 0), w=6):
    add(f'<path d="M{p0[0]:.1f},{p0[1]:.1f} C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p1[0]:.1f},{p1[1]:.1f}" '
        f'stroke="{color}" stroke-width="{w}" fill="none" stroke-linecap="round"/>')
    dot(p0, color); dot(p1, color)
    if n is not None:
        b = bez(p0, c1, c2, p1, bt); badge(n, (b[0] + off[0], b[1] + off[1]), color)



NC = 40
BW = X(NC) - 100 + 43
add(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
text(34, 72, 'Patient Tap breadboard wiring (RC522 + 74153 + 74138 + buzzer)', 46, 'bold')
text(34, 118, 'Rows a–e top half, f–j bottom half. Dot on each chip = pin 1. Numbers match the legend. Visuals run on the website.', 24, fill='#666')
add(f'<rect x="100" y="172" width="{BW:.1f}" height="566" rx="16" fill="#f0eee8" stroke="#bbb" stroke-width="2"/>')
add(f'<rect x="100" y="432" width="{BW:.1f}" height="70" fill="#e2dfd3"/>')
for c in range(1, NC + 1):
    for r in ROW:
        add(f'<circle cx="{X(c):.1f}" cy="{ROW[r]}" r="3.3" fill="#c4c1b6"/>')
for y, col in ((185, RED), (262, BLU), (662, RED), (728, BLU)):
    add(f'<line x1="143" y1="{y}" x2="{X(NC):.1f}" y2="{y}" stroke="{col}" stroke-width="2"/>')
for y, t in ((205, '+'), (240, '−'), (688, '+'), (712, '−')):
    text(X(NC) + 62, y + 12, t, 40, anchor='middle')
for r in 'abcdefghij':
    text(122, ROW[r] + 7, r, 22, fill='#555', anchor='middle')
for c in range(5, NC + 1, 5):
    text(X(c), 770, str(c), 26, fill='#555', anchor='middle')

def chip(c1, name):
    tint, stroke = '#fbe6e0', '#a0431f'
    x1, x2 = X(c1) - 15, X(c1 + 7) + 15
    for i in range(8):
        x = X(c1 + i)
        add(f'<rect x="{x - 4:.1f}" y="423" width="8" height="13" fill="#777"/>')
        add(f'<rect x="{x - 4:.1f}" y="497" width="8" height="13" fill="#777"/>')
    add(f'<rect x="{x1:.1f}" y="435" width="{x2 - x1:.1f}" height="62" rx="5" fill="{tint}" stroke="{stroke}" stroke-width="2"/>')
    add(f'<circle cx="{x1 + 11:.1f}" cy="485" r="4.5" fill="#111"/>')
    for i in range(8):
        text(X(c1 + i), 451, str(16 - i), 12, fill='#777', anchor='middle')
        text(X(c1 + i), 492, str(1 + i), 12, fill='#777', anchor='middle')
    text((x1 + x2) / 2, 477, name, 28, fill=stroke, anchor='middle')
chip(4, '74153'); chip(20, '74138')

# buzzer (bottom half, cols 30-33)
add(f'<rect x="{X(30) - 14:.1f}" y="528" width="{X(33) - X(30) + 28:.1f}" height="58" rx="10" fill="#e6f4ec" stroke="#2a9d8f" stroke-width="2"/>')
text((X(30) + X(33)) / 2, 566, 'Buzzer', 26, fill='#1b6e63', anchor='middle')
text(X(30), 520, '+', 24, 'bold', RED, 'middle'); text(X(33), 520, '−', 24, 'bold', '#222', 'middle')

# Uno + RC522
add('<rect x="100" y="880" width="1085" height="400" rx="16" fill="#ecebe5" stroke="#999" stroke-width="2"/>')
text(640, 1080, 'Arduino Uno', 46, fill='#444', anchor='middle')
text(640, 1122, '(schematic: pin order is not the real header order)', 22, fill='#777', anchor='middle')
UNO = {'D7': 155, 'D8': 253, 'D5': 390, 'D2': 640, 'D3': 695, 'D4': 750, 'D6': 937, '5V': 1030, 'GND': 1110}
for nm, x in UNO.items():
    dot((x, 880), '#555', 7); text(x, 926, nm, 28, fill='#222', anchor='middle')
RC_PINS = [('SDA', 'D10', 1000), ('SCK', 'D13', 1034), ('MOSI', 'D11', 1068), ('MISO', 'D12', 1102),
           ('IRQ', None, 1136), ('GND', 'GND', 1170), ('RST', 'D9', 1204), ('3.3V', '3V3', 1238)]
add('<rect x="1400" y="940" width="480" height="340" rx="16" fill="#e3f4ef" stroke="#2a9d8f" stroke-width="2"/>')
text(1830, 1000, 'RC522', 44, 'bold', '#1b6e63', 'end')
text(1830, 1040, 'NFC module', 28, fill='#1b6e63', anchor='end')
text(1830, 1090, '3.3 V ONLY', 28, 'bold', RED, 'end')
text(1830, 1124, 'never the 5 V pin', 22, fill=RED, anchor='end')
for rn, un, y in RC_PINS:
    dot((1400, y), '#555', 7)
    text(1418, y + 9, rn + ('  (unused)' if un is None else ''), 26, fill='#222')
    if un:
        dot((1185, y), '#555', 7); text(1170, y + 9, un, 26, fill='#222', anchor='end')

# power
wire([(1030, 880), P(36, 'B+')], RED, 1, 0.55, (-24, 0))
wire([(1110, 880), P(37, 'B-')], BLK, 2, 0.55, (24, 0))
wire([P(39, 'B+'), P(39, 'T+')], RED, 3, 0.5)
wire([P(40, 'B-'), P(40, 'T-')], BLK, 4, 0.5)
# 74153 (cols 4-11)
wire([P(4, 'T+'), P(4, 'a')], RED, 5, 0.5)
wire([P(5, 'T+'), P(5, 'a')], RED, 6, 0.5)
for c in (7, 8, 9, 10):
    wire([P(c, 'T-'), P(c, 'a')], BLK, None)
add(f'<rect x="{X(10) + 26:.1f}" y="250" width="100" height="38" rx="19" fill="#fff" stroke="#444" stroke-width="2"/>')
text(X(10) + 76, 277, '7–10', 24, anchor='middle')
wire([P(4, 'j'), P(4, 'B-')], BLK, 11, 0.5)
wire([P(11, 'j'), P(11, 'B-')], BLK, 12, 0.5)
wire([(253, 880), P(5, 'j')], GRN, 13, 0.5, (28, 0))
wire([(390, 880), P(10, 'j')], BLU, 14, 0.5, (28, 0))
wire([(155, 880), (155, 832), (83, 832), (83, ROW['c']), P(6, 'c')], ORG, 15, 0.32)
wire([P(9, 'j'), P(9, 'B-')], BLK, 16, 0.78)
wire([P(8, 'j'), P(8, 'B+')], RED, 17, 0.3)
wire([P(7, 'j'), P(7, 'B+')], RED, 18, 0.3)
wire([P(6, 'j'), P(6, 'B-')], BLK, 19, 0.78)
# 74138 (cols 20-27)
wire([(640, 880), P(20, 'j')], PNK, 20, 0.5, (-30, 0))
wire([(695, 880), P(21, 'j')], PUR, 21, 0.5, (-30, 0))
wire([(750, 880), P(22, 'j')], TEAL, 22, 0.5, (-30, 0))
wire([P(23, 'j'), P(23, 'B-')], BLK, 23, 0.8)
wire([P(24, 'j'), P(24, 'B-')], BLK, 24, 0.2)
wire([P(25, 'j'), P(25, 'B+')], RED, 25, 0.78)
wire([P(27, 'j'), P(27, 'B-')], BLK, 26, 0.5)
wire([P(20, 'T+'), P(20, 'a')], RED, 27, 0.5)
# buzzer
wire([(937, 880), P(30, 'j')], ORG, 28, 0.5, (28, 0))
wire([P(33, 'j'), P(33, 'B-')], BLK, 29, 0.5)
# RC522
cols = {1000: ORG, 1034: PUR, 1068: BLU, 1102: TEAL, 1170: BLK, 1204: GRN, 1238: RED}
for k, (rn, un, y) in enumerate([p for p in RC_PINS if p[1]]):
    wire([(1185, y), (1400, y)], cols[y], 30 + k, 0.5, ends=False)

add('<line x1="34" y1="1318" x2="1966" y2="1318" stroke="#ccc" stroke-width="2"/>')
def legend(x, y, items):
    for kind, t in items:
        if kind == 'h': text(x, y, t, 27, 'bold'); y += 38
        elif kind == 't': text(x, y, t, 24); y += 36
        else: y += 22
legend(34, 1370, [('h', 'Power'),
    ('t', '1  Uno 5V → bottom + (col 36)'), ('t', '2  Uno GND → bottom − (col 37)'),
    ('t', '3  bottom + → top + (col 39)'), ('t', '4  bottom − → top − (col 40)'), ('g', ''),
    ('h', '74153 mux (cols 4–11)'),
    ('t', '5  top + → a4 (pin 16)'), ('t', '6  top + → a5 (pin 15)'),
    ('t', '7–10  top − → a7, a8, a9, a10'), ('t', '11  j4 (pin 1) → bottom −'),
    ('t', '12  j11 (pin 8) → bottom −'), ('t', '13  Uno D8 → j5 (pin 2, S1)'),
    ('t', '14  Uno D5 → j10 (pin 7, 1Y)'), ('t', '15  Uno D7 → c6 (pin 14, S0)'),
    ('t', '16  j9 (1C0) → bottom −'), ('t', '17  j8 (1C1) → bottom +'),
    ('t', '18  j7 (1C2) → bottom +'), ('t', '19  j6 (1C3) → bottom −')])
legend(668, 1370, [('h', '74138 decoder (cols 20–27)'),
    ('t', '20  Uno D2 → j20 (pin 1, A)'), ('t', '21  Uno D3 → j21 (pin 2, B)'),
    ('t', '22  Uno D4 → j22 (pin 3, C)'), ('t', '23  j23 (pin 4) → bottom −'),
    ('t', '24  j24 (pin 5) → bottom −'), ('t', '25  j25 (pin 6) → bottom +'),
    ('t', '26  j27 (pin 8) → bottom −'), ('t', '27  top + → a20 (pin 16)'),
    ('t', 'Outputs Y0–Y7: left empty'), ('g', ''),
    ('h', 'Buzzer (active, 2 legs)'),
    ('t', '28  Uno D6 → j30 (+ leg at h30)'), ('t', '29  j33 → bottom − (− leg at h33)')])
legend(1302, 1370, [('h', 'RC522 (signals straight to the Uno)'),
    ('t', '30  SDA → Uno D10'), ('t', '31  SCK → Uno D13'), ('t', '32  MOSI → Uno D11'),
    ('t', '33  MISO → Uno D12'), ('t', '34  GND → Uno GND'), ('t', '35  RST → Uno D9'),
    ('t', '36  3.3V → Uno 3V3 (NOT 5V)'), ('t', 'IRQ: leave empty'), ('g', ''),
    ('h', 'Notes'),
    ('t', '1Y = S0 XOR S1 (inputs tied 0,1,1,0)'), ('t', 'Passive buzzer? Use tone(), not HIGH.')])

svg = (f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
       f'viewBox="0 0 {W} {H}">\n' + '\n'.join(els) + '\n' + '\n'.join(badges) + '\n</svg>\n')
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'patient-tap-breadboard.svg')
open(out, 'w', encoding='utf-8').write(svg)
print('wrote', out)
