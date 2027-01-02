import type { components } from './schema';
import type { GruposDaInscricao, RespostasDaInscricao } from './inscricoes.contrato';

type Schemas = components['schemas'];

export type PrazoDeRecursoAbertoDto = Schemas['PrazoDeRecursoAbertoDto'];
export type ResultadoRecorrivelDto = Schemas['ResultadoRecorrivelDto'];
export type DecisaoContestadaDto = Schemas['DecisaoContestadaDto'];
export type DecisaoContestavelDto = Schemas['DecisaoContestavelDto'];
export type DecisaoPublicadaDto = Schemas['DecisaoPublicadaDto'];
export type SituacaoDoRecursoApresentadoDto = Schemas['SituacaoDoRecursoApresentadoDto'];
export type ImpedimentoDoRecursoDto = Schemas['ImpedimentoDoRecursoDto'];
export type RecursoDaInscricaoDto = Schemas['RecursoDaInscricaoDto'];
export type FormularioDoRecursoDto = Schemas['FormularioDoRecursoDto'];
export type RecursoDto = Omit<Schemas['RecursoDto'], 'respostas' | 'grupos'> & {
  readonly respostas: RespostasDaInscricao;
  readonly grupos: GruposDaInscricao;
};
export type VersaoDoRecursoDto = Schemas['VersaoDoRecursoDto'];
export type RecursoRequest = Omit<Schemas['RecursoRequest'], 'respostas' | 'grupos'> & {
  readonly respostas: RespostasDaInscricao | null;
  readonly grupos: GruposDaInscricao | null;
};
export type ReciboDoRecursoDto = Schemas['ReciboDoRecursoDto'];
export type ComprovanteDoRecursoDto = Schemas['ComprovanteDoRecursoDto'];
export type DocumentoAceitoNoRecursoDto = Schemas['DocumentoAceitoNoRecursoDto'];
export type DocumentoDoRecursoDto = Schemas['DocumentoDoRecursoDto'];
export type DocumentoDoComprovanteDoRecursoDto = Schemas['DocumentoDoComprovanteDoRecursoDto'];
export type DocumentoNaoAceitoNoRecursoDto = Schemas['DocumentoNaoAceitoNoRecursoDto'];
export type IniciarEnvioDeDocumentoDoRecursoRequest =
  Schemas['IniciarEnvioDeDocumentoDoRecursoRequest'];
export type ResultadoDaInscricaoDto = Schemas['ResultadoDaInscricaoDto'];
