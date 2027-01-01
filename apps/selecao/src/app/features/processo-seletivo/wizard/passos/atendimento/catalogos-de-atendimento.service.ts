import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, type Observable } from 'rxjs';
import {
  coletarPaginas,
  isApiOk,
  ProblemI18nService,
  type ApiResult,
} from '@uniplus/shared-core/http';
import {
  CondicaoAtendimentoDto,
  CondicoesAtendimentoApi,
  RecursoAcessibilidadeApi,
  RecursoAcessibilidadeDto,
  TipoDeficienciaApi,
  TipoDeficienciaDto,
} from '@uniplus/shared-data/configuracao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';

import { tituloDoPasso } from '../../shared/titulo-do-passo';
import { ConsultaDoConjunto } from '../cronograma/catalogos/consulta-do-conjunto';

/**
 * Código oficial da condição PcD no cadastro de Configuração — linha
 * protegida do catálogo, ancorada no ADR-0067
 * (`AtendimentoEspecializado.CodigoCondicaoPcd` no domínio). Não é
 * rótulo inventado pelo frontend: é o valor que a API devolve, e a regra
 * local não é escrevível sem citá-lo.
 */
export const CODIGO_CONDICAO_PCD = 'PCD';

interface ResultadosDosCatalogos {
  readonly condicoes: ApiResult<readonly CondicaoAtendimentoDto[]>;
  readonly recursos: ApiResult<readonly RecursoAcessibilidadeDto[]>;
  readonly tiposDeficiencia: ApiResult<readonly TipoDeficienciaDto[]>;
}

/**
 * Catálogos que o atendimento especializado referencia, todos de
 * Configuração: condições de atendimento, recursos de acessibilidade e tipos
 * de deficiência (UNI-REQ-0012).
 *
 * Carrega os três por cursor até o fim — uma escolha só sabe o que oferecer
 * quando conhece todas as opções — e só lista os cadastros **vivos**: um item
 * já removido não volta a ser oferecido como escolha nova, mas uma
 * referência anterior a ele permanece no rascunho e é exibida a partir do
 * snapshot que o próprio rascunho guarda, não deste catálogo.
 */
@Injectable()
export class CatalogosDeAtendimento {
  private readonly condicoesApi = inject(CondicoesAtendimentoApi);
  private readonly recursosApi = inject(RecursoAcessibilidadeApi);
  private readonly tiposApi = inject(TipoDeficienciaApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly problemI18n = inject(ProblemI18nService);

  readonly condicoes = signal<readonly CondicaoAtendimentoDto[]>([]);
  readonly recursos = signal<readonly RecursoAcessibilidadeDto[]>([]);
  readonly tiposDeficiencia = signal<readonly TipoDeficienciaDto[]>([]);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);

  private readonly consultas = {
    condicoes: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.condicoesApi.listar({ cursor })),
    ),
    recursos: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.recursosApi.listar({ cursor })),
    ),
    tiposDeficiencia: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.tiposApi.listar({ cursor })),
    ),
  };

  readonly leitura = acompanharLeitura({
    falha: this.erro,
    pendente: this.carregando,
    recarregar: () => this.carregar(),
    destino: tituloDoPasso,
  });

  /**
   * A condição de código `PCD`, se o cadastro a tiver — é sobre ela que a
   * invariante do ADR-0067 se apoia. `undefined` enquanto o catálogo não
   * carregou ou não tem a condição oficial cadastrada.
   */
  readonly condicaoPcd = computed(() =>
    this.condicoes().find((condicao) => condicao.codigo.toUpperCase() === CODIGO_CONDICAO_PCD),
  );

  private buscaIniciada = false;

  carregar(): void {
    if (this.buscaIniciada) return;
    this.buscaIniciada = true;
    this.carregando.set(true);
    this.erro.set(null);

    this.lerCatalogos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultados) => this.receber(resultados),
        error: (erro: unknown) => this.anunciarErro(erro),
      });
  }

  private lerCatalogos(): Observable<ResultadosDosCatalogos> {
    return forkJoin({
      condicoes: this.consultas.condicoes.ler(),
      recursos: this.consultas.recursos.ler(),
      tiposDeficiencia: this.consultas.tiposDeficiencia.ler(),
    });
  }

  /**
   * Um catálogo faltando deixa a tela oferecendo menos do que existe, e o operador não teria como
   * saber. Ou vêm todos, ou nenhum.
   */
  private receber(resultados: ResultadosDosCatalogos): void {
    const { condicoes, recursos, tiposDeficiencia } = resultados;
    if (!isApiOk(condicoes) || !isApiOk(recursos) || !isApiOk(tiposDeficiencia)) {
      this.anunciarErro([condicoes, recursos, tiposDeficiencia].find((item) => !item.ok));
      return;
    }

    Object.values(this.consultas).forEach((consulta) => consulta.esquecer());
    this.condicoes.set(condicoes.data);
    this.recursos.set(recursos.data);
    this.tiposDeficiencia.set(tiposDeficiencia.data);
    this.carregando.set(false);
  }

  private anunciarErro(erro: unknown): void {
    this.buscaIniciada = false;
    this.erro.set(this.problemI18n.mensagemDaFalha(erro));
    this.carregando.set(false);
  }
}
