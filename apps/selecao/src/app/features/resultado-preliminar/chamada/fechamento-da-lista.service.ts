import { Injectable, computed, inject, signal } from '@angular/core';
import type { ChamadaDoResultado } from '@uniplus/shared-data/selecao';

import { DocumentoGerado } from '../../processo-seletivo/publicacoes/documento-gerado/documento-gerado.service';

/** O pedido de fechar a lista: a resposta, a falta dela e quando reler a conferência. */
@Injectable()
export class FechamentoDaLista {
  private readonly gerado = inject(DocumentoGerado);
  /** Do pedido que ficou sem resposta: a lista que estava na tela quando ele foi feito. */
  private readonly semResposta = signal<{ readonly listaNaTela: string | undefined } | null>(null);

  /** Vale enquanto a releitura não trouxer outra lista, que seria a resposta que faltou. */
  readonly semConfirmacao = computed(() => {
    const pedido = this.semResposta();
    return pedido !== null && pedido.listaNaTela === this.gerado.documento()?.id;
  });
  readonly recusa = computed(() =>
    this.semResposta() === null ? this.gerado.recusaDaGeracao() : null,
  );

  abrir(chamada: ChamadaDoResultado): void {
    this.semResposta.set(null);
    this.gerado.abrir(chamada);
  }

  esquecerRecusa(): void {
    this.semResposta.set(null);
    this.gerado.esquecerRecusa();
  }

  /** @returns se a conferência deve ser relida: houve pedido, e a conta continua a ver a lista. */
  async fechar(): Promise<boolean> {
    const listaNaTela = this.gerado.documento()?.id;
    this.esquecerRecusa();
    const resposta = await this.gerado.gerar();
    if (resposta?.inconclusiva) this.semResposta.set({ listaNaTela });
    return resposta !== null && this.gerado.acessoRecusado() === null;
  }
}
