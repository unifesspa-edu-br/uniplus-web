import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  BANCA,
  CHAMADA_1,
  cadastroDaBanca,
  type CadastroSimuladoNaLista,
  type RegrasSimuladas,
} from '../fixtures/lista-da-banca';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key, if-match',
  'access-control-expose-headers': 'ETag, Link, X-Total-Count',
};

const RECURSOS_DA_BANCA =
  /\/bancas\/[^/]+\/(avaliacoes|resumo-das-avaliacoes|designacoes-em-exercicio|atribuicoes|reexames-de-recurso)/;

export interface PedidoRecebido {
  readonly metodo: string;
  readonly caminho: string;
  readonly consulta: URLSearchParams;
  readonly corpo: unknown;
  readonly cabecalhos: Record<string, string>;
}

export interface Resposta {
  readonly corpo?: unknown;
  readonly status?: number;
  readonly cabecalhos?: Record<string, string>;
  /** A conexão cai antes de qualquer resposta. */
  readonly semResposta?: boolean;
}

export interface CausaDaRecusa {
  readonly code: string;
  readonly message: string;
  readonly field?: string;
}

export function problema(
  status: number,
  code: string,
  detail: string,
  errors?: readonly CausaDaRecusa[],
): Resposta {
  const corpo = { type: 'about:blank', title: detail, detail, status, code };
  const traceId = '00000000000000000000000000000001';
  return { status, corpo: { ...corpo, traceId, ...(errors ? { errors } : {}) } };
}

/** O recurso de que a API diz ser o conteúdo de cada resposta, pelo fim do endereço. */
const RECURSOS: readonly (readonly [RegExp, string])[] = [
  [/capacidades-na-banca$/, 'capacidades-na-banca'],
  [/resumo-das-avaliacoes$/, 'resumo-dos-cadastros-da-banca'],
  [/reexames-de-recurso$/, 'reexame-de-recurso-da-banca'],
  [/designacoes-em-exercicio$/, 'designacao-em-exercicio-na-banca'],
  [/atribuicoes$/, 'cadastros-atribuidos'],
  [/assuncao$/, 'cadastro-assumido'],
  [/acesso$/, 'acesso-arquivo-da-avaliacao'],
  [/avaliacoes\/busca$/, 'busca-nos-cadastros-da-banca'],
  [/avaliacoes$/, 'cadastro-da-banca'],
  [/avaliacoes\/[^/]+$/, 'cadastro-da-banca-aberto'],
  [/votacao$/, 'votacao-da-avaliacao'],
  [/votos$/, 'voto-da-avaliacao'],
  [/encerramentos$/, 'encerramento-da-votacao'],
  [/pareceres-da-votacao$/, 'parecer-da-votacao'],
];

function tipoDeConteudo(caminho: string, status: number): string {
  if (status >= 400) return 'application/problem+json';
  const recurso = RECURSOS.find(([padrao]) => padrao.test(caminho))?.[1];
  return recurso ? `application/vnd.uniplus.${recurso}.v1+json` : 'application/json';
}

function registrado(route: Route): PedidoRecebido {
  const requisicao = route.request();
  const url = new URL(requisicao.url());
  return {
    metodo: requisicao.method(),
    caminho: url.pathname,
    consulta: url.searchParams,
    corpo: requisicao.postData() ? requisicao.postDataJSON() : null,
    cabecalhos: requisicao.headers(),
  };
}

async function cumprir(route: Route, pedido: PedidoRecebido, resposta: Resposta) {
  const { status = 200, corpo, cabecalhos } = resposta;
  await route.fulfill({
    status,
    contentType: tipoDeConteudo(pedido.caminho, status),
    headers: { ...CABECALHOS, ...cabecalhos },
    body: JSON.stringify(corpo),
  });
}

/** Responde a um pedido da tela à API simulada e o guarda em `recebidos`. */
export async function atenderPedido(
  route: Route,
  recebidos: PedidoRecebido[],
  responder: (pedido: PedidoRecebido) => Resposta,
): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CABECALHOS });
    return;
  }
  const pedido = registrado(route);
  recebidos.push(pedido);
  const resposta = responder(pedido);
  if (resposta.semResposta) await route.abort('connectionreset');
  else await cumprir(route, pedido, resposta);
}

function atendeAoFiltro(cadastro: CadastroSimuladoNaLista, consulta: URLSearchParams): boolean {
  const campos: readonly (readonly [string, string])[] = [
    ['situacao', cadastro.situacao],
    ['modalidade', cadastro.modalidade.codigo],
    ['chamadaId', cadastro.chamada.id],
  ];
  const soMeus = consulta.get('atribuidaAMim') === 'true';
  if (soMeus && !cadastro.atribuidaAMim) return false;
  return campos.every(([nome, valor]) => (consulta.get(nome) ?? valor) === valor);
}

export interface OpcoesDaBanca {
  readonly cadastros?: readonly CadastroSimuladoNaLista[];
  readonly chamadas?: readonly RegrasSimuladas[];
  readonly podeConduzir?: boolean;
  readonly semDesignacao?: boolean;
  /** A banca em que a pessoa está designada; sem ela, a de análise. */
  readonly banca?: typeof BANCA;
  /** Quantos cadastros cabem em cada página; sem ele, todos numa só. */
  readonly porPagina?: number;
}

/** O corpo da busca com os filtros na mesma forma dos da lista. */
function filtrosDaBusca(corpo: object): URLSearchParams {
  const informados = Object.entries(corpo).filter(([, valor]) => Boolean(valor));
  return new URLSearchParams(informados.map(([nome, valor]) => [nome, String(valor)]));
}

