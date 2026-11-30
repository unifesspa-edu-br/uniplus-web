import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  distribuirCausas,
  isApiOk,
  paginaDoErro,
  ProblemI18nService,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';

import type { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  type RespostaDescartada,
} from '../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import { provaPresencialDe } from '../../shared/hidratacao/hidratacao-da-prova-presencial';
import { NumeracaoDasRespostasRecusadas } from '../../shared/recusas/numeracao-das-respostas-recusadas';
import type { RecusaOrdenada } from '../../shared/recusas/ordem-das-recusas';
import {
  pedidoDaDeclaracao,
  type DeclaracaoDaProvaPresencial,
} from './declaracao-da-prova-presencial';
import {
  eRecusaDeCampoDaProvaPresencial,
  recusasDaProvaPresencial,
  recusasQueSobramDaEdicao,
} from './recusas-da-prova-presencial';
import type { DefinirProvaPresencialRequest } from '@uniplus/shared-data/selecao';

const AVISO_CONFLITO =
  'O processo foi alterado por outra pessoa enquanto você editava. O que você preencheu foi mantido; confira e salve de novo.';
const AVISO_CONFLITO_SEM_RELEITURA =
  'O processo foi alterado por outra pessoa enquanto você editava e não foi possível reler o que está gravado. O que você preencheu foi mantido; recarregue a página antes de salvar de novo.';
const ERRO_LOCALIDADES =
  'O serviço de localidades não respondeu. Nada foi alterado; tente salvar de novo mais tarde.';
const RECUSA_MOSTRADA_NOS_CAMPOS =
  'A gravação da prova presencial foi recusada. A mensagem de cada recusa está no campo a que ela se refere.';

@Injectable()
export class GravacaoDaProvaPresencialService {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly numeracao = inject(NumeracaoDasRespostasRecusadas);
  private readonly problemI18n = inject(ProblemI18nService);
  readonly recusasDaGravacao = signal(recusasDaProvaPresencial([], []));
  readonly aviso = signal<string | null>(null);
  readonly gravadaNoServidor = signal<{
    processoId: string;
    declaracao: DeclaracaoDaProvaPresencial;
  } | null>(null);

