#!/usr/bin/env python3
"""Vẽ heo đất của widget: sinh android/app/src/main/res/drawable/heo_*.xml (vector) và bản SVG để xem trước.
Sửa hình ở đây rồi chạy:  python3 scripts/mascot.py [thư_mục_svg]
"""
import os, sys

PINK, PINK2, PINK3, INK = '#F6A5B5', '#EC8CA1', '#C9637A', '#3B2730'
BLUE, GOLD, WHITE = '#6EC3F4', '#F5C542', '#FFFFFF'

def P(d, fill=None, stroke=None, w=0, alpha=1.0):
    return dict(d=d, fill=fill, stroke=stroke, w=w, a=alpha)

def eye_dot(cx, cy, r=4.2):
    return P(f'M{cx-r},{cy}a{r},{r} 0 1,0 {2*r},0a{r},{r} 0 1,0 {-2*r},0z', INK)

def circle(cx, cy, r, fill, alpha=1.0):
    return P(f'M{cx-r},{cy}a{r},{r} 0 1,0 {2*r},0a{r},{r} 0 1,0 {-2*r},0z', fill, alpha=alpha)

def body(coin=False):
    out = [
        P('M22,40 L18,22 L36,31 Z', PINK2),                       # tai trái
        P('M78,40 L82,22 L64,31 Z', PINK2),                       # tai phải
        P('M26,84 h11 v9 a3,3 0 0,1 -3,3 h-5 a3,3 0 0,1 -3,-3z', PINK2),  # chân
        P('M63,84 h11 v9 a3,3 0 0,1 -3,3 h-5 a3,3 0 0,1 -3,-3z', PINK2),
        P('M88,62 q8,-2 6,-9 q-1,-4 -4,-1', None, PINK2, 3),       # đuôi xoắn
        P('M12,60 a38,32 0 1,0 76,0 a38,32 0 1,0 -76,0z', PINK),  # thân
        P('M40,30 h20 a2.5,2.5 0 0,1 0,5 h-20 a2.5,2.5 0 0,1 0,-5z', PINK3),  # khe bỏ tiền
        P('M37,66 a13,9 0 1,0 26,0 a13,9 0 1,0 -26,0z', PINK2),   # mõm
        P('M43.5,66 a2,3 0 1,0 4,0 a2,3 0 1,0 -4,0z', PINK3),     # lỗ mũi
        P('M52.5,66 a2,3 0 1,0 4,0 a2,3 0 1,0 -4,0z', PINK3),
    ]
    if coin:
        out.insert(5, P('M41,30 a9,9 0 0,1 18,0z', GOLD))         # đồng xu thò lên khe
    return out

def cheeks(alpha=.55):
    return [circle(26, 64, 5, '#F27C93', alpha), circle(74, 64, 5, '#F27C93', alpha)]

MOODS = {
    # vui: tiêu chậm hơn mức thường
    'vui': body(coin=True) + cheeks(.8) + [
        P('M30,52 q5,-7 10,0', None, INK, 3.2), P('M60,52 q5,-7 10,0', None, INK, 3.2),
        P('M44,77 q6,6 12,0', None, INK, 2.6),
        P('M8,20 l2,5 5,2 -5,2 -2,5 -2,-5 -5,-2 5,-2z', GOLD),    # lấp lánh
        P('M90,14 l1.5,4 4,1.5 -4,1.5 -1.5,4 -1.5,-4 -4,-1.5 4,-1.5z', GOLD),
    ],
    # đúng nhịp
    'binh': body() + cheeks() + [eye_dot(35, 51), eye_dot(65, 51),
        P('M45,77 q5,4 10,0', None, INK, 2.6)],
    # tiêu hơi nhanh
    'lo': body() + cheeks(.35) + [eye_dot(35, 52), eye_dot(65, 52),
        P('M28,45 l10,-4', None, INK, 2.6), P('M72,45 l-10,-4', None, INK, 2.6),
        P('M44,79 q3,-3 6,0 q3,3 6,0', None, INK, 2.4),
        P('M84,36 q-5,7 0,9 q5,-2 0,-9z', BLUE)],                 # giọt mồ hôi
    # vượt xa mức thường
    'hoang': body() + [
        circle(35, 51, 7.5, WHITE), circle(65, 51, 7.5, WHITE), eye_dot(35, 52, 2.6), eye_dot(65, 52, 2.6),
        P('M27,40 l10,-4', None, INK, 2.6), P('M73,40 l-10,-4', None, INK, 2.6),
        P('M46,80 a4,5 0 1,0 8,0 a4,5 0 1,0 -8,0z', INK),          # miệng chữ O
        P('M86,34 q-5,7 0,9 q5,-2 0,-9z', BLUE), P('M12,36 q-4,6 0,8 q4,-2 0,-8z', BLUE)],
    # có khoản ngân hàng chờ ghi
    'hoi': body() + cheeks() + [eye_dot(35, 50), eye_dot(65, 50),
        P('M58,40 q7,-6 14,-1', None, INK, 2.6),                  # nhướng mày
        P('M46,78 h8', None, INK, 2.6),
        P('M84,10 a7,7 0 1,1 9,7 v4', None, '#F0A030', 3.4),       # dấu hỏi
        circle(93, 27.5, 2, '#F0A030')],
    # đêm khuya hoặc lâu chưa mở sổ
    'ngu': body() + cheeks(.4) + [
        P('M29,53 q6,4 12,0', None, INK, 2.8), P('M59,53 q6,4 12,0', None, INK, 2.8),
        P('M46,78 q4,2 8,0', None, INK, 2.4),
        P('M76,12 h8 l-8,8 h8', None, '#7A8CA8', 2.4), P('M88,2 h6 l-6,6 h6', None, '#7A8CA8', 2)],
}

def to_xml(paths):
    s = ['<?xml version="1.0" encoding="utf-8"?>',
         '<!-- sinh bởi scripts/mascot.py, đừng sửa tay -->',
         '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
         '    android:width="100dp" android:height="100dp" android:viewportWidth="100" android:viewportHeight="100">']
    for p in paths:
        a = [f'android:pathData="{p["d"]}"']
        if p['fill']: a.append(f'android:fillColor="{p["fill"]}"')
        if p['a'] < 1: a.append(f'android:fillAlpha="{p["a"]}"')
        if p['stroke']:
            a += [f'android:strokeColor="{p["stroke"]}"', f'android:strokeWidth="{p["w"]}"',
                  'android:strokeLineCap="round"', 'android:strokeLineJoin="round"']
        s.append('    <path ' + ' '.join(a) + '/>')
    s.append('</vector>')
    return '\n'.join(s) + '\n'

def to_svg(paths):
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">']
    for p in paths:
        s.append(f'<path d="{p["d"]}" fill="{p["fill"] or "none"}" fill-opacity="{p["a"]}"'
                 + (f' stroke="{p["stroke"]}" stroke-width="{p["w"]}" stroke-linecap="round" stroke-linejoin="round"' if p['stroke'] else '') + '/>')
    s.append('</svg>')
    return '\n'.join(s)

if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dr = os.path.join(root, 'android/app/src/main/res/drawable')
    svg = sys.argv[1] if len(sys.argv) > 1 else None
    for name, paths in MOODS.items():
        open(os.path.join(dr, f'heo_{name}.xml'), 'w').write(to_xml(paths))
        if svg: os.makedirs(svg, exist_ok=True); open(os.path.join(svg, f'heo_{name}.svg'), 'w').write(to_svg(paths))
    print('đã vẽ', ', '.join(MOODS))
