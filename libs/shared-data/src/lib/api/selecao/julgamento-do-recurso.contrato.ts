import type { components } from './schema';

type Schemas = components['schemas'];

export interface LocalDoJulgamentoDeRecurso {
  readonly processoId: string;
  readonly faseId: string;
  readonly bancaId: string;
}

export type AnaliseContestadaDto = Schemas['AnaliseContestadaDto'];
export type JulgamentoDeRecursoDaBancaDto = Schemas['JulgamentoDeRecursoDaBancaDto'];
export type JulgamentoDeRecursoParaABancaDto = Schemas['JulgamentoDeRecursoParaABancaDto'];
export type PropostaDoJulgamentoDto = Schemas['PropostaDoJulgamentoDto'];
export type ParticipacaoNoJulgamentoDto = Schemas['ParticipacaoNoJulgamentoDto'];
export type VotacaoNoJulgamentoDto = Schemas['VotacaoNoJulgamentoDto'];
export type MotivoAceitoNoJulgamentoDto = Schemas['MotivoAceitoNoJulgamentoDto'];
export type DecisaoDoRecursoNoJulgamentoDto = Schemas['DecisaoDoRecursoDto'];
export type ConteudoDoRecursoParaABancaDto = Schemas['ConteudoDoRecursoParaABancaDto'];
export type PessoaQueRecorreuDto = Schemas['PessoaQueRecorreuDto'];
export type RecursoParaABancaDto = Schemas['RecursoParaABancaDto'];
export type DocumentoDoRecursoParaABancaDto = Schemas['DocumentoDoRecursoParaABancaDto'];
export type ResultadoContestadoParaABancaDto = Schemas['ResultadoContestadoParaABancaDto'];
export type DocumentoAvaliadoNoRecursoDto = Schemas['DocumentoAvaliadoParaABancaDto'];
export type PedidoDeVotoNoJulgamento = Schemas['VotarNoJulgamentoRequest'];
export type NotaDaProposta = Schemas['NotaDaPropostaRequest'];
export type PedidoDePropostaDoJulgamento = Schemas['RegistrarPropostaDoJulgamentoRequest'];
export type PedidoDeDevolucaoDaProposta = Schemas['DevolverPropostaDoJulgamentoRequest'];
export type PedidoDeDecisaoDoJulgamento = Schemas['DecidirJulgamentoDeRecursoRequest'];
export type PessoaQuePodeReceberORecurso = Schemas['PessoaQuePodeReceberORecursoDto'];
export type PedidoDeAtribuicaoDoRecurso = Schemas['AtribuirRecursoDoJulgamentoRequest'];
export type ReciboDaAssuncaoDoRecurso = Schemas['ReciboDaAssuncaoDoRecursoDto'];
export type ReciboDaAtribuicaoDoRecurso = Schemas['ReciboDaAtribuicaoDoRecursoDto'];
export type ReciboDaPropostaDoJulgamento = Schemas['ReciboDaPropostaDoJulgamentoDto'];
export type ReciboDoVotoNoJulgamento = Schemas['ReciboDoVotoDto'];
export type ReciboDaDecisaoDoJulgamento = Schemas['ReciboDaDecisaoDoRecursoDto'];
export type ReciboDaDevolucaoDaProposta = Schemas['ReciboDaDevolucaoDaPropostaDto'];
export type ReciboDoEncerramentoDaVotacao = Schemas['ReciboDoEncerramentoDaVotacaoDto'];
