import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type {
  ComprovanteDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import { codigoComNome, formatarDataComFuso } from '@uniplus/shared-utils';

import { CandidatoDoComprovanteComponent } from './candidato-do-comprovante.component';
import { ConteudoDoEnvioComponent } from './conteudo-do-envio.component';
import { IdentificacaoDoEnvioComponent } from './identificacao-do-envio.component';

/** O código comparado como texto: a apresentação não importa valores de quem lê a API. */
const NAO_SE_APLICA: `${SituacaoDoVinculoAtivoCodigo}` = 'NAO_SE_APLICA';

/**
 * O corpo do comprovante de um envio de formulário da convocação, como a API o emitiu: o curso e a
 * modalidade são os da convocação. Vai dentro de um `ui-documento`, cujas seções ele contribui ao corpo.
 */
@Component({
  selector: 'insc-comprovante-da-convocacao',
  standalone: true,
  imports: [
    CandidatoDoComprovanteComponent,
    ConteudoDoEnvioComponent,
    DadoDirective,
    IdentificacaoDoEnvioComponent,
    ListaDeDadosComponent,
    SecaoDeDocumentoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  template: `
    @let c = comprovante();
    <insc-candidato-do-comprovante [candidato]="c.candidato" />
    <insc-identificacao-do-envio
      [processo]="c.processo"
      [inscricao]="c.inscricao"
      [rotaDoEnvio]="rotaDoEnvio()"
      rotuloDosEnvios="Envios deste formulário"
    />
    <ui-secao-de-documento titulo="Convocação" largura="inteira">
      <ui-lista-de-dados>
        <ng-template uiDado rotulo="Curso" [valor]="c.convocacao.nomeDoCurso"></ng-template>
        <ng-template uiDado rotulo="Modalidade" [valor]="modalidade()"></ng-template>
        @if (vinculo(); as valor) {
          <ng-template uiDado rotulo="Vínculo de graduação" [valor]="valor"></ng-template>
        }
      </ui-lista-de-dados>
    </ui-secao-de-documento>
    <insc-conteudo-do-envio
      [formulario]="c.formulario"
      [envio]="c.inscricao.envio"
      tituloDasRespostas="Respostas do formulário"
    />
  `,
})
export class ComprovanteDaConvocacaoComponent {
  readonly comprovante = input.required<ComprovanteDaConvocacaoDto>();
  /** O destino do comprovante de outro envio do mesmo formulário, a partir do número dele. */
  readonly rotaDoEnvio = input.required<(numero: number) => readonly unknown[]>();

  /** A situação como a API a registrou no envio; nada onde o processo não pede a verificação. */
  protected readonly vinculo = computed(() => {
    const { consultaDeVinculo: consulta, inscricao } = this.comprovante();
    if (!consulta || `${consulta.situacao.codigo}` === NAO_SE_APLICA) return null;
    const { rotulo } = consulta.situacao;
    if (consulta.consultadaEm === null) return rotulo;
    const quando = formatarDataComFuso(consulta.consultadaEm, inscricao.envio.fusoHorario);
    return `${rotulo}, conforme verificação de ${quando}`;
  });

  protected readonly modalidade = computed(() => {
    const { modalidadeCodigo, modalidadeNome } = this.comprovante().convocacao;
    return codigoComNome(modalidadeCodigo, modalidadeNome);
  });
}
