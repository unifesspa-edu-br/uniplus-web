import { MENSAGEM_SEM_RESPOSTA } from './mensagem-sem-resposta';
import { CODIGO_PEDIDO_NAO_ENVIADO, MENSAGEM_PEDIDO_NAO_ENVIADO } from './pedido-nao-enviado';
import { PREFIXO_DOS_CODIGOS_DO_CLIENTE, type ProblemDetails } from './problem-details';

export const FORMATO_DO_CODIGO = /^[a-z]+(\.[a-z_]+)+$/;

export function ehCodigoDoUniplus(codigo: string): boolean {
  return (
    codigo.startsWith('uniplus.') &&
    !codigo.startsWith(PREFIXO_DOS_CODIGOS_DO_CLIENTE) &&
    FORMATO_DO_CODIGO.test(codigo)
  );
}

export function textoDoServidorPodeSerExibido(
  problema: Pick<ProblemDetails, 'code' | 'title'>,
): boolean {
  return ehCodigoDoUniplus(problema.code) && problema.title.trim().length > 0;
}

export function tituloDaFalhaParaExibir(problema: Pick<ProblemDetails, 'code' | 'title'>): string {
  if (problema.code === CODIGO_PEDIDO_NAO_ENVIADO) return MENSAGEM_PEDIDO_NAO_ENVIADO;
  return textoDoServidorPodeSerExibido(problema) ? problema.title : MENSAGEM_SEM_RESPOSTA;
}
