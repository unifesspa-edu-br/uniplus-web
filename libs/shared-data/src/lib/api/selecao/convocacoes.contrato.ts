import type { GruposDaInscricao, RespostasDaInscricao } from './inscricoes.contrato';
import type {
  AceiteNoResumoDoFormulario,
  ReenvioNoResumoDoFormulario,
} from './pedidos-de-reenvio.contrato';
import type { components } from './schema';

type Schemas = components['schemas'];

/**
 * Uma convocação da inscrição, com os formulários que ela pede. O nome do curso e o da modalidade
 * são os da versão do edital fixada na chamada.
 */
export type ConvocacaoDaInscricaoDto = Omit<Schemas['ConvocacaoDaInscricaoDto'], 'formularios'> & {
  readonly formularios: readonly FormularioDaConvocacaoResumoDto[];
  /** Há parecer preliminar para ler, com ou sem pedido. Ausente enquanto a API não o publica. */
  readonly temParecerPreliminar?: boolean;
};

/**
 * O prazo e a situação do envio de um formulário. A situação do prazo é a do relógio do servidor;
 * `jaEnviado` considera qualquer convocação da inscrição, e `enviadoEm`, só esta.
 */
export type FormularioDaConvocacaoResumoDto = Schemas['FormularioDaConvocacaoResumoDto'] &
  ReenvioNoResumoDoFormulario &
  AceiteNoResumoDoFormulario;

/** O que a API confirma de um envio aceito. */
export type ReciboDaConvocacaoDto = Schemas['ReciboDaConvocacaoDto'];

export type ComprovanteDaConvocacaoDto = Schemas['ComprovanteDaConvocacaoDto'];

export type ConsultaDeVinculoDto = Schemas['ConsultaDeVinculoDto'];

export type FormularioDaConvocacaoDto = Omit<
  Schemas['FormularioDaConvocacaoDto'],
  'respostas' | 'grupos' | 'dadosConhecidos'
> & {
  readonly respostas: RespostasDaInscricao;
  readonly grupos: GruposDaInscricao;
  /** Os dados que o formulário usa sem perguntar, como a modalidade da convocação. */
  readonly dadosConhecidos: RespostasDaInscricao;
};

/**
 * O que muda ao salvar o rascunho ou ao enviar: a resposta omitida fica como está gravada, a nula é retirada e o grupo
 * enviado substitui a lista de pessoas gravada.
 */
export type RascunhoDaConvocacaoRequest = Omit<
  Schemas['RascunhoDaConvocacaoRequest'],
  'respostas' | 'grupos' | 'aceites'
> & {
  readonly respostas?: RespostasDaInscricao | null;
  readonly grupos?: GruposDaInscricao | null;
  /**
   * Todos os termos aceitos, que substituem os gravados. É obrigatório aqui, embora opcional no
   * contrato, porque a API retira os aceites gravados quando a lista não vem.
   */
  readonly aceites: NonNullable<Schemas['RascunhoDaConvocacaoRequest']['aceites']>;
};

/** As respostas da consulta, mescladas pela API às gravadas: o que não vier vale o gravado. */
export type AvaliacaoDaConvocacaoRequest = Omit<
  Schemas['AvaliacaoDaConvocacaoRequest'],
  'respostas' | 'grupos'
> & {
  readonly respostas?: RespostasDaInscricao | null;
  readonly grupos?: GruposDaInscricao | null;
};

/** O que identifica uma convocação da inscrição do dono do token. */
export type IdentificacaoDaConvocacao = Pick<
  IdentificacaoDoFormularioDaConvocacao,
  'processoSeletivoId' | 'convocacaoId'
>;

/** O que identifica um formulário dentro de uma convocação da inscrição do dono do token. */
export interface IdentificacaoDoFormularioDaConvocacao {
  readonly processoSeletivoId: string;
  readonly convocacaoId: string;
  readonly formularioCodigo: string;
}

export {
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
  SituacaoDoVinculoAtivoCodigo,
} from './schema';
