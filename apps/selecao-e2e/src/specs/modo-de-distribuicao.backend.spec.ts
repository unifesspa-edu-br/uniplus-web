import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  chamarApi,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  OPERADOR_DO_ROTEIRO,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import type { AnalisesComBancasDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { criarProcesso, prepararCatalogosDoRoteiro } from '../fixtures/retificacao-da-api';
import { botaoDoModo, janelaDoModo, painelDoModo } from '../support/api-do-modo-de-distribuicao';

/**
 * A unidade define o modo de distribuição de um processo publicado na API real, e a conta que só
 * consulta as bancas vê o modo sem poder mudá-lo.
 */

const PRAZO_DO_CENARIO_MS = 900_000;
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const processos = '/api/selecao/processos-seletivos';
const QUEM_DEFINE = 'andre.barbosa';
const QUEM_SO_CONSULTA = 'ayla.luz';
const CONSULTAR = ['selecao:processos:acompanhar', 'selecao:bancas:consultar'];

/**
 * O roteiro da API publica o processo. A habilitação dele, organizada em chamadas e sem banca,
 * ganha a de entrevista, que vale com uma só e não pede motivos de indeferimento na fase.
 */
const ROTEIRO = `set -euo pipefail
source "$1"
eval "$(declare -f api | sed '1s/^api /api_do_roteiro /')"
api() {
  if [ "$1" = PUT ] && [[ "$2" == */cronograma-fases ]]; then
    local banca fases
    banca=$(banca_requerida BANCA_ENTREVISTA)
    fases=$(jq -c --argjson banca "$banca" --arg fase "$FASE_HABILITACAO_ID" 'map(if .tipoFaseId == $fase then .bancasRequeridas += [$banca] else . end)' <<< "$3")
    set -- "$1" "$2" "$fases"
  fi
  api_do_roteiro "$@"
}
main`;

async function concederNaUnidade(conta: string, nome: string, permissoes: string[]): Promise<void> {
  const perfil = await garantirPerfil(
    nome,
    'Acesso fictício às bancas do processo de teste.',
    permissoes,
  );
  await garantirConcessao(conta, perfil, await unidadeDoCertame());
}

async function faseDeHabilitacao(id: string): Promise<string> {
  const caminho = `${processos}/${id}`;
  const resposta = await chamarApi<ProcessoSeletivoDto>(OPERADOR_DO_ROTEIRO, 'GET', caminho);
  expect(resposta.status).toBe(200);
  const fase = resposta.corpo.cronogramaFases.find((item) => item.codigo === 'HABILITACAO');
  if (!fase) throw new Error('O processo publicado precisa da fase de habilitação.');
  return fase.id;
}

/** Quem só cuida das bancas não recebe a configuração: a aba não pode depender dela. */
async function conferirQueNaoRecebeAsFases(conta: string, id: string): Promise<void> {
  const resposta = await chamarApi<ProcessoSeletivoDto>(conta, 'GET', `${processos}/${id}`);
  expect(resposta.status).toBe(200);
  expect(resposta.corpo.cronogramaFases ?? []).toHaveLength(0);
}

type AnaliseDaFase = AnalisesComBancasDto['analises'][number];
type AnaliseComModo = AnaliseDaFase & {
  readonly formaDeEncaminhamento: NonNullable<AnaliseDaFase['formaDeEncaminhamento']>;
};

/** A fase também lista as análises que não distribuem pessoas; o modo é da que distribui. */
async function lerOModo(id: string): Promise<AnaliseComModo> {
  const caminho = `${processos}/${id}/fases/${await faseDeHabilitacao(id)}/analises-com-bancas`;
  const resposta = await chamarApi<AnalisesComBancasDto>(QUEM_DEFINE, 'GET', caminho);
  expect(resposta.status).toBe(200);
  const comModo = resposta.corpo.analises.filter(
    (analise): analise is AnaliseComModo => analise.formaDeEncaminhamento !== null,
  );
  expect(comModo).toHaveLength(1);
  return comModo[0];
}

async function abrirAsBancas(browser: Browser, conta: string, id: string): Promise<Page> {
  const rota = `/acompanhamento/processos/${id}?aba=bancas`;
  const pagina = await entrarComoPersona(browser, APLICACAO, conta, rota);
  await pagina.goto(rota);
  await expect(painelDoModo(pagina)).toContainText('Banca de cada pessoa');
  return pagina;
}

async function escolherAutomatica(pagina: Page): Promise<void> {
  await botaoDoModo(pagina).click();
  await janelaDoModo(pagina).locator('label.radio').filter({ hasText: 'Automática' }).click();
  await janelaDoModo(pagina).getByRole('button', { name: 'Confirmar' }).click();
  await expect(janelaDoModo(pagina)).toBeHidden();
  await expect(painelDoModo(pagina)).toContainText('Banca de cada pessoa: escolha automática');
}

test.beforeAll(async () => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  await prepararCatalogosDoRoteiro();
});

test('grava o modo de distribuição na API e não o oferece a quem só consulta as bancas', async ({
  browser,
}) => {
  test.setTimeout(PRAZO_DO_CENARIO_MS);
  const id = await criarProcesso(ROTEIRO);
  await concederNaUnidade(QUEM_DEFINE, 'E2E bancas — definir o modo de distribuição', [
    ...CONSULTAR,
    'selecao:bancas:designar',
  ]);
  await concederNaUnidade(QUEM_SO_CONSULTA, 'E2E bancas — consultar o modo de distribuição', [
    ...CONSULTAR,
  ]);

  expect((await lerOModo(id)).formaDeEncaminhamento?.definida).toBe(false);

  const daUnidade = await abrirAsBancas(browser, QUEM_DEFINE, id);
  try {
    await escolherAutomatica(daUnidade);
    await daUnidade.reload();
    await expect(painelDoModo(daUnidade)).toContainText('Banca de cada pessoa: escolha automática');
  } finally {
    await daUnidade.context().close();
  }
  const gravado = await lerOModo(id);
  expect(gravado.formaDeEncaminhamento?.definida).toBe(true);
  expect(gravado.formaDeEncaminhamento?.forma.codigo).toBe('AUTOMATICA');

  await conferirQueNaoRecebeAsFases(QUEM_SO_CONSULTA, id);
  const soConsulta = await abrirAsBancas(browser, QUEM_SO_CONSULTA, id);
  try {
    await expect(painelDoModo(soConsulta)).toContainText(
      'Banca de cada pessoa: escolha automática',
    );
    await expect(botaoDoModo(soConsulta)).toHaveCount(0);
  } finally {
    await soConsulta.context().close();
  }
});
