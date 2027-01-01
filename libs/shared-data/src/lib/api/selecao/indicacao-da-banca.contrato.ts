/**
 * A indicação da banca de cada pessoa pela unidade: o que a API responde e o que ela recebe. Vale
 * para a análise no modo manual.
 */
import type { LocalDaFase } from './modo-de-distribuicao.contrato';
import type { components } from './schema';

export {
  MotivoDaEsperaPorEntrevistaCodigo,
  MotivoParaRemarcarEntrevistaCodigo,
  SituacaoNaAnaliseCodigo as SituacaoDaConvocacaoCodigo,
} from './schema';

/** Quem está em exercício na banca; a API já entrega a presidência e a vice antes dos demais. */
export type IntegranteEmExercicioDto = components['schemas']['IntegranteDaBancaDto'];

export type CodigoComNomeDto = components['schemas']['ModalidadeNaAnaliseDto'];
export type SituacaoDaConvocacaoDto = components['schemas']['SituacaoNaAnalise'];
/** A chamada ou a banca, pelo identificador e pelo número que a tela mostra. */
export type NumeradoDto = components['schemas']['ChamadaDaConvocacaoDto'];
/** Uma linha da relação. A mesma inscrição pode aparecer uma vez em cada chamada. */
export type ConvocacaoDaAnaliseDto = components['schemas']['ConvocacaoDaAnaliseDto'];

/** O corpo da consulta. Vai por POST para o nome buscado não ir no endereço. */
export type ConsultaDasConvocacoes = Required<
  components['schemas']['ConsultarConvocacoesDaAnaliseRequest']
>;

/** Os filtros que as quantidades por situação seguem; vazio é sem filtro. */
export type FiltrosDoResumo = Pick<
  ConsultaDasConvocacoes,
  'chamadaId' | 'bancaId' | 'modalidade' | 'curso' | 'cidadeDoLocalDeOferta'
>;

/** As opções dos filtros vêm do edital e não encolhem com o filtro escolhido. */
export type ResumoDasConvocacoesDto = components['schemas']['ResumoDasConvocacoesDaAnaliseDto'];

export type PedidoDeIndicacao = components['schemas']['IndicarBancaRequest'];
export type IndicacaoRegistradaDto = components['schemas']['BancaIndicadaDto'];

/** A chamada em que as pessoas foram convocadas. */
export interface LocalDaChamada extends LocalDaFase {
  readonly chamadaId: string;
}
