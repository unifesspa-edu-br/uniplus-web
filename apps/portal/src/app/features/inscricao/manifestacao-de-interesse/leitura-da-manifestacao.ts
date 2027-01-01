import { computed, inject, type Signal } from '@angular/core';
import type { HttpContext } from '@angular/common/http';
import {
  ehRecusaDefinitiva,
  motivoDaRecusa,
  useApiResource,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  manifestacaoDoCandidatoRequest,
  type ManifestacaoDeInteresseDoCandidatoDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura, type LeituraAcompanhada } from '@uniplus/shared-ui/components';

function recusaDaConsulta(consulta: UseApiResourceRef<ManifestacaoDeInteresseDoCandidatoDto>) {
  return computed(() => {
    const problema = consulta.problem();
    return ehRecusaDefinitiva(problema) && problema ? motivoDaRecusa(problema) : null;
  });
}

function mensagemDaConsulta(consulta: UseApiResourceRef<ManifestacaoDeInteresseDoCandidatoDto>) {
  const problema = consulta.problem();
  return problema
    ? motivoDaRecusa(problema)
    : consulta.error()
      ? 'Tente de novo em instantes.'
      : null;
}

function leituraDaManifestacao(
  consulta: UseApiResourceRef<ManifestacaoDeInteresseDoCandidatoDto>,
  recusa: Signal<string | null>,
  destino: () => HTMLElement | null | undefined,
  registro: Signal<string>,
): LeituraAcompanhada {
  return acompanharLeitura({
    falha: computed(() => (recusa() ? null : mensagemDaConsulta(consulta))),
    pendente: consulta.isLoading,
    recusada: computed(() => recusa() !== null),
    recarregar: () => consulta.reload(),
    registro,
    destino,
  });
}

function acompanharManifestacao(
  consulta: UseApiResourceRef<ManifestacaoDeInteresseDoCandidatoDto>,
  destino: () => HTMLElement | null | undefined,
  processoId: Signal<string>,
) {
  const recusa = recusaDaConsulta(consulta);
  const leitura = leituraDaManifestacao(consulta, recusa, destino, processoId);
  return { consulta, recusa, leitura };
}

/** Chamar em contexto de injeção. */
export function lerManifestacao(
  processoId: Signal<string>,
  destino: () => HTMLElement | null | undefined,
  prepararContexto?: (contexto: HttpContext) => HttpContext,
) {
  const basePath = inject(SELECAO_BASE_PATH);
  const consulta = useApiResource<ManifestacaoDeInteresseDoCandidatoDto>(() => {
    const pedido = manifestacaoDoCandidatoRequest(basePath, processoId());
    if (prepararContexto && pedido.context) prepararContexto(pedido.context);
    return pedido;
  });
  return acompanharManifestacao(consulta, destino, processoId);
}
