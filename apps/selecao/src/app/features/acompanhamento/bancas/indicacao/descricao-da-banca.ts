import type { BancaDaAnaliseDto, IntegranteEmExercicioDto } from '@uniplus/shared-data/selecao';

import { PESSOA_SEM_NOME } from '../situacao-da-composicao';
import { horarioPorExtenso } from '../cadastro/analises-na-tela';
import { SEM_PERIODO } from '../cadastro/periodo-do-cronograma';

function integrante({ nome, funcao }: IntegranteEmExercicioDto): string {
  const quem = nome ?? PESSOA_SEM_NOME;
  return funcao.codigo === 'INTEGRANTE' ? quem : `${quem} (${funcao.rotulo})`;
}

/** O que a escolha da banca diz de cada uma: quem está em exercício, na ordem da API. */
export function descricaoDaBanca({ integrantes }: BancaDaAnaliseDto): string {
  return integrantes.length === 0
    ? 'Nenhum integrante designado.'
    : `${integrantes.map(integrante).join(', ')}.`;
}

export function horariosDaBanca(banca: BancaDaAnaliseDto, chamada: number | null): string {
  const periodos = banca.periodosDeTrabalho.filter(
    (periodo) => periodo.numeroDaChamada === chamada,
  );
  return periodos.length === 0
    ? 'Horários não informados'
    : periodos.map((periodo) => horarioPorExtenso(periodo, SEM_PERIODO)).join('\n');
}
