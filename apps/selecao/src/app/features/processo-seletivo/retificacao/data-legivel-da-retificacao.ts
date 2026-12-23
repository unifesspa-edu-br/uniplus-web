import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

export function dataLegivelDaRetificacao(instante: string | null | undefined): string {
  return instante == null ? 'sem data' : instanteLegivelComSegundos(instante);
}
