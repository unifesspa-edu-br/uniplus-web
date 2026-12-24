import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import type { TextoDigitado } from './estado-do-parecer';

/** O que a pessoa digitou e a tela já não consegue enviar. */
@Component({
  selector: 'sel-texto-nao-registrado',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (temTexto()) {
      <section class="form-grid form-grid--1col">
        <h2>O que você digitou e não foi registrado</h2>
        <p>Copie o que quiser guardar: ao sair desta tela o texto se perde.</p>
        @for (texto of textos(); track $index) {
          <ui-valor-em-consulta
            [rotulo]="'Texto da decisão ' + ($index + 1)"
            [valor]="texto.texto"
          />
          @if (texto.itensDoEdital.length > 0) {
            <ui-valor-em-consulta
              [rotulo]="'Itens do edital da decisão ' + ($index + 1)"
              [valor]="texto.itensDoEdital"
            />
          }
        }
        @if (textoDoAceite()) {
          <ui-valor-em-consulta rotulo="Justificativa do aceite" [valor]="textoDoAceite()" />
        }
      </section>
    }
  `,
})
export class TextoNaoRegistradoComponent {
  readonly textos = input.required<readonly TextoDigitado[]>();
  readonly textoDoAceite = input('');
  protected readonly temTexto = computed(
    () => this.textos().length > 0 || this.textoDoAceite() !== '',
  );
}
