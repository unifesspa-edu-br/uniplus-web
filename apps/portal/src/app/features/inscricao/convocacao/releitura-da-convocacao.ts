import {
  ErrorHandler,
  Injectable,
  type Signal,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, Subject, catchError, map, of, switchMap } from 'rxjs';
import { type ApiResult, ProblemI18nService } from '@uniplus/shared-core/http';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';

import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDoRascunho } from './gravacao-do-rascunho';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import type { RascunhoNaTela } from './rascunho-na-tela';

interface AndamentoDaReleitura {
  /** Quantos envios e remoções a tela já levou em conta. */
  readonly consideradas: number;
  readonly relendo: boolean;
  readonly falha: string | null;
}

const PARADA: AndamentoDaReleitura = { consideradas: 0, relendo: false, falha: null };

/**
 * Lê o formulário de novo depois de cada envio ou remoção de documento, com ou sem sucesso: a API muda a
 * versão do formulário sem informá-la nessas respostas, e salvar com a antiga seria recusado. Também é
 * onde aparecem o prazo que se encerrou e o que outra janela mudou. Provida pela página.
 */
@Injectable()
export class ReleituraDaConvocacao {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly pedidos = new Subject<void>();
  private rascunho: Signal<RascunhoNaTela | null> = signal(null);
  private readonly andamento = linkedSignal({ source: this.envio, computation: () => PARADA });

  readonly relendo = computed(() => this.andamento().relendo);
  readonly falha = computed(() => this.andamento().falha);
  /** Salvar agora sairia com a versão antiga: há documento em andamento ou falta ler o formulário de novo. */
  readonly bloqueada = computed(() => {
    const envio = this.envio();
    if (envio === null) return false;
    return envio.ocupado() || envio.encerradas() !== this.andamento().consideradas;
  });

  constructor() {
    this.pedidos
      .pipe(
        switchMap(() => this.lerDeNovo()),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** Passa a reler quando termina o último envio ou remoção em andamento. Chamar ao construir a página. */
  acompanhar(rascunho: Signal<RascunhoNaTela | null>): void {
    this.rascunho = rascunho;
    effect(() => {
      const envio = this.envio();
      if (envio === null || envio.ocupado()) return;
      const encerradas = envio.encerradas();
      untracked(() => {
        if (encerradas !== this.andamento().consideradas) this.reler();
      });
    });
  }

  reler(): void {
    this.mudar({ relendo: true });
    this.pedidos.next();
  }

  private lerDeNovo(): Observable<void> {
    const envio = this.envio();
    const encerradas = envio?.encerradas() ?? 0;
    return this.leitura.reler().pipe(
      map((relido) => {
        if (envio === this.envio() && this.aindaVale(encerradas)) this.concluir(relido, encerradas);
      }),
      catchError(() => of(this.respostaIlegivel())),
    );
  }

  /** Outro envio em andamento muda a versão outra vez: a releitura do fim dele é a que vale. */
  private aindaVale(encerradas: number): boolean {
    const envio = this.envio();
    return envio !== null && !envio.ocupado() && envio.encerradas() === encerradas;
  }

  private concluir(relido: ApiResult<FormularioDaConvocacaoDto>, encerradas: number): void {
    if (relido.ok) {
      this.adotar(relido.data);
      this.mudar({ consideradas: encerradas, relendo: false, falha: null });
    } else if (!this.leitura.adotarInexistencia(relido.problem)) {
      this.mudar({ relendo: false, falha: this.problemas.resolve(relido.problem).title });
    }
  }

  private adotar(relido: FormularioDaConvocacaoDto): void {
    const rascunho = this.rascunho();
    if (rascunho === null) return;
    const avisos = this.leitura.adotarRelido(relido, rascunho.edicao);
    if (avisos !== null) this.gravacao.avisarMudanca(avisos);
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(): void {
    this.erros.handleError(new Error('Não foi possível ler de novo o formulário da convocação.'));
    this.mudar({ relendo: false, falha: this.problemas.semResposta().title });
  }

  private mudar(mudanca: Partial<AndamentoDaReleitura>): void {
    this.andamento.update((atual) => ({ ...atual, ...mudanca }));
  }
}
