import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';
import { MODALIDADE_AC } from '../support/dados-de-modalidade';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

const MODALIDADE = { ...MODALIDADE_AC, legalFixa: false };

async function responder(route: Route, status: number, corpo?: unknown): Promise<void> {
  await route.fulfill({
    status,
    headers: CORS_HEADERS,
    ...(corpo === undefined
      ? {}
      : {
          contentType: status >= 400 ? 'application/problem+json' : 'application/json',
          body: JSON.stringify(corpo),
        }),
  });
}

async function mockApi(page: Page, metodo: string, status: number, corpo?: unknown) {
  let liberar: () => void = () => undefined;
  const retida = new Promise<void>((resolve) => (liberar = resolve));
  const envios: { metodo: string; corpo: unknown }[] = [];
  await page.route(/\/api\/configuracao\/fatos-candidato(\?.*)?$/, (r) => responder(r, 200, []));
  await page.route(/\/api\/configuracao\/modalidades\/[^/?]+$/, (r) =>
    responder(r, 200, MODALIDADE),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (r) =>
    responder(r, 200, [MODALIDADE]),
  );
  await page.route(/\/api\/configuracao\/admin\/modalidades(?:\/[^/?]+)?$/, async (r) => {
    const requisicao = r.request();
    if (requisicao.method() === 'OPTIONS') {
      await responder(r, 204);
      return;
    }
    if (requisicao.method() !== metodo) {
      await responder(r, 405);
      return;
    }
    envios.push({ metodo: requisicao.method(), corpo: requisicao.postDataJSON() });
    await retida;
    await responder(r, status, corpo);
  });
  return { liberar, envios };
}

const PROBLEMA_DESCRICAO = {
  type: 'about:blank',
  title: 'Dados inválidos',
  status: 422,
  code: 'uniplus.validacao',
  traceId: 'e2e',
  errors: [
    {
      field: 'Descricao',
      code: 'uniplus.configuracao.modalidade.descricao_invalida',
      message: 'Descrição fora do padrão.',
    },
  ],
};

const PROBLEMA_NOME_JA_USADO = {
  type: 'about:blank',
  title: 'Nome já utilizado',
  status: 409,
  code: 'uniplus.configuracao.modalidade.nome_ja_existe',
  traceId: 'e2e',
};

const PROBLEMA_INTERNO = {
  type: 'about:blank',
  title: 'Erro interno',
  status: 500,
  code: 'uniplus.internal.unexpected',
};

const ANUNCIO_INICIO = 'Removendo a modalidade AC — Ampla concorrência.';
const ANUNCIO_FIM = 'Modalidade AC — Ampla concorrência removida.';

const anuncio = (onde: Page | Locator, texto: string): Locator =>
  onde.getByRole('status').filter({ hasText: texto });

async function abrirCriacao(page: Page, comNome = false): Promise<void> {
  await page.goto('/modalidades/novo');
  await page.locator('[formcontrolname="codigo"]').fill('NOVA');
  if (comNome) await page.locator('[formcontrolname="nome"]').fill('Modalidade de teste Alfa');
}

/** Abre a criação com código e Nome preenchidos e envia o formulário. */
async function criarComNome(page: Page): Promise<void> {
  await abrirCriacao(page, true);
  await page.getByRole('button', { name: 'Criar modalidade' }).click();
}

async function escolherNaturezaEComposicao(page: Page) {
  const natureza = page.locator('[formcontrolname="naturezaLegal"]');
  const composicao = page.locator('[formcontrolname="composicaoVagas"]');
  await natureza.selectOption('AMPLA');
  await composicao.selectOption('RESTANTE_DAS_VAGAS_OFERTADAS');
  return { natureza, composicao };
}

/** Passa o foco pelo campo Nome e sai, sem preenchê-lo. */
async function sairDoCampoNome(page: Page): Promise<Locator> {
  const nome = page.getByRole('textbox', { name: /^Nome/ });
  await nome.focus();
  await nome.blur();
  return nome;
}

