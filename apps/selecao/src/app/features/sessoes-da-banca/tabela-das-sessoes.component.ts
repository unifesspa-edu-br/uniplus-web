import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { AcoesDaSessaoComponent } from './acoes-da-sessao.component';
import { TITULO_DA_IDENTIFICACAO } from './identificacao-da-pessoa';
import type { LinhaDaSessao } from './linha-da-sessao';
import { LocalDaSessaoComponent } from './local-da-sessao.component';
import { ParticipantesDaSessaoComponent } from './participantes-da-sessao.component';
import { SalasDaSessaoComponent } from './salas-da-sessao.component';

@Component({
  selector: 'sel-tabela-das-sessoes',
  standalone: true,
  imports: [
    AcoesDaSessaoComponent,
    LocalDaSessaoComponent,
    ParticipantesDaSessaoComponent,
    SalasDaSessaoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-sessoes.component.html',
})
export class TabelaDasSessoesComponent {
  readonly linhas = input.required<readonly LinhaDaSessao[]>();
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly podeAbrirLinks = input(false);
  readonly podeAgendar = input(false);
  protected readonly temAcoes = computed(
    () =>
      this.podeAgendar() ||
      this.linhas().some(
        ({ sessao }) =>
          !!sessao.registrarPresenca ||
          !!sessao.acoes?.tentarSalasDeNovo?.permitida ||
          !!sessao.acoes?.informarLinkDaEntrevista?.permitida ||
          !!sessao.acoes?.informarLinkDaDiscussao?.permitida,
      ),
  );
  /** A sala de uma sessão da lista não foi encontrada. */
  readonly sessaoNaoEncontrada = output<void>();
  protected readonly tituloDaIdentificacao = TITULO_DA_IDENTIFICACAO;
}
