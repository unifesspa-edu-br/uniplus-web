import { randomInt, randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import {
  OPERADOR_DO_ROTEIRO,
  SEGUNDO_GESTOR_DE_ACESSOS,
  chamarApi,
  entrarComoPersona,
  garantirAssinante,
  garantirConcessao,
  garantirGestaoDeAssinantes,
  garantirOperadorDoRoteiro,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4203';
const PERSONA = OPERADOR_DO_ROTEIRO;

/** CPF fictício com os dígitos verificadores certos, novo a cada execução. */
function cpfFicticio(): string {
  const digitos = Array.from({ length: 9 }, () => randomInt(10));
  for (let posicao = 0; posicao < 2; posicao++) {
    const soma = digitos.reduce((total, d, i) => total + d * (digitos.length + 1 - i), 0);
    digitos.push(((soma * 10) % 11) % 10);
  }
  return digitos.join('');
}

/** Pessoa fictícia nova a cada execução. */
const pessoaFicticia = () => ({
  nome: `Pessoa Fictícia ${randomUUID().slice(0, 8)}`,
  cpf: cpfFicticio(),
  email: `assinante.${randomUUID().slice(0, 8)}@example.org`,
});

const rota = (unidadeId: string): string => `/api/configuracao/unidades/${unidadeId}/assinantes`;

/** Uma unidade em que a persona tem perfil, mas não a permissão do cadastro. */
async function unidadeSemAPermissao(unidadeComAPermissao: string): Promise<string> {
  const unidades = await chamarApi<{ id: string }[]>(
    SEGUNDO_GESTOR_DE_ACESSOS,
    'GET',
    '/api/organizacao/unidades?limit=100',
  );
  expect(unidades.status).toBe(200);
  const outra = unidades.corpo.find((unidade) => unidade.id !== unidadeComAPermissao);
  expect(outra, 'A base precisa de ao menos duas unidades.').toBeDefined();
  const perfil = await garantirPerfil(
    'Consulta de inscrições da unidade (E2E)',
    'Consulta as inscrições dos processos da unidade.',
    ['selecao:inscricoes:consultar'],
  );
  await garantirConcessao(PERSONA, perfil, outra?.id ?? '');
  return outra?.id ?? '';
}

function respostaDe(pagina: Page, metodo: string, sufixo: string): Promise<Response> {
  return pagina.waitForResponse((r) => r.request().method() === metodo && r.url().endsWith(sufixo));
}

async function preencherCadastro(pagina: Page, nome: string, cpf: string): Promise<Locator> {
  await pagina.getByRole('button', { name: 'Novo assinante' }).click();
  const painel = pagina.getByRole('dialog', { name: 'Formulário de assinante' });
  await painel.getByLabel('Nome').fill(nome);
  await painel.getByLabel('CPF').fill(cpf);
  await painel.getByLabel('E-mail').fill(`assinante.${randomUUID().slice(0, 8)}@example.org`);
  await painel.getByLabel('Telefone com DDD').fill('(94) 99123-4567');
  return painel;
}

test.describe('Cadastro de assinantes na API real', () => {
  let unidade = '';
  let outraUnidade = '';

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    await garantirOperadorDoRoteiro();
    unidade = await unidadeDoCertame();
    await garantirGestaoDeAssinantes(unidade, PERSONA);
    outraUnidade = await unidadeSemAPermissao(unidade);
  });

  test('lista, cadastra, reenvia o convite e respeita a permissão da unidade', async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const jaCadastrada = pessoaFicticia();
    const idJaCadastrada = await garantirAssinante(unidade, jaCadastrada, PERSONA);
    const pagina = await entrarComoPersona(browser, APP, PERSONA, '/assinantes');
    try {
      const escolha = pagina.getByLabel('Unidade', { exact: true });
      await escolha.selectOption(unidade);
      await expect(pagina.locator(`tr[data-assinante-id="${idJaCadastrada}"]`)).toContainText(
        jaCadastrada.nome,
      );

      const nome = `Pessoa Fictícia ${randomUUID().slice(0, 8)}`;
      const cpf = cpfFicticio();
      const painel = await preencherCadastro(pagina, nome, cpf);
      const cadastrado = respostaDe(pagina, 'POST', rota(unidade));
      await painel.getByRole('button', { name: 'Cadastrar assinante' }).click();
      expect((await cadastrado).status()).toBe(201);
      const { id } = (await (await cadastrado).json()) as { id: string };

      const linha = pagina.locator(`tr[data-assinante-id="${id}"]`);
      await expect(linha).toContainText(nome);
      await expect(linha).toContainText(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
      await expect(linha).toContainText('Pendente');
      await expect(pagina.locator('body')).not.toContainText(cpf);
      expect((await runAxeWcagAA(pagina)).violations).toEqual([]);

      const reenviado = respostaDe(pagina, 'POST', `/${id}/reenvio-do-convite`);
      await linha.getByRole('button', { name: `Reenviar convite para ${nome}` }).click();
      expect((await reenviado).status()).toBe(200);
      await expect(pagina.getByText('Convite reenviado.').first()).toBeVisible();

      // Outra pessoa altera o cadastro: o reenvio seguinte leva a versão antiga.
      const atual = await chamarApi<{ versaoDoCadastro: number }>(
        PERSONA,
        'GET',
        `${rota(unidade)}/${id}`,
      );
      const alterado = await chamarApi(PERSONA, 'PATCH', `${rota(unidade)}/${id}`, {
        corpo: { nome: `${nome} Alterada` },
        cabecalhos: { 'if-match': `"${atual.corpo.versaoDoCadastro}"` },
      });
      expect(alterado.status).toBe(200);
      const recusado = respostaDe(pagina, 'POST', `/${id}/reenvio-do-convite`);
      await linha.getByRole('button', { name: `Reenviar convite para ${nome}` }).click();
      expect((await recusado).status()).toBe(412);
      await expect(linha).toContainText(`${nome} Alterada`);

      const repetido = await preencherCadastro(pagina, nome, cpf);
      const conflito = respostaDe(pagina, 'POST', rota(unidade));
      await repetido.getByRole('button', { name: 'Cadastrar assinante' }).click();
      expect((await conflito).status()).toBe(409);
      await expect(repetido.getByLabel('CPF')).toHaveAttribute('aria-invalid', 'true');
      await repetido.getByRole('button', { name: 'Cancelar' }).click();

      const semAcesso = respostaDe(pagina, 'GET', rota(outraUnidade));
      await escolha.selectOption(outraUnidade);
      expect((await semAcesso).status()).toBe(404);
      await expect(
        pagina.getByText('Não foi possível abrir o cadastro nesta unidade'),
      ).toBeVisible();
      await expect(pagina.getByRole('button', { name: 'Novo assinante' })).toHaveCount(0);
    } finally {
      await pagina.context().close();
    }
  });

  test('mostra os contatos, altera, desativa, reativa, transfere e remove', async ({ browser }) => {
    test.setTimeout(240_000);
    const pessoa = pessoaFicticia();
    const engano = pessoaFicticia();
    const id = await garantirAssinante(unidade, pessoa, PERSONA);
    await garantirAssinante(unidade, engano, PERSONA);
    const destino = await chamarApi<{ sigla: string; nome: string }>(
      SEGUNDO_GESTOR_DE_ACESSOS,
      'GET',
      `/api/organizacao/unidades/${outraUnidade}`,
    );
    const pagina = await entrarComoPersona(browser, APP, PERSONA, '/assinantes');
    try {
      await pagina.getByLabel('Unidade', { exact: true }).selectOption(unidade);
      const linha = pagina.locator(`tr[data-assinante-id="${id}"]`);
      const acionar = (acao: string) =>
        linha.getByRole('button', { name: `${acao} ${pessoa.nome}` }).click();

      await expect(pagina.locator('body')).not.toContainText(pessoa.email);
      await acionar('Ver contatos de');
      const contatos = pagina.getByRole('dialog', { name: `Contatos de ${pessoa.nome}` });
      await expect(contatos).toContainText(pessoa.email);
      await contatos.getByRole('button', { name: 'Fechar' }).last().click();
      await expect(pagina.locator('body')).not.toContainText(pessoa.email);

      await acionar('Editar');
      const painel = pagina.getByRole('dialog', { name: 'Formulário de assinante' });
      await expect(painel.getByLabel('Telefone com DDD')).toHaveValue('(94) 99123-4567');
      expect((await runAxeWcagAA(pagina)).violations).toEqual([]);

      // Outra pessoa altera o cadastro com o painel aberto: o envio leva a versão antiga.
      const atual = await chamarApi<{ versaoDoCadastro: number }>(
        PERSONA,
        'GET',
        `${rota(unidade)}/${id}`,
      );
      await chamarApi(PERSONA, 'PATCH', `${rota(unidade)}/${id}`, {
        corpo: { telefone: '9433334444' },
        cabecalhos: { 'if-match': `"${atual.corpo.versaoDoCadastro}"` },
      });
      pessoa.nome = `${pessoa.nome} Alterada`;
      await painel.getByLabel('Nome').fill(pessoa.nome);
      const recusada = respostaDe(pagina, 'PATCH', `/${id}`);
      await painel.getByRole('button', { name: 'Salvar alterações' }).click();
      expect((await recusada).status()).toBe(412);
      await expect(painel.getByLabel('Telefone com DDD')).toHaveValue('(94) 3333-4444');
      await expect(painel.getByLabel('Nome')).toHaveValue(pessoa.nome);
      const aceita = respostaDe(pagina, 'PATCH', `/${id}`);
      await painel.getByRole('button', { name: 'Salvar alterações' }).click();
      expect((await aceita).status()).toBe(200);
      await expect(linha).toContainText(pessoa.nome);

      await acionar('Desativar');
      await pagina.getByTestId('confirm-dialog-confirm').click();
      await expect(linha).toContainText('Inativa');
      await acionar('Reativar');
      await pagina.getByTestId('confirm-dialog-confirm').click();
      await expect(linha.getByRole('cell', { name: 'Ativa', exact: true })).toBeVisible();

      await acionar('Transferir');
      const transferencia = pagina.getByRole('dialog', { name: 'Transferir assinante' });
      await transferencia.getByRole('combobox', { name: 'Unidade de destino' }).click();
      await transferencia
        .getByRole('option', { name: `${destino.corpo.sigla} — ${destino.corpo.nome}` })
        .click();
      const transferida = respostaDe(pagina, 'POST', `/${id}/transferencia`);
      await transferencia.getByRole('button', { name: 'Transferir' }).click();
      expect((await transferida).status()).toBe(200);
      await expect(linha).toHaveCount(0);

      await pagina.getByRole('button', { name: `Remover ${engano.nome}` }).click();
      await pagina.getByTestId('confirm-dialog-confirm').click();
      await expect(pagina.getByRole('cell', { name: engano.nome })).toHaveCount(0);
    } finally {
      await pagina.context().close();
    }
  });
});
