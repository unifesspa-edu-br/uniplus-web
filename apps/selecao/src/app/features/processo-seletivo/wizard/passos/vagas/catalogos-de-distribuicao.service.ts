import { TipoRegraCodigo } from '@uniplus/shared-data/selecao';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, forkJoin } from 'rxjs';
import { ApiResult, coletarPaginas, isApiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import {
  CursoDto,
  FormatoPedagogicoCodigo,
  ProgramaDeOfertaCodigo,
  CursosApi,
  ModalidadeDto,
  ModalidadesApi,
  OfertaCursoDto,
  OfertasCursoApi,
  ReferenciaReservaDemograficaDto,
  ReservaDemograficaApi,
} from '@uniplus/shared-data/configuracao';
import { RegraCatalogoDto, RegrasCatalogoApi } from '@uniplus/shared-data/selecao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';

import { tituloDoPasso } from '../../shared/titulo-do-passo';
import { ConsultaDoConjunto } from '../cronograma/catalogos/consulta-do-conjunto';
import { ModalidadeDoCatalogo, rotulosPorCodigo } from './modalidades-da-distribuicao';

/** Tipos do `rol_de_regras` que esta tela referencia. */
const TIPO_REGRA_DISTRIBUICAO = TipoRegraCodigo.REGRA_DISTRIBUICAO_VAGAS;
const TIPO_REGRA_AJUSTE = TipoRegraCodigo.REGRA_AJUSTE_DISTRIBUICAO_VAGAS;

/** Leituras de que a tela depende, cada uma com o desfecho próprio. */
interface CatalogosLidos {
  readonly ofertas: ApiResult<readonly OfertaCursoDto[]>;
  readonly cursos: ApiResult<readonly CursoDto[]>;
  readonly modalidades: ApiResult<readonly ModalidadeDto[]>;
  readonly referencias: ApiResult<readonly ReferenciaReservaDemograficaDto[]>;
  readonly distribuicao: ApiResult<readonly RegraCatalogoDto[]>;
  readonly ajuste: ApiResult<readonly RegraCatalogoDto[]>;
}

/**
 * Catálogos que a distribuição de vagas
 * referenciam, todos vindos de fora do módulo Seleção: ofertas, modalidades e
 * referência demográfica são cadastro de Configuração, e as regras são o
 * `rol_de_regras` versionado — distribuição e ajuste.
 *
 * Carrega os cinco por cursor até o fim, porque uma escolha só sabe o que
 * oferecer quando conhece todas as opções — diferente de uma listagem, em que
 * a página é o que o operador navega.
 */
@Injectable()
export class CatalogosDeDistribuicao {
  private readonly ofertasApi = inject(OfertasCursoApi);
  private readonly cursosApi = inject(CursosApi);
  private readonly modalidadesApi = inject(ModalidadesApi);
  private readonly reservaApi = inject(ReservaDemograficaApi);
  private readonly regrasApi = inject(RegrasCatalogoApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly textos = inject(ProblemI18nService);

  readonly ofertas = signal<readonly OfertaCursoDto[]>([]);
  readonly cursos = signal<readonly CursoDto[]>([]);
  readonly modalidades = signal<readonly ModalidadeDto[]>([]);
  readonly referencias = signal<readonly ReferenciaReservaDemograficaDto[]>([]);
  readonly regrasDistribuicao = signal<readonly RegraCatalogoDto[]>([]);
  readonly regrasAjuste = signal<readonly RegraCatalogoDto[]>([]);

  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);

  private readonly consultas = {
    ofertas: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.ofertasApi.listar({ cursor })),
    ),
    cursos: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.cursosApi.listar({ cursor })),
    ),
    modalidades: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.modalidadesApi.listar({ cursor })),
    ),
    referencias: new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.reservaApi.listar({ cursor })),
    ),
    distribuicao: this.consultaDoTipo(TIPO_REGRA_DISTRIBUICAO),
    ajuste: this.consultaDoTipo(TIPO_REGRA_AJUSTE),
  };

  readonly leitura = acompanharLeitura({
    falha: this.erro,
    pendente: this.carregando,
    recarregar: () => this.carregar(),
    destino: tituloDoPasso,
  });

  /**
   * O que a leitura pode afirmar do catálogo. O estado vem da ausência dos dados, e não da flag
   * de erro: uma nova tentativa que falha depois de uma carga boa não invalida o que já chegou.
   */
  readonly situacao = computed<'lido' | 'carregando' | 'falhou'>(() => {
    if (this.ofertas().length > 0 || this.modalidades().length > 0) return 'lido';
    if (this.carregando()) return 'carregando';
    return this.erro() !== null ? 'falhou' : 'lido';
  });

  /** Por que o catálogo não deu a informação, dito do mesmo jeito em todo lugar que a lê. */
  readonly motivoDaAusencia = computed(() =>
    this.situacao() === 'carregando' ? 'ainda carrega' : 'não foi lido',
  );

  /**
   * O que a leitura diz de uma oferta sem nome. "Fora do catálogo" é uma conclusão, e só vale
   * com o catálogo lido; sem ele, a leitura diz o que falta.
   */
  readonly textoDaOfertaSemNome = computed(() =>
    this.situacao() === 'lido'
      ? 'Oferta fora do catálogo'
      : `Oferta sem nome: catálogo ${this.motivoDaAusencia()}`,
  );

  /** Modalidade por id, na forma que a validação consome. */
  readonly modalidadePorId = computed<ReadonlyMap<string, ModalidadeDoCatalogo>>(
    () =>
      new Map(
        this.modalidades().map((modalidade) => [modalidade.id, modalidadeDoCatalogo(modalidade)]),
      ),
  );

  /** "Código — nome" de cada modalidade do catálogo vivo, pelo código. */
  readonly rotuloDaModalidadePorCodigo = computed(() => rotulosPorCodigo(this.modalidadePorId()));

  readonly ofertaPorId = computed<ReadonlyMap<string, OfertaCursoDto>>(
    () => new Map(this.ofertas().map((oferta) => [oferta.id, oferta])),
  );

  /**
   * Como a oferta se apresenta a quem escolhe.
   *
   * `OfertaCursoDto` traz o `cursoId`, não o nome, e sem ele três ofertas do
   * mesmo instituto ficam com o mesmo rótulo — o operador não tem como saber
   * qual está escolhendo.
   */
  /**
   * Teto de vagas que o ato de autorização concede a cada oferta. Ausente
   * quando a oferta não registra o número — ali não há teto a aplicar.
   */
  readonly vagasAutorizadasPorOferta = computed<ReadonlyMap<string, number | null>>(
    () =>
      new Map(
        this.ofertas().map((oferta) => [oferta.id, comoInteiro(oferta.vagasAnuaisAutorizadas)]),
      ),
  );

  /** Curso, grau e unidade: o que nomeia a oferta, antes do que a distingue. */
  readonly nomeDaOferta = computed<ReadonlyMap<string, string>>(() => {
    const cursoPorId = new Map(this.cursos().map((curso) => [curso.id, curso]));

    return new Map(
      this.ofertas().map((oferta) => [
        oferta.id,
        nomeDaOferta(oferta, cursoPorId.get(oferta.cursoId)),
      ]),
    );
  });

  /**
   * O que distingue uma oferta de outra do mesmo curso: regime e turnos, mais
   * programa e formato quando não são os usuais. Omite o comum para não
   * repetir "REGULAR · PRESENCIAL" em toda a lista.
   */
  readonly detalheDaOferta = computed<ReadonlyMap<string, string>>(
    () => new Map(this.ofertas().map((oferta) => [oferta.id, detalheDaOferta(oferta)])),
  );

  /** Nome e detalhe juntos, para mensagens e rótulos acessíveis. */
  readonly rotuloDaOferta = computed<ReadonlyMap<string, string>>(() => {
    const nomes = this.nomeDaOferta();
    const detalhes = this.detalheDaOferta();

    return new Map(
      this.ofertas().map((oferta) => [
        oferta.id,
        [nomes.get(oferta.id), detalhes.get(oferta.id)]
          .filter((parte) => parte !== undefined && parte !== '')
          .join(' · '),
      ]),
    );
  });

  /**
   * O rótulo da oferta que o processo referencia; quando a listagem não a traz (excluída do
   * cadastro depois de configurada), o texto que diz por que o nome do curso não aparece.
   */
  rotuloDaOfertaOuSemNome(ofertaCursoId: string): string {
    return this.rotuloDaOferta().get(ofertaCursoId) ?? this.textoDaOfertaSemNome();
  }

  /** Curso e unidade da oferta, ou o texto de oferta sem nome. */
  nomeDaOfertaOuSemNome(ofertaCursoId: string): string {
    return this.nomeDaOferta().get(ofertaCursoId) ?? this.textoDaOfertaSemNome();
  }

  /** Regime, turnos e o que mais distinga a oferta das outras do curso. */
  detalheDaOfertaOuVazio(ofertaCursoId: string): string {
    return this.detalheDaOferta().get(ofertaCursoId) ?? '';
  }

  private buscaIniciada = false;

  carregar(): void {
    if (this.buscaIniciada) return;
    this.buscaIniciada = true;
    this.carregando.set(true);
    this.erro.set(null);

    this.lerCatalogos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultados) => this.guardarCatalogos(resultados),
        error: () => this.anunciarErro(),
      });
  }

  // Ofertas e cursos entram em ordem alfabética: a primeira página não manda
  // `sort` e a API já devolve por nome; `coletarPaginas`
  // segue o cursor, que carrega a ordenação assinada. Nada é reordenado aqui.
  private lerCatalogos(): Observable<CatalogosLidos> {
    return forkJoin({
      ofertas: this.consultas.ofertas.ler(),
      cursos: this.consultas.cursos.ler(),
      modalidades: this.consultas.modalidades.ler(),
      referencias: this.consultas.referencias.ler(),
      distribuicao: this.consultas.distribuicao.ler(),
      ajuste: this.consultas.ajuste.ler(),
    });
  }

  private consultaDoTipo(tipo: string) {
    return new ConsultaDoConjunto(() =>
      coletarPaginas((cursor) => this.regrasApi.listar({ tipo, cursor })),
    );
  }

  private guardarCatalogos(resultados: CatalogosLidos): void {
    if (!catalogosValidos(resultados)) {
      this.anunciarFalhaDosCatalogos(resultados);
      return;
    }
    Object.values(this.consultas).forEach((consulta) => consulta.esquecer());
    const { ofertas, cursos, modalidades, referencias, distribuicao, ajuste } = resultados;
    this.ofertas.set(ofertas.data);
    this.cursos.set(cursos.data);
    this.modalidades.set(modalidades.data);
    this.referencias.set(referencias.data);
    this.regrasDistribuicao.set(distribuicao.data);
    this.regrasAjuste.set(ajuste.data);
    this.carregando.set(false);
  }

  private anunciarFalhaDosCatalogos(resultados: CatalogosLidos): void {
    const falha = Object.values(resultados).find((resultado) => !isApiOk(resultado));
    this.anunciarErro(
      falha && !isApiOk(falha) ? this.textos.resolve(falha.problem).title : undefined,
    );
  }

  private anunciarErro(mensagem = this.textos.semResposta().title): void {
    this.buscaIniciada = false;
    this.erro.set(mensagem);
    this.carregando.set(false);
  }
}

