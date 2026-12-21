import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';

import { ErroDoCampoComponent } from './erro-do-campo.component';
import { ROTULO_DO_CAMPO } from './recusas-da-criacao';
import { GravacaoDaIdentificacao } from './servicos/gravacao-da-identificacao.service';

/** O endereço público do certame no portal, editável enquanto o processo for rascunho. */
@Component({
  selector: 'sel-identificador-legivel',
  imports: [ValorLegivelDirective, ReactiveFormsModule, ErroDoCampoComponent],
  templateUrl: './identificador-legivel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class IdentificadorLegivelComponent {
  protected readonly rotulo = ROTULO_DO_CAMPO;
  protected readonly gravacao = inject(GravacaoDaIdentificacao);

  readonly controle = input.required<FormControl<string>>();
  readonly invalido = input.required<boolean>();
}
