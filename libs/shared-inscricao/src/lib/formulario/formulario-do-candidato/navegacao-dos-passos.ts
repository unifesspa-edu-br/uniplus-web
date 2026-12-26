import {
  afterNextRender,
  computed,
  type Injector,
  type Signal,
  type WritableSignal,
} from '@angular/core';

import { codigoPrincipalDoCaminho } from './caminho-da-recusa-do-grupo';
import { aCadaPartida } from './a-cada-partida';
import { dentroDeGrupoFechado, tituloDoCartao } from './documento-que-recebe';
import { ehCampoDeDocumento } from './envio-de-documentos';
import { BLOCO_COMPROVACAO_DOCUMENTAL, type PassoPrefixado } from './formulario-do-candidato.model';
import { contemOCampo } from './recusas-do-servidor';
import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';
import type { PassoDoFormulario } from './passos-do-formulario';

/** De onde a navegação parte, e o que a faz recomeçar. */
export interface FontesDaNavegacao {
  readonly partida: Signal<unknown>;
  readonly inicial: Signal<SimulacaoDoFormulario | null>;
  /** Lidos sob demanda: os passos dependem do que a navegação já concluiu. */
  readonly passos: () => readonly PassoDoFormulario[];
  readonly passosPrefixados: () => readonly PassoPrefixado[];
  readonly injector: Injector;
  /** O elemento do formulário, onde se procuram os controles. */
  readonly raiz: () => HTMLElement;
  /** O título da seção atual, onde o foco cai quando nada mais é indicado. */
  readonly titulo: () => HTMLElement | null;
}

/**
 * Onde o candidato está entre os passos — os prefixados e, depois, as seções —, o que ele já deu como
 * concluído e o caminho até um passo ou campo, com o foco. É a única dona desse estado.
 */
export class NavegacaoDosPassos {
  /** As páginas das regras dadas como concluídas: entram na simulação. */
  readonly concluidas: WritableSignal<ReadonlySet<string>>;
  /** Os blocos do sistema dados como concluídos, pela chave do passo: eles não têm página nas regras. */
  private readonly blocosConcluidos: WritableSignal<ReadonlySet<string>>;
  /**
   * O passo escolhido, pela chave: a resposta que esconde ou mostra outra seção não troca a seção em
   * que o candidato está. Se o escolhido some, fica o da mesma posição.
   */
  private readonly escolhida: WritableSignal<{ chave: string | null; indice: number }>;

  /** O documento a que se pediu para ir, para a lista abrir o grupo dele; um objeto a cada pedido. */
  readonly documentoProcurado: WritableSignal<{ readonly campo: string } | null>;

  /** As chaves de todos os passos na ordem em que aparecem: os prefixados e, depois, as seções. */
  readonly chaves = computed(() =>
    [...this.fontes.passosPrefixados(), ...this.fontes.passos()].map((p) => p.chave),
  );
  readonly total = computed(() => this.chaves().length);
  readonly naUltima = computed(() => this.indice() >= this.total() - 1);
  /** O índice entre todos os passos — os prefixados primeiro, depois as seções. */
  readonly indice = computed(() => {
    const { chave, indice } = this.escolhida();
    const achado = chave === null ? -1 : this.chaves().indexOf(chave);
    return achado >= 0 ? achado : Math.max(0, Math.min(indice, this.total() - 1));
  });
  readonly chaveAtual = computed(() => this.chaves()[this.indice()] ?? null);
  readonly passoAtual = computed(
    () => this.fontes.passos().find((p) => p.chave === this.chaveAtual()) ?? null,
  );
  readonly prefixadoAtual = computed(
    () => this.fontes.passosPrefixados().find((p) => p.chave === this.chaveAtual()) ?? null,
  );

  constructor(private readonly fontes: FontesDaNavegacao) {
    const { partida, inicial } = fontes;
    this.concluidas = aCadaPartida(partida, () => new Set(inicial()?.paginasConcluidas ?? []));
    this.blocosConcluidos = aCadaPartida(partida, () => new Set<string>());
    this.escolhida = aCadaPartida(partida, () => ({ chave: null as string | null, indice: 0 }));
    this.documentoProcurado = aCadaPartida(partida, () => null);
  }

  concluido(passo: PassoDoFormulario): boolean {
    return passo.paginasNasRegras.length > 0
      ? passo.paginasNasRegras.every((e) => this.concluidas().has(e))
      : this.blocosConcluidos().has(passo.chave);
  }

  /** Se a seção concluída mostra a pendência em cada campo. */
  mostraPendencia(passo: PassoDoFormulario): boolean {
    return this.concluido(passo);
  }

  escolher(destino: number): void {
    this.escolhida.set({ chave: this.chaves()[destino] ?? null, indice: destino });
  }

  /**
   * Dá os passos como concluídos — as páginas das regras e, no bloco do sistema, a chave — e diz se algo
   * mudou. O passo já concluído não muda a simulação: o conjunto só é trocado quando ganha algo novo.
   */
  concluir(passos: readonly PassoDoFormulario[]): boolean {
    const paginasNovas = passos
      .flatMap((p) => p.paginasNasRegras)
      .filter((e) => !this.concluidas().has(e));
    const blocosNovos = passos
      .filter((p) => p.paginasNasRegras.length === 0 && !this.blocosConcluidos().has(p.chave))
      .map((p) => p.chave);
    if (paginasNovas.length > 0)
      this.concluidas.update((atual) => new Set([...atual, ...paginasNovas]));
    if (blocosNovos.length > 0)
      this.blocosConcluidos.update((atual) => new Set([...atual, ...blocosNovos]));
    return paginasNovas.length > 0 || blocosNovos.length > 0;
  }

