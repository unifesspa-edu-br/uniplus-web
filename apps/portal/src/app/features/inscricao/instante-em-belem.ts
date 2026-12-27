import { FUSO_INSTITUCIONAL, formatarDataComFuso } from '@uniplus/shared-utils';

export function instanteEmBelem(instante: string): string {
  return formatarDataComFuso(instante, { id: FUSO_INSTITUCIONAL, nome: 'Belém' });
}
