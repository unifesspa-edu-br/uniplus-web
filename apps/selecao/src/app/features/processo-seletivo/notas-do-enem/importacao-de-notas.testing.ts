import {
  TipoDeOcorrenciaDoLoteCodigo,
  type ImportacaoDeNotasDto,
  type LoteDeNotasDoEnemDto,
  type OcorrenciaDoLoteDto,
  type RecebimentoDoRetornoDto,
} from '@uniplus/shared-data/selecao';

import { identificador } from './envios-ao-inep.testing';

export const ID_DO_LOTE = '01960000-0000-7000-0000-0000000005dd';

const OCORRENCIA_VAZIA = {
  inscricaoId: null,
  numeroDeInscricao: null,
  numerosDasLinhas: null,
  nomeDoCandidato: null,
  cpfMascarado: null,
  sexo: null,
  ofertas: null,
};

function ocorrencia(
  tipo: OcorrenciaDoLoteDto['tipo'],
  sobrescritas: Partial<OcorrenciaDoLoteDto> = {},
): OcorrenciaDoLoteDto {
  return { tipo, ...OCORRENCIA_VAZIA, ...sobrescritas };
}

const ocorrencias = [
  ocorrencia(
    {
      codigo: TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO,
      rotulo: 'Linha sem inscrito',
    },
    { numerosDasLinhas: [14] },
  ),
];

const dadosDoLote: LoteDeNotasDoEnemDto = {
  id: ID_DO_LOTE,
  edicao: '2025',
  leiauteCodigo: 'RETORNO_20',
  leiauteVersao: '1',
  leiauteHash: 'h'.repeat(64),
  arquivoHash: 'a'.repeat(64),
  importadoPor: 'usuario-opaco',
  importadoPorNome: 'Diogo Bruno Filipe Souza',
  importadoEm: '2026-10-26T12:00:00Z',
  totalDeLinhas: 5,
  totalDeInscritosComNota: 2,
  totalDeLancamentos: 10,
  totalDeInscritosAtualizados: 3,
  totalDeLinhasSemInscrito: 1,
  totalDeInscritosEmConflito: 0,
  totalDeInscritosAusentes: 0,
  ausentes: null,
  ocorrencias,
};

export function lote(sobrescritas: Partial<LoteDeNotasDoEnemDto> = {}): LoteDeNotasDoEnemDto {
  return { ...dadosDoLote, ...sobrescritas };
}

function recebimentoDoRetorno(
  sobrescritas: Partial<RecebimentoDoRetornoDto>,
): RecebimentoDoRetornoDto {
  return {
    id: identificador(0x700),
    envioId: identificador(0x600),
    numeroDaParte: 1,
    registrado: true,
    doUltimoEnvio: true,
    ...sobrescritas,
  };
}

export function importacao(
  totalDeInscritosAtualizados = 3,
  recebimento: Partial<RecebimentoDoRetornoDto> = {},
): ImportacaoDeNotasDto {
  return {
    id: ID_DO_LOTE,
    totalDeInscritosAtualizados,
    recebimento: recebimentoDoRetorno(recebimento),
  };
}

export const ID_DO_PEDIDO = '0af7651916cd43dd8448eb211c80319c';

function erroDaCausa(code: string, posicao: { linha: number; coluna?: number } | undefined) {
  return posicao
    ? [{ field: 'arquivo', code, message: 'Causa original da API.', posicaoNoArquivo: posicao }]
    : undefined;
}

/** A recusa como a API a envia: o corpo `problem+json` e as opções da resposta de erro. */
export function respostaDeProblema(status: number, problema: object): [string, object] {
  const headers = { 'Content-Type': 'application/problem+json' };
  return [JSON.stringify(problema), { status, statusText: 'Recusa', headers }];
}

export function problemaDaImportacao(
  status: number,
  code: string,
  posicaoNoArquivo?: { linha: number; coluna?: number },
): [string, object] {
  const errors = erroDaCausa(code, posicaoNoArquivo);
  const problema = { type: 'about:blank', title: 'Recusa', status, code, errors };
  return respostaDeProblema(status, { ...problema, traceId: ID_DO_PEDIDO });
}
