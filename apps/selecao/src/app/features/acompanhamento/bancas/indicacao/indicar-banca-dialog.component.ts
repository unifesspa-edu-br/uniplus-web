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
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  IndicacaoDaBancaApi,
  type AnaliseComBancasDto,
  type LocalDaChamada,
  type BancaDaAnaliseDto,
  type ConvocacaoDaAnaliseDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  EscolhaComExplicacaoComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { descricaoDaBanca, horariosDaBanca } from './descricao-da-banca';
import { EnviosDaIndicacao, type IndicacaoEnviada } from './envios-da-indicacao';
import { convocacoesRecusadas, motivosPorPessoa } from './recusas-por-pessoa';
import {
  COMPOSICAO_QUE_IMPEDE,
  TEXTOS_DAS_RECUSAS_DA_INDICACAO,
  TEXTO_DA_RESPOSTA_INCERTA_DA_INDICACAO,
} from './textos-da-indicacao';
import { quantasPessoas } from '../../../lista-de-convocados/quantas-pessoas';

/** As recusas que marcam a escolha da banca. */
const CODIGOS_DA_BANCA = ['.banca_de_outra_analise', '.banca_nao_pronta'];

let semente = 0;

/** Escolhe a banca, diz a quantas pessoas a indicação vale e envia todas ou nenhuma. */
@Component({
  selector: 'sel-indicar-banca-dialog',
  standalone: true,
  imports: [
    DialogComponent,
    EscolhaComExplicacaoComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicar-banca-dialog.component.html',
  styleUrl: './indicacao.css',
})
export class IndicarBancaDialogComponent {
  readonly local = input.required<LocalDaChamada>();
  readonly analise = input.required<AnaliseComBancasDto>();
  readonly pessoas = input.required<readonly ConvocacaoDaAnaliseDto[]>();
  readonly aberto = model(false);
  /** As convocações que ganharam banca. */
  readonly indicadas = output<readonly string[]>();
  /** Nada foi gravado: a lista e as bancas podem ter mudado. Leva quem a API recusou. */
  readonly recusada = output<readonly string[]>();

  private readonly api = inject(IndicacaoDaBancaApi);
  private readonly envios = inject(EnviosDaIndicacao);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly idDoCorpo = `sel-indicar-banca-${++semente}`;
  protected readonly idDoMotivo = `${this.idDoCorpo}-motivo`;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA_DA_INDICACAO;
  protected readonly composicaoQueImpede = COMPOSICAO_QUE_IMPEDE;
  protected readonly escolhida = signal('');
  /** Depois de gravar, quem abriu o diálogo já não está na tela para receber o foco de volta. */
  protected readonly gravada = signal(false);
  private readonly doEscopo = computed(() =>
    this.envios.de(this.local(), this.analise().bancaDeclaradaId),
  );
  protected readonly pedidoIncerto = computed(() => this.doEscopo().pedido);
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  private readonly prontas = computed(() =>
    this.analise().bancas.filter((banca) => banca.prontaParaReceber),
  );
  protected readonly naoProntas = computed(() =>
    this.analise()
      .bancas.filter((banca) => !banca.prontaParaReceber)
      .map((banca) => ({
        ...banca,
        descricao: this.descricaoDa(banca),
      })),
  );
  protected readonly opcoes = computed(() =>
    this.prontas().map((banca) => ({
      codigo: banca.bancaId,
      rotulo: `Banca ${banca.numero}`,
      descricao: this.descricaoDa(banca),
    })),
  );
  /** O que se envia: o pedido sem confirmação, se houver, ou a seleção. */
  private readonly doEnvio = computed(
    () => this.pedidoIncerto().pendente()?.pessoas ?? this.pessoas(),
  );
  private readonly numeroDaChamada = computed(() => this.doEnvio()[0]?.chamada.numero ?? null);
  private readonly chamadaDosHorarios = computed(() =>
    this.analise().faseOrganizadaEmChamadas ? this.numeroDaChamada() : null,
  );
  protected readonly descricaoDaEscolhida = computed(() => {
    const banca = this.analise().bancas.find(({ bancaId }) => bancaId === this.escolhida());
    return banca === undefined ? '' : this.descricaoDa(banca);
  });
  private readonly numeroDaEscolhida = computed(
    () => this.prontas().find((banca) => banca.bancaId === this.escolhida())?.numero ?? null,
  );
  protected readonly confirmacao = computed(() => {
    const numero = this.pedidoIncerto().pendente()?.bancaNumero ?? this.numeroDaEscolhida();
    if (numero === null || this.doEnvio().length === 0) return null;
    const quantas = quantasPessoas(this.doEnvio().length);
    return `Indicar ${quantas} da chamada ${this.numeroDaChamada()} para a Banca ${numero}?`;
  });
  protected readonly motivo = computed(() => this.motivoDaIndisponibilidade());
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), {}, TEXTOS_DAS_RECUSAS_DA_INDICACAO),
  );
  protected readonly recusasDaBanca = computed(() =>
    this.recusa().gerais.filter((causa) =>
      CODIGOS_DA_BANCA.some((codigo) => causa.codigo.endsWith(codigo)),
    ),
  );
  protected readonly porPessoa = computed(() =>
    motivosPorPessoa(this.envio().recusa(), this.doEscopo().ultimaEnviada()),
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.reabrir());
    });
    effect(() => {
      if (this.aberto() && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
  }

  private descricaoDa(banca: BancaDaAnaliseDto): string {
    return `${descricaoDaBanca(banca)}\n${horariosDaBanca(banca, this.chamadaDosHorarios())}`;
  }

  protected fechar(aberto: boolean): void {
    if (!aberto) this.aberto.set(false);
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    const pedido = this.pedidoIncerto();
    const indicacao = pedido.retido() ?? this.montarIndicacao();
    if (this.motivo() !== null || indicacao === null) return;
    this.doEscopo().ultimaEnviada.set(indicacao);
    const local = this.local();
    this.envios.registrar(local);
    const aceito = await pedido.enviar(indicacao, indicacao.pedido, (contexto) =>
      this.api.indicar(local, indicacao.pedido, contexto),
    );
    if (this.destroyRef.destroyed) return;
    if (this.pedidoIncerto() === pedido) this.concluirEnvio(aceito, indicacao);
    else if (!pedido.envio.incerta()) this.avisarDeOutraAnalise(aceito, indicacao);
  }

  /** A resposta chegou com outra análise na tela: o resultado se diz em aviso. */
  private avisarDeOutraAnalise(aceito: boolean, { pessoas, bancaNumero }: IndicacaoEnviada): void {
    const quantas = quantasPessoas(pessoas.length);
    if (aceito) this.notificacoes.success(`Banca ${bancaNumero} indicada para ${quantas}`);
    else
      this.notificacoes.warning(
        `A indicação de ${quantas} para a Banca ${bancaNumero} não foi gravada`,
      );
  }

  private reabrir(): void {
    this.gravada.set(false);
    const sozinha = this.prontas().length === 1 ? this.prontas()[0].bancaId : '';
    this.pedidoIncerto().reabrir(
      (retida) => this.escolhida.set(retida.pedido.bancaId),
      () => {
        this.escolhida.set(sozinha);
        this.doEscopo().ultimaEnviada.set(null);
      },
    );
  }

  private montarIndicacao(): IndicacaoEnviada | null {
    const bancaNumero = this.numeroDaEscolhida();
    if (bancaNumero === null) return null;
    const pessoas = this.pessoas();
    const pedido = {
      analiseId: this.analise().bancaDeclaradaId,
      bancaId: this.escolhida(),
      convocacaoIds: pessoas.map((pessoa) => pessoa.convocacaoId),
    };
    return { pedido, bancaNumero, pessoas };
  }

  private motivoDaIndisponibilidade(): string | null {
    if (this.envio().enviando()) return 'Aguarde a gravação da indicação terminar.';
    if (this.pedidoIncerto().retido() !== null) return null;
    if (this.pessoas().length === 0) return 'Selecione ao menos uma pessoa.';
    return this.numeroDaEscolhida() === null ? 'Escolha a banca.' : null;
  }

  private concluirEnvio(aceito: boolean, indicacao: IndicacaoEnviada): void {
    if (aceito) {
      this.concluir(indicacao);
      return;
    }
    if (!this.envio().incerta()) {
      this.recusada.emit(convocacoesRecusadas(this.envio().recusa(), indicacao));
    }
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  /** O pedido reaberto enquanto enviava foi aceito: quem enviou já não espera por ele. */
  private concluirRetomado(): void {
    const enviada = this.doEscopo().ultimaEnviada();
    if (enviada !== null) this.concluir(enviada);
  }

  private concluir({ pedido, pessoas, bancaNumero }: IndicacaoEnviada): void {
    this.gravada.set(true);
    this.indicadas.emit(pedido.convocacaoIds);
    const quantas = quantasPessoas(pessoas.length);
    this.notificacoes.success(`Banca ${bancaNumero} indicada para ${quantas}`);
    this.aberto.set(false);
  }
}
