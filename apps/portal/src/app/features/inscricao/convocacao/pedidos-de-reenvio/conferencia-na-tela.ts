import type {
  ConvocacaoDaInscricaoDto,
  IdentificacaoDaConvocacao,
  PedidosDeReenvioDto,
} from '@uniplus/shared-data/selecao';

import { type ParecerNaTela, avisoDoParecer, pareceresNaTela } from './parecer-preliminar';
import {
  type FormularioComPedidos,
  avisoDoQueMudou,
  pedidosPorFormulario,
} from './pedidos-por-formulario';
import { type PrazoParaCorrigir, prazosParaCorrigir } from './prazos-para-corrigir';

/** O que a pré-análise entregou numa convocação, como a tela mostra. */
export interface ConferenciaNaTela {
  readonly formularios: readonly FormularioComPedidos[];
  readonly pareceres: readonly ParecerNaTela[];
  readonly prazos: readonly PrazoParaCorrigir[];
}

export function conferenciaNaTela(
  convocacao: IdentificacaoDaConvocacao,
  { pedidos, pareceresPreliminares }: PedidosDeReenvioDto,
  { formularios }: ConvocacaoDaInscricaoDto,
): ConferenciaNaTela {
  return {
    formularios: pedidosPorFormulario(convocacao, pedidos, formularios),
    pareceres: pareceresNaTela(pareceresPreliminares),
    prazos: prazosParaCorrigir(convocacao, formularios),
  };
}

/** O que anunciar do que mudou entre duas leituras. */
export function avisoDaConferencia(antes: ConferenciaNaTela, depois: ConferenciaNaTela): string {
  const dosPedidos = avisoDoQueMudou(antes.formularios, depois.formularios);
  const doParecer = avisoDoParecer(antes.pareceres, depois.pareceres);
  return [dosPedidos, doParecer].filter(Boolean).join(' ');
}
