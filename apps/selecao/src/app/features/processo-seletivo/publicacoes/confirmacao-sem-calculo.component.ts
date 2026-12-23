import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { idsDeDescricao } from '@uniplus/shared-utils';

/**
 * A confirmação de quem publica um resultado que o sistema não sabe calcular. É um controle do
 * formulário que hospeda o componente.
 */
@Component({
  selector: 'sel-confirmacao-sem-calculo',
  imports: [ReactiveFormsModule],
  templateUrl: './confirmacao-sem-calculo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    'aria-labelledby': 'pub-sem-calculo-titulo',
    '[attr.aria-describedby]': 'descritoPor()',
  },
})
export class ConfirmacaoSemCalculoComponent {
  /** Por que não há cálculo, nas palavras da API. */
  readonly motivos = input.required<readonly string[]>();
  readonly confirmacao = input.required<FormControl<boolean>>();
  /** A mensagem de erro da confirmação; `null` quando ela não tem erro a mostrar. */
  readonly erro = input<string | null>(null);
  /** O identificador do texto que descreve a seção enquanto a publicação corre. */
  readonly descritoPor = input<string | null>(null);

  protected readonly descricaoDaCaixa = computed(() =>
    idsDeDescricao(
      'pub-sem-calculo-dica',
      this.motivos().length > 0 ? 'pub-sem-calculo-motivos' : null,
      this.erro() ? 'pub-sem-calculo-erro' : null,
    ),
  );
}
