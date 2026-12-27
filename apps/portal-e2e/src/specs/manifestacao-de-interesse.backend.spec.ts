import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import type {
  ManifestacaoDeInteresseDoCandidatoDto,
  ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import {
  aprovarCatalogoInicial,
  caminhoDoRoteiro,
  chamarApi,
  descricaoDoErroDaApi,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  horizontalOverflow,
  OPERADOR_DO_ROTEIRO,
  prepararAcessosDaSimulacao,
  resetPasswords,
  rodarRoteiroDeProcesso,
  runAxeWcagAA,
  SENHA_DAS_PERSONAS,
  tabAte,
} from '@uniplus/shared-e2e';
import { enviarPeloTeclado, esperarComprovanteDoEnvio } from '../support/passos-da-inscricao';
import {
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import { HELENA, PERSONA, type Persona } from '../support/persona-da-inscricao';

const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4202';
const RESPONSAVEL = 'lucia.almeida';
const RECURSO = 'application/vnd.uniplus.processo-seletivo.v1+json';
function exigir<T>(valor: T | null | undefined, descricao: string): T {
  if (valor == null) throw new Error(`${descricao} não foi informado pela API.`);
  return valor;
}

const ROTEIRO = `set -euo pipefail
source "$1"
eval "$(declare -f publicar | sed '1s/^publicar /publicar_processo /')"
publicar() {
  local caminho="/api/selecao/processos-seletivos/$PROCESSO_ID/manifestacao-interesse" valor processo resposta codigo
  for valor in '"UMA_VEZ"' null '"UMA_VEZ"'; do
    resposta=$(curl -sS -w '\n%{http_code}' -X PUT "$API_URL$caminho" -H "Authorization: Bearer $TOKEN" -H "Idempotency-Key: $(idem)" -H 'Content-Type: application/json' -d "$(jq -nc --argjson valor "$valor" '{manifestacaoDeInteresse:$valor}')")
    codigo=$(tail -n1 <<< "$resposta")
    [ "$codigo" = 204 ] || { echo "PUT $caminho: HTTP $codigo" >&2; return 1; }
    processo=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID")
    jq -e --argjson valor "$valor" '.manifestacaoDeInteresse.codigo // null | . == $valor' <<< "$processo" >/dev/null
  done
  publicar_processo
}
main`;

async function criarProcesso(): Promise<string> {
  const identificador = `e2e-manifestacao-${randomUUID()}`;
  return rodarRoteiroDeProcesso(
    'bash',
    ['-c', ROTEIRO, 'bash', caminhoDoRoteiro('E2E_ROTEIRO_DO_PROCESSO')],
    {
      ...process.env,
      ADMIN_PASS: SENHA_DAS_PERSONAS,
      IDENTIFICADOR_PROCESSO: identificador,
      NOME_PROCESSO: `Manifestação de interesse ${identificador}`,
    },
    900_000,
  );
}

async function inscrever(browser: Browser, processo: string, pessoa: Persona): Promise<Page> {
  const page = await entrarComoPersona(
    browser,
    APLICACAO,
    pessoa.usuario,
    `/inscricao/${processo}`,
  );
  await preencherDadosDoCandidato(page, pessoa, pessoa === PERSONA);
  await preencherEtapasDaInscricao(page);
  await enviarPeloTeclado(page);
  await esperarComprovanteDoEnvio(page);
  return page;
}

async function definirPrazo(processo: string): Promise<string> {
  const caminho = `/api/selecao/processos-seletivos/${processo}`;
  const leitura = await chamarApi<ProcessoSeletivoDto>(OPERADOR_DO_ROTEIRO, 'GET', caminho, {
    cabecalhos: { accept: RECURSO },
  });
  expect(leitura.status, descricaoDoErroDaApi(leitura.status, leitura.corpo)).toBe(200);
  const fase = exigir(
    leitura.corpo.cronogramaFases.find((item) => item.tipoFase.organizadaEmChamadas),
    'A fase organizada em chamadas',
  );
  const unidade = exigir(fase.cronograma.unidadeResponsavel, 'A unidade responsável');
  const perfil = await garantirPerfil('E2E prazo da manifestação', 'Definição do prazo de teste.', [
    'selecao:manifestacoes-de-interesse:definir-prazo',
  ]);
  await garantirConcessao(RESPONSAVEL, perfil, unidade.origemId);
  const inicio = new Date(Date.now() - 60_000).toISOString();
  const fim = new Date(Date.now() + 240_000).toISOString();
  const rota = `${caminho}/fases/${fase.id}/chamadas/1/prazo-da-manifestacao`;
  const resposta = await chamarApi(RESPONSAVEL, 'PUT', rota, { corpo: { inicio, fim } });
  expect(resposta.status, `${rota}: ${descricaoDoErroDaApi(resposta.status, resposta.corpo)}`).toBe(
    204,
  );
  return fim;
}

async function abrirManifestacao(page: Page, processo: string): Promise<void> {
  await page.goto(`/inscricao/${processo}/manifestacao-de-interesse`);
  await expect(
    page.getByRole('heading', { name: 'Manifestação de interesse', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Prazo aberto', { exact: true })).toBeVisible();
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(resultado.violations).toEqual([]);
}

async function consultarManifestacao(
  pessoa: Persona,
  processo: string,
): Promise<ManifestacaoDeInteresseDoCandidatoDto> {
  const rota = `/api/selecao/processos-seletivos/${processo}/inscricao/manifestacao-de-interesse`;
  const resposta = await chamarApi<ManifestacaoDeInteresseDoCandidatoDto>(
    pessoa.usuario,
    'GET',
    rota,
    {
      cabecalhos: {
        accept: 'application/vnd.uniplus.manifestacao-de-interesse-do-candidato.v1+json',
      },
    },
  );
  expect(resposta.status, descricaoDoErroDaApi(resposta.status, resposta.corpo)).toBe(200);
  return resposta.corpo;
}

function instanteLegivel(instante: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(instante))
    .replace(', ', ' às ');
}

async function confirmar(page: Page): Promise<void> {
  const botao = page.getByRole('button', { name: 'Manifestar interesse na 1ª chamada' });
  await tabAte(page, botao);
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('não garante vaga');
  await expect(dialogo).toContainText('perde o direito de concorrer');
  await tabAte(page, dialogo.getByRole('button', { name: 'Confirmar manifestação' }));
  await page.keyboard.press('Enter');
}

test.beforeAll(async () => {
  test.setTimeout(900_000);
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
  await resetPasswords(
    [PERSONA, HELENA].map((pessoa) => ({ username: pessoa.usuario, password: pessoa.senha })),
  );
});

for (const largura of [320, 1280]) {
  test(`registra a manifestação e mostra o prazo encerrado em ${largura} px`, async ({
    browser,
  }) => {
    test.setTimeout(1_800_000);
    const processo = await criarProcesso();
    const primeira = await inscrever(browser, processo, PERSONA);
    const segunda = await inscrever(browser, processo, HELENA);
    try {
      await primeira.setViewportSize({ width: largura, height: 720 });
      await segunda.setViewportSize({ width: largura, height: 720 });
      const fim = await definirPrazo(processo);
      await abrirManifestacao(primeira, processo);
      await abrirManifestacao(segunda, processo);
      const chamada = exigir(
        (await consultarManifestacao(PERSONA, processo)).chamadas[0],
        'A chamada',
      );
      expect(chamada.numeroDaChamada).toBe(1);
      expect(chamada.situacao.codigo).toBe('ABERTO');
      await expect(primeira.getByRole('main')).toContainText(
        'A confirmação vale para as chamadas seguintes.',
      );
      await expect(primeira.getByRole('main')).toContainText(instanteLegivel(chamada.inicio));
      await expect(primeira.getByRole('main')).toContainText(instanteLegivel(chamada.fim));
      await conferirAcessibilidade(primeira);
      await conferirAcessibilidade(segunda);
      const envio = primeira.waitForResponse(
        (resposta) =>
          resposta.url().endsWith('/inscricao/manifestacao-de-interesse') &&
          resposta.request().method() === 'POST',
      );
      await confirmar(primeira);
      const enviada = await envio;
      expect(enviada.status()).toBe(200);
      expect(enviada.request().postDataJSON()).toEqual({ numeroDaChamada: 1 });
      const confirmacao = exigir(
        (await consultarManifestacao(PERSONA, processo)).chamadas[0]?.confirmacao,
        'O comprovante',
      );
      expect(confirmacao.numeroDaChamada).toBe(1);
      expect(confirmacao.confirmadaEm).toBeTruthy();
      const data = instanteLegivel(confirmacao.confirmadaEm);
      await expect(primeira.getByRole('main')).toContainText(data);
      await primeira.reload();
      await expect(
        primeira.getByRole('heading', { name: 'Comprovante da manifestação' }),
      ).toBeVisible();
      await expect(primeira.getByRole('main')).toContainText(data);
      await new Promise((resolver) =>
        setTimeout(resolver, Math.max(0, Date.parse(fim) - Date.now() + 2_000)),
      );
      const recusa = segunda.waitForResponse(
        (resposta) =>
          resposta.url().endsWith('/inscricao/manifestacao-de-interesse') &&
          resposta.request().method() === 'POST',
      );
      await confirmar(segunda);
      const resposta = await recusa;
      expect(resposta.status()).toBe(422);
      const problema = (await resposta.json()) as { code: string; detail: string };
      expect(problema.code).toBe('uniplus.selecao.manifestacao_de_interesse.prazo_encerrado');
      expect(problema.detail).toBeTruthy();
      await expect(segunda.getByRole('main')).toContainText(problema.detail);
      await expect(segunda.getByRole('main')).toContainText('Prazo encerrado sem manifestação');
      await expect(segunda.getByRole('main')).toContainText('Você perdeu o direito de concorrer');
      await expect(segunda.getByRole('button', { name: /Manifestar interesse/ })).toHaveCount(0);
      await conferirAcessibilidade(segunda);
      await segunda.reload();
      await expect(segunda.getByRole('main')).toContainText('Prazo encerrado sem manifestação');
      await expect(segunda.getByRole('button', { name: /Manifestar interesse/ })).toHaveCount(0);
    } finally {
      await primeira.context().close();
      await segunda.context().close();
    }
  });
}
