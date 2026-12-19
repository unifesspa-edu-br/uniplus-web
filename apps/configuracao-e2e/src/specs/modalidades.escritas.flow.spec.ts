import { expect, test } from '@playwright/test';
import { MODALIDADE_AC } from '../support/dados-de-modalidade';
import {
  abrirEdicaoDeModalidade,
  aguardarEnvioDeModalidade,
  capturarEnvioDeModalidade,
  corpoDaModalidadeAtualizada,
  preencherCamposDaModalidade,
  prepararEsperaDaGravacao,
  responderRecusaDoNome,
  simularEnvioDeModalidade,
  simularFalhaNaListaDeModalidades,
} from '../support/edicao-de-modalidade';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

test('edição apresenta os três campos editáveis', async ({ page }) => {
  await abrirEdicaoDeModalidade(page);
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue(MODALIDADE_AC.nome);
  await expect(page.getByLabel('Descrição', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Base legal', { exact: true })).toBeVisible();
});

test('edição envia somente identificação e os três campos editáveis', async ({ page }) => {
  let corpo: unknown;
  await simularEnvioDeModalidade(page, async (rota) => {
    corpo = await capturarEnvioDeModalidade(rota);
  });
  await abrirEdicaoDeModalidade(page);
  await preencherCamposDaModalidade(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect.poll(() => corpo).toEqual(corpoDaModalidadeAtualizada());
});

test('edição mantém campos e foco durante envio e retorna à lista', async ({ page }) => {
  const { espera, liberar } = prepararEsperaDaGravacao();
  await simularEnvioDeModalidade(page, (rota) => aguardarEnvioDeModalidade(rota, espera));
  await abrirEdicaoDeModalidade(page);
  const descricao = page.getByLabel('Descrição', { exact: true });
  await descricao.fill('Descrição atualizada');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(descricao).toBeDisabled();
  await expect(descricao).toHaveValue('Descrição atualizada');
  await expect(page.getByRole('button', { name: 'Salvar' })).toBeFocused();
  liberar();
  await expect(page).toHaveURL(/\/modalidades$/);
});

test('nome obrigatório recebe foco e tem recusa associada', async ({ page }) => {
  await abrirEdicaoDeModalidade(page);
  const nome = page.getByLabel('Nome', { exact: true });
  await nome.fill('');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(nome).toBeFocused();
  await expect(nome).toHaveAttribute('aria-describedby', /cfg-mod-nome-obrigatorio/);
  await expect(page.locator('#cfg-mod-nome-obrigatorio')).toHaveText(
    'Informe o nome da modalidade.',
  );
});

test('recusa 422 do servidor fica associada ao nome', async ({ page }) => {
  await simularEnvioDeModalidade(page, responderRecusaDoNome);
  await abrirEdicaoDeModalidade(page);
  await page.getByLabel('Nome', { exact: true }).fill('Nome recusado');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByLabel('Nome', { exact: true })).toBeFocused();
  await expect(page.locator('#cfg-mod-nome-erro')).toContainText(
    'O nome da modalidade é obrigatório.',
  );
  await expect(page.getByLabel('Nome', { exact: true })).toHaveAttribute(
    'aria-describedby',
    /cfg-mod-nome-erro/,
  );
});

test('tentar novamente após falha carrega a lista e leva o foco ao título', async ({ page }) => {
  await mockConfiguracaoRuntimeConfig(page);
  const consultas = await simularFalhaNaListaDeModalidades(page);
  await page.goto('/modalidades');
  const alerta = page.getByText('Não foi possível carregar as modalidades');
  await expect(alerta).toBeVisible();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(alerta).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Modalidades', level: 2 })).toBeFocused();
  expect(consultas()).toBe(2);
});
