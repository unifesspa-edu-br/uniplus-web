import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ItemDoComprovanteDto } from '@uniplus/shared-data/selecao';
import {
  RespostaExibidaComponent,
  valorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';

/** As respostas de um trecho do comprovante, na ordem e com o rótulo que a API devolve. */
@Component({
  selector: 'insc-itens-do-comprovante',
  standalone: true,
  imports: [DadoDirective, ListaDeDadosComponent, RespostaExibidaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-lista-de-dados [colunas]="colunas()">
      @for (resposta of respostas(); track $index) {
        <ng-template uiDado [rotulo]="resposta.rotulo">
          <insc-resposta-exibida
            [exibido]="resposta.exibido"
            [seVazio]="seVazio()"
            [style.white-space]="preservarLinhas() ? 'pre-wrap' : null"
          />
        </ng-template>
      }
    </ui-lista-de-dados>
  `,
  styles: ':host { display: block; }',
})
export class ItensDoComprovanteComponent {
  readonly itens = input.required<readonly ItemDoComprovanteDto[]>();
  readonly colunas = input<1 | 2>(2);
  readonly seVazio = input('Não informado');
  readonly preservarLinhas = input(false);

  protected readonly respostas = computed(() =>
    this.itens().map((item) => ({
      rotulo: item.rotulo,
      exibido: valorExibido(item.tipo.codigo, item.valor, item.componente.codigo),
    })),
  );
}
