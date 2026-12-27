import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import type { LinhaDoCadastro } from './linha-do-cadastro';
import { MAXIMO_DE_MARCADOS } from './marcacao-de-cadastros';

@Component({
  selector: 'sel-tabela-dos-cadastros',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-dos-cadastros.component.html',
})
export class TabelaDosCadastrosComponent {
  readonly linhas = input.required<readonly LinhaDoCadastro[]>();
  readonly rotaDaBanca = input.required<readonly string[]>();
  /** O que a tabela lista, para o leitor de tela. */
  readonly nome = input('Cadastros para análise documental');
  /** `id` do texto que impede assumir qualquer cadastro agora; nulo quando não há. */
  readonly idDoImpedimentoGeral = input.required<string | null>();
  readonly assumir = output<LinhaDoCadastro>();
  /** Só quem conduz a banca marca cadastros para atribuir. */
  readonly podeMarcar = input(false);
  readonly marcados = input<ReadonlySet<string>>(new Set());
  /** Já há o máximo de marcados: só dá para desmarcar. */
  readonly marcacaoCheia = input(false);
  readonly alternarMarcacao = output<string>();
  protected readonly maximo = MAXIMO_DE_MARCADOS;
  protected readonly idDoMaximo = 'maximo-de-cadastros-marcados';

  protected idDoMotivo(linha: LinhaDoCadastro): string | null {
    const daLinha = linha.impedimento ? `impedimento-${linha.avaliacaoId}` : null;
    return this.idDoImpedimentoGeral() ?? daLinha;
  }

  protected foraDoMaximo(linha: LinhaDoCadastro): boolean {
    return this.marcacaoCheia() && !this.marcados().has(linha.avaliacaoId);
  }

  protected conferirMaximo(evento: Event, linha: LinhaDoCadastro): void {
    if (this.foraDoMaximo(linha)) evento.preventDefault();
  }

  protected pedirParaAssumir(linha: LinhaDoCadastro): void {
    const indisponivel = this.idDoMotivo(linha) !== null;
    if (!indisponivel) this.assumir.emit(linha);
  }
}
