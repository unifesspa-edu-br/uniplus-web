import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { PropostaDaChamadaDto } from '@uniplus/shared-data/ingresso';
import {
  AlertComponent,
  CampoDeDataEHoraComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';

import { AtoDaChamadaComponent } from './ato-da-chamada.component';
import type { PublicacaoDaChamada } from './publicacao-da-chamada';

/** O período de envio da chamada conferida e o pedido de publicá-la, que ainda se confirma. */
@Component({
  selector: 'ing-periodo-do-envio',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    AtoDaChamadaComponent,
    CampoDeDataEHoraComponent,
    RecusaDoCampoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './periodo-do-envio.component.html',
})
export class PeriodoDoEnvioComponent {
  readonly publicacao = input.required<PublicacaoDaChamada>();
  readonly proposta = input.required<PropostaDaChamadaDto>();

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected conferir(): void {
    this.publicacao().conferir(this.proposta());
    if (this.publicacao().aConfirmar() === null) this.focarOCampoEmFalta();
  }

  private focarOCampoEmFalta(): void {
    const emFalta = () =>
      this.elemento.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
    afterNextRender(() => emFalta()?.focus(), { injector: this.injector });
  }
}
