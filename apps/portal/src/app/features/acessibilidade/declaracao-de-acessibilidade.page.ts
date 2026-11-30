import { ChangeDetectionStrategy, Component } from '@angular/core';

const DATA_DA_AVALIACAO_DE_ACESSIBILIDADE = '2 de dezembro de 2026';

@Component({
  selector: 'ptl-declaracao-de-acessibilidade-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './declaracao-de-acessibilidade.page.css',
  templateUrl: './declaracao-de-acessibilidade.page.html',
})
export class DeclaracaoDeAcessibilidadePage {
  protected readonly dataDaAvaliacao = DATA_DA_AVALIACAO_DE_ACESSIBILIDADE;
}
