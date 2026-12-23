import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RespostaExibidaComponent } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { AlertComponent } from '@uniplus/shared-ui/components';

import type { FormularioCarregado } from '../formulario/formularios-da-inscricao';
import { orientacaoDoAviso } from '../formulario/orientacao-do-aviso-de-edicao';
import type { ContextoDaReaplicacao } from '../formulario/reaplicacao-do-formulario';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import {
  valorGravadoDoAviso,
  valoresDoGrupoDoAviso,
} from '../formulario/valores-do-aviso-de-edicao';

/** O que conferir antes de salvar de novo, quando o formulário mudou depois que a pessoa o abriu. */
@Component({
  selector: 'ptl-avisos-do-conflito',
  standalone: true,
  imports: [AlertComponent, RespostaExibidaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avisos-do-conflito.component.html',
})
export class AvisosDoConflitoComponent {
  readonly avisos = input.required<ContextoDaReaplicacao>();
  readonly formulario = input.required<FormularioCarregado>();
  readonly podeSalvar = input.required<boolean>();
  /** A pessoa pediu para salvar, e a mudança impediu; senão, ela só enviou ou removeu um documento. */
  readonly aoSalvar = input.required<boolean>();
  readonly irAoAviso = output<AvisoDeEdicao>();

  protected readonly motivo = computed(() =>
    this.aoSalvar()
      ? 'O rascunho não foi salvo, porque o formulário mudou depois que você o abriu.'
      : 'O formulário mudou em outra janela ou aparelho depois que você o abriu.',
  );
  protected readonly orientacao = computed(() => {
    const mantido =
      this.avisos().naoReaplicadas.length > 0
        ? 'O restante do que você digitou continua na tela.'
        : 'O que você digitou continua na tela.';
    return this.podeSalvar()
      ? `${mantido} Confira suas respostas e ${this.aoSalvar() ? 'salve de novo' : 'salve o rascunho'}.`
      : mantido;
  });
  protected readonly orientacaoDoAviso = orientacaoDoAviso;

  protected registroGravado(aviso: AvisoDeEdicao) {
    return valoresDoGrupoDoAviso(aviso, [this.formulario()]);
  }

  protected respostaGravada(aviso: AvisoDeEdicao) {
    return valorGravadoDoAviso(aviso, [this.formulario()], []);
  }
}
