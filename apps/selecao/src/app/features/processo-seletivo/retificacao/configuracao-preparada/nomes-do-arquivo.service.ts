import { Injectable, computed, inject } from '@angular/core';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';

/** A leitura dos cadastros que dão nome ao que o arquivo identifica só pelo código. */
@Injectable()
export class NomesDoArquivo {
  private readonly catalogos = [
    inject(CatalogoDeFases),
    inject(CatalogoDeBancas),
    inject(CatalogoDeDocumentos),
    inject(CatalogoDasOpcoesDoRecurso),
  ];
  readonly carregando = computed(() => this.catalogos.some((catalogo) => catalogo.carregando()));
  readonly erro = computed(
    () => this.catalogos.map((catalogo) => catalogo.erro()).find((erro) => erro !== null) ?? null,
  );

  carregar(): void {
    this.catalogos.forEach((catalogo) => catalogo.carregar());
  }
}
