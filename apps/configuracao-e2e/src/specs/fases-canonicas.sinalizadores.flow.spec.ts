import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { faseCanonica, mockApiDeFasesCanonicas } from '../support/api-de-fases-canonicas';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * Sinalizadores do Tipo de fase: "agrupa etapas" só é oferecido quando a fase declara que o
 * admite, e "permite pedir reenvio de documento" é oferecido para toda fase. Nenhuma decisão
 * olha o código da fase: a mesma fase AVALIACAO aparece com e sem o agrupamento conforme o que o
 * servidor informa. API
 * mockada por `page.route`; autenticação real pelo projeto `fluxo-chromium`.
 */

const grupoDoAgrupamento = (page: Page) => page.locator('#cfg-fase-grupo-agrupa');
const grupoDoPedidoDeReenvio = (page: Page) => page.locator('#cfg-fase-grupo-reenvio');

async function editar(page: Page, codigo: string): Promise<void> {
  await page.goto('/fases-canonicas');
  await page.getByRole('button', { name: `Editar tipo de fase ${codigo}`, exact: true }).click();
  await expect(page.getByText('Editar tipo de fase')).toBeVisible();
}

test.describe('Tipo de fase — sinalizadores admitidos', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('a fase que admite agrupar etapas oferece o agrupamento', async ({ page }) => {
    await mockApiDeFasesCanonicas(page, [faseCanonica({ admiteAgruparEtapas: true })]);
    await editar(page, 'AVALIACAO');

    await expect(grupoDoAgrupamento(page)).toBeVisible();
    await expect(grupoDoPedidoDeReenvio(page)).toBeVisible();
  });

  test('a habilitação oferece o pedido de reenvio de documento', async ({ page }) => {
    await mockApiDeFasesCanonicas(page, [
      faseCanonica({ codigo: 'HABILITACAO', nome: 'Habilitação' }),
    ]);
    await editar(page, 'HABILITACAO');

    await expect(
      page.getByRole('combobox', { name: 'Permite pedir reenvio de documento' }),
    ).toBeVisible();
    await expect(grupoDoAgrupamento(page)).toBeHidden();
  });

  test('o código AVALIACAO não oferece o agrupamento quando a fase não o admite', async ({
    page,
  }) => {
    await mockApiDeFasesCanonicas(page, [faseCanonica({ codigo: 'AVALIACAO' })]);
    await editar(page, 'AVALIACAO');

    await expect(grupoDoAgrupamento(page)).toBeHidden();
    await expect(grupoDoPedidoDeReenvio(page)).toBeVisible();
  });

  test('um código que nenhuma regra fixa oferece os dois quando a fase admite ambos', async ({
    page,
  }) => {
    const fase = faseCanonica({
      codigo: 'ENTREVISTA_ESPECIAL',
      nome: 'Entrevista especial',
      admiteAgruparEtapas: true,
    });
    await mockApiDeFasesCanonicas(page, [fase]);
    await editar(page, 'ENTREVISTA_ESPECIAL');

    await expect(grupoDoAgrupamento(page)).toBeVisible();
    await expect(grupoDoPedidoDeReenvio(page)).toBeVisible();
    await expect(grupoDoAgrupamento(page)).not.toContainText(/AVALIACAO/);
    await expect(grupoDoPedidoDeReenvio(page)).not.toContainText(/HOMOLOGACAO_INSCRICOES|RECURSOS/);
  });

  test('o valor lido dos sinalizadores volta no comando de atualização', async ({ page }) => {
    const fase = faseCanonica({
      agrupaEtapas: true,
      permitePedidoDeReenvio: true,
      admiteAgruparEtapas: true,
    });
    const atualizacoes = await mockApiDeFasesCanonicas(page, [fase]);
    await editar(page, fase.codigo);
    await page.getByRole('button', { name: 'Salvar tipo de fase' }).click();

    await expect.poll(() => atualizacoes.length).toBe(1);
    expect(atualizacoes).toEqual([
      {
        id: fase.id,
        nome: 'Avaliação',
        descricao: null,
        unidadeSugeridaId: null,
        baseLegal: null,
        agrupaEtapas: true,
        permitePedidoDeReenvio: true,
        coletaInscricao: false,
        coletaSolicitacaoIsencao: false,
        organizadaEmChamadas: false,
        origemData: 'NO_EDITAL',
      },
    ]);
  });

  test('o formulário com os dois grupos não tem violação WCAG A e AA', async ({ page }) => {
    const fase = faseCanonica({ admiteAgruparEtapas: true });
    await mockApiDeFasesCanonicas(page, [fase]);
    await editar(page, fase.codigo);

    expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
