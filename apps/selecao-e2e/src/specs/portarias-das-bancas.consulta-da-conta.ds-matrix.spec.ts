import { expect, test, type Locator, type Page } from '@playwright/test';
import { CORS } from '../support/api-da-unidade-da-fase';
import { servidorDasSubstituicoes } from '../support/api-das-substituicoes';
import {
  abrirAsPortarias,
  CPF_FICTICIO,
  dialogo,
  NOME_INCLUIDO,
  PORTARIA_EXISTENTE,
  servidorDasPortarias,
  type ServidorDasPortarias,
} from '../support/api-das-portarias';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const ORIENTACAO =
  'Peça à pessoa que acesse o Uni+ e tente novamente. Se ela já acessou e a conta continuar indisponível, procure o suporte institucional.';
const LIMITE =
  'Você atingiu o limite de consultas de conta por hora, que também vale para a inclusão. Aguarde antes de tentar de novo.';
const FALTA_CONSULTAR = 'Consulte a conta pelo CPF antes de incluir.';
const OUTRA_PORTARIA = { ...PORTARIA_EXISTENTE, id: 'portaria-2', numero: '13/2027' };
const PDF = { name: 'termo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') };

async function abrirInclusao(page: Page, numero = PORTARIA_EXISTENTE.numero): Promise<Locator> {
  await page.getByRole('button', { name: `Pessoas da portaria ${numero}`, exact: true }).click();
  await page
    .getByRole('button', { name: `Incluir pessoa na portaria ${numero}`, exact: true })
    .click();
  const janela = dialogo(page, `Incluir pessoa na portaria ${numero}`);
  await expect(janela).toBeVisible();
  return janela;
}

async function consultar(janela: Locator): Promise<void> {
  await janela.getByLabel('CPF da pessoa').fill(CPF_FICTICIO);
  await janela.getByRole('button', { name: 'Consultar conta' }).click();
}

async function preencherContatoETermo(janela: Locator): Promise<void> {
  await expect(janela.getByText(NOME_INCLUIDO, { exact: true })).toBeVisible();
  await janela.getByLabel('Telefone com DDD').fill('94999990000');
  await janela.getByLabel('E-mail de contato').fill('fernanda@exemplo.test');
  await janela.locator('input[type="file"]').setInputFiles(PDF);
  await janela.getByRole('checkbox', { name: /Conferi a assinatura/ }).press('Space');
}

async function prepararInclusaoComDados(
  page: Page,
  servidor: ServidorDasPortarias,
): Promise<Locator> {
  await abrirAsPortarias(page, servidor);
  const janela = await abrirInclusao(page);
  await consultar(janela);
  await preencherContatoETermo(janela);
  return janela;
}

async function conferirCamposAusentes(janela: Locator): Promise<void> {
  await expect(janela.getByText(NOME_INCLUIDO, { exact: true })).toHaveCount(0);
  await expect(janela.getByLabel('Telefone com DDD')).toHaveCount(0);
  await expect(janela.getByLabel('E-mail de contato')).toHaveCount(0);
  await expect(janela.locator('input[type="file"]')).toHaveCount(0);
}

async function conferirSemConta(
  janela: Locator,
  servidor: ServidorDasPortarias,
  recusa: string,
): Promise<void> {
  await conferirCamposAusentes(janela);
  await janela.getByRole('button', { name: 'Incluir', exact: true }).click();
  await expect(janela.getByLabel('CPF da pessoa')).toHaveAccessibleDescription(recusa);
  expect(servidor.gravacoes.filter(({ destino }) => destino.endsWith('/pessoas'))).toHaveLength(0);
}

async function conferirDadosLimposAposConsulta(janela: Locator): Promise<void> {
  await consultar(janela);
  await expect(janela.getByText(NOME_INCLUIDO, { exact: true })).toBeVisible();
  await expect(janela.getByLabel('Telefone com DDD')).toHaveValue('');
  await expect(janela.getByLabel('E-mail de contato')).toHaveValue('');
  await expect(janela.locator('input[type="file"]')).toHaveValue('');
  await expect(janela.getByRole('checkbox', { name: /Conferi a assinatura/ })).not.toBeChecked();
}

