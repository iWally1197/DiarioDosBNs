import os
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ_REPO = os.path.abspath(os.path.join(AQUI, "..", ".."))
import threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
RAIZ=RAIZ_REPO; PORTA=8822
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
srv=socketserver.ThreadingTCPServer(('127.0.0.1',PORTA), functools.partial(H, directory=RAIZ)); threading.Thread(target=srv.serve_forever,daemon=True).start()
FALSO=open(os.path.join(AQUI, 'supabase-falso.js')).read()
def ok(c,m): print(('OK  ' if c else 'FALHA ')+m, flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context()
    ctx.add_init_script("window.__v=[];document.addEventListener('securitypolicyviolation',e=>window.__v.push(e.violatedDirective+' '+e.blockedURI));")
    ctx.route('**/*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FALSO) if r.request.url.startswith('https://esm.sh/') else (r.continue_() if r.request.url.startswith(f'http://127.0.0.1:{PORTA}') else r.abort()))
    pg=ctx.new_page(); erros=[]; pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
    pg.goto(f'http://127.0.0.1:{PORTA}/sobre/'); pg.wait_for_timeout(500)
    pg.evaluate("sessionStorage.setItem('falso:logado','true');sessionStorage.setItem('falso:papel',JSON.stringify('professor'));sessionStorage.setItem('falso:fator','false');sessionStorage.setItem('falso:aal',JSON.stringify('aal1'))")
    pg.goto(f'http://127.0.0.1:{PORTA}/perfil/'); pg.wait_for_timeout(1800)
    ok('Desativada' in pg.inner_text('#mfa-painel'), 'perfil sem fator mostra "Desativada"')
    pg.click('#mfa-painel button'); pg.wait_for_timeout(600)
    ok(pg.query_selector('#mfa-painel img.mfa-qr') is not None and 'ABCD EFGH' in pg.inner_text('#mfa-painel'), 'ativação mostra QR Code e a chave em grupos de 4')
    pg.evaluate("sessionStorage.setItem('falso:fator','true')")
    pg.fill('#mfa-codigo-ativar','123456'); pg.click('#mfa-painel form button[type=submit]'); pg.wait_for_timeout(800)
    ok('Pronto' in pg.inner_text('#mfa-painel') and 'Ativada' in pg.inner_text('#mfa-painel'), 'código certo ativa a verificação')
    ok(not pg.evaluate('window.__v'), 'sem violação de CSP (QR em data:)')
    print('ERROS', erros)
    b.close()
srv.shutdown()
