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

import { ConsultaRepetivel } from '../formulario/consulta-repetivel';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import type { RascunhoNaTela } from './rascunho-na-tela';

/** O que já mudou a versão do formulário no servidor desde que a página o abriu. */
interface MudancasDeVersao {
  /** Os envios e as remoções de documento que terminaram. */
  readonly documentos: number;
  readonly envios: number;
}

interface AndamentoDaReleitura {
  /** As mudanças que a tela já levou em conta. */
  readonly consideradas: MudancasDeVersao;
  readonly relendo: boolean;
  readonly falha: string | null;
}

function mesmasMudancas(a: MudancasDeVersao, b: MudancasDeVersao): boolean {
  return a.documentos === b.documentos && a.envios === b.envios;
}

/**
 * Lê o formulário de novo depois de cada envio dele e de cada envio ou remoção de documento, com ou sem
 * sucesso: a versão muda no servidor, e gravar com a antiga seria recusado. Também é
 * onde aparecem o prazo que se encerrou e o que outra janela mudou. Provida pela página.
 */
@Injectable()
export class ReleituraDaConvocacao {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly gravacao = inject(GravacaoDaConvocacao);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly pedidos = new Subject<void>();
  private readonly consulta = new ConsultaRepetivel();
  private rascunho: Signal<RascunhoNaTela | null> = signal(null);
  private readonly mudancas = computed<MudancasDeVersao>(
    () => ({
      documentos: this.envio()?.encerradas() ?? 0,
      envios: this.gravacao.enviosAceitos(),
    }),
    { equal: mesmasMudancas },
  );
  private readonly andamento = linkedSignal({
    source: this.envio,
    computation: (): AndamentoDaReleitura => {
      const envios = untracked(this.gravacao.enviosAceitos);
      return { consideradas: { documentos: 0, envios }, relendo: false, falha: null };
    },
  });

  readonly relendo = computed(() => this.andamento().relendo);
  /**
   * A tela espera a leitura, e a pessoa pode pedi-la de novo. A que ficou de outra convocação não conta:
   * `relendo` volta ao começo quando o formulário aberto muda.
   */
  readonly conferindo = computed(() => this.relendo() && this.consulta.conferindo());
  readonly falha = computed(() => this.andamento().falha);
  /** Gravar agora sairia com a versão antiga: há documento em andamento ou falta ler o formulário de novo. */
  readonly bloqueada = computed(() => {
    const envio = this.envio();
    if (envio === null) return false;
    return envio.ocupado() || !mesmasMudancas(this.mudancas(), this.andamento().consideradas);
  });
  /** O formulário foi enviado e ainda não foi relido: nem documento pode ser enviado antes disso. */
  readonly faltaRelerOEnvio = computed(
    () => this.mudancas().envios !== this.andamento().consideradas.envios,
  );

  constructor() {
    this.pedidos
      .pipe(
        switchMap(() => this.lerDeNovo()),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** Passa a reler quando o formulário é enviado e quando termina o último documento em andamento. Chamar ao construir a página. */
  acompanhar(rascunho: Signal<RascunhoNaTela | null>): void {
    this.rascunho = rascunho;
    effect(() => {
      const envio = this.envio();
      if (envio === null || envio.ocupado()) return;
      const mudancas = this.mudancas();
      untracked(() => {
        if (!mesmasMudancas(mudancas, this.andamento().consideradas)) this.reler();
      });
    });
  }

  reler(): void {
    this.mudar({ relendo: true });
    this.pedidos.next();
  }

  /** Pede de novo só a leitura; a que não respondeu é cancelada. */
  conferirDeNovo(): void {
    this.consulta.conferirDeNovo();
  }

  private lerDeNovo(): Observable<void> {
    const envio = this.envio();
    const mudancas = this.mudancas();
    return this.consulta
      .acompanhar(() => this.leitura.reler())
      .pipe(
        map((relido) => {
          if (envio === this.envio() && this.aindaVale(mudancas)) this.concluir(relido, mudancas);
        }),
        catchError(() => of(this.respostaIlegivel())),
      );
  }

  /** Outro documento em andamento muda a versão outra vez: a releitura do fim dele é a que vale. */
  private aindaVale(mudancas: MudancasDeVersao): boolean {
    const envio = this.envio();
    return envio !== null && !envio.ocupado() && mesmasMudancas(this.mudancas(), mudancas);
  }

  private concluir(
    relido: ApiResult<FormularioDaConvocacaoDto>,
    consideradas: MudancasDeVersao,
  ): void {
    if (relido.ok) {
      this.adotar(relido.data);
      this.mudar({ consideradas, relendo: false, falha: null });
    } else if (!this.leitura.adotarInexistencia(relido.problem)) {
      this.mudar({ relendo: false, falha: this.problemas.resolve(relido.problem).title });
    }
  }

  private adotar(relido: FormularioDaConvocacaoDto): void {
    const rascunho = this.rascunho();
    if (rascunho === null) return;
    this.esquecerArquivosJaEnviados(relido);
    // A versão que o próprio envio deixou é o que a pessoa enviou: não há mudança de outra janela a conferir.
    if (relido.eTag === this.gravacao.enviado()?.eTag) return this.leitura.adotarSalvo(relido);
    const avisos = this.leitura.adotarRelido(relido, rascunho.edicao);
    if (avisos !== null) this.gravacao.avisarMudanca(avisos);
  }

  /** Os arquivos guardados na tela eram da mudança que acabou, por um novo envio ou por ser desfeita. */
  private esquecerArquivosJaEnviados({ resumo }: FormularioDaConvocacaoDto): void {
    const haviaMudanca = this.leitura.carregada()?.alteracaoNaoEnviada ?? false;
    if (haviaMudanca && !resumo.alteracaoNaoEnviada) this.envio()?.esquecerOQueFoiEnviado();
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
