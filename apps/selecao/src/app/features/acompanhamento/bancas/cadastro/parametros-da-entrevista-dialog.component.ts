import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CadastroDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import type { RetidoDosParametros } from '../pedidos-incertos-da-composicao';
import {
  CAMPOS_DOS_PARAMETROS,
  formularioDosParametros,
  pedidoDosParametros,
  preencherParametros,
  recusasDasTolerancias,
  type CampoDosParametros,
  type ParametrosEmVigor,
} from './formulario-dos-parametros';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import {
  AJUDA_DOS_PARAMETROS,
  AJUDA_DA_GRAVACAO_DA_DISCUSSAO,
  RECUSAS_DO_CADASTRO,
  complementoDaRecusa,
  TEXTO_DA_GRAVACAO_INCERTA,
} from './textos-do-cadastro';

const CAMPO_DA_RECUSA = {
  duracao_da_entrevista_invalida: 'duracao',
  antecedencia_minima_de_aviso_invalida: 'antecedencia',
};

let semente = 0;

/** Informa quanto dura a entrevista de uma análise, os atrasos tolerados e a antecedência do aviso. */
@Component({
  selector: 'sel-parametros-da-entrevista-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parametros-da-entrevista-dialog.component.html',
})
export class ParametrosDaEntrevistaDialogComponent {
  /** A análise: o `bancaId` é o da banca que o edital declara. */
  readonly analise = input.required<LocalDaBanca>();
  readonly nomeDaAnalise = input.required<string>();
  /** O que está em vigor; a gravação substitui todos. */
  readonly atual = input.required<ParametrosEmVigor>();
  readonly revisao = input.required<string>();
  readonly aberto = model(false);
  /** Os dados podem ter mudado: quem os mostra deve ler de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(CadastroDasBancasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formulario = formularioDosParametros();
  protected readonly campos = CAMPOS_DOS_PARAMETROS;
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-parametros-da-entrevista-${++semente}`;
  protected readonly ajuda = AJUDA_DOS_PARAMETROS;
  protected readonly ajudaDaGravacao = AJUDA_DA_GRAVACAO_DA_DISCUSSAO;
  protected readonly textoIncerto = TEXTO_DA_GRAVACAO_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  protected readonly pedido = computed(() => this.envios.daBanca(this.analise()).entrevista);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() => {
    const recusa = this.envio().recusa();
    const vista = recusaVista(recusa, CAMPO_DA_RECUSA, RECUSAS_DO_CADASTRO);
    const discussao = recusa?.problema?.errors?.find((erro) => erro.field === 'discussaoGravada');
    return {
      ...vista,
      campos: {
        ...vista.campos,
        ...recusasDasTolerancias(recusa?.problema),
        ...(discussao && { discussaoGravada: discussao.message }),
      },
    };
  });
  protected readonly complemento = computed(() =>
    complementoDaRecusa(this.recusa(), this.pedido().aviso()),
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      this.analise();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erro({ nome, invalido }: CampoDosParametros): string {
    const reprovado = this.conferido() && this.formulario.controls[nome].invalid;
    return erroDoCampo(this.recusa(), nome, reprovado ? invalido : '');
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

  private digitado(): RetidoDosParametros {
    return { pedido: pedidoDosParametros(this.formulario), revisao: this.revisao() };
  }

  private async enviar(): Promise<void> {
    const pedido = this.pedido();
    const analise = this.analise();
    const retido = pedido.retido() ?? this.digitado();
    const aceito = await pedido.enviar(retido, retido, (contexto) =>
      this.api.definirParametrosDaEntrevista(analise, retido.pedido, retido.revisao, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedido() === pedido) this.concluirEnvio(aceito);
  }

  private concluirEnvio(aceito: boolean): void {
    if (aceito) {
      this.concluir();
      return;
    }
    this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Dados da entrevista gravados');
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    const pedido = this.pedido();
    pedido.reabrir(
      () => this.preencher(pedido.pendente()?.pedido ?? this.atual()),
      () => this.preencher(this.atual()),
    );
  }

  private preencher(parametros: ParametrosEmVigor): void {
    preencherParametros(this.formulario, parametros);
    this.conferido.set(false);
  }
}
