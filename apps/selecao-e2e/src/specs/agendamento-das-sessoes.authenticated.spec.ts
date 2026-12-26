import { expect, test, type Page } from '@playwright/test';
import { ACOES, SEM_SESSAO, SESSAO_PRESENCIAL } from '../fixtures/sessoes-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { abrirAgenda, type ServidorDasSessoes } from '../support/api-das-sessoes-da-banca';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { aviso } from '../support/tela-da-lista-da-banca';

const COM_ACOES = { sessoes: [{ ...SESSAO_PRESENCIAL, acoes: ACOES }], semSessao: SEM_SESSAO };

function caixa(page: Page, numero: string) {
  return page.getByRole('checkbox', { name: `Marcar ${numero}` });
}

async function preencherEEnviar(page: Page): Promise<void> {
  const dialogo = page.getByRole('dialog', { name: 'Agendar sessão' });
  await dialogo.getByLabel('Início').fill('2027-02-05T09:00');
  await dialogo.getByLabel('Término').fill('2027-02-05T09:30');
  await dialogo.getByLabel('Local').fill('Sala 2 de teste');
  await dialogo.getByRole('button', { name: 'Agendar sessão' }).click();
}

async function abrirAgendamento(page: Page): Promise<ServidorDasSessoes> {
  const servidor = await abrirAgenda(page, COM_ACOES);
  await marcarOpcao(page, caixa(page, '20270000901'));
  await page.getByRole('button', { name: 'Agendar sessão' }).click();
  return servidor;
}

test.describe('Sessões da banca: agendar', () => {
  test('envia o período no fuso de Belém e leva o foco à próxima pessoa', async ({ page }) => {
    const servidor = await abrirAgendamento(page);

    await preencherEEnviar(page);

    await expect(page.getByTestId('notification-host-title')).toHaveText('Sessão agendada');
    expect(servidor.gravacoes[0].corpo).toMatchObject({
      inicio: '2027-02-05T09:00:00-03:00',
      participantes: [{ convocacaoId: 'v5' }],
    });
    expect(servidor.gravacoes[0].cabecalhos['idempotency-key']).toBeTruthy();
    await expect(caixa(page, '20270000901')).toHaveCount(0);
    await expect(caixa(page, '20270000902')).toBeFocused();
  });

  test('mostra a recusa no campo apontado, sem fechar o diálogo', async ({ page }) => {
    const servidor = await abrirAgendamento(page);
    const errors = [{ field: 'inicio', code: 'a', message: 'O início é anterior ao permitido.' }];
    servidor.recusaDaGravacao = {
      status: 422,
      corpo: { status: 422, title: 'Recusado.', code: 'uniplus.teste.recusa', errors },
    };

    await preencherEEnviar(page);

    const dialogo = page.getByRole('dialog', { name: 'Agendar sessão' });
    await expect(dialogo.getByLabel('Início')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialogo).toContainText('O início é anterior ao permitido.');
  });

  test('inclui na sessão com a versão dela e avisa quando outra pessoa a mudou', async ({
    page,
  }) => {
    const servidor = await abrirAgenda(page, COM_ACOES);
    servidor.recusaDaGravacao = problema(412, 'uniplus.teste.versao', 'Versão vencida.');
    await marcarOpcao(page, caixa(page, '20270000902'));
    await page.getByRole('button', { name: 'Incluir pessoas' }).click();

    await page.getByRole('dialog').getByRole('button', { name: 'Incluir', exact: true }).click();

    await expect(aviso(page, 'Outra pessoa mudou a sessão')).toBeVisible();
    expect(servidor.gravacoes[0].cabecalhos['if-match']).toBe('"1"');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('diz por que não se agenda sem ninguém marcado, também pelo teclado', async ({ page }) => {
    await abrirAgenda(page, COM_ACOES);
    const agendar = page.getByRole('button', { name: 'Agendar sessão' });
    await expect(agendar).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('Marque quem vai participar da sessão.')).toBeVisible();

    await caixa(page, '20270000901').focus();
    await page.keyboard.press('Space');

    await expect(agendar).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('1 pessoa marcada')).toBeVisible();
  });
});
