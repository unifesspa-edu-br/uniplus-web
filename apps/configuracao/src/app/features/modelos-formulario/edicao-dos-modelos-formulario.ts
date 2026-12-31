import { LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO } from './modelo-formulario-form';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  ehFalhaDoCliente,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';
import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModeloFormularioView, ModelosFormularioApi } from '@uniplus/shared-data/configuracao';
import { ligarCodigoDeCadastro } from '../../shared/codigo-de-cadastro';
import { campoDaRecusa, comandoDeCriacao, criarFormularioDeModelo } from './modelo-formulario-form';
import { ModelosFormularioStore } from './modelos-formulario.store';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';

/** O código do modelo já existe — código de modelo nunca se reutiliza. */
const CODIGO_JA_EXISTE = 'uniplus.configuracao.modelo_formulario.codigo_ja_existe';
const REVISE_OS_CAMPOS = 'Revise os campos indicados.';

@Injectable()
export class EdicaoDosModelosFormulario {
  private readonly api = inject(ModelosFormularioApi);
  private readonly router = inject(Router);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly store = inject(ModelosFormularioStore);
  readonly drawerAberto = signal(false);
  private readonly escrita = signal<'salvando' | 'situacao' | null>(null);
  private readonly aguardandoRecarga = signal(false);
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.aguardandoRecarga());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly erroDaCriacao = signal<string | null>(null);
  private readonly recusaDaCriacao = signal('');
  /** Dentro do drawer: o andamento e a recusa de campo, que só fazem sentido com ele aberto. */
  readonly anuncioDaCriacao = computed(() =>
    this.salvando() ? 'Criando o modelo.' : this.recusaDaCriacao(),
  );
  readonly emAndamento = signal<string | null>(null);
  readonly anuncioDaSituacao = signal('');
  private readonly envio = new EnvioPendente<
    ReturnType<EdicaoDosModelosFormulario['form']['getRawValue']>
  >();
  /** Uma instância por modelo; o desfecho de desativar encerra a pendência de ativar, salvo recusa definitiva. */
  private readonly ativacoes = new Map<string, EnvioPendente<string>>();
  readonly form = criarFormularioDeModelo();
  readonly ligacaoDoCodigo = ligarCodigoDeCadastro(
    this.form.controls,
    () => true,
    LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO,
  );

  constructor() {
    this.acompanharRecarga();
  }

  abrirCriacao(): void {
    if (this.gravando()) return;
    this.ligacaoDoCodigo.reiniciar();
    const emBranco = criarFormularioDeModelo().getRawValue();
    const pendente = abrirNoFormulario(this.form, this.envio, 'novo', emBranco);
    this.erroDaCriacao.set(pendente ? AVISO_DO_ENVIO_PENDENTE : null);
    this.recusaDaCriacao.set('');
    this.drawerAberto.set(true);
  }

  fechar(visivel: boolean): void {
    if (!this.salvando()) this.drawerAberto.set(visivel);
  }

  criar(): void {
    if (this.gravando()) return;
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviarCriacao();
  }

  private enviarCriacao(): void {
    this.escrita.set('salvando');
    this.erroDaCriacao.set(null);
    this.recusaDaCriacao.set('');
    const codigo = this.form.controls.codigo.value;
    this.api
      .criar(comandoDeCriacao(this.form), this.envio.contexto(this.form.getRawValue()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluirCriacao(resultado, codigo));
  }

  private concluirCriacao(resultado: ApiResult<string>, codigo: string): void {
    this.escrita.set(null);
    this.envio.concluir(resultado);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (resultado.ok) this.abrirModeloCriado(resultado.data, codigo);
    else this.aplicarFalha(resultado.problem);
  }

  private abrirModeloCriado(id: string, codigo: string): void {
    this.notifications.success('Modelo criado', codigo);
    this.drawerAberto.set(false);
    void this.router.navigate(['/modelos-formulario', id]);
  }

  desativar(modelo: ModeloFormularioView): void {
    if (this.gravando()) return;
    this.escrita.set('situacao');
    this.emAndamento.set(modelo.id);
    this.anuncioDaSituacao.set(`Desativando o modelo ${modelo.codigo}.`);
    this.api
      .desativar(modelo.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (resultado.ok || !deveRotacionarIdempotencyKey(resultado.problem))
          this.ativacoes.delete(modelo.id);
        this.aoTrocarSituacao(resultado, 'Modelo desativado', modelo);
      });
  }

  ativar(modelo: ModeloFormularioView): void {
    if (this.gravando()) return;
    this.escrita.set('situacao');
    this.emAndamento.set(modelo.id);
    this.anuncioDaSituacao.set(`Ativando o modelo ${modelo.codigo}.`);
    const envio = this.ativacaoDe(modelo.id);
    envio.abrir(modelo.id);
    this.api
      .ativar(modelo.id, envio.contexto(modelo.id))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluirAtivacao(resultado, modelo, envio));
  }

  private concluirAtivacao(
    resultado: ApiResult<void>,
    modelo: ModeloFormularioView,
    envio: EnvioPendente<string>,
  ): void {
    envio.concluir(resultado);
    this.aoTrocarSituacao(resultado, 'Modelo ativado', modelo);
  }

  private ativacaoDe(id: string): EnvioPendente<string> {
    const envio = this.ativacoes.get(id) ?? new EnvioPendente<string>();
    this.ativacoes.set(id, envio);
    return envio;
  }

  private aoTrocarSituacao(
    resultado: ApiResult<void>,
    mensagem: string,
    modelo: ModeloFormularioView,
  ): void {
    this.escrita.set(null);
    if (resultado.ok) {
      this.concluirTrocaDeSituacao(mensagem, modelo);
      return;
    }
    this.recusarTrocaDeSituacao(resultado.problem, modelo);
  }

  private concluirTrocaDeSituacao(mensagem: string, modelo: ModeloFormularioView): void {
    this.anuncioDaSituacao.set(`${mensagem}: ${modelo.codigo}.`);
    this.notifications.success(mensagem, modelo.codigo);
    this.aguardandoRecarga.set(true);
    this.store.recarregar();
  }

  private recusarTrocaDeSituacao(problem: ProblemDetails, modelo: ModeloFormularioView): void {
    this.emAndamento.set(null);
    this.anuncioDaSituacao.set(
      ehFalhaDoCliente(problem)
        ? `${TITULO_SEM_RESPOSTA} (modelo ${modelo.codigo}).`
        : `Não foi possível alterar a situação do modelo ${modelo.codigo}.`,
    );
    this.notifications.errorFromProblem(problem, {
      title: this.problemI18n.resolve(problem).title,
    });
  }

  private aplicarFalha(problem: ProblemDetails): void {
    this.erroDaCriacao.set(this.textoDaRecusa(problem));
    // O envio só parte com o formulário válido: inválido agora é campo marcado pela recusa.
    if (this.form.invalid) this.recusaDaCriacao.set(REVISE_OS_CAMPOS);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  /**
   * Marca os campos que a recusa aponta, pelas causas abaixo de 500 ou, sem elas, pelo código do
   * modelo, e devolve o texto da área geral: as causas que a tela não tem onde marcar, e o título
   * quando a recusa não traz causa que a tela mostre nem aponta campo.
   */
  private textoDaRecusa(problem: ProblemDetails): string | null {
    const titulo = this.problemI18n.resolve(problem).title;
    if (temCausasDeRecusa(problem)) {
      return aplicarRecusasDoProblema(problem, this.form, campoDaRecusa);
    }
    if (problem.code === CODIGO_JA_EXISTE) {
      marcarRecusaDoServidor(this.form.controls.codigo, problem.code, titulo);
      return null;
    }
    return titulo;
  }

  /** A linha mantém o andamento até a lista recarregada chegar, ou falhar. */
  private acompanharRecarga(): void {
    let iniciou = false;
    effect(() => {
      if (!this.aguardandoRecarga()) {
        iniciou = false;
        return;
      }
      if (this.store.carregando()) iniciou = true;
      else if (iniciou || this.store.mensagemDeErro()) {
        this.aguardandoRecarga.set(false);
        this.emAndamento.set(null);
      }
    });
  }
}
