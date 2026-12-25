import { computed, inject, type Signal } from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { useApiResource, type UseApiResourceRef } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  chamadasDosConvocadosRequest,
  type ChamadasDaAvaliacaoBiopsicossocialDto,
} from '@uniplus/shared-data/selecao';

/**
 * As chamadas com convocados para a avaliação biopsicossocial do processo; sem processo, nada se
 * pede. Chamar em contexto de injeção.
 */
export function leituraDasChamadas(
  processoId: Signal<string | null>,
): UseApiResourceRef<ChamadasDaAvaliacaoBiopsicossocialDto> {
  const basePath = inject(SELECAO_BASE_PATH);
  const usuario = inject(UserContextService);
  const conta = computed(() => idDaContaAutenticada(usuario));
  return useApiResource<ChamadasDaAvaliacaoBiopsicossocialDto>(() => {
    // Outra conta não muda o endereço: é esta leitura que faz pedir de novo.
    conta();
    const id = processoId();
    return id === null ? undefined : chamadasDosConvocadosRequest(basePath, id);
  });
}
