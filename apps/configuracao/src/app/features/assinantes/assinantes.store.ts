import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { PerfisDeAcessoService } from '@uniplus/shared-auth/bootstrap';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import { OpcaoDeUnidade, unidadeEscolhida, unidadesDosPerfis } from './unidades-dos-perfis';

/** A unidade escolhida entre as dos perfis da pessoa e os assinantes dela, como a API os devolve. */
@Injectable()
export class AssinantesStore {
  private readonly perfis = inject(PerfisDeAcessoService);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly api = inject(AssinantesApi);

  readonly unidades = computed(() => unidadesDosPerfis(this.perfis.perfis()));
  readonly estadoDosPerfis = this.perfis.estado;
  readonly falhaDosPerfis = computed(() =>
    this.perfis.estado() === 'indisponivel' ? this.perfis.mensagemDaFalha() : null,
  );
  readonly carregandoPerfis = computed(() => this.perfis.estado() === 'carregando');
  /** A concessão que vence durante a sessão tira a unidade das opções e, com ela, a escolha. */
  readonly unidadeId = linkedSignal<readonly OpcaoDeUnidade[], string | null>({
    source: this.unidades,
    computation: (unidades, anterior) => unidadeEscolhida(unidades, anterior?.value ?? null),
  });

  private readonly leitura = useApiResource<readonly AssinanteDto[]>(() => {
    const unidadeId = this.unidadeId();
    if (unidadeId === null) return undefined;
    return {
      url: this.api.urlDaUnidade(unidadeId),
      context: withVendorMime('assinante', 1),
    };
  });

  /** `null` enquanto não foram lidos: lista vazia só existe quando a API a devolve. */
  readonly assinantes = this.leitura.data;
  readonly carregando = this.leitura.isLoading;
  /** A API responde igual à falta de permissão e à unidade inexistente: a tela não distingue. */
  readonly semAcesso = computed(
    () => this.leitura.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  /** A falha que a nova tentativa pode resolver: a unidade sem acesso tem o próprio aviso. */
  readonly falha = computed(() => (this.semAcesso() ? null : this.mensagemDaFalha()));

  escolher(unidadeId: string | null): void {
    this.unidadeId.set(unidadeId);
  }

  recarregar(): void {
    this.leitura.reload();
  }

  tentarNovamente(): void {
    if (!this.carregando()) this.recarregar();
  }

  recarregarPerfis(): void {
    void this.perfis.recarregar();
  }

  private mensagemDaFalha(): string | null {
    const problema = this.leitura.problem();
    if (problema) return this.problemI18n.resolve(problema).title;
    return this.leitura.error() === undefined ? null : this.problemI18n.semResposta().title;
  }
}
