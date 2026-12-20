import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { isApiOk, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  NotasDoEnemApi,
  type EscopoDaEdicaoDoEnem,
  type GeracaoDeEnvioDto,
  type LeiauteEscolhido,
} from '@uniplus/shared-data/selecao';

import { ChaveRetida } from '../wizard/shared/gravacao/chave-retida';
import { bloqueioComMotivo } from '../wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import {
  MOTIVO_DO_ENVIO_EM_ANDAMENTO,
  MOTIVO_DO_ENVIO_SEM_EDICAO,
} from './motivo-do-envio-ao-inep';
import { AlertaDeRecusaComponent } from './alerta-de-recusa.component';
import { HistoricoDeEnviosComponent } from './historico-de-envios.component';
import { OrientacoesDoEnemComponent } from './orientacoes-do-enem.component';
import { PartesDoEnvioComponent } from './partes-do-envio.component';
import { SeletorDeEdicaoComponent } from './seletor-de-edicao.component';
import { acompanharLeiautes, leiauteDaChave } from './leiautes';
import { NotasDoEnemDoProcesso, mesmoEscopo } from './notas-do-enem-do-processo.service';
import { explicarRecusa, falhaIncerta, type RecusaExplicada } from './recusas-do-enem';
import { formatarTotal } from './resultado-do-lote';
import { SeletorDeLeiauteComponent } from './seletor-de-leiaute.component';

/** O que identifica um pedido de geração: outro processo, etapa, edição ou leiaute é outro envio. */
function identificarPedido(escolhido: EscopoDaEdicaoDoEnem, leiaute: LeiauteEscolhido): string {
  const { processoId, etapaId, edicao } = escolhido;
  return [processoId, etapaId, edicao, leiaute.leiauteCodigo, leiaute.leiauteVersao].join('|');
}

/**
 * Gera o envio ao INEP: a API divide os CPFs da edição em partes e a tela só recebe as contagens.
 * O texto de cada parte, a única saída do sistema com CPF, é baixado à parte, em `sel-partes-do-envio`.
 * Repetir a geração depois de uma falha incerta usa a mesma chave de idempotência, para não
 * registrar dois envios, mesmo que o operador tenha feito outra geração no meio.
 */
