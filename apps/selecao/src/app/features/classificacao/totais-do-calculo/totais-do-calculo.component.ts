import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  DetalheDoCalculoDaClassificacao,
  ModalidadeNoCalculo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  ListaDeDadosComponent,
} from '@uniplus/shared-ui/components';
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

function resumoDoCurso(curso: DetalheDoCalculoDaClassificacao['cursos'][number]) {
  return comRotulos([
    ['Vagas', String(curso.vagas)],
    ['Preenchidas', String(curso.preenchidas)],
    ['Das preenchidas, remanejadas', String(curso.remanejadas)],
    ['Sem candidato', String(curso.semCandidato)],
    ['Em disputa', String(curso.emDisputa)],
    ['Não calculadas', String(curso.naoCalculadas)],
    ['Pessoas na lista de espera', naListaDeEspera(curso.pessoasNaListaDeEspera)],
  ]);
}

const comRotulos = (pares: readonly (readonly [string, string])[]) =>
  pares.map(([rotulo, valor]) => ({ rotulo, valor }));

function totaisDe({ totais }: DetalheDoCalculoDaClassificacao) {
  return comRotulos([
    ['Inscrições', String(totais.inscricoes)],
    ['Com vaga', String(totais.comVaga)],
    ['Na lista de espera', naListaDeEspera(totais.emListaDeEspera)],
    ['Eliminadas', String(totais.eliminadas)],
    ['Vagas sem candidato', String(totais.vagasSemCandidato)],
    ['Vagas sem decisão', String(totais.vagasSemDecisao)],
  ]);
}

/**
 * Os totais de um cálculo da classificação: gerais, por curso e por modalidade. Só apresenta o que
 * recebe, sem dado de pessoa.
 */
@Component({
  selector: 'sel-totais-do-calculo',
  standalone: true,
  imports: [AlertComponent, DadoDirective, ListaDeDadosComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './totais-do-calculo.component.html',
  styleUrl: './totais-do-calculo.component.css',
})
export class TotaisDoCalculoComponent {
  readonly calculo = input.required<DetalheDoCalculoDaClassificacao>();

  protected readonly idDoTitulo = computed(() => `totais-do-calculo-${this.calculo().id}`);
  protected readonly totais = computed(() => totaisDe(this.calculo()));
  protected readonly interrompidos = computed(
    () => this.calculo().totais.cursosInterrompidosPorEmpate,
  );
  protected readonly cursos = computed(() =>
    this.calculo().cursos.map((curso) => ({
      ...curso,
      idDoTitulo: `${this.idDoTitulo()}-${curso.ofertaCursoOrigemId}`,
      resumo: resumoDoCurso(curso),
      linhas: curso.modalidades.map(linhaDaModalidade),
    })),
  );
}
