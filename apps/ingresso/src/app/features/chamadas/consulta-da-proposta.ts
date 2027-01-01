import {
  Signal,
  WritableSignal,
  computed,
  effect,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import { STATUS_HTTP, useApiResource, type UseApiResourceRef } from '@uniplus/shared-core/http';
import {
  INGRESSO_BASE_PATH,
  chamadasDaFaseRequest,
  propostaDaChamadaRequest,
  type ChamadaDto,
  type FaseDeChamadas,
  type PropostaDaChamadaDto,
} from '@uniplus/shared-data/ingresso';
import { separarRecusasDaProposta, type RecusasDaProposta } from './recusas-da-chamada';
import { acompanharLeituraDaTela, type LeituraDaTela } from '@uniplus/shared-ui/components';

const RECUSA_DA_PROPOSTA: readonly number[] = [STATUS_HTTP.CONFLITO, STATUS_HTTP.RECUSA_DE_NEGOCIO];

export interface PaginaDaProposta {
  readonly endereco: Signal<FaseDeChamadas | undefined>;
  readonly destino: () => HTMLElement | null | undefined;
}

export interface ConsultaDaProposta {
  /** A lista de chamadas, de onde sai o número sugerido. */
  readonly lista: LeituraDaTela;
  /** O número seguinte ao maior já publicado, pela última leitura da lista. */
  readonly proximo: Signal<number | null>;
  /** O número sugerido na primeira leitura: reler a lista não troca o que a pessoa escolheu. */
  readonly inicial: Signal<number | null>;
  readonly leitura: LeituraDaTela;
  /** O número da proposta pedida à API, que pode não ser o que está no campo. */
  readonly consultado: Signal<number | null>;
  readonly carregando: Signal<boolean>;
  readonly proposta: Signal<PropostaDaChamadaDto | null>;
  readonly recusada: Signal<boolean>;
  readonly recusas: Signal<RecusasDaProposta>;
  consultar(numero: number): void;
}

function numeroSeguinte(chamadas: readonly ChamadaDto[] | null): number | null {
  return chamadas === null ? null : Math.max(0, ...chamadas.map((chamada) => chamada.numero)) + 1;
}

/** O primeiro valor de cada fase: reler a lista não o troca, e outra fase começa do seu. */
function primeiroValorDaFase(
  endereco: PaginaDaProposta['endereco'],
  origem: Signal<number | null>,
): WritableSignal<number | null> {
  return linkedSignal<{ fase: string | undefined; valor: number | null }, number | null>({
    source: () => ({ fase: endereco()?.faseId, valor: origem() }),
    computation: ({ fase, valor }, anterior) =>
      anterior?.source.fase === fase ? (anterior?.value ?? valor) : valor,
  });
}

/** A recusa da regra de negócio; as demais falhas ficam com o estado da leitura. */
function recusaDaProposta(recurso: UseApiResourceRef<PropostaDaChamadaDto>) {
  return computed(() => {
    const problema = recurso.problem();
    return problema && RECUSA_DA_PROPOSTA.includes(problema.status) ? problema : null;
  });
}

/** Um número já publicado muda qual é o próximo: a lista é relida. */
function relerAoAcharUsado(
  recusas: Signal<RecusasDaProposta>,
  lista: UseApiResourceRef<readonly ChamadaDto[]>,
): void {
  effect(() => {
    const usado = recusas().numero.some((causa) => causa.codigo.endsWith('numero_ja_usado'));
    if (usado) untracked(() => lista.reler());
  });
}

function lerChamadas(pagina: PaginaDaProposta): UseApiResourceRef<readonly ChamadaDto[]> {
  const basePath = inject(INGRESSO_BASE_PATH);
  return useApiResource<readonly ChamadaDto[]>(() => {
    const endereco = pagina.endereco();
    return endereco && chamadasDaFaseRequest(basePath, endereco);
  });
}

function lerProposta(
  pagina: PaginaDaProposta,
  numero: Signal<number | null>,
): UseApiResourceRef<PropostaDaChamadaDto> {
  const basePath = inject(INGRESSO_BASE_PATH);
  return useApiResource<PropostaDaChamadaDto>(() => {
    const endereco = pagina.endereco();
    const escolhido = numero();
    return endereco && escolhido !== null
      ? propostaDaChamadaRequest(basePath, endereco, escolhido)
      : undefined;
  });
}

function numeroDaConsulta(
  pagina: PaginaDaProposta,
  chamadas: UseApiResourceRef<readonly ChamadaDto[]>,
) {
  const proximo = computed(() => numeroSeguinte(chamadas.data()));
  const inicial = primeiroValorDaFase(pagina.endereco, proximo);
  return { proximo, inicial, consultado: linkedSignal(() => inicial()) };
}

function recusasEm(
  recurso: UseApiResourceRef<PropostaDaChamadaDto>,
  chamadas: UseApiResourceRef<readonly ChamadaDto[]>,
) {
  const recusa = recusaDaProposta(recurso);
  const recusas = computed(() => separarRecusasDaProposta(recusa()));
  relerAoAcharUsado(recusas, chamadas);
  return { recusas, recusada: computed(() => recusa() !== null) };
}

/** O que se sabe da proposta pedida e como pedir outra. */
function pedidoDaProposta(
  recurso: UseApiResourceRef<PropostaDaChamadaDto>,
  consultado: WritableSignal<number | null>,
) {
  return {
    consultado,
    carregando: recurso.isLoading,
    proposta: recurso.data,
    consultar: (numero: number) =>
      numero === consultado() ? recurso.reler() : consultado.set(numero),
  };
}

function registrosDaProposta(
  endereco: PaginaDaProposta['endereco'],
  consultado: Signal<number | null>,
): { daFase: Signal<string | null>; daProposta: Signal<string | null> } {
  const daFase = computed(() => {
    const atual = endereco();
    return atual ? `${atual.processoSeletivoId}|${atual.faseId}` : null;
  });
  const daProposta = computed(() => {
    const fase = daFase();
    return fase === null ? null : `${fase}|${consultado()}`;
  });
  return { daFase, daProposta };
}

/** Chamar em contexto de injeção. */
export function consultarProposta(pagina: PaginaDaProposta): ConsultaDaProposta {
  const chamadas = lerChamadas(pagina);
  const { proximo, inicial, consultado } = numeroDaConsulta(pagina, chamadas);
  const recurso = lerProposta(pagina, consultado);
  const registro = registrosDaProposta(pagina.endereco, consultado);
  return {
    ...recusasEm(recurso, chamadas),
    proximo,
    inicial,
    ...pedidoDaProposta(recurso, consultado),
    lista: acompanharLeituraDaTela(chamadas, pagina.destino, { registro: registro.daFase }),
    leitura: acompanharLeituraDaTela(recurso, pagina.destino, { registro: registro.daProposta }),
  };
}
