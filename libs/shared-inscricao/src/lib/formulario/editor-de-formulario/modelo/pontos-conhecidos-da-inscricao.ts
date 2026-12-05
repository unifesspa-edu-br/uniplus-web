import { FINALIDADE_INSCRICAO } from './constantes';

export function pontosConhecidosDaInscricao(
  finalidade: string,
  tiposDeFase: readonly { readonly codigo: string; readonly coletaInscricao: boolean }[],
): ReadonlySet<string> | null {
  if (finalidade !== FINALIDADE_INSCRICAO) return null;
  return new Set(tiposDeFase.filter((fase) => fase.coletaInscricao).map((fase) => fase.codigo));
}
