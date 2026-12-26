import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirFormularioComDocumentos,
  DECLARACAO,
  FormularioComDocumentos,
  FormularioComDocumentoSemDecisao,
  MOTIVO_SEM_DECISAO,
  recusarOEnvioPelaDeclaracao,
  RESPOSTA_QUE_DISPENSA_A_DECLARACAO,
  RESPOSTA_QUE_PEDE_A_DECLARACAO,
} from '../support/documentos-da-convocacao-simulados';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
  respostaFinal,
  responderNaUltimaSecao,
} from '../support/formulario-da-convocacao-na-tela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';

const resultadoDoEnvio = (page: Page): Locator =>
  page.getByRole('group', { name: 'Resultado do envio' });
const itemDoResumo = (page: Page): Locator =>
  resultadoDoEnvio(page).getByRole('button', { name: MOTIVO_SEM_DECISAO });
const juntoDaDeclaracao = (page: Page): Locator =>
  page.locator(`[data-campo="documentos.exigencia-${DECLARACAO}"].field__error`);

async function enviarRecusado(page: Page): Promise<void> {
  await recusarOEnvioPelaDeclaracao(page);
  await responderNaUltimaSecao(page, 'Resposta de exemplo');
  await page.getByRole('button', { name: 'Enviar formulário', exact: true }).click();
  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText(MOTIVO_SEM_DECISAO);
}

test('a recusa por um documento sem decisão leva a ele e sai com a resposta, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = new FormularioComDocumentoSemDecisao().comOLaudoEnviado();
  await abrirFormularioComDocumentos(page, [], guardado);
  await enviarRecusado(page);
  await conferirAcessibilidadeELargura(page);

  await avancarComTabAte(page, itemDoResumo(page));
  await page.keyboard.press('Enter');
  await expect(juntoDaDeclaracao(page)).toBeFocused();
  await expect(juntoDaDeclaracao(page)).toHaveText(MOTIVO_SEM_DECISAO);
  await conferirAcessibilidadeELargura(page);

  // A recusa levou à seção dos documentos, a penúltima: falta só um avanço.
  await page.getByRole('button', { name: `Avançar para ${TITULOS_DAS_SECOES.at(-1)}` }).click();
  await respostaFinal(page).fill(RESPOSTA_QUE_DISPENSA_A_DECLARACAO);
  await expect(page.getByText(MOTIVO_SEM_DECISAO)).toHaveCount(0);
  await expect(resultadoDoEnvio(page)).toHaveCount(0);
});

test('a recusa por um documento fora da lista é geral até ele aparecer, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioComDocumentos(page, [], new FormularioComDocumentos().comOLaudoEnviado());
  await enviarRecusado(page);
  await expect(itemDoResumo(page)).toHaveCount(0);
  await conferirAcessibilidadeELargura(page);

  await respostaFinal(page).fill(RESPOSTA_QUE_PEDE_A_DECLARACAO);

  await expect(itemDoResumo(page)).toContainText(DECLARACAO);
  await expect(respostaFinal(page)).toBeFocused();
  await conferirAcessibilidadeELargura(page);
});
