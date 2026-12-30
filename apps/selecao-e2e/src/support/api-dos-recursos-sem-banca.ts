import type { Page } from '@playwright/test';
import { mockPermissoesEfetivas, type JsonDaApi } from '@uniplus/shared-e2e';
import type {
  QuemEscolheABancaDoRecursoCodigo,
  TipoMotivoDeDecisaoCodigo,
  RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  atenderPedido,
  problema,
  type PedidoRecebido,
  type Resposta,
} from './api-da-lista-da-banca';

export const PROCESSO = '0190a000-0000-7000-8000-000000000001';
export const FASE = '0190a000-0000-7000-8000-000000000002';
export const OUTRA_FASE = '0190a000-0000-7000-8000-000000000006';
export const BANCA = '0190a000-0000-7000-8000-000000000007';
export const URL_DOS_RECURSOS = `/acompanhamento/processos/${PROCESSO}/recursos-sem-banca`;

export const RECURSO: JsonDaApi<RecursoSemBancaDto> = {
  processoId: PROCESSO,
  julgamentoId: '0190a000-0000-7000-8000-000000000003',
  numeroInscricao: '2027000001',
  nome: 'Pessoa Candidata 1',
  recebidoEm: '2027-01-01T12:00:00Z',
  chamada: { id: '0190a000-0000-7000-8000-000000000004', numero: 1 },
  contestado: {
    etapa: { id: '0190a000-0000-7000-8000-000000000005', nome: 'Heteroidentificação' },
    tipoDeDecisao: {
      codigo: 'HETEROIDENTIFICACAO' satisfies `${TipoMotivoDeDecisaoCodigo}`,
      rotulo: 'Resultado',
    },
  },
  quemEscolheABanca: {
    codigo: 'SISTEMA' satisfies `${QuemEscolheABancaDoRecursoCodigo}`,
    rotulo: 'Sistema',
  },
  acoes: ['ENCAMINHAR'],
  bancas: [],
};

const ANALISE_COM_INTEGRANTES = {
  analises: [
    {
      bancas: [
        {
          bancaId: BANCA,
          integrantes: [{ nome: 'Pessoa Integrante', funcao: { codigo: 'INTEGRANTE' } }],
        },
      ],
    },
  ],
};

export class ServidorDosRecursosSemBanca {
  readonly recebidos: PedidoRecebido[] = [];
  readonly recursosPorFase: Record<string, readonly JsonDaApi<RecursoSemBancaDto>[]> = {
    [FASE]: [RECURSO],
  };
  readonly recusasPorFase: Record<string, Resposta> = {};
  recusaDoEnvio: Resposta | null = null;
  porPagina = 100;

  constructor(
    private readonly permissoes = ['selecao:bancas:indicar', 'selecao:bancas:consultar'],
  ) {}

  async instalar(page: Page): Promise<void> {
    await page.route(/\/api\//, (route) =>
      atenderPedido(route, this.recebidos, (pedido) => this.responder(pedido)),
    );
    await mockPermissoesEfetivas(page, this.permissoes);
  }

  pedidos(metodo: string): PedidoRecebido[] {
    return this.recebidos.filter(
      (p) =>
        p.metodo === metodo && /\/recursos-sem-banca|\/julgamentos-de-recurso\//.test(p.caminho),
    );
  }

  private responder(pedido: PedidoRecebido): Resposta {
    if (pedido.caminho.endsWith('/analises-com-bancas')) return this.analises(pedido);
    if (pedido.caminho.endsWith('/recursos-sem-banca')) return this.lista(pedido);
    if (
      /\/julgamentos-de-recurso\/[^/]+\/(encaminhamentos|indicacoes-de-banca)$/.test(pedido.caminho)
    ) {
      return this.encaminhar(pedido);
    }
    return problema(404, 'uniplus.nao_simulado', 'Rota não simulada');
  }

  private analises(pedido: PedidoRecebido): Resposta {
    if (pedido.caminho.includes('/fases/')) {
      return { corpo: ANALISE_COM_INTEGRANTES };
    }
    const analises = Object.keys(this.recursosPorFase).map(analiseDaFase);
    return { corpo: { analises } };
  }

  private lista(pedido: PedidoRecebido): Resposta {
    const fase = pedido.caminho.split('/fases/')[1].split('/')[0];
    if (this.recusasPorFase[fase]) return this.recusasPorFase[fase];
    const recursos = this.recursosPorFase[fase] ?? [];
    const inicio = Number(pedido.consulta.get('cursor') ?? 0);
    const cabecalhos: Record<string, string> = { 'X-Total-Count': String(recursos.length) };
    if (inicio + this.porPagina < recursos.length) {
      cabecalhos['Link'] =
        `<https://api.exemplo.invalid${pedido.caminho}?cursor=${inicio + this.porPagina}>; rel="next"`;
    }
    return { corpo: recursos.slice(inicio, inicio + this.porPagina), cabecalhos };
  }

  private encaminhar(pedido: PedidoRecebido): Resposta {
    const recusa = this.recusaDoEnvio;
    this.recusaDoEnvio = null;
    if (recusa) return recusa;
    const julgamento = pedido.caminho.split('/julgamentos-de-recurso/')[1].split('/')[0];
    for (const fase of Object.keys(this.recursosPorFase)) {
      this.recursosPorFase[fase] = this.recursosPorFase[fase].filter(
        (r) => r.julgamentoId !== julgamento,
      );
    }
    return { status: 204 };
  }
}

const analiseDaFase = (id: string, indice: number) => ({
  fase: {
    id,
    codigo: `FASE_${indice}`,
    nome: indice === 0 ? 'Primeira' : 'Segunda',
    organizadaEmChamadas: true,
  },
  etapa: null,
  unidade: { sigla: 'UNI', nome: 'Unidade de teste' },
  bancaDeclaradaId: BANCA,
  rotulo: 'Banca',
  categorias: [],
  modalidades: [],
  bancas: [],
});

export async function abrirRecursos(
  page: Page,
  servidor = new ServidorDosRecursosSemBanca(),
): Promise<ServidorDosRecursosSemBanca> {
  await servidor.instalar(page);
  await page.goto(URL_DOS_RECURSOS);
  return servidor;
}
