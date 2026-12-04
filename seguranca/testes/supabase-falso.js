// supabase-js falso para testes do navegador (servido no lugar de https://esm.sh/@supabase/supabase-js@2.120.0)
const S = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem('falso:' + k) || 'null'); sessionStorage.setItem('falso:' + k, JSON.stringify(v)); } catch { return null; } };
const papel = () => S('papel') || 'admin';
window.__falso = { chamadas: [] };
function construtor(tabela) {
  const estado = { tabela, filtros: [] };
  const resultado = () => {
    if (tabela === 'user_roles') return { data: S('logado') ? { role: papel(), status: 'active' } : null, error: null };
    if (tabela === 'profiles') return { data: { display_name: 'Pessoa Teste', bio: '', avatar_path: null, age_range: '25 a 39 anos' }, error: null };
    return { data: [], error: null, count: 0 };
  };
  const p = new Proxy(function () {}, {
    get(_, prop) {
      if (prop === 'then') { const r = estado.unico ? resultado() : (tabela === 'user_roles' || tabela === 'profiles' ? { data: [resultado().data].filter(Boolean), error: null } : resultado()); return (res, rej) => Promise.resolve(r).then(res, rej); }
      if (prop === 'maybeSingle' || prop === 'single') return () => { estado.unico = true; return p; };
      return () => p;
    },
    apply() { return p; }
  });
  return p;
}
export function createClient() {
  const ouvintes = [];
  const sessao = () => S('logado') ? { user: { id: '00000000-0000-4000-8000-000000000001', email: 'teste@exemplo.invalid' }, access_token: 'x' } : null;
  return {
    from: (t) => { window.__falso.chamadas.push('from:' + t); return construtor(t); },
    rpc: async (nome) => { window.__falso.chamadas.push('rpc:' + nome); return { data: nome === 'join_class_by_code' ? null : [], error: null }; },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: { message: 'offline' } }), upload: async () => ({ error: null }), remove: async () => ({}) }) },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel() {},
    auth: {
      async getSession() { return { data: { session: sessao() }, error: null }; },
      async getUser() { const s = sessao(); return { data: { user: s?.user || null }, error: null }; },
      onAuthStateChange(cb) { ouvintes.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithPassword({ email }) { S('logado', true); S('aal', 'aal1'); window.__falso.chamadas.push('login'); return { data: { user: { id: '00000000-0000-4000-8000-000000000001', email }, session: sessao() }, error: null }; },
      async signOut() { S('logado', false); window.__falso.chamadas.push('signOut'); return { error: null }; },
      mfa: {
        async getAuthenticatorAssuranceLevel() { const temFator = S('fator') !== false; return { data: { currentLevel: S('aal') || 'aal1', nextLevel: temFator ? 'aal2' : 'aal1' }, error: null }; },
        async listFactors() { const f = S('fator') !== false ? [{ id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-03T00:00:00Z' }] : []; return { data: { all: f, totp: f }, error: null }; },
        async challengeAndVerify({ code }) { window.__falso.chamadas.push('verify:' + code); if (code === '123456') { S('aal', 'aal2'); return { data: {}, error: null }; } return { data: null, error: { message: 'Invalid TOTP code entered' } }; },
        async enroll() { return { data: { id: 'f2', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'ABCDEFGHIJKLMNOP' } }, error: null }; },
        async unenroll() { S('fator', false); return { data: {}, error: null }; }
      }
    }
  };
}
