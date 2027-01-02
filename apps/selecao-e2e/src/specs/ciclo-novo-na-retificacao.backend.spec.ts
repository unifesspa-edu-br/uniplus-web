import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  assertReflowContract,
  garantirConcessao,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { criarCenarioDeCiclo, preliminar } from '../fixtures/ciclo-novo-da-api';
import { deslocarData, PERSONA, prepararCatalogos } from '../fixtures/retificacao-da-api';
import {
  abrirRetificacao,
  analisar,
  conferirAtoPreservado,
  conferirTelaDePublicacoes,
  confirmacao,
  faseDeInscricao,
  fimDaFase,
  preencherAto,
  publicar,
} from '../support/retificacao-na-tela';
import { sobraHorizontalDe } from '../support/anexo-de-nome-longo';

const CODIGO = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';
const MENSAGEM = 'A retificação muda a regra ou os dados de entrada';
const PAGINA_DA_RECUSA = new RegExp(`^https://.+/${CODIGO.replaceAll('.', '\\.')}$`);

async function conferirPaginaDaRecusa(lugar: Locator): Promise<void> {
  const link = lugar.getByRole('link', { name: /Entenda a recusa/ });
  await expect(link).toHaveAttribute('href', PAGINA_DA_RECUSA);
}

async function conferirRecusa(pagina: Page): Promise<void> {
  const lista = pagina.locator('#retificacao-ciclos-novos');
  const resumo = pagina.locator('#resumo-da-falha');
  await expect(
    resumo.getByRole('heading', { name: 'Não foi possível publicar a retificação' }),
  ).toBeVisible();
  await expect(lista).toBeFocused();
  await expect(lista.locator('#retificacao-ciclos-novos-recusas')).toContainText(MENSAGEM);
  await expect(lista).toContainText(CODIGO);
  await expect(resumo).toContainText(MENSAGEM);
  await expect(resumo).toContainText(CODIGO);
  await conferirPaginaDaRecusa(lista);
  await conferirPaginaDaRecusa(resumo);
}

async function conferirAcessibilidade(pagina: Page): Promise<void> {
  expect((await runAxeWcagAA(pagina)).violations).toEqual([]);
  await pagina.setViewportSize({ width: 320, height: 720 });
  await assertReflowContract(pagina);
  expect(
    await sobraHorizontalDe(pagina.locator('sel-retificacao-do-processo')),
  ).toBeLessThanOrEqual(1);
}

async function marcarPorTeclado(pagina: Page): Promise<void> {
  const caixa = pagina
    .locator('#retificacao-ciclos-novos')
    .getByRole('checkbox', { name: /Resultado da classificação/ });
  await expect(caixa).not.toBeChecked();
  await caixa.focus();
  await caixa.press('Space');
  await expect(caixa).toBeChecked();
}

async function preencherMudanca(
  browser: Browser,
  processoId: string,
  indice: number,
): Promise<Page> {
  const pagina = await abrirRetificacao(browser, processoId);
  const fim = fimDaFase(pagina, indice);
  const alterado = deslocarData(await fim.inputValue(), 1);
  await fim.fill(alterado);
  await preencherAto(pagina);
  await analisar(pagina);
  await conferirRecusa(pagina);
  await expect(confirmacao(pagina)).toBeHidden();
  await expect(fim).toHaveValue(alterado);
  await conferirAtoPreservado(pagina);
  return pagina;
}

async function conferirCicloDois(processoId: string): Promise<void> {
  const item = await preliminar(processoId);
  expect(item.ciclo).toBe(2);
  expect(item.situacao.codigo).toBe('ABERTO');
  expect(item.ato).toBeNull();
  expect(item.publicacoesAnteriores).toHaveLength(1);
}

async function publicarComCiclo(pagina: Page): Promise<void> {
  await conferirAcessibilidade(pagina);
  await marcarPorTeclado(pagina);
  await publicar(pagina);
  await conferirTelaDePublicacoes(pagina);
}

test.describe('Ciclo novo na retificação com a API', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await prepararCatalogos();
    const perfil = await garantirPerfil(
      'E2E ciclo novo — acompanhamento e publicação',
      'Acesso à retificação fictícia.',
      [
        'selecao:processos:configurar',
        'selecao:processos:publicar',
        'selecao:processos:acompanhar',
      ],
    );
    await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
  });

  test('exige declarar o novo ciclo e o abre após a publicação', async ({ browser }) => {
    test.setTimeout(660_000);
    const cenario = await criarCenarioDeCiclo();
    const versao = await cenario.api.versao();
    const pagina = await preencherMudanca(browser, cenario.processoId, faseDeInscricao(versao));
    await publicarComCiclo(pagina);
    await conferirCicloDois(cenario.processoId);
  });
});
