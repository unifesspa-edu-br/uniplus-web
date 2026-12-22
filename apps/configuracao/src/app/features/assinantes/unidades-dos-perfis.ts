import { escopoDoPerfil, type PerfilConcedido } from '@uniplus/shared-auth/bootstrap';

export interface OpcaoDeUnidade {
  readonly id: string;
  readonly rotulo: string;
  /** Como a unidade é citada numa frase: a sigla, ou o rótulo quando não há sigla. */
  readonly sigla: string;
}

function rotuloDaUnidade(perfil: PerfilConcedido): string {
  const partes = [perfil.unidadeSigla?.trim(), perfil.unidadeNome?.trim()].filter(Boolean);
  return partes.join(' — ') || escopoDoPerfil(perfil);
}

/** As unidades em que a pessoa tem algum perfil de acesso, sem repetição, na ordem da API. */
export function unidadesDosPerfis(perfis: readonly PerfilConcedido[]): readonly OpcaoDeUnidade[] {
  const porId = new Map<string, OpcaoDeUnidade>();
  perfis.forEach((perfil) => {
    if (perfil.unidadeId !== null) {
      const rotulo = rotuloDaUnidade(perfil);
      const sigla = perfil.unidadeSigla?.trim() || rotulo;
      porId.set(perfil.unidadeId, { id: perfil.unidadeId, rotulo, sigla });
    }
  });
  return [...porId.values()];
}

/** Conserva a escolha que ainda é oferecida; com uma unidade só, ela já vale. */
export function unidadeEscolhida(
  unidades: readonly OpcaoDeUnidade[],
  anterior: string | null,
): string | null {
  if (unidades.some((unidade) => unidade.id === anterior)) return anterior;
  return unidades.length === 1 ? unidades[0].id : null;
}
