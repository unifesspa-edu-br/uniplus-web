import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, defer, map, type Observable, of, switchMap, tap } from 'rxjs';
import { type ApiResult, ProblemI18nService } from '@uniplus/shared-core/http';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DocumentoComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SkeletonComponent,
} from '@uniplus/shared-ui/components';

import type { RecusaDoComprovante, RecusasDoComprovante } from './recusas-do-comprovante';

type Inscricao = ComprovanteDaInscricaoDto['inscricao'];

/** O que a leitura precisa saber de um comprovante, seja da inscrição ou de um formulário da convocação. */
export interface ComprovanteDeUmEnvio {
  readonly inscricao: Pick<Inscricao, 'total' | 'vale' | 'cancelamento'>;
}

/** De onde o app lê o comprovante do envio de um número, a contar de 1. */
export type FonteDoComprovante<C extends ComprovanteDeUmEnvio = ComprovanteDaInscricaoDto> = (
  numero: number,
) => Observable<ApiResult<C>>;

type Leitura<C> =
  | { readonly tipo: 'pronto'; readonly comprovante: C }
  | { readonly tipo: 'recusa'; readonly recusa: RecusaDoComprovante }
  | { readonly tipo: 'falha'; readonly mensagem: string };

type Estado = 'carregando' | 'erro' | 'recusado' | 'pronto';

/**
 * Lê o comprovante de um envio pela fonte do app e explica a recusa com os textos dele. É o dono do
 * `ui-documento`, da ação de imprimir, do aviso de validade, do alerta de envio substituído e do foco no
 * título. O corpo é de quem hospeda, projetado enquanto `lido()` tem o comprovante; `[inscAcaoDoDocumento]`
 * fica nas ações do documento.
 */
@Component({
  selector: 'insc-leitura-do-comprovante',
  standalone: true,
  imports: [
    AlertComponent,
    DocumentoComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    RouterLink,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leitura-do-comprovante.component.html',
})
export class LeituraDoComprovanteComponent<C extends ComprovanteDeUmEnvio> {
  private readonly problemas = inject(ProblemI18nService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tentativa = signal(0);
  private readonly documento = viewChild.required(DocumentoComponent);

  readonly fonte = input.required<FonteDoComprovante<C>>();
  /** A ordem do envio, como veio do endereço. */
  readonly numero = input.required<string>();
  readonly registro = input.required<string | null>();
  readonly recusas = input.required<RecusasDoComprovante>();
  readonly rotaDoEnvio = input.required<(numero: number) => readonly unknown[]>();
  readonly titulo = input.required<string>();
  readonly descricao = input.required<string>();
  /** O que dizer, num envio substituído, sobre qual deles vale. */
  readonly textoDoQueVale = input.required<string>();
  readonly resultadoDaLeitura = output<C | null>();

  protected readonly estado = signal<Estado>('carregando');
  protected readonly erro = signal<string | null>(null);
  protected readonly recusa = signal<RecusaDoComprovante | null>(null);
  protected readonly comprovante = signal<C | null>(null);
  /** O comprovante à mostra; nulo enquanto carrega e quando a leitura não deu certo. */
  readonly lido = computed(() => (this.estado() === 'pronto' ? this.comprovante() : null));
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.estado() === 'erro' ? this.erro() : null)),
    pendente: computed(() => this.estado() === 'carregando'),
    registro: this.registro,
    recarregar: () => this.carregar(),
    destino: () => this.host.nativeElement.querySelector('h1'),
    recusada: computed(() => this.estado() === 'recusado'),
  });

  /** O aviso do documento só vale com o comprovante à mostra: numa recusa, o anterior já não é o da tela. */
  protected readonly aviso = computed(() => this.lido()?.inscricao.cancelamento?.aviso ?? null);

  constructor() {
    // A rota reaproveita a página quando só o número muda: a leitura segue as entradas.
    toObservable(
      computed(() => ({ fonte: this.fonte(), numero: this.numero(), tentativa: this.tentativa() })),
    )
      .pipe(
        tap(() => {
          this.estado.set('carregando');
          this.resultadoDaLeitura.emit(null);
        }),
        switchMap(({ fonte, numero }) => this.ler(fonte, numero)),
        takeUntilDestroyed(),
      )
      .subscribe((leitura) => this.mostrar(leitura));
  }

  protected imprimir(): void {
    this.documento().imprimir();
  }

  protected carregar(): void {
    this.tentativa.update((n) => n + 1);
  }

  private ler(fonte: FonteDoComprovante<C>, numeroPedido: string): Observable<Leitura<C>> {
    // O endereço que não traz um inteiro positivo não leva a comprovante algum: nem se pergunta à API.
    const numero = Number(numeroPedido);
    return Number.isInteger(numero) && numero >= 1
      ? defer(() => fonte(numero)).pipe(
          map((resultado) => this.leituraDe(resultado)),
          catchError(() => of(this.falhaDeLeitura())),
        )
      : of<Leitura<C>>({ tipo: 'recusa', recusa: this.recusas().naoEncontrado });
  }

  private leituraDe(resultado: ApiResult<C>): Leitura<C> {
    if (resultado.ok) {
      return resultado.data
        ? { tipo: 'pronto', comprovante: resultado.data }
        : this.falhaDeLeitura();
    }
    const recusa = this.recusas().explicar(resultado.problem);
    return recusa
      ? { tipo: 'recusa', recusa }
      : { tipo: 'falha', mensagem: this.problemas.resolve(resultado.problem).title };
  }

  private falhaDeLeitura(): Leitura<C> {
    return { tipo: 'falha', mensagem: this.problemas.semResposta().title };
  }

  private mostrar(leitura: Leitura<C>): void {
    if (leitura.tipo === 'pronto') this.mostrarPronto(leitura.comprovante);
    else if (leitura.tipo === 'recusa') this.mostrarRecusa(leitura.recusa);
    else this.mostrarFalha(leitura.mensagem);
  }

  private mostrarPronto(comprovante: C): void {
    this.comprovante.set(comprovante);
    this.estado.set('pronto');
    this.resultadoDaLeitura.emit(comprovante);
    // Numa nova tentativa pedida pela pessoa, quem leva o foco ao título (ou anuncia a conclusão,
    // se ela o tirou do botão) é o acompanhamento da leitura; focar aqui também somaria os dois.
    if (this.leitura.fase() !== 'tentando') {
      afterNextRender(() => this.documento().focar(), { injector: this.injector });
    }
  }

  private mostrarRecusa(recusa: RecusaDoComprovante): void {
    this.recusa.set(recusa);
    this.estado.set('recusado');
  }

  private mostrarFalha(mensagem: string): void {
    this.erro.set(mensagem);
    this.estado.set('erro');
  }
}
