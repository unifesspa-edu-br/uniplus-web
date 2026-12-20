import { type Signal } from '@angular/core';
import { type UploadItem } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { bloqueioComMotivo } from '../bloqueio-com-motivo';
import {
  paradaDaEdicaoDoPasso,
  type ParadaDaEdicaoDoPasso,
} from '../motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../motivo-da-indisponibilidade/razao-da-edicao-parada';
import { editalEmEnvio } from './etapas-do-envio-do-edital';

export const IDS_DO_MOTIVO_DO_EDITAL = {
  envio: 'edital-envio-em-andamento',
  confirmado: 'edital-ja-anexado',
  confirmacao: 'edital-confirmacao-sem-resposta',
  escolha: 'edital-escolha-confirmados',
  aviso: 'edital-aviso-documentos',
} as const;

function razoesDoAnexo(anexo: Signal<UploadItem | undefined>) {
  return {
    quePrendemOEnvio: [
      { ativa: () => editalEmEnvio(anexo()), valor: IDS_DO_MOTIVO_DO_EDITAL.envio },
      { ativa: () => anexo()?.fase === 'confirmado', valor: IDS_DO_MOTIVO_DO_EDITAL.confirmado },
    ],
    confirmacaoSemResposta: {
      ativa: () => anexo()?.confirmacaoIndefinida === true,
      valor: IDS_DO_MOTIVO_DO_EDITAL.confirmacao,
    },
  };
}

function razoesDaEdicao(store: ProcessoSeletivoStore, edicao: ParadaDaEdicaoDoPasso) {
  return [
    razaoDaEdicaoParada(edicao.parada, edicao.idDoMotivo),
    {
      ativa: () => store.documentosParaEscolha().length > 0,
      valor: IDS_DO_MOTIVO_DO_EDITAL.escolha,
    },
    { ativa: () => store.avisoDocumentos() !== null, valor: IDS_DO_MOTIVO_DO_EDITAL.aviso },
  ];
}

/**
 * A retomada do envio precisa saber o que trava o anexo além da confirmação sem resposta, que é
 * justamente o que a retomada resolve; por isso as duas listas saem da mesma fonte.
 */
export function motivoDoBloqueioDoEdital(
  store: ProcessoSeletivoStore,
  anexo: Signal<UploadItem | undefined>,
) {
  const { quePrendemOEnvio, confirmacaoSemResposta } = razoesDoAnexo(anexo);
  const daEdicao = razoesDaEdicao(store, paradaDaEdicaoDoPasso());
  return {
    ...bloqueioComMotivo([...quePrendemOEnvio, confirmacaoSemResposta, ...daEdicao]),
    travadoSalvoConfirmacaoIndefinida: bloqueioComMotivo([...quePrendemOEnvio, ...daEdicao])
      .bloqueado,
  };
}
