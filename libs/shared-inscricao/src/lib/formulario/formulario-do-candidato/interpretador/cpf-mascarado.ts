import type { ValorJson } from './regras-do-formulario';

import { ehCpfMascarado } from '@uniplus/shared-utils';

/** Só a máscara recebida para o mesmo campo preserva o CPF já gravado. */
export function cpfMascaradoGravado(
  atual: ValorJson | undefined,
  gravado: ValorJson | undefined,
): boolean {
  return atual === gravado && ehCpfMascarado(atual);
}
