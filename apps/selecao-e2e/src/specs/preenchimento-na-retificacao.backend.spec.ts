import { expect, test, type Page, type Response } from '@playwright/test';
import {
  assertReflowContract,
  garantirConcessao,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import {
  ApiDaRetificacao,
  criarProcesso,
  deslocarData,
  PERSONA,
  prepararCatalogos,
  type Versao,
} from '../fixtures/retificacao-da-api';
import {
  abrirRetificacao,
  confirmacao,
  analisar,
  faseDeInscricao,
  fimDaFase,
  preencherAto,
  publicar,
} from '../support/retificacao-na-tela';

interface RegraCitada {
  codigo: string;
  versao: string;
}

interface Bloco {
  regraDeOcupacao: RegraCitada;
  regraDoMomentoDoRemanejamento: RegraCitada;
  ordemDeOcupacao: string[];
  quadroDeRemanejamento: { modalidadeCodigo: string; destinos?: string[] }[];
}

async function conferirOrdem(pagina: Page, bloco: Bloco): Promise<void> {
  const lista = pagina.locator('sel-ordem-de-ocupacao').getByRole('listitem');
  await expect(lista).toHaveCount(bloco.ordemDeOcupacao.length);
  for (const [indice, codigo] of bloco.ordemDeOcupacao.entries()) {
    await expect(lista.nth(indice)).toContainText(codigo);
  }
}

async function conferirQuadro(pagina: Page, bloco: Bloco): Promise<void> {
  const tabela = pagina.getByRole('table', { name: 'Quadro de remanejamento' });
  await expect(tabela.getByRole('row')).toHaveCount(bloco.quadroDeRemanejamento.length + 1);
  for (const [indice, linha] of bloco.quadroDeRemanejamento.entries()) {
    const exibida = tabela.getByRole('row').nth(indice + 1);
    await expect(exibida).toContainText(linha.modalidadeCodigo);
    for (const destino of linha.destinos ?? []) await expect(exibida).toContainText(destino);
    if (!linha.destinos?.length) await expect(exibida).toContainText('Sem destino');
  }
}

/** Nos grupos com mais de uma opção, a tela marca a versão da regra que o processo publicou. */
async function conferirRegrasMarcadas(pagina: Page, bloco: Bloco): Promise<void> {
  const secao = pagina.getByRole('region', { name: 'Preenchimento das vagas' });
  const publicadas = [
    ['Regra de ocupação das vagas', bloco.regraDeOcupacao],
    ['Momento do remanejamento', bloco.regraDoMomentoDoRemanejamento],
  ] as const;
  for (const [grupo, regra] of publicadas) {
    const marcada = secao.getByRole('group', { name: grupo }).getByRole('radio', { checked: true });
    await expect(marcada).toHaveAccessibleName(new RegExp(`versão ${regra.versao}$`));
  }
}

async function prepararMudanca(pagina: Page, versao: Versao): Promise<void> {
  const campo = fimDaFase(pagina, faseDeInscricao(versao));
  await expect(campo).not.toHaveValue('');
  await campo.fill(deslocarData(await campo.inputValue(), 1));
  await preencherAto(pagina);
}

async function invalidarOrdem(pagina: Page): Promise<void> {
  await pagina.route('**/retificacoes', async (rota) => {
    if (rota.request().method() !== 'POST') return rota.continue();
    const corpo = rota.request().postDataJSON() as {
      configuracao: { preenchimentoDasVagas: Bloco };
    };
    corpo.configuracao.preenchimentoDasVagas.ordemDeOcupacao = ['AC', 'AC'];
    await rota.continue({ postData: JSON.stringify(corpo) });
  });
}

async function conferirRecusa(pagina: Page, mensagem: string): Promise<void> {
  const secao = pagina.getByRole('region', { name: 'Preenchimento das vagas' });
  const primeira = secao.locator('[data-ordem-da-recusa="0"]');
  await expect(
    pagina.getByRole('heading', { name: 'Não foi possível publicar a retificação' }),
  ).toBeVisible();
  await expect(primeira).toBeFocused();
  await expect(secao).toContainText(mensagem);
}

async function enviarComOrdemInvalida(pagina: Page): Promise<string> {
  await analisar(pagina);
  await invalidarOrdem(pagina);
  const resposta = pagina.waitForResponse(
    (item) =>
      item.request().method() === 'POST' && new URL(item.url()).pathname.endsWith('/retificacoes'),
  );
  await confirmacao(pagina)
    .getByRole('button', { name: 'Enviar retificação', exact: true })
    .click();
  return mensagemDaRecusa(await resposta);
}

async function mensagemDaRecusa(recebida: Response): Promise<string> {
  expect(recebida.request().headers()['if-match']).toBeTruthy();
  expect(recebida.status()).toBe(422);
  const problema = (await recebida.json()) as { errors: { field: string; message: string }[] };
  for (const recusa of problema.errors) {
    expect(recusa.field.startsWith('/preenchimentoDasVagas')).toBe(true);
  }
  const primeira = problema.errors[0];
  if (!primeira) throw new Error('A resposta não contém recusas.');
  return primeira.message;
}

test.describe('Preenchimento na retificação com a API', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await prepararCatalogos();
    const perfil = await garantirPerfil(
      'E2E retificação — configuração e publicação',
      'Acesso à retificação fictícia.',
      ['selecao:processos:configurar', 'selecao:processos:publicar'],
    );
    await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
  });

  test('mostra o preenchimento do processo publicado e passa no axe e no reflow de 320 px', async ({
    browser,
  }) => {
    test.setTimeout(660_000);
    const processoId = await criarProcesso();
    const documento = (await new ApiDaRetificacao(processoId).versao()).documento;
    const pagina = await abrirRetificacao(browser, processoId);
    const secao = pagina.getByRole('region', { name: 'Preenchimento das vagas' });
    await expect(secao).toBeVisible();
    await expect(secao.getByRole('group', { name: 'Regra de ocupação das vagas' })).toBeVisible();
    await expect(
      secao.getByRole('group', { name: 'Regra do quadro de remanejamento' }),
    ).toBeVisible();
    // O roteiro pode publicar sem o bloco; a seção pode propor um bloco ao carregar as regras.
    const bloco = documento['preenchimentoDasVagas'] as Bloco | null | undefined;
    if (bloco) {
      await conferirOrdem(pagina, bloco);
      await conferirQuadro(pagina, bloco);
    }
    expect((await runAxeWcagAA(pagina)).violations).toEqual([]);
    await pagina.setViewportSize({ width: 320, height: 720 });
    await assertReflowContract(pagina);
  });

  test('publica outra mudança e o preenchimento continua igual na API', async ({ browser }) => {
    test.setTimeout(660_000);
    const processoId = await criarProcesso();
    const api = new ApiDaRetificacao(processoId);
    const anterior = await api.versao();
    expect(anterior.documento['preenchimentoDasVagas']).toBeTruthy();
    const pagina = await abrirRetificacao(browser, processoId);
    await prepararMudanca(pagina, anterior);
    await conferirRegrasMarcadas(pagina, anterior.documento['preenchimentoDasVagas'] as Bloco);
    await publicar(pagina);
    const atual = (await api.versao()).documento;
    expect(atual.versao).toBeGreaterThan(anterior.documento.versao);
    expect(atual['preenchimentoDasVagas']).toEqual(anterior.documento['preenchimentoDasVagas']);
  });

  test('o foco vai à primeira recusa do preenchimento', async ({ browser }) => {
    test.setTimeout(660_000);
    const processoId = await criarProcesso();
    const anterior = await new ApiDaRetificacao(processoId).versao();
    const pagina = await abrirRetificacao(browser, processoId);
    await prepararMudanca(pagina, anterior);
    await conferirRecusa(pagina, await enviarComOrdemInvalida(pagina));
  });
});
