import { HttpErrorResponse } from '@angular/common/http';
import {
  CLIENT_PROBLEM_CODES,
  IdentificadorDoItem,
  ProblemDetails,
  ProblemValidationError,
} from './problem-details';
import { MENSAGEM_SEM_RESPOSTA } from './mensagem-sem-resposta';

const PROBLEM_DETAILS_MEDIA_TYPE = 'application/problem+json';

export function synthesizeOrParseProblem(error: HttpErrorResponse): ProblemDetails {
  if (error.status === 0) {
    return problemaDeRede();
  }
  const body = parseBodyAsJson(error.error);
  return declaraProblemMime(error) && isProblemShape(body)
    ? normalizeProblem(body, error.status)
    : problemaInesperado(error.status);
}

/** A falha de conexão ou de prazo: o servidor pode ter executado o pedido. */
export function problemaDeRede(): ProblemDetails {
  return problemaDoCliente('', 0, CLIENT_PROBLEM_CODES.NETWORK_ERROR);
}

export function problemaInesperado(status: number): ProblemDetails {
  return problemaDoCliente('', status, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE);
}

function problemaDoCliente(title: string, status: number, code: string): ProblemDetails {
  const problem = { type: 'about:blank', title, status, code, traceId: '' };
  return { ...problem, title: MENSAGEM_SEM_RESPOSTA };
}

function declaraProblemMime(error: HttpErrorResponse): boolean {
  const contentType = (error.headers?.get('content-type') ?? '').toLowerCase();
  return contentType.includes(PROBLEM_DETAILS_MEDIA_TYPE);
}

function parseBodyAsJson(raw: unknown): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function isProblemShape(body: unknown): body is ProblemDetails {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const candidate = body as Record<string, unknown>;
  return (
    typeof candidate['code'] === 'string' &&
    (typeof candidate['title'] === 'string' ||
      (candidate['title'] === undefined &&
        candidate['status'] === 503 &&
        candidate['code'].endsWith('.geo_indisponivel'))) &&
    typeof candidate['status'] === 'number'
  );
}

/**
 * Campos do envelope RFC 9457 que já têm normalização própria abaixo — o
 * restante do objeto são extensions (`ProblemDetails.Extensions` do backend,
 * ADR-0023) que este interceptor não conhece por nome e não pode filtrar.
 *
 * Endpoints específicos anexam extensions próprias — `pendencias` e
 * `obrigatoriedadesReprovadas` do preflight de publicação de Processo
 * Seletivo (`ProcessoSeletivoController`) são um exemplo, não a
 * lista inteira. Reconstruir o objeto só com os campos abaixo, como a versão
 * anterior desta função fazia, descartava toda extension nomeada por um
 * endpoint específico antes de ela chegar ao componente que a lê.
 */
const CAMPOS_NORMALIZADOS = new Set<string>([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'code',
  'traceId',
  'errors',
  'legalReference',
  'available_versions',
]);

function normalizeProblem(body: ProblemDetails, fallbackStatus: number): ProblemDetails {
  return { ...extensoesNaoMapeadas(body), ...camposNormalizados(body, fallbackStatus) };
}

function extensoesNaoMapeadas(body: ProblemDetails): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(body as unknown as Record<string, unknown>).filter(
      ([chave]) => !CAMPOS_NORMALIZADOS.has(chave),
    ),
  );
}

type ProblemaDoWire = ProblemDetails & {
  readonly traceId?: unknown;
  readonly errors?: ReadonlyArray<unknown>;
};

function camposNormalizados(body: ProblemaDoWire, fallbackStatus: number): ProblemDetails {
  return {
    type: body.type ?? 'about:blank',
    title: body.title ?? '',
    detail: body.detail,
    status: typeof body.status === 'number' ? body.status : fallbackStatus,
    instance: body.instance,
    code: body.code,
    traceId: typeof body.traceId === 'string' ? body.traceId : '',
    errors: normalizeErrors(body.errors),
    legalReference: body.legalReference,
    available_versions: body.available_versions,
  };
}

/**
 * Normaliza o array `errors[]` da extension Uni+. Trata um array vazio
 * (`errors: []`) como ausência de erros — o consumer não precisa diferenciar
 * "campo ausente" de "campo presente vazio", que carregam a mesma semântica
 * para a UI ("nada a exibir por campo").
 */
function normalizeErrors(
  raw: ReadonlyArray<unknown> | undefined,
): ReadonlyArray<ProblemValidationError> | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  return raw.map(causaDoFio).filter((causa) => causa !== null);
}

/**
 * Lê uma causa do fio. `field` ausente ou `null` vira causa geral, sem a chave; `field` de outro
 * tipo ou causa sem `code`/`message` em texto não é causa válida e é descartada.
 */
function causaDoFio(entry: unknown): ProblemValidationError | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const { field, code, message, ...opcionais } = entry as Record<string, unknown>;
  if (typeof code !== 'string' || typeof message !== 'string') return null;
  const causa = { code, message, ...membrosOpcionaisDaCausa(opcionais) };
  if (typeof field === 'string') return { field, ...causa };
  return field === undefined || field === null ? causa : null;
}

/**
 * O membro opcional de formato inesperado é omitido, sem invalidar a causa. Os `identificadores`
 * só passam se forem pares de texto, e a chave some quando nenhum é válido.
 */
function membrosOpcionaisDaCausa(
  bruto: Record<string, unknown>,
): Pick<ProblemValidationError, 'type' | 'identificadores' | 'posicaoNoArquivo'> {
  const { type, identificadores, posicaoNoArquivo } = bruto;
  const itens = identificadoresDoFio(identificadores);
  return {
    ...(typeof type === 'string' && { type }),
    ...(itens.length > 0 && { identificadores: itens }),
    ...posicaoDoFio(posicaoNoArquivo),
  };
}

function identificadoresDoFio(bruto: unknown): readonly IdentificadorDoItem[] {
  if (!Array.isArray(bruto)) {
    return [];
  }
  return bruto.flatMap((item: unknown) => {
    const { lista, identificador } = (item ?? {}) as Record<string, unknown>;
    return typeof lista === 'string' && typeof identificador === 'string'
      ? [{ lista, identificador }]
      : [];
  });
}

function posicaoDoFio(bruto: unknown): Pick<ProblemValidationError, 'posicaoNoArquivo'> {
  if (typeof bruto !== 'object' || bruto === null) return {};
  const { linha, coluna } = bruto as Record<string, unknown>;
  if (!Number.isInteger(linha) || (linha as number) < 1) return {};
  if (coluna === undefined) return { posicaoNoArquivo: { linha: linha as number } };
  if (!Number.isInteger(coluna) || (coluna as number) < 1) return {};
  return { posicaoNoArquivo: { linha: linha as number, coluna: coluna as number } };
}
