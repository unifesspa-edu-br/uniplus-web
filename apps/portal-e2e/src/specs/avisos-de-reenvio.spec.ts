import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirFormularioEmAnalise,
  abrirListaComPedidos,
  RECUSA_PELA_ANALISE,
} from '../support/avisos-de-reenvio-simulados';
import { CURSO_DE_NOME_LONGO } from '../support/convocacao-simulada';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
  prepararAparelho,
  responderNaUltimaSecao,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { CONVOCACAO_SIMULADA } from '../support/minhas-inscricoes-simuladas';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const VER_OS_PEDIDOS = 'Ver os pedidos de reenvio';
const RESPOSTA = 'Resposta que não pode se perder';

test.use({ timezoneId: 'Asia/Tokyo' });

const linkDaLista = (page: Page): Locator =>
  page.getByRole('link', {
    name: `${VER_OS_PEDIDOS} da 1ª chamada, ${CURSO_DE_NOME_LONGO}`,
    exact: true,
  });
const linkDaConsulta = (page: Page): Locator =>
  page.getByRole('link', {
    name: `${VER_OS_PEDIDOS} da 2ª chamada, ${CONVOCACAO_SIMULADA.nomeDoCurso}`,
    exact: true,
  });
const avisoDoFormulario = (page: Page): Locator =>
  page.locator('ui-alert').filter({ hasText: 'Há itens para corrigir' });
const resultadoDoEnvio = (page: Page): Locator =>
  page.getByRole('group', { name: 'Resultado do envio' });

async function abrirPeloTeclado(page: Page, link: Locator): Promise<void> {
  await avancarComTabAte(page, link);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    new RegExp(`/convocacoes/${CONVOCACAO_SIMULADA.id}/pedidos-de-reenvio$`),
  );
  await expect(
    page.getByRole('heading', { level: 1, name: 'Conferência do que você enviou' }),
  ).toBeFocused();
}

test('a lista diz quantos itens corrigir e leva aos pedidos só pelo teclado, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirListaComPedidos(page);

  await expect(
    page.getByText('Há 2 itens para corrigir no formulário', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('ptl-inscricao-lista > ui-regiao-de-aviso')).toHaveText(
    'Inscrição em Processo de teste: você foi convocado para a habilitação. Há 2 itens para corrigir no formulário.',
  );
  await expect(linkDaConsulta(page)).toBeVisible();
  await conferirAcessibilidadeELargura(page);
  await abrirPeloTeclado(page, linkDaLista(page));
});

test('o formulário avisa, diz ao leitor de tela e leva aos pedidos só pelo teclado, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioEmAnalise(page, 1);

  await expect(avisoDoFormulario(page)).toContainText(
    'envie de novo até 04/02/2027, 18:00, horário de Belém.',
  );
  await expect(
    page.locator('ui-regiao-de-aviso').filter({ hasText: 'Há itens para corrigir.' }),
  ).toHaveCount(1);
  await conferirAcessibilidadeELargura(page);
  await abrirPeloTeclado(page, avisoDoFormulario(page).getByRole('link', { name: VER_OS_PEDIDOS }));
});

test('o envio recusado pela análise leva aos pedidos e conserva o que foi digitado, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioEmAnalise(page, 0);
  await expect(avisoDoFormulario(page)).toHaveCount(0);
  await responderNaUltimaSecao(page, RESPOSTA);
  guardado.itensPedidos = 1;
  await page.getByRole('button', { name: 'Enviar formulário', exact: true }).click();

  await expect(resultadoDoEnvio(page)).toBeFocused();
  await expect(resultadoDoEnvio(page)).toContainText(RECUSA_PELA_ANALISE);
  await expect(avisoDoFormulario(page)).toHaveCount(0);
  await expect(respostaFinal(page)).toHaveValue(RESPOSTA);
  await conferirAcessibilidadeELargura(page);

  await avancarComTabAte(page, resultadoDoEnvio(page).getByRole('link', { name: VER_OS_PEDIDOS }));
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: 'Sair do formulário?' });
  await dialogo.getByRole('button', { name: 'Continuar no formulário' }).click();
  await expect(respostaFinal(page)).toHaveValue(RESPOSTA);
});

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`o aviso da lista cabe em 320 px e é legível no tema ${tema}`, async ({ page }) => {
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await prepararAparelho(page, DURANTE_O_PRAZO);
    await abrirListaComPedidos(page);
    await conferirPreferenciaAplicada(page, preferencia);

    await expect(linkDaLista(page)).toBeVisible();
    await conferirAcessibilidadeELargura(page);
  });
}
