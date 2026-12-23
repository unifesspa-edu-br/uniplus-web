import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type {
  DetalheDoCalculoDaClassificacao,
  ModalidadeNoCalculo,
} from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { codigoComNome } from '@uniplus/shared-utils';

/** Uma lista de espera nula não foi calculada: nunca se mostra como zero. */
const naListaDeEspera = (pessoas: number | null): string =>
  pessoas === null ? 'Não calculada' : String(pessoas);

function linhaDaModalidade(modalidade: ModalidadeNoCalculo) {
  return {
    ...modalidade,
    nome: codigoComNome(modalidade.codigo, modalidade.nome),
    espera: naListaDeEspera(modalidade.pessoasNaListaDeEspera),
  };
}

function totaisDe({ totais }: DetalheDoCalculoDaClassificacao) {
  return [
    ['Inscrições', String(totais.inscricoes)],
    ['Com vaga', String(totais.comVaga)],
    ['Na lista de espera', naListaDeEspera(totais.emListaDeEspera)],
    ['Eliminadas', String(totais.eliminadas)],
    ['Vagas sem candidato', String(totais.vagasSemCandidato)],
    ['Vagas sem decisão', String(totais.vagasSemDecisao)],
  ].map(([rotulo, valor]) => ({ rotulo, valor }));
}

/**
 * Os totais de um cálculo da classificação: gerais, por curso e por modalidade. Só apresenta o que
 * recebe, sem dado de pessoa e sem ação.
 */
@Component({
  selector: 'sel-totais-do-calculo',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './totais-do-calculo.component.html',
})
export class TotaisDoCalculoComponent {
  readonly calculo = input.required<DetalheDoCalculoDaClassificacao>();
  /** O nível do título da seção; os dos cursos ficam um abaixo. */
  readonly nivelDoTitulo = input<2 | 3>(2);

  protected readonly idDoTitulo = computed(() => `totais-do-calculo-${this.calculo().id}`);
  protected readonly totais = computed(() => totaisDe(this.calculo()));
  protected readonly interrompidos = computed(
    () => this.calculo().totais.cursosInterrompidosPorEmpate,
  );
  protected readonly cursos = computed(() =>
    this.calculo().cursos.map((curso) => ({
      ...curso,
      idDoTitulo: `${this.idDoTitulo()}-${curso.ofertaCursoOrigemId}`,
      espera: naListaDeEspera(curso.pessoasNaListaDeEspera),
      linhas: curso.modalidades.map(linhaDaModalidade),
    })),
  );
}
