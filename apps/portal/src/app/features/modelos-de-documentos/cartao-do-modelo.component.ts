import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CardComponent, TagComponent } from '@uniplus/shared-ui/components';
import type { ModeloNaLista } from './modelos-na-lista';

@Component({
  selector: 'ptl-cartao-do-modelo',
  standalone: true,
  imports: [CardComponent, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card>
      <h2 class="card__title">{{ modelo().nome }}</h2>
      @if (modelo().descricao) {
        <p class="card__desc">{{ modelo().descricao }}</p>
      }
      <div>
        <ui-tag variant="neutral"
          ><span class="sr-only">Tipo de documento: </span>{{ modelo().tipoDeDocumento }}</ui-tag
        >
      </div>
      <ul class="cartao-com-arquivos__lista" role="list">
        @for (arquivo of modelo().arquivos; track arquivo.idDoTamanho) {
          <li class="cartao-com-arquivos__arquivo">
            <a
              class="btn btn--secondary btn--quebrar-linha"
              [href]="arquivo.endereco"
              [attr.aria-describedby]="arquivo.idDoTamanho"
            >
              Baixar {{ arquivo.formato }}
              <span class="sr-only">{{ modelo().complementoDoLink }}</span>
            </a>
            <span class="cartao-com-arquivos__tamanho" [id]="arquivo.idDoTamanho">{{
              arquivo.tamanho
            }}</span>
          </li>
        }
      </ul>
    </ui-card>
  `,
})
export class CartaoDoModeloComponent {
  readonly modelo = input.required<ModeloNaLista>();
}
