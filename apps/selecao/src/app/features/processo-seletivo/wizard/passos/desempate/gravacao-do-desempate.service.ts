import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { inject, Injectable, linkedSignal } from '@angular/core';
import { ProblemI18nService, separarCausas, type ProblemDetails } from '@uniplus/shared-core/http';

import type {
  CriterioDesempateConfigurado,
  ValidacaoDoPasso,
} from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  type RespostaDescartada,
} from '../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import {
  resumoDaFalhaDoServidor,
  resumoDaRecusa,
  resumoOuAvisoDosCampos,
} from '../../shared/resumo-da-recusa';
import { comoComandoDeCriteriosDesempate } from './desempate-para-comando';
import {
  campoDaRecusaNaTela,
  recusaAoGravarODesempate,
  recusaNoResumoDoDesempate,
  recusasNosCampos,
  type CampoDoCriterio,
  type RecusasDoCriterio,
} from './recusas-do-desempate';

const SEM_RECUSA: RecusasDoCriterio = new Map();

/** O resumo quando todas as causas ficaram junto dos campos. */
const CORRIJA_OS_CAMPOS_MARCADOS =
  'O servidor recusou os critérios de desempate. Corrija os campos marcados.';

const RECUSA_SEM_CADASTRO_CONCLUIDO: ValidacaoDoPasso = {
  valid: false,
  messages: ['O cadastro do processo precisa estar concluído antes de configurar o desempate.'],
};

/**
 * A gravação da coleção inteira de critérios, na ordem em que está na tela, e o que ela diz ao
 * responder: os critérios que o servidor passou a ter, as recusas junto dos campos dos critérios e
 * o resumo do resto.
 */
@Injectable()
export class GravacaoDoDesempate {
  private limparRecusas(): void {
    this.recusas.set(new Map());
  }