  private assinarConfirmacoes(): void {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'provaPresencial') this.confirmarRepeticao();
      });
  }

  private confirmarRepeticao(): void {
    const processoId = this.store.processoSeletivoId();
    const declaracao = this.store.provaPresencialGravada();
    if (processoId !== null && declaracao !== null) {
      this.registrarGravacao(processoId, declaracao);
      void this.confirmarGravacao(processoId, this.store.geracao(), declaracao);
    } else {
      this.limparRecusas();
    }
  }

  private limparRecusas(): void {
    this.recusasDaGravacao.set(recusasDaProvaPresencial([], []));
  }

  constructor() {
    this.assinarConfirmacoes();

    let processoAnterior = this.store.processoSeletivoId();
    effect(() => {
      const processo = this.store.processoSeletivoId();
      if (processo === processoAnterior) return;
      processoAnterior = processo;
      untracked(() => this.esquecerOQueSobrouDoProcessoAnterior());
    });
    this.tirarAsRecusasAoEditar();
  }

  /** A recusa vale para o que foi enviado: a parte que a pessoa edita deixa de mostrá-la. */
  private tirarAsRecusasAoEditar(): void {
    let anterior = this.store.draft().provaPresencial;
    effect(() => {
      const atual = this.store.draft().provaPresencial;
      const antes = anterior;
      anterior = atual;
      if (atual === antes) return;
      untracked(() =>
        this.recusasDaGravacao.update((recusas) => recusasQueSobramDaEdicao(recusas, antes, atual)),
      );
    });
  }

  private esquecerOQueSobrouDoProcessoAnterior(): void {
    this.gravadaNoServidor.set(null);
    this.limparRecusas();
    this.aviso.set(null);
  }

  gravar(
    processoSeletivoId: string,
    declaracao: DeclaracaoDaProvaPresencial,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const pedido = pedidoDaDeclaracao(declaracao);
    if (pedido === null)
      return Promise.resolve({
        valid: false,
        messages: ['Escolha se o processo tem prova presencial.'],
      });
    return gravarNoPasso(this.store, () => this.enviar(processoSeletivoId, declaracao, pedido));
  }

  private async enviar(
    processoId: string,
    declaracao: DeclaracaoDaProvaPresencial,
    pedido: DefinirProvaPresencialRequest,
  ) {
    const geracao = this.store.geracao();
    this.aviso.set(null);
    this.limparRecusas();
    const resultado = await this.cadastro.definirProvaPresencial(processoId, pedido);
    if (!this.mesmoProcesso(processoId, geracao)) return RESPOSTA_DESCARTADA;
    if (!resultado.ok) return this.tratarFalha(resultado.problem, declaracao, processoId, geracao);
    this.registrarGravacao(processoId, declaracao);
    return this.confirmarGravacao(processoId, geracao);
  }

  private registrarGravacao(processoId: string, declaracao: DeclaracaoDaProvaPresencial): void {
    const municipios = declaracao.temProvaPresencial
      ? declaracao.municipios.map((municipio) => ({ ...municipio, nome: null }))
      : [];
    this.gravadaNoServidor.set({ processoId, declaracao: { ...declaracao, municipios } });
    this.store.provaPresencialGravada.set({ ...declaracao, municipios });
  }

  private async confirmarGravacao(
    processoId: string,
    geracao: number,
    declaracaoLida?: DeclaracaoDaProvaPresencial,
  ): Promise<ValidacaoDoPasso> {
    this.limparRecusas();
    if (declaracaoLida !== undefined) {
      this.registrarDeclaracao(processoId, declaracaoLida, true);
      return { valid: true };
    }
    return this.confirmarAposLeitura(processoId, geracao);
  }

  private async confirmarAposLeitura(
    processoId: string,
    geracao: number,
  ): Promise<ValidacaoDoPasso> {
    const falha = await this.reler(processoId, geracao);
    if (!this.mesmoProcesso(processoId, geracao)) return RESPOSTA_DESCARTADA;
    if (falha !== null)
      this.aviso.set(
        `Declaração salva. ${falha} Recarregue a página para ver os nomes dos municípios.`,
      );
    return { valid: true };
  }

  private async tratarFalha(
    problema: ProblemDetails,
    declaracao: DeclaracaoDaProvaPresencial,
    processoId: string,
    geracao: number,
  ): Promise<ValidacaoDoPasso> {
    // Na falha do servidor (5xx) as causas não descrevem o que a pessoa preencheu.
    const recusas = problema.status >= 500 ? [] : this.registrarRecusas(problema, declaracao);
    if (problema.status === 409) await this.registrarConflito(processoId, geracao);
    if (!this.mesmoProcesso(processoId, geracao)) return RESPOSTA_DESCARTADA;
    return recusaDoServidor(problema, this.resumoDaRecusa(problema, recusas));
  }

  /**
   * O que o resumo do passo diz: as causas que nenhum campo do passo mostra, com o texto da API;
   * o título só quando a resposta não trouxe causa nenhuma.
   */
  private resumoDaRecusa(problema: ProblemDetails, recusas: readonly RecusaOrdenada[]): string[] {
    const causas = problema.status >= 500 ? [] : causasSemRepeticao(problema);
    if (causas.length === 0 && problema.status === 503) return [ERRO_LOCALIDADES];
    if (causas.length === 0) return [this.problemI18n.resolve(problema).title];
    const foraDosCampos = recusas.filter((recusa) => !eRecusaDeCampoDaProvaPresencial(recusa));
    if (foraDosCampos.length === 0) return [RECUSA_MOSTRADA_NOS_CAMPOS];
    return foraDosCampos.map((recusa) => recusa.mensagem);
  }

  private registrarRecusas(
    problema: ProblemDetails,
    declaracao: DeclaracaoDaProvaPresencial,
  ): RecusaOrdenada[] {
    const recusas = recusasOrdenadas(problema, this.numeracao.proxima());
    const municipios = declaracao.temProvaPresencial ? declaracao.municipios : [];
    const nosCampos = recusas.filter(eRecusaDeCampoDaProvaPresencial);
    this.recusasDaGravacao.set(recusasDaProvaPresencial(nosCampos, municipios));
    return recusas;
  }

  private mesmoProcesso(processoId: string, geracao: number): boolean {
    return this.store.geracao() === geracao && this.store.processoSeletivoId() === processoId;
  }

  /** O conflito mostra o que o servidor tem, sem trocar pelo que a pessoa preencheu. */
  private async registrarConflito(processoId: string, geracao: number): Promise<void> {
    const falha = await this.reler(processoId, geracao, false);
    if (this.mesmoProcesso(processoId, geracao)) {
      this.aviso.set(falha === null ? AVISO_CONFLITO : AVISO_CONFLITO_SEM_RELEITURA);
    }
  }

  private registrarDeclaracao(
    processoId: string,
    declaracao: ReturnType<typeof provaPresencialDe>,
    projetar: boolean,
  ): void {
    this.gravadaNoServidor.set({ processoId, declaracao });
    this.store.provaPresencialGravada.set(declaracao);
    if (projetar) this.store.projetarSecao('provaPresencial', declaracao);
  }

  private async reler(
    processoId: string,
    geracao: number,
    projetar = true,
  ): Promise<string | null> {
    try {
      const detalhe = await this.cadastro.obterDetalhe(processoId);
      if (!isApiOk(detalhe)) return this.problemI18n.resolve(detalhe.problem).title;
      if (!this.mesmoProcesso(processoId, geracao)) return null;
      this.registrarDeclaracao(processoId, provaPresencialDe(detalhe.data), projetar);
      return null;
    } catch (erro: unknown) {
      return this.problemI18n.mensagemDaFalha(erro);
    }
  }
}

function recusasOrdenadas(problema: ProblemDetails, resposta: number): RecusaOrdenada[] {
  return causasSemRepeticao(problema).map((erro, ordem) => ({
    campo: erro.field ?? '',
    codigo: erro.code,
    mensagem: erro.message,
    pagina: paginaDoErro(problema, erro.code),
    ordem,
    resposta,
    origem: 'gravacao',
    aConferir: false,
  }));
}

/** As causas da resposta na ordem da API, sem a que repete campo, código e mensagem de outra. */
function causasSemRepeticao(problema: ProblemDetails): ProblemValidationError[] {
  const { porCampo, gerais } = distribuirCausas(problema.errors, (campo) => campo);
  const mantidas = new Set<ProblemValidationError>([...[...porCampo.values()].flat(), ...gerais]);
  return (problema.errors ?? []).filter((causa) => mantidas.delete(causa));
}
