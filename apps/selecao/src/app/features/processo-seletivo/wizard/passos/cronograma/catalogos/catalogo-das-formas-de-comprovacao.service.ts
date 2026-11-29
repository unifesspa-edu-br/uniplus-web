import { Injectable, computed, inject, signal } from '@angular/core';
import {
  VocabulariosDaComprovacaoApi,
  type FormaDeComprovacaoDto,
} from '@uniplus/shared-data/selecao';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

@Injectable()
export class CatalogoDasFormasDeComprovacao {
  private readonly api = inject(VocabulariosDaComprovacaoApi);
  readonly formas = signal<readonly FormaDeComprovacaoDto[]>([]);
  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => this.api.listarFormasDeComprovacao(),
    aplicar: (formas) => this.formas.set(formas),
  });

  readonly erro = this.leitura.erro.asReadonly();
  readonly situacao = computed<'carregando' | 'pronto' | 'falhou'>(() => {
    if (this.leitura.carregando()) return 'carregando';
    return this.erro() === null ? 'pronto' : 'falhou';
  });

  carregar(): void {
    this.leitura.carregar();
  }

  repetir(): void {
    this.leitura.recarregar();
  }
}
