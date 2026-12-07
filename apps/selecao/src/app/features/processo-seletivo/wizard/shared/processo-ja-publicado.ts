import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

export function processoJaPublicado(processo: ProcessoSeletivoDto | null): boolean {
  return processo?.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.PUBLICADO;
}
