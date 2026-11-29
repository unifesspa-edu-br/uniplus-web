import { Injectable, computed, inject, signal } from '@angular/core';
import {
  VocabulariosDaComprovacaoApi,
  type OpcaoDeComprovacaoDto,
} from '@uniplus/shared-data/selecao';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

@Injectable()
export class CatalogoDosCriteriosDeDistincaoDeApresentacoes {
  private readonly api = inject(VocabulariosDaComprovacaoApi);
  readonly criterios = signal<readonly OpcaoDeComprovacaoDto[]>([]);
  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => this.api.listarCriteriosDeDistincaoDeApresentacoes(),
    aplicar: (opcoes) => this.criterios.set(opcoes),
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
