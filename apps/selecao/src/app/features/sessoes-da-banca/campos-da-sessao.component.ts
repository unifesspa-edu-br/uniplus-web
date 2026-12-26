import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CampoDeDataEHoraComponent } from '@uniplus/shared-ui/components';

import type { CampoDaSessao, ErrosDaSessao, FormularioDaSessao } from './campos-da-sessao';

const LINKS = [
  { campo: 'linkDaEntrevista', rotulo: 'Link da entrevista' },
  { campo: 'linkDaDiscussao', rotulo: 'Link da discussão' },
] as const;

let semente = 0;

/** Período e local, na presencial, ou período e links, na videoconferência. */
@Component({
  selector: 'sel-campos-da-sessao',
  standalone: true,
  imports: [ReactiveFormsModule, CampoDeDataEHoraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campos-da-sessao.component.html',
})
export class CamposDaSessaoComponent {
  readonly formulario = input.required<FormularioDaSessao>();
  readonly presencial = input.required<boolean>();
  readonly erros = input<ErrosDaSessao>({});
  readonly ajudaDoInicio = input('Hora de Belém.');

  protected readonly links = LINKS;
  private readonly prefixo = `sel-campo-da-sessao-${++semente}`;

  protected idDe(campo: CampoDaSessao, parte: 'erro' | 'ajuda'): string {
    return `${this.prefixo}-${campo}-${parte}`;
  }
}
