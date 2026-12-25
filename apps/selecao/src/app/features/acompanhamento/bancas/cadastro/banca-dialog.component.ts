import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CadastroDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  TextInputComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import type { BancaParaAlterar } from './banca-para-alterar';
import { envioDaAlteracao, envioDeOutraBanca } from './envio-do-cadastro';
import {
  dadosDoFormulario,
  novoFormularioDaBanca,
  novoPeriodo,
  preencherFormulario,
  type FormularioDoPeriodo,
} from './formulario-da-banca';
import { PeriodosDeTrabalhoComponent } from './periodos-de-trabalho.component';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import {
  AJUDA_DO_LOCAL,
  AJUDA_DO_NOME,
  FALTA_O_NOME,
  LOCAL_LONGO,
  NOME_LONGO,
  RECUSAS_DO_CADASTRO,
  complementoDaRecusa,
  TEXTO_DA_RESPOSTA_INCERTA,
} from './textos-do-cadastro';

const CAMPO_DA_RECUSA: Readonly<Record<string, string>> = {
  nome_obrigatorio: 'nome',
  nome_acima_do_limite: 'nome',
  local_acima_do_limite: 'local',
};

let semente = 0;

/**
 * Cadastra outra banca numa análise, ou altera o cadastro de uma. Em qualquer recusa o que foi
 * digitado continua na tela; depois de uma resposta incerta, repete-se o mesmo envio.
 */
@Component({
  selector: 'sel-banca-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    PeriodosDeTrabalhoComponent,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './banca-dialog.component.html',
  styleUrl: './banca-dialog.component.css',
})
export class BancaDialogComponent {
  /** A análise: o `bancaId` é o da banca que o edital declara. */
  readonly analise = input.required<LocalDaBanca>();
  readonly nomeDaAnalise = input.required<string>();
  readonly organizadaEmChamadas = input.required<boolean>();
  /** `null` cadastra outra banca. */
  readonly banca = input.required<BancaParaAlterar | null>();
  readonly aberto = model(false);
  /** As bancas podem ter mudado: quem as mostra deve lê-las de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(CadastroDasBancasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly formulario = novoFormularioDaBanca();
  protected readonly periodos = signal<readonly FormularioDoPeriodo[]>([]);
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-banca-dialog-${++semente}`;
  protected readonly ajudaDoNome = AJUDA_DO_NOME;
  protected readonly ajudaDoLocal = AJUDA_DO_LOCAL;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  private readonly envioAtual = computed(() => {
    const banca = this.banca();
    return banca === null
      ? envioDeOutraBanca(this.api, this.analise(), this.envios.daBanca(this.analise()))
      : envioDaAlteracao(this.api, banca, this.envios.daBanca(banca.local));
  });
  protected readonly pedido = computed(() => this.envioAtual().pedido);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, RECUSAS_DO_CADASTRO),
  );
  protected readonly complemento = computed(() =>
    complementoDaRecusa(this.recusa(), this.pedido().aviso()),
  );
  protected readonly titulo = computed(() => {
    const banca = this.banca();
    return banca === null
      ? `Cadastrar banca — ${this.nomeDaAnalise()}`
      : `Alterar banca — ${banca.dados.nome || this.nomeDaAnalise()}`;
  });
  protected readonly acao = computed(() => {
    if (this.pedido().retido()) return 'Repetir envio';
    return this.banca() === null ? 'Cadastrar' : 'Salvar';
  });

  /** A banca que a janela mostra: relê-la não apaga o que está digitado. */
  private readonly alvo = computed(() => {
    const local = this.banca()?.local ?? this.analise();
    return `${this.banca() === null ? 'nova' : 'atual'}-${local.bancaId}`;
  });

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      this.alvo();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erroDoNome(): string {
    return this.erro('nome', this.formulario.controls.nome, FALTA_O_NOME, NOME_LONGO);
  }

  protected erroDoLocal(): string {
    return this.erro('local', this.formulario.controls.local, '', LOCAL_LONGO);
  }

  protected adicionarPeriodo(): void {
    const periodos = this.formulario.controls.periodos;
    periodos.push(novoPeriodo(this.organizadaEmChamadas()));
    this.periodos.set([...periodos.controls]);
    this.focarDepois('.periodos__item:last-of-type input');
  }

  protected removerPeriodo(indice: number): void {
    const periodos = this.formulario.controls.periodos;
    periodos.removeAt(indice);
    this.periodos.set([...periodos.controls]);
    this.focarDepois('[data-adicionar-periodo]');
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    if (!this.pedido().retido() && this.formulario.invalid) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private async enviar(): Promise<void> {
    const envio = this.envioAtual();
    const aceito = await envio.enviar(() =>
      dadosDoFormulario(this.formulario, this.organizadaEmChamadas()),
    );
    if (this.destroyRef.destroyed || this.pedido() !== envio.pedido) return;
    if (aceito) {
      this.concluir();
      return;
    }
    this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    const titulo = this.banca() === null ? 'Banca cadastrada' : 'Cadastro da banca alterado';
    this.notificacoes.success(titulo);
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    const envio = this.envioAtual();
    envio.pedido.reabrir(
      () => this.preencher(envio.dadosPendentes() ?? undefined),
      () => this.preencher(this.banca()?.dados),
    );
  }

  private preencher(dados: BancaParaAlterar['dados'] | undefined): void {
    preencherFormulario(this.formulario, this.organizadaEmChamadas(), dados);
    this.periodos.set([...this.formulario.controls.periodos.controls]);
    this.conferido.set(false);
  }

  private erro(campo: string, controle: FormControl<string>, falta: string, longo: string): string {
    const local = controle.hasError('maxlength') ? longo : falta;
    return erroDoCampo(this.recusa(), campo, this.conferido() && controle.invalid ? local : '');
  }

  private focarDepois(seletor: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(seletor)?.focus(), {
      injector: this.injector,
    });
  }
}