async function esperarLinkTravado(link: Locator): Promise<void> {
  await expect(link).toHaveAttribute('aria-disabled', 'true');
  await expect(link).toHaveCSS('cursor', 'not-allowed');
}

/** O Playwright não clica em elemento aria-disabled; o evento é entregue ao tratador mesmo assim. */
async function focarEAcionar(page: Page, link: Locator): Promise<void> {
  await link.focus();
  await link.dispatchEvent('click');
  await page.keyboard.press('Enter');
}

async function confirmarRemocaoDaAc(page: Page): Promise<Locator> {
  await page.goto('/modalidades');
  await page.getByRole('button', { name: 'Remover modalidade AC' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remover modalidade' });
  await dialog.getByRole('button', { name: 'Remover', exact: true }).click();
  return dialog;
}

/** A primeira consulta da lista falha; as seguintes respondem. */
async function mockListaComFalhaNaPrimeira(page: Page): Promise<() => number> {
  let consultas = 0;
  await page.route(/\/api\/configuracao\/fatos-candidato(\?.*)?$/, (r) => responder(r, 200, []));
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, async (route) => {
    if (new URL(route.request().url()).searchParams.get('limit') === '100') {
      await responder(route, 200, [MODALIDADE]);
      return;
    }
    consultas += 1;
    if (consultas === 1) await responder(route, 500, PROBLEMA_INTERNO);
    else await responder(route, 200, [MODALIDADE]);
  });
  return () => consultas;
}

test.describe('Modalidade — escrita', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('criação pendente mantém foco e valores no campo', async ({ page }) => {
    await mockApi(page, 'POST', 422, PROBLEMA_DESCRICAO);
    await abrirCriacao(page, true);
    const descricao = page.locator('[formcontrolname="descricao"]');
    await descricao.fill('Modalidade nova');
    await page.getByRole('button', { name: 'Criar modalidade' }).click();
    const salvando = page.getByRole('button', { name: 'Salvando...' });
    await expect(descricao).toBeDisabled();
    await expect(descricao).toHaveValue('Modalidade nova');
    await expect(salvando).toBeFocused();
    await expect(salvando).toHaveAttribute('aria-disabled', 'true');
    await expect(salvando).toHaveAttribute('aria-busy', 'true');
  });

  test('recusa da criação leva o foco ao campo recusado', async ({ page }) => {
    const { liberar } = await mockApi(page, 'POST', 422, PROBLEMA_DESCRICAO);
    await abrirCriacao(page, true);
    const descricao = page.locator('[formcontrolname="descricao"]');
    await descricao.fill('Modalidade nova');
    await page.getByRole('button', { name: 'Criar modalidade' }).click();
    liberar();
    await expect(descricao).toBeEnabled();
    await expect(descricao).toBeFocused();
    await expect(descricao).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Descrição fora do padrão.')).toBeVisible();
  });

  test('criação sem Nome não é enviada e a falta aparece ligada ao campo', async ({ page }) => {
    const { envios } = await mockApi(page, 'POST', 201, 'novo-id');
    await abrirCriacao(page);
    const { natureza, composicao } = await escolherNaturezaEComposicao(page);
    const nome = await sairDoCampoNome(page);
    await expect(nome).toHaveAttribute('aria-required', 'true');
    await expect(nome).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#cfg-mod-nome-erro')).toHaveText('Campo obrigatório.');
    await page.getByRole('button', { name: 'Criar modalidade' }).click();
    await expect(natureza).not.toHaveAttribute('aria-invalid', 'true');
    await expect(composicao).not.toHaveAttribute('aria-invalid', 'true');
    expect(envios).toHaveLength(0);
  });

  test('criação com Nome já usado leva a recusa e o foco ao campo Nome', async ({ page }) => {
    const { liberar } = await mockApi(page, 'POST', 409, PROBLEMA_NOME_JA_USADO);
    await abrirCriacao(page);
    const nome = page.getByRole('textbox', { name: /^Nome/ });
    await nome.fill('Modalidade de teste Alfa');
    await page.getByRole('button', { name: 'Criar modalidade' }).click();
    liberar();
    await expect(nome).toHaveAttribute('aria-invalid', 'true');
    const recusa = page.locator('#cfg-mod-nome-erro');
    await expect(recusa).toContainText('Já existe uma modalidade ativa com este nome');
    await expect(recusa).toContainText('uniplus.configuracao.modalidade.nome_ja_existe');
    await expect(nome).toBeFocused();
  });

  test('criação impede reenvio por clique, Enter e Espaço', async ({ page }) => {
    const { liberar, envios } = await mockApi(page, 'POST', 201, 'novo-id');
    await criarComNome(page);
    const salvando = page.getByRole('button', { name: 'Salvando...' });
    await expect(salvando).toBeFocused();
    await expect(salvando).toHaveCSS('cursor', 'not-allowed');
    await salvando.dispatchEvent('click');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    expect(envios).toHaveLength(1);
    liberar();
    await expect(page).toHaveURL(/\/modalidades$/);
    expect(envios).toHaveLength(1);
  });

  test('criação pendente mantém Cancelar e Voltar à lista focáveis', async ({ page }) => {
    const { liberar, envios } = await mockApi(page, 'POST', 201, 'novo-id');
    await criarComNome(page);
    await expect(page.getByRole('button', { name: 'Salvando...' })).toBeFocused();
    for (const nome of ['Cancelar', 'Voltar à lista']) {
      const link = page.getByRole('link', { name: nome });
      await esperarLinkTravado(link);
      await focarEAcionar(page, link);
      await expect(link).toBeFocused();
      await expect(page).toHaveURL(/\/modalidades\/novo$/);
    }
    expect(envios).toHaveLength(1);
    liberar();
    await expect(page).toHaveURL(/\/modalidades$/);
  });

  test('edição mantém campos e foco durante envio e retorna à lista', async ({ page }) => {
    const { liberar, envios } = await mockApi(page, 'PUT', 204);
    await page.goto(`/modalidades/${MODALIDADE.id}`);
    const descricao = page.locator('[formcontrolname="descricao"]');
    await expect(page.locator('[formcontrolname="codigo"]')).toBeDisabled();
    await descricao.fill('Descrição atualizada');
    await page.getByRole('button', { name: 'Salvar modalidade' }).click();
    await expect(descricao).toBeDisabled();
    await expect(descricao).toHaveValue('Descrição atualizada');
    await expect(page.getByRole('button', { name: 'Salvando...' })).toBeFocused();
    expect(envios).toHaveLength(1);
    expect(envios[0].corpo).toMatchObject({ descricao: 'Descrição atualizada' });
    liberar();
    await expect(page).toHaveURL(/\/modalidades$/);
  });

  test('remoção pendente bloqueia fechamento e anuncia início e fim', async ({ page }) => {
    const { liberar, envios } = await mockApi(page, 'DELETE', 204);
    const dialog = await confirmarRemocaoDaAc(page);
    await expect(anuncio(dialog, ANUNCIO_INICIO)).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    expect(envios).toHaveLength(1);
    liberar();
    await expect(dialog).toBeHidden();
    await expect(anuncio(page, ANUNCIO_FIM)).toHaveCount(1);
  });

  test('"Tentar novamente" bem-sucedido tira o alerta e leva o foco ao título', async ({
    page,
  }) => {
    const consultas = await mockListaComFalhaNaPrimeira(page);
    await page.goto('/modalidades');
    const alerta = page.getByText('Não foi possível carregar as modalidades');
    await expect(alerta).toBeVisible();
    const tentar = page.getByRole('button', { name: 'Tentar novamente' });
    await tentar.focus();
    await tentar.click();
    await expect(tentar).toBeHidden();
    await expect(alerta).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Modalidades', level: 2 })).toBeFocused();
    expect(consultas()).toBe(2);
  });
});
