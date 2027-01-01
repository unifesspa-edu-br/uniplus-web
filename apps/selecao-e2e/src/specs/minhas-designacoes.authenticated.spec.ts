import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import { responder } from '../support/responder';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};
const DESIGNACAO = {
  designacaoId: 'd1',
  processo: { id: 'p1', nome: 'Processo de seleção' },
  banca: {
    id: 'b1',
    nome: 'Banca de documentos',
    tipoDeAnalise: { codigo: 'D', nome: 'Documental' },
    fase: 'Habilitação',
    etapa: null,
  },
  funcao: { codigo: 'INTEGRANTE', rotulo: 'Integrante' },
  titularidade: { codigo: 'TITULAR', rotulo: 'Titular' },
  portaria: { numero: '123', data: '2027-01-01' },
  vigenteDe: '2027-01-02T12:00:00Z',
  vigenteAte: null,
  situacao: { codigo: 'EM_EXERCICIO', rotulo: 'Em exercício' },
  estaSubstituindo: false,
};

async function abrirPeloMenu(page: Page, designacoes: readonly unknown[]): Promise<void> {
  await responder(page, /\/api\//, [], CABECALHOS);
  await responder(page, /\/api\/selecao\/minhas-designacoes$/, designacoes, CABECALHOS);
  await mockPermissoesEfetivas(page, []);
  await page.goto('/dashboard');
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas designações' })
    .click();
}

test('pessoa designada abre pelo menu e vê sua designação', async ({ page }) => {
  await abrirPeloMenu(page, [DESIGNACAO]);
  await expect(page.getByRole('heading', { name: 'Minhas designações' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Processo de seleção');
  await expect(page.getByRole('main')).toContainText('Banca de documentos');
  await expect(page.getByRole('main')).toContainText('Integrante');
});

test('pessoa sem designação encontra a lista vazia pelo menu', async ({ page }) => {
  await abrirPeloMenu(page, []);
  await expect(page.getByText('Você não tem designação em nenhuma banca.')).toBeVisible();
});

for (const largura of [320, 1280]) {
  test(`a lista atende à conferência de acessibilidade e cabe em ${largura} px`, async ({
    page,
  }, info) => {
    await abrirPeloMenu(page, [
      DESIGNACAO,
      { ...DESIGNACAO, designacaoId: 'd2', banca: null, estaSubstituindo: true },
    ]);
    await expect(page.getByRole('heading', { name: 'Banca retirada do processo' })).toBeVisible();
    await page.setViewportSize({ width: largura, height: 800 });
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`lista-${largura}.png`), fullPage: true });
    expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
  });
}
