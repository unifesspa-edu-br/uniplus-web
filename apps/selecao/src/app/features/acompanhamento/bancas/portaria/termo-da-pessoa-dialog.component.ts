import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  type LocalDaPortaria,
  type PessoaDaPortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import { CampoDoTermoComponent } from './campo-do-termo.component';
import { pedeReleitura, recusouCom } from './inclusao-da-pessoa';
import type { RetidoDoTermo } from './pedidos-da-portaria';
import { termoAssinado } from './termo-assinado';
import { RECUSAS_DA_PORTARIA, textoDaRespostaIncerta } from './textos-da-portaria';

const CAMPO_DA_RECUSA = { termo_invalido: 'arquivo' };

let semente = 0;

/** Envia o termo de quem está sem ele ou teve o anterior recusado. */
@Component({
  selector: 'sel-termo-da-pessoa-dialog',
  imports: [
    CampoDoTermoComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './termo-da-pessoa-dialog.component.html',
  styleUrl: './portarias.css',
})
export class TermoDaPessoaDialogComponent {
  readonly portaria = input.required<LocalDaPortaria>();
  readonly pessoa = input.required<PessoaDaPortariaDto>();
  readonly fechar = output<void>();
  readonly atualizar = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly termo = termoAssinado();
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-termo-da-pessoa-${++semente}`;
  protected readonly textoIncerto = computed(() =>
    textoDaRespostaIncerta(this.recusaDaTela(), this.termo.recusa()),
  );
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  protected readonly pedido = computed<PedidoIncerto<RetidoDoTermo>>(
    () => this.envios.daPortaria(this.portaria()).daPessoa(this.pessoa().id).termo,
  );
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly ocupado = computed(() => this.termo.enviando() || this.envio().enviando());
  private readonly recusaDaTela = computed(() => this.envio().recusa() ?? this.termo.recusa());
  protected readonly recusa = computed(() =>
    recusaVista(this.recusaDaTela(), CAMPO_DA_RECUSA, RECUSAS_DA_PORTARIA),
  );

  constructor() {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => this.iniciar(pedido));
    });
    effect(() => {
      if (this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected cancelar(): void {
    if (!this.ocupado()) this.fechar.emit();
  }

  protected async enviarTermo(): Promise<void> {
    if (this.ocupado()) return;
    const retido = this.pedido().retido();
    if (retido !== null) return this.enviar(retido);
    this.conferido.set(true);
    if (!this.termo.pronto()) return this.focarARecusa();
    this.esquecerRecusasDaTentativaAnterior();
    const pedido = this.pedido();
    const aindaVale = () => !this.destroyRef.destroyed && this.pedido() === pedido;
    const termo = await this.termo.obter(this.portaria(), aindaVale);
    if (termo !== undefined) await this.enviar({ termo, nome: this.pessoa().nome });
    else if (aindaVale()) this.focarARecusa();
  }

  private esquecerRecusasDaTentativaAnterior(): void {
    if (this.pedido().retido() !== null) return;
    this.envio().recomecar();
    this.termo.esquecerRecusa();
  }

  private async enviar(retido: RetidoDoTermo): Promise<void> {
    const pedido = this.pedido();
    const pessoa = { ...this.portaria(), pessoaId: this.pessoa().id };
    const aceito = await pedido.enviar(retido, retido.termo, (contexto) =>
      this.api.substituirTermo(pessoa, retido.termo, contexto),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else this.tratarRecusa();
  }

  private tratarRecusa(): void {
    const recusa = this.envio().recusa();
    if (recusouCom(recusa, 'termo_invalido')) this.termo.esquecerEnvio();
    if (pedeReleitura(recusa)) this.atualizar.emit();
    this.focarARecusa();
  }

  private concluir(): void {
    this.notificacoes.success('Termo enviado para verificação');
    this.atualizar.emit();
    this.fechar.emit();
  }

  private focarARecusa(): void {
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(pedido: PedidoIncerto<RetidoDoTermo>): void {
    pedido.reabrir(
      (retido) => this.termo.restaurar(retido.termo),
      () => this.termo.limpar(),
    );
    this.conferido.set(false);
  }
}
