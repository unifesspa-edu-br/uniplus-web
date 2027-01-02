import type { Page, Route } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { CORS_HEADERS } from './api-da-revisao';
import { responderCom } from './responder';

const base = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const cabecalhos = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
  ETag: '"v3"',
};
const IDENTIFICADOR_DO_ENVIO = '01960000-0000-7000-0000-0000000009e1';
const URL_DO_ARMAZENAMENTO = '/armazenamento-ficticio/edital.pdf';
const rotaDoArmazenamento = /\/armazenamento-ficticio\/edital\.pdf$/;

/** O envio pré-assinado do edital: registro, PUT ao armazenamento e confirmação que sela o arquivo. */
export async function mockarEnvioDoEdital(page: Page): Promise<void> {
  await page.route(new RegExp(`${base}/documentos-a-publicar$`), async (route: Route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: cabecalhos,
      body: JSON.stringify({
        documentoAPublicarId: IDENTIFICADOR_DO_ENVIO,
        urlUpload: URL_DO_ARMAZENAMENTO,
        contentTypeExigido: 'application/pdf',
        expiraEm: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
  });
  await page.route(rotaDoArmazenamento, async (route: Route) => {
    await route.fulfill({ status: 200, headers: { ETag: '"edital-ficticio"' }, body: '' });
  });
  await page.route(
    new RegExp(`${base}/documentos-a-publicar/.+/confirmacao$`),
    async (route: Route) => {
      if (route.request().method() !== 'POST') {
        await route.fallback();
        return;
      }
      await responderCom(
        route,
        {
          id: IDENTIFICADOR_DO_ENVIO,
          status: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
          mensagem: null,
        },
        cabecalhos,
      );
    },
  );
}
