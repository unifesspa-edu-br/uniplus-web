import { Injectable, inject, signal } from '@angular/core';
import {
  dadoComOperadores,
  type DadoCandidatoComOperadores,
  DadosCandidatoApi,
} from '@uniplus/shared-data/configuracao';

import { LeituraDeCatalogo } from './leitura-de-catalogo';

/**
 * O catálogo de dados do candidato, conjunto fechado, semeado e governado por código — o servidor
 * o devolve inteiro. É lido por quem grava as exigências, e não só pelo passo do formulário: um
 * gatilho que cita um dado obriga o certame a coletá-lo, e sintetizar esse campo exige saber o
 * nome e o domínio do dado.
 */
@Injectable()
export class CatalogoDeDados {
  private readonly dadosApi = inject(DadosCandidatoApi);

  readonly dados = signal<readonly DadoCandidatoComOperadores[]>([]);

  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => this.dadosApi.listar(),
    aplicar: (dados) => this.dados.set(dados.map(dadoComOperadores)),
  });

  readonly carregando = this.leitura.carregando;
  readonly erro = this.leitura.erro;

  carregar(): void {
    this.leitura.carregar();
  }

  /** Busca de novo, descartando a resposta de uma busca anterior ainda em voo. */
  recarregar(): void {
    this.leitura.recarregar();
  }
}
