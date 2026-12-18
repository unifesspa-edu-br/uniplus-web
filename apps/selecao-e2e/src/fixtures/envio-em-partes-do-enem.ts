import type { Request } from '@playwright/test';
import { json, texto, type Cenario, type Registro, type RespostaSimulada } from './notas-do-enem';

/**
 * O envio ao INEP em partes, no formato da API: gerar devolve só as contagens de cada parte, e o
 * texto de CPFs de cada parte é baixado à parte, em `…/envios-ao-inep/{envioId}/partes/{n}/arquivo`.
 */
export const ID_DO_ENVIO = '01960000-0000-7000-0000-0000000005e1';

/** O tipo que o cliente pede em `Accept` para tudo o que é do envio ao INEP, inclusive o download da parte. */
export const ACCEPT_DO_ENVIO = 'application/vnd.uniplus.envio-ao-inep.v1+json';

export const ROTA_DO_ARQUIVO_DA_PARTE = /\/envios-ao-inep\/[^/]+\/partes\/(\d+)\/arquivo$/;

export function parteDoEnvio(
  numero: number,
  totalDeCpfs = 3,
  recebidoEm: readonly string[] = [],
): Record<string, unknown> {
  return {
    numero,
    totalDeCpfs,
    recebimentos: recebidoEm.map((quando, posicao) => ({
      id: `01960000-0000-7000-0000-0000000007${numero}${posicao}`,
      importacaoId: `01960000-0000-7000-0000-0000000008${numero}${posicao}`,
      recebidoEm: quando,
    })),
  };
}

type ParteSimulada = Record<string, unknown>;

function totaisDasPartes(partes: readonly ParteSimulada[]): Record<string, number> {
  const recebida = (parte: ParteSimulada) =>
    (parte['recebimentos'] as readonly unknown[]).length > 0;
  return {
    totalDeCpfs: partes.reduce((soma, parte) => soma + Number(parte['totalDeCpfs']), 0),
    totalDePartes: partes.length,
    partesRecebidas: partes.filter(recebida).length,
  };
}

const IDENTIFICACAO_DO_ENVIO = {
  id: ID_DO_ENVIO,
  edicao: '2025',
  leiauteCodigo: 'ENVIO_CPF',
  leiauteVersao: 'v1',
  geradoPor: 'usuario-opaco',
  geradoPorNome: 'Diogo Souza',
  geradoEm: '2026-10-26T12:00:00Z',
};

/** Uma geração do histórico de envios; sem `partes`, o envio tem uma parte só, com 3 CPFs. */
export function envio(sobrescritas: Record<string, unknown> = {}): Record<string, unknown> {
  const partes = (sobrescritas['partes'] as readonly ParteSimulada[] | undefined) ?? [
    parteDoEnvio(1),
  ];
  return { ...IDENTIFICACAO_DO_ENVIO, ...totaisDasPartes(partes), ...sobrescritas, partes };
}

export function envioDeDuasPartes(): Record<string, unknown> {
  return envio({ partes: [parteDoEnvio(1, 2), parteDoEnvio(2, 1)] });
}

function recebimentoDoRetorno(
  numeroDaParte: number,
  sobrescritas: Record<string, unknown>,
): Record<string, unknown> {
  return {
    id: '01960000-0000-7000-0000-0000000007aa',
    envioId: ID_DO_ENVIO,
    numeroDaParte,
    registrado: true,
    doUltimoEnvio: true,
    ...sobrescritas,
  };
}

/** A resposta da importação de uma parte: o lote e o recebimento do retorno. */
export function importacaoDaParte(
  numeroDaParte = 1,
  recebimento: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: '01960000-0000-7000-0000-0000000005dd',
    totalDeInscritosAtualizados: 3,
    recebimento: recebimentoDoRetorno(numeroDaParte, recebimento),
  };
}

export function respostaDaGeracao(cenario: Cenario): RespostaSimulada {
  return cenario.gerarEnvio ?? json(envio(), 201);
}

/** O download de uma parte: registra o número e o `Accept` do pedido, e devolve o texto ou a recusa do cenário. */
export function responderArquivoDaParte(
  requisicao: Request,
  cenario: Cenario,
  registro: Registro,
): RespostaSimulada {
  const numero = Number(ROTA_DO_ARQUIVO_DA_PARTE.exec(new URL(requisicao.url()).pathname)?.[1]);
  registro.partes.push({ numero, accept: requisicao.headers()['accept'] ?? '' });
  return cenario.arquivoDaParte ?? texto('');
}