  constructor() {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'desempate') {
          this.limparRecusas();
          const criterios =
            this.criteriosPendentes() ??
            this.store.classificacao.criteriosDesempateGravados() ??
            [];
          this.registrarResposta(criterios, { ok: true });
        }
      });
  }

  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly criteriosPendentes = linkedSignal({
    source: this.store.geracao,
    computation: (): readonly CriterioDesempateConfigurado[] | null => null,
  });

  /**
   * As recusas da última gravação junto dos campos, pela posição do critério. Saem ao editar o
   * campo, no reenvio e na troca de processo.
   */
  private readonly recusas = linkedSignal<number, ReadonlyMap<number, RecusasDoCriterio>>({
    source: this.store.geracao,
    computation: () => new Map(),
  });

  recusasDoCriterio(indice: number): RecusasDoCriterio {
    return this.recusas().get(indice) ?? SEM_RECUSA;
  }

  esquecerRecusas(indice: number, campos: readonly CampoDoCriterio[]): void {
    const doCriterio = this.recusas().get(indice);
    if (doCriterio === undefined || !campos.some((campo) => doCriterio.has(campo))) return;
    const restantes = [...doCriterio].filter(([campo]) => !campos.includes(campo));
    this.recusas.set(new Map([...this.recusas(), [indice, new Map(restantes)]]));
  }

  /** Leva as recusas para as posições novas dos critérios; a de um removido cai. */
  remapearRecusas(posicaoNova: (anterior: number) => number | null): void {
    const remapeadas = [...this.recusas()].flatMap(([anterior, recusas]) => {
      const nova = posicaoNova(anterior);
      return nova === null ? [] : [[nova, recusas] as const];
    });
    this.recusas.set(new Map(remapeadas));
  }

  gravar(
    criterios: readonly CriterioDesempateConfigurado[],
    rotuloDaArea: (codigo: string) => string,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) return Promise.resolve(RECUSA_SEM_CADASTRO_CONCLUIDO);
    this.limparRecusas();
    return gravarNoPasso(this.store, () =>
      this.gravarEResponder(processoId, criterios, rotuloDaArea),
    );
  }

  private async gravarEResponder(
    processoId: string,
    criterios: readonly CriterioDesempateConfigurado[],
    rotuloDaArea: (codigo: string) => string,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const geracao = this.store.geracao();
    const resultado = await this.releitura.gravando(() =>
      this.enviar(processoId, criterios, geracao),
    );
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (resultado.ok) return { valid: true };
    const messages = this.mensagensDaRecusa(resultado.problem, criterios, rotuloDaArea);
    return recusaDoServidor(resultado.problem, messages);
  }

  /** Envia os critérios e registra no store o que o servidor passou a ter. */
  private async enviar(
    processoId: string,
    criterios: readonly CriterioDesempateConfigurado[],
    geracao: number,
  ) {
    const resposta = await this.cadastro.definirCriteriosDesempate(
      processoId,
      comoComandoDeCriteriosDesempate(criterios),
    );
    if (geracao === this.store.geracao()) this.registrarResposta(criterios, resposta);
    return resposta;
  }

  private registrarResposta(
    criterios: readonly CriterioDesempateConfigurado[],
    resposta: { readonly ok: boolean; readonly inconclusiva?: boolean },
  ): void {
    if (resposta.ok) {
      this.store.classificacao.criteriosDesempateGravados.set(criterios);
      this.store.classificacao.desempatePendenteDeGravacao.set(false);
      this.criteriosPendentes.set(null);
    } else if (resposta.inconclusiva) {
      this.criteriosPendentes.set(structuredClone(criterios));
      // O servidor pode ter gravado: o que ele tem deixa de ser sabido até a releitura.
      this.store.classificacao.criteriosDesempateGravados.set(null);
    }
  }

  /**
   * As causas que apontam um campo dos critérios na tela ficam junto dele; o resumo traz as demais
   * com a mensagem da API e o critério que apontam. Sem causa nenhuma, a raiz é explicada pelo
   * código. Na falha do servidor (status 500 ou mais) nenhuma causa marca campo: o resumo explica
   * todas, só pelo código, sem a mensagem da API para o dado do critério.
   */
  private mensagensDaRecusa(
    problema: ProblemDetails,
    criterios: readonly CriterioDesempateConfigurado[],
    rotuloDaArea: (codigo: string) => string,
  ): string[] {
    if (problema.status < 500) {
      this.marcarOsCampos(problema, criterios, rotuloDaArea);
      return this.resumoForaDosCampos(problema, criterios, rotuloDaArea);
    }
    return resumoDaFalhaDoServidor(
      problema,
      ({ field, code }) => recusaAoGravarODesempate({ field, code }, criterios, rotuloDaArea),
      () => this.tituloDa(problema),
    );
  }

  private marcarOsCampos(
    problema: ProblemDetails,
    criterios: readonly CriterioDesempateConfigurado[],
    rotuloDaArea: (codigo: string) => string,
  ): void {
    const { deCampo } = separarCausas(problema.errors);
    this.recusas.set(recusasNosCampos(deCampo, criterios, rotuloDaArea));
  }

  /** O resumo das causas que não ficaram nos campos; com todas lá, o aviso que os aponta. */
  private resumoForaDosCampos(
    problema: ProblemDetails,
    criterios: readonly CriterioDesempateConfigurado[],
    rotuloDaArea: (codigo: string) => string,
  ): string[] {
    const explicar = problema.errors?.length ? recusaNoResumoDoDesempate : recusaAoGravarODesempate;
    const resumo = resumoDaRecusa(
      problema,
      (erro) => explicar(erro, criterios, rotuloDaArea),
      (erro) => campoDaRecusaNaTela(erro.field, criterios) !== null,
      () => this.tituloDa(problema),
    );
    return resumoOuAvisoDosCampos(resumo, CORRIJA_OS_CAMPOS_MARCADOS);
  }

  private tituloDa(problema: ProblemDetails): string {
    return this.problemI18n.resolve(problema).title;
  }
}
