/* Diário dos BNs — lente divergente: ícones. Traços do Lucide 1.96.0 (licença ISC, https://lucide.dev), sem alteração; só
   "lente" é nosso, na mesma grade de 24. A espessura (1,7) é a do sistema de design. */
const NS = 'http://www.w3.org/2000/svg';
const TRACOS = {
  selecionar: [['path', { d: 'M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z' }]],
  objeto: [['path', { d: 'm18 9-6-6-6 6' }], ['path', { d: 'M12 3v14' }], ['path', { d: 'M5 21h14' }]],
  regua: [['path', { d: 'M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z' }], ['path', { d: 'm14.5 12.5 2-2' }], ['path', { d: 'm11.5 9.5 2-2' }], ['path', { d: 'm8.5 6.5 2-2' }], ['path', { d: 'm17.5 15.5 2-2' }]],
  medir: [['path', { d: 'M10 15v-3' }], ['path', { d: 'M14 15v-3' }], ['path', { d: 'M18 15v-3' }], ['path', { d: 'M2 8V4' }], ['path', { d: 'M22 6H2' }], ['path', { d: 'M22 8V4' }], ['path', { d: 'M6 15v-3' }], ['rect', { x: '2', y: '12', width: '20', height: '8', rx: '2' }]],
  zoom: [['circle', { cx: '11', cy: '11', r: '8' }], ['line', { x1: '21', x2: '16.65', y1: '21', y2: '16.65' }], ['line', { x1: '11', x2: '11', y1: '8', y2: '14' }], ['line', { x1: '8', x2: '14', y1: '11', y2: '11' }]],
  afastar: [['circle', { cx: '11', cy: '11', r: '8' }], ['line', { x1: '21', x2: '16.65', y1: '21', y2: '16.65' }], ['line', { x1: '8', x2: '14', y1: '11', y2: '11' }]],
  marcador: [['path', { d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' }], ['circle', { cx: '12', cy: '10', r: '3' }]],
  olho: [['path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' }], ['circle', { cx: '12', cy: '12', r: '3' }]],
  painel: [['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }], ['path', { d: 'M15 3v18' }]],
  ferramentas: [['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }], ['path', { d: 'M9 3v18' }]],
  cheia: [['path', { d: 'M15 3h6v6' }], ['path', { d: 'm21 3-7 7' }], ['path', { d: 'm3 21 7-7' }], ['path', { d: 'M9 21H3v-6' }]],
  sair: [['path', { d: 'm14 10 7-7' }], ['path', { d: 'M20 10h-6V4' }], ['path', { d: 'm3 21 7-7' }], ['path', { d: 'M4 14h6v6' }]],
  ajustar: [['path', { d: 'M3 7V5a2 2 0 0 1 2-2h2' }], ['path', { d: 'M17 3h2a2 2 0 0 1 2 2v2' }], ['path', { d: 'M21 17v2a2 2 0 0 1-2 2h-2' }], ['path', { d: 'M7 21H5a2 2 0 0 1-2-2v-2' }]],
  centralizar: [['line', { x1: '2', x2: '5', y1: '12', y2: '12' }], ['line', { x1: '19', x2: '22', y1: '12', y2: '12' }], ['line', { x1: '12', x2: '12', y1: '2', y2: '5' }], ['line', { x1: '12', x2: '12', y1: '19', y2: '22' }], ['circle', { cx: '12', cy: '12', r: '7' }], ['circle', { cx: '12', cy: '12', r: '3' }]],
  grade: [['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }], ['path', { d: 'M3 9h18' }], ['path', { d: 'M3 15h18' }], ['path', { d: 'M9 3v18' }], ['path', { d: 'M15 3v18' }]],
  reiniciar: [['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }], ['path', { d: 'M3 3v5h5' }]],
  mais: [['path', { d: 'M5 12h14' }], ['path', { d: 'M12 5v14' }]],
  menos: [['path', { d: 'M5 12h14' }]],
  fechar: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
  baixo: [['path', { d: 'm6 9 6 6 6-6' }]],
  esquerda: [['path', { d: 'm15 18-6-6 6-6' }]],
  direita: [['path', { d: 'm9 18 6-6-6-6' }]],
  certo: [['path', { d: 'M20 6 9 17l-5-5' }]],
  apagar: [['path', { d: 'M10 11v6' }], ['path', { d: 'M14 11v6' }], ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }], ['path', { d: 'M3 6h18' }], ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }]],
  menu: [['path', { d: 'M4 5h16' }], ['path', { d: 'M4 12h16' }], ['path', { d: 'M4 19h16' }]],
  voltar: [['path', { d: 'm12 19-7-7 7-7' }], ['path', { d: 'M19 12H5' }]],
  lente: [['path', { d: 'M7 3h10c-3.2 6-3.2 12 0 18H7c3.2-6 3.2-12 0-18Z' }]]
};
export function icone(nome) {
  const e = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'ld-ic' })) e.setAttribute(k, v);
  for (const [t, at] of TRACOS[nome]) { const p = document.createElementNS(NS, t); for (const k in at) p.setAttribute(k, at[k]); e.append(p); }
  return e;
}
