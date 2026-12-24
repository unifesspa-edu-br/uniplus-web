import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';
import type { components } from './schema';

/** Uma situação de quem está num curso, como o vocabulário da API a nomeia. */
export type SituacaoNoCursoDoVocabulario = components['schemas']['SituacaoNoCurso'];

export function situacoesNoCursoRequest(basePath: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doVocabulario('situacoes-no-curso'),
    context: withVendorMime('situacao-no-curso', 1),
  };
}
