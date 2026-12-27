import { expect, test, type Browser, type Page } from '@playwright/test';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import {
  aprovarCatalogoInicial,
  assertReflowContract,
  chamarApi,
  criarProcessoComManifestacao,
  entrarComoPersona,
  escapeRegExp,
  enviarPeloTeclado,
  esperarComprovanteDoEnvio,
  garantirConcessao,
  garantirPerfil,
  HELENA,
  OPERADOR_DO_ROTEIRO,
  PERSONA,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
  prepararAcessosDaSimulacao,
  resetPasswords,
  runAxeWcagAA,
  SENHA_DAS_PERSONAS,
  tabAte,
} from '@uniplus/shared-e2e';

const INGRESSO = process.env['BASE_URL'] ?? 'http://localhost:4201';
const PORTAL = process.env['E2E_PORTAL_URL'] ?? 'http://localhost:4202';
const DEFINE = 'lucia.almeida';
const CONSULTA = 'camila.nunes';
const DEFINIR_PRAZO = 'selecao:manifestacoes-de-interesse:definir-prazo';
const CONSULTAR = 'selecao:manifestacoes-de-interesse:consultar';
const DADOS = ['selecao:dados-internos:consultar', 'selecao:dados-publicos:consultar'];
const INTERVALO_DA_ROLAGEM = 50;
const PRAZO_DA_ROLAGEM = 30_000;

function exigir<T>(valor: T | undefined, descricao: string): T {
  if (valor === undefined) throw new Error(descricao);
  return valor;
}

function horario(minutos: number): string {
  return new Date(Date.now() + minutos * 60_000 - 3 * 3_600_000).toISOString().slice(0, 16);
}

async function inscrever(browser: Browser, processo: string): Promise<void> {
  const page = await entrarComoPersona(browser, PORTAL, PERSONA.usuario, `/inscricao/${processo}`);
  try {
    await preencherDadosDoCandidato(page, PERSONA, true);
    await preencherEtapasDaInscricao(page);
    await enviarPeloTeclado(page);
    await esperarComprovanteDoEnvio(page);
  } finally {
    await page.context().close();
  }
}

async function prepararContas(processo: string): Promise<{ id: string; chave: string }> {
  const resposta = await chamarApi<ProcessoSeletivoDto>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `/api/selecao/processos-seletivos/${processo}`,
    { cabecalhos: { accept: 'application/vnd.uniplus.processo-seletivo.v1+json' } },
  );
  expect(resposta.status).toBe(200);
  const fase = resposta.corpo.cronogramaFases.find((item) => item.tipoFase.organizadaEmChamadas);
  const unidade = fase?.cronograma.unidadeResponsavel?.origemId;
  expect(unidade).toBeTruthy();
  if (!unidade) throw new Error('A fase não informou a unidade responsável.');
  const define = await garantirPerfil(
    'E2E manifestação — definir prazo',
    'Registro de prazo de teste.',
    [DEFINIR_PRAZO],
  );
  const consulta = await garantirPerfil(
    'E2E manifestação — consultar',
    'Consulta de confirmação de teste.',
    [CONSULTAR, ...DADOS],
  );
  await garantirConcessao(DEFINE, define, unidade);
  await garantirConcessao(CONSULTA, consulta, unidade);
  if (!fase) throw new Error('A fase de chamada não foi informada.');
  return { id: fase.id, chave: fase.chave };
}

async function conferirPermissoes(usuario: string, esperadas: readonly string[]): Promise<void> {
  const resposta = await chamarApi<{ codigo: string }[]>(
    usuario,
    'GET',
    '/api/autorizacao/permissoes/efetivas',
    {
      cabecalhos: { accept: 'application/vnd.uniplus.permissao-efetiva.v1+json' },
    },
  );
  expect(resposta.status).toBe(200);
  expect(resposta.corpo.map((item) => item.codigo).sort()).toEqual([...esperadas].sort());
}

