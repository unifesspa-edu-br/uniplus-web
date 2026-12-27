import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect } from '@playwright/test';
import {
  caminhoDoRoteiro,
  chamarApi,
  garantirConcessao,
  garantirPerfil,
  identidadeDoToken,
  tokenDaPersona,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';

// Quem monta o processo se inscreve e fica impedido; a banca declara três titulares com presidência.
const QUEM_DESIGNA = 'isabella.figueiredo';
const INTEGRANTES_DA_BANCA = ['betina.neves', 'leandro.viana'] as const;
const CODIGO_DA_BANCA = 'BANCA_IMPORTACAO_NOTAS_INEP';
const NOME_DO_PERFIL = 'Coordenação de processo seletivo';

function rotaDoProcesso(processoId: string): string {
  return `/api/selecao/processos-seletivos/${processoId}`;
}

async function operadorTemCapacidade(processoId: string, operador: string): Promise<boolean> {
  const resposta = await chamarApi<{ consultarEnviosDoInep: boolean; gerarEnvioAoInep: boolean }>(
    operador,
    'GET',
    `${rotaDoProcesso(processoId)}/capacidades-na-banca`,
    { cabecalhos: { accept: 'application/vnd.uniplus.capacidades-na-banca.v1+json' } },
  );
  expect(resposta.status, `Consulta de capacidades: ${JSON.stringify(resposta.corpo)}`).toBe(200);
  return resposta.corpo.consultarEnviosDoInep || resposta.corpo.gerarEnvioAoInep;
}

function perfilValido(
  valor: unknown,
): valor is { nome: string; descricao: string; permissoes: string[] } {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'nome' in valor &&
    valor.nome === NOME_DO_PERFIL &&
    'descricao' in valor &&
    typeof valor.descricao === 'string' &&
    'permissoes' in valor &&
    Array.isArray(valor.permissoes) &&
    valor.permissoes.every((permissao: unknown) => typeof permissao === 'string')
  );
}

async function concederPerfilDeCoordenacao(): Promise<void> {
  const caminho = join(
    dirname(caminhoDoRoteiro('E2E_ROTEIRO_DAS_NOTAS_DO_ENEM')),
    'perfis-de-operacao.json',
  );
  const perfis: unknown = JSON.parse(await readFile(caminho, 'utf-8'));
  const perfil = Array.isArray(perfis) ? perfis.find(perfilValido) : undefined;
  if (!perfilValido(perfil))
    throw new Error(`Perfil ${NOME_DO_PERFIL} não encontrado ou inválido em ${caminho}.`);
  const perfilId = await garantirPerfil(perfil.nome, perfil.descricao, perfil.permissoes);
  await garantirConcessao(QUEM_DESIGNA, perfilId, await unidadeDoCertame());
}

type Objeto = Readonly<Record<string, unknown>>;

function ehObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function objetosDe(valor: unknown): readonly Objeto[] {
  return Array.isArray(valor) ? valor.filter(ehObjeto) : [];
}

function fasesDe(configuracao: Objeto): readonly Objeto[] {
  const cronograma = configuracao['cronogramaFases'];
  return ehObjeto(cronograma) ? objetosDe(cronograma['fases']) : [];
}

function codigoDaBanca(banca: Objeto): unknown {
  const codigo = banca['codigo'];
  return banca['tipoBancaCodigo'] ?? (ehObjeto(codigo) ? codigo['codigo'] : codigo);
}

function bancaDe(bancas: unknown): Objeto | undefined {
  return objetosDe(bancas).find((banca) => codigoDaBanca(banca) === CODIGO_DA_BANCA);
}

function codigoDaFase(etapa: Objeto): unknown {
  const identificacao = etapa['identificacao'];
  return etapa['faseCodigo'] ?? (ehObjeto(identificacao) ? identificacao['faseCodigo'] : undefined);
}

function confirmarConsultaDaConfiguracao(status: number, corpo: unknown): void {
  const trecho = JSON.stringify(corpo)?.slice(0, 300);
  expect(status, `Consulta da configuração publicada: status=${status}; corpo=${trecho}`).toBe(200);
}

async function rotaDasDesignacoes(processoId: string): Promise<string> {
  const rota = rotaDoProcesso(processoId);
  const resposta = await chamarApi<unknown>(QUEM_DESIGNA, 'GET', `${rota}/snapshot-vigente`, {
    cabecalhos: { accept: 'application/vnd.uniplus.snapshot-vigente-processo-seletivo.v1+json' },
  });
  confirmarConsultaDaConfiguracao(resposta.status, resposta.corpo);
  const configuracao = ehObjeto(resposta.corpo) ? resposta.corpo['configuracao'] : undefined;
  return localizarRotaDaBanca(rota, ehObjeto(configuracao) ? configuracao : {});
}

