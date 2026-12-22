import { expect } from '@playwright/test';
import type { EtapaDaVersaoCodigo, SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';

import {
  GESTOR_DE_ACESSOS,
  REPRESENTANTE_DO_CONTROLADOR,
  SEGUNDO_GESTOR_DE_ACESSOS,
  acharNaListagem,
  chamarApi,
  chaveDaBase,
  type RespostaDaApi,
} from './backend-real';
import { garantirRepresentantes } from './concessoes-reais';
import { ESPERA_DA_VERIFICACAO_MS, INTERVALO_DA_SONDAGEM_MS } from './prazos-da-api-real';
import { comTrava } from './trava-entre-processos';
import type { ValorDoContrato } from './valor-do-contrato';
import { PDF_MINIMO, enviarPelaUrlAssinada } from './envio-de-arquivo';

/** Quem propõe as versões da simulação; quem aprova é sempre outra pessoa. */
export const AUTOR_DAS_VERSOES = SEGUNDO_GESTOR_DE_ACESSOS;

const RAIZ = '/api/autorizacao/perfis';
type CategoriaDaRemocao = 'INCIDENTE' | 'ERRO_DE_COMPOSICAO' | 'MUDANCA_DE_FUNCAO';

export interface EnvioDaVersao {
  readonly perfilId: string;
  readonly versaoId: string;
  readonly urlDeEnvio: string;
  readonly tipoDeMidia: string;
}

export interface VersaoPendenteLida {
  readonly versaoId: string;
  readonly situacaoDoDocumento: ValorDoContrato<`${SituacaoDoAnexoCodigo}`>;
  readonly etapaAtual: ValorDoContrato<`${EtapaDaVersaoCodigo}`>;
  readonly exigeProtecaoDeDados: boolean;
  readonly permissoes: readonly { readonly codigo: string }[];
}

export interface PerfilLido {
  readonly id: string;
  readonly nome: string;
  readonly composicaoEmVigor: {
    readonly permissoes: readonly { readonly codigo: string }[];
  } | null;
  readonly versaoPendente: VersaoPendenteLida | null;
}

export interface DadosDaVersao {
  readonly nome: string;
  readonly descricao: string;
  readonly permissoes: readonly string[];
  readonly protocolo: string;
}

export const ordenadas = (codigos: readonly string[]): string[] => [...codigos].sort();

export async function lerPerfil(perfilId: string, quem = AUTOR_DAS_VERSOES): Promise<PerfilLido> {
  const lido = await chamarApi<PerfilLido>(quem, 'GET', `${RAIZ}/${perfilId}`);
  expect(lido.status, `ler o perfil ${perfilId}: ${JSON.stringify(lido.corpo)}`).toBe(200);
  return lido.corpo;
}

export interface RemocaoDaProposta {
  readonly motivo: string;
  readonly categoria: CategoriaDaRemocao;
}

const MOTIVO_DA_SIMULACAO = 'Recomposição do perfil pela simulação ponta a ponta.';
const REMOCAO_DA_SIMULACAO: RemocaoDaProposta = {
  motivo: MOTIVO_DA_SIMULACAO,
  categoria: 'ERRO_DE_COMPOSICAO',
};

/** Os códigos das permissões em vigor do perfil, ou nenhum quando ainda não há versão em vigor. */
export async function codigosEmVigor(perfilId: string): Promise<string[]> {
  const perfil = await lerPerfil(perfilId);
  return perfil.composicaoEmVigor?.permissoes.map((p) => p.codigo) ?? [];
}

/** Cria o perfil com a primeira versão pendente, ou propõe versão nova a um perfil que existe. */
export async function proporVersao(
  dados: DadosDaVersao,
  perfilId: string | null,
  remocao: RemocaoDaProposta | null = null,
): Promise<EnvioDaVersao> {
  const caminho = perfilId === null ? RAIZ : `${RAIZ}/${perfilId}/versoes`;
  const corpo = corpoDaProposta(dados, perfilId, remocao);
  const resposta = await chamarApi<EnvioDaVersao>(AUTOR_DAS_VERSOES, 'POST', caminho, { corpo });
  expect(
    resposta.status,
    `propor a versão de "${dados.nome}": ${JSON.stringify(resposta.corpo)}`,
  ).toBe(201);
  return resposta.corpo;
}

/** A proposta com as permissões em ordem; a versão nova leva o motivo e a categoria da remoção. */
function corpoDaProposta(
  dados: DadosDaVersao,
  perfilId: string | null,
  remocao: RemocaoDaProposta | null,
) {
  const permissoes = ordenadas(dados.permissoes);
  const daRemocao = perfilId === null ? {} : dadosDaRemocao(remocao);
  return { ...dados, permissoes, tamanhoDoDocumento: PDF_MINIMO.length, ...daRemocao };
}

function dadosDaRemocao(remocao: RemocaoDaProposta | null) {
  return {
    motivoDaRemocao: remocao?.motivo ?? null,
    categoriaDaRemocao: remocao?.categoria ?? null,
  };
}

/** Leva o PDF ao armazenamento e confirma o envio; a API verifica o arquivo em seguida. */
export async function enviarDocumentoDaVersao(envio: EnvioDaVersao): Promise<void> {
  const etag = await enviarPelaUrlAssinada(envio.urlDeEnvio, envio.tipoDeMidia, PDF_MINIMO);
  const base = `${RAIZ}/${envio.perfilId}/versoes/${envio.versaoId}`;
  const confirmado = await chamarApi(AUTOR_DAS_VERSOES, 'POST', `${base}/documento/confirmacao`, {
    corpo: { etag },
  });
  expect(
    confirmado.status,
    `confirmar o documento da versão ${envio.versaoId}: ${JSON.stringify(confirmado.corpo)}`,
  ).toBe(200);
}

/** Espera a verificação do documento, que é assíncrona, e devolve a versão pendente já aprovável. */
export async function aguardarDocumentoVerificado(perfilId: string): Promise<VersaoPendenteLida> {
  const limite = Date.now() + ESPERA_DA_VERIFICACAO_MS;
  for (;;) {
    const { versaoPendente } = await lerPerfil(perfilId);
    if (versaoPendente?.situacaoDoDocumento.codigo === 'VERIFICADO') return versaoPendente;
    if (versaoPendente?.situacaoDoDocumento.codigo === 'RECUSADO' || Date.now() > limite) {
      throw new Error(`O documento da versão pendente do perfil ${perfilId} não foi verificado.`);
    }
    await new Promise((resolver) => setTimeout(resolver, INTERVALO_DA_SONDAGEM_MS));
  }
}

/**
 * Decide a versão na etapa. A etapa da proteção de dados é decidida pelo Representante do
 * controlador: antes, garante que ele exista, porque numa base nova ainda não há nenhum.
 */
export async function decidirVersao(
  quem: string,
  versao: Pick<EnvioDaVersao, 'perfilId' | 'versaoId'>,
  etapa: `${EtapaDaVersaoCodigo}`,
): Promise<RespostaDaApi> {
  if (etapa === 'PROTECAO_DE_DADOS') await garantirRepresentantes();
  return chamarApi(
    quem,
    'POST',
    `${RAIZ}/${versao.perfilId}/versoes/${versao.versaoId}/aprovacao`,
    { corpo: { etapa } },
  );
}

/** Aprova a versão pendente nas etapas que ela exige, cada uma por uma pessoa que não a propôs. */
export async function aprovarVersaoPendente(
  perfilId: string,
  versao: VersaoPendenteLida,
): Promise<void> {
  const identificada = { perfilId, versaoId: versao.versaoId };
  await aprovarNaEtapa(GESTOR_DE_ACESSOS, identificada, 'GESTAO_DE_ACESSOS');
  if (!versao.exigeProtecaoDeDados) return;
  await aprovarNaEtapa(REPRESENTANTE_DO_CONTROLADOR, identificada, 'PROTECAO_DE_DADOS');
}

const NOME_DA_ETAPA: Record<`${EtapaDaVersaoCodigo}`, string> = {
  GESTAO_DE_ACESSOS: 'gestão de acessos',
  PROTECAO_DE_DADOS: 'proteção de dados',
};

async function aprovarNaEtapa(
  quem: string,
  versao: Pick<EnvioDaVersao, 'perfilId' | 'versaoId'>,
  etapa: keyof typeof NOME_DA_ETAPA,
): Promise<void> {
  const resposta = await decidirVersao(quem, versao, etapa);
  const contexto = `aprovar a versão ${versao.versaoId} na ${NOME_DA_ETAPA[etapa]}`;
  expect(resposta.status, `${contexto}: ${JSON.stringify(resposta.corpo)}`).toBe(200);
}

/** Cancela a versão pendente que uma execução interrompida deixou, para a próxima proposta caber. */
export async function cancelarVersaoPendente(perfilId: string, versaoId: string): Promise<void> {
  const cancelada = await chamarApi(
    AUTOR_DAS_VERSOES,
    'POST',
    `${RAIZ}/${perfilId}/versoes/${versaoId}/cancelamento`,
    {
      corpo: { motivo: 'Execução anterior da simulação interrompida.' },
    },
  );
  expect(
    cancelada.status,
    `cancelar a versão ${versaoId}: ${JSON.stringify(cancelada.corpo)}`,
  ).toBe(200);
}

interface PerfilListado {
  readonly id: string;
  readonly nome: string;
}

export interface DiferencaDeComposicao {
  readonly acrescimo: readonly string[];
  readonly remocao: readonly string[];
}

/** O que a composição desejada acrescenta e retira em relação à que está em vigor. */
export function diferencaDeComposicao(
  emVigor: readonly string[],
  desejada: readonly string[],
): DiferencaDeComposicao {
  return {
    acrescimo: ordenadas(desejada.filter((codigo) => !emVigor.includes(codigo))),
    remocao: ordenadas(emVigor.filter((codigo) => !desejada.includes(codigo))),
  };
}

/** Retira as permissões da versão em vigor, na hora e sem documento. */
export async function removerPermissoes(
  perfilId: string,
  permissoes: readonly string[],
  remocao: RemocaoDaProposta = REMOCAO_DA_SIMULACAO,
): Promise<void> {
  const removida = await chamarApi(AUTOR_DAS_VERSOES, 'POST', `${RAIZ}/${perfilId}/remocoes`, {
    corpo: { permissoes: ordenadas(permissoes), ...remocao },
  });
  expect(
    removida.status,
    `remover permissões do perfil ${perfilId}: ${JSON.stringify(removida.corpo)}`,
  ).toBe(200);
}

async function proporEAprovar(
  dados: DadosDaVersao,
  perfilId: string | null,
  remocao: RemocaoDaProposta | null,
): Promise<string> {
  const envio = await proporVersao(dados, perfilId, remocao);
  await enviarDocumentoDaVersao(envio);
  await aprovarVersaoPendente(envio.perfilId, await aguardarDocumentoVerificado(envio.perfilId));
  return envio.perfilId;
}

/**
 * Garante um perfil com exatamente estas permissões em vigor. Cria quando não existe; só retira
 * (remoção imediata, sem documento) quando a diferença é só de retirada; com acréscimo propõe
 * versão, levando o motivo e a categoria se também houver retirada, e a aprova pelas etapas que
 * ela exige. Pode rodar de novo sobre a mesma base, inclusive com composição divergente.
 */
export function garantirPerfil(
  nome: string,
  descricao: string,
  permissoes: readonly string[],
): Promise<string> {
  // Da busca à versão em vigor: quem esperou acha o perfil do outro e só o confere.
  return comTrava(chaveDaBase('perfil', nome), () => criarOuRecompor(nome, descricao, permissoes));
}

async function criarOuRecompor(
  nome: string,
  descricao: string,
  permissoes: readonly string[],
): Promise<string> {
  const existente = await acharNaListagem<PerfilListado>(
    AUTOR_DAS_VERSOES,
    '/api/autorizacao/perfis?limit=100',
    (perfil) => perfil.nome === nome,
  );
  const dados = { nome, descricao, permissoes, protocolo: `E2E-${Date.now()}` };
  return existente === undefined
    ? proporEAprovar(dados, null, null)
    : recompor(existente.id, dados);
}

/** Leva o perfil que existe à composição pedida: nada, só retirada, ou versão nova aprovada. */
async function recompor(perfilId: string, dados: DadosDaVersao): Promise<string> {
  const perfil = await lerPerfil(perfilId);
  const diferenca = diferencaDeComposicao(await codigosEmVigor(perfil.id), dados.permissoes);
  if (diferenca.acrescimo.length === 0 && diferenca.remocao.length === 0) return perfil.id;
  if (perfil.versaoPendente)
    await cancelarVersaoPendente(perfil.id, perfil.versaoPendente.versaoId);
  if (diferenca.acrescimo.length === 0) {
    await removerPermissoes(perfil.id, diferenca.remocao);
    return perfil.id;
  }
  const remocao = diferenca.remocao.length > 0 ? REMOCAO_DA_SIMULACAO : null;
  return proporEAprovar(dados, perfil.id, remocao);
}
