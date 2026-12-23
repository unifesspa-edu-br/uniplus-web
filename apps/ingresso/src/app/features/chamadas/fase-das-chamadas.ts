import { Signal, computed, inject } from '@angular/core';
import { useApiResource, type UseApiResourceRef } from '@uniplus/shared-core/http';
import type { FaseDeChamadas } from '@uniplus/shared-data/ingresso';
import {
  SELECAO_BASE_PATH,
  processoSeletivoRequest,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeituraDaTela, type LeituraDaTela } from '@uniplus/shared-ui/components';

export type FaseDoCronograma = ProcessoSeletivoDto['cronogramaFases'][number];

/** As fases que o edital organiza em chamadas, pelo que o processo publicado declara. */
export function fasesComChamadas(processo: ProcessoSeletivoDto): readonly FaseDoCronograma[] {
  return processo.cronogramaFases.filter((fase) => fase.tipoFase?.organizadaEmChamadas === true);
}

export function lerProcesso(processoId: Signal<string>): UseApiResourceRef<ProcessoSeletivoDto> {
  const basePath = inject(SELECAO_BASE_PATH);
  return useApiResource<ProcessoSeletivoDto>(() => processoSeletivoRequest(basePath, processoId()));
}

export interface FaseDaPagina {
  readonly leitura: LeituraDaTela;
  readonly nomeDoProcesso: Signal<string>;
  /** `undefined` enquanto o processo não foi lido ou quando a fase não se organiza em chamadas. */
  readonly endereco: Signal<FaseDeChamadas | undefined>;
  readonly semFase: Signal<boolean>;
}

export interface EnderecoDaPaginaDaFase {
  readonly processoId: Signal<string>;
  readonly faseChave: Signal<string>;
  readonly destino: () => HTMLElement | null | undefined;
}

function faseDaChave(
  processo: ProcessoSeletivoDto | null,
  chave: string,
): FaseDoCronograma | undefined {
  return processo ? fasesComChamadas(processo).find((fase) => fase.chave === chave) : undefined;
}

/**
 * Acha a fase pela chave, que o endereço da página leva porque o identificador dela muda a cada
 * versão do edital. Chamar em contexto de injeção.
 */
export function acharFaseDasChamadas(pagina: EnderecoDaPaginaDaFase): FaseDaPagina {
  const processo = lerProcesso(pagina.processoId);
  const leitura = acompanharLeituraDaTela(processo, pagina.destino);
  const fase = computed(() => faseDaChave(processo.data(), pagina.faseChave()));
  return {
    leitura,
    nomeDoProcesso: computed(() => processo.data()?.nome ?? ''),
    endereco: computed(() => {
      const faseId = fase()?.id;
      return faseId ? { processoSeletivoId: pagina.processoId(), faseId } : undefined;
    }),
    semFase: computed(() => leitura.situacao() === 'lida' && !fase()),
  };
}
