import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { AtoDoProcessoDto } from '@uniplus/shared-data/selecao';

import { nomeDoDocumento, rotuloDoAto } from './apresentacao-do-ato';
import { BotaoAbrirDocumentoComponent } from './botao-abrir-documento.component';

let proximoPrefixo = 0;

/**
 * Os arquivos de um ato publicado — o documento principal e os anexos —, cada um pelo nome. Onde a
 * abertura é oferecida, o nome é o botão que pede à página o acesso. Só apresenta.
 */
@Component({
  selector: 'sel-arquivos-do-ato',
  standalone: true,
  imports: [NgTemplateOutlet, BotaoAbrirDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arquivos-do-ato.component.html',
  styleUrl: './arquivos-do-ato.component.css',
})
export class ArquivosDoAtoComponent {
  /** O componente repete-se na página; o prefixo mantém únicos os ids que ligam título e lista. */
  protected readonly prefixo = `arquivos-do-ato-${proximoPrefixo++}`;

  readonly ato = input.required<AtoDoProcessoDto>();
  readonly podeAbrir = input.required<(documentoId: string) => boolean>();
  /** O documento cujo acesso está sendo pedido, para o botão anunciar a espera. */
  readonly abrindo = input<string | null>(null);

  readonly abrir = output<string>();

  protected readonly rotuloDoAto = rotuloDoAto;
  protected readonly nomeDoDocumento = nomeDoDocumento;
}
