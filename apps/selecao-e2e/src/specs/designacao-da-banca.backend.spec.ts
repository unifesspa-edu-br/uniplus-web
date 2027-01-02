import { randomUUID } from 'node:crypto';
import { expect, type Locator, type Page, type Request } from '@playwright/test';
import type {
  AnalisesComBancasDoProcessoDto,
  DetalheDaPortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  BRUNA,
  PDF_MINIMO,
  chamarApi,
  entrarComoPersona,
  enviarPelaUrlAssinada,
  garantirConcessao,
  garantirPerfil,
  identidadeDoToken,
  OPERADOR_DO_ROTEIRO,
  tokenDaPersona,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { test } from '../fixtures/auth.fixture';
import {
  criarProcesso,
  hojeEmBelem,
  prepararCatalogosDoRoteiro,
} from '../fixtures/retificacao-da-api';

const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const PRAZO_DA_VERIFICACAO_DO_TERMO_MS = 180_000;
const PRAZO_DE_CADA_ACAO_MS = 30_000;
const OUTRAS_PESSOAS = ['erick.ramos', 'breno.novaes'] as const;
const CPF_SEM_CONTA = '12345678909';
const ORIENTACAO_DA_CONTA =
  'Peça à pessoa que acesse o Uni+ e tente novamente. Se ela já acessou e a conta continuar indisponível, procure o suporte institucional.';
const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:designar',
];

async function prepararAcesso(): Promise<void> {
  await prepararCatalogosDoRoteiro();
  const perfil = await garantirPerfil(
    `Designação de banca ${randomUUID()}`,
    'Acesso para designar pessoas na banca de um processo fictício.',
    PERMISSOES,
  );
  await garantirConcessao(OPERADOR_DO_ROTEIRO, perfil, await unidadeDoCertame());
}

async function criarPortaria(base: string, analiseId: string, numero: string): Promise<string> {
  const resposta = await chamarApi<{ id: string }>(
    OPERADOR_DO_ROTEIRO,
    'POST',
    `${base}/portarias`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.portaria-de-designacao.v1+json' },
      corpo: { numero, data: hojeEmBelem(), analises: [analiseId] },
    },
  );
  expect(resposta.status, 'Cadastro da portaria').toBe(201);
  return resposta.corpo.id;
}

async function incluirNaPortaria(base: string, usuario: string): Promise<string> {
  const conta = identidadeDoToken(await tokenDaPersona(usuario));
  if (!conta.cpf) throw new Error('A conta da pessoa do catálogo não informou CPF.');
  const inicio = await chamarApi<{ termoId: string; url: string }>(
    OPERADOR_DO_ROTEIRO,
    'POST',
    `${base}/termos`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.envio-do-termo-da-banca.v1+json' },
      corpo: { tamanhoBytes: PDF_MINIMO.length },
    },
  );
  expect(inicio.status, 'Preparação do termo').toBe(201);
  const eTag = await enviarPelaUrlAssinada(inicio.corpo.url, 'application/pdf', PDF_MINIMO);
  const resposta = await chamarApi<{ id: string; code?: string }>(
    OPERADOR_DO_ROTEIRO,
    'POST',
    `${base}/pessoas`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.pessoa-da-portaria.v1+json' },
      corpo: {
        cpf: conta.cpf,
        telefone: '94999990000',
        email: conta.email,
        termo: { id: inicio.corpo.termoId, eTag },
      },
    },
  );
  expect(resposta.status, `Inclusão de pessoa na portaria: ${resposta.corpo.code ?? ''}`).toBe(201);
  return resposta.corpo.id;
}

async function incluirBrunaPelaTela(pagina: Page, numero: string): Promise<void> {
  const conta = identidadeDoToken(await tokenDaPersona(BRUNA.usuario));
  if (!conta.cpf) throw new Error('A conta da pessoa do catálogo não informou CPF.');
  await pagina.getByRole('button', { name: `Pessoas da portaria ${numero}`, exact: true }).click();
  await pagina
    .getByRole('button', { name: `Incluir pessoa na portaria ${numero}`, exact: true })
    .click();
  const dialogo = pagina.getByRole('dialog', { name: `Incluir pessoa na portaria ${numero}` });
  await dialogo.getByLabel('CPF da pessoa', { exact: true }).fill(conta.cpf);
  await dialogo.getByRole('button', { name: 'Consultar conta', exact: true }).click();
  await expect(dialogo.getByText(BRUNA.nome, { exact: true })).toBeVisible();
  await dialogo.getByLabel('Telefone com DDD', { exact: true }).fill('94999990000');
  await dialogo.getByLabel('E-mail de contato', { exact: true }).fill(conta.email);
  await dialogo.locator('input[type="file"]').setInputFiles({
    name: 'termo.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_MINIMO,
  });
  await dialogo
    .getByRole('checkbox', { name: 'Conferi a assinatura do gov.br', exact: true })
    .press('Space');
  await dialogo.getByRole('button', { name: 'Incluir', exact: true }).click();
  await expect(dialogo.getByLabel('CPF da pessoa', { exact: true })).toHaveValue('');
  await pagina.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(pagina.getByRole('rowheader', { name: BRUNA.nome, exact: true })).toBeVisible();
}

