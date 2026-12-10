/* Diário dos BNs — ciclo de quadros compartilhado pelos laboratórios 3D.
   - para de verdade quando a aba fica escondida e retoma ao voltar;
   - limita a 30 FPS quando o nível é Baixo (menos calor e bateria no celular);
   - pula o desenho quando o laboratório diz que nada mudou (desenho sob demanda);
   - mede o custo de cada quadro desenhado para o Adaptador de qualidade;
   - com ?debug=fps na URL mostra FPS, p95 e nível num canto da tela. */
import { percentil } from './qualidade.js?v=lab3d-20261209-1';

const MIN_30FPS = 1000 / 30 - 4; // folga para o relógio do monitor não derrubar para 20 FPS
// lido ao carregar: alguns laboratórios limpam o endereço antes de começar a desenhar
const DEBUG_FPS = (() => { try { return new URLSearchParams(location.search).get('debug') === 'fps'; } catch { return false; } })();

/**
 * @param {object} op
 * @param {(t:number, dt:number) => void} op.quadro  desenha um quadro (dt em segundos, já limitado)
 * @param {() => string} [op.nivel]                  nível atual: 'alto' | 'medio' | 'baixo'
 * @param {() => boolean} [op.precisaDesenhar]       false quando a cena está parada e nada mudou
 * @param {(custoMs:number) => void} [op.aoMedir]    recebe o custo de cada quadro desenhado
 * @param {(erro:Error) => void} [op.aoFalhar]
 */
export function criarCiclo({ quadro, nivel = () => 'alto', precisaDesenhar = () => true, aoMedir, aoFalhar }) {
  let raf = 0, ativo = false, ultimoQuadro = 0, ultimoTique = 0, desenhouNoTique = false, forcar = true;
  const debug = criarDebug();

  function tique(t) {
    raf = 0;
    if (!ativo || document.hidden) return;
    // custo do quadro anterior: tempo até o tique seguinte (inclui a GPU, que termina antes dele)
    if (desenhouNoTique) { const custo = t - ultimoTique; aoMedir?.(custo); debug?.custo(custo); }
    ultimoTique = t; desenhouNoTique = false;
    const limitar = nivel() === 'baixo';
    if (!forcar && !precisaDesenhar()) {
      ultimoQuadro = t; // cena parada: ao acordar, o dt recomeça pequeno
    } else if (!limitar || t - ultimoQuadro >= MIN_30FPS) {
      const dt = Math.min(0.05, Math.max(0, (t - (ultimoQuadro || t)) / 1000));
      ultimoQuadro = t; forcar = false;
      try { quadro(t, dt); } catch (erro) { parar(); aoFalhar?.(erro); return; }
      desenhouNoTique = true; debug?.desenhou(t, nivel());
    }
    raf = requestAnimationFrame(tique);
  }
  function aoMudarVisibilidade() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (ativo && !raf) { ultimoQuadro = 0; desenhouNoTique = false; forcar = true; raf = requestAnimationFrame(tique); }
  }
  function iniciar() {
    if (ativo) return;
    ativo = true; ultimoQuadro = 0; desenhouNoTique = false; forcar = true;
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    if (!document.hidden) raf = requestAnimationFrame(tique);
  }
  function parar() {
    ativo = false; cancelAnimationFrame(raf); raf = 0;
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
  }
  // acordar(): desenha pelo menos o próximo quadro, mesmo com a cena parada
  return { iniciar, parar, acordar: () => { forcar = true; }, get ativo() { return ativo; } };
}

function criarDebug() {
  if (!DEBUG_FPS) return null;
  const caixa = document.createElement('output');
  caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,.75);color:#9f9;font:12px/1.3 ui-monospace,monospace;pointer-events:none;white-space:pre';
  document.body.append(caixa);
  let tempos = [], custos = [], inicio = 0, nv = '';
  return {
    custo(ms) { custos.push(ms); },
    desenhou(t, n) {
      nv = n; tempos.push(t); if (!inicio) inicio = t;
      if (t - inicio < 1000) return;
      const fps = (tempos.length - 1) / ((t - tempos[0]) / 1000 || 1);
      caixa.textContent = `${fps.toFixed(0)} FPS · p95 ${percentil(custos, 0.95).toFixed(1)} ms · ${nv}`;
      tempos = [t]; custos = []; inicio = t;
    }
  };
}
