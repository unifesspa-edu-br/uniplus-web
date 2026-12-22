import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';
import { metadataTheme, metadataViewport, type VisualTheme } from '../support/visual-das-unidades';

const UNIDADE = '01960000-0000-7000-0000-0000000000c1';
const DESTINO = '01960000-0000-7000-0000-0000000000c2';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key, if-match',
};
/** Pessoa fictícia, com nome longo: é o que mais aperta a tabela e os diálogos. */
const ASSINANTE = {
  id: '01960000-0000-7000-0000-000000000b01',
  nome: 'Betina Albuquerque das Neves Figueiredo',
  cpfMascarado: '***.456.789-**',
  unidadeId: UNIDADE,
  situacao: { codigo: 'ATIVA', rotulo: 'Ativa' },
  aceiteVigente: false,
  revisaoDoAceite: 0,
  primeiroAceiteEm: null,
  ultimoAceiteEm: null,
  versaoDoCadastro: 3,
};
const CONTATOS = {
  id: ASSINANTE.id,
  email: 'betina.albuquerque.das.neves@exemplo.invalid',
  telefone: '94991234567',
};

async function responder(page: Page, caminho: RegExp, corpo: unknown): Promise<void> {
  await page.route(caminho, async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS,
      body: JSON.stringify(corpo),
    });
  });
}

function perfilNaUnidade() {
  return {
    concessaoId: 'concessao',
    perfilId: 'perfil',
    nome: 'Gestão do cadastro de assinantes',
    escopoTipo: { codigo: 'UNIDADE', rotulo: 'Unidade' },
    unidadeId: UNIDADE,
    unidadeSigla: 'CTIC',
    unidadeNome: 'Centro de Tecnologia da Informação e Comunicação',
    validaAte: null,
    aguardaAceiteDoTermo: false,
  };
}

async function prepararApi(page: Page): Promise<void> {
  await responder(page, /\/api\/profile\/me$/, { perfis: [perfilNaUnidade()] });
  // Só o caminho da API: a própria tela também se chama /assinantes.
  const base = '\\/api\\/configuracao\\/unidades\\/[^/]+\\/assinantes';
  await responder(page, new RegExp(`${base}$`), [ASSINANTE]);
  await responder(page, new RegExp(`${base}\\/[^/]+$`), ASSINANTE);
  await responder(page, new RegExp(`${base}\\/[^/]+\\/contatos$`), CONTATOS);
  await responder(page, /\/api\/organizacao\/unidades(\?.*)?$/, [
    {
      id: DESTINO,
      sigla: 'CEPS',
      nome: 'Centro de Processos Seletivos',
      vigenciaInicio: '2020-01-01',
      vigenciaFim: null,
    },
  ]);
}

async function prepararPagina(page: Page, testInfo: TestInfo): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await page.addInitScript((theme: VisualTheme) => {
    window.localStorage.setItem(
      'uniplus.a11y',
      JSON.stringify({
        theme: theme === 'contrast' ? 'auto' : theme,
        contrast: theme === 'contrast',
        fontMode: 'default',
      }),
    );
  }, metadataTheme(testInfo));
  await prepararApi(page);
  // Nos projects móveis, a menor largura que a tela precisa atender.
  if (metadataViewport(testInfo) === 'mobile') {
    await page.setViewportSize({ width: 320, height: 640 });
  }
  await page.goto('/assinantes');
  await expect(page.locator(`tr[data-assinante-id="${ASSINANTE.id}"]`)).toBeVisible();
}

/** Sem violação de WCAG A e AA, e sem rolagem horizontal da página. */
async function conferir(page: Page): Promise<void> {
  // A animação de um diálogo que acabou de fechar é cancelada, e a espera dela é recusada.
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().map((animacao) => animacao.finished)),
  );
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
  const { violations } = await runAxeWcagAA(page);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

const acionar = (page: Page, acao: string) =>
  page.getByRole('button', { name: `${acao} ${ASSINANTE.nome}` }).click();

test.describe('Assinantes: largura, tema e acessibilidade', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await prepararPagina(page, testInfo);
  });

  test('a lista e os formulários de cadastro e alteração', async ({ page }) => {
    await conferir(page);

    await page.getByRole('button', { name: 'Novo assinante' }).click();
    const painel = page.getByRole('dialog', { name: 'Formulário de assinante' });
    await expect(painel).toBeVisible();
    await conferir(page);
    await painel.getByRole('button', { name: 'Cancelar' }).click();

    await acionar(page, 'Editar');
    await expect(painel.getByLabel('Telefone com DDD')).toHaveValue('(94) 99123-4567');
    await conferir(page);
  });

  test('os contatos, a transferência e a confirmação', async ({ page }) => {
    await acionar(page, 'Ver contatos de');
    const contatos = page.getByRole('dialog', { name: `Contatos de ${ASSINANTE.nome}` });
    await expect(contatos).toContainText(CONTATOS.email);
    await conferir(page);
    await contatos.getByRole('button', { name: 'Fechar' }).last().click();

    await acionar(page, 'Transferir');
    const transferencia = page.getByRole('dialog', { name: 'Transferir assinante' });
    await expect(transferencia).toBeVisible();
    await conferir(page);
    await transferencia.getByRole('button', { name: 'Cancelar' }).click();

    await acionar(page, 'Desativar');
    await expect(page.getByTestId('confirm-dialog-confirm')).toBeVisible();
    await conferir(page);
  });
});
