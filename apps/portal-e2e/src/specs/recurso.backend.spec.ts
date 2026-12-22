import { expect, type Page, test } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import {
  criarProcessoDeRecurso,
  HA_ROTEIRO_DO_RECURSO,
  type ProcessoDeRecurso,
} from '../support/processo-de-recurso';
import {
  botaoDeEnviar,
  campoDaJustificativa,
  conferirSemRolagemHorizontal,
  conferirSemViolacaoDeAcessibilidade,
  tabularAte,
} from '../support/recurso-na-tela';

const PARAGRAFOS =
  'Peço a revisão da classificação.\n\nA nota da redação não confere com o boletim.';
const PARAGRAFOS_ALTERADOS = `${PARAGRAFOS}\n\nAcrescento o pedido de recontagem.`;

/** Emoji conta dois caracteres e quebra de linha conta um, na tela e no servidor. */
const COMECO_COM_EMOJI = 'Nota \u{1F600}\n\n';
/** O texto com o tamanho pedido pela regra, entre espaços e quebras que ela não conta. */
const textoDoTamanho = (tamanho: number): string =>
  `  \n${COMECO_COM_EMOJI}${'x'.repeat(tamanho - COMECO_COM_EMOJI.length)}\n `;

const enderecoDoRecurso = ({ processoId, prazoId }: ProcessoDeRecurso) =>
  `/inscricao/${processoId}/recursos/${prazoId}`;

async function entrarComo(page: Page, usuario: string, caminho: string): Promise<void> {
  await page.goto(caminho);
  await keycloakLogin(page, usuario, SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`${caminho}$`),
  });
}

async function marcarAClassificacao(page: Page): Promise<void> {
  const caixa = page.getByRole('checkbox', { name: /Classificação/ });
  if (!(await caixa.isChecked())) {
    await page
      .locator('label')
      .filter({ hasText: /Classificação/ })
      .click();
  }
  await expect(caixa).toBeChecked();
}

async function enviar(page: Page): Promise<void> {
  await tabularAte(page, botaoDeEnviar(page));
  await page.keyboard.press('Enter');
}

async function conferirComprovante(page: Page, versao: number, texto: string): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`/versoes/${versao}$`));
  await expect(page.getByRole('heading', { name: 'Comprovante do recurso' })).toBeVisible();
  for (const paragrafo of texto.split('\n\n')) {
    await expect(page.getByRole('main')).toContainText(paragrafo);
  }
  const resposta = page.getByText(texto.split('\n\n')[0]);
  await expect(resposta).toHaveCSS('white-space', 'pre-line');
  await page.emulateMedia({ media: 'print' });
  await expect(resposta).toHaveCSS('white-space', 'pre-line');
  await page.emulateMedia({ media: null });
}

async function apresentar(page: Page, texto: string): Promise<void> {
  await marcarAClassificacao(page);
  await campoDaJustificativa(page).fill(texto);
  await enviar(page);
}

test.describe('recurso contra a API real', () => {
  test.skip(
    !HA_ROTEIRO_DO_RECURSO,
    'Precisa do roteiro que publica o processo com prazo de recurso.',
  );

  let aberto: ProcessoDeRecurso;
  let encerrado: ProcessoDeRecurso;

  test.beforeAll(() => {
    test.setTimeout(15 * 60_000);
    aberto = criarProcessoDeRecurso({
      identificador: 'psm-2027-recurso-aberto',
      nome: 'Processo de teste do recurso (prazo aberto)',
      prazo: 'aberto',
      pessoas: 'fernanda.drumond kevin.carvalho',
    });
    encerrado = criarProcessoDeRecurso({
      identificador: 'psm-2027-recurso-encerrado',
      nome: 'Processo de teste do recurso (prazo encerrado)',
      prazo: 'encerrado',
      pessoas: 'fernanda.drumond',
    });
  });

  test('apresenta com parágrafos, troca no prazo, consulta e comprovante', async ({ page }) => {
    await entrarComo(page, 'fernanda.drumond', enderecoDoRecurso(aberto));
    await apresentar(page, PARAGRAFOS);
    await conferirComprovante(page, 1, PARAGRAFOS);

    await page.goto(enderecoDoRecurso(aberto));
    await expect(campoDaJustificativa(page)).toHaveValue(PARAGRAFOS);
    await campoDaJustificativa(page).fill(PARAGRAFOS_ALTERADOS);
    await enviar(page);
    await conferirComprovante(page, 2, PARAGRAFOS_ALTERADOS);
    await conferirSemViolacaoDeAcessibilidade(page);
  });

  for (const [limite, tamanho, restantes] of [
    ['mínimo', 20, '4.980'],
    ['máximo', 5000, '0'],
  ] as const) {
    test(`o servidor aceita o texto que a tela conta no ${limite}`, async ({ page }) => {
      await entrarComo(page, 'fernanda.drumond', enderecoDoRecurso(aberto));
      await marcarAClassificacao(page);
      await campoDaJustificativa(page).fill(textoDoTamanho(tamanho));
      await expect(page.getByText(`Caracteres restantes: ${restantes} de 5.000.`)).toBeVisible();
      await enviar(page);
      await expect(page).toHaveURL(/\/versoes\/\d+$/);
    });
  }

  test('a segunda aba com versão antiga é recusada e não perde o texto', async ({
    page,
    context,
  }) => {
    await entrarComo(page, 'kevin.carvalho', enderecoDoRecurso(aberto));
    await apresentar(page, PARAGRAFOS);
    await expect(page).toHaveURL(/\/versoes\/1$/);
    await page.goto(enderecoDoRecurso(aberto));
    await expect(campoDaJustificativa(page)).toHaveValue(PARAGRAFOS);

    const outra = await context.newPage();
    // A sessão é a do navegador: a segunda aba abre sem pedir a senha de novo.
    await outra.goto(enderecoDoRecurso(aberto));
    await campoDaJustificativa(outra).fill(PARAGRAFOS_ALTERADOS);
    await enviar(outra);
    await expect(outra).toHaveURL(/\/versoes\/2$/);

    const meuTexto = `${PARAGRAFOS}\n\nTexto da primeira aba.`;
    await campoDaJustificativa(page).fill(meuTexto);
    await enviar(page);
    await expect(page.getByRole('main')).toContainText('Outra aba enviou a versão 2.');
    await expect(page).toHaveURL(new RegExp(`${enderecoDoRecurso(aberto)}$`));
    await expect(campoDaJustificativa(page)).toHaveValue(meuTexto);
    await enviar(page);
    await conferirComprovante(page, 3, meuTexto);
  });

  test('com o prazo encerrado, a tela explica e não oferece o envio', async ({ page }) => {
    await entrarComo(page, 'fernanda.drumond', enderecoDoRecurso(encerrado));
    await expect(page.getByRole('main')).toContainText('terminou');
    await expect(botaoDeEnviar(page)).toHaveCount(0);
    await conferirSemRolagemHorizontal(page);
    await conferirSemViolacaoDeAcessibilidade(page);
  });
});
