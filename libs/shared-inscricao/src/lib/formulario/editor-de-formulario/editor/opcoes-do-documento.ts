import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'insc-opcoes-do-documento',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="editor-formulario__restricao">
      <p class="field__hint">
        A lista de documentos de identificação é única para todos os processos. Para solicitar outro
        documento, acrescente um campo ao formulário.
      </p>
      <ul class="u-list" aria-label="Documentos de identificação aceitos">
        <li>RG</li>
        <li>CIN</li>
      </ul>
    </div>
  `,
})
export class OpcoesDoDocumentoComponent {}
