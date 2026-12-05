import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EmptyStateComponent,
  FilterBarComponent,
  IconButtonComponent,
  PagerComponent,
  SpinnerComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { TermoConsentimentoResumoDto } from '@uniplus/shared-data/configuracao';

@Component({
  selector: 'cfg-termos-consentimento-lista',
  standalone: true,
  imports: [
    RouterLink,
    EmptyStateComponent,
    FilterBarComponent,
    PagerComponent,
    SpinnerComponent,
    TagComponent,
    IconButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './termos-consentimento-lista.component.html',
})
export class TermosConsentimentoListaComponent {
  readonly busca = input.required<string>();
  readonly loading = input.required<boolean>();
  readonly termosFiltrados = input.required<readonly TermoConsentimentoResumoDto[]>();
  readonly prevCursor = input.required<unknown>();
  readonly nextCursor = input.required<unknown>();
  readonly temFiltroAtivo = input.required<boolean>();
  readonly errorMessage = input.required<string | null>();
  readonly buscaAlterada = output<string>();
  readonly limpar = output<void>();
  readonly anterior = output<void>();
  readonly proximo = output<void>();
}
