import { ChangeDetectionStrategy, Component, forwardRef, input } from '@angular/core';
import { TrechoDoTexto } from '../leitura/blocos-do-texto';
import { enderecoPermitido } from '../leitura/endereco-permitido';

@Component({
  selector: 'ui-trechos-do-texto',
  standalone: true,
  imports: [forwardRef(() => TrechosDoTextoComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (trecho of trechos(); track $index) {
    @switch (trecho.tipo) {
      @case ('texto') {
        <ng-container>{{ trecho.texto }}</ng-container>
      }
      @case ('naoAceito') {
        <ng-container>{{ trecho.texto }}</ng-container>
      }
      @case ('enfase') {
        <em><ui-trechos-do-texto [trechos]="trecho.trechos" /></em>
      }
      @case ('enfaseForte') {
        <strong><ui-trechos-do-texto [trechos]="trecho.trechos" /></strong>
      }
      @case ('quebraDeLinha') {
        <br />
      }
      @case ('link') {
        @if (enderecoPermitido(trecho.endereco)) {
          <a
            [href]="trecho.endereco"
            [attr.target]="externo(trecho.endereco) ? '_blank' : null"
            [attr.rel]="externo(trecho.endereco) ? 'noopener noreferrer' : null"
          >
            <ui-trechos-do-texto [trechos]="trecho.trechos" />
            @if (externo(trecho.endereco)) {
              <span class="sr-only"> (abre em nova aba)</span>
            }
          </a>
        } @else {
          <ui-trechos-do-texto [trechos]="trecho.trechos" />
        }
      }
    }
  }`,
})
export class TrechosDoTextoComponent {
  readonly trechos = input.required<TrechoDoTexto[]>();
  protected readonly enderecoPermitido = enderecoPermitido;
  protected externo(endereco: string): boolean {
    return /^https?:/i.test(endereco);
  }
}
