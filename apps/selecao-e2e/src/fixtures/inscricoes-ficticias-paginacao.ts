import { type Page, type Route } from '@playwright/test';

function inscricoesFicticias(id: string) {
  return Array.from({ length: 12 }, (_, indice) => ({
    id: `00000000-0000-7000-8000-${String(indice + 1).padStart(12, '0')}`,
    processo: { id, nome: 'Processo fictício' },
    numeroInscricao: `2027-${String(indice + 1).padStart(6, '0')}`,
    situacao: { codigo: 'ENVIADA', rotulo: 'Enviada' },
    ofertas: [{ id: '00000000-0000-7000-8000-000000000001', nome: 'Curso fictício', ordem: 1 }],
    nome: { valor: 'Pessoa fictícia' },
    cpf: { valor: '***.000.000-**', podeRevelar: false },
    enviadaEm: '2026-12-10T15:00:00Z',
  }));
}

function linksDaPagina(url: URL, inicio: number, limite: number): string {
  const link = (posicao: number, rel: string) =>
    `<${url.origin}${url.pathname}?cursor=${posicao}:${limite}>; rel="${rel}"`;
  return [
    inicio > 0 ? link(Math.max(0, inicio - limite), 'prev') : '',
    inicio + limite < 12 ? link(inicio + limite, 'next') : '',
  ]
    .filter(Boolean)
    .join(', ');
}

function respostaDaPagina(url: URL, id: string) {
  const [inicio, limite] = (
    url.searchParams.get('cursor') ?? `0:${url.searchParams.get('limit') ?? '50'}`
  )
    .split(':')
    .map(Number);
  return {
    json: inscricoesFicticias(id).slice(inicio, inicio + limite),
    headers: { Link: linksDaPagina(url, inicio, limite), 'X-Page-Size': String(limite) },
  };
}

export function cabecalhosCors(route: Route, origem: string): Record<string, string> {
  const headers = route.request().headers();
  return {
    'Access-Control-Allow-Origin': origem,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Expose-Headers': 'ETag, Link, X-Page-Size, X-Total-Count',
    'Access-Control-Allow-Methods': headers['access-control-request-method'] ?? 'GET',
    'Access-Control-Allow-Headers': headers['access-control-request-headers'] ?? '',
    Vary: 'Origin',
  };
}

async function responderLista(route: Route, id: string, origem: string): Promise<void> {
  const request = route.request();
  const url = new URL(request.url());
  if (
    url.pathname !== `/api/selecao/processos-seletivos/${id}/inscricoes` ||
    !['GET', 'OPTIONS'].includes(request.method())
  )
    return route.fallback();
  const headers = cabecalhosCors(route, origem);
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  const resposta = respostaDaPagina(url, id);
  await route.fulfill({ ...resposta, headers: { ...resposta.headers, ...headers } });
}

export async function instalarInscricoesFicticias(page: Page, id: string): Promise<void> {
  const origem = new URL(page.url()).origin;
  await page.route(`**/api/selecao/processos-seletivos/${id}/inscricoes**`, (route) =>
    responderLista(route, id, origem),
  );
  await page.reload();
}
