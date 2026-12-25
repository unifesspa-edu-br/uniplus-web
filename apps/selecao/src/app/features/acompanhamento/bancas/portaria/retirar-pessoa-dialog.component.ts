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
import { pedeReleitura } from './inclusao-da-pessoa';
import { TEXTO_DA_RESPOSTA_INCERTA } from '../recusas-da-composicao';
import type { RetidoDaRetirada } from './pedidos-da-portaria';
import { RECUSAS_DA_PORTARIA } from './textos-da-portaria';

let semente = 0;

/** Confirma a retirada de uma pessoa da portaria. Com banca em aberto, a API diz quais são. */
@Component({
  selector: 'sel-retirar-pessoa-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './retirar-pessoa-dialog.component.html',
})
export class RetirarPessoaDialogComponent {
  readonly portaria = input.required<LocalDaPortaria>();
  readonly numeroDaPortaria = input.required<string>();
  readonly pessoa = input.required<PessoaDaPortariaDto>();
  readonly fechar = output<void>();
  readonly atualizar = output<void>();
  /** A pessoa saiu: o botão que abriu a janela deixa de existir. */
  readonly retirada = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly idDoCorpo = `sel-retirar-pessoa-${++semente}`;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly pedido = computed<PedidoIncerto<RetidoDaRetirada>>(
    () => this.envios.daPortaria(this.portaria()).daPessoa(this.pessoa().id).retirada,
  );
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), {}, RECUSAS_DA_PORTARIA),
  );

  constructor() {
    effect(() => {
      const pedido = this.pedido();
      untracked(() =>
        pedido.reabrir(
          () => undefined,
          () => undefined,
        ),
      );
    });
    effect(() => {
      if (this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.fechar.emit();
  }

  protected async retirar(): Promise<void> {
    const pedido = this.pedido();
    if (pedido.envio.enviando()) return;
    const pessoa = { ...this.portaria(), pessoaId: this.pessoa().id };
    const retido = pedido.retido() ?? { nome: this.pessoa().nome };
    const aceito = await pedido.enviar(retido, null, (contexto) =>
      this.api.retirarPessoa(pessoa, contexto),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else this.tratarRecusa();
  }

  private tratarRecusa(): void {
    if (pedeReleitura(this.envio().recusa())) this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Pessoa retirada da portaria');
    this.atualizar.emit();
    this.retirada.emit();
    this.fechar.emit();
  }
}
