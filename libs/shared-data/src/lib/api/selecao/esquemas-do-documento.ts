import esquemasDoDocumento from './documento-da-configuracao.esquemas.json';

export interface EsquemaDoDocumento {
  readonly title?: string;
  readonly type?: string | readonly string[];
  readonly format?: string;
  readonly readOnly?: boolean;
  readonly $ref?: string;
  readonly properties?: Readonly<Record<string, EsquemaDoDocumento>>;
  readonly items?: EsquemaDoDocumento;
  readonly oneOf?: readonly EsquemaDoDocumento[];
  readonly anyOf?: readonly EsquemaDoDocumento[];
  readonly allOf?: readonly EsquemaDoDocumento[];
  readonly additionalProperties?: EsquemaDoDocumento;
}

export type EsquemasDoDocumento = Readonly<Record<string, EsquemaDoDocumento>>;

export const esquemasDoDocumentoJaCarregados: EsquemasDoDocumento = esquemasDoDocumento;

export async function carregarEsquemasDoDocumento(): Promise<EsquemasDoDocumento> {
  const esquemas = await import('./documento-da-configuracao.esquemas.json');
  return esquemas.default;
}
