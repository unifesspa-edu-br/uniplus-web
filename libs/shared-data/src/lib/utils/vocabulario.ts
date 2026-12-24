import { DestroyRef, Signal, computed, inject, signal, untracked } from '@angular/core';
import { tap, type Observable } from 'rxjs';
import {
  lookupCompleto,
  ProblemI18nService,
  type ApiResult,
  type LookupCompleto,
} from '@uniplus/shared-core/http';

/** Um item de vocabulário da API: o código do contrato e o nome que a tela mostra. */
export interface ItemDeVocabulario {
  readonly codigo: string;
  readonly rotulo: string;
}

/**
 * Um vocabulário que a API publica, com o estado da leitura. O nome de cada código vem sempre da
 * resposta: a tela não escreve texto de vocabulário.
 */
export interface Vocabulario<T extends ItemDeVocabulario> {
  /** Os itens na ordem da API; vazio até a primeira resposta. */
  readonly itens: Signal<readonly T[]>;
  /** Verdadeiro desde a criação até a primeira resposta, e durante cada nova busca. */
  readonly carregando: Signal<boolean>;
  /** A mensagem da falha, da recusa ou da lista vazia; `null` quando a leitura deu certo. */
  readonly erro: Signal<string | null>;
  /** Verdadeiro quando a busca falhou ou foi recusada; a lista vazia de uma resposta boa não conta. */
  readonly recusada: Signal<boolean>;
  /** O nome do código; o código desconhecido volta como veio. */
  readonly rotulo: Signal<(codigo: string) => string>;
  /** Busca uma vez; depois de uma falha, busca de novo. */
  carregar(): void;
  /** Busca de novo e descarta a resposta antiga que ainda estiver a caminho. */
  recarregar(): void;
}

class VocabularioLido<T extends ItemDeVocabulario> implements Vocabulario<T> {
  private iniciado = false;
  private readonly problemas = inject(ProblemI18nService);
  private readonly mensagemDaRecusa = signal<string | null>(null);
  private readonly leitura: LookupCompleto<T>;
  readonly itens: Signal<readonly T[]>;
  readonly carregando: Signal<boolean>;
  readonly erro: Signal<string | null>;
  readonly recusada: Signal<boolean>;
  readonly rotulo: Signal<(codigo: string) => string>;

  constructor(listar: () => Observable<ApiResult<readonly T[]>>, mensagemDaListaVazia: string) {
    this.leitura = lookupCompleto<T>(() => this.observar(listar()), inject(DestroyRef));
    this.itens = this.leitura.opcoes;
    this.carregando = this.leitura.pendente;
    this.recusada = this.leitura.comErro;
    this.erro = computed(() => this.erroDaLeitura(mensagemDaListaVazia));
    this.rotulo = computed(() => rotuloDosCodigos(this.itens()));
  }

  private erroDaLeitura(mensagemDaListaVazia: string): string | null {
    return (
      this.mensagemDaRecusa() ??
      (this.leitura.comErro()
        ? this.problemas.semResposta().title
        : this.listaVazia()
          ? mensagemDaListaVazia
          : null)
    );
  }

  private observar(
    fonte: Observable<ApiResult<readonly T[]>>,
  ): Observable<ApiResult<readonly T[]>> {
    return fonte.pipe(
      tap({
        next: (resultado) => {
          if (!resultado.ok) this.mensagemDaRecusa.set(this.problemas.mensagemDaFalha(resultado));
        },
        error: (erro: unknown) => this.mensagemDaRecusa.set(this.problemas.mensagemDaFalha(erro)),
      }),
    );
  }

  carregar(): void {
    if (!this.iniciado || untracked(this.erro) !== null) this.recarregar();
  }

  recarregar(): void {
    this.iniciado = true;
    this.mensagemDaRecusa.set(null);
    this.leitura.recarregar();
  }

  private listaVazia(): boolean {
    return !this.carregando() && this.itens().length === 0;
  }
}

function rotuloDosCodigos(itens: readonly ItemDeVocabulario[]): (codigo: string) => string {
  const rotulos = new Map(itens.map(({ codigo, rotulo }) => [codigo, rotulo]));
  return (codigo) => rotulos.get(codigo) ?? codigo;
}

/**
 * Lê um vocabulário da API sobre o `lookupCompleto`. Chamar em contexto de injeção: a busca em
 * andamento termina junto com o dono.
 *
 * @param listar a consulta, sem paginação: o vocabulário vem inteiro.
 * @param mensagemDaListaVazia o que a tela diz quando a leitura volta vazia.
 */
export function criarVocabulario<T extends ItemDeVocabulario>(
  listar: () => Observable<ApiResult<readonly T[]>>,
  mensagemDaListaVazia: string,
): Vocabulario<T> {
  return new VocabularioLido(listar, mensagemDaListaVazia);
}

/**
 * As opções que a tela oferece: os itens do vocabulário, na ordem da API, e depois cada código já
 * declarado que ele não conhece, para a pessoa poder vê-lo e retirá-lo. O declarado desconhecido
 * aparece com o rótulo que a leitura trouxe ou, sendo só o código, com o próprio código. Nenhum
 * código aparece duas vezes.
 */
export function opcoesDoVocabulario(
  itens: readonly ItemDeVocabulario[],
  declarados: readonly (string | ItemDeVocabulario)[],
): readonly ItemDeVocabulario[] {
  const vistos = new Set(itens.map((item) => item.codigo));
  const acrescentados: ItemDeVocabulario[] = [];
  for (const declarado of declarados) {
    const item =
      typeof declarado === 'string' ? { codigo: declarado, rotulo: declarado } : declarado;
    if (vistos.has(item.codigo)) continue;
    vistos.add(item.codigo);
    acrescentados.push(item);
  }
  return [...itens, ...acrescentados];
}
