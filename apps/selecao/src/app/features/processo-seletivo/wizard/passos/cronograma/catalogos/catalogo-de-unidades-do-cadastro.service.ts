import { Injectable, computed, inject, signal } from '@angular/core';
import { coletarPaginas } from '@uniplus/shared-core/http';
import { UnidadeDto, UnidadesApi } from '@uniplus/shared-data/organizacao';

import {
  comoOpcaoDeUnidade,
  UNIDADE_EM_CARGA,
  UNIDADE_FORA_DO_CADASTRO,
  UNIDADE_SEM_CADASTRO_CARREGADO,
} from '../../../shared/unidades-do-cadastro';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

/**
 * As unidades do cadastro, a mesma lista que a unidade administradora do processo oferece. A falta
 * delas não impede editar o cronograma, só a escolha da unidade de cada fase, e por isso tem o
 * próprio caminho de nova tentativa.
 */
@Injectable()
export class CatalogoDeUnidadesDoCadastro {
  private readonly unidadesApi = inject(UnidadesApi);

  readonly unidades = signal<readonly UnidadeDto[]>([]);
  readonly opcoes = computed(() => this.unidades().map(comoOpcaoDeUnidade));

  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => coletarPaginas((cursor) => this.unidadesApi.listar({ cursor })),
    aplicar: (dados) => this.unidades.set(dados),
  });

  readonly carregando = this.leitura.carregando;
  readonly erro = this.leitura.erro;

  /** Verdadeiro só depois que o cadastro de unidades respondeu com sucesso. */
  readonly carregada = computed(() => !this.carregando() && this.erro() === null);

  /** O que dizer da unidade que a lista não nomeia: só carregada ela se afirma ausente. */
  textoDaUnidadeSemNome(): string {
    if (this.carregada()) return UNIDADE_FORA_DO_CADASTRO;
    return this.erro() === null ? UNIDADE_EM_CARGA : UNIDADE_SEM_CADASTRO_CARREGADO;
  }

  carregar(): void {
    this.leitura.carregar();
  }

  /** Busca de novo, descartando a resposta de uma busca anterior ainda em voo. */
  recarregar(): void {
    this.leitura.recarregar();
  }
}