  /**
   * Troca de seção e leva o foco ao título dela, para quem navega por teclado ou leitor de tela, ou ao
   * elemento que `foco` indicar depois de a seção aparecer. Na seção em que o candidato já está não há o
   * que esperar: o foco vai na hora, sem ficar pendente para uma renderização qualquer depois — salvo
   * quando `depoisDeRenderizar` diz que o alvo ainda vai aparecer.
   */
  irPara(indice: number, foco?: () => HTMLElement | null, depoisDeRenderizar = false): void {
    const destino = Math.max(0, Math.min(indice, this.total() - 1));
    const focar = (): void => (foco?.() ?? this.fontes.titulo())?.focus();
    const mesmaSecao = destino === this.indice();
    this.escolher(destino);
    if (mesmaSecao && !depoisDeRenderizar) focar();
    else afterNextRender(focar, { injector: this.fontes.injector });
  }

  /**
   * Leva a um passo pela chave — de quem hospeda ou uma seção — e põe o foco no título dele, ou no
   * elemento que `foco` indicar depois de o passo aparecer.
   */
  irAoPasso(chave: string, foco?: () => HTMLElement | null, depoisDeRenderizar = false): void {
    const indice = this.chaves().indexOf(chave);
    if (indice >= 0) this.irPara(indice, foco, depoisDeRenderizar);
  }

  /**
   * Vai à seção dos documentos e põe o foco no título do cartão, depois de a tela o desenhar quando ele
   * ainda não está nela. Falso quando o formulário não tem essa seção.
   */
  irAoDocumento(cartao: string, depoisDeRenderizar = false): boolean {
    const passo = this.fontes.passos().find((p) => p.bloco === BLOCO_COMPROVACAO_DOCUMENTAL);
    if (!passo) return false;
    const titulo = () => tituloDoCartao(this.fontes.raiz(), cartao);
    this.documentoProcurado.set({ campo: cartao });
    const aindaNaoAlcancavel = titulo() === null || dentroDeGrupoFechado(titulo());
    this.irAoPasso(passo.chave, titulo, depoisDeRenderizar || aindaNaoAlcancavel);
    return true;
  }

  /**
   * Vai à seção do campo, grupo ou termo e põe o foco no primeiro controle dele — o recusado pelo
   * servidor ou a pergunta que falta para calcular as modalidades.
   */
  irAoCampo(campo: string, depoisDeRenderizar = false): void {
    const passo = this.fontes.passos().find((p) => contemOCampo(p, campo));
    if (!passo) return;
    if (ehCampoDeDocumento(campo)) this.documentoProcurado.set({ campo });
    const controle = (): HTMLElement | null => this.controleDe(campo, false);
    const recolhido = dentroDeGrupoFechado(controle());
    this.irAoPasso(passo.chave, controle, depoisDeRenderizar || recolhido);
  }

  irAoInicioDoGrupo(codigo: string): void {
    const passo = this.fontes.passos().find((p) => contemOCampo(p, codigo));
    const titulo = (): HTMLElement | null => {
      const grupos = this.fontes.raiz().querySelectorAll<HTMLElement>('[data-campo]');
      return (
        [...grupos].find((grupo) => grupo.dataset['campo'] === codigo)?.querySelector('legend') ??
        null
      );
    };
    if (passo) this.irAoPasso(passo.chave, titulo);
  }

  irASecao(chave: string): void {
    if (this.fontes.passos().some((passo) => passo.chave === chave)) this.irAoPasso(chave);
  }

  /** O primeiro controle do campo, grupo ou termo, ou o da confirmação do campo. */
  controleDe(campo: string, naConfirmacao: boolean): HTMLElement | null {
    const alvo = parteDaTela(this.fontes.raiz(), campo);
    if (alvo?.matches('[tabindex]') && !naConfirmacao) return alvo;
    const parte = controleDaParte(alvo, campo, naConfirmacao);
    if (parte) return parte;
    const seletor = naConfirmacao ? 'input[id$="-confirmacao"]' : 'input, select, textarea, button';
    // O grupo só para leitura não tem controle: o foco vai ao título dele.
    return alvo?.querySelector<HTMLElement>(seletor) ?? alvo?.querySelector('legend') ?? null;
  }
}

/** O que a tela marca com o campo; o campo de uma ocorrência que ela não marca cai no grupo dela. */
function parteDaTela(raiz: HTMLElement, campo: string): HTMLElement | undefined {
  const partes = Array.from(raiz.querySelectorAll<HTMLElement>('[data-campo]'));
  return (
    partes.find((p) => p.dataset['campo'] === campo) ??
    partes.find((p) => p.dataset['campo'] === campo.replace(/\.(bairro|logradouro)$/, '')) ??
    partes.find(
      (p) => p.dataset['campo'] === codigoPrincipalDoCaminho(campo).replace(/\[\d+\]$/, ''),
    )
  );
}

function controleDaParte(
  alvo: HTMLElement | undefined,
  campo: string,
  confirmacao: boolean,
): HTMLElement | null {
  const parte = campo.split('.').at(-1);
  if (confirmacao || (parte !== 'bairro' && parte !== 'logradouro')) return null;
  return alvo?.querySelector<HTMLElement>(`[data-parte="${parte}"]`) ?? null;
}
