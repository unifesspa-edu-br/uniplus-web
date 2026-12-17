import {
  TipoDeOcorrenciaDoLoteCodigo,
  type ImportacaoDeNotasDto,
  type LoteDeNotasDoEnemDto,
  type OcorrenciaDoLoteDto,
} from '@uniplus/shared-data/selecao';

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

export function importacao(totalDeInscritosAtualizados = 3): ImportacaoDeNotasDto {
  return {
    id: ID_DO_LOTE,
    totalDeInscritosAtualizados,
    recebimento: {
      id: 'r-1',
      envioId: 'envio-1',
      numeroDaParte: 1,
      registrado: true,
      doUltimoEnvio: true,
    },
  };
}
