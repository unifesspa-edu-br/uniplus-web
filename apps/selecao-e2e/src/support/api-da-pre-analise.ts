import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type {
  ConclusaoDaPreAnaliseDto,
  GravacaoDoRascunhoDto,
  ItemDeConferenciaDto,
  ItemPedidoDto,
  ParecerPreliminarDoRascunhoDto,
  PedidoNoRascunhoDto,
  PedidoDeReenvioFeitoDto,
} from '@uniplus/shared-data/selecao';
import {
  BANCA,
  FORMULARIO,
  ILEGIVEL,
  ITENS_DA_LISTA,
  MENSAGEM_DO_PRAZO,
  PRAZO_ENCERRADO,
  aberto,
  cadastroSimulado,
  naLista,
  rascunhoVazio,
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
  'rascunho-da-conferencia': 'rascunho-da-conferencia',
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

function mesmoItem(a: ItemPedidoDto, b: ItemPedidoDto): boolean {
  return (
    (a.exigenciaId ?? null) === (b.exigenciaId ?? null) &&
    (a.dadoCodigo ?? null) === (b.dadoCodigo ?? null) &&
    (a.ocorrenciaId ?? null) === (b.ocorrenciaId ?? null)
  );
}

function guardarMarcacoes(
  cadastro: CadastroSimulado,
  { marcacoes = [] }: GravacaoDoRascunhoDto,
): void {
  for (const { chave, resposta } of marcacoes ?? []) {
    if (resposta) cadastro.respostas[chave] = resposta;
    else delete cadastro.respostas[chave];
  }
}

function guardarPedidos(cadastro: CadastroSimulado, corpo: GravacaoDoRascunhoDto): void {
  const { pedidos = [], pedidosRetirados = [] } = corpo;
  const mudados: readonly ItemPedidoDto[] = [...(pedidos ?? []), ...(pedidosRetirados ?? [])];
  const mantidos = cadastro.pedidosNoRascunho.filter(
    (gravado) => !mudados.some((mudado) => mesmoItem(gravado, mudado)),
  );
  cadastro.pedidosNoRascunho = [...mantidos, ...(pedidos ?? [])];
}

function pedidosVencidos(pedidos: readonly PedidoNoRascunhoDto[]): Resposta {
  const { corpo, status } = problema(422, 'uniplus.validacao', 'Há pedido que não foi gravado.');
  const errors = pedidos.map((_, posicao) => ({
    field: `pedidos[${posicao}]`,
    code: PRAZO_ENCERRADO,
    message: MENSAGEM_DO_PRAZO,
  }));
  return { status, corpo: { ...(corpo as object), errors } };
}

function entregar(cadastro: CadastroSimulado, pedido: PedidoNoRascunhoDto): void {
  const ponto = pedido.exigenciaId ?? pedido.dadoCodigo ?? '';
  const feito: JsonDaApi<PedidoDeReenvioFeitoDto> = {
    itemDoPedidoId: `p-${ponto}`,
    motivo: ILEGIVEL,
    explicacao: pedido.explicacao,
    pedidoEm: '2027-02-01T12:00:00Z',
    situacao: { codigo: 'ABERTO', rotulo: 'Ainda sem reenvio' },
  };
  cadastro.pedidos[ponto] = [feito, ...(cadastro.pedidos[ponto] ?? [])];
}

function naoEntregue({ exigenciaId, dadoCodigo, ocorrenciaId }: PedidoNoRascunhoDto) {
  const item = { exigenciaId, dadoCodigo, ocorrenciaId };
  return { ...item, formularioCodigo: FORMULARIO, causa: 'PRAZO_ENCERRADO' };
}

function entregarParecer(
  cadastro: CadastroSimulado,
  { texto }: ParecerPreliminarDoRascunhoDto,
): void {
  const entregue = {
    motivo: ILEGIVEL,
    texto: texto ?? undefined,
    concluidaEm: '2027-02-01T13:00:00Z',
  };
  cadastro.pareceres = [{ etapaNome: 'Pré-análise dos documentos', ...entregue }];
}

/** A API da banca de pré-análise, com o estado que os pedidos da tela vão mudando. */
export class ServidorDaPreAnalise {
  readonly recebidos: PedidoRecebido[] = [];
  readonly cadastros: CadastroSimulado[];
  prazoEncerrado = false;
  /** Quantas gravações do rascunho ainda serão recusadas. */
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
      'rascunho-da-conferencia': () => this.gravar(cadastro, pedido.corpo as GravacaoDoRascunhoDto),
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

  private gravar(cadastro: CadastroSimulado, corpo: GravacaoDoRascunhoDto): Resposta {
    if (this.gravacoesComFalha > 0) {
      this.gravacoesComFalha -= 1;
      return problema(503, 'uniplus.teste.indisponivel', 'O serviço não respondeu à gravação.');
    }
    if (corpo.pedidos && this.prazoEncerrado) return pedidosVencidos(corpo.pedidos);
    guardarMarcacoes(cadastro, corpo);
    guardarPedidos(cadastro, corpo);
    if (corpo.parecerPreliminar !== undefined) {
      const parecer = corpo.parecerPreliminar;
      cadastro.parecerNoRascunho = parecer
        ? { ...parecer, motivoId: parecer.motivoId ?? '' }
        : null;
    }
    cadastro.versaoDasMarcacoes += 1;
    const gravadas = { versaoDasMarcacoes: `v${cadastro.versaoDasMarcacoes}` };
    return { corpo: { ...gravadas, gravadoEm: '2027-02-01T12:00:00Z', itensSemMarcacao: [] } };
  }

  private concluir(cadastro: CadastroSimulado, corpo: ConclusaoDaPreAnaliseDto): Resposta {
    cadastro.respostas = Object.fromEntries(corpo.marcacoes.map((m) => [m.chave, m.resposta]));
    const entregues = this.prazoEncerrado ? [] : corpo.pedidos;
    const naoEntregues = this.prazoEncerrado ? corpo.pedidos : [];
    entregues.forEach((pedido) => entregar(cadastro, pedido));
    const parecer = corpo.parecerPreliminar;
    if (parecer) entregarParecer(cadastro, { ...parecer, motivoId: parecer.motivoId ?? '' });
    Object.assign(cadastro, rascunhoVazio(), { situacao: 'CONCLUIDA' });
    cadastro.versaoDoCadastro += 1;
    const feita = { avaliacaoId: cadastro.id, situacao: 'CONCLUIDA' };
    const pedidosNaoEntregues = naoEntregues.map(naoEntregue);
    const registradoEm = '2027-02-01T13:00:00Z';
    return { status: 201, corpo: { ...feita, registradoEm, pedidosNaoEntregues } };
  }

  private reabrir(cadastro: CadastroSimulado): Resposta {
    cadastro.situacao = 'EM_ANALISE';
    cadastro.reenvioParaRever = false;
    cadastro.versaoDoCadastro += 1;
    const reaberta = { avaliacaoId: cadastro.id, situacao: 'EM_ANALISE' };
    return { status: 201, corpo: { ...reaberta, registradoEm: '2027-02-01T14:00:00Z' } };
  }
}
