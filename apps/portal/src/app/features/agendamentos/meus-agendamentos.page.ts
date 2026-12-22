import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

/** Sem consulta às sessões, o texto não pode afirmar que a pessoa não tem agendamento. */
@Component({
  selector: 'ptl-meus-agendamentos-page',
  standalone: true,
  imports: [PageHeaderComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header
      heading="Meus agendamentos"
      description="As sessões das bancas aparecem nesta página quando forem marcadas."
    />
    <p>A convocação é publicada na página do processo seletivo.</p>
    <p><a routerLink="/processos">Ver os processos seletivos</a></p>
  `,
})
export class MeusAgendamentosPage {}
