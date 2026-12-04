import os
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ_REPO = os.path.abspath(os.path.join(AQUI, "..", ".."))
import threading, functools, http.server, socketserver, json, sys, os, re
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1]; PORTA = int(sys.argv[2]); SAIDA = sys.argv[3]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', PORTA), functools.partial(H, directory=RAIZ))
threading.Thread(target=srv.serve_forever, daemon=True).start()
paginas = []
for dp, dn, fn in os.walk(RAIZ):
    dn[:] = [d for d in dn if not d.startswith('.') and d != 'node_modules']
    for f in fn:
        if f.endswith('.html'):
            rel = os.path.relpath(os.path.join(dp, f), RAIZ).replace(os.sep, '/')
            paginas.append(rel)
paginas.sort()
INIT = """
window.__violacoes = [];
document.addEventListener('securitypolicyviolation', (e) => { window.__violacoes.push(e.violatedDirective + ' ' + (e.blockedURI || '') + ' ' + (e.sourceFile || '') + ':' + (e.lineNumber || '')); });
"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800})
    ctx.add_init_script(INIT)
    ctx.route('**/*', lambda r: r.abort() if not r.request.url.startswith(f'http://127.0.0.1:{PORTA}') else r.continue_())
    for rel in paginas:
        pg = ctx.new_page(); erros = []; csp_console = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
        pg.on('console', lambda m: (csp_console.append(m.text[:200]) if 'Content Security Policy' in m.text or 'Content-Security-Policy' in m.text else (erros.append('console: ' + m.text[:160]) if m.type == 'error' else None)))
        url = f'http://127.0.0.1:{PORTA}/' + rel.replace(' ', '%20').replace('index.html', '')
        try:
            pg.goto(url, wait_until='load', timeout=20000)
            pg.wait_for_timeout(1200)
            v = pg.evaluate('window.__violacoes || []')
            vis = pg.evaluate("(() => { const b = document.body; return b ? getComputedStyle(b).display : 'sem-body'; })()")
            fontes = pg.evaluate("[...document.querySelectorAll('link[data-fonte-assincrona]')].map(l => l.media).join(',')")
        except Exception as e:
            v = []; vis = 'erro'; fontes = ''; erros.append('goto: ' + str(e)[:120])
        # erros de rede (abortados de propósito) não interessam
        erros = [x for x in erros if 'ERR_FAILED' not in x and 'net::' not in x and 'Failed to load resource' not in x]
        res[rel] = {'violacoes': v, 'csp_console': csp_console, 'erros': erros, 'body': vis, 'fontes': fontes}
        pg.close()
    b.close()
srv.shutdown()
json.dump(res, open(SAIDA, 'w'), ensure_ascii=False, indent=1)
print('paginas', len(res), 'com violacao', sum(1 for r in res.values() if r['violacoes'] or r['csp_console']))
