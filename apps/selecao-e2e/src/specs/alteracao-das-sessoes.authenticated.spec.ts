import { expect, test } from '@playwright/test';
import { ACOES, SESSAO_POR_VIDEO, SESSAO_PRESENCIAL } from '../fixtures/sessoes-da-banca';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { marcarOpcao } from '../support/opcoes-do-design-system';

const OUTRA_PRESENCIAL = {
  ...SESSAO_PRESENCIAL,
  id: '00000000-0000-4000-8000-00000000e103',
  participantes: [],
  acoes: ACOES,
};
const SESSOES = [{ ...SESSAO_PRESENCIAL, acoes: ACOES }, OUTRA_PRESENCIAL];

test.describe('Sessões da banca: alterar e passar de sessão', () => {
  test('altera o local devolvendo o período que já estava gravado', async ({ page }) => {
    const servidor = await abrirAgenda(page, { sessoes: SESSOES });
    await page.getByRole('button', { name: 'Alterar' }).first().click();
    const dialogo = page.getByRole('dialog', { name: 'Alterar sessão' });

    await dialogo.getByLabel('Local').fill('Sala 3 de teste');
    await dialogo.getByRole('button', { name: 'Salvar alteração' }).click();

    await expect(page.getByTestId('notification-host-title')).toHaveText('Sessão alterada');
    expect(servidor.gravacoes[0].corpo).toEqual({
      inicio: SESSAO_PRESENCIAL.inicio,
      termino: SESSAO_PRESENCIAL.termino,
      local: 'Sala 3 de teste',
    });
    await expect(page.getByRole('button', { name: 'Alterar' }).first()).toBeFocused();
  });

  test('passa uma pessoa de sessão citando a participação que ela deixa', async ({ page }) => {
    const servidor = await abrirAgenda(page, { sessoes: SESSOES });
    await marcarOpcao(page, page.getByRole('checkbox', { name: 'Marcar 20270000123' }));

    await page.getByRole('button', { name: 'Incluir pessoas' }).nth(1).click();
    const dialogo = page.getByRole('dialog', { name: 'Incluir na sessão' });
    await expect(dialogo).toContainText('deixa a sessão em que está');
    await dialogo.getByRole('button', { name: 'Incluir', exact: true }).click();

    await expect(page.getByTestId('notification-host-title')).toHaveText(
      'Pessoas incluídas na sessão',
    );
    expect(servidor.gravacoes[0].corpo).toEqual({
      participantes: [{ convocacaoId: 'v1', participacaoAnteriorId: 'x1' }],
    });
  });

  test('sem poder mudar os dados, a videoconferência só oferece o link da discussão', async ({
    page,
  }) => {
    const motivo = 'Esta sessão não pode mais ser alterada.';
    const negada = { permitida: false, motivo };
    const acoes = { ...ACOES, alterarDados: negada, alterarLinkDaEntrevista: negada };
    await abrirAgenda(page, { sessoes: [{ ...SESSAO_POR_VIDEO, acoes }] });

    await page.getByRole('button', { name: 'Alterar' }).click();

    const dialogo = page.getByRole('dialog', { name: 'Alterar sessão' });
    await expect(dialogo.getByLabel('Link da discussão')).toBeVisible();
    await expect(dialogo.getByLabel('Início')).toHaveCount(0);
    await expect(dialogo).toContainText(motivo);
  });
});
