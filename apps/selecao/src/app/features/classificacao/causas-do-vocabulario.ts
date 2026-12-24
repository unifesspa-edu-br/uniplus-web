import { computed, inject } from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  causasDaPendenciaRequest,
  type CausaDaPendenciaDoCalculoCodigo,
  type CausaDaPendenciaNoVocabulario,
} from '@uniplus/shared-data/selecao';

function vocabularioDaApi(quando: () => boolean) {
  const basePath = inject(SELECAO_BASE_PATH);
  return useApiResource<readonly CausaDaPendenciaNoVocabulario[]>(() =>
    quando() ? causasDaPendenciaRequest(basePath) : undefined,
  );
}

/**
 * O vocabulário das causas, de onde vêm o nome e a descrição de cada uma. Só se chama na construção
 * do componente; a leitura espera `quando` responder que há causa a nomear.
 */
export function lerCausasDaPendencia(quando: () => boolean = () => true) {
  const recurso = vocabularioDaApi(quando);
  const causas = computed(() => {
    const resposta = recurso.value();
    return resposta?.ok ? resposta.data : [];
  });
  return {
    recurso,
    causas,
    rotuloDe: (codigo: CausaDaPendenciaDoCalculoCodigo): string | null =>
      causas().find((causa) => causa.codigo === codigo)?.rotulo ?? null,
  };
}
