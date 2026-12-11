/* Diário dos BNs — exportação e tabelas dos dados do Laboratório de Relatividade Geral.

   CSV no formato que o Excel e o LibreOffice em português abrem direto: ponto e vírgula como separador, vírgula
   decimal, cabeçalho com a grandeza e a unidade, UTF-8 com BOM. O arquivo é gerado no próprio navegador (Blob):
   nada é enviado a servidor. A tabela HTML é a alternativa acessível de cada gráfico. */

import { esc, num } from './formatos.js';

/** Número para CSV: até `sig` algarismos significativos, vírgula decimal, expoente com E (ex.: 1,2345E-21). */
export function numeroCsv(v, sig = 10) {
  if (v == null || !Number.isFinite(v)) return '';
  if (v === 0) return '0';
  const a = Math.abs(v);
  const s = a >= 1e-4 && a < 1e9 ? String(Number(v.toPrecision(sig))) : v.toExponential(sig - 1).replace(/\.?0+e/, 'e');
  return s.replace('.', ',').replace('e', 'E').replace('E+', 'E');
}

const campoCsv = (t) => { const s = String(t ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/**
 * colunas: [{ titulo, unidade, valores (array ou typed array) }]; notas: linhas de comentário no início
 * (modelo usado, data, etc.). Devolve o texto do CSV.
 */
export function paraCsv(colunas, { notas = [] } = {}) {
  if (!colunas.length) throw new RangeError('Não há dados para exportar.');
  const n = Math.max(...colunas.map((c) => c.valores.length));
  const linhas = notas.map((t) => campoCsv(`# ${t}`));
  linhas.push(colunas.map((c) => campoCsv(c.unidade ? `${c.titulo} (${c.unidade})` : c.titulo)).join(';'));
  for (let i = 0; i < n; i++) linhas.push(colunas.map((c) => numeroCsv(c.valores[i])).join(';'));
  return '﻿' + linhas.join('\r\n') + '\r\n';
}

/** Baixa um texto como arquivo (Blob local). */
export function baixarTexto(nome, texto, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Nome de arquivo seguro: sem acentos (há navegadores que descartam o nome com caracteres fora do ASCII e
    gravam só "download"), com letras, números, ponto, hífen e sublinhado. */
export const nomeArquivo = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, ' ')
  .trim().replace(/\s+/g, '-').replace(/-{2,}/g, '-').slice(0, 80) || 'dados';

/**
 * Tabela equivalente a um gráfico (acessível). Mostra no máximo `max` linhas igualmente espaçadas e avisa quantas
 * há no total; o CSV leva todas.
 */
export function tabelaHtml(colunas, { max = 30, legenda = '' } = {}) {
  const n = Math.max(0, ...colunas.map((c) => c.valores.length));
  if (!n) return `<p class="rg-nota">Ainda não há dados: rode a simulação.</p>`;
  const passo = Math.max(1, Math.ceil(n / max)), linhas = [];
  for (let i = 0; i < n; i += passo) linhas.push(i);
  if (linhas[linhas.length - 1] !== n - 1) linhas.push(n - 1);
  const cab = colunas.map((c) => `<th scope="col">${esc(c.titulo)}${c.unidade ? ` (${esc(c.unidade)})` : ''}</th>`).join('');
  const corpo = linhas.map((i) => `<tr>${colunas.map((c) => `<td>${esc(num(c.valores[i], 4))}</td>`).join('')}</tr>`).join('');
  const nota = passo > 1 ? ` Mostrando ${linhas.length} de ${n} linhas; o CSV traz todas.` : '';
  return `<table class="rg-tabela rg-tabela-dados"><caption>${esc(legenda)}${esc(nota)}</caption><thead><tr>${cab}</tr></thead><tbody>${corpo}</tbody></table>`;
}
