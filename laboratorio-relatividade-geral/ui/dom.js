/* Diário dos BNs — construção de elementos sem innerHTML com dados.
   h(tag, props, ...filhos): textos entram como nós de texto (sempre seguros). A propriedade `rico` aceita só textos
   fixos escritos no próprio laboratório (explicações com <var>, <sub>, <b>) — nunca dados vindos do aluno ou do banco. */

export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'texto') el.textContent = v;
    else if (k === 'rico') el.innerHTML = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'hidden', 'disabled', 'selected', 'open'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false) el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  return el;
}

/** Troca todo o conteúdo de um elemento. */
export function preencher(el, ...filhos) { el.replaceChildren(...filhos.flat(Infinity).filter((f) => f != null && f !== false)); return el; }

let contador = 0;
export const novoId = (prefixo = 'rg') => `${prefixo}-${++contador}`;
