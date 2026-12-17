import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { coletarPaginas } from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';

/**
 * Os nomes das fases pelo código, lidos do cadastro de tipos de fase só para rotular a tela. A
 * decisão sobre cada banca nunca depende do cadastro: o processo publicado traz o código, e sem
 * o nome o código aparece no lugar.
 */
@Injectable()
export class NomesDasFases {
  private readonly api = inject(TiposDeFaseApi);
  private readonly porCodigo = signal<ReadonlyMap<string, string>>(new Map());
  private pedido = false;

  readonly nomeDaFase = computed<(codigo: string) => string>(() => {
    const nomes = this.porCodigo();
    return (codigo) => nomes.get(codigo) ?? codigo;
  });

  /** Lê o cadastro uma única vez; uma falha deixa os códigos na tela. */
  carregar(): void {
    if (this.pedido) return;
    this.pedido = true;
    void this.ler();
  }

  private async ler(): Promise<void> {
    const resultado = await firstValueFrom(coletarPaginas((cursor) => this.api.listar({ cursor })));
    if (resultado.ok) {
      this.porCodigo.set(new Map(resultado.data.map((fase) => [fase.codigo, fase.nome])));
    }
  }
}
