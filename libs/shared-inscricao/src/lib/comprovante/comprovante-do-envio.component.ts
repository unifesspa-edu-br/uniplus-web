import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, contentChild, input } from '@angular/core';

import { AcaoDaCorrecaoDirective } from './acao-da-correcao.directive';
import { ComprovanteDaInscricaoComponent } from './comprovante-da-inscricao.component';
import {
  type FonteDoComprovante,
  LeituraDoComprovanteComponent,
} from './leitura-do-comprovante.component';
import type { RecusasDoComprovante } from './recusas-do-comprovante';

/**
 * A exibição do comprovante de um envio da inscrição, igual para quem se inscreveu e para quem opera
 * o processo.
 *
 * O que é de cada app entra por projeção: `[inscAcaoDoDocumento]` fica nas ações do documento e
 * o `ng-template[inscAcaoDaCorrecao]` em "Prazo para correção", quando o prazo está aberto.
 */
@Component({
  selector: 'insc-comprovante-do-envio',
  standalone: true,
  imports: [ComprovanteDaInscricaoComponent, LeituraDoComprovanteComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comprovante-do-envio.component.html',
})
export class ComprovanteDoEnvioComponent {
  protected readonly acaoDaCorrecao = contentChild(AcaoDaCorrecaoDirective);

  readonly fonte = input.required<FonteDoComprovante>();
  /** A ordem do envio, como veio do endereço. */
  readonly numero = input.required<string>();
  readonly recusas = input.required<RecusasDoComprovante>();
  readonly rotaDoEnvio = input.required<(numero: number) => readonly unknown[]>();
  readonly titulo = input.required<string>();
  readonly descricao = input.required<string>();
  /** Só de quem não recebe o nome da API; segue para o corpo do comprovante. */
  readonly textoDoNomeAusente = input<string | null>(null);
}
