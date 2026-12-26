import { expect, test, type Locator, type Page } from '@playwright/test';
import { LAUDO, SECAO_DE_DOCUMENTOS } from '../support/documentos-da-convocacao-simulados';
import {
  conferirAcessibilidadeELargura,
  prepararAparelho,
  responderNaUltimaSecao,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';
import {
  abrirFormularioComVinculoPendente,
  abrirFormularioComVinculoVerificado,
  abrirFormularioSemDocumentoEComVinculoPendente,
  DETALHE_DA_RECUSA,
  DOCUMENTO_QUE_FALTA,
  REQUERIMENTO,
  TITULO_DA_RECUSA,
} from '../support/vinculo-da-convocacao-simulado';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const PENDENTE =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Você pode continuar preenchendo. Se algum documento obrigatório depender dessa resposta, o envio só será aceito depois da verificação: use «Verificar de novo».';
const COM_VINCULO =
  'Você tem vínculo ativo de graduação na Unifesspa, conforme verificação de 02/02/2027. Veja na lista de documentos o que o edital pede nesse caso.';
const SEM_VINCULO =
  'Verificação concluída. Não encontramos vínculo ativo de graduação na Unifesspa.';

test.use({ timezoneId: 'Asia/Tokyo' });

const aviso = (page: Page): Locator =>
  page.getByRole('group', { name: 'Vínculo de graduação', exact: true });
const botao = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });
const resultadoDoEnvio = (page: Page): Locator =>
  page.getByRole('group', { name: 'Resultado do envio' });
/** O nome do controle de anexar termina dizendo que o documento é obrigatório. */
const anexoObrigatorio = (page: Page, documento: string): Locator =>
  page.getByRole('button', { name: new RegExp(`^Enviar ${documento}.*\\(obrigatório\\)`) });

async function irAosDocumentos(page: Page): Promise<void> {
  const ate = TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS);
  for (const secao of TITULOS_DAS_SECOES.slice(1, ate + 1))
    await botao(page, `Avançar para ${secao}`).click();
}

/** O botão do aviso fica antes dos campos: volta com Shift+Tab até ele. */
async function voltarComShiftTabAte(page: Page, alvo: Locator): Promise<void> {
  await expect(async () => {
    await page.keyboard.press('Shift+Tab');
    await expect(alvo).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 20_000 });
}

test('com vínculo, avisa e pede o requerimento entre os documentos obrigatórios, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioComVinculoVerificado(page, 'COM_VINCULO');

  await expect(aviso(page)).toContainText(COM_VINCULO);
  await expect(botao(page, 'Verificar de novo')).toHaveCount(0);
  await irAosDocumentos(page);
  await expect(anexoObrigatorio(page, LAUDO)).toBeVisible();
  await expect(anexoObrigatorio(page, REQUERIMENTO)).toBeVisible();
  await conferirAcessibilidadeELargura(page);
  expect(guardado.consultas).toBe(0);
});

test('sem vínculo desde o início, não fala em vínculo nem pede a verificação', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioComVinculoVerificado(page, 'SEM_VINCULO');

  await irAosDocumentos(page);
  await expect(anexoObrigatorio(page, LAUDO)).toBeVisible();
  await expect(aviso(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByText(/vínculo|requerimento/i)).toHaveCount(0);
  expect(guardado.consultas).toBe(0);
});

test('pendente, recusa o envio até verificar de novo, sem perder o que foi digitado, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioComVinculoPendente(page);
  const verificarDeNovo = aviso(page).getByRole('button', { name: 'Verificar de novo' });

  await expect(aviso(page)).toContainText(PENDENTE);
  await expect(verificarDeNovo).toBeVisible();
  expect(guardado.consultas).toBe(1);
  await conferirAcessibilidadeELargura(page);

  await responderNaUltimaSecao(page, 'Resposta de exemplo');
  await botao(page, 'Salvar rascunho').click();
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible();
  await botao(page, 'Enviar formulário').click();

  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText(TITULO_DA_RECUSA);
  await expect(resultadoDoEnvio(page)).toContainText(DETALHE_DA_RECUSA);
  expect(guardado.enviados).toEqual([]);
  expect(guardado.consultas).toBe(1);
  await conferirAcessibilidadeELargura(page);

  await respostaFinal(page).fill('Resposta ainda não salva');
  guardado.situacao = 'SEM_VINCULO';
  await voltarComShiftTabAte(page, verificarDeNovo);
  await page.keyboard.press('Enter');

  await expect(aviso(page)).toContainText(SEM_VINCULO);
  await expect(verificarDeNovo).toHaveCount(0);
  await expect(aviso(page)).toBeFocused();
  await expect(respostaFinal(page)).toHaveValue('Resposta ainda não salva');
  expect(guardado.consultas).toBe(2);

  await botao(page, 'Enviar formulário').click();
  await expect(resultadoDoEnvio(page)).toContainText('Recebemos o seu formulário');
  expect(guardado.enviados).toMatchObject([
    { respostas: { RESPOSTA_FINAL: 'Resposta ainda não salva' } },
  ]);
});

test('pendente e sem um documento, mostra as duas recusas e ainda deixa verificar de novo', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioSemDocumentoEComVinculoPendente(page);
  const verificarDeNovo = aviso(page).getByRole('button', { name: 'Verificar de novo' });
  await expect(aviso(page)).toContainText(PENDENTE);

  await responderNaUltimaSecao(page, 'Resposta de exemplo');
  await botao(page, 'Enviar formulário').click();

  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText('O formulário não foi enviado');
  await expect(resultadoDoEnvio(page)).toContainText(DETALHE_DA_RECUSA);
  await expect(resultadoDoEnvio(page)).toContainText(`${LAUDO}: ${DOCUMENTO_QUE_FALTA}`);
  expect(guardado.consultas).toBe(1);

  await verificarDeNovo.click();
  await expect.poll(() => guardado.consultas).toBe(2);
  await expect(aviso(page)).toContainText(PENDENTE);
});