/** A API da banca de análise, com o estado que os pedidos da tela vão mudando. */
export class ServidorDaListaDaBanca {
  readonly recebidos: PedidoRecebido[] = [];
  cadastros: CadastroSimuladoNaLista[];
  listaIndisponivel = false;
  resumoIndisponivel = false;
  /** Enquanto verdadeiro, os envios não têm resposta. */
  envioSemResposta = false;
  /** A recusa que o próximo envio recebe. */
  recusaDoEnvio: Resposta | null = null;
  /** Faz a busca dizer que há mais pessoas do que as devolvidas. */
  buscaTemMais = false;

  constructor(protected readonly opcoes: OpcoesDaBanca = {}) {
    this.cadastros = [...(opcoes.cadastros ?? [cadastroDaBanca(1)])];
  }

  async instalar(page: Page): Promise<void> {
    await page.route(/\/api\//, (route) =>
      atenderPedido(route, this.recebidos, () =>
        problema(404, 'uniplus.nao_simulado', 'Rota não simulada'),
      ),
    );
    await mockPermissoesEfetivas(page, []);
    await page.route(/\/capacidades-na-banca(\?.*)?$/, (route) =>
      atenderPedido(route, this.recebidos, () => ({ corpo: this.capacidades() })),
    );
    await page.route(RECURSOS_DA_BANCA, (route) =>
      atenderPedido(route, this.recebidos, (pedido) => this.daBanca(pedido)),
    );
  }

  pedidos(metodo: string, sufixo: string): PedidoRecebido[] {
    return this.recebidos.filter((p) => p.metodo === metodo && p.caminho.endsWith(sufixo));
  }

  protected daBanca(pedido: PedidoRecebido): Resposta {
    const [recurso, id, acao] = pedido.caminho.split(/\/bancas\/[^/]+\//)[1].split('/');
    if (recurso === 'resumo-das-avaliacoes') return this.resumo();
    if (recurso === 'reexames-de-recurso') return { corpo: [] };
    if (recurso === 'avaliacoes' && !id) return this.lista(pedido.consulta);
    if (id === 'busca') return this.busca(pedido.corpo as { readonly termo: string });
    if (acao === 'assuncao') return this.envio(() => this.assumir(id));
    return problema(404, 'uniplus.nao_simulado', 'Rota não simulada');
  }

  protected envio(aceitar: () => Resposta): Resposta {
    if (this.envioSemResposta) return { semResposta: true };
    const recusa = this.recusaDoEnvio;
    this.recusaDoEnvio = null;
    return recusa ?? aceitar();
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
      bancasDeAvaliacao: this.opcoes.semDesignacao ? [] : [this.opcoes.banca ?? BANCA],
    };
  }

  private resumo(): Resposta {
    if (this.resumoIndisponivel) {
      return problema(500, 'uniplus.teste.indisponivel', 'As regras não puderam ser lidas.');
    }
    const modalidades = this.cadastros.map((cadastro) => cadastro.modalidade);
    const corpo = {
      minhasEmAnalise: this.cadastros.filter((c) => c.atribuidaAMim).length,
      podeConduzir: this.opcoes.podeConduzir ?? false,
      modalidades: [...new Map(modalidades.map((m) => [m.codigo, m])).values()],
      chamadas: this.opcoes.chamadas ?? [CHAMADA_1],
    };
    return { corpo };
  }

  private lista(consulta: URLSearchParams): Resposta {
    if (this.listaIndisponivel) {
      return problema(500, 'uniplus.teste.indisponivel', 'Os cadastros não puderam ser lidos.');
    }
    const filtrados = this.cadastros.filter((cadastro) => atendeAoFiltro(cadastro, consulta));
    return this.pagina(filtrados, Number(consulta.get('cursor') ?? 0));
  }

  private pagina(todos: CadastroSimuladoNaLista[], inicio: number): Resposta {
    const tamanho = this.opcoes.porPagina ?? todos.length;
    const cabecalhos: Record<string, string> = { 'X-Total-Count': String(todos.length) };
    if (inicio + tamanho < todos.length) {
      cabecalhos['Link'] = `<https://api.exemplo.invalid?cursor=${inicio + tamanho}>; rel="next"`;
    }
    return { corpo: todos.slice(inicio, inicio + tamanho), cabecalhos };
  }

  private busca(corpo: { readonly termo: string }): Resposta {
    const termo = corpo.termo.toLocaleLowerCase('pt-BR');
    const consulta = filtrosDaBusca(corpo);
    const itens = this.cadastros.filter(
      (cadastro) =>
        atendeAoFiltro(cadastro, consulta) &&
        `${cadastro.numeroInscricao} ${cadastro.nome}`.toLocaleLowerCase('pt-BR').includes(termo),
    );
    return { corpo: { itens, haMais: this.buscaTemMais } };
  }

  private assumir(id: string): Resposta {
    this.alterar(id, { situacao: 'EM_ANALISE', atribuidaAMim: true });
    const corpo = { avaliacaoId: id, atribuicaoId: 'a', atribuidaEm: '2027-01-12T15:00:00Z' };
    return { status: 201, corpo };
  }

  alterar(id: string, mudanca: Partial<CadastroSimuladoNaLista>): void {
    this.cadastros = this.cadastros.map((cadastro) =>
      cadastro.avaliacaoId === id ? { ...cadastro, ...mudanca } : cadastro,
    );
  }
}
