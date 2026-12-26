import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** O `id` que os botões de baixar citam como descrição. */
export const ID_DE_COMO_ASSINAR = 'resultado-como-assinar';

/** Como assinar o arquivo gerado, e quem assina quando o sistema sabe. */
@Component({
  selector: 'sel-orientacao-para-assinar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './orientacao-para-assinar.component.html',
  styleUrl: './orientacao-para-assinar.component.css',
})
export class OrientacaoParaAssinarComponent {
  /** Os nomes na ordem em que assinam; vazio quando o sistema não os informa. */
  readonly assinantes = input<readonly string[]>([]);

  protected readonly id = ID_DE_COMO_ASSINAR;
}
