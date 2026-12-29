import { firstValueFrom } from 'rxjs';
import { isApiOk, type ApiFailure } from '@uniplus/shared-core/http';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
  type PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { configuracaoDoEnemValida, etapaDoEnemPublicada, type EtapaDoEnem } from './escopo-do-enem';

export async function lerEtapaDoEnemPublicada(
  api: PublicacaoDoProcessoApi,
  processoId: string,
  processo: ProcessoSeletivoDto,
): Promise<EtapaDoEnem | null | ApiFailure | 'rascunho' | 'configuracaoInvalida'> {
  if (processo.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO) return 'rascunho';
  const resultado = await firstValueFrom(api.obterSnapshotVigente(processoId));
  if (!isApiOk(resultado)) return resultado;
  const configuracao = resultado.data.configuracao;
  return configuracaoDoEnemValida(configuracao)
    ? etapaDoEnemPublicada(configuracao)
    : 'configuracaoInvalida';
}
