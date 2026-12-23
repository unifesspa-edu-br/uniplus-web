import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import { formatarDataComFuso } from '@uniplus/shared-utils';

import { CandidatoDoComprovanteComponent } from './candidato-do-comprovante.component';
import { ConteudoDoEnvioComponent } from './conteudo-do-envio.component';
import { IdentificacaoDoEnvioComponent } from './identificacao-do-envio.component';
import { formatarPrazoDaCorrecao } from './prazo-da-correcao';
import {
  listaDeEsperaDoComprovante,
  opcoesDeCursoExibidas,
} from './opcoes-de-curso-do-comprovante';

/**
 * O corpo do comprovante de um envio da inscrição, como a API o emitiu, com o código que prova que
 * não mudou. Só exibe; texto, seções e prazo vêm prontos.
 * Vai dentro de um `ui-documento`, cujas seções ele contribui ao corpo.
 *
 * O que é de quem o hospeda entra por projeção: `[inscAcaoDaCorrecao]` fica em "Prazo para correção",
 * quando o prazo de correção está aberto.
 */
@Component({
  selector: 'insc-comprovante-da-inscricao',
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
  templateUrl: './comprovante-da-inscricao.component.html',
  styles: `
    .comprovante__modalidade {
      overflow-wrap: anywhere;
    }
  `,
})
export class ComprovanteDaInscricaoComponent {
  readonly comprovante = input.required<ComprovanteDaInscricaoDto>();
  /** O destino do comprovante de outro envio da mesma inscrição, a partir do número dele. */
  readonly rotaDoEnvio = input.required<(numero: number) => readonly unknown[]>();
  /** Só de quem não recebe o nome da API; segue para os dados do candidato. */
  readonly textoDoNomeAusente = input<string | null>(null);

  protected readonly canceladaEm = computed(() => {
    const cancelamento = this.comprovante().inscricao.cancelamento;
    return cancelamento
      ? formatarDataComFuso(
          cancelamento.canceladaEm,
          this.comprovante().inscricao.envio.fusoHorario,
        )
      : '';
  });
  protected readonly textoDoPrazo = computed(() =>
    formatarPrazoDaCorrecao(this.comprovante().inscricao.prazoDaCorrecao),
  );
  protected readonly listaDeEspera = computed(() =>
    listaDeEsperaDoComprovante(this.comprovante().escolhasDeCurso),
  );
  protected readonly opcoes = computed(() =>
    opcoesDeCursoExibidas(this.comprovante().escolhasDeCurso),
  );
  /** O envio de um processo de 1 opção sem o nome do curso não tem o que mostrar na seção. */
  protected readonly mostrarOpcoes = computed(() => {
    const opcoes = this.opcoes();
    return opcoes.length > 1 || opcoes[0]?.curso != null || this.listaDeEspera() !== null;
  });
  protected readonly comDuasOpcoes = computed(() => this.opcoes().length > 1);
  protected readonly modalidadesDefinidas = computed(() =>
    this.opcoes().some((o) => o.modalidades !== null),
  );
}