function rotaDaBancaDaFase(rota: string, fases: readonly Objeto[]): string | undefined {
  for (const fase of fases) {
    const banca = bancaDe(fase['bancasRequeridas']);
    if (typeof fase['id'] === 'string' && banca && typeof banca['id'] === 'string')
      return `${rota}/fases/${fase['id']}/bancas/${banca['id']}/designacoes`;
  }
  return undefined;
}

function faseDaEtapa(etapa: Objeto, configuracao: Objeto): Objeto | undefined {
  const codigo = codigoDaFase(etapa);
  return typeof codigo === 'string'
    ? fasesDe(configuracao).find((fase) => fase['codigo'] === codigo)
    : undefined;
}

function rotaDaBancaDaEtapa(rota: string, configuracao: Objeto): string | undefined {
  for (const etapa of objetosDe(configuracao['etapas'])) {
    const banca = bancaDe(etapa['bancas']);
    const fase = faseDaEtapa(etapa, configuracao);
    if (
      fase &&
      typeof fase['id'] === 'string' &&
      typeof etapa['id'] === 'string' &&
      banca &&
      typeof banca['id'] === 'string'
    )
      return `${rota}/fases/${fase['id']}/etapas/${etapa['id']}/bancas/${banca['id']}/designacoes`;
  }
  return undefined;
}

function localizarRotaDaBanca(rota: string, configuracao: Objeto): string {
  const encontrada =
    rotaDaBancaDaFase(rota, fasesDe(configuracao)) ?? rotaDaBancaDaEtapa(rota, configuracao);
  if (encontrada) return encontrada;
  throw new Error(mensagemDeBancaNaoEncontrada(configuracao));
}

function resumoDasBancas(itens: readonly Objeto[], propriedade: string): string {
  return itens
    .map((item) => {
      const codigos = objetosDe(item[propriedade]).map(codigoDaBanca);
      return `${String(item['codigo'])}:[${codigos.map(String).join(', ')}]`;
    })
    .join(', ');
}

function mensagemDeBancaNaoEncontrada(configuracao: Objeto): string {
  const fases = fasesDe(configuracao);
  const etapas = objetosDe(configuracao['etapas']);
  return `Banca de importação das notas do ENEM não encontrada. chaves=${Object.keys(configuracao).join(', ')}; quantidade de fases=${fases.length}; quantidade de etapas=${etapas.length}; fases=[${resumoDasBancas(fases, 'bancasRequeridas')}]; etapas=[${resumoDasBancas(etapas, 'bancas')}].`;
}

async function incluirTitular(rota: string, persona: string, funcao: string): Promise<void> {
  const identidade = identidadeDoToken(await tokenDaPersona(persona));
  const resposta = await chamarApi(QUEM_DESIGNA, 'POST', rota, {
    corpo: {
      emissor: identidade.iss,
      contaId: identidade.sub,
      nome: identidade.name,
      titularidade: 'TITULAR',
      funcao,
      vigenteDe: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  expect(resposta.status, `Inclusão de ${persona}: ${JSON.stringify(resposta.corpo)}`).toBe(201);
}

async function confirmarDesignacao(rota: string): Promise<void> {
  const resposta = await chamarApi(QUEM_DESIGNA, 'POST', `${rota}/confirmacao`, {
    corpo: { numeroDaPortaria: 'E2E-NOTAS-ENEM' },
  });
  expect(resposta.status, `Confirmação da banca: ${JSON.stringify(resposta.corpo)}`).toBe(204);
}

export async function designarTitularNaBancaDeImportacao(
  processoId: string,
  operador: string,
): Promise<void> {
  if (await operadorTemCapacidade(processoId, operador)) return;
  await concederPerfilDeCoordenacao();
  const rota = await rotaDasDesignacoes(processoId);
  await incluirTitular(rota, operador, 'PRESIDENCIA');
  for (const integrante of INTEGRANTES_DA_BANCA)
    await incluirTitular(rota, integrante, 'INTEGRANTE');
  await confirmarDesignacao(rota);
}

export async function designarBanca(rota: string, operador: string): Promise<void> {
  await concederPerfilDeCoordenacao();
  await incluirTitular(rota, operador, 'PRESIDENCIA');
  for (const integrante of INTEGRANTES_DA_BANCA)
    await incluirTitular(rota, integrante, 'INTEGRANTE');
  await confirmarDesignacao(rota);
}
