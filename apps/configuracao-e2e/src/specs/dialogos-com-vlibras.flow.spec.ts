import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirVlibras,
  acionarPeloInteragir,
  acompanharArquivosDoVlibras,
  botaoInteragirDoVlibras,
  conferirTraducaoDoTexto,
  prepararVlibras,
} from '@uniplus/shared-e2e';
import {
  mockApi,
  novo,
  preencherCadastro,
  remover,
  titulo,
} from '../support/escritas-das-condicoes-de-atendimento';
import { mockarTiposDeBanca, TIPO_ENTREVISTA } from '../support/api-dos-tipos-de-banca';
import { campo } from '../support/passos-de-cadastro-simples';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

/**
 * Com o painel do VLibras aberto, o plugin captura o clique dos botões da página e oferece
 * «Interagir». Dentro de um diálogo, onde o «Interagir» fica inalcançável, o clique só pede a
 * tradução do texto: botões, rótulos e caixas continuam agindo.
 */

async function abrirCondicoesComVlibras(page: Page): Promise<() => void> {
  const { liberar } = await mockApi(page, [{ status: 204 }], 'sem-o-item');
  await page.goto('/condicoes-atendimento');
  await abrirVlibras(page, titulo(page));
  return liberar;
}

async function abrirConfirmacaoDeRemocao(page: Page): Promise<Locator> {
  await acionarPeloInteragir(page, remover(page));
  const dialogo = page.getByRole('dialog', { name: /^Remover condição de atendimento/ });
  await expect(dialogo).toBeVisible();
  return dialogo;
}

async function conferirCamposDoFormulario(page: Page, formulario: Locator): Promise<void> {
  await conferirTraducaoDoTexto(page, formulario.getByText('Nome', { exact: true }));
  await expect(campo(formulario, 'nome')).toBeFocused();
  await preencherCadastro(formulario);
  await expect(campo(formulario, 'codigo')).toHaveValue('DISLEXIA');
}

/** O método do pedido que o clique no botão fez sair. */
async function metodoEnviadoPeloClique(page: Page, botao: Locator): Promise<string> {
  const envio = page.waitForRequest((pedido) =>
    ['POST', 'PUT', 'DELETE'].includes(pedido.method()),
  );
  await botao.click();
  return (await envio).method();
}

async function abrirTipoDeBancaComVlibras(page: Page): Promise<Locator> {
  await page.goto('/tipos-banca');
  await abrirVlibras(page, page.getByRole('heading', { level: 2 }).first());
  const nome = `Editar tipo de banca ${TIPO_ENTREVISTA.codigo.rotulo}`;
  await acionarPeloInteragir(page, page.getByRole('button', { name: nome, exact: true }));
  const formulario = page.getByRole('dialog', { name: 'Formulário de tipo de banca' });
  await expect(formulario.locator('#cfg-papel')).toHaveValue(/\w/);
  return formulario;
}

test.describe('Diálogos com o VLibras aberto', () => {
  test.beforeEach(async ({ page }) => {
    test.slow();
    await mockConfiguracaoRuntimeConfig(page);
    await prepararVlibras(page);
  });

  test('a confirmação de remoção responde ao clique e o título segue traduzível', async ({
    page,
  }) => {
    const arquivos = acompanharArquivosDoVlibras(page);
    const liberar = await abrirCondicoesComVlibras(page);
    const dialogo = await abrirConfirmacaoDeRemocao(page);
    await conferirTraducaoDoTexto(page, dialogo.getByRole('heading'));

    const confirmar = dialogo.getByTestId('confirm-dialog-confirm');
    expect(await metodoEnviadoPeloClique(page, confirmar)).toBe('DELETE');

    await expect(botaoInteragirDoVlibras(page)).toBeHidden();
    liberar();
    await expect(dialogo).toBeHidden();
    expect(arquivos).toEqual(['vlibras-plugin.js?v=2', 'vlibras-plugin.chunk.js?v=2']);
  });

  test.describe('com o botão de criar fora do alcance do painel', () => {
    // O painel fica no meio da altura: na tela alta, ele não cobre «Nova condição».
    test.use({ viewport: { width: 1920, height: 1440 } });

    test('o formulário com campos aceita rótulo, preenchimento e envio', async ({ page }) => {
      await abrirCondicoesComVlibras(page);
      await acionarPeloInteragir(page, novo(page));
      const formulario = page.getByRole('dialog', {
        name: 'Formulário da condição de atendimento',
      });

      await conferirCamposDoFormulario(page, formulario);

      const salvar = formulario.locator('button[type="submit"]');
      expect(await metodoEnviadoPeloClique(page, salvar)).toBe('POST');
      await expect(botaoInteragirDoVlibras(page)).toBeHidden();
    });
  });

  test('a dica é traduzida e o rótulo marca a caixa uma vez, com o valor no envio', async ({
    page,
  }) => {
    const escritas = await mockarTiposDeBanca(page, [TIPO_ENTREVISTA]);
    const formulario = await abrirTipoDeBancaComVlibras(page);
    await conferirTraducaoDoTexto(page, formulario.getByText('Imutável após criação.'));

    await formulario.getByText('Exige duas ou mais bancas', { exact: true }).click();

    await expect(
      formulario.getByRole('checkbox', { name: 'Exige duas ou mais bancas' }),
    ).toBeChecked();
    const salvar = formulario.locator('button[type="submit"]');
    expect(await metodoEnviadoPeloClique(page, salvar)).toBe('PUT');
    await expect.poll(() => escritas.envios[0]?.corpo['exigeDuasOuMaisBancas']).toBe(true);
  });
});
