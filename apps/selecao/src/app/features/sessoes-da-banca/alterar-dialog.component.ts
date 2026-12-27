import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormaDaSessaoCodigo, SessoesDaBancaApi } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';

import {
  errosDePreenchimento,
  formularioDaSessao,
  periodoELocalAlterados,
  valoresDaSessao,
  valoresDoPedido,
  type ErrosDaSessao,
} from './campos-da-sessao';
import { CamposDaSessaoComponent } from './campos-da-sessao.component';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type AlteracaoEnviada, type AlvoDaAlteracao } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { recusaDaAgenda } from './recusas-da-agenda';

let semente = 0;

@Component({
  selector: 'sel-alterar-dialog',
  standalone: true,
  imports: [
    CamposDaSessaoComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    ReactiveFormsModule,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alterar-dialog.component.html',
})
export class AlterarDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).alteracao;
  protected readonly envio = this.pedidoIncerto.envio;
  private readonly sessao = computed(() => {
    const comando = this.comandos.aberto();
    return comando?.tipo === 'alterar' ? comando.sessao : null;
  });
  protected readonly aberto = computed(() => this.sessao() !== null);
  protected readonly alvo = signal<AlvoDaAlteracao | null>(null);
  protected readonly presencial = computed(
    () => this.alvo()?.sessao.forma.codigo === FormaDaSessaoCodigo.PRESENCIAL,
  );
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  protected readonly formulario = formularioDaSessao();
  private readonly valores = toSignal(this.formulario.valueChanges);
  protected readonly motivo = new FormControl('', { nonNullable: true });
  protected readonly exigeMotivo = computed(() => {
    this.valores();
    const sessao = this.alvo()?.sessao;
    if (!sessao?.acoes?.alterarHorario.exigeMotivoDaRemarcacao) return false;
    const periodo = periodoELocalAlterados(this.formulario.getRawValue(), sessao);
    return (
      Date.parse(periodo.inicio) !== Date.parse(sessao.inicio) ||
      Date.parse(periodo.termino) !== Date.parse(sessao.termino)
    );
  });
  protected readonly idDoCorpo = `sel-alterar-${++semente}`;
  private readonly conferido = signal(false);

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected erros(): ErrosDaSessao {
    const locais = this.conferido() ? errosDePreenchimento(this.formulario, this.presencial()) : {};
    return { ...locais, ...this.recusa().campos };
  }

  protected erroDoMotivo(): string | undefined {
    const problema = this.envio.recusa()?.problema;
    const campo = this.recusa().campos['motivoDaRemarcacao'];
    if (campo) return campo;
    const causa = problema?.errors?.find(
      ({ code }) => code === 'uniplus.selecao.sessao_da_banca.motivo_da_remarcacao_invalido',
    );
    if (causa) return causa.message;
    if (problema?.code === 'uniplus.selecao.sessao_da_banca.motivo_da_remarcacao_invalido')
      return problema.detail ?? problema.title;
    return this.erroDePreenchimentoDoMotivo();
  }

  private erroDePreenchimentoDoMotivo(): string | undefined {
    if (!this.conferido() || !this.exigeMotivo()) return undefined;
    if (!this.motivo.value.trim()) return 'Informe o motivo da remarcação.';
    if (this.motivo.value.length > 500) return 'O motivo deve ter até 500 caracteres.';
    return undefined;
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected async alterar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (
      Object.keys(errosDePreenchimento(this.formulario, this.presencial())).length > 0 ||
      (this.exigeMotivo() && (!this.motivo.value.trim() || this.motivo.value.length > 500))
    ) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDaAlteracao): AlteracaoEnviada {
    const periodo = periodoELocalAlterados(this.formulario.getRawValue(), alvo.sessao);
    const pedido = this.exigeMotivo()
      ? { ...periodo, motivoDaRemarcacao: this.motivo.value }
      : periodo;
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(alteracao: AlteracaoEnviada): Promise<void> {
    const { local, alvo, pedido } = alteracao;
    const { id, versaoDaSessao } = alvo.sessao;
    const corpo = { id, versaoDaSessao, pedido };
    const aceito = await this.pedidoIncerto.enviar(alteracao, corpo, (contexto) =>
      this.api.alterar(local, alvo.sessao, pedido, contexto),
    );
    if (aceito) this.alvo.set(null);
    if (aceito && this.comandos.daBancaEmVista(local)) return this.comandos.concluirAlteracao();
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    if (this.alteracaoNaMesmaSessao()) return;
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.alvo.set(alvo);
        this.formulario.reset(valoresDoPedido(pedido));
        this.motivo.reset(pedido.motivoDaRemarcacao ?? '');
      },
      () => this.limpar(),
    );
  }

  private alteracaoNaMesmaSessao(): boolean {
    return (
      (this.envio.recusa() !== null || this.motivo.dirty) &&
      !this.envio.incerta() &&
      this.alvo()?.sessao.id === this.sessao()?.id
    );
  }

  private limpar(): void {
    this.conferido.set(false);
    const sessao = this.sessao();
    if (!sessao) return;
    this.formulario.reset(valoresDaSessao(sessao));
    this.motivo.reset('');
    this.alvo.set({ sessao, periodo: formatarPeriodoBr(sessao.inicio, sessao.termino) });
  }
}
