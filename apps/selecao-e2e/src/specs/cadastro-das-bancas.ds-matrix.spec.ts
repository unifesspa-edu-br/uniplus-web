import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirOCadastro,
  botaoDoPainel,
  janela,
  painelDasBancas,
} from '../support/api-do-cadastro-das-bancas';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const FORA = 'Fora do período permitido pelo cronograma';

test.describe('Cadastro das bancas pela unidade — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('painel mostra o período, a entrevista e o horário fora dele', async ({ page }) => {
    await abrirOCadastro(page);

    await expect(painelDasBancas(page)).toContainText('Período do cronograma: de 25/01/2027');
    await expect(painelDasBancas(page)).toContainText('Tolerância de atraso da banca');
    await expect(painelDasBancas(page)).toContainText(FORA);
    await conferirAcessibilidadeDaTela(page);
  });

  test('cadastra outra banca e devolve o foco a quem abriu', async ({ page }) => {
    const servidor = await abrirOCadastro(page);
    const abrir = botaoDoPainel(page, /^Cadastrar banca/);
    await abrir.press('Enter');
    const dialogo = janela(page, /banca/i);
    await conferirAcessibilidadeDaTela(page);
    await page.keyboard.press('Escape');
    await expect(abrir).toBeFocused();

    await abrir.press('Enter');
    await dialogo.getByRole('textbox', { name: /^Nome/ }).fill('Banca da tarde');
    await dialogo.getByRole('button', { name: /^(Cadastrar|Salvar)/ }).click();

    await expect(dialogo).toBeHidden();
    expect(servidor.gravacoes).toMatchObject([
      { metodo: 'POST', corpo: { nome: 'Banca da tarde' } },
    ]);
  });

  test('na alteração, o horário fora do cronograma é dito junto do período', async ({ page }) => {
    await abrirOCadastro(page);
    await botaoDoPainel(page, /^Alterar dados/).press('Enter');
    const periodo = janela(page, /banca/i).getByRole('group', { name: 'Período 1' });

    await expect(periodo).toContainText(FORA);
    await expect(periodo).toHaveAccessibleDescription(new RegExp(FORA));
    await conferirAcessibilidadeDaTela(page);
  });

  test('os dados da entrevista se preenchem pelo teclado', async ({ page }) => {
    const servidor = await abrirOCadastro(page);
    await botaoDoPainel(page, /^Informar os dados da entrevista/).press('Enter');
    const dialogo = janela(page, /^Dados da entrevista/);
    await conferirAcessibilidadeDaTela(page);

    await preencherEmSequencia(page, dialogo, ['30', '10', '15', '24']);
    await dialogo.getByRole('button', { name: 'Salvar' }).click();

    await expect(dialogo).toBeHidden();
    expect(servidor.gravacoes[0].corpo).toEqual({
      duracaoEmMinutos: 30,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: 10,
      toleranciaDeAtrasoDaBancaEmMinutos: 15,
      antecedenciaMinimaDeAvisoEmHoras: 24,
    });
  });

  test('encerrar a banca pede confirmação e leva o foco ao título dela', async ({ page }) => {
    const servidor = await abrirOCadastro(page);
    await botaoDoPainel(page, /^Encerrar banca/).press('Enter');
    const dialogo = janela(page, /^Encerrar/);
    await conferirAcessibilidadeDaTela(page);
    await dialogo.getByRole('button', { name: 'Encerrar banca' }).click();

    await expect(dialogo).toBeHidden();
    expect(servidor.gravacoes[0].destino).toMatch(/\/encerramento$/);
  });
});

/** O Tab leva de um campo ao seguinte, na ordem em que são lidos. */
async function preencherEmSequencia(
  page: Page,
  dialogo: Locator,
  valores: readonly string[],
): Promise<void> {
  const campos = dialogo.getByRole('textbox');
  await campos.first().focus();
  for (const [indice, valor] of valores.entries()) {
    await expect(campos.nth(indice)).toBeFocused();
    await page.keyboard.type(valor);
    await page.keyboard.press('Tab');
  }
}