async function consultarContaInexistente(dialogo: Locator): Promise<void> {
  await dialogo.getByLabel('CPF da pessoa').fill(CPF_SEM_CONTA);
  await dialogo.getByRole('button', { name: 'Consultar conta' }).click();
  await expect(dialogo.getByLabel('CPF da pessoa')).toHaveAccessibleDescription(
    ORIENTACAO_DA_CONTA,
  );
  await expect(dialogo.getByLabel('Telefone com DDD')).toHaveCount(0);
}

async function conferirRecusaSemInclusao(pagina: Page, dialogo: Locator): Promise<void> {
  let inclusoes = 0;
  const observarInclusao = (pedido: Request): void => {
    inclusoes += Number(
      pedido.method() === 'POST' && /\/portarias\/[^/]+\/pessoas$/.test(pedido.url()),
    );
  };
  pagina.on('request', observarInclusao);
  await consultarContaInexistente(dialogo);
  await dialogo.getByRole('button', { name: 'Incluir', exact: true }).click();
  await expect(dialogo.getByLabel('CPF da pessoa')).toHaveAccessibleDescription(
    ORIENTACAO_DA_CONTA,
  );
  expect(inclusoes).toBe(0);
  pagina.off('request', observarInclusao);
}

async function consultarPessoaSemConta(pagina: Page, numero: string): Promise<void> {
  await pagina.getByRole('button', { name: `Pessoas da portaria ${numero}`, exact: true }).click();
  await pagina
    .getByRole('button', { name: `Incluir pessoa na portaria ${numero}`, exact: true })
    .click();
  const dialogo = pagina.getByRole('dialog', { name: `Incluir pessoa na portaria ${numero}` });
  await conferirRecusaSemInclusao(pagina, dialogo);
  await pagina.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await pagina.getByRole('button', { name: `Pessoas da portaria ${numero}`, exact: true }).click();
}

async function idDaPessoaNaPortaria(base: string, nome: string): Promise<string> {
  const resposta = await chamarApi<DetalheDaPortariaDto>(OPERADOR_DO_ROTEIRO, 'GET', base, {
    cabecalhos: { accept: 'application/vnd.uniplus.portaria-de-designacao.v1+json' },
  });
  expect(resposta.status, 'Consulta da portaria').toBe(200);
  const pessoa = resposta.corpo.pessoas.find((item) => item.nome === nome);
  if (!pessoa) throw new Error('Pessoa incluída não encontrada na portaria.');
  return pessoa.id;
}

async function aguardarTermos(base: string, ids: readonly string[]): Promise<void> {
  await expect
    .poll(
      async () => {
        const resposta = await chamarApi<DetalheDaPortariaDto>(OPERADOR_DO_ROTEIRO, 'GET', base, {
          cabecalhos: { accept: 'application/vnd.uniplus.portaria-de-designacao.v1+json' },
        });
        expect(resposta.status, 'Consulta da portaria').toBe(200);
        return ids.every((id) =>
          resposta.corpo.pessoas.some((pessoa) => pessoa.id === id && pessoa.podeSerEscolhida),
        );
      },
      { timeout: PRAZO_DA_VERIFICACAO_DO_TERMO_MS },
    )
    .toBe(true);
}

async function incluirNaBanca(pagina: Page, pessoaId: string, funcao: string): Promise<void> {
  await pagina.getByRole('button', { name: 'Incluir integrante', exact: true }).click();
  const dialogo = pagina.getByRole('dialog', { name: 'Incluir integrante da banca' });
  await expect(dialogo.getByRole('option', { name: /Escolha a pessoa/ })).toBeAttached();
  await expect(dialogo.locator(`option[value="${pessoaId}"]`)).toBeAttached();
  await dialogo.getByRole('combobox', { name: /^Pessoa/ }).selectOption(pessoaId);
  await dialogo.getByRole('combobox', { name: /^Titularidade/ }).selectOption('TITULAR');
  await dialogo.getByRole('combobox', { name: /^Função/ }).selectOption(funcao);
  await dialogo.getByLabel('Início da vigência').fill(`${hojeEmBelem()}T00:00`);
  await dialogo.getByRole('button', { name: 'Incluir pessoa' }).click();
  await expect(dialogo).toBeHidden();
}

