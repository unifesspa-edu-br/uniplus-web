import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CertamePublicadoDto } from '@uniplus/shared-data/selecao';
import {
  aguardarFimDaInscricao,
  lerCertame,
  periodoDaClassificacao,
  faseAbertaComFolga,
  chamarApi,
  aprovarCatalogoInicial,
  prepararAcessosDaSimulacao,
  resetPasswords,
  SENHA_DAS_PERSONAS,
  caminhoDoRoteiro,
  rodarRoteiroComAjustes,
} from '@uniplus/shared-e2e';
import { ARQUIVO_DE_PESSOAS } from './inscricoes-reais';
import { inscricoesDoProcesso, processosPublicadosComNome } from './processos-da-api';

/**
 * O processo das notas do ENEM da spec contra a API real: divulgado, com a etapa de nota do ENEM,
 * as edições declaradas e as inscrições enviadas das personas fictícias do portal. Quem o monta é
 * o roteiro `roteiro-processo-teste-notas-do-enem.sh` da uniplus-api, que a spec localiza em
 * `E2E_ROTEIRO_DAS_NOTAS_DO_ENEM`.
 *
 * O envio e a importação só existem depois do encerramento das inscrições, e a inscrição só
 * aceita envio com o período aberto. O roteiro abre o período por um mês; aqui ele encerra minutos
 * depois da publicação, e a fixture espera o encerramento. O roteiro não é alterado: a chamada que
 * grava o cronograma é interceptada: mudam o fim da inscrição e o período da classificação,
 * pois a API só gera envio durante a classificação.
 *
 * O banco é compartilhado, então o processo tem nome próprio, com o prefixo `E2E`, e é reaproveitado
 * quando já existe publicado e com todas as inscrições: o roteiro inscreve dezenas de personas e leva minutos.
 */
const NOME_DO_PROCESSO = 'E2E Processo Seletivo Medicina 2027 (notas do ENEM)';

/** Quanto o período de inscrição dura a partir da gravação do cronograma: cabem a publicação e as 56 inscrições. */
const MINUTOS_DE_INSCRICAO_ABERTA = 8;

/** A classificação permanece aberta para a execução da spec, que leva até 30 minutos. */
const HORAS_DE_CLASSIFICACAO_ABERTA = 4;
/** Evita reutilizar um processo cuja classificação está prestes a vencer. */
const FOLGA_DA_CLASSIFICACAO_EM_MINUTOS = 30;

interface Pessoa {
  readonly username: string;
  readonly perfil: string;
}

/** O roteiro entra como cada candidata pelo login de senha; a persona do portal nasce sem senha. */
async function definirSenhaDasCandidatas(): Promise<void> {
  const pessoas = JSON.parse(await readFile(ARQUIVO_DE_PESSOAS, 'utf-8')) as Pessoa[];
  await resetPasswords(
    pessoas
      .filter((pessoa) => pessoa.perfil === 'candidato')
      .map((pessoa) => ({ username: pessoa.username, password: SENHA_DAS_PERSONAS })),
  );
}

/** O roteiro inscreve as 56 candidatas do portal (todas menos uma); menos que isso é execução interrompida. */
const INSCRICOES_DO_ROTEIRO = 56;

function classificacaoComFolga(certame: CertamePublicadoDto): boolean {
  const periodo = periodoDaClassificacao(certame);
  return (
    periodo !== undefined &&
    faseAbertaComFolga(periodo, Date.now(), FOLGA_DA_CLASSIFICACAO_EM_MINUTOS)
  );
}

async function processoEstaCompleto(processoId: string): Promise<boolean> {
  const certame = await lerCertame(processoId);
  const feitoAqui =
    Date.parse(certame.periodo.fim) < Date.now() + 2 * MINUTOS_DE_INSCRICAO_ABERTA * 60_000;
  return (
    feitoAqui &&
    classificacaoComFolga(certame) &&
    (await inscricoesDoProcesso(processoId)) >= INSCRICOES_DO_ROTEIRO
  );
}

async function acharCompleto(): Promise<string | undefined> {
  for (const processo of await processosPublicadosComNome(NOME_DO_PROCESSO)) {
    if (await processoEstaCompleto(processo.id)) return processo.id;
  }
  return undefined;
}