async function abrirPeloMenu(page: Page, processo: string, chave: string): Promise<void> {
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole('link', { name: 'Chamadas', exact: true })).toHaveCount(0);
  await tabAte(page, page.getByRole('link', { name: 'Manifestação de interesse', exact: true }));
  await page.keyboard.press('Enter');
  const link = page.locator(`a[href$="/${processo}"]`);
  const proxima = page.getByRole('button', { name: 'Próximo', exact: true });
  await expect.poll(async () => (await link.isVisible()) || (await proxima.isVisible())).toBe(true);
  while (!(await link.isVisible())) {
    await expect(proxima).toHaveAttribute('aria-disabled', 'false');
    const lista = page.getByRole('main').locator('ul');
    const nomesAnteriores = await lista.innerText();
    const leitura = page.waitForResponse(
      (r) =>
        r.url().includes('/api/selecao/processos-seletivos?') && r.request().method() === 'GET',
    );
    await proxima.click();
    expect((await leitura).status()).toBe(200);
    await expect.poll(() => lista.innerText()).not.toBe(nomesAnteriores);
  }
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/manifestacoes-de-interesse/${processo}(?:/[^/?]+)?$`));
  const fases = page.getByRole('main').locator('ul a');
  await expect
    .poll(
      async () =>
        (await page.getByLabel('Início do prazo').isVisible()) || (await fases.count()) > 0,
    )
    .toBe(true);
  if (await fases.count()) await page.locator(`a[href$="/${chave}"]`).click();
  await expect(page.getByLabel('Início do prazo')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Confirmações de interesse' })).toHaveCount(0);
}

async function conferirRegistroEReabertura(page: Page): Promise<void> {
  const inicio = horario(-2);
  const fim = horario(30);
  await page.getByLabel('Início do prazo').fill(inicio);
  await page.getByLabel('Fim do prazo').fill(fim);
  await page.getByRole('button', { name: 'Registrar prazo' }).click();
  await expect(page.getByTestId('notification-host-title')).toHaveText('Prazo registrado');
  await page.reload();
  await expect(page.getByLabel('Início do prazo')).toHaveValue(inicio);
  await expect(page.getByLabel('Fim do prazo')).toHaveValue(fim);
}

async function conferirAdiamento(page: Page): Promise<string> {
  const novoFim = horario(60);
  await page.getByLabel('Fim do prazo').fill(novoFim);
  const adiamento = page.waitForResponse(
    (r) => r.url().endsWith('/prazo-da-manifestacao') && r.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: 'Registrar prazo' }).click();
  expect((await adiamento).status()).toBe(204);
  await expect(page.getByLabel('Fim do prazo')).toHaveValue(novoFim);
  return novoFim;
}

async function conferirRecusa(page: Page): Promise<void> {
  await page.getByLabel('Início do prazo').fill(horario(-3));
  const recusa = page.waitForResponse(
    (r) => r.url().endsWith('/prazo-da-manifestacao') && r.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: 'Registrar prazo' }).click();
  const resposta = await recusa;
  expect(resposta.status()).toBe(422);
  const problema = (await resposta.json()) as {
    errors: { field: string; code: string; message: string }[];
  };
  const erro = exigir(
    problema.errors.find((item) => item.field.toLowerCase() === 'inicio'),
    'A API não informou a recusa do início.',
  );
  expect(erro.code).toBe(
    'uniplus.selecao.manifestacao_de_interesse.prazo_iniciado_so_pode_ser_adiado',
  );
  expect(erro.message).toBeTruthy();
  await expect(page.getByLabel('Início do prazo')).toHaveAccessibleDescription(
    new RegExp(escapeRegExp(erro.message)),
  );
}

async function conferirAcessibilidadeDoPrazo(page: Page): Promise<void> {
  await assertReflowContract(page);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
}

async function confirmarPelaApi(processo: string) {
  const confirmacao = await chamarApi(
    PERSONA.usuario,
    'POST',
    `/api/selecao/processos-seletivos/${processo}/inscricao/manifestacao-de-interesse`,
    {
      corpo: { numeroDaChamada: 1 },
      cabecalhos: {
        accept: 'application/vnd.uniplus.comprovante-da-manifestacao-de-interesse.v1+json',
      },
    },
  );
  return confirmacao;
}

async function consultarManifestacoesPelaApi(processo: string, fase: string) {
  const manifestacoes = await chamarApi<
    { numeroInscricao: string; curso: { nome: string }; confirmadaEm: string }[]
  >(
    CONSULTA,
    'GET',
    `/api/selecao/processos-seletivos/${processo}/fases/${fase}/chamadas/1/manifestacoes-de-interesse`,
    {
      cabecalhos: {
        accept: 'application/vnd.uniplus.manifestacao-de-interesse-da-chamada.v1+json',
      },
    },
  );
  expect(manifestacoes.status).toBe(200);
  expect(manifestacoes.corpo.length).toBe(1);
  const [linha] = manifestacoes.corpo;
  expect(linha.numeroInscricao).toBeTruthy();
  expect(linha.curso?.nome).toBeTruthy();
  expect(linha.confirmadaEm).toBeTruthy();
  return linha;
}

function formatarDataDaConfirmacao(confirmadaEm: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(confirmadaEm))
    .replace(', ', ' às ');
}

async function conferirLista(
  page: Page,
  novoFim: string,
  linha: Awaited<ReturnType<typeof consultarManifestacoesPelaApi>>,
  data: string,
): Promise<void> {
  await expect(page.getByLabel('Início do prazo')).toHaveCount(0);
  const prazo = page.locator('ing-prazo-da-chamada');
  const dataDoFim = novoFim.slice(0, 10).split('-').reverse().join('/');
  await expect(prazo).toContainText(`${dataDoFim} às ${novoFim.slice(11)}:59`);
  const lista = page.getByRole('table', { name: 'Confirmações de interesse' });
  const linhas = lista.locator('tbody tr');
  await expect(linhas).toHaveCount(1);
  await expect(linhas.first().getByRole('rowheader')).toHaveText(linha.numeroInscricao);
  const celulas = linhas.first().getByRole('cell');
  await expect(celulas).toHaveCount(2);
  await expect(celulas.nth(0)).toHaveText(linha.curso.nome);
  await expect(celulas.nth(1)).toHaveText(data);
}

async function conferirAcessibilidadeDaLista(page: Page): Promise<void> {
  await assertReflowContract(page);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await assertReflowContract(page);
  const regiao = page.getByRole('region', { name: 'Lista de quem confirmou' });
  const ultimaCelula = regiao.locator('tbody tr').first().getByRole('cell').last();
  await tabAte(page, regiao);
  await expect
    .poll(
      async () => {
        const situacao = await ultimaCelula.evaluate((celula) => {
          const area = celula.closest('[role="region"]')?.getBoundingClientRect();
          const posicao = celula.getBoundingClientRect();
          if (!area) return 'aguardar';
          if (posicao.right > area.right + 1) return 'ArrowRight';
          if (posicao.top < 0) return 'ArrowUp';
          if (posicao.bottom > window.innerHeight) return 'ArrowDown';
          return posicao.left >= area.left - 1 &&
            posicao.top >= area.top - 1 &&
            posicao.bottom <= area.bottom + 1
            ? 'visivel'
            : 'aguardar';
        });
        if (situacao === 'visivel') return true;
        if (situacao !== 'aguardar') await page.keyboard.press(situacao);
        return false;
      },
      { intervals: [INTERVALO_DA_ROLAGEM], timeout: PRAZO_DA_ROLAGEM },
    )
    .toBe(true);
  await expect(ultimaCelula).toBeInViewport({ ratio: 0.95 });
}

async function conferirMenuDaConsulta(page: Page): Promise<void> {
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const compacto = await menu.isVisible();
  if (compacto) await menu.click();
  await expect(
    page.getByRole('link', { name: 'Manifestação de interesse', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Chamadas', exact: true })).toHaveCount(0);
  if (compacto) await page.keyboard.press('Escape');
}

async function conferirAcessoNegado(browser: Browser, caminho: string): Promise<void> {
  const semPermissao = await entrarComoPersona(browser, INGRESSO, HELENA.usuario, caminho);
  try {
    await expect(semPermissao.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
  } finally {
    await semPermissao.context().close();
  }
}

test.beforeAll(async () => {
  test.setTimeout(900_000);
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
  await resetPasswords(
    [PERSONA.usuario, HELENA.usuario, DEFINE, CONSULTA].map((username) => ({
      username,
      password: SENHA_DAS_PERSONAS,
    })),
  );
});

for (const largura of [320, 1280]) {
  test(`registra o prazo e consulta as confirmações em ${largura} px`, async ({ browser }) => {
    test.setTimeout(1_800_000);
    const processo = await criarProcessoComManifestacao();
    const fase = await prepararContas(processo);
    await conferirPermissoes(DEFINE, [DEFINIR_PRAZO]);
    await conferirPermissoes(CONSULTA, [CONSULTAR, ...DADOS]);
    await inscrever(browser, processo);
    const define = await entrarComoPersona(browser, INGRESSO, DEFINE);
    try {
      await define.setViewportSize({ width: largura, height: 720 });
      await abrirPeloMenu(define, processo, fase.chave);
      await conferirRegistroEReabertura(define);
      const novoFim = await conferirAdiamento(define);
      await conferirRecusa(define);
      await conferirAcessibilidadeDoPrazo(define);
      expect((await confirmarPelaApi(processo)).status).toBe(200);
      const linha = await consultarManifestacoesPelaApi(processo, fase.id);
      const data = formatarDataDaConfirmacao(linha.confirmadaEm);
      const caminho = new URL(define.url()).pathname;
      const consulta = await entrarComoPersona(browser, INGRESSO, CONSULTA, caminho);
      try {
        await consulta.setViewportSize({ width: largura, height: 720 });
        await conferirMenuDaConsulta(consulta);
        await conferirLista(consulta, novoFim, linha, data);
        await conferirAcessibilidadeDaLista(consulta);
      } finally {
        await consulta.context().close();
      }
      await conferirAcessoNegado(browser, caminho);
    } finally {
      await define.context().close();
    }
  });
}
