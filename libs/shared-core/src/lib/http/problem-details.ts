/**
 * Wire format do erro emitido pela `uniplus-api`.
 *
 * Casa byte-perfect com o JSON descrito na ADR-0023 (RFC 9457 + extensions Uni+)
 * e na ADR-0034 (ProblemDetails para falhas JWT). Campos seguem o case-sensitive
 * declarado pelo backend — `code`/`traceId`/`errors[]` em camelCase, mas
 * `available_versions` em snake_case (vem da ADR-0028 de versionamento).
 *
 * @see https://www.rfc-editor.org/rfc/rfc9457.html
 */
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance?: string;
  /** Taxonomia `uniplus.<modulo>.<razao>` — chave estável para i18n e lógica de UI. */
  readonly code: string;
  /** W3C trace context (32 hex). String vazia em fallback sintetizado client-side. */
  readonly traceId: string;
  readonly errors?: ReadonlyArray<ProblemValidationError>;
  readonly legalReference?: LegalReference;
  readonly available_versions?: ReadonlyArray<number>;
  /**
   * `true` quando o conflito descreve uma corrida que já passou: a mesma requisição, repetida sem
   * alteração e com a mesma chave de idempotência, pode agora ser aceita.
   */
  readonly retryable?: boolean;
}

/**
 * Causa de recusa. `field` ausente indica causa geral, que não aponta um campo; `field` vazio
 * (`""`) aponta o campo que é a raiz do documento ou do ponteiro JSON. A API omite a chave
 * quando a causa é geral, e o tipo nunca carrega `null`.
 */
export interface ProblemValidationError {
  readonly field?: string;
  readonly code: string;
  readonly message: string;
  /** Endereço da página do erro desta causa; ausente na resposta que não o informa. */
  readonly type?: string;
  readonly posicaoNoArquivo?: { readonly linha: number; readonly coluna?: number };
  /**
   * O identificador estável de cada item de lista que o campo atravessa, na ordem do caminho.
   * Ausente quando a causa não aponta item com identificador.
   */
  readonly identificadores?: ReadonlyArray<IdentificadorDoItem>;
}

/**
 * O identificador de um item de lista que a causa atravessa: o nome da lista, como aparece no
 * caminho do campo, e o identificador do item (um código de catálogo ou um identificador opaco).
 */
export interface IdentificadorDoItem {
  readonly lista: string;
  readonly identificador: string;
}

export interface LegalReference {
  readonly source: string;
  readonly article?: string;
  readonly url?: string;
}

export const PREFIXO_DOS_CODIGOS_DO_CLIENTE = 'uniplus.client.';

/**
 * Códigos sintéticos gerados pelo cliente quando não há `ProblemDetails` real
 * (falha de rede, body fora do contrato). Mantidos no namespace `uniplus.client.*`
 * para não colidir com códigos emitidos pelo backend.
 */
export const CLIENT_PROBLEM_CODES = {
  NETWORK_ERROR: 'uniplus.client.network_error',
  UNEXPECTED_RESPONSE: 'uniplus.client.unexpected_response',
} as const;

/**
 * Não veio uma resposta legível da API. As telas criam outros códigos sob o mesmo prefixo, com texto
 * próprio, e eles não contam aqui.
 */
export function ehCodigoDeFaltaDeResposta(codigo: string): boolean {
  return Object.values<string>(CLIENT_PROBLEM_CODES).includes(codigo);
}

export type ClientProblemCode = (typeof CLIENT_PROBLEM_CODES)[keyof typeof CLIENT_PROBLEM_CODES];

/** Catálogo de permissões em atualização: a chamada vale tentar de novo em instantes. */
export const CODIGO_CATALOGO_DESATUALIZADO = 'uniplus.autorizacao.catalogo.desatualizado';

export const CODIGO_ACEITE_DO_TERMO_PENDENTE =
  'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente';
