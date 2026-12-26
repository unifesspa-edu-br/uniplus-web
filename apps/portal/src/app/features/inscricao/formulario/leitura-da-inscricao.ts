import {
  DestroyRef,
  ErrorHandler,
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { catchError, map, of, switchMap, type Observable, type Subscription } from 'rxjs';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  ProblemI18nService,
  useApiResource,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  type FormularioApresentadoDoProcessoDto,
  type InscricaoDto,
  SituacaoInscricaoCodigo,
  SELECAO_BASE_PATH,
  formulariosDaInscricaoRequest,
} from '@uniplus/shared-data/selecao';
import type {
  AlteracoesDosArquivos,
  RespostasGravadas,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';

import {
  escolhaInicialDeOfertas,
  numeroDeOpcoesDeCurso,
  type OfertaDaInscricao,
  ofertasDaInscricao,
} from '../oferta-da-inscricao';
import { itemDaLista, permiteEnviar, type ItemDaLista } from '../inscricao-lista.model';
import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { corpoDaAvaliacao } from './corpo-da-inscricao';
import {
  reaplicarEdicoes,
  type EdicoesNaoSalvas,
  type ResultadoDasEdicoes,
} from './edicoes-nao-salvas';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import {
  type FormularioCarregado,
  dependenciasDaInscricao,
  formularioCarregado,
  inicialDaInscricao,
} from './formularios-da-inscricao';

/** A inscrição e o formulário como chegaram do servidor ao abrir a página, e o que se tira deles. */
export interface InscricaoCarregada {
  readonly inscricao: InscricaoDto;
  /** Os formulários obrigatórios da fase, na ordem em que a API os entrega. */
  readonly formularios: readonly FormularioCarregado[];
  /** As ofertas da versão em que está a inscrição, não as do certame ao vivo. */
  readonly ofertas: readonly OfertaDaInscricao[];
  /** Quantas opções de curso a versão da inscrição admite. */
  readonly numeroDeOpcoes: 1 | 2;
  /** A partida da avaliação: as respostas e as ocorrências de todos os formulários, como chegaram. */
  readonly inicial: SimulacaoDoFormulario;
}

/** Por que a página precisa ser recarregada, quando precisa. */
export type MotivoDoRecarregar = 'envio' | 'incerta' | 'espera';

type EstadoDaLeitura = 'carregando' | 'erro' | 'pronto';

/** O que o início da inscrição devolveu: a inscrição, e o processo a que o formulário se refere. */
interface InscricaoIniciada {
  readonly processoId: string;
  readonly inscricao: InscricaoDto;
  /** As alterações dos arquivos confirmadas até a inscrição ser pedida. */
  readonly alteracoesConsideradas: AlteracoesDosArquivos;
}

/**
 * A inscrição do candidato como o servidor a tem: a lida ao abrir a página e a última salva, enviada
 * ou relida. Inicia a inscrição (POST) e, só depois dele, lê o formulário da versão dela (GET,
 * `useApiResource`, ADR-0018) e as ofertas do processo. Uma nova leitura cancela a anterior: o início
 * pendente é descartado e o GET do formulário é cancelado pelo próprio recurso. Quem grava adota a
 * inscrição por `adotar` e `adotarRevisao`; só a leitura a troca por inteira. Provida pela página.
 */
@Injectable()
export class LeituraDaInscricao {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private readonly lista = inject(MinhasInscricoesService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly usuario = inject(UserContextService);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly lerMunicipio = inject(LEITURA_DE_MUNICIPIO_POR_CODIGO);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly erros = inject(ErrorHandler);
  private inicioEmCurso: Subscription | null = null;
  private edicoesPendentes: EdicoesNaoSalvas | undefined;
  private aoConcluirAReleitura: ((inscricao: InscricaoDto) => void) | undefined;
  readonly resultadoDasEdicoes = signal<ResultadoDasEdicoes | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.inicioEmCurso?.unsubscribe());
    effect(() => {
      const iniciada = this.iniciada();
      const formularios = this.formularioLido.data();
      if (iniciada && formularios && formularios.length > 0) {
        untracked(() => this.montarCarga(iniciada, formularios));
      }
    });
  }

  readonly inscricaoNaLista = signal<ItemDaLista | null>(null);
  readonly prazoDaAlteracaoEncerrado = computed(
    () => this.inscricao()?.prazoDaCorrecao?.aberto === false,
  );
  readonly aceitaEnvio = computed(
    () => permiteEnviar(this.inscricaoNaLista()?.acoes) && !this.prazoDaAlteracaoEncerrado(),
  );
  readonly processoId = signal<string | null>(null);
  private readonly iniciada = signal<InscricaoIniciada | null>(null);
  private readonly falhaDaLeitura = signal<string | null>(null);
  /** Os formulários só são pedidos depois de a inscrição ser iniciada: a versão que vale é a dela. */
  private readonly formularioLido = useApiResource<readonly FormularioApresentadoDoProcessoDto[]>(
    () => {
      const iniciada = this.iniciada();
      return iniciada
        ? formulariosDaInscricaoRequest(this.basePath, iniciada.processoId)
        : undefined;
    },
  );
  /** O que chegou na última leitura; só ela o troca, nunca uma gravação. */
  readonly carregada = signal<InscricaoCarregada | null>(null);
  readonly baseDaComparacao = signal<InscricaoCarregada | null>(null);
  readonly erroAoCarregar = computed(() => {
    const falha = this.falhaDaLeitura();
    if (falha !== null) return falha;
    const problema = this.formularioLido.problem();
    if (problema) return this.textoDaFalha(problema);
    const formulario = this.formularioLido;
    if (formulario.error()) return this.problemas.semResposta().title;
    if (formulario.value()?.ok && !formulario.data()?.length) {
      return 'Nenhum formulário foi disponibilizado para esta inscrição.';
    }
    return null;
  });
  readonly estado = computed<EstadoDaLeitura>(() => {
    if (this.erroAoCarregar() !== null) return 'erro';
    return this.carregada() === null ? 'carregando' : 'pronto';
  });
  private readonly atual = linkedSignal<InscricaoDto | null>(
    () => this.carregada()?.inscricao ?? null,
  );
  readonly inscricao = this.atual.asReadonly();
  readonly formularios = computed(() => this.carregada()?.formularios ?? []);
  /** As respostas que a API tem de cada formulário, e se são as de um envio. */
  readonly gravadas = computed(() => {
    const enviado = this.inscricao()?.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA;
    const formularios = this.baseDaComparacao()?.formularios ?? [];
    return new Map<string, RespostasGravadas>(
      formularios.map((f) => [f.formulario.codigo, { respostas: f.gravado, enviado }]),
    );
  });
  /**
   * Por que a página precisa ser recarregada: `envio` — o envio deu certo, mas a releitura da inscrição
   * falhou; `incerta` — a gravação falhou sem resposta ou com erro do servidor e a releitura também
   * falhou, então não se sabe se ela aconteceu. Nos dois casos o ETag da tela é o velho e nada mais é
   * gravado a partir dela. Uma nova leitura o zera.
   */
  readonly motivoDoRecarregar = linkedSignal<MotivoDoRecarregar | null>(() => {
    this.carregada();
    return null;
  });
  readonly precisaRecarregar = computed(() => this.motivoDoRecarregar() !== null);

  /** Inicia a inscrição e, com ela, lê o formulário da versão da inscrição e as ofertas do processo. */
  carregar(processoId: string): void {
    this.processoId.set(processoId);
    this.descartarALeituraAnterior();
    const { alteracoes } = this.avaliacao.situacaoNoPedido();
    this.inicioEmCurso = this.servico
      .iniciar(processoId)
      .pipe(switchMap((resultado) => this.lerInicio(resultado)))
      .subscribe({
        next: (inscricao) => this.concluirInicio(processoId, inscricao, alteracoes),
        error: () => this.falhaDaLeitura.set(this.problemas.semResposta().title),
      });
  }

  private descartarALeituraAnterior(): void {
    this.inicioEmCurso?.unsubscribe();
    this.iniciada.set(null);
    this.inscricaoNaLista.set(null);
    this.carregada.set(null);
    this.falhaDaLeitura.set(null);
  }

  private lerInicio(resultado: ApiResult<InscricaoDto>): Observable<InscricaoDto | null> {
    if (!resultado.ok) {
      this.falhaDaLeitura.set(this.textoDaFalha(resultado.problem));
      return of(null);
    }
    return this.lerSituacao(resultado.data.id, true).pipe(
      map((lida) => (lida ? resultado.data : null)),
    );
  }

  private concluirInicio(
    processoId: string,
    inscricao: InscricaoDto | null,
    alteracoesConsideradas: AlteracoesDosArquivos,
  ): void {
    if (inscricao) this.iniciada.set({ processoId, inscricao, alteracoesConsideradas });
    else if (!this.falhaDaLeitura()) this.falhaDaLeitura.set(this.problemas.semResposta().title);
  }

  relerASituacao(): Observable<boolean> {
    const inscricaoId = this.inscricao()?.id;
    return inscricaoId ? this.lerSituacao(inscricaoId) : of(false);
  }

  private lerSituacao(inscricaoId: string, aoAbrir = false): Observable<boolean> {
    return this.lista.listar().pipe(
      map((resultado) => {
        if (!resultado.ok) {
          if (aoAbrir) this.falhaDaLeitura.set(this.textoDaFalha(resultado.problem));
          return false;
        }
        const item = resultado.data.find((inscricao) => inscricao.inscricaoId === inscricaoId);
        if (item) this.inscricaoNaLista.set(itemDaLista(item));
        return item !== undefined;
      }),
      catchError(() => of(false)),
    );
  }

  private textoDaFalha(problema: ProblemDetails): string {
    return this.problemas.resolve(problema).title;
  }

  /** Lê de novo a inscrição do mesmo processo, trocando tudo o que a tela tem dela. */
  recarregar(edicoes?: EdicoesNaoSalvas, aoConcluir?: (inscricao: InscricaoDto) => void): void {
    if (edicoes) this.edicoesPendentes = edicoes;
    if (aoConcluir) this.aoConcluirAReleitura = aoConcluir;
    const processoId = this.processoId();
    if (processoId !== null) this.carregar(processoId);
  }

  /** A inscrição que uma gravação ou releitura devolveu passa a ser a da tela. */
  adotar(inscricao: InscricaoDto): void {
    this.atual.set(inscricao);
    const base = this.baseDaComparacao();
    if (!base) return;
    const formularios = base.formularios.map((f) =>
      formularioCarregado(f.formulario, inscricao.formulario, this.usuario.user()),
    );
    this.baseDaComparacao.set(inscricaoCarregada(inscricao, formularios));
  }

  /** Atualiza a revisão, as alterações de arquivo e o prazo conhecido. */
  adotarRevisao(
    revisao: Pick<InscricaoDto, 'eTag' | 'alteracaoNaoEnviada' | 'prazoDaCorrecao'>,
  ): void {
    const { eTag, alteracaoNaoEnviada, prazoDaCorrecao } = revisao;
    this.atual.update((inscricao) =>
      inscricao
        ? {
            ...inscricao,
            eTag,
            alteracaoNaoEnviada,
            prazoDaCorrecao,
          }
        : inscricao,
    );
  }

  /** Uma resposta que a tela não sabe montar vira o erro da leitura, não um carregamento sem fim. */
  private montarCarga(
    iniciada: InscricaoIniciada,
    formularios: readonly FormularioApresentadoDoProcessoDto[],
  ): void {
    try {
      this.adotarCarga(iniciada, formularios);
    } catch {
      this.falhaDaLeitura.set(this.problemas.semResposta().title);
      this.erros.handleError(new Error('Não foi possível montar a inscrição.'));
    }
  }

  private adotarCarga(
    iniciada: InscricaoIniciada,
    formularios: readonly FormularioApresentadoDoProcessoDto[],
  ): void {
    const gravada = this.inscricaoGravada(iniciada.inscricao, formularios);
    this.baseDaComparacao.set(gravada);
    const carga = this.reaplicarEdicoesPendentes(gravada);
    this.iniciarAAvaliacao(iniciada, gravada);
    if (this.resultadoDasEdicoes()) this.avaliarEdicoesRestauradas(carga);
    this.carregada.set(carga);
    this.concluirAReleitura(iniciada.inscricao);
  }

  /** A inscrição com os formulários como o servidor os tem, já pedidos os nomes dos municípios. */
  private inscricaoGravada(
    inscricao: InscricaoDto,
    formularios: readonly FormularioApresentadoDoProcessoDto[],
  ): InscricaoCarregada {
    const conta = this.usuario.user();
    const carregados = formularios.map((f) => formularioCarregado(f, inscricao.formulario, conta));
    this.carregarNomesDosMunicipios(carregados);
    return inscricaoCarregada(inscricao, carregados);
  }

  private carregarNomesDosMunicipios(formularios: readonly FormularioCarregado[]): void {
    this.nomes.carregar(
      formularios.flatMap((formulario) => formulario.municipiosSemNome),
      this.lerMunicipio,
    );
  }

  private concluirAReleitura(inscricao: InscricaoDto): void {
    this.edicoesPendentes = undefined;
    this.aoConcluirAReleitura?.(inscricao);
    this.aoConcluirAReleitura = undefined;
  }

  private reaplicarEdicoesPendentes(gravada: InscricaoCarregada): InscricaoCarregada {
    const resultado = this.edicoesPendentes
      ? reaplicarEdicoes(this.edicoesPendentes, gravada)
      : null;
    this.resultadoDasEdicoes.set(resultado);
    return resultado ? inscricaoCarregada(gravada.inscricao, resultado.formularios) : gravada;
  }

  private iniciarAAvaliacao(iniciada: InscricaoIniciada, carga: InscricaoCarregada): void {
    const { inscricao, formularios, ofertas, numeroDeOpcoes } = carga;
    const escolha = escolhaInicialDeOfertas(inscricao.escolhasDeCurso, ofertas, numeroDeOpcoes);
    this.avaliacao.iniciar({
      processoId: iniciada.processoId,
      avaliacao: inscricao.avaliacao,
      dependencias: dependenciasDaInscricao(formularios.map((f) => f.formulario)),
      simulacao: carga.inicial,
      oferta: escolha.oferta,
      segundaOferta: escolha.segunda,
      alteracoesConsideradas: iniciada.alteracoesConsideradas,
    });
  }

  private avaliarEdicoesRestauradas(carga: InscricaoCarregada): void {
    const escolhas = { ...carga.inscricao.escolhasDeCurso, ...this.resultadoDasEdicoes()?.ofertas };
    const escolha = escolhaInicialDeOfertas(escolhas, carga.ofertas, carga.numeroDeOpcoes);
    const ofertas = { ofertaCursoId: escolha.oferta, ofertaCursoSegundaOpcaoId: escolha.segunda };
    const corpo = () => corpoDaAvaliacao(carga.inscricao, carga.inicial, ofertas);
    this.avaliacao.respostasMudaram(carga.inicial, corpo);
    this.avaliacao.ofertaMudou(escolha.oferta, escolha.segunda, corpo);
  }
}

function inscricaoCarregada(
  inscricao: InscricaoDto,
  formularios: readonly FormularioCarregado[],
): InscricaoCarregada {
  return {
    inscricao,
    formularios,
    ofertas: ofertasDaInscricao(inscricao.escolhasDeCurso),
    numeroDeOpcoes: numeroDeOpcoesDeCurso(inscricao.escolhasDeCurso.numeroDeOpcoesDeCurso),
    inicial: inicialDaInscricao(formularios),
  };
}
