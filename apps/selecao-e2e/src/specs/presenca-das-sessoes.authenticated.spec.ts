import { expect, test } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type { PresencaNaSessaoDto } from '@uniplus/shared-data/selecao';
import { ACOES } from '../fixtures/sessoes-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { abrirPresenca, prepararPresenca, SESSAO_COM_PRESENCA } from '../support/api-da-presenca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { elementosForaDaLargura } from '../support/medicoes-do-dialogo';
import { aviso } from '../support/tela-da-lista-da-banca';

for (const largura of [1280, 320]) {
  test.describe(`Presença nas sessões, largura ${largura}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 720 });
    });

    test('registra presença e falta com versão e chave', async ({ page }) => {
      const { api } = await prepararPresenca(page);
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog', { name: 'Registrar presença' });
      const pessoas = dialogo.locator('fieldset');
      await pessoas.nth(0).getByLabel('Presente').check();
      await pessoas.nth(1).getByLabel('Falta').check();
      await pessoas.nth(1).getByLabel('Motivo da falta').selectOption('m1');
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect(page.getByTestId('notification-host-title')).toHaveText(
        'Frequência registrada.',
      );
      expect(api.gravacoes[0].corpo).toEqual({
        registros: [
          { participacaoId: 'x1', situacao: 'PRESENTE' },
          { participacaoId: 'x2', situacao: 'FALTA', motivoId: 'm1' },
        ],
      });
      expect(api.gravacoes[0].cabecalhos['if-match']).toBe('"1"');
      expect(api.gravacoes[0].cabecalhos['idempotency-key']).toBeTruthy();
    });

    test('pede confirmação para mais de uma falta', async ({ page }) => {
      const { api } = await prepararPresenca(page);
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog');
      for (const indice of [0, 1]) {
        const pessoa = dialogo.locator('fieldset').nth(indice);
        await pessoa.getByLabel('Falta').check();
        await pessoa.getByLabel('Motivo da falta').selectOption('m1');
      }
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect(dialogo.getByText('Há mais de uma falta. Confirme o envio.')).toBeVisible();
      expect(api.gravacoes).toHaveLength(0);
      await dialogo.getByRole('button', { name: 'Confirmar envio' }).click();
      await expect.poll(() => api.gravacoes.length).toBe(1);
      expect(api.gravacoes[0].corpo).toEqual({
        registros: [
          { participacaoId: 'x1', situacao: 'FALTA', motivoId: 'm1' },
          { participacaoId: 'x2', situacao: 'FALTA', motivoId: 'm1' },
        ],
      });
    });

    test('exige justificativa para corrigir presença', async ({ page }) => {
      const presenca = {
        situacao: { codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Falta' },
        motivo: { id: 'm1', descricao: 'Motivo de exemplo' },
        registradaEm: '2027-02-03T12:00:00Z',
        corrigida: false,
      };
      const participantes = SESSAO_COM_PRESENCA.participantes.map((pessoa, indice) =>
        indice ? pessoa : { ...pessoa, presenca },
      );
      const { api } = await prepararPresenca(page, { ...SESSAO_COM_PRESENCA, participantes });
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog');
      await dialogo.locator('fieldset').first().getByLabel('Presente').check();
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect(dialogo.getByText('Informe a justificativa da correção.')).toBeVisible();
      expect(api.gravacoes).toHaveLength(0);
      await dialogo.getByLabel('Justificativa da correção').fill('Correção da presença informada.');
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect.poll(() => api.gravacoes.length).toBe(1);
      expect(api.gravacoes[0].corpo).toEqual({
        registros: [{ participacaoId: 'x1', situacao: 'PRESENTE' }],
        justificativaDaCorrecao: 'Correção da presença informada.',
      });
    });

    test('sem motivos oferece somente presença', async ({ page }) => {
      await prepararPresenca(page, SESSAO_COM_PRESENCA, false);
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog');
      await expect(dialogo.getByLabel('Presente')).toHaveCount(3);
      await expect(dialogo.getByLabel('Falta', { exact: true })).toHaveCount(0);
    });

    test('sem permissão não oferece registro de frequência', async ({ page }) => {
      const { api } = await prepararPresenca(page, {
        ...SESSAO_COM_PRESENCA,
        registrarPresenca: undefined,
        registrarFalta: undefined,
      });
      await expect(page.getByRole('button', { name: 'Registrar presença' })).toHaveCount(0);
      expect(api.gravacoes).toHaveLength(0);
    });

    test('mostra a recusa na pessoa e conserva a escolha', async ({ page }) => {
      const { api } = await prepararPresenca(page);
      api.status = 422;
      api.recusa = {
        status: 422,
        title: 'Recusado.',
        code: 'uniplus.teste.recusa',
        errors: [{ field: 'registros[0].situacao', code: 'teste', message: 'Situação recusada.' }],
      };
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog');
      const pessoa = dialogo.locator('fieldset').nth(1);
      await pessoa.getByLabel('Presente').check();
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect(pessoa.getByText('Situação recusada.')).toBeVisible();
      await expect(pessoa.getByLabel('Presente')).toBeChecked();
      await expect(dialogo.locator('fieldset').first()).not.toContainText('Situação recusada.');
    });

    test('versão vencida atualiza a agenda e pede nova conferência', async ({ page }) => {
      const { api, servidor } = await prepararPresenca(page);
      api.status = 412;
      api.recusa = { status: 412, title: 'Versão vencida.', code: 'uniplus.teste.versao' };
      await abrirPresenca(page);
      await page.getByRole('dialog').locator('fieldset').first().getByLabel('Presente').check();
      servidor.sessoes = [{ ...SESSAO_COM_PRESENCA, versaoDaSessao: 2 }];
      await page.getByRole('dialog').getByRole('button', { name: 'Registrar presença' }).click();
      await expect(aviso(page, 'Outra pessoa mudou a sessão')).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect.poll(() => servidor.consultasDasSessoes().length).toBeGreaterThan(1);
      api.status = 201;
      await abrirPresenca(page);
      await expect(
        page.getByRole('dialog').locator('fieldset').first().getByLabel('Presente'),
      ).not.toBeChecked();
      await page.getByRole('dialog').locator('fieldset').first().getByLabel('Presente').check();
      await page.getByRole('dialog').getByRole('button', { name: 'Registrar presença' }).click();
      await expect.poll(() => api.gravacoes.length).toBe(2);
      expect(api.gravacoes[1].cabecalhos['if-match']).toBe('"2"');
    });

    test('repete corpo e chave quando não há resposta', async ({ page }) => {
      const { api } = await prepararPresenca(page);
      api.semResposta = true;
      await abrirPresenca(page);
      const dialogo = page.getByRole('dialog');
      await dialogo.locator('fieldset').first().getByLabel('Presente').check();
      await dialogo.getByRole('button', { name: 'Registrar presença' }).click();
      await expect(dialogo.getByText(/Não sabemos se o registro foi feito/)).toBeVisible();
      api.semResposta = false;
      await dialogo.getByRole('button', { name: 'Repetir envio' }).click();
      await expect.poll(() => api.gravacoes.length).toBe(2);
      expect(api.gravacoes[1].corpo).toEqual(api.gravacoes[0].corpo);
      expect(api.gravacoes[1].cabecalhos['idempotency-key']).toBe(
        api.gravacoes[0].cabecalhos['idempotency-key'],
      );
      expect(api.gravacoes[0].cabecalhos['idempotency-key']).toBeTruthy();
    });

    test('exige e envia o motivo da remarcação', async ({ page }) => {
      const acoes = {
        ...ACOES,
        alterarHorario: { permitida: true, exigeMotivoDaRemarcacao: true },
      };
      const { servidor } = await prepararPresenca(page, { ...SESSAO_COM_PRESENCA, acoes });
      await page.getByRole('button', { name: 'Alterar' }).click();
      const dialogo = page.getByRole('dialog', { name: 'Alterar sessão' });
      await dialogo.getByLabel('Início').fill('2027-02-03T09:10');
      await dialogo.getByRole('button', { name: 'Salvar alteração' }).click();
      await expect(dialogo.getByLabel('Motivo da remarcação')).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(servidor.gravacoes).toHaveLength(0);
      await dialogo.getByLabel('Motivo da remarcação').fill('Alteração necessária.');
      await dialogo.getByRole('button', { name: 'Salvar alteração' }).click();
      await expect.poll(() => servidor.gravacoes.length).toBe(1);
      expect(servidor.gravacoes[0].corpo).toMatchObject({
        motivoDaRemarcacao: 'Alteração necessária.',
      });
    });

    test('abre e fecha pelo teclado, devolvendo o foco', async ({ page }) => {
      await prepararPresenca(page);
      const botao = page.getByRole('button', { name: 'Registrar presença' });
      await tabularAte(page, botao);
      await page.keyboard.press('Enter');
      const dialogo = page.getByRole('dialog', { name: 'Registrar presença' });
      await expect(dialogo).toBeVisible();
      await expect
        .poll(() => dialogo.evaluate((elemento) => elemento.contains(document.activeElement)))
        .toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialogo).toHaveCount(0);
      await expect(botao).toBeFocused();
    });

    test('diálogo sem rolagem horizontal e sem violações de acessibilidade', async ({ page }) => {
      await prepararPresenca(page);
      await abrirPresenca(page);
      expect(await transbordo(page)).toBe(false);
      expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });
  });
}

test('diálogo cabe com ampliação de 200%', async ({ page }) => {
  await prepararPresenca(page);
  await abrirPresenca(page);
  await ampliarPara200PorCento(page);
  expect(await transbordo(page)).toBe(false);
  expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
});
