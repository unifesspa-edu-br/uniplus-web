import { Signal, computed, inject } from '@angular/core';
import {
  useApiResource,
  type ProblemDetails,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import type { FaseDeChamadas } from '@uniplus/shared-data/ingresso';
import {
  SELECAO_BASE_PATH,
  snapshotVigenteRequest,
  type SnapshotVigenteDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeituraDaTela, type LeituraDaTela } from '@uniplus/shared-ui/components';

/** Uma fase que o edital publicado organiza em chamadas. */
export interface FaseDasChamadas {
  readonly id: string;
  readonly chave: string;
  readonly nome: string;
  readonly inicio: string | null;
  readonly fim: string | null;
}

export interface ProcessoPublicado {
  readonly nome: string;
  /** Só as fases organizadas em chamadas. */
  readonly fases: readonly FaseDasChamadas[];
  /** Pelo identificador; a etapa sem nome legível fica de fora. */
  readonly nomesDasEtapas: ReadonlyMap<string, string>;
}

/** O que dizer quando não há versão publicada que a pessoa possa ler. */
export const SEM_PROCESSO_PUBLICADO = {
  titulo: 'Não encontramos este processo, ou o edital dele ainda não foi publicado.',
  detalhe: 'As chamadas aparecem depois da publicação.',
} as const;

/** A recusa que a API dá, no lugar do 404, a quem configura um processo ainda sem publicação. */
const SEM_VERSAO_PUBLICADA = 'uniplus.selecao.snapshot.vigente_ausente';

function ehSemVersaoPublicada({ code }: ProblemDetails): boolean {
  return code === SEM_VERSAO_PUBLICADA;
}

type Objeto = Readonly<Record<string, unknown>>;

function ehObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function texto(valor: unknown): string | null {
  return typeof valor === 'string' ? valor : null;
}

/** `null` quando a fase em chamadas vem sem o que endereça as chamadas dela. */
function faseEmChamadas(fase: Objeto): FaseDasChamadas | null {
  const id = texto(fase['id']);
  const chave = texto(fase['chave']);
  if (id === null || chave === null) return null;
  const nome = texto(fase['tipoFaseNome']) ?? texto(fase['codigo']) ?? chave;
  return { id, chave, nome, inicio: texto(fase['inicio']), fim: texto(fase['fim']) };
}

/** Sem essa resposta não dá para deixar a fase de fora. */
function dizSeTemChamadas(fase: unknown): fase is Objeto {
  return ehObjeto(fase) && typeof fase['organizadaEmChamadas'] === 'boolean';
}

function fasesEmChamadas(fases: readonly unknown[]): FaseDasChamadas[] | null {
  if (!fases.every(dizSeTemChamadas)) return null;
  const lidas = fases
    .filter((fase) => fase['organizadaEmChamadas'] === true)
    .map((fase) => faseEmChamadas(fase));
  return lidas.every((fase) => fase !== null) ? lidas : null;
}

function nomesDasEtapas(etapas: unknown): ReadonlyMap<string, string> {
  const nomes = new Map<string, string>();
  for (const etapa of Array.isArray(etapas) ? etapas.filter(ehObjeto) : []) {
    const id = texto(etapa['id']);
    const nome = texto(etapa['nome']);
    if (id !== null && nome !== null) nomes.set(id, nome);
  }
  return nomes;
}

/**
 * O que as telas de chamadas usam da configuração publicada, que o contrato não tipa. `null` quando
 * ela não tem a forma esperada: não dá para afirmar que o processo não tem fase em chamadas.
 */
function processoPublicado({ configuracao }: SnapshotVigenteDto): ProcessoPublicado | null {
  if (!ehObjeto(configuracao)) return null;
  const cronograma = configuracao['cronogramaFases'];
  if (!ehObjeto(cronograma) || !Array.isArray(cronograma['fases'])) return null;
  const fases = fasesEmChamadas(cronograma['fases']);
  if (!fases) return null;
  const nome = texto(configuracao['nome']) ?? '';
  return { nome, fases, nomesDasEtapas: nomesDasEtapas(configuracao['etapas']) };
}

/** `undefined` sem resposta; `null` quando ela não se deixa ler. */
function lidoDaResposta(resposta: Signal<SnapshotVigenteDto | null | undefined>) {
  return computed(() => {
    const recebida = resposta();
    return recebida ? processoPublicado(recebida) : undefined;
  });
}

export interface LeituraDoProcesso {
  readonly leitura: LeituraDaTela;
  /** `undefined` enquanto a versão publicada não foi lida. */
  readonly processo: Signal<ProcessoPublicado | undefined>;
}

/**
 * Lê o processo pela versão publicada, que não depende da permissão de configurá-lo. Chamar em
 * contexto de injeção.
 */
export function lerProcessoPublicado(
  processoId: Signal<string>,
  destino: () => HTMLElement | null | undefined,
): LeituraDoProcesso {
  const basePath = inject(SELECAO_BASE_PATH);
  const recurso = useApiResource<SnapshotVigenteDto>(() =>
    snapshotVigenteRequest(basePath, processoId()),
  );
  const lido = lidoDaResposta(recurso.data);
  const leitura = acompanharProcessoPublicado(recurso, processoId, lido, destino);
  return { leitura, processo: computed(() => lido() ?? undefined) };
}

function acompanharProcessoPublicado(
  recurso: UseApiResourceRef<SnapshotVigenteDto>,
  processoId: Signal<string>,
  lido: Signal<ProcessoPublicado | null | undefined>,
  destino: () => HTMLElement | null | undefined,
): LeituraDaTela {
  return acompanharLeituraDaTela(recurso, destino, {
    ehAusencia: ehSemVersaoPublicada,
    ilegivel: computed(() => lido() === null),
    registro: processoId,
  });
}

export interface FaseDaPagina {
  readonly leitura: LeituraDaTela;
  readonly nomeDoProcesso: Signal<string>;
  /** `undefined` enquanto o processo não foi lido ou quando a fase não se organiza em chamadas. */
  readonly endereco: Signal<FaseDeChamadas | undefined>;
  readonly semFase: Signal<boolean>;
  readonly nomesDasEtapas: Signal<ReadonlyMap<string, string>>;
  readonly quantidadeDeFases: Signal<number>;
}

export interface EnderecoDaPaginaDaFase {
  readonly processoId: Signal<string>;
  readonly faseChave: Signal<string>;
  readonly destino: () => HTMLElement | null | undefined;
}

/** `undefined` enquanto não se sabe qual é a fase. */
function enderecoDaFase(
  processoId: Signal<string>,
  fase: Signal<FaseDasChamadas | undefined>,
): Signal<FaseDeChamadas | undefined> {
  return computed(() => {
    const faseId = fase()?.id;
    return faseId ? { processoSeletivoId: processoId(), faseId } : undefined;
  });
}

/**
 * Acha a fase pela chave, que o endereço da página leva porque o identificador dela muda a cada
 * versão do edital. Chamar em contexto de injeção.
 */
export function acharFaseDasChamadas(pagina: EnderecoDaPaginaDaFase): FaseDaPagina {
  const { leitura, processo } = lerProcessoPublicado(pagina.processoId, pagina.destino);
  const fase = computed(() =>
    processo()?.fases.find((candidata) => candidata.chave === pagina.faseChave()),
  );
  return {
    leitura,
    nomeDoProcesso: computed(() => processo()?.nome ?? ''),
    endereco: enderecoDaFase(pagina.processoId, fase),
    semFase: computed(() => leitura.situacao() === 'lida' && !fase()),
    nomesDasEtapas: computed(() => processo()?.nomesDasEtapas ?? new Map()),
    quantidadeDeFases: computed(() => processo()?.fases.length ?? 0),
  };
}
