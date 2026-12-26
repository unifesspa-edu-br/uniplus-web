import { expect, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import {
  BANCA,
  RESUMO,
  SESSAO_POR_VIDEO,
  SESSAO_PRESENCIAL,
  URL_DA_AGENDA,
} from '../fixtures/sessoes-da-banca';
import { problema, type Resposta } from './api-da-lista-da-banca';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
  'access-control-expose-headers': 'Link',
};

export interface OpcoesDasSessoes {
  readonly sessoes?: readonly SessaoAgendadaDto[];
  readonly semBanca?: boolean;
  /** Quantas sessões cabem em cada página; sem ele, todas numa só. */
  readonly porPagina?: number;
}

/** A API da agenda das sessões de uma banca. */
export class ServidorDasSessoes {
  /** Os endereços pedidos da banca, na ordem. */
  readonly consultas: URL[] = [];
  sessoes: readonly SessaoAgendadaDto[];
  /** A recusa que a lista recebe enquanto estiver preenchida. */
  recusaDaLista: Resposta | null = null;
  /** Enquanto verdadeiro, todo cursor é recusado como vencido; a primeira página responde. */
  cursorVencido = false;

  constructor(private readonly opcoes: OpcoesDasSessoes = {}) {
    this.sessoes = opcoes.sessoes ?? [SESSAO_PRESENCIAL, SESSAO_POR_VIDEO];
  }

  async instalar(page: Page): Promise<void> {
    await page.route(/\/api\//, (route) =>
      entregar(route, problema(404, 'uniplus.nao_simulado', 'Rota não simulada'), ''),
    );
    await mockPermissoesEfetivas(page, []);
    await page.route(/\/api\/.*\/capacidades-na-banca(\?.*)?$/, (route) =>
      entregar(route, { corpo: this.capacidades() }, 'capacidades-na-banca'),
    );
    await page.route(/\/api\/.*\/resumo-das-sessoes(\?.*)?$/, (route) =>
      this.daBanca(route, () => ({ corpo: RESUMO }), 'resumo-das-sessoes-da-banca'),
    );
    await page.route(/\/api\/.*\/sessoes(\?.*)?$/, (route) =>
      this.daBanca(route, (url) => this.recusaDaLista ?? this.pagina(url), 'sessao-da-banca'),
    );
  }

  consultasDasSessoes(): URL[] {
    return this.consultas.filter((url) => url.pathname.endsWith('/sessoes'));
  }

  private async daBanca(route: Route, responder: (url: URL) => Resposta, recurso: string) {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'OPTIONS') this.consultas.push(url);
    await entregar(route, responder(url), recurso);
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
      bancasComSessoes: this.opcoes.semBanca ? [] : [BANCA],
    };
  }

  private pagina({ searchParams }: URL): Resposta {
    if (this.cursorVencido && searchParams.has('cursor')) {
      return problema(410, 'uniplus.cursor.expirado', 'A página venceu.');
    }
    const chamada = searchParams.get('chamadaId');
    const todas = this.sessoes.filter(
      (sessao) => (chamada ?? sessao.chamadaId) === sessao.chamadaId,
    );
    const inicio = Number(searchParams.get('cursor') ?? 0);
    const tamanho = this.opcoes.porPagina ?? todas.length;
    const seguinte = `<https://api.exemplo.invalid?cursor=${inicio + tamanho}>; rel="next"`;
    const cabecalhos: Record<string, string> =
      inicio + tamanho < todas.length ? { Link: seguinte } : {};
    return { corpo: todas.slice(inicio, inicio + tamanho), cabecalhos };
  }
}

function tipoDeConteudo(recurso: string, status: number): string {
  return status >= 400 ? 'application/problem+json' : `application/vnd.uniplus.${recurso}.v1+json`;
}

async function entregar(route: Route, resposta: Resposta, recurso: string): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CABECALHOS });
    return;
  }
  const { status = 200, corpo, cabecalhos } = resposta;
  await route.fulfill({
    status,
    contentType: tipoDeConteudo(recurso, status),
    headers: { ...CABECALHOS, ...cabecalhos },
    body: JSON.stringify(corpo),
  });
}

export async function abrirAgenda(
  page: Page,
  opcoes: OpcoesDasSessoes = {},
): Promise<ServidorDasSessoes> {
  const servidor = new ServidorDasSessoes(opcoes);
  await servidor.instalar(page);
  await page.goto(URL_DA_AGENDA);
  await expect(
    page.getByRole('heading', { level: 1, name: `Sessões — ${BANCA.nome}` }),
  ).toBeVisible();
  return servidor;
}
