import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import type { LinhaDoCadastro } from './linha-do-cadastro';

@Component({
  selector: 'sel-tabela-dos-cadastros',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-dos-cadastros.component.html',
})
export class TabelaDosCadastrosComponent {
  readonly linhas = input.required<readonly LinhaDoCadastro[]>();
  /** `id` do texto que impede assumir qualquer cadastro agora; nulo quando não há. */
  readonly idDoImpedimentoGeral = input.required<string | null>();
  readonly assumir = output<LinhaDoCadastro>();

  protected idDoMotivo(linha: LinhaDoCadastro): string | null {
    const daLinha = linha.impedimento ? `impedimento-${linha.avaliacaoId}` : null;
    return this.idDoImpedimentoGeral() ?? daLinha;
  }

  protected pedirParaAssumir(linha: LinhaDoCadastro): void {
    const indisponivel = this.idDoMotivo(linha) !== null;
    if (!indisponivel) this.assumir.emit(linha);
  }
}
