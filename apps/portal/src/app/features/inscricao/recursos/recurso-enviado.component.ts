import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { IdentificacaoDoRecurso } from '@uniplus/shared-data/selecao';
import { caminhoDaVersao } from './caminhos-do-recurso';

@Component({
  selector: 'ptl-recurso-enviado',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recurso-enviado.component.html',
})
export class RecursoEnviadoComponent {
  readonly identificacao = input.required<IdentificacaoDoRecurso>();
  readonly versao = input.required<number>();
  protected readonly caminho = computed(() => caminhoDaVersao(this.identificacao(), this.versao()));
}
