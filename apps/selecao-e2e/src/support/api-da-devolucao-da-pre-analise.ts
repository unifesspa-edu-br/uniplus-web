import type { Page, Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { PreAnaliseDoConvocadoDto } from '@uniplus/shared-data/selecao';
import { URL_DA_ANALISE, cadastroDisponivel } from '../fixtures/parecer-dos-documentos';
import {
  ServidorDoParecer,
  problema,
  type PedidoRecebido,
  type Resposta,
} from './api-do-parecer-dos-documentos';

type PreAnaliseSimulada = JsonDaApi<PreAnaliseDoConvocadoDto>;

export const BANCA_DA_PRIMEIRA = 'Banca de pré-análise documental 1';
export const BANCA_DA_SEGUNDA = 'Banca de pré-análise documental 2';
export const MOTIVO_NAO_CONCLUIDA = 'A pré-análise ainda não foi concluída.';
export const MOTIVO_PRAZO_VENCIDO =
  'O prazo de envio terminou, e a pré-análise não pode ser devolvida.';

const HABILITACAO = {
  formularioCodigo: 'HABILITACAO',
  titulo: 'Habilitação',
  fimDoPrazo: '2099-02-03T02:59:00Z',
  prazoEncerrado: false,
  novoEnvioBloqueadoSeDevolvida: true,
};

const CONCLUIDA: PreAnaliseSimulada = {
  preAnaliseId: 'pa-1',
  bancaNome: BANCA_DA_PRIMEIRA,
  eTag: '"7"',
  impedimentosDaDevolucao: [],
  formularios: [HABILITACAO],
  podeDevolver: true,
  situacao: 'CONCLUIDA',
  concluidaEm: '2099-01-30T14:20:00Z',
};

function semConclusao(preAnalise: PreAnaliseSimulada, eTag: string): PreAnaliseSimulada {
  const codigo = 'uniplus.selecao.pre_analise.nao_concluida';
  return {
    ...preAnalise,
    eTag,
    situacao: null,
    concluidaEm: null,
    podeDevolver: false,
    impedimentosDaDevolucao: [{ codigo, mensagem: MOTIVO_NAO_CONCLUIDA }],
  };
}

function comPrazoEncerrado(preAnalise: PreAnaliseSimulada): PreAnaliseSimulada {
  const codigo = 'uniplus.selecao.pre_analise.prazo_encerrado';
  const encerrado = { prazoEncerrado: true, novoEnvioBloqueadoSeDevolvida: false };
  return {
    ...preAnalise,
    eTag: '"8"',
    podeDevolver: false,
    impedimentosDaDevolucao: [{ codigo, mensagem: MOTIVO_PRAZO_VENCIDO }],
    formularios: preAnalise.formularios.map((formulario) => ({ ...formulario, ...encerrado })),
  };
}

const SEGUNDA = semConclusao(
  { ...CONCLUIDA, preAnaliseId: 'pa-2', bancaNome: BANCA_DA_SEGUNDA },
  '"3"',
);

export type DeliberacaoDaBanca = 'por uma só pessoa' | 'por votação';

const LISTAS: Record<DeliberacaoDaBanca, string> = {
  'por uma só pessoa': URL_DA_ANALISE,
  'por votação': URL_DA_ANALISE.replace('analise-documental', 'votacao'),
};

/**
 * A API da banca de análise para a presidência, com as pré-análises da pessoa candidata. O envio
 * dos documentos está aberto: a análise só começa no dia seguinte ao fim do prazo, e o cadastro
 * ainda não abre.
 */
export class ServidorDaDevolucaoDaPreAnalise extends ServidorDoParecer {
  protected override readonly hoje = '2099-02-02';
  /** O prazo de envio vence entre a leitura e a devolução. */
  prazoVenceAntesDaDevolucao = false;
  /** A primeira devolução é gravada, e a resposta se perde no caminho. */
  perdeAPrimeiraResposta = false;
  /** Sem rede para ler a lista das pré-análises. */
  listaForaDoAr = false;
  /** As chaves de idempotência recebidas, na ordem dos envios. */
  readonly chavesRecebidas: string[] = [];
  /** As versões que vieram em `If-Match`, na mesma ordem. */
  readonly versoesRecebidas: string[] = [];
  /** Quantas devoluções foram gravadas. */
  gravacoes = 0;
  private preAnalises: PreAnaliseSimulada[] = [CONCLUIDA, SEGUNDA];

  constructor(private readonly deliberacao: DeliberacaoDaBanca = 'por uma só pessoa') {
    const cadastros = [cadastroDisponivel()];
    super({ cadastros, podeConduzir: true, analiseComecaEm: '2099-02-03' });
  }

  /** De onde se parte para as pré-análises: a lista de cadastros, que abre durante o envio. */
  get urlDaLista(): string {
    return LISTAS[this.deliberacao];
  }

  protected override banca() {
    const porVotacao = this.deliberacao === 'por votação';
    const modoDeDeliberacao = porVotacao ? 'COLEGIADA_COM_VOTACAO' : 'ATO_INDIVIDUAL';
    return { ...super.banca(), modoDeDeliberacao } as const;
  }

  override async instalar(page: Page): Promise<void> {
    await super.instalar(page);
    // Só a API: o endereço da própria página também termina em `pre-analises`.
    const daApi = /\/api\/.*\/pre-analises(\/[^/]+\/devolucoes)?$/;
    await page.route(daApi, (route) => this.atender(route));
  }

  private async atender(route: Route): Promise<void> {
    const pedido = route.request();
    if (this.listaForaDoAr && pedido.method() === 'GET') {
      await route.abort('failed');
      return;
    }
    if (this.perdeAPrimeiraResposta && pedido.method() === 'POST' && !this.gravacoes) {
      this.receberDevolucao(pedido.headers());
      await route.abort('failed');
      return;
    }
    await this.entregar(route, (recebido) => this.daPreAnalise(recebido));
  }

  private daPreAnalise({ metodo, cabecalhos }: PedidoRecebido): Resposta {
    if (metodo === 'GET') return { corpo: this.preAnalises };
    if (this.prazoVenceAntesDaDevolucao) return this.recusarPeloPrazo();
    return this.receberDevolucao(cabecalhos);
  }

  /** Como a API: a chave já atendida recebe a mesma resposta, sem gravar de novo. */
  private receberDevolucao(cabecalhos: Record<string, string>): Resposta {
    const chave = cabecalhos['idempotency-key'];
    this.versoesRecebidas.push(cabecalhos['if-match']);
    const repetida = this.chavesRecebidas.includes(chave);
    this.chavesRecebidas.push(chave);
    if (!repetida) this.devolverAPrimeira();
    const corpo = { preAnaliseId: CONCLUIDA.preAnaliseId, registradoEm: '2099-02-02T14:20:00Z' };
    return { status: 201, corpo };
  }

  private recusarPeloPrazo(): Resposta {
    const [primeira, ...demais] = this.preAnalises;
    this.preAnalises = [comPrazoEncerrado(primeira), ...demais];
    return problema(422, 'uniplus.selecao.pre_analise.prazo_encerrado', MOTIVO_PRAZO_VENCIDO);
  }

  private devolverAPrimeira(): void {
    const [primeira, ...demais] = this.preAnalises;
    this.preAnalises = [semConclusao(primeira, '"8"'), ...demais];
    this.gravacoes += 1;
  }
}
