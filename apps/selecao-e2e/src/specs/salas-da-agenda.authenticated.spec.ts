import { expect, test } from '@playwright/test';
import { ACOES, SESSAO_POR_VIDEO } from '../fixtures/sessoes-da-banca';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import {
  abrirDialogoComRecusas,
  instalarEnvios,
  SESSAO_COM_ACOES,
  SESSOES_COM_SALAS,
} from '../support/salas-da-agenda';

test('a agenda mostra as situações das salas e dos convites', async ({ page }) => {
  await abrirAgenda(page, { sessoes: SESSOES_COM_SALAS });
  await expect(page.getByRole('table')).toContainText('Sala da entrevista: criando');
  await expect(page.getByRole('table')).toContainText(
    'Sala da discussão: pronta, convites enviados',
  );
  await expect(page.getByRole('table')).toContainText('falta o e-mail da Unifesspa');
  await expect(page.getByRole('table')).toContainText('Sala da discussão: não criada');
});

test('tenta as salas pelo teclado e relê a agenda', async ({ page }) => {
  const servidor = await abrirAgenda(page, { sessoes: [SESSAO_COM_ACOES] });
  const pedidos = await instalarEnvios(page, { status: 204 });
  const consultas = servidor.consultasDasSessoes().length;
  const botao = page.getByRole('button', { name: /^Tentar as salas de novo/ });
  await botao.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0].metodo).toBe('POST');
  expect(pedidos[0].corpo).toBeNull();
  expect(pedidos[0].cabecalhos['if-match']).toBe('"3"');
  expect(pedidos[0].cabecalhos['idempotency-key']).toBeTruthy();
  await expect.poll(() => servidor.consultasDasSessoes().length).toBeGreaterThan(consultas);
  await expect(page.getByTestId('notification-host-title')).toHaveText(
    'Novo pedido feito. As salas e os convites são atualizados em alguns instantes.',
  );
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('não oferece nova tentativa sem a ação', async ({ page }) => {
  await abrirAgenda(page, { sessoes: [SESSAO_POR_VIDEO] });
  await expect(page.getByRole('button', { name: /^Tentar as salas de novo/ })).toHaveCount(0);
});

for (const [acao, permitido, omitido] of [
  ['informarLinkDaEntrevista', 'Link da entrevista', 'Link da discussão'],
  ['informarLinkDaDiscussao', 'Link da discussão', 'Link da entrevista'],
] as const) {
  test(`mostra somente ${permitido} quando é o único permitido`, async ({ page }) => {
    const sessao = { ...SESSAO_POR_VIDEO, acoes: { ...ACOES, [acao]: { permitida: true } } };
    await abrirAgenda(page, { sessoes: [sessao] });
    await page.getByRole('button', { name: /^Informar link/ }).click();
    const dialogo = page.getByRole('dialog', { name: 'Informar link' });
    await expect(dialogo.getByLabel(permitido)).toBeVisible();
    await expect(dialogo.getByLabel(omitido)).toHaveCount(0);
  });
}

test('mostra as duas recusas junto dos campos', async ({ page }) => {
  await abrirDialogoComRecusas(page);
  const dialogo = page.getByRole('dialog', { name: 'Informar link' });
  await expect(dialogo.getByLabel('Link da entrevista')).toHaveAccessibleDescription(
    /Entrevista recusada/,
  );
  await expect(dialogo.getByLabel('Link da discussão')).toHaveAccessibleDescription(
    /Discussão recusada/,
  );
});

test('informa o link, fecha o diálogo e leva o foco ao título sem expor o endereço', async ({
  page,
}) => {
  await abrirAgenda(page, { sessoes: [SESSAO_COM_ACOES] });
  const pedidos = await instalarEnvios(page, { status: 201, corpo: {} });
  const abrir = page.getByRole('button', { name: /^Informar link/ });
  await abrir.click();
  const dialogo = page.getByRole('dialog', { name: 'Informar link' });
  const link = 'https://sala.exemplo.invalid/entrevista';
  await dialogo.getByLabel('Link da entrevista').fill(link);
  await dialogo.getByRole('button', { name: 'Informar link' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(pedidos[0].corpo).toEqual({ linkDaEntrevista: link, linkDaDiscussao: null });
  expect(await page.content()).not.toContain(link);
  expect(page.url()).not.toContain(link);
});