async function abrirMinhasDesignacoes(pagina: Page): Promise<void> {
  await pagina.goto('/dashboard');
  await pagina
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas designações' })
    .click();
  await expect(pagina.getByRole('heading', { name: 'Minhas designações' })).toBeVisible();
}

test('mostra a própria designação e sua revogação', async ({ browser }) => {
  test.setTimeout(900_000);
  await prepararAcesso();
  const processoId = await criarProcesso();
  const base = `/api/selecao/processos-seletivos/${processoId}`;
  const analises = await chamarApi<AnalisesComBancasDoProcessoDto>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `${base}/analises-com-bancas`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.analises-com-bancas-do-processo.v1+json' },
    },
  );
  expect(analises.status, 'Consulta das bancas do processo').toBe(200);
  const analise = analises.corpo.analises.find((item) => item.bancas.length > 0);
  if (!analise) throw new Error('O processo publicado não tem banca.');
  // A API guarda o número em maiúsculas, e a tela o mostra como foi guardado.
  const numero = randomUUID().toUpperCase();
  const portariaId = await criarPortaria(base, analise.bancaDeclaradaId, numero);
  const portaria = `${base}/portarias/${portariaId}`;
  const quemDesigna = await entrarComoPersona(
    browser,
    APLICACAO,
    OPERADOR_DO_ROTEIRO,
    `/acompanhamento/processos/${processoId}?aba=bancas`,
  );
  const designada = await entrarComoPersona(browser, APLICACAO, BRUNA.usuario);
  for (const pagina of [quemDesigna, designada]) pagina.setDefaultTimeout(PRAZO_DE_CADA_ACAO_MS);
  try {
    await consultarPessoaSemConta(quemDesigna, numero);
    await incluirBrunaPelaTela(quemDesigna, numero);
    const pessoas = [await idDaPessoaNaPortaria(portaria, BRUNA.nome)];
    for (const usuario of OUTRAS_PESSOAS) pessoas.push(await incluirNaPortaria(portaria, usuario));
    await aguardarTermos(portaria, pessoas);
    const nomeDaBanca = `${analise.rotulo} ${analise.bancas[0].numero}`;
    await quemDesigna
      .locator('sel-banca-do-processo')
      .getByRole('button', { name: `${nomeDaBanca} (fechada)`, exact: true })
      .click();
    await incluirNaBanca(quemDesigna, pessoas[0], 'PRESIDENCIA');
    await incluirNaBanca(quemDesigna, pessoas[1], 'INTEGRANTE');
    await incluirNaBanca(quemDesigna, pessoas[2], 'INTEGRANTE');
    await quemDesigna.getByRole('button', { name: 'Confirmar composição' }).click();
    const confirmacao = quemDesigna.getByRole('dialog', {
      name: 'Confirmar a composição da banca',
    });
    await confirmacao.getByRole('button', { name: /^Confirmar/ }).click();
    await expect(confirmacao).toBeHidden();

    await abrirMinhasDesignacoes(designada);
    const item = designada.getByRole('listitem').filter({ hasText: numero });
    const nomeDaAnalise = `${analise.rotulo} — ${analise.etapa?.nome ?? analise.fase.nome}`;
    const nomeNaLista = analise.bancas.length === 1 ? nomeDaAnalise : `${nomeDaAnalise} — banca 1`;
    await expect(item.getByRole('heading')).toHaveText(nomeNaLista);
    await expect(item).toContainText('Presidência');
    await expect(item).toContainText('Em exercício');
    const linha = quemDesigna
      .locator('sel-banca-do-processo')
      .getByRole('row')
      .filter({ hasText: BRUNA.nome });
    await linha.getByRole('button', { name: /^Revogar/ }).click();
    const revogacao = quemDesigna.getByRole('dialog', { name: 'Revogar a designação' });
    await revogacao.getByRole('button', { name: 'Revogar designação' }).click();
    await expect(revogacao).toBeHidden();
    await expect(linha).toContainText('Revogada');
    await abrirMinhasDesignacoes(designada);
    await expect(item).toContainText('Revogada');
  } finally {
    await quemDesigna.context().close();
    await designada.context().close();
  }
});
