import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { mockarCatalogos } from '../fixtures/catalogos-do-cronograma';

/**
 * Quando o servidor recusa um pedido por falta de sessão, a pessoa vê o aviso de que a sessão
 * acabou e de que o que não foi gravado se perdeu, e só vai ao login se pedir, voltando à mesma
 * rota. Nada fica guardado no navegador, nem o preenchido nem a credencial.
 */

const ROTA = '/processo-seletivo/novo';

/**
 * O cliente de login grava no navegador só o estado do retorno do login, sem credencial. O que
 * se confere é que nenhum valor guardado parece um token (o JWT começa com `eyJ`) e que nenhuma
 * chave fala de token.
 */
async function credenciaisNoArmazenamento(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [localStorage, sessionStorage].flatMap((armazenamento) =>
      Object.entries(armazenamento)
        .filter(([chave, valor]) => /token/i.test(chave) || valor.includes('eyJ'))
        .map(([chave]) => chave),
    ),
  );
}

/** A conferência silenciosa da sessão usa o mesmo endereço do login, com `prompt=none`. */
function levaAPessoaAoLogin(endereco: string): boolean {
  const url = new URL(endereco);
  return (
    url.pathname.endsWith('/protocol/openid-connect/auth') &&
    url.searchParams.get('prompt') !== 'none'
  );
}

test.describe('Sessão encerrada', () => {
  test.beforeEach(async ({ page }) => {
    await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
    await page.route('**/api/**', (rota) =>
      rota.request().method() === 'OPTIONS'
        ? rota.fulfill({
            status: 204,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-allow-headers': '*',
              'access-control-allow-methods': '*',
            },
          })
        : rota.fulfill({
            status: 401,
            contentType: 'application/problem+json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify({ title: 'Não autenticado', status: 401 }),
          }),
    );
  });

  test('avisa, leva o foco ao botão de entrar e volta à mesma rota ao entrar novamente', async ({
    page,
  }) => {
    const pedidos: string[] = [];
    page.on('request', (pedido) => pedidos.push(pedido.url()));
    await page.goto(ROTA);

    const aviso = page.getByRole('dialog', { name: 'Sua sessão foi encerrada' });
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText('O que você preencheu e ainda não gravou se perdeu.');
    await expect(aviso.getByRole('button', { name: 'Entrar novamente' })).toBeFocused();
    expect(await credenciaisNoArmazenamento(page)).toEqual([]);
    expect(pedidos.filter(levaAPessoaAoLogin)).toEqual([]);

    const rotaAberta = page.url();
    const login = page.waitForRequest((pedido) => levaAPessoaAoLogin(pedido.url()));
    await aviso.getByRole('button', { name: 'Entrar novamente' }).click();

    const destino = new URL((await login).url());
    expect(destino.searchParams.get('redirect_uri')).toBe(rotaAberta);
  });

  test('"Agora não" sem página aberta leva à consulta pública de processos', async ({ page }) => {
    await page.route('http://localhost:4202/processos', (rota) =>
      rota.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: '<main>Consulta pública de processos</main>',
      }),
    );
    await page.goto(ROTA);
    const aviso = page.getByRole('dialog', { name: 'Sua sessão foi encerrada' });

    const pedido = page.waitForRequest('http://localhost:4202/processos');
    await aviso.getByRole('button', { name: 'Agora não' }).click();

    expect((await pedido).isNavigationRequest()).toBe(true);
    await expect(page).toHaveURL('http://localhost:4202/processos');
    await expect(page.locator('main')).toHaveText('Consulta pública de processos');
  });

  test('"Agora não" fecha o aviso e devolve a página já aberta', async ({ page }) => {
    await page.route('**/api/**', (rota) =>
      rota.fulfill({
        status: rota.request().method() === 'OPTIONS' ? 204 : 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
        body: rota.request().method() === 'OPTIONS' ? undefined : '[]',
        contentType: 'application/json',
      }),
    );
    await mockarCatalogos(page);
    await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
    let sessaoExpirada = false;
    await page.route('**/api/configuracao/tipos-processo*', (rota) =>
      rota.request().method() === 'OPTIONS'
        ? rota.fulfill({
            status: 204,
            headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
          })
        : rota.fulfill({
            status: sessaoExpirada ? 401 : 500,
            contentType: 'application/problem+json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify({
              title: 'Falha na consulta',
              status: sessaoExpirada ? 401 : 500,
            }),
          }),
    );
    await page.goto(ROTA);
    const titulo = page.getByRole('heading', { level: 1 });
    await expect(titulo).toBeVisible();
    const rotaAberta = page.url();
    sessaoExpirada = true;
    await page
      .locator('sel-step-tipo-processo')
      .getByRole('button', { name: 'Tentar novamente' })
      .click();
    const aviso = page.getByRole('dialog', { name: 'Sua sessão foi encerrada' });
    await expect(aviso).toBeVisible();
    await aviso.getByRole('button', { name: 'Agora não' }).click();
    await expect(aviso).toBeHidden();
    await expect(page).toHaveURL(rotaAberta);
    await expect(titulo).toBeVisible();
  });
});
