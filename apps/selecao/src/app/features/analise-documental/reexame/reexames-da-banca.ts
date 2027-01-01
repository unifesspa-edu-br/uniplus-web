import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  reexamesDaBancaRequest,
  type ReexameNaListaDto,
} from '@uniplus/shared-data/selecao';

import { AcessoAAnalise } from '../acesso-a-analise';
import { CADASTROS_POR_PAGINA } from '../estado-da-analise';

/** A lista dos recursos que a banca reexamina, separada da lista da primeira análise. */
@Injectable()
export class ReexamesDaBanca {
  private readonly acesso = inject(AcessoAAnalise);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  readonly lista = new ListaPorCursor<ReexameNaListaDto>({
    escopo: computed(() => {
      const local = this.acesso.localPermitido();
      return local ? JSON.stringify(local) : null;
    }),
    pedido: (pagina) => {
      const local = this.acesso.localPermitido();
      return local ? reexamesDaBancaRequest(this.basePath, local, pagina) : undefined;
    },
  });
  readonly acessoNegado = linkedSignal({
    source: () => ({ local: this.acesso.localPermitido(), estado: this.lista.situacao().estado }),
    computation: (atual, anterior) => {
      if (atual.estado === 'acesso-negado' || atual.estado === 'nao-encontrado') return true;
      if (atual.estado === 'lido' || atual.local !== anterior?.source.local) return false;
      return anterior?.value ?? false;
    },
  });
  /**
   * A seção entra quando a primeira leitura traz reexame ou falha, e fica até a banca mudar: o
   * botão em uso não some com o que ele leu. A recusa inicial não a revela.
   */
  readonly aparece = linkedSignal({
    source: () => ({
      local: this.acesso.localPermitido(),
      temOQueMostrar: this.lista.itens().length > 0 || this.lista.situacao().estado === 'falha',
    }),
    computation: (atual, anterior) =>
      atual.local !== null &&
      (atual.temOQueMostrar || (anterior?.source.local === atual.local && anterior.value)),
  });
  /** A primeira página foi lida e veio sem nada. */
  readonly vazia = computed(
    () =>
      this.lista.situacao().estado === 'lido' &&
      this.lista.lidaSemCursor() &&
      this.lista.itens().length === 0,
  );

  constructor() {
    this.lista.limite.set(CADASTROS_POR_PAGINA);
  }

  atualizar(): void {
    if (!this.lista.carregando()) this.lista.reler();
  }
}
