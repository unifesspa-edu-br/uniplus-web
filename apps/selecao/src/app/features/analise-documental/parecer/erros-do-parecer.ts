import {
  juntarErrosDosDocumentos,
  type ErrosDosDocumentos,
} from '../../comum-das-bancas/erros-dos-documentos';

export type CampoDoAceite = 'motivoFavoravelId' | 'textoDoAceite';

export type ErrosDoAceite = Readonly<Partial<Record<CampoDoAceite, string>>>;

/** O texto de cada campo com problema, venha da conferência da tela ou da recusa da API. */
export interface ErrosDoParecer {
  readonly documentos: ErrosDosDocumentos;
  readonly conferencia: Readonly<Record<string, string>>;
  readonly aceite: ErrosDoAceite;
}

export const SEM_ERROS: ErrosDoParecer = { documentos: {}, conferencia: {}, aceite: {} };

export function temErros({ documentos, conferencia, aceite }: ErrosDoParecer): boolean {
  return [documentos, conferencia, aceite].some((grupo) => Object.keys(grupo).length > 0);
}

/** Em cada campo, a recusa da API vence o que a tela conferiu. */
export function juntarErros(daTela: ErrosDoParecer, daApi: ErrosDoParecer): ErrosDoParecer {
  return {
    documentos: juntarErrosDosDocumentos(daTela.documentos, daApi.documentos),
    conferencia: { ...daTela.conferencia, ...daApi.conferencia },
    aceite: { ...daTela.aceite, ...daApi.aceite },
  };
}
