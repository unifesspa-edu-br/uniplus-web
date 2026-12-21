import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { DETALHE_PUBLICADO, PROCESSO_PUBLICADO_ID } from '../fixtures/processo-classificado';
import { referencia } from '../fixtures/regras-congeladas-do-servidor';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import { abrirProcessoDoCenario } from '../support/consulta-da-classificacao';
import { isolarDaApi } from '../support/isolar-da-api';
import { irAoPasso } from '../support/navega-passo';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';

const cabecalhos = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};
const criterio = DETALHE_PUBLICADO.criteriosDesempate[0];
const detalhe = {
  ...DETALHE_PUBLICADO,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  fada: { ...DETALHE_PUBLICADO.fada, dadoElegibilidadeCodigo: null },
  criteriosDesempate: [
    criterio,
    {
      ...criterio,
      ordem: 2,
      regra: referencia('DESEMPATE_IDOSO'),
      parametros: { ...criterio.parametros, idadeMinima: 60 },
    },
  ],
};
type Causa = { field?: string; code: string; message: string };

async function recusar(route: Route, causas: Causa[]): Promise<void> {
  if (route.request().method() === 'OPTIONS')
    return route.fulfill({ status: 204, headers: cabecalhos });
  if (route.request().method() !== 'PUT') return route.fallback();
  await route.fulfill({
    status: 422,
    headers: cabecalhos,
    contentType: 'application/problem+json',
    body: JSON.stringify({
      type: 'about:blank',
      title: 'Recusa',
      status: 422,
      code: 'recusa',
      traceId: 'teste',
      errors: causas,
    }),
  });
}

async function abrir(
  page: Page,
  info: TestInfo,
  passo: string,
  recusa: { rota: string; causas: Causa[] },
) {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await abrirProcessoDoCenario(page, info, PROCESSO_PUBLICADO_ID, detalhe);
  await page.route(
    new RegExp(
      `/api/selecao/processos-seletivos/${PROCESSO_PUBLICADO_ID}/${recusa.rota}(?:\\?.*)?$`,
    ),
    (route) => recusar(route, recusa.causas),
  );
  await irAoPasso(page, passo, info);
}

async function conferir(page: Page, itens: string[]) {
  const caixa = page.locator('.step-error');
  await expect(caixa).toHaveAttribute('role', 'group');
  await expect(caixa).toContainText(
    `Há ${itens.length} ${itens.length === 1 ? 'erro' : 'erros'} no formulário`,
  );
  await expect(caixa.getByRole('listitem')).toHaveText(itens);
  await expect(caixa).not.toContainText(/junto do campo|corrija os campos marcados/i);
  await conferirCaixaDaRecusa(caixa);
}

const geral = { code: 'geral', message: 'Confira o processo.' };
const textoGeral = 'Confira o processo. (código geral)';

async function conferirOutrosCampos(page: Page, causas: Causa[]) {
  for (const causa of causas.filter((item) => item.field)) {
    await expect(page.locator('#desemp-regra-1')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('sel-criterio-de-desempate').nth(1)).toContainText(causa.message);
  }
}

for (const somenteCampo of [false, true]) {
  const descricao = somenteCampo ? 'a única causa' : 'todas as causas';
  const causasGerais = somenteCampo ? [] : [geral];
  const textosGerais = somenteCampo ? [] : [textoGeral];
  const outro = {
    field: 'criterios[1].regra.codigo',
    code: 'outro',
    message: 'Confira a outra regra.',
  };
  const outrasCausas = somenteCampo ? [] : [outro, geral];
  const outrosTextos = somenteCampo
    ? []
    : ['Critério de desempate 2: Confira a outra regra. (código outro)', textoGeral];
  test(`mostra ${descricao} do Fator de Atenuação`, async ({ page }, info) => {
    const campo = { field: 'fator', code: 'campo', message: 'Confira o multiplicador.' };
    await abrir(page, info, 'Fator de Atenuação', {
      rota: 'fada',
      causas: [campo, ...causasGerais],
    });
    await page.getByRole('button', { name: 'Gravar e avançar' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Gravar o Fator de Atenuação' })
      .click();
    await conferir(page, [
      'Multiplicador da nota: Confira o multiplicador. (código campo)',
      ...textosGerais,
    ]);
    await expect(page.locator('#f-fada-fator')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#f-fada-fator-recusa')).toContainText(campo.message);
  });

  test(`mostra ${descricao} da fórmula`, async ({ page }, info) => {
    const campo = { field: 'casasArredondamento', code: 'campo', message: 'Confira as casas.' };
    await abrir(page, info, 'Fórmula e precisão', {
      rota: 'classificacao',
      causas: [campo, ...causasGerais],
    });
    await page.getByRole('button', { name: 'Gravar e avançar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Gravar classificação' }).click();
    await conferir(page, ['Casas decimais: Confira as casas. (código campo)', ...textosGerais]);
    await expect(page.locator('#f-casas')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#f-casas-erro')).toContainText(campo.message);
  });

  test(`mostra ${descricao} do desempate`, async ({ page }, info) => {
    const campo = {
      field: 'criterios[0].regra.codigo',
      code: 'campo',
      message: 'Confira a regra.',
    };
    await abrir(page, info, 'Desempate', {
      rota: 'criterios-desempate',
      causas: [campo, ...outrasCausas],
    });
    await page.getByRole('button', { name: 'Gravar e avançar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Gravar critérios' }).click();
    await conferir(page, [
      'Critério de desempate 1: Confira a regra. (código campo)',
      ...outrosTextos,
    ]);
    await expect(page.locator('#desemp-regra-0')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('sel-criterio-de-desempate').nth(0)).toContainText(campo.message);
    await conferirOutrosCampos(page, outrasCausas);
  });
}
