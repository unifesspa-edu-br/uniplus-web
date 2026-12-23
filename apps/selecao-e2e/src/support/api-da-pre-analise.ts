import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  ConclusaoDaPreAnaliseDto,
  ItemDeConferenciaDto,
  PedidoDeGravacaoDasMarcacoesDto,
  PedidoDeReenvioDto,
} from '@uniplus/shared-data/selecao';
import {
  BANCA,
  ITENS_DA_LISTA,
  MENSAGEM_DO_PRAZO,
  PRAZO_ENCERRADO,
  aberto,
  cadastroSimulado,
  naLista,
  type CadastroSimulado,
} from '../fixtures/pre-analise-da-banca';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key, if-match',
  'access-control-expose-headers': 'ETag, Link, X-Total-Count',
};

export interface PedidoRecebido {
  readonly metodo: string;
  readonly caminho: string;
  readonly busca: string;
  readonly corpo: unknown;
  readonly cabecalhos: Record<string, string>;
}

export interface OpcoesDaPreAnalise {
  readonly cadastros?: CadastroSimulado[];
  readonly limite?: number | null;
  readonly itens?: readonly ItemDeConferenciaDto[];
  readonly semDesignacao?: boolean;
}

/** O tipo de conteúdo com que a API responde cada gravação sobre o cadastro. */
const TIPO_DA_RESPOSTA: Readonly<Record<string, string>> = {
  marcacoes: 'marcacoes-da-conferencia',
  'pedidos-de-reenvio': 'pedido-de-reenvio-registrado',
  conclusoes: 'conclusao-da-pre-analise',
  reaberturas: 'reabertura-da-pre-analise',
};

function tipoDeConteudo(caminho: string, status: number): string {
  if (status >= 400) return 'application/problem+json';
  const recurso = TIPO_DA_RESPOSTA[caminho.split('/').at(-1) ?? ''];
  return recurso ? `application/vnd.uniplus.${recurso}.v1+json` : 'application/json';
}

interface Resposta {
  readonly corpo: unknown;
  readonly status?: number;
  readonly cabecalhos?: Record<string, string>;
}

function problema(status: number, codigo: string, mensagem: string): Resposta {
  const corpo = { type: 'about:blank', title: mensagem, detail: mensagem, status, code: codigo };
  return { status, corpo: { ...corpo, traceId: '00000000000000000000000000000001' } };
}

/** A API da banca de pré-análise, com o estado que os pedidos da tela vão mudando. */
export class ServidorDaPreAnalise {
  readonly recebidos: PedidoRecebido[] = [];
  readonly cadastros: CadastroSimulado[];
  prazoEncerrado = false;
  /** Quantas gravações de marcação ainda serão recusadas. */
  gravacoesComFalha = 0;
  /** Outra pessoa assumiu o cadastro antes: a próxima assunção é recusada. */
  assumidoPorOutraPessoa = false;

  constructor(private readonly opcoes: OpcoesDaPreAnalise = {}) {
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
    await page.route(/\/bancas\/[^/]+\/(avaliacoes|resumo-das-avaliacoes)/, (route) =>
      this.entregar(route, (pedido) => this.daBanca(pedido)),
    );
  }

  pedidos(metodo: string, sufixo: string): PedidoRecebido[] {
    return this.recebidos.filter((p) => p.metodo === metodo && p.caminho.endsWith(sufixo));
  }

