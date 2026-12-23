import type { DocumentoDoCadastro } from '../cadastro/documento-do-cadastro';

export type DocumentoDoParecer = DocumentoDoCadastro & { readonly itemId: string };

/** Só o documento com identificador recebe decisão. */
export function seDecide(documento: DocumentoDoCadastro): documento is DocumentoDoParecer {
  return documento.itemId !== undefined;
}
