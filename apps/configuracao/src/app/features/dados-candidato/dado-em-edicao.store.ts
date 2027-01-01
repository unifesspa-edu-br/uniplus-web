import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CONFIGURACAO_BASE_PATH,
  DadoCandidatoDto,
  DadoDeManutencaoDto,
} from '@uniplus/shared-data/configuracao';
import { dadosEscolhiveis } from '@uniplus/shared-inscricao/formulario';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import {
  ID_DAS_REGRAS_PADRAO,
  ID_DO_INICIO_DA_EDICAO,
  ID_DO_PONTO_DE_RESOLUCAO_DA_DEFINICAO,
} from './ids-do-dado';
import { lerCatalogoDeDados, lerTiposDeFase } from './leituras-do-dado';
import {
  dadoDeMembroDoBinding,
  dadosCitaveisPelaRegra,
  podeEditarDefinicao,
  podeTerRegras,
  podeTerValores,
  tipoDoDado,
  type NaturezaDoDado,
} from './dado-candidato.regras';

/** Uma fase como o select da definição a oferece. */
export interface OpcaoDeFase {
  readonly codigo: string;
  readonly nome: string;
}

/**
 * Leitura do dado aberto na edição: o dado completo, o catálogo que as regras citam e as fases do
 * ponto de resolução. O dado é lido de novo a cada abertura, porque o rascunho de uma abertura
 * anterior não pode reaparecer.
 */
@Injectable()
export class DadoEmEdicaoStore {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  /** O dado em edição; `null` com a edição fechada. */
  readonly id = signal<string | null>(null);

  private readonly recurso = useApiResource<DadoDeManutencaoDto>(() => {
    const id = this.id();
    return id === null
      ? undefined
      : {
          url: `${this.basePath}/api/configuracao/admin/dados-candidato/${encodeURIComponent(id)}`,
          context: withVendorMime('dado-candidato', 1),
        };
  });

  readonly dado = computed(() => this.recurso.data()?.dado ?? null);
  readonly carregando = this.recurso.isLoading;
  readonly falhouAoCarregar = computed(
    () => this.recurso.problem() !== null || this.recurso.error() !== undefined,
  );
  readonly erroDeCarga = computed(() => {
    const problem = this.recurso.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.recurso.error() ? this.problemI18n.semResposta().title : null;
  });
  /** O dado não existe mais: não há o que tentar de novo, e a edição só pode ser fechada. */
  readonly naoEncontrado = computed(
    () => this.recurso.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );

  /** O aviso da falha ao ler o dado, com a nova tentativa. */
  readonly leituraDoDado = acompanharLeitura({
    falha: computed(() => (this.naoEncontrado() ? null : this.erroDeCarga())),
    pendente: this.carregando,
    recusada: this.naoEncontrado,
    recarregar: () => this.recarregar(),
    destino: () => document.getElementById(ID_DO_INICIO_DA_EDICAO),
    assunto: 'detalhes do dado',
    registro: this.id,
  });

  /** A falha do servidor (5xx) ao ler o dado é avisada também por toast, como toda falha de leitura. */
  private readonly avisoDeFalhaDoServidor = effect(() => {
    const problem = this.recurso.problem();
    if (problem && problem.status >= 500) {
      untracked(() => this.notifications.errorFromProblem(problem));
    }
  });

  readonly catalogo = lerCatalogoDeDados(() => this.id() !== null, {
    assunto: 'catálogo de dados',
    consequencia: 'Sem o catálogo, as condições das regras não podem ser escritas nem conferidas.',
    destino: () => document.getElementById(ID_DAS_REGRAS_PADRAO),
  });

  /** O dado de sistema não edita eixo nenhum, qualquer seja o vínculo dele: só a proteção de dados. */
  readonly tipo = computed<NaturezaDoDado>(() => {
    const dado = this.dado();
    return dado === null || dado.semeadoPeloSistema ? 'OUTRO' : tipoDoDado(dado);
  });
  readonly temValores = computed(() => this.vale(podeTerValores));
  readonly temRegras = computed(() => this.vale(podeTerRegras));
  /** A Definição vira formulário no dado do administrador de um tipo conhecido; o de sistema só se lê. */
  readonly definicaoEditavel = computed(() => this.vale(podeEditarDefinicao));
  /** A proteção de dados se altera no dado do administrador e também no de sistema, que trava o resto da definição. */
  readonly protecaoEditavel = computed(
    () => this.definicaoEditavel() || this.dado()?.semeadoPeloSistema === true,
  );
  /** O agregado mostra o dado de membro que resume, sem poder trocá-lo. */
  readonly membroDoAgregado = computed(() => {
    const dado = this.dado();
    return dado === null ? null : dadoDeMembroDoBinding(dado);
  });

  /** As fases do ponto de resolução: só pedidas quando o formulário da definição está na tela. */
  readonly fases = lerTiposDeFase(
    () => this.definicaoEditavel(),
    () => document.getElementById(ID_DO_PONTO_DE_RESOLUCAO_DA_DEFINICAO),
  );

  /** A fase atual do dado entra nas opções mesmo se a lista não a traz: a escolha salva não some do select. */
  readonly fasesDaDefinicao = computed<readonly OpcaoDeFase[]>(() => {
    const lista = this.fases.itens();
    const atual = this.dado()?.definicao.resolucao.pontoResolucao;
    if (!atual || lista.some((fase) => fase.codigo === atual)) return lista;
    return [{ codigo: atual, nome: this.fases.pendente() ? 'Carregando…' : atual }, ...lista];
  });

  readonly valoresAtivos = computed(() =>
    (this.dado()?.definicao.valores.declarados ?? [])
      .filter((valor) => valor.ativo)
      .map((valor) => valor.codigo),
  );

  /**
   * Os dados que as regras salvas já citam. A API recusa só a citação nova de dado desativado ou
   * fora do vocabulário; a regra que já citava continua valendo, e a tela não pode travá-la.
   */
  readonly dadosJaCitados = computed(
    () =>
      new Set(
        (this.dado()?.regrasPadrao ?? []).flatMap((regra) =>
          (regra.quando ?? []).flat().map((condicao) => condicao.dado),
        ),
      ),
  );

  readonly dadosDaRegra = computed(() => {
    const dado = this.dado();
    if (dado === null) return [];
    const catalogo = this.catalogo.itens();
    const citaveis = new Set(dadosCitaveisPelaRegra(catalogo, dado.codigo).map((f) => f.codigo));
    const jaCitados = this.dadosJaCitados();
    return dadosEscolhiveis(
      catalogo.filter((f) => citaveis.has(f.codigo) || jaCitados.has(f.codigo)),
    );
  });

  abrir(id: string): void {
    this.id.set(id);
  }

  fechar(): void {
    this.id.set(null);
  }

  recarregar(): void {
    this.recurso.reload();
  }

  private vale(regra: (dado: DadoCandidatoDto) => boolean): boolean {
    const dado = this.dado();
    return dado !== null && regra(dado);
  }
}
