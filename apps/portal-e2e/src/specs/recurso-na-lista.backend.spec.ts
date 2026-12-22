import { expect, type Locator, type Page, test } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import {
  criarProcessoDeRecurso,
  HA_ROTEIRO_DO_RECURSO,
  type ProcessoDeRecurso,
} from '../support/processo-de-recurso';
import {
  conferirSemRolagemHorizontal,
  conferirSemViolacaoDeAcessibilidade,
  tabularAte,
} from '../support/recurso-na-tela';

const LISTA = '/inscricao';
const UM_DIA = 24 * 60 * 60 * 1000;
/** O segundo prazo termina 2 minutos depois do roteiro; a folga cobre a entrada e a nova consulta. */
const PRAZO_ATE_O_FIM_DO_SEGUNDO = 5 * 60_000;

async function abrirALista(page: Page): Promise<void> {
  await page.goto(LISTA);
  await keycloakLogin(page, 'fernanda.drumond', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`${LISTA}$`),
  });
}

function acaoDoRecurso(page: Page, { nome }: ProcessoDeRecurso): Locator {
  const literal = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.getByRole('link', {
    name: new RegExp(`^(Apresentar|Alterar) recurso: .*inscrição em ${literal}$`),
  });
}

test.describe('acesso ao recurso na lista, contra a API real', () => {
  test.skip(
    !HA_ROTEIRO_DO_RECURSO,
    'Precisa do roteiro que publica o processo com prazo de recurso.',
  );

  let aberto: ProcessoDeRecurso;

  test.beforeAll(() => {
    test.setTimeout(10 * 60_000);
    aberto = criarProcessoDeRecurso({
      identificador: 'psm-2027-recurso-lista',
      nome: 'Processo de teste do recurso (lista)',
      prazo: 'aberto',
      pessoas: 'fernanda.drumond',
    });
  });

  test('mostra o prazo e leva ao recurso só pelo teclado, a 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await abrirALista(page);
    await expect(acaoDoRecurso(page, aberto)).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await conferirSemViolacaoDeAcessibilidade(page);
    await tabularAte(page, acaoDoRecurso(page, aberto));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/recursos/${aberto.prazoId}$`));
  });

  test('com o relógio do navegador adiantado, vale o que a API diz', async ({ page }) => {
    await page.clock.install({ time: new Date(Date.now() + 3 * UM_DIA) });
    await abrirALista(page);
    await expect(acaoDoRecurso(page, aberto)).toBeVisible();

    const novaConsulta = page.waitForResponse((resposta) =>
      resposta.url().endsWith(`/${aberto.processoId}/inscricao/recursos`),
    );
    await page.clock.fastForward('01:00');
    expect((await novaConsulta).ok()).toBe(true);
    await expect(acaoDoRecurso(page, aberto)).toBeVisible();
  });

  test('com dois prazos, o fim de um é anunciado e o outro continua aberto', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    const doisPrazos = criarProcessoDeRecurso({
      identificador: 'psm-2027-recurso-dois-prazos',
      nome: 'Processo de teste do recurso (dois prazos)',
      prazo: 'aberto',
      segundoPrazo: '2 minutes',
      pessoas: 'fernanda.drumond',
    });
    await abrirALista(page);
    await expect(acaoDoRecurso(page, doisPrazos)).toHaveCount(2);
    const nomes = await acaoDoRecurso(page, doisPrazos).allTextContents();
    expect(new Set(nomes).size).toBe(2);

    const fimAnunciado = `Prazo de recurso terminado na inscrição em ${doisPrazos.nome}:`;
    await expect(page.getByText(fimAnunciado)).toBeAttached({
      timeout: PRAZO_ATE_O_FIM_DO_SEGUNDO,
    });
    await expect(acaoDoRecurso(page, doisPrazos)).toHaveCount(1);
  });
});
