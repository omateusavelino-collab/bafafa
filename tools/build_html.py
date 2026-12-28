# tools/build_html.py
"""Gera index.html (o Bafafá em arquivo único, com fontes embutidas) na raiz. Uso: python tools/build_html.py"""
import base64, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'bafafa')


def rd(p):
    with open(os.path.join(SRC, p), encoding='utf-8') as f:
        return f.read()


def fonte(m):
    # os endereços no CSS são relativos à pasta css/
    with open(os.path.normpath(os.path.join(SRC, 'css', m.group(1))), 'rb') as f:
        return 'url(data:font/woff2;base64,%s)' % base64.b64encode(f.read()).decode()


def estilo(m):
    return '<style>\n' + re.sub(r'url\(([^)]+\.woff2)\)', fonte, rd(m.group(1))) + '\n</style>'


def script(m):
    js = rd(m.group(1))
    assert '</script' not in js.lower() and '<!--' not in js, m.group(1)
    return '<script>\n' + js + '\n</script>'


html = rd('index.html')
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', estilo, html)
html = re.sub(r'<script src="([^"]+)"></script>', script, html)
html = html.replace('<!-- index.html -->', '<!-- index.html: gerado de bafafa/ por tools/build_html.py; não edite à mão -->')
assert '<script src=' not in html and '../fontes' not in html
out = os.path.join(ROOT, 'index.html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print('gerado', out, len(html.encode()), 'bytes')
