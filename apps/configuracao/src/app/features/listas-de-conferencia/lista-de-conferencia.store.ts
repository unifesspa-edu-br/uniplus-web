import { Injectable, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  dadoComOperadores,
  type DadoDoCatalogoDto,
  type ListaDeConferenciaView,
} from '@uniplus/shared-data/configuracao';
import { dadosParaLeitura } from '@uniplus/shared-inscricao/formulario';
import { temItemComCondicao } from '@uniplus/shared-inscricao/itens-de-conferencia';

/** A lista aberta e, quando um item tem condição, o catálogo que nomeia os dados citados. */
@Injectable()
export class ListaDeConferenciaStore {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  /** `null` na criação, que não tem o que ler. */
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');

  private readonly recurso = useApiResource<ListaDeConferenciaView>(() =>
    this.id === null
      ? undefined
      : {
          url: `${this.basePath}/api/configuracao/admin/listas-de-conferencia/${encodeURIComponent(this.id)}`,
          context: withVendorMime('lista-de-conferencia', 1),
        },
  );
  readonly lista = computed(() => this.recurso.data() ?? null);
  readonly carregando = this.recurso.isLoading;
  readonly naoEncontrada = computed(
    () => this.recurso.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  readonly mensagemDeErro = computed<string | null>(() => {
    const problem = this.recurso.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.recurso.error() ? this.problemI18n.semResposta().title : null;
  });
  readonly temCondicoes = computed(() => {
    const lista = this.lista();
    return lista !== null && temItemComCondicao(lista);
  });

  private readonly catalogo = useApiResource<readonly DadoDoCatalogoDto[]>(() =>
    this.temCondicoes()
      ? {
          url: `${this.basePath}/api/configuracao/dados-candidato`,
          context: withVendorMime('dado-candidato', 1),
        }
      : undefined,
  );
  readonly carregandoOCatalogo = this.catalogo.isLoading;
  readonly falhaDoCatalogo = computed<string | null>(() => {
    const falhou = this.catalogo.problem() || this.catalogo.error();
    return falhou ? 'As condições dos itens não podem ser mostradas pelo nome.' : null;
  });
  readonly dados = computed(() => {
    const catalogo = this.catalogo.data();
    return catalogo ? dadosParaLeitura(catalogo.map(dadoComOperadores)) : null;
  });

  recarregar(): boolean {
    return this.recurso.reload();
  }

  recarregarCatalogo(): boolean {
    return this.catalogo.reload();
  }
}