@Component({
  selector: 'sel-envio-ao-inep',
  standalone: true,
  imports: [
    AlertaDeRecusaComponent,
    HistoricoDeEnviosComponent,
    MotivoDaIndisponibilidadeComponent,
    OrientacoesDoEnemComponent,
    PartesDoEnvioComponent,
    SeletorDeEdicaoComponent,
    SeletorDeLeiauteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './envio-ao-inep.component.html',
  styleUrls: ['./compartilhado.css', './acao-do-card.css'],
})
export class EnvioAoInepComponent {
  private readonly api = inject(NotasDoEnemApi);
  private readonly injector = inject(Injector);
  protected readonly notas = inject(NotasDoEnemDoProcesso);
  private readonly bloqueioDoGerar = bloqueioComMotivo([
    {
      ativa: computed(() => this.notas.escolhidoDeEnvio() === null),
      valor: MOTIVO_DO_ENVIO_SEM_EDICAO.id,
    },
  ]);
  protected readonly gerarIndisponivel = this.bloqueioDoGerar.bloqueado;
  protected readonly motivoDoGerar = this.bloqueioDoGerar.motivo;
  protected readonly motivoDoEnvioSemEdicao = MOTIVO_DO_ENVIO_SEM_EDICAO;
  protected readonly motivoDoEnvioEmAndamento = MOTIVO_DO_ENVIO_EM_ANDAMENTO;
  protected readonly leituraDosLeiautes = acompanharLeiautes({
    catalogo: this.notas.leiautesDeEnvio,
    idDoCampo: 'notas-leiaute-envio',
    recarregar: () => this.recarregarCatalogo(),
  });

  protected readonly total = formatarTotal;
  protected readonly leiaute = new FormControl('', { nonNullable: true });
  protected readonly erroDoLeiaute = signal<string | null>(null);
  protected readonly gerando = signal(false);
  /** O envio que a última geração registrou; nulo sem geração. */
  protected readonly gerado = signal<GeracaoDeEnvioDto | null>(null);
  protected readonly recusa = signal<RecusaExplicada | null>(null);

  private readonly seletor = viewChild(SeletorDeLeiauteComponent);
  private readonly alerta = viewChild(AlertaDeRecusaComponent);

  constructor() {
    this.descartarAoTrocarDeEscopo();
    this.leiaute.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.erroDoLeiaute.set(null));
  }

  /**
   * O que o card mostra é do processo e da edição em que a ação foi pedida: trocar um dos dois
   * descarta a recusa e o aviso de sucesso, que não dizem nada sobre o novo escopo. As chaves
   * pendentes ficam no serviço da tela, que sobrevive à troca de processo.
   */
  private descartarAoTrocarDeEscopo(): void {
    effect(() => {
      this.notas.processoId();
      this.notas.edicaoDeEnvio();
      untracked(() => {
        this.recusa.set(null);
        this.gerado.set(null);
      });
    });
  }

  protected escolherEdicao(edicao: string): void {
    void this.notas.escolherEdicaoDeEnvio(edicao);
  }

  protected async gerar(): Promise<void> {
    if (!this.notas.capacidades().gerarEnvioAoInep || this.gerando()) return;
    this.limparResultado();

    const escolhido = this.notas.escolhidoDeEnvio();
    if (escolhido === null) return;
    const leiaute = this.leiauteEscolhido();
    if (leiaute === null) return;
    await this.executarEnvio(escolhido, leiaute);
  }

  private limparResultado(): void {
    this.gerado.set(null);
    this.recusa.set(null);
  }

  private async executarEnvio(
    escolhido: EscopoDaEdicaoDoEnem,
    leiaute: LeiauteEscolhido,
  ): Promise<void> {
    this.gerando.set(true);
    try {
      await this.gerarEnvio(escolhido, leiaute);
    } finally {
      this.gerando.set(false);
    }
  }

  /** O leiaute da escolha; sem escolha, avisa e leva o foco ao seletor. */
  private leiauteEscolhido(): LeiauteEscolhido | null {
    const catalogo = this.notas.leiautesDeEnvio();
    const leiaute =
      catalogo.estado === 'lido' ? leiauteDaChave(catalogo.dados, this.leiaute.value) : null;
    if (leiaute === null) {
      this.erroDoLeiaute.set('Escolha o leiaute do arquivo de envio.');
      this.seletor()?.focar();
      return null;
    }
    this.erroDoLeiaute.set(null);
    return leiaute;
  }

  private async gerarEnvio(
    escolhido: EscopoDaEdicaoDoEnem,
    leiaute: LeiauteEscolhido,
  ): Promise<void> {
    const pedido = identificarPedido(escolhido, leiaute);
    // Um pedido por vez para cada geração, mesmo que o card tenha saído da tela e voltado: dois
    // pedidos com a mesma chave em voo disputariam o que fazer com ela ao concluir.
    if (this.notas.pedidosDeEnvioEmVoo.has(pedido)) return;
    this.notas.pedidosDeEnvioEmVoo.add(pedido);
    try {
      await this.pedirEnvio(pedido, escolhido, leiaute);
    } finally {
      this.notas.pedidosDeEnvioEmVoo.delete(pedido);
    }
  }

  private async pedirEnvio(
    pedido: string,
    escolhido: EscopoDaEdicaoDoEnem,
    leiaute: LeiauteEscolhido,
  ): Promise<void> {
    const chave = this.chaveDoPedido(pedido);
    const resultado = await firstValueFrom(
      this.api.gerarEnvio(escolhido, leiaute, chave.contexto()),
    );
    chave.concluir(resultado);
    if (!chave.pendente) this.notas.chavesDeEnvioPendentes.delete(pedido);
    this.aplicarResultado(resultado, escolhido);
  }

  private aplicarResultado(
    resultado: ApiResult<GeracaoDeEnvioDto>,
    escolhido: EscopoDaEdicaoDoEnem,
  ): void {
    if (isApiOk(resultado)) {
      this.registrarEnvio(resultado.data, escolhido);
    } else if (mesmoEscopo(this.notas.escolhidoDeEnvio(), escolhido)) {
      this.tratarFalhaDoEnvio(resultado.problem);
    }
  }

  private chaveDoPedido(pedido: string): ChaveRetida {
    const existente = this.notas.chavesDeEnvioPendentes.get(pedido);
    if (existente !== undefined) return existente;
    const nova = new ChaveRetida();
    this.notas.chavesDeEnvioPendentes.set(pedido, nova);
    return nova;
  }

  private registrarEnvio(envio: GeracaoDeEnvioDto, escolhido: EscopoDaEdicaoDoEnem): void {
    if (!mesmoEscopo(this.notas.escolhidoDeEnvio(), escolhido)) return;
    this.gerado.set(envio);
    void this.notas.aposGerarEnvio();
  }

  private tratarFalhaDoEnvio(problema: ProblemDetails): void {
    this.mostrarRecusa(explicarRecusa(problema, 'envio'));
    // Na falha incerta a geração pode ter sido registrada: o histórico é o que o operador confere.
    if (falhaIncerta(problema)) void this.notas.recarregarEnvios();
  }

  protected recarregarCatalogo(): void {
    this.leiaute.setValue('');
    void this.notas.recarregarLeiautes('ENVIO');
  }

  private mostrarRecusa(recusa: RecusaExplicada): void {
    this.recusa.set(recusa);
    if (recusa.recarregarCatalogo) this.recarregarCatalogo();
    afterNextRender(() => this.alerta()?.focar(), { injector: this.injector });
  }
}
