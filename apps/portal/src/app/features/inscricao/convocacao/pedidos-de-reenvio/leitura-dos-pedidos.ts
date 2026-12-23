import { DOCUMENT } from '@angular/common';
import { DestroyRef, ErrorHandler, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  type Observable,
  Subject,
  catchError,
  concat,
  defer,
  map,
  merge,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import {
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  ehFalhaDoCliente,
} from '@uniplus/shared-core/http';
import {
  ConvocacoesApi,
  type IdentificacaoDaConvocacao,
  type PedidoDeReenvioDto,
} from '@uniplus/shared-data/selecao';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

import {
  type FormularioComPedidos,
  avisoDoQueMudou,
  pedidosPorFormulario,
} from './pedidos-por-formulario';

export type EstadoDosPedidos =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'pronto'; readonly formularios: readonly FormularioComPedidos[] }
  /** A inscrição ou a convocação não existe para esta pessoa: repetir a leitura não muda a resposta. */
  | { readonly tipo: 'inexistente'; readonly mensagem: string }
  | { readonly tipo: 'falha'; readonly mensagem: string };

/**
 * Os pedidos de reenvio de uma convocação, como o servidor os tem. Reler conserva o que está na tela e
 * acontece também quando a pessoa volta à aba; se outra leitura estiver em curso, fica para depois
 * dela. O texto dos pedidos fica só na memória da página. Provida pela página.
 */
@Injectable()
export class LeituraDosPedidos {
  private readonly api = inject(ConvocacoesApi);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly aberturas = new Subject<IdentificacaoDaConvocacao>();
  private readonly releituras = new Subject<void>();
  private readonly atual = signal<EstadoDosPedidos>({ tipo: 'carregando' });
  private readonly emReleitura = signal(false);
  private readonly falhaAoReler = signal<string | null>(null);
  private voltaPorAtender = false;

  readonly estado = this.atual.asReadonly();
  readonly relendo = this.emReleitura.asReadonly();
  /** Da última releitura, que deixou a tela como estava. */
  readonly falhaDaReleitura = this.falhaAoReler.asReadonly();
  readonly anuncio = new AnunciadorAoLeitorDeTela();

  constructor() {
    this.aberturas
      .pipe(
        switchMap((convocacao) => concat(this.abertura(convocacao), this.releiturasDe(convocacao))),
        takeUntilDestroyed(),
      )
      .subscribe();
    this.relerAoVoltarAAba();
  }

  abrir(convocacao: IdentificacaoDaConvocacao): void {
    this.voltaPorAtender = false;
    this.emReleitura.set(false);
    this.falhaAoReler.set(null);
    this.anuncio.dizer('');
    this.aberturas.next(convocacao);
  }

  /** Não faz nada, e devolve `false`, sem os pedidos na tela ou com uma releitura já em curso. */
  reler(): boolean {
    if (this.atual().tipo !== 'pronto' || this.emReleitura()) return false;
    this.emReleitura.set(true);
    this.falhaAoReler.set(null);
    this.releituras.next();
    return true;
  }

  private abertura(convocacao: IdentificacaoDaConvocacao): Observable<EstadoDosPedidos> {
    return this.ler(convocacao).pipe(
      startWith<EstadoDosPedidos>({ tipo: 'carregando' }),
      tap((estado) => this.atual.set(estado)),
    );
  }

  private releiturasDe(convocacao: IdentificacaoDaConvocacao): Observable<EstadoDosPedidos> {
    const pedidas = this.releituras.pipe(
      switchMap(() => this.ler(convocacao)),
      tap((lido) => this.adotar(lido)),
    );
    // Depois das pedidas na lista: o que se guardou na abertura só é pedido com elas já ouvidas.
    const aGuardadaNaAbertura = defer(() => {
      this.atenderAVolta();
      return EMPTY;
    });
    return merge(pedidas, aGuardadaNaAbertura);
  }

  private adotar(lido: EstadoDosPedidos): void {
    this.emReleitura.set(false);
    if (lido.tipo === 'falha') {
      this.falhaAoReler.set(lido.mensagem);
    } else {
      if (lido.tipo === 'pronto') this.anunciarMudancas(lido.formularios);
      this.atual.set(lido);
    }
    this.atenderAVolta();
  }

  private anunciarMudancas(depois: readonly FormularioComPedidos[]): void {
    const estado = this.atual();
    if (estado.tipo !== 'pronto') return;
    const aviso = avisoDoQueMudou(estado.formularios, depois);
    if (aviso) this.anuncio.dizer(aviso);
  }

  private ler(convocacao: IdentificacaoDaConvocacao): Observable<EstadoDosPedidos> {
    return this.api.listarPedidosDeReenvio(convocacao).pipe(
      map((resultado) => this.estadoDe(convocacao, resultado)),
      catchError(() => of(this.respostaIlegivel())),
    );
  }

  private estadoDe(
    convocacao: IdentificacaoDaConvocacao,
    resultado: ApiResult<readonly PedidoDeReenvioDto[]>,
  ): EstadoDosPedidos {
    if (!resultado.ok) return this.recusa(resultado.problem);
    return { tipo: 'pronto', formularios: pedidosPorFormulario(convocacao, resultado.data) };
  }

  private recusa(problema: ProblemDetails): EstadoDosPedidos {
    const inexistente =
      problema.status === STATUS_HTTP.NAO_ENCONTRADO && !ehFalhaDoCliente(problema);
    const mensagem = this.problemas.resolve(problema).title;
    return { tipo: inexistente ? 'inexistente' : 'falha', mensagem };
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(): EstadoDosPedidos {
    this.erros.handleError(new Error('Não foi possível montar os pedidos de reenvio.'));
    return { tipo: 'falha', mensagem: this.problemas.semResposta().title };
  }

  private relerAoVoltarAAba(): void {
    const documento = inject(DOCUMENT);
    const aoMudarAVisibilidade = (): void => {
      if (documento.visibilityState === 'visible') this.relerNaVolta();
    };
    documento.addEventListener('visibilitychange', aoMudarAVisibilidade);
    inject(DestroyRef).onDestroy(() =>
      documento.removeEventListener('visibilitychange', aoMudarAVisibilidade),
    );
  }

  /** A resposta de uma leitura em curso pode ser anterior à volta: a releitura fica para depois dela. */
  private relerNaVolta(): void {
    if (this.reler()) return;
    this.voltaPorAtender = this.emReleitura() || this.atual().tipo === 'carregando';
  }

  private atenderAVolta(): void {
    if (!this.voltaPorAtender) return;
    this.voltaPorAtender = false;
    this.reler();
  }
}
