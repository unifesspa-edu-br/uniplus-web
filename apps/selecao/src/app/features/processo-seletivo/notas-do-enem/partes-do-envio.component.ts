import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { isApiOk, salvarArquivo, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  type EscopoDaEdicaoDoEnem,
  type GeracaoDeEnvioDto,
} from '@uniplus/shared-data/selecao';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';

import { MOTIVO_DA_BAIXA_DAS_PARTES } from './motivo-da-baixa-das-partes';
import { AlertaDeRecusaComponent } from './alerta-de-recusa.component';
import { nomeDoArquivoDeEnvio } from './nome-do-arquivo-de-envio';
import { NotasDoEnemDoProcesso, mesmoEscopo } from './notas-do-enem-do-processo.service';
import { explicarRecusa, pedeRelerEnvios, type RecusaExplicada } from './recusas-do-enem';
import { formatarTotal } from './resultado-do-lote';
import { retornoDaParte } from './situacao-do-envio';

let proximaInstancia = 0;

/**
 * As partes de um envio, cada uma com o arquivo de CPFs para baixar. O texto do arquivo, a única
 * saída do sistema com CPF, vive só dentro de `baixar`, entre a resposta e o download; não passa
 * por signal, store nem log.
 */
@Component({
  selector: 'sel-partes-do-envio',
  standalone: true,
  imports: [AlertaDeRecusaComponent, DateBrPipe, MotivoDaIndisponibilidadeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './partes-do-envio.component.html',
  styleUrl: './compartilhado.css',
})
export class PartesDoEnvioComponent {
  readonly envio = input.required<GeracaoDeEnvioDto>();

  private readonly api = inject(NotasDoEnemApi);
  private readonly injector = inject(Injector);
  private readonly notas = inject(NotasDoEnemDoProcesso);
  private readonly alerta = viewChild(AlertaDeRecusaComponent);

  /** Só o identificador conta: reler os envios devolve outro objeto para o mesmo envio. */
  private readonly idDoEnvio = computed(() => this.envio().id);

  protected readonly prefixo = `partes-${proximaInstancia++}`;
  protected readonly motivoDaBaixa = MOTIVO_DA_BAIXA_DAS_PARTES;
  protected readonly total = formatarTotal;
  protected readonly podeBaixar = computed(() => this.notas.capacidades().gerarEnvioAoInep);
  protected readonly retornoDaParte = retornoDaParte;
  /** O número da parte cujo arquivo está sendo baixado; uma parte por vez. */
  protected readonly baixando = signal<number | null>(null);
  protected readonly recusa = signal<RecusaExplicada | null>(null);

  constructor() {
    // Outro envio em tela, ou outro processo ou edição, não guarda a recusa do envio anterior.
    effect(() => {
      this.idDoEnvio();
      this.notas.escolhidoDeEnvio();
      untracked(() => this.recusa.set(null));
    });
  }

  protected async baixar(numero: number): Promise<void> {
    if (!this.podeBaixar()) return;
    const escolhido = this.notas.escolhidoDeEnvio();
    if (this.baixando() !== null || escolhido === null) return;
    this.recusa.set(null);
    this.baixando.set(numero);
    try {
      await this.pedir(escolhido, numero);
    } finally {
      this.baixando.set(null);
    }
  }

  private async pedir(escolhido: EscopoDaEdicaoDoEnem, numero: number): Promise<void> {
    const envio = this.envio();
    const nome = nomeDoArquivoDeEnvio(this.identificadorDoProcesso(), { ...envio, numero });
    const resultado = await firstValueFrom(
      this.api.baixarParteDoEnvio(escolhido, envio.id, numero),
    );
    if (isApiOk(resultado)) this.entregar(resultado.data, nome);
    else this.recusar(resultado.problem, escolhido, envio.id);
  }

  /** O processo em tela na hora do pedido: o nome do arquivo é o dele, mesmo que a tela mude antes da resposta. */
  private identificadorDoProcesso(): string | null {
    const processo = this.notas.processo();
    return processo.estado === 'lido' ? processo.dados.identificadorLegivel : null;
  }

  private entregar(texto: string, nome: string): void {
    // O arquivo é da parte pedida, e o nome já a leva: baixa mesmo que a tela tenha mudado.
    salvarArquivo(new Blob([texto], { type: 'text/plain;charset=utf-8' }), nome);
  }

  /** A recusa só aparece se a edição e o envio em tela ainda são os do pedido. */
  private recusar(
    problema: ProblemDetails,
    escolhido: EscopoDaEdicaoDoEnem,
    envioId: string,
  ): void {
    if (!mesmoEscopo(this.notas.escolhidoDeEnvio(), escolhido)) return;
    if (this.envio().id !== envioId) return;
    this.recusa.set(this.explicar(problema));
    afterNextRender(() => this.alerta()?.focar(), { injector: this.injector });
    if (pedeRelerEnvios(problema)) void this.notas.recarregarEnvios();
  }

  private explicar(problema: ProblemDetails): RecusaExplicada {
    const recusa = explicarRecusa(problema, 'parte');
    return pedeRelerEnvios(problema) && !this.notas.capacidades().consultarEnviosDoInep
      ? { ...recusa, orientacao: 'Se persistir, acione a equipe responsável.' }
      : recusa;
  }
}
