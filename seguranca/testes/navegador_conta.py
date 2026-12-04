import os
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ_REPO = os.path.abspath(os.path.join(AQUI, "..", ".."))
import threading, functools, http.server, socketserver, json, sys
from playwright.sync_api import sync_playwright
RAIZ=RAIZ_REPO; PORTA=8820; OUTRA=8821
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
srv=socketserver.ThreadingTCPServer(('127.0.0.1',PORTA), functools.partial(H, directory=RAIZ)); threading.Thread(target=srv.serve_forever,daemon=True).start()
# outra origem que tenta pôr o login dentro de um iframe
import tempfile, os
d=tempfile.mkdtemp(); open(os.path.join(d,'moldura.html'),'w').write(f'<!doctype html><title>atacante</title><iframe id="a" src="http://127.0.0.1:{PORTA}/login/" width="800" height="600"></iframe><iframe id="b" sandbox="allow-scripts allow-forms" src="http://127.0.0.1:{PORTA}/login/" width="800" height="600"></iframe>')
srv2=socketserver.ThreadingTCPServer(('127.0.0.1',OUTRA), functools.partial(H, directory=d)); threading.Thread(target=srv2.serve_forever,daemon=True).start()
FALSO=open(os.path.join(AQUI, 'supabase-falso.js')).read()
def ok(c,m): print(('OK  ' if c else 'FALHA ')+m, flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1280,'height':900})
    viol=[]; erros=[]
    ctx.add_init_script("window.__v=[];document.addEventListener('securitypolicyviolation',e=>window.__v.push(e.violatedDirective+' '+e.blockedURI));")
    def rota(r):
        u=r.request.url
        if u.startswith('https://esm.sh/@supabase/supabase-js@2.120.0'): return r.fulfill(status=200, content_type='application/javascript', body=FALSO, headers={'access-control-allow-origin':'*'})
        if u.startswith(f'http://127.0.0.1:{PORTA}') or u.startswith(f'http://127.0.0.1:{OUTRA}'): return r.continue_()
        return r.abort()
    ctx.route('**/*', rota)
    pg=ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    # 1. login de admin com segundo fator
    pg.goto(f'http://127.0.0.1:{PORTA}/login/'); pg.wait_for_timeout(800)
    ok(pg.evaluate("getComputedStyle(document.body).display")!='none', 'login visível fora de iframe')
    pg.fill('#login-email','teste@exemplo.invalid'); pg.fill('#login-password','senha-de-teste-123'); pg.click('#login-form button[type=submit]')
    pg.wait_for_selector('#mfa-codigo', timeout=8000)
    ok(pg.is_hidden('#login-form'), 'depois da senha o site pede o código (formulário de senha escondido)')
    pg.fill('#mfa-codigo','000000'); pg.click('.mfa-form button[type=submit]'); pg.wait_for_timeout(600)
    ok('incorreto' in pg.inner_text('.mfa-form'), 'código errado é recusado')
    pg.fill('#mfa-codigo','123456'); pg.click('.mfa-form button[type=submit]')
    pg.wait_for_url('**/admin/**', timeout=8000); pg.wait_for_timeout(1500)
    ok('/admin' in pg.url, 'código certo leva ao painel: ' + pg.url)
    ok(pg.query_selector('#mfa-area') is None, 'painel não pede o código de novo (sessão aal2)')
    # 2. sessão aal1 com fator: o painel pede o código antes de abrir
    pg.evaluate("sessionStorage.setItem('falso:aal', JSON.stringify('aal1'))"); pg.reload(); pg.wait_for_timeout(1500)
    ok(pg.query_selector('#mfa-area #mfa-codigo') is not None, 'painel com sessão aal1 pede o código')
    pg.fill('#mfa-codigo','123456'); pg.click('.mfa-form button[type=submit]'); pg.wait_for_timeout(1500)
    ok(pg.query_selector('#mfa-area') is None and pg.query_selector('#admin-tools') is not None, 'depois do código o painel abre')
    # 3. perfil mostra o painel da verificação
    pg.goto(f'http://127.0.0.1:{PORTA}/perfil/'); pg.wait_for_timeout(1800)
    txt=pg.inner_text('#mfa-painel') if pg.query_selector('#mfa-painel') else ''
    ok('Ativada' in txt, 'perfil mostra a verificação ativa: ' + txt[:60].replace('\n',' '))
    # 4. entrada em turma com código errado (o banco devolve vazio)
    pg.evaluate("sessionStorage.setItem('falso:papel', JSON.stringify('aluno'))")
    pg.goto(f'http://127.0.0.1:{PORTA}/minha-area/'); pg.wait_for_timeout(1800)
    if pg.query_selector('#join-class-form'):
        pg.fill('#join-code','DBN-XXXXXXXX'); pg.click('#join-class-form button[type=submit]'); pg.wait_for_timeout(800)
        msg=pg.inner_text('#join-class-form')
        ok('não confere' in msg or 'inválido' in msg, 'código de turma errado mostra aviso: ' + msg.strip()[-80:].replace('\n',' '))
    else:
        ok(False, 'formulário de turma não apareceu em /minha-area/')
    v=pg.evaluate('window.__v'); ok(not v, 'sem violações de CSP nas páginas de conta: ' + str(v[:3]))
    # 5. clickjacking: a página de login dentro de um iframe de outro site
    pg2=ctx.new_page(); pg2.goto(f'http://127.0.0.1:{OUTRA}/moldura.html'); pg2.wait_for_timeout(2500)
    estados=[]
    for fr in pg2.frames:
        if '/login/' in fr.url:
            try: estados.append(fr.evaluate("getComputedStyle(document.body).display"))
            except Exception as e: estados.append('inacessível')
    ok(pg2.url.endswith('/moldura.html') and len(estados)>=1 and all(e=='none' for e in estados), f'login dentro de iframe de outro site fica escondido: {estados} topo={pg2.url}')
    print('ERROS JS:', erros)
    b.close()
srv.shutdown(); srv2.shutdown()
