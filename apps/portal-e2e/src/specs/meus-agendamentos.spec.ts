import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import type { FormaDaSessaoDto, SessaoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { keycloakLogin, resetPasswords } from '../support/keycloak-login';
import { simularMinhasInscricoes } from '../support/minhas-inscricoes-simuladas';
import {
  inscricaoEnviadaEm,
  simularSessoesDaBanca,
  type RespostaDasSessoes,
} from '../support/sessoes-da-banca-simuladas';

// Endereço público, que não muda: se o teste falhar por mudança dele, é a mudança que está errada.
const ENDERECO = '/meus-agendamentos';
const PAGINA = /^https?:\/\/[^/]+\/meus-agendamentos$/;
const SALA = 'https://salas.example.org/entrevista-ficticia';

const PROCESSO_A = { id: '01930000-0000-7000-8000-000000000001', nome: 'Processo fictício A' };
const PROCESSO_B = { id: '01930000-0000-7000-8000-000000000002', nome: 'Processo fictício B' };

const VIDEO = {
  codigo: 'VIDEOCONFERENCIA' as FormaDaSessaoDto['codigo'],
  rotulo: 'Videoconferência',
};

const COM_LINK: SessaoDaInscricaoDto = {
  nomeDaEtapa: 'Heteroidentificação',
  inicio: '2027-02-01T12:00:00+00:00',
  termino: '2027-02-01T13:00:00+00:00',
  forma: VIDEO,
  link: SALA,
};

const PRESENCIAL: SessaoDaInscricaoDto = {
  nomeDaEtapa: 'Avaliação biopsicossocial',
  inicio: '2027-02-03T17:00:00+00:00',
  termino: '2027-02-03T17:30:00+00:00',
  forma: { codigo: 'PRESENCIAL' as FormaDaSessaoDto['codigo'], rotulo: 'Presencial' },
  local: 'Prédio de exemplo, sala 1',
};

const SEM_LINK: SessaoDaInscricaoDto = {
  nomeDaEtapa: 'Entrevista',
  inicio: '2027-02-05T12:00:00+00:00',
  termino: '2027-02-05T12:30:00+00:00',
  forma: VIDEO,
};

const titulo = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Meus agendamentos' });

// Só o conteúdo da página: o menu e a moldura têm listas e avisos próprios.
const conteudo = (page: Page): Locator => page.locator('ptl-meus-agendamentos-page');
const sessoes = (page: Page): Locator => conteudo(page).getByRole('listitem');

async function entrar(page: Page, endereco: string): Promise<void> {
  await page.goto(endereco);
  await keycloakLogin(page, 'candidato', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/meus-agendamentos\/?(?:[?#]|$)/,
  });
  await expect(titulo(page)).toBeVisible();
}

/** Simula dois processos com inscrição enviada e o que cada um responde das sessões. */
async function simularDoisProcessos(
  page: Page,
  doA: () => RespostaDasSessoes,
  doB: () => RespostaDasSessoes,
): Promise<void> {
  await simularMinhasInscricoes(page, [
    inscricaoEnviadaEm(PROCESSO_A),
    inscricaoEnviadaEm(PROCESSO_B),
  ]);
  await simularSessoesDaBanca(page, PROCESSO_A.id, doA);
  await simularSessoesDaBanca(page, PROCESSO_B.id, doB);
}

async function focarComTab(page: Page, alvo: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    await page.keyboard.press('Tab');
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O alvo não recebeu o foco pela tecla Tab');
}

async function conferirAcessibilidadeA320px(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  const analise = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(analise.violations).toEqual([]);
}

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

for (const endereco of [ENDERECO, `${ENDERECO}/`]) {
  test(`sem sessão, ${endereco} passa pelo login e abre a página`, async ({ page }) => {
    await simularMinhasInscricoes(page, []);
    await entrar(page, endereco);

    await expect(page).toHaveURL(PAGINA);
    await expect(page).toHaveTitle('Meus agendamentos — Uni+');
    await expect(page.getByRole('main')).toContainText('Ainda não há sessão marcada.');
    const menu = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(menu.getByRole('link', { name: 'Meus agendamentos' })).toBeVisible();

    await page.reload();
    await expect(titulo(page)).toBeVisible();
    await expect(page).toHaveURL(PAGINA);
  });
}

test('sem sessão, a 320 px passa no axe e leva aos processos só com o teclado', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularMinhasInscricoes(page, []);
  await entrar(page, ENDERECO);
  const link = page.getByRole('main').getByRole('link', { name: 'Ver os processos seletivos' });
  await expect(link).toBeVisible();

  await conferirAcessibilidadeA320px(page);
  await focarComTab(page, link);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/processos$/);
});

test('mostra as sessões dos processos por data, com a sala, o local ou a falta do link', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularDoisProcessos(
    page,
    () => [PRESENCIAL],
    () => [COM_LINK, SEM_LINK],
  );
  await entrar(page, ENDERECO);

  await expect(sessoes(page).getByRole('heading', { level: 2 })).toHaveText([
    'Heteroidentificação',
    'Avaliação biopsicossocial',
    'Entrevista',
  ]);
  await expect(sessoes(page).nth(0)).toContainText('01/02/2027, das 09:00 às 10:00');
  await expect(sessoes(page).nth(1)).toContainText('Prédio de exemplo, sala 1');
  await expect(sessoes(page).nth(2)).toContainText('Videoconferência');
  await expect(sessoes(page).nth(2)).toContainText('O link da sala ainda não foi informado.');
  await expect(sessoes(page).getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('main')).not.toContainText(/discussão/i);
  await expect(sessoes(page).nth(2).getByRole('link')).toHaveCount(0);
  const sala = page.getByRole('link', {
    name: /^Abrir a sala ?, Heteroidentificação, .*abre em nova aba$/,
  });
  await expect(sala).toHaveAttribute('href', SALA);
  await expect(sala).toHaveAttribute('target', '_blank');
  await expect(sala).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.getByRole('main')).not.toContainText('salas.example.org');
  await conferirAcessibilidadeA320px(page);
  await focarComTab(page, sala);
});

test('a falha num processo não esconde o outro, e a nova tentativa completa a lista', async ({
  page,
}) => {
  let respostaDoB: RespostaDasSessoes = 'indisponivel';
  await page.setViewportSize({ width: 320, height: 720 });
  await simularDoisProcessos(
    page,
    () => [PRESENCIAL],
    () => respostaDoB,
  );
  await entrar(page, ENDERECO);

  await expect(sessoes(page)).toHaveCount(1);
  await expect(conteudo(page).getByRole('alert')).toContainText(PROCESSO_B.nome);
  await expect(page.getByRole('main')).not.toContainText('Ainda não há sessão marcada.');
  await conferirAcessibilidadeA320px(page);

  respostaDoB = [COM_LINK];
  await focarComTab(page, page.getByRole('button', { name: 'Tentar novamente' }));
  await page.keyboard.press('Enter');

  await expect(sessoes(page)).toHaveCount(2);
  await expect(conteudo(page).getByRole('alert')).toHaveCount(0);
  await expect(titulo(page)).toBeFocused();
});
