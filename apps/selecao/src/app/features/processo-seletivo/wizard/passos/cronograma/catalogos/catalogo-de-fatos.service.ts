import { Injectable, inject, signal } from '@angular/core';
import {
  fatoComOperadores,
  type FatoCandidatoComOperadores,
  FatosCandidatoApi,
} from '@uniplus/shared-data/configuracao';

import { FATO_DOCUMENTO_IDENTIFICACAO } from '@uniplus/shared-inscricao/formulario';

import { LeituraDeCatalogo } from './leitura-de-catalogo';

/**
 * O catálogo de fatos do candidato, conjunto fechado, semeado e governado por código — o servidor
 * o devolve inteiro. É lido por quem grava as exigências, e não só pelo passo do formulário: um
 * gatilho que cita um fato obriga o certame a coletá-lo, e sintetizar esse campo exige saber o
 * nome e o domínio do fato.
 */
@Injectable()
export class CatalogoDeFatos {
  private readonly fatosApi = inject(FatosCandidatoApi);

  readonly fatos = signal<readonly FatoCandidatoComOperadores[]>([]);

  private readonly leitura = new LeituraDeCatalogo({
    buscar: () => this.fatosApi.listar(),
    aplicar: (dados) => this.fatos.set(dados.map(fatoComOperadores)),
  });

  readonly carregando = this.leitura.carregando;
  readonly erro = this.leitura.erro;

  valoresDoDocumento(): readonly string[] | null {
    if (this.carregando() || this.erro() !== null) return null;
    return (
      this.fatos().find((fato) => fato.codigo === FATO_DOCUMENTO_IDENTIFICACAO)?.valoresDominio ??
      null
    );
  }

  carregar(): void {
    this.leitura.carregar();
  }

  /** Busca de novo, descartando a resposta de uma busca anterior ainda em voo. */
  recarregar(): void {
    this.leitura.recarregar();
  }
}
