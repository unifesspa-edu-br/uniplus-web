import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RespostaExibidaComponent } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { AlertComponent } from '@uniplus/shared-ui/components';

import type { FormularioCarregado } from '../formulario/formularios-da-inscricao';
import type { Operacao } from '../formulario/gravacao-da-inscricao.tipo';
import { orientacaoDoAviso } from '../formulario/orientacao-do-aviso-de-edicao';
import type { ContextoDaReaplicacao } from '../formulario/reaplicacao-do-formulario';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import {
  valorGravadoDoAviso,
  valoresDoGrupoDoAviso,
} from '../formulario/valores-do-aviso-de-edicao';

/** O que conferir antes de gravar de novo, quando o formulário mudou depois que a pessoa o abriu. */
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
  /** O que ainda se pode gravar; nulo com o prazo encerrado. */
  readonly proximoPasso = input.required<'salvar' | 'enviar' | null>();
  /** O que a pessoa pediu e a mudança impediu; nulo quando ela só enviou ou removeu um documento. */
  readonly operacao = input.required<Operacao | null>();
  readonly irAoAviso = output<AvisoDeEdicao>();

  protected readonly motivo = computed(() => motivoDaAtualizacao(this.operacao()));
  protected readonly orientacao = computed(() => {
    const mantido =
      this.avisos().naoReaplicadas.length > 0
        ? 'O restante do que você digitou continua na tela.'
        : 'O que você digitou continua na tela.';
    const passo = this.proximoPasso();
    return passo === null
      ? mantido
      : `${mantido} Confira suas respostas e ${this.pedidoDeGravar(passo)}.`;
  });
  protected readonly orientacaoDoAviso = orientacaoDoAviso;

  private pedidoDeGravar(passo: 'salvar' | 'enviar'): string {
    if (this.operacao() === 'enviando' || passo === 'enviar') return 'envie de novo';
    return this.operacao() === 'salvando' ? 'salve de novo' : 'salve o rascunho';
  }

  protected registroGravado(aviso: AvisoDeEdicao) {
    return valoresDoGrupoDoAviso(aviso, [this.formulario()]);
  }

  protected respostaGravada(aviso: AvisoDeEdicao) {
    return valorGravadoDoAviso(aviso, [this.formulario()], []);
  }
}

function motivoDaAtualizacao(operacao: Operacao | null): string {
  switch (operacao) {
    case 'salvando':
      return 'O rascunho não foi salvo, porque o formulário mudou depois que você o abriu.';
    case 'enviando':
      return 'O envio não foi feito, porque o formulário mudou depois que você o abriu.';
    case null:
      return 'O formulário mudou em outra janela ou aparelho depois que você o abriu.';
  }
}
