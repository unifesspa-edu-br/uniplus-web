import { expect, test, type Locator, type Page } from '@playwright/test';
import { abrirFormularioQueEnvia } from '../support/envio-da-convocacao-simulado';
import {
  conferirAcessibilidadeELargura,
  irAUltimaSecao,
  prepararAparelho,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { conferirTelaEstreita } from '../support/leiaute-do-comprovante';
import {
  FormularioComOrdemNoComprovante,
  GRUPO_DA_FAMILIA,
  PERGUNTA_0,
  PERGUNTA_2,
} from '../support/ordem-do-comprovante-simulada';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const SEQUENCIA_ESPERADA = [
  PERGUNTA_0,
  GRUPO_DA_FAMILIA,
  'Você',
  'Renda',
  'Integrante 1',
  'Renda',
  PERGUNTA_2,
];

async function abrirOComprovante(page: Page): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioQueEnvia(page, new FormularioComOrdemNoComprovante());
  await irAUltimaSecao(page);
  await respostaFinal(page).fill('Resposta de exemplo');
  await page.getByRole('button', { name: 'Enviar formulário', exact: true }).click();
  await page.getByRole('link', { name: 'Ver o comprovante deste envio' }).click();
  await expect(page).toHaveURL(/\/formularios\/HABILITACAO\/comprovantes\/1$/);
}

function secaoDosDados(page: Page): Locator {
  return page
    .getByRole('heading', { level: 3, name: 'Dados do candidato', exact: true })
    .locator('..');
}

async function sequenciaDaSecao(secao: Locator): Promise<string[]> {
  const textos = await secao.locator('dt, h4, h5').allTextContents();
  return textos.map((texto) => texto.trim());
}

async function topoDe(alvo: Locator): Promise<number> {
  const caixa = await alvo.boundingBox();
  return caixa?.y ?? Number.NaN;
}

async function conferirPosicaoVertical(
  pergunta0: Locator,
  tituloDoGrupo: Locator,
  pergunta2: Locator,
): Promise<void> {
  const [topo0, topoDoGrupo, topo2] = await Promise.all([
    topoDe(pergunta0),
    topoDe(tituloDoGrupo),
    topoDe(pergunta2),
  ]);
  expect(topo0).toBeLessThan(topoDoGrupo);
  expect(topoDoGrupo).toBeLessThan(topo2);
}

test('o comprovante segue a ordem configurada entre perguntas e grupos, na tela e no papel', async ({
  page,
}) => {
  await abrirOComprovante(page);
  const secao = secaoDosDados(page);
  const pergunta0 = secao.locator('dt', { hasText: PERGUNTA_0 });
  const tituloDoGrupo = secao.getByRole('heading', { level: 4, name: GRUPO_DA_FAMILIA });
  const pergunta2 = secao.locator('dt', { hasText: PERGUNTA_2 });

  expect(await sequenciaDaSecao(secao)).toEqual(SEQUENCIA_ESPERADA);
  await conferirPosicaoVertical(pergunta0, tituloDoGrupo, pergunta2);
  await conferirAcessibilidadeELargura(page);
  await conferirTelaEstreita(page);

  await page.emulateMedia({ media: 'print' });
  expect(await sequenciaDaSecao(secao)).toEqual(SEQUENCIA_ESPERADA);
  await expect(pergunta0).toBeVisible();
  await expect(tituloDoGrupo).toBeVisible();
  await expect(pergunta2).toBeVisible();
  await conferirPosicaoVertical(pergunta0, tituloDoGrupo, pergunta2);
  const listaDepoisDoGrupo = secao.locator('ui-secao-de-documento + insc-itens-do-comprovante');
  await expect(listaDepoisDoGrupo).toHaveCount(1);
  const margem = await listaDepoisDoGrupo.evaluate((elemento) =>
    Number.parseFloat(getComputedStyle(elemento).marginBlockStart),
  );
  expect(margem).toBeGreaterThan(0);
});
