import { inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, Subject, debounceTime, filter, map, switchMap } from 'rxjs';
import {
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  ehPedidoNaoEnviado,
  textoDasCausasOuTitulo,
} from '@uniplus/shared-core/http';
import type { AlteracoesDosArquivos } from '@uniplus/shared-inscricao/formulario';

/** O tempo sem nova mudança antes de consultar: quem digita não dispara uma consulta por tecla. */
export const ESPERA_DA_CONSULTA_MS = 400;

interface Pedido<TCorpo> {
  readonly revisao: number;
  readonly corpo: TCorpo;
}

/** A chamada à API e o que fazer com a avaliação que ela devolve. */
interface FontesDaConsulta<TCorpo, TAvaliacao> {
  readonly avaliar: (corpo: TCorpo) => Observable<ApiResult<TAvaliacao>>;
  /** O que a API já confirmou sobre os arquivos nesta página. */
  readonly alteracoes: () => AlteracoesDosArquivos;
  /** Recebe, com a avaliação, as alterações dos arquivos que ela considera. */
  readonly aplicar: (avaliacao: TAvaliacao, consideradas: AlteracoesDosArquivos) => void;
}

interface Resposta<TAvaliacao> {
  readonly revisao: number;
  readonly resultado: ApiResult<TAvaliacao>;
  readonly consideradas: AlteracoesDosArquivos;
}

/**
 * A consulta da avaliação à API, depois da espera e só com o último pedido. Guarda a revisão das
 * respostas do candidato: a resposta de uma consulta vale só se a revisão não avançou desde o pedido.
 *
 * Criar em contexto de injeção: a consulta termina com quem a criou.
 */
export class ConsultaDaAvaliacao<TCorpo, TAvaliacao> {
  private readonly problemas = inject(ProblemI18nService);
  private revisaoAtual = 0;
  private ultimoCorpo: { readonly corpo: TCorpo } | null = null;
  private readonly pedidos = new Subject<Pedido<TCorpo>>();
  private readonly emCurso = signal(false);
  private readonly mensagemDeErro = signal<string | null>(null);
  private readonly concluidas = signal(0);

  readonly calculando = this.emCurso.asReadonly();
  readonly erro = this.mensagemDeErro.asReadonly();
  /** Quantas consultas já terminaram, com resultado ou com erro. */
  readonly respondidas = this.concluidas.asReadonly();

  constructor(private readonly fontes: FontesDaConsulta<TCorpo, TAvaliacao>) {
    this.pedidos
      .pipe(
        debounceTime(ESPERA_DA_CONSULTA_MS),
        switchMap((pedido) => this.consultar(pedido)),
        filter(({ revisao }) => revisao === this.revisaoAtual),
        takeUntilDestroyed(),
      )
      .subscribe((resposta) => this.adotar(resposta));
  }

  /** As alterações são lidas quando o pedido sai: a mudança feita depois disso, a resposta não considera. */
  private consultar({ revisao, corpo }: Pedido<TCorpo>): Observable<Resposta<TAvaliacao>> {
    const consideradas = this.fontes.alteracoes();
    return this.fontes
      .avaliar(corpo)
      .pipe(map((resultado) => ({ revisao, resultado, consideradas })));
  }

  revisao(): number {
    return this.revisaoAtual;
  }

  avancarRevisao(): void {
    this.revisaoAtual++;
  }

  pedir(corpo: TCorpo): void {
    this.ultimoCorpo = { corpo };
    this.mensagemDeErro.set(null);
    this.emCurso.set(true);
    this.pedidos.next({ revisao: this.revisaoAtual, corpo });
  }

  /** Pede de novo o que já foi pedido, como depois de uma falha. */
  repetir(): void {
    if (this.ultimoCorpo !== null) this.pedir(this.ultimoCorpo.corpo);
  }

  /** A avaliação chegou por outro caminho, como a gravação: não há mais o que esperar da consulta. */
  dispensar(): void {
    this.emCurso.set(false);
    this.mensagemDeErro.set(null);
  }

  /** Parte de uma avaliação nova: a consulta em curso deixa de valer, e não há o que repetir. */
  recomecar(): void {
    this.ultimoCorpo = null;
    this.avancarRevisao();
    this.dispensar();
  }

  private adotar({ resultado, consideradas }: Resposta<TAvaliacao>): void {
    this.emCurso.set(false);
    this.concluidas.update((n) => n + 1);
    if (resultado.ok) {
      this.mensagemDeErro.set(null);
      this.fontes.aplicar(resultado.data, consideradas);
    } else {
      this.mensagemDeErro.set(this.mensagemDaFalha(resultado.problem));
    }
  }

  private mensagemDaFalha(problem: ProblemDetails): string {
    const titulo = this.problemas.resolve(problem).title;
    return ehRecusaDaApi(problem) ? textoDasCausasOuTitulo(problem, titulo) : titulo;
  }
}

/**
 * A recusa da API (4xx), que explica o motivo; a falha do servidor, a de rede e o pedido que não
 * chegou a sair não explicam.
 */
export function ehRecusaDaApi(problem: ProblemDetails): boolean {
  return !ehPedidoNaoEnviado(problem) && problem.status >= 400 && problem.status < 500;
}
