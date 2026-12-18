import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TagComponent } from '@uniplus/shared-ui/components';
import {
  COBERTURA_NAO_DECLARADA,
  COBERTURA_NAO_USADA,
  CoberturaDoCalendario,
  periodoLegivel,
} from './cobertura-do-calendario';

@Component({
  selector: 'cfg-cobertura-do-calendario',
  standalone: true,
  imports: [TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cobertura-do-calendario.component.html',
})
export class CoberturaDoCalendarioComponent {
  readonly cobertura = input.required<CoberturaDoCalendario | null>();
  protected readonly periodo = computed(() => {
    const cobertura = this.cobertura();
    return cobertura ? periodoLegivel(cobertura) : null;
  });
  protected readonly coberturaNaoDeclarada = COBERTURA_NAO_DECLARADA;
  protected readonly coberturaNaoUsada = COBERTURA_NAO_USADA;
}
