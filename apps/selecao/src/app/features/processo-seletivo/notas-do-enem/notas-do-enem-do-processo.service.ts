import { Injectable, computed, inject, signal, type Signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import {
  ProblemI18nService,
  isApiOk,
  type ApiFailure,
  type ApiResult,
} from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  ProcessosSeletivosApi,
  PublicacaoDoProcessoApi,
  type GeracaoDeEnvioDto,
  type ConflitoDoRetornoDoInepDto,
  type EscopoDaEdicaoDoEnem,
  type LeiauteDoInepDto,
  type LoteDeNotasDoEnemDto,
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
  type TipoDeLeiaute,
} from '@uniplus/shared-data/selecao';

import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { LENDO, LeiturasEmOrdem, type Leitura } from '../leitura';
import {
  ESCOPO_DE_RASCUNHO,
  escopoDoEnem,
  etapaDoEnemPublicada,
  type EscopoDoEnem,
  type EtapaDoEnem,
} from './escopo-do-enem';
import { ultimoEnvio } from './situacao-do-envio';
import { PedidosComChave } from './pedidos-com-chave';

/** O pedido ainda é do escopo em tela: a resposta de um escopo trocado não se aplica ao novo. */
export function mesmoEscopo(
  atual: EscopoDaEdicaoDoEnem | null,
  pedido: EscopoDaEdicaoDoEnem,
): boolean {
  return (
    atual?.processoId === pedido.processoId &&
    atual.etapaId === pedido.etapaId &&
    atual.edicao === pedido.edicao
  );
}

/**
 * A edição escolhida num card e o histórico dela. O contador distingue a leitura mais recente das
 * que ficaram para trás: toda leitura, inclusive a de recarga, invalida as anteriores.
 */
type LeituraDoHistorico<T> = Leitura<T> | { estado: 'lido'; dados: T; falhaDaReleitura: string };

export class HistoricoDaEdicao<T> {
  private readonly leituras = new LeiturasEmOrdem();
  readonly edicao = signal('');
  readonly leitura = signal<LeituraDoHistorico<T>>(LENDO);
  /** Uma leitura corre: a recarga mantém a falha à vista, e este sinal é o que diz que há espera. */
  readonly relendo = signal(false);
  readonly escolhido: Signal<EscopoDaEdicaoDoEnem | null>;

  constructor(
    escopoDa: (edicao: string) => EscopoDaEdicaoDoEnem | null,
    private readonly listar: (escolhido: EscopoDaEdicaoDoEnem) => Observable<ApiResult<T>>,
    private readonly comoLeitura: (resultado: ApiResult<T>) => LeituraDoHistorico<T>,
    private readonly podeConsultar: () => boolean,
  ) {
    this.escolhido = computed(() => escopoDa(this.edicao()));
  }

  reiniciar(): void {
    this.leituras.descartar();
    this.edicao.set('');
    this.leitura.set(LENDO);
    this.relendo.set(false);
  }

  async escolher(edicao: string): Promise<void> {
    this.edicao.set(edicao);
    this.leitura.set(LENDO);
    await this.ler();
  }

  /** Relê sem esvaziar a lista em tela, que continua à vista até a nova chegar. */
  async ler(): Promise<void> {
    const aindaVale = this.leituras.iniciar();
    const escolhido = this.escolhido();
    if (escolhido === null || !this.podeConsultar()) {
      this.relendo.set(false);
      return;
    }
    this.relendo.set(true);
    const resultado = await firstValueFrom(this.listar(escolhido));
    if (!aindaVale()) return;
    this.leitura.set(this.comoLeitura(resultado));
    this.relendo.set(false);
  }
}

/**
 * O que a tela de notas do ENEM sabe: o processo, o catálogo de leiautes e, para cada um dos dois
 * cards, a edição escolhida nele e o histórico dela. O envio e a importação têm edição própria e
 * independente; a importação lê, além dos lotes, os envios da sua edição, para saber a que parte
 * do envio cada retorno responde. Provido pela página, e não pela raiz, porque descreve um processo só.
 */
