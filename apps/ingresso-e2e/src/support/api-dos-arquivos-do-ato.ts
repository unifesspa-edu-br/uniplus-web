import type { Page, Route } from '@playwright/test';
import { FASE_ID, PROCESSO_ID } from './api-das-chamadas';

export const DOCUMENTO_DO_ATO = '01960000-0000-7000-0000-0000000005d1';

const ARQUIVOS = `/api/selecao/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/documentos-a-publicar`;
const ARMAZENAMENTO = 'http://localhost:9000/uniplus-teste/edital.pdf';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
  'access-control-expose-headers': 'etag',
};

const INICIADO = {
  documentoAPublicarId: DOCUMENTO_DO_ATO,
  urlUpload: ARMAZENAMENTO,
  contentTypeExigido: 'application/pdf',
  expiraEm: '2027-01-29T12:00:00Z',
};

const CONFIRMADO = {
  id: DOCUMENTO_DO_ATO,
  status: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
  mensagem: null,
};

async function atender(route: Route, status: number, corpo?: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  const headers = { ...CORS, etag: '"etag-do-arquivo"' };
  const body = corpo === undefined ? '' : JSON.stringify(corpo);
  await route.fulfill({ status, headers, contentType: 'application/json', body });
}

/** O envio do arquivo do ato: início, gravação no armazenamento e confirmação. */
export async function simularOEnvioDoAto(page: Page): Promise<void> {
  await page.route(ARMAZENAMENTO, (route) => atender(route, 200));
  await page.route(new RegExp(`${ARQUIVOS}$`), (route) => atender(route, 201, INICIADO));
  await page.route(new RegExp(`${ARQUIVOS}/${DOCUMENTO_DO_ATO}/confirmacao$`), (route) =>
    atender(route, 200, CONFIRMADO),
  );
}
