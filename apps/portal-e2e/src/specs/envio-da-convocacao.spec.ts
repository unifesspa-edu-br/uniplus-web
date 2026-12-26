import { expect, test, type Locator, type Page } from '@playwright/test';
import { conferirCpfDoTitular } from '../support/candidato-no-comprovante';
import {
  abrirFormularioQueEnvia,
  MOTIVO_DA_RECUSA,
  RESPOSTA_RECUSADA,
} from '../support/envio-da-convocacao-simulado';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  irASecaoSeguintePeloTeclado,
  irAUltimaSecao,
  prepararAparelho,
  responderNaUltimaSecao,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';
import { conferirLarguraDosCartoes, conferirTelaEstreita } from '../support/leiaute-do-comprovante';
import { PERSONA } from '../support/persona-da-inscricao';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';

test.use({ timezoneId: 'Asia/Tokyo' });

const botao = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });
const resultadoDoEnvio = (page: Page): Locator =>
  page.getByRole('group', { name: 'Resultado do envio' });
const linkDoComprovante = (page: Page): Locator =>
  resultadoDoEnvio(page).getByRole('link', { name: 'Ver o comprovante deste envio' });
const tituloDoComprovante = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Comprovante do formulário da convocação' });

async function enviarResposta(page: Page, resposta: string, nomeDoBotao: string): Promise<void> {
  await respostaFinal(page).fill(resposta);
  await botao(page, nomeDoBotao).click();
}

/** Envia duas vezes e abre o comprovante do segundo envio. */
async function abrirOSegundoComprovante(page: Page): Promise<void> {
  await abrirFormularioQueEnvia(page);
  await irAUltimaSecao(page);
  await enviarResposta(page, 'Primeira resposta', 'Enviar formulário');
  await expect(resultadoDoEnvio(page)).toBeFocused();
  await enviarResposta(page, 'Segunda resposta', 'Enviar as alterações');
  await expect(linkDoComprovante(page)).toHaveAttribute('href', /\/comprovantes\/2$/);
  await linkDoComprovante(page).click();
  await expect(tituloDoComprovante(page)).toBeFocused();
}

test('envia o formulário e abre o comprovante só pelo teclado, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioQueEnvia(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  for (const secao of TITULOS_DAS_SECOES.slice(1)) await irASecaoSeguintePeloTeclado(page, secao);
  await avancarComTabAte(page, respostaFinal(page));
  await page.keyboard.type('Resposta de exemplo');
  await avancarComTabAte(page, botao(page, 'Enviar formulário'));
  await page.keyboard.press('Enter');

  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText('Recebemos o seu formulário');
  await expect(resultadoDoEnvio(page)).toContainText('03/02/2027, 10:22, horário de Belém');
  expect(guardado.enviados).toMatchObject([
    { respostas: { RESPOSTA_FINAL: 'Resposta de exemplo' } },
  ]);
  await conferirAcessibilidadeELargura(page);

  await avancarComTabAte(page, linkDoComprovante(page));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/formularios\/HABILITACAO\/comprovantes\/1$/);
  await expect(tituloDoComprovante(page)).toBeFocused();
});

test('sem a resposta obrigatória não envia e leva a ela, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioQueEnvia(page);
  await irAUltimaSecao(page);
  await botao(page, 'Enviar formulário').click();

  await expect(respostaFinal(page)).toBeFocused();
  await expect(respostaFinal(page)).toHaveAttribute('aria-invalid', 'true');
  expect(guardado.enviados).toEqual([]);
  await conferirAcessibilidadeELargura(page);
});

test('a recusa da API leva à pergunta, e o envio corrigido é aceito, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioQueEnvia(page);
  await responderNaUltimaSecao(page, RESPOSTA_RECUSADA);
  await botao(page, 'Enviar formulário').click();

  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText(MOTIVO_DA_RECUSA);
  await conferirAcessibilidadeELargura(page);
  await avancarComTabAte(
    page,
    resultadoDoEnvio(page).getByRole('button', { name: MOTIVO_DA_RECUSA }),
  );
  await page.keyboard.press('Enter');
  await expect(respostaFinal(page)).toBeFocused();

  await enviarResposta(page, 'Resposta com mais detalhes', 'Enviar formulário');
  await expect(resultadoDoEnvio(page)).toContainText('Recebemos o seu formulário');
  expect(guardado.enviados).toHaveLength(1);
});

test('depois de enviado, não oferece rascunho, e sair com alteração pede confirmação', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  const guardado = await abrirFormularioQueEnvia(page);
  await responderNaUltimaSecao(page, 'Primeira resposta');
  await botao(page, 'Enviar formulário').click();

  await expect(botao(page, 'Enviar de novo')).toBeVisible();
  await expect(botao(page, 'Salvar rascunho')).toHaveCount(0);
  await respostaFinal(page).fill('Resposta não enviada');
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas inscrições' })
    .click();
  const dialogo = page.getByRole('dialog', { name: 'Sair do formulário?' });
  await dialogo.getByRole('button', { name: 'Continuar no formulário' }).click();

  await botao(page, 'Enviar as alterações').click();
  await expect(linkDoComprovante(page)).toHaveAttribute('href', /\/comprovantes\/2$/);
  expect(guardado.enviados.at(-1)).toMatchObject({
    respostas: { RESPOSTA_FINAL: 'Resposta não enviada' },
  });
});

test('o comprovante cabe em 320 px e abre com o CPF mascarado', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirOSegundoComprovante(page);
  await expect(page).toHaveURL(/\/comprovantes\/2$/);
  await conferirAcessibilidadeELargura(page);
  await page.getByText('Ver o código completo').click();
  await conferirTelaEstreita(page);
  await conferirLarguraDosCartoes(page);
  await conferirCpfDoTitular(page, PERSONA);
});

test('do comprovante se chega ao envio anterior, que diz que foi substituído', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirOSegundoComprovante(page);

  await page.getByRole('link', { name: /Envio anterior/ }).click();
  await expect(page).toHaveURL(/\/comprovantes\/1$/);
  await expect(page.getByText('Este envio foi substituído por um mais recente.')).toBeVisible();
  await conferirAcessibilidadeELargura(page);
});

test('no papel, as seções do comprovante ficam separadas', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  await abrirOSegundoComprovante(page);
  await page.emulateMedia({ media: 'print' });

  const secoes = page.locator('.documento__fragmento > ui-secao-de-documento');
  const margens = await secoes.evaluateAll((itens) =>
    itens.map((item) => Number.parseFloat(getComputedStyle(item).marginBlockStart)),
  );
  expect(margens.length).toBeGreaterThan(2);
  for (const margem of margens.slice(1)) expect(margem).toBeGreaterThan(0);
});
