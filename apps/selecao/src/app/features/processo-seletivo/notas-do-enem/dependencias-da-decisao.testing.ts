import { computed } from '@angular/core';
import { NotasDoEnemApi } from '@uniplus/shared-data/selecao';
import { MudancasNaImportacao } from './fim-da-importacao/mudancas-na-importacao';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { PedidosComChave } from './pedidos-com-chave';

export function dependenciasDaDecisao() {
  const inesperado = (): never => {
    throw new Error('Decisão inesperada no teste');
  };
  const api: Pick<NotasDoEnemApi, 'decidirConflito'> = { decidirConflito: inesperado };
  const notas: Pick<NotasDoEnemDoProcesso, 'pedidosDeDecisao' | 'escolhidoDeRetorno'> = {
    pedidosDeDecisao: new PedidosComChave(),
    escolhidoDeRetorno: computed(inesperado),
  };
  return [
    { provide: NotasDoEnemApi, useValue: api },
    { provide: NotasDoEnemDoProcesso, useValue: notas },
    MudancasNaImportacao,
  ];
}
