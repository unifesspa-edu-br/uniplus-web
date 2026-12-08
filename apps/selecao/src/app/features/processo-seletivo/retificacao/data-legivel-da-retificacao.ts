import { instanteLegivelComSegundos } from '../wizard/shared/fuso-institucional';

export function dataLegivelDaRetificacao(instante: string | null | undefined): string {
  return instante == null ? 'sem data' : instanteLegivelComSegundos(instante);
}
