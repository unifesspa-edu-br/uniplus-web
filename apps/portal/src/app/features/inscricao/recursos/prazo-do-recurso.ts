import { partesNoFuso } from '@uniplus/shared-utils';

/** O instante informado pela API já está fora do prazo. */
export function fimDoPrazoPorExtenso(encerraEm: string): string {
  const { hora, minuto, dia, mes, ano } = partesNoFuso(new Date(encerraEm));
  return `antes de ${hora}h${minuto} de ${dia}/${mes}/${ano} (horário de Belém)`;
}
