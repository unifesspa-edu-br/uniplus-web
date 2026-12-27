import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type Browser, type Page } from '@playwright/test';
import type { ProdutosPrevistosDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  aguardarFimDaInscricao,
  aprovarCatalogoInicial,
  caminhoDoRoteiro,
  chamarApi,
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  prepararAcessosDaSimulacao,
  resetPasswords,
  rodarRoteiroDeProcesso,
  SENHA_DAS_PERSONAS,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { FERNANDA, linha } from './arquivo-do-inep-sintetico';
import { designarTitularNaBancaDeImportacao } from './designacao-da-banca-do-inep';
import {
  designarBancaDaClassificacao,
  emitirPareceresDaClassificacao,
} from './pareceres-da-classificacao-reais';
import { ARQUIVO_DE_PESSOAS } from './inscricoes-reais';
import { concederPerfisDoOperadorDoEnem } from './perfis-do-operador-do-enem';
import { prepararAssinante } from '../support/assinantes-do-processo';
import {
  escolherLeiauteSeHouverOpcoes,
  gerarEnvioEBaixarCpfs,
  importarArquivo,
} from '../support/envio-e-importacao-reais';
import { escolherParteDeRetorno } from '../support/passos-da-tela-de-notas-do-enem';

export const OPERADOR_DO_RESULTADO = 'diogo.souza';
const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';

const ROTEIRO = `set -euo pipefail
source "$1"
eval "$(declare -f api | sed '1s/^api /api_da_classificacao /')"
api() {
  if [ "$1" = PUT ] && [[ "$2" == */cronograma-fases ]]; then
    local fim inicio fim_classificacao
    fim=$(TZ=America/Belem date -d '+8 minutes' +%Y-%m-%dT%H:%M:%S-03:00)
    inicio=$(TZ=America/Belem date -d "$fim + 1 second" +%Y-%m-%dT%H:%M:%S-03:00)
    fim_classificacao=$(TZ=America/Belem date -d "$fim + 4 hours" +%Y-%m-%dT%H:%M:%S-03:00)
    set -- "$1" "$2" "$(jq -ce --arg fim "$fim" --arg inicio "$inicio" --arg fim_classificacao "$fim_classificacao" --arg fase "$FASE_CLASSIFICACAO_ID" --arg resultado "$FASE_RESULTADO_ID" --arg assinante "$ASSINANTE" '.[0].fim = $fim | map(if .tipoFaseId == $fase then .inicio = $inicio | .fim = $fim_classificacao elif .tipoFaseId == $resultado then .assinantes = [$assinante] else . end)' <<< "$3")"
  fi
  api_da_classificacao "$@"
}
escolher_motivo_da_homologacao() {
  local sentido codigo motivo_id
  for sentido in FAVORAVEL DESFAVORAVEL; do
    codigo="E2E_CLASS_\${sentido}_$(tr '[:lower:]' '[:upper:]' <<< "\${PROCESSO_ID:24:12}")"
    motivo_id=$(post_tolerante /api/selecao/admin/motivos-de-decisao '' "$(jq -nc --arg codigo "$codigo" --arg sentido "$sentido" '{tipo: "CLASSIFICACAO", codigo: $codigo, descricao: "Resultado da classificação", subclassificacao: null, sentido: $sentido}')")
    exigir_id "motivo da classificação" "$motivo_id"
    api PUT "/api/selecao/processos-seletivos/$PROCESSO_ID/fases/$FASE_RESULTADO_ID/motivos-de-decisao/$motivo_id" >/dev/null
  done
}
main`;

interface Pessoa {
  readonly username: string;
  readonly perfil: string;
}

async function prepararPessoas(): Promise<void> {
  const pessoas = JSON.parse(await readFile(ARQUIVO_DE_PESSOAS, 'utf-8')) as Pessoa[];
  await resetPasswords(
    pessoas
      .filter((pessoa) => pessoa.perfil === 'candidato')
      .map((pessoa) => ({ username: pessoa.username, password: SENHA_DAS_PERSONAS })),
  );
}

async function criarProcesso(assinante: string): Promise<string> {
  const roteiro = caminhoDoRoteiro('E2E_ROTEIRO_DAS_NOTAS_DO_ENEM');
  const identificador = `e2e-resultado-${Date.now()}`;
  const ambiente = {
    ...process.env,
    ADMIN_PASS: SENHA_DAS_PERSONAS,
    ASSINANTE: assinante,
    ROTEIRO_DAS_NOTAS: roteiro,
    FAKE_PEOPLE: ARQUIVO_DE_PESSOAS,
    IDENTIFICADOR_PROCESSO: identificador,
    NOME_PROCESSO: `E2E Resultado ${identificador}`,
  };
  const caminho = join(__dirname, 'roteiro-com-classificacao-calculavel.sh');
  return rodarRoteiroDeProcesso('bash', ['-c', ROTEIRO, 'bash', caminho], ambiente, 1_500_000);
}

async function concederAcessoAoResultado(): Promise<void> {
  const perfil = await garantirPerfil(
    'E2E documento do resultado',
    'Geração do resultado da fase.',
    [
      'selecao:documentos-da-fase:publicar',
      'selecao:dados-identificadores:consultar',
      'selecao:dados-sensiveis:consultar',
    ],
  );
  await garantirConcessao(OPERADOR_DO_RESULTADO, perfil, await unidadeDoCertame());
}

async function produtoDoResultado(processoId: string): Promise<string> {
  const resposta = await chamarApi<ProdutosPrevistosDoProcessoDto>(
    OPERADOR_DO_RESULTADO,
    'GET',
    `/api/selecao/processos-seletivos/${processoId}/produtos-previstos`,
    { cabecalhos: { accept: 'application/vnd.uniplus.produtos-previstos-do-processo.v1+json' } },
  );
  expect(resposta.status).toBe(200);
  const fase = resposta.corpo.fases.find((item) => item.codigo === 'RESULTADO_FINAL');
  expect(fase?.unidadeResponsavel?.origemId).toBe(await unidadeDoCertame());
  const produto = fase?.produtos.find(
    (item) => item.tipoCodigo === 'RESULTADO_CLASSIFICACAO' && item.papel?.codigo === 'PRELIMINAR',
  );
  if (!produto) throw new Error('Resultado preliminar não encontrado.');
  return produto.id;
}

export async function prepararResultado(): Promise<{ processoId: string; produtoId: string }> {
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
  await prepararPessoas();
  const assinante = await prepararAssinante(await unidadeDoCertame(), 'betina.neves');
  await concederPerfisDoOperadorDoEnem(OPERADOR_DO_RESULTADO);
  const processoId = await criarProcesso(assinante);
  await aguardarFimDaInscricao(processoId);
  await designarTitularNaBancaDeImportacao(processoId, OPERADOR_DO_RESULTADO);
  await designarBancaDaClassificacao(processoId, OPERADOR_DO_RESULTADO);
  await concederAcessoAoResultado();
  return { processoId, produtoId: await produtoDoResultado(processoId) };
}

function linhaComNotaDistinta(cpf: string, indice: number, sequencia: number): string {
  if (indice >= 500)
    throw new Error('Quantidade de inscrições maior que a prevista para as notas.');
  const campos = linha(FERNANDA, indice + 1, cpf, sequencia).split(';');
  for (let posicao = 3; posicao <= 7; posicao++) campos[posicao] = String(500 + indice);
  return campos.join(';');
}

function notaDaPessoa(cpfs: Map<string, number>, cpf: string): number {
  const nota = cpfs.get(cpf) ?? cpfs.size;
  cpfs.set(cpf, nota);
  return nota;
}

async function importarEdicao(
  page: Page,
  edicao: string,
  sequencia: number,
  notas: Map<string, number>,
): Promise<void> {
  const envio = page.getByRole('region', { name: 'Enviar CPFs ao INEP' });
  const importacao = page.getByRole('region', { name: 'Importar o retorno do INEP' });
  const cpfs = await gerarEnvioEBaixarCpfs(page, envio, importacao, edicao);
  await importacao.getByLabel('Edição do ENEM').selectOption(edicao);
  await escolherParteDeRetorno(page, 1);
  await escolherLeiauteSeHouverOpcoes(
    importacao,
    'Leiaute do arquivo de retorno',
    'INEP_ENEM_RETORNO|v1',
  );
  await importarArquivo(
    importacao,
    `retorno-inep-${edicao}.txt`,
    cpfs.map((cpf) => linhaComNotaDistinta(cpf, notaDaPessoa(notas, cpf), sequencia)),
  );
  await expect(importacao.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
}

export async function calcularResultado(browser: Browser, processoId: string): Promise<void> {
  const page = await entrarComoPersona(
    browser,
    APLICACAO,
    OPERADOR_DO_RESULTADO,
    `/processo-seletivo/${processoId}/notas-do-enem`,
  );
  try {
    const notas = new Map<string, number>();
    for (const [indice, edicao] of ['2025', '2024', '2026'].entries())
      await importarEdicao(page, edicao, indice + 1, notas);
    const secao = page.getByRole('region', { name: 'Fim da importação' });
    await expect(secao.getByText('Nada impede a confirmação.')).toBeVisible({ timeout: 30_000 });
    await secao.getByRole('button', { name: 'Confirmar o fim da importação' }).click();
    await page
      .getByRole('dialog', { name: 'Confirmar o fim da importação' })
      .getByRole('button', { name: 'Confirmar', exact: true })
      .click();
    await expect(
      secao.getByRole('status').filter({ hasText: 'Classificação calculada' }),
    ).toBeVisible({ timeout: 90_000 });
    await emitirPareceresDaClassificacao(
      processoId,
      OPERADOR_DO_RESULTADO,
      await produtoDoResultado(processoId),
    );
  } finally {
    await page.context().close();
  }
}
