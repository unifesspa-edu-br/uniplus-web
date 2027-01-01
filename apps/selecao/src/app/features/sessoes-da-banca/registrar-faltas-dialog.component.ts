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
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  SessoesDaBancaApi,
  type MotivoDaFaltaDto,
  type PedidoDeFaltasDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type AlvoDasFaltas, type FaltasEnviadas } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { pedidoDeFaltas, recusasDasFaltas } from './faltas-das-marcadas';
import { descricaoDaPessoa } from './identificacao-da-pessoa';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { recusaDaAgenda } from './recusas-da-agenda';

@Component({
  selector: 'sel-registrar-faltas-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar-faltas-dialog.component.html',
})
export class RegistrarFaltasDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).faltas;
  protected readonly envio = this.pedidoIncerto.envio;
  protected readonly aberto = computed(() => this.comandos.aberto()?.tipo === 'registrar-faltas');
  protected readonly alvo = signal<AlvoDasFaltas | null>(null);
  protected readonly motivos = signal<readonly MotivoDaFaltaDto[]>([]);
  protected readonly motivo = new FormControl('', { nonNullable: true });
  protected readonly conferido = signal(false);
  private readonly enviado = signal<PedidoDeFaltasDto>({ sessoes: [] });
  protected readonly recusa = computed(() => {
    const recusa = this.envio.recusa();
    const vista = recusaDaAgenda(recusa);
    const campos =
      recusa?.problema?.errors?.filter(({ field }) => /^sessoes\[\d+\]/.test(field ?? '')) ?? [];
    return {
      ...vista,
      gerais: vista.gerais.filter(
        (causa) =>
          !campos.some(({ code, message }) => code === causa.codigo && message === causa.mensagem),
      ),
    };
  });
  protected readonly recusas = computed(() =>
    recusasDasFaltas(this.envio.recusa(), this.enviado()),
  );
  protected readonly descricaoDaPessoa = descricaoDaPessoa;
  protected readonly formatarPeriodoBr = formatarPeriodoBr;

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected async registrar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (!this.motivo.value) {
      levarOFocoARecusa(this.injector, 'sel-faltas-corpo');
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDasFaltas): FaltasEnviadas {
    return {
      local: this.estado.local(),
      alvo,
      pedido: pedidoDeFaltas(alvo.pessoas, this.motivo.value),
    };
  }

  private async enviar(faltas: FaltasEnviadas): Promise<void> {
    const { local, alvo, pedido } = faltas;
    this.enviado.set(pedido);
    const aceito = await this.pedidoIncerto.enviar(faltas, pedido, (contexto) =>
      this.api.registrarFaltas(local, alvo.chamadaId, pedido, contexto),
    );
    if (aceito && this.comandos.daBancaEmVista(local)) return this.comandos.concluirFaltas(faltas);
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, 'sel-faltas-corpo');
  }

  private iniciar(): void {
    this.conferido.set(false);
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.preparar(alvo);
        this.motivo.reset(pedido.sessoes[0]?.registros[0]?.motivoId ?? '');
      },
      () => {
        const pessoas = [...this.marcacao.pessoas()];
        if (pessoas[0]) this.preparar({ chamadaId: pessoas[0].chamadaId, pessoas });
        this.motivo.reset('');
      },
    );
  }

  private preparar(alvo: AlvoDasFaltas): void {
    this.alvo.set(alvo);
    this.motivos.set(
      this.estado.resumo()?.chamadas.find(({ id }) => id === alvo.chamadaId)?.motivosDaFalta ?? [],
    );
  }
}
