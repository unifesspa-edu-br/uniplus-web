import type { BrowserContext, Page } from '@playwright/test';

const cabecalhos = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'accept, authorization',
};

const processo = {
  identificador: 'fora-da-pagina',
  nome: 'Processo fora da página',
  numeroEdital: null,
  situacao: 'encerradas',
  documentoEditalUrl: null,
  dataDoAto: null,
  aviso: null,
  linhaDoTempo: [
    {
      id: 'ato',
      data: '2026-01-01',
      titulo: 'Edital',
      numero: null,
      ano: 2026,
      tipo: { codigo: 'EDITAL', nome: 'Edital' },
      descricao: null,
      documentoUrl: null,
      documentos: [],
      corrigidaPor: {
        atoId: 'retificacao',
        titulo: 'Retificação',
        natureza: 'retificacao',
        documentoUrl: 'https://acervo.example/retificacao.pdf',
      },
    },
  ],
};

const outroProcesso = {
  processoSeletivoId: 'outro',
  identificadorLegivel: 'outro',
  numero: '001/2026',
  nome: 'Outro processo',
  tipoProcesso: { codigo: 'OUTRO', nome: 'Processo' },
  modalidadesOfertadas: [],
  inscricoesDe: '2026-01-01T00:00:00Z',
  inscricoesAte: '2026-02-01T00:00:00Z',
  totalDeVagas: 10,
  situacao: { codigo: 'ENCERRADAS', rotulo: 'Encerrado' },
};

export async function simularListaDeProcessos(page: Page): Promise<void> {
  await simularPublicacoesDoOutroProcesso(page);
  await page.route(/\/api\/selecao\/certames(\?.*)?$/, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: cabecalhos })
      : route.fulfill({
          status: 200,
          headers: {
            ...cabecalhos,
            Link: '</api/selecao/certames?cursor=p2&direction=next>; rel="next"',
          },
          json: [outroProcesso],
        }),
  );
}

async function simularPublicacoesDoOutroProcesso(page: Page): Promise<void> {
  await page.route(/\/api\/portal\/certames\/outro(\?.*)?$/, (route) =>
    route.fulfill({
      status: route.request().method() === 'OPTIONS' ? 204 : 404,
      headers: cabecalhos,
    }),
  );
}

export async function simularProcessoCompartilhado(page: Page, disponivel: boolean): Promise<void> {
  await page.route(/\/api\/portal\/certames\/fora-da-pagina$/, (route) => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: cabecalhos });
    return disponivel
      ? route.fulfill({ status: 200, headers: cabecalhos, json: processo })
      : route.fulfill({
          status: 404,
          headers: cabecalhos,
          contentType: 'application/problem+json',
          json: { status: 404, title: 'Não encontrado' },
        });
  });
}

export async function simularFalhaComTentativa(page: Page): Promise<void> {
  let tentativas = 0;
  await page.route(/\/api\/portal\/certames\/fora-da-pagina$/, (route) => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: cabecalhos });
    tentativas++;
    return tentativas === 1
      ? route.fulfill({ status: 503, headers: cabecalhos })
      : route.fulfill({ status: 200, headers: cabecalhos, json: processo });
  });
}

/** Só o Chromium tem a permissão de escrever na área de transferência; os outros recusam o pedido. */
export async function permitirCopia(context: BrowserContext, navegador: string): Promise<void> {
  if (navegador === 'chromium') await context.grantPermissions(['clipboard-write']);
}
