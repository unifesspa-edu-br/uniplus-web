import { formatarDataBr } from '@uniplus/shared-utils';

export function momentoEmBelem(instante: string): string {
  return `${formatarDataBr(instante, 'datetime')}, horário de Belém`;
}
