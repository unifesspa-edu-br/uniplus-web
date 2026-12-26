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
import { SessoesDaBancaApi, type PedidoDeAgendamentoDto } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import {
  errosDePreenchimento,
  formularioDaSessao,
  periodoEAcesso,
  valoresDoPedido,
  type ErrosDaSessao,
} from './campos-da-sessao';
import { CamposDaSessaoComponent } from './campos-da-sessao.component';
import { ComandosDaAgenda } from './comandos-da-agenda';
import {
  EnviosDaAgenda,
  type AgendamentoEnviado,
  type AlvoDoAgendamento,
} from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { MarcacaoDePessoas, participanteDoPedido, type PessoaMarcada } from './marcacao-de-pessoas';
import { PessoasDoEnvioComponent } from './pessoas-do-envio.component';
import { recusaDaAgenda, recusasPorPessoa } from './recusas-da-agenda';

let semente = 0;

@Component({
  selector: 'sel-agendar-dialog',
  standalone: true,
  imports: [
    CamposDaSessaoComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    PessoasDoEnvioComponent,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agendar-dialog.component.html',
})
export class AgendarDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).agendamento;
  protected readonly envio = this.pedidoIncerto.envio;
  protected readonly aberto = computed(() => this.comandos.aberto()?.tipo === 'agendar');
  protected readonly alvo = signal<AlvoDoAgendamento | null>(null);
  protected readonly presencial = computed(() => this.alvo()?.forma.codigo === 'PRESENCIAL');
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  protected readonly porPessoa = computed(() => recusasPorPessoa(this.envio.recusa()));
  protected readonly ajudaDoInicio = computed(() => this.textoDaAjudaDoInicio());
  protected readonly formulario = formularioDaSessao();
  protected readonly idDoCorpo = `sel-agendar-${++semente}`;
  private readonly conferido = signal(false);

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  /** A recusa do servidor vence a de preenchimento, que só vale depois de uma tentativa. */
  protected erros(): ErrosDaSessao {
    const locais = this.conferido() ? errosDePreenchimento(this.formulario, this.presencial()) : {};
    return { ...locais, ...this.recusa().campos };
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected async agendar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (Object.keys(errosDePreenchimento(this.formulario, this.presencial())).length > 0) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDoAgendamento): AgendamentoEnviado {
    const pedido: PedidoDeAgendamentoDto = {
      chamadaId: alvo.chamadaId,
      ...periodoEAcesso(this.formulario.getRawValue(), this.presencial()),
      participantes: alvo.pessoas.map(participanteDoPedido),
    };
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(agendamento: AgendamentoEnviado): Promise<void> {
    const { local, pedido } = agendamento;
    const aceito = await this.pedidoIncerto.enviar(agendamento, pedido, (contexto) =>
      this.api.agendar(local, pedido, contexto),
    );
    if (this.destroyRef.destroyed) return;
    if (aceito) return this.concluir(agendamento.alvo.pessoas);
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(pessoas: readonly PessoaMarcada[]): void {
    const { inicio, termino, local } = this.formulario.getRawValue();
    this.comandos.ultimosDados.set({ inicio, termino, local });
    this.comandos.concluir('Sessão agendada', pessoas);
  }

  private iniciar(): void {
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.alvo.set(alvo);
        this.formulario.reset(valoresDoPedido(pedido));
      },
      () => this.limpar(),
    );
  }

  private limpar(): void {
    this.conferido.set(false);
    this.formulario.reset(this.comandos.ultimosDados());
    this.alvo.set(this.alvoDasMarcadas());
  }

  private alvoDasMarcadas(): AlvoDoAgendamento | null {
    const pessoas = this.marcacao.pessoas();
    const chamada = this.estado.resumo()?.chamadas.find(({ id }) => id === pessoas[0]?.chamadaId);
    if (!chamada?.formaDaSessao) return null;
    const { id: chamadaId, numero, formaDaSessao: forma, primeiroDiaPermitido } = chamada;
    return { chamada: numero, chamadaId, forma, primeiroDiaPermitido, pessoas };
  }

  private textoDaAjudaDoInicio(): string {
    const dia = this.alvo()?.primeiroDiaPermitido;
    if (!dia) return 'Hora de Belém.';
    return `Hora de Belém. Primeiro dia em que se pode agendar: ${formatarDataBr(dia)}.`;
  }
}
