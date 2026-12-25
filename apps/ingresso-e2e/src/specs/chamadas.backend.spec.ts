import { expect, test, type Page } from '@playwright/test';
import {
  chamarApi,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  prepararAcessosDaSimulacao,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';

/**
 * Uma conta que consulta e publica chamadas, sem poder configurar o processo, percorre a lista das
 * fases, a página de uma fase e «Preparar chamada» de um processo publicado na API real.
 */

const PRAZO_DO_CENARIO_MS = 180_000;
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4201';
const PROCESSO_ID = process.env['E2E_PROCESSO_ID'] ?? '';
const PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO_ID}`;
/** Pessoa fictícia do catálogo que nenhum outro teste nem roteiro usa. */
const CONTA = 'lucia.almeida';
/** As cinco que a API exige de quem publica uma chamada. */
const PERMISSOES = [
  'ingresso:chamadas:consultar',
  'ingresso:chamadas:publicar',
  'ingresso:convocacoes:consultar',
  'ingresso:dados-identificadores:consultar',
  'ingresso:dados-sensiveis:consultar',
];

interface Fase {
  chave: string;
  tipoFaseNome: string;
  organizadaEmChamadas: boolean;
}

interface VersaoPublicada {
  configuracao: { nome: string; cronogramaFases: { fases: Fase[] } };
}

async function lerNaApi<T>(caminho: string, recurso: string): Promise<T> {
  const resposta = await chamarApi<T>(CONTA, 'GET', caminho, {
    cabecalhos: { accept: `application/vnd.uniplus.${recurso}.v1+json` },
  });
  expect(resposta.status).toBe(200);
  return resposta.corpo;
}

/** A versão publicada do processo, depois de conferir que a conta não vê a configuração dele. */
async function lerSemConfigurar(): Promise<VersaoPublicada> {
  const processo = await lerNaApi<{ cronogramaFases: unknown[] }>(PROCESSO, 'processo-seletivo');
  expect(processo.cronogramaFases).toEqual([]);
  return lerNaApi(`${PROCESSO}/snapshot-vigente`, 'snapshot-vigente-processo-seletivo');
}

async function abrirAFase(pagina: Page, fases: readonly Fase[]): Promise<void> {
  const [primeira, ...outras] = fases;
  if (outras.length > 0) {
    for (const { tipoFaseNome } of fases) {
      await expect(pagina.getByRole('link', { name: tipoFaseNome, exact: true })).toBeVisible();
    }
    await pagina.getByRole('link', { name: primeira.tipoFaseNome, exact: true }).click();
  }
  await expect(pagina).toHaveURL(new RegExp(`/chamadas/${PROCESSO_ID}/${primeira.chave}$`));
  await expect(pagina.getByRole('heading', { name: 'Nenhuma chamada publicada' })).toBeVisible();
}

/** O processo de teste não tem classificação: a API recusa a proposta, e a tela diz por quê. */
async function prepararAChamada(pagina: Page): Promise<void> {
  await pagina.getByRole('link', { name: 'Preparar chamada' }).click();
  await expect(pagina.getByRole('heading', { level: 1, name: 'Preparar chamada' })).toBeVisible();
  await pagina.getByLabel('Número da chamada').fill('1');
  await pagina.getByRole('button', { name: 'Ver os totais' }).click();
  await expect(pagina.getByText('Não é possível preparar esta chamada')).toBeVisible();
  await expect(
    pagina.getByText('Publique o resultado definitivo do processo antes de montar a lista'),
  ).toBeVisible();
}

test.beforeAll(async () => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  expect(PROCESSO_ID, 'Informe E2E_PROCESSO_ID com um processo publicado.').not.toBe('');
  await prepararAcessosDaSimulacao();
  const perfil = await garantirPerfil(
    'E2E chamadas — publicar sem configurar',
    'Acesso fictício às chamadas do processo de teste.',
    PERMISSOES,
  );
  await garantirConcessao(CONTA, perfil, await unidadeDoCertame());
});

test('mostra as fases, a fase e o preparo da chamada a quem não configura o processo', async ({
  browser,
}) => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  const { configuracao } = await lerSemConfigurar();
  const fases = configuracao.cronogramaFases.fases.filter((fase) => fase.organizadaEmChamadas);
  expect(fases.length).toBeGreaterThan(0);
  const pagina = await entrarComoPersona(browser, APLICACAO, CONTA, `/chamadas/${PROCESSO_ID}`);
  try {
    await expect(pagina.getByText(configuracao.nome)).toBeVisible();
    await abrirAFase(pagina, fases);
    await prepararAChamada(pagina);
  } finally {
    await pagina.context().close();
  }
});
