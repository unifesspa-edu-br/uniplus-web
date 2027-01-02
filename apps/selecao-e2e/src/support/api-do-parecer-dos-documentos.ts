import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas, type JsonDaApi } from '@uniplus/shared-e2e';
import type {
  ItemDeConferenciaDto,
  PedidoDeDevolucaoDto,
  PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';
import {
  BANCA,
  aberto,
  cadastroSimulado,
  naLista,
  resumoDaBanca,
  type CadastroSimulado,
} from '../fixtures/parecer-dos-documentos';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key, if-match',
  'access-control-expose-headers': 'ETag, Link, X-Total-Count',
};

type CorpoDoParecer = JsonDaApi<PedidoDeParecerDto>;

export interface PedidoRecebido {
  readonly metodo: string;
  readonly caminho: string;
  readonly busca: string;
  readonly corpo: unknown;
  readonly cabecalhos: Record<string, string>;
}

export interface OpcoesDoParecer {
  readonly cadastros?: CadastroSimulado[];
  readonly podeConduzir?: boolean;
  readonly semDesignacao?: boolean;
  readonly limite?: number;
  readonly contrachequeComDatas?: boolean;
  /** Dia futuro em que a análise começa; antes dele ninguém assume. */
  readonly analiseComecaEm?: string;
  /** A banca em que quem avalia não escolhe os cadastros. */
  readonly semEscolha?: boolean;
  readonly porVotacao?: boolean;
  /** A lista de conferência da banca; sem ela, a lista padrão. */
  readonly itensDeConferencia?: readonly JsonDaApi<ItemDeConferenciaDto>[];
}

export interface Resposta {
  readonly corpo: unknown;
  readonly status?: number;
  readonly cabecalhos?: Record<string, string>;
}

export interface CausaDaRecusa {
  readonly code: string;
  readonly message: string;
  readonly field: string;
  readonly identificadores?: readonly { lista: string; identificador: string }[];
}

export function problema(
  status: number,
  codigo: string,
  mensagem: string,
  errors?: readonly CausaDaRecusa[],
): Resposta {
  const corpo = { type: 'about:blank', title: mensagem, detail: mensagem, status, code: codigo };
  const traceId = '00000000000000000000000000000001';
  return { status, corpo: { ...corpo, traceId, ...(errors ? { errors } : {}) } };
}

function tipoDeConteudo(status: number): string {
  return status >= 400 ? 'application/problem+json' : 'application/json';
}

/** A API da banca de análise documental, com o estado que os pedidos da tela vão mudando. */
export class ServidorDoParecer {
  readonly recebidos: PedidoRecebido[] = [];
  readonly cadastros: CadastroSimulado[];
  /** O dia em que o servidor simulado está. */
  protected readonly hoje: string = '2027-02-05';
  /** Outra pessoa assumiu o cadastro antes: a próxima assunção é recusada. */
  assumidoPorOutraPessoa = false;
  /** Quantos pedidos de acesso a arquivo ainda falham no registro do acesso. */
  acessosComFalha = 0;
  /** Quantas leituras do cadastro ainda falham depois de uma assunção aceita. */
  leiturasComFalhaDepoisDeAssumir = 0;
  private recusaPendente: Resposta | null = null;

  constructor(private readonly opcoes: OpcoesDoParecer = {}) {
    this.cadastros = opcoes.cadastros ?? [cadastroSimulado()];
  }

  async instalar(page: Page): Promise<void> {
    await page.route(/\/api\//, (route) =>
      this.entregar(route, () => problema(404, 'uniplus.nao_simulado', 'Rota não simulada')),
    );
    await mockPermissoesEfetivas(page, []);
    await page.route(/\/capacidades-na-banca(\?.*)?$/, (route) =>
      this.entregar(route, () => ({ corpo: this.capacidades() })),
    );
    const daBanca = /\/bancas\/[^/]+\/(avaliacoes|resumo-das-avaliacoes|reexames-de-recurso)/;
    await page.route(daBanca, (route) => this.entregar(route, (pedido) => this.daBanca(pedido)));
  }

  recusarOProximoParecer(recusa: Resposta): void {
    this.recusaPendente = recusa;
  }

  pedidos(metodo: string, sufixo: string): PedidoRecebido[] {
    return this.recebidos.filter((p) => p.metodo === metodo && p.caminho.endsWith(sufixo));
  }

