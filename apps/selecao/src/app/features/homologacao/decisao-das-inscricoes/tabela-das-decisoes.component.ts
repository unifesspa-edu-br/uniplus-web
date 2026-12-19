import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent, TagComponent } from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import type { LinhaDaDecisao } from './linha-da-decisao';

@Component({
  selector: 'sel-tabela-das-decisoes',
  standalone: true,
  imports: [RouterLink, EmptyStateComponent, TagComponent, DateBrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-decisoes.component.html',
  styleUrl: './tabela-das-decisoes.component.css',
})
export class TabelaDasDecisoesComponent {
  readonly linhas = input.required<readonly LinhaDaDecisao[]>();
  readonly carregando = input.required<boolean>();
  readonly podeAgir = input.required<boolean>();
  readonly resultadoPublicado = input(false);
  readonly linkDasNotasDoEnem = input.required<readonly string[] | null>();
  readonly deferir = output<LinhaDaDecisao>();
  readonly indeferir = output<LinhaDaDecisao>();

  protected aoDeferir(linha: LinhaDaDecisao): void {
    if (linha.podeDeferir) this.deferir.emit(linha);
  }
}
