import type { Page } from '@playwright/test';
import { CORS } from './api-da-unidade-da-fase';

const ROTA = /\/api\/selecao\/vocabularios\/situacoes-no-curso$/;

const SITUACOES = [
  ['ELIMINADA', 'Eliminada'],
  ['CLASSIFICADA', 'Classificada'],
  ['EM_DISPUTA', 'Em disputa pela última vaga'],
  ['LISTA_DE_ESPERA', 'Na lista de espera'],
  ['CLASSIFICADA_EM_OUTRO_CURSO', 'Classificada em outro curso'],
  ['RESULTADO_NAO_DEFINIDO', 'Resultado ainda não definido'],
  ['NAO_CLASSIFICADA', 'Não classificada'],
].map(([codigo, rotulo]) => ({ codigo, rotulo }));

/** O vocabulário das situações no curso, como a API o devolve. */
export async function mockarSituacoesNoCurso(page: Page): Promise<void> {
  await page.route(ROTA, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({
          status: 200,
          headers: CORS,
          contentType: 'application/json',
          body: JSON.stringify(SITUACOES),
        }),
  );
}
