import { expect, type Page, type Route } from '@playwright/test';
import { MODALIDADE_AC } from './dados-de-modalidade';
import { mockConfiguracaoRuntimeConfig } from './runtime-config';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const RECUSA_DO_NOME_OBRIGATORIO = {
  type: 'about:blank',
  title: 'Nome da modalidade é obrigatório',
  status: 422,
  code: 'uniplus.configuracao.modalidade.nome_obrigatorio',
  errors: [
    {
      field: 'nome',
      code: 'uniplus.configuracao.modalidade.nome_obrigatorio',
      message: 'O nome da modalidade é obrigatório.',
    },
  ],
};

const PROBLEMA_INTERNO = {
  type: 'about:blank',
  title: 'Erro interno',
  status: 500,
  code: 'uniplus.internal.unexpected',
};

export async function prepararEdicaoDeModalidade(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await page.route(/\/api\/configuracao\/dados-candidato(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades\/[^/?]+$/, (rota) =>
    rota.fulfill({ json: MODALIDADE_AC, headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [MODALIDADE_AC], headers: CABECALHOS }),
  );
}

export async function abrirEdicaoDeModalidade(page: Page): Promise<void> {
  await prepararEdicaoDeModalidade(page);
  await page.goto(`/modalidades/${MODALIDADE_AC.id}`);
}

export async function simularEnvioDeModalidade(
  page: Page,
  responder: (rota: Route) => Promise<void>,
): Promise<void> {
  await page.route(/\/api\/configuracao\/admin\/modalidades\/[^/?]+$/, async (rota) => {
    if (rota.request().method() === 'OPTIONS') {
      return rota.fulfill({ status: 204, headers: CABECALHOS });
    }
    expect(rota.request().method()).toBe('PUT');
    expect(new URL(rota.request().url()).pathname).toBe(
      `/api/configuracao/admin/modalidades/${MODALIDADE_AC.id}`,
    );
    await responder(rota);
  });
}

export async function preencherCamposDaModalidade(page: Page): Promise<void> {
  await page.getByLabel('Nome', { exact: true }).fill('Nome atualizado');
  await page.getByLabel('Descrição', { exact: true }).fill('Descrição atualizada');
  await page.getByLabel('Base legal', { exact: true }).fill('Base legal atualizada');
}

export function prepararEsperaDaGravacao(): { espera: Promise<void>; liberar: () => void } {
  let liberar = (): void => undefined;
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  return { espera, liberar };
}

export async function responderEnvioDeModalidade(rota: Route): Promise<void> {
  await rota.fulfill({ status: 204, headers: CABECALHOS });
}

export async function aguardarEnvioDeModalidade(rota: Route, espera: Promise<void>): Promise<void> {
  await espera;
  await responderEnvioDeModalidade(rota);
}

export async function capturarEnvioDeModalidade(rota: Route): Promise<unknown> {
  const corpo: unknown = rota.request().postDataJSON();
  await responderEnvioDeModalidade(rota);
  return corpo;
}

export function corpoDaModalidadeAtualizada() {
  return {
    id: MODALIDADE_AC.id,
    nome: 'Nome atualizado',
    descricao: 'Descrição atualizada',
    baseLegal: 'Base legal atualizada',
  };
}

export async function responderRecusaDoNome(rota: Route): Promise<void> {
  await rota.fulfill({
    status: 422,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    body: JSON.stringify(RECUSA_DO_NOME_OBRIGATORIO),
  });
}

export async function simularFalhaNaListaDeModalidades(page: Page): Promise<() => number> {
  let consultas = 0;
  await page.route(/\/api\/configuracao\/dados-candidato(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (rota) => {
    if (new URL(rota.request().url()).searchParams.get('limit') === '100') {
      return rota.fulfill({ json: [MODALIDADE_AC], headers: CABECALHOS });
    }
    consultas += 1;
    return responderConsultaDaLista(rota, consultas);
  });
  return () => consultas;
}

async function responderConsultaDaLista(rota: Route, consultas: number): Promise<void> {
  if (consultas !== 1) {
    await rota.fulfill({ json: [MODALIDADE_AC], headers: CABECALHOS });
    return;
  }
  await rota.fulfill({
    status: 500,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    body: JSON.stringify(PROBLEMA_INTERNO),
  });
}