  protected async entregar(route: Route, responder: (pedido: PedidoRecebido) => Resposta) {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CABECALHOS });
      return;
    }
    const { status = 200, corpo, cabecalhos } = responder(this.registrar(route));
    await route.fulfill({
      status,
      contentType: tipoDeConteudo(status),
      headers: { ...CABECALHOS, ...cabecalhos },
      body: JSON.stringify(corpo),
    });
  }

  private registrar(route: Route): PedidoRecebido {
    const requisicao = route.request();
    const url = new URL(requisicao.url());
    const pedido = {
      metodo: requisicao.method(),
      caminho: url.pathname,
      busca: url.search,
      corpo: requisicao.postData() ? requisicao.postDataJSON() : null,
      cabecalhos: requisicao.headers(),
    };
    this.recebidos.push(pedido);
    return pedido;
  }

  protected banca(): typeof BANCA {
    return { ...BANCA, podeConduzir: this.opcoes.podeConduzir === true };
  }

  private capacidades() {
    return {
      gerarEnvioAoInep: false,
      importarRetornoDoInep: false,
      consultarRetornoDoInep: false,
      consultarEnviosDoInep: false,
      resolverConflitoDoInep: false,
      decidirHomologacao: false,
      bancasDeHomologacao: [],
      bancasDeAvaliacao: this.opcoes.semDesignacao ? [] : [this.banca()],
    };
  }

  private daBanca(pedido: PedidoRecebido): Resposta {
    const depoisDaBanca = pedido.caminho.split(/\/bancas\/[^/]+\//)[1];
    const [recurso, id, acao] = depoisDaBanca.split('/');
    if (recurso === 'resumo-das-avaliacoes') return { corpo: this.resumo() };
    if (recurso === 'reexames-de-recurso') return { corpo: [] };
    if (!id) return this.lista();
    const cadastro = this.cadastros.find((item) => item.id === id);
    if (!cadastro) return problema(404, 'uniplus.selecao.avaliacao.nao_encontrada', 'Não achado');
    if (!acao) return this.leitura(cadastro);
    if (acao === 'arquivos') return this.acesso(pedido);
    return this.ato(acao, cadastro, pedido);
  }

  private ato(acao: string, cadastro: CadastroSimulado, pedido: PedidoRecebido): Resposta {
    const atos: Record<string, () => Resposta> = {
      assuncao: () => this.assumir(cadastro),
      pareceres: () => this.registrarParecer(cadastro, pedido.corpo as CorpoDoParecer),
      devolucoes: () => this.devolver(cadastro, pedido.corpo as PedidoDeDevolucaoDto),
    };
    return atos[acao]();
  }

  private analiseComecaEm(): string {
    // Sem escolha, a tela só diz isso com a análise já começada; antes, o motivo é a data.
    const jaComecada = this.opcoes.semEscolha ? '2026-01-05' : '2027-02-01';
    return this.opcoes.analiseComecaEm ?? jaComecada;
  }

  private resumo() {
    const comecaEm = this.opcoes.analiseComecaEm;
    const regras = {
      limite: this.opcoes.limite ?? 5,
      analiseComecaEm: this.analiseComecaEm(),
      permiteAssumir: comecaEm === undefined && this.opcoes.semEscolha !== true,
    };
    const minhas = this.cadastros.filter((c) => c.meu && c.situacao === 'EM_ANALISE').length;
    return resumoDaBanca(regras, minhas, this.opcoes.podeConduzir === true);
  }

  protected lista(): Resposta {
    const corpo = this.cadastros.map(naLista);
    return { corpo, cabecalhos: { 'X-Total-Count': String(corpo.length) } };
  }

  /** Como a API: antes de a análise começar, o cadastro não abre para ninguém. */
  private envioEmAndamento(): Resposta {
    const dia = this.analiseComecaEm().split('-').reverse().join('/');
    const texto = `A análise deste cadastro pode começar em ${dia}, depois do fim do período de envio dos documentos e formulários.`;
    return problema(409, 'uniplus.selecao.avaliacao.envio_em_andamento', texto);
  }

  protected leitura(cadastro: CadastroSimulado): Resposta {
    if (this.analiseComecaEm() > this.hoje) return this.envioEmAndamento();
    if (cadastro.meu && this.leiturasComFalhaDepoisDeAssumir > 0) {
      this.leiturasComFalhaDepoisDeAssumir -= 1;
      return problema(500, 'uniplus.falha.simulada', 'Falha ao ler o cadastro.');
    }
    const corpo = aberto(cadastro, this.opcoes);
    return { corpo, cabecalhos: { ETag: `"${cadastro.versao}"` } };
  }

  private acesso(pedido: PedidoRecebido): Resposta {
    if (this.acessosComFalha > 0) {
      this.acessosComFalha -= 1;
      const codigo = 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar';
      return problema(503, codigo, 'Falha ao registrar o acesso.');
    }
    const forma = new URLSearchParams(pedido.busca).get('forma');
    const url = `https://arquivos.exemplo.invalid/documento?forma=${forma}`;
    return { corpo: { url, expiraEm: '2027-02-03T14:35:00Z' } };
  }

  private assumir(cadastro: CadastroSimulado): Resposta {
    cadastro.situacao = 'EM_ANALISE';
    if (this.assumidoPorOutraPessoa) {
      const texto = 'Este cadastro já está com uma pessoa avaliadora. Atualize a lista.';
      return problema(409, 'uniplus.selecao.avaliacao.ja_atribuida', texto);
    }
    cadastro.meu = true;
    const corpo = { avaliacaoId: cadastro.id, atribuicaoId: 'a', atribuidaEm: '2027-02-03' };
    return { status: 201, corpo };
  }

  private registrarParecer(cadastro: CadastroSimulado, corpo: CorpoDoParecer): Resposta {
    const recusa = this.recusaPendente;
    if (recusa) {
      this.recusaPendente = null;
      // A versão mudou por fora: a releitura traz outro `ETag`.
      if (recusa.status === 412) cadastro.versao += 1;
      return recusa;
    }
    cadastro.parecer = corpo;
    cadastro.situacao = 'CONCLUIDA';
    cadastro.versao += 1;
    const feito = { avaliacaoId: cadastro.id, parecerId: 'parecer-1', numero: 1 };
    const registradoEm = '2027-02-03T14:20:00Z';
    return { status: 201, corpo: { ...feito, registradoEm, situacao: 'CONCLUIDA' } };
  }

  private devolver(cadastro: CadastroSimulado, { justificativa }: PedidoDeDevolucaoDto): Resposta {
    cadastro.devolvidoCom = justificativa;
    cadastro.situacao = 'EM_ANALISE';
    cadastro.parecer = null;
    cadastro.versao += 1;
    const corpo = { avaliacaoId: cadastro.id, devolucaoId: 'd-1', situacao: 'EM_ANALISE' };
    return { status: 201, corpo: { ...corpo, devolvidaEm: '2027-02-04T14:20:00Z' } };
  }
}
