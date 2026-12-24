import { computed, inject } from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  situacoesNoCursoRequest,
  type SituacaoNoCursoDoVocabulario,
} from '@uniplus/shared-data/selecao';

/**
 * O vocabulário das situações no curso, de onde vêm as opções do filtro, na ordem da API. Só se
 * chama na construção do componente.
 */
export function lerSituacoesNoCurso() {
  const basePath = inject(SELECAO_BASE_PATH);
  const recurso = useApiResource<readonly SituacaoNoCursoDoVocabulario[]>(() =>
    situacoesNoCursoRequest(basePath),
  );
  const situacoes = computed(() => {
    const resposta = recurso.value();
    return resposta?.ok ? resposta.data : [];
  });
  return { recurso, situacoes };
}
