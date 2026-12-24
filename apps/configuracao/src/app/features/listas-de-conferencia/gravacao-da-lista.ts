import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  paginaDoErro,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ListasDeConferenciaApi,
  type CriarListaDeConferenciaCommand,
} from '@uniplus/shared-data/configuracao';
import {
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import { FormularioDaLista } from './lista-de-conferencia-form';

/** O código já existe: código de lista não se reutiliza. */
const CODIGO_JA_EXISTE = 'uniplus.configuracao.lista_de_conferencia.codigo_ja_existe';
const ALVO_DA_CRIACAO = 'nova';

/** O envio de uma lista nova ou da edição de uma lista, e o que a API recusa nele. */
@Injectable()
export class GravacaoDaLista {
  private readonly api = inject(ListasDeConferenciaApi);
  private readonly formulario = inject(FormularioDaLista);
  private readonly router = inject(Router);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly envio = new EnvioPendente<CriarListaDeConferenciaCommand>();
  private readonly enviando = signal(false);
  readonly salvando = this.enviando.asReadonly();
  readonly erroGeral = signal<string | null>(null);

  constructor() {
    this.envio.abrir(ALVO_DA_CRIACAO);
  }

  /** Cria a lista; com o envio anterior sem desfecho, reenvia os mesmos dados. */
  criar(): void {
    const comando = this.envio.valoresDoReenvio() ?? this.formulario.comandoDeCriacao();
    this.iniciar();
    this.api
      .criar(comando, this.envio.contexto(comando))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluirCriacao(resultado, comando.codigo ?? ''));
  }

  atualizar(id: string, aoGravar: () => void): void {
    const edicao = this.formulario.edicao();
    this.iniciar();
    this.api
      .atualizar(id, edicao)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (resultado.ok) this.avisarGravacao(aoGravar);
        else this.recusar(resultado.problem);
        this.enviando.set(false);
      });
  }

  private iniciar(): void {
    this.enviando.set(true);
    this.erroGeral.set(null);
  }

  private concluirCriacao(resultado: ApiResult<string>, codigo: string): void {
    this.envio.concluir(resultado);
    travarEnquantoAguardaReenvio(this.formulario.form, this.envio);
    if (resultado.ok) {
      this.notifications.success('Lista criada', codigo);
      void this.router.navigate(['/listas-de-conferencia', resultado.data]);
    } else {
      this.recusar(resultado.problem);
    }
    this.enviando.set(false);
  }

  private avisarGravacao(aoGravar: () => void): void {
    this.notifications.success('Lista atualizada', this.formulario.form.controls.codigo.value);
    aoGravar();
  }

  private recusar(problem: ProblemDetails): void {
    this.erroGeral.set(comAvisoDoEnvioPendente(this.textoDaRecusa(problem), this.envio));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /** Marca os campos que a recusa aponta e devolve o que sobra para o aviso geral. */
  private textoDaRecusa(problem: ProblemDetails): string | null {
    if (temCausasDeRecusa(problem)) {
      const controls = this.formulario.controlesComRecusa();
      return aplicarRecusasDoProblema(problem, { controls }, (campo) =>
        this.formulario.campoDaRecusa(campo),
      );
    }
    const titulo = this.problemI18n.resolve(problem).title;
    if (problem.code !== CODIGO_JA_EXISTE) return titulo;
    const { codigo } = this.formulario.form.controls;
    marcarRecusaDoServidor(codigo, problem.code, titulo, paginaDoErro(problem, problem.code));
    return null;
  }
}
