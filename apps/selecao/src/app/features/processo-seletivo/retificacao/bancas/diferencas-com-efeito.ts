import type { CampoAlterado, DiferencaDasBancas } from './diferencas-das-bancas';

/**
 * As diferenças sem a que só troca a ordem de uma lista em que a posição não conta: a API guarda as
 * modalidades da banca pelo código, e as condições do item valem em qualquer ordem.
 */
export function diferencasComEfeito(
  diferencas: readonly DiferencaDasBancas[],
): DiferencaDasBancas[] {
  return diferencas.flatMap((diferenca) => {
    const campos = diferenca.campos.filter((campo) => !soTrocaAOrdemDasModalidades(campo));
    const perdeuTodos = diferenca.campos.length > 0 && campos.length === 0;
    return diferenca.semEfeito || perdeuTodos ? [] : [{ ...diferenca, campos }];
  });
}

function soTrocaAOrdemDasModalidades({ campo, antes, depois }: CampoAlterado): boolean {
  if (campo !== 'modalidadesDaConvocacao') return false;
  if (!Array.isArray(antes) || !Array.isArray(depois)) return false;
  return JSON.stringify([...antes].sort()) === JSON.stringify([...depois].sort());
}
