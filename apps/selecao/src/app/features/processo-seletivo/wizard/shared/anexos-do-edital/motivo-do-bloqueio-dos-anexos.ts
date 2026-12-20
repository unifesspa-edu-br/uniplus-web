import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { bloqueioComMotivo } from '../bloqueio-com-motivo';
import {
  paradaDaEdicaoDoPasso,
  type ParadaDaEdicaoDoPasso,
} from '../motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../motivo-da-indisponibilidade/razao-da-edicao-parada';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';

export const IDS_DO_MOTIVO_DOS_ANEXOS = {
  semProcesso: 'anexos-edital-sem-processo',
  lendo: 'anexos-edital-lendo',
  falha: 'anexos-edital-falha',
  troca: 'anexos-edital-troca-de-ordem',
} as const;

function razoesDaEdicao(store: ProcessoSeletivoStore, edicao: ParadaDaEdicaoDoPasso) {
  return [
    {
      ativa: () => store.processoSeletivoId() === null,
      valor: IDS_DO_MOTIVO_DOS_ANEXOS.semProcesso,
    },
    razaoDaEdicaoParada(edicao.parada, edicao.idDoMotivo),
  ];
}

function razoesDaLista(lista: ListaDeAnexosDoRascunho) {
  return [
    {
      ativa: () => lista.estado() === 'nao_lida' || lista.estado() === 'lendo',
      valor: IDS_DO_MOTIVO_DOS_ANEXOS.lendo,
    },
    { ativa: () => lista.estado() === 'falha', valor: IDS_DO_MOTIVO_DOS_ANEXOS.falha },
    { ativa: () => !lista.podePublicar(), valor: null },
  ];
}

export function motivoDoBloqueioDosAnexos(
  store: ProcessoSeletivoStore,
  lista: ListaDeAnexosDoRascunho,
) {
  return bloqueioComMotivo([
    ...razoesDaEdicao(store, paradaDaEdicaoDoPasso()),
    ...razoesDaLista(lista),
  ]);
}
