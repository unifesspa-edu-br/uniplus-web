import {
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio as CriterioDaDeliberacao,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoDesempate as DesempateDaDeliberacao,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoEncerramento as EncerramentoDaDeliberacao,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoModo as ModoDaDeliberacao,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoSemUnanimidade as SemUnanimidadeNaDeliberacao,
  DocumentoDaConfiguracaoColetaReferenciaTemporalDosDadosTipo as TipoDaReferenciaTemporal,
  DocumentoDaConfiguracaoComunsAlvoDoProcedimentoDeRecursoAreaDoEnem as AreaDoEnemDoProcedimento,
  DocumentoDaConfiguracaoComunsPublicacaoPrevistaPapel as PapelDaPublicacaoPrevista,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoPrazoUnidade as UnidadeDoPrazoDoRecurso,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoPrazoSegundaInstanciaUnidade as UnidadeDoPrazoDaSegundaInstancia,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoEfeitoSuspensivo as EfeitoSuspensivoDoDocumento,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoQuemPodeRecorrer as QuemPodeRecorrerDoDocumento,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoGuardaDaVaga as GuardaDaVagaDoDocumento,
  DocumentoDaConfiguracaoComunsTipoDeDecisao as TipoDeDecisaoDoDocumento,
  DocumentoDaConfiguracaoDistribuicaoDeVagasAjusteDoQuadro$tipo as TipoDeAjusteDoQuadro,
  DocumentoDaConfiguracaoEtapasFormaDeAvaliacao as FormaDeAvaliacaoDaEtapa,
  DocumentoDaConfiguracaoExigenciasPrazoDeEmissaoUnidade as UnidadeDoPrazoDeEmissao,
  DocumentoDaConfiguracaoCondicoesBaseLegalAbrangencia as AbrangenciaDaBaseLegal,
  DocumentoDaConfiguracaoCondicoesCondicaoOperador as OperadorDaCondicao,
  DocumentoDaConfiguracaoCondicoesBaseLegalSituacao as SituacaoDaBaseLegal,
  DocumentoDaConfiguracaoRegrasDeComprovacaoForma as FormaDeComprovacaoDaConfiguracao,
  DocumentoDaConfiguracaoIdentificacaoOrigemCandidatos,
  DocumentoDaConfiguracaoMotivoSentido as SentidoDoMotivo,
  DocumentoDaConfiguracaoOpcoesDeCursoNumero,
  DocumentoDaConfiguracaoTaxaDeInscricaoFundamentos,
} from './schema';
import type { components } from './schema';

type Esquemas = components['schemas'];

export {
  CaraterDaEtapa,
  FormaDeAtribuicaoAosAvaliadores,
  FormaDeAberturaDoRecurso,
  RegraDeDivisaoDeVotos,
} from './campos-novos-da-configuracao';
export type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoFormulario,
  DocumentoDaConfiguracaoItemDeConferencia,
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoEtapa,
  DocumentoDaConfiguracaoRegraDeDeliberacao,
  DocumentoDaConfiguracaoPublicacaoPrevista,
  DocumentoDaConfiguracaoRecursoDaEtapa,
  DocumentoDaConfiguracaoRegraRecurso,
} from './campos-novos-da-configuracao';
export type RascunhoSubstituidoResponse = Esquemas['RascunhoSubstituidoResponse'];
export type DocumentoDaConfiguracaoIdentificacao = Esquemas['DocumentoDaConfiguracaoIdentificacao'];
export type DocumentoDaConfiguracaoDistribuicaoDeVagas =
  Esquemas['DocumentoDaConfiguracaoDistribuicaoDeVagas'];
export type DocumentoDaConfiguracaoOrdemDeRemanejamento =
  Esquemas['DocumentoDaConfiguracaoOrdemDeRemanejamento'];
export type DocumentoDaConfiguracaoFada = Esquemas['DocumentoDaConfiguracaoFada'];
export type DocumentoDaConfiguracaoAtendimento = Esquemas['DocumentoDaConfiguracaoAtendimento'];
export type DocumentoDaConfiguracaoClassificacao = Esquemas['DocumentoDaConfiguracaoClassificacao'];
export type DocumentoDaConfiguracaoReferenciaDeRegra =
  Esquemas['DocumentoDaConfiguracaoComunsReferenciaDeRegra'];

export type DocumentoDaConfiguracaoItemDeAvaliacao =
  Esquemas['DocumentoDaConfiguracaoEtapasItemDeAvaliacao'];
export type DocumentoDaConfiguracaoNivelDeAtendimento =
  Esquemas['DocumentoDaConfiguracaoEtapasNivelDeAtendimento'];
export type DocumentoDaConfiguracaoPropriedadesDoRecurso =
  Esquemas['DocumentoDaConfiguracaoComunsPropriedadesDoRecurso'];
export type DocumentoDaConfiguracaoColeta = Esquemas['DocumentoDaConfiguracaoColeta'];
export type DocumentoDaConfiguracaoCalculoDoDado = NonNullable<
  DocumentoDaConfiguracaoColeta['calculosDosDados']
>[number];
export type DocumentoDaConfiguracaoExigencia =
  Esquemas['DocumentoDaConfiguracaoExigenciasExigencia'];
export type DocumentoDaConfiguracaoRegraDeComprovacao =
  Esquemas['DocumentoDaConfiguracaoRegrasDeComprovacao'];
export type DocumentoDaConfiguracaoBaseLegal =
  Esquemas['DocumentoDaConfiguracaoCondicoesBaseLegal'];
export type DocumentoDaConfiguracaoCondicoesAlternativas =
  Esquemas['DocumentoDaConfiguracaoCondicoesCondicoesAlternativas'];
export type DocumentoDaConfiguracaoMotivo = Esquemas['DocumentoDaConfiguracaoMotivo'];
export type DocumentoDaConfiguracaoProcedimentoDeRecurso =
  Esquemas['DocumentoDaConfiguracaoComunsProcedimentoDeRecurso'];

export {
  AbrangenciaDaBaseLegal,
  TipoDaReferenciaTemporal,
  OperadorDaCondicao,
  CriterioDaDeliberacao,
  DesempateDaDeliberacao,
  EncerramentoDaDeliberacao,
  ModoDaDeliberacao,
  SemUnanimidadeNaDeliberacao,
  SituacaoDaBaseLegal,
  FormaDeComprovacaoDaConfiguracao,
  UnidadeDoPrazoDeEmissao,
  AreaDoEnemDoProcedimento,
  FormaDeAvaliacaoDaEtapa,
  PapelDaPublicacaoPrevista,
  SentidoDoMotivo,
  TipoDeDecisaoDoDocumento,
  UnidadeDoPrazoDoRecurso,
  UnidadeDoPrazoDaSegundaInstancia,
  EfeitoSuspensivoDoDocumento,
  QuemPodeRecorrerDoDocumento,
  GuardaDaVagaDoDocumento,
  TipoDeAjusteDoQuadro,
  DocumentoDaConfiguracaoIdentificacaoOrigemCandidatos,
  DocumentoDaConfiguracaoOpcoesDeCursoNumero,
  DocumentoDaConfiguracaoTaxaDeInscricaoFundamentos,
};
