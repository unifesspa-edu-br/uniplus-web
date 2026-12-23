import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { formatarDataComFuso } from '@uniplus/shared-utils';

type Inscricao = ComprovanteDaInscricaoDto['inscricao'];

/** O envio que o comprovante registra: a ordem dele entre os envios, quando foi feito e se é o que vale. */
export type EnvioIdentificado = Pick<
  Inscricao,
  'numero' | 'total' | 'vale' | 'numeroAnterior' | 'numeroSeguinte' | 'envio' | 'cancelamento'
>;

/** O processo, o número da inscrição, a situação do envio e o caminho para os outros envios. */
@Component({
  selector: 'insc-identificacao-do-envio',
  standalone: true,
  imports: [
    DadoDirective,
    ListaDeDadosComponent,
    RouterLink,
    SecaoDeDocumentoComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  templateUrl: './identificacao-do-envio.component.html',
})
export class IdentificacaoDoEnvioComponent {
  readonly processo = input.required<ComprovanteDaInscricaoDto['processo']>();
  readonly inscricao = input.required<EnvioIdentificado>();
  /** O destino do comprovante de outro envio, a partir do número dele. */
  readonly rotaDoEnvio = input.required<(numero: number) => readonly unknown[]>();
  /** O nome da navegação entre os envios para quem usa leitor de tela. */
  readonly rotuloDosEnvios = input.required<string>();

  protected readonly enviadoEm = computed(() => {
    const { enviadoEm, fusoHorario } = this.inscricao().envio;
    return formatarDataComFuso(enviadoEm, fusoHorario);
  });
}
