import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { cadastroAberto } from '../fixtures/cadastro-da-banca';
import { cadastroDaBanca } from '../fixtures/lista-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirCadastroDaBanca } from '../support/tela-do-cadastro-da-banca';
import {
  abrirListaDaBanca,
  botaoDeAssumir,
  linhaDaInscricao,
} from '../support/tela-da-lista-da-banca';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const RESERVA = {
  reservado: true,
  reservadoA: [{ designacaoId: 'd1', nome: 'Pessoa Avaliadora' }],
};
const AVISO = 'Reservado a Pessoa Avaliadora, que fez a pré-análise.';

async function abrirListaComReserva(page: Page): Promise<void> {
  await abrirListaDaBanca(page, { cadastros: [cadastroDaBanca(1, RESERVA)] });
  await expect(linhaDaInscricao(page, 1).getByText(AVISO)).toBeVisible();
}

test.describe('Reserva do cadastro na banca de análise @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('oferece assumir a quem fez a pré-análise', async ({ page }) => {
    const cadastro = cadastroDaBanca(1, { reservado: true, reservadoAMim: true });
    await abrirListaDaBanca(page, { cadastros: [cadastro] });

    await expect(
      linhaDaInscricao(page, 1).getByText('Reservado a você, que fez a pré-análise.'),
    ).toBeVisible();
    await expect(botaoDeAssumir(page)).toBeVisible();
  });

  test('mostra a reserva a outra pessoa sem oferecer assumir nem dizer sem ação', async ({
    page,
  }) => {
    await abrirListaComReserva(page);

    await expect(botaoDeAssumir(page)).toHaveCount(0);
    await expect(linhaDaInscricao(page, 1).getByText('Sem ação')).toHaveCount(0);
  });

  test('informa a quem conduz que pode atribuir com justificativa', async ({ page }) => {
    await abrirListaDaBanca(page, { cadastros: [cadastroDaBanca(1, RESERVA)], podeConduzir: true });

    await expect(linhaDaInscricao(page, 1).getByText(AVISO)).toBeVisible();
    await expect(
      linhaDaInscricao(page, 1).getByText(
        'Você pode atribuí-lo a outra pessoa, com justificativa.',
      ),
    ).toBeVisible();
    await expect(botaoDeAssumir(page)).toHaveCount(0);
    await expect(linhaDaInscricao(page, 1).getByText('Sem ação')).toHaveCount(0);
  });

  test('mostra a reserva a outra pessoa no cadastro aberto', async ({ page }) => {
    const cadastro = cadastroAberto({ situacao: 'DISPONIVEL', atribuidaAMim: false, ...RESERVA });
    await abrirCadastroDaBanca(page, { cadastro });

    await expect(page.getByText(AVISO)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Assumir o cadastro/ })).toHaveCount(0);
  });

  test('mostra o detalhe da recusa de reserva e relê a lista', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page);
    await expect(botaoDeAssumir(page)).toBeVisible();
    const leituras = servidor.pedidos('GET', '/avaliacoes').length;
    servidor.recusaDoEnvio = problema(
      409,
      'uniplus.selecao.avaliacao.reservada',
      'Cadastro reservado para outra pessoa.',
    );
    servidor.alterar(cadastroDaBanca(1).avaliacaoId, RESERVA);

    await botaoDeAssumir(page).click();

    await expect(page.getByText('Cadastro reservado para outra pessoa.')).toBeVisible();
    await expect(page.getByText('A lista foi atualizada.')).toBeVisible();
    await expect(linhaDaInscricao(page, 1).getByText(AVISO)).toBeVisible();
    await expect(botaoDeAssumir(page)).toHaveCount(0);
    expect(servidor.pedidos('GET', '/avaliacoes').length).toBeGreaterThan(leituras);
  });

  test('lista com aviso não tem violação WCAG 2.1 AA', async ({ page }) => {
    await abrirListaComReserva(page);

    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('lista com aviso cabe em 320 px sem rolagem horizontal da página', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await abrirListaComReserva(page);

    expect(await transbordo(page)).toBe(false);
  });
});
