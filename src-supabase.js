import { supabaseConfig } from './supabase-config.js';

export const supabaseReady = Boolean(supabaseConfig?.url && supabaseConfig?.publishableKey);
export let supabase = null;
export let supabaseLoadError = '';

const fetchWithTimeout = async (input, init = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  const callerSignal = init.signal;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  else callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
};

// Um único cliente por página. Os arquivos importam este módulo com query strings
// diferentes (?v=...), e o navegador trata cada URL como um módulo separado. Sem este
// registro compartilhado, cada cópia criava o próprio GoTrueClient e todos disputavam
// a mesma sessão salva ("Multiple GoTrueClient instances detected"), o que podia
// travar a verificação de login na renovação do token.
export const SUPABASE_SDK_URL = 'https://esm.sh/@supabase/supabase-js@2.120.0';
const shared = typeof window !== 'undefined'
  ? (window.__diarioSupabaseShared ||= {})
  : {};

const createSharedClient = async () => {
  if (!supabaseReady) return null;
  let timer;
  try {
    const { createClient } = await Promise.race([
      import(SUPABASE_SDK_URL),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('O serviço de login demorou para responder.')), 12000);
      })
    ]);
    clearTimeout(timer);
    const client = createClient(supabaseConfig.url, supabaseConfig.publishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        // As páginas de conta (account-system.js) pedem a leitura do retorno do e-mail.
        detectSessionInUrl: Boolean(shared.detectSessionInUrl)
      },
      global: { fetch: fetchWithTimeout }
    });
    if (typeof window !== 'undefined') window.diarioSupabase = client;
    return client;
  } catch (error) {
    clearTimeout(timer);
    shared.error = error?.message || 'Não foi possível carregar o serviço de login.';
    shared.promise = null; // permite nova tentativa sem recarregar
    return null;
  }
};

if (!shared.promise) shared.promise = createSharedClient();

export const supabasePromise = shared.promise.then((client) => {
  supabase = client;
  supabaseLoadError = client ? '' : (shared.error || 'Não foi possível carregar o serviço de login.');
  return client;
});

if (typeof window !== 'undefined' && !window.diarioSupabase) window.diarioSupabase = null;
