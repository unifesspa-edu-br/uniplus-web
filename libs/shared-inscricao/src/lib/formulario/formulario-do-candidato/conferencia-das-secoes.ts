import { computed, type Signal } from '@angular/core';

import {
  avaliarConfirmacoes,
  type EstadoDaConfirmacao,
  type RespostasGravadas,
} from './confirmacao-do-campo';
import { type DocumentoQueFalta, textoDosDocumentosQueFaltam } from './documentos-que-faltam';
import { ehCampoDeDocumento } from './envio-de-documentos';
import {
  BLOCO_COMPROVACAO_DOCUMENTAL,
  type PassoPrefixado,
  type RespostaFixa,
} from './formulario-do-candidato.model';
import type { NavegacaoDosPassos } from './navegacao-dos-passos';
import type { PassoDoFormulario } from './passos-do-formulario';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import {
  type PendenciaDoPasso,
  pendenciasDo,
  type PreenchimentoDoPasso,
} from './pendencias-do-passo';
import type { RespostasDoFormulario } from './respostas-do-formulario';

/** As pendências de uma seção. */
export interface PendenciaDaSecao {
  readonly chave: string;
  readonly titulo: string;
  readonly itens: readonly PendenciaDoPasso[];
}

/** O que a conferência pede à tela: dizer algo ao leitor de tela e barrar o avanço do passo de quem hospeda. */
export interface AvisosDaTela {
  dizer(texto: string): void;
  barrarAvanco(chavePrefixada: string): void;
}

/** O que a conferência lê do formulário. */
export interface FontesDaConferencia {
  readonly navegacao: NavegacaoDosPassos;
  readonly respostas: RespostasDoFormulario;
  readonly respostasFixas: Signal<Readonly<Partial<Record<string, RespostaFixa>>>>;
  readonly passos: () => readonly PassoDoFormulario[];
  readonly passosPrefixados: () => readonly PassoPrefixado[];
  readonly permissao: () => PermissaoDeEdicao | null;
  readonly gravadas: () => RespostasGravadas | null;
  readonly exigirSecaoValida: () => boolean;
  readonly documentosQueFaltam: () => readonly DocumentoQueFalta[];
  readonly aguardaVerificacaoDosDocumentos: () => boolean;
  readonly avisoDaVerificacao: () => string;
  /** Os passos como ficariam com estas páginas concluídas; nulo quando as regras não se interpretam. */
  readonly passosComPaginasConcluidas: (
    paginas: ReadonlySet<string>,
  ) => readonly PassoDoFormulario[] | null;
  readonly avisos: AvisosDaTela;
}

/**
 * Confere as seções contra o que falta: as pendências de cada uma, a conclusão de todas de uma vez, o
 * avanço barrado pela primeira que falha. Não guarda estado: lê as respostas e a navegação e leva a
 * tela ao que falta.
 */
export class ConferenciaDasSecoes {
  /** As seções com pendência, contadas como ficariam com todas concluídas, sem concluí-las. */
  private readonly pendenciasCompletas = computed(() => {
    const passos = this.passosComTodasConcluidas();
    const confirmacoes = avaliarConfirmacoes(passos, this.entradaDasConfirmacoes());
    const preenchimento = this.preenchimentoCom(confirmacoes);
    return passos
      .map((passo) => ({ passo, pendencias: pendenciasDo(passo, preenchimento) }))
      .filter((secao) => secao.pendencias.length > 0);
  });

  /**
   * As pendências das seções, sem dar nenhuma como concluída: o que o candidato ainda tem de resolver.
   * Quem hospeda monta daqui o motivo de o envio não seguir; a conclusão usa essa conta.
   */
  readonly pendenciasPorSecao = computed<readonly PendenciaDaSecao[]>(() =>
    this.pendenciasCompletas().map(({ passo, pendencias }) => ({
      chave: passo.chave,
      titulo: passo.titulo,
      itens: pendencias,
    })),
  );

  readonly confirmacoes = computed(() =>
    avaliarConfirmacoes(this.fontes.passos(), this.entradaDasConfirmacoes()),
  );

  /** As chaves das seções que têm pendência. */
  readonly chavesComPendencia = computed(
    () => new Set(this.pendenciasCompletas().map((s) => s.passo.chave)),
  );

  /** As chaves das seções com ao menos uma pergunta sem resposta, e não só resposta a corrigir. */
  readonly chavesComPerguntaSemResposta = computed(
    () =>
      new Set(
        this.pendenciasCompletas()
          .filter((s) => s.pendencias.some((p) => p.semResposta))
          .map((s) => s.passo.chave),
      ),
  );

  /** As chaves das seções que não passam por concluídas: com pendência ou à espera da verificação. */
  readonly chavesSemConclusao = computed<ReadonlySet<string>>(() => {
    const emEspera = this.fontes.passos().filter((passo) => this.esperaVerificacao(passo));
    return new Set([...this.chavesComPendencia(), ...emEspera.map((passo) => passo.chave)]);
  });

