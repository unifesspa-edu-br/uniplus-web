import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  DadoRevelavelComponent,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import { cpfRevelavel } from '@uniplus/shared-utils';

/** De quem é o comprovante. O CPF completo só existe quando a API o entrega, ou seja, ao próprio titular. */
@Component({
  selector: 'insc-candidato-do-comprovante',
  standalone: true,
  imports: [
    DadoDirective,
    DadoRevelavelComponent,
    ListaDeDadosComponent,
    SecaoDeDocumentoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  templateUrl: './candidato-do-comprovante.component.html',
})
export class CandidatoDoComprovanteComponent {
  readonly candidato = input.required<ComprovanteDaInscricaoDto['candidato']>();
  /**
   * Diz por que o nome não vem, para quem a API não o entrega. Com ele, o nome social em uso aparece
   * também quando ausente; nulo para o titular, que sempre o recebe.
   */
  readonly textoDoNomeAusente = input<string | null>(null);

  /** Abre mascarado na tela e sai completo na impressão; nulo mostra o mascarado que a API entregou. */
  protected readonly cpf = computed(() => {
    const cpf = cpfRevelavel(this.candidato().cpfCompleto);
    return cpf.revelado ? cpf : null;
  });
  protected readonly nomeVazio = computed(() => this.textoDoNomeAusente() ?? 'Não informado');
}
