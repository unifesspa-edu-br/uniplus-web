import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isApiOk, ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import {
  fatoComOperadores,
  type FatoCandidatoComOperadores,
  type FatoDoCatalogoDto,
  FatosCandidatoApi,
  VocabulariosDeConfiguracaoApi,
  criarVocabulario,
  TermosConsentimentoApi,
  type TermoConsentimentoDto,
} from '@uniplus/shared-data/configuracao';
import {
  FATO_DOCUMENTO_IDENTIFICACAO,
  termoDisponivelDe,
  type TermoDisponivel,
} from '@uniplus/shared-inscricao/formulario';
import { acompanharLeitura } from '@uniplus/shared-ui/components';

import {
  referenciasDosTermos,
  type ReferenciasDosTermosDoFormulario,
} from '../../../documento/formulario/referencias-dos-termos';
import { tituloDoPasso } from '../../../shared/titulo-do-passo';

const CONSEQUENCIA_DO_CATALOGO =
  'Sem esses dados não é possível acrescentar campos nem declarar condições.';
const CONSEQUENCIA_DOS_TERMOS = 'Sem eles não é possível exigir um termo novo nem trocar a versão.';

/** O vocabulário de fatos do candidato, os tipos de campo e os termos de consentimento que o formulário pode exigir. */
@Injectable()
export class CatalogosDoFormulario {
  private readonly fatosApi = inject(FatosCandidatoApi);
  private readonly termosApi = inject(TermosConsentimentoApi);
  private readonly vocabulariosApi = inject(VocabulariosDeConfiguracaoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);

  readonly catalogo = signal<readonly FatoCandidatoComOperadores[]>([]);
  valoresDoDocumento(): readonly string[] | null {
    if (this.catalogoCarregando() || this.catalogoErro() !== null) return null;
    return (
      this.catalogo().find((fato) => fato.codigo === FATO_DOCUMENTO_IDENTIFICACAO)
        ?.valoresDominio ?? null
    );
  }

  readonly catalogoCarregando = signal(true);
  readonly catalogoErro = signal<string | null>(null);

  /** Os tipos de campo da API: o cartão de cada item mostra o texto do código. */
  readonly tiposDeCampo = criarVocabulario(
    () => this.vocabulariosApi.listar('tipos-campo'),
    'Nenhum tipo de campo disponível.',
  );

  readonly termosDisponiveis = signal<readonly TermoDisponivel[]>([]);
  readonly referenciasDosTermos = signal<ReferenciasDosTermosDoFormulario | null>(null);
  readonly termosCarregando = signal(true);
  readonly termosErro = signal<string | null>(null);

  readonly leituraDoCatalogo = acompanharLeitura({
    falha: this.catalogoErro,
    pendente: this.catalogoCarregando,
    recarregar: () => this.carregarCatalogo(),
    destino: tituloDoPasso,
  });

  readonly leituraDosTermos = acompanharLeitura({
    falha: this.termosErro,
    pendente: this.termosCarregando,
    recarregar: () => this.carregarTermos(),
    destino: tituloDoPasso,
  });

  /**
   * Busca o vocabulário de fatos. A tela oferece nova tentativa: sem ela, uma falha passageira
   * deixava o catálogo vazio pelo resto da sessão, e não havia como acrescentar campo.
   */
  carregarCatalogo(): void {
    this.catalogoCarregando.set(true);
    this.catalogoErro.set(null);
    this.fatosApi
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.receberCatalogo(resultado));
  }

  private receberCatalogo(resultado: ApiResult<readonly FatoDoCatalogoDto[]>): void {
    this.catalogoCarregando.set(false);
    if (!isApiOk(resultado)) {
      this.catalogoErro.set(
        `${this.problemI18n.resolve(resultado.problem).title} ${CONSEQUENCIA_DO_CATALOGO}`,
      );
      return;
    }
    this.catalogo.set(resultado.data.map(fatoComOperadores));
  }

  /** Os termos de consentimento com as versões promovidas. */
  carregarTermos(): void {
    this.termosCarregando.set(true);
    this.termosErro.set(null);
    this.referenciasDosTermos.set(null);
    this.termosApi
      .listarComVersoes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((termos) => this.receberTermos(termos));
  }

  private receberTermos(termos: ApiResult<readonly TermoConsentimentoDto[]>): void {
    this.termosCarregando.set(false);
    if (!termos.ok) {
      this.termosErro.set(
        `${this.problemI18n.resolve(termos.problem).title} ${CONSEQUENCIA_DOS_TERMOS}`,
      );
      return;
    }
    this.referenciasDosTermos.set(referenciasDosTermos(termos.data));
    this.termosDisponiveis.set(termos.data.map(termoDisponivelDe));
  }
}
