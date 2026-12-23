import { expect, test } from '@playwright/test';
import {
  CONTRACHEQUE,
  IMPOSTO,
  URL_DA_ANALISE,
  cadastroDisponivel,
  cadastroSimulado,
} from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import {
  abrirCadastro,
  abrirLista,
  botaoDeArquivo,
  botaoDeRegistrar,
  esperarCadastro,
  simularArmazenamento,
} from '../support/tela-do-parecer-dos-documentos';

const ASSUMIR = /^Assumir o cadastro da linha 1,/;
const ABRIR = /^Abrir o cadastro da linha 1,/;

test.describe('Análise documental: assumir e abrir o cadastro', () => {
  test('mostra só modalidade e chamada até assumir, e depois abre o conteúdo', async ({ page }) => {
    const servidor = await abrirLista(page, { cadastros: [cadastroDisponivel()] });
    await expect(page.getByRole('link', { name: ABRIR })).toHaveCount(0);
    expect(servidor.pedidos('GET', `/avaliacoes/${servidor.cadastros[0].id}`)).toEqual([]);

    await page.getByRole('button', { name: ASSUMIR }).click();
    await expect(page.getByText(/^Cadastro assumido: linha 1,/).first()).toBeVisible();
    await page.getByRole('link', { name: ABRIR }).click();

    await esperarCadastro(page);
    expect(servidor.pedidos('POST', '/assuncao')).toHaveLength(1);
    await expect(page.getByRole('heading', { level: 4, name: 'Integrante 1' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 3, name: 'Ainda não analisados (3)' }),
    ).toBeVisible();
  });

  test('quem perde a disputa vê a explicação e a lista atualizada', async ({ page }) => {
    const servidor = await abrirLista(page, { cadastros: [cadastroDisponivel()] });
    servidor.assumidoPorOutraPessoa = true;

    await page.getByRole('button', { name: ASSUMIR }).click();

    await expect(page.getByText('Este cadastro já está com uma pessoa avaliadora.')).toBeVisible();
    await expect(page.getByText('A lista foi atualizada.')).toBeVisible();
    await expect(page.getByText('Sem ação')).toBeVisible();
  });

  test('no limite, explica por que não é possível assumir outro', async ({ page }) => {
    const outro = cadastroSimulado({ id: '00000000-0000-4000-8000-0000000000d2' });
    const cadastros = [cadastroDisponivel(), outro];
    const servidor = await abrirLista(page, { cadastros, limite: 1 });
    const assumir = page.getByRole('button', { name: ASSUMIR });

    await expect(assumir).toHaveAttribute('aria-disabled', 'true');
    await expect(assumir).toHaveAccessibleDescription(/no máximo 1 cadastro em análise/);
    expect(servidor.pedidos('POST', '/assuncao')).toEqual([]);
  });

  test('antes do fim do prazo de envio, explica por que a análise não começa', async ({ page }) => {
    await abrirLista(page, {
      cadastros: [cadastroDisponivel()],
      prazoDeEnvioAberto: '2099-02-05T15:00:00Z',
    });

    await expect(page.getByRole('button', { name: ASSUMIR })).toHaveAccessibleDescription(
      /O prazo de envio desta chamada ainda não terminou.*05\/02\/2099/,
    );
  });

  test('quem não está designado na banca não abre a tela', async ({ page }) => {
    const servidor = new ServidorDoParecer({ semDesignacao: true });
    await servidor.instalar(page);

    await page.goto(URL_DA_ANALISE);

    await expect(page).toHaveURL(/acesso-negado/);
    expect(servidor.recebidos.filter((p) => p.caminho.includes('/avaliacoes'))).toEqual([]);
  });

  test('não mostra voto nem oferece publicar', async ({ page }) => {
    await abrirCadastro(page);

    await expect(botaoDeRegistrar(page)).toBeVisible();
    await expect(page.getByRole('button', { name: /votar|voto|publicar/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Devolver para nova análise' })).toHaveCount(0);
  });
});

test.describe('Análise documental: arquivos do documento', () => {
  for (const [acao, forma] of [
    ['Abrir', 'ParaVer'],
    ['Baixar', 'ParaBaixar'],
  ]) {
    test(`${acao} leva o documento a outra aba e a tela permanece`, async ({ page }) => {
      await simularArmazenamento(page);
      const servidor = await abrirCadastro(page);
      const aba = page.waitForEvent('popup');

      await botaoDeArquivo(page, acao, CONTRACHEQUE).click();

      await expect(await aba).toHaveURL(new RegExp(`forma=${forma}$`));
      const [pedido] = servidor.pedidos('GET', '/arquivos/arquivo-i2/acesso');
      expect(pedido.busca).toBe(`?forma=${forma}`);
      await expect(botaoDeRegistrar(page)).toBeVisible();
    });
  }

  test('o formato que o navegador não mostra só oferece baixar', async ({ page }) => {
    await abrirCadastro(page);

    await expect(botaoDeArquivo(page, 'Baixar', IMPOSTO)).toBeVisible();
    await expect(botaoDeArquivo(page, 'Abrir', IMPOSTO)).toHaveCount(0);
  });

  test('falha ao registrar o acesso permite tentar de novo', async ({ page }) => {
    await simularArmazenamento(page);
    const servidor = await abrirCadastro(page);
    servidor.acessosComFalha = 1;
    await botaoDeArquivo(page, 'Abrir', CONTRACHEQUE).click();
    await expect(page.getByText('Não foi possível registrar o seu acesso')).toBeVisible();
    const aba = page.waitForEvent('popup');

    await page.getByRole('button', { name: 'Tentar de novo' }).click();

    await expect(await aba).toHaveURL(/forma=ParaVer$/);
    expect(servidor.pedidos('GET', '/arquivos/arquivo-i2/acesso')).toHaveLength(2);
  });
});
