import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { ChamadaPublicadaDto, FaseDeChamadas } from '@uniplus/shared-data/ingresso';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { formatarDataBr } from '@uniplus/shared-utils';

import type { PublicacaoDaChamada } from './publicacao-da-chamada';

/** A confirmação que publica: a chamada publicada não se edita. */
@Component({
  selector: 'ing-confirmar-publicacao-dialog',
  standalone: true,
  imports: [
    DateBrPipe,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmar-publicacao-dialog.component.html',
})
export class ConfirmarPublicacaoDialogComponent {
  readonly publicacao = input.required<PublicacaoDaChamada>();
  readonly fase = input.required<FaseDeChamadas>();
  readonly publicada = output<ChamadaPublicadaDto>();
  /** Os códigos das causas com que a API recusou. */
  readonly recusada = output<readonly string[]>();

  private readonly notificacoes = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');

  protected fechar(): void {
    const publicacao = this.publicacao();
    if (!publicacao.pedido.envio.enviando()) publicacao.aConfirmar.set(null);
  }

  protected async publicar(): Promise<void> {
    const publicacao = this.publicacao();
    const chamada = await publicacao.publicar(this.fase());
    if (this.destroyRef.destroyed) return;
    if (chamada) {
      this.notificacoes.success('Chamada publicada');
      this.publicada.emit(chamada);
      return;
    }
    const causas = publicacao.recusa();
    if (!causas.incerta) this.recusada.emit(causas.gerais.map(({ codigo }) => codigo));
  }
}