  private async entregar(route: Route, responder: (pedido: PedidoRecebido) => Resposta) {
    const requisicao = route.request();
    if (requisicao.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CABECALHOS });
      return;
    }
    const pedido = this.registrar(route);
    const { status = 200, corpo, cabecalhos } = responder(pedido);
    await route.fulfill({
      status,
      contentType: tipoDeConteudo(pedido.caminho, status),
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

  private capacidades() {
    return {
      gerarEnvioAoInep: false,
      importarRetornoDoInep: false,
      consultarRetornoDoInep: false,
      consultarEnviosDoInep: false,
      resolverConflitoDoInep: false,
      decidirHomologacao: false,
      bancasDeHomologacao: [],
      bancasDeAvaliacao: this.opcoes.semDesignacao ? [] : [BANCA],
    };
  }

  private daBanca(pedido: PedidoRecebido): Resposta {
    const depoisDaBanca = pedido.caminho.split(/\/bancas\/[^/]+\//)[1];
    const [recurso, id, acao] = depoisDaBanca.split('/');
    if (recurso === 'resumo-das-avaliacoes') return { corpo: this.resumo() };
    if (!id) return this.lista();
    const cadastro = this.cadastros.find((item) => item.id === id);
    if (!cadastro) return problema(404, 'uniplus.selecao.avaliacao.nao_encontrada', 'Não achado');
    if (!acao) return this.leitura(cadastro);
    if (acao === 'arquivos') return { corpo: this.acesso(pedido) };
    return this.ato(acao, cadastro, pedido);
  }

  private ato(acao: string, cadastro: CadastroSimulado, pedido: PedidoRecebido): Resposta {
    const atos: Record<string, () => Resposta> = {
      assuncao: () => this.assumir(cadastro),
      marcacoes: () => this.gravar(cadastro, pedido.corpo as PedidoDeGravacaoDasMarcacoesDto),
      'pedidos-de-reenvio': () => this.pedirReenvio(cadastro, pedido.corpo as PedidoDeReenvioDto),
      conclusoes: () => this.concluir(cadastro, pedido.corpo as ConclusaoDaPreAnaliseDto),
      reaberturas: () => this.reabrir(cadastro),
    };
    return atos[acao]();
  }

  private minhasEmAnalise(): number {
    return this.cadastros.filter((c) => c.meu && c.situacao === 'EM_ANALISE').length;
  }

  private resumo() {
    const limite = this.opcoes.limite === undefined ? 5 : this.opcoes.limite;
    const chamada = { id: 'c1', numero: 1 };
    return {
      minhasEmAnalise: this.minhasEmAnalise(),
      minhasComReenvioParaRever: this.cadastros.filter((c) => c.meu && c.reenvioParaRever).length,
      podeConduzir: false,
      modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }],
      chamadas: [{ ...chamada, permiteAssumir: true, limite }],
    };
  }

  private lista(): Resposta {
    const corpo = this.cadastros.map(naLista);
    return { corpo, cabecalhos: { 'X-Total-Count': String(corpo.length) } };
  }

  private leitura(cadastro: CadastroSimulado): Resposta {
    const itens = this.opcoes.itens ?? ITENS_DA_LISTA;
    const corpo = aberto(cadastro, { prazoEncerrado: this.prazoEncerrado, itens });
    return { corpo, cabecalhos: { ETag: `"${cadastro.versaoDoCadastro}"` } };
  }

  private acesso(pedido: PedidoRecebido) {
    const forma = new URLSearchParams(pedido.busca).get('forma');
    return {
      url: `https://arquivos.exemplo.invalid/documento?forma=${forma}`,
      expiraEm: '2027-02-02T14:00:00Z',
    };
  }

  private assumir(cadastro: CadastroSimulado): Resposta {
    cadastro.situacao = 'EM_ANALISE';
    if (this.assumidoPorOutraPessoa) {
      const texto = 'Este cadastro já está com uma pessoa avaliadora. Atualize a lista.';
      return problema(409, 'uniplus.selecao.avaliacao.ja_atribuida', texto);
    }
    cadastro.meu = true;
    const corpo = { avaliacaoId: cadastro.id, atribuicaoId: 'a', atribuidaEm: '2027-02-01' };
    return { status: 201, corpo };
  }

  private gravar(cadastro: CadastroSimulado, corpo: PedidoDeGravacaoDasMarcacoesDto): Resposta {
    if (this.gravacoesComFalha > 0) {
      this.gravacoesComFalha -= 1;
      return problema(503, 'uniplus.teste.indisponivel', 'O serviço não respondeu à gravação.');
    }
    for (const { chave, resposta } of corpo.marcacoes) {
      if (resposta) cadastro.respostas[chave] = resposta;
      else delete cadastro.respostas[chave];
    }
    cadastro.versaoDasMarcacoes += 1;
    const gravadas = { versaoDasMarcacoes: `v${cadastro.versaoDasMarcacoes}` };
    return { corpo: { ...gravadas, gravadoEm: '2027-02-01T12:00:00Z', itensSemMarcacao: [] } };
  }

  private pedirReenvio(cadastro: CadastroSimulado, corpo: PedidoDeReenvioDto): Resposta {
    if (this.prazoEncerrado) return problema(422, PRAZO_ENCERRADO, MENSAGEM_DO_PRAZO);
    for (const item of corpo.itens) {
      const { dadoCodigo, explicacao } = item;
      const exigencia = 'exigenciaId' in item ? String(item.exigenciaId) : undefined;
      const ponto = exigencia ?? dadoCodigo ?? '';
      const feito = { itemDoPedidoId: `p-${ponto}`, explicacao, pedidoEm: '2027-02-01T12:00:00Z' };
      cadastro.pedidos[ponto] = [feito, ...(cadastro.pedidos[ponto] ?? [])];
    }
    cadastro.versaoDoCadastro += 1;
    return { status: 201, corpo: { pedidoId: 'pedido', itens: [{ itemDoPedidoId: 'p' }] } };
  }

  private concluir(cadastro: CadastroSimulado, corpo: ConclusaoDaPreAnaliseDto): Resposta {
    cadastro.respostas = Object.fromEntries(corpo.marcacoes.map((m) => [m.chave, m.resposta]));
    cadastro.situacao = 'CONCLUIDA';
    cadastro.versaoDasMarcacoes = 0;
    cadastro.versaoDoCadastro += 1;
    const feita = { avaliacaoId: cadastro.id, situacao: 'CONCLUIDA' };
    return { status: 201, corpo: { ...feita, registradoEm: '2027-02-01T13:00:00Z' } };
  }

  private reabrir(cadastro: CadastroSimulado): Resposta {
    cadastro.situacao = 'EM_ANALISE';
    cadastro.reenvioParaRever = false;
    cadastro.versaoDoCadastro += 1;
    return { status: 201, corpo: { situacao: 'EM_ANALISE' } };
  }
}
