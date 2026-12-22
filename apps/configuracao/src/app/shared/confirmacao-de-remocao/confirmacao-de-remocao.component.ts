import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { DialogComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

/** O cadastro que a confirmação nomeia: a frase de abertura, o nome em negrito e, se houver, o código. */
export interface ItemDaConfirmacao {
  readonly abertura: string;
  readonly nome: string;
  readonly codigo?: string;
}

export type FraseDaOperacao =
  | 'Aguarde a remoção terminar.'
  | 'Aguarde a reativação terminar.'
  | 'Aguarde a desativação terminar.'
  | 'Aguarde a aceitação da recomendação terminar.'
  | 'Aguarde a marcação do calendário como vigente terminar.';

let sementeDoId = 0;

/**
 * A confirmação de remoção de um cadastro. Fica aberta durante a remoção, com o botão
 * indisponível e ainda focado, e com a recusa do servidor.
 */
@Component({
  selector: 'cfg-confirmacao-de-remocao',
  standalone: true,
  imports: [DialogComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacao-de-remocao.component.html',
  styleUrl: '../sobreposicao/sobreposicao.css',
})
export class ConfirmacaoDeRemocaoComponent {
  readonly aberto = model.required<boolean>();
  readonly titulo = input.required<string>();
  /** O verbo do botão de confirmação. */
  readonly rotulo = input('Remover');
  /** A cor do botão de confirmação: `danger` para o que apaga, `primary` para o que restaura. */
  readonly variante = input<'danger' | 'primary'>('danger');
  /** A operação desta confirmação está em curso. */
  readonly operacaoEmCurso = input.required<boolean>();
  /** Frase que o leitor de tela ouve enquanto a operação está em curso. */
  readonly fraseDaOperacao = input<FraseDaOperacao>('Aguarde a remoção terminar.');
  protected readonly fraseDoDialogo = computed(() =>
    this.operacaoEmCurso() ? this.fraseDaOperacao() : null,
  );
  /** O cadastro nomeado antes da mensagem; ausente, só a mensagem aparece. */
  readonly item = input<ItemDaConfirmacao | null>(null);
  readonly mensagem = input.required<string>();
  readonly erro = input.required<string | null>();
  /** A região de status lê só a recusa; o andamento é lido pelo diálogo. */
  readonly anuncio = input.required<string>();
  /** Por que o botão de confirmação não pode ser acionado agora; cancelar segue disponível. */
  readonly motivoDaEspera = input<string | null>(null);
  readonly confirmar = output<void>();
  /** O diálogo terminou de fechar e já devolveu o foco a quem o abriu. */
  readonly fechado = output<void>();
  /** O texto da mensagem, que o leitor de tela lê depois do título ao abrir o diálogo. */
  protected readonly idDaMensagem = `cfg-confirmacao-de-remocao-mensagem-${(sementeDoId += 1)}`;
  protected readonly idDaEspera = `${this.idDaMensagem}-espera`;

  protected cancelar(): void {
    if (!this.operacaoEmCurso()) this.aberto.set(false);
  }

  /**
   * Com o botão indisponível, o clique (e Enter ou Espaço) não confirma. Ao confirmar, o foco fica
   * no botão, pois nem todo navegador o dá ao clique.
   */
  protected aoConfirmar(evento: Event): void {
    if (this.operacaoEmCurso() || this.motivoDaEspera()) {
      evento.preventDefault();
      return;
    }
    (evento.currentTarget as HTMLElement).focus();
    this.confirmar.emit();
  }
}