function ambienteDoProcessoDasNotas(nome: string, prefixo: string): NodeJS.ProcessEnv {
  const identificador = `${prefixo}-${Date.now()}`;
  return {
    ...process.env,
    ADMIN_PASS: SENHA_DAS_PERSONAS,
    IDENTIFICADOR_PROCESSO: identificador,
    NOME_PROCESSO: `${nome} ${identificador}`,
    FAKE_PEOPLE: ARQUIVO_DE_PESSOAS,
  };
}

const AJUSTES_DOS_PRAZOS = {
  fimDaInscricaoEmMinutos: MINUTOS_DE_INSCRICAO_ABERTA,
  faseDeClassificacaoAbertaPorHoras: HORAS_DE_CLASSIFICACAO_ABERTA,
};

/** O que o roteiro exige da base antes de montar o processo. */
async function prepararASimulacao(): Promise<void> {
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
  await definirSenhaDasCandidatas();
}

async function criarProcessoDasNotasDoEnem(
  nome: string,
  roteiro: string,
  ambiente: NodeJS.ProcessEnv = {},
  prefixo = 'e2e-psm-2027-notas-do-enem',
): Promise<string> {
  await prepararASimulacao();
  return rodarRoteiroComAjustes(
    roteiro,
    AJUSTES_DOS_PRAZOS,
    { ...ambienteDoProcessoDasNotas(nome, prefixo), ...ambiente },
    1_500_000,
  );
}

export async function processoDasNotasDoEnem(): Promise<string> {
  const roteiro = caminhoDoRoteiro('E2E_ROTEIRO_DAS_NOTAS_DO_ENEM');
  const processo =
    (await acharCompleto()) ?? (await criarProcessoDasNotasDoEnem(NOME_DO_PROCESSO, roteiro));
  await aguardarFimDaInscricao(processo);
  return processo;
}

/**
 * Um processo novo, com as mesmas inscrições, em que o fim da importação pode ser confirmado e a
 * classificação calculada. Não é reaproveitado: a confirmação não se desfaz.
 */
export async function processoDasNotasDoEnemComClassificacao(): Promise<string> {
  const ambiente = {
    ROTEIRO_DAS_NOTAS: caminhoDoRoteiro('E2E_ROTEIRO_DAS_NOTAS_DO_ENEM'),
  };
  const processo = await criarProcessoDasNotasDoEnem(
    'E2E Processo com classificação calculável',
    join(__dirname, 'roteiro-com-classificacao-calculavel.sh'),
    ambiente,
    'e2e-classificacao-calculavel',
  );
  await aguardarFimDaInscricao(processo);
  return processo;
}

export interface LoteDeNotas {
  readonly id: string;
  readonly arquivoHash: string;
  readonly importadoEm: string;
  readonly totalDeInscritosAtualizados: number;
  readonly totalDeLinhas: number;
}

export async function etapaDeNotasDoEnem(processoId: string): Promise<string> {
  const processo = await chamarApi<{ etapas: { id: string }[] }>(
    'diogo.souza',
    'GET',
    `/api/selecao/processos-seletivos/${processoId}`,
  );
  const etapaId = processo.corpo.etapas[0]?.id;
  if (etapaId === undefined) {
    throw new Error(`O processo ${processoId} não tem etapa de nota do ENEM.`);
  }
  return etapaId;
}

function validarLotesDeNotas(
  processoId: string,
  lotes: { corpo: LoteDeNotas[]; status: number },
): void {
  if (!Array.isArray(lotes.corpo)) {
    throw new Error(`Listar os lotes de notas de ${processoId} respondeu ${lotes.status}.`);
  }
}

/** Os lotes de notas da edição, do mais recente para o mais antigo, como a API os lista. */
export async function lotesDeNotasDoEnem(
  processoId: string,
  edicao: string,
): Promise<readonly LoteDeNotas[]> {
  const etapaId = await etapaDeNotasDoEnem(processoId);
  const lotes = await chamarApi<LoteDeNotas[]>(
    'diogo.souza',
    'GET',
    `/api/selecao/processos-seletivos/${processoId}/etapas/${etapaId}/edicoes-do-enem/${edicao}/lotes-de-notas`,
    { cabecalhos: { accept: 'application/vnd.uniplus.lote-de-notas-do-enem.v1+json' } },
  );
  validarLotesDeNotas(processoId, lotes);
  return lotes.corpo;
}
