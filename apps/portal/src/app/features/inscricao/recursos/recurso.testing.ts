import {
  FormatoPermitidoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type DecisaoContestadaDto,
  type DecisaoContestavelDto,
  type DocumentoNaoAceitoNoRecursoDto,
} from '@uniplus/shared-data/selecao';

export function decisao(tipoDeDecisao: string): DecisaoContestadaDto {
  return {
    tipoFaseOrigemId: '01a30000-0000-7000-8000-000000000010',
    etapaProcessoId: null,
    tipoDeDecisao,
    alvo: null,
    chamadaId: null,
  };
}

function contestavel(tipoDeDecisao: string, descricao: string): DecisaoContestavelDto {
  return {
    decisao: decisao(tipoDeDecisao),
    descricao,
    lugar: 'Resultado Final',
    contestada: false,
  };
}

export const CLASSIFICACAO = contestavel('CLASSIFICACAO', 'Classificação');
export const NOTA = contestavel('NOTA', 'Nota da etapa');

export const DOCUMENTO_NAO_ACEITO: DocumentoNaoAceitoNoRecursoDto = {
  decisao: { codigo: TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
  exigenciaId: 'exigencia',
  ocorrenciaId: 'pessoa-1',
  nomeDoDocumento: 'Comprovante',
  pessoaDaFamilia: 'Pessoa um',
  motivo: { codigo: 'ilegivel', nome: 'Ilegível' },
  texto: 'Não foi possível ler.',
  itensDoEdital: ['2.1'],
  formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
  tamanhoMaximoBytes: 1000,
  arquivos: [],
};
