import { test, expect, type Page } from '@playwright/test';
import type { DadoCandidatoDto, DadoDeManutencaoDto } from '@uniplus/shared-data/configuracao';
import {
  acharNaListagem,
  entrarComoPersona,
  prepararAcessosDaSimulacao,
  type JsonDaApi,
} from '@uniplus/shared-e2e';

/**
 * Cadastro e edição do dado com descrição obrigatória e componente de exibição
 * contra a API real. Cada execução usa um código novo, porque o código de um dado nunca se
 * reutiliza.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';
const PADRAO = 'Padrão (pelo tipo do dado)';

async function abrirCadastro(pagina: Page): Promise<void> {
  await expect(pagina.getByRole('heading', { level: 1, name: 'Dado do Candidato' })).toBeVisible();
  await pagina.getByRole('button', { name: 'Novo dado' }).click();
  await expect(pagina.locator('#cfg-dado-criacao')).toBeVisible();
}

async function preencherDado(
  pagina: Page,
  dado: { nome: string; codigo: string; descricao: string; componente?: string },
): Promise<void> {
  const form = pagina.locator('#cfg-dado-criacao');
  await form.getByLabel('Nome', { exact: true }).fill(dado.nome);
  await form.getByLabel('Código').fill(dado.codigo);
  if (dado.descricao !== '') await form.getByLabel('Descrição').fill(dado.descricao);
  if (dado.componente !== undefined)
    await form
      .locator('select[formcontrolname="componenteExibicao"]')
      .selectOption(dado.componente);
  await form.locator('select[formcontrolname="dominio"]').selectOption('NUMERICO');
  await form.locator('select[formcontrolname="pontoResolucao"]').selectOption('INSCRICAO');
  await form.locator('select[id$="-classificacaoProtecao"]').selectOption('PESSOAL');
  await form.locator('select[id$="-hipoteses"]').selectOption('CUMPRIMENTO_OBRIGACAO_LEGAL');
  await form
    .getByLabel('Finalidade do tratamento')
    .fill('Conferência da renda para a reserva de vagas do processo seletivo.');
}

/** Fecha a edição que o cadastro abre e abre o resumo do dado pela lista. */
async function resumoDoDado(pagina: Page, codigo: string): Promise<void> {
  await pagina.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await pagina.getByRole('searchbox', { name: 'Buscar dado do candidato' }).fill(codigo);
  await pagina
    .getByRole('row')
    .filter({ hasText: codigo })
    .getByRole('button', { name: /^Ver o detalhe de/ })
    .click();
}

async function dadoNaApi(codigo: string): Promise<JsonDaApi<DadoCandidatoDto> | undefined> {
  const gravado = await acharNaListagem<JsonDaApi<DadoDeManutencaoDto>>(
    'isabella.figueiredo',
    '/api/configuracao/admin/dados-candidato?limit=100',
    (f) => f.dado.codigo === codigo,
  );
  return gravado?.dado;
}

