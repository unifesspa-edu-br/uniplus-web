import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { DocumentoADecidir } from './documento-a-decidir';
import { ItensDeDadosDeclaradosComponent } from './itens-de-dados-declarados.component';

/** O que quem avalia compara com o documento: o CPF de quem ele é e os dados que ele comprova. */
@Component({
  selector: 'sel-dados-para-conferir',
  standalone: true,
  imports: [ItensDeDadosDeclaradosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (documento().cpfDoDono; as dono) {
      <p>CPF de {{ dono.nome }}: {{ dono.cpf }}</p>
    }
    @if (documento().dadosComprovados.length > 0) {
      <div class="form-grid form-grid--1col">
        <p>Dados que este documento comprova</p>
        <sel-itens-de-dados-declarados
          [itens]="documento().dadosComprovados"
          textoSemResposta="Não informado"
        />
      </div>
    }
  `,
})
export class DadosParaConferirComponent {
  readonly documento = input.required<Pick<DocumentoADecidir, 'cpfDoDono' | 'dadosComprovados'>>();
}
