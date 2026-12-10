/* Diário dos BNs — Movimento retilíneo: bancada de medição.
   Sensores de passagem (fotoportas) em duas posições, registro de medições, dados em CSV,
   configuração salva no dispositivo e link do experimento. Os números vêm de modelo.js: o sensor
   "acende" quando o instante da pista passa pelo instante exato do cruzamento. */
import * as M from './modelo.js?v=movimento-20261210-6';

const $ = (id) => document.getElementById(id);
const CHAVE = 'diario-bns-movimento-config';
const MAX_REGISTRO = 200;

/** número para CSV em pt-BR: vírgula decimal, sinal de menos comum (planilhas entendem) */
const csvNum = (n, casas = 3) => (Math.abs(n) < 0.5 * 10 ** -casas ? 0 : n).toFixed(casas).replace('.', ',');
export function montarCSV(linhas) { return '﻿' + linhas.map((l) => l.join(';')).join('\r\n') + '\r\n'; }
function baixar(nome, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nome; a.hidden = true;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const hoje = () => new Date().toISOString().slice(0, 10);

/* ---------- configuração ↔ endereço (?a=mruv:x0:v0:a&b=…) ---------- */
const LIM = { x0: 1000, v0: 100, a: 20, duracao: [0.5, 600], chegada: 1000, sensor: 1000 };
const finito = (v, lim) => Number.isFinite(v) && Math.abs(v) <= lim;
export function configParaParametros(c) {
  const p = new URLSearchParams();
  if (c.modo === 'comparar') p.set('aba', 'comparar');
  const carro = (k) => { const m = c.carros[k], q = m[m.tipo]; return [m.tipo, q.x0, q.v0, ...(m.tipo === 'mruv' ? [q.a] : [])].join(':'); };
  p.set('a', carro('A')); if (c.modo === 'comparar') p.set('b', carro('B'));
  p.set('d', String(c.duracao));
  if (c.frenagem) p.set('f', '1');
  if (c.modo === 'comparar') p.set('c', String(c.chegada));
  p.set('s', c.sensores.join(':'));
  return p;
}
/** lê o endereço; devolve só o que for válido (o resto fica com os valores padrão) */
export function parametrosParaConfig(busca) {
  const q = new URLSearchParams(busca), c = {};
  const carro = (txt) => {
    const [tipo, ...nums] = String(txt).split(':'); const [x0, v0, a = 0] = nums.map(Number);
    if ((tipo !== 'mru' && tipo !== 'mruv') || !finito(x0, LIM.x0) || !finito(v0, LIM.v0) || !finito(a, LIM.a)) return null;
    return { tipo, valores: tipo === 'mru' ? { x0, v0 } : { x0, v0, a } };
  };
  for (const [k, id] of [['a', 'A'], ['b', 'B']]) if (q.has(k)) { const r = carro(q.get(k)); if (r) (c.carros ??= {})[id] = r; }
  if (q.get('aba') === 'comparar') c.modo = 'comparar';
  const d = Number(q.get('d')); if (q.has('d') && d >= LIM.duracao[0] && d <= LIM.duracao[1]) c.duracao = d;
  if (q.get('f') === '1') c.frenagem = true;
  const ch = Number(q.get('c')); if (q.has('c') && finito(ch, LIM.chegada)) c.chegada = ch;
  if (q.has('s')) { const s = q.get('s').split(':').map(Number); if (s.length === 2 && s.every((x) => finito(x, LIM.sensor))) c.sensores = s; }
  return c;
}

/**
 * @param {{
 *   obter: () => ({ moveis, op, duracao, t, modo }),
 *   config: () => object, aplicarConfig: (c: object) => void,
 *   sensores: () => number[], definirSensores: (s: number[]) => void,
 *   vel: { fmt: (v:number) => string, unidade: () => string },
 *   fmt: (n:number, casas?:number) => string, avisar: (msg:string) => void
 * }} api
 */
export function criarInstrumentos(api) {
  const { fmt } = api;
  let chave = '', passagens = [], revelado = '';
  const registro = [];

  /* ---------- sensores de passagem ---------- */
  function preparar() {
    const d = api.obter(), s = api.sensores();
    const k = JSON.stringify([d.moveis, d.op, d.duracao, s]);
    if (k === chave) return d;
    chave = k; revelado = '';
    passagens = d.moveis.map((m) => ({ id: m.id, por: s.map((x) => M.cruzamentos(m, x, d.duracao, d.op).map((t) => ({ t, v: M.estado(m, t, d.op).v }))) }));
    return d;
  }
  /** chamado a cada quadro; só refaz a tabela quando um sensor é atravessado */
  function atualizar() {
    const d = preparar();
    const assinatura = passagens.map((p) => p.por.map((l) => l.filter((x) => x.t <= d.t + 1e-9).length).join(',')).join('|') + api.vel.unidade();
    if (assinatura === revelado) return;
    revelado = assinatura;
    const s = api.sensores(), un = api.vel.unidade(), linhas = [], resumo = [];
    for (const p of passagens) {
      const [l1, l2] = p.por.map((l) => l.filter((x) => x.t <= d.t + 1e-9));
      const tr = document.createElement('tr'), th = document.createElement('th'); th.scope = 'row';
      const chip = document.createElement('span'); chip.className = `mr-chip mr-chip-${p.id}`; chip.setAttribute('aria-hidden', 'true'); chip.textContent = p.id;
      const nome = document.createElement('span'); nome.className = 'sr-only'; nome.textContent = `Carrinho ${p.id}`;
      th.append(chip, nome); tr.append(th);
      const cel = (txt, titulo) => { const c = document.createElement('td'); c.textContent = txt; if (titulo) c.title = titulo; tr.append(c); };
      const tempo = (l) => (l.length ? `${fmt(l[0].t)} s${l.length > 1 ? ` (+${l.length - 1})` : ''}` : '—');
      cel(tempo(l1), l1.length > 1 ? `Passou de novo em ${l1.slice(1).map((x) => fmt(x.t)).join(', ')} s` : '');
      cel(tempo(l2), l2.length > 1 ? `Passou de novo em ${l2.slice(1).map((x) => fmt(x.t)).join(', ')} s` : '');
      if (l1.length && l2.length && Math.abs(l2[0].t - l1[0].t) > 1e-9) {
        const dt = l2[0].t - l1[0].t, vm = (s[1] - s[0]) / dt, am = (l2[0].v - l1[0].v) / dt;
        cel(`${fmt(Math.abs(dt))} s`); cel(`${api.vel.fmt(vm)} ${un}`); cel(`${fmt(am)} m/s²`);
        resumo.push(`Carrinho ${p.id}: Δt = ${fmt(Math.abs(dt))} s, velocidade média ${api.vel.fmt(vm)} ${un}, aceleração média ${fmt(am)} m/s².`);
      } else { cel('—'); cel('—'); cel('—'); }
      linhas.push(tr);
    }
    $('mr-sensores-corpo').replaceChildren(...linhas);
    $('mr-sensores-resumo').textContent = resumo.join(' ');
  }

  function definirSensor(i, txt) {
    const v = Number(String(txt).trim().replace('−', '-').replace(',', '.')), campo = $(`mr-s${i + 1}`), erro = $(`mr-s${i + 1}-erro`);
    const msg = !String(txt).trim() || !Number.isFinite(v) ? 'Digite a posição em metros (use vírgula para decimais).' : Math.abs(v) > LIM.sensor ? 'A posição deve ficar entre −1000 e 1000 m.' : '';
    campo.setAttribute('aria-invalid', msg ? 'true' : 'false'); erro.hidden = !msg; erro.querySelector('span').textContent = msg;
    if (msg) return;
    const s = api.sensores().slice(); s[i] = v; api.definirSensores(s);
    chave = ''; atualizar();
  }
  for (const i of [0, 1]) {
    const el = $(`mr-s${i + 1}`);
    el.addEventListener('change', () => definirSensor(i, el.value));
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') definirSensor(i, el.value); });
  }
  function preencher() { api.sensores().forEach((x, i) => { $(`mr-s${i + 1}`).value = fmt(x, 1).replace('−', '-'); }); }

  /* ---------- registro de medições ---------- */
  function registrar() {
    const d = api.obter();
    if (registro.length + d.moveis.length > MAX_REGISTRO) { api.avisar(`O registro guarda até ${MAX_REGISTRO} linhas. Apague ou baixe o registro para continuar.`); return; }
    for (const m of d.moveis) { const e = M.estado(m, d.t, d.op); registro.push({ n: registro.length + 1, id: m.id, t: d.t, x: e.x, v: e.v, a: e.a }); }
    desenharRegistro();
    api.avisar(`Medição registrada em t = ${fmt(d.t)} s.`);
  }
  function desenharRegistro() {
    const un = api.vel.unidade();
    $('mr-reg-v').textContent = `v (${un})`;
    const linhas = registro.map((r) => {
      const tr = document.createElement('tr');
      for (const [txt, cab] of [[String(r.n), true], [r.id], [fmt(r.t)], [fmt(r.x)], [api.vel.fmt(r.v)], [fmt(r.a)]]) {
        const c = document.createElement(cab ? 'th' : 'td'); if (cab) c.scope = 'row'; c.textContent = txt; tr.append(c);
      }
      return tr;
    });
    $('mr-reg-corpo').replaceChildren(...linhas);
    $('mr-reg-vazio').hidden = registro.length > 0;
    $('mr-reg-tabela').hidden = registro.length === 0;
    $('mr-reg-apagar').disabled = $('mr-reg-csv').disabled = registro.length === 0;
  }
  $('mr-registrar').addEventListener('click', registrar);
  $('mr-reg-apagar').addEventListener('click', () => { registro.length = 0; desenharRegistro(); api.avisar('Registro apagado.'); });
  $('mr-reg-csv').addEventListener('click', () => {
    const linhas = [['n', 'carrinho', 't (s)', 'x (m)', 'v (m/s)', 'a (m/s²)'], ...registro.map((r) => [r.n, r.id, csvNum(r.t), csvNum(r.x), csvNum(r.v), csvNum(r.a)])];
    baixar(`registro-movimento-${hoje()}.csv`, montarCSV(linhas));
    api.avisar('Registro baixado em CSV (separador ponto e vírgula, vírgula decimal).');
  });

  /* ---------- dados do experimento inteiro em CSV ---------- */
  $('mr-dados-csv').addEventListener('click', () => {
    const d = api.obter(), passo = Number($('mr-dados-passo').value) || 0.5, dois = d.moveis.length > 1;
    const cab = ['t (s)']; for (const m of d.moveis) { const s = dois ? m.id : ''; cab.push(`x${s} (m)`, `v${s} (m/s)`, `a${s} (m/s²)`); }
    const linhas = [cab];
    for (const t of M.instantesAmostra(d.duracao, passo, 6001)) {
      const l = [csvNum(t)]; for (const m of d.moveis) { const e = M.estado(m, t, d.op); l.push(csvNum(e.x), csvNum(e.v), csvNum(e.a)); } linhas.push(l);
    }
    baixar(`dados-movimento-${hoje()}.csv`, montarCSV(linhas));
    api.avisar(`Dados baixados: ${linhas.length - 1} linhas, de ${String(passo).replace('.', ',')} em ${String(passo).replace('.', ',')} s.`);
  });

  /* ---------- salvar no dispositivo e link ---------- */
  const salvo = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { return null; } };
  const mostrarSalvo = () => { $('mr-abrir-salvo').disabled = !salvo(); };
  $('mr-salvar').addEventListener('click', () => {
    try { localStorage.setItem(CHAVE, JSON.stringify(api.config())); api.avisar('Experimento salvo neste dispositivo.'); }
    catch { api.avisar('Não foi possível salvar neste navegador (o armazenamento local está bloqueado).'); }
    mostrarSalvo();
  });
  $('mr-abrir-salvo').addEventListener('click', () => {
    const c = salvo(); if (!c) return;
    // reaproveita a validação do endereço: um valor fora das faixas é ignorado
    api.aplicarConfig(parametrosParaConfig(configParaParametros(c)));
    api.avisar('Experimento salvo aberto.');
  });
  $('mr-link').addEventListener('click', async () => {
    const u = new URL(location.href); u.search = configParaParametros(api.config()).toString(); u.hash = '';
    const campo = $('mr-link-texto'); campo.value = u.href; campo.hidden = false;
    try { await navigator.clipboard.writeText(u.href); api.avisar('Link do experimento copiado.'); }
    catch { campo.focus(); campo.select(); api.avisar('Link pronto no campo abaixo: copie com Ctrl + C.'); }
  });
  mostrarSalvo(); preencher(); desenharRegistro();

  return {
    atualizar,
    /** o experimento mudou */
    reiniciar() { chave = ''; preencher(); atualizar(); },
    unidadeMudou() { revelado = ''; atualizar(); desenharRegistro(); },
    get registro() { return registro.map((r) => ({ ...r })); }
  };
}
