import type { Signal } from '@angular/core';
import type { ListaPorCursor } from '@uniplus/shared-core/http';
import type { SituacaoDoAcesso } from './acesso-pela-banca';

type ListaDaPagina = Pick<
  ListaPorCursor<unknown>,
  | 'carregando'
  | 'cursores'
  | 'itens'
  | 'limite'
  | 'paginaAnterior'
  | 'proximaPagina'
  | 'recomecou'
  | 'situacao'
  | 'trocarLimite'
>;

/** O que a página comum lê e pede à tela de cada ato. */
export interface EstadoDaPaginaDoParecer {
  readonly acesso: Signal<SituacaoDoAcesso>;
  readonly nomeDaBanca: Signal<string | null>;
  readonly configuracaoMudou: Signal<boolean>;
  readonly resultadoPublicado: Signal<boolean>;
  readonly total: Signal<number | null>;
  readonly lista: ListaDaPagina;
  atualizar(): void;
  reler(): void;
  tentarDeNovo(): void;
}
