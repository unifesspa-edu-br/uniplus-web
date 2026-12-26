import { expect, test } from '@playwright/test';
import { SESSAO_POR_VIDEO, SESSAO_PRESENCIAL, URL_DA_AGENDA } from '../fixtures/sessoes-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { ServidorDasSessoes, abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { aviso, filtro } from '../support/tela-da-lista-da-banca';

test.describe('Sessões da banca: conteúdo e filtro', () => {
  test('mostra as sessões no horário de Belém, sem link nem falta dele', async ({ page }) => {
    await abrirAgenda(page);

    const tabela = page.getByRole('table', { name: 'Sessões da banca, pela ordem de início' });
    await expect(tabela).toContainText('03/02/2027, das 09:00 às 11:00');
    await expect(tabela).toContainText('Sala 12 do bloco de teste');
    await expect(tabela).not.toContainText('Link da');
    await expect(tabela).toContainText('Precisa remarcar');
    await expect(tabela).toContainText('20270000789, Pessoa de Exemplo');
    await expect(page.getByRole('button', { name: /Abrir a sala/ })).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('http');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Sessões da banca',
    );
  });

  test('a chamada escolhida vai para o endereço e para a consulta', async ({ page }) => {
    const servidor = await abrirAgenda(page);
    const chamada1 = page.getByText(
      'Chamada 1. Forma da sessão: Presencial. Primeiro dia em que se pode agendar: 03/02/2027.',
      { exact: true },
    );
    const chamada2 = page.getByText(
      'Chamada 2. Forma da sessão: Videoconferência. Primeiro dia em que se pode agendar: 03/02/2027.',
      { exact: true },
    );
    await expect(chamada1).toBeVisible();
    await expect(chamada2).toBeVisible();

    await filtro(page, 'Chamada').selectOption({ label: 'Chamada 2' });

    await expect(page).toHaveURL(/\?chamada=c2$/);
    await expect(page.getByRole('row')).toHaveCount(2);
    await expect(chamada1).toHaveCount(0);
    await expect(chamada2).toBeVisible();
    expect(servidor.consultasDasSessoes().at(-1)?.searchParams.get('chamadaId')).toBe('c2');
  });

  test('o filtro funciona só pelo teclado e a lista vazia permite limpá-lo', async ({ page }) => {
    await abrirAgenda(page, { sessoes: [SESSAO_PRESENCIAL] });
    await tabularAte(page, filtro(page, 'Chamada'));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('heading', { name: 'Nenhuma sessão nesta chamada' })).toBeVisible();

    await tabularAte(page, page.getByRole('button', { name: 'Limpar filtro' }));
    await page.keyboard.press('Enter');

    await expect(page.getByRole('row')).toHaveCount(2);
    await expect(filtro(page, 'Chamada')).toBeFocused();
    await expect(page).not.toHaveURL(/chamada=/);
  });
});

test.describe('Sessões da banca: paginação, falhas e acesso', () => {
  test('a página seguinte usa o cursor e, vencido ele, a lista recomeça', async ({ page }) => {
    const servidor = await abrirAgenda(page, { porPagina: 1 });
    servidor.cursorVencido = true;
    servidor.sessoes = [SESSAO_POR_VIDEO, SESSAO_PRESENCIAL];

    await page.getByRole('button', { name: 'Próximo' }).click();

    await expect(aviso(page, 'A lista voltou à primeira página')).toBeVisible();
    await expect(page.getByRole('table')).toContainText('20270000789');
    await expect(page.getByRole('table')).not.toContainText('20270000123');
    const cursores = servidor.consultasDasSessoes().map((url) => url.searchParams.get('cursor'));
    expect(cursores).toEqual([null, '1', null]);
  });

  test('a falha de leitura é dita e a nova tentativa traz as sessões', async ({ page }) => {
    const servidor = new ServidorDasSessoes();
    servidor.recusaDaLista = problema(503, 'uniplus.teste.indisponivel', 'Tente mais tarde.');
    await servidor.instalar(page);
    await page.goto(URL_DA_AGENDA);
    const falha = aviso(page, 'Não foi possível carregar as sessões');
    await expect(falha).toContainText('Tente mais tarde.');

    servidor.recusaDaLista = null;
    await falha.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(page.getByRole('row')).toHaveCount(3);
  });

  test('a banca que deixa de ser encontrada tira os dados da tela', async ({ page }) => {
    const servidor = await abrirAgenda(page);
    servidor.recusaDaLista = problema(404, 'uniplus.teste.nao_encontrada', 'Não encontrada.');

    await filtro(page, 'Chamada').selectOption({ label: 'Chamada 2' });

    await expect(
      page.getByRole('heading', { name: 'Não foi possível abrir esta banca' }),
    ).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('20270000');
  });

  test('quem não tem banca com sessões não abre a tela nem lê a agenda', async ({ page }) => {
    const servidor = new ServidorDasSessoes({ semBanca: true });
    await servidor.instalar(page);

    await page.goto(URL_DA_AGENDA);

    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.consultas).toEqual([]);
  });
});
