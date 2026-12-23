import { Injectable, computed, inject } from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { nomeDaBanca } from '../bancas/nome-da-banca';
import { RotulosDoCatalogo } from '../bancas/rotulos-do-catalogo';
import { nomeCompletoDaExigencia, nomeDaExigencia } from '../exigencias/nome-da-exigencia';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import type { NomesDosCadastros } from './mudancas-do-arquivo';
import { nomeDaParteDoArquivo } from './nome-da-parte-do-arquivo';

/** Os cadastros que dão nome ao que o arquivo identifica só pelo código. */
@Injectable()
export class NomesDoArquivo {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly rotulos = inject(RotulosDoCatalogo);
  private readonly bancas = inject(CatalogoDeBancas);
  private readonly documentos = inject(CatalogoDeDocumentos);
  private readonly catalogos = [
    inject(CatalogoDeFases),
    this.bancas,
    this.documentos,
    inject(CatalogoDasOpcoesDoRecurso),
  ];
  readonly carregando = computed(() => this.catalogos.some((catalogo) => catalogo.carregando()));
  readonly erro = computed(
    () => this.catalogos.map((catalogo) => catalogo.erro()).find((erro) => erro !== null) ?? null,
  );
  readonly dosCadastros = computed<NomesDosCadastros>(() => {
    const contexto = this.edicao.contextoDoNomeDasExigencias();
    const tipos = this.documentos.tiposDocumento();
    return {
      exigencia: (item) => nomeCompletoDaExigencia(nomeDaExigencia(item, tipos, contexto)),
      banca: (item) => nomeDaBanca(item, this.bancas.bancas(), this.rotulos.mapa()),
    };
  });

  /** Sem nome conhecido, mostra o caminho recebido da API, para a pessoa achar o ponto no arquivo. */
  nomeDaParte(ponteiro: string, documento: DocumentoDaConfiguracao): string {
    const nome = nomeDaParteDoArquivo(ponteiro, documento, this.dosCadastros().banca);
    return nome ?? `Parte da configuração (${ponteiro})`;
  }

  carregar(): void {
    this.catalogos.forEach((catalogo) => catalogo.carregar());
  }
}
