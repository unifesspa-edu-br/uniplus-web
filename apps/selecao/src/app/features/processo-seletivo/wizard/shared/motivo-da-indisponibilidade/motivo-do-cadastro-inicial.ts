import { computed, inject, type Signal } from '@angular/core';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';
import { paradaDaEdicaoDoPasso } from './parada-da-edicao-do-passo';
import { primeiroMotivoAtivo } from './primeiro-motivo-ativo';
import { razaoDaEdicaoParada } from './razao-da-edicao-parada';

export function motivoDoCadastroInicialCongelado(idDoAvisoDeCriado: string): Signal<string | null> {
  const store = inject(ProcessoSeletivoStore);
  const motivoDaPagina = inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
  const { parada, idDoMotivo } = paradaDaEdicaoDoPasso();
  return computed(() =>
    primeiroMotivoAtivo([
      { ativa: () => store.processoSeletivoId() !== null, valor: idDoAvisoDeCriado },
      { ativa: () => store.criacaoIndefinida(), valor: motivoDaPagina },
      razaoDaEdicaoParada(parada, idDoMotivo),
    ]),
  );
}
