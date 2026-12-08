import { NgTemplateOutlet } from '@angular/common';
import { RolagemFocavelDirective } from '@uniplus/shared-ui/components';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { segmentosDoPonteiro } from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import { idDoPonteiro, apresentarDocumento } from './apresentacao-do-documento';
import type { EsquemasDoDocumento } from '@uniplus/shared-data/selecao';

let sequenciaDaVisualizacao = 0;

@Component({
  selector: 'sel-visualizacao-do-documento',
  standalone: true,
  imports: [NgTemplateOutlet, RolagemFocavelDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visualizacao-do-documento.component.html',
  host: { class: 'visualizacao-do-documento' },
})
export class VisualizacaoDoDocumentoComponent {
  readonly documento = input.required<DocumentoDaConfiguracao>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly esquemas = input.required<EsquemasDoDocumento>();
  protected readonly prefixo = `visualizacao-${++sequenciaDaVisualizacao}-`;
  protected readonly itens = computed(() => apresentarDocumento(this.documento(), this.esquemas()));

  focarPonto(ponteiro: string): void {
    if (!segmentosDoPonteiro(ponteiro).lido) return;
    const alvo = this.host.nativeElement.querySelector<HTMLElement>(
      `[id="${this.prefixo}${idDoPonteiro(ponteiro)}"]`,
    );
    if (!alvo) return;
    let superior = alvo.parentElement;
    while (superior) {
      if (superior instanceof HTMLDetailsElement) superior.open = true;
      superior = superior.parentElement;
    }
    alvo.focus();
  }
}
