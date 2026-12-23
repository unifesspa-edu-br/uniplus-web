import {
  ExigenciaDoCalculoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';

export const BASE = 'http://localhost:5000';
export const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/processo-1`;
export const DO_ITEM = `${DO_PROCESSO}/produtos-previstos/produto-1`;
export const IMPEDIMENTOS = `${DO_ITEM}/impedimentos-da-publicacao`;
export const DOCUMENTOS = `${DO_ITEM}/documentos-do-resultado`;

export const SEM_DOCUMENTO: ImpedimentosDaPublicacaoDto = {
  contaPodeAbrirArquivos: true,
  exigencia: {
    codigo: ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO,
    rotulo: 'O resultado publicado é o do cálculo',
  },
  causas: [],
  calculoId: 'calculo-1',
  documento: null,
  impedimentosDaPrimeiraPublicacao: [
    { codigo: 'documento_nao_gerado', mensagem: 'O documento do resultado não foi gerado.' },
  ],
  conferidoEm: '2027-01-26T09:05:00Z',
};

const ARQUIVO = {
  id: 'arquivo-1',
  nome: 'anexo-i.pdf',
  anexo: { codigo: 'CLASSIFICACAO', rotulo: 'Anexo I – Classificação' },
  parte: 1,
  totalDePartes: 2,
  tamanhoEmBytes: 2048,
};

export function documento(codigo: string, rotulo: string) {
  return {
    id: 'documento-1',
    calculoId: 'calculo-1',
    situacao: { codigo, rotulo },
    falha: null,
    pedidoEm: '2027-01-26T09:00:00Z',
    geradoEm: null,
    arquivos: codigo === 'PRONTO' ? [ARQUIVO] : [],
  };
}

export const FALHA_DO_SERVIDOR = {
  type: 'about:blank',
  title: 'Indisponível',
  status: 500,
  code: 'x',
  traceId: 't',
};

export function comDocumento(
  codigo: 'EM_GERACAO' | 'PRONTO' | 'FALHOU',
): ImpedimentosDaPublicacaoDto {
  const situacao = { codigo: SituacaoDoDocumentoDoResultadoCodigo[codigo], rotulo: codigo };
  return { ...SEM_DOCUMENTO, documento: { id: 'documento-1', situacao, atual: true } };
}