test.describe('Cadastro do dado do candidato', () => {
  test.beforeAll(async () => {
    test.setTimeout(600_000);
    await prepararAcessosDaSimulacao();
  });

  test('descrição em branco impede salvar e marca o campo como obrigatório', async ({
    browser,
  }) => {
    const codigo = `RENDA_SEM_DESCRICAO_${Date.now()}`;
    const pagina = await entrarComoPersona(browser, APP, 'isabella.figueiredo', '/dados-candidato');
    await abrirCadastro(pagina);
    await preencherDado(pagina, { nome: 'Renda familiar bruta', codigo, descricao: '' });

    await pagina
      .getByRole('button', { name: /^Salvar|^Criar|^Cadastrar/ })
      .last()
      .click();

    const descricao = pagina.locator('#cfg-dado-criacao').getByLabel('Descrição');
    await expect(descricao).toHaveAttribute('aria-required', 'true');
    await expect(descricao).toHaveAttribute('aria-invalid', 'true');
    await expect(pagina.locator('#cfg-dado-descricao-erro')).toBeVisible();
    expect(await dadoNaApi(codigo)).toBeUndefined();
  });

  test('dado declarado como moeda mostra o componente no resumo e volta ao padrão ao limpar', async ({
    browser,
  }) => {
    const codigo = `RENDA_FAMILIAR_BRUTA_${Date.now()}`;
    const pagina = await entrarComoPersona(browser, APP, 'isabella.figueiredo', '/dados-candidato');
    await abrirCadastro(pagina);
    await preencherDado(pagina, {
      nome: 'Renda familiar bruta',
      codigo,
      descricao: 'Soma da renda bruta mensal das pessoas da família, em reais.',
      componente: 'MOEDA',
    });
    await pagina
      .getByRole('button', { name: /^Salvar|^Criar|^Cadastrar/ })
      .last()
      .click();

    await expect
      .poll(async () => (await dadoNaApi(codigo))?.descritivo.componenteExibicao?.codigo)
      .toBe('MOEDA');
    // Salvo o dado, a tela abre a edição dele com o componente declarado e o resumo da definição.
    const descritivo = pagina.locator('#cfg-dado-descritivo');
    await expect(descritivo.locator('select[formcontrolname="componenteExibicao"]')).toHaveValue(
      'MOEDA',
    );
    await resumoDoDado(pagina, codigo);
    await expect(pagina.locator('dd', { hasText: 'Valor em reais' })).toBeVisible();

    await pagina.getByRole('button', { name: 'Fechar', exact: true }).last().click();
    await pagina.getByRole('button', { name: `Editar o dado ${codigo}` }).click();
    await descritivo.locator('select[formcontrolname="componenteExibicao"]').selectOption('');
    await pagina.getByRole('button', { name: 'Salvar nome, descrição e componente' }).click();
    await expect
      .poll(async () => (await dadoNaApi(codigo))?.descritivo.componenteExibicao ?? null)
      .toBeNull();
  });

  test('dado sem componente declarado mostra o padrão pelo tipo do dado', async ({ browser }) => {
    const codigo = `RENDA_SEM_COMPONENTE_${Date.now()}`;
    const pagina = await entrarComoPersona(browser, APP, 'isabella.figueiredo', '/dados-candidato');
    await abrirCadastro(pagina);
    await preencherDado(pagina, {
      nome: 'Renda sem componente',
      codigo,
      descricao: 'Valor numérico sem componente de exibição declarado.',
    });
    await pagina
      .getByRole('button', { name: /^Salvar|^Criar|^Cadastrar/ })
      .last()
      .click();

    await expect
      .poll(async () => (await dadoNaApi(codigo))?.descritivo.componenteExibicao ?? null)
      .toBeNull();
    await resumoDoDado(pagina, codigo);
    await expect(pagina.locator('dd', { hasText: PADRAO })).toBeVisible();
  });

  test('dado de sistema deixa alterar nome, descrição e componente, e o aviso cita os três', async ({
    browser,
  }) => {
    const pagina = await entrarComoPersona(browser, APP, 'isabella.figueiredo', '/dados-candidato');
    await expect(
      pagina.getByRole('heading', { level: 1, name: 'Dado do Candidato' }),
    ).toBeVisible();
    await pagina.getByRole('searchbox', { name: 'Buscar dado do candidato' }).fill('FAIXA_ETARIA');

    await pagina.getByRole('button', { name: 'Editar o dado FAIXA_ETARIA' }).click();

    await expect(pagina.getByText('Dado de sistema', { exact: true })).toBeVisible();
    await expect(
      pagina.getByText(/Só o nome, a descrição, o componente de exibição e a proteção de dados/),
    ).toBeVisible();
    const descritivo = pagina.locator('#cfg-dado-descritivo');
    await expect(descritivo.getByLabel('Nome', { exact: true })).toBeEditable();
    await expect(descritivo.getByLabel('Descrição')).toBeEditable();
    await expect(descritivo.locator('select[formcontrolname="componenteExibicao"]')).toBeEnabled();
    // Os demais campos do dado de sistema aparecem só para leitura, em lista de termos.
    await expect(pagina.getByText('Escopo', { exact: true })).toBeAttached();
    await expect(pagina.getByText('Conhecido a partir da fase')).toBeAttached();
  });
});
