import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ArquivosDoDocumentoComponent } from '../../comum-das-bancas/arquivos-do-documento.component';
import { CursosDaInscricaoNoCalculoComponent } from '../../comum-das-bancas/cursos-da-inscricao-no-calculo.component';
import type { leituraDoConteudo } from './leitura-do-conteudo';

@Component({
  selector: 'sel-resultado-contestado',
  standalone: true,
  imports: [CursosDaInscricaoNoCalculoComponent, ArquivosDoDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-contestado.component.html',
  styles: `
    .texto {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  `,
})
export class ResultadoContestadoComponent {
  readonly resultado =
    input.required<NonNullable<ReturnType<typeof leituraDoConteudo>['resultadoContestado']>>();
}
