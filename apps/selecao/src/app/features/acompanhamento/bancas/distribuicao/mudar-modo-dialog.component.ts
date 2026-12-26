import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ModoDeDistribuicaoCodigo,
  type ModoDeDistribuicaoCodigo as Modo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  EscolhaComExplicacaoComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { ModoDaAnalise, type DesfechoDaDefinicao } from './modo-da-analise';
import {
  OPCOES_DO_MODO,
  TEXTOS_DA_ESCOLHA,
  TEXTOS_DAS_RECUSAS_DO_MODO,
  TEXTO_A_QUEM_SE_APLICA,
  TEXTO_DA_MUDANCA_PARA_AUTOMATICA,
  TEXTO_DA_RESPOSTA_INCERTA_DO_MODO,
} from './textos-da-distribuicao';

let semente = 0;

type Situacao = Extract<DesfechoDaDefinicao, { tipo: 'desatualizado' | 'incerto' }>;

function ehModo(codigo: string): codigo is Modo {
  return Object.values<string>(ModoDeDistribuicaoCodigo).includes(codigo);
}

function mensagemDoSucesso(tipo: 'gravado' | 'ja-em-vigor', rotulo: string, codigo?: Modo): string {
  return tipo === 'gravado'
    ? `Banca de cada pessoa: ${codigo ? TEXTOS_DA_ESCOLHA[codigo] : ''}`
    : `O modo «${rotulo}» já está em vigor`;
}

/**
 * A confirmação da mudança do modo de uma análise. Depois de uma revisão desatualizada ou de uma
 * resposta incerta, o modo é lido de novo e a pessoa confirma outra vez: nada é reenviado sozinho.
 */
@Component({
  selector: 'sel-mudar-modo-dialog',
  standalone: true,
  imports: [
    AlertComponent,
    DialogComponent,
    EscolhaComExplicacaoComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mudar-modo-dialog.component.html',
  styleUrl: './distribuicao.css',
})
export class MudarModoDialogComponent {
  readonly aberto = model(false);
  readonly titulo = input.required<string>();

  protected readonly modo = inject(ModoDaAnalise);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  protected readonly opcoes = OPCOES_DO_MODO;
  protected readonly textoAQuemSeAplica = TEXTO_A_QUEM_SE_APLICA;
  protected readonly textoDaAutomatica = TEXTO_DA_MUDANCA_PARA_AUTOMATICA;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA_DO_MODO;
  protected readonly idDoCorpo = `sel-mudar-modo-${++semente}`;
  protected readonly idDoMotivo = `${this.idDoCorpo}-motivo`;

  protected readonly escolhido = signal<Modo | ''>('');
  protected readonly conferindo = signal(false);
  protected readonly situacao = signal<Situacao | null>(null);
  private readonly recusaDoEnvio = signal<Extract<
    DesfechoDaDefinicao,
    { tipo: 'recusado' }
  > | null>(null);

  protected readonly escolhendoAutomatica = computed(
    () => this.escolhido() === ModoDeDistribuicaoCodigo.AUTOMATICA,
  );
  protected readonly precisaConferir = computed(() => this.situacao()?.relido === false);
  protected readonly recusa = computed(() =>
    recusaVista(this.recusaDoEnvio()?.recusa ?? null, {}, TEXTOS_DAS_RECUSAS_DO_MODO),
  );
  protected readonly recusasDoCampo = computed(() =>
    this.recusa().gerais.filter((causa) => causa.codigo.endsWith('.invalida')),
  );
  protected readonly motivo = computed(() => this.motivoDaIndisponibilidade());
  protected readonly operacao = computed(() => {
    if (this.modo.enviando()) return 'Aguarde a gravação do modo terminar.';
    return this.conferindo() ? 'Aguarde a leitura do modo terminar.' : null;
  });

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.recomecar());
    });
  }

  protected escolher(codigo: string): void {
    if (ehModo(codigo)) this.escolhido.set(codigo);
    this.recusaDoEnvio.set(null);
  }

  protected fechar(aberto: boolean): void {
    if (!aberto) this.aberto.set(false);
  }

  protected cancelar(): void {
    if (this.operacao() === null) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    const escolhido = this.escolhido();
    if (escolhido === '' || this.motivo() !== null || this.modo.enviando()) return;
    this.situacao.set(null);
    this.recusaDoEnvio.set(null);
    const desfecho = await this.modo.definir(escolhido);
    if (desfecho !== null) this.concluir(desfecho);
  }

  protected async conferir(): Promise<void> {
    const escolhido = this.escolhido();
    const anterior = this.situacao();
    if (escolhido === '' || anterior === null || this.conferindo()) return;
    this.conferindo.set(true);
    try {
      await this.lerDeNovo(anterior.tipo, escolhido);
    } finally {
      this.conferindo.set(false);
    }
  }

  private async lerDeNovo(tipo: Situacao['tipo'], escolhido: Modo): Promise<void> {
    if (tipo === 'incerto') {
      this.concluir(await this.modo.aposRespostaIncerta(escolhido));
      return;
    }
    this.situacao.set({ tipo: 'desatualizado', relido: await this.modo.reler() });
  }

  /** O que impede confirmar agora, ou `null`. */
  private motivoDaIndisponibilidade(): string | null {
    if (this.modo.enviando()) return this.operacao();
    const escolhido = this.escolhido();
    if (escolhido === '') return 'Escolha um modo para confirmar.';
    const vigente = this.modo.vigente()?.modo;
    const jaVale = vigente?.definida === true && vigente.forma.codigo === escolhido;
    return jaVale ? 'O modo escolhido já está em vigor.' : null;
  }

  /** Abre sem escolha quando o modo não foi definido: confirmar «Manual» é uma decisão. */
  private recomecar(): void {
    const vigente = this.modo.vigente()?.modo;
    this.escolhido.set(vigente?.definida ? vigente.forma.codigo : '');
    this.situacao.set(null);
    this.recusaDoEnvio.set(null);
  }

  private concluir(desfecho: DesfechoDaDefinicao): void {
    if (desfecho.tipo === 'gravado' || desfecho.tipo === 'ja-em-vigor')
      return this.encerrar(
        mensagemDoSucesso(
          desfecho.tipo,
          this.modo.vigente()?.modo.forma.rotulo ?? '',
          this.modo.vigente()?.modo.forma.codigo,
        ),
      );
    if (desfecho.tipo === 'recusado') this.recusaDoEnvio.set(desfecho);
    else this.situacao.set(desfecho);
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private encerrar(mensagem: string): void {
    this.notificacoes.success(mensagem);
    this.aberto.set(false);
  }
}
