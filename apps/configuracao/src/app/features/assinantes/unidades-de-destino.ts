import { UnidadeDto } from '@uniplus/shared-data/organizacao';
import { diaNoFuso } from '@uniplus/shared-utils';
import { OpcaoDeUnidade } from './unidades-dos-perfis';

/**
 * As unidades em vigor hoje, menos a atual, por sigla. A API não confere a vigência: o filtro é da
 * tela, com o último dia excluído, como no restante do sistema.
 */
export function unidadesDeDestino(
  unidades: readonly UnidadeDto[],
  unidadeAtual: string | null,
  agora: Date = new Date(),
): readonly Omit<OpcaoDeUnidade, 'sigla'>[] {
  const dia = diaNoFuso(agora);
  return unidades
    .filter(({ id, vigenciaInicio, vigenciaFim }) => {
      const emVigor = vigenciaInicio <= dia && (vigenciaFim === null || dia < vigenciaFim);
      return emVigor && id !== unidadeAtual;
    })
    .map(({ id, sigla, nome }) => ({ id, rotulo: `${sigla} — ${nome}` }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}
