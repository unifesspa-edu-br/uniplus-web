import { expect, test, type Page } from '@playwright/test';
import { cadastrosVariados, numeroDaInscricao } from '../fixtures/lista-da-banca';
import {
  abrirListaDaBanca,
  botaoDeAssumir,
  buscar,
  campoDaBusca,
  celula,
  filtro,
} from '../support/tela-da-lista-da-banca';

const CADASTROS = { cadastros: cadastrosVariados() };
const NINGUEM = 'Ninguém foi encontrado';

function guardadoNoNavegador(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
}

test.describe('Cadastros da banca: busca', () => {
  test('a tecla Enter busca por parte do nome, sem levar o termo ao endereço', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, CADASTROS);

    await buscar(page, 'candidata 2');

    await expect(page.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText(
      '1 cadastro encontrado.',
    );
    await expect(page.getByRole('row')).toHaveCount(2);
    await expect(campoDaBusca(page)).toBeFocused();
    await expect(page).not.toHaveURL(/candidata/);
    expect(await guardadoNoNavegador(page)).not.toContain('candidata 2');
    const [pedido] = servidor.pedidos('POST', '/avaliacoes/busca');
    expect(pedido.consulta.size).toBe(0);
    expect(pedido.cabecalhos['idempotency-key']).toBeUndefined();
  });

  test('o botão busca por parte do número, junto com o filtro escolhido', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, CADASTROS);
    await filtro(page, 'Cadastros').selectOption({ label: 'Só os meus' });

    await campoDaBusca(page).fill(numeroDaInscricao(3).slice(-4));
    await page.getByRole('button', { name: 'Buscar' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText(
      '1 cadastro encontrado.',
    );
    await expect(page.getByRole('row')).toHaveCount(2);
    await expect.poll(() => servidor.pedidos('POST', '/avaliacoes/busca')).toHaveLength(1);
    const [pedido] = servidor.pedidos('POST', '/avaliacoes/busca');
    expect(pedido.corpo).toMatchObject({ atribuidaAMim: true });
  });

  test('termo curto é explicado no campo, sem pedido', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, CADASTROS);

    await buscar(page, 'ab');

    await expect(campoDaBusca(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(campoDaBusca(page)).toHaveAccessibleDescription(/Digite ao menos 3 caracteres/);
    expect(servidor.pedidos('POST', '/avaliacoes/busca')).toEqual([]);
  });

  test('sem resultado, diz que ninguém foi encontrado e limpa a busca', async ({ page }) => {
    await abrirListaDaBanca(page, CADASTROS);
    await buscar(page, 'Zanetti');
    await expect(page.getByRole('heading', { name: NINGUEM })).toBeVisible();

    await page.getByRole('button', { name: 'Limpar busca' }).click();

    await expect(page.getByRole('row')).toHaveCount(4);
    await expect(campoDaBusca(page)).toHaveValue('');
    await expect(campoDaBusca(page)).toBeFocused();
  });

  test('com mais pessoas do que as devolvidas, pede um termo mais específico', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, CADASTROS);
    servidor.buscaTemMais = true;

    await buscar(page, 'Pessoa');

    await expect(page.getByText('Há mais: digite um termo mais específico.')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Paginação dos cadastros' })).toHaveCount(0);
  });

  test('assume pelo resultado da busca, que se atualiza', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page);
    await buscar(page, 'Pessoa');

    await botaoDeAssumir(page).click();

    await expect(celula(page, 1, 3)).toHaveText('Em análise, com você');
    await expect.poll(() => servidor.pedidos('POST', '/avaliacoes/busca').length).toBe(2);
  });
});
