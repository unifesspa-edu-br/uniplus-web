/**
 * Os convocados para a avaliação biopsicossocial de um processo: o que a API responde a quem integra
 * a banca e o que ela recebe na consulta.
 */
import type { components } from './schema';

type Esquemas = components['schemas'];

export interface LocalDosConvocados {
  readonly processoId: string;
  readonly chamadaId: string;
}

export type ChamadaDaAvaliacaoBiopsicossocialDto = Esquemas['ChamadaDaConvocacaoDto'];

export type ChamadasDaAvaliacaoBiopsicossocialDto = Esquemas['ChamadasDaBiopsicossocialDto'];

/** Um valor do edital: a modalidade ou o tipo de deficiência. */
export type OpcaoDoEditalDto = Esquemas['ModalidadeNaAnaliseDto'];

export type TotalPorDeficienciaDto = Esquemas['QuantidadePorDeficienciaDto'];

/**
 * As quantidades são da chamada inteira. Quem informou mais de uma deficiência conta em cada uma e
 * uma vez no total de pessoas.
 */
export type ResumoDosConvocadosDto = Esquemas['ResumoDosConvocadosDaBiopsicossocialDto'];

/** O nome já é o social de quem o prefere; das deficiências vem só o tipo. */
export type ConvocadoDaAvaliacaoBiopsicossocialDto = Esquemas['ConvocadoDaBiopsicossocialDto'];

/** O corpo da consulta, só com o que foi preenchido. Vai por POST para o nome não ir no endereço. */
export type ConsultaDosConvocados = Esquemas['ConsultarConvocadosDaBiopsicossocialRequest'];