  constructor(private readonly fontes: FontesDaConferencia) {}

  private entradaDasConfirmacoes(): Parameters<typeof avaliarConfirmacoes>[1] {
    const { respostas, respostasFixas } = this.fontes;
    return {
      respostas: respostas.respostasComAsFixas(),
      grupos: respostas.grupos(),
      confirmacoes: respostas.confirmacoes(),
      fixas: respostasFixas(),
      permissao: this.fontes.permissao(),
      gravadas: this.fontes.gravadas(),
    };
  }

  /**
   * Os passos como ficariam com todas as seções concluídas, sem concluí-las: concluir pode tornar não
   * informado o opcional em branco e mostrar um obrigatório, e o motivo do envio precisa contar com ele.
   */
  private passosComTodasConcluidas(): readonly PassoDoFormulario[] {
    let paginas: ReadonlySet<string> = new Set(this.fontes.navegacao.concluidas());
    let passos = this.fontes.passos();
    for (;;) {
      const novas = passos.flatMap((p) => p.paginasNasRegras).filter((e) => !paginas.has(e));
      if (novas.length === 0) return passos;
      paginas = new Set([...paginas, ...novas]);
      const interpretados = this.fontes.passosComPaginasConcluidas(paginas);
      if (interpretados === null) return passos;
      passos = interpretados;
    }
  }

  private pendenciasDoPasso(passo: PassoDoFormulario): PendenciaDoPasso[] {
    return pendenciasDo(passo, this.preenchimentoCom(this.confirmacoes()));
  }

  private preenchimentoCom(
    confirmacoes: ReadonlyMap<string, EstadoDaConfirmacao>,
  ): PreenchimentoDoPasso {
    const { respostas } = this.fontes;
    return {
      aceitos: respostas.aceitos(),
      confirmacoes,
      semCobranca: respostas.fixasSemResposta(),
      respostas: respostas.respostasComAsFixas(),
      grupos: respostas.grupos(),
      documentosQueFaltam: this.fontes.documentosQueFaltam(),
    };
  }

  /** Cada documento, pergunta, aceite ou confirmação sem resposta na seção, na ordem. */
  perguntasQueFaltamNo(passo: PassoDoFormulario): PendenciaDoPasso[] {
    return this.pendenciasDoPasso(passo).filter((pendencia) => pendencia.semResposta);
  }

  /**
   * Como no envio, conclui todas as seções se não há pendências e devolve a quantidade delas.
   * Com pendências, não conclui nenhuma; quem hospeda decide para onde levar.
   */
  concluirTodas(): number {
    const total = this.pendenciasCompletas().reduce((soma, s) => soma + s.pendencias.length, 0);
    if (total === 0) this.concluirTodasSemPendencia();
    return total;
  }

  private concluirTodasSemPendencia(): void {
    this.concluirAte(() => false);
  }

  private concluirAte(condicao: () => boolean): void {
    while (!condicao() && this.fontes.navegacao.concluir(this.fontes.passos())) {
      // Concluir pode revelar outra seção ou campo.
    }
  }

  /**
   * Leva ao campo ou ao cartão do documento pendente. O foco só espera a tela desenhar o campo quando
   * ele ainda não está nela.
   */
  irAoCampoPendente(chave: string, pendencia: PendenciaDoPasso): void {
    const { navegacao } = this.fontes;
    if (ehCampoDeDocumento(pendencia.campo)) {
      navegacao.irAoDocumento(pendencia.campo);
      return;
    }
    const controle = (): HTMLElement | null =>
      navegacao.controleDe(pendencia.campo, pendencia.naConfirmacao);
    navegacao.irAoPasso(chave, controle, controle() === null);
  }

  /**
   * Com `exigirSecaoValida`, dá as seções de agora até antes do `destino` como concluídas e, na primeira
   * com pendência, fica nela, põe o foco no primeiro campo pendente e anuncia. O passo prefixado sem
   * `concluido` também barra, e a tela avisa quem hospeda, que dá o foco e o motivo. Diz se barrou.
   */
  pendenciaAntesDe(destino: number): boolean {
    const { navegacao, exigirSecaoValida } = this.fontes;
    if (!exigirSecaoValida() || destino <= navegacao.indice()) return false;
    const chaveDoDestino = navegacao.chaves()[destino];
    // As chaves são relidas a cada passo: concluir uma seção pode mostrar outra no caminho.
    for (let i = navegacao.indice(); ; i++) {
      const chave = navegacao.chaves()[i];
      if (chave === undefined || chave === chaveDoDestino) break;
      // Concluir pode esconder o destino: o que ficou no lugar dele é o novo destino, e não se valida.
      // Depois da última seção não há destino, e a última é validada como as outras.
      if (chaveDoDestino !== undefined && !navegacao.chaves().includes(chaveDoDestino)) break;
      if (this.barraNoPasso(chave)) return true;
    }
    return false;
  }

