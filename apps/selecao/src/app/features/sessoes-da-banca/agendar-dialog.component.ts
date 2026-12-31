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
import { FormControl } from '@angular/forms';
import {
  FormaDaSessaoCodigo,
  SessoesDaBancaApi,
  type PedidoDeAgendamentoDto,
} from '@uniplus/shared-data/selecao';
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
  periodoELocal,
  sugestaoDaProximaSessao,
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
import { MarcacaoDePessoas, mesmasPessoas, participanteDoPedido } from './marcacao-de-pessoas';
import { PessoasDoEnvioComponent } from './pessoas-do-envio.component';
import { recusaDaAgenda, recusasPorPessoa } from './recusas-da-agenda';
import { erroDoMotivo } from './motivo-da-remarcacao';
import { MotivoDaRemarcacaoComponent } from './motivo-da-remarcacao.component';

const AJUDA_DA_SUGESTAO =
  'Horário sugerido a partir do término da sessão anterior. Você pode mudar.';

let semente = 0;

@Component({
  selector: 'sel-agendar-dialog',
  standalone: true,
  imports: [
    CamposDaSessaoComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    MotivoDaRemarcacaoComponent,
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
  protected readonly presencial = computed(
    () => this.alvo()?.forma.codigo === FormaDaSessaoCodigo.PRESENCIAL,
  );
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  protected readonly porPessoa = computed(() => recusasPorPessoa(this.envio.recusa()));
  protected readonly ajudaDoInicio = computed(() => this.textoDaAjudaDoInicio());
  protected readonly formulario = formularioDaSessao();
  protected readonly motivo = new FormControl('', { nonNullable: true });
  protected readonly exigeMotivo = computed(
    () => this.alvo()?.pessoas.some((pessoa) => pessoa.exigeMotivoDaRemarcacao === true) ?? false,
  );
  protected readonly idDoCorpo = `sel-agendar-${++semente}`;
  private readonly conferido = signal(false);
  private readonly preenchidoPelaSugestao = signal(false);

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  /** A recusa do servidor vence a de preenchimento, que só vale depois de uma tentativa. */
  protected erros(): ErrosDaSessao {
    const locais = this.conferido() ? errosDePreenchimento(this.formulario, false) : {};
    return { ...locais, ...this.recusa().campos };
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected erroDoMotivo(): string | undefined {
    return erroDoMotivo(
      this.envio.recusa(),
      this.motivo.value,
      this.conferido(),
      this.exigeMotivo(),
    );
  }

  protected async agendar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (
      Object.keys(errosDePreenchimento(this.formulario, false)).length > 0 ||
      (this.exigeMotivo() && (!this.motivo.value.trim() || this.motivo.value.length > 500))
    ) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDoAgendamento): AgendamentoEnviado {
    const pedido: PedidoDeAgendamentoDto = {
      chamadaId: alvo.chamadaId,
      ...periodoELocal(this.formulario.getRawValue(), this.presencial()),
      participantes: alvo.pessoas.map(participanteDoPedido),
      ...(this.exigeMotivo() ? { motivoDaRemarcacao: this.motivo.value } : {}),
    };
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(agendamento: AgendamentoEnviado): Promise<void> {
    const { local, pedido } = agendamento;
    const aceito = await this.pedidoIncerto.enviar(agendamento, pedido, (contexto) =>
      this.api.agendar(local, pedido, contexto),
    );
    if (aceito && this.comandos.daBancaEmVista(local)) return this.concluir(agendamento);
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir({ alvo, pedido }: AgendamentoEnviado): void {
    this.motivo.reset('');
    this.comandos.sugestaoDaProximaSessao.set(sugestaoDaProximaSessao(pedido));
    this.comandos.concluir('Sessão agendada', alvo.pessoas);
  }

  private iniciar(): void {
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.preenchidoPelaSugestao.set(false);
        this.alvo.set(alvo);
        this.formulario.reset(valoresDoPedido(pedido));
        this.motivo.reset(pedido.motivoDaRemarcacao ?? '');
      },
      () => this.limpar(),
    );
  }

  private limpar(): void {
    this.conferido.set(false);
    const anterior = this.alvo();
    const atual = this.alvoDasMarcadas();
    if (!anterior || !atual || !mesmasPessoas(anterior.pessoas, atual.pessoas)) {
      this.motivo.reset('');
    }
    const sugestao = this.comandos.sugestaoDaProximaSessao();
    this.preenchidoPelaSugestao.set(sugestao !== null);
    this.formulario.reset(sugestao ?? {});
    this.alvo.set(atual);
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
    return [
      'Hora de Belém.',
      dia ? `Primeiro dia em que se pode agendar: ${formatarDataBr(dia)}.` : null,
      this.preenchidoPelaSugestao() ? AJUDA_DA_SUGESTAO : null,
    ]
      .filter((frase) => frase !== null)
      .join(' ');
  }
}