@Injectable()
export class NotasDoEnemDoProcesso {
  private readonly processosApi = inject(ProcessosSeletivosApi);
  private readonly publicacaoApi = inject(PublicacaoDoProcessoApi);
  private readonly api = inject(NotasDoEnemApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly capacidadesLidas = inject(CapacidadesNaBancaDoProcesso);

  /** Cada contador distingue a leitura mais recente da que ficou para trás quando o escopo muda. */
  private readonly ordemDoProcesso = new LeiturasEmOrdem();
  private readonly ordemDosLeiautes: Record<TipoDeLeiaute, LeiturasEmOrdem> = {
    ENVIO: new LeiturasEmOrdem(),
    RETORNO: new LeiturasEmOrdem(),
  };

  /**
   * As chaves de idempotência das gerações de envio ainda sem resposta conclusiva, uma por
   * processo, etapa, edição e leiaute. Ficam aqui, e não no card, que sai da tela enquanto outro
   * processo carrega: voltar a um pedido de resultado incerto repete a chave dele.
   */
  readonly pedidosDoEnvio = new PedidosComChave();
  readonly pedidosDeDecisao = new PedidosComChave();

  readonly processoId = signal<string | null>(null);
  readonly processo = signal<Leitura<ProcessoSeletivoDto>>(LENDO);
  readonly leiautesDeEnvio = signal<Leitura<readonly LeiauteDoInepDto[]>>(LENDO);
  readonly leiautesDeRetorno = signal<Leitura<readonly LeiauteDoInepDto[]>>(LENDO);

  private readonly escopoLido = signal<EscopoDoEnem | null>(null);

  /**
   * O que a pessoa pode fazer neste processo pelas bancas em que está designada, já lido pela
   * guarda da rota. Sem leitura, nada é oferecido.
   */
  readonly capacidades = computed(() => {
    const processoId = this.processoId();
    const leitura = processoId === null ? null : this.capacidadesLidas.capacidadesDe(processoId);
    return leitura?.estado === 'lida' ? leitura.capacidades : SEM_CAPACIDADES;
  });

  /**
   * Como o processo se presta à tela; nulo enquanto ele não foi lido. A etapa vem da versão
   * publicada; as edições vêm da API da banca.
   */
  readonly escopo = this.escopoLido.asReadonly();

  /** O escopo quando o processo está pronto para receber envios e importações. */
  readonly escopoPronto = computed(() => {
    const escopo = this.escopo();
    return escopo?.situacao === 'pronto' ? escopo : null;
  });

  readonly nomeDoProcesso = computed(() => {
    const processo = this.processo();
    return processo.estado === 'lido' ? processo.dados.nome : null;
  });

  /** As edições que o processo aceita; vazio enquanto o processo não está pronto. */
  readonly edicoes = computed(() => this.escopoPronto()?.edicoes ?? []);

  private readonly historicoDeEnvios = new HistoricoDaEdicao<readonly GeracaoDeEnvioDto[]>(
    (edicao) => this.escopoDa(edicao),
    ({ processoId, etapaId, edicao }) => this.api.listarEnvios(processoId, etapaId, edicao),
    (resultado) => this.comoLeitura(resultado),
    () => this.capacidades().consultarEnviosDoInep,
  );
  private readonly historicoDeLotes = new HistoricoDaEdicao<readonly LoteDeNotasDoEnemDto[]>(
    (edicao) => this.escopoDa(edicao),
    ({ processoId, etapaId, edicao }) => this.api.listarLotes(processoId, etapaId, edicao),
    (resultado) => this.comoLeitura(resultado),
    () => this.capacidades().consultarRetornoDoInep,
  );
  private readonly historicoDeEnviosDoRetorno = new HistoricoDaEdicao<readonly GeracaoDeEnvioDto[]>(
    (edicao) => this.escopoDa(edicao),
    ({ processoId, etapaId, edicao }) => this.api.listarEnvios(processoId, etapaId, edicao),
    (resultado) => this.comoLeitura(resultado),
    () => this.capacidades().consultarEnviosDoInep,
  );

  readonly conflitosDaEdicao = new HistoricoDaEdicao<readonly ConflitoDoRetornoDoInepDto[]>(
    (edicao) => this.escopoDa(edicao),
    (escopo) => this.api.listarConflitos(escopo),
    (resultado) => this.comoLeituraDosConflitos(resultado),
    () => this.capacidades().consultarRetornoDoInep,
  );

  readonly edicaoDeEnvio = this.historicoDeEnvios.edicao.asReadonly();
  readonly edicaoDeRetorno = this.historicoDeLotes.edicao.asReadonly();
  readonly envios = this.historicoDeEnvios.leitura.asReadonly();
  readonly lotes = this.historicoDeLotes.leitura.asReadonly();
  readonly relendoEnvios = this.historicoDeEnvios.relendo.asReadonly();
  readonly relendoLotes = this.historicoDeLotes.relendo.asReadonly();
  /** Os envios da edição da importação, de onde vem a parte a que o retorno responde. */
  readonly enviosDoRetorno = this.historicoDeEnviosDoRetorno.leitura.asReadonly();
  readonly relendoEnviosDoRetorno = this.historicoDeEnviosDoRetorno.relendo.asReadonly();
  /** O envio gerado por último na edição da importação; nulo sem envio ou sem leitura. */
  readonly envioAtualDoRetorno = computed(() => {
    const envios = this.enviosDoRetorno();
    return envios.estado === 'lido' ? ultimoEnvio(envios.dados) : null;
  });
  readonly nenhumEnvioGerado = computed(
    () => this.enviosDoRetorno().estado === 'lido' && this.envioAtualDoRetorno() === null,
  );
  /** O escopo completo para as rotas do envio, quando processo, etapa e edição estão definidos. */
  readonly escolhidoDeEnvio = this.historicoDeEnvios.escolhido;
  /** O mesmo para a importação, que tem a própria edição. */
  readonly escolhidoDeRetorno = this.historicoDeLotes.escolhido;

  /** Lê o processo e o catálogo de leiautes, para o processo indicado. */
  async abrir(processoId: string): Promise<void> {
    const aindaVale = this.ordemDoProcesso.iniciar();
    this.reiniciarHistoricos();
    this.processoId.set(processoId);
    this.processo.set(LENDO);
    this.escopoLido.set(null);

    await Promise.all([
      this.lerProcesso(processoId, aindaVale),
      this.recarregarLeiautes('ENVIO'),
      this.recarregarLeiautes('RETORNO'),
    ]);
  }

  private reiniciarHistoricos(): void {
    this.historicoDeEnvios.reiniciar();
    this.historicoDeLotes.reiniciar();
    this.conflitosDaEdicao.reiniciar();
    this.historicoDeEnviosDoRetorno.reiniciar();
  }

  async recarregarProcesso(): Promise<void> {
    const processoId = this.processoId();
    if (processoId === null) return;
    const aindaVale = this.ordemDoProcesso.iniciar();
    this.processo.set(LENDO);
    await this.lerProcesso(processoId, aindaVale);
  }

  async recarregarLeiautes(tipo: TipoDeLeiaute): Promise<void> {
    const aindaVale = this.ordemDosLeiautes[tipo].iniciar();
    const destino = tipo === 'ENVIO' ? this.leiautesDeEnvio : this.leiautesDeRetorno;
    destino.set(LENDO);

    const resultado = await firstValueFrom(this.api.listarLeiautes(tipo));
    if (!aindaVale()) return;
    destino.set(this.comoLeitura(resultado));
  }

  /** Troca a edição do envio e lê os envios dela; vazia, o histórico fica sem leitura e some. */
  escolherEdicaoDeEnvio(edicao: string): Promise<void> {
    return this.historicoDeEnvios.escolher(edicao);
  }

  /** Troca a edição da importação e lê os lotes e os envios dela; vazia, ficam sem leitura e somem. */
  async escolherEdicaoDeRetorno(edicao: string): Promise<void> {
    await Promise.all([
      this.historicoDeLotes.escolher(edicao),
      this.conflitosDaEdicao.escolher(edicao),
      this.historicoDeEnviosDoRetorno.escolher(edicao),
    ]);
  }

  /** Relê os envios da edição escolhida, por exemplo depois de gerar um. */
  recarregarEnvios(): Promise<void> {
    return this.historicoDeEnvios.ler();
  }

  /** Relê os lotes da edição escolhida, por exemplo depois de importar um. */
  recarregarLotes(): Promise<void> {
    return this.historicoDeLotes.ler();
  }

  /** Relê os envios da edição da importação, por exemplo quando a API diz que o envio em tela mudou. */
  recarregarEnviosDoRetorno(): Promise<void> {
    return this.historicoDeEnviosDoRetorno.ler();
  }

  /**
   * Depois de uma importação: relê os lotes e os envios da edição, que ganharam um recebimento, e
   * também os envios do card de envio quando ele mostra a mesma edição.
   */
  async aposImportarRetorno(): Promise<void> {
    const leituras = [
      this.recarregarLotes(),
      this.recarregarEnviosDoRetorno(),
      this.conflitosDaEdicao.ler(),
    ];
    const mesmaEdicaoNosDoisCards =
      this.edicaoDeEnvio() !== '' && this.edicaoDeEnvio() === this.edicaoDeRetorno();
    if (mesmaEdicaoNosDoisCards) leituras.push(this.recarregarEnvios());
    await Promise.all(leituras);
  }

  /**
   * Depois de gerar um envio: relê os envios da edição e, quando o card da importação mostra a
   * mesma edição, também os dele, para que a importação já ofereça as partes novas.
   */
  async aposGerarEnvio(): Promise<void> {
    const leituras = [this.recarregarEnvios()];
    const mesmaEdicaoNosDoisCards =
      this.edicaoDeRetorno() !== '' && this.edicaoDeEnvio() === this.edicaoDeRetorno();
    if (mesmaEdicaoNosDoisCards) leituras.push(this.recarregarEnviosDoRetorno());
    await Promise.all(leituras);
  }

  /** A mensagem de uma recusa de leitura, no texto do catálogo de problemas. */
  mensagemDaFalha(resultado: ApiFailure): string {
    return this.problemI18n.resolve(resultado.problem).title;
  }

  private async lerProcesso(processoId: string, aindaVale: () => boolean): Promise<void> {
    const resultado = await firstValueFrom(this.processosApi.obter(processoId));
    if (!aindaVale()) return;
    if (!isApiOk(resultado)) {
      this.processo.set(this.comoLeitura(resultado));
      return;
    }

    await this.registrarEscopoDoProcesso(processoId, resultado.data, aindaVale);
  }

  private async registrarEscopoDoProcesso(
    processoId: string,
    processo: ProcessoSeletivoDto,
    aindaVale: () => boolean,
  ): Promise<void> {
    const escopo = await this.lerEscopo(processoId, processo);
    if (!aindaVale()) return;
    if ('ok' in escopo) {
      this.processo.set({ estado: 'falha', mensagem: this.mensagemDaFalha(escopo) });
      return;
    }
    this.escopoLido.set(escopo);
    this.processo.set({ estado: 'lido', dados: processo });
  }

  /** O processo sem versão publicada (rascunho ou snapshot ausente) não tem edital a operar. */
  private async lerEscopo(
    processoId: string,
    processo: ProcessoSeletivoDto,
  ): Promise<EscopoDoEnem | ApiFailure> {
    if (processo.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO)
      return ESCOPO_DE_RASCUNHO;
    const registroDaConfiguracao = await firstValueFrom(
      this.publicacaoApi.obterSnapshotVigente(processoId),
    );
    if (!isApiOk(registroDaConfiguracao))
      return registroDaConfiguracao.status === 404 ? ESCOPO_DE_RASCUNHO : registroDaConfiguracao;
    const etapa = etapaDoEnemPublicada(registroDaConfiguracao.data.configuracao);
    const edicoes = await this.lerEdicoes(processoId, etapa);
    return edicoes !== null && 'ok' in edicoes ? edicoes : escopoDoEnem(etapa, edicoes);
  }

  private async lerEdicoes(
    processoId: string,
    etapa: EtapaDoEnem | null,
  ): Promise<readonly string[] | null | ApiFailure> {
    // A consulta exige permissão para consultar os envios ao INEP.
    if (etapa === null || !this.capacidades().consultarEnviosDoInep) return null;
    const resultado = await firstValueFrom(this.api.listarEdicoes(processoId, etapa.id));
    return isApiOk(resultado) ? resultado.data.map((item) => item.edicao) : resultado;
  }

  private escopoDa(edicao: string): EscopoDaEdicaoDoEnem | null {
    const escopo = this.escopoPronto();
    const processoId = this.processoId();
    if (escopo === null || processoId === null || edicao === '') return null;
    return { processoId, etapaId: escopo.etapa.id, edicao };
  }

  private comoLeituraDosConflitos(
    resultado: ApiResult<readonly ConflitoDoRetornoDoInepDto[]>,
  ): LeituraDoHistorico<readonly ConflitoDoRetornoDoInepDto[]> {
    const anterior = this.conflitosDaEdicao.leitura();
    if (!isApiOk(resultado) && anterior.estado === 'lido') {
      return {
        estado: 'lido',
        dados: anterior.dados,
        falhaDaReleitura: this.mensagemDaFalha(resultado),
      };
    }
    return this.comoLeitura(resultado);
  }

  private comoLeitura<T>(resultado: ApiResult<T>): Leitura<T> {
    return isApiOk(resultado)
      ? { estado: 'lido', dados: resultado.data }
      : { estado: 'falha', mensagem: this.mensagemDaFalha(resultado) };
  }
}
