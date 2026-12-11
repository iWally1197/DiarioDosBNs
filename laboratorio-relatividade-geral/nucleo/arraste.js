/* Diário dos BNs — estado de ARRASTE / POSICIONAMENTO do Construtor do Universo (sem DOM).

   Regra de ouro: ARRASTAR SIGNIFICA POSICIONAR; SOLTAR SIGNIFICA INSERIR NO UNIVERSO.
   Estados:
     'ocioso'  — nada sendo arrastado;
     'novo'    — um corpo do catálogo segue o cursor. É só um FANTASMA: não existe no mundo físico;
     'mover'   — um corpo já inserido está sendo reposicionado: foi RETIRADO do mundo (simulação pausada) e volta
                 uma única vez ao soltar, ou volta intacto se a operação for cancelada.
   A camada de eventos (ui/interacao.js) traduz ponteiro, teclado, perda de foco e pointercancel nestas chamadas. */

import { posicionarPorRaio, posicionarPorCoordenadas } from './posicionamento.js';

export class Arraste {
  constructor(sim, { aoMudar = () => {} } = {}) {
    this.sim = sim; this.aoMudar = aoMudar;
    this.estado = 'ocioso';
    this.fantasma = null;
    this.altura = 0;      // altura do plano de construção (unidades de cena); 0 = modo plano
  }

  get ativo() { return this.estado !== 'ocioso'; }

  /** Pega um corpo do catálogo. `ajustes`: propriedades escolhidas antes de inserir. */
  comecarNovo(tipo, ajustes = {}) {
    if (this.ativo) this.cancelar('substituido');
    const corpo = this.sim.prepararCorpo(tipo, ajustes);
    this.estado = 'novo';
    this.fantasma = { origem: 'catalogo', tipo, corpo, resultado: null };
    this.aoMudar('inicio', this.fantasma);
    return this.fantasma;
  }

  /** Pega um corpo que já está no universo para reposicioná-lo. */
  comecarMover(id) {
    if (this.ativo) this.cancelar('substituido');
    const corpo = this.sim.mundo.obter(id);
    if (!corpo) throw new RangeError('Esse corpo não está no universo.');
    const edicao = this.sim.iniciarMover(id);
    this.estado = 'mover';
    this.fantasma = { origem: 'universo', tipo: corpo.tipo, corpo, edicao, id, resultado: null, pausou: edicao.estavaRodando };
    this.aoMudar('inicio', this.fantasma);
    return this.fantasma;
  }

  /** O cursor mudou: projeta o raio no plano de construção. Só altera o fantasma. */
  atualizarRaio(raio) {
    if (!this.ativo) return null;
    this.fantasma.resultado = posicionarPorRaio(raio, this.fantasma.corpo, this.sim.mundo.lista(), this.sim.escala, this.altura);
    this.aoMudar('movimento', this.fantasma);
    return this.fantasma.resultado;
  }

  /** Posição digitada (metros, física). */
  atualizarCoordenadas(fisica) {
    if (!this.ativo) return null;
    this.fantasma.resultado = posicionarPorCoordenadas(fisica, this.fantasma.corpo, this.sim.mundo.lista(), this.sim.escala);
    this.aoMudar('movimento', this.fantasma);
    return this.fantasma.resultado;
  }

  /**
   * Soltou: insere (ou devolve, no caso de mover) se a posição for válida; senão cancela com o motivo.
   * opcoes: { velocidade, iniciar } (só para corpos novos; ver Simulacao.inserir).
   * Devolve { ok, id?, motivo? }.
   */
  soltar(opcoes = {}) {
    if (!this.ativo) return { ok: false, motivo: 'Nada está sendo arrastado.' };
    const f = this.fantasma, r = f.resultado;
    if (!r || !r.valido) {
      const motivo = r?.motivo || 'Solte o objeto sobre a malha do espaço-tempo.';
      this.cancelar(motivo);
      return { ok: false, motivo };
    }
    this.estado = 'ocioso'; this.fantasma = null; // o fantasma deixa de existir antes da inserção: nunca há os dois
    try {
      if (f.origem === 'catalogo') {
        const id = this.sim.inserir(f.corpo, r.fisica, opcoes);
        this.aoMudar('inserido', { ...f, id });
        return { ok: true, id };
      }
      this.sim.concluirMover(f.edicao, r.fisica);
      this.aoMudar('movido', f);
      return { ok: true, id: f.id };
    } catch (e) {
      if (f.origem === 'universo') this.sim.cancelarMover(f.edicao);
      this.aoMudar('cancelado', { ...f, motivo: e.message });
      return { ok: false, motivo: e.message };
    }
  }

  /** Cancela (Esc, pointercancel, perda de foco, soltar fora): nenhum corpo é criado; o corpo movido volta intacto. */
  cancelar(motivo = 'Operação cancelada.') {
    if (!this.ativo) return false;
    const f = this.fantasma;
    this.estado = 'ocioso'; this.fantasma = null;
    if (f.origem === 'universo') this.sim.cancelarMover(f.edicao);
    this.aoMudar('cancelado', { ...f, motivo });
    return true;
  }
}
