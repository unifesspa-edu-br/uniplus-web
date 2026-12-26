import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CampoDeDataEHoraComponent } from '@uniplus/shared-ui/components';

import type { ErrosDaSessao, FormularioDaSessao } from './campos-da-sessao';

let semente = 0;

/** Período e, na presencial, o local. */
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
  /** Ao agendar, o local em branco deixa valer o que já está definido para a banca. */
  readonly localObrigatorio = input(true);
  readonly ajudaDoInicio = input('Hora de Belém.');

  private readonly numero = ++semente;
  protected readonly idDoErroDoLocal = `sel-erro-do-local-${this.numero}`;
  protected readonly idDaAjudaDoLocal = `sel-ajuda-do-local-${this.numero}`;

  protected descricaoDoLocal(): string | null {
    if (this.erros().local) return this.idDoErroDoLocal;
    return this.localObrigatorio() ? null : this.idDaAjudaDoLocal;
  }
}
