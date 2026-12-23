import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AlertComponent, ConfirmDialogComponent } from '@uniplus/shared-ui/components';

import { EnvioDaConvocacao } from './envio-da-convocacao';
import { motivoParaNaoDesfazer } from './motivo-do-bloqueio';

/**
 * Os documentos que a pessoa acrescentou ou retirou depois de enviar o formulário, que ainda não valem,
 * e como desfazê-los. Mostrado enquanto a API diz que há mudança não enviada.
 */
@Component({
  selector: 'ptl-mudancas-nos-documentos',
  standalone: true,
  imports: [AlertComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mudancas-nos-documentos.component.html',
})
export class MudancasNosDocumentosComponent {
  private readonly envio = inject(EnvioDaConvocacao).envio;

  /** Há gravação, documento ou releitura em andamento. */
  readonly bloqueada = input.required<boolean>();
  /** A releitura do formulário falhou: não há operação para aguardar, e a saída é repetir a leitura. */
  readonly releituraFalhou = input.required<boolean>();
  /** A API respondeu, com ou sem sucesso: quem mostra este aviso vê na releitura se ele ainda vale. */
  readonly respondido = output<void>();

  protected readonly confirmando = signal(false);
  protected readonly desfazendo = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly espera = computed(() => this.bloqueada() && !this.desfazendo());
  protected readonly motivoDaEspera = computed(() => motivoParaNaoDesfazer(this.releituraFalhou()));

  protected pedirConfirmacao(): void {
    if (!this.bloqueada() && !this.desfazendo()) this.confirmando.set(true);
  }

  protected async desfazer(): Promise<void> {
    this.confirmando.set(false);
    const envio = this.envio();
    if (envio === null || this.bloqueada() || this.desfazendo()) return;
    this.erro.set(null);
    this.desfazendo.set(true);
    try {
      const desfecho = await envio.descartarAlteracoes();
      if (!desfecho.ok) this.erro.set(desfecho.mensagem);
      this.respondido.emit();
    } finally {
      this.desfazendo.set(false);
    }
  }
}
