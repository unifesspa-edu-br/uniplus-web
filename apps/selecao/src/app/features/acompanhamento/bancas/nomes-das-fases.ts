import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { coletarPaginas } from '@uniplus/shared-core/http';
import { TiposDeFaseApi, type TipoFaseDto } from '@uniplus/shared-data/configuracao';

import { nomeDaFasePeloCodigo } from '../../processo-seletivo/nome-da-fase';

/**
 * Os nomes das fases pelo código, lidos do cadastro de tipos de fase só para rotular a tela. A
 * decisão sobre cada banca nunca depende do cadastro: o processo publicado traz o código, e sem
 * o nome o código aparece no lugar.
 */
@Injectable()
export class NomesDasFases {
  private readonly api = inject(TiposDeFaseApi);
  private readonly fases = signal<readonly TipoFaseDto[]>([]);
  private pedido = false;

  readonly nomeDaFase = computed(() => nomeDaFasePeloCodigo(this.fases()));

  /** Lê o cadastro uma única vez; uma falha deixa os códigos na tela. */
  carregar(): void {
    if (this.pedido) return;
    this.pedido = true;
    void this.ler();
  }

  private async ler(): Promise<void> {
    const resultado = await firstValueFrom(coletarPaginas((cursor) => this.api.listar({ cursor })));
    if (resultado.ok) {
      this.fases.set(resultado.data);
    }
  }
}
