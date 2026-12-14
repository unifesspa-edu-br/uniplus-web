import type { InscricaoDto } from '@uniplus/shared-data/selecao';
import { formatarDataComFuso } from '@uniplus/shared-utils';

type PrazoDaCorrecaoDto = InscricaoDto['prazoDaCorrecao'];

export function formatarPrazoDaCorrecao(prazo: PrazoDaCorrecaoDto): string | null {
  return prazo ? formatarDataComFuso(prazo.fim, prazo.fusoHorario) : null;
}
