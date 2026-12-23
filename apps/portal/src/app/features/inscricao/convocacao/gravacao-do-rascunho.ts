import { DestroyRef, ErrorHandler, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, type Subscription, catchError, finalize, map, of, switchMap } from 'rxjs';
import { type ApiResult, type ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { ConvocacoesApi, type FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

import type { ContextoDaReaplicacao } from '../formulario/reaplicacao-do-formulario';
import { CONFLITOS } from '../formulario/recusas-da-inscricao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { type RascunhoNaTela, corpoDoRascunho } from './rascunho-na-tela';
import {
  type RecusaDoRascunho,
  recusaDoRascunho,
  situacaoDesatualizada,
} from './recusa-do-rascunho';

type Resposta = ApiResult<FormularioDaConvocacaoDto>;

/** O formulário mudou no servidor, visto ao salvar ou depois de enviar ou remover um documento. */
export interface MudancaNoServidor {
  readonly avisos: ContextoDaReaplicacao;
  readonly aoSalvar: boolean;
}

/**
 * Salva o rascunho do formulário da convocação. Quando o servidor tem uma versão mais nova, relê e põe
 * por cima o que a pessoa não salvou, sem gravar de novo: só ela, depois de conferir, salva outra vez.
 * Provida pela página.
 */
@Injectable()
export class GravacaoDoRascunho {
  private readonly api = inject(ConvocacoesApi);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  private emCurso: Subscription | null = null;

  readonly salvando = signal(false);
  readonly salvo = signal(false);
  readonly recusa = signal<RecusaDoRascunho | null>(null);
  /** O que a pessoa precisa conferir depois de o formulário ter mudado no servidor. */
  readonly conflito = signal<MudancaNoServidor | null>(null);
  readonly anuncio = new AnunciadorAoLeitorDeTela();

  salvar(rascunho: RascunhoNaTela, depoisDeSalvar?: () => void): void {
    const carga = this.leitura.carregada();
    if (!carga?.aceitaRascunho || this.salvando()) return;
    this.recomecar();
    this.salvando.set(true);
    this.emCurso = this.api
      .salvarRascunho(carga.identificacao, corpoDoRascunho(carga.gravado, rascunho), carga.eTag)
      .pipe((resposta) => this.concluir(resposta, rascunho), takeUntilDestroyed(this.destroyRef))
      .subscribe((salvou) => {
        if (salvou) depoisDeSalvar?.();
      });
  }

  /** O formulário recomeçou sem que a pessoa pedisse para salvar: ela precisa conferir o que mudou. */
  avisarMudanca(avisos: ContextoDaReaplicacao): void {
    this.recomecar();
    this.conflito.set({ avisos, aoSalvar: false });
  }

  /** Abandona o salvamento em curso e tira da tela o resultado do anterior. */
  recomecar(): void {
    this.emCurso?.unsubscribe();
    this.salvo.set(false);
    this.recusa.set(null);
    this.conflito.set(null);
    this.anuncio.dizer('');
  }

  private concluir(resposta: Observable<Resposta>, rascunho: RascunhoNaTela): Observable<boolean> {
    return resposta.pipe(
      switchMap((resultado) => this.tratar(resultado, rascunho)),
      catchError(() => of(this.respostaIlegivel(rascunho))),
      finalize(() => this.salvando.set(false)),
    );
  }

  /** Emite se o rascunho foi salvo. */
  private tratar(resultado: Resposta, rascunho: RascunhoNaTela): Observable<boolean> {
    if (resultado.ok) return of(this.adotar(resultado.data));
    if (CONFLITOS.has(resultado.problem.code)) return this.relerComOQueNaoFoiSalvo(rascunho);
    this.recusar(resultado.problem, rascunho);
    return situacaoDesatualizada(resultado.problem) ? this.relerASituacao() : of(false);
  }

  private adotar(aberto: FormularioDaConvocacaoDto): boolean {
    this.leitura.adotarSalvo(aberto);
    this.salvo.set(true);
    this.anuncio.dizer('Rascunho salvo.');
    return true;
  }

  private relerComOQueNaoFoiSalvo(rascunho: RascunhoNaTela): Observable<boolean> {
    return this.leitura.reler().pipe(
      map((relido) => {
        if (relido.ok) this.recomecarCom(relido.data, rascunho);
        else this.recusar(relido.problem, rascunho);
        return false;
      }),
    );
  }

  private recomecarCom(relido: FormularioDaConvocacaoDto, { edicao }: RascunhoNaTela): void {
    const avisos = this.leitura.recomecarCom(relido, edicao);
    this.conflito.set({ avisos, aoSalvar: true });
  }

  private relerASituacao(): Observable<boolean> {
    return this.leitura.reler().pipe(
      map((relido) => {
        if (relido.ok) this.leitura.adotarSituacao(relido.data);
        return false;
      }),
    );
  }

  private recusar(problema: ProblemDetails, { simulacao }: RascunhoNaTela): void {
    const { title } = this.problemas.resolve(problema);
    this.recusa.set(recusaDoRascunho(problema, title, simulacao));
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel({ simulacao }: RascunhoNaTela): boolean {
    this.erros.handleError(new Error('Não foi possível ler a resposta do rascunho da convocação.'));
    const geral = { titulo: this.problemas.semResposta().title, causas: [] };
    this.recusa.set({ geral, dasRespostas: [], enviada: simulacao });
    return false;
  }
}
