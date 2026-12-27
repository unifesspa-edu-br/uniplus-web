import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CampoDeDataEHoraComponent, ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr, instanteDoCampo } from '@uniplus/shared-utils';

import type { ErrosDaSessao, FormularioDaSessao } from './campos-da-sessao';

let semente = 0;

/** Período e, na presencial, o local. */
@Component({
  selector: 'sel-campos-da-sessao',
  standalone: true,
  imports: [ReactiveFormsModule, CampoDeDataEHoraComponent, ValorEmConsultaComponent],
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
  readonly motivoDoHorario = input<string | null>(null);

  private readonly numero = ++semente;
  protected readonly idDoErroDoLocal = `sel-erro-do-local-${this.numero}`;
  protected readonly idDaAjudaDoLocal = `sel-ajuda-do-local-${this.numero}`;
  protected readonly idDoMotivoDoHorario = `sel-motivo-do-horario-${this.numero}`;

  protected horario(valor: string): string {
    return formatarDataBr(instanteDoCampo(valor) ?? '', 'datetime');
  }

  protected descricaoDoLocal(): string | null {
    if (this.erros().local) return this.idDoErroDoLocal;
    return this.localObrigatorio() ? null : this.idDaAjudaDoLocal;
  }
}
