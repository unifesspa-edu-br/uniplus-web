import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CampoDeDataEHoraComponent, ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';

import type { CampoDaSessao, ErrosDaSessao, FormularioDaSessao } from './campos-da-sessao';

const LINKS = [
  { campo: 'linkDaEntrevista', rotulo: 'Link da entrevista' },
  { campo: 'linkDaDiscussao', rotulo: 'Link da discussão' },
] as const;

const AJUDA_DOS_LINKS = 'Começa com https://. Pode ficar em branco e ser informado depois.';

/** O que não se pode mudar, com o motivo que a API deu. */
export interface Bloqueios {
  readonly dados?: string;
  readonly linkDaEntrevista?: string;
}

let semente = 0;

/** Período e local, na presencial, ou período e links, na videoconferência. */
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
  readonly ajudaDoInicio = input('Hora de Belém.');
  readonly ajudaDosLinks = input<Partial<Record<CampoDaSessao, string>>>({});
  readonly bloqueios = input<Bloqueios>({});

  protected readonly links = LINKS;
  private readonly prefixo = `sel-campo-da-sessao-${++semente}`;

  protected idDe(campo: CampoDaSessao, parte: 'erro' | 'ajuda'): string {
    return `${this.prefixo}-${campo}-${parte}`;
  }

  protected ajudaDe(campo: CampoDaSessao): string {
    return this.ajudaDosLinks()[campo] ?? AJUDA_DOS_LINKS;
  }

  protected bloqueioDo(campo: CampoDaSessao): string | undefined {
    return campo === 'linkDaEntrevista' ? this.bloqueios().linkDaEntrevista : undefined;
  }

  protected instanteDe(campo: 'inicio' | 'termino'): string {
    return instanteLegivel(this.formulario().controls[campo].value);
  }
}
