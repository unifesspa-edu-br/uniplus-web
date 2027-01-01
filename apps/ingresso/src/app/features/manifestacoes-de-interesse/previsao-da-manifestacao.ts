import { computed, inject, type Signal } from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  manifestacaoDaFaseRequest,
  type ManifestacaoDeInteresseDaFaseDto,
} from '@uniplus/shared-data/selecao';
import type { FaseDeChamadas } from '@uniplus/shared-data/ingresso';
import { acompanharLeituraDaTela } from '@uniplus/shared-ui/components';

function recursoDaManifestacao(endereco: Signal<FaseDeChamadas | undefined>) {
  const basePath = inject(SELECAO_BASE_PATH);
  return useApiResource<ManifestacaoDeInteresseDaFaseDto>(() => {
    const fase = endereco();
    return fase
      ? manifestacaoDaFaseRequest(basePath, fase.processoSeletivoId, fase.faseId)
      : undefined;
  });
}

export function lerPrevisaoDaManifestacao(
  endereco: Signal<FaseDeChamadas | undefined>,
  destino: () => HTMLElement | null | undefined,
) {
  const recurso = recursoDaManifestacao(endereco);
  return {
    leitura: acompanharLeituraDaTela(recurso, destino, {
      registro: computed(() => {
        const fase = endereco();
        return fase ? `${fase.processoSeletivoId}|${fase.faseId}` : null;
      }),
    }),
    previsao: computed(() => recurso.data()?.manifestacaoDeInteresse),
  };
}
