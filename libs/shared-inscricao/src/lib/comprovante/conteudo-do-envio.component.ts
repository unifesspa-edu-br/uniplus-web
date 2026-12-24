import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  CodigoDeVerificacaoComponent,
  DadoDirective,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { documentosExibidos } from './documentos-do-comprovante';
import { ItensDoComprovanteComponent } from './itens-do-comprovante.component';

/** As respostas, os documentos e os termos de um envio, com o código que prova que não mudaram. */
@Component({
  selector: 'insc-conteudo-do-envio',
  standalone: true,
  imports: [
    CodigoDeVerificacaoComponent,
    DadoDirective,
    ItensDoComprovanteComponent,
    ListaDeDadosComponent,
    SecaoDeDocumentoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  templateUrl: './conteudo-do-envio.component.html',
  /* O código do arquivo não tem espaço onde quebrar e alargava a lista em tela estreita. */
  styles: `
    code {
      overflow-wrap: anywhere;
    }
  `,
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
