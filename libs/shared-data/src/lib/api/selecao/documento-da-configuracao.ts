import {
  DocumentoDaConfiguracaoEtapasCarater,
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores,
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoFormaDeAberturaDoRecurso,
  DocumentoDaConfiguracaoEtapasRegraDeDivisaoDeVotos,
} from './schema';
import type { components } from './schema';

type Esquemas = components['schemas'];

export const CaraterDaEtapa = DocumentoDaConfiguracaoEtapasCarater;
export type CaraterDaEtapa = DocumentoDaConfiguracaoEtapasCarater;
export const FormaDeAtribuicaoAosAvaliadores =
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores;
export type FormaDeAtribuicaoAosAvaliadores =
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores;
export const FormaDeAberturaDoRecurso =
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoFormaDeAberturaDoRecurso;
export type FormaDeAberturaDoRecurso =
  DocumentoDaConfiguracaoComunsPropriedadesDoRecursoFormaDeAberturaDoRecurso;
export const RegraDeDivisaoDeVotos = DocumentoDaConfiguracaoEtapasRegraDeDivisaoDeVotos;
export type RegraDeDivisaoDeVotos = DocumentoDaConfiguracaoEtapasRegraDeDivisaoDeVotos;

export type DocumentoDaConfiguracaoItemDeConferencia =
  Esquemas['DocumentoDaConfiguracaoBancasItemDeConferencia'];
export type DocumentoDaConfiguracaoFormulario = Esquemas['DocumentoDaConfiguracaoFormulario'];
export type DocumentoDaConfiguracaoPublicacaoPrevista =
  Esquemas['DocumentoDaConfiguracaoComunsPublicacaoPrevista'];
export type DocumentoDaConfiguracaoRegraRecurso =
  Esquemas['DocumentoDaConfiguracaoCronogramaRegraRecurso'];
export type DocumentoDaConfiguracaoRecursoDaEtapa =
  Esquemas['DocumentoDaConfiguracaoEtapasRecursoDaEtapa'];
export type DocumentoDaConfiguracaoRegraDeDeliberacao =
  Esquemas['DocumentoDaConfiguracaoBancasRegraDeDeliberacao'];
export type DocumentoDaConfiguracaoBanca = Esquemas['DocumentoDaConfiguracaoBancas'];
export type DocumentoDaConfiguracaoCronogramaFase =
  Esquemas['DocumentoDaConfiguracaoCronogramaFase'];
export type DocumentoDaConfiguracaoEtapa = Esquemas['DocumentoDaConfiguracaoEtapas'];
export type DocumentoDaConfiguracao = Esquemas['DocumentoDaConfiguracao'];
