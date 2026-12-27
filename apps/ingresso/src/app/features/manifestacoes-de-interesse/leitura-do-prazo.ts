import { Signal, computed, inject } from '@angular/core';
import { useApiResource, type UseApiResourceRef } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  prazoDaManifestacaoRequest,
  type LocalDaManifestacao,
  type PrazoDaManifestacaoDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeituraDaTela, type LeituraDaTela } from '@uniplus/shared-ui/components';

/** A resposta que distingue a chamada sem prazo do processo ou da fase que não se alcançam. */
const CODIGO_PRAZO_NAO_ENCONTRADO =
  'uniplus.selecao.manifestacao_de_interesse.prazo_nao_encontrado';

export type SituacaoDoPrazo = 'lendo' | 'definido' | 'sem-prazo' | 'falha';

export interface LeituraDoPrazo {
  readonly situacao: Signal<SituacaoDoPrazo>;
  /** `undefined` enquanto não há resposta; `null` sem prazo. */
  readonly prazo: Signal<PrazoDaManifestacaoDto | null | undefined>;
  readonly tela: LeituraDaTela;
  reler(): void;
}

function situacaoDoPrazo(
  recurso: UseApiResourceRef<PrazoDaManifestacaoDto>,
  tela: LeituraDaTela,
): SituacaoDoPrazo {
  if (recurso.isLoading()) return 'lendo';
  if (recurso.problem()?.code === CODIGO_PRAZO_NAO_ENCONTRADO) return 'sem-prazo';
  const situacao = tela.situacao();
  if (situacao === 'lendo') return situacao;
  return situacao === 'lida' ? 'definido' : 'falha';
}

function prazoLido(
  situacao: SituacaoDoPrazo,
  lido: PrazoDaManifestacaoDto | null,
): PrazoDaManifestacaoDto | null | undefined {
  return situacao === 'lendo' || situacao === 'falha' ? undefined : lido;
}

function recursoDoPrazo(local: Signal<LocalDaManifestacao>) {
  const basePath = inject(SELECAO_BASE_PATH);
  return useApiResource<PrazoDaManifestacaoDto>(() =>
    prazoDaManifestacaoRequest(basePath, local()),
  );
}

/** Chamar em contexto de injeção. */
export function lerPrazo(
  local: Signal<LocalDaManifestacao>,
  destino: () => HTMLElement | null | undefined,
): LeituraDoPrazo {
  const recurso = recursoDoPrazo(local);
  const tela = acompanharLeituraDaTela(recurso, destino);
  const situacao = computed(() => situacaoDoPrazo(recurso, tela));
  return {
    situacao,
    prazo: computed(() => prazoLido(situacao(), recurso.data())),
    tela,
    reler: () => recurso.reler(),
  };
}
