import type { CampoDeData } from '../cadastro/datas-do-documento';

export type CampoDoDocumento =
  | 'geral'
  | 'resultado'
  | 'motivoId'
  | 'texto'
  | 'itensDoEdital'
  | CampoDeData;
export type CampoDoAceite = 'motivoFavoravelId' | 'textoDoAceite';

export type ErrosDoDocumento = Readonly<Partial<Record<CampoDoDocumento, string>>>;
export type ErrosDoAceite = Readonly<Partial<Record<CampoDoAceite, string>>>;

/** O texto de cada campo com problema, venha da conferência da tela ou da recusa da API. */
export interface ErrosDoParecer {
  readonly documentos: Readonly<Partial<Record<string, ErrosDoDocumento>>>;
  readonly conferencia: Readonly<Record<string, string>>;
  readonly aceite: ErrosDoAceite;
}

export const SEM_ERROS: ErrosDoParecer = { documentos: {}, conferencia: {}, aceite: {} };

export function temErros({ documentos, conferencia, aceite }: ErrosDoParecer): boolean {
  return [documentos, conferencia, aceite].some((grupo) => Object.keys(grupo).length > 0);
}

/** Em cada campo, a recusa da API vence o que a tela conferiu. */
export function juntarErros(daTela: ErrosDoParecer, daApi: ErrosDoParecer): ErrosDoParecer {
  const documentos = { ...daTela.documentos };
  for (const [id, erros] of Object.entries(daApi.documentos)) {
    documentos[id] = { ...documentos[id], ...erros };
  }
  return {
    documentos,
    conferencia: { ...daTela.conferencia, ...daApi.conferencia },
    aceite: { ...daTela.aceite, ...daApi.aceite },
  };
}
