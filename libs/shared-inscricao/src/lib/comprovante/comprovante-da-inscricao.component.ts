import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  CodigoDeVerificacaoComponent,
  DadoDirective,
  DadoRevelavelComponent,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { cpfRevelavel, formatarDataBr, formatarDataComFuso } from '@uniplus/shared-utils';

import { formatarPrazoDaCorrecao } from './prazo-da-correcao';
import { documentosExibidos } from './documentos-do-comprovante';
import { ItensDoComprovanteComponent } from './itens-do-comprovante.component';
import {
  listaDeEsperaDoComprovante,
  opcoesDeCursoExibidas,
} from './opcoes-de-curso-do-comprovante';

/**
 * O corpo do comprovante de um envio da inscrição, como a API o emitiu, com o código que prova que
 * não mudou. Só exibe; texto, seções e prazo vêm prontos, e o CPF completo só existe quando a API o
 * entrega, ou seja, ao próprio titular.
 * Vai dentro de um `ui-documento`, cujas seções ele contribui ao corpo.
 *
 * O que é de quem o hospeda entra por projeção: `[inscAcaoDaCorrecao]` fica em "Prazo para correção",
 * quando o prazo de correção está aberto.
 */
@Component({
  selector: 'insc-comprovante-da-inscricao',
  standalone: true,
  imports: [
    CodigoDeVerificacaoComponent,
    DadoDirective,
    DadoRevelavelComponent,
    ItensDoComprovanteComponent,
    ListaDeDadosComponent,
    RouterLink,
    SecaoDeDocumentoComponent,
    TagComponent,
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
  /**
   * Diz por que o nome não vem, para quem a API não o entrega. Com ele, o nome social em uso aparece
   * também quando ausente; nulo para o titular, que sempre o recebe.
   */
  readonly textoDoNomeAusente = input<string | null>(null);

  /** Abre mascarado na tela e sai completo na impressão; nulo mostra o mascarado que a API entregou. */
  protected readonly cpf = computed(() => {
    const cpf = cpfRevelavel(this.comprovante().candidato.cpfCompleto);
    return cpf.revelado ? cpf : null;
  });
  protected readonly nomeVazio = computed(() => this.textoDoNomeAusente() ?? 'Não informado');
  protected readonly enviadoEm = computed(() => {
    const { enviadoEm, fusoHorario } = this.comprovante().inscricao.envio;
    return formatarDataComFuso(enviadoEm, fusoHorario);
  });
  protected readonly aceitosEm = computed(() => {
    const { enviadoEm, fusoHorario } = this.comprovante().inscricao.envio;
    return formatarDataBr(enviadoEm, 'short', fusoHorario.id);
  });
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
  protected readonly documentos = computed(() =>
    documentosExibidos(this.comprovante().formulario.documentos),
  );
}