  /**
   * Concluir uma seção pode criar pendência numa já conferida: a primeira é a de como ficariam todas as
   * seções concluídas. Sem pendência, ainda barra a seção que espera a verificação dos documentos.
   * Na seção dos documentos, o que falta enviar vem antes do que espera a verificação.
   */
  irAPrimeiraPendencia(): void {
    const primeira = this.pendenciasCompletas()[0];
    if (!primeira) {
      this.fontes.passos().some((passo) => this.barraNoPasso(passo.chave));
      return;
    }
    const { chave } = primeira.passo;
    this.concluirAteAparecer(chave, primeira.pendencias[0]);
    this.barraNoPasso(chave);
  }

  irAPendencia(chave: string, item: PendenciaDoPasso): void {
    const secao = this.concluirAteAparecer(chave, item);
    if (!secao) return;
    this.fontes.navegacao.concluir([secao]);
    this.irAoCampoPendente(chave, item);
  }

  private concluirAteAparecer(
    chave: string,
    item: PendenciaDoPasso,
  ): PassoDoFormulario | undefined {
    this.concluirAte(() => this.secaoComPendencia(chave, item) !== undefined);
    return this.secaoComPendencia(chave, item);
  }

  private secaoComPendencia(chave: string, item: PendenciaDoPasso): PassoDoFormulario | undefined {
    const secao = this.fontes.passos().find((p) => p.chave === chave);
    const temAPendencia =
      secao !== undefined &&
      this.pendenciasDoPasso(secao).some(
        (atual) => atual.campo === item.campo && atual.naConfirmacao === item.naConfirmacao,
      );
    return temAPendencia ? secao : undefined;
  }

  private barraNoPasso(chave: string): boolean {
    const prefixado = this.fontes.passosPrefixados().find((p) => p.chave === chave);
    if (prefixado) return this.barraNoPrefixado(prefixado);
    const secao = this.fontes.passos().find((p) => p.chave === chave);
    if (!secao) return false;
    return this.barraNaSecao(secao) || this.barraPelaVerificacao(secao);
  }

  private barraNoPrefixado(prefixado: PassoPrefixado): boolean {
    if (prefixado.concluido === true) return false;
    this.fontes.avisos.barrarAvanco(prefixado.chave);
    return true;
  }

  private esperaVerificacao(secao: PassoDoFormulario): boolean {
    return (
      secao.bloco === BLOCO_COMPROVACAO_DOCUMENTAL && this.fontes.aguardaVerificacaoDosDocumentos()
    );
  }

  private barraPelaVerificacao(secao: PassoDoFormulario): boolean {
    if (!this.esperaVerificacao(secao)) return false;
    this.fontes.navegacao.irAoPasso(secao.chave);
    this.fontes.avisos.dizer(this.fontes.avisoDaVerificacao());
    return true;
  }

  private barraNaSecao(secao: PassoDoFormulario): boolean {
    const { navegacao, passos, avisos } = this.fontes;
    navegacao.concluir([secao]);
    // Relido depois de concluir: a conclusão pode revelar o que ainda falta na seção.
    const passo = passos().find((p) => p.chave === secao.chave) ?? secao;
    const pendentes = this.pendenciasDoPasso(passo);
    if (pendentes.length === 0) return false;
    this.irAoCampoPendente(passo.chave, pendentes[0]);
    avisos.dizer(textoDasPendenciasDaSecao(pendentes.length, passo.titulo));
    return true;
  }

  /**
   * Chega ao passo do indicador: para trás ou para um passo já liberado vai direto; para frente, só
   * com as seções do caminho sem pendência.
   */
  irParaSePermitido(destino: number): void {
    const { navegacao } = this.fontes;
    const chave = navegacao.chaves()[destino];
    if (this.pendenciaAntesDe(destino)) return;
    // Concluir uma seção pode mostrar outra: o destino é achado de novo pela chave.
    const indice = navegacao.chaves().indexOf(chave);
    navegacao.irPara(indice >= 0 ? indice : destino);
  }

  /** Dá a seção atual como concluída e segue para a próxima; na última, só conclui. */
  avancar(): void {
    const { navegacao } = this.fontes;
    if (this.pendenciaAntesDe(navegacao.indice() + 1)) return;
    const passo = navegacao.passoAtual();
    if (passo) navegacao.concluir([passo]);
    if (navegacao.indice() < navegacao.total() - 1) navegacao.irPara(navegacao.indice() + 1);
  }
}

/** O título da lista do que falta: a seção dos documentos só pede arquivos. */
export function tituloDoQueFalta(bloco: string | null, quantidade: number): string {
  if (bloco === BLOCO_COMPROVACAO_DOCUMENTAL) return textoDosDocumentosQueFaltam(quantidade);
  return quantidade === 1
    ? 'Falta responder 1 pergunta desta seção'
    : `Faltam responder ${quantidade} perguntas desta seção`;
}

function textoDasPendenciasDaSecao(quantidade: number, titulo: string): string {
  return quantidade === 1
    ? `Há 1 item a corrigir na seção ${titulo}.`
    : `Há ${quantidade} itens a corrigir na seção ${titulo}.`;
}