/** Sem inteiro, não há teto conhecido. */
function comoInteiro(valor: number | null | undefined): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) ? valor : null;
}

function modalidadeDoCatalogo(modalidade: ModalidadeDto): ModalidadeDoCatalogo {
  return {
    id: modalidade.id,
    codigo: modalidade.codigo,
    nome: modalidade.nome,
    composicaoVagas: modalidade.composicaoVagas.codigo,
    composicaoOrigemCodigo: modalidade.composicaoOrigem,
    regraRemanejamento: modalidade.remanejamento?.regra.codigo ?? null,
    remanejamentoDestino: modalidade.remanejamento?.destino ?? null,
    remanejamentoPar: modalidade.remanejamento?.par ?? null,
    remanejamentoFallback: modalidade.remanejamento?.fallback ?? null,
  };
}

function nomeDaOferta(oferta: OfertaCursoDto, curso: CursoDto | undefined): string {
  return [
    curso?.nome ?? 'Curso não identificado',
    curso?.grau?.trim(),
    oferta.unidadeOfertante.sigla,
  ]
    .filter((parte) => parte)
    .join(' · ');
}

function catalogosValidos(resultados: CatalogosLidos): resultados is {
  [K in keyof CatalogosLidos]: Extract<CatalogosLidos[K], { ok: true }>;
} {
  return Object.values(resultados).every(isApiOk);
}

function detalheDaOferta(oferta: OfertaCursoDto): string {
  return [
    oferta.regimeDeTurno.rotulo,
    oferta.turnos.map((turno) => turno.rotulo).join(' e '),
    ...(oferta.programaDeOferta.codigo === ProgramaDeOfertaCodigo.REGULAR
      ? []
      : [oferta.programaDeOferta.rotulo]),
    ...(oferta.formatoPedagogico.codigo === FormatoPedagogicoCodigo.PRESENCIAL
      ? []
      : [oferta.formatoPedagogico.rotulo]),
  ]
    .filter((parte) => parte !== '')
    .join(' · ');
}
