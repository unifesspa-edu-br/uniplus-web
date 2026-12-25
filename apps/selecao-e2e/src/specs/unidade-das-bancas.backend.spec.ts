import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  chamarApi,
  entrarComoPersona,
  OPERADOR_DO_ROTEIRO,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { prepararDocumento } from '../support/documento-da-importacao';
import {
  adiarOFimDaUltimaFase,
  esperarEnvio,
  importarECadastrar,
} from '../support/gravacao-contra-a-api-real';
import { irAoPasso } from '../support/navega-passo';
import { gravarEAvancar } from '../support/passos-dos-documentos-na-ordem';

/** A unidade escolhida na etapa continua gravada depois de reabrir o processo e gravar de novo. */

const PRAZO_DO_CENARIO_MS = 900_000;
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const CAMPO = 'Unidade que cuida das bancas';
const processos = '/api/selecao/processos-seletivos';

interface Unidade {
  readonly id: string;
  readonly sigla: string;
  readonly nome: string;
}

async function lerUnidade(): Promise<Unidade> {
  const id = await unidadeDoCertame();
  const resposta = await chamarApi<Unidade>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `/api/organizacao/unidades/${id}`,
  );
  expect(resposta.status).toBe(200);
  return resposta.corpo;
}

async function primeiraEtapa(id: string): Promise<ProcessoSeletivoDto['etapas'][number]> {
  const resposta = await chamarApi<ProcessoSeletivoDto>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `${processos}/${id}`,
  );
  expect(resposta.status).toBe(200);
  const [etapa] = resposta.corpo.etapas;
  expect(etapa, 'o processo do roteiro precisa de uma etapa').toBeDefined();
  return etapa;
}

/** Abre as fases até a da etapa aparecer e abre a etapa. */
async function abrirAEtapa(pagina: Page, nome: string, info: TestInfo): Promise<void> {
  await irAoPasso(pagina, 'Cronograma', info);
  const resumo = pagina.locator('.etapa-resumo').filter({ hasText: nome });
  const fases = pagina.locator('.fase-alternar');
  await expect(fases.first()).toBeVisible();
  const quantidade = await fases.count();
  for (let indice = 0; indice < quantidade && !(await resumo.isVisible()); indice++) {
    await fases.nth(indice).click();
  }
  await resumo.click();
}

/** Grava o passo e devolve a unidade que a tela enviou na etapa. */
async function gravar(pagina: Page, id: string, etapaId: string): Promise<string | undefined> {
  const envio = esperarEnvio(pagina, 'PUT', `${processos}/${id}/etapas`);
  await gravarEAvancar(pagina);
  const gravacao = await envio;
  expect(gravacao.ok(), await gravacao.text()).toBe(true);
  const enviadas = gravacao.request().postDataJSON() as {
    id?: string;
    unidadeDasBancasId?: string;
  }[];
  return enviadas.find((etapa) => etapa.id === etapaId)?.unidadeDasBancasId;
}

test('grava a unidade das bancas da etapa e a mantém ao reabrir e gravar de novo', async ({
  browser,
}, info) => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  const documento = await prepararDocumento();
  const unidade = await lerUnidade();
  const rotulo = `${unidade.sigla} — ${unidade.nome}`;
  const pagina = await entrarComoPersona(
    browser,
    APLICACAO,
    OPERADOR_DO_ROTEIRO,
    '/processo-seletivo',
  );
  try {
    const id = await importarECadastrar(pagina, documento.texto);
    const etapa = await primeiraEtapa(id);
    await abrirAEtapa(pagina, etapa.identificacao.nome, info);
    await pagina.getByRole('combobox', { name: CAMPO }).fill(unidade.sigla);
    await pagina.getByRole('listbox').getByRole('option', { name: rotulo }).click();
    expect(await gravar(pagina, id, etapa.id)).toBe(unidade.id);
    expect((await primeiraEtapa(id)).unidadeDasBancas?.origemId).toBe(unidade.id);

    await pagina.goto(`${APLICACAO}/processo-seletivo/${id}`);
    await abrirAEtapa(pagina, etapa.identificacao.nome, info);
    await expect(pagina.getByRole('combobox', { name: CAMPO })).toHaveValue(rotulo);
    await adiarOFimDaUltimaFase(pagina);
    expect(await gravar(pagina, id, etapa.id)).toBe(unidade.id);
    expect((await primeiraEtapa(id)).unidadeDasBancas?.origemId).toBe(unidade.id);
  } finally {
    await pagina.context().close();
  }
});
