import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { SecaoDeDocumentoComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { documentosExibidos } from './documentos-do-comprovante';
import { CodigoDoComprovanteComponent } from './codigo-do-comprovante.component';
import { DocumentosDoComprovanteComponent } from './documentos-do-comprovante.component';
import { ItensDoComprovanteComponent } from './itens-do-comprovante.component';
import { SecoesDoComprovanteComponent } from './secoes-do-comprovante.component';
import { TermosDoComprovanteComponent } from './termos-do-comprovante.component';

/** As respostas, os documentos e os termos de um envio, com o código que prova que não mudaram. */
@Component({
  selector: 'insc-conteudo-do-envio',
  standalone: true,
  imports: [
    CodigoDoComprovanteComponent,
    DocumentosDoComprovanteComponent,
    ItensDoComprovanteComponent,
    SecaoDeDocumentoComponent,
    SecoesDoComprovanteComponent,
    TermosDoComprovanteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  templateUrl: './conteudo-do-envio.component.html',
})
export class ConteudoDoEnvioComponent {
  readonly formulario = input.required<ComprovanteDaInscricaoDto['formulario']>();
  readonly envio = input.required<ComprovanteDaInscricaoDto['inscricao']['envio']>();
  readonly tituloDasRespostas = input.required<string>();

  protected readonly aceitosEm = computed(() => {
    const { enviadoEm, fusoHorario } = this.envio();
    return formatarDataBr(enviadoEm, 'short', fusoHorario.id);
  });
  protected readonly documentos = computed(() => documentosExibidos(this.formulario().documentos));
}
