import type { ProblemValidationError } from '@uniplus/shared-core/http';

const CURSO_FORA_DO_PROCESSO: ProblemValidationError = {
  field: 'ofertaCursoId',
  code: 'uniplus.selecao.inscricao.oferta_fora_do_processo',
  message: 'Este curso não é oferecido neste processo.',
};
const CURSO_SEM_VAGA: ProblemValidationError = {
  field: 'ofertaCursoId',
  code: 'uniplus.selecao.inscricao.nenhuma_modalidade',
  message: 'Este curso não tem vaga em nenhuma das suas modalidades.',
};
const SEGUNDA_IGUAL_A_PRIMEIRA: ProblemValidationError = {
  field: 'ofertaCursoSegundaOpcaoId',
  code: 'uniplus.selecao.inscricao.segunda_opcao_igual_a_primeira',
  message: 'A 2ª opção precisa ser outro curso.',
};
const SEGUNDA_SEM_MODALIDADE: ProblemValidationError = {
  field: 'ofertaCursoSegundaOpcaoId',
  code: 'uniplus.selecao.inscricao.nenhuma_modalidade',
  message: 'O curso da 2ª opção não tem vaga em nenhuma das suas modalidades.',
};
export const SEM_CAMPO: ProblemValidationError = {
  code: 'uniplus.selecao.periodo_encerrado',
  message: 'O período de inscrição terminou.',
};

/** As duas recusas da 1ª opção de curso. */
export const DA_PRIMEIRA = [CURSO_FORA_DO_PROCESSO, CURSO_SEM_VAGA] as const;
/** As duas recusas da 2ª opção de curso. */
export const DA_SEGUNDA = [SEGUNDA_IGUAL_A_PRIMEIRA, SEGUNDA_SEM_MODALIDADE] as const;
/** A recusa 422 com várias causas ao mesmo tempo: das duas opções de curso e uma sem campo. */
export const DAS_DUAS_OPCOES_E_SEM_CAMPO = [...DA_PRIMEIRA, ...DA_SEGUNDA, SEM_CAMPO] as const;

/** O texto do elemento da tela, vazio quando ele não está lá. */
export function textoDe(tela: HTMLElement, seletor: string): string {
  return tela.querySelector(seletor)?.textContent ?? '';
}

/** As mensagens das causas na ordem dada, como a tela as junta. */
export function mensagensDe(...causas: ProblemValidationError[]): string {
  return causas.map((causa) => causa.message).join(' ');
}
