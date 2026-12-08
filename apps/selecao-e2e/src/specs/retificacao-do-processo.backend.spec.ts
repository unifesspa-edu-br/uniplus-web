import { expect, test, type Page } from '@playwright/test';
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
  conferirPublicacao,
  conferirFocoNoEdital,
  dataIncompleta,
  deixarDataIncompleta,
  faseDeInscricao,
  fimDaFase,
  inicioDaFase,
  MOTIVO,
  preencherAto,
  publicar,
} from '../support/retificacao-na-tela';

interface Cenario {
  processoId: string;
  api: ApiDaRetificacao;
  versao: Versao;
  indice: number;
}

async function novoCenario(): Promise<Cenario> {
  const processoId = await criarProcesso();
  const api = new ApiDaRetificacao(processoId);
  const versao = await api.versao();
  expect(versao.documento.versao).toBe(1);
  return { processoId, api, versao, indice: faseDeInscricao(versao) };
}
async function mudarFim(pagina: Page, cenario: Cenario, dias: number): Promise<string> {
  const campo = fimDaFase(pagina, cenario.indice);
  await expect(campo).not.toHaveValue('');
  const original = await campo.inputValue();
  const alterado = deslocarData(original, dias);
  await campo.fill(alterado);
  return alterado;
}
async function conferirRecusa(pagina: Page, cenario: Cenario): Promise<void> {
  const campo = fimDaFase(pagina, cenario.indice);
  await expect(
    pagina.getByRole('heading', { name: 'Não foi possível publicar a retificação' }),
  ).toBeVisible();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(campo).toHaveAttribute('aria-describedby', /.+/);
  const id = await campo.getAttribute('aria-describedby');
  const mensagem = (await pagina.locator(`[id="${id}"]`).innerText()).trim();
  expect(mensagem.length).toBeGreaterThan(0);
  await expect(pagina.locator('#resumo-da-falha')).toContainText(mensagem);
}
function prorrogarPelaApi(versao: Versao, indice: number): void {
  const fase = versao.documento.cronograma.fases[indice];
  if (!fase) throw new Error('Fase de inscrições não encontrada.');
  fase.fim = deslocarData(fase.fim, 1);
}
async function conferirDocumento(cenario: Cenario, fim: string): Promise<void> {
  const atual = (await cenario.api.versao()).documento;
  const esperado = structuredClone(cenario.versao.documento);
  const fase = atual.cronograma.fases[cenario.indice];
  const anterior = esperado.cronograma.fases[cenario.indice];
  if (!fase || !anterior) throw new Error('Fase de inscrições não encontrada.');
  expect(Date.parse(fase.fim)).toBe(Date.parse(`${fim}-03:00`));
  anterior.fim = fase.fim;
  esperado.versao = 3;
  esperado.publicadoEm = atual.publicadoEm;
  expect(atual).toEqual(esperado);
}
async function conferirAnexos(
  cenario: Cenario,
  originais: Awaited<ReturnType<ApiDaRetificacao['atos']>>,
): Promise<void> {
  const atuais = await cenario.api.atos();
  expect(originais[0]?.anexos.length).toBeGreaterThan(0);
  expect(atuais[0]?.anexos).toEqual(originais[0]?.anexos);
  expect(atuais.slice(1)).toEqual(originais);
}

test.describe('Retificação do processo publicado com a API', () => {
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

  test('publica uma data e preserva os anexos', async ({ browser }) => {
    test.setTimeout(660_000);
    const cenario = await novoCenario();
    const edital = await cenario.api.enviarDocumento();
    const anexo = await cenario.api.enviarDocumento('ANEXO_DO_EDITAL');
    prorrogarPelaApi(cenario.versao, cenario.indice);
    await cenario.api.retificar(cenario.versao, edital, [
      { documentoId: anexo, nome: 'Anexo fictício' },
    ]);
    cenario.versao = await cenario.api.versao();
    const originais = await cenario.api.atos();
    expect(originais[0]?.anexos).toContainEqual(
      expect.objectContaining({ documentoAPublicarId: anexo, nome: 'Anexo fictício' }),
    );
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    const fim = await mudarFim(pagina, cenario, 1);
    await preencherAto(pagina);
    await expect(
      pagina.getByRole('radio', { name: 'Manter os anexos da versão vigente' }),
    ).toBeChecked();
    await publicar(pagina);
    await conferirPublicacao(pagina);
    await conferirDocumento(cenario, fim);
    await conferirAnexos(cenario, originais);
  });

  test('apresenta a recusa ao antecipar inscrições e permite corrigir', async ({ browser }) => {
    test.setTimeout(660_000);
    const cenario = await novoCenario();
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    const antecipado = await mudarFim(pagina, cenario, -1);
    await preencherAto(pagina);
    await publicar(pagina);
    await conferirRecusa(pagina, cenario);
    await expect(fimDaFase(pagina, cenario.indice)).toHaveValue(antecipado);
    await expect(pagina.getByLabel('Motivo da retificação')).toHaveValue(MOTIVO);
    await fimDaFase(pagina, cenario.indice).fill(deslocarData(antecipado, 2));
    await publicar(pagina);
    await conferirPublicacao(pagina);
  });

  test('conserva os dados ao carregar a versão atual e publica a terceira versão', async ({
    browser,
  }) => {
    test.setTimeout(660_000);
    const cenario = await novoCenario();
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    const digitado = await mudarFim(pagina, cenario, 2);
    await preencherAto(pagina);
    const edital = await cenario.api.enviarDocumento();
    prorrogarPelaApi(cenario.versao, cenario.indice);
    await cenario.api.retificar(cenario.versao, edital);
    await publicar(pagina);
    await expect(pagina.getByRole('button', { name: 'Carregar a versão atual' })).toBeVisible();
    const inicio = inicioDaFase(pagina, cenario.indice);
    const inicioOriginal = await inicio.inputValue();
    await deixarDataIncompleta(inicio);
    await pagina.getByRole('button', { name: 'Carregar a versão atual' }).click();
    await expect(fimDaFase(pagina, cenario.indice)).toHaveValue(digitado);
    await expect(pagina.getByLabel('Motivo da retificação')).toHaveValue(MOTIVO);
    await expect(pagina.getByText('Complete a data e a hora.')).toBeVisible();
    expect(await dataIncompleta(inicio)).toBe(true);
    await inicio.fill(inicioOriginal);
    await publicar(pagina);
    await conferirPublicacao(pagina);
    expect((await cenario.api.versao()).documento.versao).toBe(3);
  });

  test('mantém acessibilidade com recusa e anexos abertos em 320 px', async ({ browser }) => {
    test.setTimeout(660_000);
    const cenario = await novoCenario();
    const pagina = await abrirRetificacao(browser, cenario.processoId);
    await conferirFocoNoEdital(pagina);
    await mudarFim(pagina, cenario, -1);
    await preencherAto(pagina);
    await publicar(pagina);
    await conferirRecusa(pagina, cenario);
    expect((await runAxeWcagAA(pagina)).violations).toEqual([]);
    await pagina.getByRole('radio', { name: 'Alterar os anexos' }).check();
    expect((await runAxeWcagAA(pagina)).violations).toEqual([]);
    await pagina.setViewportSize({ width: 320, height: 720 });
    await assertReflowContract(pagina);
  });
});
