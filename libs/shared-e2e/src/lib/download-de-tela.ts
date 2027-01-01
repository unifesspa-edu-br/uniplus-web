import type { Page, Route } from '@playwright/test';

export interface DownloadCortado {
  cortes(): number;
  religar(): Promise<void>;
}

type Falha = (rota: Route) => Promise<void>;

interface EstadoDoCorte {
  readonly marcador: string;
  cortes: number;
  readonly pendentes: Set<Promise<void>>;
}

const PROGRAMAS = /\.js(\?.*)?$/;
const SEM_REDE: Falha = (rota) => rota.abort();
const ARQUIVO_ANTIGO: Falha = (rota) =>
  rota.fulfill({ status: 404, contentType: 'text/javascript', body: '' });

async function responderRota(rota: Route, estado: EstadoDoCorte, antigo: boolean): Promise<void> {
  const resposta = await rota.fetch();
  if (!(await resposta.text()).includes(estado.marcador)) {
    return rota.fulfill({ response: resposta });
  }
  estado.cortes++;
  return (antigo ? ARQUIVO_ANTIGO : SEM_REDE)(rota);
}

function acompanhar(trabalho: Promise<void>, pendentes: Set<Promise<void>>): Promise<void> {
  pendentes.add(trabalho);
  void trabalho.then(
    () => pendentes.delete(trabalho),
    () => pendentes.delete(trabalho),
  );
  return trabalho;
}

async function retirarCorte(
  page: Page,
  responder: (rota: Route) => Promise<void>,
  pendentes: Set<Promise<void>>,
): Promise<void> {
  await page.unroute(PROGRAMAS, responder);
  await Promise.all([...pendentes]);
}

/**
 * Corta o download do arquivo da tela que contém o marcador, seja qual for o nome que a
 * compilação lhe deu. Com `antigo`, responde 404 como quando a versão anterior foi publicada.
 * Retirar o corte espera os pedidos ainda em curso terminarem.
 */
export async function cortarDownloadDaTela(
  page: Page,
  marcador: string,
  antigo = false,
): Promise<DownloadCortado> {
  const estado: EstadoDoCorte = { marcador, cortes: 0, pendentes: new Set() };
  const responder = (rota: Route): Promise<void> =>
    acompanhar(responderRota(rota, estado, antigo), estado.pendentes);
  await page.route(PROGRAMAS, responder);
  return {
    cortes: () => estado.cortes,
    religar: () => retirarCorte(page, responder, estado.pendentes),
  };
}