test.describe('Consulta da conta na portaria — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('mostra o nome e solicita contato e termo', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    await abrirAsPortarias(page, servidor);
    const janela = await abrirInclusao(page);
    await consultar(janela);
    await expect(janela.getByText(NOME_INCLUIDO, { exact: true })).toBeVisible();
    await expect(janela.getByLabel('Telefone com DDD')).toBeVisible();
    await expect(janela.getByLabel('E-mail de contato')).toBeVisible();
    await expect(janela.locator('input[type="file"]')).toBeAttached();
  });

  test('orienta junto do campo quando não encontra a conta', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    await abrirAsPortarias(page, servidor);
    await page.route(/\/consulta-de-conta$/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fallback();
      const code = 'uniplus.selecao.banca.conta_nao_encontrada';
      await route.fulfill({
        status: 404,
        headers: CORS,
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: 'Conta não encontrada',
          status: 404,
          code,
          traceId: '',
          errors: [{ code, message: ORIENTACAO }],
        },
      });
    });
    const janela = await abrirInclusao(page);
    await consultar(janela);
    await expect(janela.getByLabel('CPF da pessoa')).toHaveAccessibleDescription(ORIENTACAO);
    await conferirAcessibilidadeDaTela(page);
    await conferirSemConta(janela, servidor, ORIENTACAO);
  });

  test('mudar o CPF esquece a conta, o contato e o termo', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    const janela = await prepararInclusaoComDados(page, servidor);
    await janela.getByLabel('CPF da pessoa').fill('');
    await janela.getByLabel('CPF da pessoa').fill(CPF_FICTICIO);
    await conferirSemConta(janela, servidor, FALTA_CONSULTAR);
    await conferirDadosLimposAposConsulta(janela);
  });

  test('fechar e reabrir esquece a conta, o contato e o termo', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    const janela = await prepararInclusaoComDados(page, servidor);
    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();
    await page.getByRole('button', { name: /^Incluir pessoa na portaria/ }).click();
    await expect(janela.getByLabel('CPF da pessoa')).toHaveValue('');
    await conferirCamposAusentes(janela);
    await janela.getByLabel('CPF da pessoa').fill(CPF_FICTICIO);
    await conferirSemConta(janela, servidor, FALTA_CONSULTAR);
    await conferirDadosLimposAposConsulta(janela);
  });

  test('outra portaria exige nova consulta e não herda contato nem termo', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [
      PORTARIA_EXISTENTE,
      OUTRA_PORTARIA,
    ]);
    const primeira = await prepararInclusaoComDados(page, servidor);
    await page.keyboard.press('Escape');
    await expect(primeira).toBeHidden();
    const outra = await abrirInclusao(page, OUTRA_PORTARIA.numero);
    await expect(outra.getByLabel('CPF da pessoa')).toHaveValue('');
    await conferirCamposAusentes(outra);
    await outra.getByLabel('CPF da pessoa').fill(CPF_FICTICIO);
    await conferirSemConta(outra, servidor, FALTA_CONSULTAR);
    await conferirDadosLimposAposConsulta(outra);
  });

  test('mostra o prazo devolvido ao atingir o limite de consultas', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    await abrirAsPortarias(page, servidor);
    await page.route(/\/consulta-de-conta$/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fallback();
      const code = 'uniplus.selecao.banca.limite_de_consultas_excedido';
      await route.fulfill({
        status: 429,
        headers: { ...CORS, 'Retry-After': '600', 'access-control-expose-headers': 'Retry-After' },
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: 'Limite de consultas atingido',
          status: 429,
          code,
          traceId: '',
        },
      });
    });
    const janela = await abrirInclusao(page);
    await consultar(janela);
    await expect(janela.getByText(LIMITE)).toBeVisible();
    await expect(janela.getByText('Tente de novo em cerca de 10 minutos.')).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
    await conferirSemConta(janela, servidor, FALTA_CONSULTAR);
  });
});
