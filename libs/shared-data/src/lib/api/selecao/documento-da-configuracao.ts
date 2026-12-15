import { DocumentoDaConfiguracaoEtapasCarater } from './schema';
import type { components } from './schema';

type Esquemas = components['schemas'];

export const CaraterDaEtapa = {
  ...DocumentoDaConfiguracaoEtapasCarater,
  CONFERENCIA: 'CONFERENCIA',
} as const;
export type CaraterDaEtapa = (typeof CaraterDaEtapa)[keyof typeof CaraterDaEtapa];

export type DocumentoDaConfiguracaoItemDeConferencia = {
  readonly chave: string;
  readonly texto: string;
  readonly modalidadesDaConvocacao?: readonly string[];
};

export type DocumentoDaConfiguracaoFormulario = Esquemas['DocumentoDaConfiguracaoFormulario'] & {
  readonly etapaProdutoraChave?: string;
};

export const FormaDeAtribuicaoAosAvaliadores = {
  AUTOMATICA: 'AUTOMATICA',
  MANUAL: 'MANUAL',
  ESCOLHA_DO_AVALIADOR: 'ESCOLHA_DO_AVALIADOR',
} as const;
export type FormaDeAtribuicaoAosAvaliadores =
  (typeof FormaDeAtribuicaoAosAvaliadores)[keyof typeof FormaDeAtribuicaoAosAvaliadores];

export const FormaDeAberturaDoRecurso = {
  RESULTADO_PRELIMINAR_CONSOLIDADO: 'RESULTADO_PRELIMINAR_CONSOLIDADO',
  RESULTADO_POR_BANCA: 'RESULTADO_POR_BANCA',
} as const;
export type FormaDeAberturaDoRecurso =
  (typeof FormaDeAberturaDoRecurso)[keyof typeof FormaDeAberturaDoRecurso];

export const RegraDeDivisaoDeVotos = {
  RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA: 'RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA',
} as const;
export type RegraDeDivisaoDeVotos =
  (typeof RegraDeDivisaoDeVotos)[keyof typeof RegraDeDivisaoDeVotos];

export type DocumentoDaConfiguracaoPublicacaoPrevista =
  Esquemas['DocumentoDaConfiguracaoComunsPublicacaoPrevista'] &
    (
      | { readonly bancaResponsavelChave?: string; readonly bancasQuePublicamChaves?: never }
      | {
          readonly bancaResponsavelChave?: never;
          readonly bancasQuePublicamChaves?: readonly string[];
        }
    );
export type DocumentoDaConfiguracaoRegraRecurso =
  Esquemas['DocumentoDaConfiguracaoCronogramaRegraRecurso'] & {
    readonly formaDeAberturaDoRecurso?: FormaDeAberturaDoRecurso;
  };
export type DocumentoDaConfiguracaoRecursoDaEtapa =
  Esquemas['DocumentoDaConfiguracaoEtapasRecursoDaEtapa'] & {
    readonly formaDeAberturaDoRecurso?: FormaDeAberturaDoRecurso;
  };

export type DocumentoDaConfiguracaoRegraDeDeliberacao = Omit<
  Esquemas['DocumentoDaConfiguracaoBancasRegraDeDeliberacao'],
  'integrantes'
> & {
  readonly integrantes?: number;
  readonly faixaDeIntegrantes?: { readonly minimo: number; readonly maximo: number };
  readonly temVicePresidente?: boolean;
  readonly minimoDeIntegrantesExigido?: number;
};
export type DocumentoDaConfiguracaoBanca = Omit<
  Esquemas['DocumentoDaConfiguracaoBancas'],
  'regraDeDeliberacao'
> & {
  readonly regraDeDeliberacao?: DocumentoDaConfiguracaoRegraDeDeliberacao;
  readonly modalidadesDaConvocacao?: readonly string[];
  readonly itensDeConferencia?: readonly DocumentoDaConfiguracaoItemDeConferencia[];
  readonly limiteDeCadastrosPorAvaliador?: number;
  readonly formaDeAtribuicaoAosAvaliadores?: FormaDeAtribuicaoAosAvaliadores;
  readonly formaDaSessao?: {
    readonly forma: 'PRESENCIAL' | 'VIDEOCONFERENCIA';
    readonly local?: string;
    readonly enderecoInstitucional?: string;
  };
  readonly declaracaoDeParticipacao?: {
    readonly liberacao: { readonly data: string };
  };
};
export type DocumentoDaConfiguracaoCronogramaFase = Omit<
  Esquemas['DocumentoDaConfiguracaoCronogramaFase'],
  'bancasRequeridas' | 'publicacoesPrevistas' | 'regraRecurso'
> & {
  readonly etapaDePreAnaliseChave?: string;
  readonly bancasRequeridas?: readonly DocumentoDaConfiguracaoBanca[];
  readonly publicacoesPrevistas?: readonly DocumentoDaConfiguracaoPublicacaoPrevista[];
  readonly regraRecurso?: DocumentoDaConfiguracaoRegraRecurso;
};
export type DocumentoDaConfiguracaoEtapa = Omit<
  Esquemas['DocumentoDaConfiguracaoEtapas'],
  'bancas' | 'publicacoesPrevistas' | 'recursos' | 'carater'
> & {
  readonly carater?: CaraterDaEtapa;
  readonly faseProdutoraChave?: string;
  readonly etapaProdutoraChave?: string;
  readonly etapaDePreAnaliseChave?: string;
  readonly bancas?: readonly DocumentoDaConfiguracaoBanca[];
  readonly publicacoesPrevistas?: readonly DocumentoDaConfiguracaoPublicacaoPrevista[];
  readonly recursos?: readonly DocumentoDaConfiguracaoRecursoDaEtapa[];
  readonly regraDeDivisaoDeVotos?: RegraDeDivisaoDeVotos;
};
type Cronograma = Omit<Esquemas['DocumentoDaConfiguracaoCronograma'], 'fases'> & {
  readonly fases?: readonly DocumentoDaConfiguracaoCronogramaFase[];
};
export type DocumentoDaConfiguracao = Omit<
  Esquemas['DocumentoDaConfiguracao'],
  'opcoesDeCurso' | 'cronograma' | 'etapas' | 'formularios'
> & {
  readonly opcoesDeCurso?: Esquemas['DocumentoDaConfiguracao']['opcoesDeCurso'] & {
    readonly indicaCursoDaListaDeEspera?: boolean;
  };
  readonly cronograma?: Cronograma;
  readonly etapas?: readonly DocumentoDaConfiguracaoEtapa[];
  readonly formularios?: readonly DocumentoDaConfiguracaoFormulario[];
};
