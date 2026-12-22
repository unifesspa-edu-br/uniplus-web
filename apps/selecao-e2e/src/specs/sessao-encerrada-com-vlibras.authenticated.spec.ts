import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import {
  abrirVlibras,
  acionarPeloInteragir,
  acompanharArquivosDoVlibras,
  botaoInteragirDoVlibras,
  conferirTraducaoDoTexto,
  fecharVlibras,
  mockPermissoesEfetivas,
  prepararVlibras,
} from '@uniplus/shared-e2e';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { levaAPessoaAoLogin } from '../support/sessao-encerrada';

/**
 * Com o painel do VLibras aberto, o plugin captura o clique dos botões. No aviso de sessão
 * encerrada as duas ações têm de responder direto, por clique e por teclado.
 */

const ROTA = '/processo-seletivo/novo';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

async function recusarPorFaltaDeSessao(rota: Route, liberacao: Promise<void>): Promise<void> {
  if (rota.request().method() === 'OPTIONS') {
    return rota.fulfill({ status: 204, headers: CORS });
  }
  await liberacao;
  return rota.fulfill({
    status: 401,
    contentType: 'application/problem+json',
    headers: CORS,
    body: JSON.stringify({ title: 'Não autenticado', status: 401 }),
  });
}

/** Retém as respostas da API até o teste encerrar a sessão. */
async function reterRespostasDaApi(page: Page): Promise<() => void> {
  let encerrarSessao: () => void = () => undefined;
  const liberacao = new Promise<void>((resolver) => (encerrarSessao = resolver));
  await page.route('**/api/**', (rota) => recusarPorFaltaDeSessao(rota, liberacao));
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  return encerrarSessao;
}

const titulo = (page: Page) => page.getByRole('heading', { level: 1 });

const avisoDeSessao = (page: Page) =>
  page.getByRole('dialog', { name: 'Sua sessão foi encerrada' });

/** A tela abre com o VLibras ligado e só então a sessão termina. */
async function encerrarSessaoComVlibrasAberto(page: Page): Promise<Locator> {
  const encerrarSessao = await reterRespostasDaApi(page);
  await page.goto(ROTA);
  await abrirVlibras(page, titulo(page));
  encerrarSessao();
  const aviso = avisoDeSessao(page);
  await expect(aviso.getByRole('button', { name: 'Entrar novamente' })).toBeFocused();
  return aviso;
}

/** O endereço para o qual o login devolve a pessoa. */
async function enderecoDeVoltaDoLogin(page: Page, acionar: () => Promise<void>): Promise<string> {
  const login = page.waitForRequest((pedido) => levaAPessoaAoLogin(pedido.url()));
  await acionar();
  return new URL((await login).url()).searchParams.get('redirect_uri') ?? '';
}

/** Quantos pontos do botão, no centro e junto às quatro bordas, têm outro elemento por cima. */
async function pontosCobertos(botao: Locator): Promise<number> {
  return botao.evaluate((elemento) => {
    const { left, right, top, bottom } = elemento.getBoundingClientRect();
    const [meioX, meioY] = [(left + right) / 2, (top + bottom) / 2];
    const pontos = [
      [meioX, meioY],
      [left + 2, meioY],
      [right - 2, meioY],
      [meioX, top + 2],
      [meioX, bottom - 2],
    ];
    return pontos.filter(([x, y]) => !elemento.contains(document.elementFromPoint(x, y))).length;
  });
}

test.describe('Sessão encerrada com o VLibras aberto', () => {
  test.beforeEach(async ({ page }) => {
    test.slow();
    await prepararVlibras(page);
  });

  test('"Entrar novamente" leva ao login com um clique', async ({ page }) => {
    const arquivos = acompanharArquivosDoVlibras(page);
    const aviso = await encerrarSessaoComVlibrasAberto(page);

    const volta = await enderecoDeVoltaDoLogin(page, () =>
      aviso.getByRole('button', { name: 'Entrar novamente' }).click(),
    );

    expect(new URL(volta).pathname).toBe(ROTA);
    expect(arquivos).toEqual(['vlibras-plugin.js?v=2', 'vlibras-plugin.chunk.js?v=2']);
  });

  test('"Agora não" fecha o aviso com um clique e o texto segue traduzível', async ({ page }) => {
    const aviso = await encerrarSessaoComVlibrasAberto(page);
    await conferirTraducaoDoTexto(page, aviso.getByText('Por segurança, o acesso termina'));

    await aviso.getByRole('button', { name: 'Agora não' }).click();

    await expect(avisoDeSessao(page)).toBeHidden();
    await expect(botaoInteragirDoVlibras(page)).toBeHidden();
  });

  test('Enter em "Entrar novamente" leva ao login', async ({ page }) => {
    await encerrarSessaoComVlibrasAberto(page);

    const volta = await enderecoDeVoltaDoLogin(page, () => page.keyboard.press('Enter'));

    expect(new URL(volta).pathname).toBe(ROTA);
  });

  test('Espaço em "Agora não" fecha o aviso', async ({ page }) => {
    const aviso = await encerrarSessaoComVlibrasAberto(page);
    await page.keyboard.press('Shift+Tab');
    await expect(aviso.getByRole('button', { name: 'Agora não' })).toBeFocused();

    await page.keyboard.press('Space');

    await expect(avisoDeSessao(page)).toBeHidden();
    await expect(botaoInteragirDoVlibras(page)).toBeHidden();
  });

  test('a 320 px o painel não cobre os botões do aviso', async ({ page }) => {
    const encerrarSessao = await reterRespostasDaApi(page);
    await page.goto(ROTA);
    await abrirVlibras(page, titulo(page));
    await page.setViewportSize({ width: 320, height: 640 });
    encerrarSessao();
    const aviso = avisoDeSessao(page);

    await expect(page.locator('.vpw-header-btn-close')).toBeVisible();
    for (const nome of ['Entrar novamente', 'Agora não']) {
      expect(await pontosCobertos(aviso.getByRole('button', { name: nome }))).toBe(0);
    }
    await aviso.getByRole('button', { name: 'Agora não' }).click();

    await expect(aviso).toBeHidden();
  });

  test('o VLibras segue funcionando depois de fechar e reabrir o painel', async ({ page }) => {
    const encerrarSessao = await reterRespostasDaApi(page);
    await page.goto(ROTA);
    await abrirVlibras(page, titulo(page));
    await fecharVlibras(page);
    await abrirVlibras(page, titulo(page));
    encerrarSessao();

    await avisoDeSessao(page).getByRole('button', { name: 'Agora não' }).click();
    await expect(avisoDeSessao(page)).toBeHidden();
    await expect(botaoInteragirDoVlibras(page)).toBeHidden();

    const tentarNovamente = page.getByRole('button', { name: 'Tentar novamente' }).first();
    await acionarPeloInteragir(page, tentarNovamente);
    await expect(avisoDeSessao(page)).toBeVisible();
  });
});
