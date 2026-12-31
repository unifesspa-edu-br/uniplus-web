import type { components, operations } from './schema';

type Schemas = components['schemas'];
type ComoTexto<Esquema> = Esquema extends string
  ? `${Esquema}`
  : { [Campo in keyof Esquema]: ComoTexto<Esquema[Campo]> };

export type SentidoDoParecerCodigo = `${Schemas['SentidoDoMotivoCodigo']}`;
export type FiltroPelaSituacaoDoParecerCodigo = `${Schemas['FiltroPelaSituacaoDoParecerCodigo']}`;
export type MotivoDoParecerDto = ComoTexto<Schemas['MotivoDoParecerDto']>;
export type CausaDaEliminacaoDto = Schemas['CausaDaEliminacaoDto'];
export type GrupoDeCausasDto = Schemas['GrupoDeCausasDto'];
export type SituacaoDosPareceresDto = ComoTexto<Schemas['SituacaoDosPareceresDto']>;
export type ParecerDaInscricaoAvaliadaDto = ComoTexto<Schemas['ParecerDaInscricaoAvaliadaDto']>;
export type InscricaoComParecerDto = ComoTexto<Schemas['InscricaoComParecerDto']>;
export type ParecerRelidoDto = ComoTexto<Schemas['ParecerRelidoDto']>;
export type PedidoDoParecerDaClassificacao = Schemas['EmitirPareceresDaClassificacaoRequest'];
export type ReciboDosPareceresDaClassificacaoDto = Schemas['ReciboDosPareceresDto'];

type ParametrosDaConsulta = NonNullable<
  operations['ListarPareceresDaClassificacao']['parameters']['query']
>;
export type FiltroDosPareceres = {
  readonly [Campo in 'sentido' | 'situacaoDoParecer' | 'grupoDeCausas']-?: ComoTexto<
    NonNullable<ParametrosDaConsulta[Campo]>
  > | null;
};

export type ConsultaDosPareceres = Required<Pick<ParametrosDaConsulta, 'calculoId'>> &
  Readonly<Record<'filtro', FiltroDosPareceres>>;
