import type { ItemDeVocabulario } from '@uniplus/shared-data/configuracao';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import type { DescritivoForm } from './dado-candidato-edicao-form';
import { ROTULO_DO_COMPONENTE_PADRAO } from './dado-candidato.regras';
import { bloquearEnvio } from './bloquear-envio';
import { comOpcaoAtual, lerVocabularioDoDado } from './vocabulario-do-dado';
import {
  FalhaDeLeituraDoCampoComponent,
  IndicadorDaLeituraDirective,
} from '@uniplus/shared-ui/components';

/** Nome, descrição e componente de exibição do dado: o que todo dado deixa alterar. */
@Component({
  selector: 'cfg-dado-descritivo',
  imports: [ReactiveFormsModule, FalhaDeLeituraDoCampoComponent, IndicadorDaLeituraDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-descritivo.component.html',
  styleUrl: './dado-edicao.css',
})
export class DadoDescritivoComponent {
  readonly form = input.required<DescritivoForm>();
  /** Há escrita em curso ou o dado recarregado ainda não chegou. */
  readonly bloqueado = input.required<boolean>();
  /** O componente já gravado no dado; segue visível se a lista de componentes não chegou. */
  readonly componenteAtual = input<ItemDeVocabulario | null>(null);
  readonly salvar = output<void>();
  protected readonly comOpcaoAtual = comOpcaoAtual;

  protected readonly componentes = lerVocabularioDoDado(
    'componentes-de-exibicao',
    'os componentes de exibição',
    'cfg-dado-ed-componente',
  );
  protected readonly rotuloDoPadrao = ROTULO_DO_COMPONENTE_PADRAO;

  protected erroDoCampo(campo: keyof DescritivoForm['controls']): string | null {
    return mensagemDeErroDoControle(this.form().controls[campo]);
  }

  protected aoClicarEmSalvar(evento: Event): void {
    bloquearEnvio(evento, this.bloqueado());
  }
}
