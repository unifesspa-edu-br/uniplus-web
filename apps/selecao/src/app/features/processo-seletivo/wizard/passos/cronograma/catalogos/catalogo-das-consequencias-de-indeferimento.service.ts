import { Injectable, computed, inject, signal } from '@angular/core';
import {
  VocabulariosDaComprovacaoApi,
  type OpcaoDeConsequenciaDto,
} from '@uniplus/shared-data/selecao';
import { LeituraDeCatalogo } from './leitura-de-catalogo';
import { ROTULO_DA_CONSEQUENCIA_VAZIA, type OpcaoDeConsequencia } from './opcao-de-consequencia';

export function montarOpcoesDeConsequencia(
  consequencias: readonly { codigo: string; rotulo: string; descricao?: string }[],
): readonly OpcaoDeConsequencia[] {
  return [
    { valor: '', rotulo: ROTULO_DA_CONSEQUENCIA_VAZIA },
    ...consequencias.map(({ codigo, rotulo, descricao }) => ({ valor: codigo, rotulo, descricao })),
  ];
}

@Injectable()
export class CatalogoDasConsequenciasDeIndeferimento {
  private readonly api = inject(VocabulariosDaComprovacaoApi);
  readonly consequencias = signal<readonly OpcaoDeConsequenciaDto[]>([]);
  readonly opcoes = computed(() => montarOpcoesDeConsequencia(this.consequencias()));
  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => this.api.listarConsequenciasDeIndeferimento(),
    aplicar: (opcoes) => this.consequencias.set(opcoes),
  });
  readonly erro = this.leitura.erro.asReadonly();
  readonly carregando = this.leitura.carregando.asReadonly();
  readonly situacao = computed<'carregando' | 'pronto' | 'falhou'>(() => {
    if (this.leitura.carregando()) return 'carregando';
    return this.erro() === null ? 'pronto' : 'falhou';
  });

  carregar(): void {
    this.leitura.carregar();
  }

  recarregar(): void {
    this.leitura.recarregar();
  }
}
