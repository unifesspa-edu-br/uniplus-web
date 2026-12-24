import type { Page } from '@playwright/test';
import { CORS } from './api-da-unidade-da-fase';

const ROTA = /\/api\/selecao\/vocabularios\/causas-pendencia-calculo$/;

const CAUSAS = [
  ['CONFLITO_DO_INEP', 'Conflito do INEP sem decisão'],
  ['CONSULTA_AO_INEP_INCOMPLETA', 'Consulta ao INEP incompleta'],
  ['SEM_MODALIDADE', 'Sem modalidade de concorrência'],
  ['NOTA_AUSENTE', 'Nota ausente'],
  ['NOTA_DIVERGENTE', 'Nota diferente dos pesos atuais'],
  ['DADO_DE_DESEMPATE_AUSENTE', 'Dado de desempate ausente'],
  ['LINHAS_DO_INEP_ELIMINADAS', 'Linhas do INEP todas eliminadas'],
  ['SEM_CURSO_DA_LISTA_DE_ESPERA', 'Sem curso da lista de espera'],
].map(([codigo, rotulo]) => ({ codigo, rotulo, descricao: `Explicação de «${rotulo}».` }));

/** O vocabulário das causas da pendência, como a API o devolve. */
export async function mockarCausasDaPendencia(page: Page): Promise<void> {
  await page.route(ROTA, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({
          status: 200,
          headers: CORS,
          contentType: 'application/json',
          body: JSON.stringify(CAUSAS),
        }),
  );
}
